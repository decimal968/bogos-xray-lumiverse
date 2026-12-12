// Scenery and cosmetics (v4.6): every location, prop, toggle, enchantment and race that can be switched on
// gets something to look at on the canvas, so nothing is "on" without showing.
//
//   backdrops   13 locations painted behind the scene (screen space, animated unless reduce-motion is on)
//   on the body oil sheen, ice cube, feather, bullet vibe, love bites (scene units, they move with the body)
//   backdrop+   mirror, candles (painted with the backdrop), rising music notes (painted over the scene)
//   cast cards  everything else that is not in the pelvis camera (blindfold, collar, cuffs, silk ties, races,
//               enchantments, talk / mood toggles) as small icon cards in the corner
//
// Pure drawing and data: no DOM, no SillyTavern. buildItems / locationFor are checked in test-extras.mjs.

import { PROPS, ENCHANTS, RACES } from './fun.js';
import { TOGGLES, PLACES, PLACE_LABELS } from './spice.js';

const TAU = Math.PI * 2;
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------------------------------------
// which location is shown
// ---------------------------------------------------------------------------------------------
const AMBIENCE_TO_LOCATION = { candle: 'candle', rain: 'rain', spring: 'springs', beach: 'beach', library: 'library', neon: 'neon', cabin: 'cabin' };

/** The backdrop id for these settings: the Spice tab place wins, otherwise the Fun tab setting. '' = none. */
export function locationFor(s) {
    const p = s?.spice?.place;
    if (p && Object.hasOwn(PLACES, p)) return p;
    return AMBIENCE_TO_LOCATION[s?.ambience] || '';
}

// ---------------------------------------------------------------------------------------------
// what is on, and how each thing is shown
// ---------------------------------------------------------------------------------------------
// ids that are drawn in the scene itself (backdrop, on the body, floating) and so get no card
const SCENE_IDS = new Set(['ice', 'oil', 'feather', 'bullet', 'mirror', 'marks', 'candle', 'music']);
const PAINTED_ICON = new Set(['blindfold', 'blind', 'collar', 'cuffs', 'ties']);       // cards with a drawn icon instead of an emoji

/**
 * Everything switched on, as { sceneIds: Set, cards: [...], motes: [{glyph,color}], enchant }.
 * A card is { key, kind, id, icon, label, tag? }; `tag` is G / R for the giver / receiver race card.
 */
export function buildItems(s) {
    const props = Array.isArray(s?.propsOn) ? s.propsOn : [], ench = Array.isArray(s?.enchOn) ? s.enchOn : [], tog = Array.isArray(s?.spice?.on) ? s.spice.on : [];
    const sceneIds = new Set(), cards = [], seen = new Set();
    const add = (key, kind, id, icon, label, tag) => { if (seen.has(key)) return; seen.add(key); cards.push({ key, kind, id, icon, label, ...(tag ? { tag } : {}) }); };
    for (const p of PROPS) if (props.includes(p.id)) { if (SCENE_IDS.has(p.id)) sceneIds.add(p.id); else add(p.id, 'prop', p.id, p.icon, p.label); }
    for (const t of TOGGLES) if (tog.includes(t.id)) {
        if (SCENE_IDS.has(t.id)) sceneIds.add(t.id);
        else add(t.id === 'blind' ? 'blindfold' : t.id, 'toggle', t.id, t.icon, t.label);      // the blindfold prop and the blindfold toggle are one card
    }
    const motes = [];
    for (const e of ENCHANTS) if (ench.includes(e.id)) { add('e:' + e.id, 'ench', e.id, e.icon, e.label); motes.push({ id: e.id, color: e.glow }); }
    if (s?.giverRace && s.giverRace !== 'human' && RACES[s.giverRace]) add('rg:' + s.giverRace, 'race', s.giverRace, '', RACES[s.giverRace].label, 'G');
    if (s?.recvRace && s.recvRace !== 'human' && RACES[s.recvRace]) add('rr:' + s.recvRace, 'race', s.recvRace, '', RACES[s.recvRace].label, 'R');
    return { sceneIds, cards, motes };
}

/** Every id that can be switched on in the UI, and whether it has a visual (used by the tests). */
export function visualCoverage() {
    const rows = [];
    for (const p of PROPS) rows.push(['prop', p.id, SCENE_IDS.has(p.id) || PAINTED_ICON.has(p.id) || !!p.icon]);
    for (const t of TOGGLES) rows.push(['toggle', t.id, SCENE_IDS.has(t.id) || PAINTED_ICON.has(t.id) || !!t.icon]);
    for (const e of ENCHANTS) rows.push(['ench', e.id, !!e.icon && !!MOTE_GLYPH[e.id]]);
    for (const k of Object.keys(RACES)) if (k !== 'human') rows.push(['race', k, typeof RACE_GLYPH[k] === 'function']);
    for (const k of Object.keys(PLACES)) rows.push(['place', k, typeof LOCATIONS[k]?.paint === 'function']);
    for (const k of Object.values(AMBIENCE_TO_LOCATION)) rows.push(['ambience', k, typeof LOCATIONS[k]?.paint === 'function']);
    return rows;
}

// ---------------------------------------------------------------------------------------------
// live state (read by the renderers every frame, written by index.js a few times a second)
// ---------------------------------------------------------------------------------------------
const ST = { oil: 1.4, location: '', sceneIds: new Set(), cards: [], motes: [], motion: true, backdrop: true, props: true, cardsOn: true, key: '' };

/** Push the current settings in. Cheap: does nothing when nothing changed. opts: { motion, backdrop, props, cards } */
export function setScenery(s, opts = {}) {
    const it = buildItems(s), loc = locationFor(s);
    const o = { oil: clamp(Number(opts.oil) || 1.4, 0.3, 2.5), motion: opts.motion !== false, backdrop: opts.backdrop !== false, props: opts.props !== false, cards: opts.cards !== false };
    const key = JSON.stringify([o.oil, loc, [...it.sceneIds], it.cards.map(c => c.key), it.motes.map(m => m.id), o]);
    if (key === ST.key) return false;
    Object.assign(ST, { oil: o.oil, location: loc, sceneIds: it.sceneIds, cards: it.cards, motes: it.motes, motion: o.motion, backdrop: o.backdrop, props: o.props, cardsOn: o.cards, key });
    return true;
}
export const hasBackdrop = () => ST.backdrop && !!ST.location;
/** Mirror / candles are painted with the backdrop pass, so the scene wall must let them show even with no location. */
export const hasDecorLayer = () => ST.props && (ST.sceneIds.has('mirror') || ST.sceneIds.has('candle'));
export const sceneryState = () => ({ location: ST.location, sceneIds: [...ST.sceneIds], cards: ST.cards.map(c => c.key), motion: ST.motion });
const on = id => ST.props && ST.sceneIds.has(id);
const T = t => (ST.motion ? t : 0);

