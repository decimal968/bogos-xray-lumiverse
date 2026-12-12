// Lumiverse adapter for Bogos X-Ray.
// Replaces the handful of SillyTavern globals the extension used (getContext, eventSource,
// setExtensionPrompt, /send, #send_textarea, extension_settings, toastr) with Spindle equivalents.
// Everything else in the extension is plain DOM + canvas and runs unchanged.
import jQuery from './vendor/jquery.min.js';

export const $ = jQuery;
export { jQuery };

let ctx = null;                       // Spindle frontend context, set by bind()
const LS_KEY = 'bogos_xray_lumiverse.settings.v1';

export function bind(c) {
    ctx = c;
    for (const h of handlers) wire(h);
    flushPromptQueue();
}
export function unbind() {
    for (const h of handlers) { try { h.unsub?.(); } catch { /* ignore */ } h.unsub = null; }
    ctx = null;
}

// ---------------------------------------------------------------------------
// Settings: browser localStorage (per device). Same object shape SillyTavern used.
// ---------------------------------------------------------------------------
function loadSettings() {
    try { const raw = localStorage.getItem(LS_KEY); if (raw) { const o = JSON.parse(raw); if (o && typeof o === 'object') return o; } } catch { /* blocked or corrupt: start fresh */ }
    return {};
}
export const extension_settings = loadSettings();

let saveTimer = null;
function writeNow() {
    clearTimeout(saveTimer); saveTimer = null;
    try { localStorage.setItem(LS_KEY, JSON.stringify(extension_settings)); } catch { /* quota or private mode */ }
}
export function saveSettingsDebounced() { clearTimeout(saveTimer); saveTimer = setTimeout(writeNow, 800); }
export async function saveSettings() { writeNow(); }
try { window.addEventListener('pagehide', writeNow); } catch { /* no window */ }

// ---------------------------------------------------------------------------
// toastr: tiny stand-in (info / success / warning / error)
// ---------------------------------------------------------------------------
let toastBox = null;
function toast(kind, msg, title) {
    try {
        if (!toastBox || !toastBox.isConnected) {
            toastBox = document.createElement('div');
            toastBox.id = 'sxr_toasts';
            document.body.appendChild(toastBox);
        }
        const el = document.createElement('div');
        el.className = 'sxr-toast sxr-toast-' + kind;
        if (title) { const t = document.createElement('b'); t.textContent = String(title); el.appendChild(t); }
        const m = document.createElement('span'); m.textContent = String(msg ?? ''); el.appendChild(m);
        el.addEventListener('click', () => el.remove());
        toastBox.appendChild(el);
        while (toastBox.children.length > 4) toastBox.firstChild.remove();
        setTimeout(() => el.remove(), kind === 'error' ? 7000 : 3600);
    } catch { /* never let a toast break the app */ }
}
export const toastr = {
    info: (m, t) => toast('info', m, t), success: (m, t) => toast('success', m, t),
    warning: (m, t) => toast('warning', m, t), error: (m, t) => toast('error', m, t),
};

// ---------------------------------------------------------------------------
// Events: queue until bind(), then forward to ctx.events
// ---------------------------------------------------------------------------
export const event_types = { GENERATION_ENDED: 'GENERATION_ENDED' };
const handlers = [];
function wire(h) {
    if (!ctx || h.unsub) return;
    try { h.unsub = ctx.events.on(h.name, h.cb); } catch (e) { console.warn('[bogos-xray] could not subscribe to', h.name, e); }
}
export const eventSource = { on(name, cb) { const h = { name, cb, unsub: null }; handlers.push(h); wire(h); } };

// ---------------------------------------------------------------------------
// Prompt injection: handled by the small backend interceptor (src/backend.js)
// ---------------------------------------------------------------------------
export const extension_prompt_types = { NONE: -1, IN_PROMPT: 0, IN_CHAT: 1, BEFORE_PROMPT: 2 };
export const extension_prompt_roles = { SYSTEM: 0, USER: 1, ASSISTANT: 2 };
const ROLE_NAME = ['system', 'user', 'assistant'];
const promptQueue = [];
function flushPromptQueue() { while (promptQueue.length && ctx) ctx.sendToBackend(promptQueue.shift()); }
export function setExtensionPrompt(key, text, _type, depth = 0, _scan = false, role = 0) {
    const msg = { type: 'set_prompt', key: String(key), text: String(text || ''), depth: Math.max(0, Math.floor(Number(depth) || 0)), role: ROLE_NAME[role] || 'system' };
    if (ctx) { try { ctx.sendToBackend(msg); } catch (e) { console.warn('[bogos-xray] prompt injection failed', e); } }
    else promptQueue.push(msg);
}

