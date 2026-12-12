// Generalised side-view cutaway renderer (v3).
// One renderer, many scenes: every position in scenes.js supplies its own
// body, window, canal centerlines and backdrop. This file draws the shared
// anatomy (vagina / rectum / mouth + throat) from the sim state and swaps the
// giver's device (cock / finger / tongue / strap-on) from the live config.

import { dprNow, capN } from './perf.js';
import { createCanalFluid, resetCanalFluid, spawnLoad, stepCanalFluid } from './canalFluid.js';
import { SCENE_W, SCENE_H } from './sim.js';
import { SCENES, stomachPort, THEME } from './scenes.js';
import { celShade, LINE_W, vulvaExternal } from './anatomy.js';
import { KIT_PAL, KIT_STATE, smoothPath, drawDevice, drawOwnCock, drawSphincter, FluidFX } from './deviceKit.js';
import { leakDropParams, zoneAnchor, classifySplat } from './fun.js';
import { COCK_TYPES } from './config.js';
import { paintBackdrop, paintOnBody, paintOverlay } from './cosmetics.js';

const PAL = {
    wall: '#e9e8f0',
    skin: '#f7cdd2', skinLine: '#b25a72',
    innerShadow: 'rgba(160, 70, 95, 0.14)',
    crease: 'rgba(178, 90, 114, 0.5)',
    windowRim: 'rgba(255, 240, 244, 0.85)',
    vag:   { windowBg: '#12060f', windowBg2: '#2b0f24', band: '#f2559a', cavity: '#240812', mucosa: '#ff9cc2', rib: 'rgba(255,238,246,0.92)' },
    anal:  { windowBg: '#120609', windowBg2: '#2b1118', band: '#f2607a', cavity: '#240a10', mucosa: '#ffa6b4', rib: 'rgba(255,238,240,0.92)' },
    oral:  { windowBg: '#12060b', windowBg2: '#2e0f1a', band: '#f2566e', cavity: '#2a0710', mucosa: '#ff9aa8', rib: 'rgba(255,238,240,0.92)' },
    womb: '#ffb3cb', wombInterior: '#3a0d1f',
    cervix: '#ff6fa5', cervixLine: '#b2336b',
    prostate: '#e3a2bf', prostateLine: '#a4567a', prostateCore: 'rgba(146, 52, 92, 0.4)',
    highlight: 'rgba(255,255,255,0.45)',
    cum: KIT_PAL.cum,
};

