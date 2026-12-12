// Shared drawing kit for every X-ray renderer (v3).
// The physics sim only knows "a shaft of some girth moving along a canal".
// What that shaft LOOKS like is decided here from the scene config:
//   cock      - shaft + glans + balls (his skin tone)
//   finger    - two fingers + hand + forearm
//   tongue    - flat pink tongue coming out of a mouth (lips + nose + chin only)
//   strapon   - pink silicone dildo on a harness plate and straps
// Everything is drawn in scene units (100 x 60), same line language as the
// original renderers.

import { COCK_TYPES, STRAP_COLORS } from './config.js';
import { LINE_W } from './anatomy.js';
export const KIT_STATE = { wet: false, scale: 6, glowX: false, phalR: { ext: 1, sheath: 0, wriggle: 0, time: 0, tendrilIn: 8, mainIn: 7 }, phal: { ext: 1, sheath: 0, wriggle: 0, time: 0, mood: 0.5, tendrilIn: 8, mainIn: 7, count: 4 } };

export const KIT_PAL = {
    shaft: '#f3bfa9', shaftLine: '#b06550', glans: '#eb9f9d', glansLine: '#c96b62',
    balls: '#eeb39f', highlight: 'rgba(255,255,255,0.45)',
    tongue: '#e8708a', tongueLine: '#a8405c', tongueGroove: 'rgba(150,40,70,0.45)',
    lip: '#e58b9b', lipLine: '#a8506a',
    silicone: '#ff7fb5', siliconeLine: '#c24a86', siliconeShine: 'rgba(255,255,255,0.65)',
    harness: '#5a2c46', harnessLine: '#3a1a2c', buckle: '#d9c27a',
    nail: 'rgba(255,240,244,0.75)',
    cum: 'rgba(252, 250, 255, 0.92)',
    squirt: 'rgba(196, 228, 248, 0.82)', squirtLine: 'rgba(150, 196, 226, 0.9)',
};

export function smoothPath(ctx, points, cont = false) {
    if (points.length < 2) return;
    if (cont) ctx.lineTo(points[0].x, points[0].y);
    else ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
        const mx = (points[i].x + points[i + 1].x) / 2;
        const my = (points[i].y + points[i + 1].y) / 2;
        ctx.quadraticCurveTo(points[i].x, points[i].y, mx, my);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
}

// edges of the spine (tip -> base) offset by rScale * radius (optionally
// only the part with u in [u0,u1])
function edges(spine, rScale = 1, u0 = 0, u1 = Infinity, rOverride = null) {
    const top = [], bot = [], mid = [];
    for (let i = 0; i < spine.length; i++) {
        const q = spine[i];
        if (q.u < u0 || q.u > u1) continue;
        const a = spine[Math.max(0, i - 1)].pos, b = spine[Math.min(spine.length - 1, i + 1)].pos;
        let tx = b.x - a.x, ty = b.y - a.y;
        const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const r = (rOverride ? rOverride(q) : q.r) * rScale;
        top.push({ x: q.pos.x - ty * r, y: q.pos.y + tx * r, u: q.u });
        bot.push({ x: q.pos.x + ty * r, y: q.pos.y - tx * r, u: q.u });
        mid.push({ x: q.pos.x, y: q.pos.y, u: q.u, tx, ty });
    }
    return { top, bot, mid };
}

function capPoly(end, tx, ty, r, steps = 7) { // rounded tip beyond `end` along (tx,ty)... tip direction = -t (spine runs tip->base)
    const px = -ty, py = tx;
    const out = [];
    for (let k = 1; k < steps; k++) {
        const a = (k / steps) * Math.PI;
        out.push({
            x: end.x + px * Math.cos(a) * r - tx * Math.sin(a) * r,
            y: end.y + py * Math.cos(a) * r - ty * Math.sin(a) * r,
        });
    }
    return out;
}

// ---------------------------------------------------------------------------
// cock (giver)
// ---------------------------------------------------------------------------
function decorate(ctx, spine, top, bot, st, accent) {
    if (!st) return;
    const n = top.length;
    ctx.save();
    ctx.lineCap = 'round';
    const mid = i => ({ x: (top[i].x + bot[i].x) / 2, y: (top[i].y + bot[i].y) / 2 });
    if (st.ridges || st.ribs) {
        for (let i = 6; i < n - 2; i += 3) {
            if (spine[i] && spine[i].u < 4.5) continue;
            ctx.beginPath(); ctx.moveTo(top[i].x, top[i].y); ctx.quadraticCurveTo(mid(i).x + (mid(i).x - top[i].x) * 0.0, mid(i).y, bot[i].x, bot[i].y);
            ctx.strokeStyle = st.ribs ? (st.glow || '#7ff') : 'rgba(60,20,30,0.38)'; ctx.lineWidth = st.ribs ? LINE_W * 0.35 : LINE_W * 0.3;
            if (st.ribs) { ctx.shadowColor = st.glow; ctx.shadowBlur = 4 * KIT_STATE.scale / 6; }
            ctx.stroke();
        }
    }
    if (st.barbs) {
        for (let i = 8; i < n - 3; i += 3) {
            for (const [edge, other] of [[top, bot], [bot, top]]) {
                const p = edge[i], q = edge[i + 1], m = mid(i);
                let nx = p.x - m.x, ny = p.y - m.y; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
                const tx = q.x - p.x, ty = q.y - p.y;
                ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + nx * 1.5 + tx * 1.1, p.y + ny * 1.5 + ty * 1.1); ctx.lineTo(q.x, q.y); ctx.closePath();
                ctx.fillStyle = 'rgba(90,25,45,0.85)'; ctx.fill(); ctx.strokeStyle = 'rgba(40,10,20,0.9)'; ctx.lineWidth = LINE_W * 0.18; ctx.stroke();
                void other;
            }
        }
    }
    if (st.scales) {
        ctx.strokeStyle = 'rgba(15,60,30,0.55)'; ctx.lineWidth = LINE_W * 0.2;
        for (let i = 6; i < n - 2; i += 2) for (const f of [-0.5, 0, 0.5]) {
            const m = mid(i), jx = (top[i].x - m.x) * f * 1.2 + ((i % 4) ? 0 : (top[i].x - m.x) * 0.5), jy = (top[i].y - m.y) * f * 1.2 + ((i % 4) ? 0 : (top[i].y - m.y) * 0.5);
            ctx.beginPath(); ctx.arc(m.x + jx, m.y + jy, 0.8, 0.2, Math.PI - 0.2); ctx.stroke();
        }
    }
    if (st.suckers) {
        for (let i = 7; i < n - 2; i += 3) {
            const p = bot[i], m = mid(i);
            const c = { x: (p.x * 2 + m.x) / 3, y: (p.y * 2 + m.y) / 3 };
            ctx.beginPath(); ctx.arc(c.x, c.y, 0.95, 0, Math.PI * 2); ctx.fillStyle = st.glans || '#d9a5ff'; ctx.fill(); ctx.strokeStyle = 'rgba(40,10,70,0.7)'; ctx.lineWidth = LINE_W * 0.18; ctx.stroke();
            ctx.beginPath(); ctx.arc(c.x, c.y, 0.4, 0, Math.PI * 2); ctx.fillStyle = 'rgba(40,10,70,0.55)'; ctx.fill();
        }
    }
    ctx.restore();
    void accent;
}

