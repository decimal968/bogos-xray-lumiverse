// Resolves the user's settings into one coherent scene description (v3).
// Single source of truth for: which entry/anatomy is shown, which device the
// giver is using, whether the X-ray window is drawn, and the physics options.
// The renderer, the sim options and the output text all read from this.

import { SCENES, stomachPort } from './scenes.js';
import { PHAL } from './fun.js';

// fantasy cock / strap-on types: look + physical shape (knot, flared head, taper) + size tweaks
export const COCK_TYPES = {
    human:    { label: 'Human' },
    horse:    { label: 'Horse', len: 1.15, girth: 1.1, flare: 1, shaft: '#b98c7c', shaftLine: '#7a4a40', glans: '#d9667f', glansLine: '#a03a58' },
    canine:   { label: 'Canine (knot)', len: 0.9, knot: 1, taper: 0.5, shaft: '#c4505e', shaftLine: '#7e2a38', glans: '#e0707c', glansLine: '#a03a48' },
    knotted:  { label: 'Knotted', knot: 1, shaft: null },
    ribbed:   { label: 'Ribbed', ridges: 1 },
    feline:   { label: 'Feline (barbed)', len: 0.85, girth: 0.8, barbs: 1, shaft: '#e3a8b6', shaftLine: '#a05a70', glans: '#f08fa6', glansLine: '#b04a68' },
    demon:    { label: 'Demon', len: 1.05, barbs: 1, ridges: 1, shaft: '#8a2a52', shaftLine: '#4a1030', glans: '#ff5a5a', glansLine: '#a01c2c', glow: '#ff3050' },
    dragon:   { label: 'Dragon', len: 1.1, scales: 1, flare: 0.6, shaft: '#4fa86a', shaftLine: '#25603a', glans: '#e0b040', glansLine: '#8a6a18' },
    tentacle: { label: 'Tentacle', len: 1.3, girth: 0.85, taper: 1, suckers: 1, shaft: '#7a52d8', shaftLine: '#41268a', glans: '#c9a0ff', glansLine: '#7a52d8', glow: '#9a70ff' },
    alien:    { label: 'Alien (glowing)', ribs: 1, shaft: '#3fc4e6', shaftLine: '#17687e', glans: '#b0f4ff', glansLine: '#3fc4e6', glow: '#4ff0ff' },
    crystal:  { label: 'Crystal', ridges: 1, shaft: '#c4e8ff', shaftLine: '#5a8cb0', glans: '#ffffff', glansLine: '#7aaace', glow: '#ffffff' },
    orc:      { label: 'Orc', len: 1.1, girth: 1.3, ridges: 1, shaft: '#6f8a58', shaftLine: '#3a4a2a', glans: '#b0603a', glansLine: '#6a3018' },
    satyr:    { label: 'Satyr', len: 1.0, girth: 1.0, flare: 1, taper: 0.3, shaft: '#8a5a3a', shaftLine: '#4a2c18', glans: '#c46a5a', glansLine: '#7a3028' },
    slime:    { label: 'Slime', len: 1.1, girth: 0.95, taper: 0.6, suckers: 1, shaft: '#6fe0a8', shaftLine: '#2a8a5a', glans: '#c8ffe4', glansLine: '#4cc088', glow: '#6fffc0' },
    starlight:{ label: 'Starlight', ridges: 1, shaft: '#ffe6a0', shaftLine: '#b08a28', glans: '#fff8d8', glansLine: '#d0a838', glow: '#ffd860' },
    wyvern:   { label: 'Wyvern', len: 1.15, scales: 1, knot: 1, ridges: 1, shaft: '#c4703a', shaftLine: '#6a3412', glans: '#ffb050', glansLine: '#a05a18', glow: '#ff8030' },
    // Phalaean: 7 in main cock that lives inside the body, four 8 in retractable tendrils in slits under the tip
    phalaean: { label: 'Phalaean (tendrils)', phalaean: 1, shaft: '#ff86a8', shaftLine: '#8e2c52', glans: '#ff9db8', glansLine: '#8e2c52' },
};
export const STRAP_COLORS = { pink: '#ff7fb5', black: '#2c2c34', red: '#d8283c', purple: '#8a5ad8', blue: '#3a8ee0', white: '#f2f2f6', gold: '#e6c04a', glitter: '#ff9bd9' };

export const GENDER = { MALE: 'male', FEMALE: 'female', FUTA: 'futa' };
export const DEVICE_LABELS = { cock: 'Cock', finger: 'Fingers', tongue: 'Tongue', strapon: 'Strap-on', none: 'None' };

// extra (non X-ray) scenes: canal centerlines used only to drive stroke motion
export const LOVE_CL = {
    titjob: { P0: { x: 50, y: 52 }, P1: { x: 50, y: 42 }, P2: { x: 50, y: 30 } },
    trib:   { P0: { x: 62, y: 33 }, P1: { x: 52, y: 33 }, P2: { x: 40, y: 33 } },
};

export const isLove = v => v === 'titjob' || v === 'trib';
export const hasCock = g => g === GENDER.MALE || g === GENDER.FUTA;
export const hasPussy = g => g === GENDER.FEMALE || g === GENDER.FUTA;

export function allowedDevices(giverGender, view) {
    let list;
    if (giverGender === GENDER.MALE) list = ['cock', 'finger', 'tongue', 'none'];
    else if (giverGender === GENDER.FEMALE) list = ['finger', 'tongue', 'strapon', 'none'];
    else list = ['cock', 'finger', 'tongue', 'none'];   // futa already has a cock: no strap-on
    if (view === 'blowjob' || view === 'titjob') list = list.filter(d => d === 'cock' || d === 'strapon');
    if (view === 'trib') list = ['none'];
    return list;
}

