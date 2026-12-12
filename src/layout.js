// Panel layout (v4.9). The one place that says which tab and which section every control lives in.
//
// The controls themselves are still created (and wired) by index.js and extrasUi.js; this module only moves
// the finished nodes into a cleaner set of tabs once everything is mounted. Bindings are by element id, so
// moving a node never breaks it. Anything the layout does not mention is NOT lost: it is collected into a
// "More" section at the end of Settings and reported in the console, so a future control can never vanish.
//
// Item forms inside a section:
//   'some_id'                 the control's own row (its <label class="sillyxray-q">, or the element itself)
//   { el: 'id' }              the element itself, never its label (buttons, rows, notes, containers)
//   { label: 'text', count? } a small sub-heading (count = id of a live counter span to show beside it)
//   { note: 'text' }          a hint line
//   { adopt: 'id', text }     a control from the Extensions drawer, re-labelled for the panel
//
// Pure data + one DOM function. TAB_ORDER in qol.js must match the tab ids here.

export const LAYOUT = [
    { id: 'play', icon: '▶', label: 'Play', keep: true },          // built in index.js, left as it is
    { id: 'touch', icon: '💬', label: 'Touch', keep: true },        // built in index.js (the Mood block moves to the Mood tab)
    {
        id: 'scene', icon: '👥', label: 'Scene', sections: [
            { icon: '👥', title: 'People', open: true, items: [
                { el: 'sillyxray_identity' },
                { adopt: 'sillyxray_giverpron', text: 'Giver pronouns' },
                { adopt: 'sillyxray_takerpron', text: 'Receiver pronouns' },
                'sillyxray_qasreceiver',
            ] },
            { icon: '🛏', title: 'Position', open: true, items: [
                'sxr_pose_row', { el: 'sxr_pose_note' },
                { el: 'sillyxray_scenerow' },
                'sillyxray_qautoaim',
            ] },
            { icon: '💾', title: 'Saved scenes', items: [{ el: 'sxr_slots_box' }] },
            { icon: '🫂', title: 'Group scene (more people)', items: [
                'sxg_on', { el: 'sxg_list' },
                { el: 'sxg_add' }, { el: 'sxg_form' }, { el: 'sxg_form_note' },
                { label: 'Turns' },
                { el: 'sxg_swap_g' }, { el: 'sxg_wildout' }, { el: 'sxg_order' },
            ] },
        ],
    },
    {
        id: 'body', icon: '🧍', label: 'Bodies', sections: [
            { icon: '🔵', title: 'Giver', open: true, items: [
                'sillyxray_qhim', 'sillyxray_uchim',
                'sillyxray_qsize', 'sillyxray_qgirth', 'sillyxray_cocktype', 'sillyxray_strapcolor', 'sillyxray_qfirm',
                'sillyxray_qfinger', 'sillyxray_qtongue',
                'sxr_gm_grace',
            ] },
            { icon: '🩷', title: 'Receiver', open: true, items: [
                'sillyxray_qher', 'sillyxray_ucher', 'sillyxray_lip', 'sillyxray_qbreast',
                'sillyxray_qrcock', 'sillyxray_qrgirth', 'sillyxray_rcocktype',
                'sxr_gm_rrace',
                { adopt: 'sillyxray_jiggle', text: 'Body jiggle' },
            ] },
            { icon: '🩻', title: 'Inside (canal & womb)', items: [
                'sillyxray_qtight', 'sillyxray_qlen',
                { adopt: 'sillyxray_jelly', text: 'Wall damping' },
                'sillyxray_qvirgin', { adopt: 'sillyxray_blood', text: 'Blood when the hymen breaks', ctx: 'vag' },
                'sillyxray_qcervixpen', 'sillyxray_qwomb',
                { adopt: 'sillyxray_wombcap', text: 'Womb capacity (%)', ctx: 'vag' },
                { note: 'Min / max for every number box are in the Extensions drawer (Slider limits).' },
            ] },
            { icon: '🌿', title: 'Phalaean', ctx: 'phal', items: [
                { el: 'sxr_ph_none' },
                'sxr_ph_bond', 'sxr_ph_scentc', 'sxr_ph_tmode', 'sxr_ph_wmode', 'sxr_ph_gsheath', 'sxr_ph_rsheath', 'sxr_ph_rtend', 'sxr_ph_main', 'sxr_ph_tlen',
                { note: 'Bond 0 = dislikes the mate (a little clear fluid), 50 = happy (a normal load), 100 = truly loves (4x amount, 2x thickness), with the scent 5x / 3x. In between is interpolated. Tendrils feel everything but only the main cock can cum.' },
            ] },
        ],
    },
    {
        id: 'fluids', icon: '💦', label: 'Fluids', sections: [
            { icon: '🥛', title: 'Cum', open: true, items: [
                'sillyxray_qcumflation', 'sxr_ld_size', 'sxr_ld_visc', 'sillyxray_qcumamt', 'sillyxray_cumcolor', 'sillyxray_qfluidphys',
                { note: 'Load size is how much goes in (and fills the womb); splash size only changes how big it looks outside. Thick fluid hangs in strands, thin fluid runs in drops. Phalaean bond multiplies both.' },
            ] },
            { icon: '💧', title: 'Leaking, precum & piss', items: [
                'sxr_lk_show', 'sxr_lk_strand', 'sxr_lk_pud', 'sxr_lk_plug', 'sxr_lk_rate', 'sxr_lk_thr', 'sxr_lk_pre', 'sxr_lk_preamt',
                'sillyxray_qpiss',
            ] },
        ],
    },
    {
        id: 'mood', icon: '🌶', label: 'Mood', sections: [
            { icon: '⚡', title: 'Quick presets', open: true, items: [{ el: 'sxr_presets' }] },
            { icon: '🎭', title: 'Mood & setting', open: true, items: [
                { label: 'Mood' }, { el: 'sxr_tones' },
                'sxs_dyn', 'sxr_loc',
                { note: 'Everything here is added to every report until you change it. The mood also nudges how fast arousal builds.' },
            ] },
            { icon: '🌶', title: 'Spice, props & magic', open: true, items: [
                { label: 'Spice', count: 'sxs_count' }, { el: 'sxs_toggles' }, { el: 'sxs_surprise' },
                { label: 'Props' }, { el: 'sxr_gm_props' },
                { label: 'Enchantments' }, { el: 'sxr_gm_ench' },
            ] },
            { icon: '🎯', title: 'Games & dares', items: [
                'sxr_gm_edge', 'sxr_gm_release',
                'sxr_gm_spot', 'sxr_gm_spotmove',
                'sxr_gm_sync',
                { label: 'Dare deck' }, { el: 'sxs_dare' }, { el: 'sxs_dareout' },
            ] },
            { icon: '📝', title: 'Extra report text', items: [
                { label: 'Extra things the giver did' }, { el: 'sillyxray_customgiver' },
                { label: 'Extra things the receiver did' }, { el: 'sillyxray_customreceiver' },
                { label: 'OOC note (not an action by either character)' }, { el: 'sillyxray_oocnote' },
                { note: 'Added to every report that is sent.' },
            ] },
        ],
    },
    {
        id: 'settings', icon: '⚙', label: 'Settings', sections: [
            { icon: '♥', title: 'Arousal & finishing', open: true, items: [
                'sillyxray_qautoorg', 'sillyxray_qarousal',
                'sxr_pl_gar', 'sxr_pl_gauto', 'sxr_pl_grate',
                'sxr_pl_spank', 'sillyxray_qautospank', 'sxr_touchhands', 'sillyxray_qtimespeed',
                { adopt: 'sillyxray_automode', text: 'Auto mode (the device strokes on its own)' },
            ] },
            { icon: '⚡', title: 'Stamina & comfort', items: [
                'sxg_sta_on', 'sxg_sta_rate', 'sxg_com_on',
                { note: 'Rates are new and untuned: adjust by feel.' },
                { el: 'sxg_rest' },
            ] },
            { icon: '🎨', title: 'View & effects', items: [
                'sillyxray_xtheme', 'sillyxray_bgtheme', 'sillyxray_fillmode', 'sillyxray_fillcolor',
                'sillyxray_qglow', 'sillyxray_qwet', 'sillyxray_qoil', 'sillyxray_qhearts', 'sillyxray_qshake', 'sillyxray_qstomach',
                'sillyxray_qvisbg', 'sillyxray_qvisprops', 'sillyxray_qviscards',
            ] },
            { icon: '🖼️', title: 'Interface & accessibility', items: [
                'sxr_ui_theme', 'sxr_ui_deco', 'sxr_perf', { el: 'sxr_perf_note' }, 'sxr_ui_compact', 'sxr_ui_fx', 'sxr_ui_hap',
                'sxa_scale', 'sxa_motion', 'sxa_big', 'sxa_keys', { el: 'sxa_keys_note' },
            ] },
            { icon: '🏆', title: 'Stats & achievements', items: [
                { el: 'sxr_stats' },
                { label: 'Achievements', count: 'sxs_ach_n' }, { el: 'sxs_ach' },
                { label: 'Badges' }, { el: 'sxr_badges' },
            ] },
            { icon: '📨', title: 'Sending & help', items: [
                'sxr_editsend', 'sxr_replen',
                { note: 'How reports reach the chat (inject, send, or into your message box) and the prompts are in the Extensions drawer.' },
                { el: 'sxr_tour_row' },
                { el: 'sxr_debug_row' },
            ] },
            { icon: '🧰', title: 'Preview & backup', items: [
                { el: 'sxq_preview' }, { el: 'sxq_out' }, { el: 'sxq_export' }, { el: 'sxq_io' },
            ] },
        ],
    },
];

