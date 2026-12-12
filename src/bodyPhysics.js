// bodyPhysics.js — Generalized soft-body jiggle system for MDRG-style interactions.
// Each body part is a 2D spring-damper that displaces from its rest position.
// Replaces the ad-hoc breast springs in renderLove.js (BR array) and the
// impact spring in renderSide.js with one unified system.

export function createBodyPhysics() {
    const parts = {};          // keyed by name: breastL, breastR, buttL, buttR, belly, …

    function addPart(name, opts = {}) {
        parts[name] = {
            // tuning
            mass:        opts.mass        ?? 1.0,
            stiffness:   opts.stiffness   ?? 200,
            damping:     opts.damping     ?? 0.85,
            maxDisplace: opts.maxDisplace ?? 8,
            gravityX:    opts.gravityX    ?? 0,
            gravityY:    opts.gravityY    ?? 0.4,   // subtle sag
            // state
            x: 0, y: 0,        // displacement from rest
            vx: 0, vy: 0,
            // pull tracking (for grab-and-drag)
            pullX: 0, pullY: 0, pulling: false,
        };
    }

    // one-shot kick (slap, thrust impact, poke)
    function impulse(name, fx, fy) {
        const p = parts[name]; if (!p) return;
        p.vx += fx / p.mass;
        p.vy += fy / p.mass;
    }

    // sustained force while holding (grab / squeeze)
    function pull(name, tx, ty) {
        const p = parts[name]; if (!p) return;
        p.pullX = tx; p.pullY = ty; p.pulling = true;
    }

    function releasePull(name) {
        const p = parts[name]; if (!p) return;
        p.pulling = false; p.pullX = 0; p.pullY = 0;
    }

    // convenience: symmetric thrust impact on paired parts
    function thrustImpact(force, dir) {
        // dir: {x, y} normalized — direction the thrust is coming from
        const fx = force * (dir?.x ?? 0);
        const fy = force * (dir?.y ?? -1);
        // breasts bounce opposite to thrust
        impulse('breastL', -fx * 0.6, -fy * 0.7);
        impulse('breastR', -fx * 0.6, -fy * 0.7);
        // butt jiggles with thrust
        impulse('buttL',  fx * 0.5, fy * 0.4);
        impulse('buttR',  fx * 0.5, fy * 0.4);
        // belly absorbs a little
        impulse('belly',  fx * 0.2, fy * 0.15);
    }

    function step(dt) {
        for (const name in parts) {
            const p = parts[name];
            // spring force toward rest (0,0)
            let ax = -p.stiffness * p.x;
            let ay = -p.stiffness * p.y;
            // gravity bias
            ax += p.gravityX * p.mass * 60;
            ay += p.gravityY * p.mass * 60;
            // pull force (spring toward pull target)
            if (p.pulling) {
                const pullK = p.stiffness * 1.4;
                ax += pullK * (p.pullX - p.x);
                ay += pullK * (p.pullY - p.y);
            }
            // integrate
            p.vx = (p.vx + ax / p.mass * dt) * p.damping;
            p.vy = (p.vy + ay / p.mass * dt) * p.damping;
            // clamp velocity
            const sp = Math.hypot(p.vx, p.vy);
            if (sp > 120) { p.vx *= 120 / sp; p.vy *= 120 / sp; }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            // clamp displacement
            const d = Math.hypot(p.x, p.y);
            if (d > p.maxDisplace) { p.x *= p.maxDisplace / d; p.y *= p.maxDisplace / d; }
        }
    }

    function offset(name) {
        const p = parts[name];
        return p ? { x: p.x, y: p.y } : { x: 0, y: 0 };
    }

    function velocity(name) {
        const p = parts[name];
        return p ? { x: p.vx, y: p.vy } : { x: 0, y: 0 };
    }

    function reset() {
        for (const name in parts) {
            const p = parts[name];
            p.x = 0; p.y = 0; p.vx = 0; p.vy = 0;
            p.pulling = false; p.pullX = 0; p.pullY = 0;
        }
    }

    function hasPart(name) { return !!parts[name]; }

    return { addPart, impulse, pull, releasePull, thrustImpact, step, offset, velocity, reset, hasPart };
}

// Pre-configured setups for common body types
export function setupFemaleBody(physics, opts = {}) {
    const breastSize = opts.breastSize ?? 1.0;
    physics.addPart('breastL', {
        mass: 1.2 * breastSize,
        stiffness: 180,
        damping: 0.82,
        maxDisplace: 7 * breastSize,
        gravityY: 0.5 * breastSize,
    });
    physics.addPart('breastR', {
        mass: 1.2 * breastSize,
        stiffness: 180,
        damping: 0.82,
        maxDisplace: 7 * breastSize,
        gravityY: 0.5 * breastSize,
    });
    physics.addPart('buttL', {
        mass: 1.6,
        stiffness: 220,
        damping: 0.78,
        maxDisplace: 5,
        gravityY: 0.3,
    });
    physics.addPart('buttR', {
        mass: 1.6,
        stiffness: 220,
        damping: 0.78,
        maxDisplace: 5,
        gravityY: 0.3,
    });
    physics.addPart('belly', {
        mass: 2.0,
        stiffness: 300,
        damping: 0.90,
        maxDisplace: 3,
        gravityY: 0.2,
    });
}

export function setupMaleBody(physics) {
    // males get minimal jiggle — just pecs and belly
    physics.addPart('breastL', { mass: 0.8, stiffness: 350, damping: 0.88, maxDisplace: 2, gravityY: 0.1 });
    physics.addPart('breastR', { mass: 0.8, stiffness: 350, damping: 0.88, maxDisplace: 2, gravityY: 0.1 });
    physics.addPart('belly',   { mass: 1.5, stiffness: 350, damping: 0.92, maxDisplace: 2, gravityY: 0.15 });
}
