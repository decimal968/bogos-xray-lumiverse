// Shared performance knobs. index.js sets these from the "Performance" setting;
// renderers read them every frame/resize, so switching takes effect live.
export const PERF = { mode: 'auto', lite: false, dpr: 2, fps: 0, cap: 1 };

/** Pure: decide the knobs for a mode. mobile = phone-ish device detected. */
export function perfFor(mode, mobile) {
    const lite = mode === 'lite' || (mode === 'auto' && !!mobile);
    if (mode === 'max') return { mode, lite: false, dpr: 3, fps: 0, cap: 1 };
    return lite ? { mode, lite: true, dpr: 1.25, fps: 30, cap: 0.45 } : { mode, lite: false, dpr: 2, fps: 0, cap: 1 };
}

export function setPerf(mode, mobile) { Object.assign(PERF, perfFor(mode, mobile)); return PERF; }

/** Device pixel ratio after the cap (sharp enough, far cheaper on 3x phone screens). */
export function dprNow() { return Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, PERF.dpr); }

/** Scale a particle limit by the current budget. */
export function capN(n) { return Math.max(8, Math.round(n * PERF.cap)); }

export function looksMobile() {
    try {
        const coarse = window.matchMedia?.('(pointer: coarse)').matches;
        const small = Math.min(screen.width, screen.height) < 820;
        return !!(coarse && small) || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
    } catch { return false; }
}