// ---------------------------------------------------------------------------
// Composer: send and append
// ---------------------------------------------------------------------------
function composer() {
    const c = ctx?.composer;
    if (!c) throw new Error('This Lumiverse version has no composer API');
    return c;
}
/** Sends `text` as a normal user message (which also triggers the reply). Keeps whatever draft was in the box. */
export async function sendAsUser(text) {
    const c = composer();
    const draft = c.getState().text || '';
    c.setText(text);
    try { await c.send(); }
    catch (e) {
        c.setText(draft);
        const code = String(e?.message || e);
        if (code.includes('COMPOSER_UNAVAILABLE')) throw new Error('Open a chat first, there is no message box on screen');
        if (code.includes('COMPOSER_BUSY')) throw new Error('A reply is still being generated, try again in a moment');
        if (code.includes('PERMISSION_DENIED')) throw new Error('Bogos X-Ray needs the "generation" permission to send messages');
        throw e;
    }
    c.setText(draft);
}
export function appendToComposer(text) {
    const c = composer();
    c.setText(((c.getState().text || '') + '\n' + text).trim());
    try { c.focus(); } catch { /* not important */ }
}

// ---------------------------------------------------------------------------
// Chat context: names only. Lumiverse does not hand extensions the user or character name,
// so the panel has two name boxes; the character name is auto-filled when the host exposes it.
// ---------------------------------------------------------------------------
function activeChat() { try { return ctx?.state?.get?.('chat.active') || null; } catch { return null; } }
function detectCharName() {
    const c = activeChat();
    if (!c || typeof c !== 'object') return '';
    for (const v of [c.character_name, c.characterName, c.character?.name]) if (typeof v === 'string' && v.trim()) return v.trim();
    return '';
}
export function chatDebug() {
    const c = activeChat();
    return c && typeof c === 'object' ? Object.keys(c).slice(0, 20).join(',') : String(c);
}
export function getContext() {
    const set = extension_settings['silly-xray'] || {};
    const name1 = String(set.lvUserName || '').trim();
    const name2 = String(set.lvCharName || '').trim() || detectCharName();
    const out = {
        name1, name2, groupId: null, groups: [],
        characters: name2 ? [{ name: name2, avatar: '' }] : [], characterId: name2 ? 0 : undefined,
        chat: [],
    };
    out.substituteParams = (s) => {
        let r = String(s ?? '');
        if (name1) r = r.replaceAll('{{user}}', name1);
        if (name2) r = r.replaceAll('{{char}}', name2);
        return r;
    };
    return out;
}

// ---------------------------------------------------------------------------
// Launcher + styles
// ---------------------------------------------------------------------------
const TOAST_CSS = `
#sxr_toasts{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:5000;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none;max-width:92vw}
.sxr-toast{pointer-events:auto;cursor:pointer;display:flex;gap:8px;align-items:baseline;padding:8px 14px;border-radius:12px;background:#1d1226;color:#f8e9f3;border:1px solid rgba(255,150,205,.35);box-shadow:0 6px 22px rgba(0,0,0,.5);font:13px/1.35 system-ui,sans-serif}
.sxr-toast b{color:#ff7ab8;font-weight:700}
.sxr-toast-success{border-color:#3fe0a8}.sxr-toast-warning{border-color:#ffc24d}.sxr-toast-error{border-color:#ff5a5a}
#sxr_fab{position:fixed;right:14px;bottom:90px;z-index:3900;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,150,205,.5);background:#1d1226;color:#fff;font-size:20px;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.5)}
#sillyxray_panel .text_pole{background:var(--raise);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:4px 8px}
`;
export function addStyles(css) {
    const all = css + '\n' + TOAST_CSS;
    try { if (ctx?.dom?.addStyle) return ctx.dom.addStyle(all); } catch { /* fall through */ }
    const st = document.createElement('style'); st.id = 'sxr_style'; st.textContent = all; document.head.appendChild(st);
    return () => st.remove();
}

const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 7v10M8 9l8 6M16 9l-8 6"/></svg>';
export function addLauncher(onOpen) {
    const undo = [];
    // 1) entry in the message bar's action menu
    try {
        const h = ctx.ui.registerInputBarAction({ id: 'bogos_xray_open', label: 'Bogos X-Ray', iconSvg: ICON });
        h.onClick(onOpen);
        undo.push(() => { try { h.destroy(); } catch { /* ignore */ } });
    } catch (e) { console.warn('[bogos-xray] input-bar action unavailable', e); }
    // 2) always-visible floating button, so the extension is findable without digging through menus
    try {
        const b = document.createElement('button');
        b.id = 'sxr_fab'; b.type = 'button'; b.title = 'Bogos X-Ray'; b.textContent = '🛸';
        b.addEventListener('click', onOpen);
        document.body.appendChild(b);
        undo.push(() => b.remove());
    } catch (e) { console.warn('[bogos-xray] floating button failed', e); }
    return () => undo.forEach(f => f());
}
