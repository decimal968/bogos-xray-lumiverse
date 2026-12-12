// Fluid that lives inside the canal and reacts to the device. Pure physics, no canvas, no DOM.
// A particle sits at canal-arc position e (0 = entrance, L = cervix end), on the front (+1) or back (-1) wall,
// h = 0 hugging the shaft .. 1 on the wall. The device tip is at arc depth d, moving at dVel.
//   - alongside the shaft (e < d) fluid is dragged with the shaft: pulled out when it withdraws, carried in when it thrusts
//   - ahead of the tip the tip shovels it forward; thick fluid (visc > 1) sticks and flows slower
//   - elsewhere it runs along the canal under gravity (the canal tangent decides which way) and settles on the wall
//   - out of the entrance = leaked (the caller turns that into drips); past the end = absorbed unless the end is closed
export const MAX_CANAL_PARTS = 260;
export const FLUID_GRAVITY = 26;

export function createCanalFluid() { return { parts: [], prevVag: 0, leaked: 0, absorbed: 0 }; }
export function resetCanalFluid(f) { f.parts.length = 0; f.prevVag = 0; f.leaked = 0; f.absorbed = 0; }

// amount is in fill units (1 = 100 %). rnd is injectable so tests are deterministic.
export function spawnLoad(f, e, amount, visc = 1, rnd = Math.random) {
    const n = Math.max(0, Math.min(60, Math.round(amount * 70)));
    for (let i = 0; i < n; i++) {
        f.parts.push({ e: e - rnd() * 1.4, side: rnd() < 0.5 ? 1 : -1, h: rnd() * 0.6, ve: 2 + rnd() * 3, size: 0.38 + rnd() * 0.34, age: 0 });
    }
    if (f.parts.length > MAX_CANAL_PARTS) f.parts.splice(0, f.parts.length - MAX_CANAL_PARTS);
}

// c = { d, dVel, L, visc, closedEnd, tanY(e) -> y component of the inward tangent (y grows downward) }
export function stepCanalFluid(f, dt, c, rnd = Math.random) {
    const visc = Math.max(0.3, Math.min(6, c.visc || 1));
    const step = Math.min(dt, 0.05);
    let leaked = 0, absorbed = 0;
    for (let i = f.parts.length - 1; i >= 0; i--) {
        const p = f.parts[i];
        p.age += step;
        if (p.e < c.d - 0.3) {                                   // beside the shaft: dragged along with it
            p.ve += (c.dVel - p.ve) * Math.min(1, step * (3 + 5 * Math.sqrt(visc)));
            p.h += (0.15 - p.h) * Math.min(1, step * 2);
        } else {                                                 // free: runs along the canal, settles on the wall
            p.ve += (FLUID_GRAVITY * (c.tanY ? c.tanY(p.e) : 0) * step) / visc;
            p.ve *= Math.exp(-1.8 * visc * step);
            p.h += (1 - p.h) * Math.min(1, step * 3);
        }
        if (c.dVel > 0 && p.e > c.d - 0.4 && p.e < c.d + 0.9) {  // the tip shovels fluid ahead of it
            p.e = c.d + 0.9;
            p.ve = Math.max(p.ve, c.dVel * 0.9);
        }
        p.e += p.ve * step;
        if (p.e < -1.5) { f.parts.splice(i, 1); leaked++; continue; }
        if (p.e > c.L) {
            if (c.closedEnd) { p.e = c.L - 0.2 - rnd() * 0.6; p.ve = 0; }
            else { f.parts.splice(i, 1); absorbed++; continue; }
        }
    }
    f.leaked += leaked; f.absorbed += absorbed;
    return { leaked, absorbed };
}
