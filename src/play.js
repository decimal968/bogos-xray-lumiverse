// New core mechanics (v4.2): stamina and comfort. Pure functions, no DOM.
// All rates are NEW and UNTUNED (never played in-game); they are exposed as
// settings so you can tune them by feel.

const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));

export const STAMINA = { drain: 0.045, recover: 0.03, restBoost: 5, windedAt: 0.25 };

/** How hard someone is working, 0..1, from stroke speed and depth (both 0..1). */
export function effort(speed01, depth01) {
    return clamp(speed01, 0, 1) * (0.7 + 0.3 * clamp(depth01, 0, 1));
}

/**
 * One stamina step. v in 0..1. work 0..1 is this person's effort this frame.
 * Drains while working, recovers while idle, much faster while resting.
 */
export function staminaStep(v, dt, work, resting = false, rate = 1) {
    const w = clamp(work, 0, 1), d = clamp(dt, 0, 1), k = clamp(rate, 0, 5);
    const drain = STAMINA.drain * w * k;
    const rec = STAMINA.recover * (1 - w) * (resting ? STAMINA.restBoost : 1);
    return clamp(v - (drain - rec) * d, 0, 1);
}
export const isWinded = v => v < STAMINA.windedAt;
export const isSpent = v => v <= 0.001;
export function staminaWord(v) {
    return v <= 0.001 ? 'spent' : v < STAMINA.windedAt ? 'winded' : v < 0.55 ? 'tiring' : v < 0.85 ? 'warm' : 'fresh';
}

/** Who is doing the moving: the receiver in cowgirl-style scenes, otherwise the giver. */
export function workSplit(effortNow, riderIsReceiver) {
    return riderIsReceiver ? { g: effortNow * 0.35, r: effortNow } : { g: effortNow, r: effortNow * 0.35 };
}

export function staminaLines(sta, gName, rName, resting) {
    const out = [];
    for (const [who, v] of [[gName, sta.g], [rName, sta.r]]) {
        if (isSpent(v)) out.push(`${who} is completely spent and has to stop for a breather`);
        else if (isWinded(v)) out.push(`${who} is winded, breathing hard and slowing down`);
    }
    if (resting) out.push(`${gName} and ${rName} are taking a breather, holding each other and catching their breath`);
    return out;
}

// ---- comfort ----
export const COMFORT = { start: 0.7, lowAt: 0.35, checkin: 0.25, aftercare: 0.2 };

/**
 * pressure = how much faster / harder / tighter than comfortable (0..~2).
 * Above 0.6 comfort falls, otherwise it slowly recovers.
 */
export function pressure(speed01, tightness, depth01) {
    return clamp(speed01, 0, 1) * clamp(tightness, 0.1, 3) * (1 + 0.3 * clamp(depth01, 0, 1));
}
export function comfortStep(c, dt, press) {
    const d = clamp(dt, 0, 1);
    return clamp(press > 0.6 ? c - (press - 0.6) * 0.05 * d : c + 0.01 * d, 0, 1);
}
export const comfortBoost = (c, amount) => clamp(c + amount, 0, 1);

export function comfortLines(c, counts, gName, rName) {
    const out = [];
    if (c < COMFORT.lowAt) out.push(`${rName} looks overwhelmed and asks ${gName} to slow down`);
    if (counts.checkins > 0) out.push(`${gName} paused to check in with ${rName} ${counts.checkins > 1 ? counts.checkins + ' times' : 'once'}, asking if ${rName} is okay and what ${rName} wants`);
    if (counts.aftercare > 0) out.push(`${gName} and ${rName} slowed into aftercare: cuddling, quiet talk and water`);
    return out;
}