export const TAB_IDS = LAYOUT.map(t => t.id);

// Old tab names (v4.8 and earlier) and where their content went, for a saved dockPane.
export const OLD_PANES = { fun: 'mood', spice: 'mood', group: 'scene', more: 'settings' };
export function migratePane(name) {
    if (TAB_IDS.includes(name)) return name;
    return OLD_PANES[name] || 'play';
}

/** Every element id the layout places (for tests). */
export function layoutIds() {
    const ids = [];
    for (const t of LAYOUT) for (const sec of t.sections || []) for (const it of sec.items) {
        if (typeof it === 'string') ids.push(it);
        else if (it.el) ids.push(it.el);
        else if (it.adopt) ids.push(it.adopt);
    }
    return ids;
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * Rebuild the dock: one tab per LAYOUT entry, each section an accordion. Returns
 * { placed, missing, leftovers } so the caller can log anything unexpected.
 */
export function applyLayout($) {
    const body = $('#sxr_dock_body'), tabs = $('#sxr_tabs');
    if (!body.length || !tabs.length) return { placed: 0, missing: [], leftovers: 0 };
    const missing = [];
    let placed = 0;

    // the row that holds a control: its own label / row wrapper inside the dock or the drawer, else itself
    const rowOf = el => {
        const $el = $(el);
        const row = $el.closest('label.sillyxray-q, div.sillyxray-q, label.checkbox_label');
        return row.length ? row : $el;
    };
    const adopt = (id, text) => {
        const el = document.getElementById(id);
        if (!el) return null;
        const $el = $(el);
        const old = $el.closest('label');
        const isCheck = el.type === 'checkbox';
        const row = $('<label class="sillyxray-q"></label>');
        if (isCheck) row.append($el, document.createTextNode(' ' + text));
        else row.append(document.createTextNode(text + ' '), $el);
        // the drawer used a separate <label> in front of the control: remove it so the drawer has no stray caption
        if (old.length && old[0] !== row[0]) old.remove();
        else { const prev = $el.data('sxrCaption'); if (prev) $(prev).remove(); }
        $el.removeClass('text_pole');
        return row;
    };

    const newPanes = [];
    for (const tab of LAYOUT) {
        if (tab.keep) continue;
        const pane = $(`<div class="sxr-pane" data-pane="${tab.id}" style="display:none;"></div>`);
        for (const sec of tab.sections) {
            const acc = $(`<details class="sx-acc"${sec.open ? ' open' : ''}${sec.ctx ? ` data-ctx="${sec.ctx}"` : ''}><summary><span class="sx-acc-i">${sec.icon}</span><span class="sx-acc-t">${esc(sec.title)}</span></summary></details>`);
            const box = $('<div class="sx-acc-body sxr-sec"></div>').appendTo(acc);
            for (const it of sec.items) {
                if (typeof it === 'string') {
                    const el = document.getElementById(it);
                    if (!el) { missing.push(it); continue; }
                    box.append(rowOf(el)); placed++;
                } else if (it.el) {
                    const el = document.getElementById(it.el);
                    if (!el) { missing.push(it.el); continue; }
                    // buttons and selects that sit in a small row move with their row, so they stay side by side
                    const row = $(el).closest('.sxg-row, .sx-rowline, #sxr_dare_row');
                    box.append(row.length && !row.closest('.sxr-sec').length ? row : el); placed++;
                } else if (it.adopt) {
                    const row = adopt(it.adopt, it.text);
                    if (!row) { missing.push(it.adopt); continue; }
                    if (it.ctx) row.attr('data-ctx', it.ctx);
                    box.append(row); placed++;
                } else if (it.label) {
                    const lab = $(`<div class="sx-label">${esc(it.label)} </div>`).appendTo(box);
                    if (it.count) { const c = document.getElementById(it.count); if (c) lab.append(c); }
                }
                else if (it.note) box.append(`<div class="sxr-note">${esc(it.note)}</div>`);
            }
            pane.append(acc);
        }
        newPanes.push(pane);
    }

    // touch: the mood picker moved to the Mood tab, drop its now-empty accordion
    $('#sxr_dock_body .sxr-pane[data-pane="touch"] details.sx-acc').each(function () {
        if (!$(this).find('.sx-acc-body').children().length || !$(this).find('[id]').length) $(this).remove();
    });

    // everything still in the old panes that carries an id would otherwise be lost: keep it reachable
    const oldPanes = body.children('.sxr-pane').filter(function () { return !['play', 'touch'].includes(this.dataset.pane); });
    const leftoverBox = $('<div class="sx-acc-body sxr-sec"></div>');
    oldPanes.find('[id]').each(function () {
        if ($(this).parents('[id]').filter((_, p) => oldPanes.find(p).length).length) return;   // inside another kept element
        if (/^(INPUT|SELECT|TEXTAREA)$/.test(this.tagName) || $(this).is('.menu_button') || this.children.length) leftoverBox.append(rowOf(this));
    });
    oldPanes.remove();
    for (const p of newPanes) body.append(p);
    const leftovers = leftoverBox.children().length;
    if (leftovers) {
        const acc = $('<details class="sx-acc"><summary><span class="sx-acc-i">➕</span><span class="sx-acc-t">More</span></summary></details>').append(leftoverBox);
        body.children('.sxr-pane[data-pane="settings"]').append(acc);
    }

    // tabs, in LAYOUT order
    tabs.empty();
    for (const t of LAYOUT) tabs.append(`<div class="sxr-tab" data-pane="${t.id}" role="tab" tabindex="0" title="${esc(t.label)} (Alt+${TAB_IDS.indexOf(t.id) + 1})"><span class="sx-ti">${t.icon}</span><span class="sx-tl">${esc(t.label)}</span></div>`);
    tabs.find('.sxr-tab[data-pane="touch"]').append('<i id="sxr_tray_n" class="sx-badge"></i>');
    return { placed, missing, leftovers };
}
