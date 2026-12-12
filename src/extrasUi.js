// v4.2 interface layer: Group tab, poses, pause, stamina / comfort meters,
// accessibility settings, output preview, settings export / import.
// All logic lives in the pure modules; this file only wires them to the DOM.
// NOT run in a browser while it was written: see the status notes in CHANGELOG.

import { ROLES, PRONS, PRESETS, MAX_EXTRAS, normalizeRoster, addPerson, removePerson, updatePerson, presetRoster,
    groupLines, swapIn, spinNext, logTurn, turnOrderLine, drawWild, displayName, FORMATIONS, formationRoster, formationLine } from './group.js';
import { posesFor, resolvePose, cyclePose, poseLine } from './poses.js';
import { STAMINA, COMFORT, effort, staminaStep, staminaWord, workSplit, staminaLines, pressure, comfortStep,
    comfortBoost, comfortLines } from './play.js';
import { DYNAMICS, TOGGLES, HIDDEN_TOGGLES, normalizeSpice, spiceLines, setToggle, surprise, drawDare } from './spice.js';
import { ACHIEVEMENTS, normalizeStats, bump, remember, progress, unlock } from './achievements.js';
import { exportSettings, importSettings, motionReduced, clampScale, hotkeyAction, TAB_ORDER } from './qol.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;

