// Panel themes for Bogos X-Ray.
// Each theme sets colour variables, a button style (data-btn on the panel, styled in style.css)
// and an optional decoration layer drawn over the canvas (pure CSS/emoji, pointer-events none).
// Pure data + pure date math so it can be tested without a browser.

const V = (bg, bg2, raise, raise2, line, mute, a, aD, a2, a2D, soft, text = '#f4eefa') =>
    ({ '--bg': bg, '--bg2': bg2, '--raise': raise, '--raise2': raise2, '--line': line, '--mute': mute, '--a': a, '--a-d': aD, '--a2': a2, '--a2-d': a2D, '--soft': soft, '--text': text });

export const BTN_STYLES = ['glow', 'glass', 'bold', 'soft', 'outline', 'gradient', 'bubble', 'sticker', 'spooky', 'frost', 'pixel'];

export const THEMES = {
    bogos:    { name: '🛸 Bogos (default)', btn: 'sticker', deco: 'aliens',
        vars: V('#120b1f', '#1a1030', '#251842', '#322158', 'rgba(162, 107, 255, 0.28)', '#b8a6d9', '#8dff5a', '#3f9a1c', '#a26bff', '#5a2fb0', 'rgba(141, 255, 90, 0.18)') },
    neon:     { name: 'Neon pink', btn: 'glow',
        vars: V('#140b14', '#1d111d', '#2a1829', '#3a2138', 'rgba(255, 120, 220, 0.18)', '#c9a6c4', '#ff4fd8', '#a8238c', '#9b6bff', '#5636b8', 'rgba(255, 79, 216, 0.2)') },
    midnight: { name: 'Midnight blue', btn: 'glass',
        vars: V('#07101c', '#0c1a2c', '#12253c', '#1a3253', 'rgba(120, 190, 255, 0.18)', '#8fb0cf', '#3db9ff', '#1670a8', '#7a8bff', '#3b46b8', 'rgba(61, 185, 255, 0.2)') },
    ember:    { name: 'Ember', btn: 'bold',
        vars: V('#170a07', '#21110c', '#321b13', '#43261b', 'rgba(255, 170, 110, 0.18)', '#c9a38d', '#ff7a3d', '#b0431a', '#ffc24d', '#a8741a', 'rgba(255, 122, 61, 0.2)') },
    mint:     { name: 'Mint', btn: 'soft',
        vars: V('#07140f', '#0d1f18', '#143128', '#1c4237', 'rgba(110, 255, 195, 0.17)', '#8fc2ad', '#3fe0a8', '#17805c', '#5fb8ff', '#2a72b0', 'rgba(63, 224, 168, 0.2)') },
    mono:     { name: 'Mono', btn: 'outline', dark: true,
        vars: V('#101010', '#181818', '#232323', '#2e2e2e', 'rgba(255, 255, 255, 0.14)', '#a5a5a5', '#ececec', '#666', '#9a9a9a', '#444', 'rgba(255, 255, 255, 0.16)') },
    sunset:   { name: 'Sunset', btn: 'gradient',
        vars: V('#170a12', '#22101b', '#34182a', '#47213a', 'rgba(255, 150, 120, 0.2)', '#d1a0a8', '#ff6b6b', '#b03a4a', '#ffb347', '#a8691a', 'rgba(255, 107, 107, 0.2)') },
    ocean:    { name: 'Ocean', btn: 'glass', deco: 'bubbles',
        vars: V('#04141a', '#082229', '#0d3340', '#124554', 'rgba(90, 220, 235, 0.2)', '#8cc3cc', '#27d3e6', '#0f7d89', '#6bf0b4', '#1f8f62', 'rgba(39, 211, 230, 0.2)') },
    candy:    { name: 'Candy', btn: 'bubble',
        vars: V('#170d1f', '#221330', '#331c47', '#46275f', 'rgba(220, 150, 255, 0.22)', '#c9a6dd', '#ff7ad9', '#a83e8c', '#8ec5ff', '#3f78b5', 'rgba(255, 122, 217, 0.2)') },
    arcade:   { name: 'Arcade', btn: 'pixel',
        vars: V('#0a0a14', '#11112a', '#1b1b3d', '#262652', 'rgba(255, 230, 0, 0.3)', '#a9a9d8', '#ffe600', '#a89500', '#00f0ff', '#007f88', 'rgba(255, 230, 0, 0.16)') },
    contrast: { name: 'High contrast', btn: 'outline', dark: true,
        vars: V('#000', '#0a0a0a', '#1a1a1a', '#2b2b2b', 'rgba(255, 255, 255, 0.85)', '#e6e6e6', '#ffd400', '#a88a00', '#00e5ff', '#007a88', 'rgba(255, 212, 0, 0.28)', '#fff') },

    // ---- seasonal ----
    newyear:     { name: '🎆 New Year', btn: 'glow', deco: 'confetti', season: true,
        vars: V('#0b0b16', '#14142a', '#1f1f3d', '#2b2b54', 'rgba(255, 215, 120, 0.25)', '#c7c2a6', '#ffd66b', '#a8862a', '#c0c8ff', '#5b64b8', 'rgba(255, 214, 107, 0.18)') },
    lunar:       { name: '🏮 Lunar New Year', btn: 'bold', deco: 'lanterns', season: true,
        vars: V('#1a0606', '#270b0b', '#3b1010', '#521616', 'rgba(255, 200, 90, 0.25)', '#dcb08f', '#ff3b30', '#a81d16', '#ffc94d', '#a8801a', 'rgba(255, 59, 48, 0.2)') },
    valentine:   { name: '💘 Valentine', btn: 'bubble', deco: 'hearts', season: true,
        vars: V('#1c0711', '#2a0b1a', '#3f1128', '#561838', 'rgba(255, 140, 180, 0.25)', '#e0a6bd', '#ff4d8d', '#b0245a', '#ffb3cf', '#b8607f', 'rgba(255, 77, 141, 0.2)') },
    stpatrick:   { name: '🍀 St Patrick', btn: 'bold', deco: 'clovers', season: true,
        vars: V('#05140a', '#0a1f11', '#113019', '#184224', 'rgba(120, 230, 140, 0.22)', '#9cc7a6', '#2ee86a', '#14802f', '#ffd24d', '#a8851a', 'rgba(46, 232, 106, 0.18)') },
    easter:      { name: '🐣 Easter', btn: 'bubble', deco: 'eggs', season: true,
        vars: V('#16121f', '#201a2e', '#2e2542', '#3d3157', 'rgba(200, 180, 255, 0.25)', '#c3b8dc', '#b8a2ff', '#6a55b8', '#ffd98a', '#b8913a', 'rgba(184, 162, 255, 0.2)') },
    pride:       { name: '🏳️‍🌈 Pride', btn: 'gradient', deco: 'rainbow', season: true, rainbow: true,
        vars: V('#120f1a', '#1b1726', '#272137', '#342c4a', 'rgba(255, 255, 255, 0.2)', '#c0b8d0', '#ff5fa2', '#a8325e', '#5fc7ff', '#2f7bb0', 'rgba(255, 95, 162, 0.18)') },
    july4:       { name: '🎇 Fourth of July', btn: 'glow', deco: 'fireworks', season: true,
        vars: V('#070b1c', '#0d132b', '#151e40', '#1e2a57', 'rgba(140, 170, 255, 0.24)', '#a8b5d9', '#ff3d4f', '#a81f2c', '#5b8cff', '#2a4fb0', 'rgba(255, 61, 79, 0.18)') },
    halloween:   { name: '🎃 Halloween', btn: 'spooky', deco: 'bats', season: true,
        vars: V('#0e0a12', '#17101c', '#22172a', '#2f1f3a', 'rgba(255, 140, 40, 0.28)', '#b9a3b0', '#ff8a1f', '#a8500a', '#9d4dff', '#5a23a8', 'rgba(255, 138, 31, 0.2)') },
    thanksgiving:{ name: '🍂 Autumn', btn: 'soft', deco: 'leaves', season: true,
        vars: V('#160e07', '#21150b', '#311f10', '#422a16', 'rgba(230, 160, 80, 0.24)', '#cdb092', '#e8892a', '#9a5314', '#d4b24a', '#8a7120', 'rgba(232, 137, 42, 0.18)') },
    christmas:   { name: '🎄 Christmas', btn: 'frost', deco: 'snow', season: true,
        vars: V('#06120c', '#0b1c13', '#12291c', '#193826', 'rgba(220, 240, 255, 0.26)', '#b4cbbd', '#ff3b3b', '#a81c1c', '#3ddc84', '#1a8048', 'rgba(255, 59, 59, 0.18)') },
};

