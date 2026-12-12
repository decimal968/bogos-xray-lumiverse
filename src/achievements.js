// Achievements (v4.2). Pure functions, no DOM. Stats are stored in settings.stats.

export const STAT_KEYS = ['checkins', 'aftercare', 'rests', 'swaps', 'wilds', 'dares', 'maxPeople', 'maxSpice',
    // v6.0: things that happen on the canvas
    'stomachReach', 'holeDuo', 'bulges', 'undos', 'wombOverflow', 'cumflated', 'maxStrokes', 'syncFinish', 'spanks', 'maxPositions', 'contractions', 'creampies', 'squirts', 'maxGut'];
export const LIST_STATS = ['posesTried', 'formationsTried', 'themesTried', 'seasonsTried'];
const LIST_CAP = 60;

export const ACHIEVEMENTS = [
    { id: 'first_check',   icon: '💬', label: 'Good communicator',  desc: 'Check in once',                     stat: 'checkins',        need: 1 },
    { id: 'check_ten',     icon: '🤝', label: 'Always asking',      desc: 'Check in 10 times',                 stat: 'checkins',        need: 10 },
    { id: 'aftercare',     icon: '🫶', label: 'Aftercare pro',      desc: 'Do aftercare 3 times',              stat: 'aftercare',       need: 3 },
    { id: 'breather',      icon: '😮‍💨', label: 'Catch your breath',  desc: 'Take 5 breathers',                  stat: 'rests',           need: 5 },
    { id: 'three_way',     icon: '🫂', label: 'Three is company',   desc: 'Set up a three-person position',    stat: 'formationsTried', need: 1 },
    { id: 'form_tour',     icon: '🧭', label: 'Formation tour',     desc: 'Try 4 different formations',        stat: 'formationsTried', need: 4 },
    { id: 'full_house',    icon: '🏠', label: 'Full house',         desc: 'Have 8 people in one scene',        stat: 'maxPeople',       need: 8 },
    { id: 'pose_tour',     icon: '🗺', label: 'Pose tourist',       desc: 'Try 10 different poses',            stat: 'posesTried',      need: 10 },
    { id: 'pose_all',      icon: '👑', label: 'Pose master',        desc: 'Try 22 different poses',            stat: 'posesTried',      need: 22 },
    { id: 'revolving',     icon: '🔁', label: 'Revolving door',     desc: 'Swap people in 10 times',           stat: 'swaps',           need: 10 },
    { id: 'dice',          icon: '🎲', label: 'Roll the dice',      desc: 'Draw 10 wild cards',                stat: 'wilds',           need: 10 },
    { id: 'dare',          icon: '🃏', label: 'Dare devil',         desc: 'Draw 10 dares',                     stat: 'dares',           need: 10 },
    { id: 'spice_rack',    icon: '🌶', label: 'Spice rack',         desc: 'Have 8 spice toggles on at once',   stat: 'maxSpice',        need: 8 },
    // v6.0
    { id: 'all_the_way',   icon: '🛸', label: 'All the way up',     desc: 'Reach the stomach through the ass', stat: 'stomachReach',    need: 1 },
    { id: 'both_holes',    icon: '⇅', label: 'Best of both',       desc: 'Use both holes in one turn',        stat: 'holeDuo',         need: 1 },
    { id: 'bulge',         icon: '🫃', label: 'Visible from outside', desc: 'Make the belly bulge 5 times',    stat: 'bulges',          need: 5 },
    { id: 'rewind',        icon: '↶', label: 'Take two',           desc: 'Use Undo',                          stat: 'undos',           need: 1 },
    { id: 'overflow',      icon: '🌊', label: 'Overflowing',        desc: 'Fill the womb until it spills over', stat: 'wombOverflow',   need: 1 },
    { id: 'cumflated',     icon: '🎈', label: 'Inflated',           desc: 'Stretch the stomach past 150% (cumflation on)', stat: 'cumflated', need: 1 },
    { id: 'marathon',      icon: '🏃', label: 'Marathon',           desc: '100 strokes in one turn',           stat: 'maxStrokes',      need: 100 },
    { id: 'together',      icon: '💞', label: 'Together',           desc: 'Both finish within 2 seconds',      stat: 'syncFinish',      need: 1 },
    { id: 'red_cheeks',    icon: '🍑', label: 'Red cheeks',         desc: 'Spank 50 times',                    stat: 'spanks',          need: 50 },
    { id: 'tour_guide',    icon: '🧭', label: 'Position hopper',    desc: 'Use 3 positions in one turn',       stat: 'maxPositions',    need: 3 },
    { id: 'clench',        icon: '💗', label: 'Feel that?',         desc: 'Make the receiver come with you inside, 3 times', stat: 'contractions', need: 3 },
    { id: 'creampie10',    icon: '🥛', label: 'Cream filling',      desc: 'Finish inside 10 times',            stat: 'creampies',       need: 10 },
    { id: 'splash',        icon: '💦', label: 'Splash zone',        desc: 'Make the receiver squirt 10 times',          stat: 'squirts',         need: 10 },
    { id: 'seasonal',      icon: '🎄', label: 'Festive',            desc: 'Play under 2 seasonal themes',      stat: 'seasonsTried',    need: 2 },
    { id: 'wardrobe',      icon: '🎨', label: 'Wardrobe change',    desc: 'Try 5 different themes',            stat: 'themesTried',     need: 5 },
];

export function normalizeStats(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const out = { unlocked: [] };
    for (const k of STAT_KEYS) out[k] = Number.isFinite(r[k]) && r[k] > 0 ? Math.min(1e6, Math.floor(r[k])) : 0;
    for (const k of LIST_STATS) out[k] = Array.isArray(r[k]) ? [...new Set(r[k].filter(x => typeof x === 'string' && x.length <= 40))].slice(0, LIST_CAP) : [];
    const ids = new Set(ACHIEVEMENTS.map(a => a.id));
    out.unlocked = Array.isArray(r.unlocked) ? [...new Set(r.unlocked.filter(x => ids.has(x)))] : [];
    return out;
}

export const statValue = (stats, key) => LIST_STATS.includes(key) ? stats[key].length : stats[key];

/** Add n to a counter, or raise a "max" stat. Returns new stats. */
export function bump(raw, key, n = 1) {
    const s = normalizeStats(raw);
    if (key.startsWith('max')) s[key] = Math.max(s[key], n);   // v6.0: every max* stat
    else if (STAT_KEYS.includes(key)) s[key] = Math.min(1e6, s[key] + n);
    return s;
}
/** Remember a string in a list stat (poses, formations). */
export function remember(raw, key, id) {
    const s = normalizeStats(raw);
    if (LIST_STATS.includes(key) && typeof id === 'string' && id && !s[key].includes(id) && s[key].length < LIST_CAP) s[key] = [...s[key], id];
    return s;
}

export const progress = (stats, a) => ({ have: Math.min(statValue(stats, a.stat), a.need), need: a.need, done: statValue(stats, a.stat) >= a.need });

/** Marks newly earned achievements. Returns { stats, fresh: [achievement, ...] }. */
export function unlock(raw) {
    const s = normalizeStats(raw), fresh = [];
    for (const a of ACHIEVEMENTS) {
        if (!s.unlocked.includes(a.id) && progress(s, a).done) { s.unlocked = [...s.unlocked, a.id]; fresh.push(a); }
    }
    return { stats: s, fresh };
}
