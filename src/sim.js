import { leakFlow } from './fun.js';
// Renderer-agnostic soft-body simulation for the X-ray scene.
// All coordinates are in "scene units": a 100 x 60 viewport, y grows downward.
// Composition: missionary, she is on her back — hips/legs left, shaft enters
// from the lower right angled up-left; womb sits past the canal end.
// The renderer (render2d.js or a future three.js one) only reads state.

const SCENE_W = 100;
const SCENE_H = 60;

// Default canal centerline (side view): from entrance (lower right) up-left.
// Each view supplies its own centerline; the rest of the sim is view-agnostic.
export const CENTERLINES = {
    // standing from behind: entrance at the BASE OF THE BUTT (penetrated from
    // behind), canal runs forward/up into the belly
    side: { P0: { x: 26, y: 45.5 }, P1: { x: 37, y: 42.5 }, P2: { x: 50, y: 34 } },
    pov: { P0: { x: 50, y: 47 }, P1: { x: 49.2, y: 36 }, P2: { x: 48.5, y: 25 } },
};

export function createSim(userOpts = {}) {
    const opts = Object.assign({
        centerline: null,       // {P0,P1,P2} quadratic bezier, entrance -> inner end
        position: 'pov',        // 'pov' (missionary) | 'side' (from behind): cosmetic only
        wallStiffness: 90,      // spring pulling walls back to rest
        wallDamping: 7,         // lower = more jelly overshoot
        neighborStiffness: 150, // wave propagation along the canal
        shaftStiffness: 220,    // how hard the shaft chases the pointer
        shaftDamping: 16,       // slightly underdamped = feels weighty
        jiggleScale: 1.0,       // global body-wobble multiplier
        tightness: 1.0,         // global resistance multiplier (0.5 loose .. 2 vice)
        canalTightness: 1.0,    // rest-closure only: how slowly the shut canal works open (2+ = may never fully gape)
        virgin: false,          // hymen barrier + extra tightness until broken
        blood: true,            // show blood on hymen break
        wombCapacity: 3.0,      // max womb fill (1.0 = 100% .. 10.0 = 1000%)
        penisInches: 10,        // 10in reaches 150% of the DEFAULT depth; shorter can't go as deep
        boyMode: false,         // taker is male (penis + prostate), womb disabled
        gut: false,             // anal entry: deep cum travels up the bowel (cum.colon) into the stomach (cum.gut)
        cumflation: false,      // v5.0: off = the stomach keeps its natural size (1.0) and the belly never swells; on = it stretches up to wombCapacity
        boyPenisInches: 6,      // taker's penis size when boy mode is on (3-10 in)
        maxDepthPct: 150,       // pierced depth ceiling, 100..150 (% of her natural depth)
        radiusScale: 1.0,       // device girth multiplier: cock 1, strap-on ~0.95, tongue ~0.5, finger ~0.38
        canalLength: 1.0,       // vaginal length multiplier (0.7 shallow .. 1.2 deep); scales
                                // her anatomy about the entrance, penis inches stay absolute
    }, userOpts);

    const cl = opts.centerline || CENTERLINES.side;
    // A male taker has no hymen, so virgin mode is meaningless in boy mode.
    if (opts.boyMode) opts.virgin = false;
    // Scale the canal about its entrance: shorter/longer girl, same world.
    const CLEN = Math.max(0.5, Math.min(1.3, opts.canalLength));
    const scalePt = p => ({ x: cl.P0.x + (p.x - cl.P0.x) * CLEN, y: cl.P0.y + (p.y - cl.P0.y) * CLEN });
    const P0 = cl.P0, P1 = scalePt(cl.P1), P2 = scalePt(cl.P2);
    // Station count scales with length so rugae keep their SPACING: a short
    // canal has fewer folds, not shrunken ones.
    // (station count is set below, once the full length is known)
    function bezier(t) {
        const u = 1 - t;
        return {
            x: u * u * P0.x + 2 * u * t * P1.x + t * t * P2.x,
            y: u * u * P0.y + 2 * u * t * P1.y + t * t * P2.y,
        };
    }

    // --- Build stations along the centerline (even arc-length spacing) ---
    const SAMPLES = 120;
    const pts = [];
    let arc = 0;
    for (let i = 0; i <= SAMPLES; i++) {
        const p = bezier(i / SAMPLES);
        if (i > 0) arc += Math.hypot(p.x - pts[i - 1].p.x, p.y - pts[i - 1].p.y);
        pts.push({ p, s: arc });
    }
    // v5.1: the anal canal can run on past P2 along a route (the bowel up to the stomach). The first part (the
    // bezier) stays the reference length that sizes the cock, the prostate and arousal, so a long route only
    // means a long enough cock can go further, not that everything else changes.
    const LREF = arc;
    const ROUTE = Array.isArray(cl.route) ? cl.route : [];
    if (ROUTE.length) {
        const ctrl = [P1, P2, ...ROUTE];
        for (let i = 1; i < ctrl.length - 1; i++) {
            const p0 = ctrl[i - 1], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
            for (let k = 1; k <= 30; k++) {
                const t = k / 30, t2 = t * t, t3 = t2 * t;
                const p = { x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
                            y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3) };
                arc += Math.hypot(p.x - pts[pts.length - 1].p.x, p.y - pts[pts.length - 1].p.y);
                pts.push({ p, s: arc });
            }
        }
    }
    const L = arc; // total canal length
    const N_STATIONS = Math.max(14, Math.min(90, Math.round(26 * CLEN * (L / LREF))));

    const stations = [];
    for (let i = 0; i < N_STATIONS; i++) {
        const target = (i / (N_STATIONS - 1)) * L;
        let k = pts.findIndex(e => e.s >= target);
        if (k < 1) k = 1;
        const a = pts[k - 1], b = pts[k];
        const f = (target - a.s) / Math.max(1e-6, b.s - a.s);
        const pos = { x: a.p.x + (b.p.x - a.p.x) * f, y: a.p.y + (b.p.y - a.p.y) * f };
        let tx = b.p.x - a.p.x, ty = b.p.y - a.p.y;
        const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl; // tangent points inward (up-left)
        let n = { x: -ty, y: tx };                          // normal: "front" side (mons/belly)
        if (i === 0 ? n.y > 0 : (n.x * stations[i - 1].n.x + n.y * stations[i - 1].n.y) < 0) { n.x = -n.x; n.y = -n.y; }   // v5.1: no flip where a long canal turns
        const t = target / L, tr = target / LREF;
        // Rest half-width: nearly-closed slit, flared at the entrance; the bowel past the reference length is a bit wider.
        const rest = 0.55 + 0.3 * Math.sin(Math.PI * Math.min(1, tr)) + 1.6 * Math.exp(-tr * 9) + (tr > 1 ? 0.25 : 0);
        stations.push({
            s: target, t, pos, tan: { x: tx, y: ty }, n,
            rest,
            wt: 0, wb: 0,   // extra displacement beyond rest (front / back)
            vt: 0, vb: 0,   // velocities
            gapT: rest, gapB: rest, // resolved absolute half-widths (renderer reads these)
        });
    }

    const entranceTan = { x: -stations[0].tan.x, y: -stations[0].tan.y }; // points outward (down-right)
    const endTan = stations[stations.length - 1].tan;

    // --- Shaft ---
    const CERVIX_GIVE = 1.2;
    const MAX_NORMAL = L + CERVIX_GIVE;   // normal limit: tip shoving the cervix (100%)
    // Scale: a 10-inch shaft reaches 150% of the DEFAULT-length canal exactly.
    // Anchored to the unscaled length so canalLength changes her, not him:
    // a shallow girl makes the same cock reach relatively deeper.
    const MAX_NORMAL_BASE = LREF / CLEN + CERVIX_GIVE;
    const UNITS_PER_INCH = (MAX_NORMAL_BASE * 1.5 + 2) / 10;
    // Boy mode anatomy: the taker is male — his own cock hangs outside, and a
    // prostate replaces the womb: a walnut-sized gland on the canal wall just
    // inside the entrance, rubbed by shallow grinding.
    const BOY_PENIS_BASE = 3.0;          // base length at 0 inches
    const BOY_PENIS_PER_INCH = 1.6;      // scene units per inch
    // A little way inside the entrance, on the lower (rectal/perineal) wall so
    // it reads as an anatomically placed gland rather than sitting on the roof
    // of the canal. Clear of the lips so the vulva overlay does not bury it, and
    // far enough in to stay inside the X-ray window's clipped area.
    const PROSTATE_AT = Math.max(5.5, Math.min(8.5, LREF * 0.3)); // arc position of the gland
    const PROSTATE_R = 1.5;              // gland radius (scene units)
    const PROSTATE_GRIND_MIN = 0.35;     // min tip speed to count as a grind
    const PROSTATE_GRIND_MAX = 5.0;      // how far past the gland the shaft still rubs it
    const VISIBLE_LEN = Math.max(6, opts.penisInches * UNITS_PER_INCH);
    const BOY_PENIS_LEN = opts.boyMode ? Math.max(2, BOY_PENIS_BASE + opts.boyPenisInches * BOY_PENIS_PER_INCH) : 0;
    // his cock hangs away from the body; the tilt keeps it clear of the giver's
    // shaft (both views) — most of the difference between the views is behind
    // this angle
    const BOY_TILT = opts.position === 'side' ? -1.55 : -0.55;
    const rotate = (v, a) => ({
        x: v.x * Math.cos(a) - v.y * Math.sin(a),
        y: v.x * Math.sin(a) + v.y * Math.cos(a),
    });
    const BOY_DIR = rotate(entranceTan, BOY_TILT);
    const BOY_R = 1.15 + BOY_PENIS_LEN * 0.075; // girth grows a little with length
    const BOY_TIP = { x: P0.x + BOY_DIR.x * BOY_PENIS_LEN, y: P0.y + BOY_DIR.y * BOY_PENIS_LEN };
    const POLY_LEN = VISIBLE_LEN + 3.5;   // polygon runs a bit further, hidden behind the balls
    const BALLS_AT = VISIBLE_LEN + 2.0;   // tip-distance of the balls' center
    const BALLS_R = 5.2;
    const REACH_LIMIT = VISIBLE_LEN - 1.5;                 // he physically can't go deeper than he is long
    const MAX_N_EFF = Math.min(MAX_NORMAL, REACH_LIMIT);   // unpierced ceiling
    const MAX_PIERCED = Math.min(MAX_NORMAL * (Math.max(100, Math.min(150, opts.maxDepthPct)) / 100), REACH_LIMIT);
    const WOMB_TIP_LIMIT = Math.min(L + 4.0, MAX_PIERCED); // cervix open, womb unbroken: just the tip fits in
    const HY_MAX = MAX_NORMAL * 0.25;                       // hymen overstretch limit: 25% depth
    const HY_RANGE = Math.max(0.5, HY_MAX - 2.4);           // stretch span past the membrane's rest position
    const CV_MAX = Math.min(MAX_NORMAL * 1.08, REACH_LIMIT);       // closed cervix flexes inward to 108%
    const WT_MAX = Math.min(WOMB_TIP_LIMIT + 2.5, MAX_PIERCED);    // womb far wall stretches a little further
    const OVER_BREAKS = 10;                                  // overstretches to break any barrier
    const MIN_DEPTH = -13;

    const RS = Math.max(0.15, Math.min(1.5, opts.radiusScale ?? 1));
    const KN = opts.knot || 0, FLR = opts.flare || 0, TPR = opts.taper || 0;
    const bump = (u, c, w) => Math.exp(-((u - c) * (u - c)) / (2 * w * w));
    function shaftRadius(u) {
        let r = rawShaftRadius(u);
        if (KN) r += KN * 1.7 * bump(u, (typeof VISIBLE_LEN === 'number' ? VISIBLE_LEN : 30) - 6, 2.6);   // knot near the base
        if (FLR) r += FLR * 1.0 * bump(u, 2.4, 2.2);                                                       // flared head
        if (TPR) r *= 0.4 + 0.6 * Math.min(1, u / ((typeof VISIBLE_LEN === 'number' ? VISIBLE_LEN : 30) * 0.8));
        return RS * r;
    }
    function rawShaftRadius(u) { // u = distance from tip
        if (u < 0) return 0;
        if (u < 2.6) {                       // glans: circular dome cap to the corona
            const f = u / 2.6;
            return 3.05 * Math.sqrt(Math.max(0.04, 1 - (1 - f) * (1 - f)));
        }
        if (u < 3.8) return 3.05 - 0.5 * ((u - 2.6) / 1.2); // corona dip
        return 2.55 + 0.15 * Math.sin(u * 0.85) + Math.min(0.3, (u - 3.8) * 0.015); // shaft
    }

    // Point on the shaft spine at canal-arc position a (a<0 = outside the body).
    function spinePoint(a) {
        if (a >= 0) {
            const clamped = Math.min(a, L);
            let k = pts.findIndex(e => e.s >= clamped);
            if (k < 0) k = pts.length - 1;
            if (k < 1) k = 1;
            const p0 = pts[k - 1], p1 = pts[k];
            const f = (clamped - p0.s) / Math.max(1e-6, p1.s - p0.s);
            const p = { x: p0.p.x + (p1.p.x - p0.p.x) * f, y: p0.p.y + (p1.p.y - p0.p.y) * f };
            if (a <= L) return p;
            // past the canal end: continue along the end tangent (through the cervix)
            return { x: p.x + endTan.x * (a - L), y: p.y + endTan.y * (a - L) };
        }
        return { x: P0.x + entranceTan.x * -a, y: P0.y + entranceTan.y * -a };
    }

    // Fluid state. mult = volume multiplier of the load being pumped (1 = a human load),
    // visc = viscosity (1 = human), clear = watery clear fluid; leaked = total volume that
    // has left through the entrance; flow = current outflow per second.
    function newCum() {
        return { vag: 0, womb: 0, gut: 0, colon: 0, overflow: 0, leak: 0, spurting: 0, accG: 0, accB: 0, taker: false, giver: false, particles: [], vagCount: 0, wombCount: 0, boyCumCount: 0, boySplash: 0,
            mult: 1, k: 1, multB: 1, kB: 1, visc: 1, viscB: 1, clear: false, leaked: 0, flow: 0, gush: 0, backflow: 0 };
    }

    // --- Dynamic state ---
    const st = {
        d: MIN_DEPTH, dVel: 0, dTarget: MIN_DEPTH,
        cervixOff: 0, cervixVel: 0,          // how far the cervix/womb is shoved inward
        jig: { x: 0, y: 0, vx: 0, vy: 0 },   // whole-body wobble
        womb: { x: 0, y: 0, vx: 0, vy: 0 },  // womb's own jiggle offset
        pierce: false,                        // cervix penetration enabled
        maxDepth: MAX_N_EFF,
        cum: newCum(),
        // --- resistance model (scene-persistent until resetScene) ---
        maxReach: 0,          // frontier: deepest point ever stretched this scene
        loose: 0,             // 0 untouched-tight .. 1 worked loose (cum = lube)
        entrancePopped: false, // the lips' breakaway gate, broken once per scene
        gate: { strain: 0, strainSec: 0, wasActive: false },
        hymen: { present: false, broken: false, strain: 0, strainSec: 0, stretch: 0 },
        hymenOver: 0,         // overstretch counters: 10 trips to the limit breaks the barrier,
        cervixOver: 0,        // and cumming resets all three to zero
        wombOver: 0,
        blood: 0,             // 0..1, fades after a hymen break
        strainAcc: 0,         // seconds spent straining at the frontier (index reads+clears)
        forcing: false,       // womb-slam override: resistance yields to a full-weight thrust
        forcingT: 0,
        cervixHits: 0,        // hard knocks this scene (the cervix itself never gives on its own)
        breakArmed: false,    // one-shot: the next barrier (cervix, then womb) breaks on the next stroke
        wombBroken: false,    // womb depths unlocked (else only the tip fits past the cervix)
        time: 0,
        depthNorm: 0,                         // d / MAX_NORMAL — exceeds 1 inside the womb
        stations, L, LREF, MAX_NORMAL, MIN_DEPTH, CANAL_SCALE: CLEN,
        VISIBLE_LEN, POLY_LEN, BALLS_AT, BALLS_R,
        entrance: P0, entranceTan, endTan,
        shaftRadius, spinePoint, UPI: UNITS_PER_INCH,
        precum: 0, precumVisc: 1,
        spine: [],       // sampled {pos, r, u} tip -> base, rebuilt each frame
        ballsCenter: { x: 0, y: 0 },
        ballsArc: MIN_DEPTH - BALLS_AT, // balls' own arc position (floppy, lags the shaft)
        ballsVel: 0,
        ballsPerp: 0,    // perpendicular swing offset
        ballsPerpVel: 0,
        ballsSquash: 0,  // 0..1 squash against the vulva (the lips are a hard wall)
        inside: false,
        boyPenisLen: BOY_PENIS_LEN,
        boyMode: opts.boyMode,
        // his own cock, drawn outside the body (both renderers read this)
        boyPenis: {
            base: { x: P0.x, y: P0.y },
            dir: BOY_DIR,
            tip: BOY_TIP,
            len: BOY_PENIS_LEN,
            r: BOY_R,
            tilt: BOY_TILT,
            position: opts.position,
        },
        // prostate gland (boy mode): a bump on the belly-side wall near the
        // entrance; press/grind drive the renderer's pulse
        prostate: {
            at: PROSTATE_AT,
            r: PROSTATE_R,
            press: 0,     // 0..1 contact pressure (rises while grinding)
            grind: 0,     // 0..1 smoothed "is being ground" flag
            grinds: 0,    // grind events this scene
            cool: 0,      // event cooldown
            pos: { x: P0.x, y: P0.y },
            n: { x: 0, y: -1 },
            ang: 0,
            gap: 0,
        },
    };

    // --- Events ---
    const listeners = {};
    function on(type, cb) { (listeners[type] ??= []).push(cb); }
    function emit(type, payload) { (listeners[type] || []).forEach(cb => cb(payload)); }

    // Stroke detection
    let dir = 0, lastReversalD = st.d, travel = 0, strokeStartTime = 0;
    let poppedThrough = false;
    let lastSlapT = -1;
    let hymenAtLimit = false, cervixAtLimit = false, wombAtLimit = false;
    // perpendicular swing direction for the balls (world-down-ish)
    let ballsPerpDir = { x: -entranceTan.y, y: entranceTan.x };
    if (ballsPerpDir.y < 0) ballsPerpDir = { x: -ballsPerpDir.x, y: -ballsPerpDir.y };

    function setTarget(sceneDepth) {
        st.dTarget = Math.max(MIN_DEPTH, Math.min(st.maxDepth, sceneDepth));
    }
    function nudgeTarget(delta) { setTarget(st.dTarget + delta); }

    function updateMaxDepth() {
        if (opts.boyMode) {
            // there is no womb to enter: the tip can press the canal's end wall
            // (100%) but never pass it, and never reach past the shaft itself
            st.maxDepth = Math.min(REACH_LIMIT, MAX_NORMAL);
            return;
        }
        st.maxDepth = !st.pierce ? CV_MAX : (st.wombBroken ? MAX_PIERCED : WT_MAX);
    }

    function setPierce(onOff) {
        st.pierce = opts.boyMode ? false : !!onOff; // boy mode has no cervix/womb
        updateMaxDepth();
        if (!st.pierce) {
            st.dTarget = Math.min(st.dTarget, MAX_N_EFF);
            poppedThrough = false;
        }
    }

    function setVirgin(onOff) {
        // a male taker has no hymen: swallow the request rather than render one
        opts.virgin = !!onOff && !opts.boyMode;
        // enabling mid-scene while already past the membrane is too late
        if (opts.virgin && !st.hymen.broken && st.d > 2.0) st.hymen.broken = true;
        if (!opts.virgin) st.hymen.present = false;
    }

    function resetScene() {
        resetFluids();
        st.maxReach = 0;
        st.loose = 0;
        st.entrancePopped = false;
        st.gate = { strain: 0, strainSec: 0, wasActive: false };
        st.hymen = {
            present: opts.virgin && !opts.boyMode, // a male taker has no hymen
            broken: false, strain: 0, strainSec: 0, stretch: 0,
        };
        st.hymenOver = 0;
        st.cervixOver = 0;
        st.wombOver = 0;
        hymenAtLimit = cervixAtLimit = wombAtLimit = false;
        st.blood = 0;
        st.strainAcc = 0;
        st.cervixHits = 0;
        st.breakArmed = false;
        st.wombBroken = false;
        st.prostate.press = 0;
        st.prostate.grind = 0;
        st.prostate.grinds = 0;
        st.prostate.cool = 0;
        updateMaxDepth();
    }

    // Slam all the way through into the womb and cum on arrival — a scripted
    // full-weight thrust that resistance yields to (unlike pointer dragging).
    function armBreak() {
        if (opts.boyMode) { st.breakArmed = true; return; }
        if (st.hymen.present || !st.pierce || !st.wombBroken) st.breakArmed = true;
    }

    function slamToWomb() {
        if (opts.boyMode) { ejaculate(); return; }
        st.wombBroken = true; // a full-weight slam claims everything
        setPierce(true);
        st.dTarget = Math.min(L + 6.0, MAX_PIERCED - 0.1);
        st.forcing = true;
        st.forcingT = 0;
    }

    // `kind` selects who finishes:
    //   undefined  - the natural default (giver in female mode, taker in boy mode)
    //   'giver'    - the giver's load inside the receiver
    //   'taker'    - the taker's own penile load (boy mode only)
    //   'both'     - both at once
    //   mods: { giver: {amount, visc, clear}, taker: {amount, visc, clear} } - volume / viscosity of each load
    function ejaculate(kind, mods) {
        if (st.cum.spurting > 0) return;
        let taker = false, giver = false;
        if (kind === 'taker') taker = !!opts.boyMode;
        else if (kind === 'giver') giver = true;
        else if (kind === 'both') { giver = true; taker = !!opts.boyMode; }
        else if (opts.boyMode) taker = true;
        else giver = true;
        if (!taker && !giver) return;
        const mg = (mods && mods.giver) || {}, mt = (mods && mods.taker) || {};
        const amtG = Math.max(0.02, Math.min(8, mg.amount ?? 1)), amtB = Math.max(0.02, Math.min(8, mt.amount ?? 1));
        // a bigger load lasts longer (k) and each particle carries amount / k, so the total volume is exactly `amount`
        const kG = Math.max(0.45, Math.min(2.5, 0.55 + 0.45 * amtG)), kB = Math.max(0.45, Math.min(2.5, 0.55 + 0.45 * amtB));
        st.cum.mult = amtG; st.cum.k = kG; st.cum.multB = amtB; st.cum.kB = kB;
        const vG = Math.max(0.1, Math.min(4, mg.visc ?? 1));
        if (giver) {
            const have = st.cum.vag + st.cum.womb, add = 0.9 * amtG;
            st.cum.visc = have + add > 0 ? (st.cum.visc * have + vG * add) / (have + add) : vG;   // fluid already inside mixes in
            st.cum.clear = !!mg.clear && have < 0.05;
        }
        st.cum.viscB = Math.max(0.1, Math.min(4, mt.visc ?? 1));
        st.cum.spurting = 2.1 * Math.max(giver ? kG : 0, taker ? kB : 0, 0.45);
        st.cum.accG = 0;
        st.cum.accB = 0;
        st.cum.tG = 0; st.cum.tB = 0;
        st.cum.taker = taker;
        st.cum.giver = giver;
        st.hymenOver = 0; // release resets all overstretch progress
        st.cervixOver = 0;
        st.wombOver = 0;
        if (giver) {
            const where = (st.pierce && st.d > L + 1.5) ? 'womb' : 'vagina';
            if (where === 'womb') st.cum.wombCount++;
            else st.cum.vagCount++;
            emit('cum', { where, boy: false });
        }
        if (taker) {
            st.cum.boyCumCount = (st.cum.boyCumCount || 0) + 1;
            emit('cum', { where: 'penis', boy: true });
        }
        // a couple of body shudders
        st.jig.vx += stations[0].tan.x * 8 * opts.jiggleScale;
        st.jig.vy += stations[0].tan.y * 8 * opts.jiggleScale;
    }

    function resetFluids() {
        st.cum = newCum();
        st.precum = 0;
        st.boyCumCount = 0;
    }

    function step(dt) {
        st.time += dt;

        // Shaft depth spring (gives the pointer motion weight)
        const k = opts.shaftStiffness, c = opts.shaftDamping;

        // ================= resistance model =================
        st.hymen.present = opts.virgin && !st.hymen.broken;
        const virginMul = st.hymen.present ? 1.6 : 1;
        const tight = opts.tightness * (1 - st.loose * 0.75) * virginMul;

        // Grip: every rib of wall in contact drags on the shaft — the deeper
        // you are, the more wall is gripping, the harder every motion gets.
        // A womb-slam (forcing) is his full weight: resistance mostly yields.
        const resistMul = st.forcing ? 0.06 : 1;
        const contactFrac = Math.max(0, Math.min(1, st.d / L));
        const grip = contactFrac * tight * resistMul;
        let pull = k * (st.dTarget - st.d);
        if (pull > 0) pull /= (1 + 1.6 * grip); // pushing deeper takes real effort
        let force = pull;
        let extraDrag = 0; // barrier-overstretch molasses (hymen/cervix/womb)
        if (st.forcing && st.dTarget > st.d) force += 500;

        // 1) Entry gate: the lips resist the first push of the scene.
        //    A breakaway: pushing builds strain, strain weakens the gate, pop.
        //    (A slip/squeeze "teasing stage" variant was tried and parked;
        //    it is not part of this build.)
        if (!st.entrancePopped) {
            const inZone = st.d > -0.8 && st.d < 1.6;
            const pushing = st.dTarget > st.d + 0.3;
            if (inZone && pushing) {
                const push = k * (st.dTarget - st.d);
                const gateHold = Math.max(0, 240 * opts.tightness * virginMul * (1 - st.gate.strain)) * resistMul;
                force -= gateHold;
                st.gate.strain = Math.min(1, st.gate.strain + push * dt / (900 * opts.tightness * virginMul));
                st.gate.strainSec += dt;
                st.gate.wasActive = true;
            } else if (st.gate.wasActive && st.dTarget < st.d - 1) {
                st.gate.wasActive = false;
                st.gate.strain *= 0.5;
                emit('gate_retreat', {});
            }
            if (st.d >= 1.6) {
                st.entrancePopped = true;
                emit('gate_pop', { strainSec: st.gate.strainSec });
                st.jig.vx += stations[0].tan.x * 4 * opts.jiggleScale;
                st.jig.vy += stations[0].tan.y * 4 * opts.jiggleScale;
            }
        }

        // 2) Hymen (virgin mode): a membrane just inside the entrance. It
        //    overstretches to 25% depth — deliciously draggy the deeper it
        //    stretches — and tears after 10 trips to its limit (the counter
        //    resets when he cums). Armed break / womb slam still go through.
        if (st.hymen.present) {
            const HX = 2.4;
            if (st.d > HX) {
                const over = st.d - HX;
                // live stretch follows the tip (springs back when he retreats)
                st.hymen.stretch += (Math.min(HY_RANGE, over) - st.hymen.stretch) * Math.min(1, dt * 14);
                force -= 450 * opts.tightness * over * resistMul;
                extraDrag += 150 * Math.min(1, over / HY_RANGE) * opts.tightness * resistMul;
                st.hymen.strainSec += dt;
                // overstretch counting: reaching the limit counts once per push
                if (st.d >= HY_MAX - 0.15) {
                    if (!hymenAtLimit && st.dVel > 1) {
                        hymenAtLimit = true;
                        st.hymenOver++;
                        emit('hymen_strain', { count: st.hymenOver });
                    }
                } else if (st.d < HY_MAX - 1.2) {
                    hymenAtLimit = false;
                }
                const overworn = st.hymenOver >= 10;
                if (st.breakArmed || st.forcing || overworn) {
                    if (st.breakArmed) st.breakArmed = false;
                    st.hymen.broken = true;
                    st.hymen.present = false;
                    emit('hymen_break', {
                        method: st.forcing ? 'thrust'
                            : overworn ? 'overstretch'
                                : st.dVel > 30 ? 'thrust' : 'pressure',
                        strainSec: st.hymen.strainSec,
                    });
                    if (opts.blood) st.blood = 1;
                    st.jig.vx += stations[0].tan.x * 10 * opts.jiggleScale;
                    st.jig.vy += stations[0].tan.y * 10 * opts.jiggleScale;
                    st.womb.vx += endTan.x * 3 * opts.jiggleScale;
                    st.womb.vy += endTan.y * 3 * opts.jiggleScale;
                } else if (st.d > HY_MAX) {
                    // hard cap: stretched to its absolute limit, it holds
                    st.d = HY_MAX;
                    if (st.dVel > 0) st.dVel *= -0.2;
                }
            } else {
                st.hymen.stretch *= Math.max(0, 1 - 3 * dt);
            }
        }

        // Boy mode: the prostate sits on the wall just inside the entrance, so
        // shallow grinding rubs it. Contact builds pressure (the renderer shows
        // the gland swell); each fresh grind counts as one transcription event.
        if (opts.boyMode) {
            const pr = st.prostate;
            pr.cool = Math.max(0, pr.cool - dt);
            const overGland = st.d > PROSTATE_AT - PROSTATE_R;
            const inReach = st.d < PROSTATE_AT + PROSTATE_GRIND_MAX;
            const speed = Math.abs(st.dVel);
            const grinding = overGland && inReach && speed > PROSTATE_GRIND_MIN;
            pr.grind += ((grinding ? 1 : 0) - pr.grind) * Math.min(1, dt * 3.5);
            const pressTarget = grinding ? Math.min(1, 0.3 + speed / 7) : 0;
            pr.press += (pressTarget - pr.press) * Math.min(1, dt * (pressTarget > pr.press ? 7 : 1.5));
            if (grinding && pr.cool <= 0) {
                pr.cool = 1.2 + Math.random() * 0.6;
                pr.grinds++;
                emit('prostate_grind', { press: pr.press, grinds: pr.grinds });
            }
        }

        // 3) Frontier: heavy resistance past the deepest-ever point; sustained
        //    pressure creeps it forward, wiggling near it works much faster.
        if (st.d > st.maxReach && st.d > 1.0) {
            const depthFactor = 0.35 + 0.65 * Math.min(1, st.maxReach / LREF);
            force -= 260 * tight * depthFactor * Math.min(1, (st.d - st.maxReach) / 1.5) * resistMul;
            if (st.dTarget > st.d) {
                const wiggle = (st.time - strokeStartTime < 1.2) ? 2.2 : 1;
                st.maxReach = Math.min(st.d + 0.01,
                    st.maxReach + dt * 1.1 * wiggle / (depthFactor * Math.max(0.4, tight)));
                st.strainAcc += dt;
            }
            // a truly overpowering push registers the ground it took
            st.maxReach = Math.max(st.maxReach, st.d - 1.8);
        }

        // 4) Slow warm-up: time spent inside gradually loosens her
        if (st.inside) st.loose = Math.min(1, st.loose + dt * 0.0012);

        // --- Balls: floppy, and the vulva is a hard wall they can't pass ---
        const ballsAnchor = st.d - BALLS_AT;          // where rigid attachment wants them
        const ballsLimit = -BALLS_R * 0.85;           // lips plane: balls-deep = pressed + squashed
        const ballsTarget = Math.min(ballsAnchor, ballsLimit);
        const bAcc = 90 * (ballsTarget - st.ballsArc) - 7 * st.ballsVel;
        st.ballsVel += bAcc * dt;
        st.ballsArc += st.ballsVel * dt;
        if (st.ballsArc > ballsLimit) {
            if (st.ballsVel > 9 && st.time - lastSlapT > 0.15) {
                lastSlapT = st.time;
                emit('slap', { speed: st.ballsVel });
                st.jig.vx += stations[0].tan.x * 2.5 * opts.jiggleScale;
                st.jig.vy += stations[0].tan.y * 2.5 * opts.jiggleScale;
            }
            st.ballsArc = ballsLimit;
            st.ballsVel *= -0.25;
        }
        // squash against the lips when the shaft drives past what they can follow
        const press = Math.max(0, ballsAnchor - ballsLimit);
        const squashTarget = Math.min(1, press / 4);
        st.ballsSquash += (squashTarget - st.ballsSquash) * Math.min(1, dt * 12);
        // perpendicular flop: swings against shaft motion, settles back
        const pAcc = -55 * st.ballsPerp - 6 * st.ballsPerpVel - st.dVel * 0.5;
        st.ballsPerpVel += pAcc * dt;
        st.ballsPerp = Math.max(-2.2, Math.min(2.2, st.ballsPerp + st.ballsPerpVel * dt));

        // blood fades
        if (st.blood > 0) st.blood = Math.max(0, st.blood - dt * 0.012);

        // womb-slam: claim the ground taken, cum the moment we arrive
        if (st.forcing) {
            st.forcingT += dt;
            st.maxReach = Math.max(st.maxReach, st.d);
            if (st.d >= Math.min(L + 4.5, MAX_PIERCED - 0.6) || st.forcingT > 6) {
                st.forcing = false;
                st.forcingT = 0;
                ejaculate();
            }
        }
        // ====================================================

        if (!opts.boyMode) {
        if (!st.pierce) {
            // cervix: firm wall that can be forced to flex/overstretch inward
            const ov = st.d - (L - 1.0);
            if (ov > 0 && st.dTarget > st.d) force -= ov * 240 * resistMul;
            const oster = st.d - MAX_NORMAL;
            if (oster > 0) {
                force -= 420 * opts.tightness * oster * resistMul;
                extraDrag += 130 * Math.min(1, oster / Math.max(0.5, CV_MAX - MAX_NORMAL)) * opts.tightness * resistMul;
            }
            if (st.d >= CV_MAX - 0.15) {
                if (!cervixAtLimit && st.dVel > 1) {
                    cervixAtLimit = true;
                    st.cervixOver++;
                    emit('cervix_strain', { count: st.cervixOver });
                    if (st.cervixOver >= OVER_BREAKS) {
                        setPierce(true);
                        emit('cervix_breach', { hits: st.cervixHits });
                        st.jig.vx += stations[0].tan.x * 10 * opts.jiggleScale;
                        st.jig.vy += stations[0].tan.y * 10 * opts.jiggleScale;
                        st.womb.vx += endTan.x * 6 * opts.jiggleScale;
                        st.womb.vy += endTan.y * 6 * opts.jiggleScale;
                    }
                }
            } else if (st.d < CV_MAX - 1.2) {
                cervixAtLimit = false;
            }
        } else if (st.pierce && !st.wombBroken) {
            // womb far wall: stretches past the tip-limit, counts trips
            const ov = st.d - WOMB_TIP_LIMIT;
            if (ov > 0) {
                force -= 420 * opts.tightness * ov * resistMul;
                extraDrag += 130 * Math.min(1, ov / Math.max(0.5, WT_MAX - WOMB_TIP_LIMIT)) * opts.tightness * resistMul;
            }
            if (st.d >= WT_MAX - 0.15) {
                if (!wombAtLimit && st.dVel > 1) {
                    wombAtLimit = true;
                    st.wombOver++;
                    emit('womb_strain', { count: st.wombOver });
                    if (st.wombOver >= OVER_BREAKS) {
                        st.wombBroken = true;
                        updateMaxDepth();
                        emit('womb_breach', {});
                        st.jig.vx += stations[0].tan.x * 10 * opts.jiggleScale;
                        st.jig.vy += stations[0].tan.y * 10 * opts.jiggleScale;
                        st.womb.vx += endTan.x * 7 * opts.jiggleScale;
                        st.womb.vy += endTan.y * 7 * opts.jiggleScale;
                    }
                }
            } else if (st.d < WT_MAX - 1.2) {
                wombAtLimit = false;
            }
        }
        if (st.pierce && !poppedThrough && st.d > L - 1.0 && st.d < L + 1.2 && st.dTarget > st.d) {
            // pushing through the cervix: strong resistance until it gives.
            // An armed break is a determined stroke — the mouth mostly yields
            // (otherwise high tightness can make the armed break unreachable).
            force -= (st.d - (L - 1.0)) * 300 * resistMul * (st.breakArmed ? 0.35 : 1);
        }
        }
        st.dVel += force * dt;
        // rib-by-rib drag (+ hymen molasses): implicit, stays stable
        st.dVel /= (1 + (c + 90 * grip + extraDrag + (st.inside && st.contract > 0 ? 60 * Math.min(1, st.contract) : 0)) * dt);   // v6.0: contractions grip the shaft
        const prevD = st.d;
        st.d += st.dVel * dt;
        if (st.d > st.maxDepth) { st.d = st.maxDepth; if (st.dVel > 0) st.dVel *= -0.25; }
        if (st.d < MIN_DEPTH) { st.d = MIN_DEPTH; st.dVel = 0; }
        st.depthNorm = Math.max(0, Math.min(1.6, st.d / MAX_NORMAL));

        // Insert / withdraw / deep / cervix-pop events
        const wasInside = st.inside;
        st.inside = st.d > 0.5;
        if (st.inside && !wasInside) emit('insert', { speed: st.dVel });
        if (!st.inside && wasInside) emit('withdraw', {});
        if (!opts.boyMode) {
        if (!st.pierce && st.d > L - 1.0 && prevD <= L - 1.0) {
            if (st.dVel > 14) {
                st.cervixHits++;
                emit('deep', { speed: st.dVel, count: st.cervixHits });
                st.womb.vx += endTan.x * st.dVel * 0.14 * opts.jiggleScale;
                st.womb.vy += endTan.y * st.dVel * 0.14 * opts.jiggleScale;
            }
            // the cervix is unbreakable — unless a break was armed for this stroke
            if (st.breakArmed) {
                st.breakArmed = false;
                setPierce(true);
                emit('cervix_breach', { hits: st.cervixHits });
                st.jig.vx += stations[0].tan.x * 10 * opts.jiggleScale;
                st.jig.vy += stations[0].tan.y * 10 * opts.jiggleScale;
                st.womb.vx += endTan.x * 6 * opts.jiggleScale;
                st.womb.vy += endTan.y * 6 * opts.jiggleScale;
            }
        }
        // womb depths: unbreakable too — the tip presses its far wall until armed
        if (st.pierce && !st.wombBroken && st.d > WOMB_TIP_LIMIT - 0.5 && prevD <= WOMB_TIP_LIMIT - 0.5) {
            st.womb.vx += endTan.x * Math.max(0, st.dVel) * 0.1 * opts.jiggleScale;
            st.womb.vy += endTan.y * Math.max(0, st.dVel) * 0.1 * opts.jiggleScale;
            if (st.breakArmed) {
                st.breakArmed = false;
                st.wombBroken = true;
                updateMaxDepth();
                emit('womb_breach', {});
                st.jig.vx += stations[0].tan.x * 10 * opts.jiggleScale;
                st.jig.vy += stations[0].tan.y * 10 * opts.jiggleScale;
                st.womb.vx += endTan.x * 7 * opts.jiggleScale;
                st.womb.vy += endTan.y * 7 * opts.jiggleScale;
            }
        }
        if (st.pierce && !poppedThrough && st.d > L + 1.2) {
            poppedThrough = true;
            emit('cervix_pop', {});
            st.womb.vx += endTan.x * 5 * opts.jiggleScale;
            st.womb.vy += endTan.y * 5 * opts.jiggleScale;
        }
        if (st.pierce && poppedThrough && st.d < L - 1.5) poppedThrough = false;
        } else if (st.d > L - 0.8 && prevD <= L - 0.8 && st.dVel > 1.5) {
        // Boy mode: no cervix — every stroke that reaches the canal's end wall
        // hammers it. That is the deep hit reported in the summary.
        st.cervixHits++;
        emit('deep', { speed: st.dVel, count: st.cervixHits, boy: true });
        }

        if (!opts.boyMode) {
        // Cervix/womb pushed by deep contact
        const cForced = Math.max(0, st.d - (L - 1.2)) * (st.pierce ? 0.55 : 1.1);
        const cAcc = 130 * (cForced - st.cervixOff) - 9 * st.cervixVel;
        st.cervixVel += cAcc * dt; st.cervixOff += st.cervixVel * dt;
        }

        // Stroke detection (reversals with hysteresis)
        const v = st.dVel;
        const newDir = v > 1.5 ? 1 : v < -1.5 ? -1 : dir; // lower threshold: gripped strokes are slow
        if (newDir !== dir && dir !== 0) {
            travel = Math.abs(st.d - lastReversalD);
            // low threshold: tiny wiggles/tip-teasing count as strokes too
            // (kept just above the spring's own settling overshoot)
            if (travel > 1.2) {
                if (dir === 1) { // was moving inward, now out: one stroke completed
                    const dur = Math.max(0.05, st.time - strokeStartTime);
                    emit('stroke', {
                        peak: Math.max(0, Math.min(1.6, st.d / MAX_NORMAL)),
                        travel: travel / MAX_NORMAL,
                        speed: travel / dur,
                        zone: opts.boyMode
                            ? (st.d > L - 0.8 ? 'boyEnd' : 'canal')
                            : !st.pierce
                                ? (st.d > MAX_NORMAL - 0.3 ? 'cervix' : 'canal')
                                : (st.d > L + 1.5 ? (st.wombBroken ? 'womb' : 'wombTip') : 'canal'),
                    });
                    st.loose = Math.min(1, st.loose + travel * 0.0045); // strokes work her open
                } else if (dir === -1) { // was pulling out, now pushing back: one pull-back completed
                    const dur = Math.max(0.05, st.time - strokeStartTime);
                    emit('outstroke', {
                        from: Math.max(0, Math.min(1.6, lastReversalD / MAX_NORMAL)),
                        to: Math.max(0, Math.min(1.6, st.d / MAX_NORMAL)),
                        travel: travel / MAX_NORMAL,
                        speed: travel / dur,
                    });
                }
                lastReversalD = st.d;
                strokeStartTime = st.time;
                const imp = Math.min(1.4, Math.abs(v) * 0.02) * opts.jiggleScale;
                st.jig.vx += stations[0].tan.x * imp * 8;
                st.jig.vy += stations[0].tan.y * imp * 8;
            }
        }
        if (dir === 0 && newDir !== 0) { lastReversalD = st.d; strokeStartTime = st.time; }
        dir = newDir;

        // Body jiggle spring
        st.jig.vx += (-30 * st.jig.x - 4 * st.jig.vx) * dt;
        st.jig.vy += (-30 * st.jig.y - 4 * st.jig.vy) * dt;
        st.jig.x += st.jig.vx * dt; st.jig.y += st.jig.vy * dt;

        if (!opts.boyMode) {
        // Womb jiggle spring (softer, slower than the body)
        st.womb.vx += (-45 * st.womb.x - 4.5 * st.womb.vx) * dt;
        st.womb.vy += (-45 * st.womb.y - 4.5 * st.womb.vy) * dt;
        st.womb.x += st.womb.vx * dt; st.womb.y += st.womb.vy * dt;
        }

        // --- Fluids ---
        const cum = st.cum;
        // Decrement first but keep the flags for this frame, so the final
        // batch still spawns exactly like the old single-stream code did.
        if (cum.spurting > 0) cum.spurting -= dt;
        // Giver: his load pumped into the canal (or womb when pierced).
        cum.tG = (cum.tG || 0) + dt; cum.tB = (cum.tB || 0) + dt;
        if (cum.giver && cum.tG < 2.1 * cum.k) {
            cum.accG += dt;
            while (cum.accG > 0.05) {
                cum.accG -= 0.05;
                cum.particles.push({
                    a: Math.max(0.5, st.d - 0.8),
                    v: (24 + Math.random() * 12) / Math.sqrt(cum.visc || 1),
                    r: (0.45 + Math.random() * 0.4) * (0.85 + 0.15 * (cum.visc || 1)),
                    vol: cum.mult / cum.k,
                    womb: st.pierce && st.d > L + 1.5,
                });
            }
        }
        // Taker (boy mode): his own cock sprays semen from the tip.
        if (cum.taker && cum.tB < 2.1 * cum.kB) {
            cum.accB += dt;
            while (cum.accB > 0.05) {
                cum.accB -= 0.05;
                const dir = rotate(BOY_DIR, (Math.random() - 0.5) * 0.85);
                const speed = (10 + Math.random() * 12) / Math.sqrt(cum.viscB || 1);
                cum.particles.push({
                    boy: true,
                    x: BOY_TIP.x + dir.x * 0.5,
                    y: BOY_TIP.y + dir.y * 0.5,
                    vx: dir.x * speed,
                    vy: dir.y * speed - 2.5,
                    r: (0.4 + Math.random() * 0.4) * (0.85 + 0.15 * (cum.viscB || 1)),
                    vol: cum.multB / cum.kB,
                    life: 0.5 + Math.random() * 0.55,
                });
            }
        }
        if (cum.spurting <= 0) {
            cum.spurting = 0;
            cum.taker = false;
            cum.giver = false;
        }
        const vagCap = Math.min(4, 1.8 + 0.6 * Math.max(0, cum.mult - 1));   // v5.0: hoisted, the bowel and overflow code below use it too
        for (let i = cum.particles.length - 1; i >= 0; i--) {
            const p = cum.particles[i];
            if (p.boy) {
                // External spray: arcs under gravity and lands on the belly
                // (missionary) or drips off onto the thigh/sheet (side view).
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.vy += 20 * dt;                       // gravity
                p.vx *= (1 - 1.8 * dt);
                p.vy *= (1 - 1.8 * dt);
                p.life -= dt;
                if (p.life <= 0 || p.y > BOY_TIP.y + 9) {
                    cum.particles.splice(i, 1);
                    cum.boySplash = Math.min(2.5, cum.boySplash + 0.05 * (p.vol || 1)); // landed
                }
                continue;
            }
            p.a += p.v * dt;
            p.v *= (1 - Math.min(0.9, 2.2 * Math.sqrt(cum.visc || 1) * dt));
            let done = false;
            // a sealed hymen blocks fluid too: cum pools in the small
            // vestibule before the membrane and can't go further
            if (st.hymen.present && p.a > 2.4 + st.hymen.stretch) {
                cum.vag = Math.min(0.35, cum.vag + 0.03);
                cum.particles.splice(i, 1);
                continue;
            }
            if (p.womb) {
                // ~0.75 per load; the cap is configurable up to 10x capacity. v5.0: what does not fit goes back
                // through the cervix into the canal (and so out of the entrance) instead of vanishing.
                if (p.a > L + 3.5) {
                    const add = 0.018 * (p.vol || 1), room = Math.max(0, opts.wombCapacity - cum.womb);
                    cum.womb += Math.min(add, room); if (add > room) addCanal(add - room, vagCap);
                    done = true;
                }
            } else if (opts.gut && p.a > L - 2.2) {
                // v5.1: the tip is at the stomach: the load goes straight in (what does not fit backs up the canal)
                const add = 0.038 * (p.vol || 1), room = Math.max(0, stomachCap() - cum.gut);
                cum.gut += Math.min(add, room); if (add > room) addCanal(add - room, vagCap);
                done = true;
            } else if (p.a > L - 0.6 || p.v < 3) {
                // ~0.9 per load, cap 1.8 (v5.0: past the cap it gushes out instead of vanishing)
                addCanal(0.022 * (p.vol || 1), vagCap); done = true;
                // v5.0: anal: the deepest part of the load is pushed on up the bowel; it reaches the stomach over time (see below)
                if (opts.gut) { const add = 0.016 * (p.vol || 1), room = Math.max(0, 1 - cum.colon); cum.colon += Math.min(add, room); if (add > room) addCanal(add - room, vagCap); }
                st.loose = Math.min(1, st.loose + 0.0035 * Math.min(2, p.vol || 1)); // cum is lube
            }
            if (done) cum.particles.splice(i, 1);
        }
        if (!opts.boyMode) {
            // a full vagina seeps a little through the cervix — and even an
            // intact hymen lets a thin trickle past (~3% womb per load, slowly)
            if (st.hymen.present) {
                const seepCap = Math.min(0.12, 0.03 * cum.vagCount);
                if (cum.vag > 0.15 && cum.womb < seepCap) cum.womb = Math.min(seepCap, cum.womb + dt * 0.004);
            } else if (cum.vag > 0.55 && cum.womb < 0.3) {
                cum.womb = Math.min(0.3, cum.womb + dt * 0.012);
            }
            // ...an overfilled womb backflows out through the cervix...
            if (cum.womb > 1.15) cum.vag = Math.min(1.8, cum.vag + dt * 0.06);
        }
        // v5.0: the bowel. Fluid in the colon travels on into the stomach (thick fluid slower). The stomach holds 1.0 at its
        // natural size; with cumflation it stretches up to wombCapacity. When both are full the colon backs up into the
        // rectum, and the canal leak below pours it out of the entrance.
        if (opts.gut) {
            const cap = stomachCap(), v = Math.sqrt(cum.visc || 1);
            if (cum.colon > 0.01) {
                const want = dt * (0.03 + 0.1 * cum.colon) / v, move = Math.min(cum.colon, want, Math.max(0, cap - cum.gut));
                cum.colon -= move; cum.gut += move;
                if (cum.gut >= cap - 1e-4 && cum.colon > 0.85) { const back = Math.min(cum.colon - 0.85, dt * 0.08 / v); cum.colon -= back; addCanal(back, vagCap); }
            }
            if (cum.gut > cap) { const back = Math.min(cum.gut - cap, dt * 0.25); cum.gut -= back; cum.colon = Math.min(1, cum.colon + back); }   // cumflation switched off while stretched
        }
        // ...and an overfilled canal leaks out of the entrance. leakThreshold / leakRate /
        // leakPlug come from the settings; thick fluid flows slower (leakFlow).
        const thr = opts.leakThreshold ?? 0.6;
        const leakTarget = opts.leakPlug ? 0 : st.hymen.present
            ? Math.max(0, Math.min(1, (cum.vag - 0.12) * 3.5)) // tiny vestibule overflows readily
            : Math.max(0, Math.min(1, (cum.vag - thr) * 1.6));
        cum.leak += (leakTarget - cum.leak) * Math.min(1, dt * 2);
        cum.flow = cum.vag > 0.02 ? leakFlow(cum.vag, cum.leak, cum.visc, opts.leakRate ?? 1, !!opts.leakPlug) : 0;
        if (!opts.leakPlug && cum.vag > 0.05) cum.flow = Math.max(cum.flow, 0.004 * (opts.leakRate ?? 1) / Math.sqrt(cum.visc || 1));   // leftovers seep slowly
        if (cum.pushT > 0) { cum.pushT -= dt; cum.flow += 0.35 * Math.max(0, cum.pushT); }   // squeezing pushes it out faster
        if (cum.flow > 0) {
            const out = Math.min(cum.vag, cum.flow * dt);
            cum.vag -= out; cum.leaked += out;
        }
        cum.gush = Math.max(0, (cum.gush || 0) - dt * 1.5);
        cum.boySplash = Math.max(0, cum.boySplash - dt * 0.003); // slowly dries

        // Walls: springs + neighbor coupling + shaft collision.
        // Rest closure: an unworked canal is a shut slit — the walls press
        // together (and hug the shaft where it is) until she's gradually
        // worked open. Tightness and virginity slow the opening; pooled cum
        // wedges the walls apart a little.
        const open = Math.min(1, (st.loose * 1.5 + st.cum.vag * 0.2) / (opts.canalTightness * virginMul));
        const closeMul = 0.08 + 0.92 * open;
        const breathe = 1 + 0.03 * Math.sin(st.time * 1.2);
        // v6.0: orgasm contractions. Waves of squeezing run from the entrance inward for a few seconds; where the
        // shaft is they press on it (the walls ride it and pulse), beyond it the canal visibly clamps shut.
        st.contract = Math.max(0, (st.contract || 0) - dt);
        const cAmt = Math.min(1, st.contract / 1.2);
        for (let i = 0; i < stations.length; i++) {
            const s = stations[i];
            const wl = stations[i - 1], wr = stations[i + 1];
            const wave = cAmt > 0 ? Math.max(0, Math.sin(st.time * 11 - s.s * 0.5)) * cAmt : 0;
            s.squeeze = wave;
            const effRest = s.rest * closeMul * (1 - 0.75 * wave);
            for (const side of ['t', 'b']) {
                const w = side === 't' ? s.wt : s.wb;
                const wv = side === 't' ? s.vt : s.vb;
                let acc = -opts.wallStiffness * w - opts.wallDamping * wv;
                const lw = wl ? (side === 't' ? wl.wt : wl.wb) : w;
                const rw = wr ? (side === 't' ? wr.wt : wr.wb) : w;
                acc += opts.neighborStiffness * (lw + rw - 2 * w);
                let nv = wv + acc * dt;
                let nw = w + nv * dt;
                // Collision with shaft
                if (s.s <= st.d) {
                    const need = shaftRadius(st.d - s.s) + 0.12 - effRest;
                    if (nw < need) {
                        nv += (need - nw) * 26;            // push impulse -> bulge wave
                        nv += Math.abs(st.dVel) * 0.06;    // drag from shaft motion
                        if (wave > 0) nv -= wave * 9;      // v6.0: a contraction squeezes back on the shaft
                        nw = need;                          // hard no-interpenetration clamp
                    }
                }
                if (side === 't') { s.wt = nw; s.vt = nv; } else { s.wb = nw; s.vb = nv; }
            }
            s.gapT = Math.max(0.12, effRest * breathe + s.wt);
            s.gapB = Math.max(0.12, effRest * breathe + s.wb);
        }

        emit('move', { depthNorm: st.depthNorm, vel: st.dVel / MAX_NORMAL, inside: st.inside });
    }

    updateMaxDepth(); // fresh scene: ceiling includes the overstretch zone

    let acc = 0;
    function update(dt) {
        dt = Math.min(dt, 1 / 30);
        acc += dt;
        const h = 1 / 120;
        while (acc >= h) { step(h); acc -= h; }

        // Prostate anchor for the renderers: rides the lower (posterior) wall and
        // follows it as the walls flex around the shaft. `n` points belly-side,
        // so the gland sits on -n.
        if (opts.boyMode) {
            const pr = st.prostate;
            let w = stations[0];
            for (const c of stations) if (c.s <= PROSTATE_AT) w = c;
            const off = w.gapB * 0.55 + PROSTATE_R * 0.22;
            pr.pos = {
                x: w.pos.x - w.n.x * off,
                y: w.pos.y - w.n.y * off,
            };
            pr.n = { x: -w.n.x, y: -w.n.y };
            pr.ang = Math.atan2(w.tan.y, w.tan.x);
            pr.gap = w.gapB;
        }

        // Rebuild spine samples for the renderer (tip -> base)
        const throb = st.cum.spurting > 0;
        const hyPress = st.hymen.present ? Math.min(1, st.hymen.stretch / HY_RANGE) : 0;
        st.spine.length = 0;
        for (let u = 0; u <= POLY_LEN; u += 1.0) {
            let r = shaftRadius(u);
            if (throb) r *= 1 + 0.05 * Math.sin(st.time * 30) * Math.max(0, 1 - u * 0.12);
            if (hyPress > 0) r *= 1 - 0.13 * hyPress * Math.max(0, 1 - u * 0.25); // membrane squeezing the glans
            st.spine.push({ pos: spinePoint(st.d - u), r, u });
        }
        const bc = spinePoint(st.ballsArc);
        st.ballsCenter = {
            x: bc.x + ballsPerpDir.x * st.ballsPerp,
            y: bc.y + ballsPerpDir.y * st.ballsPerp,
        };
    }

    // Receiver squeezes / pushes: part of what is inside comes out in a gush. A held plug
    // blocks it. Returns the volume pushed out (0 when plugged or empty).
    function squeeze(strength = 1) {
        if (opts.leakPlug) return 0;
        const cum = st.cum;
        if (!opts.boyMode && cum.womb > 0.25 && !st.hymen.present) { const back = Math.min(cum.womb * 0.2 * strength, 0.6); cum.womb -= back; cum.vag += back; cum.backflow += back; }
        const out = Math.min(cum.vag, 0.45 * strength);
        if (out <= 0.005) return 0;
        cum.vag -= out; cum.leaked += out; cum.gush = 1; cum.pushT = 1.2;
        return out;
    }
    function setPrecum(level, visc = 1) { st.precum = Math.max(0, Math.min(1, level)); st.precumVisc = visc; }

    function setOptions(patch) { Object.assign(opts, patch); }
    // v6.0: start orgasm contractions (seconds). While they run the canal grips the shaft and slows it a little.
    function contract(sec = 3) { st.contract = Math.max(st.contract || 0, sec); }
    // v5.0: how much the stomach holds right now (1 = natural size).
    function stomachCap() { return opts.cumflation ? Math.max(1, opts.wombCapacity) : 1; }
    // v5.0: put fluid into the canal; whatever does not fit pours straight out of the entrance (counted as leaked, with a gush).
    function addCanal(v, cap) {
        const room = Math.max(0, cap - st.cum.vag), keep = Math.min(v, room);
        st.cum.vag += keep;
        if (v > keep) { st.cum.leaked += v - keep; st.cum.overflow += v - keep; st.cum.gush = 1; }
    }

    return {
        state: st, update, setTarget, nudgeTarget, on, setOptions, stomachCap, contract,
        setPierce, ejaculate, slamToWomb, armBreak, resetFluids, resetScene, setVirgin, squeeze, setPrecum,
        SCENE_W, SCENE_H,
    };
}

export { SCENE_W, SCENE_H };