export function createSideRenderer(canvas, sceneKey, getCfg) {
    const SC = SCENES[sceneKey];
    const ctx = canvas.getContext('2d');
    let scale = 1, ox = 0, oy = 0;
    let lastT = performance.now();
    const wombDrops = [], leakDrops = [];
    const canalFluid = createCanalFluid();
    let leakAcc = 0, mess = 0;
    const fx = new FluidFX(); fx.floor = SC.floor;
    let squirtPool = 0, pissPool = 0, cavFn = null;            // 0..1.2 tinted fluid level in the canal after a squirt
    let rcvSpurt = 0;              // seconds of receiver-cock pulsing left
    let baseScale = 1;
    let T = {
        skin: PAL.skin, skinLine: PAL.skinLine, crease: PAL.crease,
        shaft: KIT_PAL.shaft, shaftLine: KIT_PAL.shaftLine, glans: KIT_PAL.glans, glansLine: KIT_PAL.glansLine,
        skinGiver: PAL.skin, skinGiverLine: PAL.skinLine, skinRing: '#e7a9b0',
    };
    const WIN = SC.win;
    let winRx = WIN.rx, winRy = WIN.ry, winShift = 0;
    let ownGeom = null, lastS = null;
    let lat = 0, latSm = 0;                       // free sideways aim of the giver's device (scene units)
    let rT = { shaft: KIT_PAL.shaft, shaftLine: KIT_PAL.shaftLine, glans: KIT_PAL.glans, glansLine: KIT_PAL.glansLine };
    function setLateral(v) { lat = Math.max(-18, Math.min(18, v)); }
    // ---- physics state ----
    const imp = { x: 0, y: 0, vx: 0, vy: 0, r: 0, rv: 0 };   // butt / body impact springs + ripple
    let prevSq = 0, prevS = { x: 0, y: 0 }, curBelly = 0;
    const bj = { x: 0, y: 0, vx: 0, vy: 0 };                   // breast bounce
    const splats = [], marks = [];                             // cum on the skin, spank prints
    let aimBlocked = false, outShift = 0, flop = null, ownNodes = null;
    let _touchSystem = null;   // set via setTouchSystem() from index.js
    let _bodyPhys = null;      // set via setBodyPhysics() from index.js
    function impact(strength, dir) {
        imp.vx += dir.x * strength * 16; imp.vy += dir.y * strength * 16; imp.rv += strength * 10;
    }
    function setAim(a) {
        if (a.lat != null) setLateral(a.lat);
        if (a.shift != null) outShift = Math.max(-60, Math.min(0, a.shift));
        if (a.blocked != null) aimBlocked = !!a.blocked;
    }

    // Free aim. Outside the body the whole device can be moved anywhere (sideways + further away);
    // it only goes in if you line it up with the hole. Inside, it pivots about the entrance like a
    // lever. The outside part is floppy: every point is a spring that lags behind, droops under
    // gravity (less so the firmer the cock) and whips when you move fast.
    function aimed(st, dt, cfg) {
        latSm += (lat - latSm) * Math.min(1, dt * 16);
        const floppy = cfg.xray && (cfg.device === 'cock');
        const need = cfg.xray && (Math.abs(latSm) > 0.03 || outShift < -0.01 || floppy);
        if (!need) { flop = null; return st; }
        const wOut = aimBlocked ? 1 : Math.max(0, Math.min(1, (3 - st.d) / 5));
        const Lout = latSm * wOut;
        const lev = aimBlocked ? 0 : Math.max(-1.3, Math.min(1.3, latSm * 0.1)) * (1 - wOut);
        const n = st.stations[0].n, ot = st.entranceTan;
        const gIn = a => (a <= 0 ? Math.max(-2, a / 12) : Math.min(1, a / 12));
        const gOut = a => (a < 0 ? 1 : Math.exp(-a / 3.5));
        const off = (arc, u) => {
            const ramp = 1 - 0.5 * Math.min(1, u / (st.VISIBLE_LEN + 2));
            return Lout * gOut(arc) * ramp + lev * gIn(arc);
        };
        const sh = outShift;
        const sd = Object.create(st);
        let pts = st.spine.map(p => {
            const o = off(st.d - p.u, p.u);
            const os = st.d - p.u < 0 ? -sh : 0;
            return { ...p, pos: { x: p.pos.x + n.x * o + ot.x * os, y: p.pos.y + n.y * o + ot.y * os } };
        });
        if (floppy) {
            const firm = Math.max(0, Math.min(1, cfg.firmness ?? 0.7));
            const VIS = st.VISIBLE_LEN + 2;
            if (!flop || flop.length !== pts.length) flop = pts.map(p => ({ x: p.pos.x, y: p.pos.y, vx: 0, vy: 0 }));
            const sub = 2, h = Math.min(dt, 0.04) / sub;
            for (let it = 0; it < sub; it++) {
                for (let i = 0; i < pts.length; i++) {
                    const p = pts[i], f = flop[i];
                    const arc = st.d - p.u, w = Math.max(0, Math.min(1, -arc / 2));
                    const fu = Math.min(1, p.u / VIS);
                    const droop = w * (1 - firm) * 0.3 * VIS * Math.pow(1 - fu, 1.6);
                    const tx = p.pos.x, ty = p.pos.y + droop;
                    if (w <= 0) { f.x = tx; f.y = ty; f.vx = f.vy = 0; continue; }
                    const k = 260 + (500 + 900 * firm) * Math.pow(fu, 0.7), c = 2 * Math.sqrt(k) * 0.95;
                    f.vx += (k * (tx - f.x) - c * f.vx) * h; f.vy += (k * (ty - f.y) - c * f.vy) * h;
                    f.x += f.vx * h; f.y += f.vy * h;
                    // never lag far behind the aimed pose (keeps it from whipping around / leaving the body)
                    const cap = 0.8 + (1 - firm) * 5.5, ex = f.x - tx, ey = f.y - ty, el = Math.hypot(ex, ey);
                    if (el > cap) { f.x = tx + ex * cap / el; f.y = ty + ey * cap / el; }
                }
                for (let i = 1; i < flop.length - 1; i++) {       // keep the curve smooth
                    flop[i].x += 0.3 * (flop[i - 1].x + flop[i + 1].x - 2 * flop[i].x);
                    flop[i].y += 0.3 * (flop[i - 1].y + flop[i + 1].y - 2 * flop[i].y);
                }
            }
            pts = pts.map((p, i) => {
                const w = Math.max(0, Math.min(1, -(st.d - p.u) / 2));
                return { ...p, pos: { x: p.pos.x * (1 - w) + flop[i].x * w, y: p.pos.y * (1 - w) + flop[i].y * w } };
            });
        } else flop = null;
        sd.spine = pts;
        // the hole itself (walls, entrance, womb) stays exactly where it is
        const ob = off(st.d - (st.VISIBLE_LEN + 2), st.VISIBLE_LEN);
        const bs = st.d - (st.VISIBLE_LEN + 2) < 0 ? -sh : 0;
        sd.ballsCenter = { x: st.ballsCenter.x + n.x * ob + ot.x * bs, y: st.ballsCenter.y + n.y * ob + ot.y * bs };
        return sd;
    }

    // body hit test (scene coords) used for cum landing, spanking
    function bodyHit(x, y) {
        ctx.save();
        ctx.setTransform(scale, 0, 0, scale, ox, oy);
        ctx.translate(curS.x, curS.y);
        SC.body(ctx, curBelly);
        const hit = ctx.isPointInPath(x * scale + ox, y * scale + oy);
        ctx.restore();
        return hit;
    }
    fx.hit = (x, y) => bodyHit(x, y);
    fx.onHit = p => {
        const big = 0.85 + 0.15 * Math.min(3, p.visc || 1);
        splats.push({ x: p.x - curS.x, y: p.y - curS.y, r: 0.15, rmax: (0.45 + Math.random() * 1.5) * big, drip: 0, vy: (0.3 + Math.random() * 0.6) / Math.sqrt(p.visc || 1), a: p.clear ? 0.55 : 0.92, clear: !!p.clear });
        while (splats.length > capN(90)) splats.shift();
        skinHits++;
        const cfgNow = getCfg();
        const z = p.zone || classifySplat(cfgNow?.view || sceneKey, { x: p.x - curS.x, y: p.y - curS.y }, SC, cfgNow?.entry);
        skinZones[z] = (skinZones[z] || 0) + 1;
    };
    let skinHits = 0;
    const skinZones = {};
    function takeSkinZones() { const o = { ...skinZones }; for (const k of Object.keys(skinZones)) delete skinZones[k]; return o; }
    function spank(p, force = 1) {
        if (!bodyHit(p.x, p.y)) return false;
        const c = SC.butt || { x: SC.win.x, y: SC.win.y };
        let dx = c.x - (p.x - curS.x), dy = c.y - (p.y - curS.y); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        impact(1.5 * force, { x: dx, y: dy });
        marks.push({ x: p.x - curS.x, y: p.y - curS.y, t: 0, force });
        if (marks.length > 8) marks.shift();
        return true;
    }
    function setPhal(g, r) { Object.assign(KIT_STATE.phal, g || {}); Object.assign(KIT_STATE.phalR, r || {}); }
    function clean() { resetCanalFluid(canalFluid); splats.length = 0; marks.length = 0; fx.puddles.length = 0; leakDrops.length = 0; mess = 0; }
    function takeSkinHits() { const n = skinHits; skinHits = 0; return n; }

    // ---- receiver's own cock: stands erect, can be pushed around and stroked ----
    let ownAng = 0, ownVel = 0, ownAngT = 0;
    let handGrab = null, handFade = 0, handPos = 0.5, strokeDir = 0, strokeRun = 0;
    function ownAxis() {
        const o = SC.own, c = Math.cos(ownAng), sn = Math.sin(ownAng);
        return { base: o.base, dir: { x: o.dir.x * c - o.dir.y * sn, y: o.dir.x * sn + o.dir.y * c } };
    }
    function pointerDown(p) {
        if (!ownGeom) return false;
        const ax = ownAxis(), len = ownGeom.len;
        const rx = p.x - curS.x - ax.base.x, ry = p.y - curS.y - ax.base.y;
        const t = rx * ax.dir.x + ry * ax.dir.y, perp = -rx * ax.dir.y + ry * ax.dir.x;
        if (t < -2 || t > len + 2 || Math.abs(perp) > ownGeom.r + 3.2) return false;
        handGrab = { t0: t, lastT: t }; handPos = Math.max(0.1, Math.min(1, t / len)); handFade = 1; strokeDir = 0; strokeRun = 0;
        return true;
    }
    function pointerMove(p) {
        if (!handGrab || !ownGeom) return;
        const ax = ownAxis(), len = ownGeom.len;
        const rx = p.x - curS.x - ax.base.x, ry = p.y - curS.y - ax.base.y;
        const t = rx * ax.dir.x + ry * ax.dir.y, perp = -rx * ax.dir.y + ry * ax.dir.x;
        handPos = Math.max(0.08, Math.min(1, t / len));
        ownAngT = Math.max(-0.7, Math.min(0.7, perp / Math.max(8, len * 0.6)));   // dragging sideways bends it over
        const dt = t - handGrab.lastT; handGrab.lastT = t;
        if (Math.abs(dt) > 0.02) {
            const dir = Math.sign(dt);
            if (dir !== strokeDir) { if (strokeDir !== 0 && strokeRun > 3.5) getCfg().onHandStroke?.(); strokeDir = dir; strokeRun = 0; }
            strokeRun += Math.abs(dt);
            if (strokeRun > 14) { getCfg().onHandStroke?.(); strokeRun = 0; }
        }
    }
    function pointerUp() { handGrab = null; ownAngT = 0; }
    let curS = { x: 0, y: 0 };

    function drawHand(g, ax) {
        const c = { skin: T.skinGiver || T.skin, line: T.skinGiverLine || T.skinLine };
        const pos = { x: ax.base.x + ax.dir.x * g.len * handPos, y: ax.base.y + ax.dir.y * g.len * handPos };
        const ang = Math.atan2(ax.dir.y, ax.dir.x);
        ctx.save(); ctx.translate(pos.x, pos.y); ctx.rotate(ang); ctx.globalAlpha = Math.min(1, handFade);
        const w = g.r + 1.5;
        // forearm from the side
        ctx.beginPath(); ctx.moveTo(-1, w * 0.2); ctx.lineTo(-4.5, w + 11); ctx.lineTo(3.5, w + 12); ctx.lineTo(3.5, w * 0.1); ctx.closePath();
        ctx.fillStyle = c.skin; ctx.fill(); ctx.strokeStyle = c.line; ctx.lineWidth = 0.7; ctx.stroke();
        // fist wrapped around the shaft
        ctx.beginPath(); ctx.roundRect(-3.3, -w, 7, 2 * w, 2.2);
        ctx.fillStyle = c.skin; ctx.fill(); ctx.strokeStyle = c.line; ctx.lineWidth = 0.8; ctx.stroke();
        ctx.strokeStyle = c.line; ctx.lineWidth = 0.35;
        for (const k of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(-3.3, w * k); ctx.lineTo(3.7, w * k); ctx.stroke(); }
        ctx.beginPath(); ctx.ellipse(-2.4, -w - 0.6, 2.4, 1.1, 0.5, 0, Math.PI * 2);   // thumb
        ctx.fillStyle = c.skin; ctx.fill(); ctx.strokeStyle = c.line; ctx.stroke();
        ctx.restore();
    }

    let camBlend = 0, stomBlend = 0, gutShown = 0, colonShown = 0; const camShift = { x: 0, y: 0 };
    function camera(wide) {
        const c = SC.cam;
        const zoom = (wide ? c.wideZoom : c.zoom) * (1 - 0.4 * camBlend) * (1 - 0.3 * stomBlend);          // zoomed out a little so the stomach fits in view
        const cx = (wide ? c.wideCx : c.cx) + camShift.x * camBlend, cy = (wide ? c.wideCy : c.cy) + camShift.y * camBlend - 8 * stomBlend;
        scale = baseScale * zoom;
        ox = canvas.width / 2 - cx * scale;
        oy = canvas.height / 2 - cy * scale;
    }
    function resize() {
        const dpr = dprNow();
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        baseScale = Math.min(canvas.width / SCENE_W, canvas.height / SCENE_H);
        camera(false);
    }
    const ro = new ResizeObserver(resize);
    ro.observe(canvas); resize();

    function screenToScene(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const dpr = dprNow();
        return { x: ((clientX - rect.left) * dpr - ox) / scale, y: ((clientY - rect.top) * dpr - oy) / scale };
    }

    function windowPath() {
        ctx.beginPath();
        if (gutWin) { ctx.ellipse(gutWin.x, gutWin.y, gutWin.rx, gutWin.ry, gutWin.rot, 0, Math.PI * 2); return; }
        ctx.ellipse(WIN.x + Math.cos(WIN.rot) * winShift, WIN.y + Math.sin(WIN.rot) * winShift, winRx, winRy, WIN.rot, 0, Math.PI * 2);
    }
    // v5.1: when the anal canal runs up into the stomach, the X-ray window stretches to show all of it
    let gutWin = null, gutWinFor = null;
    function fitGutWindow(stations) {
        if (gutWinFor === stations && gutWin) return gutWin;
        const S0 = SC.stomach, pts = stations.map(w => w.pos);
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; pts.push({ x: S0.x + Math.cos(a) * S0.rx * 1.1, y: S0.y + Math.sin(a) * S0.ry * 1.1 }); }
        const a = pts[0], b = { x: S0.x, y: S0.y }, rot = Math.atan2(b.y - a.y, b.x - a.x), ux = Math.cos(rot), uy = Math.sin(rot);
        let lo = Infinity, hi = -Infinity, plo = Infinity, phi = -Infinity;
        for (const p of pts) { const u = (p.x - a.x) * ux + (p.y - a.y) * uy, v = -(p.x - a.x) * uy + (p.y - a.y) * ux; lo = Math.min(lo, u); hi = Math.max(hi, u); plo = Math.min(plo, v); phi = Math.max(phi, v); }
        const mu = (lo + hi) / 2, mv = (plo + phi) / 2;
        gutWin = { x: a.x + ux * mu - uy * mv, y: a.y + uy * mu + ux * mv, rx: (hi - lo) / 2 + 4, ry: Math.max(8, (phi - plo) / 2 + 4.5), rot };
        gutWinFor = stations;
        return gutWin;
    }

    // ---- customisation ----
    const look = { theme: 'rose', breast: 1, cum: 1, lip: '', fill: 'full', fillColor: '#4a1830', wet: false, glow: false, shake: false, hearts: false, cumColor: 'classic', preg: 0, impreg: false };
    const CUM_COLORS = { classic: 'rgba(252, 250, 255, 0.92)', pink: 'rgba(255, 190, 225, 0.92)', gold: 'rgba(255, 220, 110, 0.92)', blue: 'rgba(150, 220, 255, 0.92)', black: 'rgba(40, 36, 52, 0.95)', green: 'rgba(170, 255, 170, 0.92)', glitter: 'rgba(255, 245, 255, 0.95)', rainbow: 'rgba(255, 235, 250, 0.92)' };
    const THEMES = {
        rose:    {},
        crimson: { band: '#d42a3c', mucosa: '#ff6e6e', cavity: '#2a0508', windowBg: '#140306', windowBg2: '#3a0d14', tissue: '160,40,50' },
        ocean:   { band: '#2f8fd8', mucosa: '#86d2ff', cavity: '#051a30', windowBg: '#040f1a', windowBg2: '#0c2a48', tissue: '50,100,165' },
        mono:    { band: '#9096a2', mucosa: '#d8dce4', cavity: '#0e1014', windowBg: '#090a0d', windowBg2: '#1c1e24', tissue: '115,120,130' },
    };
    function cumRGB() { const c = KIT_PAL.cum.match(/\d+/g) || [252, 250, 255]; return `${c[0]},${c[1]},${c[2]}`; }
    function themed(AN) { return { tissue: '150,50,85', ...AN, ...(THEMES[look.theme] || {}) }; }
    function setLook(l) {
        Object.assign(look, l || {});
        if (l && l.phal) Object.assign(KIT_STATE.phal, l.phal);
        if (l && l.phalR) Object.assign(KIT_STATE.phalR, l.phalR);
        fx.mult = Math.max(0.05, Math.min(20, look.cum ?? 1));
        T.breast = look.breast ?? 1;
        if (look.lip) KIT_PAL.lip = look.lip;
        KIT_STATE.wet = !!look.wet;
        KIT_PAL.cum = CUM_COLORS[look.cumColor] || CUM_COLORS.classic; KIT_PAL.rainbow = look.cumColor === 'rainbow';
    }

    // soft tissue + bones + neighbouring organs so the cut-away is full, not an empty void
    function drawTissue(s, AN, entry, cfg) {
        const mode = look.fill || 'full';
        if (mode === 'none') return;
        if (mode === 'solid') { windowPath(); ctx.fillStyle = look.fillColor || '#4a1830'; ctx.fill(); return; }
        const st = s.stations, n = st.length;
        const rgb = AN.tissue;
        const poly = st.map(w => w.pos);
        const stroke = (pts, w, col) => { ctx.beginPath(); smoothPath(ctx, pts); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke(); };
        // layered muscle / fat around the canal
        stroke(poly, 34, `rgba(${rgb},0.16)`); stroke(poly, 25, `rgba(${rgb},0.2)`); stroke(poly, 17, `rgba(${rgb},0.24)`); stroke(poly, 11, `rgba(${rgb},0.28)`);
        // fat / fibre flecks
        ctx.fillStyle = `rgba(255,190,205,0.07)`;
        for (let i = 0; i < 46; i++) { const a = (i * 2.399) % 6.283, rr = 3 + ((i * 7.3) % 16); ctx.beginPath(); ctx.ellipse(WIN.x + Math.cos(a) * rr * 1.6, WIN.y + Math.sin(a) * rr * 0.8, 1.1, 0.6, a, 0, Math.PI * 2); ctx.fill(); }
        if (mode === 'tissue') return;
        const bone = 'rgba(240,228,210,0.82)', boneLine = 'rgba(190,170,145,0.9)';
        if (SC.frontal) {                         // front view: two iliac wings + pubic arch
            for (const m of [-1, 1]) {
                ctx.beginPath(); ctx.ellipse(WIN.x + m * 15.5, WIN.y - 2, 5.2, 12.5, m * 0.32, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(240,228,210,0.5)'; ctx.fill(); ctx.strokeStyle = boneLine; ctx.lineWidth = 0.4; ctx.stroke();
            }
            ctx.beginPath(); ctx.ellipse(WIN.x, WIN.y + 15.5, 8.5, 2.6, 0, Math.PI, Math.PI * 2);
            ctx.strokeStyle = boneLine; ctx.lineWidth = 1.4; ctx.stroke();
            ctx.beginPath(); ctx.ellipse(WIN.x, WIN.y - 15, 4.6, 3.2, 0, 0, Math.PI * 2);        // bladder, seen through
            ctx.fillStyle = 'rgba(245,215,170,0.35)'; ctx.fill(); ctx.strokeStyle = 'rgba(210,150,110,0.6)'; ctx.stroke();
            return;
        }
        const belly = SC.belly || { x: WIN.x + 14, y: WIN.y };
        const mi = Math.floor(n * 0.5), mw = st[mi];
        const fs = ((belly.x - mw.pos.x) * mw.n.x + (belly.y - mw.pos.y) * mw.n.y) >= 0 ? 1 : -1;
        const off = (i, d) => { const w = st[Math.max(0, Math.min(n - 1, i))]; return { x: w.pos.x + w.n.x * fs * d, y: w.pos.y + w.n.y * fs * d }; };
        const run = (a, b, d) => { const out = []; for (let i = a; i <= b; i++) out.push(off(i, d)); return out; };
        const ang = Math.atan2(mw.tan.y, mw.tan.x);
        // sacrum + coccyx behind (segmented), pubic bone in front
        const sac = run(Math.min(6, n - 2), Math.min(n - 1, 24), -15);
        stroke(sac, 4.6, bone);
        for (let i = 0; i < sac.length; i += 3) { const w = st[Math.min(n - 1, 6 + i)]; ctx.beginPath(); ctx.moveTo(sac[i].x - w.n.x * 2.4, sac[i].y - w.n.y * 2.4); ctx.lineTo(sac[i].x + w.n.x * 2.4, sac[i].y + w.n.y * 2.4); ctx.strokeStyle = boneLine; ctx.lineWidth = 0.35; ctx.stroke(); }
        const pb = off(2, 6.6);
        ctx.beginPath(); ctx.ellipse(pb.x, pb.y, 3.1, 7.4, ang + 0.3, 0, Math.PI * 2);
        ctx.fillStyle = bone; ctx.fill(); ctx.strokeStyle = boneLine; ctx.lineWidth = 0.45; ctx.stroke();
        // bladder + urethra in front
        if (cfg.recvHasPussy || entry === 'anal') {
            const bl = off(Math.min(n - 1, 11), 8.6);
            ctx.beginPath(); ctx.ellipse(bl.x, bl.y, 7.4, 4.9, ang, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(245,215,170,0.5)'; ctx.fill(); ctx.strokeStyle = 'rgba(210,150,110,0.85)'; ctx.lineWidth = 0.5; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(off(1, 2.6).x, off(1, 2.6).y); ctx.quadraticCurveTo(off(5, 3.4).x, off(5, 3.4).y, bl.x - Math.cos(ang) * 5, bl.y - Math.sin(ang) * 5);
            ctx.strokeStyle = 'rgba(245,205,160,0.9)'; ctx.lineWidth = 0.9; ctx.stroke();
        }
        if (entry === 'anal') {
            if (cfg.recvHasPussy) { stroke(run(0, Math.min(n - 1, 20), 5.4), 4.4, 'rgba(225,120,150,0.55)'); stroke(run(0, Math.min(n - 1, 20), 5.4), 1.6, 'rgba(120,35,60,0.7)'); }
        } else if (entry === 'vag') {          // rectum behind the vagina
            stroke(run(0, Math.min(n - 1, 22), -7.6), 5.4, 'rgba(196,104,104,0.62)');
            stroke(run(0, Math.min(n - 1, 22), -7.6), 2.3, 'rgba(110,40,50,0.7)');
            const an = off(0, -7.4);
            ctx.beginPath(); ctx.ellipse(an.x, an.y, 1.5, 1.1, ang, 0, Math.PI * 2); ctx.fillStyle = 'rgba(220,150,150,0.8)'; ctx.fill();
        }
        // intestine loops above the womb
        const top = st[n - 1].pos, tn = s.endTan;
        for (let k = 0; k < 3; k++) {
            ctx.beginPath(); ctx.ellipse(top.x + tn.x * (10 + k * 4) - tn.y * (k - 1) * 6 * fs, top.y + tn.y * (10 + k * 4) + tn.x * (k - 1) * 6 * fs, 6.5, 2.4, ang + k * 0.9, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(235,150,150,0.28)'; ctx.fill(); ctx.strokeStyle = 'rgba(190,100,110,0.45)'; ctx.lineWidth = 0.35; ctx.stroke();
        }
    }

    // ---- impregnation visuals: sperm swim up the canal toward an egg; fertilisation fires a callback ----
    const sperm = []; let eggGlow = 0, fertilizedFired = false, spermTimer = 0, arrived = 0;
    function stepSperm(s, cfg, dt, entry) {
        if (!look.impreg) { sperm.length = 0; arrived = 0; fertilizedFired = false; eggGlow = 0; return; }
        if (entry !== 'vag' || cfg.pregnant) return;
        if (s.cum.vag > 0.12 || s.cum.womb > 0.12) {
            spermTimer -= dt;
            while (spermTimer <= 0 && sperm.length < capN(90)) { spermTimer += 0.07; sperm.push({ t: Math.random() * 0.08, v: 0.05 + Math.random() * 0.07, ph: Math.random() * 6, lane: (Math.random() - 0.5) * 1.6 }); }
        }
        for (let i = sperm.length - 1; i >= 0; i--) {
            const p = sperm[i]; p.t += p.v * dt * (s.cum.vag > 0.05 ? 1 : 0.5);
            if (p.t >= 1.04) { arrived++; sperm.splice(i, 1); }
        }
        if (arrived >= 5 && !fertilizedFired) { fertilizedFired = true; eggGlow = 1; cfg.onFertilize?.(); }
        eggGlow = Math.max(0, eggGlow - dt * 0.15);
    }
    function drawSperm(s, W, tNow) {
        const st = s.stations, n = st.length;
        const eg = { x: W.x, y: W.y };
        ctx.save();
        ctx.beginPath(); ctx.arc(eg.x, eg.y, 2.1, 0, Math.PI * 2);
        ctx.fillStyle = fertilizedFired ? 'rgba(255,235,150,0.95)' : 'rgba(255,245,235,0.9)'; ctx.shadowColor = fertilizedFired ? '#ffe070' : '#fff'; ctx.shadowBlur = (fertilizedFired ? 14 : 6) * scale / 6; ctx.fill();
        ctx.restore();
        ctx.beginPath(); ctx.arc(eg.x, eg.y, 0.8, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,190,120,0.9)'; ctx.fill();
        for (const p of sperm) {
            const idx = Math.min(n - 1.001, p.t * (n - 1)), i0 = Math.floor(idx), f = idx - i0;
            const a = st[i0], b = st[Math.min(n - 1, i0 + 1)];
            const wob = p.lane + Math.sin(tNow * 12 + p.ph) * 0.35;
            const px = a.pos.x + (b.pos.x - a.pos.x) * f + a.n.x * wob, py = a.pos.y + (b.pos.y - a.pos.y) * f + a.n.y * wob;
            const ang = Math.atan2(b.pos.y - a.pos.y, b.pos.x - a.pos.x);
            ctx.beginPath(); ctx.arc(px, py, 0.42, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
            ctx.beginPath(); ctx.moveTo(px, py);
            ctx.quadraticCurveTo(px - Math.cos(ang) * 0.8 + Math.sin(tNow * 14 + p.ph) * 0.4, py - Math.sin(ang) * 0.8, px - Math.cos(ang) * 1.7, py - Math.sin(ang) * 1.7 + Math.sin(tNow * 14 + p.ph) * 0.5);
            ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.22; ctx.stroke();
        }
        if (eggGlow > 0) { ctx.beginPath(); ctx.arc(eg.x, eg.y, 4 + (1 - eggGlow) * 7, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,230,120,${eggGlow})`; ctx.lineWidth = 0.6; ctx.stroke(); }
    }

    // prostate (male / futa receiver, anal entry only)
    function drawProstate(s) {
        const pr = s.prostate;
        if (!pr || !pr.pos) return;
        const press = Math.min(1, pr.press || 0);
        const pulse = 1 + 0.05 * Math.sin(s.time * 3.2) + 0.18 * press * (0.55 + 0.45 * Math.sin(s.time * 8.5));
        const rx = pr.r * 1.2 * pulse, ry = pr.r * 0.8 * pulse;
        if (press > 0.03) {
            ctx.beginPath(); ctx.ellipse(pr.pos.x, pr.pos.y, rx * 1.9, ry * 1.9, pr.ang, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 150, 190, ${0.2 * press})`; ctx.fill();
        }
        ctx.save(); ctx.translate(pr.pos.x, pr.pos.y); ctx.rotate(pr.ang);
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = PAL.prostate; ctx.fill(); ctx.strokeStyle = PAL.prostateLine; ctx.lineWidth = 0.45; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 0.1, rx * 0.52, ry * 0.5, 0.35, 0, Math.PI * 2);
        ctx.fillStyle = PAL.prostateCore; ctx.fill();
        ctx.restore();
    }

    // lips around the mouth opening (oral scenes)
    function drawLips(s, jig) {
        const st0 = s.stations[0], E = s.entrance, out = s.entranceTan, n0 = st0.n;
        ctx.save(); ctx.translate(jig.x, jig.y);
        for (const sign of [1, -1]) {
            const gap = sign === 1 ? st0.gapT : st0.gapB;
            const cx = E.x + n0.x * sign * (gap + 0.9) + out.x * 0.4;
            const cy = E.y + n0.y * sign * (gap + 0.9) + out.y * 0.4;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 2.5, sign === 1 ? 1.35 : 1.75, Math.atan2(out.y, out.x) + sign * 0.3, 0, Math.PI * 2);
            ctx.fillStyle = KIT_PAL.lip; ctx.fill();
            ctx.strokeStyle = KIT_PAL.lipLine; ctx.lineWidth = 0.5; ctx.stroke();
        }
        ctx.restore();
    }

    function drawLabia(s, jig) {
        const st0 = s.stations[0], E = s.entrance, out = s.entranceTan, n0 = st0.n;
        ctx.save(); ctx.translate(jig.x, jig.y);
        for (const sign of [1, -1]) {
            const gap = sign === 1 ? st0.gapT : st0.gapB;
            const cx = E.x + n0.x * sign * (gap + 0.7) + out.x * 0.4;
            const cy = E.y + n0.y * sign * (gap + 0.7) + out.y * 0.4;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 2.6, 1.5, Math.atan2(out.y, out.x) + sign * 0.5, 0, Math.PI * 2);
            ctx.fillStyle = T.skin; ctx.fill();
            ctx.strokeStyle = T.skinLine; ctx.lineWidth = 0.55; ctx.stroke();
        }
        ctx.restore();
    }

    // throat extras: teeth, tongue along the floor of the mouth, uvula
    // The mouth is a real cavity: palate, teeth rows, a big tongue, cheeks, tonsils, uvula, epiglottis,
    // jaw bone and neck vertebrae, with the throat tube continuing behind it.
    function drawHeadTissue(s, AN) {
        const mode = look.fill || 'full';
        if (mode === 'none') return;
        if (mode === 'solid') { windowPath(); ctx.fillStyle = look.fillColor || '#4a1830'; ctx.fill(); return; }
        const st = s.stations, n = st.length, rgb = AN.tissue;
        const poly = st.map(w => w.pos);
        const stroke = (pts, w, col) => { ctx.beginPath(); smoothPath(ctx, pts); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke(); };
        stroke(poly, 34, `rgba(${rgb},0.16)`); stroke(poly, 24, `rgba(${rgb},0.2)`); stroke(poly, 15, `rgba(${rgb},0.24)`);
        if (mode === 'tissue') return;
        const bone = 'rgba(240,228,210,0.78)', boneLine = 'rgba(190,170,145,0.9)';
        // jaw bone under the mouth and cervical vertebrae behind the throat
        const jaw = []; for (let i = 0; i < Math.min(n, 16); i++) { const w = st[i]; jaw.push({ x: w.pos.x - w.n.x * (w.gapB + 9.5), y: w.pos.y - w.n.y * (w.gapB + 9.5) }); }
        stroke(jaw, 3.2, bone);
        const spineStart = Math.floor(n * 0.5);
        for (let i = spineStart; i < n; i += 2) {
            const w = st[i]; const c = { x: w.pos.x + w.n.x * (w.gapT + 9), y: w.pos.y + w.n.y * (w.gapT + 9) };
            ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.atan2(w.tan.y, w.tan.x));
            ctx.beginPath(); ctx.roundRect(-1.4, -3.3, 2.8, 6.6, 0.9); ctx.fillStyle = bone; ctx.fill(); ctx.strokeStyle = boneLine; ctx.lineWidth = 0.35; ctx.stroke(); ctx.restore();
        }
    }
    function drawOralExtras(s) {
        const st = s.stations, n = st.length;
        const nM = Math.max(6, Math.floor(n * 0.58));               // mouth part of the canal
        const up = [], dn = [], tongueTop = [], tongueBot = [];
        for (let i = 0; i < nM; i++) {
            const w = st[i], t = i / (nM - 1);
            const hUp = 0.9 + 5.4 * Math.pow(1 - t, 0.55);              // palate rises behind the teeth
            const hDn = 1.8 + 6 * Math.pow(1 - t, 0.5);               // floor of the mouth
            up.push({ x: w.pos.x + w.n.x * (w.gapT + hUp), y: w.pos.y + w.n.y * (w.gapT + hUp) });
            dn.push({ x: w.pos.x - w.n.x * (w.gapB + hDn), y: w.pos.y - w.n.y * (w.gapB + hDn) });
            const th = 0.5 + 3.2 * Math.sin(Math.PI * Math.min(1, (i + 1.5) / (nM + 1))) * (0.55 + 0.45 * (1 - t));
            tongueTop.push({ x: w.pos.x - w.n.x * (w.gapB - 0.02), y: w.pos.y - w.n.y * (w.gapB - 0.02) });
            tongueBot.push({ x: w.pos.x - w.n.x * (w.gapB + th), y: w.pos.y - w.n.y * (w.gapB + th) });
        }
        // open mouth cavity
        ctx.beginPath(); smoothPath(ctx, up); smoothPath(ctx, [...dn].reverse(), true); ctx.closePath();
        const mg = ctx.createLinearGradient(up[0].x, up[0].y, dn[0].x, dn[0].y); mg.addColorStop(0, '#6a1a2c'); mg.addColorStop(1, '#2c0710');
        ctx.fillStyle = mg; ctx.fill();
        // palate (roof) with ridges
        ctx.beginPath(); smoothPath(ctx, up); ctx.lineWidth = 1.8; ctx.strokeStyle = '#e86a82'; ctx.lineCap = 'round'; ctx.stroke();
        for (let i = 2; i < nM - 1; i += 2) { const w = st[i]; const p = up[i];
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - w.n.x * 1.4, p.y - w.n.y * 1.4); ctx.strokeStyle = 'rgba(255,200,210,0.7)'; ctx.lineWidth = 0.3; ctx.stroke(); }
        // tongue: a real body that fills the floor of the mouth
        ctx.beginPath(); smoothPath(ctx, tongueTop); smoothPath(ctx, [...tongueBot].reverse(), true); ctx.closePath();
        ctx.fillStyle = KIT_PAL.tongue; ctx.fill(); ctx.strokeStyle = KIT_PAL.tongueLine; ctx.lineWidth = 0.45; ctx.stroke();
        ctx.beginPath(); smoothPath(ctx, tongueBot.map((p, i) => ({ x: (p.x + tongueTop[i].x) / 2, y: (p.y + tongueTop[i].y) / 2 })).slice(1)); ctx.strokeStyle = KIT_PAL.tongueGroove; ctx.lineWidth = 0.3; ctx.stroke();
        ctx.fillStyle = 'rgba(255,215,225,0.5)';
        for (let i = 1; i < nM - 1; i++) { const a = tongueTop[i], b = tongueBot[i]; ctx.beginPath(); ctx.arc((a.x * 2 + b.x) / 3, (a.y * 2 + b.y) / 3, 0.28, 0, Math.PI * 2); ctx.fill(); }
        // teeth rows + gums at the lips
        for (const [row, sign] of [[up, 1], [dn, -1]]) {
            for (let i = 0; i < 4; i++) {
                const w = st[i], base = row[i];
                ctx.save(); ctx.translate(base.x, base.y); ctx.rotate(Math.atan2(w.tan.y, w.tan.x));
                const hgt = i === 0 ? 3.2 : 2.7;
                ctx.beginPath(); ctx.roundRect(-1.1, sign === 1 ? -0.4 : -hgt + 0.4, 2.3, hgt, 0.8);
                ctx.fillStyle = '#fffaf2'; ctx.fill(); ctx.strokeStyle = 'rgba(190,150,140,0.85)'; ctx.lineWidth = 0.25; ctx.stroke(); ctx.restore();
            }
            ctx.beginPath(); smoothPath(ctx, row.slice(0, 5).map((p, i) => ({ x: p.x + st[i].n.x * sign * 1.3, y: p.y + st[i].n.y * sign * 1.3 })));
            ctx.strokeStyle = '#e0657c'; ctx.lineWidth = 1.1; ctx.stroke();
        }
        // soft palate, uvula, tonsils, epiglottis at the back
        const wB = st[Math.min(n - 1, nM)];
        ctx.beginPath(); ctx.ellipse(wB.pos.x + wB.n.x * (wB.gapT + 0.2), wB.pos.y + wB.n.y * (wB.gapT + 0.2), 2.6, 1.0, Math.atan2(wB.tan.y, wB.tan.x), 0, Math.PI * 2);
        ctx.fillStyle = '#e66f86'; ctx.fill();
        ctx.beginPath(); ctx.ellipse(wB.pos.x + wB.n.x * (wB.gapT - 0.9), wB.pos.y + wB.n.y * (wB.gapT - 0.9), 0.75, 1.6, Math.atan2(wB.n.y, wB.n.x) + Math.PI / 2, 0, Math.PI * 2);
        ctx.fillStyle = '#d95a74'; ctx.fill(); ctx.strokeStyle = KIT_PAL.tongueLine; ctx.lineWidth = 0.3; ctx.stroke();
        const wT = st[Math.min(n - 1, nM + 2)];
        for (const sg of [1, -1]) { const g = sg === 1 ? wT.gapT : wT.gapB;
            ctx.beginPath(); ctx.ellipse(wT.pos.x + wT.n.x * sg * (g + 0.6), wT.pos.y + wT.n.y * sg * (g + 0.6), 1.5, 2.2, Math.atan2(wT.tan.y, wT.tan.x), 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(235,120,140,0.85)'; ctx.fill(); ctx.strokeStyle = 'rgba(160,50,70,0.8)'; ctx.lineWidth = 0.3; ctx.stroke(); }
        const wE = st[Math.min(n - 1, n - 3)];
        ctx.beginPath(); ctx.ellipse(wE.pos.x - wE.n.x * (wE.gapB + 0.6), wE.pos.y - wE.n.y * (wE.gapB + 0.6), 2.4, 0.8, Math.atan2(wE.tan.y, wE.tan.x) - 0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#e8708a'; ctx.fill();
    }

    function ownCockGeometry(cfg, s, dt, jxy) {
        const upi = 0.15 * s.L + 0.2;                     // scene units per inch (same scale as the giver's cock)
        const inches = cfg.recvCockInches || 6;
        const len = Math.max(4, inches * upi);
        const ax = ownAxis();
        const base = { x: ax.base.x + jxy.x, y: ax.base.y + jxy.y };
        const M = 14, rr = 0.55 * upi * (cfg.recvGirth || 1), firm = Math.max(0, Math.min(1, cfg.firmness ?? 0.7));
        if (!ownNodes || ownNodes.length !== M) ownNodes = Array.from({ length: M }, (_, i) => ({ x: base.x + ax.dir.x * len * i / (M - 1), y: base.y + ax.dir.y * len * i / (M - 1), vx: 0, vy: 0 }));
        const h = Math.min(dt, 0.04) / 2;
        for (let it = 0; it < 2; it++) {
            for (let i = 1; i < M; i++) {
                const f = ownNodes[i], t = i / (M - 1);
                const tx = base.x + ax.dir.x * len * t, ty = base.y + ax.dir.y * len * t + (1 - firm) * 0.5 * len * t * t * t;   // droop grows toward the tip
                const k = 200 + (400 + 800 * firm) * Math.pow(1 - t, 0.6), c = 2 * Math.sqrt(k) * 0.95;
                f.vx += (k * (tx - f.x) - c * f.vx) * h; f.vy += (k * (ty - f.y) - c * f.vy) * h;
                f.x += f.vx * h; f.y += f.vy * h;
                const cap = 0.9 + (1 - firm) * 0.25 * len, ex = f.x - tx, ey = f.y - ty, el = Math.hypot(ex, ey);
                if (el > cap) { f.x = tx + ex * cap / el; f.y = ty + ey * cap / el; }
            }
            ownNodes[0].x = base.x; ownNodes[0].y = base.y;
            for (let i = 1; i < M - 1; i++) { ownNodes[i].x += 0.15 * (ownNodes[i - 1].x + ownNodes[i + 1].x - 2 * ownNodes[i].x); ownNodes[i].y += 0.15 * (ownNodes[i - 1].y + ownNodes[i + 1].y - 2 * ownNodes[i].y); }
        }
        const GL = 0.22;
        const pts = ownNodes.map((p, i) => { const t = i / (M - 1); return { x: p.x, y: p.y, r: t > 1 - GL ? rr * 1.1 : rr * (0.84 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.15))) }; });
        return { base, dir: ax.dir, len, r: rr, sag: 0, balls: true, pts };
    }

    // fluid inside the canal: it is carried in and out with the device and runs along the canal under gravity
    function canalFluidFrame(ctx, s, cfg, dt) {
        if (cfg.entry === 'oral' || !s.stations || !s.stations.length) return;
        const f = canalFluid, vag = s.cum.vag, nSt = s.stations.length;
        if (vag > f.prevVag + 0.002 && s.d > 0.3) spawnLoad(f, Math.min(s.d, s.L - 0.4), vag - f.prevVag, s.cum.visc || 1);
        f.prevVag = vag;
        const stAt = e => s.stations[Math.max(0, Math.min(nSt - 1, Math.round((e / s.L) * (nSt - 1))))];
        const res = stepCanalFluid(f, dt, { d: s.d, dVel: s.dVel || 0, L: s.L, visc: s.cum.visc || 1, closedEnd: !s.pierce || !!cfg.pregnant, tanY: e => stAt(e).tan.y });
        const E = s.entrance, lp = leakDropParams(s.cum.visc || 1);
        for (let k = 0; k < res.leaked && leakDrops.length < capN(120); k++) {
            leakDrops.push({ x: E.x + (Math.random() - 0.5) * 3, y: E.y + 0.8, ox: E.x, oy: E.y + 1.2, vy: lp.vy * (0.6 + Math.random() * 0.8), sq: false, strand: false, maxLen: lp.strandLen, size: lp.size, snapped: false, clear: !!s.cum.clear });
        }
        if (!f.parts.length) return;
        ctx.save();
        ctx.fillStyle = KIT_PAL.cum; ctx.globalAlpha = 0.88;
        for (const p of f.parts) {
            const st = stAt(p.e), gap = p.side > 0 ? st.gapT : st.gapB, u = s.d - p.e;
            const sr = u > 0 ? Math.min(gap, s.shaftRadius(u)) : 0;
            const off = p.side * (sr + p.h * Math.max(0, gap - sr));
            const a = s.spinePoint(p.e);
            const stretch = 1 + Math.min(1.6, Math.abs(p.ve) * 0.05);
            ctx.beginPath();
            ctx.ellipse(a.x + st.n.x * off, a.y + st.n.y * off, p.size * stretch, p.size, Math.atan2(st.tan.y, st.tan.x), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // v5.0: anal entry. The bowel and the stomach are drawn where they really are, inside the body outline (no
    // separate lens): the bowel climbs from the end of the canal and joins the stomach under the ribs. Fluid is
    // a liquid: it fills the bowel from the rectum up, then pools in the stomach with a level surface that stays
    // horizontal however the body is turned and sloshes when the body is shaken. The stomach only grows past its
    // natural size when cumflation is on.
    const slosh = { a: 0, v: 0, px: 0, py: 0 };
    function catmull(pts, per = 6) {
        const out = [];
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
            for (let k = 0; k < per; k++) {
                const t = k / per, t2 = t * t, t3 = t2 * t;
                out.push({ x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
                           y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3) });
            }
        }
        out.push(pts[pts.length - 1]);
        return out;
    }
    function polyUpTo(line, f) {   // the first fraction f (by length) of a polyline
        let total = 0; const seg = [];
        for (let i = 1; i < line.length; i++) { const d = Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y); seg.push(d); total += d; }
        const want = total * Math.max(0, Math.min(1, f)), out = [line[0]]; let acc = 0;
        for (let i = 1; i < line.length; i++) {
            if (acc + seg[i - 1] >= want) { const t = (want - acc) / (seg[i - 1] || 1); out.push({ x: line[i - 1].x + (line[i].x - line[i - 1].x) * t, y: line[i - 1].y + (line[i].y - line[i - 1].y) * t }); return out; }
            acc += seg[i - 1]; out.push(line[i]);
        }
        return out;
    }
    function stroke(line, w, col, dash) {
        ctx.beginPath(); ctx.moveTo(line[0].x, line[0].y); for (let i = 1; i < line.length; i++) ctx.lineTo(line[i].x, line[i].y);
        ctx.lineWidth = w; ctx.strokeStyle = col; if (dash) ctx.setLineDash(dash); ctx.stroke(); if (dash) ctx.setLineDash([]);
    }
    // v5.1: only the stomach is drawn here; the bowel is the anal canal itself (sim route), drawn with the canal.
    // The bag grows about the point where the canal joins it, so the join never moves. alpha < 1 = the idle hole.
    function drawGut(s, T, gut, colon, cfg, dt, alpha = 1) {
        const S0 = SC.stomach, tt = s.time, cumflation = !!look.cumflation;
        const grow = cumflation ? 1 + 0.3 * Math.sqrt(Math.max(0, gut - 1)) : 1;      // stretched only past the natural size
        const fill = Math.min(1, gut);                                                 // fraction of the (current) stomach that is full
        const rx = S0.rx * grow, ry = S0.ry * grow, c = Math.cos(S0.rot), sn = Math.sin(S0.rot);
        const port = stomachPort(S0), plx = -0.95 * rx * 0.9, ply = 0.58 * ry * 0.9;
        const ST = { ...S0, x: port.x - (plx * c - ply * sn), y: port.y - (plx * sn + ply * c) };
        const toW = (lx, ly) => ({ x: ST.x + (lx * rx * 0.9) * c - (ly * ry * 0.9) * sn, y: ST.y + (lx * rx * 0.9) * sn + (ly * ry * 0.9) * c });
        const esoph = toW(-0.6, -0.95), esoph2 = toW(-0.75, -1.9);   // the J's top (cardia) points at the head
        // slosh: a damped spring on the surface tilt, kicked by how fast the body moves
        const jx = s.jig?.x || 0, jy = s.jig?.y || 0, ax = (jx - slosh.px) / Math.max(dt, 0.004);
        slosh.px = jx; slosh.py = jy;
        slosh.v += (-38 * slosh.a - 3.2 * slosh.v - ax * 0.004) * Math.min(dt, 0.05);
        slosh.a = Math.max(-0.45, Math.min(0.45, slosh.a + slosh.v * Math.min(dt, 0.05)));

        ctx.save(); SC.body(ctx, curBelly); ctx.clip();          // nothing of it can show outside the body
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        // esophagus stub (goes on up out of the cut-away)
        stroke([esoph, esoph2], 1.6, 'rgba(196,114,122,0.9)');
        // the stomach: a J-shaped bag
        const M = ctx.getTransform();
        const bag = k => { ctx.beginPath(); ctx.moveTo(-0.55 * k, -0.78 * k); ctx.bezierCurveTo(-0.1 * k, -1.08 * k, 0.7 * k, -1.0 * k, 0.92 * k, -0.35 * k); ctx.bezierCurveTo(1.08 * k, 0.25 * k, 0.8 * k, 0.86 * k, 0.15 * k, 0.8 * k); ctx.bezierCurveTo(-0.2 * k, 0.76 * k, -0.45 * k, 0.62 * k, -0.7 * k, 0.5 * k); ctx.bezierCurveTo(-0.45 * k, 0.3 * k, -0.4 * k, -0.15 * k, -0.62 * k, -0.45 * k); ctx.bezierCurveTo(-0.7 * k, -0.6 * k, -0.62 * k, -0.7 * k, -0.55 * k, -0.78 * k); ctx.closePath(); };
        const inBag = () => { ctx.translate(ST.x, ST.y); ctx.rotate(ST.rot); ctx.scale(rx * 0.9, ry * 0.9); };
        ctx.save(); inBag();
        const wall = ctx.createLinearGradient(-1, -1, 1, 1); wall.addColorStop(0, '#f7b9ae'); wall.addColorStop(0.6, '#e48c86'); wall.addColorStop(1, '#b85a5c');
        bag(1); ctx.fillStyle = wall; ctx.fill(); ctx.strokeStyle = '#7a2a3c'; ctx.lineWidth = 0.08 / grow; ctx.stroke();
        bag(0.8); ctx.fillStyle = '#2a0b12'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,150,150,0.22)'; ctx.lineWidth = 0.035; ctx.save(); bag(0.8); ctx.clip();
        for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.moveTo(-0.7, -0.6 + k * 0.22); ctx.bezierCurveTo(-0.2, -0.45 + k * 0.22, 0.3, -0.75 + k * 0.22, 0.95, -0.5 + k * 0.2); ctx.stroke(); }
        ctx.restore();
        // liquid: clip to the inside of the bag, then fill everything below a WORLD-horizontal surface
        bag(0.8); ctx.setTransform(M); ctx.clip();
        if (fill > 0.01) {
            const halfH = Math.sqrt((rx * 0.75 * sn) ** 2 + (ry * 0.75 * c) ** 2), top = ST.y - halfH, bot = ST.y + halfH;
            const surf = bot - (bot - top) * Math.min(1, fill * 1.04), span = rx * 1.4;
            ctx.beginPath(); ctx.moveTo(ST.x - span, surf + slosh.a * -span);
            for (let x = -span; x <= span; x += 0.7) ctx.lineTo(ST.x + x, surf + slosh.a * x + Math.sin(tt * 3.1 + x * 1.3) * 0.18 * (0.4 + Math.abs(slosh.v) * 0.3));
            ctx.lineTo(ST.x + span, bot + 2); ctx.lineTo(ST.x - span, bot + 2); ctx.closePath();
            ctx.fillStyle = KIT_PAL.cum; ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.35; ctx.beginPath();
            for (let x = -span; x <= span; x += 0.7) { const y = surf + slosh.a * x + Math.sin(tt * 3.1 + x * 1.3) * 0.18 * (0.4 + Math.abs(slosh.v) * 0.3); x === -span ? ctx.moveTo(ST.x + x, y) : ctx.lineTo(ST.x + x, y); }
            ctx.stroke();
            for (let k = 0; k < 4; k++) { const bx = ST.x + Math.sin(tt * 0.7 + k * 2.1) * rx * 0.4, by = bot - ((tt * 0.25 + k * 0.25) % 1) * (bot - surf); ctx.beginPath(); ctx.arc(bx, by, 0.22, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill(); }
        }
        ctx.restore();
        ctx.save(); inBag(); bag(0.97); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.03; ctx.setLineDash([0.5, 2]); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
        ctx.restore();
        // label, under the stomach
        if (alpha < 1) return;
        ctx.save(); ctx.font = '600 1.9px sans-serif'; ctx.textAlign = 'center';
        const lbl = `Stomach ${Math.round(gut * 100)}%${cumflation && gut > 1 ? ' · stretched' : ''}`, lw = ctx.measureText(lbl).width + 1.6, ly = ST.y - Math.cos(ST.rot) * (ry + 1.6) - 0.2, lx = ST.x + Math.sin(ST.rot) * (ry + 1.6) + rx * 0.6;   // beside the head end, away from the window
        ctx.fillStyle = 'rgba(20,6,16,0.72)'; ctx.beginPath(); ctx.roundRect(lx - lw / 2, ly - 2.1, lw, 2.8, 1.3); ctx.fill(); ctx.fillStyle = 'rgba(255,235,245,0.95)'; ctx.fillText(lbl, lx, ly); ctx.restore();
    }


    // v6.0: belly bulge. When the tip is deep, the body outline nearest to it is pushed out into a bump the size of
    // the shaft, so you can see it from outside (with or without the X-ray). Only the part outside the body shows.
    let bulgeK = 0, polyCache = { b: NaN, pts: null };
    function bodyPoly(b) {
        if (polyCache.pts && Math.abs(polyCache.b - b) < 0.05) return polyCache.pts;
        const pts = []; let cur = { x: 0, y: 0 };
        const rec = { beginPath() {}, closePath() {}, moveTo(x, y) { cur = { x, y, m: 1 }; pts.push(cur); }, lineTo(x, y) { cur = { x, y }; pts.push(cur); },
            quadraticCurveTo(cx, cy, x, y) { const a = cur; for (let t = 0.125; t <= 1.0001; t += 0.125) pts.push({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t * t * x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t * t * y }); cur = { x, y }; },
            bezierCurveTo(c1x, c1y, c2x, c2y, x, y) { const a = cur; for (let t = 0.125; t <= 1.0001; t += 0.125) { const u = 1 - t; pts.push({ x: u ** 3 * a.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t ** 3 * x, y: u ** 3 * a.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t ** 3 * y }); } cur = { x, y }; },
            ellipse() {}, arc() {}, rect() {} };
        try { SC.body(rec, b); } catch { return null; }
        polyCache = { b, pts };
        return pts;
    }
    function drawBulge(s, cfg, dt) {
        const tip = s.spine?.[0]?.pos, lref = s.LREF || s.L;
        let want = 0;
        if (tip && cfg.device !== 'none' && s.d > 0) {
            const thr = cfg.entry === 'anal' ? lref * 0.8 : lref * 0.75;
            want = Math.max(0, Math.min(1, (s.d - thr) / 6));
        }
        bulgeK += (want - bulgeK) * Math.min(1, dt * 6);
        if (bulgeK < 0.04 || !tip) return;
        const poly = bodyPoly(curBelly); if (!poly) return;
        const W0 = gutWin || { x: WIN.x + Math.cos(WIN.rot) * winShift, y: WIN.y + Math.sin(WIN.rot) * winShift, rx: winRx, ry: winRy, rot: WIN.rot };
        const inWin = q => { if (!cfg.xray) return false; const dx = q.x - W0.x, dy = q.y - W0.y, c = Math.cos(-W0.rot), sn = Math.sin(-W0.rot);
            const u = dx * c - dy * sn, v = dx * sn + dy * c; return (u / (W0.rx + 0.8)) ** 2 + (v / (W0.ry + 0.8)) ** 2 <= 1; };
        // a mound under the skin right over the tip (reads as a bulge in front views too); hidden where the X-ray window shows the inside
        if (!inWin(tip)) {
            const mr = (2.6 + 2 * (cfg.girth || 1)) * bulgeK;
            ctx.save(); SC.body(ctx, curBelly); ctx.clip();
            const g = ctx.createRadialGradient(tip.x - mr * 0.25, tip.y - mr * 0.3, 0, tip.x, tip.y, mr * 1.5);
            g.addColorStop(0, `rgba(255,255,255,${0.55 * bulgeK})`); g.addColorStop(0.5, `rgba(255,255,255,${0.18 * bulgeK})`); g.addColorStop(0.78, `rgba(120,30,60,${0.22 * bulgeK})`); g.addColorStop(1, 'rgba(120,30,60,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(tip.x, tip.y, mr * 1.5, mr * 1.2, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = `rgba(150,50,80,${0.45 * bulgeK})`; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.ellipse(tip.x, tip.y + mr * 0.15, mr * 1.05, mr * 0.85, 0, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
            ctx.restore();
        }
        let best = null, bd = Infinity;
        // with the X-ray on, the belly edge inside the window is a cut-away, so the bump goes on the nearest skin you can see
        if (SC.frontal) return;   // front views: the mound above is the bulge, the outline is the hips
        for (const q of poly) { if (inWin(q)) continue; const d = Math.hypot(q.x - tip.x, q.y - tip.y); if (d < bd) { bd = d; best = q; } }
        if (!best || bd > 20) return;
        const near = Math.max(0.45, 1 - bd / 20), ox = (best.x - tip.x) / (bd || 1), oy = (best.y - tip.y) / (bd || 1);
        const r = (2.8 + 2.4 * (cfg.girth || 1)) * bulgeK * near;
        if (r < 0.25) return;
        const cx = best.x - ox * r * 0.25, cy = best.y - oy * r * 0.25;
        ctx.save();
        // clip to OUTSIDE the body outline (rect + outline polygon, even-odd), so only the bump past the skin is drawn
        ctx.beginPath(); ctx.rect(-400, -400, 1200, 1000);
        for (let i = 0; i < poly.length; i++) { const q = poly[i]; if (i === 0 || q.m) { if (i) ctx.closePath(); ctx.moveTo(q.x, q.y); } else ctx.lineTo(q.x, q.y); } ctx.closePath();
        ctx.clip('evenodd');
        ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.25, r, Math.atan2(oy, ox) + Math.PI / 2, 0, Math.PI * 2);
        ctx.fillStyle = T.skin || PAL.skin; ctx.fill(); ctx.strokeStyle = T.skinLine || PAL.skinLine; ctx.lineWidth = 0.6; ctx.stroke();
        ctx.restore();
    }
    // v6.0: contractions show as pink pulses along the canal walls
    function drawContractions(s) {
        if (!(s.contract > 0)) return;
        ctx.save(); ctx.lineCap = 'round';
        for (const w of s.stations) {
            if (!(w.squeeze > 0.15)) continue;
            const a = Math.min(0.85, w.squeeze);
            ctx.strokeStyle = `rgba(255, 92, 170, ${a})`; ctx.lineWidth = 0.55 + w.squeeze * 0.7;
            for (const sg of [1, -1]) {
                const g = sg > 0 ? w.gapT : w.gapB, px = w.pos.x + w.n.x * g * sg, py = w.pos.y + w.n.y * g * sg;
                ctx.beginPath(); ctx.moveTo(px - w.tan.x * 0.7, py - w.tan.y * 0.7); ctx.lineTo(px + w.tan.x * 0.7, py + w.tan.y * 0.7); ctx.stroke();
            }
        }
        ctx.restore();
    }

    // v4.7: the other hole, drawn at rest beside the active one (both holes at once). Band, cavity, a womb pouch when it is the vaginal canal.
    function drawPassiveCanal(s2, kind) {
        const AN2 = themed(PAL[kind]), st = s2.stations, send2 = st[st.length - 1], endT2 = s2.endTan;
        const CR2 = { x: send2.pos.x + endT2.x * 1.2 + s2.womb.x * 0.5, y: send2.pos.y + endT2.y * 1.2 + s2.womb.y * 0.5 };
        const left = k => st.map(w => ({ x: w.pos.x - w.n.x * (w.gapB + k), y: w.pos.y - w.n.y * (w.gapB + k) }));
        const right = k => st.map(w => ({ x: w.pos.x + w.n.x * (w.gapT + k), y: w.pos.y + w.n.y * (w.gapT + k) }));
        const shape = k => {
            const L = left(k), R = right(k), e = k ? 2.6 : 0;
            ctx.beginPath(); smoothPath(ctx, R);
            ctx.quadraticCurveTo(CR2.x + endT2.x * e, CR2.y + endT2.y * e, L[L.length - 1].x, L[L.length - 1].y);
            smoothPath(ctx, [...L].reverse(), true); ctx.closePath();
        };
        // v5.1: drawn faint (it is not the focus) but complete: the womb keeps its size and its cum while you are in the other hole
        ctx.save(); ctx.globalAlpha = 0.4;
        if (kind === 'vag' && !s2.boyMode) {         // her womb pouch at the far end of the idle vaginal canal
            const wf = s2.cum.womb, bl = wf <= 3 ? wf : 3 + (wf - 3) * 0.55;
            const Wp = { x: send2.pos.x + endT2.x * (6.6 + bl * 0.8) + s2.womb.x, y: send2.pos.y + endT2.y * (6.6 + bl * 0.8) + s2.womb.y };
            const brx = 6.6 * (1 + 0.16 * bl), bry = 4.9 * (1 + 0.24 * bl), irx = 4.6 * (1 + 0.15 * bl), iry = 3.2 * (1 + 0.26 * bl);
            ctx.beginPath(); ctx.ellipse(Wp.x, Wp.y, brx, bry, 0, 0, Math.PI * 2); ctx.fillStyle = PAL.womb; ctx.fill(); ctx.strokeStyle = PAL.skinLine; ctx.lineWidth = 0.6; ctx.stroke();
            ctx.beginPath(); ctx.ellipse(Wp.x, Wp.y - 0.2, irx, iry, 0, 0, Math.PI * 2); ctx.fillStyle = PAL.wombInterior; ctx.fill();
            if (wf > 0.01) {
                ctx.save(); ctx.beginPath(); ctx.ellipse(Wp.x, Wp.y - 0.2, irx, iry, 0, 0, Math.PI * 2); ctx.clip();
                const lvl = Wp.y - 0.2 + iry - 2 * iry * Math.min(1, wf);
                ctx.fillStyle = KIT_PAL.cum; ctx.fillRect(Wp.x - irx - 1, lvl, irx * 2 + 2, iry * 2 + 2); ctx.restore();
            }
        }
        shape(1.6); ctx.fillStyle = AN2.band; ctx.fill(); ctx.strokeStyle = AN2.mucosa; ctx.lineWidth = 0.6; ctx.stroke();
        shape(0); ctx.fillStyle = AN2.cavity; ctx.fill();
        if (s2.cum.vag > 0.01) { const f = Math.min(1, s2.cum.vag), E2 = s2.entrance, topY = E2.y - (E2.y - (CR2.y + 1.2)) * f; ctx.save(); shape(0); ctx.clip(); ctx.fillStyle = KIT_PAL.cum; ctx.fillRect(-60, topY, 240, 160); ctx.restore(); }
        ctx.restore();
    }

    function render(sim, passive) {
        const st0 = sim.state;
        if (!canvas.width) return;
        const cfg = getCfg();
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
        lastT = now;
        const s = aimed(st0, dt, cfg); lastS = s;
        KIT_STATE.phal.time = KIT_STATE.phalR.time = st0.time;
        T.skinGiver = cfg.giverSkin?.skin || T.skin; T.skinGiverLine = cfg.giverSkin?.skinLine || T.skinLine;
        // own-cock sway (spring) + hand fade
        ownVel += (-70 * (ownAng - ownAngT) - 7 * ownVel + (st0.jig.vx || 0) * 0.02) * dt;
        ownAng += ownVel * dt;
        if (!handGrab) handFade = Math.max(0, handFade - dt * 4);
        // rider scenes: she moves along the (static) cock instead of the cock moving
        let S = { x: 0, y: 0 }, G = null;
        if (SC.rider) {
            const inw = { x: -s.entranceTan.x, y: -s.entranceTan.y };
            const drop = SC.rider.baseY - SC.cl.vag.P0.y;
            const d0 = Math.max(4, s.VISIBLE_LEN + 2 - drop);
            S = { x: inw.x * (d0 - s.d), y: inw.y * (d0 - s.d) };
            G = { x: s.entrance.x + inw.x * (d0 - (s.VISIBLE_LEN + 2)), y: s.entrance.y + inw.y * (d0 - (s.VISIBLE_LEN + 2)) };
        }
        curS = S;
        // impact springs: balls slapping the body kick the butt; ripple + shove, then settle
        const sqNow = st0.ballsSquash || 0;
        if (sqNow - prevSq > 0.12 && sqNow > 0.22 && cfg.xray) {
            const dir = { x: -s.entranceTan.x, y: -s.entranceTan.y };
            impact(Math.min(1.7, sqNow * 1.5), dir);
            // MDRG: feed thrust impact into bodyPhysics for breast/butt jiggle from thrusting
            if (_bodyPhys) _bodyPhys.thrustImpact(sqNow * 6, dir);
        }
        if (aimBlocked && (st0.dVel || 0) > 8) impact(0.5, { x: -s.entranceTan.x, y: -s.entranceTan.y });
        prevSq = sqNow;
        imp.vx += (-230 * imp.x - 8 * imp.vx) * dt; imp.vy += (-230 * imp.y - 8 * imp.vy) * dt; imp.rv += (-190 * imp.r - 6.5 * imp.rv) * dt;
        imp.x = Math.max(-4, Math.min(4, imp.x + imp.vx * dt)); imp.y = Math.max(-4, Math.min(4, imp.y + imp.vy * dt)); imp.r = Math.max(-1.4, Math.min(1.4, imp.r + imp.rv * dt));
        if (SC.rider) {   // breasts bounce as she rides
            const vsx = (S.x - prevS.x) / Math.max(dt, 0.004), vsy = (S.y - prevS.y) / Math.max(dt, 0.004);
            bj.vx += (-120 * bj.x - 7 * bj.vx - vsx * 0.9) * dt; bj.vy += (-120 * bj.y - 7 * bj.vy - vsy * 0.9) * dt;
            bj.x = Math.max(-3, Math.min(3, bj.x + bj.vx * dt)); bj.y = Math.max(-3.5, Math.min(3.5, bj.y + bj.vy * dt));
        }
        prevS = { x: S.x, y: S.y };
        // MDRG: add bodyPhysics breast offset on top of the riding bounce
        {
            let bjx = bj.x, bjy = bj.y;
            if (_bodyPhys) {
                const bl = _bodyPhys.offset('breastL'), br = _bodyPhys.offset('breastR');
                bjx += (bl.x + br.x) * 0.5;
                bjy += (bl.y + br.y) * 0.5;
            }
            T.bj = { x: bjx, y: bjy };
        }
        const entry = cfg.entry;                  // 'vag' | 'anal' | 'oral'
        const AN = themed(PAL[entry] || PAL.vag);
        const xray = !!cfg.xray && cfg.xrayOn !== false;  // X-ray is now toggleable (default follows cfg.xray)
        const hasOwn = !!cfg.recvHasCock && !!SC.own;   // v4.9: no own cock where the crotch is off camera (Blowjob)

        if (s.cum.vagCount === 0 && s.cum.wombCount === 0 && s.cum.vag < 0.01) { wombDrops.length = 0; leakDrops.length = 0; mess = 0; }
        stepSperm(s, cfg, dt, entry);
        fx.update(dt);
        squirtPool = Math.max(0, squirtPool - dt * 0.02); pissPool = Math.max(0, pissPool - dt * 0.02);
        cavFn = null;
        rcvSpurt = Math.max(0, rcvSpurt - dt);

        { const outs = Math.max(0, Math.min(1, (2 - st0.d) / 14)), side = Math.min(1, Math.abs(lat) / 28), tgt = cfg.xray ? Math.max(outs, side) : 0;
          camBlend += (tgt - camBlend) * Math.min(1, dt * 4);
          const tp = s.spine[0]?.pos; if (tp && cfg.xray) { camShift.x = (tp.x - (SC.cam.cx)) * 0.35; camShift.y = (tp.y - (SC.cam.cy)) * 0.35; } }
        const stomachOn = !!(SC.stomach && xray && entry === 'anal' && look.stomach !== false);   // v4.9: follows the X-ray toggle (the lens showed with X-ray off)
        stomBlend += ((stomachOn ? 1 : 0) - stomBlend) * Math.min(1, dt * 3);
        gutShown += (Math.max(0, s.cum.gut || 0) - gutShown) * Math.min(1, dt * 2.2);
        colonShown += (Math.max(0, s.cum.colon || 0) - colonShown) * Math.min(1, dt * 3);
        KIT_STATE.scale = scale;
        camera(hasOwn);
        if (look.shake) { ox += imp.x * scale * 1.6; oy += imp.y * scale * 1.2; }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = THEME.clear; ctx.fillRect(0, 0, canvas.width, canvas.height);
        paintBackdrop(ctx, canvas.width, canvas.height, now / 1000);
        ctx.setTransform(scale, 0, 0, scale, ox, oy);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        T.giverBreasts = !!cfg.giverHasPussy;   // v5.0: female / futa giver (Cowgirl draws the giver)
        SC.behind(ctx, T, G);
        SC.movingBehind?.(ctx, T, S);
        ctx.save(); ctx.translate(S.x, S.y);
        // v4.9: X-ray off used to hide the giver's device completely. Draw it under the body instead,
        // so the part outside shows and the part inside disappears into the body like a real outer view.
        if (!xray && cfg.xray && cfg.device !== 'none') {
            T.skinGiver = cfg.giverSkin?.skin || T.skin; T.skinGiverLine = cfg.giverSkin?.skinLine || T.skinLine;
            drawDevice(ctx, s, cfg, T);
        }

        const stations = s.stations;
        const E = s.entrance, out = s.entranceTan;
        const L = s.L, endT = s.endTan, send = stations[stations.length - 1];
        const shv = 0.8 * s.cervixOff;
        const CR = { x: send.pos.x + endT.x * (1.2 + shv) + s.womb.x * 0.5, y: send.pos.y + endT.y * (1.2 + shv) + s.womb.y * 0.5 };
        const W = { x: send.pos.x + endT.x * (6.6 + shv) + s.womb.x, y: send.pos.y + endT.y * (6.6 + shv) + s.womb.y };
        const wombFill = s.cum.womb;
        const pierced = s.pierce && s.d > L + 0.5;
        const wombEff = s.cum.womb <= 3 ? s.cum.womb : 3 + (s.cum.womb - 3) * 0.55;
        // v5.0: cum only swells the belly outline with cumflation on (womb past 90%, stomach past its natural size); a pregnancy always does
        // v5.1: both holes count, so switching holes never deflates a belly the other hole filled
        const pc = passive?.state?.cum, wombAll = Math.max(s.cum.womb, pc?.womb || 0), gutAll = Math.max(entry === 'anal' ? gutShown : 0, pc?.gut || 0);
        const wombEffAll = wombAll <= 3 ? wombAll : 3 + (wombAll - 3) * 0.55;
        const cumBelly = look.cumflation ? Math.min(1 + wombEffAll, Math.max(0, wombAll - 0.9) * 1.6) + Math.min(5, Math.max(0, gutAll - 0.9) * 2.2) : 0;
        const belly = cumBelly + (cfg.pregMonths ? Math.min(9, cfg.pregMonths) * 0.95 : 0);
        const lenExtra = Math.max(0, (s.L / (s.CANAL_SCALE || 1)) * ((s.CANAL_SCALE || 1) - 1));
        winRx = WIN.rx + Math.min(4, s.cervixOff * 0.5) + lenExtra / 2;   // window stays put: only the belly outline swells
        winRy = WIN.ry;
        winShift = lenExtra / 2;
        gutWin = (entry === 'anal' && SC.stomach && s.LREF && s.L > s.LREF + 1) ? fitGutWindow(stations) : null;
        const jx = s.jig.x * 0.12 + imp.x * 0.35, jy = s.jig.y * 0.12 + imp.y * 0.35;
        curBelly = belly;
        ownGeom = hasOwn ? ownCockGeometry(cfg, s, dt, { x: jx, y: jy }) : null;

        // ==================== body layer (jiggle + impact ripple) ====================
        ctx.save();
        ctx.translate(jx, jy);
        { const bc = SC.butt || { x: WIN.x, y: WIN.y }; ctx.translate(bc.x, bc.y); ctx.scale(1 + imp.r * 0.035, 1 - imp.r * 0.025); ctx.translate(-bc.x, -bc.y); }
        SC.body(ctx, belly);
        // MDRG style: flat fill (no gradient), thick outline
        ctx.fillStyle = T.skin; ctx.fill();
        celShade(ctx, () => SC.body(ctx, belly), T.skin, -1.7, -1.4, 'rgba(80,30,50,0.18)');
        SC.body(ctx, belly);
        ctx.strokeStyle = T.skinLine; ctx.lineWidth = LINE_W; ctx.stroke();
        ctx.save();
        SC.body(ctx, belly); ctx.clip();
        SC.body(ctx, belly);
        ctx.strokeStyle = PAL.innerShadow; ctx.lineWidth = 4; ctx.stroke();
        ctx.restore();
        SC.decor(ctx, T);
        paintOnBody(ctx, sceneKey, now / 1000, () => SC.body(ctx, belly));

        // MDRG: when X-ray is OFF, draw external vulva instead of the cutaway
        if (!xray && SC.vulva && cfg.recvHasPussy) {
            vulvaExternal(ctx, SC.vulva.x, SC.vulva.y, { skin: T.skin, line: T.skinLine });
        }

        let other = '';   // the idle hole when both holes are shown
        if (xray) {
        // ==================== X-ray window ====================
        ctx.save();
        if (SC.clipToBody) { SC.body(ctx, belly); ctx.clip(); }
        ctx.save();
        ctx.shadowColor = 'rgba(255, 110, 175, 0.9)'; ctx.shadowBlur = 9 * scale / 6;
        windowPath();
        ctx.strokeStyle = 'rgba(255, 214, 232, 0.95)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.restore();
        ctx.save();
        windowPath(); ctx.clip();
        const WC = gutWin || { x: WIN.x, y: WIN.y, rx: winRx, ry: winRy };
        const wg = ctx.createRadialGradient(WC.x, WC.y, 2, WC.x, WC.y, Math.max(WC.rx, WC.ry) + 4);
        wg.addColorStop(0, AN.windowBg2); wg.addColorStop(1, AN.windowBg);
        windowPath(); ctx.fillStyle = wg; ctx.fill();
        if (entry !== 'oral') drawTissue(s, AN, entry, cfg); else drawHeadTissue(s, AN);
        // v5.1: the idle hole is drawn faint behind the active one (they overlap), so what was done to it stays visible
        other = (cfg.dual && passive && entry !== 'oral') ? (entry === 'vag' ? 'anal' : 'vag') : '';
        if (other) drawPassiveCanal(passive.state, other);

        const throat = entry === 'oral';
        const iS = throat ? Math.max(1, Math.floor(stations.length * 0.58) - 1) : 0;   // oral: the tube only starts at the back of the mouth
        const bandSt = stations.slice(iS);
        const leftBand = bandSt.map(w => ({ x: w.pos.x - w.n.x * (w.gapB + 1.6), y: w.pos.y - w.n.y * (w.gapB + 1.6) }));
        const rightBand = bandSt.map(w => ({ x: w.pos.x + w.n.x * (w.gapT + 1.6), y: w.pos.y + w.n.y * (w.gapT + 1.6) }));
        ctx.beginPath();
        smoothPath(ctx, rightBand);
        ctx.quadraticCurveTo(CR.x + endT.x * 2.6, CR.y + endT.y * 2.6, leftBand[leftBand.length - 1].x, leftBand[leftBand.length - 1].y);
        smoothPath(ctx, [...leftBand].reverse(), true);
        ctx.closePath();
        ctx.save();
        ctx.shadowColor = 'rgba(255, 100, 170, 0.8)'; ctx.shadowBlur = 6 * scale / 6;
        ctx.fillStyle = AN.band; ctx.fill();
        ctx.restore();
        ctx.strokeStyle = AN.mucosa; ctx.lineWidth = 0.6; ctx.stroke();

        const leftWall = bandSt.map(w => ({ x: w.pos.x - w.n.x * w.gapB, y: w.pos.y - w.n.y * w.gapB }));
        const rightWall = bandSt.map(w => ({ x: w.pos.x + w.n.x * w.gapT, y: w.pos.y + w.n.y * w.gapT }));
        function cavityPath() {
            ctx.beginPath();
            smoothPath(ctx, rightWall);
            ctx.quadraticCurveTo(CR.x, CR.y, leftWall[leftWall.length - 1].x, leftWall[leftWall.length - 1].y);
            smoothPath(ctx, [...leftWall].reverse(), true);
            ctx.closePath();
        }
        cavFn = cavityPath;
        cavityPath();
        if (look.glow) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); smoothPath(ctx, bandSt.map(w => w.pos)); ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,90,170,0.16)'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,170,215,0.22)'; ctx.stroke(); ctx.restore(); }
        ctx.fillStyle = AN.cavity; ctx.fill();

        // throat: the pipe keeps going past the end of the canal (esophagus)
        if (throat) {
            // the throat is ALWAYS drawn all the way down: pharynx -> esophagus keeps going past the
            // end of the mouth canal, with the trachea (cartilage rings) running beside it
            const e0 = { x: send.pos.x + endT.x * 1.2, y: send.pos.y + endT.y * 1.2 };
            const path = [e0, { x: e0.x + endT.x * 5 + 1, y: e0.y + endT.y * 5 + 3 }, { x: e0.x + 3.5, y: e0.y + 14 }, { x: e0.x + 5, y: e0.y + 28 }, { x: e0.x + 5.4, y: e0.y + 44 }];
            const tube = (hw, col) => { ctx.beginPath(); smoothPath(ctx, path); ctx.lineWidth = hw * 2; ctx.strokeStyle = col; ctx.lineCap = 'butt'; ctx.stroke(); };
            // trachea in front (left of the esophagus in this profile)
            const trachea = path.map(p => ({ x: p.x - 6.2, y: p.y - 1 }));
            ctx.beginPath(); smoothPath(ctx, trachea.slice(1)); ctx.lineWidth = 4.2; ctx.strokeStyle = 'rgba(230,200,205,0.35)'; ctx.stroke();
            ctx.lineWidth = 0.4; ctx.strokeStyle = 'rgba(245,225,225,0.7)';
            for (let k = 0; k < 9; k++) { const y = e0.y + 4 + k * 4.4, x = e0.x - 6.2 + Math.min(4, k * 0.5); ctx.beginPath(); ctx.moveTo(x - 2.1, y); ctx.lineTo(x + 2.1, y); ctx.stroke(); }
            tube(send.gapT + 2.2, AN.band); tube(send.gapT + 0.9, AN.cavity);
            ctx.fillStyle = AN.rib;
            for (let k = 0; k < 11; k++) { const t = path[Math.min(path.length - 1, 1 + Math.floor(k / 3))]; const y = e0.y + 3 + k * 4, x = e0.x + 1.2 + Math.min(5, k * 0.5);
                for (const sg of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + sg * (send.gapT + 1.6), y, 0.55, 0.9, 0, 0, Math.PI * 2); ctx.fill(); } }
        }

        // regular cum pool
        if (s.cum.vag > 0.01) {
            let f = Math.min(1, s.cum.vag);
            if (s.hymen.present) f = Math.min(f, 0.12);
            const topY = E.y - (E.y - (CR.y + 1.2)) * f;
            ctx.save(); cavityPath(); ctx.clip();
            ctx.beginPath();
            ctx.moveTo(WIN.x - 24, topY + Math.sin(s.time * 3.1) * 0.4);
            for (let x = -24; x <= 24; x += 2.5) ctx.lineTo(WIN.x + x, topY + Math.sin(s.time * 3.3 + x * 0.7) * 0.42);
            ctx.lineTo(WIN.x + 24, 70); ctx.lineTo(WIN.x - 24, 70); ctx.closePath();
            ctx.fillStyle = KIT_PAL.cum; ctx.fill();
            if (s.cum.vag > 1.0) { cavityPath(); ctx.fillStyle = `rgba(${cumRGB()},${Math.min(0.65, (s.cum.vag - 1) * 0.9)})`; ctx.fill(); }
            ctx.restore();
        }
        // squirt pool: clearer, bluish; fills like cum and overflows out of the entrance
        if (squirtPool > 0.01) {
            const f = Math.min(1, squirtPool);
            const topY = E.y - (E.y - (CR.y + 1.2)) * f;
            ctx.save(); cavityPath(); ctx.clip();
            ctx.beginPath();
            ctx.moveTo(WIN.x - 24, topY + Math.sin(s.time * 3.6) * 0.4);
            for (let x = -24; x <= 24; x += 2.5) ctx.lineTo(WIN.x + x, topY + Math.sin(s.time * 3.8 + x * 0.8) * 0.45);
            ctx.lineTo(WIN.x + 24, 70); ctx.lineTo(WIN.x - 24, 70); ctx.closePath();
            ctx.fillStyle = 'rgba(190, 226, 246, 0.6)'; ctx.fill();
            ctx.restore();
        }

        // womb pouch
        if (!s.boyMode) {
        ctx.save();
        ctx.translate(W.x, W.y);
        const bloat = wombFill <= 3 ? wombFill : 3 + (wombFill - 3) * 0.55;
        const pg = 0;      // the womb itself grows with the pregnancy
        const brx = 6.6 * (1 + 0.16 * bloat + 0.45 * pg), bry = 4.9 * (1 + 0.24 * bloat + 0.5 * pg);
        ctx.beginPath();
        ctx.ellipse(0, 0, brx, bry, 0, 0, Math.PI * 2);
        ctx.fillStyle = PAL.womb;
        ctx.fill();
        ctx.strokeStyle = PAL.skinLine;
        ctx.lineWidth = 0.6;
        ctx.stroke();
        const irx = 4.6 * (1 + 0.15 * bloat + 0.45 * pg), iry = 3.2 * (1 + 0.26 * bloat + 0.5 * pg);
        ctx.beginPath();
        ctx.ellipse(0, -0.2, irx, iry, 0, 0, Math.PI * 2);
        ctx.fillStyle = PAL.wombInterior;
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, -1.3, irx * 0.7, iry * 0.55, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fill();

        const lvl = Math.min(1, wombFill);
        if (lvl > 0.02) {
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(0, -0.2, irx, iry, 0, 0, Math.PI * 2);
            ctx.clip();
            const surf = (iry - 0.2) - 2 * iry * lvl * 0.98;
            const tilt = Math.max(-0.5, Math.min(0.5, s.womb.vx * 0.05));
            ctx.beginPath();
            ctx.moveTo(-irx - 1, surf + tilt * -irx + Math.sin(s.time * 4.1) * 0.3);
            for (let x = -irx; x <= irx; x += 1.4) {
                ctx.lineTo(x, surf + tilt * x + Math.sin(s.time * 4.4 + x * 1.15) * 0.3);
            }
            ctx.lineTo(irx + 1, iry + 1);
            ctx.lineTo(-irx - 1, iry + 1);
            ctx.closePath();
            ctx.fillStyle = KIT_PAL.cum;
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(-irx * 0.25, surf + 0.5, irx * 0.45, 0.35, tilt * 0.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.fill();
            ctx.restore();
        }

        // splash droplets while pumping into the womb
        if (s.cum.spurting > 0 && pierced && s.d > L + 1.5 && wombDrops.length < 70) {
            const tip = s.spinePoint(s.d);
            for (let k = 0; k < 2; k++) {
                wombDrops.push({
                    x: tip.x - W.x + (Math.random() - 0.5) * 1.2,
                    y: tip.y - W.y - 0.5,
                    vx: (Math.random() - 0.5) * 14,
                    vy: -6 - Math.random() * 9,
                });
            }
        }
        for (let i = wombDrops.length - 1; i >= 0; i--) {
            const p = wombDrops[i];
            p.vy += 26 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            const q = (p.x * p.x) / (irx * irx) + (p.y * p.y) / (iry * iry);
            if (q > 1) {
                const nx = p.x / (irx * irx), ny = p.y / (iry * iry);
                const nl = Math.hypot(nx, ny) || 1;
                const dot = (p.vx * nx + p.vy * ny) / nl;
                p.vx -= 1.6 * dot * (nx / nl);
                p.vy -= 1.6 * dot * (ny / nl);
                p.x *= 0.97; p.y *= 0.97;
            }
            const surfY = (iry - 0.2) - 2 * iry * lvl * 0.98;
            if ((p.y > surfY && p.vy > 0) || lvl > 0.97) { wombDrops.splice(i, 1); continue; }
            ctx.beginPath();
            ctx.arc(p.x, p.y, 0.42, 0, Math.PI * 2);
            ctx.fillStyle = KIT_PAL.cum;
            ctx.fill();
        }
        ctx.restore(); // womb transform
        } // boy mode guard

        if (!s.boyMode) {
        // cervix
        if (pierced) {
            const rNeed = Math.max(0.9, s.shaftRadius(s.d - (L + 1.2)) * 0.95);
            ctx.beginPath();
            ctx.arc(CR.x, CR.y, rNeed + 1.6, 0, Math.PI * 2);
            ctx.arc(CR.x, CR.y, Math.max(0.4, rNeed * 0.92), 0, Math.PI * 2, true);
            ctx.fillStyle = PAL.cervix;
            ctx.fill('evenodd');
            ctx.strokeStyle = PAL.cervixLine;
            ctx.lineWidth = 0.5;
            ctx.stroke();
        } else {
            const perp = { x: -endT.y, y: endT.x };
            for (const m of [1, -1]) {
                ctx.beginPath();
                ctx.ellipse(
                    CR.x + m * perp.x * 2.1, CR.y + m * perp.y * 2.1,
                    1.9, 1.25,
                    Math.atan2(perp.y, perp.x) + m * -0.55,
                    0, Math.PI * 2);
                ctx.fillStyle = PAL.cervix;
                ctx.fill();
                ctx.strokeStyle = PAL.cervixLine;
                ctx.lineWidth = 0.45;
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.ellipse(CR.x, CR.y, 0.75, 0.5, Math.atan2(perp.y, perp.x), 0, Math.PI * 2);
            ctx.fillStyle = '#5e1a30';
            ctx.fill();
            if (s.cum.vag > 0.5) {
                ctx.beginPath();
                ctx.ellipse(CR.x, CR.y, 0.6, 0.38, Math.atan2(perp.y, perp.x), 0, Math.PI * 2);
                ctx.fillStyle = KIT_PAL.cum;
                ctx.fill();
            }
        }

        // womb overflowing: dribbles back out of the cervix toward the canal
        if (s.cum.womb > 1.15) {
            const a = Math.min(0.9, (s.cum.womb - 1.15) * 1.4 + 0.35);
            ctx.fillStyle = `rgba(252,250,255,${a})`;
            ctx.beginPath();
            ctx.ellipse(CR.x - endT.x * 2.2, CR.y - endT.y * 2.2 + 0.4, 0.7, 1.5, WIN.rot, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(CR.x - endT.x * 4.4, CR.y - endT.y * 4.4 + 0.9, 0.5, 1.2, WIN.rot, 0, Math.PI * 2);
            ctx.fill();
        }
        } // boy mode guard


        if (entry === 'oral') drawOralExtras(s);

        // Hymen membrane (virgin mode): a thin film across the canal that
        // stretches inward under pressure; torn flaps remain after the break
        if (s.hymen.present || s.hymen.broken) {
            const hw = stations.find(w => w.s >= 2.4) || stations[2];
            const hl = { x: hw.pos.x - hw.n.x * hw.gapB, y: hw.pos.y - hw.n.y * hw.gapB };
            const hr = { x: hw.pos.x + hw.n.x * hw.gapT, y: hw.pos.y + hw.n.y * hw.gapT };
            if (s.hymen.present) {
                // thins and whitens with tension as it overstretches
                const hyRange = Math.max(0.5, s.MAX_NORMAL * 0.25 - 2.4);
                const press = Math.min(1, s.hymen.stretch / hyRange);
                const bulge = 0.6 + s.hymen.stretch;
                const thick = Math.max(0.35, 0.9 - 0.5 * press);
                const bx = hw.tan.x * bulge, by = hw.tan.y * bulge;
                ctx.beginPath();
                ctx.moveTo(hl.x, hl.y);
                ctx.quadraticCurveTo(hw.pos.x + bx, hw.pos.y + by, hr.x, hr.y);
                ctx.quadraticCurveTo(hw.pos.x + bx + hw.tan.x * thick, hw.pos.y + by + hw.tan.y * thick, hl.x, hl.y);
                ctx.closePath();
                ctx.fillStyle = `rgba(252, ${Math.round(216 + 24 * press)}, ${Math.round(226 + 16 * press)}, ${0.92 - 0.3 * press})`;
                ctx.fill();
                ctx.strokeStyle = AN.mucosa;
                ctx.lineWidth = Math.max(0.2, 0.35 - 0.12 * press);
                ctx.stroke();
            } else {
                ctx.fillStyle = 'rgba(250, 216, 226, 0.85)';
                for (const p of [hl, hr]) {
                    ctx.beginPath();
                    ctx.ellipse(p.x + hw.tan.x * 0.5, p.y + hw.tan.y * 0.5, 0.5, 1.0, Math.atan2(hw.tan.y, hw.tan.x), 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
        // Blood tinge after a hymen break (fades over ~80s)
        if (s.blood > 0.02) {
            ctx.save();
            cavityPath();
            ctx.clip();
            const bp = stations.find(w => w.s >= 3) || stations[3];
            ctx.beginPath();
            ctx.arc(bp.pos.x, bp.pos.y, 7, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(178, 28, 52, ${0.35 * s.blood})`;
            ctx.fill();
            ctx.restore();
        }


        drawContractions(s);
        ctx.restore(); // end window clip
        ctx.restore(); // end body clip
        } // xray
        drawBulge(s, cfg, dt);
        if (stomachOn) drawGut(s, T, gutShown, colonShown, cfg, dt);
        else if (xray && SC.stomach && other === 'anal' && look.stomach !== false && (passive.state.cum.gut || 0) > 0.02) drawGut(passive.state, T, passive.state.cum.gut, 0, cfg, dt, 0.4);
        // cum that landed on the skin (runs down) and spank prints (fade out)
        ctx.save(); SC.body(ctx, belly); ctx.clip();
        for (const q of splats) {
            q.r = Math.min(q.rmax, q.r + dt * 1.6); q.y += q.vy * dt * (q.drip > 0.2 ? 1 : 0.2); q.drip = Math.min(2.4, q.drip + dt * 0.18);
            ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r, q.r * (1 + Math.min(1.6, q.drip)), 0, 0, Math.PI * 2);
            ctx.fillStyle = q.clear ? `rgba(214,236,248,${q.a})` : `rgba(252,250,255,${q.a})`; ctx.fill();
        }
        for (let i = marks.length - 1; i >= 0; i--) {
            const m = marks[i]; m.t += dt;
            const a = Math.max(0, 0.55 * Math.min(1.6, m.force || 1) - m.t * 0.08); if (a <= 0) { marks.splice(i, 1); continue; }
            ctx.fillStyle = `rgba(225,60,80,${a})`;
            ctx.beginPath(); ctx.ellipse(m.x, m.y, 3.2, 3.8, 0.3, 0, Math.PI * 2); ctx.fill();
            for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(m.x - 3 + k * 2, m.y - 5.2 - (k === 1 || k === 2 ? 0.8 : 0), 0.8, 1.9, (k - 1.5) * 0.12, 0, Math.PI * 2); ctx.fill(); }
        }
        ctx.restore();
        ctx.restore(); // end body/jiggle layer

        // receiver's own cock (male / futa) hangs outside the body
        if (ownGeom) { const rst = COCK_TYPES[cfg.recvCockType]; ownGeom.style = rst; const tOwn = { ...T, ...rT, ...(rst && rst.shaft ? { shaft: rst.shaft, shaftLine: rst.shaftLine, glans: rst.glans, glansLine: rst.glansLine } : {}) }; drawOwnCock(ctx, tOwn, ownGeom, s.time, rcvSpurt); if (handFade > 0) drawHand(ownGeom, ownAxis()); }

        // ==================== giver device (no jiggle) ====================
        if (xray) {
            T.skinGiver = cfg.giverSkin?.skin || T.skin; T.skinGiverLine = cfg.giverSkin?.skinLine || T.skinLine;
            if (look.fluidPhys !== false) canalFluidFrame(ctx, s, cfg, dt);
            drawDevice(ctx, s, cfg, T);

            // rugae ribs wrapping the tube (over the device, inside the window)
            ctx.save();
            ctx.save(); ctx.translate(jx, jy); windowPath(); ctx.restore();
            ctx.clip();
            const ribSpacing = stations[1].s - stations[0].s;
            if (entry !== 'oral') {
                for (let i = 1; i < stations.length - 1; i++) {
                    const w = stations[i];
                    for (const m of [1, -1]) {
                        const gap = m === 1 ? w.gapT : w.gapB;
                        ctx.beginPath();
                        ctx.ellipse(w.pos.x + m * w.n.x * (gap + 0.85) + jx, w.pos.y + m * w.n.y * (gap + 0.85) + jy,
                            0.62, ribSpacing * 0.34, Math.atan2(w.tan.y, w.tan.x) + Math.PI / 2 + m * 0.35, 0, Math.PI * 2);
                        ctx.fillStyle = AN.rib; ctx.fill();
                    }
                }
            }
            // prostate over the device so it stays readable while ground
            if (entry === 'anal' && cfg.recvHasCock) { ctx.translate(jx, jy); drawProstate(s); }
            ctx.restore();

            // wash over the submerged part
            const washes = [];
            if (s.cum.vag > 0.05) washes.push([`rgba(${cumRGB()},${0.5 + 0.3 * Math.min(1, s.cum.vag)})`, Math.min(1, s.cum.vag)]);
            if (squirtPool > 0.05) washes.push(['rgba(190,226,246,0.42)', Math.min(1, squirtPool)]);
            if (pissPool > 0.05) washes.push(['rgba(236,205,70,0.42)', Math.min(1, pissPool)]);
            for (const [col, lvl] of washes) {
                let f = lvl; if (s.hymen.present) f = Math.min(f, 0.12);
                const topY = E.y - (E.y - (CR.y + 1.2)) * f;
                if (!cavFn) continue;
                ctx.save(); ctx.translate(jx, jy); cavFn(); ctx.clip();
                ctx.beginPath();
                ctx.moveTo(WIN.x - 24, topY + Math.sin(s.time * 3.1) * 0.4);
                for (let x = -24; x <= 24; x += 2.5) ctx.lineTo(WIN.x + x, topY + Math.sin(s.time * 3.3 + x * 0.7) * 0.42);
                ctx.lineTo(WIN.x + 24, 70); ctx.lineTo(WIN.x - 24, 70); ctx.closePath();
                ctx.fillStyle = col; ctx.fill(); ctx.restore();
            }
            // sim cum particles (giver finishing inside)
            for (const p of s.cum.particles) {
                if (p.boy) continue;
                const pos = s.spinePoint(p.a);
                ctx.beginPath(); ctx.arc(pos.x, pos.y, p.r, 0, Math.PI * 2); ctx.fillStyle = KIT_PAL.cum; ctx.fill();
            }
        }

        // ==================== entrance overlay ====================
        if (other) { const s2 = passive.state, pj = { x: s2.jig.x * 0.12, y: s2.jig.y * 0.12 }; if (other === 'anal') drawSphincter(ctx, s2, T, pj); else drawLabia(s2, pj); }
        if (entry === 'anal') drawSphincter(ctx, s, T, { x: jx, y: jy });
        else if (entry === 'oral') drawLips(s, { x: jx, y: jy });
        else drawLabia(s, { x: jx, y: jy });

        if (s.blood > 0.05) {
            ctx.fillStyle = `rgba(178, 28, 52, ${0.5 * s.blood})`;
            ctx.beginPath(); ctx.ellipse(E.x + 0.8, E.y + 2.2, 0.5, 1.4, 0, 0, Math.PI * 2); ctx.fill();
        }

        // ==================== leaking ====================
        // Volume leaving through the entrance is s.cum.flow (per second); thick fluid (s.cum.visc)
        // hangs in strands and flows slowly, thin fluid runs in quick drops. A plug stops it.
        const totalLoads = s.cum.vagCount + s.cum.wombCount;
        const gushCum = s.cum.leak * (1 + 0.7 * Math.max(0, totalLoads - 1));
        const gushSq = squirtPool > 0.9 ? (squirtPool - 0.6) * 1.6 : 0;
        const pushing = (s.cum.gush || 0) > 0.05;
        const gush = Math.max(gushCum, gushSq, pushing ? 1.2 : 0);
        const lp = leakDropParams(s.cum.visc || 1);
        const lk = look.leak || { show: true, strands: true, puddles: true };
        const flowNow = lk.show === false ? 0 : Math.max(s.cum.flow || 0, 0);
        if ((gush > 0.05 || flowNow > 0.002) && lk.show !== false) {
            mess = Math.max(mess, Math.min(1.3, 0.2 + 0.3 * Math.max(0, totalLoads - 1) + (gushSq > 0 ? 0.35 : 0)));
            const dripRate = (gush > 0.05 ? (1.5 + 7 * gush) * lp.rateMul : 0) + flowNow * 40 * lp.rateMul;
            leakAcc += dt * dripRate;
            while (leakAcc > 1) {
                leakAcc -= 1;
                const sq = gushSq > gushCum && !pushing;
                const st2 = !sq && lk.strands !== false && lp.strand && Math.random() < 0.6;
                leakDrops.push({ x: E.x + (Math.random() - 0.5) * 4, y: E.y + 0.8, ox: E.x + (Math.random() - 0.5) * 2, oy: E.y + 1.2, vy: lp.vy * (0.6 + Math.random() * 0.8), sq, strand: st2, maxLen: lp.strandLen * (1.5 + Math.random() * 2), size: lp.size, snapped: false, clear: !!s.cum.clear });
                mess = Math.min(1.3, mess + 0.012);
            }
        }
        // precum / fluid hanging from the giver's tip while the cock is outside
        if ((s.precum || 0) > 0.05 && cfg?.device === 'cock' && s.d < 1.2 && s.spine.length && lk.show !== false) {
            const tipP = s.spine[0].pos;
            leakAcc += 0;
            if (Math.random() < dt * (1 + 6 * s.precum)) leakDrops.push({ x: tipP.x, y: tipP.y + 0.6, ox: tipP.x, oy: tipP.y + 0.8, vy: 1.5 + Math.random() * 2, sq: false, strand: (s.precumVisc || 1) > 0.8 && lk.strands !== false, maxLen: 3 + Math.random() * 3, size: 0.45, snapped: false, clear: true, tipFed: true });
            if (s.precum > 0.2) { ctx.fillStyle = 'rgba(214,236,248,0.7)'; ctx.beginPath(); ctx.arc(tipP.x, tipP.y + 0.3, 0.5 + s.precum * 0.45, 0, Math.PI * 2); ctx.fill(); }
        }
        for (let i = leakDrops.length - 1; i >= 0; i--) {
            const p = leakDrops[i];
            p.vy += 18 * dt; p.y += p.vy * dt;
            if (p.y > SC.floor + 4) {
                if (lk.puddles !== false) fx._puddle({ x: p.x, kind: p.sq ? 'squirt' : 'cum', clear: p.clear });
                leakDrops.splice(i, 1); continue;
            }
            const col = p.sq ? KIT_PAL.squirt : p.clear ? 'rgba(214,236,248,0.65)' : PAL.cum;
            if (p.strand && !p.snapped) {
                const len = Math.hypot(p.x - p.ox, p.y - p.oy);
                if (len > p.maxLen) p.snapped = true;
                else {
                    ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.25, 0.55 - len * 0.02) * (p.size / 0.6); ctx.lineCap = 'round';
                    ctx.beginPath(); ctx.moveTo(p.ox, p.oy); ctx.quadraticCurveTo(p.ox + (p.x - p.ox) * 0.2, p.oy + (p.y - p.oy) * 0.6, p.x, p.y); ctx.stroke();
                }
            }
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.45 * (p.size / 0.6), 1.1 * (p.size / 0.6), 0, 0, Math.PI * 2); ctx.fill();
        }
        if (mess > 0.05) {
            const a = Math.min(0.8, 0.3 + mess * 0.4);
            ctx.strokeStyle = squirtPool > 0.3 && s.cum.vag < 0.3 ? `rgba(196,228,248,${a})` : s.cum.clear ? `rgba(214,236,248,${a * 0.8})` : `rgba(252,250,255,${a})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(E.x + 0.4, E.y + 1.8);
            ctx.quadraticCurveTo(E.x + 0.9, E.y + 5, E.x + 1.2, E.y + 3 + Math.min(1, mess) * 9);
            ctx.stroke();
        }
        if (s.cum.leak > 0.15 || (s.cum.flow || 0) > 0.004) {
            ctx.fillStyle = `rgba(252,250,255,${Math.min(0.9, Math.max(s.cum.leak, 0.25) + 0.2)})`;
            ctx.beginPath(); ctx.ellipse(E.x - 1.2, E.y + 1.6, 1.4 + Math.min(1.4, (s.cum.visc || 1) * 0.3), 0.9, -0.4, 0, Math.PI * 2); ctx.fill();
        }
        if (look.leak?.plugged && entry === 'anal' || look.leak?.plugged && entry === 'vag') {   // plug base visible at the entrance
            ctx.fillStyle = '#c24a86'; ctx.strokeStyle = '#7a2a56'; ctx.lineWidth = 0.4;
            ctx.beginPath(); ctx.ellipse(E.x + out.x * 1.2, E.y + out.y * 1.2, 1.8, 1.3, Math.atan2(out.y, out.x), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }

        ctx.restore();   // end rider shift

        // MDRG: draw touch system overlay (hands / tongue) on top of body
        if (_touchSystem && _touchSystem.isActive()) {
            ctx.save(); ctx.translate(curS.x, curS.y);   // v4.9: zones are in body space, so the hand moves with a rider
            _touchSystem.step(dt);
            _touchSystem.draw(ctx, { skin: T.skin, line: T.skinLine });
            ctx.restore();
        }

        fx.draw(ctx);
        paintOverlay(ctx, canvas.width, canvas.height, now / 1000);
    }

    // ---- orgasm triggers (called from index.js) ----
    function orgasm(who, kind, cfg, opts) {
        const s = lastS; if (!s) return;
        if (look.hearts && (kind === 'cum' || kind === 'squirt')) fx.heartBurst((SC.vulva?.x ?? 50) + curS.x, (SC.vulva?.y ?? 40) + curS.y - 4);
        if (kind === 'piss') return pee(who, cfg, s);
        if (who === 'receiver') {
            if (kind === 'cum' && ownGeom) {
                rcvSpurt = 2.1;
                const g = ownGeom, t0 = g.tip || { x: g.base.x + g.dir.x * g.len, y: g.base.y + g.dir.y * g.len }, t = { x: t0.x + curS.x, y: t0.y + curS.y };
                const d = { x: g.dir.x * 0.55, y: g.dir.y * 0.25 - 0.8 };
                const dl = Math.hypot(d.x, d.y); d.x /= dl; d.y /= dl;
                const m = opts?.mods || {}, vol = m.amount ?? 1;
                fx.fire('cum', t, d, 0.9, 2.0 * Math.max(0.5, Math.min(2.2, 0.55 + 0.45 * vol)), 0.22, { vol, visc: m.visc ?? 1, clear: !!m.clear, zone: null });
            } else if (kind === 'squirt' && (cfg?.entry === 'vag' || SC.vulva)) {
                const v0 = cfg?.entry === 'vag' ? s.entrance : SC.vulva, v = { x: v0.x + curS.x, y: v0.y + curS.y };
                const dir = cfg?.entry === 'vag' ? { x: s.entranceTan.x * 0.7, y: s.entranceTan.y * 0.7 + 0.45 } : SC.vulva.dir;
                const dl = Math.hypot(dir.x, dir.y) || 1;
                fx.fire('squirt', { x: v.x, y: v.y }, { x: dir.x / dl, y: dir.y / dl }, 1.05, 2.4, 0.2);
                if (cfg?.entry === 'vag') squirtPool = Math.min(1.25, squirtPool + 0.95);
            }
        } else if (who === 'giver') {
            if (kind === 'cum' && cfg?.xray && opts?.outside && s.spine.length > 8) {
                // finishing outside a hole: the jet follows the shaft and lands on whatever it points at
                const tip = s.spine[0].pos, q = s.spine[Math.min(8, s.spine.length - 1)].pos;
                let dx = tip.x - q.x, dy = tip.y - q.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
                const m = opts.mods || {}, zone = opts.zone && opts.zone !== 'auto' ? opts.zone : null;
                const an = zone ? zoneAnchor(cfg?.view || sceneKey, zone, SC) : null;
                if (an) { let ax = an.x - tip.x, ay = an.y - tip.y - Math.hypot(an.x - tip.x, an.y - tip.y) * 0.18; const al = Math.hypot(ax, ay) || 1; dx = ax / al; dy = ay / al; }
                const vol = m.amount ?? 1;
                fx.fire('cum', { x: tip.x + curS.x, y: tip.y + curS.y }, { x: dx, y: dy }, 1.1, 2.2 * Math.max(0.5, Math.min(2.2, 0.55 + 0.45 * vol)), 0.16, { vol, visc: m.visc ?? 1, clear: !!m.clear, zone: an ? zone : null });
            }
            if (kind === 'squirt' && cfg?.device === 'strapon' && s.spine.length) {
                const b = s.spine[s.spine.length - 1].pos;
                fx.fire('squirt', { x: b.x - s.entranceTan.x * -9, y: b.y + 6 }, { x: s.entranceTan.x * 0.3, y: 0.95 }, 0.8, 2.2, 0.25);
            }
        }
    }

    // ---- piss: stream from the cock tip / urethra; inside a canal it fills it with yellow ----
    function pee(who, cfg, s) {
        if (who === 'giver') {
            if (cfg?.xray && cfg.device === 'cock' && s.spine.length > 8) {
                if (s.d > 1.2) { pissPool = Math.min(1.25, pissPool + 0.9); return; }
                const tip = s.spine[0].pos, q = s.spine[Math.min(8, s.spine.length - 1)].pos;
                let dx = tip.x - q.x, dy = tip.y - q.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
                fx.fire('piss', { x: tip.x + curS.x, y: tip.y + curS.y }, { x: dx, y: dy - 0.12 }, 1, 3.6, 0.05);
            } else if (cfg?.giverHasPussy && (SC.vulva)) { /* giver pussy is off-screen in this view */ }
        } else {
            if (ownGeom && cfg?.recvHasCock) {
                const g = ownGeom, t0 = g.tip || { x: g.base.x + g.dir.x * g.len, y: g.base.y + g.dir.y * g.len };
                fx.fire('piss', { x: t0.x + curS.x, y: t0.y + curS.y }, { x: g.dir.x * 0.8, y: g.dir.y * 0.5 - 0.35 }, 1, 3.6, 0.05);
            } else if (cfg?.recvHasPussy && SC.vulva) {
                const v = cfg.entry === 'vag' ? s.entrance : SC.vulva;
                const dir = cfg.entry === 'vag' ? { x: s.entranceTan.x * 0.55, y: s.entranceTan.y * 0.55 + 0.7 } : SC.vulva.dir;
                const dl = Math.hypot(dir.x, dir.y) || 1;
                fx.fire('piss', { x: v.x + curS.x, y: v.y + curS.y }, { x: dir.x / dl, y: dir.y / dl }, 0.8, 3.6, 0.06);
            }
        }
    }
    // v5.1: auto-spanks land on the cheek (SC.spank), not on the crack or inside the X-ray window; a miss retries closer in
    function autoSpank(force = 1) {
        const c = SC.spank || SC.butt || { x: WIN.x, y: WIN.y };
        for (let k = 0; k < 4; k++) { const r = 3.5 * (1 - k / 4); if (spank({ x: c.x + curS.x + (Math.random() - 0.5) * r, y: c.y + curS.y + (Math.random() - 0.5) * r }, force)) return true; }
        return false;
    }
    function hearts() { fx.heartBurst((SC.butt?.x ?? 40) + curS.x, (SC.butt?.y ?? 30) + curS.y - 6, 18); }
    function resetFx() { resetCanalFluid(canalFluid); fx.reset(); splats.length = 0; marks.length = 0; squirtPool = 0; pissPool = 0; sperm.length = 0; rcvSpurt = 0; leakDrops.length = 0; mess = 0; }
    function setTouchSystem(ts) { _touchSystem = ts; }
    function bodyShift() { return { x: curS.x, y: curS.y }; }
    function bulgeLevel() { return bulgeK; }   // v4.9: rider offset, so touch zones can be hit-tested in body space
    function setBodyPhysics(bp) { _bodyPhys = bp; }
    function destroy() { ro.disconnect(); }
    function setSkin(her, him, giverBody, recvHim) {
        if (recvHim) rT = { shaft: recvHim.shaft, shaftLine: recvHim.shaftLine, glans: recvHim.glans, glansLine: recvHim.glansLine };
        T.skin = her.skin; T.skinLine = her.skinLine;
        T.crease = hexA(her.skinLine, 0.5);
        T.shaft = him.shaft; T.shaftLine = him.shaftLine; T.glans = him.glans; T.glansLine = him.glansLine;
        T.skinRing = mixHex(her.skin, her.skinLine, 0.28);
    }
    function hexA(h, a) {
        const n = parseInt(h.slice(1), 16);
        return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
    }
    function shadeC(hex, amt) {
        const n = parseInt(hex.slice(1), 16); const c = v => Math.max(0, Math.min(255, v + amt));
        return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
    }
    function mixHex(a, b, t) {
        const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
        const m = (x, y) => Math.round(x + (y - x) * t);
        return `rgb(${m(pa >> 16, pb >> 16)},${m((pa >> 8) & 255, (pb >> 8) & 255)},${m(pa & 255, pb & 255)})`;
    }
    return { render, screenToScene, resize, destroy, setSkin, setLook, autoSpank, hearts, orgasm, resetFx, setLateral, setAim, spank, clean, setPhal, takeSkinHits, takeSkinZones, pointerDown, pointerMove, pointerUp, setTouchSystem, setBodyPhysics, bodyShift, bulgeLevel };
}
