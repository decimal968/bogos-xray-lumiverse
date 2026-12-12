// Deterministic transcription: session stats + scene state -> explicit text.
// Pure module (no ST, no DOM) so it can be golden-tested in node.
// NOTE: buildSummary clears state.strainAcc after reading it, same as the
// original inline version did.

import { DEFAULT_PHRASES, fill } from './phrases.js';
import { phalaeanSemen, describeSemen, phalaeanText, landingText, leakWord, spankText, QUICK_ACTIONS, quickActionText, quickActionVisible, AMBIENCE, propLines, enchantLines, raceLine, toneLine, comboWord, voiceSaid } from './fun.js';

// cfg: { receiverName, bloodEnabled, view, actionPreamble, defaultPreamble,
//        phrases (optional override map), boyMode, giverPronouns, takerPronouns }
const PRONOUNS = {
    she: { pron: 'she', obj: 'her', poss: 'her', is: 'is', has: 'has' },
    he: { pron: 'he', obj: 'him', poss: 'his', is: 'is', has: 'has' },
    they: { pron: 'they', obj: 'them', poss: 'their', is: 'are', has: 'have' },
    it: { pron: 'it', obj: 'it', poss: 'its', is: 'is', has: 'has' },
};

function pronounSet(value, fallback) {
    const key = String(value || '').trim().toLowerCase();
    return PRONOUNS[key] || PRONOUNS[fallback] || PRONOUNS.she;
}

// The taker's anatomy decides the nouns; the giver is anatomically unchanged
// (futanari or male — the shaft already exists in the sim).
const ORGAN = { cock: 'cock', finger: 'fingers', tongue: 'tongue', strapon: 'strap-on', none: 'hand' };
function anatomy(boyMode, cfg = {}) {
    const organ = ORGAN[cfg.device] || 'cock';
    if (!boyMode) return { hole: 'pussy', womb: 'womb', barrier: 'hymen', cervix: 'cervix', spot: 'g-spot', organ };
    const hole = cfg.entry === 'oral' ? 'throat' : 'ass';
    const hasP = cfg.recvHasCock !== false && cfg.receiverGender !== 'female';
    return { hole, womb: 'depths', barrier: hasP ? 'prostate' : 'inner wall', cervix: 'deep wall', spot: hasP ? 'prostate' : 'inner wall', organ };
}

// Pronoun and anatomy tokens for the current settings. Exported so the
// user-editable prompts (live prompt, action preamble, narration guide) can
// start from the same words the phrases use.
export function promptTokens(cfg) {
    const boyMode = !!cfg.boyMode;
    // Auto: a boy taker is he/him, otherwise she/her. The giver's default is
    // he/him so an untouched install reads exactly as it did before.
    const taker = pronounSet(cfg.takerPronouns, boyMode ? 'he' : 'she');
    const giver = pronounSet(cfg.giverPronouns, 'he');
    const A = anatomy(boyMode, cfg);
    return {
        pron: taker.pron, pronoun: taker.pron,
        obj: taker.obj, object: taker.obj,
        poss: taker.poss, possessive: taker.poss,
        is: taker.is, has: taker.has,
        gpron: giver.pron, gobj: giver.obj, gposs: giver.poss,
        gis: giver.is, ghas: giver.has,
        hole: A.hole, womb: A.womb, barrier: A.barrier,
        cervix: A.cervix, spot: A.spot, organ: A.organ,
    };
}

// Who speaks in live mode and whose reaction the narration guide asks for: the
// receiver, unless you play the receiver yourself (Receiver name = your persona,
// or {{user}}) — then the character you RP with is the giver, and it is the one
// acting and replying. The token set is the responder's pronouns plus the
// scene's anatomy, and the action preamble keeps using the receiver's.
export function responderRole(cfg) {
    const boyMode = !!cfg.boyMode;
    const who = (cfg.receiverName || '').trim() || '{{char}}';
    const receiverIsPlayer = cfg.receiverIsPlayer != null ? !!cfg.receiverIsPlayer : who === '{{user}}';
    const giver = (cfg.giverName || '').trim() || (receiverIsPlayer ? '{{char}}' : '{{user}}');
    const p = receiverIsPlayer
        ? pronounSet(cfg.giverPronouns, 'he')
        : pronounSet(cfg.takerPronouns, boyMode ? 'he' : 'she');
    const A = anatomy(boyMode, cfg);
    return {
        responder: receiverIsPlayer ? giver : who,
        responderIsGiver: receiverIsPlayer,
        pron: p.pron, pronoun: p.pron,
        obj: p.obj, object: p.obj,
        poss: p.poss, possessive: p.poss,
        is: p.is, has: p.has,
        hole: A.hole, womb: A.womb, barrier: A.barrier,
        cervix: A.cervix, spot: A.spot, organ: A.organ,
    };
}

const PART_POS = { side: 'standing from behind', pov: 'missionary', cowgirl: 'cowgirl', blowjob: 'blowjob', titjob: 'titjob', trib: 'tribbing' };