function drawCock(ctx, s, T, withBalls = true, style = null) {
    const spine = s.spine;
    if (spine.length < 3) return;
    const { top, bot } = edges(spine);
    const tipMid = spine[0].pos, nx = spine[1].pos.x - tipMid.x, ny = spine[1].pos.y - tipMid.y;
    const nl = Math.hypot(nx, ny) || 1;
    const cap = capPoly(tipMid, nx / nl, ny / nl, Math.max(0.2, spine[0].r), 7);
    void cap;
    ctx.beginPath();
    smoothPath(ctx, top);
    smoothPath(ctx, [...bot].reverse(), true);
    ctx.closePath();
    // MDRG: flat fill + thick outline
    if (style?.glow) { ctx.save(); ctx.shadowColor = style.glow; ctx.shadowBlur = 8 * KIT_STATE.scale / 6; }
    ctx.fillStyle = T.shaft; ctx.fill();
    if (style?.glow) ctx.restore();
    ctx.strokeStyle = T.shaftLine; ctx.lineWidth = LINE_W; ctx.stroke();
    decorate(ctx, spine, top, bot, style, T.shaft);
    // veins
    ctx.save(); ctx.lineWidth = LINE_W * 0.2; ctx.strokeStyle = 'rgba(170,80,95,0.55)';
    for (const off of [-0.45, 0.1, 0.5]) {
        ctx.beginPath();
        const pts = spine.filter(p => p.u > 4.6).map((p, i, arr) => {
            const a = arr[Math.max(0, i - 1)].pos, b = arr[Math.min(arr.length - 1, i + 1)].pos;
            let tx = b.x - a.x, ty = b.y - a.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
            const w = (off + 0.18 * Math.sin(p.u * 0.55 + off * 9)) * p.r;
            return { x: p.pos.x - ty * w, y: p.pos.y + tx * w };
        });
        smoothPath(ctx, pts); ctx.stroke();
    }
    ctx.restore();

    const gTop = top.filter(p => p.u <= 4.0), gBot = bot.filter(p => p.u <= 4.0);
    if (gTop.length > 1) {
        ctx.beginPath();
        smoothPath(ctx, gTop);
        smoothPath(ctx, [...gBot].reverse(), true);
        ctx.closePath();
        // MDRG: flat fill glans
        ctx.fillStyle = T.glans; ctx.fill();
        ctx.strokeStyle = T.glansLine; ctx.lineWidth = LINE_W * 0.7; ctx.stroke();
    }
    ctx.beginPath();
    smoothPath(ctx, top.map(p => ({ x: p.x + 0.1, y: p.y + 0.5 })));
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = LINE_W * 0.3; ctx.stroke();

    if (KIT_STATE.wet) {                                  // lube / wet sheen
        ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = LINE_W * 0.45; ctx.lineCap = 'round';
        ctx.beginPath(); smoothPath(ctx, top.filter((p, i) => i % 1 === 0).map(p => ({ x: p.x + 0.1, y: p.y + 0.9 }))); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 6; i < top.length - 2; i += 6) { ctx.beginPath(); ctx.ellipse((top[i].x + bot[i].x) / 2, (top[i].y + bot[i].y) / 2, 0.55, 0.28, 0.4, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
    }
    if (withBalls) drawBalls(ctx, s, T);
}

export function drawBalls(ctx, s, T) {
    const B = s.ballsCenter, out = s.entranceTan;
    const bAng = Math.atan2(out.y, out.x);
    const sq = s.ballsSquash || 0;
    const rA = s.BALLS_R * (1 - 0.35 * sq);
    const rP = s.BALLS_R * (1 + 0.28 * sq);
    ctx.beginPath();
    ctx.ellipse(B.x - out.y * 3.0, B.y + out.x * 3.0, rA * 0.8, rP * 0.8, bAng, 0, Math.PI * 2);
    ctx.fillStyle = KIT_PAL.balls; ctx.fill();
    ctx.strokeStyle = T.shaftLine; ctx.lineWidth = LINE_W * 0.7; ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(B.x, B.y, rA, rP, bAng, 0, Math.PI * 2);
    ctx.fillStyle = T.shaft; ctx.fill();
    ctx.strokeStyle = T.shaftLine; ctx.lineWidth = LINE_W * 0.7; ctx.stroke();
}


// ---------------------------------------------------------------------------
// Phalaean: furred sheath bump with a hole, furred ballsack, lighter thicker fur
// patch around the genitals, and four brown hairy tendrils that slide out of
// slits right under the tip. KIT_STATE.phal drives it:
//   sheath  0 = cock out .. 1 = fully retracted into the body
//   ext     0 = tendrils retracted .. 1 = fully out (8 in by default)
//   wriggle 0..1 how actively the tendrils move
// ---------------------------------------------------------------------------
const FUR = { body: '#8a5a3c', bodyLine: '#4f3020', patch: '#c9a27c', patchLine: '#8a6a4a', tendril: '#f07aa0', tendrilLine: '#8e2c52', hair: 'rgba(60,34,20,0.75)', hairLight: 'rgba(200,160,120,0.8)' };

function furTicks(ctx, cx, cy, rx, ry, n, col, seed = 1, len = 1.0) {
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 0.22; ctx.lineCap = 'round';
    let r = seed * 9301 + 49297;
    const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
        const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
        const ang = a + (rnd() - 0.5) * 0.8;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * 0.9 * len, y + Math.sin(ang) * 0.9 * len); ctx.stroke();
    }
    ctx.restore();
}

// base = where the sheath sits on the giver's body, out = outward tangent (away from the canal)
export function drawPhalaeanSheath(ctx, base, out, fur = FUR, openAmt = 0) {
    const ang = Math.atan2(out.y, out.x);
    // lighter, thicker fur patch surrounding the genitals
    ctx.beginPath(); ctx.ellipse(base.x + out.x * 1.2, base.y + out.y * 1.2, 7.6, 5.4, ang, 0, Math.PI * 2);
    ctx.fillStyle = fur.patch; ctx.fill(); ctx.strokeStyle = fur.patchLine; ctx.lineWidth = LINE_W * 0.25; ctx.stroke();
    furTicks(ctx, base.x + out.x * 1.2, base.y + out.y * 1.2, 7.4, 5.2, 70, fur.hairLight, 3, 1.1);
    // the small bump with the hole the cock comes out of
    ctx.beginPath(); ctx.ellipse(base.x + out.x * 0.4, base.y + out.y * 0.4, 3.0, 2.3, ang, 0, Math.PI * 2);
    ctx.fillStyle = fur.body; ctx.fill(); ctx.strokeStyle = fur.bodyLine; ctx.lineWidth = LINE_W * 0.5; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(base.x - out.x * 0.8 + out.x * 2.4, base.y - out.y * 0.8 + out.y * 2.4, 0.8 + openAmt * 1.4, 0.5 + openAmt * 0.9, ang + Math.PI / 2, 0, Math.PI * 2);
    ctx.fillStyle = '#3a1a22'; ctx.fill();
    furTicks(ctx, base.x + out.x * 0.4, base.y + out.y * 0.4, 2.8, 2.0, 18, fur.hair, 5, 0.8);
}

