// Group scenes (v4.2). Pure functions, no DOM, checkable in node.
//
// How "more than two people" works here, honestly: the physics canvas and the
// X-ray still show ONE active pair (giver + receiver). Everyone else is a
// roster entry with a role. Roster entries feed the output text, appear as
// chips over the canvas, and can be swapped in as the active giver or
// receiver (the previous occupant goes to the waiting list). The canvas never
// draws more than two bodies.

export const MAX_EXTRAS = 6;
export const NAME_MAX = 40;

export const PRONS = {
    he:   { sub: 'he',   obj: 'him',  poss: 'his',   refl: 'himself' },
    she:  { sub: 'she',  obj: 'her',  poss: 'her',   refl: 'herself' },
    they: { sub: 'they', obj: 'them', poss: 'their', refl: 'themself' },
    it:   { sub: 'it',   obj: 'it',   poss: 'its',   refl: 'itself' },
};
export const GENDERS = ['male', 'female', 'futa'];

// {p} = this person, {pos} = their possessive, {refl} = reflexive,
// {g} = active giver, {r} = active receiver
export const ROLES = {
    watch:   { label: 'Watching',                icon: '👀', line: '{p} is watching closely, {pos} eyes locked on {g} and {r}' },
    kiss_r:  { label: 'Kissing the receiver',    icon: '💋', line: '{p} is kissing {r} deeply, {pos} hands in {r}\'s hair' },
    kiss_g:  { label: 'Kissing the giver',       icon: '💋', line: '{p} is kissing {g} deeply, {pos} hands on {g}\'s back' },
    hands_r: { label: 'Hands on the receiver',   icon: '🤲', line: '{p}\'s hands are roaming over {r}\'s body, teasing {r}\'s chest and thighs' },
    hands_g: { label: 'Hands on the giver',      icon: '🤲', line: '{p}\'s hands are roaming over {g}\'s back and hips, urging {g} on' },
    mouth_r: { label: 'At the receiver\'s mouth', icon: '👄', line: '{p} is at {r}\'s mouth, {r} pleasuring {p} while {g} keeps going' },
    hold:    { label: 'Holding / guiding',       icon: '🫳', line: '{p} is holding {r}\'s hips and guiding the rhythm' },
    tease:   { label: 'Teasing the giver',       icon: '😈', line: '{p} is nibbling at {g}\'s neck and whispering in {g}\'s ear' },
    self:    { label: 'Touching themself',       icon: '✨', line: '{p} is touching {refl} while watching, breathing harder' },
    cheer:   { label: 'Egging them on',          icon: '🗣', line: '{p} is egging them on with dirty talk' },
    wait_g:  { label: 'Next in line (giving)',   icon: '⏳', line: '{p} is waiting for a turn to take {g}\'s place, getting impatient', queue: 'g' },
    wait_r:  { label: 'Next in line (receiving)', icon: '⏳', line: '{p} is waiting for a turn to take {r}\'s place', queue: 'r' },
};