export function buildSummary(session, state, cfg) {
    const P = cfg.phrases ? { ...DEFAULT_PHRASES, ...cfg.phrases } : DEFAULT_PHRASES;
    const boyMode = !!cfg.boyMode;
    const who = (cfg.receiverName || '').trim() || '{{char}}';
    const TOK = { who, ...promptTokens(cfg) };
    // The actor's {{user}} is resolved BEFORE the receiver name is filled in.
    // Otherwise a receiver name that is itself a macro ({{user}}, or {{char}}
    // when only a giver name is set) would be rewritten by the same pass and
    // the two roles would collapse into one name.
    const actor = (cfg.giverName || '').trim() || '{{user}}';
    const actorize = (tpl) => actor === '{{user}}' ? tpl : String(tpl ?? '').replaceAll('{{user}}', actor);
    const T = (key, vars) => fill(actorize(P[key] ?? DEFAULT_PHRASES[key]), { ...TOK, ...vars });
    const dur = Math.max(1, Math.round(session.lastActivityT - session.startT));
    const n = session.strokes.length;
    const bits = [];
    const RC = x => String(x).replace(/\bcock\b/gi, '@@RC@@');

    // First entry: how the cock first went in matters
    if (session.firstEntry) {
        const v = Math.abs(session.firstEntry.speed);
        const key = v < 10 ? 'entry_slow' : v < 25 ? 'entry_gentle' : v < 45 ? 'entry_firm' : 'entry_slam';
        bits.push(T(key, { who }));
    } else if (n > 0 || session.lastDepth > 0) {
        bits.push(T('entry_already', { who }));
    } else {
        bits.push(T('entry_tease', { who }));
    }
    if (session.entryPopStrain != null && session.entryPopStrain > 1.2) {
        bits.push(T('entry_pop', { who, sec: Math.round(session.entryPopStrain) }));
    }
    if (session.entryAttempts > 0) {
        bits.push(T(session.entryAttempts > 1 ? 'entry_attempts_many' : 'entry_attempts_one', { who, n: session.entryAttempts }));
    }
    if (!boyMode && session.hymenStretches > 0 && !session.hymenBreak) {
        bits.push(T(session.hymenStretches > 1 ? 'hymen_stretch_many' : 'hymen_stretch_one', { who, n: session.hymenStretches }));
    }
    if (!boyMode && session.hymenBreak) {
        const how = T(session.hymenBreak.method === 'thrust' ? 'hymen_break_thrust'
            : session.hymenBreak.method === 'overstretch' ? 'hymen_break_overstretch'
                : 'hymen_break_pressure', { who });
        const blood = cfg.bloodEnabled ? T('hymen_break_blood', { who }) : '';
        bits.push(T('hymen_break', { who, how, blood }));
    }

    if (n > 0) {
        bits.push(T(n > 1 ? 'strokes_many' : 'strokes_one', { n, sec: dur }));
        // stroke character breakdown (deep thrusts / tip-teasing / tiny grinds)
        const deepStrokes = session.strokes.filter(x => x.travel >= 0.3).length;
        const tipStrokes = session.strokes.filter(x => x.peak < 0.28).length;
        const teases = session.strokes.filter(x => x.travel < 0.12 && x.peak >= 0.28).length;
        if (deepStrokes > 0) bits.push(T(deepStrokes > 1 ? 'strokes_deep' : 'strokes_deep_one', { who, n: deepStrokes }));
        const cervixTip = session.strokes.filter(x => x.zone === 'cervix').length;
        if (cervixTip > 0) bits.push(T('strokes_cervixtip', { who, n: cervixTip }));
        if (tipStrokes > 0) bits.push(T(tipStrokes > 1 ? 'strokes_tip' : 'strokes_tip_one', { who, n: tipStrokes }));
        if (teases > 0) {
            bits.push(T(teases > 1 ? 'strokes_grind' : 'strokes_grind_one', { who, n: teases }));
        }
        // Boy mode: shallow wiggles over the gland rub the prostate raw. Report
        // it whether or not the wiggles were short enough to count as grinds.
        if (boyMode && session.prostateGrinds > 0) {
            bits.push(T('boy_prostate_grind', { who }));
        }
        // pace trend: first third vs last third
        const third = Math.max(1, Math.floor(n / 3));
        const early = session.strokes.slice(0, third);
        const late = session.strokes.slice(-third);
        const avgSpeed = arr => arr.reduce((a, s) => a + s.speed, 0) / arr.length;
        const e = avgSpeed(early), l = avgSpeed(late);
        const paceKey = l > e * 1.5 ? 'pace_building'
            : e > l * 1.5 ? 'pace_gentling'
                : l > 25 ? 'pace_hard' : l > 12 ? 'pace_steady' : 'pace_slow';
        bits.push(T(paceKey, { who }));
        const peaks = session.strokes.map(s => s.peak);
        const avgPeak = Math.min(100, Math.round(100 * peaks.reduce((a, b) => a + b, 0) / n));
        const maxPeak = Math.round(100 * Math.max(...peaks));
        const peak = maxPeak > 102 ? T('depth_peak_beyond', { who }) : `${maxPeak}%`;
        bits.push(T('depth_summary', { who, avg: avgPeak, peak }));
        const wombDeep = session.strokes.filter(x => x.zone === 'womb').length;
        const wombTipN = session.strokes.filter(x => x.zone === 'wombTip').length;
        if (wombDeep > 0) bits.push(T('strokes_womb', { who, n: wombDeep }));
        if (wombTipN > 0) bits.push(T('strokes_wombtip', { who, n: wombTipN }));
        // (boy mode's end-wall strokes are reported as deep hits below)
    }
    // Notable pull-backs: slow drags, long pulls, or retreats to the entrance.
    // (The ordinary return half of a rhythm stroke stays implicit.)
    const notableOuts = session.outStrokes.filter(o => o.travel >= 0.35 || o.speed < 8 || o.to < 0.18);
    if (notableOuts.length > 0) {
        const detail = [];
        if (notableOuts.some(o => o.speed < 8)) detail.push(T('outs_slow', { who }));
        if (notableOuts.some(o => o.to < 0.18)) detail.push(T('outs_tip', { who }));
        bits.push(T(notableOuts.length > 1 ? 'outs_many' : 'outs_one',
            { who, n: notableOuts.length, detail: detail.length ? ' — ' + detail.join('; ') : '' }));
    }
    // Boy mode has no cervix: a stroke that reaches the canal's end wall is the
    // deep hit. Derive it from the recorded strokes so it can never disagree
    // with the stroke count.
    const deepHits = boyMode
        ? Math.max(session.deepHits, session.strokes.filter(x => x.zone === 'boyEnd').length)
        : session.deepHits;
    if (deepHits > 0) {
        const deepKey = boyMode
            ? (deepHits > 1 ? 'boy_deep_hits_many' : 'boy_deep_hits_one')
            : (deepHits > 1 ? 'deep_hits_many' : 'deep_hits_one');
        bits.push(T(deepKey, { who, n: deepHits }));
    }
    if (session.ballSlaps >= 2) {
        if (cfg.device === undefined || cfg.device === 'cock') bits.push(T('ball_slaps', { who, n: session.ballSlaps }));
    }
    for (const p of session.pauses) {
        if (p > 1.5) bits.push(T('pause_hold', { who, sec: Math.round(p) }));
    }
    if (session.fullWithdrawals > 0) {
        bits.push(T(session.fullWithdrawals > 1 ? 'withdrawals_many' : 'withdrawals_one', { who, n: session.fullWithdrawals }));
    }
    if (!boyMode && session.cervixStretches > 0 && !session.cervixBreached) {
        bits.push(T(session.cervixStretches > 1 ? 'cervix_stretch_many' : 'cervix_stretch_one', { who, n: session.cervixStretches }));
    }
    if (!boyMode && session.wombStretches > 0 && !session.wombBreached) {
        bits.push(T(session.wombStretches > 1 ? 'womb_stretch_many' : 'womb_stretch_one', { who, n: session.wombStretches }));
    }
    if (!boyMode && session.cervixBreached) bits.push(T('cervix_breached', { who }));
    if (!boyMode && session.wombBreached) bits.push(T('womb_breached', { who }));
    if (!boyMode && session.cervixPierced) bits.push(T('cervix_pierced', { who }));
    if (session.cumVag > 0) {
        const times = session.cumVag > 1 ? ' ' + session.cumVag + ' times' : '';
        bits.push(T(cfg.entry === 'oral' ? 'cum_oral' : state?.hymen.present ? 'cum_vag_hymen' : 'cum_vag', { who, times }));
    }
    if (!boyMode && session.cumWomb > 0) {
        const loads = session.cumWomb > 1 ? T('cum_womb_loads_many', { n: session.cumWomb }) : T('cum_womb_loads_one', {});
        bits.push(T('cum_womb', { who, loads }));
    }
    if (boyMode && session.boyCum > 0) {
        const key = cfg.view === 'pov' ? 'boy_cum_penis' : 'boy_cum_surface';
        const times = session.boyCum > 1 ? ' ' + session.boyCum + ' times' : '';
        bits.push(T(key, { who, times }));
    }

    // Persistent scene state: cumulative load counts + current womb condition.
    // (The scene's fluids persist across turns until Discard, so this reports
    // the running total, not just this session.)
    const fluids = state?.cum;
    if (fluids) {
        const totV = fluids.vagCount, totW = fluids.wombCount;
        if (totV + totW > 0) {
            const parts = [];
            if (totV > 0) parts.push(T(totV > 1 ? 'totals_vag_many' : 'totals_vag_one', { n: totV }));
            if (totW > 0) parts.push(T(totW > 1 ? 'totals_womb_many' : 'totals_womb_one', { n: totW }));
            bits.push(T(totV + totW > 1 ? 'totals_many' : 'totals_one', { who, n: totV + totW, parts: parts.join(', ') }));
        }
        if (!boyMode) {
            const fill_ = fluids.womb;
            if (fill_ > 0.05) {
                const stateKey = fill_ < 0.3 ? 'womb_state_trace'
                    : fill_ < 0.8 ? 'womb_state_partial'
                        : fill_ < 1.15 ? 'womb_state_full'
                            : fill_ < 1.9 ? 'womb_state_overfilled'
                                : fill_ < 3.5 ? 'womb_state_distended'
                                    : fill_ < 6.5 ? 'womb_state_pregnant'
                                        : 'womb_state_absurd';
                // v5.0: without cumflation the belly never swells: past "full" say so instead of describing a bulge
                const key2 = (!cfg.cumflation && fill_ >= 1.15) ? 'womb_state_flat' : stateKey;
                bits.push(T('womb_fill', { who, pct: Math.round(fill_ * 100), state: T(key2, { who, hole: 'pussy' }) }));
            }
        }
        if (cfg.entry === 'anal' && session.stomachReached) bits.push(T('anal_stomach', { who }));
        // v6.0: things you can see on the canvas
        if (session.bulges > 0) bits.push(T(session.bulges > 1 ? 'bulge_many' : 'bulge_one', { who, n: session.bulges }));
        if (session.contractions > 0) bits.push(T(session.contractions > 1 ? 'contract_many' : 'contract_one', { who, n: session.contractions }));
        if (session.syncFinish) bits.push(T('sync_finish', { who }));   // v5.1: the canal runs on into the stomach
        // v5.0: anal: the bowel and the stomach
        if (cfg.entry === 'anal' && state?.cum) {
            const g = state.cum.gut || 0, co = state.cum.colon || 0;
            if (co > 0.25 && g < 0.05) bits.push(T('gut_bowels', { who }));
            if (g > 0.05) {
                let line = T('gut_stomach', { who, pct: Math.round(g * 100) });
                if (cfg.cumflation && g > 1.05) line += ', ' + T('gut_swollen', { who });
                bits.push(line);
                if (!cfg.cumflation && g >= 0.98 && co > 0.8) bits.push(T('gut_stomach_full', { who }));
            }
        }
        if (fluids.vag > 0.4) {
            bits.push(T('vag_flooded', { who, leaking: fluids.leak > 0.3 ? T('vag_leaking', { who }) : '' }));
        }
    }
    if (boyMode && fluids && fluids.boyCumCount > 0) {
        const times = fluids.boyCumCount > 1 ? ' ' + fluids.boyCumCount + ' times' : ' once';
        bits.push(T('boy_cum_total', { who, times, n: fluids.boyCumCount }));
    }

    // fantasy anatomy, piss
    const TYPE_TEXT = { horse: 'a large, flared horse cock', canine: 'a canine cock with a swelling knot at the base', knotted: 'a cock with a thick knot at the base', ribbed: 'a ribbed cock', feline: 'a barbed feline cock', demon: 'a ridged, barbed demon cock that glows red', dragon: 'a scaled dragon cock', tentacle: 'a long, tapering tentacle covered in suckers', alien: 'a glowing, ribbed alien cock', crystal: 'a glowing crystal cock' };
    if (cfg.cockType && cfg.cockType !== 'human' && TYPE_TEXT[cfg.cockType] && (cfg.device === 'cock' || cfg.device === 'strapon')) bits.push(actorize(`{{user}}'s ${cfg.device === 'strapon' ? 'strap-on is shaped like ' : 'cock is '}${TYPE_TEXT[cfg.cockType]}`).replace(/\bcock\b/g, '@@RC@@'));
    if (cfg.recvHasCock && cfg.recvCockType && cfg.recvCockType !== 'human' && TYPE_TEXT[cfg.recvCockType]) bits.push(`${who}'s own cock is ${TYPE_TEXT[cfg.recvCockType]}`);
    if (session.pissGiver > 0) bits.push(actorize(session.pissInside > 0 ? `{{user}} emptied their bladder inside ${who}, warm piss filling ${who} up` : `{{user}} pissed over ${who}, a warm golden stream running down the skin`));
    if (session.pissRecv > 0) bits.push(`${who} peed, a warm golden stream`);
    // extra actions typed in by the user
    if (cfg.customGiver && cfg.customGiver.trim()) bits.push(actorize(`{{user}} also ${cfg.customGiver.trim().replace(/^also\s+/i, '')}`));
    if (cfg.customReceiver && cfg.customReceiver.trim()) bits.push(`${who} also ${cfg.customReceiver.trim().replace(/^also\s+/i, '')}`);
    if (session.handStrokes > 0) bits.push(RC(T('hand_stroke', { who })));
    if (session.spanks > 0 && ['side', 'pov', 'cowgirl'].includes(cfg.view)) {
        bits.push(T(session.spanks === 1 ? 'spank_one' : 'spank', { who, n: session.spanks }));
        const hard = session.hardSpanks || 0;
        bits.push(`${spankText(session.spanks, hard)} landed on ${TOK.poss} ass${hard >= 3 ? `, leaving it bright red with clear handprints` : session.spanks >= 3 ? `, leaving ${TOK.poss} skin pink and warm` : ''}`);
    }
    // ---- v3.8 fun mechanics: Phalaean, loads, landing zones, leaking, quick actions ----
    const F = cfg.fun || {};
    if (F.giverPhal || F.recvPhal) {
        const sem = phalaeanSemen(F.bond, F.scent);
        const fixMate = (s, mate, pos) => s.replaceAll('{mate}', mate).replaceAll('{pos}', pos);
        if (F.giverPhal) {
            const g = { sheathed: F.giverSheathed, tendrils: F.giverExt, wriggle: F.wriggle > 0.3, scent: F.scent, mainIn: F.mainIn, tendrilIn: F.tendrilIn };
            for (const line of phalaeanText(g, actor, sem)) if (!(session.loads?.length && line.startsWith('a release would be'))) bits.push(fixMate(line, who, TOK.gposs));
        }
        if (F.recvPhal) {
            const g = { sheathed: F.recvSheathed, tendrils: F.recvExt, wriggle: F.wriggle > 0.3, scent: F.scent, mainIn: F.mainIn, tendrilIn: F.tendrilIn };
            for (const line of phalaeanText(g, who, sem)) bits.push(RC(fixMate(line, actor, TOK.poss)));
        }
        const ev = session.phalEv || {};
        if (ev.out) bits.push(`the four tendrils slid out of their slits ${ev.out > 1 ? ev.out + ' times' : 'once'}`);
        if (ev.in) bits.push(`the tendrils retracted back into the slits ${ev.in > 1 ? ev.in + ' times' : 'once'}`);
        if (ev.sheathOut) bits.push(`the cock emerged from the sheath bump`);
        if (ev.sheathIn) bits.push(`the cock retracted back into the body, leaving only the furred bump`);
        if (session.stroked && session.stroked.tendril) bits.push(`the tendrils worked over ${session.stroked.tendril} spots`);
    }
    for (const L of (session.loads || [])) {
        const d = describeSemen({ amount: L.amount, viscosity: L.visc, fertility: L.fertility ?? 1, clear: L.clear });
        if (L.phal || L.amount < 0.8 || L.amount > 1.25 || L.visc < 0.8 || L.visc > 1.25) {
            bits.push(`${L.side === 'giver' ? actor : who}'s ${L.clear ? 'release' : 'load'} was ${d.amtWord}, ${d.viscWord}, ${d.color}`);
        }
    }
    {
        const parts = landingText(session.zones, TOK);
        if (parts.length) bits.push(`${actor} came ${parts.join(', and ')}`);
    }
    if (state?.cum && cfg.view !== 'blowjob') {
        const c = state.cum;
        if (cfg.leakPlugged && (c.vag > 0.1 || c.womb > 0.1)) bits.push(`a plug is holding everything inside ${who}, so nothing can leak out`);
        else if ((c.flow || 0) > 0.004 || c.leak > 0.15) {
            const kind = (c.visc || 1) >= 1.6 ? 'thick, ropey strands' : (c.visc || 1) <= 0.5 ? 'thin, runny drops' : 'drops';
            const level = c.leak > 0.15 ? leakWord(c.leak) : 'a slow seep';
            const tot = c.leaked;
            bits.push(`cum is leaking out of ${who}'s ${TOK.hole}: ${level}, ${kind} running down ${TOK.poss} skin and pooling on the sheets${tot > 0.05 ? ` (about ${tot.toFixed(1)} loads have run out so far)` : ''}`);
        }
        if (session.squeezes > 0) bits.push(`${who} squeezed and pushed, a gush of cum pushing out${session.squeezes > 1 ? ` (${session.squeezes} times)` : ''}`);
    }
    if (F.precum > 0.15 && cfg.device === 'cock') bits.push(F.precumClear ? `clear precum is beading and dripping from ${actor}'s tip` : `precum is beading and dripping from ${actor}'s tip`);
    if (F.ambience && AMBIENCE[F.ambience]?.text) bits.push(`the scene is set in ${AMBIENCE[F.ambience].text}`);
    for (const l of propLines(F.props || [], TOK, who)) bits.push(l);
    for (const l of enchantLines(F.ench || [], TOK, who)) bits.push(l);
    { const a = raceLine(F.giverRace, actor), b = raceLine(F.recvRace, who); if (a) bits.push(a); if (b) bits.push(b); }
    if (session.edges) bits.push(`${actor} edged ${who} ${session.edges} time${session.edges > 1 ? 's' : ''}, stopping right at the brink each time while ${who} trembled and begged`);
    else if (F.edging) bits.push(`${actor} is edging ${who}, holding ${TOK.obj} back every time ${TOK.poss} climax gets close`);
    if (session.spotHits) bits.push(`${actor} found ${who}'s sweet spot and kept hitting it (${session.spotHits} time${session.spotHits > 1 ? 's' : ''}), making ${TOK.obj} shake`);
    if (session.syncSec >= 6) bits.push(`${actor} and ${who} fell into a steady, perfectly matched rhythm`);
    for (const d of (session.dares || [])) bits.push(actorize(`{{user}} and ${who} are playing a dare: "${d}"`));
    if (F.tone) { const tl = toneLine(F.tone, actor, who); if (tl) bits.push(tl); }
    if (session.quick || session.quickR) {
        const gg = cfg.giverGender, rg = cfg.receiverGender;
        const anat = {
            recvHasCock: cfg.recvHasCock, recvHasPussy: rg !== 'male', recvHasBreasts: rg !== 'male',
            giverHasCock: gg !== 'female', giverHasPussy: gg !== 'male', giverHasBreasts: gg !== 'male',
        };
        const g = [], r = [];
        for (const a of QUICK_ACTIONS) {
            const ng = session.quick?.[a.id], nr = session.quickR?.[a.id];
            if (ng && quickActionVisible(a, anat, 'g')) g.push(quickActionText(a, TOK, who, 'g', actor) + (ng > 1 ? ` (x${ng})` : ''));
            if (nr && quickActionVisible(a, anat, 'r')) r.push(quickActionText(a, TOK, who, 'r', actor) + (nr > 1 ? ` (x${nr})` : ''));
        }
        if (g.length) bits.push(actorize(`{{user}} also ${g.join(', ')}`));
        if (r.length) bits.push(`${who} also ${r.join(', ')}`);
        const cw = comboWord(session.maxCombo || 0);
        if (cw && (g.length + r.length) >= 3) bits.push(`the touches came one after another in ${cw}, with no pause between them`);
    }
    if (session.said?.length) {
        const sv = voiceSaid(session.said.slice(-8));
        if (sv.g.length) bits.push(actorize(`{{user}} said: ${sv.g.map(x => `"${x}"`).join(' ')}`));
        if (sv.r.length) bits.push(`${who} said: ${sv.r.map(x => `"${x}"`).join(' ')}`);
    }

    // Orgasms from the Cum / Squirt buttons (counted by index.js)
    if (session.recvSquirt > 0 && session.recvCum > 0) bits.push(RC(T('futa_orgasm', { who })));
    else {
        if (session.recvSquirt > 0) bits.push(T('squirt_recv', { who }));
        if (session.recvCum > 0) bits.push(RC(T('orgasm_recv_m', { who })));
    }
    if (session.giverSquirt > 0) bits.push(T('orgasm_giver_f', { who }));
    if (session.giverCumOut > 0) bits.push(T(cfg.view === 'titjob' ? 'cum_titjob' : (cfg.view === 'trib' || cfg.device === 'none') ? 'cum_nopen' : 'cum_outside', { who }));   // v4.9: nothing to pull out of in tribbing

    // Resistance / stretching state (also scene-persistent)
    if (state) {
        const reachNow = state.maxReach;
        if (session.frontierStart != null && reachNow - session.frontierStart > 1.5) {
            const fromPct = Math.round(100 * session.frontierStart / state.MAX_NORMAL);
            const toPct = Math.round(100 * reachNow / state.MAX_NORMAL);
            bits.push(T('frontier', { who, from: fromPct, to: toPct }));
        }
        if (state.strainAcc > 3) {
            bits.push(T('strain_time', { who, sec: Math.round(state.strainAcc) }));
        }
        state.strainAcc = 0;
        const loose = state.loose;
        if (state.entrancePopped || reachNow > 1) {
            bits.push(T(loose < 0.25 ? 'loose_tight' : loose < 0.6 ? 'loose_mid' : 'loose_open', { who }));
            const reachPct = Math.round(100 * reachNow / state.MAX_NORMAL);
            if (reachPct > 5) bits.push(T('deepest_ever', { who, pct: Math.min(100, reachPct) }));
        }
        if (!boyMode && state.hymen.present) {
            const weak = state.hymenOver > 0
                ? T(state.hymenOver > 1 ? 'virgin_weak_many' : 'virgin_weak_one', { n: state.hymenOver })
                : '';
            bits.push(T('virgin_intact', { who, weak }));
        } else if (!boyMode && state.hymen.broken) {
            bits.push(T('virgin_taken', { who }));
        }
        if (!boyMode && !state.pierce && (state.cervixHits > 0 || state.cervixOver > 0)) {
            const wear = state.cervixOver > 0
                ? T(state.cervixOver > 1 ? 'cervix_wear_weak_many' : 'cervix_wear_weak_one', { n: state.cervixOver })
                : T('cervix_wear_held', {});
            bits.push(T(state.cervixHits === 1 ? 'cervix_knocks_one' : 'cervix_knocks_many', { who, n: state.cervixHits, wear }));
        } else if (!boyMode && state.pierce) {
            if (state.wombBroken) {
                bits.push(T('cervix_open_womb_claimed', { who }));
            } else {
                const weak = state.wombOver > 0
                    ? T(state.wombOver > 1 ? 'womb_weak_many' : 'womb_weak_one', { n: state.wombOver })
                    : '';
                bits.push(T('cervix_open_tip', { who, weak }));
            }
        }
    }

    const maxPeakEnd = session.strokes.length ? Math.max(...session.strokes.map(x => x.peak)) : 0;
    if (boyMode) {
        if (session.boyCum > 0) {
            bits.push(T(cfg.view === 'pov' ? 'boy_end_cum' : 'boy_end_cum_surface', { who }));
        } else if (!session.endedInside) {
            bits.push(T('boy_end_out', { who }));
        } else {
            bits.push(maxPeakEnd > 0.7 && session.lastDepth < 0.35
                ? T('end_shallow', { who, pct: Math.round(session.lastDepth * 100) })
                : T('end_inside', { who, pct: Math.round(session.lastDepth * 100) }));
        }
    } else {
    bits.push(!session.endedInside
        ? T('end_out', { who })
        : (maxPeakEnd > 0.7 && session.lastDepth < 0.35)
            ? T('end_shallow', { who, pct: Math.round(session.lastDepth * 100) })
            : T('end_inside', { who, pct: Math.round(session.lastDepth * 100) }));
    }

    // Position description — map all position keys
    const posOverride = describeScene(cfg, who, TOK);
    const posKey = {
        side: 'pos_side', pov: 'pos_pov',
        cowgirl: 'pos_cowgirl', revcow: 'pos_revcow',
        doggy: 'pos_doggy', spoon: 'pos_spoon',
        blowjob: 'pos_blowjob', titjob: 'pos_titjob',
        trib: 'pos_trib',
    }[cfg.view] || (cfg.view === 'side' ? 'pos_side' : 'pos_pov');
    const posDesc = posOverride ? actorize(posOverride) : T(posKey, { who });

    // Gender context header
    const gg = cfg.giverGender || 'male';
    const rg = cfg.receiverGender || 'female';
    const genderNote = `[Giver: ${gg}, Receiver: ${rg}]`;

    const preamble = fill(
        actorize((cfg.actionPreamble || '').trim() || cfg.defaultPreamble)
            .replaceAll('{{receiver}}', who)
            .replaceAll('{{position}}', posDesc)
            .replaceAll('{{giverGender}}', gg)
            .replaceAll('{{receiverGender}}', rg),
        TOK,
    );
    if (cfg.view === 'trib' || cfg.view === 'titjob' || cfg.device === 'none') {
        // nothing is inside anyone: keep only motion + hand play + orgasms
        // v4.9: lines about a tip, an entrance or a hole gripping the device made no sense here (nothing is inside)
        const keep = bits.filter(b => /stroke|grind|came|cum|squirt|orgasm|@@RC@@|gripping and stroking|spank|pissed|peed|also |cock is|strap-on is|own cock/i.test(b)
            && !/inside|buried|depth|cervix|womb|balls|already|the tip|entrance|untouched|stretched to take|loosened and slick/i.test(b));
        const many = n > 1;
        const noun = cfg.view === 'trib' ? (many ? 'grinding motions' : 'grinding motion')
            : cfg.view === 'titjob' ? (many ? `strokes between ${TOK.poss} breasts` : `stroke between ${TOK.poss} breasts`)
                : (many ? 'movements' : 'movement');
        const motion = n > 0 ? [`${n} ${noun} over ~${dur}s`] : [];
        bits.length = 0; bits.push(...motion, ...keep.filter(b => !motion.includes(b) && !/^\d+ (stroke|grind|movement)/.test(b)));
        if (!bits.length) bits.push(cfg.view === 'trib' ? 'they are pressed together, not moving yet' : 'nothing is moving yet');
    }
    // v5.1: a turn can use several holes / positions. Earlier parts come in as cfg.earlier (from partOnly calls,
    // already finished text); a partOnly call returns just its own labelled sentence. The noun fixes below run on
    // this part only, so an earlier "pussy" part is never rewritten by a later "ass" part.
    const partLabel = `in ${who}'s ${{ anal: 'ass', oral: 'mouth' }[cfg.entry] || (boyMode ? (TOK.hole || 'ass') : 'pussy')} (${PART_POS[cfg.view] || cfg.view})`;
    const tx = str => {
        let t = str;
        if (boyMode && cfg.view !== 'trib' && cfg.view !== 'titjob') t = maleNouns(t, TOK.hole);   // male receiver: swap female nouns in phrase-pack overrides
        if (cfg.device && cfg.device !== 'cock' && cfg.view !== 'trib') { const o = ORGAN[cfg.device] || 'hand'; t = t.replace(/\bcock\b/gi, o).replace(/\bshaft\b/gi, o); }
        if (cfg.entry === 'oral') t = t.replace(/\bentrance\b/g, 'lips').replace(/\bdeep wall\b/g, 'the back of the throat');   // v4.9
        t = t.replaceAll('@@RC@@', 'cock');
        if (gg === 'female') t = femaleGiverNouns(t);
        return t;
    };
    if (cfg.detail === 'short') { const kept = trimBits(bits, 'short'); bits.length = 0; bits.push(...kept); }
    else if (cfg.detail === 'detailed' && n > 0) bits.push(`${n} movement${n === 1 ? '' : 's'} over about ${dur}s in all`);
    const body = tx(bits.join('; '));
    if (cfg.partOnly) return `${partLabel}: ${body}`;
    let text = cfg.earlier?.length
        ? `${tx(`${preamble} ${genderNote}`)} Earlier this turn, ${cfg.earlier.join('. Then, ')}. Then, ${partLabel}: ${body}.]`
        : `${tx(`${preamble} ${genderNote}`)} ${body}.]`;
    if (cfg.oocNote && cfg.oocNote.trim()) text += ` [OOC note: ${cfg.oocNote.trim()}]`;
    return text;
}