// furred ballsack (covered in fur like the rest of his body). Replaces the bare balls.
export function drawPhalaeanBalls(ctx, s) {
    const B = s.ballsCenter, out = s.entranceTan, bAng = Math.atan2(out.y, out.x), sq = s.ballsSquash || 0;
    const rA = s.BALLS_R * (1 - 0.35 * sq), rP = s.BALLS_R * (1 + 0.28 * sq);
    for (const [ox, oy, k] of [[-out.y * 3.0, out.x * 3.0, 0.8], [0, 0, 1]]) {
        ctx.beginPath(); ctx.ellipse(B.x + ox, B.y + oy, rA * k, rP * k, bAng, 0, Math.PI * 2);
        ctx.fillStyle = FUR.body; ctx.fill(); ctx.strokeStyle = FUR.bodyLine; ctx.lineWidth = LINE_W * 0.5; ctx.stroke();
        furTicks(ctx, B.x + ox, B.y + oy, rA * k * 0.9, rP * k * 0.9, 34, FUR.hair, 11 + Math.round(ox));
    }
}

// four tendrils from slits just under the tip. `reach(e)` is the canal-arc position e units past the
// tip (so they follow the canal); wiggle adds the caressing motion; excess length that does not fit curls.
export function drawPhalaeanTendrils(ctx, s, ext, wriggle, time, wantLen, roomLen) {
    if (ext <= 0.01 || !s.spine.length || !s.spinePoint) return;
    const len = Math.max(0, wantLen * ext);
    const fit = Math.min(len, Math.max(0, roomLen));
    const curl = Math.max(0, len - fit);                          // length that has no room: folds into loops
    const tip = s.spine[0].pos;
    const n = Math.max(6, Math.round(len / 1.2));
    const slitU = 2.6;                                             // slits sit just behind the glans tip
    const base = s.spine.find(p => p.u >= slitU) || s.spine[0];
    for (let k = 0; k < 4; k++) {
        const side = k < 2 ? (k === 0 ? 1 : -1) : 0;                // two lateral tendrils, two front/back ones
        const depth = k >= 2 ? (k === 2 ? 0.5 : -0.5) : 0;
        const ph = k * 1.7;
        const pts = [];
        for (let i = 0; i <= n; i++) {
            const e = (i / n) * len;
            const along = Math.min(e, fit);
            const a = s.d + along - 0.0;                            // arc position along the canal
            const p = s.spinePoint(a);
            // local normal of the canal at that point
            const p2 = s.spinePoint(a + 0.6), p1 = s.spinePoint(a - 0.6);
            let tx = p2.x - p1.x, ty = p2.y - p1.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
            const nx = -ty, ny = tx;
            const spread = 1.1 + 0.55 * Math.min(1, e / 3);          // fan out a little from the slits
            const wob = Math.sin(time * (2.2 + wriggle * 3.4) + i * 0.55 + ph) * (0.35 + 1.5 * wriggle) * Math.min(1, e / 5);
            const lat = side * spread + depth * 0.7 + wob * (side === 0 ? 0.6 : 1);
            const loop = e > fit ? Math.sin((e - fit) * 1.5 + ph) * Math.min(2.6, curl * 0.25) : 0;
            pts.push({ x: p.x + nx * (lat + loop) - tx * (e > fit ? Math.min(2.4, (e - fit) * 0.5) : 0), y: p.y + ny * (lat + loop) - ty * (e > fit ? Math.min(2.4, (e - fit) * 0.5) : 0) });
        }
        // start the strand at the slit on the cock (not at the tip)
        pts.unshift({ x: base.pos.x + (pts[0].x - tip.x) * 0.2, y: base.pos.y + (pts[0].y - tip.y) * 0.2 });
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const w0 = 1.0, w1 = 0.55;
        for (let pass = 0; pass < 2; pass++) {
            ctx.beginPath(); smoothPath(ctx, pts);
            ctx.strokeStyle = pass === 0 ? FUR.tendrilLine : FUR.tendril; ctx.lineWidth = pass === 0 ? w0 + 0.45 : w0 * 0.75; ctx.stroke();
        }
        // tapered rounded end + short hairs along it
        const e = pts[pts.length - 1];
        ctx.beginPath(); ctx.arc(e.x, e.y, w1 * 0.6, 0, Math.PI * 2); ctx.fillStyle = FUR.tendril; ctx.fill();
        ctx.strokeStyle = FUR.hair; ctx.lineWidth = 0.2;
        for (let i = 2; i < pts.length - 1; i += 2) {
            const a = pts[i], b = pts[i + 1];
            let dx = b.x - a.x, dy = b.y - a.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
            for (const m of [1, -1]) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x - dy * m * 0.85 + dx * 0.5, a.y + dx * m * 0.85 + dy * 0.5); ctx.stroke(); }
        }
        ctx.restore();
    }
    // the four slits themselves, drawn as small dark ticks on the cock under the tip
    void tip;
}

