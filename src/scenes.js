// Scene table (v3). Every X-ray position gets its OWN art: a receiver body
// outline, a window around the canal, canal centerlines for each kind of
// entry, a backdrop and the anchors that fluids/effects hang off.
// All coordinates are scene units (100 x 60, y down). Outline style, line
// weights and palette match the original standing-from-behind scene.
//
// Shape of a scene:
//   cl:      { vag:{P0,P1,P2}, anal:{...}, oral:{...} }   canal centerlines
//   win:     { x, y, rot, rx, ry }                          X-ray capsule
//   cam:     { cx, cy, zoom, wideCx, wideCy, wideZoom }     (wide = receiver has own cock)
//   floor:   y where fluids land
//   body(ctx, b):      receiver outline path (b = belly bulge)
//   behind(ctx, T):    drawn first (backdrop, far limbs)
//   decor(ctx, T):     creases etc. over the body
//   own:     { base, dir, sag }   where a receiver's own cock hangs from (null = crotch off camera)
//   stomach: { x, y, rot, rx, ry }  rot turns the J so its top (cardia) points at the head
//   cl.anal.route: bowel points after P2; the anal canal runs on through them into the stomach (stomachPort)
//   touch:   { zone: [cx, cy, rx, ry, rot?] }  hand / tongue touch zones on the receiver (touchSystem.js)
//   vulva:   { x, y, dir }        squirt origin when entry is not vaginal

import { fillStrip, stripPath, headBlank, headProfile, foot, handShape, rimLight, breastProfile } from './anatomy.js';
import { hasBackdrop, hasDecorLayer, veilColor, floorColors } from './cosmetics.js';

const P = (x, y) => ({ x, y });

