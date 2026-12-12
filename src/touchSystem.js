// touchSystem.js — Zone-based contextual touch with hand / tongue modes.
// Replaces the old "pointer = move penis" model with MDRG-style interactions:
//   - Visible hands appear when touching specific body zones
//   - Toggle button swaps hand → tongue (no head shown, just the tongue)
//   - Each zone has a hand action and (optionally) a tongue action
//   - Touch zones are registered per-pose, hit-tested with elliptical bounds

// Hand actions: grab, pinch, rub, finger, pat, hold, open, caress, spread
// Tongue actions: lick, suck, eat, kiss, (none = zone not tongue-eligible)

export const TOUCH_ACTIONS = {
    // zone key →  { hand, tongue (null = not eligible), label }
    breastL:   { hand: 'grab',   tongue: 'lick',  label: 'Left breast' },
    breastR:   { hand: 'grab',   tongue: 'lick',  label: 'Right breast' },
    nippleL:   { hand: 'pinch',  tongue: 'suck',  label: 'Left nipple' },
    nippleR:   { hand: 'pinch',  tongue: 'suck',  label: 'Right nipple' },
    clit:      { hand: 'rub',    tongue: 'lick',  label: 'Clit' },
    pussy:     { hand: 'finger', tongue: 'eat',   label: 'Pussy' },
    ass:       { hand: 'grab',   tongue: null,    label: 'Ass' },
    head:      { hand: 'pat',    tongue: null,    label: 'Head' },
    handHold:  { hand: 'hold',   tongue: null,    label: 'Hand' },
    mouth:     { hand: 'open',   tongue: 'kiss',  label: 'Mouth' },
    belly:     { hand: 'caress', tongue: null,    label: 'Belly' },
    innerThigh:{ hand: 'caress', tongue: 'lick',  label: 'Inner thigh' },
};

