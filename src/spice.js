// Spice tab content (v4.2). Pure data and helpers, no DOM, checkable in node.
// Everything here is consensual adult play between the characters in the scene.
// Tokens: {g} = active giver, {r} = active receiver.

import { DARES as FUN_DARES } from './fun.js';

export const TONES = {
    romantic: { label: '💞 Romantic',   line: 'the mood is romantic and tender, full of eye contact and soft kisses' },
    playful:  { label: '😄 Playful',    line: 'the mood is playful, with giggles, teasing and plenty of laughing' },
    passion:  { label: '🔥 Passionate', line: 'the mood is passionate and hungry, neither can keep their hands off the other' },
    rough:    { label: '💥 Rough',      line: 'the mood is rough and intense, and both of them are enjoying it' },
    slow:     { label: '🕯 Slow burn',  line: 'the mood is a slow burn, nothing is rushed and every touch is drawn out' },
    awkward:  { label: '🙈 Sweet and awkward', line: 'the mood is sweet and a little awkward, with nervous laughter and honest reactions' },
};
export const DYNAMICS = {
    equal:    { label: 'Equals',         line: '' },
    giver:    { label: 'Giver leads',    line: '{g} takes the lead while {r} happily follows, and {r} can change the pace or stop whenever they like' },
    receiver: { label: 'Receiver leads', line: '{r} is the one in charge, telling {g} exactly what to do, and {g} is glad to obey' },
    switchy:  { label: 'Switching',      line: '{g} and {r} keep trading control back and forth, laughing about who is winning' },
};
export const PLACES = {
    hotel:     'a hotel room with the city lights outside the window',
    backseat:  'the back seat of a car parked somewhere quiet',
    springs:   'a private hot spring with steam rising around them',
    rooftop:   'a rooftop at night, the city humming below',
    castle:    'a candlelit castle chamber with a huge four-poster bed',
    spaceship: 'a cramped bunk aboard a starship, stars drifting past the porthole',
    cabin:     'a cosy cabin with a fire crackling and rain on the roof',
    kitchen:   'a kitchen at midnight, the counter still warm from baking',
    library:   'a quiet library after closing, between the tall shelves',
    beach:     'a secluded beach cove at sunset, waves rolling in',
};
export const PLACE_LABELS = {
    hotel: '🏨 Hotel room', backseat: '🚗 Back seat', springs: '♨️ Hot spring', rooftop: '🌃 Rooftop', castle: '🏰 Castle chamber',
    spaceship: '🚀 Starship bunk', cabin: '🪵 Cabin', kitchen: '🍪 Midnight kitchen', library: '📚 Library', beach: '🏖 Beach cove',
};

export const TOGGLES = [
    { id: 'praise',   icon: '🌟', label: 'Praise',        line: '{g} praises {r} constantly' },
    { id: 'dirty',    icon: '🗣', label: 'Dirty talk',    line: 'the dirty talk never stops' },
    { id: 'eyes',     icon: '👁', label: 'Eye contact',   line: 'they hold eye contact the whole time' },
    { id: 'whisper',  icon: '🤫', label: 'Whispering',    line: 'everything is whispered close to an ear' },
    { id: 'tease',    icon: '🪶', label: 'Teasing',       line: '{g} keeps teasing {r}, slowing down whenever {r} gets impatient' },
    { id: 'edge',     icon: '⏳', label: 'Edging',        line: '{g} edges {r}, backing off right before the peak, a game they both agreed to' },
    { id: 'beg',      icon: '🥺', label: 'Playful begging', line: '{r} playfully begs for more, which both of them are enjoying' },
    { id: 'marks',    icon: '💋', label: 'Love bites',    line: '{g} leaves little love bites along {r}\'s neck and shoulders' },
    { id: 'hair',     icon: '💆', label: 'Hair play',     line: 'hands keep tangling in hair' },
    { id: 'blind',    icon: '🎀', label: 'Blindfold',     line: '{r} wears a soft blindfold, so every touch is a surprise' },
    { id: 'ties',     icon: '🪢', label: 'Soft restraints', line: '{r}\'s wrists are loosely tied with a silk scarf, easy to slip out of' },
    { id: 'mirror',   icon: '🪞', label: 'Mirror',        line: 'a mirror lets them both watch' },
    { id: 'giggle',   icon: '🤭', label: 'Giggles',       line: 'there are real giggles and breathless laughter between the moans' },
    { id: 'cuddle',   icon: '🧸', label: 'Cuddles between', line: 'they stop for cuddles and kisses between rounds' },
    { id: 'music',    icon: '🎶', label: 'Music on',      line: 'soft music plays in the background' },
    { id: 'candle',   icon: '🕯', label: 'Candlelight',   line: 'candlelight flickers across their skin' },
];
const TOGGLE_IDS = new Set(TOGGLES.map(t => t.id));

