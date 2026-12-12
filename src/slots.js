// Saved scenes and per-character setups (v5.0). Pure data + pure functions, no DOM, checkable in node.
//
// A "scene" is everything about the two people and the mood: bodies, genders, position, pose, hole, device,
// fluids, mood, location, spice, props and enchantments. It never contains how reports are sent, prompts,
// limits, interface settings, stats or achievements, so loading a scene can never change those.

export const SLOT_KEYS = [
    // who and where
    'giverGender', 'receiverGender', 'giverPronouns', 'takerPronouns', 'view', 'pose', 'entry', 'device', 'bothHoles',
    // giver body
    'skinHim', 'customHim', 'penisInches', 'girth', 'cockType', 'strapColor', 'firmness', 'fingerInches', 'tongueInches', 'giverRace',
    // receiver body
    'skinHer', 'customHer', 'lipColor', 'breastSize', 'boyPenisInches', 'recvGirth', 'recvCockType', 'recvRace', 'jiggleScale',
    // inside
    'tightness', 'canalLength', 'wallDamping', 'virginMode', 'bloodEnabled', 'cervixPenetration', 'wombCapacity',
    // phalaean
    'phalBond', 'phalScent', 'phalTendrilMode', 'phalWriggleMode', 'phalSheathed', 'phalRSheathed', 'phalRTendrils', 'phalMainInches', 'phalTendrilInches',
    // fluids
    'cumflation', 'loadSize', 'loadVisc', 'cumAmount', 'cumColor', 'fluidPhysics', 'leakShow', 'leakStrands', 'leakPuddles', 'leakPlug', 'leakRate', 'leakThreshold', 'precumOn', 'precumAmount', 'pissEnabled',
    // mood
    'tone', 'ambience', 'spice', 'propsOn', 'enchOn', 'edging', 'sweetSpotOn', 'syncOn',
];

export const MAX_SLOTS = 24;
const clone = v => (v && typeof v === 'object') ? JSON.parse(JSON.stringify(v)) : v;

/** A snapshot of the scene keys of `s`. */
export function captureScene(s) {
    const data = {};
    for (const k of SLOT_KEYS) if (s && k in s) data[k] = clone(s[k]);
    return data;
}

/** Write a snapshot back onto `s`. Only scene keys, and only keys whose type matches the default. Returns the keys set. */
export function applyScene(s, data, defaults = {}) {
    const set = [];
    if (!data || typeof data !== 'object') return set;
    for (const k of SLOT_KEYS) {
        if (!(k in data)) continue;
        const d = defaults[k];
        if (d !== undefined && d !== null && typeof d !== typeof data[k]) continue;   // a broken or foreign value is skipped
        s[k] = clone(data[k]);
        set.push(k);
    }
    return set;
}

const cleanName = n => String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);

/** Add or replace (same name) a saved scene. Newest first, at most MAX_SLOTS. Returns a new list. */
export function saveSlot(list, name, s, now = Date.now()) {
    const nm = cleanName(name) || 'Scene';
    const rest = (Array.isArray(list) ? list : []).filter(x => x && x.name !== nm);
    return [{ name: nm, at: now, data: captureScene(s) }, ...rest].slice(0, MAX_SLOTS);
}
export function deleteSlot(list, name) { return (Array.isArray(list) ? list : []).filter(x => x && x.name !== name); }
export function findSlot(list, name) { return (Array.isArray(list) ? list : []).find(x => x && x.name === name) || null; }

/** Stable key for the chat partner: a group, or a character's avatar file (names can repeat), else the name. '' when none. */
export function characterKey(ctx) {
    if (!ctx) return '';
    if (ctx.groupId) return 'group:' + ctx.groupId;
    const ch = ctx.characters?.[ctx.characterId];
    if (ch?.avatar) return 'char:' + ch.avatar;
    if (ctx.name2 && ctx.characterId !== undefined && ctx.characterId !== null) return 'name:' + ctx.name2;
    return '';
}
export function characterLabel(ctx) {
    if (!ctx) return '';
    if (ctx.groupId) return ctx.groups?.find?.(g => g.id === ctx.groupId)?.name || 'this group';
    return ctx.characters?.[ctx.characterId]?.name || ctx.name2 || '';
}
