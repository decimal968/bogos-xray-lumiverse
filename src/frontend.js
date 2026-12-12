// Spindle frontend entry for Bogos X-Ray.
import css from './style.css' with { type: 'text' };
import { bind, unbind, toastr } from './lumiverse.js';
import { start } from './index.js';

export function setup(ctx) {
    bind(ctx);
    // the backend keeps injected prompts in memory: start every page load from a clean slate
    try { ctx.sendToBackend({ type: 'clear_all' }); } catch { /* backend not up yet */ }
    let dispose = null, dead = false;
    start({ css }).then(d => { if (dead) d?.(); else { dispose = d; console.info('[Bogos X-Ray] loaded'); toastr.info('Loaded. Tap the 🛸 button to open it.', 'Bogos X-Ray'); } })
        .catch(e => console.error('[Bogos X-Ray] failed to start', e));
    return () => {
        dead = true;
        try { dispose?.(); } catch { /* ignore */ }
        try { ctx.sendToBackend({ type: 'clear_all' }); } catch { /* ignore */ }
        unbind();
        try { ctx.dom?.cleanup?.(); } catch { /* ignore */ }
    };
}