const clean = s => String(s ?? '').replace(/[\r\n\t\[\]]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

export function autoPron(gender) { return gender === 'male' ? 'he' : 'she'; }
export function pronOf(p) {
    const k = PRONS[p.pron] ? p.pron : autoPron(p.gender);
    return PRONS[k];
}
export function displayName(p, i = 0) { return p.name || `Guest ${i + 1}`; }

/** Validate one entry. Always returns a well-formed person. */
export function normalizePerson(raw, fallbackId) {
    const r = raw && typeof raw === 'object' ? raw : {};
    return {
        id: typeof r.id === 'string' && /^[\w-]{1,24}$/.test(r.id) ? r.id : fallbackId,
        name: clean(r.name),
        gender: GENDERS.includes(r.gender) ? r.gender : 'female',
        pron: PRONS[r.pron] ? r.pron : 'auto',
        role: ROLES[r.role] ? r.role : 'watch',
    };
}

/** Validate a whole roster: caps the size, drops junk, makes ids unique. */
export function normalizeRoster(list) {
    const out = [], seen = new Set();
    for (const raw of Array.isArray(list) ? list : []) {
        if (out.length >= MAX_EXTRAS) break;
        let p = normalizePerson(raw, '');
        let id = p.id || `p${out.length + 1}`;
        for (let n = out.length + 1; seen.has(id); n++) id = `p${n}`;
        seen.add(id);
        out.push({ ...p, id });
    }
    return out;
}

function freshId(people) {
    const used = new Set(people.map(p => p.id));
    for (let n = 1; n <= 99; n++) if (!used.has(`p${n}`)) return `p${n}`;
    return `p${Date.now() % 100000}`;
}

export function addPerson(people, partial = {}) {
    if (people.length >= MAX_EXTRAS) return people;
    return [...people, normalizePerson({ ...partial, id: undefined }, freshId(people))];
}
export function removePerson(people, id) { return people.filter(p => p.id !== id); }
export function updatePerson(people, id, patch) {
    return people.map(p => p.id === id ? normalizePerson({ ...p, ...patch, id: p.id }, p.id) : p);
}

export const PRESETS = {
    threesome_g: { label: 'Threesome: one waiting on the giving side', people: [{ role: 'wait_g' }] },
    threesome_r: { label: 'Threesome: one waiting on the receiving side', people: [{ role: 'wait_r' }] },
    kissing:     { label: 'Threesome: one kissing the receiver', people: [{ role: 'kiss_r' }] },
    foursome:    { label: 'Foursome: one each side waiting, one watching', people: [{ role: 'wait_g' }, { role: 'wait_r' }, { role: 'watch' }] },
    audience:    { label: 'Audience of three', people: [{ role: 'watch' }, { role: 'cheer' }, { role: 'self' }] },
};
export function presetRoster(key) {
    const pr = PRESETS[key];
    return pr ? normalizeRoster(pr.people) : [];
}

function fillRole(role, p, i, g, r) {
    const pr = pronOf(p);
    return ROLES[role].line
        .replaceAll('{p}', displayName(p, i)).replaceAll('{pos}', pr.poss).replaceAll('{refl}', pr.refl)
        .replaceAll('{g}', g).replaceAll('{r}', r);
}

/** Output sentences for the roster. g / r are the active pair's names. */
export function groupLines(people, g, r) {
    const list = normalizeRoster(people);
    if (!list.length) return [];
    const total = list.length + 2;
    const out = [`this is a group scene with ${total} people: ${g}, ${r}, and ${list.map((p, i) => displayName(p, i)).join(', ')}; ${g} and ${r} are the active pair`];
    list.forEach((p, i) => out.push(fillRole(p.role, p, i, g, r)));
    return out;
}

/**
 * Swap `id` in as the active giver ('g') or receiver ('r').
 * cur = { name, gender, pron, fallback } describing who holds that seat now
 * (fallback is the label to use when name is empty, e.g. '{{user}}').
 * Returns { people, seat: {name, gender, pron}, from, to } or null if id is unknown.
 */
export function swapIn(people, id, side, cur) {
    const idx = people.findIndex(p => p.id === id);
    if (idx < 0 || (side !== 'g' && side !== 'r')) return null;
    const incoming = people[idx];
    const leaving = normalizePerson({
        id: incoming.id,
        name: cur.name || cur.fallback || '',
        gender: cur.gender,
        pron: cur.pron === 'auto' ? 'auto' : cur.pron,
        role: side === 'g' ? 'wait_g' : 'wait_r',
    }, incoming.id);
    const next = people.slice();
    next[idx] = leaving;
    return {
        people: next,
        seat: { name: incoming.name || displayName(incoming, idx), gender: incoming.gender, pron: incoming.pron },
        from: cur.name || cur.fallback || displayName(leaving, idx),
        to: incoming.name || displayName(incoming, idx),
    };
}

/** Random waiting person for a seat, preferring that side's queue. rng() in [0,1). */
export function spinNext(people, side, rng = Math.random) {
    const want = side === 'g' ? 'wait_g' : 'wait_r';
    let pool = people.filter(p => p.role === want);
    if (!pool.length) pool = people.filter(p => ROLES[p.role]?.queue);
    if (!pool.length) pool = people;
    if (!pool.length) return null;
    const i = Math.min(pool.length - 1, Math.floor(Math.max(0, Math.min(0.999999, rng())) * pool.length));
    return pool[i].id;
}

// ---- turn log ----
export function logTurn(log, name, cap = 8) {
    return [...(Array.isArray(log) ? log : []), clean(name)].filter(Boolean).slice(-cap);
}
export function turnOrderLine(log) {
    const l = Array.isArray(log) ? log : [];
    return l.length >= 2 ? `the order of turns so far: ${l.join(', then ')}` : '';
}

// ---- wild cards (d6) ----
export const WILD_CARDS = [
    { id: 'swap',   label: 'Switch places',        text: 'the next person in line takes over the active seat',          action: 'swap' },
    { id: 'kiss',   label: 'Kiss the nearest',     text: 'everyone pauses while the active pair kiss, slowly' },
    { id: 'slow',   label: 'Slow it right down',   text: 'the pace drops to slow, deep and deliberate for a while' },
    { id: 'tease',  label: 'Tease, no touching',   text: 'the giver backs off and only teases for a moment, no penetration' },
    { id: 'watch',  label: 'Everyone watches',     text: 'everyone else stops to watch the active pair, nobody else touches' },
    { id: 'free',   label: 'Free choice',          text: 'the active pair may do whatever they like next' },
];
export function rollDie(sides = 6, rng = Math.random) {
    const s = Math.max(2, Math.min(100, Math.floor(sides) || 6));
    return 1 + Math.min(s - 1, Math.floor(Math.max(0, Math.min(0.999999, rng())) * s));
}
export function drawWild(rng = Math.random) {
    const n = rollDie(WILD_CARDS.length, rng);
    return { roll: n, card: WILD_CARDS[n - 1] };
}


// ---- three-or-more-person formations ----
// A formation picks the base position, sets the roster's roles and adds one
// sentence for the output. The canvas still draws only the active pair.
// Every note says that everyone is into it and checking in (consent stays ongoing).
export const FORMATIONS = [
    { id: 'threesome_kiss', label: 'Threesome: third kisses the receiver', base: 'pov',     roles: ['kiss_r'],
      note: 'a threesome: {g} takes {r} in missionary while a third person kisses {r}; all three are enthusiastic and checking in with each other' },
    { id: 'spitroast',      label: 'Threesome: front and back',            base: 'side',    roles: ['mouth_r'],
      note: 'a threesome: {g} takes {r} from behind while a third person is at {r}\'s mouth; all three are enthusiastic, in sync and checking in' },
    { id: 'ride_third',     label: 'Threesome: riding with a third',       base: 'cowgirl', roles: ['hands_r'],
      note: 'a threesome: {r} rides {g} while a third person kneels close with their hands on {r}; all three are enthusiastic and checking in' },
    { id: 'gangbang',       label: 'Group: several partners taking turns', base: 'pov',     roles: ['wait_g', 'wait_g', 'mouth_r', 'hands_r'],
      note: 'a group scene: {r} is the centre of attention with several partners taking turns and joining in; everyone is enthusiastic and checks in with {r}, who can slow things down or stop at any time' },
];
export const formationById = id => FORMATIONS.find(f => f.id === id) || null;

/** Roster for a formation, keeping the names, genders and pronouns of existing people in order. */
export function formationRoster(id, existing = []) {
    const f = formationById(id);
    if (!f) return [];
    const keep = normalizeRoster(existing);
    return normalizeRoster(f.roles.map((role, i) => ({ ...(keep[i] || {}), id: '', role })));
}
/** The formation's sentence, or '' when the id is unknown or the view no longer matches its base. */
export function formationLine(id, view, g, r) {
    const f = formationById(id);
    return f && f.base === view ? f.note.replaceAll('{g}', g).replaceAll('{r}', r) : '';
}