// When the giver is female, any reference to "her cock" in giver context
// should read "her pussy" / "her fingers" etc. This is a light pass for
// phrase-pack compat; built-in phrases already use anatomy tokens.
function femaleGiverNouns(text) {
    return text; // anatomy tokens handle this correctly already
}

// Minimal noun swap for a male taker: what he is penetrated in is his ass/hole,
// not a pussy. Case of the first letter is preserved.
function maleNouns(text, hole = 'ass') {
    const fix = (repl) => (m) => (m[0] === m[0].toUpperCase() ? repl[0].toUpperCase() + repl.slice(1) : repl);
    return text
        .replace(/\bpussies\b/gi, fix(hole + 's'))
        .replace(/\bpussy\b/gi, fix(hole))
        .replace(/\bvagina\b/gi, fix(hole))
        .replace(/\bcunt\b/gi, fix('hole'));
}

// Position + device + entry sentence, built from what the scene actually shows
// so the text can never disagree with the render. Returns '' to fall back to
// the editable pos_* phrases (plain cock + vaginal scenes keep their wording).
const POS_TAIL = {
    side: 'from behind while standing', pov: 'from the front in missionary',
    cowgirl: 'while {who} rides astride on top (cowgirl: the giver lies on their back and stays still while the receiver moves)',
};
function describeScene(cfg, who, TOK) {
    const dev = cfg.device, view = cfg.view, entry = cfg.entry;
    const org = ORGAN[dev] || 'cock';
    const g = '{{user}}';
    if (view === 'trib') return `${g} and ${who} are grinding their bare pussies together, tribbing (no penetration, nothing inside)`;
    if (view === 'titjob') return `${who}'s breasts are pressed around ${g}'s ${org}, sliding it between them (titjob, no penetration)`;
    if (view === 'blowjob') return `${who} is giving ${g} oral: ${g}'s ${org} is in ${TOK.poss} mouth and slides down ${TOK.poss} throat`;
    if (dev === 'none') return `${g} is with ${who} (${POS_TAIL[view] || ''}), nothing is penetrating right now`.replace('{who}', who);
    if (dev === 'cock' && entry === 'vag' && !cfg.recvHasCock) return '';
    const verb = dev === 'finger' ? 'fingering' : dev === 'tongue' ? 'licking and tongue-fucking' : dev === 'strapon' ? 'fucking' : 'penetrating';
    const hole = entry === 'anal' ? `${who}'s ass` : `${who}'s pussy`;
    const tail = (POS_TAIL[view] || '').replaceAll('{who}', who);
    const tool = dev === 'finger' ? 'with two fingers' : dev === 'tongue' ? '' : dev === 'strapon' ? 'with a pink silicone strap-on' : 'with a cock';
    return `${g} is ${verb} ${hole} ${tool} ${tail}`.replace(/\s+/g, ' ').replace(' ,', ',').trim();
}

// v6.0 report length. Short keeps the opening line plus the moments that matter most
// (finishing, fluids, depth milestones), capped so the bot gets a quick read.
const KEY_BITS = /(cum|came|finish|full|orgasm|squirt|fill|stomach|womb|bulge|clench|spasm|together|overflow|gush|pull(ed)? out|knot|blood)/i;
export function trimBits(bits, detail, max = 6) {
    if (detail !== 'short' || bits.length <= max) return bits.slice();
    const out = [bits[0]];
    for (const b of bits.slice(1)) if (KEY_BITS.test(b) && out.length < max) out.push(b);
    for (const b of bits.slice(1)) if (out.length < max && !out.includes(b)) out.push(b);
    return bits.filter(b => out.includes(b));   // original order
}
