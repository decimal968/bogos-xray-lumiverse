// Pose variants (v4.2). Pure data and helpers, no DOM, checkable in node.
//
// IMPORTANT: a pose does NOT have its own artwork. Every pose rides on one of
// the existing renders (its `base`: pov, side, cowgirl, blowjob, titjob, trib).
// The canvas keeps drawing the base art; the pose changes the label shown in
// the panel and the wording that goes to the model. Poses whose real geometry
// differs a lot from the base art are marked `approx: true` so the panel can
// say so honestly.
//
// Tokens in `tail`: {g} = the giver's name, {r} = the receiver's name.
// Written so they read correctly for any gender and any pronoun setting.

export const POSES = [
    // ---- missionary art (top-down) ----
    { id: 'legs_up',   base: 'pov', label: 'Legs on shoulders',     alt: 'missionary with the receiver\'s legs raised over the giver\'s shoulders',
      tail: '{r} lies on their back with both legs raised over {g}\'s shoulders, hips tilted up so every thrust reaches deeper' },
    { id: 'pinned',    base: 'pov', label: 'Wrists pinned',         alt: 'missionary with the receiver\'s wrists pinned above their head',
      tail: '{r} lies on their back with both wrists pinned above their head by {g}, held in place while it happens' },
    { id: 'pillow',    base: 'pov', label: 'Hips raised (pillow)',  alt: 'missionary with a pillow under the receiver\'s hips',
      tail: '{r} lies on their back with a pillow under their hips, tilting them up to meet {g}' },
    { id: 'folded',    base: 'pov', label: 'Knees pushed back',     alt: 'missionary with the receiver\'s knees pushed back to their chest',
      tail: '{r}\'s knees are pushed back toward their chest, folding them open for {g}' },

    // ---- side art (standing, from behind) ----
    { id: 'bent_over', base: 'side', label: 'Bent over a counter',  alt: 'bent over a counter, taken from behind',
      tail: '{r} is bent over a counter with both hands braced on it while {g} stands behind them' },
    { id: 'wall',      base: 'side', label: 'Pressed to the wall',  alt: 'pressed against a wall, taken from behind',
      tail: '{r} is pressed chest-first against a wall with {g} close behind them' },
    { id: 'arms_held', base: 'side', label: 'Arms held back',       alt: 'standing from behind with the receiver\'s arms held behind their back',
      tail: '{g} holds both of {r}\'s arms behind their back, using them as a handle while standing behind' },
    { id: 'doggy',     base: 'side', label: 'Hands and knees',      alt: 'on hands and knees on the bed, taken from behind', approx: true,
      tail: '{r} is on their hands and knees on the bed with {g} kneeling behind them' },
    { id: 'prone',     base: 'side', label: 'Prone, face down',     alt: 'lying face down, taken from behind', approx: true,
      tail: '{r} lies flat on their stomach with {g} on top and behind them, pressing them into the mattress' },
    { id: 'spoon',     base: 'side', label: 'Spooning',             alt: 'spooning, entering from behind while lying on their sides', approx: true,
      tail: '{r} and {g} lie on their sides, {g} curled around {r}\'s back, entering from behind' },

    // ---- cowgirl art (receiver rides) ----
    { id: 'reverse',   base: 'cowgirl', label: 'Reverse cowgirl',   alt: 'reverse cowgirl, the receiver facing away while riding', approx: true,
      tail: '{r} rides facing away from {g}, back to their chest, while {g} lies back' },
    { id: 'lap',       base: 'cowgirl', label: 'Lap sit (face to face)', alt: 'seated face to face with the receiver in the giver\'s lap', approx: true,
      tail: '{r} sits in {g}\'s lap face to face, arms around each other, rocking instead of bouncing' },
    { id: 'chair',     base: 'cowgirl', label: 'Chair ride',        alt: 'riding while the giver sits in a chair', approx: true,
      tail: '{g} sits in a chair while {r} rides astride, using the chair back for leverage' },
    { id: 'squat',     base: 'cowgirl', label: 'Squatting ride',    alt: 'squatting ride with the receiver\'s feet planted',
      tail: '{r} rides squatting with both feet planted, controlling depth with their thighs while {g} lies back' },

    // ---- blowjob art ----
    { id: 'bj_kneel',  base: 'blowjob', label: 'Kneeling',          alt: 'blowjob with the receiver kneeling',
      tail: '{r} kneels in front of {g}, looking up' },
    { id: 'bj_edge',   base: 'blowjob', label: 'Head over bed edge', alt: 'blowjob with the receiver\'s head hanging over the bed edge', approx: true,
      tail: '{r} lies back with their head tipped over the edge of the bed so {g} can stand and use the straight line of their throat' },
    { id: 'bj_seat',   base: 'blowjob', label: 'Seated, eye contact', alt: 'blowjob with the giver seated and the receiver between their knees',
      tail: '{g} sits back while {r} kneels between their knees, holding eye contact' },

    // ---- titjob art ----
    { id: 'tj_kneel',  base: 'titjob', label: 'Kneeling',           alt: 'titjob with the receiver kneeling',
      tail: '{r} kneels in front of {g}, pressing their chest together around the length' },
    { id: 'tj_strad',  base: 'titjob', label: 'Straddling the chest', alt: 'titjob with the giver straddling the receiver\'s chest', approx: true,
      tail: '{g} straddles {r}\'s chest while {r} lies back and squeezes their breasts together' },

    // ---- tribbing art ----
    { id: 'tb_scissor', base: 'trib', label: 'Scissoring',          alt: 'tribbing, scissoring with interlocked legs',
      tail: '{g} and {r} lie facing each other with their legs interlocked, scissoring' },
    { id: 'tb_face',    base: 'trib', label: 'Face to face',        alt: 'tribbing face to face, one on top',
      tail: '{g} lies on top of {r}, face to face, grinding down against them' },
    { id: 'tb_spoon',   base: 'trib', label: 'Side by side',        alt: 'tribbing while spooning', approx: true,
      tail: '{g} spoons {r} from behind, one leg hooked over their hip, grinding against them' },
];

const BY_ID = new Map(POSES.map(p => [p.id, p]));

/** All poses that ride on `view`'s art. */
export function posesFor(view) {
    return POSES.filter(p => p.base === view);
}

/** The pose for `id`, but only if it belongs to the current view; otherwise null. */
export function resolvePose(id, view) {
    const p = BY_ID.get(String(id || ''));
    return p && p.base === view ? p : null;
}

/**
 * Next / previous pose for a view, cycling through [none, ...poses].
 * Returns the new id ('' = the plain base position).
 */
export function cyclePose(id, view, dir = 1) {
    const ids = ['', ...posesFor(view).map(p => p.id)];
    const i = Math.max(0, ids.indexOf(resolvePose(id, view) ? id : ''));
    return ids[(i + (dir < 0 ? -1 : 1) + ids.length) % ids.length];
}

/** The sentence for the output, with names filled in. Returns '' for no pose. */
export function poseLine(pose, g, r) {
    if (!pose) return '';
    return pose.tail.replaceAll('{g}', g).replaceAll('{r}', r);
}
