// Renderers for the two positions that have NO X-ray window (v3):
//   titjob - front view of the receiver's chest, cock between her breasts
//            (only the mouth/chin shows, no other facial features)
//   trib   - sideways view of two women on a bed rubbing against each other,
//            no X-ray and no cock: just the two bodies grinding
// Same API as renderSide (render / orgasm / setSkin / resetFx ...).

import { dprNow } from './perf.js';
import { SCENE_W, SCENE_H } from './sim.js';
import { KIT_PAL, KIT_STATE, smoothPath, drawDevice, FluidFX } from './deviceKit.js';
import { zoneAnchor, classifySplat } from './fun.js';
import { fillStrip, innerShade, breastProfile, headBlank, headProfile, foot, handShape, rimLight, skinGrad, celShade, LINE_W } from './anatomy.js';
import { THEME } from './scenes.js';
import { hasBackdrop, hasDecorLayer, veilColor, floorColors, paintBackdrop, paintOnBody, paintOverlay } from './cosmetics.js';

function room(ctx) {
    if (hasBackdrop()) { ctx.fillStyle = veilColor(); ctx.fillRect(-30, -30, 160, 120); return; }   // location backdrop shows through the veil
    const g = ctx.createRadialGradient(50, 30, 6, 50, 30, 80);
    g.addColorStop(0, THEME.a); g.addColorStop(1, THEME.b);
    ctx.fillStyle = g; if (hasDecorLayer()) ctx.globalAlpha = 0.62;
    ctx.fillRect(-30, -30, 160, 120); ctx.globalAlpha = 1;
}