// ---------------------------------------------------------------------------
// finger (two fingers + hand + forearm)
// ---------------------------------------------------------------------------
function drawFingers(ctx, s, T) {
    const spine = s.spine;
    if (spine.length < 3) return;
    const FL = s.VISIBLE_LEN;               // finger length (units)
    const skin = T.skin || '#f7cdd2', line = T.skinLine || '#b25a72';
    const fr = u => Math.max(0.5, s.spine.find(p => p.u >= u)?.r ?? 1);
    const fingerR = q => (q.u < 1.4 ? 0.45 + 0.4 * q.u : 0.85 + 0.03 * Math.sin(q.u * 0.9)) * 1.0;

    // the second finger rides slightly behind/below (drawn first, a shade darker)
    for (const pass of [1, 0]) {
        const e = edges(spine, 1, 0, FL + 1, fingerR);
        const off = pass === 1 ? 0.95 : 0;
        const shift = p => {
            const q = e.mid.find(m => m.u === p.u) || e.mid[0];
            return { x: p.x - (-q.ty) * off * 0 + (q.ty) * off, y: p.y + (-q.tx) * off, u: p.u };
        };
        const top = e.top.map(shift), bot = e.bot.map(shift);
        const tip = e.mid[0];
        const cap = capPoly({ x: tip.x + (pass ? tip.ty * off : 0), y: tip.y + (pass ? -tip.tx * off : 0) }, tip.tx, tip.ty, fingerR({ u: 0.9 }));
        ctx.beginPath();
        smoothPath(ctx, top);
        smoothPath(ctx, [...bot].reverse(), true);
        for (const c of cap) ctx.lineTo(c.x, c.y);
        ctx.closePath();
        ctx.fillStyle = pass ? shade(skin, -10) : skin; ctx.fill();
        ctx.strokeStyle = line; ctx.lineWidth = LINE_W * 0.7; ctx.stroke();
        if (!pass) { // nail + knuckle creases on the front finger
            const nail = e.top.filter(p => p.u > 0.4 && p.u < 3.2);
            if (nail.length > 1) {
                ctx.beginPath();
                smoothPath(ctx, nail.map(p => ({ x: p.x + (-(e.mid[0].ty)) * 0.0 + e.mid[0].ty * 0.35, y: p.y - e.mid[0].tx * 0.35 })));
                ctx.strokeStyle = KIT_PAL.nail; ctx.lineWidth = LINE_W * 0.55; ctx.stroke();
            }
            for (const kf of [0.38, 0.72]) {
                const m = e.mid.find(q => q.u >= FL * kf);
                if (!m) continue;
                ctx.beginPath();
                ctx.moveTo(m.x - m.ty * 0.9, m.y + m.tx * 0.9);
                ctx.lineTo(m.x + m.ty * 0.9, m.y - m.tx * 0.9);
                ctx.strokeStyle = line; ctx.lineWidth = LINE_W * 0.2; ctx.stroke();
            }
        }
    }
    // palm / back of hand then wrist + forearm (they stay outside the body)
    const base = spine.filter(p => p.u >= FL - 1.5);
    const bs = base[0], bl = spine[spine.length - 1];
    const dx = bl.pos.x - bs.pos.x, dy = bl.pos.y - bs.pos.y;
    const dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, px = -uy, py = ux;
    const hx = bs.pos.x, hy = bs.pos.y;
    const handLen = 7.5, handW = 3.3, wristW = 2.3, armLen = 20, armW = 2.8;
    const pt = (a, b) => ({ x: hx + ux * a + px * b, y: hy + uy * a + py * b });
    ctx.beginPath();
    const poly = [pt(-0.5, -handW * 0.55), pt(2.5, -handW), pt(7, -handW * 0.95), pt(handLen, -wristW), pt(armLen * 0.4, -armW),
        pt(armLen, -armW * 1.15), pt(armLen, armW * 1.15), pt(armLen * 0.4, armW), pt(handLen, wristW), pt(7, handW * 0.9), pt(2.5, handW * 0.95), pt(-0.5, handW * 0.5)];
    smoothPath(ctx, poly);
    ctx.closePath();
    ctx.fillStyle = skin; ctx.fill();
    ctx.strokeStyle = line; ctx.lineWidth = LINE_W; ctx.stroke();
    // thumb
    ctx.beginPath();
    ctx.ellipse(hx + ux * 3.6 + px * (handW * 0.95), hy + uy * 3.6 + py * (handW * 0.95), 1.0, 2.9, Math.atan2(uy, ux) + 0.9, 0, Math.PI * 2);
    ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = LINE_W * 0.7; ctx.stroke();
    // curled-down fingers (ring + pinky) as two small knuckle bumps
    for (const k of [1, 2]) {
        ctx.beginPath();
        ctx.ellipse(hx + ux * 0.6 + px * (-handW * 0.3 + k * 1.25), hy + uy * 0.6 + py * (-handW * 0.3 + k * 1.25), 1.15, 0.9, Math.atan2(uy, ux), 0, Math.PI * 2);
        ctx.fillStyle = skin; ctx.fill(); ctx.stroke();
    }
    void fr;
}