export function mountExtras(api) {
    const $ = api.$;
    const run = { sta: { g: 1, r: 1 }, comfort: COMFORT.start, rest: 0, counts: { rests: 0, checkins: 0, aftercare: 0 }, wild: [], dare: '', paused: false, lastPoseView: '' };
    const S = () => api.settings();
    const save = () => api.save();
    const pair = () => { const n = api.names(); return { g: n.giverName || '{{user}}', r: n.receiverName || '{{char}}' }; };
    const sr = text => $('#sxr_sr').text('').text(text);
    const reduced = () => motionReduced(S().uiMotion, globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    // ---------------------------------------------------------------- markup
    const genderOpts = cur => ['male', 'female', 'futa'].map(g => opt(g, { male: 'Male ♂', female: 'Female ♀', futa: 'Futa ⚥' }[g], cur)).join('');
    const pronOpts = cur => [['auto', 'Auto'], ...Object.keys(PRONS).map(k => [k, `${PRONS[k].sub}/${PRONS[k].obj}`])].map(([v, l]) => opt(v, l, cur)).join('');
    const roleOpts = cur => Object.entries(ROLES).map(([k, r]) => opt(k, `${r.icon} ${r.label}`, cur)).join('');

    // v4.9: no tabs of its own any more; layout.js places these sections into the Scene, Mood and Settings tabs
    $('#sxr_dock_body').append(`
<div class="sxr-pane" data-pane="spice" style="display:none;">
<details class="sx-acc" open><summary><span class="sx-acc-i">🎭</span><span class="sx-acc-t">Mood, dynamic &amp; setting</span></summary><div class="sx-acc-body">
    <label class="sillyxray-q">Who leads <select id="sxs_dyn">${Object.entries(DYNAMICS).map(([k, v]) => opt(k, v.label, '')).join('')}</select></label>
    <div class="sxr-note">Everything here is consensual play between the characters. Choices are added to every output until you change them.</div>
</div></details>
<details class="sx-acc" open><summary><span class="sx-acc-i">🌶</span><span class="sx-acc-t">Spice toggles <span id="sxs_count"></span></span></summary><div class="sx-acc-body">
    <div id="sxs_toggles" class="sxs-grid"></div>
    <div class="sxg-row"><div class="menu_button" id="sxs_surprise" role="button" tabindex="0">🎰 Surprise me (+3)</div><div class="menu_button" id="sxs_clear" role="button" tabindex="0">Clear all</div></div>
</div></details>
<details class="sx-acc" open><summary><span class="sx-acc-i">🃏</span><span class="sx-acc-t">Dare deck</span></summary><div class="sx-acc-body">
    <div class="sxg-row"><div class="menu_button" id="sxs_dare" role="button" tabindex="0">🃏 Draw a dare</div><div class="menu_button" id="sxs_dare_done" role="button" tabindex="0">✔ Done</div></div>
    <div class="sxr-note" id="sxs_dareout">Dares are playful prompts for the two of them. A drawn dare goes into the next report.</div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">🏆</span><span class="sx-acc-t">Achievements <span id="sxs_ach_n"></span></span></summary><div class="sx-acc-body"><div id="sxs_ach"></div></div></details>
</div>
<div class="sxr-pane" data-pane="group" style="display:none;">
<details class="sx-acc" open><summary><span class="sx-acc-i">🫂</span><span class="sx-acc-t">People in the scene</span></summary><div class="sx-acc-body">
    <label class="sillyxray-q"><input id="sxg_on" type="checkbox"> Group scene (extra people are added to the output)</label>
    <div class="sxr-note">The canvas still draws one active pair. Everyone else is a roster entry: they show as chips over the canvas, join the output text, and can be swapped in as the active giver or receiver. Up to ${MAX_EXTRAS} extra people.</div>
    <div id="sxg_list"></div>
    <div class="sxg-row"><select id="sxg_form" aria-label="Three-person position">${[opt('', 'Three or more people: pick a position', '')].concat(FORMATIONS.map(f => opt(f.id, f.label, ''))).join('')}</select><div class="menu_button" id="sxg_form_go" role="button" tabindex="0">Set up</div></div>
    <div class="sxr-note" id="sxg_form_note">Sets the base position and the roster roles. The canvas still draws the active pair.</div>
    <div class="sxg-row"><div class="menu_button" id="sxg_add" role="button" tabindex="0">＋ Add person</div>
        <select id="sxg_preset">${Object.entries(PRESETS).map(([k, p]) => opt(k, p.label, '')).join('')}</select>
        <div class="menu_button" id="sxg_apply" role="button" tabindex="0">Use preset</div></div>
</div></details>
<details class="sx-acc" open><summary><span class="sx-acc-i">🔁</span><span class="sx-acc-t">Turns &amp; wild cards</span></summary><div class="sx-acc-body">
    <div class="sxg-row"><div class="menu_button" id="sxg_swap_g" role="button" tabindex="0">Next giver ⇄</div><div class="menu_button" id="sxg_swap_r" role="button" tabindex="0">Next receiver ⇄</div><div class="menu_button" id="sxg_wild" role="button" tabindex="0">🎲 Wild card</div></div>
    <div class="sxr-note" id="sxg_wildout">Swaps pick a random waiting person (their queue first). Wild card rolls a d6.</div>
    <div class="sxr-note" id="sxg_order"></div>
</div></details>
<details class="sx-acc" open><summary><span class="sx-acc-i">⚡</span><span class="sx-acc-t">Stamina, comfort &amp; moves</span></summary><div class="sx-acc-body">
    <label class="sillyxray-q"><input id="sxg_sta_on" type="checkbox"> Stamina (drains with effort, recovers when idle)</label>
    <label class="sillyxray-q">Drain speed <input id="sxg_sta_rate" type="range" min="0.2" max="3" step="0.1"> <span id="sxg_sta_rate_v"></span></label>
    <label class="sillyxray-q"><input id="sxg_com_on" type="checkbox"> Comfort (falls when the pace is rough, check-ins raise it)</label>
    <div class="sxr-note">Rates are new and untuned: adjust by feel.</div>
    <div class="sxg-row"><div class="menu_button" id="sxg_rest" role="button" tabindex="0">😮‍💨 Breather</div><div class="menu_button" id="sxg_check" role="button" tabindex="0">💬 Check in</div><div class="menu_button" id="sxg_after" role="button" tabindex="0">🫶 Aftercare</div></div>
</div></details>
</div>`);
    $('#sillyxray_canvas_wrap').append('<div id="sxr_roster_strip" aria-hidden="true"></div>');
    $('#sxr_hud').append('<div id="sxg_meters" class="sx-meter" style="display:none;" title="Stamina (giver, receiver) and comfort"><span class="sx-meter-ico">⚡</span><div class="sxg-bar"><i id="sxg_b_g"></i></div><div class="sxg-bar"><i id="sxg_b_r"></i></div><span class="sx-meter-ico">☺</span><div class="sxg-bar"><i id="sxg_b_c"></i></div><span id="sxg_txt" class="sx-meter-txt"></span></div>');
    $('#sillyxray_panel').append('<div id="sxr_sr" class="sxr-sr" role="status" aria-live="polite"></div>');
    $('#sillyxray_canvas_wrap').append('<div id="sxr_pause_veil" role="alertdialog" aria-label="Paused" style="display:none;"><div class="sxr-pv-box"><b>⏸ Paused</b><span>Nothing is being sent. Live mode and auto are off.</span><div class="menu_button" id="sxr_resume" role="button" tabindex="0">▶ Resume</div></div></div>');
    $('#sxr_theme_btn').before('<div class="sillyxray-header-btn" id="sxr_pause_btn" title="Pause everything (Esc)" role="button" tabindex="0" aria-pressed="false">⏸</div>');

    // pose row in the Scene pane
    $('#sillyxray_scenerow').before('<label class="sillyxray-q" id="sxr_pose_row">Pose <select id="sxr_pose"></select></label><div class="sxr-note" id="sxr_pose_note"></div>');

    // accessibility + QoL accordions at the end of the More pane
    $('#sxr_dock_body .sxr-pane[data-pane="more"]').append(`
<details class="sx-acc"><summary><span class="sx-acc-i">♿</span><span class="sx-acc-t">Accessibility</span></summary><div class="sx-acc-body">
    <label class="sillyxray-q">Text size <select id="sxa_scale"><option value="1">100%</option><option value="1.15">115%</option><option value="1.3">130%</option><option value="1.5">150%</option></select></label>
    <label class="sillyxray-q">Reduce motion <select id="sxa_motion"><option value="auto">Follow my device</option><option value="on">Always</option><option value="off">Never</option></select></label>
    <label class="sillyxray-q"><input id="sxa_big" type="checkbox"> Bigger touch targets</label>
    <label class="sillyxray-q"><input id="sxa_keys" type="checkbox"> Keyboard shortcuts</label>
    <div class="sxr-note" id="sxa_keys_note">Esc pause · Alt+1…7 tabs · Alt+S send now · Alt+P next pose · Alt+N swap in the next giver · Alt+R breather · Alt+C check in · Alt+W wild card. Pick the High contrast theme with the 🎨 button.</div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">🧰</span><span class="sx-acc-t">Preview &amp; backup</span></summary><div class="sx-acc-body">
    <div class="sxg-row"><div class="menu_button" id="sxq_preview" role="button" tabindex="0">👁 Preview what would be sent</div><div class="menu_button" id="sxq_copy" role="button" tabindex="0">Copy</div></div>
    <textarea id="sxq_out" class="text_pole" rows="5" readonly placeholder="Nothing yet. Preview shows the exact text for the current scene without sending it."></textarea>
    <div class="sxg-row"><div class="menu_button" id="sxq_export" role="button" tabindex="0">⬇ Export settings</div><div class="menu_button" id="sxq_import" role="button" tabindex="0">⬆ Import settings</div></div>
    <textarea id="sxq_io" class="text_pole" rows="4" placeholder="Export copies your settings here (and to the clipboard). Paste an export here, then tap Import."></textarea>
</div></details>`);

    // ---------------------------------------------------------------- stats + achievements
    function track(fn) {
        const u = unlock(fn(normalizeStats(S().stats)));
        S().stats = u.stats; save();
        for (const a of u.fresh) { api.toast.success(`${a.icon} ${a.label}: ${a.desc}`, 'Achievement unlocked'); sr(`Achievement unlocked: ${a.label}`); }
        renderAch();
    }
    function renderAch() {
        const st = normalizeStats(S().stats);
        $('#sxs_ach_n').text(`(${st.unlocked.length}/${ACHIEVEMENTS.length})`);
        $('#sxs_ach').html(ACHIEVEMENTS.map(a => { const pr = progress(st, a); return `<div class="sxs-ach${pr.done ? ' done' : ''}"><span>${pr.done ? '✅' : '🔒'} ${a.icon} <b>${esc(a.label)}</b></span><span class="sxs-ach-d">${esc(a.desc)} · ${pr.have}/${pr.need}</span></div>`; }).join(''));
    }

    // ---------------------------------------------------------------- spice tab
    const spice = () => normalizeSpice(S().spice);
    function renderSpice() {
        const sp = spice();
        $('#sxs_dyn').val(sp.dynamic);
        $('#sxs_toggles').html(TOGGLES.filter(x => !HIDDEN_TOGGLES.includes(x.id)).map(x => { const on = sp.on.includes(x.id); return `<label class="sxs-chip${on ? ' on' : ''}"><input type="checkbox" data-id="${x.id}"${on ? ' checked' : ''}><span>${x.icon} ${esc(x.label)}</span></label>`; }).join(''));
        $('#sxs_count').text(sp.on.length ? `(${sp.on.length})` : '');
    }
    function setSpice(sp) { const n = normalizeSpice(sp); n.on = n.on.filter(id => !HIDDEN_TOGGLES.includes(id)); S().spice = n; save(); renderSpice(); track(s => bump(s, 'maxSpice', spice().on.length)); }
    $('#sxs_dyn').on('change', function () { setSpice({ ...spice(), dynamic: this.value }); });
    $('#sxs_toggles').on('change', 'input', function () { setSpice(setToggle(spice(), $(this).attr('data-id'), this.checked)); });
    $('#sxs_surprise').on('click', () => { setSpice(surprise(spice(), 3)); sr('Added three random spice toggles'); });
    $('#sxs_clear').on('click', () => { setSpice({ ...spice(), on: [] }); sr('Spice toggles cleared'); });
    function dare() {
        api.touch();                                   // first: starting a session clears the per-turn notes
        run.dare = drawDare();
        $('#sxs_dareout').text(`🃏 ${run.dare}`); sr(`Dare: ${run.dare}`);
        track(s => bump(s, 'dares'));
    }
    $('#sxs_dare').on('click', dare);
    $('#sxs_dare_done').on('click', () => { run.dare = ''; $('#sxs_dareout').text('Dare done. Draw another whenever you like.'); sr('Dare cleared'); });

    // ---------------------------------------------------------------- roster UI
    const people = () => normalizeRoster(S().grpPeople);
    const setPeople = list => { S().grpPeople = normalizeRoster(list); save(); renderRoster(); renderStrip(); track(s => bump(s, 'maxPeople', S().grpPeople.length + 2)); };

    function renderRoster() {
        const list = people();
        $('#sxg_list').html(list.map((p, i) => `
<div class="sxg-card" data-id="${esc(p.id)}">
    <div class="sxg-row"><input class="text_pole sxg-name" type="text" maxlength="40" placeholder="${esc(displayName(p, i))}" value="${esc(p.name)}" aria-label="Name"><div class="menu_button sxg-del" role="button" tabindex="0" title="Remove" aria-label="Remove ${esc(displayName(p, i))}">✕</div></div>
    <div class="sxg-row"><select class="sxg-gender" aria-label="Gender">${genderOpts(p.gender)}</select><select class="sxg-pron" aria-label="Pronouns">${pronOpts(p.pron)}</select><select class="sxg-role" aria-label="Role">${roleOpts(p.role)}</select></div>
    <div class="sxg-row"><div class="menu_button sxg-in-g" role="button" tabindex="0">Swap in as giver</div><div class="menu_button sxg-in-r" role="button" tabindex="0">Swap in as receiver</div></div>
</div>`).join('') || '<div class="sxr-note">No extra people yet.</div>');
        $('#sxg_add').toggleClass('sxr-disabled', list.length >= MAX_EXTRAS);
        $('#sxg_order').text(turnOrderLine(S().grpLog));
    }
    function renderStrip() {
        const s = S(), list = s.grpOn ? people() : [];
        const pose = currentPose();
        const chips = list.map((p, i) => `<span class="sxr-chip">${ROLES[p.role].icon} ${esc(displayName(p, i))}</span>`);
        if (pose) chips.unshift(`<span class="sxr-chip sxr-chip-pose">🧍 ${esc(pose.label)}</span>`);
        $('#sxr_roster_strip').html(chips.join('')).toggle(chips.length > 0);
    }
    const rowId = el => $(el).closest('.sxg-card').attr('data-id');

    $('#sxg_on').prop('checked', !!S().grpOn).on('change', function () { S().grpOn = this.checked; save(); renderStrip(); sr(this.checked ? 'Group scene on' : 'Group scene off'); });
    $('#sxg_form_go').on('click', () => {
        const id = $('#sxg_form').val(), f = FORMATIONS.find(x => x.id === id);
        if (!f) return;
        const s = S();
        s.grpOn = true; s.grpFormation = id; $('#sxg_on').prop('checked', true);
        setPeople(formationRoster(id, people()));
        api.setView(f.base);
        api.touch();
        sr(`${f.label} set up`);
        track(s => remember(s, 'formationsTried', id));
        $('#sxg_form_note').text(`Set up: ${f.label}. Base position is ${api.viewLabel(f.base)}. Name the people below.`);
    });
    $('#sxg_add').on('click', () => setPeople(addPerson(people(), {})));
    $('#sxg_apply').on('click', () => {
        const key = $('#sxg_preset').val(), add = presetRoster(key);
        if (!add.length) return;
        const merged = [...people()]; for (const p of add) if (merged.length < MAX_EXTRAS) merged.push({ ...p, id: '' });
        setPeople(merged); S().grpOn = true; $('#sxg_on').prop('checked', true); save(); renderStrip();
    });
    $('#sxg_list')
        .on('change', '.sxg-gender', function () { setPeople(updatePerson(people(), rowId(this), { gender: this.value })); })
        .on('change', '.sxg-pron', function () { setPeople(updatePerson(people(), rowId(this), { pron: this.value })); })
        .on('change', '.sxg-role', function () { setPeople(updatePerson(people(), rowId(this), { role: this.value })); })
        .on('change', '.sxg-name', function () { setPeople(updatePerson(people(), rowId(this), { name: this.value })); })
        .on('click', '.sxg-del', function () { setPeople(removePerson(people(), rowId(this))); })
        .on('click', '.sxg-in-g', function () { swap('g', rowId(this)); })
        .on('click', '.sxg-in-r', function () { swap('r', rowId(this)); });

    function swap(side, id) {
        const s = S();
        const names = api.names(), p = pair();
        const cur = side === 'g'
            ? { name: names.giverName, gender: s.giverGender, pron: s.giverPronouns, fallback: p.g }
            : { name: names.receiverName, gender: s.receiverGender, pron: s.takerPronouns, fallback: p.r };
        const res = swapIn(people(), id, side, cur);
        if (!res) return false;
        api.touch();                                   // starts a session so the swap rides on the next output
        s.grpPeople = res.people;
        s.grpLog = logTurn(logTurn(s.grpLog, side === 'g' ? p.g : p.r), res.to);
        api.applySeat(side, res.seat);
        save(); renderRoster(); renderStrip();
        run.swaps = (run.swaps || []).concat(`${res.to} took over from ${res.from} as the ${side === 'g' ? 'giver' : 'receiver'}`);
        sr(`${res.to} is now the active ${side === 'g' ? 'giver' : 'receiver'}`);
        track(s => bump(s, 'swaps'));
        api.toast.info(`${res.to} is in as ${side === 'g' ? 'giver' : 'receiver'}`, 'Group');
        return true;
    }
    function swapNext(side) {
        const id = spinNext(people(), side);
        if (!id) { api.toast.info('Add a person first.', 'Group'); return false; }
        return swap(side, id);
    }
    $('#sxg_swap_g').on('click', () => swapNext('g'));
    $('#sxg_swap_r').on('click', () => swapNext('r'));
    function wild() {
        const { roll, card } = drawWild();
        api.touch();                                   // first: starting a session clears the per-turn notes
        run.wild.push(card.text); run.wild = run.wild.slice(-3);
        $('#sxg_wildout').text(`🎲 ${roll}: ${card.label}`);
        track(s => bump(s, 'wilds'));
        sr(`Wild card ${roll}: ${card.label}`);
        if (card.action === 'swap' && people().length) swapNext('g');
    }
    $('#sxg_wild').on('click', wild);

    // ---------------------------------------------------------------- moves + meters
    const count = (key, stat) => { api.touch(); run.counts[key]++; track(s => bump(s, stat)); };
    $('#sxg_rest').on('click', () => { api.touch(); run.rest = 8; run.counts.rests++; track(s => bump(s, 'rests')); sr('Taking a breather'); });
    $('#sxg_check').on('click', () => { count('checkins', 'checkins'); run.comfort = comfortBoost(run.comfort, COMFORT.checkin); sr('Checked in'); });
    $('#sxg_after').on('click', () => { count('aftercare', 'aftercare'); run.comfort = comfortBoost(run.comfort, COMFORT.aftercare); run.rest = 8; sr('Aftercare'); });

    $('#sxg_sta_on').prop('checked', !!S().staminaOn).on('change', function () { S().staminaOn = this.checked; save(); meters(); });
    $('#sxg_com_on').prop('checked', !!S().comfortOn).on('change', function () { S().comfortOn = this.checked; save(); meters(); });
    $('#sxg_sta_rate').val(S().staminaRate ?? 1).on('input', function () { S().staminaRate = Number(this.value) || 1; $('#sxg_sta_rate_v').text(`×${S().staminaRate}`); save(); });
    $('#sxg_sta_rate_v').text(`×${S().staminaRate ?? 1}`);

    function meters() {
        const s = S(), on = !!(s.staminaOn || s.comfortOn);
        $('#sxg_meters').toggle(on);
        if (!on) return;
        $('#sxg_b_g').css('width', s.staminaOn ? `${Math.round(run.sta.g * 100)}%` : '0');
        $('#sxg_b_r').css('width', s.staminaOn ? `${Math.round(run.sta.r * 100)}%` : '0');
        $('#sxg_b_c').css('width', s.comfortOn ? `${Math.round(run.comfort * 100)}%` : '0');
        $('#sxg_txt').text(s.staminaOn ? `${staminaWord(run.sta.g)}/${staminaWord(run.sta.r)}` : '');
    }
    let announced = { g: '', r: '' };
    function frame(dt, f) {          // f = { speed, depth, rider }
        const s = S();
        if (run.paused) return;
        if (s.staminaOn) {
            const w = workSplit(effort(f.speed, f.depth), !!f.rider);
            const resting = run.rest > 0;
            run.sta.g = staminaStep(run.sta.g, dt, resting ? 0 : w.g, resting, s.staminaRate ?? 1);
            run.sta.r = staminaStep(run.sta.r, dt, resting ? 0 : w.r, resting, s.staminaRate ?? 1);
            for (const k of ['g', 'r']) {
                const word = staminaWord(run.sta[k]);
                if (word !== announced[k]) { announced[k] = word; if (word === 'winded' || word === 'spent') { sr(`${k === 'g' ? 'Giver' : 'Receiver'} is ${word}`); api.touch(); } }
            }
        }
        if (s.comfortOn) run.comfort = comfortStep(run.comfort, dt, pressure(f.speed, s.tightness ?? 1, f.depth));
        if (run.rest > 0) run.rest = Math.max(0, run.rest - dt);
        meters();
    }

    // ---------------------------------------------------------------- pose
    function currentPose() { return resolvePose(S().pose, api.scene().view); }
    function renderPose() {
        const view = api.scene().view, list = posesFor(view);
        const cur = currentPose();
        if (S().pose && !cur) { S().pose = ''; save(); }
        $('#sxr_pose').html([opt('', 'Default for this position', cur ? cur.id : ''), ...list.map(p => opt(p.id, p.label, cur ? cur.id : ''))].join(''));
        $('#sxr_pose_row').toggle(list.length > 0);
        $('#sxr_pose_note').toggle(!!cur).text(cur ? (cur.approx ? `Drawn with the ${api.viewLabel(view)} art, which only roughly matches this pose. The wording sent to the model follows the pose.` : `Drawn with the ${api.viewLabel(view)} art. The pose changes the wording sent to the model.`) : '');
        renderStrip();
    }
    $('#sxr_pose').on('change', function () { S().pose = this.value; save(); renderPose(); if (this.value) { api.touch(); track(s => remember(s, 'posesTried', this.value)); } });
    function nextPose() { const s = S(); s.pose = cyclePose(s.pose, api.scene().view, 1); save(); renderPose(); const c = currentPose(); sr(c ? `Pose: ${c.label}` : 'Pose: default'); if (c) track(s => remember(s, 'posesTried', c.id)); }

    // ---------------------------------------------------------------- pause
    function setPaused(on) {
        if (!!on === run.paused) return;
        run.paused = !!on;
        if (on) api.stopAll();
        $('#sxr_pause_veil').toggle(run.paused);
        $('#sxr_pause_btn').attr('aria-pressed', String(run.paused)).text(run.paused ? '▶' : '⏸');
        sr(run.paused ? 'Paused. Nothing is being sent.' : 'Resumed');
        if (on) api.toast.warning('Paused. Nothing is sent until you resume.', 'Bogos X-Ray');
        else api.toast.info('Resumed. Live mode and auto stay off until you turn them on again.', 'Bogos X-Ray');
    }
    $('#sxr_pause_btn').on('click', () => setPaused(!run.paused));
    $('#sxr_resume').on('click', () => setPaused(false));

    // ---------------------------------------------------------------- accessibility + QoL
    function applyA11y() {
        const s = S();
        s.uiTextScale = clampScale(s.uiTextScale);
        $('#sillyxray_panel').toggleClass('sx-bigtap', !!s.uiBigTargets).toggleClass('sx-still', reduced());
        $('#sxr_dock_body').css('zoom', s.uiTextScale === 1 ? '' : String(s.uiTextScale));
        $('#sxa_scale').val(String(s.uiTextScale)); $('#sxa_motion').val(s.uiMotion || 'auto');
        api.applyLook?.();
        $('#sxa_big').prop('checked', !!s.uiBigTargets); $('#sxa_keys').prop('checked', s.hotkeys !== false);
    }
    $('#sxa_scale').on('change', function () { S().uiTextScale = clampScale(this.value); save(); applyA11y(); });
    $('#sxa_motion').on('change', function () { S().uiMotion = this.value; save(); applyA11y(); });
    $('#sxa_big').on('change', function () { S().uiBigTargets = this.checked; save(); applyA11y(); });
    $('#sxa_keys').on('change', function () { S().hotkeys = this.checked; save(); });

    async function copyText(text) {
        try { await navigator.clipboard.writeText(text); return true; }
        catch { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* ignore */ } ta.remove(); return ok; }
    }
    $('#sxq_preview').on('click', () => { $('#sxq_out').val(api.preview() || '(nothing to send yet)'); });
    $('#sxq_copy').on('click', async () => { const t = $('#sxq_out').val(); api.toast[(t && await copyText(t)) ? 'success' : 'warning'](t ? 'Copied' : 'Preview first', 'Bogos X-Ray'); });
    $('#sxq_export').on('click', async () => {
        const t = exportSettings(S(), api.defaults); $('#sxq_io').val(t);
        const ok = await copyText(t);
        api.toast[ok ? 'success' : 'info'](ok ? 'Settings copied' : 'Settings are in the box below, copy them by hand', 'Bogos X-Ray');
    });
    $('#sxq_import').on('click', async () => {
        const r = importSettings($('#sxq_io').val(), api.defaults);
        if (!r.ok) { api.toast.error(`Import failed: ${r.error}`, 'Bogos X-Ray'); return; }
        if (!confirm(`Import ${r.accepted} settings${r.rejected.length ? ` (${r.rejected.length} ignored)` : ''}? The page reloads afterwards.`)) return;
        Object.assign(S(), r.settings); await api.flush(); location.reload();
    });

    // ---------------------------------------------------------------- hotkeys
    document.addEventListener('keydown', ev => {
        if (!api.panelOpen() || S().hotkeys === false) return;
        const a = hotkeyAction({ key: ev.key, code: ev.code, altKey: ev.altKey, ctrlKey: ev.ctrlKey, metaKey: ev.metaKey, tag: ev.target?.tagName });
        if (!a) return;
        ev.preventDefault();
        if (a === 'pause') setPaused(!run.paused);
        else if (a.startsWith('tab:')) { const n = a.slice(4); if (TAB_ORDER.includes(n)) api.setDockPane(n, false); }
        else if (run.paused) return;
        else if (a === 'send') api.deliver();
        else if (a === 'pose') nextPose();
        else if (a === 'swap') swapNext('g');
        else if (a === 'rest') $('#sxg_rest').trigger('click');
        else if (a === 'checkin') $('#sxg_check').trigger('click');
        else if (a === 'wild') wild();
        else if (a === 'dare') dare();
    });

    // ---------------------------------------------------------------- init
    run.lastPoseView = api.scene().view;
    renderRoster(); renderPose(); applyA11y(); meters(); renderSpice(); renderAch();

    // ---------------------------------------------------------------- what the output gets
    function bits() {
        const s = S(), p = pair(), out = [];
        const pose = currentPose();
        if (pose) out.push(`pose: ${poseLine(pose, p.g, p.r)}; this pose replaces any other position wording in this message`);
        if (s.grpOn) { const fl = formationLine(s.grpFormation, api.scene().view, p.g, p.r); if (fl) out.push(fl); }
        out.push(...spiceLines(s.spice, p.g, p.r));
        if (s.grpOn) out.push(...groupLines(people(), p.g, p.r));
        if (run.swaps?.length) out.push(...run.swaps);
        if (s.grpOn) { const t = turnOrderLine(s.grpLog); if (t) out.push(t); }
        if (s.staminaOn) out.push(...staminaLines(run.sta, p.g, p.r, run.rest > 0));
        if (s.comfortOn) out.push(...comfortLines(run.comfort, run.counts, p.g, p.r));
        else {
            if (run.counts.checkins > 0) out.push(...comfortLines(1, { checkins: run.counts.checkins, aftercare: 0 }, p.g, p.r));
            if (run.counts.aftercare > 0) out.push(...comfortLines(1, { checkins: 0, aftercare: run.counts.aftercare }, p.g, p.r));
        }
        if (run.counts.rests > 0 && !s.staminaOn) out.push(`${p.g} and ${p.r} stop for a breather, holding each other`);
        for (const w of run.wild) out.push(`wild card: ${w}`);
        if (run.dare) out.push(`dare for the two of them: ${run.dare}`);
        return out;
    }
    const pending = () => run.counts.rests + run.counts.checkins + run.counts.aftercare > 0 || run.wild.length > 0 || !!run.dare || !!run.swaps?.length;
    function turnReset() { if (run.dare) $('#sxs_dareout').text('The dare went out with the last report. Draw another whenever you like.'); run.counts = { rests: 0, checkins: 0, aftercare: 0 }; run.wild = []; run.dare = ''; run.swaps = []; }

    return {
        bits, pending, turnReset, frame, refreshNames() { renderRoster(); renderStrip(); }, isPaused: () => run.paused, setPaused,
        motionReduced: reduced, refreshPose: renderPose, refreshSpice: renderSpice,
        // v6.0: let the scene count canvas events (stomach reached, bulges, undo...) toward achievements
        trackStat: (key, n = 1, list = false) => track(st => list ? remember(st, key, n) : bump(st, key, n)),
        tick() { const v = api.scene().view; if (v !== run.lastPoseView) { run.lastPoseView = v; renderPose(); } },
        poseAlt: view => resolvePose(S().pose, view)?.alt || '',
        poseTail: view => { const c = resolvePose(S().pose, view); return c ? c.tail : ''; },
    };
}