function shadeHex(hex, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const c = v => Math.max(0, Math.min(255, v + amt));
    return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

export function createLoveRenderer(canvas, sceneKey, getCfg) {
    const ctx = canvas.getContext('2d');
    let scale = 1, ox = 0, oy = 0, lastT = performance.now(), lastS = null;
    const fx = new FluidFX();
    fx.floor = sceneKey === 'trib' ? 52 : 60;
    const splats = [];        // cum that landed on the body (titjob)
    let wet = 0;              // trib: how slick the two of them are (0..1)
    let sq = { a: 0, b: 0 };  // seconds of squirt contractions left
    const T = {
        skin: '#f7cdd2', skinLine: '#b25a72', crease: 'rgba(178,90,114,.5)',
        shaft: KIT_PAL.shaft, shaftLine: KIT_PAL.shaftLine, glans: KIT_PAL.glans, glansLine: KIT_PAL.glansLine,
        giver: { skin: '#f7cdd2', skinLine: '#b25a72' },
    };

    function resize() {
        const dpr = dprNow();
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        scale = Math.min(canvas.width / SCENE_W, canvas.height / SCENE_H);
        ox = (canvas.width - SCENE_W * scale) / 2; oy = (canvas.height - SCENE_H * scale) / 2;
    }
    const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
    function screenToScene(cx, cy) {
        const r = canvas.getBoundingClientRect(), dpr = dprNow();
        return { x: ((cx - r.left) * dpr - ox) / scale, y: ((cy - r.top) * dpr - oy) / scale };
    }

    // MDRG: thick rounded limb with heavy outline
    function limb(pts, w, skin, line) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const [lw, col] of [[w + LINE_W, line], [w, skin]]) {
            ctx.beginPath(); smoothPath(ctx, pts); ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.stroke();
        }
    }

    // ------------------------------------------------------------------ titjob
    // breast physics: each breast is a damped spring that the cock, the hands
    // and your pointer can push around
    const BR = [{ x: 0, y: 0, vx: 0, vy: 0 }, { x: 0, y: 0, vx: 0, vy: 0 }];
    let grab = null, squeeze = 0.7, handPulse = 0;
    function breastGeom(i, gap) {
        const m = i === 0 ? -1 : 1;
        const sq = Math.min(1, squeeze + handPulse);
        const bs = T.breast || 1;
        return { m, cx: 50 + m * (gap + 13.4 * bs - sq * 2.6) + BR[i].x, cy: 37 + BR[i].y, rx: (14.4 - sq * 1.4) * bs, ry: (15.8 + sq * 0.9) * bs };
    }
    function stepBreasts(s, dt, gap) {
        const dv = Math.max(-40, Math.min(40, s.dVel || 0));
        handPulse += (Math.min(0.3, Math.abs(dv) * 0.012) - handPulse) * Math.min(1, dt * 6);
        for (let i = 0; i < 2; i++) {
            const m = i === 0 ? -1 : 1, b = BR[i];
            let ax = -90 * b.x - 5.5 * b.vx + m * Math.abs(dv) * 3.2;     // pushed apart as the shaft slides through
            let ay = -90 * b.y - 5.5 * b.vy - dv * 2.4;                    // and bounced along its direction
            if (grab && grab.i === i) {
                const g = breastGeom(i, gap);
                ax += 260 * (grab.tx - (g.cx - b.x) - b.x); ay += 260 * (grab.ty - (g.cy - b.y) - b.y);
            }
            b.vx += ax * dt; b.vy += ay * dt;
            const sp = Math.hypot(b.vx, b.vy); if (sp > 90) { b.vx *= 90 / sp; b.vy *= 90 / sp; }
            b.x += b.vx * dt; b.y += b.vy * dt;
            b.x = Math.max(-9, Math.min(9, b.x)); b.y = Math.max(-9, Math.min(9, b.y));
        }
    }
    function pointerDown(p) {
        return false;   // breasts are fixed in place (no breast movement)
        // eslint-disable-next-line no-unreachable
        if (sceneKey !== 'titjob') return false;
        const gap = 2.6;
        for (let i = 0; i < 2; i++) {
            const g = breastGeom(i, gap);
            if (((p.x - g.cx) / g.rx) ** 2 + ((p.y - g.cy) / g.ry) ** 2 < 1.15) { grab = { i, tx: p.x, ty: p.y }; return true; }
        }
        return false;
    }
    function pointerMove(p) { if (grab) { grab.tx = p.x; grab.ty = p.y; } }
    function pointerUp() { grab = null; }

    function drawHand(g, i) {
        const m = g.m, skin = T.skin, line = T.skinLine;
        const px = g.cx + m * (g.rx - 3.2), py = g.cy + 8.5;                 // flank of the breast, outer-lower
        // forearm running off the bottom corner of the frame
        limb([{ x: px + m * 4, y: py + 5 }, { x: px + m * 13, y: py + 20 }, { x: px + m * 23, y: 70 }], 6.4, skin, line);
        // palm cupping the breast
        ctx.beginPath(); ctx.ellipse(px, py, 5.2, 6.6, m * -0.5, 0, Math.PI * 2);
        ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = LINE_W; ctx.stroke();
        // finger bumps pressing into the underside, all pointing toward the middle
        for (let k = 0; k < 4; k++) {
            const a = 0.55 + k * 0.28;           // fan around the palm edge
            const fx = px - m * Math.cos(a) * 5.3, fy = py + Math.sin(a) * 6.3 - 1.5;
            ctx.beginPath(); ctx.ellipse(fx, fy, 2.1, 1.35, m * (0.5 + k * 0.28) * -1 + (m < 0 ? Math.PI : 0), 0, Math.PI * 2);
            ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = LINE_W * 0.4; ctx.stroke();
        }
        // thumb resting on the outer curve
        ctx.beginPath(); ctx.ellipse(px + m * 3.4, py - 6.4, 1.5, 3.1, m * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = LINE_W * 0.4; ctx.stroke();
    }

    function drawTitjob(s, cfg, dt) {
        room(ctx);
        const sr = s.spine[Math.min(s.spine.length - 1, 22)]?.r ?? 2.6;
        const gap = Math.max(1.4, sr * 0.9) + 0.1;

        // torso: neck, shoulders, ribs running off the bottom of the frame
        ctx.beginPath();
        ctx.moveTo(43, 5); ctx.lineTo(43, 14);
        ctx.bezierCurveTo(38, 16, 24, 18, 14, 24);
        ctx.bezierCurveTo(6, 30, 4, 44, 6, 62);
        ctx.lineTo(94, 62);
        ctx.bezierCurveTo(96, 44, 94, 30, 86, 24);
        ctx.bezierCurveTo(76, 18, 62, 16, 57, 14);
        ctx.lineTo(57, 5); ctx.closePath();
        // MDRG: flat fill + cel shade + thick outline
        ctx.fillStyle = T.skin; ctx.fill();
        celShade(ctx, () => {
            ctx.beginPath(); ctx.moveTo(43, 5); ctx.lineTo(43, 14);
            ctx.bezierCurveTo(38, 16, 24, 18, 14, 24); ctx.bezierCurveTo(6, 30, 4, 44, 6, 62);
            ctx.lineTo(94, 62); ctx.bezierCurveTo(96, 44, 94, 30, 86, 24);
            ctx.bezierCurveTo(76, 18, 62, 16, 57, 14); ctx.lineTo(57, 5); ctx.closePath();
        }, T.skin);
        ctx.strokeStyle = T.skinLine; ctx.lineWidth = LINE_W; ctx.stroke();
        ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(160,70,95,.14)'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore();

        // lower face: chin + mouth only
        ctx.beginPath();
        ctx.moveTo(37, -2); ctx.bezierCurveTo(37, 5, 42, 9, 50, 9.8); ctx.bezierCurveTo(58, 9, 63, 5, 63, -2);
        ctx.fillStyle = T.skin; ctx.fill(); ctx.strokeStyle = T.skinLine; ctx.lineWidth = LINE_W; ctx.stroke();
        const open = Math.min(1, Math.max(0, (24 - (s.spine[0]?.pos.y ?? 60)) / 14));
        ctx.beginPath(); ctx.ellipse(50, 2.2 + open * 0.8, 4.0, 0.8 + 1.1 * open, 0, 0, Math.PI * 2);
        ctx.fillStyle = open > 0.1 ? '#6e1c2c' : KIT_PAL.lip; ctx.fill();
        for (const m of [-1, 1]) {
            ctx.beginPath(); ctx.ellipse(50, 2.2 + m * (1.0 + open * 0.8) + (m > 0 ? 0.8 : 0), 4.4, 1.2 + (m > 0 ? 0.3 : 0), 0, 0, Math.PI * 2);
            ctx.fillStyle = KIT_PAL.lip; ctx.fill(); ctx.strokeStyle = KIT_PAL.lipLine; ctx.lineWidth = LINE_W * 0.3; ctx.stroke();
        }
        ctx.strokeStyle = T.crease; ctx.lineWidth = LINE_W * 0.3;
        for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(50 + m * 5, 17); ctx.quadraticCurveTo(50 + m * 14, 18.5, 50 + m * 25, 21.5); ctx.stroke(); }

        const gv = { ...T, skin: T.giver.skin, skinLine: T.giver.skinLine, skinGiver: T.giver.skin, skinGiverLine: T.giver.skinLine };
        drawDevice(ctx, s, { device: cfg.device, cockType: cfg.cockType, strapColor: cfg.strapColor }, gv);

        for (const q of splats) {
            q.r = Math.min(q.rmax, q.r + dt * 1.2); q.y += q.vy * dt; q.vy *= 0.995;
            ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r, q.r * (1 + Math.min(1.2, q.drip)), 0, 0, Math.PI * 2);
            ctx.fillStyle = q.clear ? `rgba(214,236,248,${q.a})` : `rgba(252,250,255,${q.a})`; ctx.fill();
            q.drip = Math.min(1.6, q.drip + dt * 0.12);
        }

        // upper arms + forearms reaching in to press the breasts together
        for (const m of [-1, 1]) {
            const c2 = { skin: T.skin, line: T.skinLine };
            fillStrip(ctx, [{ x: 50 + m * 39, y: 21, f: 6.4, b: 6.4 }, { x: 50 + m * 45, y: 33, f: 5.2, b: 5.2 }, { x: 50 + m * 45.5, y: 45, f: 4.4, b: 4.4 }, { x: 50 + m * 33, y: 49, f: 3.6, b: 3.6 }], 1, c2, 0, 60);
        }
        // breasts, pressed together by her hands, closing around the shaft
        for (let i = 0; i < 2; i++) {
            const g = breastGeom(i, gap), m = g.m;
            ctx.save();
            ctx.translate(g.cx, g.cy); ctx.rotate(m * (0.08 + BR[i].vx * 0.004)); ctx.scale(1, 1 - BR[i].vy * 0.01);
            ctx.beginPath(); ctx.ellipse(0, 0, g.rx, g.ry, 0, 0, Math.PI * 2);
            // MDRG: flat fill + cel shade + thick outline on breasts
            ctx.fillStyle = T.skin; ctx.fill();
            celShade(ctx, () => { ctx.beginPath(); ctx.ellipse(0, 0, g.rx, g.ry, 0, 0, Math.PI * 2); }, T.skin);
            ctx.beginPath(); ctx.ellipse(0, 0, g.rx, g.ry, 0, 0, Math.PI * 2);
            ctx.strokeStyle = T.skinLine; ctx.lineWidth = LINE_W; ctx.stroke();
            ctx.save(); ctx.clip();
            ctx.beginPath(); ctx.ellipse(m * 1.5, 3, g.rx * 0.92, g.ry * 0.96, 0, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(160,70,95,.16)'; ctx.lineWidth = 3.4; ctx.stroke();
            ctx.beginPath(); ctx.ellipse(-m * 5.2, -6, 3.0, 5.0, m * 0.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
            ctx.restore();
            ctx.beginPath(); ctx.ellipse(m * 4.4, 2.6, 3.0, 2.6, 0, 0, Math.PI * 2);
            ctx.fillStyle = T.areola || '#e7a9b0'; ctx.fill(); ctx.strokeStyle = T.skinLine; ctx.lineWidth = LINE_W * 0.25; ctx.stroke();
            ctx.beginPath(); ctx.arc(m * 4.4, 2.6, 0.95, 0, Math.PI * 2); ctx.fillStyle = '#d98d9d'; ctx.fill();
            ctx.restore();
        }
        ctx.strokeStyle = 'rgba(120,50,70,.35)'; ctx.lineWidth = LINE_W * 0.3;
        for (const m of [-1, 1]) { ctx.beginPath(); ctx.moveTo(50 + m * gap, 24); ctx.quadraticCurveTo(50 + m * (gap + 0.4), 38, 50 + m * gap, 52); ctx.stroke(); }
        // the hands doing the pressing
        drawHand(breastGeom(0, gap), 0); drawHand(breastGeom(1, gap), 1);
        // part of the shaft that is above the breasts sits on top again
        const top = s.spine[0]?.pos;
        if (top && top.y < 24) {
            ctx.save(); ctx.beginPath(); ctx.rect(0, -5, 100, 29); ctx.clip();
            drawDevice(ctx, s, { device: cfg.device, cockType: cfg.cockType, strapColor: cfg.strapColor }, gv);
            ctx.restore();
        }
    }

    // ------------------------------------------------------------------- trib
    // two women scissoring on a bed, side view: reclined on their elbows,
    // hips pressed together, legs crossed over each other
    function drawTrib(s, cfg, dt) {
        const jx = s.jig.x * 0.5, jy = s.jig.y * 0.5;
        room(ctx);
        const bg = ctx.createLinearGradient(0, 52, 0, 62);
        const FL = floorColors({ bed1: THEME.bed1, bed2: THEME.bed2, bedLine: THEME.bedLine });
        bg.addColorStop(0, FL.bed1); bg.addColorStop(1, FL.bed2);
        ctx.fillStyle = bg; ctx.fillRect(-20, 52, 150, 40);
        ctx.strokeStyle = FL.bedLine; ctx.lineWidth = LINE_W * 0.3;
        ctx.beginPath(); ctx.moveTo(-20, 52); ctx.lineTo(130, 52); ctx.stroke();

        const span = (s.maxDepth - s.MIN_DEPTH) || 1;
        const k = Math.max(0, Math.min(1, (s.d - s.MIN_DEPTH) / span));
        const slide = (k - 0.5) * 7;                                   // she grinds along the contact line
        const press = Math.min(1, Math.abs(s.dVel) * 0.05);
        wet = Math.min(1, wet + Math.abs(s.dVel) * dt * 0.01);
        const her = { skin: T.skin, line: T.skinLine }, gv = { skin: T.giver.skin, line: T.giver.skinLine };

        // Two women scissoring, each reclined on one elbow. Built from tapered strips
        // (neck, chest, waist, hips, thighs, calves) so the proportions are human.
        // mx = +1 receiver (left) / -1 giver (right, mirrored).
        const fig = (mx, c, off, lag) => {
            const X = v => 50 - mx * (50 - v) + off.x, Y = v => v + off.y;
            const side = mx;                                         // mirroring flips the strip handedness
            const N = a => a.map(n => ({ x: X(n[0]), y: Y(n[1]), f: n[2], b: n[3] }));
            const limb = (nodes, sd, col) => { fillStrip(ctx, nodes, sd, col, 0, 60); rimLight(ctx, nodes, sd); };
            return {
                X, Y, side, N,
                farLeg() {
                    const col = { skin: shadeHex(c.skin, -14), line: c.line };
                    limb(N([[44, 47.5, 7.2, 7.4], [56, 48.6, 6, 6.2], [67, 49.4, 4.6, 5.2], [76, 50.2, 3, 3], [79, 50.4, 2.5, 2.5]]), -side, col);
                    foot(ctx, X(79.5), Y(50.8), mx, 5.6, col, 0);
                },
                arm() {
                    const col = { skin: shadeHex(c.skin, -10), line: c.line };
                    limb(N([[21, 20, 4.2, 4], [17.4, 27, 3.8, 3.6], [16, 33, 3.3, 3.1], [15.6, 41, 2.7, 2.6], [15.2, 47.4, 2.3, 2.3]]), -side, col);
                    handShape(ctx, X(15.2), Y(48.4), mx > 0 ? -0.1 : Math.PI + 0.1, 1.9, col);
                },
                torso() {
                    // shoulders -> chest -> waist -> hips, with a visible curve at the small of the back
                    const n = N([[19.6, 15.8, 5.2, 5.2], [21.6, 19.6, 7.2, 6.2], [25, 25, 7.8, 6.6], [29.6, 30.8, 5, 4.7], [34.6, 36.6, 7.8, 8.8], [40.4, 42.6, 9, 10.4], [43.6, 46, 8.4, 10]]);
                    fillStrip(ctx, n, side, c, 0, 60); innerShade(ctx, n, side); rimLight(ctx, n, side);
                    // neck + head in profile (nose and mouth only)
                    limb(N([[19.4, 15.6, 3.5, 3.6], [15.6, 10.6, 3.1, 3.2]]), side, c);
                    headProfile(ctx, X(12.6), Y(5.2), 6.4, mx, c, 0, 60);
                    // breast on the front of the chest, nipple, navel
                    const dir = { x: mx * 0.84, y: -0.06 };
                    breastProfile(ctx, X(26.8), Y(22.2), dir, 5.3 * (T.breast || 1), c, 0, 60, 0.5);
                    ctx.beginPath(); ctx.ellipse(X(36.4), Y(33.4), 0.45, 0.8, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(120,40,70,.5)'; ctx.fill();
                    // hip bone / waist crease lines
                    ctx.strokeStyle = 'rgba(120,40,70,.28)'; ctx.lineWidth = LINE_W * 0.25;
                    ctx.beginPath(); ctx.moveTo(X(38.4), Y(38.6)); ctx.quadraticCurveTo(X(42), Y(41), X(45.6), Y(41.4)); ctx.stroke();
                },
                nearLeg() {
                    // raised, bent leg: thigh with muscle taper, knee, calf bulge, ankle, foot
                    limb(N([[39, 41.8, 8, 7.4], [44, 38, 7.2, 6.6], [50, 33.6, 6.2, 5.6], [55.4, 29.8, 5.2, 4.8], [58.4, 28.2, 4.8, 4.6]]), -side, c);
                    limb(N([[58.4, 28.2, 4.6, 4.4], [62.4, 30.2, 4.4, 5.6], [66.6, 34.8, 3.9, 4.6], [69.6, 41, 2.8, 3], [71, 45.4, 2.4, 2.4]]), -side, c);
                    foot(ctx, X(71), Y(47.4), mx, 5.6, c, mx * 0.5);
                },
            };
        };
        const A = fig(1, her, { x: jx, y: jy });
        const B = fig(-1, gv, { x: -press * 0.4 - jx, y: slide - jy });
        A.farLeg(); B.farLeg();
        A.arm(); B.arm();
        A.torso(); B.torso();
        A.nearLeg(); B.nearLeg();

        // the two vulvas where the hips meet, slick strands between them
        const cxA = 49.6 + jx, cxB = 50.4 - press * 0.4 - jx, vy = 44.4;
        if (wet > 0.05) {
            ctx.strokeStyle = `rgba(214,236,250,${0.35 + 0.4 * wet})`; ctx.lineWidth = LINE_W * 0.25;
            for (let q = -1; q <= 1; q++) {
                ctx.beginPath(); ctx.moveTo(cxA, vy + q * 1.4 + jy);
                ctx.quadraticCurveTo(50, vy + q * 2.2 + slide * 0.5, cxB, vy + q * 1.4 + slide - jy); ctx.stroke();
            }
        }
        const lab = (x, y, c, sg) => {
            ctx.beginPath(); ctx.ellipse(x, y, 1.6, 2.9, sg * 0.12, 0, Math.PI * 2);
            // MDRG: flat fill instead of gradient
            ctx.fillStyle = shadeHex(c.skin, -14); ctx.fill(); ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W * 0.5; ctx.stroke();
        };
        for (const dy of [-1.8, 1.8]) lab(cxA - 0.5, vy + dy + jy, her, 1);
        for (const dy of [-1.8, 1.8]) lab(cxB + 0.5, vy + dy + slide - jy, gv, -1);
        ctx.beginPath(); ctx.ellipse(50, vy + slide * 0.5, 0.9, 1.1, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,170,205,.95)'; ctx.fill();
    }

    function render(sim) {
        const s = sim.state; lastS = s;
        if (!canvas.width) return;
        const cfg = getCfg();
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
        fx.update(dt);
        sq.a = Math.max(0, sq.a - dt); sq.b = Math.max(0, sq.b - dt);
        wet = Math.max(0, wet - dt * 0.01);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = THEME.clear; ctx.fillRect(0, 0, canvas.width, canvas.height);
        paintBackdrop(ctx, canvas.width, canvas.height, now / 1000);
        ctx.setTransform(scale, 0, 0, scale, ox, oy);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        if (sceneKey === 'titjob') drawTitjob(s, cfg, dt); else drawTrib(s, cfg, dt);
        paintOnBody(ctx, sceneKey, now / 1000, null);
        fx.draw(ctx);
        paintOverlay(ctx, canvas.width, canvas.height, now / 1000);
    }

    function setPhal(g, r) { Object.assign(KIT_STATE.phal, g || {}); Object.assign(KIT_STATE.phalR, r || {}); }
    const skinZones = {};
    function takeSkinZones() { const o = { ...skinZones }; for (const k of Object.keys(skinZones)) delete skinZones[k]; return o; }
    function takeSkinHits() { return 0; }
    function orgasm(who, kind, cfg, opts) {
        const s = lastS; if (!s) return;
        if (heartsOn && (kind === 'cum' || kind === 'squirt')) fx.heartBurst(50, 28);
        if (kind === 'piss') {
            if (sceneKey === 'titjob') { if (who === 'giver' && s.spine[0]) fx.fire('piss', { x: s.spine[0].pos.x, y: s.spine[0].pos.y }, { x: 0, y: -1 }, 0.9, 3.4, 0.08); }
            else fx.fire('piss', { x: who === 'receiver' ? 50.4 : 49.6, y: 46 }, { x: who === 'receiver' ? -0.4 : 0.4, y: 0.9 }, 0.8, 3.4, 0.06);
            return;
        }
        if (sceneKey === 'titjob') {
            if (who === 'giver' && kind === 'cum') {
                const tip = s.spine[0].pos;
                const m = opts?.mods || {}, vol = m.amount ?? 1, vis = m.visc ?? 1;
                // where it lands follows the cock: higher up the chest = closer to the face
                let d = { x: 0, y: -1 };
                fx.fire('cum', { x: tip.x, y: tip.y }, d, 0.95, 2.0 * Math.max(0.5, Math.min(2.2, 0.55 + 0.45 * vol)), 0.32, { vol, visc: vis, clear: !!m.clear, zone: null });
                const reach = 6 + 8 * Math.min(1.5, Math.sqrt(vol));
                const cx = tip.x + (Math.random() - 0.5) * 4, cy = Math.max(2, Math.min(40, tip.y - reach));
                const n = Math.max(2, Math.round(16 * Math.min(3, vol)));
                for (let i = 0; i < n; i++) {
                    const p = { x: cx + (Math.random() - 0.5) * 12, y: Math.max(0.5, cy + (Math.random() - 0.5) * 9) };
                    splats.push({ x: p.x, y: p.y, r: 0.2, rmax: (0.7 + Math.random() * 1.8) * (0.85 + 0.15 * Math.min(3, vis)), vy: (0.4 + Math.random() * 0.5) / Math.sqrt(vis), drip: 0, a: m.clear ? 0.55 : 0.85, clear: !!m.clear });
                    const z = classifySplat('titjob', p, null, 'none');
                    skinZones[z] = (skinZones[z] || 0) + 1;
                }
                if (splats.length > 90) splats.splice(0, splats.length - 90);
            }
        } else {
            if (kind === 'squirt') {
                if (who === 'receiver') fx.fire('squirt', { x: 50.4, y: 47 }, { x: -0.4, y: 0.9 }, 1.0, 2.4, 0.22);
                else fx.fire('squirt', { x: 49.6, y: 47 }, { x: 0.4, y: 0.9 }, 1.0, 2.4, 0.22);
            }
        }
    }
    function resetFx() { fx.reset(); splats.length = 0; wet = 0; }
    const CUM = { classic: 'rgba(252, 250, 255, 0.92)', pink: 'rgba(255, 190, 225, 0.92)', gold: 'rgba(255, 220, 110, 0.92)', blue: 'rgba(150, 220, 255, 0.92)', black: 'rgba(40, 36, 52, 0.95)', green: 'rgba(170, 255, 170, 0.92)', glitter: 'rgba(255, 245, 255, 0.95)', rainbow: 'rgba(255, 235, 250, 0.92)' };
    let heartsOn = false;
    function setLook(lk) {
        fx.mult = Math.max(0.05, Math.min(20, lk?.cum ?? 1)); T.breast = lk?.breast ?? 1; if (lk?.lip) KIT_PAL.lip = lk.lip;
        KIT_STATE.wet = !!lk?.wet; KIT_PAL.cum = CUM[lk?.cumColor] || CUM.classic; KIT_PAL.rainbow = lk?.cumColor === 'rainbow'; heartsOn = !!lk?.hearts;
    }
    function hearts() { fx.heartBurst(50, 30, 18); }
    function autoSpank() { return false; }
    function clean() { splats.length = 0; fx.puddles.length = 0; }
    function destroy() { ro.disconnect(); }
    function setSkin(her, him, giverBody) {
        T.skin = her.skin; T.skinLine = her.skinLine; T.crease = 'rgba(178,90,114,.5)';
        T.shaft = him.shaft; T.shaftLine = him.shaftLine; T.glans = him.glans; T.glansLine = him.glansLine;
        T.giver = giverBody ? { skin: giverBody.skin, skinLine: giverBody.skinLine } : { skin: her.skin, skinLine: her.skinLine };
    }
    return { render, screenToScene, resize, destroy, setSkin, setLook, clean, hearts, autoSpank, orgasm, resetFx, setPhal, takeSkinZones, takeSkinHits, pointerDown, pointerMove, pointerUp };
}