function lighten(c, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(c);
    if (!m) return c;
    const n = parseInt(m[1], 16), f = v => Math.max(0, Math.min(255, v + amt));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function shade(hex, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const c = v => Math.max(0, Math.min(255, v + amt));
    return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

// ---------------------------------------------------------------------------
// tongue + mouth
// ---------------------------------------------------------------------------
function drawTongue(ctx, s, T) {
    const spine = s.spine;
    if (spine.length < 3) return;
    const TL = s.VISIBLE_LEN;
    const tr = q => Math.max(0.45, 0.6 + 0.42 * Math.min(1, q.u / 5) + (q.u > TL - 2 ? 0.3 : 0));
    const e = edges(spine, 1, 0, TL + 1, tr);
    const tip = e.mid[0];
    ctx.beginPath();
    smoothPath(ctx, e.top);
    smoothPath(ctx, [...e.bot].reverse(), true);
    for (const c of capPoly(tip, tip.tx, tip.ty, tr({ u: 0.6 }))) ctx.lineTo(c.x, c.y);
    ctx.closePath();
    ctx.fillStyle = KIT_PAL.tongue; ctx.fill();
    ctx.strokeStyle = KIT_PAL.tongueLine; ctx.lineWidth = LINE_W * 0.7; ctx.stroke();
    ctx.beginPath();                               // centre groove
    smoothPath(ctx, e.mid.filter(m => m.u > 0.8).map(m => ({ x: m.x, y: m.y })));
    ctx.strokeStyle = KIT_PAL.tongueGroove; ctx.lineWidth = LINE_W * 0.25; ctx.stroke();
    ctx.beginPath();                               // wet highlight
    smoothPath(ctx, e.top.filter(p => p.u > 1).map(p => ({ x: p.x + 0.1, y: p.y + 0.45 })));
    ctx.strokeStyle = KIT_PAL.highlight; ctx.lineWidth = LINE_W * 0.25; ctx.stroke();

    // mouth at the base: lips around the tongue, a bit of chin and the nose only
    const bs = spine.find(p => p.u >= TL) || spine[spine.length - 1];
    const bl = spine[spine.length - 1];
    let dx = bl.pos.x - bs.pos.x, dy = bl.pos.y - bs.pos.y;
    if (Math.hypot(dx, dy) < 0.5) { const p2 = spine[Math.max(0, spine.length - 3)]; dx = bl.pos.x - p2.pos.x; dy = bl.pos.y - p2.pos.y; }
    const dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
    let px = -uy, py = ux;
    if (py > 0) { px = -px; py = -py; }          // px,py = "up" side
    const hx = bs.pos.x - ux * 0.6, hy = bs.pos.y - uy * 0.6;
    const skin = T.skin || '#f7cdd2', line = T.skinLine || '#b25a72';
    const pt = (a, b) => ({ x: hx + ux * a + px * b, y: hy + uy * a + py * b });
    // chin / lower face block (behind the lips)
    ctx.beginPath();
    smoothPath(ctx, [pt(0, -2.0), pt(3, -3.6), pt(8, -6), pt(15, -7), pt(19, -3), pt(19, 8), pt(15, 11), pt(8, 9), pt(3, 5.4), pt(0, 3.6)]);
    ctx.closePath();
    ctx.fillStyle = skin; ctx.fill();
    ctx.strokeStyle = line; ctx.lineWidth = LINE_W; ctx.stroke();
    // nose (only facial feature besides the mouth)
    ctx.beginPath();
    ctx.ellipse(pt(4.2, 8.4).x, pt(4.2, 8.4).y, 2.1, 1.5, Math.atan2(uy, ux) + 0.35, 0, Math.PI * 2);
    ctx.fillStyle = skin; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = LINE_W * 0.7; ctx.stroke();
    // lips
    for (const m of [1, -1]) {
        const c = pt(-0.3, m * 2.2);
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, 1.0 + (m > 0 ? 0.1 : 0.35), 2.3, Math.atan2(py, px) + Math.PI / 2 + m * 0.18, 0, Math.PI * 2);
        ctx.fillStyle = KIT_PAL.lip; ctx.fill();
        ctx.strokeStyle = KIT_PAL.lipLine; ctx.lineWidth = LINE_W * 0.3; ctx.stroke();
    }
    // tongue base re-drawn over the lips so it reads as coming out of the mouth
    const baseSeg = e.mid.filter(m => m.u > TL - 3.5 && m.u <= TL + 0.2);
    if (baseSeg.length > 1) {
        ctx.beginPath();
        smoothPath(ctx, baseSeg.map(m => ({ x: m.x, y: m.y })));
        ctx.strokeStyle = KIT_PAL.tongue; ctx.lineWidth = 2.2; ctx.stroke();
    }
}

// ---------------------------------------------------------------------------
// strap-on: pink silicone on a harness plate + straps
// ---------------------------------------------------------------------------
function drawStrapon(ctx, s, T, style = null, color = null) {
    const spine = s.spine;
    if (spine.length < 3) return;
    const DL = s.VISIBLE_LEN;
    const sr = q => Math.max(0.5, q.r * 0.98);
    const e = edges(spine, 1, 0, DL + 0.5, sr);
    const tip = e.mid[0];
    ctx.beginPath();
    smoothPath(ctx, e.top);
    smoothPath(ctx, [...e.bot].reverse(), true);
    for (const c of capPoly(tip, tip.tx, tip.ty, sr({ r: spine[0].r, u: 0 }))) ctx.lineTo(c.x, c.y);
    ctx.closePath();
    const col = color || style?.shaft || KIT_PAL.silicone;
    if (style?.glow) { ctx.save(); ctx.shadowColor = style.glow; ctx.shadowBlur = 8 * KIT_STATE.scale / 6; }
    ctx.fillStyle = col; ctx.fill();
    if (style?.glow) ctx.restore();
    ctx.strokeStyle = style?.shaftLine || KIT_PAL.siliconeLine; ctx.lineWidth = LINE_W; ctx.stroke();
    decorate(ctx, spine, e.top, e.bot, style, col);
    ctx.beginPath();
    smoothPath(ctx, e.top.filter(p => p.u > 1 && p.u < DL - 1).map(p => ({ x: p.x + 0.15, y: p.y + 0.65 })));
    ctx.strokeStyle = KIT_PAL.siliconeShine; ctx.lineWidth = LINE_W * 0.35; ctx.stroke();
    // subtle ridge line just under the head
    const rg = e.mid.find(m => m.u >= 3.6);
    if (rg) {
        ctx.beginPath();
        ctx.moveTo(rg.x - rg.ty * 2.6, rg.y + rg.tx * 2.6);
        ctx.lineTo(rg.x + rg.ty * 2.6, rg.y - rg.tx * 2.6);
        ctx.strokeStyle = KIT_PAL.siliconeLine; ctx.lineWidth = LINE_W * 0.25; ctx.stroke();
    }
    // base plate + harness (the wearer's hip is a soft blob in her skin tone)
    const bs = spine.find(p => p.u >= DL) || spine[spine.length - 1];
    const bl = spine[spine.length - 1];
    const dx = bl.pos.x - bs.pos.x || -s.entranceTan.x * -1, dy = bl.pos.y - bs.pos.y;
    let ux = dx, uy = dy; const ul = Math.hypot(ux, uy);
    if (ul < 0.3) { ux = s.entranceTan.x; uy = s.entranceTan.y; } else { ux /= ul; uy /= ul; }
    const px = -uy, py = ux;
    const pt = (a, b) => ({ x: bs.pos.x + ux * a + px * b, y: bs.pos.y + uy * a + py * b });
    const hipSkin = T.skinGiver || T.skin || '#f7cdd2', hipLine = T.skinGiverLine || T.skinLine || '#b25a72';
    ctx.beginPath();
    smoothPath(ctx, [pt(1.2, -9.5), pt(7, -11.5), pt(18, -12), pt(30, -11), pt(30, 11), pt(18, 12), pt(7, 11.5), pt(1.2, 9.5)]);
    ctx.closePath();
    ctx.fillStyle = hipSkin; ctx.fill();
    ctx.strokeStyle = hipLine; ctx.lineWidth = LINE_W; ctx.stroke();
    // straps running around the hips
    ctx.strokeStyle = KIT_PAL.harness; ctx.lineWidth = 1.6;
    for (const b of [-6.6, 6.6]) {
        ctx.beginPath(); ctx.moveTo(pt(1.8, b).x, pt(1.8, b).y);
        ctx.quadraticCurveTo(pt(8, b * 1.15).x, pt(8, b * 1.15).y, pt(22, b * 1.02).x, pt(22, b * 1.02).y);
        ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(pt(10, -11.4).x, pt(10, -11.4).y); ctx.lineTo(pt(10, 11.4).x, pt(10, 11.4).y);
    ctx.lineWidth = 1.5; ctx.stroke();
    // plate
    ctx.beginPath();
    ctx.ellipse(pt(1.6, 0).x, pt(1.6, 0).y, 1.5, 4.8, Math.atan2(py, px) - Math.PI / 2 + Math.PI / 2, 0, Math.PI * 2);
    ctx.fillStyle = KIT_PAL.harness; ctx.fill();
    ctx.strokeStyle = KIT_PAL.harnessLine; ctx.lineWidth = LINE_W * 0.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(pt(10, 0).x, pt(10, 0).y, 0.9, 0, Math.PI * 2);
    ctx.fillStyle = KIT_PAL.buckle; ctx.fill();
}


// Phalaean organ: pink, slimy, not a penis. A pointed rounded tip with no glans ring, soft transverse ridges,
// a narrower neck and a heavier bulb about two thirds down (dog-like, but not a knot). Radius never exceeds the
// sim's shaft radius, so the canal wall stays consistent. Pure drawing from the spine.
export function phalProfile(u, total) {
    const x = u / Math.max(1, total);
    const taper = Math.min(1, 0.2 + 0.8 * Math.sqrt(Math.min(1, u / 3.4)));
    const neck = 1 - 0.18 * Math.exp(-Math.pow((x - 0.46) / 0.08, 2));
    const bulb = 0.9 + 0.1 * Math.exp(-Math.pow((x - 0.68) / 0.09, 2));
    return taper * neck * bulb;
}
const PHAL_ORGAN = { hi: '#ffb9cc', mid: '#ff86a8', low: '#d4527a', line: '#8e2c52', slime: 'rgba(255,240,246,0.85)', slimeSoft: 'rgba(255,220,235,0.45)' };
export function drawPhalaeanOrgan(ctx, s, withBalls = false) {
    const spine = s.spine;
    if (spine.length < 3) return;
    const total = spine[spine.length - 1].u, time = KIT_STATE.phal?.time || 0;
    const { top, bot } = edges(spine, 1, 0, Infinity, q => q.r * phalProfile(q.u, total));
    ctx.beginPath(); smoothPath(ctx, top); smoothPath(ctx, [...bot].reverse(), true); ctx.closePath();
    const mi = Math.floor(top.length / 2);
    // MDRG: flat fill + thick outline
    ctx.fillStyle = PHAL_ORGAN.mid; ctx.fill(); ctx.strokeStyle = PHAL_ORGAN.line; ctx.lineWidth = LINE_W; ctx.stroke();
    // soft ridges across the body
    ctx.save(); ctx.strokeStyle = 'rgba(142,44,82,0.35)'; ctx.lineWidth = 0.3;
    for (let i = 1; i < top.length - 1; i++) {
        if (top[i].u < 3.4 || Math.round(top[i].u / 1.9) === Math.round(top[i - 1].u / 1.9)) continue;
        ctx.beginPath(); ctx.moveTo(top[i].x, top[i].y); ctx.lineTo(bot[i].x, bot[i].y); ctx.stroke();
    }
    ctx.restore();
    // small slit at the tip
    const tip = spine[0].pos, nx = spine[1].pos.x - tip.x, ny = spine[1].pos.y - tip.y, nl = Math.hypot(nx, ny) || 1;
    ctx.beginPath(); ctx.ellipse(tip.x + (nx / nl) * 0.5, tip.y + (ny / nl) * 0.5, 0.55, 0.24, Math.atan2(ny, nx), 0, Math.PI * 2); ctx.fillStyle = '#5a1630'; ctx.fill();
    // slime: always glossy, plus a few slow beads and strands on the underside
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); smoothPath(ctx, bot.map(p => ({ x: p.x - 0.1, y: p.y - 0.5 }))); ctx.strokeStyle = PHAL_ORGAN.slime; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.fillStyle = PHAL_ORGAN.slimeSoft;
    for (let i = 4; i < bot.length - 2; i += 5) {
        const sway = Math.sin(time * 1.6 + i) * 0.25, len = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(time * 0.9 + i * 1.7));
        ctx.beginPath(); ctx.ellipse(top[i].x + sway * 0.4, top[i].y + 0.3 + len * 0.5, 0.3, 0.3 + len * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (withBalls) drawPhalaeanBalls(ctx, s);
}

// Phalaean giver: furred balls + sheath when retracted, otherwise the cock with slits and the tendrils.
function drawPhalaeanGiver(ctx, s, T, st) {
    const P = KIT_STATE.phal, sheath = Math.max(0, Math.min(1, P.sheath || 0));
    const out = s.entranceTan;
    const baseSpine = s.spine[s.spine.length - 1] || s.spine[0];
    const sheathAt = { x: s.ballsCenter.x - out.x * 3.2 * 0, y: s.ballsCenter.y - out.y * 0 };
    drawPhalaeanBalls(ctx, s);
    if (sheath >= 0.98) { drawPhalaeanSheath(ctx, { x: s.ballsCenter.x + out.x * 3.4, y: s.ballsCenter.y + out.y * 3.4 }, { x: out.x, y: out.y }, FUR, 0); return; }
    if (sheath > 0.02) {                                   // sheath is opening, cock is not out yet
        drawPhalaeanSheath(ctx, { x: s.ballsCenter.x + out.x * 3.4, y: s.ballsCenter.y + out.y * 3.4 }, { x: out.x, y: out.y }, FUR, 1 - sheath);
        ctx.save(); ctx.globalAlpha = 1 - sheath; drawPhalaeanOrgan(ctx, s); ctx.restore();
    } else {
        drawPhalaeanOrgan(ctx, s);
        // four small slits under the tip, one per side
        ctx.save(); ctx.strokeStyle = 'rgba(40,10,20,0.85)'; ctx.lineWidth = 0.45; ctx.lineCap = 'round';
        const q = s.spine.find(p => p.u >= 2.6);
        if (q) { const a = s.spine[Math.max(0, s.spine.indexOf(q) - 1)].pos, b = s.spine[Math.min(s.spine.length - 1, s.spine.indexOf(q) + 1)].pos; let dx = b.x - a.x, dy = b.y - a.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl; for (const m of [1, -1]) { const cx = q.pos.x - dy * m * q.r * 0.95, cy = q.pos.y + dx * m * q.r * 0.95; ctx.beginPath(); ctx.moveTo(cx - dx * 0.6, cy - dy * 0.6); ctx.lineTo(cx + dx * 0.6, cy + dy * 0.6); ctx.stroke(); } }
        ctx.restore();
    }
    if (sheath < 0.5 && (P.ext || 0) > 0.01) {
        const UPI = s.UPI || 1;
        const want = (P.tendrilIn || 8) * UPI;
        const room = (s.L - s.d) + 1.5;                    // canal left beyond the tip (can pass the cervix a little)
        drawPhalaeanTendrils(ctx, s, P.ext, P.wriggle || 0, P.time || 0, want, s.d > 1.2 ? Math.max(0, room) : want);
    }
    void baseSpine; void sheathAt;
}

// ---------------------------------------------------------------------------
// public: draw the giver's device for the current cfg
// ---------------------------------------------------------------------------
export function drawDevice(ctx, s, cfg, T) {
    switch (cfg.device) {
        case 'finger': return drawFingers(ctx, s, T);
        case 'tongue': return drawTongue(ctx, s, T);
        case 'strapon': return drawStrapon(ctx, s, T, cfg.cockType && cfg.cockType !== 'human' ? COCK_TYPES[cfg.cockType] : null, STRAP_COLORS[cfg.strapColor] || null);
        case 'cock': {
            const st = COCK_TYPES[cfg.cockType];
            const T2 = st && st.shaft ? { ...T, shaft: st.shaft, shaftLine: st.shaftLine, glans: st.glans, glansLine: st.glansLine } : T;
            if (st && st.phalaean) return drawPhalaeanGiver(ctx, s, T2, st);
            return drawCock(ctx, s, T2, true, st);
        }
        default: return null;
    }
}

// ---------------------------------------------------------------------------
// receiver's own cock (male / futa receiver), anchored at `base`
// ---------------------------------------------------------------------------
function drawOwnCockBase(ctx, T, g, time = 0, spurting = 0) {
    const { base, dir, len, r } = g;
    if (!(len > 0)) return;
    const perp = { x: -dir.y, y: dir.x };
    const ang = Math.atan2(dir.y, dir.x);
    const throb = spurting > 0 ? 1 + 0.06 * Math.sin(time * 30) : 1;
    const sag = len * (g.sag ?? 0.05);
    const GLANS = Math.min(3.2, len * 0.3);
    if (g.balls !== false) {
        for (const m of [1, -1]) {
            ctx.beginPath();
            ctx.ellipse(base.x + dir.x * 1.1 + perp.x * m * r * 0.85, base.y + dir.y * 1.1 + perp.y * m * r * 0.85,
                r * 0.95, r * 0.8, ang + m * 0.22, 0, Math.PI * 2);
            ctx.fillStyle = KIT_PAL.balls; ctx.fill();
            ctx.strokeStyle = T.shaftLine; ctx.lineWidth = LINE_W * 0.5; ctx.stroke();
        }
    }
    let spine = [];
    for (let u = 0; u <= len; u += 0.5) {
        const t = u / len;
        const girth = u > len - GLANS ? r * 1.1 : r * (0.84 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.15)));
        spine.push({ x: base.x + dir.x * u, y: base.y + dir.y * u + sag * t * t, r: girth * throb, u });
    }
    if (g.pts && g.pts.length > 3) spine = g.pts.map((p, i) => ({ x: p.x, y: p.y, r: p.r * throb, u: (i / (g.pts.length - 1)) * len }));
    const top = [], bot = [];
    for (let i = 0; i < spine.length; i++) {
        const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)];
        let tx = b.x - a.x, ty = b.y - a.y;
        const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        top.push({ x: spine[i].x - ty * spine[i].r, y: spine[i].y + tx * spine[i].r });
        bot.push({ x: spine[i].x + ty * spine[i].r, y: spine[i].y - tx * spine[i].r });
    }
    const end = spine[spine.length - 1];
    const pe = spine[spine.length - 3] || spine[0];
    let edx = end.x - pe.x, edy = end.y - pe.y; const edl = Math.hypot(edx, edy) || 1; edx /= edl; edy /= edl;
    const eperp = { x: -edy, y: edx };
    const cap = [];
    for (let k = 1; k < 8; k++) {
        const a = (k / 8) * Math.PI;
        cap.push({
            x: end.x + eperp.x * Math.cos(a) * end.r + edx * Math.sin(a) * end.r,
            y: end.y + eperp.y * Math.cos(a) * end.r + edy * Math.sin(a) * end.r,
        });
    }
    ctx.beginPath();
    smoothPath(ctx, top);
    for (const p of cap) ctx.lineTo(p.x, p.y);
    smoothPath(ctx, [...bot].reverse(), true);
    ctx.closePath();
    if (g.style?.glow) { ctx.save(); ctx.shadowColor = g.style.glow; ctx.shadowBlur = 8 * KIT_STATE.scale / 6; }
    ctx.fillStyle = T.shaft; ctx.fill();
    if (g.style?.glow) ctx.restore();
    ctx.strokeStyle = T.shaftLine; ctx.lineWidth = LINE_W; ctx.stroke();
    decorate(ctx, spine, top, bot, g.style, T.shaft);
    const gTop = top.filter((_, i) => spine[i].u >= len - GLANS), gBot = bot.filter((_, i) => spine[i].u >= len - GLANS);
    if (gTop.length > 1) {
        ctx.beginPath();
        smoothPath(ctx, gTop);
        for (const p of cap) ctx.lineTo(p.x, p.y);
        smoothPath(ctx, [...gBot].reverse(), true);
        ctx.closePath();
        ctx.fillStyle = T.glans; ctx.fill();
        ctx.strokeStyle = T.glansLine; ctx.lineWidth = LINE_W * 0.7; ctx.stroke();
    }
    if (top.length > 6) {
        ctx.beginPath();
        smoothPath(ctx, top.slice(2, Math.max(3, top.length - 4)).map(p => ({ x: p.x + 0.25, y: p.y + 0.25 })));
        ctx.strokeStyle = KIT_PAL.highlight; ctx.lineWidth = LINE_W * 0.3; ctx.stroke();
    }
    g.tip = { x: end.x + edx * end.r * 0.9, y: end.y + edy * end.r * 0.9 };
}