/** The translucent veil scenes.js lays over the backdrop (keeps the body readable). '' when there is no backdrop. */
export function veilColor() { return hasBackdrop() ? LOCATIONS[ST.location].veil : ''; }
/** Bed / floor colours for the location, or the fallback when there is none. */
export function floorColors(fallback) { return hasBackdrop() ? { ...fallback, ...LOCATIONS[ST.location].floor } : fallback; }

// ---------------------------------------------------------------------------------------------
// painting helpers
// ---------------------------------------------------------------------------------------------
function vgrad(ctx, W, H, stops, y0 = 0, y1 = H) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    for (const [o, c] of stops) g.addColorStop(o, c);
    ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0);
}
function glow(ctx, x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function stars(ctx, W, H, t, n, yMax = 0.6, seed = 0) {
    for (let i = 0; i < n; i++) {
        const x = hash(i + seed) * W, y = hash(i * 3.1 + seed + 7) * H * yMax, tw = 0.5 + 0.5 * Math.sin(t * (0.8 + hash(i + 40) * 1.6) + i * 2.3);
        ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * tw})`; ctx.fillRect(x, y, 1 + hash(i + 9) * 1.4, 1 + hash(i + 9) * 1.4);
    }
}
function skyline(ctx, W, baseY, hMax, color, t, lit = 0.35, seed = 0) {
    let x = -10, i = 0;
    while (x < W + 10) {
        const w = 22 + hash(i + seed) * 34, h = hMax * (0.35 + hash(i + seed + 5) * 0.65);
        ctx.fillStyle = color; ctx.fillRect(x, baseY - h, w, h + 4);
        for (let wy = baseY - h + 6; wy < baseY - 5; wy += 9) for (let wx = x + 4; wx < x + w - 5; wx += 8) {
            if (hash(wx * 0.37 + wy * 0.91 + seed) < lit) { const tw = 0.7 + 0.3 * Math.sin(t * 1.3 + wx + wy); ctx.fillStyle = `rgba(255,${210 + (wx % 3) * 14},130,${0.55 * tw})`; ctx.fillRect(wx, wy, 3.5, 4.5); }
        }
        x += w + 2 + hash(i + 11) * 4; i++;
    }
}
function flame(ctx, x, y, s, t, seed) {
    const f = 0.8 + 0.2 * Math.sin(t * 9 + seed * 5) + 0.1 * Math.sin(t * 17 + seed);
    glow(ctx, x, y - s * 0.6, s * 5, '255,170,80', 0.45 * f);
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.moveTo(x, y - s * 1.9 * f); ctx.quadraticCurveTo(x + s * 0.85, y - s * 0.6, x, y + s * 0.2); ctx.quadraticCurveTo(x - s * 0.85, y - s * 0.6, x, y - s * 1.9 * f); ctx.fill();
    ctx.fillStyle = '#fff3c0'; ctx.beginPath(); ctx.ellipse(x, y - s * 0.45, s * 0.28, s * 0.62, 0, 0, TAU); ctx.fill();
}
function rainOn(ctx, W, H, t, n, color, speed = 520) {
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    for (let i = 0; i < n; i++) {
        const x = hash(i * 1.7) * W, y = ((hash(i * 2.3) * H + t * speed * (0.7 + hash(i) * 0.6)) % (H + 40)) - 20;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2.5, y + 14); ctx.stroke();
    }
}
function steam(ctx, W, H, t, baseY, n = 9) {
    for (let i = 0; i < n; i++) {
        const k = (t * 0.07 + hash(i) * 1.5) % 1, x = hash(i + 3) * W + Math.sin(t * 0.6 + i) * 16, y = baseY - k * H * 0.55, r = 26 + k * 50;
        glow(ctx, x, y, r, '235,245,255', 0.16 * (1 - k));
    }
}
function wood(ctx, W, H, c1, c2, lineC, plankW = 38) {
    vgrad(ctx, W, H, [[0, c1], [1, c2]]);
    ctx.strokeStyle = lineC; ctx.lineWidth = 1.2;
    for (let x = 0; x < W; x += plankW) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    ctx.strokeStyle = lineC.replace(/[\d.]+\)$/, '0.4)'); ctx.lineWidth = 0.8;
    for (let i = 0; i < 26; i++) { const x = hash(i) * W, y = hash(i + 50) * H; ctx.beginPath(); ctx.ellipse(x, y, 3 + hash(i + 3) * 4, 1.5, 0, 0, TAU); ctx.stroke(); }
}
function windowFrame(ctx, x, y, w, h, color, lw = 3) {
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.strokeRect(x, y, w, h);
    ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.moveTo(x, y + h * 0.5); ctx.lineTo(x + w, y + h * 0.5); ctx.stroke();
}

// ---------------------------------------------------------------------------------------------
// the 13 backdrops. paint(ctx, W, H, t) fills the whole canvas. veil = what scenes.js lays over it, floor = bed / floor colours.
// ---------------------------------------------------------------------------------------------
export const LOCATIONS = {
    candle: {
        label: 'Candlelit bedroom', veil: 'rgba(30,8,4,0.28)',
        floor: { bed1: '#6a2c26', bed2: '#2e1210', bedLine: 'rgba(255,190,120,0.4)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#3a1a14'], [1, '#150806']]);
            ctx.strokeStyle = 'rgba(255,170,110,0.07)'; ctx.lineWidth = 8; for (let x = 20; x < W; x += 46) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
            ctx.fillStyle = '#2a120d'; ctx.fillRect(0, H * 0.72, W, H * 0.04);
            for (const [i, fx] of [0.12, 0.2, 0.84, 0.92].entries()) {
                const x = W * fx, h = 26 + (i % 2) * 14, y = H * 0.72;
                ctx.fillStyle = '#f1e2c6'; ctx.fillRect(x - 4, y - h, 8, h); flame(ctx, x, y - h - 2, 5, t, i);
            }
        },
    },
    rain: {
        label: 'Rainy night', veil: 'rgba(6,12,28,0.3)',
        floor: { bed1: '#2a3a5c', bed2: '#10192e', bedLine: 'rgba(150,190,255,0.35)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#0d1830'], [1, '#050a16']]);
            for (let i = 0; i < 22; i++) glow(ctx, hash(i) * W, H * (0.3 + hash(i + 9) * 0.4), 18 + hash(i + 4) * 30, i % 3 ? '255,200,120' : '120,170,255', 0.16);   // blurred city lights
            rainOn(ctx, W, H, t, 70, 'rgba(160,200,255,0.35)');
            ctx.fillStyle = 'rgba(150,190,255,0.5)';
            for (let i = 0; i < 12; i++) { const x = hash(i * 7) * W, y = ((hash(i * 5) * H + T(t) * 24 * (0.5 + hash(i))) % H); ctx.beginPath(); ctx.ellipse(x, y, 1.6, 3.4, 0, 0, TAU); ctx.fill(); }
            windowFrame(ctx, W * 0.04, H * 0.04, W * 0.92, H * 0.7, 'rgba(8,14,30,0.9)', 7);
        },
    },
    springs: {
        label: 'Hot spring', veil: 'rgba(4,20,24,0.25)',
        floor: { bed1: '#2f8f9a', bed2: '#14515e', bedLine: 'rgba(200,255,250,0.4)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#07142e'], [0.6, '#143a52'], [1, '#0e4a52']]);
            stars(ctx, W, H, T(t), 70, 0.5, 3);
            ctx.fillStyle = '#0a1c22'; ctx.beginPath(); ctx.moveTo(0, H * 0.7);
            for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H * 0.66 - hash(x * 0.1) * 26); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
            steam(ctx, W, H, T(t), H * 0.8);
        },
    },
    beach: {
        label: 'Beach at dusk', veil: 'rgba(40,8,30,0.2)',
        floor: { bed1: '#d8b48a', bed2: '#a67f58', bedLine: 'rgba(255,230,190,0.45)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H * 0.62, [[0, '#3a1a5a'], [0.55, '#c8486a'], [1, '#ffa05a']]);
            glow(ctx, W * 0.7, H * 0.55, 150, '255,190,110', 0.6);
            ctx.fillStyle = '#ffd89a'; ctx.beginPath(); ctx.arc(W * 0.7, H * 0.6, 38, Math.PI, 0); ctx.fill();
            vgrad(ctx, W, H, [[0, '#d0506e'], [1, '#3a2a6a']], H * 0.6, H * 0.8);
            ctx.strokeStyle = 'rgba(255,230,200,0.5)'; ctx.lineWidth = 1.5;
            for (let r = 0; r < 4; r++) { ctx.beginPath(); for (let x = 0; x <= W; x += 8) { const y = H * (0.64 + r * 0.04) + Math.sin(x * 0.04 + T(t) * (1.2 + r * 0.3) + r) * (2 + r); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
            vgrad(ctx, W, H, [[0, '#e8c496'], [1, '#9a7450']], H * 0.8, H);
        },
    },
    library: {
        label: 'Library after hours', veil: 'rgba(24,12,4,0.3)',
        floor: { bed1: '#5a3a52', bed2: '#26141f', bedLine: 'rgba(230,190,150,0.35)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#2a1a10'], [1, '#120a06']]);
            const cols = ['#7a2a2a', '#2a4a6a', '#3a5a3a', '#8a6a2a', '#5a2a6a', '#2a5a5a', '#6a3a1a'];
            for (let row = 0; row < 4; row++) {
                const y = H * (0.06 + row * 0.19), h = H * 0.15; let x = 0, i = row * 40;
                ctx.fillStyle = '#3a2214'; ctx.fillRect(0, y + h, W, 5);
                while (x < W) { const w = 7 + hash(i) * 10, bh = h * (0.7 + hash(i + 3) * 0.3); ctx.fillStyle = cols[Math.floor(hash(i + 1) * cols.length)]; ctx.fillRect(x, y + h - bh, w, bh); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 1, y + h - bh + 3, w - 2, 1.5); x += w + 1; i++; }
            }
            glow(ctx, W * 0.86, H * 0.2, 170, '255,200,120', 0.4 + 0.04 * Math.sin(T(t) * 2));
            ctx.fillStyle = '#1a0e08'; ctx.fillRect(W * 0.86 - 2, H * 0.2, 4, H * 0.4);
        },
    },
    neon: {
        label: 'Neon motel', veil: 'rgba(10,2,22,0.3)',
        floor: { bed1: '#3a1650', bed2: '#160828', bedLine: 'rgba(255,100,220,0.4)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#1a0830'], [1, '#08030f']]);
            const fl = 0.75 + 0.25 * Math.sin(T(t) * 13) * Math.sin(T(t) * 3.1);
            glow(ctx, W * 0.3, H * 0.18, 230, '255,60,200', 0.38 * fl); glow(ctx, W * 0.8, H * 0.5, 190, '60,220,255', 0.22 * fl);
            ctx.save(); ctx.font = `800 ${Math.round(H * 0.11)}px sans-serif`; ctx.textAlign = 'center'; ctx.shadowColor = '#ff3cc8'; ctx.shadowBlur = 24 * fl; ctx.lineWidth = 3; ctx.strokeStyle = `rgba(255,120,225,${0.55 + 0.4 * fl})`;
            ctx.strokeText('MOTEL', W * 0.3, H * 0.2); ctx.shadowColor = '#3cdcff'; ctx.strokeStyle = `rgba(110,235,255,${0.5 + 0.4 * fl})`; ctx.font = `700 ${Math.round(H * 0.045)}px sans-serif`; ctx.strokeText('VACANCY', W * 0.3, H * 0.28); ctx.restore();
            ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = H * 0.4; y < H * 0.8; y += 14) ctx.fillRect(0, y, W, 5);
        },
    },
    cabin: {
        label: 'Cabin by the fire', veil: 'rgba(26,10,2,0.28)',
        floor: { bed1: '#6a3a22', bed2: '#2a140a', bedLine: 'rgba(255,170,100,0.4)' },
        paint(ctx, W, H, t) {
            wood(ctx, W, H, '#4a2a18', '#1e0e07', 'rgba(20,8,2,0.6)');
            ctx.fillStyle = '#10161f'; ctx.fillRect(W * 0.62, H * 0.1, W * 0.3, H * 0.34);
            ctx.save(); ctx.translate(W * 0.62, H * 0.1); ctx.beginPath(); ctx.rect(0, 0, W * 0.3, H * 0.34); ctx.clip(); rainOn(ctx, W * 0.3, H * 0.34, t, 12, 'rgba(160,190,230,0.45)', 300); ctx.restore();
            windowFrame(ctx, W * 0.62, H * 0.1, W * 0.3, H * 0.34, '#2a1408', 5);
            const fx = W * 0.2, fy = H * 0.78; glow(ctx, fx, fy - 20, 230, '255,120,50', 0.5 + 0.08 * Math.sin(T(t) * 7));
            ctx.fillStyle = '#2a1a14'; ctx.fillRect(fx - 60, fy - 70, 120, 74); ctx.fillStyle = '#0c0504'; ctx.fillRect(fx - 44, fy - 56, 88, 60);
            for (let i = 0; i < 4; i++) flame(ctx, fx - 24 + i * 16, fy, 9 - (i % 2) * 2, t, i + 2);
        },
    },
    hotel: {
        label: 'Hotel room', veil: 'rgba(14,8,34,0.28)',
        floor: { bed1: '#6a5590', bed2: '#2a2046', bedLine: 'rgba(210,190,255,0.4)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#1b1535'], [1, '#0e0a1e']]);
            const wx = W * 0.1, wy = H * 0.05, ww = W * 0.8, wh = H * 0.62;
            ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
            vgrad(ctx, W, H, [[0, '#0e1a4a'], [1, '#4a2a78']], wy, wy + wh); stars(ctx, W, H, T(t), 24, 0.3, 8);
            skyline(ctx, W, wy + wh, wh * 0.7, '#0a0e26', T(t), 0.3, 2); skyline(ctx, W, wy + wh, wh * 0.45, '#140f36', T(t), 0.4, 9); ctx.restore();
            windowFrame(ctx, wx, wy, ww, wh, '#1a1230', 6);
            for (const m of [0, 1]) { const x0 = m ? W : 0, dir = m ? -1 : 1; ctx.fillStyle = '#5a1f50'; ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0 + dir * W * 0.13, 0); ctx.quadraticCurveTo(x0 + dir * W * 0.08, H * 0.4, x0 + dir * W * 0.14, H * 0.8); ctx.lineTo(x0, H * 0.8); ctx.fill(); }
            glow(ctx, W * 0.5, H * 0.95, 260, '255,190,150', 0.16);
        },
    },
    backseat: {
        label: 'Back seat', veil: 'rgba(6,6,14,0.3)',
        floor: { bed1: '#3a3a48', bed2: '#16161e', bedLine: 'rgba(200,200,230,0.3)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#101018'], [1, '#05050a']]);
            ctx.fillStyle = '#0a1226'; ctx.beginPath(); ctx.moveTo(W * 0.08, H * 0.08); ctx.lineTo(W * 0.92, H * 0.04); ctx.lineTo(W * 0.86, H * 0.5); ctx.lineTo(W * 0.14, H * 0.54); ctx.fill();
            for (let i = 0; i < 5; i++) { const k = (T(t) * 0.18 + i / 5) % 1, x = W * (1.05 - k * 1.2); glow(ctx, x, H * (0.2 + 0.05 * i % 3), 60, i % 2 ? '255,200,120' : '255,120,120', 0.5 * Math.sin(k * Math.PI)); }
            stars(ctx, W, H, T(t), 18, 0.3, 21);
            ctx.fillStyle = '#05050a'; ctx.fillRect(0, 0, W * 0.09, H); ctx.fillRect(W * 0.91, 0, W * 0.09, H); ctx.fillRect(0, 0, W, H * 0.05);
            ctx.fillStyle = '#16161e'; ctx.beginPath(); ctx.roundRect(W * 0.28, H * 0.62, W * 0.44, H * 0.4, 18); ctx.fill();
        },
    },
    rooftop: {
        label: 'Rooftop', veil: 'rgba(6,8,26,0.25)',
        floor: { bed1: '#4a4a5c', bed2: '#202030', bedLine: 'rgba(210,215,255,0.3)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#050a22'], [0.7, '#1c2150'], [1, '#3a2a60']]); stars(ctx, W, H, T(t), 90, 0.6, 5);
            glow(ctx, W * 0.82, H * 0.14, 80, '255,250,225', 0.3); ctx.fillStyle = '#f8f2dc'; ctx.beginPath(); ctx.arc(W * 0.82, H * 0.14, 15, 0, TAU); ctx.fill();
            skyline(ctx, W, H * 0.82, H * 0.34, '#0a0d24', T(t), 0.4, 4); skyline(ctx, W, H * 0.9, H * 0.22, '#121634', T(t), 0.45, 12);
            const bl = Math.sin(T(t) * 3) > 0 ? 1 : 0.2; glow(ctx, W * 0.3, H * 0.5, 26, '255,40,40', 0.7 * bl);
        },
    },
    castle: {
        label: 'Castle chamber', veil: 'rgba(20,6,16,0.28)',
        floor: { bed1: '#7a2342', bed2: '#2e0c1c', bedLine: 'rgba(255,200,140,0.4)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#2a2430'], [1, '#100c14']]);
            ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
            for (let y = 0, r = 0; y < H; y += 26, r++) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); for (let x = (r % 2) * 22; x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 26); ctx.stroke(); } }
            const ax = W * 0.5, ay = H * 0.06, aw = W * 0.3, ah = H * 0.52;
            ctx.save(); ctx.beginPath(); ctx.moveTo(ax - aw / 2, ay + ah); ctx.lineTo(ax - aw / 2, ay + aw / 2); ctx.arc(ax, ay + aw / 2, aw / 2, Math.PI, 0); ctx.lineTo(ax + aw / 2, ay + ah); ctx.closePath(); ctx.clip();
            vgrad(ctx, W, H, [[0, '#0a1440'], [1, '#2a2a70']], ay, ay + ah); stars(ctx, W, H, T(t), 30, 0.4, 14); ctx.fillStyle = '#f4efd8'; ctx.beginPath(); ctx.arc(ax + aw * 0.15, ay + aw * 0.5, 15, 0, TAU); ctx.fill(); ctx.restore();
            for (const x of [W * 0.1, W * 0.9]) { ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x - 3, H * 0.34, 6, 26); flame(ctx, x, H * 0.34, 8, t, x); }
        },
    },
    spaceship: {
        label: 'Starship bunk', veil: 'rgba(4,8,22,0.26)',
        floor: { bed1: '#2f4468', bed2: '#0e1630', bedLine: 'rgba(130,200,255,0.4)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#1a2234'], [1, '#080c18']]);
            ctx.strokeStyle = 'rgba(120,170,230,0.14)'; ctx.lineWidth = 1.5; for (let x = 0; x < W; x += 70) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 40; y < H; y += 90) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
            const cx = W * 0.5, cy = H * 0.3, r = Math.min(W, H) * 0.22;
            ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip(); ctx.fillStyle = '#02030a'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
            for (let i = 0; i < 40; i++) { const k = (T(t) * 0.05 * (0.4 + hash(i)) + hash(i + 2)) % 1; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(cx - r + k * r * 2, cy - r + hash(i + 7) * r * 2, 1.4, 1.4); }
            glow(ctx, cx + r * 0.5, cy + r * 0.3, r * 0.7, '120,160,255', 0.5); ctx.restore();
            ctx.lineWidth = 8; ctx.strokeStyle = '#3a4560'; ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, TAU); ctx.stroke();
            for (let i = 0; i < 6; i++) { const on = Math.sin(T(t) * 2 + i * 1.7) > 0; ctx.fillStyle = on ? ['#4cff9a', '#ffb04c', '#4cc8ff'][i % 3] : '#1a2236'; ctx.fillRect(W * 0.08 + i * 14, H * 0.7, 8, 5); }
        },
    },
    kitchen: {
        label: 'Midnight kitchen', veil: 'rgba(24,14,6,0.26)',
        floor: { bed1: '#8a7060', bed2: '#4a3a30', bedLine: 'rgba(255,230,200,0.35)' },
        paint(ctx, W, H, t) {
            vgrad(ctx, W, H, [[0, '#2a2a36'], [1, '#14141c']]);
            ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; for (let x = 0; x < W; x += 34) { ctx.beginPath(); ctx.moveTo(x, H * 0.3); ctx.lineTo(x, H); ctx.stroke(); } for (let y = H * 0.3; y < H; y += 34) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
            ctx.fillStyle = '#0a1226'; ctx.fillRect(W * 0.6, H * 0.06, W * 0.3, H * 0.28); stars(ctx, W * 0.3, H * 0.28, T(t), 8, 1, 33); windowFrame(ctx, W * 0.6, H * 0.06, W * 0.3, H * 0.28, '#3a3a48', 4);
            ctx.strokeStyle = '#4a4a58'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W * 0.08, H * 0.08); ctx.lineTo(W * 0.5, H * 0.08); ctx.stroke();
            for (let i = 0; i < 5; i++) { ctx.fillStyle = '#5a5a68'; ctx.beginPath(); ctx.arc(W * (0.12 + i * 0.08), H * 0.14, 11 - i, 0, TAU); ctx.fill(); }
            glow(ctx, W * 0.3, H * 0.34, 200, '255,200,130', 0.2); ctx.fillStyle = '#3a2c24'; ctx.fillRect(0, H * 0.78, W, H * 0.04);
        },
    },
};
export const LOCATION_LABELS = Object.fromEntries(Object.entries(LOCATIONS).map(([k, v]) => [k, v.label]));

// ---------------------------------------------------------------------------------------------
// backdrop pass (screen space, drawn first), mirror and candles belong to it
// ---------------------------------------------------------------------------------------------
export function paintBackdrop(ctx, W, H, t) {
    if (hasBackdrop()) { ctx.save(); LOCATIONS[ST.location].paint(ctx, W, H, t); ctx.restore(); }
    const u = Math.min(W, H) / 460;
    if (on('mirror')) paintMirror(ctx, W, H, u, T(t));
    if (on('candle') && ST.location !== 'candle') paintCandles(ctx, W, H, u, T(t));
}
function paintMirror(ctx, W, H, u, t) {
    const w = 78 * u, h = 124 * u, x = W - w - 14 * u, y = H * 0.14;
    ctx.save(); ctx.translate(x + w / 2, y + h / 2);
    ctx.fillStyle = 'rgba(30,18,40,0.55)'; ctx.beginPath(); ctx.ellipse(0, 0, w / 2 + 7 * u, h / 2 + 7 * u, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU); ctx.clip();
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, 'rgba(200,225,255,0.5)'); g.addColorStop(1, 'rgba(120,140,200,0.35)'); ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(255,200,225,0.22)'; ctx.beginPath(); ctx.ellipse(-4 * u, 6 * u, 16 * u, 30 * u, 0.15, 0, TAU); ctx.fill();          // a faint reflection of the two of them
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; const s = ((t * 0.25) % 1.6) - 0.3; ctx.save(); ctx.rotate(0.5); ctx.fillRect(-w + s * w * 1.6, -h, 9 * u, h * 2); ctx.restore();
    ctx.restore();
    ctx.strokeStyle = '#e6c27a'; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2 + 3 * u, h / 2 + 3 * u, 0, 0, TAU); ctx.stroke();
}
function paintCandles(ctx, W, H, u, t) {
    for (const [i, fx] of [0.07, 0.15, 0.93].entries()) { const x = W * fx, h = (22 + i * 9) * u, y = H * 0.7; ctx.fillStyle = '#f1e2c6'; ctx.fillRect(x - 4 * u, y - h, 8 * u, h); flame(ctx, x, y - h - 2 * u, 5 * u, t, i + 4); }
}

// ---------------------------------------------------------------------------------------------
// on the body (scene units 100 x 60, drawn inside the body layer so it moves with the body)
// ---------------------------------------------------------------------------------------------
// spots per scene: ice, bullet, marks[], feather, oil clip happens through the scene's own body path
const SPOTS = {
    pov:     { ice: [41, 22], bullet: [50, 49.5], marks: [[38, 14], [61.5, 18], [41.5, 30]], feather: [58, 30] },
    side:    { ice: [52, 15], bullet: [24, 49.5], marks: [[56, 21], [49, 9], [60, 27]], feather: [37, 25] },
    cowgirl: { ice: [34, 28], bullet: [45.8, 51], marks: [[33, 36], [38, 22], [56, 30]], feather: [40, 18] },
    blowjob: { ice: [40, 34], bullet: [60, 59], marks: [[36, 26], [44, 38], [50, 20]], feather: [30, 24] },
    titjob:  { ice: [43, 42], bullet: [50, 55], marks: [[41, 36], [58, 40], [50, 30]], feather: [60, 30] },
    trib:    { ice: [36, 36], bullet: [50, 44], marks: [[30, 33], [34, 40], [66, 34]], feather: [26, 28] },
};
export function paintOnBody(ctx, view, t, bodyPath) {
    if (!ST.props || !ST.sceneIds.size) return;
    const sp = SPOTS[view] || SPOTS.side, tt = T(t);
    if (ST.sceneIds.has('oil')) { if (bodyPath) paintOil(ctx, bodyPath, tt); else for (const [i, m] of sp.marks.entries()) paintGlint(ctx, m[0] + 3, m[1] - 2, tt, i); }
    if (ST.sceneIds.has('marks')) for (const [i, m] of sp.marks.entries()) paintBite(ctx, m[0], m[1], i);
    if (ST.sceneIds.has('ice')) paintIce(ctx, sp.ice[0], sp.ice[1], tt);
    if (ST.sceneIds.has('bullet')) paintBullet(ctx, sp.bullet[0], sp.bullet[1], tt);
    if (ST.sceneIds.has('feather')) paintFeather(ctx, sp.feather[0], sp.feather[1], tt);
}
function paintOil(ctx, bodyPath, t) {
    // oiled skin: the whole body gets wetter and darker, a broad soft highlight, sharp specular streaks that follow the light,
    // a bright rim along the lit edge, and a scatter of glints. All of it scales with ST.oil (the "Oil shine" setting).
    const k = ST.oil, a = clamp(k, 0.3, 2.5), sway = Math.sin(t * 0.45);
    ctx.save(); bodyPath(); ctx.clip();
    ctx.fillStyle = `rgba(150,60,30,${0.09 * a})`; ctx.fillRect(-10, -10, 130, 90);                      // wet, saturated skin
    const g = ctx.createLinearGradient(18 + sway * 6, 0, 52 + sway * 6, 62);                                // broad sheen
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, `rgba(255,248,235,${Math.min(0.7, 0.2 * a)})`); g.addColorStop(0.5, `rgba(255,255,255,${Math.min(0.5, 0.1 * a)})`); g.addColorStop(0.68, `rgba(255,240,225,${Math.min(0.55, 0.16 * a)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(-10, -10, 130, 90);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {                                                                           // sharp specular streaks
        const x = 26 + i * 15 + sway * 3 + hash(i + 2) * 4, w = 1.2 + hash(i + 7) * 1.4;
        const sg = ctx.createLinearGradient(x - w, 0, x + w, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(255,250,240,${Math.min(0.75, 0.3 * a)})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save(); ctx.translate(x, 30); ctx.rotate(0.42); ctx.translate(-x, -30); ctx.fillStyle = sg; ctx.fillRect(x - w, -30, w * 2, 130); ctx.restore();
    }
    for (let i = 0; i < Math.round(26 * a); i++) {                                                          // glints that twinkle
        const x = 18 + hash(i * 1.3) * 56, y = 2 + hash(i * 2.9 + 5) * 54, tw = 0.5 + 0.5 * Math.sin(t * (1 + hash(i) * 2.2) + i * 1.9), r = 0.35 + hash(i + 3) * 0.8;
        const gg = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4); gg.addColorStop(0, `rgba(255,255,255,${0.7 * tw})`); gg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gg; ctx.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
    }
    ctx.globalCompositeOperation = 'source-over';
    bodyPath(); ctx.strokeStyle = `rgba(255,245,230,${Math.min(0.8, 0.28 * a)})`; ctx.lineWidth = 1.5; ctx.stroke();    // rim highlight along the edge
    ctx.restore();
}
function paintGlint(ctx, x, y, t, i) {   // oil on scenes that draw two bodies: glints instead of a clipped sheen
    const a = 0.45 + 0.4 * Math.sin(t * 1.4 + i * 2); ctx.save(); ctx.translate(x, y); ctx.strokeStyle = `rgba(255,248,235,${a})`; ctx.lineWidth = 0.35; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-1.6, 0); ctx.lineTo(1.6, 0); ctx.moveTo(0, -1.6); ctx.lineTo(0, 1.6); ctx.stroke(); ctx.restore();
}
function paintBite(ctx, x, y, i) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.6 + i);
    ctx.fillStyle = 'rgba(190,40,95,0.55)'; ctx.beginPath(); ctx.ellipse(0, 0, 1.9, 1.1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(150,20,70,0.5)'; ctx.beginPath(); ctx.ellipse(0.6, 0.2, 1.0, 0.6, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(120,20,60,0.55)'; ctx.lineWidth = 0.18; for (const dx of [-1, -0.3, 0.4, 1.1]) { ctx.beginPath(); ctx.moveTo(dx, -1.3); ctx.lineTo(dx + 0.2, -0.7); ctx.stroke(); }
    ctx.restore();
}
function paintIce(ctx, x, y, t) {
    ctx.save(); ctx.translate(x, y + Math.sin(t * 1.7) * 0.15);
    ctx.fillStyle = 'rgba(200,240,255,0.62)'; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 0.3;
    ctx.beginPath(); ctx.roundRect(-2.4, -2.4, 4.8, 4.8, 0.8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(-1.6, -1.8); ctx.lineTo(0.2, -1.8); ctx.lineTo(-1.6, 0); ctx.fill();
    const k = (t * 0.5) % 1; ctx.strokeStyle = 'rgba(190,235,255,0.7)'; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(1.2, 2.4); ctx.quadraticCurveTo(1.5, 4, 1.1 + Math.sin(k * 6) * 0.2, 3.5 + k * 5); ctx.stroke();
    ctx.fillStyle = 'rgba(210,245,255,0.85)'; for (let i = 0; i < 3; i++) { const a = t * 1.5 + i * 2.1, s = 0.45 + 0.3 * Math.sin(t * 3 + i); ctx.fillRect(Math.cos(a) * 3.6 - s / 2, Math.sin(a) * 3.2 - s / 2, s, s); }
    ctx.restore();
}
function paintBullet(ctx, x, y, t) {
    ctx.save(); ctx.translate(x, y);
    const buzz = Math.sin(t * 60) * 0.12;
    ctx.strokeStyle = '#d8d0e0'; ctx.lineWidth = 0.28; ctx.beginPath(); ctx.moveTo(0.4, 1.8); ctx.bezierCurveTo(2, 5, -3, 7, 1, 10); ctx.stroke();
    ctx.translate(buzz, 0); ctx.rotate(-0.5);
    ctx.fillStyle = '#ff5fa8'; ctx.strokeStyle = '#a0245f'; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.roundRect(-1.1, -2.2, 2.2, 4.4, 1.1); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-0.6, -1.7, 0.45, 2.4);
    ctx.strokeStyle = `rgba(255,170,215,${0.35 + 0.35 * Math.sin(t * 12)})`; ctx.lineWidth = 0.25;
    for (const r of [2.6, 3.8]) for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(0, 0, r + (t * 2 % 1) * 0.6, s > 0 ? -0.9 : Math.PI - 0.9 + 0.2, s > 0 ? 0.9 : Math.PI + 0.9 - 0.2); ctx.stroke(); }
    ctx.restore();
}
function paintFeather(ctx, x, y, t) {
    ctx.save(); ctx.translate(x + Math.sin(t * 0.9) * 1.6, y + Math.cos(t * 0.7) * 1.1); ctx.rotate(-0.7 + Math.sin(t * 1.3) * 0.18);
    ctx.fillStyle = 'rgba(255,235,245,0.9)'; ctx.strokeStyle = 'rgba(190,130,160,0.85)'; ctx.lineWidth = 0.22;
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(4, 3, 4.2, -3, 0, -6.5); ctx.bezierCurveTo(-4.2, -3, -4, 3, 0, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 7.5); ctx.lineTo(0, -5.5); ctx.stroke();
    for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(i % 2 ? 2.4 : -2.4, i - 1.4); ctx.stroke(); }
    ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// the overlay pass (screen space, drawn last): rising notes, enchantment motes, cast cards