export const DARES = [
    'kiss slowly for a full ten seconds before anything else',
    'whisper one thing you love about the other',
    'trade places and swap who leads',
    'close your eyes and let the other choose what happens next',
    'say what you want next out loud, in detail',
    'give a real compliment, then a very filthy one',
    'slow down to half speed and stay there for a while',
    'only use hands for a bit, nothing else',
    'laugh at something silly together, then carry on',
    'tell the other your favourite thing they did tonight',
    'hold eye contact without looking away for as long as you can',
    'ask the other what they would like more of, and do exactly that',
];

export const DEFAULT_SPICE = { tone: '', dynamic: 'equal', place: '', on: [] };

export function normalizeSpice(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const on = Array.isArray(r.on) ? [...new Set(r.on.filter(id => TOGGLE_IDS.has(id)))] : [];
    return {
        tone: TONES[r.tone] ? r.tone : '',
        dynamic: DYNAMICS[r.dynamic] ? r.dynamic : 'equal',
        place: PLACES[r.place] ? r.place : '',
        on,
    };
}

const fill = (s, g, r) => s.replaceAll('{g}', g).replaceAll('{r}', r);

/** Output sentences for the current spice choices. */
export function spiceLines(raw, g, r) {
    const sp = normalizeSpice(raw), out = [];
    if (sp.place) out.push(`the setting is ${PLACES[sp.place]}`);
    if (sp.tone) out.push(TONES[sp.tone].line);
    if (DYNAMICS[sp.dynamic].line) out.push(fill(DYNAMICS[sp.dynamic].line, g, r));
    for (const id of sp.on) out.push(fill(TOGGLES.find(t => t.id === id).line, g, r));
    return out;
}

/** Turn `id` on or off. Returns a new, normalized spice object. */
export function setToggle(raw, id, on) {
    const sp = normalizeSpice(raw);
    if (!TOGGLE_IDS.has(id)) return sp;
    const set = new Set(sp.on);
    on ? set.add(id) : set.delete(id);
    return { ...sp, on: TOGGLES.map(t => t.id).filter(i => set.has(i)) };
}

/** Turn on `n` random toggles that are currently off. rng() in [0,1). */
export function surprise(raw, n = 3, rng = Math.random) {
    const sp = normalizeSpice(raw);
    const off = TOGGLES.map(t => t.id).filter(id => !sp.on.includes(id));
    let out = sp;
    for (let i = 0; i < n && off.length; i++) {
        const k = Math.min(off.length - 1, Math.floor(Math.max(0, Math.min(0.999999, rng())) * off.length));
        out = setToggle(out, off.splice(k, 1)[0], true);
    }
    return out;
}

// v4.9: one dare deck. The Fun tab used to have its own (fun.js DARES); both decks are drawn from here now.
const lowerFirst = t => t.charAt(0).toLowerCase() + t.slice(1);
export const ALL_DARES = [...DARES, ...FUN_DARES.map(lowerFirst).filter(d => !DARES.includes(d))];
export function drawDare(rng = Math.random) {
    const i = Math.min(ALL_DARES.length - 1, Math.floor(Math.max(0, Math.min(0.999999, rng())) * ALL_DARES.length));
    return ALL_DARES[i];
}

// v4.9: spice toggles that duplicate another control. They are no longer shown; an old saved one is moved over
// (edge -> the Edging game, blind -> the Blindfold prop, mirror -> the Mirror prop) by migrateMerged in qol.js.
export const HIDDEN_TOGGLES = ['edge', 'blind', 'mirror'];