// receiver's own cock: Phalaean = furred balls + sheath when retracted, else the cock plus hanging tendrils
export function drawOwnCock(ctx, T, g, time = 0, spurting = 0) {
    if (!g.style || !g.style.phalaean) return drawOwnCockBase(ctx, T, g, time, spurting);
    const P = KIT_STATE.phalR, sheath = Math.max(0, Math.min(1, P.sheath || 0));
    const { base, dir, r } = g, perp = { x: -dir.y, y: dir.x }, ang = Math.atan2(dir.y, dir.x);
    for (const m of [1, -1]) {                                              // furred ballsack
        ctx.beginPath(); ctx.ellipse(base.x + dir.x * 1.1 + perp.x * m * r * 0.85, base.y + dir.y * 1.1 + perp.y * m * r * 0.85, r * 0.95, r * 0.8, ang + m * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = FUR.body; ctx.fill(); ctx.strokeStyle = FUR.bodyLine; ctx.lineWidth = LINE_W * 0.5; ctx.stroke();
        furTicks(ctx, base.x + dir.x * 1.1 + perp.x * m * r * 0.85, base.y + dir.y * 1.1 + perp.y * m * r * 0.85, r * 0.8, r * 0.65, 14, FUR.hair, 21 + m);
    }
    if (sheath >= 0.98) { drawPhalaeanSheath(ctx, { x: base.x - dir.x * 0.6, y: base.y - dir.y * 0.6 }, dir, FUR, 0); g.tip = { x: base.x + dir.x * 2, y: base.y + dir.y * 2 }; return; }
    g.balls = false;
    if (sheath > 0.02) { drawPhalaeanSheath(ctx, { x: base.x - dir.x * 0.6, y: base.y - dir.y * 0.6 }, dir, FUR, 1 - sheath); ctx.save(); ctx.globalAlpha = 1 - sheath; drawOwnCockBase(ctx, T, g, time, spurting); ctx.restore(); }
    else drawOwnCockBase(ctx, T, g, time, spurting);
    g.balls = undefined;
    const ext = P.ext || 0;
    if (sheath < 0.5 && ext > 0.01 && g.tip) {
        const UPI = 1.6, L = (P.tendrilIn || 8) * UPI * ext;
        const slit = { x: g.tip.x - dir.x * 2.2, y: g.tip.y - dir.y * 2.2 };
        const n = Math.max(6, Math.round(L / 1.2));
        for (let k = 0; k < 4; k++) {
            const side = [1, -1, 0.45, -0.45][k], ph = k * 1.7, pts = [{ x: slit.x - perp.x * side * r * 0.9, y: slit.y - perp.y * side * r * 0.9 }];
            for (let i = 1; i <= n; i++) {
                const e = (i / n) * L, w = Math.sin(time * (2.2 + (P.wriggle || 0) * 3.4) + i * 0.6 + ph) * (0.5 + 1.8 * (P.wriggle || 0)) * Math.min(1, e / 4);
                const droop = (1 - (P.wriggle || 0) * 0.6) * e * e * 0.018;
                pts.push({ x: slit.x + dir.x * e + perp.x * (side * (1 + e * 0.12) + w) , y: slit.y + dir.y * e + perp.y * (side * (1 + e * 0.12) + w) + droop });
            }
            ctx.save(); ctx.lineCap = 'round';
            ctx.beginPath(); smoothPath(ctx, pts); ctx.strokeStyle = FUR.tendrilLine; ctx.lineWidth = 1.45; ctx.stroke();
            ctx.beginPath(); smoothPath(ctx, pts); ctx.strokeStyle = FUR.tendril; ctx.lineWidth = 0.78; ctx.stroke();
            const e = pts[pts.length - 1]; ctx.beginPath(); ctx.arc(e.x, e.y, 0.35, 0, Math.PI * 2); ctx.fillStyle = FUR.tendril; ctx.fill();
            ctx.strokeStyle = FUR.hair; ctx.lineWidth = 0.2;
            for (let i = 2; i < pts.length - 1; i += 2) { const a = pts[i], b = pts[i + 1]; let dx = b.x - a.x, dy = b.y - a.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl; for (const m of [1, -1]) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x - dy * m * 0.8 + dx * 0.4, a.y + dx * m * 0.8 + dy * 0.4); ctx.stroke(); } }
            ctx.restore();
        }
    }
}