// ---------------------------------------------------------------------------------------------
const MOTE_GLYPH = { aphro: '♥', heat: '♥', soul: '∞', fert: '✿', moon: '☾', siren: '♪', charm: '✦' };

export function paintOverlay(ctx, W, H, t) {
    if (!ST.props && !ST.cardsOn) return;
    const u = Math.min(W, H) / 460, tt = T(t);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (ST.props && on('music')) paintNotes(ctx, W, H, u, tt);
    if (ST.props && ST.motes.length) paintMotes(ctx, W, H, u, tt);
    if (ST.cardsOn && ST.cards.length) paintCards(ctx, W, H, u, tt);
    ctx.restore();
}
function paintNotes(ctx, W, H, u, t) {
    ctx.font = `${Math.round(22 * u)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,230,255,0.85)';
    for (let i = 0; i < 6; i++) { const k = (t * 0.16 + i / 6) % 1; ctx.globalAlpha = Math.sin(k * Math.PI) * 0.85; ctx.fillText(i % 2 ? '♪' : '♫', W * (0.1 + 0.06 * i) + Math.sin(k * 7 + i) * 14 * u, H * 0.86 - k * H * 0.5); }
    ctx.globalAlpha = 1;
}
function paintMotes(ctx, W, H, u, t) {
    ctx.textAlign = 'center';
    ST.motes.forEach((m, mi) => {
        ctx.fillStyle = m.color; ctx.font = `${Math.round(15 * u)}px sans-serif`;
        for (let i = 0; i < 5; i++) {
            const k = (t * (0.07 + hash(i + mi) * 0.05) + hash(i * 3 + mi * 7)) % 1;
            ctx.globalAlpha = Math.sin(k * Math.PI) * 0.7;
            ctx.fillText(MOTE_GLYPH[m.id] || '✦', hash(i + 13 * mi) * W + Math.sin(k * 6 + i) * 12 * u, H * 0.95 - k * H * 0.9);
        }
    });
    ctx.globalAlpha = 1;
}

// ---- cast cards ------------------------------------------------------------------------------
function paintCards(ctx, W, H, u, t) {
    const list = ST.cards, MAXC = 12, shown = list.slice(0, MAXC), more = list.length - shown.length;
    const sz = 36 * u, gap = 5 * u, cols = shown.length > 6 ? 2 : 1, rows = Math.ceil(shown.length / cols);
    const x0 = W - 8 * u - cols * sz - (cols - 1) * gap, yBottom = H - 62 * u, y0 = yBottom - rows * sz - (rows - 1) * gap;
    shown.forEach((c, i) => {
        const col = cols - 1 - Math.floor(i / rows), row = rows - 1 - (i % rows), x = x0 + col * (sz + gap), y = y0 + row * (sz + gap);
        ctx.fillStyle = 'rgba(14,6,22,0.72)'; ctx.strokeStyle = cardColor(c); ctx.lineWidth = 1.5 * u;
        ctx.beginPath(); ctx.roundRect(x, y, sz, sz, 9 * u); ctx.fill(); ctx.stroke();
        const cx = x + sz / 2, cy = y + sz / 2 - (shown.length <= 4 ? 2 * u : 0);
        if (c.kind === 'race') RACE_GLYPH[c.id]?.(ctx, cx, cy, sz * 0.3, t);
        else if (c.id === 'blindfold' || c.id === 'blind') iconBlindfold(ctx, cx, cy, sz * 0.3);
        else if (c.id === 'collar') iconCollar(ctx, cx, cy, sz * 0.3);
        else if (c.id === 'cuffs') iconCuffs(ctx, cx, cy, sz * 0.3);
        else if (c.id === 'ties') iconTies(ctx, cx, cy, sz * 0.3);
        else { ctx.font = `${Math.round(sz * 0.52)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(c.icon, cx, cy + 1 * u); ctx.textBaseline = 'alphabetic'; }
        if (c.tag) { ctx.fillStyle = cardColor(c); ctx.font = `700 ${Math.round(9 * u)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(c.tag, x + sz - 6 * u, y + sz - 4 * u); }
        if (shown.length <= 4) { ctx.fillStyle = 'rgba(255,235,245,0.9)'; ctx.font = `600 ${Math.round(7.5 * u)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(c.label.length > 11 ? c.label.slice(0, 10) + '…' : c.label, cx, y + sz - 3 * u); }
    });
    if (more > 0) { ctx.fillStyle = 'rgba(255,235,245,0.9)'; ctx.font = `700 ${Math.round(10 * u)}px sans-serif`; ctx.textAlign = 'right'; ctx.fillText(`+${more} more`, W - 8 * u, y0 - 5 * u); }
}
function cardColor(c) {
    if (c.kind === 'ench') return ENCHANTS.find(e => e.id === c.id)?.glow || '#ffb0d8';
    if (c.kind === 'race') return c.tag === 'G' ? '#8fd0ff' : '#ff9ccd';
    return c.kind === 'prop' ? '#ffcf70' : '#ff9ccd';
}

