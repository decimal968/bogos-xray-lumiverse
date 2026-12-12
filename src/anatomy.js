// Anatomy helpers — MDRG art style overhaul
// Thick dark outlines (2-3px), flat cel-shaded fills, clean vector silhouettes.
// No identifying facial features (no eyes, no hair) — mouth only, face left vague.

// --- Line weight constants (scene units) ---
export const LINE_W        = 2.2;    // primary body outlines
export const LINE_W_DETAIL = 1.4;    // secondary details (creases, inner lines)
export const LINE_W_FINE   = 0.8;    // fine details (areola, navel)

export function shadeHex(hex, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const c = v => Math.max(0, Math.min(255, v + amt));
    return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

// nodes: [{x, y, f, b}]  f = half-width on the "front" side, b = on the "back" side.
// side = +1 picks the normal (dy, -dx) as "front", -1 picks (-dy, dx).
export function stripPath(ctx, nodes, side = 1) {
    const n = nodes.length;
    const T = [], N = [];
    for (let i = 0; i < n; i++) {
        const p = nodes[Math.max(0, i - 1)], q = nodes[Math.min(n - 1, i + 1)];
        let dx = q.x - p.x, dy = q.y - p.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        T.push({ x: dx, y: dy }); N.push({ x: dy * side, y: -dx * side });
    }
    const pts = [];
    for (let i = 0; i < n; i++) pts.push({ x: nodes[i].x + N[i].x * nodes[i].f, y: nodes[i].y + N[i].y * nodes[i].f });
    // end cap
    { const e = nodes[n - 1], t = T[n - 1], nn = N[n - 1], r = (e.f + e.b) / 2;
      const c = { x: e.x + nn.x * (e.f - e.b) / 2, y: e.y + nn.y * (e.f - e.b) / 2 };
      for (let k = 1; k < 8; k++) { const th = (k / 8) * Math.PI;
          pts.push({ x: c.x + r * (nn.x * Math.cos(th) + t.x * Math.sin(th)), y: c.y + r * (nn.y * Math.cos(th) + t.y * Math.sin(th)) }); } }
    for (let i = n - 1; i >= 0; i--) pts.push({ x: nodes[i].x - N[i].x * nodes[i].b, y: nodes[i].y - N[i].y * nodes[i].b });
    // start cap
    { const e = nodes[0], t = T[0], nn = N[0], r = (e.f + e.b) / 2;
      const c = { x: e.x + nn.x * (e.f - e.b) / 2, y: e.y + nn.y * (e.f - e.b) / 2 };
      for (let k = 1; k < 8; k++) { const th = (k / 8) * Math.PI;
          pts.push({ x: c.x + r * (-nn.x * Math.cos(th) - t.x * Math.sin(th)), y: c.y + r * (-nn.y * Math.cos(th) - t.y * Math.sin(th)) }); } }
    ctx.beginPath();
    const m0 = { x: (pts[0].x + pts[pts.length - 1].x) / 2, y: (pts[0].y + pts[pts.length - 1].y) / 2 };
    ctx.moveTo(m0.x, m0.y);
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
    ctx.closePath();
}

// MDRG flat skin fill — NO gradient, just the base color
export function skinFlat(ctx, skin) {
    return skin;  // just return the flat color
}

// Legacy compat — skinGrad now returns flat color for MDRG style
export function skinGrad(ctx, skin, y0 = 0, y1 = 60) {
    return skin;
}

// anime-style cel shading: crisp shadow crescent on the shaded edge
export function celShade(ctx, pathFn, base, dx = -1.5, dy = -1.3, shadow = 'rgba(80,30,50,0.22)') {
    ctx.save(); pathFn(); ctx.clip();
    ctx.fillStyle = shadow; ctx.fillRect(-60, -60, 260, 260);
    ctx.translate(dx, dy); pathFn(); ctx.fillStyle = base; ctx.fill();
    ctx.restore();
}

// MDRG-style fillStrip: flat fill + cel shade + THICK outline
export function fillStrip(ctx, nodes, side, c, y0 = 0, y1 = 60) {
    const flat = c.skin;
    const P = () => stripPath(ctx, nodes, side);
    P(); ctx.fillStyle = flat; ctx.fill();
    celShade(ctx, P, flat);
    P(); ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W; ctx.lineJoin = 'round'; ctx.stroke();
}

// soft inner shading on the last path
export function innerShade(ctx, nodes, side) {
    ctx.save(); stripPath(ctx, nodes, side); ctx.clip();
    stripPath(ctx, nodes, side); ctx.strokeStyle = 'rgba(80,20,50,.12)'; ctx.lineWidth = 3.6; ctx.stroke();
    ctx.restore();
}

// female breast in profile — MDRG flat style
export function breastProfile(ctx, x, y, dir, size, c, y0 = 0, y1 = 60, sag = 0.25) {
    const ang = Math.atan2(dir.y, dir.x);
    const cx = x + dir.x * size * 0.62, cy = y + dir.y * size * 0.62 + size * sag * 0.5;
    const P = () => { ctx.beginPath(); ctx.ellipse(cx, cy, size * 1.12, size * 0.98, ang * 0.35 + 0.15, 0, Math.PI * 2); };
    P(); ctx.fillStyle = c.skin; ctx.fill();
    celShade(ctx, P, c.skin, -size * 0.2, -size * 0.2, 'rgba(80,30,50,0.2)');
    P(); ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W; ctx.stroke();
    // subtle highlight
    ctx.beginPath(); ctx.ellipse(cx - size * 0.36, cy - size * 0.42, size * 0.25, size * 0.14, -0.7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
    // areola + nipple
    const tx = x + dir.x * size * 1.5, ty = y + dir.y * size * 1.5 + size * sag * 0.7;
    ctx.beginPath(); ctx.ellipse(tx, ty, size * 0.2, size * 0.36, ang, 0, Math.PI * 2);
    ctx.fillStyle = '#e48aa2'; ctx.fill(); ctx.strokeStyle = '#a84a66'; ctx.lineWidth = LINE_W_FINE; ctx.stroke();
}

// Front-view breast for frontal poses — with jiggle offset support
export function breastFront(ctx, cx, cy, rx, ry, c, jiggleX = 0, jiggleY = 0, squeeze = 0) {
    const ax = cx + jiggleX, ay = cy + jiggleY;
    const srx = rx - squeeze * 1.5, sry = ry + squeeze * 0.8;
    const P = () => { ctx.beginPath(); ctx.ellipse(ax, ay, srx, sry, 0, 0, Math.PI * 2); };
    P(); ctx.fillStyle = c.skin; ctx.fill();
    celShade(ctx, P, c.skin, -1.5, -1.2, 'rgba(80,30,50,0.2)');
    P(); ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W; ctx.stroke();
    // highlight
    ctx.beginPath(); ctx.ellipse(ax - srx * 0.3, ay - sry * 0.35, srx * 0.22, sry * 0.15, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill();
    // areola
    ctx.beginPath(); ctx.ellipse(ax, ay + sry * 0.1, srx * 0.22, sry * 0.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e0899f'; ctx.fill(); ctx.strokeStyle = '#a84a66'; ctx.lineWidth = LINE_W_FINE * 0.6; ctx.stroke();
    // nipple
    ctx.beginPath(); ctx.arc(ax, ay + sry * 0.1, 0.9, 0, Math.PI * 2);
    ctx.fillStyle = '#d07090'; ctx.fill();
}

// --- FACELESS HEAD ---
// Smooth oval skull shape. NO nose, NO eyes, NO hair. Mouth line only.
// The face is intentionally left blank so the user projects their own character.
export function headProfile(ctx, x, y, r, dir, c, y0 = 0, y1 = 60) {
    const X = v => x + dir * v * r, Y = v => y + v * r;
    ctx.beginPath();
    // smooth skull — no nose bump, no brow ridge, clean oval with jaw
    ctx.moveTo(X(-0.85), Y(-0.1));
    ctx.bezierCurveTo(X(-0.9), Y(-1.2), X(0.5), Y(-1.3), X(0.75), Y(-0.5));
    // smooth curve where nose would be — just gentle contour
    ctx.bezierCurveTo(X(0.85), Y(-0.15), X(0.88), Y(0.2), X(0.82), Y(0.5));
    // jaw line — softer than original
    ctx.bezierCurveTo(X(0.75), Y(0.85), X(0.4), Y(1.15), X(0.0), Y(1.2));
    ctx.bezierCurveTo(X(-0.4), Y(1.1), X(-0.75), Y(0.75), X(-0.85), Y(0.3));
    ctx.bezierCurveTo(X(-0.92), Y(0.1), X(-0.9), Y(-0.05), X(-0.85), Y(-0.1));
    ctx.closePath();
    ctx.fillStyle = c.skin; ctx.fill();
    celShade(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(X(-0.85), Y(-0.1));
        ctx.bezierCurveTo(X(-0.9), Y(-1.2), X(0.5), Y(-1.3), X(0.75), Y(-0.5));
        ctx.bezierCurveTo(X(0.85), Y(-0.15), X(0.88), Y(0.2), X(0.82), Y(0.5));
        ctx.bezierCurveTo(X(0.75), Y(0.85), X(0.4), Y(1.15), X(0.0), Y(1.2));
        ctx.bezierCurveTo(X(-0.4), Y(1.1), X(-0.75), Y(0.75), X(-0.85), Y(0.3));
        ctx.bezierCurveTo(X(-0.92), Y(0.1), X(-0.9), Y(-0.05), X(-0.85), Y(-0.1));
        ctx.closePath();
    }, c.skin, dir * -r * 0.14, -r * 0.1);
    ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W; ctx.lineJoin = 'round'; ctx.stroke();
    // mouth line only — simple curve
    ctx.beginPath();
    ctx.moveTo(X(0.55), Y(0.65));
    ctx.quadraticCurveTo(X(0.65), Y(0.72), X(0.5), Y(0.73));
    ctx.strokeStyle = shadeHex(c.line, 20); ctx.lineWidth = LINE_W_FINE; ctx.lineCap = 'round'; ctx.stroke();
    // subtle lip tint
    ctx.beginPath(); ctx.ellipse(X(0.56), Y(0.69), r * 0.1, r * 0.06, dir * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(220,100,120,0.35)'; ctx.fill();
    // ear hint (very subtle)
    ctx.beginPath(); ctx.ellipse(X(-0.1), Y(0.3), r * 0.14, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(140,60,80,0.15)'; ctx.fill();
}

// Interactive mouth — can open/close (for touch 'open' action and blowjob scene)
export function mouthInteractive(ctx, x, y, r, dir, openAmt = 0, tongueOut = 0) {
    // openAmt 0..1, tongueOut 0..1
    const mx = x + dir * r * 0.56, my = y + r * 0.69;
    if (openAmt > 0.05) {
        // open mouth oval
        ctx.beginPath(); ctx.ellipse(mx, my, r * 0.18, r * (0.06 + 0.15 * openAmt), dir * 0.1, 0, Math.PI * 2);
        ctx.fillStyle = '#5a0a1a'; ctx.fill();
        ctx.strokeStyle = 'rgba(180,60,80,0.6)'; ctx.lineWidth = LINE_W_FINE; ctx.stroke();
        // tongue coming out
        if (tongueOut > 0.1) {
            const tLen = tongueOut * r * 0.6;
            ctx.beginPath();
            ctx.moveTo(mx - dir * r * 0.08, my + r * 0.03);
            ctx.quadraticCurveTo(mx + dir * tLen * 0.5, my + r * 0.1 + tLen * 0.3, mx + dir * tLen, my + tLen * 0.5);
            ctx.lineWidth = r * 0.12; ctx.strokeStyle = '#e85880'; ctx.lineCap = 'round'; ctx.stroke();
        }
    } else {
        // closed mouth line
        ctx.beginPath();
        ctx.moveTo(mx - dir * r * 0.12, my);
        ctx.quadraticCurveTo(mx, my + r * 0.03, mx + dir * r * 0.08, my);
        ctx.strokeStyle = shadeHex('#b25a72', 20); ctx.lineWidth = LINE_W_FINE; ctx.lineCap = 'round'; ctx.stroke();
    }
}

// head without face details — plain oval, MDRG thick outline
export function headBlank(ctx, x, y, r, c, y0 = 0, y1 = 60) {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.92, r * 1.08, 0, 0, Math.PI * 2);
    ctx.fillStyle = c.skin; ctx.fill();
    celShade(ctx, () => { ctx.beginPath(); ctx.ellipse(x, y, r * 0.92, r * 1.08, 0, 0, Math.PI * 2); }, c.skin, -1.2, -1.0);
    ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W; ctx.stroke();
}

// External vulva for non-X-ray mode
export function vulvaExternal(ctx, cx, cy, c, spread = 0) {
    // outer labia
    for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * (1.2 + spread * 0.5), cy - 3.5);
        ctx.quadraticCurveTo(cx + side * (2.0 + spread * 0.8), cy, cx + side * (1.2 + spread * 0.5), cy + 3.5);
        ctx.lineWidth = LINE_W_DETAIL; ctx.strokeStyle = shadeHex(c.skin, -25); ctx.lineCap = 'round'; ctx.stroke();
    }
    // cleft line
    ctx.beginPath();
    ctx.moveTo(cx, cy - 3);
    ctx.quadraticCurveTo(cx - 0.3, cy, cx, cy + 3);
    ctx.strokeStyle = shadeHex(c.line, -10); ctx.lineWidth = LINE_W_FINE; ctx.lineCap = 'round'; ctx.stroke();
    // clit area hint
    ctx.beginPath(); ctx.arc(cx, cy - 2.5, 0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(220,120,140,0.4)'; ctx.fill();
}

// MDRG-style seam / joint creases — dark line in skin fold
export function jointCrease(ctx, x0, y0, x1, y1, cpx, cpy, c) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cpx, cpy, x1, y1);
    ctx.strokeStyle = 'rgba(80,30,50,0.25)'; ctx.lineWidth = LINE_W_FINE; ctx.lineCap = 'round'; ctx.stroke();
}

// --- Extra human details ---
// soft highlight along the front edge of a strip
export function rimLight(ctx, nodes, side = 1, inset = 1.1) {
    const pts = [];
    for (let i = 0; i < nodes.length; i++) {
        const a = nodes[Math.max(0, i - 1)], b = nodes[Math.min(nodes.length - 1, i + 1)];
        let dx = b.x - a.x, dy = b.y - a.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const nx = dy * side, ny = -dx * side;
        pts.push({ x: nodes[i].x + nx * (nodes[i].f - inset), y: nodes[i].y + ny * (nodes[i].f - inset) });
    }
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.55; ctx.lineCap = 'round'; ctx.stroke();
}

// foot — MDRG thick outline
export function foot(ctx, x, y, dir, len, c, tilt = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(dir, 1);
    ctx.beginPath();
    ctx.moveTo(-1.2, -3.2); ctx.quadraticCurveTo(1.5, -4, 3.6, -3.2);
    ctx.quadraticCurveTo(len * 0.8, -2.4, len, -0.8); ctx.quadraticCurveTo(len + 0.8, 0.5, len - 0.4, 1.4);
    ctx.lineTo(-0.6, 1.4); ctx.quadraticCurveTo(-2.2, 0.2, -1.2, -3.2); ctx.closePath();
    ctx.fillStyle = c.skin; ctx.fill();
    celShade(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-1.2, -3.2); ctx.quadraticCurveTo(1.5, -4, 3.6, -3.2);
        ctx.quadraticCurveTo(len * 0.8, -2.4, len, -0.8); ctx.quadraticCurveTo(len + 0.8, 0.5, len - 0.4, 1.4);
        ctx.lineTo(-0.6, 1.4); ctx.quadraticCurveTo(-2.2, 0.2, -1.2, -3.2); ctx.closePath();
    }, c.skin, -0.8, -0.6);
    ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W; ctx.stroke();
    // toe lines
    ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W_FINE * 0.5;
    for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(len - 0.6 - k * 0.9, 1.2); ctx.lineTo(len - 0.2 - k * 0.9, -0.4); ctx.stroke(); }
    ctx.restore();
}

// hand shape — MDRG thick outline
export function handShape(ctx, x, y, ang, size, c) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    // palm
    ctx.beginPath(); ctx.ellipse(size * 0.9, 0, size * 1.0, size * 0.75, 0, 0, Math.PI * 2);
    ctx.fillStyle = c.skin; ctx.fill(); ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W; ctx.stroke();
    // fingers
    for (let k = 0; k < 4; k++) {
        ctx.beginPath(); ctx.ellipse(size * 2.1, (k - 1.5) * size * 0.36, size * 0.75, size * 0.2, (k - 1.5) * 0.06, 0, Math.PI * 2);
        ctx.fillStyle = c.skin; ctx.fill(); ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W * 0.6; ctx.stroke();
    }
    // thumb
    ctx.beginPath(); ctx.ellipse(size * 0.9, -size * 0.85, size * 0.62, size * 0.22, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = c.skin; ctx.fill(); ctx.strokeStyle = c.line; ctx.lineWidth = LINE_W * 0.6; ctx.stroke();
    ctx.restore();
}