// ---------------------------------------------------------------------------
// sphincter (anal entry): puckered ring that opens with the wall gap
// ---------------------------------------------------------------------------
export function drawSphincter(ctx, s, T, jig = { x: 0, y: 0 }) {
    const st0 = s.stations[0], E = s.entrance, out = s.entranceTan, n0 = st0.n;
    ctx.save();
    ctx.translate(jig.x, jig.y);
    const dark = T.skinLine || '#b25a72';
    for (const sign of [1, -1]) {
        const gap = sign === 1 ? st0.gapT : st0.gapB;
        const cx = E.x + n0.x * sign * (gap + 0.55) + out.x * 0.3;
        const cy = E.y + n0.y * sign * (gap + 0.55) + out.y * 0.3;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 1.9, 1.25, Math.atan2(out.y, out.x) + sign * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = T.skinRing || '#e7a9b0'; ctx.fill();
        ctx.strokeStyle = dark; ctx.lineWidth = LINE_W * 0.5; ctx.stroke();
        // radial pucker lines
        ctx.strokeStyle = 'rgba(120,50,70,0.45)'; ctx.lineWidth = LINE_W * 0.15;
        for (let k = -1; k <= 1; k++) {
            ctx.beginPath();
            ctx.moveTo(cx - out.y * k * 0.5, cy + out.x * k * 0.5);
            ctx.lineTo(cx + out.x * 1.0 - out.y * k * 0.9, cy + out.y * 1.0 + out.x * k * 0.9);
            ctx.stroke();
        }
    }
    ctx.restore();
}