export function viewAllowed(view, gG, rG) {
    if (view === 'trib') return hasPussy(gG) && hasPussy(rG);
    if (view === 'titjob') return hasPussy(rG) && (hasCock(gG) || hasPussy(gG)); // breasts + a cock or strap-on
    return true;
}

// v4.7: both holes at once. In these views the vaginal and anal canals are drawn together in the one X-ray window.
// The two canals sit very close in scenes.js, so in this mode each is nudged sideways (along the canal normal) to give them room.
// spread = scene units each way; 0 = already apart enough. The vaginal one moves to the +normal side.
export const DUAL_VIEWS = { side: 0, pov: 0, cowgirl: 0 };   // views with two holes; v5.0: no sideways spread any more
export function spreadCenterline(cl, spread, sign) {
    if (!spread) return cl;
    const dx = cl.P2.x - cl.P0.x, dy = cl.P2.y - cl.P0.y, len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * sign * spread, ny = (dx / len) * sign * spread;   // +normal = (-dy, dx) / len
    const mv = p => ({ x: p.x + nx, y: p.y + ny });
    return { P0: mv(cl.P0), P1: mv(cl.P1), P2: mv(cl.P2) };
}

export function resolveScene(s) {
    const gG = s.giverGender, rG = s.receiverGender;
    let view = (SCENES[s.view] || LOVE_CL[s.view]) ? s.view : 'side';
    if (!viewAllowed(view, gG, rG)) view = 'side';

    const allowed = allowedDevices(gG, view);
    let device = allowed.includes(s.device) ? s.device : allowed[0];
    if (view !== 'trib' && s.device === 'auto') device = allowed[0];
    if (view === 'titjob' && device === 'strapon' && hasCock(gG)) device = 'cock';

    let entry;
    if (view === 'blowjob') entry = 'oral';
    else if (view === 'titjob' || view === 'trib') entry = 'none';
    else if (!hasPussy(rG)) entry = 'anal';
    else entry = s.entry === 'anal' ? 'anal' : 'vag';

    const xray = entry !== 'none' && device !== 'none';
    const dev = device;
    let ct = COCK_TYPES[s.cockType] || COCK_TYPES.human;
    if (ct.phalaean && dev !== 'cock') ct = COCK_TYPES.human;       // a strap-on cannot be a Phalaean
    const isPhal = !!ct.phalaean;
    const typed = (dev === 'cock' || dev === 'strapon');
    const radiusScale = (dev === 'finger' ? 0.34 : dev === 'tongue' ? 0.46 : dev === 'strapon' ? 0.95 : 1) * ((dev === 'cock' || dev === 'strapon') ? Math.max(0.05, Math.min(4, s.girth || 1)) * (ct.girth || 1) : 1);
    const penisInches0 = dev === 'finger' ? (s.fingerInches || 2.8) : dev === 'tongue' ? (s.tongueInches || 2.2) : isPhal ? (s.phalMainInches || PHAL.mainInches) : s.penisInches;
    const penisInches = penisInches0 * (typed ? (ct.len || 1) : 1);

    let centerline;
    if (view === 'titjob' || view === 'trib') centerline = LOVE_CL[view];
    else centerline = SCENES[view].cl[entry === 'vag' ? 'vag' : entry === 'anal' ? 'anal' : 'oral'];
    // v5.1: the anal canal runs on up the bowel and ends where it joins the stomach
    if (entry === 'anal' && centerline?.route && SCENES[view]?.stomach) centerline = { ...centerline, route: [...centerline.route, stomachPort(SCENES[view].stomach)] };
    // v5.0: both canals keep their real place (they overlap); only the active one is drawn. Off for new installs.
    // v5.1: always both holes for a receiver with a pussy (each keeps what was done to it); bothHoles is no longer used
    const dual = hasPussy(rG) && xray && (view in DUAL_VIEWS);

    const simOpts = {
        centerline, position: view,
        radiusScale, penisInches,
        knot: typed ? (ct.knot || 0) : 0, flare: typed ? (ct.flare || 0) : 0, taper: typed ? (ct.taper || 0) : 0,
        gut: entry === 'anal',               // v4.8: anal entry fills the stomach
        boyMode: entry !== 'vag',            // no womb / hymen / cervix outside vaginal entry
        virgin: entry === 'vag' ? s.virginMode : false,
        maxDepthPct: s.cervixPenetration && entry === 'vag' ? s.maxDepthPct : 100,
    };

    if (view === 'titjob') { simOpts.tightness = 0.12; simOpts.canalTightness = 0.2; simOpts.penisInches = penisInches * 1.15; }
    if (view === 'trib') { simOpts.tightness = 0.12; simOpts.canalTightness = 0.2; simOpts.penisInches = 6; }

    return {
        view, entry, device, xray, simOpts, dual,
        giverGender: gG, receiverGender: rG,
        giverHasCock: hasCock(gG), giverHasPussy: hasPussy(gG),
        recvHasCock: hasCock(rG), recvHasPussy: hasPussy(rG), recvHasBreasts: hasPussy(rG),
        recvCockInches: s.boyPenisInches, recvGirth: Math.max(0.05, Math.min(4, s.recvGirth || 1)),
        usesCockDevice: dev === 'cock',
        cockType: typed ? (isPhal ? 'phalaean' : (s.cockType === 'phalaean' ? 'human' : (s.cockType || 'human'))) : 'human', giverPhalaean: isPhal && dev === 'cock', recvPhalaean: s.recvCockType === 'phalaean' && hasCock(rG), recvCockType: s.recvCockType || 'human', strapColor: s.strapColor || 'pink',
        pregnant: false, pregMonths: 0, impregnation: false,   // Bogos X-Ray v1: pregnancy removed
        rider: !!SCENES[view]?.rider,
    };
}