function shadeHex(hex, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const c = v => Math.max(0, Math.min(255, v + amt));
    return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

export const BG_THEMES = {
    plum:     { a: '#3a1636', b: '#12060f', line: 'rgba(255, 150, 200, 0.14)', bed1: '#4a2250', bed2: '#22102a', bedLine: 'rgba(255, 170, 215, 0.35)', clear: '#12060f' },
    midnight: { a: '#16264a', b: '#070b18', line: 'rgba(140, 180, 255, 0.14)', bed1: '#243a66', bed2: '#10192e', bedLine: 'rgba(150, 190, 255, 0.35)', clear: '#070b18' },
    daylight: { a: '#f6f1fa', b: '#d9d4e6', line: 'rgba(120, 110, 160, 0.22)', bed1: '#cfc6e4', bed2: '#b5abd0', bedLine: 'rgba(110, 100, 150, 0.4)', clear: '#d9d4e6' },
};
export const THEME = { ...BG_THEMES.plum };
export function setBgTheme(name) { Object.assign(THEME, BG_THEMES[name] || BG_THEMES.plum); }

function wall(ctx, W) { // room: soft glow + faint wall lines. With a location backdrop (cosmetics.js) only a translucent veil, so the backdrop shows through
    if (hasBackdrop()) { ctx.fillStyle = veilColor(); ctx.fillRect(-30, -30, 160, 120); return; }
    const g = ctx.createRadialGradient(50, 30, 6, 50, 30, 80);
    g.addColorStop(0, THEME.a); g.addColorStop(1, THEME.b);
    ctx.fillStyle = g; if (hasDecorLayer()) ctx.globalAlpha = 0.62;   // mirror / candles show through
    ctx.fillRect(-30, -30, 160, 120); ctx.globalAlpha = 1;
    ctx.strokeStyle = THEME.line;
    ctx.lineWidth = 0.35;
    for (const x of [10, 88]) { ctx.beginPath(); ctx.moveTo(x, 2); ctx.lineTo(x - 2, 58); ctx.stroke(); }
}

function bed(ctx, y = 55) { // mattress + sheet fold lines (floor colours follow the location)
    const B = floorColors({ bed1: THEME.bed1, bed2: THEME.bed2, bedLine: THEME.bedLine });
    const bg = ctx.createLinearGradient(0, y, 0, y + 14);
    bg.addColorStop(0, B.bed1); bg.addColorStop(1, B.bed2);
    ctx.fillStyle = bg;
    ctx.fillRect(-20, y, 150, 40);
    ctx.strokeStyle = B.bedLine; ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.moveTo(-20, y); ctx.lineTo(130, y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 170, 215, 0.16)';
    for (const [x0, x1, dy] of [[8, 34, 3.2], [52, 90, 4.6]]) {
        ctx.beginPath(); ctx.moveTo(x0, y + dy); ctx.quadraticCurveTo((x0 + x1) / 2, y + dy + 1.2, x1, y + dy); ctx.stroke();
    }
}

// v5.1: where the bowel joins the stomach (the J's lower inner end). The anal canal ends exactly here.
export function stomachPort(ST) {
    const lx = -0.95 * ST.rx * 0.9, ly = 0.58 * ST.ry * 0.9, c = Math.cos(ST.rot), sn = Math.sin(ST.rot);
    return { x: ST.x + lx * c - ly * sn, y: ST.y + lx * sn + ly * c };
}

export const SCENES = {
    // ------------------------------------------------------------------
    // missionary: the original top-down POV (thighs in a V, vertical canal)
    // ------------------------------------------------------------------
    pov: {
        label: 'Missionary',
        cl: {
            vag: { P0: P(50, 47), P1: P(49.2, 36), P2: P(48.5, 25) },
            anal: { P0: P(49.6, 53.5), P1: P(49.2, 42), P2: P(48.6, 31), route: [P(51.2, 23.5), P(53, 16.2), P(51.6, 11)] },   // v5.1: rectum, then the bowel on up into the stomach
        },
        win: { x: 49, y: 27, rot: -Math.PI / 2, rx: 16.5, ry: 12 },
        // v5.0: the stomach sits under her ribs on her left (the viewer's right); the bowel climbs from the rectum up her
        // left flank, crosses under the stomach and joins it. Everything is inside the body outline.
        stomach: { x: 55.5, y: 5.2, rot: 0, rx: 6.8, ry: 4.6 },
        cam: { cx: 50, cy: 30, zoom: 1.0, wideCx: 50, wideCy: 30, wideZoom: 1.0 },
        floor: 62,
        butt: { x: 40, y: 34 },
        spank: { x: 39, y: 46.5 },   // missionary: the outer thigh / hip is what can be reached
        frontal: true,
        own: { base: P(51.4, 45.2), dir: { x: 0.42, y: -0.91 }, sag: -0.04 },   // v4.9: above the vulva, not on the right hip
        touch: { belly: [49.5, 7, 7, 4], innerThigh: [43.5, 47, 3, 4], innerThigh2: [55.5, 47, 3, 4], pussy: [50, 47.8, 2, 2.2], clit: [50, 45.6, 1.4, 1.3] },
        vulva: { x: 50, y: 47, dir: { x: 0, y: 1 } },
        behind(ctx) {
            wall(ctx);
            ctx.strokeStyle = 'rgba(255, 150, 200, 0.12)'; ctx.lineWidth = 0.35;
            for (const [ax, ay, cx2, cy2, bx, by] of [[2, 14, 10, 18, 16, 26], [6, 44, 14, 47, 18, 54], [84, 20, 92, 24, 98, 22], [82, 50, 90, 46, 97, 52], [24, 4, 30, 8, 28, 14], [72, 2, 76, 8, 82, 12]]) {
                ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cx2, cy2, bx, by); ctx.stroke();
            }
        },
        body(ctx, b = 0) {
            ctx.beginPath();
            ctx.moveTo(36.5 - b * 0.5, -1);
            ctx.quadraticCurveTo(37.5 - b, 7, 38.5 - b, 14);
            ctx.quadraticCurveTo(36.5 - b, 20, 35.5 - b * 0.7, 26);
            ctx.quadraticCurveTo(35, 33, 35.5, 40);
            ctx.lineTo(36, 52); ctx.quadraticCurveTo(49.8, 59, 63.5, 52); ctx.lineTo(64, 40);   // v5.0: rounded seat, so the anus (y 53.5) is on the body
            ctx.quadraticCurveTo(64.5, 33, 64 + b * 0.7, 26);
            ctx.quadraticCurveTo(63 + b, 20, 61 + b, 14);
            ctx.quadraticCurveTo(62 + b, 7, 63 + b * 0.5, -1);
            ctx.closePath();
        },
        decor(ctx, T) {
            ctx.beginPath(); ctx.ellipse(49, 8.6, 0.7, 1.15, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(178, 90, 114, 0.55)'; ctx.fill();
            for (const m of [1, -1]) {   // thighs in front of the torso
                const X = v => 49.5 + m * (v - 49.5);
                ctx.beginPath();
                ctx.moveTo(X(37), 35);
                ctx.quadraticCurveTo(X(24), 38, X(10), 47);
                ctx.quadraticCurveTo(X(0), 53, X(-2), 63);
                ctx.lineTo(X(30), 63);
                ctx.quadraticCurveTo(X(42), 58, X(47.8), 52);
                ctx.quadraticCurveTo(X(49.4), 50.2, X(49.35), 49.0);
                ctx.quadraticCurveTo(X(46), 43.5, X(41.5), 39.5);
                ctx.quadraticCurveTo(X(39), 36.5, X(37), 35);
                ctx.closePath();
                ctx.fillStyle = T.skin; ctx.fill();
                ctx.strokeStyle = T.skinLine; ctx.lineWidth = 0.8; ctx.stroke();
            }
        },
    },
    // ------------------------------------------------------------------
    // standing from behind (the original composition)
    // ------------------------------------------------------------------
    side: {
        label: 'From Behind',
        cl: {
            vag: { P0: P(26, 45.5), P1: P(37, 42.5), P2: P(50, 34) },
            anal: { P0: P(24.2, 42.2), P1: P(35, 39.2), P2: P(47, 33), route: [P(45.8, 27.5), P(46.6, 21.5), P(48.6, 17)] },
        },
        win: { x: 42, y: 37, rot: -0.5, rx: 21, ry: 10.5 },
        // v5.0: upper abdomen, belly side, under the ribs; the bowel runs up along her back, then forward to the stomach
        stomach: { x: 57.2, y: 14.2, rot: 0.46, rx: 6.6, ry: 5.2 },
        cam: { cx: 45, cy: 34, zoom: 1.6, wideCx: 45, wideCy: 39.5, wideZoom: 1.32 },
        floor: 58.5,
        butt: { x: 31, y: 39 },
        spank: { x: 30, y: 34.2 },   // v5.1: the cheek, where an auto-spank lands
        belly: { x: 62, y: 30 },
        own: { base: P(46.6, 43.5), dir: { x: 0.84, y: -0.54 }, sag: -0.05 },   // v4.9: at the groin crease, not mid-belly
        touch: { ass: [30.5, 37, 6, 7.5], belly: [57, 35, 4.5, 4, -0.9], innerThigh: [37, 55, 5, 4], pussy: [25.4, 45.6, 2.2, 2.6], clit: [27, 47.8, 1.4, 1.4] },
        vulva: { x: 26, y: 45.5, dir: { x: -0.6, y: 0.8 } },
        behind(ctx) { wall(ctx); },
        body(ctx, b = 0) {
            ctx.beginPath();
            ctx.moveTo(52, -1);
            ctx.quadraticCurveTo(47, 8, 42, 15);
            ctx.quadraticCurveTo(38, 20, 37.5, 24);
            ctx.quadraticCurveTo(37, 26.5, 34.5, 28);
            ctx.quadraticCurveTo(25, 30, 23.5, 38);
            ctx.quadraticCurveTo(23.8, 42.5, 25.5, 45.3);
            ctx.quadraticCurveTo(27.2, 46.8, 27.2, 48);
            ctx.quadraticCurveTo(28, 52, 28, 63);
            ctx.lineTo(45.5, 63);
            ctx.quadraticCurveTo(45.3, 55, 43.5, 50);
            ctx.quadraticCurveTo(42.5, 46.5, 44.5, 44.5);
            ctx.quadraticCurveTo(48.5, 43.2, 52, 42);
            ctx.quadraticCurveTo(58 + b, 38.5, 62.5 + b, 30);
            ctx.quadraticCurveTo(65 + b * 0.6, 22, 64.5, 15);
            ctx.quadraticCurveTo(64, 6, 64.5, -1);
            ctx.closePath();
        },
        decor(ctx, T) {
            ctx.strokeStyle = T.crease; ctx.lineWidth = 0.45;
            ctx.beginPath(); ctx.moveTo(29, 49.5); ctx.quadraticCurveTo(33.5, 51.5, 38, 50.3); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(63.8, 21.5); ctx.quadraticCurveTo(64.6, 22, 63.9, 22.8); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(31.4, 36, 4.6, 8.6, 0.25, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();       // glute highlight
            ctx.beginPath(); ctx.moveTo(26.6, 31); ctx.quadraticCurveTo(24.8, 36, 26.4, 41.6); ctx.strokeStyle = 'rgba(120,40,70,.3)'; ctx.stroke(); // hip dimple / glute crease
            ctx.beginPath(); ctx.moveTo(37, 56); ctx.quadraticCurveTo(38.6, 51, 40, 47.6); ctx.stroke();                                          // hamstring line
        },
    },

    // ------------------------------------------------------------------
    // cowgirl: SHE rides, he lies on his back and stays still. Dragging
    // moves her up and down along his cock (the renderer shifts her body,
    // the shaft stays put).
    // ------------------------------------------------------------------
    cowgirl: {
        label: 'Cowgirl (she rides)',
        rider: { baseY: 67 },
        cl: {
            vag: { P0: P(45.8, 47.4), P1: P(45.4, 36), P2: P(43.4, 19) },
            anal: { P0: P(39.6, 45.8), P1: P(40.6, 35), P2: P(43, 25), route: [P(43.4, 19.5), P(44.4, 15.2)] },   // v5.0: the old top third ran outside her back
        },
        win: { x: 44.6, y: 33.5, rot: -1.62, rx: 17.5, ry: 9.4 },
        // v5.0: below the breast, belly side; bowel up her back and forward
        stomach: { x: 50.4, y: 10.2, rot: 0.05, rx: 5.2, ry: 4.4 },
        cam: { cx: 54, cy: 40, zoom: 0.8, wideCx: 54, wideCy: 40, wideZoom: 0.8 },
        floor: 75,
        butt: { x: 36, y: 34 },
        spank: { x: 35.4, y: 32.5 },
        belly: { x: 58, y: 28 },
        own: { base: P(56.4, 41), dir: { x: 0.8, y: -0.6 }, sag: -0.06 },
        touch: { breastL: [57.5, 5, 5, 5], nippleL: [61.3, 5.6, 1.8, 1.8], belly: [54, 24, 4, 5], ass: [37, 36, 5, 7], handHold: [44.8, 28, 2.2, 2.6], pussy: [45.8, 47.4, 2.2, 2.4] },
        vulva: { x: 45.8, y: 47.4, dir: { x: 0.2, y: 0.98 } },
        // static: bed + the man lying on his back (head to the right). G = base of his cock.
        behind(ctx, T, G) {
            wall(ctx); bed(ctx, 76);
            const g = { skin: T.skinGiver, line: T.skinGiverLine };
            const gy = G ? G.y + 3.4 : 70;
            const gx = G ? G.x : 48;
            // far leg lies straight under the near one, near leg bent with the foot flat on the sheet
            const dark = { skin: shadeHex(g.skin, -12), line: g.line };
            const L1 = [{ x: gx + 2, y: gy + 0.4, f: 7.2, b: 6.2 }, { x: gx - 22, y: gy + 1.2, f: 6, b: 5.4 }, { x: gx - 46, y: gy + 1.8, f: 4.6, b: 4.2 }, { x: gx - 62, y: gy + 2, f: 2.8, b: 2.8 }];
            fillStrip(ctx, L1, -1, dark, 50, 80); foot(ctx, gx - 63, gy + 4.6, -1, 5.6, dark, 0);
            const th = [{ x: gx + 2, y: gy, f: 8, b: 7 }, { x: gx - 9, y: gy - 6, f: 7, b: 6.4 }, { x: gx - 19, y: gy - 12.6, f: 5.8, b: 5.4 }];
            const sn = [{ x: gx - 19, y: gy - 12.6, f: 5.2, b: 5 }, { x: gx - 27, y: gy - 5, f: 5.2, b: 4.2 }, { x: gx - 33, y: gy + 2.4, f: 3, b: 3 }];
            fillStrip(ctx, th, -1, g, 50, 80); rimLight(ctx, th, -1);
            fillStrip(ctx, sn, -1, g, 50, 80);
            foot(ctx, gx - 34, gy + 5.2, -1, 5.8, g, 0);
            // torso on the sheet with a defined chest, then arm folded behind the head
            const tn = [{ x: gx - 2, y: gy, f: 7.8, b: 6.6 }, { x: gx + 14, y: gy - 0.2, f: 6.4, b: 5.8 }, { x: gx + 32, y: gy - 0.6, f: 9.2, b: 6 }, { x: gx + 48, y: gy + 0.2, f: 7.8, b: 6.2 }];
            fillStrip(ctx, tn, 1, g, 50, 80); rimLight(ctx, tn, 1);
            const ar = [{ x: gx + 40, y: gy - 4, f: 3.6, b: 3.4 }, { x: gx + 50, y: gy - 14, f: 3.2, b: 3 }, { x: gx + 60, y: gy - 12, f: 2.8, b: 2.8 }];
            fillStrip(ctx, ar, 1, g, 50, 80);
            headProfile(ctx, gx + 62, gy - 1, 6.2, -1, g, 50, 80);
            // v5.0: the giver's chest follows the giver's gender: breasts for a woman or futa, a flat chest for a man
            if (T.giverBreasts) {
                const bs = 4.4 * (T.giverBreast || 1);
                breastProfile(ctx, gx + 30.5, gy - 5.4, { x: -0.25, y: -0.97 }, bs, g, 50, 80, 0.05);
                breastProfile(ctx, gx + 35.5, gy - 5.8, { x: 0.15, y: -0.99 }, bs * 1.04, g, 50, 80, 0.05);
            } else {
                ctx.beginPath(); ctx.arc(gx + 36, gy - 6.4, 0.7, 0, Math.PI * 2); ctx.fillStyle = 'rgba(150,70,80,.6)'; ctx.fill();
            }
            // pubic mound + navel
            ctx.beginPath(); ctx.ellipse(gx + 14.5, gy - 3.8, 0.5, 0.9, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(120,50,70,.5)'; ctx.fill();
        },
        // moves with her (S = how far she is shifted): the far leg stays kneeling on the bed
        movingBehind(ctx, T, S) {
            const c = { skin: shadeHex(T.skin, -14), line: T.skinLine };
            fillStrip(ctx, [{ x: 46 + S.x, y: 40 + S.y, f: 8.6, b: 8.4 }, { x: 56, y: 58 + S.y * 0.35, f: 7.4, b: 7.2 }, { x: 63, y: 71.6, f: 5.2, b: 5.2 }], 1, c, 30, 80);
            fillStrip(ctx, [{ x: 63, y: 72.6, f: 4.4, b: 4.4 }, { x: 47, y: 73.2, f: 3.9, b: 3.9 }, { x: 33, y: 73.4, f: 3, b: 3 }], 1, c, 30, 80);
            foot(ctx, 31, 75.2, -1, 5.6, c, 0);
        },
        body(ctx, b = 0) {
            // upright woman built from a tapered strip: neck, shoulders, ribs, waist, hips, butt
            stripPath(ctx, [
                { x: 45, y: -14, f: 4.2, b: 4.2 }, { x: 46, y: -5, f: 8.6, b: 7.6 }, { x: 47, y: 5, f: 9.8, b: 7.8 },
                { x: 47.8, y: 15, f: 6.6 + b * 0.2, b: 6.2 }, { x: 47.6, y: 23, f: 5.8 + b * 0.5, b: 5.6 },
                { x: 46.8, y: 30, f: 9.4 + b, b: 11.4 }, { x: 46.2, y: 36.4, f: 10 + b * 0.6, b: 13.2 },
            ], 1);
        },
        decor(ctx, T) {
            // breast (profile), nipple, navel, glute crease
            breastProfile(ctx, 55.2 + (T.bj?.x || 0), 3.8 + (T.bj?.y || 0), { x: 0.95, y: 0.25 }, 6.4 * (T.breast || 1), { skin: T.skin, line: T.skinLine }, -8, 50, 0.3);
            ctx.fillStyle = 'rgba(120,50,70,.5)'; ctx.beginPath(); ctx.ellipse(56.4, 25.6, 0.5, 0.9, 0, 0, Math.PI * 2); ctx.fill();
            { const arm = [{ x: 46.2, y: -3, f: 4, b: 3.8 }, { x: 40.6, y: 8.6, f: 3.5, b: 3.3 }, { x: 40.4, y: 18.4, f: 3, b: 2.9 }, { x: 44.4, y: 27, f: 2.5, b: 2.5 }];
              fillStrip(ctx, arm, 1, { skin: T.skin, line: T.skinLine }, -8, 50); rimLight(ctx, arm, 1);
              handShape(ctx, 44.8, 28, 1.2, 1.9, { skin: T.skin, line: T.skinLine }); }
            ctx.strokeStyle = T.crease; ctx.lineWidth = 0.5;
            ctx.beginPath(); ctx.moveTo(38.8, 43.6); ctx.quadraticCurveTo(43, 46, 47, 45.6); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(40.2, 30); ctx.quadraticCurveTo(37.6, 36, 39.4, 41); ctx.stroke();
        },
    },

    // ------------------------------------------------------------------
    // blowjob: receiver kneeling, head in profile (faces left); only the
    // mouth and nose are drawn. The canal is the mouth + throat.
    // ------------------------------------------------------------------
    blowjob: {
        label: 'Blowjob',
        cl: {
            oral: { P0: P(28.2, 30.2), P1: P(43, 31), P2: P(56.5, 46.5) },
        },
        win: { x: 45, y: 41, rot: 0.62, rx: 24, ry: 11.5 },
        clipToBody: true,
        cam: { cx: 46, cy: 34, zoom: 1.1, wideCx: 46, wideCy: 36, wideZoom: 1.0 },
        floor: 58.5,
        own: null,   // v4.9: only the head is on camera; a receiver's own cock used to stick out of the neck here
        touch: { head: [55, 12, 12, 9] },
        vulva: null,   // v4.9: off camera (the external vulva and squirts used to be drawn on the neck)
        behind(ctx) { wall(ctx); },
        body(ctx, b = 0) {
            // profile: forehead cropped by the frame, then nose, lips, chin, jaw, neck
            ctx.beginPath();
            ctx.moveTo(34, -1);
            ctx.quadraticCurveTo(31, 9, 30, 17);              // bridge of the nose
            ctx.quadraticCurveTo(24.4, 21.2, 25.6, 23.6);     // nose tip
            ctx.quadraticCurveTo(28.6, 24.6, 29.6, 25.4);     // under the nose
            ctx.quadraticCurveTo(29.9, 27.2, 28.9, 28.2);     // upper lip
            ctx.lineTo(28.2, 30.2);                             // mouth opening (entry point)
            ctx.lineTo(28.9, 32.2);
            ctx.quadraticCurveTo(29.9, 33.6, 29.4, 35);       // lower lip
            ctx.quadraticCurveTo(29.6, 38, 30.8, 40.6);       // chin
            ctx.quadraticCurveTo(34, 44.6, 42, 45.6);         // jawline
            ctx.quadraticCurveTo(46.4, 46.6, 47.6, 52);       // under the jaw into the neck
            ctx.quadraticCurveTo(48.4, 57, 48, 63);
            ctx.lineTo(74, 63);
            ctx.quadraticCurveTo(74.4, 52, 76, 44);           // back of the neck
            ctx.quadraticCurveTo(80, 36, 78, 22);
            ctx.quadraticCurveTo(76, 10, 79, -1);
            ctx.closePath();
        },
        decor(ctx, T) {
            ctx.strokeStyle = T.crease; ctx.lineWidth = 0.45;
            ctx.beginPath(); ctx.moveTo(33.4, 25.4); ctx.quadraticCurveTo(35, 28, 34.4, 31); ctx.stroke();   // nasolabial crease
            ctx.beginPath(); ctx.ellipse(41, 24, 3.6, 5.4, 0.3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fill();          // cheekbone highlight
            ctx.beginPath(); ctx.ellipse(60, 28, 3, 6, 0.1, 0, Math.PI * 2); ctx.fillStyle = 'rgba(140,60,80,0.2)'; ctx.fill();               // ear hint
            ctx.beginPath(); ctx.ellipse(31.2, 24, 1.1, 0.7, 0.6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(120,40,60,0.45)'; ctx.fill();         // nostril
            ctx.beginPath(); ctx.moveTo(44, 47.6); ctx.quadraticCurveTo(48, 49, 52, 48); ctx.stroke();       // neck crease
        },
    },
};

// scenes without an X-ray window are drawn by renderLoveScenes.js
export const NO_XRAY_SCENES = ['titjob', 'trib'];
