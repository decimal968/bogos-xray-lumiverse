// Guide, first-run tour, settings search, tab swipe and the edit-before-send box (v5.0).
// GUIDE and TOUR are plain data; the mount functions only build DOM inside the panel and call back into `api`.

export const GUIDE = [
    { id: 'start', icon: '👋', title: 'Getting started', body: [
        'Open the scene from the ✨ wand menu: <b>X-Ray Scene</b>. The picture is on top, the controls are in the tabs underneath, and the buttons at the bottom send what happened to the chat.',
        'New scenes start <b>From Behind</b>, with a man and a woman and one hole. Change the people in <b>Scene › People</b> and the position in the drop-down at the top.',
        '<b>Drag anywhere on the picture</b> to move. Line the tip up with the hole and push toward it to go in; pull back to come out. With <b>Auto-aim</b> on (Scene › Position) it slides into the hole for you.',
        'The 🩻 button shows or hides the inside view. With it off you only see the outside of the bodies.',
    ] },
    { id: 'holes', icon: '⇅', title: 'Switching holes', body: [
        'When the receiver has both holes, a <b>⇅ button</b> sits in the top-right corner of the picture. Tap it to switch between the pussy and the ass. You can also pick the hole in <b>Scene › Position › Into</b>.',
        '<b>From Behind:</b> you can also pull all the way out and move <b>up</b> to reach the ass, or <b>down</b> to go back.',
        'Each hole keeps everything done to it while you switch, and while you change position: how open it is, the cum inside it, a filled womb or stomach.',
        'The hole you are in is drawn bright; the other one is drawn faint behind it, so you can still see the womb or stomach you filled.',
        '<b>The ass goes all the way up.</b> Past the rectum it follows the bowel up to the stomach: a long enough cock (about 16 inches From Behind) can push right into it. The X-ray window stretches to show the whole way.',
    ] },
    { id: 'finish', icon: '💦', title: 'Finishing and fluids', body: [
        'The big buttons in <b>Play</b> make the giver, the receiver or both finish. Where it lands is tracked from where the device actually is.',
        'Cum fills the hole first. In the pussy it can go on into the womb; up the ass it travels up the bowel into the stomach, filling it like a liquid with a level surface.',
        '<b>Cumflation</b> (Fluids › Cum) decides what happens when it gets full. <b>Off</b>: the body never swells. The womb fills up to its capacity and everything after that pours back out; the stomach stays its normal size and the rest backs up and pours out of the ass. <b>On</b>: the stomach stretches and the belly swells as it fills.',
        '🫳 Squeeze pushes it out, 🔌 Plug keeps it in, 🧻 Clean wipes the outside.',
    ] },
    { id: 'send', icon: '➤', title: 'Sending to the chat', body: [
        '<b>Nothing reaches the chat until you press End &amp; Send.</b> It turns everything since the last send into a short report for the AI to write about: every hole and every position you used, in order. How it reaches the chat is set in the Extensions drawer (inject invisibly, send and generate, or put it in your message box); you can also turn on auto-send after a few idle seconds there.',
        '<b>Edit before sending</b> (Settings › Sending) shows the report first so you can change any word. <b>Report length</b> next to it: short, normal or detailed.',
        '<b>⏺ Live</b> sends a report every few seconds while you play and shows the replies as speech. <b>⏺ Rec</b> records until you stop.',
        'Anything you type in the <b>Say something</b> box in Play goes along with the next report. The Touch tab adds kisses, touches and voice lines.',
        'Preview the exact text any time in Settings › Preview &amp; backup.',
    ] },
    { id: 'tabs', icon: '🗂', title: 'What is in each tab', body: [
        '<b>Play</b>: finish buttons and quick actions. <b>Touch</b>: kisses, touches, voice lines. <b>Scene</b>: people, position, group scenes, saved scenes. <b>Bodies</b>: everything about the giver\'s and the receiver\'s body, inside and out. <b>Fluids</b>: cum, cumflation, leaking. <b>Mood</b>: mood, location, spice, props, games, dares, extra report text. <b>Settings</b>: arousal, view, interface, sending, stats.',
        'Can\'t find something? Tap <b>🔍</b> at the top and type a word.',
        'On a phone, <b>swipe left or right</b> on the controls to change tab. Tap the open tab again (or ⛶) to hide the controls and see the whole picture.',
    ] },
    { id: 'save', icon: '💾', title: 'Saving setups', body: [
        '<b>Scene › Saved scenes</b>: give the current setup a name and save it (bodies, position, hole, fluids, mood, props). Load or delete it later. Saving never touches how reports are sent or your interface settings.',
        '<b>Remember per character</b> (same section): each character (or group chat) keeps its own setup. Switching chats saves the old one and loads the new one.',
        'Settings › Preview &amp; backup exports and imports every setting at once.',
    ] },
    { id: 'tips', icon: '💡', title: 'Tips and shortcuts', body: [
        '<b>Esc</b> pauses everything. <b>Alt+1</b> to <b>Alt+7</b> open the tabs, <b>Alt+S</b> sends now, <b>Alt+P</b> next pose, <b>Alt+D</b> draws a dare.',
        'Tap the body quickly to spank; the mark appears where you tapped. Hands / tongue on press-and-hold are off by default: turn them on in Settings › Arousal &amp; finishing (then 👅 switches hands to tongue).',
        'Quick presets in Mood set several things at once (slow and romantic, rough, breeding…).',
        '<b>↶ Undo</b> (footer, or <b>Ctrl+Z</b>) rewinds the last few seconds: fill, womb, stomach and the report go back with it.',
        '<b>🧹 Clear</b> (tap twice) starts over completely: both holes emptied, the take forgotten, bodies, sizes, genders and position back to normal. Your settings, themes and achievements stay. The full wipe is in the Extensions drawer.',
        'Go deep with a long cock and the belly <b>bulges</b> (from outside, or next to the X-ray window). When the receiver finishes with you inside, the walls <b>clench</b> in waves and grip the shaft.',
        '<b>🎨</b> in the header cycles themes; each restyles the buttons too. Settings › Interface has the seasonal ones and “Match the season”.',
        'Slow phone? Settings › Interface › Performance: “Phone / battery saver” caps the frame rate and trims particles.',
    ] },
    { id: 'help', icon: '🛟', title: 'If something looks wrong', body: [
        'After updating, hard-refresh SillyTavern (Ctrl+Shift+R) so the new files load.',
        'Nothing moves when you drag: check that the device is not "None" (Scene › Position) and that the scene is not paused (⏸).',
        'Text sounds wrong: Settings › Preview shows exactly what is sent; Mood › Extra report text lets you add your own lines.',
        'Reporting a bug: Settings › Sending &amp; help › <b>🐞 Copy debug info</b> and paste it in. It holds no chat text or names.',
    ] },
];