export const SEASONAL_IDS = Object.keys(THEMES).filter(k => THEMES[k].season);
export const AUTO_SEASON = 'auto';
export const DEFAULT_THEME = 'bogos';

/** Western Easter Sunday (anonymous Gregorian algorithm). Returns [month(1-12), day]. */
export function easterDate(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return [month, day];
}

/** US Thanksgiving: 4th Thursday of November. Returns day of month. */
export function thanksgivingDay(y) {
    const dow = new Date(Date.UTC(y, 10, 1)).getUTCDay(); // 0 Sun
    const firstThu = 1 + ((4 - dow + 7) % 7);
    return firstThu + 21;
}

const dayNum = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 86400000);

/**
 * Which seasonal theme fits a date, or null. Windows are deliberately generous
 * so the theme shows for the run-up, not just the day itself.
 * Lunar New Year moves every year, so it's manual-pick only (no window).
 */
export function seasonFor(date = new Date()) {
    const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
    const n = dayNum(y, m, d);
    const inRange = (m1, d1, m2, d2) => n >= dayNum(y, m1, d1) && n <= dayNum(y, m2, d2);
    if ((m === 12 && d >= 30) || (m === 1 && d <= 3)) return 'newyear';
    if (m === 12) return 'christmas';
    if (inRange(2, 7, 2, 15)) return 'valentine';
    if (inRange(3, 10, 3, 18)) return 'stpatrick';
    const [em, ed] = easterDate(y), en = dayNum(y, em, ed);
    if (n >= en - 7 && n <= en + 1) return 'easter';
    if (m === 6) return 'pride';
    if (inRange(6, 30, 7, 5)) return 'july4';
    if (m === 10 || (m === 11 && d <= 1)) return 'halloween';
    const tg = thanksgivingDay(y);
    if (m === 11 && d >= tg - 10 && d <= tg + 2) return 'thanksgiving';
    return null;
}

