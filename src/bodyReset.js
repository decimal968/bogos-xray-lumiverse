// Body-only reset (v4.5.1). Pure data and one pure function, no DOM, checkable in node.
// "Body" means how the two people look and where they are: skin colours, lip colour, body size sliders,
// gender and the position / pose / entry / device. Nothing else: settings, limits, names, text, the Fun,
// Spice and Group tabs, achievements and badges are never touched by it.

export const BODY_KEYS = [
    // skin and look of the body
    'skinHer', 'skinHim', 'customHer', 'customHim', 'lipColor', 'breastSize', 'girth', 'recvGirth',
    // gender (the legacy flags are kept in step with the two gender keys; settings() migrates femaleGiver)
    'giverGender', 'receiverGender', 'boyMode', 'receiverGirl', 'femaleGiver',
    // positioning
    'view', 'pose', 'entry', 'device',
    // v6.0: Clear scene puts the bodies fully back to normal (sizes, types, tightness)
    'penisInches', 'boyPenisInches', 'cockType', 'recvCockType', 'firmness', 'tightness', 'canalTightness', 'canalLength',
];

/** Put every BODY_KEYS entry of `s` back to its value in `defaults`. Returns the keys it changed. */
export function resetBodyKeys(s, defaults, clone = v => v) {
    const changed = [];
    for (const k of BODY_KEYS) {
        if (!(k in defaults)) continue;                 // never invent a default
        const before = JSON.stringify(s[k]);
        s[k] = clone(defaults[k]);
        if (JSON.stringify(s[k]) !== before) changed.push(k);
    }
    return changed;
}