export const TOUR = [
    { sel: '#sillyxray_canvas', title: 'This is the scene', text: 'Drag anywhere here. Line the tip up with the hole and push in; pull back to come out.' },
    { sel: '#sxr_hole_btn', title: 'Switch holes', text: 'Tap to switch between the pussy and the ass. From Behind you can also pull out and move up.', optional: true },
    { sel: '#sillyxray_finish', title: 'Finish', text: 'These make the giver, the receiver or both finish.' },
    { sel: '#sxr_tabs', title: 'Everything else', text: 'Scene, Bodies, Fluids, Mood and Settings hold every option, grouped by what it changes. Swipe on a phone.' },
    { sel: '#sxr_undo', title: 'Oops?', text: 'Undo rewinds the last few seconds. Clear (tap twice) starts the whole scene over.' },
    { sel: '#sillyxray_send', title: 'Send it', text: 'End & Send turns what you did into a report for the AI to write about.' },
    { sel: '#sxr_guide_btn', title: 'Help is always here', text: 'The guide explains everything, and 🔍 finds any setting by name. Have fun!' },
];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The guide: a scrolling sheet over the panel with a contents row. */
export function mountGuide($, api) {
    const html = `<div id="sxr_guide" class="sxr-sheet" role="dialog" aria-label="Guide" style="display:none;">
        <div class="sxr-sheet-head"><b>❔ How to use Bogos X-Ray</b><span class="sx-grow"></span>
            <div class="menu_button" id="sxr_guide_tour" role="button" tabindex="0">▶ Take the tour</div>
            <div class="sillyxray-header-btn" id="sxr_guide_close" role="button" tabindex="0" title="Close">✕</div></div>
        <div class="sxr-sheet-toc">${GUIDE.map(g => `<a href="#" data-g="${g.id}">${g.icon} ${esc(g.title)}</a>`).join('')}</div>
        <div class="sxr-sheet-body">${GUIDE.map(g => `<section id="sxr_g_${g.id}"><h3>${g.icon} ${esc(g.title)}</h3>${g.body.map(p => `<p>${p}</p>`).join('')}</section>`).join('')}</div>
    </div>`;
    $('#sillyxray_panel').append(html);
    const open = () => { $('#sxr_guide').show(); $('#sxr_guide .sxr-sheet-body').scrollTop(0); };
    const close = () => $('#sxr_guide').hide();
    $('#sxr_guide_close').on('click', close);
    $('#sxr_guide .sxr-sheet-toc').on('click', 'a', function (ev) { ev.preventDefault(); const t = document.getElementById('sxr_g_' + this.dataset.g); t?.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    $('#sxr_guide_tour').on('click', () => { close(); api.startTour(); });
    $('#sxr_guide').on('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } });
    return { open, close };
}

/** First-run tour: a spotlight ring around each target and a bubble with Next / Skip. */
export function createTour($, api) {
    let i = -1, steps = [];
    const ring = $('<div id="sxr_tour_ring" style="display:none;"></div>'), bub = $('<div id="sxr_tour_bub" role="dialog" aria-live="polite" style="display:none;"></div>');
    $('body').append(ring, bub);
    function end(done) { i = -1; ring.hide(); bub.hide(); api.done(done); }
    function show() {
        const st = steps[i]; if (!st) return end(true);
        const el = document.querySelector(st.sel);
        const r = el?.getBoundingClientRect?.();
        if (!r || !r.width) { i++; return show(); }
        const pad = 6;
        ring.css({ left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 }).show();
        bub.html(`<div class="sxr-tb-n">${i + 1} / ${steps.length}</div><b>${esc(st.title)}</b><p>${esc(st.text)}</p>
            <div class="sxr-tb-row"><div class="menu_button" data-t="skip" role="button" tabindex="0">Skip</div><div class="menu_button sx-send" data-t="next" role="button" tabindex="0">${i === steps.length - 1 ? 'Done' : 'Next ›'}</div></div>`).show();
        const bw = Math.min(300, window.innerWidth - 20), bh = bub.outerHeight() || 140;
        let top = r.bottom + 12; if (top + bh > window.innerHeight - 8) top = Math.max(8, r.top - bh - 12);
        const left = Math.max(10, Math.min(window.innerWidth - bw - 10, r.left + r.width / 2 - bw / 2));
        bub.css({ top, left, width: bw });
        bub.find('[data-t="next"]').trigger('focus');
    }
    bub.on('click', '[data-t]', function () { if (this.dataset.t === 'skip') end(false); else { i++; show(); } });
    $(window).on('resize', () => { if (i >= 0) show(); });
    $(document).on('keydown', ev => { if (i >= 0 && ev.key === 'Escape') end(false); });
    return {
        start() { steps = TOUR.slice(); i = 0;   // hidden targets are skipped when their turn comes
            api.before?.(); setTimeout(show, 60); },
        active: () => i >= 0,
    };
}

/** 🔍 find a setting: an index of every control row and section, built from the live panel. */
export function buildSearchIndex($) {
    const out = [];
    $('#sxr_dock_body .sxr-pane').each(function () {
        const pane = this.dataset.pane, tabName = $(`#sxr_tabs .sxr-tab[data-pane="${pane}"] .sx-tl`).text() || pane;
        $(this).find('details.sx-acc').each(function () {
            const sec = $(this).children('summary').find('.sx-acc-t').text().trim();
            out.push({ pane, tab: tabName, section: sec, label: sec, el: this, kind: 'section' });
            $(this).find('label.sillyxray-q, .sx-label, .menu_button[id]').each(function () {
                const label = $(this).clone().children('select,input,textarea,span[id],b[id]').remove().end().text().replace(/\s+/g, ' ').trim();
                if (label && label.length < 90) out.push({ pane, tab: tabName, section: sec, label, el: this, kind: 'control' });
            });
        });
    });
    return out;
}
export function searchIndex(index, q, max = 12) {
    const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return index.map(it => { const hay = (it.label + ' ' + it.section + ' ' + it.tab).toLowerCase(); let score = 0;
        for (const w of words) { if (!hay.includes(w)) return null; score += it.label.toLowerCase().startsWith(w) ? 3 : it.label.toLowerCase().includes(w) ? 2 : 1; }
        return { it, score: score + (it.kind === 'control' ? 0.5 : 0) }; })
        .filter(Boolean).sort((a, b) => b.score - a.score).slice(0, max).map(x => x.it);
}
export function mountSearch($, api) {
    $('#sxr_dock').prepend(`<div id="sxr_search" style="display:none;"><input id="sxr_search_in" class="text_pole" type="search" placeholder="Find a setting… (e.g. stomach, skin, cumflation)" autocomplete="off" enterkeyhint="search"><div class="sillyxray-header-btn" id="sxr_search_x" role="button" tabindex="0" title="Close">✕</div><div id="sxr_search_res" role="listbox"></div></div>`);
    let index = [];
    const close = () => { $('#sxr_search').hide(); $('#sxr_search_res').empty(); $('#sxr_search_in').val(''); };
    const open = () => { index = buildSearchIndex($); $('#sxr_search').show(); $('#sxr_search_in').trigger('focus'); };
    function go(it) {
        close(); api.setDockPane(it.pane);
        const acc = $(it.el).closest('details.sx-acc'); if (acc.length) acc[0].open = true;
        if (it.kind === 'section') it.el.open = true;
        setTimeout(() => { it.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); $(it.el).addClass('sxr-flash'); setTimeout(() => $(it.el).removeClass('sxr-flash'), 1800); }, 60);
    }
    $('#sxr_search_in').on('input', function () {
        const res = searchIndex(index, this.value), box = $('#sxr_search_res').empty();
        if (this.value.trim() && !res.length) box.append('<div class="sxr-sr-empty">Nothing found. Try another word.</div>');
        for (const it of res) $(`<div class="sxr-sr-item" role="option" tabindex="0"><span>${esc(it.label)}</span><i>${esc(it.tab)} › ${esc(it.section)}</i></div>`).on('click keydown', ev => { if (ev.type === 'click' || ev.key === 'Enter') go(it); }).appendTo(box);
    }).on('keydown', function (ev) { if (ev.key === 'Escape') close(); if (ev.key === 'Enter') $('#sxr_search_res .sxr-sr-item').first().trigger('click'); });
    $('#sxr_search_x').on('click', close);
    return { open, close, toggle: () => ($('#sxr_search').is(':visible') ? close() : open()) };
}

/** Swipe left / right on the controls to change tab (phones). Ignores sliders, text fields and sideways-scrolling rows. */
export function mountSwipe($, api) {
    const body = document.getElementById('sxr_dock_body'); if (!body) return;
    let x0 = 0, y0 = 0, t0 = 0, ok = false;
    body.addEventListener('touchstart', ev => {
        const t = ev.target; if (ev.touches.length !== 1) { ok = false; return; }
        ok = !t.closest('input, textarea, select, #sxr_cats, #sxr_voice_cats, .sxr-sheet');
        for (let n = t; n && n !== body && ok; n = n.parentElement) if (n.scrollWidth > n.clientWidth + 4 && getComputedStyle(n).overflowX !== 'visible') ok = false;
        x0 = ev.touches[0].clientX; y0 = ev.touches[0].clientY; t0 = performance.now();
    }, { passive: true });
    body.addEventListener('touchend', ev => {
        if (!ok) return; ok = false;
        const t = ev.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
        if (performance.now() - t0 > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
        const tabs = api.tabs(), cur = tabs.indexOf(api.current()), next = cur + (dx < 0 ? 1 : -1);
        if (cur >= 0 && next >= 0 && next < tabs.length) { api.setDockPane(tabs[next]); api.buzz?.(8); }
    }, { passive: true });
}

/** The report editor shown before a manual send. Resolves with the (edited) text, or null when cancelled. */
export function editReport($, text) {
    return new Promise(resolve => {
        $('#sxr_editor').remove();
        const box = $(`<div id="sxr_editor" class="sxr-sheet" role="dialog" aria-label="Edit the report">
            <div class="sxr-sheet-head"><b>✏️ Edit before sending</b></div>
            <div class="sxr-sheet-body"><p class="sxr-note">This is exactly what will be sent. Change anything you like.</p>
            <textarea id="sxr_editor_ta" class="text_pole" rows="12"></textarea></div>
            <div class="sxr-tb-row"><div class="menu_button" id="sxr_editor_cancel" role="button" tabindex="0">Cancel (keep playing)</div><div class="menu_button sx-send" id="sxr_editor_send" role="button" tabindex="0">Send ➤</div></div>
        </div>`).appendTo('#sillyxray_panel');
        box.find('#sxr_editor_ta').val(text).trigger('focus');
        const done = v => { box.remove(); resolve(v); };
        box.find('#sxr_editor_cancel').on('click', () => done(null));
        box.find('#sxr_editor_send').on('click', () => { const v = String(box.find('#sxr_editor_ta').val() || '').trim(); done(v || null); });
        box.on('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); done(null); } });
    });
}

// ---- v6.0: what's new (shown once after an update, never on a fresh install) ----
export const WHATS_NEW = {
    version: '1.0.0',
    title: '🛸 Bogos X-Ray v1',
    items: [
        ['🛸', 'New name, new look', 'Silly X-Ray is now Bogos X-Ray. Every theme restyles the buttons and tabs too, and there are seasonal themes (Christmas, Halloween, Valentine, Easter, Pride and more). Pick “Match the season” to switch on its own.'],
        ['↶', 'Undo', 'The new Undo button (or Ctrl+Z) rewinds the last few seconds of the scene.'],
        ['🧹', 'One clear button', 'Clear scene now puts everything back to normal: the session, both holes and the body settings. Tap it twice to confirm.'],
        ['💥', 'Bulges and clenches', 'Go deep enough and the belly visibly bulges from outside. When the receiver finishes with you inside, the walls clench and pulse around you.'],
        ['🏆', '15 new achievements', 'All the way up, Best of both, Feel that?, Together, Take two, Festive and more (Settings, Stats & achievements).'],
        ['📱', 'Phone mode', 'Phones get a lighter mode automatically (Settings, Interface). Switch it to Max quality on a strong computer.'],
        ['📨', 'Reports wait for you', 'Nothing reaches the chat until you press End & Send. Report length is now in Settings, Sending & help.'],
    ],
};

/** Pure: should the what's-new sheet show? Fresh installs (tour not done) never see it. */
export function shouldShowWhatsNew(lastSeen, current, tourDone) {
    if (!tourDone) return false;
    if (!lastSeen) return true;
    const a = String(lastSeen).split('.').map(Number), b = String(current).split('.').map(Number);
    for (let k = 0; k < 3; k++) { if ((b[k] || 0) > (a[k] || 0)) return true; if ((b[k] || 0) < (a[k] || 0)) return false; }
    return false;
}

export function mountWhatsNew($, api) {
    const W = WHATS_NEW;
    const html = `<div id="sxr_new" class="sxr-sheet" role="dialog" aria-label="What's new" style="display:none;">
        <div class="sxr-sheet-head"><b>${esc(W.title)}</b><span class="sx-grow"></span>
            <div class="sillyxray-header-btn" id="sxr_new_close" role="button" tabindex="0" title="Close">✕</div></div>
        <div class="sxr-sheet-body">${W.items.map(([i, t, d]) => `<div class="sxr-new-item"><span class="sxr-new-i">${i}</span><div><b>${esc(t)}</b><p>${esc(d)}</p></div></div>`).join('')}
            <div class="sxr-row sxr-new-btns"><div class="menu_button" id="sxr_new_guide" role="button" tabindex="0">❔ Open the guide</div><div class="menu_button sx-send" id="sxr_new_ok" role="button" tabindex="0">Let's go 🛸</div></div>
        </div></div>`;
    $('#sillyxray_panel').append(html);
    const close = () => { $('#sxr_new').hide(); api.seen(); };
    $('#sxr_new_close, #sxr_new_ok').on('click', close);
    $('#sxr_new_guide').on('click', () => { close(); api.openGuide(); });
    $('#sxr_new').on('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } });
    return { open: () => $('#sxr_new').show(), close };
}

// ---- v6.0: debug info (no chat text, no names, no custom prompts) ----
const SAFE_KEYS = ['view', 'entry', 'device', 'giverGender', 'receiverGender', 'xrayOn', 'cumflation', 'bothHoles', 'uiTheme', 'perfMode', 'reportLength', 'deliveryMode', 'touchHands', 'autoSendIdle', 'editBeforeSend', 'uiCompact', 'uiMotion', 'timeSpeed', 'wombCapacity', 'canalLength', 'boyPenisInches', 'cockType', 'dockPane', 'tourDone'];
export function debugInfo(o) {
    const st = o.settings || {};
    const pick = {}; for (const k of SAFE_KEYS) if (st[k] !== undefined) pick[k] = st[k];
    return [
        `${o.brand} ${o.version}`,
        `Browser: ${o.ua || '?'}`,
        `Screen: ${o.screen || '?'} · panel ${o.panel || '?'} · dpr ${o.dpr ?? '?'} · perf ${o.perf || '?'}`,
        `Settings: ${JSON.stringify(pick)}`,
        `Recent errors (${(o.errors || []).length}):`,
        ...(o.errors || []).slice(-8).map(e => `  - ${String(e).slice(0, 240)}`),
    ].join('\n');
}
