// Fun mechanics (v3.8): pure functions, no ST and no DOM, so they can be
// checked in node. Everything the Phalaean type, the leak system, the cum
// landing zones and the extra output lines need is decided here.
//
// Sourcing note: the Phalaean numbers (7 in main, 4 tendrils of 8 in, the
// 1x / 4x / 5x amount and 1x / 2x / 3x viscosity tiers) come from the user's
// description. The curve BETWEEN those anchor points and the sensitivity
// numbers are this module's own interpolation and are marked ASSUMED.

export const PHAL = {
    mainInches: 7,          // from the description
    tendrilInches: 8,       // from the description
    tendrilCount: 4,        // from the description (one slit per side, beneath the tip)
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Bond 0..100: how happy he is and how much he loves and feels connected to
// his partner. Anchors (amount x human, viscosity x human):
//   0   dislikes his mate: a little clear fluid, like human precum   (ASSUMED 0.08 / 0.25)
//   25  lukewarm                                                     (ASSUMED 0.4 / 0.6)
//   50  happy and connected: a normal human load, normal viscosity   (given: 1 / 1)
//   100 truly loves her/him: up to 4x amount, up to 2x viscosity     (given: 4 / 2)
// With the partner's pure scent (given: 5x amount, 3x viscosity at full love)
// the love-side gain is multiplied by 1.25 / 1.5 and the bond counts +15
// (ASSUMED: "gets even happier").
const ANCHORS = [
    { b: 0, amt: 0.08, visc: 0.25 },
    { b: 25, amt: 0.4, visc: 0.6 },
    { b: 50, amt: 1, visc: 1 },
    { b: 100, amt: 4, visc: 2 },
];

export function phalaeanSemen(bond, scent = false) {
    const b0 = clamp(Number(bond) || 0, 0, 100);
    const b = scent ? clamp(b0 + 15, 0, 100) : b0;
    let amt = ANCHORS[0].amt, visc = ANCHORS[0].visc;
    for (let i = 1; i < ANCHORS.length; i++) {
        if (b <= ANCHORS[i].b) {
            const t = (b - ANCHORS[i - 1].b) / (ANCHORS[i].b - ANCHORS[i - 1].b);
            amt = lerp(ANCHORS[i - 1].amt, ANCHORS[i].amt, t);
            visc = lerp(ANCHORS[i - 1].visc, ANCHORS[i].visc, t);
            break;
        }
        amt = ANCHORS[i].amt; visc = ANCHORS[i].visc;
    }
    const love = clamp((b - 50) / 50, 0, 1);
    if (scent) { amt *= 1 + 0.25 * love; visc *= 1 + 0.5 * love; }
    // ASSUMED: fertility / quality follows the same curve, capped; none when he dislikes her.
    const fertility = b < 15 ? 0 : clamp(0.25 + (b - 15) * 0.0125 + (scent ? 0.1 : 0), 0, 1.5);
    const tier = b < 20 ? 'dislike' : b < 45 ? 'cool' : b < 75 ? 'happy' : 'love';
    // ASSUMED: sensitivity only rises with love and with scent.
    const sensitivity = 1 + 0.25 * love + (scent ? 0.35 : 0);
    const clear = amt < 0.3;                               // precum-like, clear, watery
    return { bond: b0, effBond: b, amount: amt, viscosity: visc, fertility, tier, sensitivity, clear, scent: !!scent };
}

export function describeSemen(sem) {
    const amt = sem.amount;
    const amtWord = amt < 0.15 ? 'only a few drops'
        : amt < 0.5 ? 'a small amount'
            : amt < 1.5 ? 'about as much as a normal human male'
                : amt < 3 ? 'a heavy load, about twice a human load'
                    : amt < 4.6 ? 'a huge load, about four times a human load'
                        : 'an enormous load, about five times a human load';
    const v = sem.viscosity;
    const viscWord = v < 0.4 ? 'thin and watery' : v < 1.4 ? 'ordinary in thickness' : v < 2.3 ? 'thick' : 'extremely thick and ropey';
    const color = sem.clear ? 'clear' : 'creamy white';
    return { amtWord, viscWord, color };
}

// ---------------------------------------------------------------------------
// Giver arousal (separate from the receiver's meter): any giver with a cock.
// ---------------------------------------------------------------------------
export function giverArousalGain(speed01, depth01, sensitivity = 1, rate = 1) {
    return (speed01 * 0.05 + depth01 * 0.01) * sensitivity * rate;
}

// ---------------------------------------------------------------------------
// Leak model. cum volume units: 1.0 = one normal load. flow is per second.
// ---------------------------------------------------------------------------
export const LEAK_DEFAULTS = { rate: 1, drainPerSec: 0.012, viscosity: 1, plugged: false, precum: 1, strandLen: 1 };

// Fluid at the hole: cap by hole, scale by viscosity (thick fluid flows slowly
// and forms strands, thin fluid runs and drips fast).
export function leakFlow(volume, leakLevel, visc = 1, rate = 1, plugged = false) {
    if (plugged || volume <= 0 || leakLevel <= 0) return 0;
    const v = clamp(visc, 0.1, 4);
    return (leakLevel * 0.06 * rate) / Math.sqrt(v);       // volume units / s
}

export function leakDropParams(visc = 1) {
    const v = clamp(visc, 0.1, 4);
    return {
        vy: 3 + 5 / v,              // thin drops fall fast
        strand: v >= 1.4,           // thick fluid hangs in strands
        strandLen: clamp(1.2 + (v - 1) * 2.2, 1, 8),
        size: 0.5 + 0.25 * Math.min(v, 3),
        rateMul: 1 / Math.sqrt(v),
    };
}

export function leakWord(level) {
    return level < 0.2 ? 'a slow trickle' : level < 0.5 ? 'a steady drip' : level < 0.8 ? 'a steady flow' : 'a heavy flood';
}

// ---------------------------------------------------------------------------
// Cum landing zones (where the giver finishes outside). `key` is stored in
// the session; `text` is the phrase used in the output; `visual` says whether
// the current scene can show it (checked by the caller against scene anchors).
// ---------------------------------------------------------------------------
export const ZONES = {
    auto:     { label: 'Auto (where it lands)', text: '' },
    face:     { label: 'Face', text: 'all over {poss} face' },
    eyes:     { label: 'Eyes', text: 'in {poss} eyes, making {obj} squeeze them shut' },
    cheek:    { label: 'Cheek', text: 'across {poss} cheek' },
    forehead: { label: 'Forehead', text: 'across {poss} forehead' },
    nose:     { label: 'Nose', text: 'on the tip of {poss} nose' },
    mouth:    { label: 'Mouth / tongue', text: 'onto {poss} tongue and into {poss} open mouth' },
    lips:     { label: 'Lips', text: 'across {poss} lips' },
    hair:     { label: 'Hair', text: 'into {poss} hair' },
    neck:     { label: 'Neck', text: 'on {poss} neck' },
    chest:    { label: 'Chest / breasts', text: 'across {poss} chest and breasts' },
    belly:    { label: 'Belly', text: 'on {poss} belly' },
    back:     { label: 'Back', text: 'across {poss} back' },
    ass:      { label: 'Ass', text: 'over {poss} ass' },
    thighs:   { label: 'Thighs', text: 'on {poss} inner thighs' },
    feet:     { label: 'Feet', text: 'over {poss} feet' },
    pussy:    { label: 'On the pussy', text: 'on {poss} {hole}, from the outside' },
    anus:     { label: 'On the ass hole', text: 'on {poss} asshole, from the outside' },
    thighs2:  { label: 'Inner thighs', text: 'down {poss} thighs' },
    sheet:    { label: '(missed, on the sheets)', text: 'past {obj}, onto the sheets' },
};
export const ZONE_ORDER = Object.keys(ZONES).filter(k => k !== 'sheet' && k !== 'thighs2');

// Zones the current scene can actually show on screen (the others are still recorded in the output
// and the UI says "off-screen in this view"). Faces are only drawn in the blowjob and titjob scenes
// (lower face only in the titjob); the side / missionary / cowgirl art is cropped at the hips.
const FIXED_ANCHORS = {
    blowjob: { face: [36, 22], eyes: [33.5, 13.5], cheek: [41, 24], forehead: [33, 4], nose: [26.5, 23.5], mouth: [29.4, 31], lips: [28.8, 29], hair: [77, 12], neck: [47, 50] },
    titjob: { face: [50, 7], cheek: [42, 5], mouth: [50, 2.4], lips: [50, 2.4], neck: [50, 13], chest: [50, 30] },
};
export function zonesVisible(view) {
    if (FIXED_ANCHORS[view]) return Object.keys(FIXED_ANCHORS[view]);
    if (view === 'side' || view === 'pov' || view === 'cowgirl') return ['ass', 'pussy', 'anus'];
    return [];
}
// scene-space anchor of a zone, or null when the view cannot show it. SC = scene table entry (butt / vulva).
export function zoneAnchor(view, zone, SC) {
    const f = FIXED_ANCHORS[view]?.[zone];
    if (f) return { x: f[0], y: f[1] };
    if ((view === 'side' || view === 'pov' || view === 'cowgirl') && SC) {
        if (zone === 'ass' && SC.butt) return { x: SC.butt.x, y: SC.butt.y };
        if ((zone === 'pussy' || zone === 'anus') && SC.vulva) return { x: SC.vulva.x, y: SC.vulva.y };
    }
    return null;
}
// Auto mode: name the zone a splat landed in (nearest anchor). Approximate by design, the art has no
// per-region skin map: in the lower-body views anything not near the butt or vulva reads as thighs.
export function classifySplat(view, p, SC, entry) {
    let best = null, bd = Infinity;
    const names = zonesVisible(view);
    for (const z of names) {
        const a = zoneAnchor(view, z, SC); if (!a) continue;
        const d = Math.hypot(a.x - p.x, a.y - p.y);
        if (d < bd) { bd = d; best = z; }
    }
    if (view === 'side' || view === 'pov' || view === 'cowgirl') {
        if (best === 'pussy' && entry === 'anal') best = 'anus';
        if (bd > 8) return p.y > (SC?.butt?.y ?? 34) + 4 ? 'thighs' : 'back';
    }
    return best || 'face';
}

// Count of splats by zone -> text. `tally` is { zoneKey: n }.
export function landingText(tally, tok) {
    const parts = [];
    for (const [k, n] of Object.entries(tally || {})) {
        if (!n || !ZONES[k] || !ZONES[k].text) continue;
        const t = ZONES[k].text
            .replaceAll('{poss}', tok.poss).replaceAll('{obj}', tok.obj).replaceAll('{hole}', tok.hole);
        parts.push(n > 1 ? `${t} (${n} loads)` : t);
    }
    return parts;
}

// ---------------------------------------------------------------------------
// Extra spank detail for the output.
// ---------------------------------------------------------------------------
export function spankText(n, hard = 0) {
    if (!n) return '';
    const w = n === 1 ? 'one spank' : `${n} spanks`;
    const h = hard > 0 ? `, ${hard} of them hard` : '';
    return `${w}${h}`;
}

// ---------------------------------------------------------------------------
// Phalaean state text for the output. st = { bond, scent, sheathed, tendrils(0..1 extension),
// wriggle, role: 'giver'|'receiver', mainIn, tendrilIn }
// ---------------------------------------------------------------------------
export function phalaeanText(st, who, sem) {
    const d = describeSemen(sem);
    const out = [];
    const mood = sem.tier === 'dislike' ? `${who} does not like {mate}, so the semen would be only a little clear fluid`
        : sem.tier === 'cool' ? `${who} feels lukewarm about {mate}`
            : sem.tier === 'happy' ? `${who} is happy and connected with {mate}`
                : `${who} truly loves {mate} and feels deeply connected`;
    out.push(mood);
    if (st.sheathed) {
        out.push(`${who}'s cock is fully retracted into {pos} body: only a small furred bump with a hole is left, above a furry sac, all surrounded by a lighter, thicker patch of fur`);
    } else {
        out.push(`${who}'s ${st.mainIn}-inch cock is out of its sheath`);
        const ext = st.tendrils;
        if (ext <= 0.02) out.push(`its four ${st.tendrilIn}-inch tendrils are tucked away in the slits under the tip`);
        else if (ext < 0.98) out.push(`its four brown, hairy tendrils are sliding out of the slits under the tip (${Math.round(ext * 100)}% out)`);
        else out.push(`its four brown, hairy, ${st.tendrilIn}-inch tendrils are fully out of the slits under the tip${st.wriggle ? ', wriggling and caressing every part they can reach' : ''}, and ${who} can feel everything they touch (only the main cock can cum)`);
    }
    if (st.scent) out.push(`${who} is breathing in the pure scent of {mate}, which makes ${who} happier and more sensitive`);
    out.push(`a release would be ${d.amtWord}, ${d.viscWord} and ${d.color}`);
    return out;
}

// ---------------------------------------------------------------------------
// v4.1 quick actions: one-tap lines added to the next report. EVERY action can
// be done by either side. `text` is written direction-neutral:
//   {t} target name   {tposs} {tobj} target pronouns   {sposs} {sobj} actor pronouns
// `g` / `r` override the text for one side when the plain text would not fit.
// `need` limits an action to a target anatomy: cock | pussy | breasts | nobreasts.
// The target is the receiver when the giver acts and the giver when the receiver acts.
// ---------------------------------------------------------------------------
export const QUICK_CATS = [
    { id: 'all',   icon: '✨', label: 'All' },
    { id: 'mouth', icon: '👄', label: 'Mouth' },
    { id: 'hands', icon: '🤲', label: 'Hands' },
    { id: 'hold',  icon: '🫂', label: 'Hold' },
    { id: 'voice', icon: '🗣️', label: 'Voice' },
    { id: 'body',  icon: '🔥', label: 'Body' },
];
export const QUICK_ACTIONS = [
    { id: 'kiss',    icon: '💋', label: 'Kiss',          cat: 'mouth', text: 'kissed {t} deeply, tongues tangling' },
    { id: 'neck',    icon: '🧛', label: 'Neck kisses',   cat: 'mouth', text: 'kissed and sucked on {tposs} neck until it was marked' },
    { id: 'bite',    icon: '🦷', label: 'Bite',          cat: 'mouth', text: 'bit {tposs} shoulder, not quite gently' },
    { id: 'lick',    icon: '👅', label: 'Lick',          cat: 'mouth', text: 'licked a slow, wet stripe up {tposs} neck' },
    { id: 'nipples', icon: '🍒', label: 'Nipples',       cat: 'mouth', text: 'licked and sucked on {tposs} nipples', need: 'breasts' },
    { id: 'hair',    icon: '🪢', label: 'Hair pull',     cat: 'hands', text: 'wound a hand in {tposs} hair and pulled {tposs} head back' },
    { id: 'breasts', icon: '🍈', label: 'Breasts',       cat: 'hands', text: 'squeezed and kneaded {tposs} breasts, thumbing {tposs} nipples', need: 'breasts' },
    { id: 'chest',   icon: '🫳', label: 'Chest',         cat: 'hands', text: 'ran hands over {tposs} chest and pinched {tposs} nipples', need: 'nobreasts' },
    { id: 'ass',     icon: '🍑', label: 'Squeeze ass',   cat: 'hands', text: 'squeezed and spread {tposs} ass cheeks' },
    { id: 'smack',   icon: '🖐️', label: 'Smack',         cat: 'hands', text: 'smacked {tposs} ass with a flat hand, the sound loud in the room' },
    { id: 'thighs',  icon: '🦵', label: 'Thighs',        cat: 'hands', text: 'ran {sposs} hands slowly up {tposs} thighs' },
    { id: 'clit',    icon: '🔘', label: 'Rub clit',      cat: 'hands', text: 'rubbed {tposs} clit in slow circles', need: 'pussy' },
    { id: 'rcock',   icon: '🍆', label: 'Stroke cock',   cat: 'hands', text: 'wrapped a hand around {tposs} cock and stroked it', need: 'cock' },
    { id: 'leg',     icon: '🧎', label: 'Lift leg',      cat: 'hands', text: 'hooked a hand under {tposs} knee and lifted {tposs} leg for a deeper angle' },
    { id: 'pin',     icon: '⛓️', label: 'Pin wrists',    cat: 'hold',  text: 'pinned {tposs} wrists down and held {tobj} still' },
    { id: 'waist',   icon: '🫂', label: 'Hold close',    cat: 'hold',  text: 'pulled {tobj} in tight by the waist' },
    { id: 'cling',   icon: '🤗', label: 'Cling',         cat: 'hold',  text: 'clung on tightly and pulled {t} closer' },
    { id: 'wrap',    icon: '🦿', label: 'Wrap legs',     cat: 'hold',  text: 'wrapped {sposs} legs around {t} and locked {sposs} ankles' },
    { id: 'scent',   icon: '🌸', label: 'Breathe in',    cat: 'hold',  text: 'buried {sposs} face against {tposs} neck and breathed {tposs} scent in deeply' },
    { id: 'fingers', icon: '🤝', label: 'Lace fingers',  cat: 'hold',  text: 'laced {sposs} fingers through {tposs} and squeezed tight' },
    { id: 'whisper', icon: '🗣️', label: 'Dirty talk',    cat: 'voice', text: 'whispered filthy things into {tposs} ear' },
    { id: 'praise',  icon: '🌟', label: 'Praise',        cat: 'voice', text: 'praised {tobj}, telling {tobj} how good {tposs} body feels' },
    { id: 'moan',    icon: '😩', label: 'Moan',          cat: 'voice', text: 'moaned loudly, unable to hold it back' },
    { id: 'beg',     icon: '🥺', label: 'Beg',           cat: 'voice', text: 'begged {t} for more, voice breaking' },
    { id: 'growl',   icon: '🐺', label: 'Growl',         cat: 'voice', text: 'growled low in {sposs} throat against {tposs} skin' },
    { id: 'tease',   icon: '😏', label: 'Tease',         cat: 'voice', text: 'teased {t} with a slow, smug smile, slowing down just to make {tobj} beg' },
    { id: 'gaze',    icon: '👁️', label: 'Hold gaze',     cat: 'voice', text: 'held {tposs} gaze without blinking, not looking away once' },
    { id: 'nails',   icon: '💅', label: 'Nails',         cat: 'body',  text: 'dug {sposs} nails into {tposs} back and dragged them down' },
    { id: 'buck',    icon: '🔁', label: 'Buck hips',     cat: 'body',  text: 'bucked {sposs} hips to meet every thrust',
      g: 'drove {sposs} hips forward harder, meeting {tposs} body with every thrust' },
    { id: 'grind',   icon: '🌀', label: 'Grind',         cat: 'body',  text: 'ground {sposs} hips in slow, deep circles against {t}' },
    { id: 'lip',     icon: '😳', label: 'Bite lip',      cat: 'body',  text: 'bit {sposs} lip, flushed and trembling' },
    { id: 'clench',  icon: '🔒', label: 'Clench',        cat: 'body',  text: 'clenched down tight, squeezing {t} on purpose',
      g: 'gripped {tposs} hips hard and pulled {tobj} down onto every thrust' },
    { id: 'tickle',  icon: '🪶', label: 'Tickle',        cat: 'body',  text: 'tickled {t} until the giggling turned into breathless moaning' },
];
// target anatomy flags: recv* = the receiver is the target, giver* = the giver is the target
export function quickActionVisible(a, anat, side = 'g') {
    if (!a.need) return true;
    const p = side === 'r' ? 'giver' : 'recv';
    const cock = !!anat[p + 'HasCock'], pussy = !!anat[p + 'HasPussy'], breasts = !!anat[p + 'HasBreasts'];
    if (a.need === 'cock') return cock;
    if (a.need === 'pussy') return pussy;
    if (a.need === 'breasts') return breasts;
    if (a.need === 'nobreasts') return !breasts;
    return true;
}
export function quickActionText(a, tok, who, side = 'g', actor = 'the giver') {
    const g = side !== 'r';
    const gp = tok.gposs || 'their', go = tok.gobj || 'them';
    const raw = (g ? a.g : a.r) || a.text;
    const map = {
        t: g ? who : actor, tposs: g ? tok.poss : gp, tobj: g ? tok.obj : go,
        sposs: g ? gp : tok.poss, sobj: g ? go : tok.obj,
        who, poss: tok.poss, obj: tok.obj, gposs: gp,   // tokens used by the pre-4.1 texts
    };
    return raw.replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
}

// ---------------------------------------------------------------------------
// v4.1 mood, voice lines, combo, heat word and badges (all pure).
// Arousal multipliers in TONES and comboBonus are ASSUMED balance values, untuned.
// ---------------------------------------------------------------------------
export const TONES = [
    { id: 'tender',    icon: '🌙', label: 'Tender',    mult: 0.95, line: 'the mood is tender and unhurried, all soft kisses and lingering looks' },
    { id: 'playful',   icon: '😜', label: 'Playful',   mult: 1.0,  line: 'the mood is playful, with teasing and breathless laughter between the moans' },
    { id: 'teasing',   icon: '😏', label: 'Teasing',   mult: 1.05, line: 'the mood is teasing: {a} keeps slowing down and making {w} wait for it' },
    { id: 'desperate', icon: '🥵', label: 'Desperate', mult: 1.2,  line: 'the mood is desperate, both of them needy, clumsy and out of breath' },
    { id: 'dominant',  icon: '👑', label: 'Dominant',  mult: 1.1,  line: 'the mood is dominant: {a} is firmly in control and {w} is following {a}\'s lead' },
    { id: 'submissive', icon: '🎀', label: 'Submissive', mult: 1.1, line: 'the mood is submissive: {w} is yielding and eager to please' },
    { id: 'shy',       icon: '🫣', label: 'Shy',       mult: 0.9,  line: 'the mood is shy and nervous, with blushing and hesitant touches' },
    { id: 'feral',     icon: '🔥', label: 'Feral',     mult: 1.25, line: 'the mood is feral, rough and hungry, with no restraint at all' },
    // v4.9: from the old Spice-tab mood list, so there is only one mood picker
    { id: 'passion',   icon: '💞', label: 'Passionate', mult: 1.15, line: 'the mood is passionate and hungry, neither can keep their hands off the other' },
    { id: 'slow',      icon: '🕯', label: 'Slow burn', mult: 0.95, line: 'the mood is a slow burn, nothing is rushed and every touch is drawn out' },
];
export function toneMult(id) { const t = TONES.find(x => x.id === id); return t ? t.mult : 1; }
export function toneLine(id, actor, who) { const t = TONES.find(x => x.id === id); return t ? t.line.replaceAll('{a}', actor).replaceAll('{w}', who) : ''; }

export const VOICE_LINES = {
    sweet:   { icon: '🌷', label: 'Sweet',   lines: ['You feel so good.', 'Stay close to me.', 'I love the way you look right now.', 'Look at me, just like that.', 'Don\'t stop, please.'] },
    dirty:   { icon: '😈', label: 'Dirty',   lines: ['I can feel every inch of you.', 'You are going to make me lose it.', 'Right there, just like that.', 'Harder. I can take it.', 'I want to hear you.'] },
    praise:  { icon: '🌟', label: 'Praise',  lines: ['Good, just like that.', 'You are perfect, do you know that?', 'You take it so well.', 'Look how good you are for me.', 'That is exactly what I needed.'] },
    plead:   { icon: '🥺', label: 'Plead',   lines: ['Please, don\'t stop.', 'I need more, please.', 'I\'m so close, please.', 'Please let me finish.', 'Don\'t you dare slow down.'] },
    command: { icon: '⛓️', label: 'Command', lines: ['Don\'t move.', 'Look at me while I do this.', 'Hold on tight.', 'Say my name.', 'Come for me. Now.'] },
    tease:   { icon: '😏', label: 'Tease',   lines: ['What was that? Say it again.', 'You want it? Ask me properly.', 'So impatient, aren\'t you?', 'Not yet. Wait for it.', 'I could do this all night.'] },
};
export function voiceSaid(list) {   // list: [{ side: 'g'|'r', text }] -> { g: [..], r: [..] }
    const out = { g: [], r: [] };
    for (const v of list || []) (v.side === 'r' ? out.r : out.g).push(v.text);
    return out;
}

export function comboBonus(n) { return n >= 3 ? Math.min(0.08, 0.012 * (n - 2)) : 0; }
export function comboWord(n) { return n >= 8 ? 'an unstoppable run' : n >= 5 ? 'a flurry' : n >= 3 ? 'a rush' : ''; }
export function arousalWord(a) {
    return a >= 0.95 ? { icon: '💥', word: 'At the edge' } : a >= 0.7 ? { icon: '🔥', word: 'Blazing' } : a >= 0.4 ? { icon: '♨️', word: 'Hot' } : a >= 0.15 ? { icon: '🌡️', word: 'Warm' } : { icon: '✨', word: 'Warming up' };
}

export const BADGES = [
    { id: 'first',   icon: '👋', label: 'First touch',  desc: 'Use any quick action',                 test: s => s.quickG + s.quickR >= 1 },
    { id: 'switch',  icon: '🔄', label: 'Switch',       desc: 'Use quick actions from both sides',   test: s => s.quickG >= 1 && s.quickR >= 1 },
    { id: 'rush',    icon: '⚡', label: 'On a roll',    desc: 'Chain 3 actions in a row',            test: s => s.maxCombo >= 3 },
    { id: 'flurry',  icon: '🌪️', label: 'Flurry',       desc: 'Chain 6 actions in a row',            test: s => s.maxCombo >= 6 },
    { id: 'palette', icon: '🎨', label: 'Full palette', desc: 'Use all five action groups',          test: s => s.cats >= 5 },
    { id: 'talker',  icon: '💬', label: 'Pillow talk',  desc: 'Say 5 voice lines',                   test: s => s.said >= 5 },
    { id: 'edger',   icon: '🧊', label: 'Edge lord',    desc: 'Edge 3 times in one scene',           test: s => s.edges >= 3 },
    { id: 'spot',    icon: '🎯', label: 'Bullseye',     desc: 'Hit the sweet spot 5 times',          test: s => s.spotHits >= 5 },
    { id: 'sync',    icon: '🎵', label: 'In step',      desc: 'Stay in rhythm for 20 seconds',       test: s => s.syncSec >= 20 },
    { id: 'spank',   icon: '🍑', label: 'Handprint',    desc: 'Land 10 spanks',                      test: s => s.spanks >= 10 },
    { id: 'messy',   icon: '💦', label: 'Messy',        desc: 'Finish 3 loads in one scene',         test: s => s.loads >= 3 },
    { id: 'long',    icon: '⏳', label: 'Marathon',     desc: 'Keep one scene going for 10 minutes', test: s => s.minutes >= 10 },
];
export function newBadges(stats, have = {}) { return BADGES.filter(b => !have[b.id] && b.test(stats)); }

// ---------------------------------------------------------------------------
// v3.9 games and props. Tokens: {who} receiver name, {poss}/{obj} receiver pronouns.
// `mult` is the arousal gain multiplier the prop adds (1 = none).
// ---------------------------------------------------------------------------
export const PROPS = [
    { id: 'blindfold', icon: '🙈', label: 'Blindfold', mult: 1.08, line: '{who} is blindfolded, so every touch is a surprise' },
    { id: 'collar',    icon: '📿', label: 'Collar & leash', mult: 1.05, line: '{who} wears a collar with a leash that the giver holds' },
    { id: 'cuffs',     icon: '⛓️', label: 'Handcuffs', mult: 1.1, line: "{who}'s wrists are cuffed together above {poss} head" },
    { id: 'ice',       icon: '🧊', label: 'Ice cube', mult: 1.06, line: 'an ice cube is trailing over {who}, leaving goosebumps' },
    { id: 'oil',       icon: '🫗', label: 'Warm oil', mult: 1.06, line: '{who} is slick with warm massage oil, skin shining' },
    { id: 'feather',   icon: '🪶', label: 'Feather', mult: 1.05, line: 'a feather is teasing {who} everywhere it can reach' },
    { id: 'bullet',    icon: '📳', label: 'Bullet vibe', mult: 1.2, line: 'a small bullet vibrator is buzzing against {who}' },
    { id: 'mirror',    icon: '🪞', label: 'Mirror', mult: 1.07, line: '{who} is made to watch it all in a mirror' },
];
export function propLines(ids, tok, who) {
    return PROPS.filter(p => ids.includes(p.id)).map(p => p.line.replaceAll('{who}', who).replaceAll('{poss}', tok.poss).replaceAll('{obj}', tok.obj));
}
export function propMult(ids) { return PROPS.filter(p => ids.includes(p.id)).reduce((m, p) => m * p.mult, 1); }

export const DARES = [
    'Go completely still for ten slow breaths, then start again',
    'Whisper the most shameless thing you can think of',
    'Only slow, shallow strokes until the other begs',
    'Kiss without stopping for the next minute',
    'Switch to the fastest rhythm you can keep up',
    'Tell the other exactly what you want to be done next',
    'No hands for the next minute: use only hips and mouth',
    'Hold eye contact the entire time',
    'Praise the other after every single stroke',
    'Tease right at the entrance and do not go in until asked',
    'Count every thrust out loud',
    'Bite your lip and stay silent, no sounds at all',
    'Take turns: three slow strokes, then three hard ones',
    'Hold the other tightly and rock together without thrusting',
    'Say the other\'s name on every breath',
    'Stop right at the edge and make the other wait',
];

export const AMBIENCE = {
    none:    { label: 'No setting', text: '', glow: '' },
    candle:  { label: 'Candlelit bedroom', text: 'a candlelit bedroom, warm light flickering on the walls', glow: '#ffb060' },
    rain:    { label: 'Rainy night', text: 'a quiet room while rain hammers the window', glow: '#6aa0ff' },
    spring:  { label: 'Hot spring', text: 'a steaming hot spring under the stars', glow: '#7fe0d0' },
    beach:   { label: 'Beach at dusk', text: 'a secluded beach at dusk, waves rolling in', glow: '#ff8a7a' },
    library: { label: 'Library after hours', text: 'a dim library after closing, books all around, trying to stay quiet', glow: '#c9a070' },
    neon:    { label: 'Neon motel', text: 'a cheap motel room lit by a buzzing neon sign', glow: '#ff4fd8' },
    cabin:   { label: 'Cabin by the fire', text: 'a log cabin with a crackling fireplace and a storm outside', glow: '#ff7a3a' },
};

// Rhythm sync: how steady the stroke tempo is, 0..1. intervals = seconds between direction reversals.
export function syncScore(intervals) {
    const v = intervals.slice(-6);
    if (v.length < 4) return 0;
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    if (mean < 0.2 || mean > 2.8) return 0;
    const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
    return Math.max(0, Math.min(1, 1 - (sd / mean) * 1.6));
}
// Sweet spot: depth fraction where the receiver is most sensitive; returns 0 cold .. 1 hot.
export function spotHeat(depth01, spot, width = 0.16) {
    return Math.max(0, 1 - Math.abs(depth01 - spot) / width);
}
export function heatWord(h) { return h > 0.7 ? '🔥 hot' : h > 0.35 ? '🌡 warm' : '❄ cold'; }

// ---------------------------------------------------------------------------
// v4.0 fantasy: enchantments (arousal multiplier + report line + canvas glow) and races (report flavour)
// ---------------------------------------------------------------------------
export const ENCHANTS = [
    { id: 'aphro',  icon: '🧪', label: 'Aphrodisiac',       mult: 1.35, glow: '#ff4fa0', line: '{who} is under a potent aphrodisiac, skin flushed and almost painfully sensitive' },
    { id: 'heat',   icon: '🔥', label: 'In heat',           mult: 1.25, glow: '#ff6a3a', line: '{who} is in heat, desperate, needy and dripping with want' },
    { id: 'soul',   icon: '🔗', label: 'Soul-link',         mult: 1.1,  glow: '#b08cff', line: 'their souls are linked, so each feels exactly what the other feels' },
    { id: 'moon',   icon: '🌙', label: 'Moon blessing',     mult: 1.1,  glow: '#9fc4ff', line: 'moonlight empowers them both, making every touch more intense' },
    { id: 'siren',  icon: '🎶', label: 'Siren song',        mult: 1.1,  glow: '#5fe0e0', line: 'a hypnotic siren song hums in the air, making it hard to think of anything else' },
    { id: 'charm',  icon: '✨', label: 'Sensitivity charm', mult: 1.3,  glow: '#ffd36a', line: 'a sensitivity charm makes every nerve on {who} extremely responsive' },
];
export function enchantLines(ids, tok, who) { return ENCHANTS.filter(e => ids.includes(e.id)).map(e => e.line.replaceAll('{who}', who).replaceAll('{poss}', tok.poss)); }
export function enchantMult(ids) { return ENCHANTS.filter(e => ids.includes(e.id)).reduce((m, e) => m * e.mult, 1); }
export function enchantGlow(ids) { const e = ENCHANTS.find(x => ids.includes(x.id)); return e ? e.glow : ''; }

export const RACES = {
    human:    { label: 'Human', trait: '' },
    elf:      { label: 'Elf', trait: 'long pointed ears twitching and flushing with every touch' },
    catfolk:  { label: 'Catfolk', trait: 'ears flicking and a tail curling around everything within reach' },
    foxkin:   { label: 'Fox-kin', trait: 'a fluffy tail swishing and ears pressed flat' },
    wolfkin:  { label: 'Wolf-kin', trait: 'a thick tail wagging, low growls rumbling in the chest' },
    demon:    { label: 'Demon', trait: 'curled horns, a barbed tail wrapping around and a faint glow in the eyes' },
    vampire:  { label: 'Vampire', trait: 'cold skin warming up, fangs showing' },
    dragonkin:{ label: 'Dragonkin', trait: 'warm scales, a heavy tail and small wisps of smoke with every breath' },
    orc:      { label: 'Orc', trait: 'green skin, tusks and a huge frame' },
    slime:    { label: 'Slime', trait: 'a translucent, gooey body rippling and reshaping with each movement' },
    angel:    { label: 'Angel', trait: 'a faint halo and feathered wings trembling' },
    fae:      { label: 'Fae', trait: 'iridescent wings fluttering and a faint glitter on the skin' },
};
export function raceLine(key, name) { const r = RACES[key]; return r && r.trait ? `${name} is ${/^[aeiou]/i.test(r.label) ? 'an' : 'a'} ${r.label.toLowerCase()}: ${r.trait}` : ''; }