/** Resolve a stored setting (theme id or 'auto') to an actual theme id. */
export function resolveTheme(id, date = new Date()) {
    if (id === AUTO_SEASON) return seasonFor(date) || DEFAULT_THEME;
    return THEMES[id] ? id : DEFAULT_THEME;
}

export function themeOptions() {
    const base = Object.entries(THEMES).filter(([, t]) => !t.season).map(([k, t]) => [k, t.name]);
    const seas = Object.entries(THEMES).filter(([, t]) => t.season).map(([k, t]) => [k, t.name]);
    return { base, seasonal: [[AUTO_SEASON, '📅 Match the season'], ...seas] };
}

// Decoration particles: emoji sets + count. Built as plain spans so CSS animates them.
export const DECO = {
    aliens:    { glyphs: ['🛸', '👽', '✨', '⭐'], n: 7, anim: 'float' },
    bubbles:   { glyphs: ['○', '◦', '°'], n: 10, anim: 'rise' },
    confetti:  { glyphs: ['🎉', '✨', '🎊', '⭐'], n: 12, anim: 'fall' },
    lanterns:  { glyphs: ['🏮', '🧧', '✨'], n: 7, anim: 'float' },
    hearts:    { glyphs: ['💕', '💗', '💘', '❤'], n: 10, anim: 'rise' },
    clovers:   { glyphs: ['🍀', '☘️', '🌈'], n: 9, anim: 'fall' },
    eggs:      { glyphs: ['🥚', '🐣', '🌷', '🐰'], n: 8, anim: 'float' },
    rainbow:   { glyphs: ['🌈', '✨', '💖'], n: 7, anim: 'float' },
    fireworks: { glyphs: ['🎆', '🎇', '✨', '⭐'], n: 9, anim: 'pop' },
    bats:      { glyphs: ['🦇', '🎃', '👻', '🕸️'], n: 9, anim: 'flap' },
    leaves:    { glyphs: ['🍂', '🍁', '🌰'], n: 10, anim: 'fall' },
    snow:      { glyphs: ['❄', '❅', '❆', '·'], n: 16, anim: 'fall' },
};

/** Deterministic particle layout (seeded) so tests and screenshots are stable. */
export function decoParticles(kind, count, seed = 7) {
    const def = DECO[kind]; if (!def) return [];
    let s = seed >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const n = Math.max(0, Math.min(count ?? def.n, 30));
    return Array.from({ length: n }, (_, i) => ({
        g: def.glyphs[i % def.glyphs.length],
        x: +(rnd() * 96 + 2).toFixed(1),
        delay: +(rnd() * -12).toFixed(2),
        dur: +(8 + rnd() * 9).toFixed(2),
        size: +(11 + rnd() * 9).toFixed(1),
        anim: def.anim,
    }));
}