export function createTouchSystem() {
    let zones = [];           // [{key, cx, cy, rx, ry, rotation?}] — registered per pose
    let mode = 'hand';        // 'hand' | 'tongue'
    let active = null;        // current zone key or null
    let pointer = null;       // {x, y} scene coords of current touch
    let pressing = false;
    let phase = 0;            // action animation phase 0..1 (cyclic for rub/finger/lick)
    let phaseDir = 1;         // +1 or -1 for cyclic actions
    let phaseSpeed = 2.5;     // cycles per second
    // spring-smoothed hand/tongue position (follows pointer with lag)
    let smoothX = 0, smoothY = 0;
    const SMOOTH_K = 12;      // spring stiffness for follow

    function registerZones(newZones) {
        // Accepts {key} or {name} — name is an alias for key
        const mapped = newZones.map(z => ({
            key: z.key ?? z.name,
            cx: z.cx, cy: z.cy,
            rx: z.rx ?? 5, ry: z.ry ?? 5,
            rotation: z.rotation ?? 0,
        }));
        zones = zones.concat(mapped);   // additive — call with [] first to clear
    }

    function clearZones() { zones = []; }

    // elliptical hit test with optional rotation
    function hitTest(sx, sy) {
        let best = null, bestD = Infinity;
        for (const z of zones) {
            // rotate point into ellipse-local space
            const cos = Math.cos(-z.rotation), sin = Math.sin(-z.rotation);
            const dx = sx - z.cx, dy = sy - z.cy;
            const lx = dx * cos - dy * sin;
            const ly = dx * sin + dy * cos;
            const d = (lx / z.rx) ** 2 + (ly / z.ry) ** 2;
            if (d < 1.0 && d < bestD) {
                // in tongue mode, skip zones with no tongue action
                const act = TOUCH_ACTIONS[z.key];
                if (mode === 'tongue' && (!act || !act.tongue)) continue;
                best = z.key; bestD = d;
            }
        }
        return best;
    }

    function pointerDown(sx, sy) {
        pointer = { x: sx, y: sy };
        const hit = hitTest(sx, sy);
        if (hit) {
            active = hit;
            pressing = true;
            phase = 0; phaseDir = 1;
            smoothX = sx; smoothY = sy;
            return true;   // consumed
        }
        return false;      // pass through to old system
    }

    function pointerMove(sx, sy) {
        pointer = { x: sx, y: sy };
        if (!pressing) return;
        // if dragged outside the active zone's larger tolerance, release
        const z = zones.find(z => z.key === active);
        if (z) {
            const cos = Math.cos(-z.rotation), sin = Math.sin(-z.rotation);
            const dx = sx - z.cx, dy = sy - z.cy;
            const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
            const d = (lx / z.rx) ** 2 + (ly / z.ry) ** 2;
            if (d > 2.5) { pointerUp(); return; }
        }
    }

    function pointerUp() {
        pressing = false;
        active = null;
        phase = 0;
    }

    // step(dt): animate action phases, smooth hand follow
    function step(dt) {
        if (!pressing || !active) return;
        const act = currentAction();
        // cyclic actions: rub, finger, lick, eat, suck
        const cyclic = ['rub', 'finger', 'lick', 'eat', 'suck', 'caress'];
        if (cyclic.includes(act)) {
            phase += phaseDir * phaseSpeed * dt;
            if (phase >= 1) { phase = 1; phaseDir = -1; }
            if (phase <= 0) { phase = 0; phaseDir = 1; }
        } else {
            // ramp actions: grab, pinch, pat, hold, open, kiss
            phase = Math.min(1, phase + 3.0 * dt);
        }
        // smooth follow
        if (pointer) {
            smoothX += (pointer.x - smoothX) * Math.min(1, SMOOTH_K * dt);
            smoothY += (pointer.y - smoothY) * Math.min(1, SMOOTH_K * dt);
        }
    }

    function currentAction() {
        if (!active) return null;
        const act = TOUCH_ACTIONS[active];
        if (!act) return null;
        return mode === 'tongue' ? (act.tongue || act.hand) : act.hand;
    }

    // draw(ctx, skinTone): render the hand or tongue visual at the active zone
    function draw(ctx, skinTone) {
        if (!pressing || !active) return;
        const z = zones.find(z => z.key === active);
        if (!z) return;
        const act = currentAction();
        const skin = skinTone?.skin || '#f7cdd2';
        const line = skinTone?.line || '#b25a72';

        ctx.save();
        if (mode === 'tongue') {
            drawTongueAction(ctx, act, z, skin, line);
        } else {
            drawHandAction(ctx, act, z, skin, line);
        }
        ctx.restore();
    }

    function drawHandAction(ctx, act, z, skin, line) {
        const px = smoothX, py = smoothY;
        const LW = 2.0;  // MDRG thick outlines

        switch (act) {
            case 'grab': {
                // cupping hand with fingers pressing in
                ctx.save(); ctx.translate(px, py);
                // palm
                ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 4.5, 0, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW; ctx.stroke();
                // fingers curling in (squeeze animation)
                const curl = phase * 0.6;
                for (let k = 0; k < 4; k++) {
                    const a = -0.8 + k * 0.5 + curl;
                    const fx = Math.cos(a) * 6.5, fy = Math.sin(a) * 5.5;
                    ctx.beginPath(); ctx.ellipse(fx, fy, 2.4, 1.3, a, 0, Math.PI * 2);
                    ctx.fillStyle = skin; ctx.fill();
                    ctx.strokeStyle = line; ctx.lineWidth = LW * 0.7; ctx.stroke();
                }
                // thumb
                ctx.beginPath(); ctx.ellipse(-4, -4.5, 1.6, 3.2, -0.5, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW * 0.7; ctx.stroke();
                ctx.restore();
                break;
            }
            case 'pinch': {
                // thumb and index finger pinching toward each other
                ctx.save(); ctx.translate(px, py);
                const gap = 3.5 * (1 - phase * 0.7);
                // index finger
                ctx.beginPath(); ctx.ellipse(gap, -1, 2.2, 1.0, 0.2, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW * 0.7; ctx.stroke();
                // thumb
                ctx.beginPath(); ctx.ellipse(-gap, 1, 2.0, 1.2, -0.2, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW * 0.7; ctx.stroke();
                // other fingers curled back
                for (let k = 0; k < 3; k++) {
                    ctx.beginPath(); ctx.ellipse(-2 + k * 1.5, 4, 1.4, 0.8, 0, 0, Math.PI * 2);
                    ctx.fillStyle = skin; ctx.fill();
                    ctx.strokeStyle = line; ctx.lineWidth = LW * 0.5; ctx.stroke();
                }
                ctx.restore();
                break;
            }
            case 'rub': {
                // flat hand sliding side to side
                const slide = (phase - 0.5) * 4;
                ctx.save(); ctx.translate(px + slide, py);
                // flat palm
                ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.5, 0, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW; ctx.stroke();
                // fingers together
                for (let k = 0; k < 4; k++) {
                    ctx.beginPath(); ctx.ellipse(5 + k * 0.3, -1.5 + k * 1.0, 2.8, 0.9, 0.05, 0, Math.PI * 2);
                    ctx.fillStyle = skin; ctx.fill();
                    ctx.strokeStyle = line; ctx.lineWidth = LW * 0.6; ctx.stroke();
                }
                ctx.restore();
                break;
            }
            case 'finger': {
                // two fingers, pumping in/out
                const depth = phase * 3.5;
                ctx.save(); ctx.translate(px, py);
                for (const off of [-0.9, 0.9]) {
                    ctx.beginPath();
                    ctx.moveTo(0, off);
                    ctx.lineTo(depth + 3, off);
                    ctx.lineWidth = 1.6; ctx.strokeStyle = line; ctx.lineCap = 'round'; ctx.stroke();
                    // fingertip
                    ctx.beginPath(); ctx.ellipse(depth + 3, off, 1.3, 0.9, 0, 0, Math.PI * 2);
                    ctx.fillStyle = skin; ctx.fill();
                    ctx.strokeStyle = line; ctx.lineWidth = LW * 0.6; ctx.stroke();
                }
                // knuckles / palm behind
                ctx.beginPath(); ctx.ellipse(-2, 0, 3.5, 3, 0, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW * 0.8; ctx.stroke();
                ctx.restore();
                break;
            }
            case 'pat': {
                // flat open hand coming down gently
                const hover = (1 - phase) * 3;
                ctx.save(); ctx.translate(px, py - hover);
                ctx.beginPath(); ctx.ellipse(0, 0, 6, 4, 0, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW; ctx.stroke();
                for (let k = 0; k < 4; k++) {
                    ctx.beginPath(); ctx.ellipse(5.5, -2.2 + k * 1.4, 2.5, 0.8, 0, 0, Math.PI * 2);
                    ctx.fillStyle = skin; ctx.fill();
                    ctx.strokeStyle = line; ctx.lineWidth = LW * 0.6; ctx.stroke();
                }
                // thumb
                ctx.beginPath(); ctx.ellipse(-3, -4, 1.4, 2.8, -0.4, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW * 0.6; ctx.stroke();
                ctx.restore();
                break;
            }
            case 'hold': {
                // interlocked fingers
                ctx.save(); ctx.translate(px, py);
                // their hand
                ctx.beginPath(); ctx.ellipse(-2, 0, 4, 3.5, 0, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW; ctx.stroke();
                // your hand (slightly different shade)
                const yourSkin = shadeHex(skin, -15);
                ctx.beginPath(); ctx.ellipse(2, 0, 4, 3.5, 0, 0, Math.PI * 2);
                ctx.fillStyle = yourSkin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW; ctx.stroke();
                // interlocked finger bumps
                for (let k = 0; k < 4; k++) {
                    const side = k % 2 === 0 ? -1 : 1;
                    const col = side < 0 ? skin : yourSkin;
                    ctx.beginPath(); ctx.ellipse(k * 1.8 - 2.7, -3.5, 1.3, 1.0, 0, 0, Math.PI * 2);
                    ctx.fillStyle = col; ctx.fill();
                    ctx.strokeStyle = line; ctx.lineWidth = LW * 0.5; ctx.stroke();
                }
                ctx.restore();
                break;
            }
            case 'open': {
                // finger pulling down on lower lip / jaw
                const openAmt = phase * 0.8;
                ctx.save(); ctx.translate(px, py + openAmt * 3);
                ctx.beginPath(); ctx.ellipse(0, 0, 1.6, 1.0, 0, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW * 0.7; ctx.stroke();
                // finger shaft going down
                ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(0, 5);
                ctx.lineWidth = 1.4; ctx.strokeStyle = line; ctx.lineCap = 'round'; ctx.stroke();
                ctx.restore();
                break;
            }
            case 'caress': {
                // gentle flat palm sliding
                const slide = Math.sin(phase * Math.PI) * 2;
                ctx.save(); ctx.translate(px + slide * 0.5, py + slide);
                ctx.beginPath(); ctx.ellipse(0, 0, 5, 3.5, 0.15, 0, Math.PI * 2);
                ctx.fillStyle = skin; ctx.fill();
                ctx.strokeStyle = line; ctx.lineWidth = LW; ctx.stroke();
                for (let k = 0; k < 4; k++) {
                    ctx.beginPath(); ctx.ellipse(4.5, -1.8 + k * 1.2, 2.2, 0.75, 0, 0, Math.PI * 2);
                    ctx.fillStyle = skin; ctx.fill();
                    ctx.strokeStyle = line; ctx.lineWidth = LW * 0.5; ctx.stroke();
                }
                ctx.restore();
                break;
            }
        }
    }

    function drawTongueAction(ctx, act, z, skin, line) {
        const px = smoothX, py = smoothY;
        const tongueColor = '#e85880';
        const tongueLine = '#a83050';
        const LW = 1.8;

        // NO head shown for tongue mode — just the tongue itself
        switch (act) {
            case 'lick': {
                // flat tongue sliding side to side
                const slide = (phase - 0.5) * 5;
                ctx.save(); ctx.translate(px + slide, py);
                ctx.beginPath();
                ctx.moveTo(-4, 0);
                ctx.quadraticCurveTo(-2, -2.5, 3, -1.5);
                ctx.quadraticCurveTo(5.5, -0.5, 5, 0.5);
                ctx.quadraticCurveTo(4, 2.5, -1, 2);
                ctx.quadraticCurveTo(-4, 1.5, -4, 0);
                ctx.closePath();
                ctx.fillStyle = tongueColor; ctx.fill();
                ctx.strokeStyle = tongueLine; ctx.lineWidth = LW; ctx.stroke();
                // center crease
                ctx.beginPath(); ctx.moveTo(-2, 0.2); ctx.quadraticCurveTo(1, -0.3, 4, 0.3);
                ctx.strokeStyle = tongueLine; ctx.lineWidth = 0.5; ctx.stroke();
                // saliva sheen
                ctx.beginPath(); ctx.ellipse(1, -0.5, 2, 0.8, 0.1, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill();
                ctx.restore();
                break;
            }
            case 'suck': {
                // tongue wrapped around, lips pursed (no face — just lips + tongue)
                ctx.save(); ctx.translate(px, py);
                // lips circle
                ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 3.5, 0, 0, Math.PI * 2);
                ctx.fillStyle = '#d44a6a'; ctx.fill();
                ctx.strokeStyle = tongueLine; ctx.lineWidth = LW; ctx.stroke();
                // inner mouth
                const openAmt = 0.5 + phase * 0.3;
                ctx.beginPath(); ctx.ellipse(0, 0, 3 * openAmt, 2.5 * openAmt, 0, 0, Math.PI * 2);
                ctx.fillStyle = '#8a1030'; ctx.fill();
                // tongue curling
                ctx.beginPath();
                ctx.moveTo(-2, 1.5); ctx.quadraticCurveTo(0, -1 - phase * 2, 2, 1.5);
                ctx.lineWidth = 2.5; ctx.strokeStyle = tongueColor; ctx.lineCap = 'round'; ctx.stroke();
                ctx.restore();
                break;
            }
            case 'eat': {
                // tongue pushing in, lapping motion
                const depth = phase * 4;
                ctx.save(); ctx.translate(px, py);
                // tongue body
                ctx.beginPath();
                ctx.moveTo(-3, -1);
                ctx.quadraticCurveTo(-1, -3, 2 + depth, -2);
                ctx.quadraticCurveTo(4 + depth, 0, 2 + depth, 2);
                ctx.quadraticCurveTo(-1, 3, -3, 1);
                ctx.closePath();
                ctx.fillStyle = tongueColor; ctx.fill();
                ctx.strokeStyle = tongueLine; ctx.lineWidth = LW; ctx.stroke();
                // tip curl
                ctx.beginPath();
                ctx.moveTo(2 + depth, -1); ctx.quadraticCurveTo(4 + depth, 0, 2 + depth, 1);
                ctx.strokeStyle = tongueLine; ctx.lineWidth = 0.6; ctx.stroke();
                // sheen
                ctx.beginPath(); ctx.ellipse(depth * 0.5, 0, 2.5, 1, 0, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
                ctx.restore();
                break;
            }
            case 'kiss': {
                // lips pressed, slight pucker
                ctx.save(); ctx.translate(px, py);
                // outer lips
                ctx.beginPath(); ctx.ellipse(0, 0, 4, 3, 0, 0, Math.PI * 2);
                ctx.fillStyle = '#d44a6a'; ctx.fill();
                ctx.strokeStyle = tongueLine; ctx.lineWidth = LW; ctx.stroke();
                // pucker line
                const pucker = phase * 0.4;
                ctx.beginPath(); ctx.moveTo(-2.5 + pucker, 0); ctx.quadraticCurveTo(0, -0.6, 2.5 - pucker, 0);
                ctx.quadraticCurveTo(0, 0.6, -2.5 + pucker, 0);
                ctx.fillStyle = '#8a1030'; ctx.fill();
                ctx.restore();
                break;
            }
        }
    }

    // returns jiggle impulse info for bodyPhysics integration
    function jiggleImpulse() {
        if (!pressing || !active || phase < 0.1) return null;
        const act = currentAction();
        // grab and pinch produce jiggle forces
        if (['grab', 'pinch', 'pat'].includes(act)) {
            const z = zones.find(z => z.key === active);
            if (!z) return null;
            const dx = smoothX - z.cx;
            const dy = smoothY - z.cy;
            const force = act === 'pat' ? 2.0 * phase : 1.5 * phase;
            return { zone: active, force, dx: dx * 0.3, dy: dy * 0.3 };
        }
        return null;
    }

    function toggleMode() {
        mode = mode === 'hand' ? 'tongue' : 'hand';
        // if current zone doesn't support tongue, deactivate
        if (active && mode === 'tongue') {
            const act = TOUCH_ACTIONS[active];
            if (!act || !act.tongue) { active = null; pressing = false; }
        }
        return mode;
    }

    function getMode() { return mode; }
    function getActive() { return active; }
    function isActive() { return pressing && !!active; }
    function getPhase() { return phase; }

    return {
        registerZones, clearZones, hitTest, pointerDown, pointerMove, pointerUp,
        step, draw, jiggleImpulse, toggleMode, getMode, getActive,
        isActive, getPhase, currentAction,
    };
}

// helper (duplicated from anatomy.js to avoid circular dep)
function shadeHex(hex, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const c = v => Math.max(0, Math.min(255, v + amt));
    return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