// ---------------------------------------------------------------------------
// fluid effects: squirt jets, receiver/giver cock spurts, droplets, puddles.
// Each renderer owns one FluidFX and calls update()/draw() inside its scene
// transform. `fire(kind, ...)` is triggered from index.js via renderer.orgasm().
// ---------------------------------------------------------------------------
export class FluidFX {
    constructor() { this.parts = []; this.bursts = []; this.puddles = []; this.floor = 58; this.mult = 1; this.hearts = []; this.tint = null; }
    heartBurst(x, y, n = 14) { for (let i = 0; i < n; i++) this.hearts.push({ x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 6, vy: -8 - Math.random() * 10, s: 0.9 + Math.random() * 1.3, t: 0, ph: Math.random() * 6 }); }
    reset() { this.parts.length = 0; this.bursts.length = 0; this.puddles.length = 0; this.hearts.length = 0; }
    // kind: 'cum' | 'squirt'; origin {x,y}; dir unit vector; power 0..1.5; dur seconds
    // extra = { vol (amount x human), visc (x human), clear, zone } for cum loads
    fire(kind, origin, dir, power = 1, dur = kind === 'squirt' ? 2.2 : kind === 'piss' ? 3.6 : 2.0, spread = kind === 'piss' ? 0.06 : 0.18, extra = null) {
        this.bursts.push({ kind, origin, dir, power: power * (kind === 'cum' ? this.mult : 1), t: 0, dur, acc: 0, spread, pulses: kind === 'squirt' ? 5 : kind === 'piss' ? 1 : 6, vol: extra?.vol ?? 1, visc: extra?.visc ?? 1, clear: !!extra?.clear, zone: extra?.zone || null });
    }
    update(dt) {
        for (let i = this.bursts.length - 1; i >= 0; i--) {
            const b = this.bursts[i];
            b.t += dt;
            // pulsing intensity (contractions)
            const env = Math.max(0, 1 - b.t / b.dur);
            const pulse = b.kind === 'piss' ? 1 : 0.35 + 0.65 * Math.abs(Math.sin(b.t * Math.PI * b.pulses / b.dur));
            b.acc += dt * (b.kind === 'squirt' ? 90 : b.kind === 'piss' ? 80 : 55) * (b.kind === 'piss' ? Math.min(1, env * 2.2) : env) * pulse * (0.5 + b.power * 0.5) * (b.kind === 'cum' ? Math.max(0.15, Math.min(2.2, b.vol)) : 1);
            while (b.acc >= 1) {
                b.acc -= 1;
                const a0 = Math.atan2(b.dir.y, b.dir.x) + (Math.random() - 0.5) * b.spread * 2;
                const sp = (b.kind === 'squirt' ? 24 : b.kind === 'piss' ? 15 : 20) * b.power * (0.6 + 0.6 * pulse) * (0.75 + Math.random() * 0.5) / (b.kind === 'cum' ? Math.pow(Math.max(0.2, b.visc), 0.25) : 1);
                this.parts.push({
                    x: b.origin.x + (Math.random() - 0.5) * 0.4, y: b.origin.y + (Math.random() - 0.5) * 0.4,
                    vx: Math.cos(a0) * sp, vy: Math.sin(a0) * sp,
                    r: (b.kind === 'squirt' ? 0.38 + Math.random() * 0.3 : 0.34 + Math.random() * 0.36) * (b.kind === 'cum' ? 0.85 + 0.15 * Math.min(3, b.visc) : 1),
                    kind: b.kind, life: 0, hue: Math.random() * 360, visc: b.visc, clear: b.clear, zone: b.zone,
                });
            }
            if (b.t >= b.dur) this.bursts.splice(i, 1);
        }
        for (let i = this.parts.length - 1; i >= 0; i--) {
            const p = this.parts[i];
            p.vy += 34 * dt;
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.life += dt;
            if (this.hit && p.kind === 'cum' && p.life > 0.05 && this.hit(p.x, p.y)) { this.onHit?.(p); this.parts.splice(i, 1); continue; }
            if (p.y >= this.floor) {
                this._puddle(p);
                this.parts.splice(i, 1);
            } else if (p.life > 6 || p.x < -20 || p.x > 120) this.parts.splice(i, 1);
        }
    }
    _puddle(p) {
        const hit = this.puddles.find(q => q.kind === p.kind && Math.abs(q.x - p.x) < 2.2);
        if (hit) { hit.w = Math.min(14, hit.w + 0.22); hit.h = Math.min(1.8, hit.h + 0.03); }
        else if (this.puddles.length < 14) this.puddles.push({ x: p.x, w: 1.2, h: 0.3, kind: p.kind });
    }
    draw(ctx) {
        for (const q of this.puddles) {
            ctx.beginPath();
            ctx.ellipse(q.x, this.floor + 0.2, q.w, q.h, 0, 0, Math.PI * 2);
            ctx.fillStyle = q.kind === 'squirt' ? 'rgba(196,228,248,0.7)' : q.kind === 'piss' ? 'rgba(236,205,70,0.75)' : KIT_PAL.cum;
            ctx.fill();
        }
        for (const p of this.parts) {
            ctx.beginPath();
            const sp = Math.hypot(p.vx, p.vy);
            ctx.ellipse(p.x, p.y, p.r * (1 + Math.min(1.4, sp * 0.02)), p.r, Math.atan2(p.vy, p.vx), 0, Math.PI * 2);
            ctx.fillStyle = p.kind === 'squirt' ? KIT_PAL.squirt : p.kind === 'piss' ? 'rgba(240,210,60,0.9)' : (p.clear ? 'rgba(214,236,248,0.5)' : KIT_PAL.rainbow ? `hsla(${(p.hue + p.life * 120) % 360},90%,78%,0.95)` : KIT_PAL.cum);
            ctx.fill();
        }
        // hearts (orgasm celebration)
        for (let i = this.hearts.length - 1; i >= 0; i--) {
            const h = this.hearts[i]; h.t += 0.016; h.x += (h.vx + Math.sin(h.t * 5 + h.ph) * 3) * 0.016; h.y += h.vy * 0.016; h.vy *= 0.995;
            if (h.t > 2.6) { this.hearts.splice(i, 1); continue; }
            ctx.save(); ctx.translate(h.x, h.y); ctx.scale(h.s, h.s); ctx.globalAlpha = Math.max(0, 1 - h.t / 2.6);
            ctx.beginPath(); ctx.moveTo(0, 1); ctx.bezierCurveTo(-2.4, -0.8, -1.4, -2.6, 0, -1.2); ctx.bezierCurveTo(1.4, -2.6, 2.4, -0.8, 0, 1);
            ctx.fillStyle = '#ff5fa2'; ctx.fill(); ctx.restore();
        }
    }
}
