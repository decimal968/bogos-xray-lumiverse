// Quality-of-life and accessibility helpers (v4.2). Pure functions, no DOM.

export const EXPORT_VERSION = 1;
export const IMPORT_MAX_BYTES = 500_000;

export function cloneValue(v) {
    if (v === null || typeof v !== 'object') return v;
    return typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v));
}

/** Fill missing keys from defaults WITHOUT sharing object/array references. */
export function fillDefaults(target, defaults) {
    for (const k of Object.keys(defaults)) if (!(k in target)) target[k] = cloneValue(defaults[k]);
    return target;
}

const kind = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;

export function exportSettings(s, defaults) {
    const out = {};
    for (const k of Object.keys(defaults)) if (k in s) out[k] = s[k];
    return JSON.stringify({ silly_xray_settings: EXPORT_VERSION, settings: out }, null, 2);
}

/**
 * Parse and validate an export. Only keys that exist in defaults and match the
 * default's type are accepted. Returns { ok, settings, accepted, rejected, error }.
 */
export function importSettings(text, defaults) {
    const bad = (error) => ({ ok: false, settings: {}, accepted: 0, rejected: [], error });
    if (typeof text !== 'string' || !text.trim()) return bad('empty');
    if (text.length > IMPORT_MAX_BYTES) return bad('file is too large');
    let data;
    try { data = JSON.parse(text); } catch { return bad('not valid JSON'); }
    if (!data || data.silly_xray_settings !== EXPORT_VERSION || !data.settings || typeof data.settings !== 'object') return bad('not a Bogos / Silly X-Ray settings export (version 1)');
    const settings = {}, rejected = [];
    for (const [k, v] of Object.entries(data.settings)) {
        if (!Object.prototype.hasOwnProperty.call(defaults, k)) { rejected.push(k); continue; }
        const d = defaults[k];
        const ok = kind(v) === kind(d) && (typeof v !== 'number' || Number.isFinite(v)) && (typeof v !== 'string' || v.length <= 20000);
        if (ok) settings[k] = cloneValue(v); else rejected.push(k);
    }
    return { ok: true, settings, accepted: Object.keys(settings).length, rejected, error: '' };
}

/** 'on' | 'off' | 'auto' (follow the system setting) */
export function motionReduced(setting, systemPrefersReduced) {
    return setting === 'on' ? true : setting === 'off' ? false : !!systemPrefersReduced;
}
export function clampScale(v) { const n = Number(v); return Number.isFinite(n) ? Math.max(1, Math.min(1.5, n)) : 1; }

export const TAB_ORDER = ['play', 'touch', 'scene', 'body', 'fluids', 'mood', 'settings'];   // v4.9: must match layout.js

// v4.9: several controls that did the same thing were merged. Move an old saved value to the one that is left,
// so nothing a user set up is lost and nothing is said twice in the report. Mutates and returns `s`.
const SPICE_TONE_TO_MOOD = { romantic: 'tender', playful: 'playful', passion: 'passion', rough: 'feral', slow: 'slow', awkward: 'shy' };
const AMBIENCE_TO_PLACE = { spring: 'springs', beach: 'beach', library: 'library', cabin: 'cabin' };
export function migrateMerged(s) {
    if (!s || typeof s !== 'object') return s;
    const sp = s.spice && typeof s.spice === 'object' ? s.spice : null;
    if (sp) {
        // one mood picker: the Spice-tab mood becomes the Touch-tab mood (which also nudges arousal)
        if (sp.tone) { if (!s.tone && SPICE_TONE_TO_MOOD[sp.tone]) s.tone = SPICE_TONE_TO_MOOD[sp.tone]; sp.tone = ''; }
        // spice toggles that were copies of a prop or a game
        if (Array.isArray(sp.on)) {
            const props = new Set(Array.isArray(s.propsOn) ? s.propsOn : []);
            if (sp.on.includes('edge')) s.edging = true;
            if (sp.on.includes('blind')) props.add('blindfold');
            if (sp.on.includes('mirror')) props.add('mirror');
            s.propsOn = [...props];
            sp.on = sp.on.filter(id => !['edge', 'blind', 'mirror'].includes(id));
        }
    }
    // one location picker: a place wins over the old Fun-tab setting; the four that exist in both become places
    const amb = s.ambience && s.ambience !== 'none' ? s.ambience : '';
    if (amb) {
        if (sp?.place) s.ambience = 'none';
        else if (AMBIENCE_TO_PLACE[amb]) { s.spice = { ...(sp || {}), place: AMBIENCE_TO_PLACE[amb] }; s.ambience = 'none'; }
    }
    if (s.dockPane && !TAB_ORDER.includes(s.dockPane)) s.dockPane = ({ fun: 'mood', spice: 'mood', group: 'scene', more: 'settings' })[s.dockPane] || 'play';
    return s;
}

/**
 * Keyboard shortcut mapping. ev = { key, code, altKey, ctrlKey, metaKey, tag }.
 * Uses ev.code for Alt combos (Option+digit on a Mac changes ev.key).
 * Escape always works; everything else is ignored while typing in a field.
 */
export function hotkeyAction(ev) {
    if (ev.ctrlKey || ev.metaKey) return null;
    if (ev.key === 'Escape') return 'pause';
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.tag || '');
    if (typing || !ev.altKey) return null;
    const m = /^Digit([1-7])$/.exec(ev.code || '');
    if (m) return 'tab:' + TAB_ORDER[+m[1] - 1];
    return ({ KeyS: 'send', KeyP: 'pose', KeyN: 'swap', KeyR: 'rest', KeyC: 'checkin', KeyW: 'wild', KeyD: 'dare' })[ev.code] || null;
}