// ---- drawn icons (r = radius of the area the icon may use) -----------------------------------
function iconBlindfold(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#e8c8a0'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 1.05, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1c1224'; ctx.beginPath(); ctx.roundRect(-r * 1.05, -r * 0.34, r * 2.1, r * 0.68, r * 0.3); ctx.fill();
    ctx.strokeStyle = '#ff7ab8'; ctx.lineWidth = r * 0.12; ctx.beginPath(); ctx.moveTo(-r * 0.8, 0); ctx.lineTo(r * 0.8, 0); ctx.stroke();
    ctx.fillStyle = '#1c1224'; ctx.beginPath(); ctx.moveTo(r * 1.0, 0); ctx.lineTo(r * 1.45, -r * 0.35); ctx.lineTo(r * 1.45, r * 0.35); ctx.fill(); ctx.restore();
}
function iconCollar(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#d0285c'; ctx.lineWidth = r * 0.34; ctx.beginPath(); ctx.ellipse(0, -r * 0.1, r * 0.95, r * 0.55, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, r * 0.5, r * 0.22, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b8b8c8'; ctx.lineWidth = r * 0.12; ctx.beginPath(); ctx.moveTo(0, r * 0.7); ctx.quadraticCurveTo(r * 0.4, r * 1.3, r * 1.0, r * 1.0); ctx.stroke(); ctx.restore();
}
function iconCuffs(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#c8cde0'; ctx.lineWidth = r * 0.26;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.62, 0, r * 0.52, 0, TAU); ctx.stroke(); }
    ctx.lineWidth = r * 0.14; ctx.beginPath(); ctx.moveTo(-r * 0.12, 0); ctx.lineTo(r * 0.12, 0); ctx.stroke(); ctx.restore();
}
function iconTies(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#ff8fc0'; ctx.strokeStyle = '#b02a6a'; ctx.lineWidth = r * 0.08;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * r * 1.3, -r * 0.9, s * r * 1.1, 0); ctx.quadraticCurveTo(s * r * 1.3, r * 0.9, 0, 0); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, r * 0.2); ctx.lineTo(-r * 0.5, r * 1.1); ctx.moveTo(0, r * 0.2); ctx.lineTo(r * 0.5, r * 1.1); ctx.stroke(); ctx.restore();
}

// race glyphs: the feature that sets the race apart, drawn small
function ears(ctx, x, y, r, tall, col, inner) {
    for (const s of [-1, 1]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + s * r * 0.15, y + r * 0.7); ctx.lineTo(x + s * r * 0.95, y - r * tall); ctx.lineTo(x + s * r * 0.95, y + r * 0.35); ctx.closePath(); ctx.fill();
        ctx.fillStyle = inner; ctx.beginPath(); ctx.moveTo(x + s * r * 0.4, y + r * 0.4); ctx.lineTo(x + s * r * 0.85, y - r * (tall - 0.45)); ctx.lineTo(x + s * r * 0.85, y + r * 0.25); ctx.closePath(); ctx.fill();
    }
}
function wings(ctx, x, y, r, col, a) {
    ctx.fillStyle = col; ctx.globalAlpha = a;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + s * r * 1.5, y - r * 1.5, x + s * r * 1.8, y - r * 0.1, x + s * r * 0.4, y + r * 0.2); ctx.fill(); ctx.beginPath(); ctx.moveTo(x, y + r * 0.1); ctx.bezierCurveTo(x + s * r * 1.3, y + r * 0.2, x + s * r * 1.2, y + r * 1.3, x + s * r * 0.2, y + r * 0.8); ctx.fill(); }
    ctx.globalAlpha = 1;
}
const RACE_GLYPH = {
    elf:       (c, x, y, r) => { ears(c, x, y, r, 0.9, '#f2c9a8', '#e59a8a'); c.fillStyle = '#7ad39a'; c.beginPath(); c.arc(x, y + r * 0.1, r * 0.25, 0, TAU); c.fill(); },
    catfolk:   (c, x, y, r) => ears(c, x, y, r, 1.0, '#e0a060', '#ff9ab0'),
    foxkin:    (c, x, y, r) => { ears(c, x, y, r, 1.2, '#e8742a', '#fff2e0'); c.fillStyle = '#e8742a'; c.beginPath(); c.ellipse(x, y + r * 0.85, r * 0.6, r * 0.3, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + r * 0.5, y + r * 0.85, r * 0.2, 0, TAU); c.fill(); },
    wolfkin:   (c, x, y, r) => { ears(c, x, y, r, 1.0, '#8a90a0', '#d8c8d0'); c.fillStyle = '#6a7080'; c.beginPath(); c.ellipse(x, y + r * 0.85, r * 0.5, r * 0.28, 0, 0, TAU); c.fill(); },
    demon:     (c, x, y, r) => { c.strokeStyle = '#ff4a5a'; c.lineWidth = r * 0.3; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * r * 0.4, y + r * 0.5); c.quadraticCurveTo(x + s * r * 1.0, y, x + s * r * 0.6, y - r * 0.95); c.stroke(); } c.fillStyle = '#ff4a5a'; c.beginPath(); c.arc(x, y + r * 0.6, r * 0.25, 0, TAU); c.fill(); },
    vampire:   (c, x, y, r) => { c.strokeStyle = '#d02848'; c.lineWidth = r * 0.16; c.beginPath(); c.moveTo(x - r * 0.9, y - r * 0.2); c.quadraticCurveTo(x, y + r * 0.35, x + r * 0.9, y - r * 0.2); c.stroke(); c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * r * 0.35, y + r * 0.02); c.lineTo(x + s * r * 0.6, y + r * 0.04); c.lineTo(x + s * r * 0.47, y + r * 0.7); c.fill(); } },
    dragonkin: (c, x, y, r) => { c.fillStyle = '#4fa86a'; for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) { c.beginPath(); c.arc(x + (j - i / 2) * r * 0.62, y - r * 0.5 + i * r * 0.5, r * 0.34, 0, Math.PI); c.fill(); } c.strokeStyle = '#e0b040'; c.lineWidth = r * 0.14; c.beginPath(); c.arc(x, y + r * 0.2, r * 1.0, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); },
    orc:       (c, x, y, r) => { c.fillStyle = '#6f8a58'; c.beginPath(); c.roundRect(x - r * 0.9, y - r * 0.3, r * 1.8, r * 0.9, r * 0.3); c.fill(); c.fillStyle = '#f4ecd0'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * r * 0.45, y + r * 0.5); c.lineTo(x + s * r * 0.7, y + r * 0.45); c.lineTo(x + s * r * 0.6, y - r * 0.55); c.fill(); } },
    slime:     (c, x, y, r) => { c.fillStyle = 'rgba(110,235,170,0.9)'; c.beginPath(); c.moveTo(x, y - r * 1.0); c.bezierCurveTo(x + r * 1.0, y - r * 0.1, x + r * 1.0, y + r * 0.8, x, y + r * 0.8); c.bezierCurveTo(x - r * 1.0, y + r * 0.8, x - r * 1.0, y - r * 0.1, x, y - r * 1.0); c.fill(); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.ellipse(x - r * 0.3, y, r * 0.15, r * 0.3, 0.4, 0, TAU); c.fill(); },
    angel:     (c, x, y, r) => { wings(c, x, y + r * 0.1, r, '#ffffff', 0.9); c.strokeStyle = '#ffd866'; c.lineWidth = r * 0.2; c.beginPath(); c.ellipse(x, y - r * 0.8, r * 0.5, r * 0.18, 0, 0, TAU); c.stroke(); },
    fae:       (c, x, y, r) => { wings(c, x, y, r, '#c9a0ff', 0.8); c.fillStyle = '#fff'; for (const [dx, dy] of [[-0.9, -0.9], [0.8, -1.0], [0.1, 0.9]]) { c.fillRect(x + dx * r, y + dy * r, r * 0.16, r * 0.16); } },
};
