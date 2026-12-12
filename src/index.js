// Bogos X-Ray (fork of Silly X-Ray by EmotionalCat420) — complete overhaul fork
// Features: gender system (Male/Female/Futa) separate from pronouns,
// compact UI with dropdowns, proper orgasm system, fingering/licking toggles,
// titjob position, blowjob with throat view, futa mode, name inputs in panel.

import { $, jQuery, toastr, eventSource, event_types, saveSettingsDebounced, saveSettings, setExtensionPrompt,
    extension_settings, extension_prompt_types, extension_prompt_roles, getContext, sendAsUser, appendToComposer,
    addStyles, addLauncher, chatDebug } from './lumiverse.js';

// Lumiverse: sending a user message already starts the reply, so there is no separate Generate step.
const Generate = async () => {};
const sendMessageAsUser = sendAsUser;
const sendAction = sendAsUser;

import { createSim, CENTERLINES } from './simFacade.js';
import { SKIN_TONES, herTone, himTone } from './skins.js';
import { buildSummary, promptTokens, responderRole } from './summary.js';
import { DEFAULT_PHRASES, fill } from './phrases.js';
import { createSideRenderer } from './renderSide.js';
import { createLoveRenderer } from './renderLove.js';
import { setBgTheme, SCENES } from './scenes.js';
import { ENCHANTS, RACES, enchantMult, enchantGlow, PROPS, DARES, AMBIENCE, propMult, syncScore, spotHeat, heatWord, phalaeanSemen, describeSemen, giverArousalGain, ZONES, ZONE_ORDER, zonesVisible, QUICK_ACTIONS, quickActionVisible, quickActionText, PHAL, QUICK_CATS, TONES, VOICE_LINES, toneMult, comboBonus, arousalWord, BADGES, newBadges } from './fun.js';
import { COCK_TYPES } from './config.js';
import { mountExtras } from './extrasUi.js';
import { PLACES, PLACE_LABELS, TOGGLES as SPICE_TOGGLES, normalizeSpice } from './spice.js';
import { fillDefaults, cloneValue, migrateMerged } from './qol.js';
import { applyLayout, migratePane, TAB_IDS } from './layout.js';
import { mountGuide, createTour, mountSearch, mountSwipe, editReport, mountWhatsNew, shouldShowWhatsNew, debugInfo } from './guide.js';
import { saveSlot, deleteSlot, findSlot, applyScene, captureScene as snapshotScene, characterKey, characterLabel } from './slots.js';
import { syncControls } from './uiSync.js';
import { resetBodyKeys } from './bodyReset.js';
import { setScenery } from './cosmetics.js';
import { THEMES, themeOptions, resolveTheme, decoParticles, DECO, AUTO_SEASON, DEFAULT_THEME } from './themes.js';
import { PERF, setPerf, looksMobile } from './perf.js';

const VERSION = '1.0.0';   // Bogos X-Ray v1 (built on the Silly X-Ray fork line up to 6.0)
const BRAND = 'Bogos X-Ray';   // v6.0: display name (the settings key stays 'silly-xray' so nobody loses their setup)
let extras = null;
// v6.0: last few errors from this extension, for "Copy debug info"
const errRing = [];
try {
    const keep = (m) => { errRing.push(`${new Date().toISOString().slice(11, 19)} ${m}`); if (errRing.length > 12) errRing.shift(); };
    window.addEventListener('error', e => { if (/x-?ray|bogos|silly opus/i.test(e.filename || '')) keep(`${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}`); });
    window.addEventListener('unhandledrejection', e => { const st = String(e.reason?.stack || e.reason || ''); if (/x-?ray|bogos|silly opus/i.test(st)) keep(st.split('\n').slice(0, 2).join(' ')); });
    globalThis.SXR_ERR = keep;
} catch { /* no window */ }   // v4.2 interface layer (group, poses, pause, meters), mounted in jQuery ready

// Settings are normally saved on a debounce; a reload right after would lose them.
async function flushSettings() { await saveSettings(); }
import { resolveScene, allowedDevices, viewAllowed, DEVICE_LABELS, hasCock, hasPussy } from './config.js';
import { createTouchSystem, TOUCH_ACTIONS } from './touchSystem.js';
import { createBodyPhysics, setupFemaleBody, setupMaleBody } from './bodyPhysics.js';

const MODULE = 'silly-xray';

// Gender constants
const GENDER = { MALE: 'male', FEMALE: 'female', FUTA: 'futa' };

// Position definitions
const POSITIONS = {
    pov:     { label: 'Missionary',  altLabel: 'missionary' },
    side:    { label: 'From Behind', altLabel: 'standing from behind' },
    cowgirl: { label: 'Cowgirl (receiver rides)', altLabel: 'cowgirl, the receiver rides while the giver lies back' },
    blowjob: { label: 'Blowjob',     altLabel: 'blowjob' },
    titjob:  { label: 'Titjob',      altLabel: 'titjob' },
    trib:    { label: 'Tribbing',    altLabel: 'tribbing' },
};

const DEFAULT_LIVE_PROMPT = '[LIVE MODE: Respond ONLY with {{receiver}}\'s spoken words — MUST send 5 lines of dialogue, each fully wrapped in double quotes. No narration, no actions, no asterisks, no inner thoughts, nothing outside the quotes. Keep each line under 80 words. <IMPORTANT> Only allow the FIRST LINE to annotate the sexual actions. The 2nd, 3rd, 4th and 5th lines: react to context, their relationship, consent, and situation — NO self-annotating of sex actions. <IMPORTANT>]';
const DEFAULT_ACTION_PREAMBLE = '[{{user}} is performing an action. NOTE: this is SOLELY {{user}}\'s action, not {{receiver}}\'s intent or thoughts. Position: {{position}}. Gender/anatomy: {{giverGender}} giver, {{receiverGender}} receiver. The following is what just happened:]';
const DEFAULT_STYLE_GUIDE = '[Narration guide: the bracketed action report above is stage direction, not lines to repeat. Write {{receiver}}\'s reaction in fresh words: natural dialogue and body language from {poss} perspective.]';

const DEFAULT_LIMITS = {
    penisInches:    { min: 1,   max: 24,   step: 0.5 },
    boyPenisInches: { min: 1,   max: 15,   step: 0.5 },
    maxDepthPct:    { min: 100, max: 200,  step: 5   },
    tightness:      { min: 0.1, max: 4,    step: 0.1 },
    canalTightness: { min: 0.1, max: 5,    step: 0.1 },
    canalLength:    { min: 0.4, max: 2.0,  step: 0.05},
    wombCapacity:   { min: 100, max: 2000, step: 50  },
    wallDamping:    { min: 1,   max: 20,   step: 1   },
    jiggleScale:    { min: 0,   max: 5,    step: 0.1 },
    shaftDamping:   { min: 1,   max: 30,   step: 1   },
    autoPace:       { min: 0.05,max: 4,    step: 0.05},
    idleEndSec:     { min: 1,   max: 300,  step: 1   },
    liveTurnSec:    { min: 5,   max: 600,  step: 5   },
    phalBond:       { min: 0,   max: 100,  step: 1   },
    phalMainInches: { min: 1,   max: 24,   step: 0.5 },
    phalTendrilInches: { min: 1, max: 24,  step: 0.5 },
    leakRate:       { min: 0.1, max: 5,    step: 0.1 },
    leakThreshold:  { min: 0,   max: 1.5,  step: 0.05},
    precumAmount:   { min: 0,   max: 3,    step: 0.1 },
    loadSize:       { min: 0.05,max: 8,    step: 0.05},
    loadVisc:       { min: 0.1, max: 4,    step: 0.1 },
    giverArousalRate:{ min: 0.2, max: 4,   step: 0.1 },
    arousalRate:    { min: 0.2, max: 4,    step: 0.1 },
    breastSize:     { min: 0.6, max: 1.6,  step: 0.05},
    cumAmount:      { min: 0.2, max: 3,    step: 0.1 },
    girth:          { min: 0.6, max: 1.5,  step: 0.05},
    recvGirth:      { min: 0.6, max: 1.6,  step: 0.05},
    firmness:       { min: 0,   max: 1,    step: 0.05},
    timeSpeed:      { min: 0.1, max: 3,    step: 0.1 },
    pregMonths:     { min: 1,   max: 9,    step: 1   },
};

const defaultSettings = {
    view: 'side',
    receiverName: '',
    giverName: '',
    playAsReceiver: false,
    mode: 'append',
    injectDepth: 1,
    idleEndSec: 3,
    autoSendIdle: false,   // v5.1: off = nothing reaches the chat until you press End & Send
    liveTurnSec: 10,
    bubblePlace: 'below',
    livePrompt: DEFAULT_LIVE_PROMPT,
    actionPreamble: DEFAULT_ACTION_PREAMBLE,
    wallDamping: 7,
    jiggleScale: 1.0,
    shaftDamping: 16,
    tightness: 1.0,
    canalTightness: 1.0,
    virginMode: false,
    bloodEnabled: true,
    wombCapacity: 3,
    penisInches: 10,
    boyMode: false,
    boyPenisInches: 6,
    giverPronouns: 'auto',
    takerPronouns: 'auto',
    maxDepthPct: 150,
    canalLength: 1.0,
    skinHer: 'anime',
    skinHim: 'anime',
    lvUserName: '',   // Lumiverse: your name / the character's name, used for {{user}} and {{char}}
    lvCharName: '',
    styleGuide: DEFAULT_STYLE_GUIDE,
    phrasePackText: '',
    autoMode: false,
    autoOrgasm: false,
    firmness: 0.8,
    autoAim: true,
    cockType: 'human', recvCockType: 'human', strapColor: 'pink', cumColor: 'classic', fillMode: 'full', fillColor: '#4a1830',
    pissEnabled: false, fluidPhysics: true, heartsOn: false, shake: false, timeSpeed: 1, wetShine: false, glowXray: false, autoSpank: false,
    customGiver: '', customReceiver: '', oocNote: '',
    customHer: '', customHim: '', xrayTheme: 'rose', bgTheme: 'plum', breastSize: 1, cumAmount: 1, girth: 1, recvGirth: 1, lipColor: '',
    arousalRate: 1,
    // v4.6 scenery: backdrops for locations, props / marks on the body, cast cards for everything off-camera
    visBackdrop: true, visProps: true, visCards: true,
    // v4.7: draw the vaginal and the anal canal together and let the device move between them
    bothHoles: false,   // v5.0: one hole for new installs; the other is reached with the ⇅ hole button (or by moving up in From Behind)
    editBeforeSend: false,   // v5.0: show the report in an editor before a manual End & Send
    tourDone: false,         // v5.0: the first-run tour has been shown
    sceneSlots: [],          // v5.0: saved scenes [{ name, at, data }]
    perCharacter: false,     // v5.0: remember the scene setup per character / group chat
    charProfiles: {},        // v5.0: { characterKey: scene data }
    touchHands: false,  // v5.1: press-and-hold hand / tongue touches on the body (off: a tap on the body is always a spank)
    cumflation: false,  // v5.0: off = cum never swells the body (the womb still fills and overflows out); on = stomach and belly grow
    // v4.8: stomach for anal entry, and how glossy the oil prop is (0.3 light sheen .. 2.5 dripping)
    stomachView: true, oilShine: 1.4,
    // v3.8
    phalBond: 50, phalScent: false, phalSheathed: false, phalTendrilMode: 'auto', phalWriggleMode: 'auto', phalRSheathed: false, phalRTendrils: true,
    phalMainInches: 7, phalTendrilInches: 8,
    loadSize: 1, loadVisc: 1, leakShow: true, leakStrands: true, leakPuddles: true, leakRate: 1, leakThreshold: 0.6, leakPlug: false,
    precumOn: true, precumAmount: 1, giverArousalOn: true, giverArousalRate: 1, giverAutoOrgasm: false,
    cumTarget: 'auto', spankForce: 'normal',
    propsOn: [], enchOn: [], giverRace: 'human', recvRace: 'human', ambience: 'none', edging: false, sweetSpotOn: true, syncOn: true,
    autoPace: 0.7,
    // v4.1 interface and fun
    // v4.2 group, poses, mechanics, accessibility
    grpOn: false, grpPeople: [], grpLog: [], grpFormation: '', spice: { tone: '', dynamic: 'equal', place: '', on: [] }, stats: {}, pose: '', staminaOn: false, staminaRate: 1, comfortOn: false,
    uiTextScale: 1, uiMotion: 'auto', uiBigTargets: false, hotkeys: true,
    uiTheme: DEFAULT_THEME, uiDeco: true, perfMode: 'auto', reportLength: 'normal', lastSeenVersion: '', uiFx: true, haptics: true, uiCompact: false, dockCollapsed: false, tone: '', quickSide: 'g', quickCat: 'all', voiceCat: 'sweet', dockPane: 'play', badges: {},
    // Gender system (separate from pronouns)
    giverGender: GENDER.MALE,
    receiverGender: GENDER.FEMALE,
    // Toggles
    device: 'auto',
    entry: 'vaginal',
    cervixPenetration: false,
    fingerInches: 2.8,
    tongueInches: 2.2,
    // MDRG overhaul: X-ray toggle (default OFF = outer body only), tongue mode
    xrayOn: true,   // v4.9: new installs start with the X-ray on, so the canal and device are visible from the first drag
    tongueMode: false,
    // Legacy compat
    femaleGiver: false,
    receiverGirl: true,
    limits: {},
};

function settings() {
    if (!extension_settings[MODULE]) extension_settings[MODULE] = {};
    const s = extension_settings[MODULE];
    fillDefaults(s, defaultSettings);   // clones objects/arrays: the defaults must never be mutated through s
    if (!s.limits) s.limits = {};
    // Migrate legacy femaleGiver
    if (s.femaleGiver && s.giverGender === GENDER.MALE) s.giverGender = GENDER.FEMALE;
    if (!s.livePrompt) s.livePrompt = DEFAULT_LIVE_PROMPT;
    if (!s.actionPreamble) s.actionPreamble = DEFAULT_ACTION_PREAMBLE;
    if (!s.styleGuide) s.styleGuide = DEFAULT_STYLE_GUIDE;
    return s;
}

function lim(key) {
    const s = settings();
    const override = s.limits?.[key] || {};
    const def = DEFAULT_LIMITS[key] || { min: 0, max: 100, step: 1 };
    return { ...def, ...override };
}

// Gender helpers
function giverHasCock(s) {
    return s.giverGender === GENDER.MALE || s.giverGender === GENDER.FUTA;
}
function giverHasPussy(s) {
    return s.giverGender === GENDER.FEMALE || s.giverGender === GENDER.FUTA;
}
function receiverHasCock(s) {
    return s.receiverGender === GENDER.MALE || s.receiverGender === GENDER.FUTA;
}
function receiverHasPussy(s) {
    return s.receiverGender === GENDER.FEMALE || s.receiverGender === GENDER.FUTA;
}
function scene(s = settings()) { return resolveScene(s); }
// Touch zones for the receiver in this scene, filtered by anatomy. Genital zones are left out while the
// device is using that hole, so a drag that starts on the entrance still moves the device.
function touchZonesFor(R) {
    const table = SCENES[R.view]?.touch || {};
    const out = [];
    for (const [name, z] of Object.entries(table)) {
        const key = name.replace(/\d+$/, '');
        if (/^(breast|nipple)/.test(key) && !R.recvHasBreasts) continue;
        if ((key === 'pussy' || key === 'clit') && (!R.recvHasPussy || (R.xray && R.entry === 'vag'))) continue;
        out.push({ name: key, cx: z[0], cy: z[1], rx: z[2], ry: z[3], rotation: z[4] || 0 });
    }
    return out;
}
function darken(hex, amt) {
    const n = parseInt(String(hex).slice(1), 16) || 0, f = v => Math.max(0, Math.min(255, v + amt));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function tonesFor(s) {   // presets, overridden by custom colours when set
    const her = { ...herTone(s.skinHer) }, him = { ...himTone(s.skinHim) }, giverBody = { ...herTone(s.skinHim) };
    const recvHim = { ...himTone(s.skinHer) };
    if (s.customHer) { her.skin = s.customHer; her.skinLine = darken(s.customHer, -80); recvHim.shaft = darken(s.customHer, -6); recvHim.shaftLine = darken(s.customHer, -80); recvHim.glans = darken(s.customHer, -34); recvHim.glansLine = darken(s.customHer, -90); }
    if (s.customHim) { giverBody.skin = s.customHim; giverBody.skinLine = darken(s.customHim, -80); him.shaft = darken(s.customHim, -4); him.shaftLine = darken(s.customHim, -80); him.glans = darken(s.customHim, -34); him.glansLine = darken(s.customHim, -90); }
    return { her, him, giverBody, recvHim };
}
// v4.6: push the on / off state of every location, prop, toggle, enchantment and race to the canvas (cosmetics.js). Cheap when nothing changed.
function refreshScenery() {
    const s = settings();
    try { setScenery(s, { oil: s.oilShine ?? 1.4, motion: !extras?.motionReduced(), backdrop: s.visBackdrop !== false, props: s.visProps !== false, cards: s.visCards !== false }); }
    catch (e) { console.warn('[bogos-xray] scenery', e); }
}
function applyLook() {
    const s = settings();
    refreshScenery();
    setBgTheme(s.bgTheme || 'plum');
    if (!renderer) return;
    const tn = tonesFor(s);
    renderer.setSkin?.(tn.her, tn.him, tn.giverBody, tn.recvHim);
    renderer.setLook?.({ cumflation: !!s.cumflation, stomach: s.stomachView !== false, theme: s.xrayTheme, breast: s.breastSize, cum: s.cumAmount, lip: s.lipColor, fill: s.fillMode, fillColor: s.fillColor,
        wet: s.wetShine || (s.propsOn || []).includes('oil'), glow: s.glowXray, shake: s.shake && !extras?.motionReduced(), hearts: s.heartsOn, cumColor: s.cumColor, fluidPhys: s.fluidPhysics !== false, impreg: false,
        leak: { show: s.leakShow !== false, strands: s.leakStrands !== false, puddles: s.leakPuddles !== false, plugged: !!s.leakPlug } });
    if (sceneCfg) {
        sceneCfg.giverSkin = tn.giverBody; sceneCfg.strapColor = s.strapColor; sceneCfg.recvCockType = s.recvCockType;
        if (wombSealed(s) && sim?.state?.pierce) { sim.state.wombBroken = false; sim.setPierce(false); }
        { const R0 = scene(s); sceneCfg.pregnant = R0.pregnant; sceneCfg.pregMonths = R0.pregMonths; sceneCfg.impregnation = R0.impregnation; }
    }
    try {
        updatePregNote(); renderEffects();
        const R = scene(s), open = R.entry === 'vag' && R.recvHasPussy && !wombSealed(s);
        $('#sillyxray_break, #sillyxray_womb').toggleClass('sillyxray-boy-off', !open);
    } catch (e) { /* panel not mounted yet */ }
}
function wombSealed() { return false; }   // Bogos X-Ray v1: pregnancy removed, the womb is never sealed
// every active cosmetic / fun setting as a visible chip, so nothing is on without showing in the UI
function renderEffects() {
    const s = settings(), chips = [], esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const add = (icon, label) => chips.push(`<span class="sxr-fx">${icon} ${esc(label)}</span>`);
    for (const p of PROPS) if ((s.propsOn || []).includes(p.id)) add(p.icon, p.label);
    for (const e of ENCHANTS) if ((s.enchOn || []).includes(e.id)) add(e.icon, e.label);
    if (s.giverRace && s.giverRace !== 'human' && RACES[s.giverRace]) add('🧬', `Giver: ${RACES[s.giverRace].label}`);
    if (s.recvRace && s.recvRace !== 'human' && RACES[s.recvRace]) add('🧬', `Receiver: ${RACES[s.recvRace].label}`);
    if (s.ambience && s.ambience !== 'none' && AMBIENCE[s.ambience]) add('🕯', AMBIENCE[s.ambience].label);
    const place = s.spice?.place; if (place && PLACE_LABELS[place]) add('📍', PLACE_LABELS[place]);
    for (const id of (s.spice?.on || [])) { const tg = SPICE_TOGGLES.find(x => x.id === id); if (tg) add(tg.icon, tg.label); }
    const R = scene(s);
    for (const [k, icon, label] of [['pissEnabled', '💧', 'Piss'], ['heartsOn', '💗', 'Hearts'], ['shake', '📳', 'Shake'], ['wetShine', '✨', 'Wet shine'], ['glowXray', '🩻', 'X-ray glow'], ['autoSpank', '🖐', 'Auto spank'], ['edging', '⏳', 'Edging'], ['virginMode', '🌸', 'Virgin']]) if (s[k]) add(icon, label);
    $('#sxr_effects').html(chips.join(''));   // v4.9: nothing at all when nothing is on (the empty chip covered the status line)
}
function updatePregNote() { $('#sillyxray_qcervixpen, #sillyxray_cervixpen').prop('disabled', false); }   // pregnancy removed in Bogos X-Ray v1
function isBoyMode(s) {
    // "boy mode" in the sim/text = no womb, hymen or cervix (anal, oral, male receiver)
    const e = scene(s).entry; return e === 'anal' || e === 'oral';
}
function autoPron(gender, own) { return own && own !== 'auto' ? own : (gender === GENDER.MALE ? 'he' : 'she'); }
function isFemaleGiver(s) {
    return s.giverGender === GENDER.FEMALE || s.giverGender === GENDER.FUTA;
}

function effectiveNames(s) {
    const player = receiverIsPlayer(s);   // typed names win in every mode; the macros are only the fallback
    return {
        receiverName: (s.receiverName || '').trim() || (player ? '{{user}}' : ''),
        giverName: (s.giverName || '').trim() || (player ? '{{char}}' : ''),
    };
}

function receiverIsPlayer(s) {
    if (s.playAsReceiver) return true;
    const name = (s.receiverName || '').trim();
    if (!name) return false;
    if (name === '{{user}}') return true;
    const me = String(getContext()?.name1 || '').trim();
    return !!me && name.toLowerCase() === me.toLowerCase();
}

function promptVars(s) {
    const names = effectiveNames(s);
    const boyMode = isBoyMode(s);
    const R = scene(s);
    const cfg = {
        receiverName: names.receiverName,
        giverName: names.giverName,
        boyMode,
        giverPronouns: autoPron(s.giverGender, s.giverPronouns),
        takerPronouns: autoPron(s.receiverGender, s.takerPronouns),
        receiverIsPlayer: receiverIsPlayer(s),
        device: R.device, entry: R.entry, view: R.view, recvHasCock: R.recvHasCock, receiverGender: s.receiverGender,
    };
    return {
        ...promptTokens(cfg), ...responderRole(cfg),
        giverGender: s.giverGender,
        receiverGender: s.receiverGender,
        position: extras?.poseAlt(scene(s).view) || POSITIONS[scene(s).view]?.altLabel || scene(s).view,
    };
}

function asGiverText(text, s, vars) {
    const giver = (effectiveNames(s).giverName || '').trim();
    return (giver && !vars.responderIsGiver) ? String(text).replaceAll('{{user}}', giver) : text;
}

// ---------------------------------------------------------------------------
// Session tracking
// ---------------------------------------------------------------------------
const session = {
    active: false, startT: 0, lastActivityT: 0,
    strokes: [], outStrokes: [], deepHits: 0, ballSlaps: 0, fullWithdrawals: 0,
    pauses: [], pauseStart: null, endedInside: false, lastDepth: 0,
    cumVag: 0, cumWomb: 0, squirtCount: 0, orgasmCount: 0,
    cervixPierced: false, cervixBreached: false, wombBreached: false,
    firstEntry: null, entryPopStrain: null, entryAttempts: 0,
    hymenBreak: null, hymenStretches: 0, cervixStretches: 0, wombStretches: 0,
    frontierStart: null, prostateGrinds: 0, boyCum: 0,
    recvCum: 0, recvSquirt: 0, giverSquirt: 0, giverCumOut: 0, handStrokes: 0, spanks: 0, cumOnSkin: 0, pissGiver: 0, pissRecv: 0, pissInside: 0, impregnated: 0, zones: {}, squeezes: 0, hardSpanks: 0, quick: {}, quickR: {}, said: [], maxCombo: 0, phalEv: {}, loads: [], edges: 0, spotHits: 0, syncSec: 0, dares: [],
};

// v5.1: one turn can use several holes and positions. Everything done in a hole / position is kept as a part
// when you switch away, and every part goes into the report (in order). HOLE_KEYS are the per-hole counters.
const HOLE_FRESH = () => ({ strokes: [], outStrokes: [], deepHits: 0, ballSlaps: 0, fullWithdrawals: 0, pauses: [], pauseStart: null, endedInside: false, lastDepth: 0,
    cumVag: 0, cumWomb: 0, cervixPierced: false, cervixBreached: false, wombBreached: false, firstEntry: null, entryPopStrain: null, entryAttempts: 0,
    hymenBreak: null, hymenStretches: 0, cervixStretches: 0, wombStretches: 0, frontierStart: null, prostateGrinds: 0, boyCum: 0, loads: [], spotHits: 0, stomachReached: false });
const reportParts = [];
let partStartT = 0;
function holeUsed() {
    return session.strokes.length > 0 || session.cumVag > 0 || session.cumWomb > 0 || !!session.firstEntry || session.deepHits > 0 || session.boyCum > 0 || session.prostateGrinds > 0 || session.entryAttempts > 0;
}
function reportState(st) {   // what the report reads from a hole, without the geometry
    const o = {};
    for (const [k, v] of Object.entries(st || {})) {
        if (typeof v === 'function' || ['stations', 'spine', 'boyPenis', 'prostate', 'entrance', 'entranceTan', 'endTan', 'ballsCenter'].includes(k)) continue;
        o[k] = k === 'cum' ? { ...v, particles: [] } : cloneValue(v);
    }
    return o;
}
function closePart() {
    const now = performance.now() / 1000;
    if (sim && sceneCfg && holeUsed()) {
        const part = {};
        for (const k of Object.keys(HOLE_FRESH())) part[k] = cloneValue(session[k]);
        reportParts.push({ part, state: reportState(sim.state), view: sceneCfg.view, entry: sceneCfg.entry, device: sceneCfg.device, boyMode: sceneCfg.entry !== 'vag',
            startT: partStartT || session.startT, endT: session.lastActivityT || now });
        if (reportParts.length > 12) reportParts.shift();
        { const ents = new Set(reportParts.map(p => p.entry)), views = new Set(reportParts.map(p => p.view)); ents.add(sceneCfg.entry); views.add(sceneCfg.view);
          if (ents.has('vag') && ents.has('anal') && !session.duoCounted) { session.duoCounted = true; extras?.trackStat?.('holeDuo'); }
          extras?.trackStat?.('maxPositions', views.size); }
        Object.assign(session, HOLE_FRESH());
    }
    partStartT = now;
}

function resetSession() {
    reportParts.length = 0; partStartT = 0;
    Object.assign(session, {
        active: false, strokes: [], outStrokes: [], deepHits: 0, ballSlaps: 0,
        fullWithdrawals: 0, pauses: [], pauseStart: null,
        cumVag: 0, cumWomb: 0, squirtCount: 0, orgasmCount: 0,
        cervixPierced: false, cervixBreached: false, wombBreached: false,
        firstEntry: null, entryPopStrain: null, entryAttempts: 0,
        hymenBreak: null, hymenStretches: 0, cervixStretches: 0, wombStretches: 0,
        frontierStart: null, prostateGrinds: 0, boyCum: 0, stomachReached: false, bulges: 0, contractions: 0, syncFinish: false, lastGiverT: 0, lastRecvT: 0, duoCounted: false, wombOverflowed: false, cumflatedSeen: false, undos: 0,
        recvCum: 0, recvSquirt: 0, giverSquirt: 0, giverCumOut: 0, handStrokes: 0, spanks: 0, cumOnSkin: 0, pissGiver: 0, pissRecv: 0, pissInside: 0, impregnated: 0, zones: {}, squeezes: 0, hardSpanks: 0, quick: {}, quickR: {}, said: [], maxCombo: 0, phalEv: {}, loads: [], edges: 0, spotHits: 0, syncSec: 0, dares: [],
    });
    if (sim) {
        sim.state.hymenOver = 0;
        sim.state.cervixOver = 0;
        sim.state.wombOver = 0;
    }
    combo.n = 0; combo.t = 0; renderCombo(false);
    extras?.turnReset();
    uiHooks.quick(scene());
}

function touchSession() {
    const now = performance.now() / 1000;
    if (!session.active) {
        resetSession();
        session.active = true;
        session.startT = now;
        session.frontierStart = sim ? sim.state.maxReach : 0;
    }
    session.lastActivityT = now;
}

let phrasePackCache = { text: null, pack: null };
function userPhrases() {
    const t = settings().phrasePackText || '';
    if (phrasePackCache.text === t) return phrasePackCache.pack;
    let pack = null;
    if (t.trim()) { try { pack = JSON.parse(t); } catch { pack = null; } }
    phrasePackCache = { text: t, pack };
    return pack;
}

function funCfg(s) {
    const R = sceneCfg || scene(s);
    return {
        giverPhal: !!R.giverPhalaean, recvPhal: !!R.recvPhalaean, bond: s.phalBond, scent: !!s.phalScent,
        giverSheathed: phalSt.gs > 0.5, giverExt: phalSt.ge, recvSheathed: phalSt.rs > 0.5, recvExt: phalSt.re, wriggle: phalSt.wr,
        mainIn: s.phalMainInches, tendrilIn: s.phalTendrilInches, precum: sim?.state?.precum || 0, precumClear: true,
        props: s.propsOn || [], ench: s.enchOn || [], giverRace: s.giverRace, recvRace: s.recvRace, ambience: s.ambience, edging: !!s.edging, tone: s.tone || '',
    };
}
function composeSummary() {
    const s = settings();
    const names = effectiveNames(s);
    const boyMode = isBoyMode(s);
    const earlier = reportParts.map(pt => buildSummary({ ...session, ...pt.part, startT: pt.startT, lastActivityT: pt.endT, spanks: 0, hardSpanks: 0, said: [], quick: {}, quickR: {}, handStrokes: 0, cumOnSkin: 0,
        recvCum: 0, recvSquirt: 0, giverSquirt: 0, giverCumOut: 0, pissGiver: 0, pissRecv: 0, pissInside: 0, impregnated: 0, zones: {}, squeezes: 0, phalEv: {}, edges: 0, syncSec: 0, dares: [], bulges: 0, contractions: 0, syncFinish: false }, pt.state, {
        ...sumCfg(s, names), view: pt.view, entry: pt.entry, device: pt.device, boyMode: pt.boyMode, partOnly: true, customGiver: '', customReceiver: '', oocNote: '', fun: {} }));
    const base = buildSummary(session, sim?.state ?? null, { ...sumCfg(s, names), boyMode, earlier,
        view: scene(s).view, device: scene(s).device, entry: scene(s).entry });
    const extra = extras ? extras.bits() : [];
    return base + (extra.length ? `\n[Scene notes: ${extra.join('; ')}.]` : '');
}
function sumCfg(s, names) {
    return {
        receiverName: names.receiverName,
        giverName: names.giverName,
        bloodEnabled: s.bloodEnabled,
        cumflation: !!s.cumflation,
        customGiver: s.customGiver, customReceiver: s.customReceiver, oocNote: s.oocNote,
        pregMonths: scene(s).pregMonths, cockType: scene(s).cockType, recvCockType: s.recvCockType,
        recvHasCock: scene(s).recvHasCock,
        boyPenisInches: s.boyPenisInches,
        giverPronouns: autoPron(s.giverGender, s.giverPronouns),
        takerPronouns: autoPron(s.receiverGender, s.takerPronouns),
        actionPreamble: s.actionPreamble,
        defaultPreamble: DEFAULT_ACTION_PREAMBLE,
        phrases: userPhrases(),
        giverGender: s.giverGender,
        receiverGender: s.receiverGender,
        leakPlugged: !!s.leakPlug,
        detail: s.reportLength || 'normal',
        fun: funCfg(s),
    };
}

function composeOutgoing(say) {
    const s = settings();
    const vars = promptVars(s);
    const guide = (s.styleGuide ?? '').trim();
    return composeSummary()
        + (say ? '\n' + asGiverText(`{{user}} says: "${say}"`, s, vars) : '')
        + (guide ? '\n' + asGiverText(fill(guide, vars), s, vars).replaceAll('{{receiver}}', vars.responder) : '');
}

// ---------------------------------------------------------------------------
// Delivery
// ---------------------------------------------------------------------------
let injectionStaged = false;

let editorOpen = false;   // v5.0: while the report editor is open nothing else sends
async function deliverSummary(opts = {}) {
    if (extras?.isPaused() || editorOpen) return;
    if (!session.active && session.strokes.length === 0 && !reportParts.length) return;
    const ctx = getContext();
    const s = settings();
    let text;
    if (opts.manual === true && s.editBeforeSend) {
        const draft = composeOutgoing(String($('#sillyxray_say').val() || '').trim());
        editorOpen = true;
        const edited = await editReport($, ctx.substituteParams ? ctx.substituteParams(draft) : draft);
        editorOpen = false;
        if (edited === null) return;                       // cancelled: the take and the Say box are kept
        consumeSay(); text = edited;
    } else {
        const say = consumeSay();
        const raw = composeOutgoing(say);
        text = ctx.substituteParams ? ctx.substituteParams(raw) : raw;
    }
    extras?.trackStat?.('maxStrokes', session.strokes.length + reportParts.reduce((n, p) => n + (p.part.strokes?.length || 0), 0));   // v6.0
    resetSession();
    updateStatus();

    if (s.mode === 'auto') {
        try { await sendAction(text); toastr.success('Scene actions sent', BRAND); }
        catch (err) { console.error('[bogos-xray] send failed', err); toastr.error(String(err?.message || err), BRAND); }
    } else if (s.mode === 'append') {
        try { appendToComposer(text); toastr.info('Actions appended to your message box', BRAND); }
        catch (err) { toastr.error(String(err?.message || err), BRAND); }
    } else {
        setExtensionPrompt(MODULE, text, extension_prompt_types.IN_CHAT, s.injectDepth, false, extension_prompt_roles.SYSTEM);
        injectionStaged = true;
        toastr.info('Actions staged — they ride along with your next message', BRAND);
    }
}

function discardSession() {
    resetSession();
    sim?.setPierce(false);
    sim?.resetScene();
    sim2?.resetScene();   // v5.1: both holes
    setAutoLoop(false);
    autoStage = 0;
    updateAutoUi();
    $('#sillyxray_break').removeClass('sillyxray-rec-on');
    setExtensionPrompt(MODULE, '', extension_prompt_types.IN_CHAT, 0);
    injectionStaged = false;
    updateStatus();
}

eventSource.on(event_types.GENERATION_ENDED, () => {
    if (injectionStaged) {
        setExtensionPrompt(MODULE, '', extension_prompt_types.IN_CHAT, 0);
        injectionStaged = false;
    }
});

// ---------------------------------------------------------------------------
// Live mode
// ---------------------------------------------------------------------------
let liveMode = false, liveTimer = null, liveBusy = false, liveNextAt = 0;

function setLivePrompt(on) {
    const s = settings();
    const vars = promptVars(s);
    const tpl = (s.livePrompt || '').trim() || DEFAULT_LIVE_PROMPT;
    let text = on ? asGiverText(fill(tpl, vars), s, vars) : '';
    text = text.replaceAll('{{receiver}}', vars.responder);
    setExtensionPrompt(MODULE + '_live', text, extension_prompt_types.IN_CHAT, 0, false, extension_prompt_roles.SYSTEM);
}

function scheduleLive(sec) {
    clearTimeout(liveTimer);
    liveNextAt = performance.now() + sec * 1000;
    liveTimer = setTimeout(liveTick, sec * 1000);
}

async function liveTick() {
    if (!liveMode) return;
    if (extras?.isPaused()) { scheduleLive(5); return; }
    if (liveBusy) { scheduleLive(5); return; }
    const hasAnything = session.firstEntry || session.strokes.length > 0 || session.deepHits > 0
        || session.cumVag > 0 || session.cumWomb > 0 || session.cervixPierced
        || session.spanks > 0 || session.pissGiver > 0 || session.pissRecv > 0 || session.handStrokes > 0 || session.giverCumOut > 0 || session.recvCum > 0 || session.recvSquirt > 0
        || (sim && (sim.state.depthNorm > 0.02 || sim.state.cum.vag > 0.05)) || extras?.pending();
    if (!hasAnything) { scheduleLive(settings().liveTurnSec); return; }
    const ctx = getContext();
    const say = consumeSay();
    const raw = composeOutgoing(say);
    const text = ctx.substituteParams ? ctx.substituteParams(raw) : raw;
    resetSession();
    updateStatus();
    liveBusy = true;
    try { await sendAction(text); await Generate('normal'); }
    catch (err) { console.error('[bogos-xray] live turn failed', err); }
    liveBusy = false;
    if (liveMode) scheduleLive(settings().liveTurnSec);
}

// ---------------------------------------------------------------------------
// Record mode
// ---------------------------------------------------------------------------
let recordMode = false;

function toggleRecord() {
    if (liveMode) { toastr.warning('Stop Live mode first', BRAND); return; }
    recordMode = !recordMode;
    const btn = $('#sillyxray_recBtn');
    btn.toggleClass('sillyxray-rec-on', recordMode);
    btn.html(recordMode ? '⏹ <span class="sx-fl">Stop</span>' : '⏺ <span class="sx-fl">Rec</span>');
    if (recordMode) {
        resetSession();
        session.active = true;
        const now = performance.now() / 1000;
        session.startT = now; session.lastActivityT = now;
        session.frontierStart = sim ? sim.state.maxReach : 0;
        toastr.info('Recording — click Stop to append to message box', BRAND);
    } else {
        const ctx = getContext();
        const raw = composeOutgoing(consumeSay());
        const text = ctx.substituteParams ? ctx.substituteParams(raw) : raw;
        resetSession();
        try { appendToComposer(text); toastr.success('Actions appended', BRAND); }
        catch (err) { toastr.error(String(err?.message || err), BRAND); }
    }
    updateStatus();
}

function toggleLive() {
    if (recordMode) { toastr.warning('Stop recording first', BRAND); return; }
    liveMode = !liveMode;
    $('#sillyxray_liveBtn').toggleClass('sillyxray-live-on', liveMode);
    if (liveMode) {
        setLivePrompt(true);
        scheduleLive(settings().liveTurnSec);
        toastr.info(`Live mode on — fires every ${settings().liveTurnSec}s`, BRAND);
    } else {
        clearTimeout(liveTimer);
        setLivePrompt(false);
        toastr.info('Live mode off', BRAND);
    }
    updateStatus();
}

// ---------------------------------------------------------------------------
// Auto mode
// ---------------------------------------------------------------------------
let autoLoop = false, autoStage = 0, autoPhase = 0, autoHoldSec = 0;

function autoStageName() {
    if (autoStage === 3 && sim?.state.pierce) return sim.state.wombBroken ? 'Deep in womb' : 'Into womb';
    return ['At lips', 'Just tip', 'Full strokes', 'Cervix'][autoStage];
}

function autoRange(st) {
    const MN = st.MAX_NORMAL;
    switch (autoStage) {
        case 0: return { min: -1.5, max: 0.9 };
        case 1: return { min: 0.7, max: st.hymen.present ? 2.3 : Math.min(0.24 * MN, 6) };
        case 2: return { min: 1.2, max: 0.9 * MN };
        default: return { min: 0.5 * MN, max: 1.5 * MN };
    }
}

function autoWaveT(phase) {
    const u = (phase / (2 * Math.PI)) % 1;
    return u < 0.35 ? 0.5 - 0.5 * Math.cos(Math.PI * u / 0.35) : 0.5 + 0.5 * Math.cos(Math.PI * (u - 0.35) / 0.65);
}

function autoTick(dt) {
    if (!autoLoop || !sim) return;
    const st = sim.state;
    const { min, max } = autoRange(st);
    const u = (autoPhase / (2 * Math.PI)) % 1;
    const inward = u < 0.35;
    if (inward && st.dTarget - st.d > 2.0 && autoHoldSec < 2.5) {
        autoHoldSec += dt;
    } else {
        if (!inward) autoHoldSec = 0;
        autoPhase += dt * 2 * Math.PI * Math.max(0.2, Math.min(2, settings().autoPace || 0.7));
    }
    sim.setTarget(min + (max - min) * autoWaveT(autoPhase));
}

function updateAutoUi() {
    const on = !!settings().autoMode;
    const el = document.getElementById('sillyxray_auto');
    if (el) el.style.display = on ? 'flex' : 'none';
    const brk = document.getElementById('sillyxray_break');
    if (brk) brk.style.display = on ? 'none' : '';
    $('#sillyxray_autostage').text(autoStageName());
}

function setAutoLoop(on) {
    if (autoLoop === !!on) { updateAutoUi(); return; }
    autoLoop = !!on;
    const btn = $('#sillyxray_autoloop');
    btn.toggleClass('sillyxray-rec-on', autoLoop);
    btn.text(autoLoop ? '⏸ Stop loop' : '▶ Start loop');
    if (autoLoop && sim) {
        touchSession();
        const { min, max } = autoRange(sim.state);
        const t = Math.max(0, Math.min(1, (sim.state.d - min) / Math.max(1e-6, max - min)));
        autoPhase = 0.7 * Math.acos(1 - 2 * t);
        autoHoldSec = 0;
    }
    updateAutoUi();
}

function autoDeeper() {
    if (!sim) return;
    const st = sim.state, sealed = wombSealed();
    if (autoStage < 3) {
        autoStage++;
        if ((autoStage >= 2 && st.hymen.present) || (autoStage === 3 && !st.pierce && !sealed)) sim.armBreak();
    } else if (st.hymen.present || (!sealed && (!st.pierce || !st.wombBroken))) {
        sim.armBreak();
    }
    touchSession(); updateAutoUi();
}

function autoShallower() {
    if (autoStage > 0) autoStage--;
    if (sim) sim.state.breakArmed = false;
    $('#sillyxray_break').removeClass('sillyxray-rec-on');
    updateAutoUi();
}

// ---------------------------------------------------------------------------
// Speech bubbles
// ---------------------------------------------------------------------------
const BUBBLE_SLOTS = [
    { left: '3%', top: '5%' }, { right: '3%', top: '12%' },
    { left: '6%', top: '42%' }, { right: '5%', top: '48%' },
    { left: '33%', top: '3%' },
];

function extractQuotes(text) {
    const out = [];
    const re = /[""\u201c\u201d]([^""\u201c\u201d]{2,220})[""]/g;
    let m;
    while ((m = re.exec(text)) !== null && out.length < 5) {
        const q = m[1].trim();
        if (q) out.push(q);
    }
    if (out.length === 0 && text.trim()) out.push(text.trim().slice(0, 160));
    return out;
}

function showBubbles(lines) {
    if (settings().bubblePlace === 'below') {
        const strip = document.getElementById('sillyxray_chat');
        if (!strip) return;
        strip.innerHTML = '';
        strip.style.display = 'flex';
        lines.forEach((line, i) => {
            const el = document.createElement('div');
            el.className = 'sillyxray-chatline';
            el.textContent = `"${line}"`;
            strip.appendChild(el);
            setTimeout(() => el.classList.add('show'), 200 + i * 1200);
        });
        return;
    }
    const wrap = document.getElementById('sillyxray_canvas_wrap');
    if (!wrap) return;
    lines.forEach((line, i) => {
        setTimeout(() => {
            if (!panelOpen) return;
            const el = document.createElement('div');
            el.className = 'sillyxray-bubble';
            el.textContent = line;
            Object.assign(el.style, BUBBLE_SLOTS[i % BUBBLE_SLOTS.length]);
            wrap.appendChild(el);
            requestAnimationFrame(() => el.classList.add('show'));
            setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 500); }, 6500);
        }, i * 1800);
    });
}

function consumeSay() {
    const el = document.getElementById('sillyxray_say');
    if (!el) return '';
    const v = el.value.trim();
    el.value = '';
    return v;
}

// ---------------------------------------------------------------------------
// Orgasm / cum system (gender-aware)
// ---------------------------------------------------------------------------
let swapHole = () => false;
let sceneCfg = null;   // resolved scene for the running game (renderer + sim read it)

function doOrgasm(who) {
    // who: 'giver' | 'receiver' | 'both'
    const s = settings();
    const R = sceneCfg || scene(s);
    touchSession();
    session.orgasmCount++;
    fxBurst(['💦', '✨', '💖'], 12); buzz([40, 30, 90]);
    const names = effectiveNames(s);
    if ((who === 'giver' || who === 'both') && R.giverPhalaean && s.phalSheathed) setPhal('phalSheathed', false);
    const gm = loadMods('giver'), tz = 'auto';

    if (who === 'giver' || who === 'both') {
        if (R.giverHasCock && (R.device === 'cock' || R.view === 'titjob' || R.device === 'strapon' && false)) {
            if (R.view === 'titjob') { session.giverCumOut++; recordLoad('giver', gm); queueLanding(); }
            else if (R.xray && R.device === 'cock') {
                const inside = sim && sim.state.d > 1.2;
                recordLoad('giver', gm);
                if (inside) { sim.ejaculate('giver', { giver: gm }); extras?.trackStat?.('creampies'); }
                else { session.giverCumOut++; renderer?.orgasm?.('giver', 'cum', R, { outside: true, mods: gm, zone: tz }); queueLanding(); }   // outside: lands on the skin
            }
            else { session.giverCumOut++; }
            if (R.view === 'titjob') renderer?.orgasm?.('giver', 'cum', R, { mods: gm, zone: tz });
        } else if (R.giverHasCock) {
            session.giverCumOut++;                       // cock is not in the scene: text only
        }
        if (R.giverHasPussy && (R.view === 'trib' || (R.device === 'strapon' && ['side', 'pov', 'cowgirl'].includes(R.view)))) {
            session.giverSquirt++; session.squirtCount++;
            renderer?.orgasm?.('giver', 'squirt', R);
            toastr.info(`${names.giverName || 'Giver'} squirts`, BRAND);
        }
    }
    // v6.0: finishing together, and her contractions around whatever is inside her
    const nowT = performance.now() / 1000;
    if (who === 'giver' || who === 'both') session.lastGiverT = nowT;
    if (who === 'receiver' || who === 'both') session.lastRecvT = nowT;
    if (who === 'both' || (session.lastGiverT && session.lastRecvT && Math.abs(session.lastGiverT - session.lastRecvT) < 2)) { if (!session.syncFinish) extras?.trackStat?.('syncFinish'); session.syncFinish = true; }
    if ((who === 'receiver' || who === 'both') && sim && R.xray && sim.state.d > 1.2) {
        sim.contract(3.2); session.contractions = (session.contractions || 0) + 1; extras?.trackStat?.('contractions');
    }
    if (who === 'receiver' || who === 'both') {
        if (R.recvHasCock) {
            session.recvCum++; session.boyCum += 0;
            { const rm = loadMods('receiver'); recordLoad('receiver', rm); renderer?.orgasm?.('receiver', 'cum', R, { mods: rm }); }
            toastr.info(`${names.receiverName || 'Receiver'} cums`, BRAND);
        }
        const pussyScene = ['side', 'pov', 'cowgirl', 'trib'].includes(R.view);   // the pussy is only on screen in these
        if (R.recvHasPussy && pussyScene) {
            session.recvSquirt++; session.squirtCount++; extras?.trackStat?.('squirts');
            renderer?.orgasm?.('receiver', 'squirt', R);
            toastr.info(`${names.receiverName || 'Receiver'} squirts`, BRAND);
        }
    }
    updateOrgasmButtons();
    checkBadges();
}

// ---------------------------------------------------------------------------
// Settings reset
// ---------------------------------------------------------------------------
// Two kinds of reset, each with its own two-tap confirm (window.confirm() is blocked silently in some browsers):
//   body:  skin colours, lip colour, body sliders, gender, position / pose / entry / device. Applied live. Nothing else changes.
//   full:  the red button in the extension drawer only. Wipes every stored key (settings, achievements, everything) and reloads.
const BODY_RESET_BUTTONS = '#sillyxray_clear';   // v6.0: one button does it all
const FULL_RESET_BUTTONS = '#sillyxray_reset_all';
function twoTap(selector, armedText, run) {
    const labels = new Map(); let armed = false, timer = null;
    const set = on => {
        armed = on; clearTimeout(timer);
        $(selector).each(function () {
            if (on) { if (!labels.has(this)) labels.set(this, this.innerHTML); this.textContent = armedText; this.classList.add('sx-armed'); }
            else if (labels.has(this)) { this.innerHTML = labels.get(this); labels.delete(this); this.classList.remove('sx-armed'); }
        });
        if (on) timer = setTimeout(() => set(false), 4000);
    };
    return () => { if (!armed) { set(true); return; } set(false); run(); };
}

const BODY_DEFAULT_COLORS = { cher: '#f7cdd2', chim: '#e0a77d', lip: '#e58b9b' };   // what the colour pickers show when no custom colour is set
function resetBodySettings() {
    const s = settings();
    const changed = resetBodyKeys(s, defaultSettings, cloneValue);
    saveSettingsDebounced();
    // controls first (so nothing can write the old value back), then the live scene
    $('#sillyxray_pos, #sillyxray_view').val(s.view);
    $('#sillyxray_qher, #sillyxray_her_tone').val(s.skinHer);
    $('#sillyxray_qhim, #sillyxray_him_tone').val(s.skinHim);
    $('#sillyxray_ucher, #sillyxray_uchim').prop('checked', false);
    $('#sillyxray_cher').val(BODY_DEFAULT_COLORS.cher); $('#sillyxray_chim').val(BODY_DEFAULT_COLORS.chim); $('#sillyxray_lip').val(BODY_DEFAULT_COLORS.lip);
    $('#sillyxray_qbreast').val(s.breastSize); $('#sillyxray_qgirth').val(s.girth); $('#sillyxray_qrgirth').val(s.recvGirth);
    try { syncGenderUi(s); } catch (e) { console.warn('[bogos-xray] body reset: gender ui', e); }
    try { extras?.refreshPose?.(); } catch (e) { console.warn('[bogos-xray] body reset: pose ui', e); }
    applyLook();
    rebuildGame({ fresh: true });    // fresh sim: device depth, aim and sideways offset are back at the start
    updateOrgasmButtons();
    try { uiHooks.resync?.(); } catch (e) { console.warn('[bogos-xray] clear: resync', e); }
    toastr.success('Fresh start: both holes are empty and the bodies and position are back to normal. Settings, themes and achievements are untouched.', BRAND);
}
// v6.0: Clear scene = start over completely (take, both holes, bodies, genders, position). Two taps so it is never an accident.
function clearEverything() { try { discardSession(); } catch (e) { console.warn('[bogos-xray] clear: session', e); } undoRing.length = 0; resetBodySettings(); }
const resetBodyTap = twoTap(BODY_RESET_BUTTONS, '⚠ Tap again', clearEverything);

function resetAllNow() {
    try { discardSession(); } catch (e) { console.warn('[bogos-xray] discardSession during reset', e); }
    const s = extension_settings[MODULE] || (extension_settings[MODULE] = {});
    for (const k of Object.keys(s)) delete s[k];                       // everything, including keys not in the defaults
    for (const k of Object.keys(defaultSettings)) s[k] = cloneValue(defaultSettings[k]);
    s.limits = {};
    toastr.info('Everything is back to the defaults. Reloading…', BRAND);
    const timeout = new Promise(r => setTimeout(r, 2500));              // a stuck save must not block the reload
    Promise.race([flushSettings().catch(e => console.warn('[bogos-xray] save before reset reload', e)), timeout]).then(() => location.reload());
}
const resetAllTap = twoTap(FULL_RESET_BUTTONS, '⚠ Tap again: wipe EVERYTHING', resetAllNow);

// ---------------------------------------------------------------------------
// UI sync helpers
// ---------------------------------------------------------------------------
function updateOrgasmButtons() {
    const s = settings();
    const R = scene(s);
    const gg = s.giverGender, rg = s.receiverGender;

    $('#sillyxray_cum_giver').text(gg === GENDER.FEMALE ? '💦 Squirt' : gg === GENDER.FUTA ? '💦 Cum+squirt' : '💦 Cum');
    $('#sillyxray_cum_recv').text(rg === GENDER.FEMALE ? '💦 Squirts' : rg === GENDER.FUTA ? '💦 Cums+squirts' : '💦 Cums');

    const squirtScene = ['side', 'pov', 'cowgirl', 'trib'].includes(R.view);
    $('#sillyxray_cum_recv').toggleClass('sillyxray-boy-off', !(R.recvHasCock || (R.recvHasPussy && squirtScene)));
    const hasWomb = R.entry === 'vag' && R.recvHasPussy && !wombSealed(s);
    $('#sillyxray_break').toggleClass('sillyxray-boy-off', !hasWomb);
    $('#sillyxray_womb').toggleClass('sillyxray-boy-off', !hasWomb);

    // device dropdown: only what this giver / position can actually use
    const allowed = allowedDevices(gg, R.view);
    const sel = $('#sillyxray_qdevice');
    sel.html(allowed.map(d => `<option value="${d}">${DEVICE_LABELS[d]}</option>`).join('')).val(R.device);
    sel.prop('disabled', R.view === 'trib');
    // entry dropdown: vaginal / anal for a receiver with a pussy, otherwise fixed
    const entrySel = $('#sillyxray_qentry');
    if (R.view === 'blowjob') entrySel.html('<option value="oral">Mouth / throat</option>').val('oral').prop('disabled', true);
    else if (R.view === 'titjob') entrySel.html('<option value="chest">Chest</option>').val('chest').prop('disabled', true);
    else if (R.view === 'trib') entrySel.html('<option value="vulva">Vulva</option>').val('vulva').prop('disabled', true);
    else if (!R.recvHasPussy) entrySel.html('<option value="anal">Anal</option>').val('anal').prop('disabled', true);
    else entrySel.html('<option value="vaginal">Vaginal</option><option value="anal">Anal</option>').val(R.entry === 'anal' ? 'anal' : 'vaginal').prop('disabled', false);
    updateContextRows(R);
    updatePositionDropdown();
}

// show only the quick options that matter for the active scene
function updateContextRows(R = scene()) {
    const vis = {
        always: true,
        vag: R.entry === 'vag' && R.recvHasPussy,
        cock: R.device === 'cock' || R.device === 'strapon',
        finger: R.device === 'finger',
        tongue: R.device === 'tongue',
        rcock: R.recvHasCock,
        xray: R.xray,
        phal: !!(R.giverPhalaean || R.recvPhalaean),
        womb: !!R.recvHasPussy,
        strap: R.device === 'strapon',
    };
    $('#sillyxray_phal').toggle(!!(R.giverPhalaean || R.recvPhalaean));
    // v5.0: hole switch on the canvas, wherever a receiver with a pussy has both holes in view
    { const can = R.recvHasPussy && R.xray && ['side', 'pov', 'cowgirl'].includes(R.view);
      $('#sxr_hole_btn').toggle(!!can).text(R.entry === 'anal' ? '⇅ Pussy' : '⇅ Ass').attr('title', R.entry === 'anal' ? 'Switch to the vaginal hole' : 'Switch to the anal hole'); }
    renderQuick(R);
    $('#sxr_dock [data-ctx]').each(function () { $(this).toggle(!!vis[this.dataset.ctx]); });
}

function updatePositionDropdown() {
    const s = settings();
    $('#sillyxray_pos option, #sillyxray_view option').each(function () {
        $(this).toggle(viewAllowed(this.value, s.giverGender, s.receiverGender));
    });
}

function syncGenderUi(s) {
    $('#sillyxray_qgivergender').val(s.giverGender);
    $('#sillyxray_qrecvgender').val(s.receiverGender);
    $('#sillyxray_givergender').val(s.giverGender);
    $('#sillyxray_recvgender').val(s.receiverGender);
    const R = scene(s);
    if (R.view !== s.view) { s.view = R.view; $('#sillyxray_pos').val(R.view); $('#sillyxray_view').val(R.view); }
    updateOrgasmButtons();
    updateOverlay();
}

// ---------------------------------------------------------------------------
// Panel + game
// ---------------------------------------------------------------------------
let sim = null, sim2 = null, renderer = null, rafId = null, panelOpen = false;   // sim2: the other hole, at rest (both holes at once)
let touchSys = null, bodyPhys = null;   // MDRG touch system + body physics
let liveStats = { depth: 0, strokes: 0 };
let overlayEl = null;

function updateOverlay() {
    if (!overlayEl) return;
    const R = sceneCfg || scene(settings());
    const where = { vag: 'vaginal', anal: 'anal', oral: 'oral', none: '' }[R.entry];
    const parts = [POSITIONS[R.view]?.altLabel || R.view];
    if (R.view !== 'trib' && R.view !== 'titjob' && R.view !== 'blowjob') parts.push(`· ${where} · ${DEVICE_LABELS[R.device].toLowerCase()}`);
    else if (R.view !== 'trib') parts.push(`· ${DEVICE_LABELS[R.device].toLowerCase()}`);
    overlayEl.textContent = parts.join(' ');
    overlayEl.style.display = '';
}

// v6.0: canvas events that count toward achievements and the report (polled with the status line)
let bulgeOn = false, overflowSeen = 0;
function watchCanvasEvents() {
    const k = renderer?.bulgeLevel?.() || 0;
    if (!bulgeOn && k > 0.45) { bulgeOn = true; session.bulges = (session.bulges || 0) + 1; extras?.trackStat?.('bulges'); }
    else if (bulgeOn && k < 0.2) bulgeOn = false;
    const c = sim?.state?.cum; if (!c) return;
    if (sceneCfg?.entry === 'vag' && (c.overflow || 0) > overflowSeen + 0.05 && c.womb >= (settings().wombCapacity || 3) - 0.02) { extras?.trackStat?.('wombOverflow'); session.wombOverflowed = true; }
    overflowSeen = c.overflow || 0;
    if (settings().cumflation && (c.gut || 0) > 1.5 && !session.cumflatedSeen) { session.cumflatedSeen = true; extras?.trackStat?.('cumflated'); }
}
function updateStatus() {
    try { watchCanvasEvents(); } catch { /* never let a counter break the status line */ }
    const el = document.getElementById('sillyxray_status');
    if (!el) return;
    const staged = injectionStaged ? ' · staged ✓' : '';
    const womb = (sim?.state.pierce && liveStats.depth > 1.03) ? ' · WOMB' : '';
    const live = liveMode ? (liveBusy ? '⏺ …gen · ' : `⏺ ${Math.max(0, Math.ceil((liveNextAt - performance.now()) / 1000))}s · `) : (recordMode ? 'REC · ' : '');
    const auto = autoLoop ? 'AUTO · ' : '';
    el.textContent = `${auto}${live}depth ${Math.round(Math.min(1.5, liveStats.depth) * 100)}%${womb} · strokes ${session.strokes.length}${staged}`;
}

// Receiver arousal: builds with stroke speed, depth and hand play, fades when idle.
// With "Auto orgasm" on she finishes by herself when it fills (then a short refractory).
let arousal = 0, refractory = 0, lastHandStrokes = 0;
// ---- v3.9 games: sweet spot hunt, rhythm sync, props, edging ----
const games = { spot: 0.35 + Math.random() * 0.5, intervals: [], lastRev: 0, lastDir: 0, sync: 0, spotAcc: 0, heat: 0, edgeCool: 0, spotTxt: '', syncTxt: '' };
function gamesTick(dt, st, speed, depth, R, s) {
    const now = performance.now();
    games.edgeCool = Math.max(0, games.edgeCool - dt);
    const dir = Math.abs(st.dVel || 0) > 4 ? Math.sign(st.dVel) : 0;
    if (dir !== 0 && dir !== games.lastDir) {
        if (games.lastRev) { const iv = (now - games.lastRev) / 1000; if (iv < 4) games.intervals.push(iv); if (games.intervals.length > 8) games.intervals.shift(); }
        games.lastRev = now; games.lastDir = dir;
    }
    if (now - games.lastRev > 3500) games.intervals.length = 0;
    games.sync = s.syncOn ? syncScore(games.intervals) : 0;
    if (games.sync > 0.8) session.syncSec += dt;
    games.heat = (s.sweetSpotOn && R.xray && st.d > 1) ? spotHeat(depth, games.spot) : 0;
    if (games.heat > 0.7 && speed > 0.12) { games.spotAcc += dt; if (games.spotAcc > 0.7) { games.spotAcc = 0; session.spotHits++; touchSession(); } }
    const sp = s.sweetSpotOn ? (R.xray && st.d > 1 ? heatWord(games.heat) : '…') : 'off';
    if (sp !== games.spotTxt) { games.spotTxt = sp; $('#sxr_spot_read').text(sp); }
    const sy = s.syncOn ? (games.sync > 0.8 ? '🎵 in sync' : games.sync > 0.4 ? '〰 finding it' : '—') : 'off';
    if (sy !== games.syncTxt) { games.syncTxt = sy; $('#sxr_sync_read').text(sy); }
    return propMult(s.propsOn || []) * enchantMult(s.enchOn || []) * toneMult(s.tone) * (1 + 0.5 * games.sync) * (1 + 0.5 * games.heat);
}

function arousalTick(dt) {
    const s = settings();
    if (!sim) return;
    const st = sim.state;
    refractory = Math.max(0, refractory - dt);
    const R = sceneCfg || scene(s);
    const speed = Math.min(1, Math.abs(st.dVel || 0) / 30);
    const depth = Math.max(0, Math.min(1, (st.d || 0) / Math.max(1, st.L)));
    const gm = gamesTick(dt, st, speed, depth, R, s);
    let gain = 0;
    const feeds = R.view !== 'blowjob' && R.view !== 'titjob' && (R.entry === 'vag' || R.device === 'cock' || R.view === 'trib');
    if (!feeds) { arousal = Math.max(0, arousal - 0.035 * dt); lastHandStrokes = session.handStrokes; }
    else if (R.xray) gain += speed * 0.07 + (st.d > 1 ? depth * 0.012 : 0);
    else gain += speed * 0.08;                                    // tribbing grinding
    if (session.handStrokes > lastHandStrokes) { gain += (session.handStrokes - lastHandStrokes) * 0.05 / Math.max(0.05, dt); lastHandStrokes = session.handStrokes; }
    if (st.prostate?.press > 0.3 && R.recvHasCock && R.entry === 'anal') gain += 0.03;
    arousal = Math.max(0, Math.min(1.2, arousal + (gain * (s.arousalRate || 1) * gm - 0.035) * dt));
    const bar = document.getElementById('sillyxray_arousal_fill');
    if (bar) bar.style.width = `${Math.round(Math.min(1, arousal) * 100)}%`;
    { const hw = arousalWord(arousal), ht = document.getElementById('sxr_heat'); if (ht && ht.dataset.w !== hw.word) { ht.dataset.w = hw.word; ht.textContent = `${hw.icon} ${hw.word}`; } }
    if (s.edging && feeds && arousal >= 1 && games.edgeCool <= 0) { arousal = 0.78; games.edgeCool = 4; session.edges++; touchSession(); toastr.info('Right at the edge… held back', BRAND); }
    if (s.autoOrgasm && arousal >= 1 && refractory <= 0 && (R.recvHasPussy || R.recvHasCock)) {
        arousal = 0.08; refractory = 7;
        doOrgasm('receiver');
    }
}

const uiHooks = { sync: () => {}, quick: () => {} };

// ---- v4.1 interface fun: floating emoji, haptics, combo, badges, names ----
uiHooks.badges = () => {};
const combo = { n: 0, t: 0 };
const COMBO_WINDOW = 4500;
function buzz(pattern) { try { if (settings().haptics !== false && navigator.vibrate) navigator.vibrate(pattern); } catch { /* not supported */ } }
function fxBurst(chars, count = 6) {
    if (settings().uiFx === false) return;
    if (extras ? extras.motionReduced() : globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.getElementById('sxr_fx'); if (!box) return;
    const list = Array.isArray(chars) ? chars : [chars];
    for (let i = 0; i < count && box.childElementCount < 40; i++) {
        const el = document.createElement('span'); el.className = 'sx-fx';
        el.textContent = list[Math.floor(Math.random() * list.length)];
        el.style.left = `${(12 + Math.random() * 76).toFixed(0)}%`;
        el.style.setProperty('--dx', `${((Math.random() - 0.5) * 70).toFixed(0)}px`);
        el.style.setProperty('--dur', `${(1.1 + Math.random() * 0.9).toFixed(2)}s`);
        el.style.fontSize = `${(16 + Math.random() * 14).toFixed(0)}px`;
        el.style.animationDelay = `${(i * 0.05).toFixed(2)}s`;
        el.addEventListener('animationend', () => el.remove());
        box.appendChild(el);
    }
}
function renderCombo(pop) {
    const el = document.getElementById('sxr_combo'); if (!el) return;
    const live = combo.n >= 2 && performance.now() - combo.t < COMBO_WINDOW;
    if (!live && performance.now() - combo.t >= COMBO_WINDOW) combo.n = 0;
    if (live) {
        el.textContent = `×${combo.n} combo`; el.classList.add('on');
        if (pop && settings().uiFx !== false) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    } else { el.classList.remove('on', 'pop'); el.textContent = ''; }
}
function comboHit() {
    const now = performance.now();
    combo.n = (now - combo.t < COMBO_WINDOW) ? combo.n + 1 : 1;
    combo.t = now;
    session.maxCombo = Math.max(session.maxCombo || 0, combo.n);
    if (combo.n >= 3) arousal = Math.min(1.2, arousal + comboBonus(combo.n));
    renderCombo(true);
}
function badgeStats() {
    const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
    const cats = new Set();
    for (const a of QUICK_ACTIONS) if ((session.quick?.[a.id] || 0) + (session.quickR?.[a.id] || 0) > 0) cats.add(a.cat);
    return {
        quickG: sum(session.quick), quickR: sum(session.quickR), maxCombo: session.maxCombo || 0, cats: cats.size, said: session.said?.length || 0,
        edges: session.edges || 0, spotHits: session.spotHits || 0, syncSec: session.syncSec || 0, spanks: session.spanks || 0, loads: session.loads?.length || 0,
        minutes: session.active ? (performance.now() / 1000 - session.startT) / 60 : 0,
    };
}
function checkBadges() {
    const s = settings(); if (!s.badges) s.badges = {};
    const fresh = newBadges(badgeStats(), s.badges);
    for (const b of fresh) {
        s.badges[b.id] = Date.now();
        toastr.success(`${b.icon} ${b.label}: ${b.desc}`, 'Badge unlocked');
        fxBurst(['🏆', '⭐', '✨'], 10); buzz([20, 40, 20]);
    }
    if (fresh.length) { saveSettingsDebounced(); uiHooks.badges(); }
}
// display names of both sides, with the {{user}} / {{char}} macros resolved for the buttons
function sideNames() {
    const st = settings(), n = effectiveNames(st), ctx = getContext();
    const me = String(ctx?.name1 || 'You').trim() || 'You', ch = String(ctx?.name2 || 'Them').trim() || 'Them';
    const sub = v => String(v).replaceAll('{{user}}', me).replaceAll('{{char}}', ch);
    const player = receiverIsPlayer(st);
    return { g: sub(n.giverName || (player ? '{{char}}' : '{{user}}')), r: sub(n.receiverName || (player ? '{{user}}' : '{{char}}')) };
}
// every label that shows a name: touch bar, tray, tooltips, group strip, both name fields
function refreshNames() {
    try { renderEffects(); } catch (e) { /* panel not mounted */ }
    try { uiHooks.quick(scene()); } catch (e) { console.warn('[bogos-xray] refreshNames quick', e); }
    try { uiHooks.sync(); } catch (e) { console.warn('[bogos-xray] refreshNames sync', e); }
    try { extras?.refreshNames?.(); } catch (e) { console.warn('[bogos-xray] refreshNames extras', e); }
    try { updateStatus(); } catch (e) { /* status bar not mounted yet */ }
}
function setName(side, value, from) {
    const st = settings(), key = side === 'g' ? 'giverName' : 'receiverName';
    st[key] = String(value ?? '');
    for (const id of side === 'g' ? ['#sillyxray_qgiver', '#sillyxray_giver'] : ['#sillyxray_qreceiver', '#sillyxray_receiver']) {
        if (id !== from) $(id).val(st[key]);
    }
    saveSettingsDebounced();
    refreshNames();
}
function quickTokens() {
    const st = settings(), R = scene(st);
    return promptTokens({ boyMode: isBoyMode(st), giverPronouns: autoPron(st.giverGender, st.giverPronouns), takerPronouns: autoPron(st.receiverGender, st.takerPronouns),
        device: R.device, entry: R.entry, recvHasCock: R.recvHasCock, receiverGender: st.receiverGender });
}
function setPhal(key, val) { settings()[key] = val; saveSettingsDebounced(); uiHooks.sync(); }
function renderQuick(R) { uiHooks.quick(R); }
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
function spankForce() { const m = settings().spankForce; return m === 'soft' ? 0.6 : m === 'hard' ? 1.7 : m === 'random' ? 0.5 + Math.random() * 1.4 : 1; }
function noteSpank(f) { session.spanks++; if (f >= 1.4) session.hardSpanks++; buzz(f >= 1.4 ? 25 : 10); extras?.trackStat?.('spanks'); }

// ---- Phalaean state machine: animated sheath / tendril extension / wriggle ----
const phalSt = { gs: 0, ge: 1, rs: 0, re: 1, wr: 0, prevOut: null, prevSheath: null };
function phalTick(dt) {
    const s = settings(), R = sceneCfg; if (!R || !renderer?.setPhal || !sim) return;
    const st = sim.state, inside = st.d > 1.2;
    const speed = Math.min(1, Math.abs(st.dVel || 0) / 30);
    const outT = s.phalTendrilMode === 'out' ? 1 : s.phalTendrilMode === 'in' ? 0 : (inside ? 1 : 0);
    const move = (v, tgt, rate) => v + clampN(tgt - v, -dt * rate, dt * rate);
    phalSt.gs = move(phalSt.gs, s.phalSheathed ? 1 : 0, 1.6);
    phalSt.ge = move(phalSt.ge, outT, 1.3);
    phalSt.rs = move(phalSt.rs, s.phalRSheathed ? 1 : 0, 1.6);
    phalSt.re = move(phalSt.re, s.phalRTendrils ? 1 : 0, 1.3);
    const wrT = s.phalWriggleMode === 'off' ? 0 : s.phalWriggleMode === 'max' ? 1 : (inside ? Math.min(1, 0.3 + speed * 0.8) : 0.15);
    phalSt.wr = move(phalSt.wr, wrT, 2);
    if (R.giverPhalaean) {
        const ev = session.phalEv;
        if (phalSt.prevOut !== null && phalSt.prevOut !== (outT > 0.5)) { touchSession(); if (outT > 0.5) ev.out = (ev.out || 0) + 1; else ev.in = (ev.in || 0) + 1; }
        if (phalSt.prevSheath !== null && phalSt.prevSheath !== !!s.phalSheathed) { touchSession(); if (s.phalSheathed) ev.sheathIn = (ev.sheathIn || 0) + 1; else ev.sheathOut = (ev.sheathOut || 0) + 1; }
    }
    phalSt.prevOut = outT > 0.5; phalSt.prevSheath = !!s.phalSheathed;
    const time = performance.now() / 1000;
    renderer.setPhal({ ext: phalSt.ge, sheath: phalSt.gs, wriggle: phalSt.wr, tendrilIn: s.phalTendrilInches, mainIn: s.phalMainInches, time },
        { ext: phalSt.re, sheath: phalSt.rs, wriggle: phalSt.wr, tendrilIn: s.phalTendrilInches, mainIn: s.phalMainInches, time });
}

// ---- load size / viscosity (Phalaean mood tiers apply to a Phalaean cock) ----
function loadMods(side) {
    const s = settings(), R = sceneCfg || scene(s);
    const phal = side === 'giver' ? R.giverPhalaean : R.recvPhalaean;
    let amount = 1, visc = 1, clear = false, fertility = 1;
    if (phal) { const sem = phalaeanSemen(s.phalBond, s.phalScent); amount = sem.amount; visc = sem.viscosity; clear = sem.clear; fertility = sem.fertility; }
    return { amount: amount * (s.loadSize || 1), visc: visc * (s.loadVisc || 1), clear, fertility, phal: !!phal };
}
function recordLoad(side, m) { session.loads.push({ side, amount: m.amount, visc: m.visc, clear: m.clear, fertility: m.fertility, phal: m.phal }); }

// ---- where an outside load lands ----
let pendingLanding = null;
function queueLanding() {
    renderer?.takeSkinZones?.();                 // forget older splats; this load is tracked from where it really lands
    pendingLanding = { due: performance.now() + 3300 };
}
function zoneTick() {
    if (!pendingLanding || performance.now() < pendingLanding.due) return;
    pendingLanding = null;
    const tally = renderer?.takeSkinZones?.() || {};
    const mx = Math.max(0, ...Object.values(tally));
    const hit = [];
    if (!mx) { session.zones.sheet = (session.zones.sheet || 0) + 1; hit.push('sheet'); }
    else for (const [k, n] of Object.entries(tally)) if (n >= Math.max(2, mx * 0.25) || n === mx) { session.zones[k] = (session.zones[k] || 0) + 1; hit.push(k); }
    touchSession();
    toastr.info('Landed: ' + hit.map(k => (ZONES[k]?.label || k).replace(/[()]/g, '')).join(', '), BRAND);
}

// ---- giver arousal + precum ----
let gAr = 0, gRef = 0;
function giverArousalTick(dt) {
    const s = settings(), R = sceneCfg; if (!R || !sim) return;
    gRef = Math.max(0, gRef - dt);
    const bar = document.getElementById('sillyxray_garousal_fill');
    const hasC = s.giverArousalOn && R.giverHasCock && (R.device === 'cock' || R.view === 'titjob') && !(R.giverPhalaean && s.phalSheathed);
    if (!hasC) { gAr = Math.max(0, gAr - 0.035 * dt); sim.setPrecum(0); if (bar) bar.style.width = `${Math.round(Math.min(1, gAr) * 100)}%`; return; }
    const st = sim.state;
    const speed = Math.min(1, Math.abs(st.dVel || 0) / 30), depth = clampN((st.d || 0) / Math.max(1, st.L), 0, 1);
    const sem = R.giverPhalaean ? phalaeanSemen(s.phalBond, s.phalScent) : null;
    gAr = clampN(gAr + (giverArousalGain(speed, depth, sem ? sem.sensitivity : 1, s.giverArousalRate) + ((s.enchOn || []).includes('soul') ? arousal * 0.05 : 0) - 0.03) * dt, 0, 1.2);
    const lvl = s.precumOn ? clampN((gAr - 0.15) / 0.5, 0, 1) * (s.precumAmount ?? 1) : 0;
    sim.setPrecum(clampN(lvl, 0, 1), sem ? sem.viscosity * 0.6 : 0.8);
    if (bar) bar.style.width = `${Math.round(Math.min(1, gAr) * 100)}%`;
    if (s.giverAutoOrgasm && gAr >= 1 && gRef <= 0) { gAr = 0.05; gRef = 8; doOrgasm('giver'); }
}

let spankTimer = 0;
function autoSpankTick(dt) {
    if (!settings().autoSpank || !renderer?.autoSpank) return;
    spankTimer -= dt;
    if (spankTimer <= 0) { spankTimer = 1.4 + Math.random() * 2.2; const f = spankForce(); if (renderer.autoSpank(f)) { noteSpank(f); touchSession(); } }
}

function doPiss(who) {
    const s = settings(), R = sceneCfg || scene(s);
    touchSession();
    const inside = who === 'giver' && R.xray && R.device === 'cock' && sim && sim.state.d > 1.2;
    renderer?.orgasm?.(who, 'piss', R);
    if (who === 'giver') { session.pissGiver++; if (inside) session.pissInside++; } else session.pissRecv++;
}

function surprise() {
    const R = sceneCfg || scene(settings());
    const opts = [
        () => doOrgasm('giver'), () => doOrgasm('receiver'), () => doOrgasm('both'),
        () => { renderer?.hearts?.(); toastr.info('Hearts! 💖', '🎲'); },
        () => { for (let i = 0; i < 3; i++) setTimeout(() => { const f = spankForce(); if (renderer?.autoSpank?.(f)) { noteSpank(f); } }, i * 350); toastr.info('Spank spree', '🎲'); },
    ];
    if (settings().pissEnabled) opts.push(() => doPiss(Math.random() < 0.5 ? 'giver' : 'receiver'));
    opts[Math.floor(Math.random() * opts.length)]();
    void R;
}

function gameLoop(prev) {
    const now = performance.now();
    if (PERF.fps && sim && renderer && panelOpen && now - prev < 1000 / PERF.fps - 2) { rafId = requestAnimationFrame(() => gameLoop(prev)); return; }   // v6.0 phone mode: ~30 fps
    if (sim && renderer && panelOpen) {
        const dt = (now - prev) / 1000;
        autoTick(dt);
        arousalTick(Math.min(0.05, dt));
        { const st = sim.state; extras?.frame(Math.min(0.05, dt), { speed: Math.min(1, Math.abs(st.dVel || 0) / 30), depth: clampN((st.d || 0) / Math.max(1, st.L), 0, 1), rider: !!(sceneCfg || scene()).rider }); }
        autoSpankTick(Math.min(0.05, dt));
        { const s2 = settings(); sim.setOptions({ leakRate: s2.leakRate, leakThreshold: s2.leakThreshold, leakPlug: !!s2.leakPlug }); }
        phalTick(Math.min(0.05, dt)); giverArousalTick(Math.min(0.05, dt)); zoneTick();
        // MDRG overhaul: step body physics and touch system
        const clampDt = Math.min(0.05, dt);
        if (bodyPhys) bodyPhys.step(clampDt);
        if (touchSys) touchSys.step(clampDt);
        const simDt = dt * Math.max(0.05, Math.min(20, settings().timeSpeed || 1));
        sim.update(simDt);
        if (sim2) { const s3 = settings(); sim2.setOptions({ leakRate: s3.leakRate, leakThreshold: s3.leakThreshold, leakPlug: false }); sim2.update(simDt); }
        renderer.render(sim, sim2);
        rafId = requestAnimationFrame(() => gameLoop(now));
    }
}

let pendingSnap = null;

function captureScene(fromSim) {
    if (!fromSim) return null;
    const st = fromSim.state;
    return {
        cum: { ...st.cum },
        pierce: st.pierce, wombBroken: st.wombBroken, cervixHits: st.cervixHits,
        reachFrac: st.maxReach / st.MAX_NORMAL, loose: st.loose,
        entrancePopped: st.entrancePopped, hymenBroken: st.hymen.broken,
        hymenOver: st.hymenOver, cervixOver: st.cervixOver, wombOver: st.wombOver,
        blood: st.blood, boyMode: !!st.boyMode,
    };
}

function restoreScene(toSim, snap) {
    if (!toSim || !snap) return;
    const st = toSim.state;
    Object.assign(st.cum, snap.cum);
    st.wombBroken = !!snap.wombBroken && !wombSealed();
    toSim.setPierce(snap.pierce && !wombSealed());
    st.cervixHits = snap.cervixHits || 0;
    st.maxReach = snap.reachFrac * st.MAX_NORMAL;
    st.loose = snap.loose;
    st.entrancePopped = snap.entrancePopped;
    st.hymen.broken = snap.hymenBroken;
    st.hymenOver = snap.hymenOver || 0;
    st.cervixOver = snap.cervixOver || 0;
    st.wombOver = snap.wombOver || 0;
    st.blood = snap.blood;
}

// v5.1: a rebuild (new position, size, device...) keeps what was done to each hole: fill, womb, stomach, how open
// it is, hymen, barriers. Only Clear scene / Reset body start fresh (rebuildGame({ fresh: true })).
function holeSnap(st) {
    if (!st) return null;
    return { cum: { ...st.cum, particles: [] }, loose: st.loose, entrancePopped: st.entrancePopped, hymen: { ...st.hymen, strain: 0, strainSec: 0, stretch: 0 },
        hymenOver: st.hymenOver, cervixOver: st.cervixOver, wombOver: st.wombOver, blood: st.blood, cervixHits: st.cervixHits, wombBroken: st.wombBroken,
        reach: st.L ? st.maxReach / st.L : 0, grinds: st.prostate?.grinds || 0 };
}
function holeRestore(sm, snap) {
    if (!sm || !snap) return;
    const st = sm.state;
    Object.assign(st.cum, snap.cum, { particles: [] });
    Object.assign(st, { loose: snap.loose, entrancePopped: snap.entrancePopped, hymenOver: snap.hymenOver, cervixOver: snap.cervixOver, wombOver: snap.wombOver,
        blood: snap.blood, cervixHits: snap.cervixHits, wombBroken: snap.wombBroken, maxReach: snap.reach * st.L });
    if (!st.boyMode) st.hymen = { ...snap.hymen };
    if (st.prostate) st.prostate.grinds = snap.grinds;
}
// v6.0: Undo. A snapshot of both holes and the take every second; Undo goes back about 4 seconds.
const undoRing = [];
function takeUndoSnap() {
    if (!sim || !sceneCfg || !session.active) return;
    const other = sceneCfg.entry === 'vag' ? 'anal' : 'vag';
    undoRing.push({ t: performance.now() / 1000, entry: sceneCfg.entry, holes: { [sceneCfg.entry]: holeSnap(sim.state), ...(sim2 ? { [other]: holeSnap(sim2.state) } : {}) },
        sess: cloneValue(session), parts: reportParts.length, d: sim.state.d });
    if (undoRing.length > 14) undoRing.shift();
}
function rewindScene(back = 4) {
    const now = performance.now() / 1000;
    let i = -1;
    for (let k = undoRing.length - 1; k >= 0; k--) if (now - undoRing[k].t >= back) { i = k; break; }
    if (i < 0 && undoRing.length) i = 0;
    if (i < 0 || !sim) { toastr.info('Nothing to undo yet', BRAND); return false; }
    const snap = undoRing[i]; undoRing.length = i;
    const other = sceneCfg.entry === 'vag' ? 'anal' : 'vag';
    holeRestore(sim, snap.holes[sceneCfg.entry]); if (sim2) holeRestore(sim2, snap.holes[other]);
    Object.assign(session, cloneValue(snap.sess)); reportParts.length = Math.min(reportParts.length, snap.parts);
    if (snap.entry === sceneCfg.entry) { sim.state.d = snap.d; sim.setTarget?.(snap.d); }
    for (const x of [sim, sim2]) if (x) x.state.cum.particles.length = 0;
    session.undos = (session.undos || 0) + 1; extras?.trackStat?.('undos');
    updateOrgasmButtons(); updateStatus(); buzz(12);
    toastr.info(`Rewound ${Math.round(now - snap.t)} s`, BRAND);
    return true;
}

function rebuildGame(opts = {}) {
    if (!sim) return;
    const prev = sceneCfg, next = scene(settings());
    let carry = null;
    if (!opts.fresh && prev && prev.receiverGender === next.receiverGender) {
        const k1 = prev.entry, k2 = prev.entry === 'vag' ? 'anal' : 'vag';
        carry = { [k1]: holeSnap(sim.state), ...(sim2 ? { [k2]: holeSnap(sim2.state) } : {}) };
    }
    if (prev && (prev.entry !== next.entry || prev.view !== next.view)) closePart();   // a new hole or position starts a new part
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    pendingSnap = null;   // each position/entry is its own scene
    renderer?.destroy();
    const old = document.getElementById('sillyxray_canvas');
    old.replaceWith(old.cloneNode(false));
    sim = null; sim2 = null; renderer = null;
    // MDRG overhaul: reset body physics and touch zones (re-created in initGame)
    if (bodyPhys) { bodyPhys.reset(); bodyPhys = null; }
    if (touchSys) { touchSys.clearZones(); touchSys = null; }
    if (panelOpen) { initGame(); gameLoop(performance.now()); }
    if (carry && sim && sceneCfg) {
        holeRestore(sim, carry[sceneCfg.entry]);
        if (sim2) holeRestore(sim2, carry[sceneCfg.entry === 'vag' ? 'anal' : 'vag']);
    }
    updateOverlay();
    updateOrgasmButtons();   // also refreshes the Phalaean strip and the quick actions for the new scene
}

function initGame() {
    if (sim) return;
    const s = settings();
    const R = scene(s);
    sceneCfg = { ...R, giverSkin: herTone(s.skinHim), onHandStroke: () => { session.handStrokes++; touchSession(); }, firmness: s.firmness,
        xrayOn: s.xrayOn ?? true, };
    const canvas = document.getElementById('sillyxray_canvas');

    const mkSim = Rx => createSim({
        ...Rx.simOpts,
        wallDamping: s.wallDamping,
        jiggleScale: s.jiggleScale,
        shaftDamping: s.shaftDamping,
        tightness: Rx.simOpts.tightness ?? s.tightness,
        canalTightness: Rx.simOpts.canalTightness ?? s.canalTightness,
        blood: s.bloodEnabled,
        wombCapacity: s.wombCapacity,
        cumflation: !!s.cumflation,
        boyPenisInches: s.boyPenisInches,
        canalLength: s.canalLength,
    });
    sim = mkSim(R);
    // both holes at once: the other canal is its own simulation, kept at rest until the device is moved over to it
    sim2 = R.dual ? mkSim(scene({ ...s, entry: R.entry === 'vag' ? 'anal' : 'vaginal' })) : null;
    if (sim2) sim2.setTarget(sim2.state.MIN_DEPTH);

    if (pendingSnap) { restoreScene(sim, pendingSnap); pendingSnap = null; }

    renderer = (R.view === 'titjob' || R.view === 'trib')
        ? createLoveRenderer(canvas, R.view, () => sceneCfg)
        : createSideRenderer(canvas, R.view, () => sceneCfg);
    applyLook();

    // --- MDRG overhaul: body physics + touch system ---
    bodyPhys = createBodyPhysics();
    if (R.recvHasBreasts) setupFemaleBody(bodyPhys, { breastSize: s.breastSize ?? 1.0 });
    else setupMaleBody(bodyPhys);

    touchSys = createTouchSystem();
    // Touch zones (v4.9): read from each scene's own `touch` table in scenes.js, so they sit on the body that is
    // actually drawn. The old hard-coded zones were mirrored in From Behind (the "pussy" zone was on the belly),
    // missing for male receivers, and active in Titjob / Tribbing where nothing draws them and they ate the drags.
    if (renderer.setTouchSystem && s.touchHands === true) touchSys.registerZones(touchZonesFor(R));   // v5.1: off by default
    // Set tongue mode from saved setting
    if (s.tongueMode) touchSys.toggleMode();

    // Connect touch system and body physics to renderer
    if (renderer.setTouchSystem) renderer.setTouchSystem(touchSys);
    if (renderer.setBodyPhysics) renderer.setBodyPhysics(bodyPhys);

    if (R.entry === 'vag' && s.cervixPenetration && !wombSealed(s)) {      // womb penetration: no cervix / womb wall in the way
        sim.setPierce(true); sim.state.wombBroken = true; sim.setPierce(true);
    }

    // Input. The device is NOT auto-aimed: moving the pointer moves it freely outside the body
    // (anywhere, sideways and away). It only goes in when you line it up with the hole; if you
    // push while misaligned it presses against the skin and slides over the outside instead.
    // A quick tap on the body is a spank. Titjob breasts and the futa cock can be grabbed.
    let dragging = false, grabDepth = 0, grabScene = null, grabLat = 0, curLat = 0, grabbedPart = false, downT = 0, downP = null, travel = 0;
    let touchConsumed = false;   // true when touchSys owns this gesture
    const AIM_TOL = () => 2.4 + (sim?.state?.spine?.[Math.min(20, (sim?.state?.spine?.length || 1) - 1)]?.r || 1.5) * 0.9;
    canvas.addEventListener('pointerdown', ev => {
        const p0 = renderer.screenToScene(ev.clientX, ev.clientY);
        downT = performance.now(); downP = p0; travel = 0;
        // MDRG touch system gets first dibs — if pointer lands on a touch zone, it consumes the gesture
        if (touchSys) {
            const sh = renderer.bodyShift?.() || { x: 0, y: 0 }, pb = { x: p0.x - sh.x, y: p0.y - sh.y };   // zones live in body space
            const hit = touchSys.hitTest(pb.x, pb.y);
            if (hit) {
                touchConsumed = true;
                touchSys.pointerDown(pb.x, pb.y);
                canvas.setPointerCapture(ev.pointerId);
                touchSession();
                return;
            }
        }
        touchConsumed = false;
        if (renderer.pointerDown?.(p0)) { grabbedPart = true; canvas.setPointerCapture(ev.pointerId); touchSession(); return; }
        if (sceneCfg.giverPhalaean && settings().phalSheathed) setPhal('phalSheathed', false);   // he comes out of the sheath
        if (!sceneCfg.xray && sceneCfg.view !== 'titjob' && sceneCfg.view !== 'trib') return;   // nothing to move
        if (autoLoop) setAutoLoop(false);
        dragging = true;
        canvas.setPointerCapture(ev.pointerId);
        grabScene = p0; grabLat = curLat;
        grabDepth = Math.min(sim.state.d, 0) + (sim.state.d > 0 ? sim.state.d : 0);
        touchSession();
    });
    canvas.addEventListener('pointermove', ev => {
        const p = renderer.screenToScene(ev.clientX, ev.clientY);
        if (downP) travel = Math.max(travel, Math.hypot(p.x - downP.x, p.y - downP.y));
        // MDRG touch system consuming this gesture
        if (touchConsumed && touchSys) { const sh = renderer.bodyShift?.() || { x: 0, y: 0 }; touchSys.pointerMove(p.x - sh.x, p.y - sh.y); return; }
        if (grabbedPart) { renderer.pointerMove?.(p); return; }
        if (!dragging) return;
        const st = sim.state;
        const inward = { x: -st.entranceTan.x, y: -st.entranceTan.y };
        const n = st.stations[0].n;
        const sg = sceneCfg.rider ? -1 : 1;
        const dx = (p.x - grabScene.x) * sg, dy = (p.y - grabScene.y) * sg;
        const assist = settings().autoAim !== false;
        const aT = grabDepth + (dx * inward.x + dy * inward.y) * 0.75;       // depth wanted along the hole axis
        let lT = Math.max(-30, Math.min(30, grabLat + (dx * n.x + dy * n.y) * 0.6));     // sideways offset from the hole
        // both holes: pulled fully out and moved over the other hole, the device switches to it (no rebuild, each canal keeps its state)
        if (sim2 && sceneCfg.view === 'side' && st.d <= 0.5 && aT < -2) {   // v5.0: only From Behind switches by moving (up = anal); elsewhere use the ⇅ button
            const E1 = st.entrance, E2 = sim2.state.entrance, off = (E2.x - E1.x) * n.x + (E2.y - E1.y) * n.y;
            if (Math.abs(off) > 0.5 && lT * Math.sign(off) > Math.abs(off) * 0.55 && swapHole()) {
                grabScene = p; grabDepth = aT; grabLat = lT - off; curLat = grabLat;
                renderer.setAim?.({ lat: curLat, shift: Math.min(0, aT - sim.state.MIN_DEPTH), blocked: false });
                return;
            }
        }
        if (!sceneCfg.xray) { sim.setTarget(aT); touchSession(); return; }
        const capture = assist ? 8 : AIM_TOL();
        const insideNow = st.d > 1.2;                      // already in: moving up/down must never eject it
        const aligned = insideNow || Math.abs(lT) <= capture;
        if (assist && aT > -9 && Math.abs(lT) <= capture * 1.4) lT *= 1 - 0.9 * Math.max(0, Math.min(1, (aT + 9) / 9));   // glides toward the hole as it nears
        if (insideNow || (aligned && aT > 0)) lT = assist ? 0 : Math.max(-1.3, Math.min(1.3, lT));                                       // once inside it stays in the hole
        if (aT > 0 && !aligned) {                         // pushing on the skin beside the hole
            sim.setTarget(-0.6); renderer.setAim?.({ lat: lT, shift: 0, blocked: true });
        } else if (aT > 0) {                              // lined up: goes in (lever limited to the canal)
            sim.setTarget(aT); renderer.setAim?.({ lat: lT, shift: 0, blocked: false });
        } else {                                          // outside: anywhere, even far away
            sim.setTarget(Math.max(aT, st.MIN_DEPTH)); renderer.setAim?.({ lat: lT, shift: Math.min(0, aT - st.MIN_DEPTH), blocked: false });
        }
        curLat = lT;
        touchSession();
    });
    const release = ev => {
        // MDRG touch system release
        if (touchConsumed && touchSys) {
            touchSys.pointerUp();
            // Feed jiggle impulse from touch interaction into body physics
            if (bodyPhys) {
                const imp = touchSys.jiggleImpulse();
                if (imp) {
                    const mapping = { breastL: 'breastL', breastR: 'breastR', nippleL: 'breastL', nippleR: 'breastR',
                                      ass: 'buttL', clit: 'belly', pussy: 'belly', belly: 'belly' };
                    const target = mapping[imp.zone];
                    if (target && bodyPhys.hasPart(target)) bodyPhys.impulse(target, imp.dx * imp.force, imp.dy * imp.force);
                }
            }
            touchConsumed = false; downP = null;
            return;
        }
        if (ev && downP && performance.now() - downT < 230 && travel < 1.3) {       // tap = spank
            const p = renderer.screenToScene(ev.clientX, ev.clientY);
            const f = spankForce();
            if (renderer.spank?.(p, f)) { noteSpank(f); touchSession(); }
        }
        dragging = false; downP = null;
        if (grabbedPart) { grabbedPart = false; renderer.pointerUp?.(); }
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', () => release(null));

    // Sim events (bound to both holes: whichever one the device is in reports)
    function bindSimEvents(sm) {
    sm.on('stroke', e => { touchSession(); session.strokes.push({ ...e, t: performance.now() / 1000 }); updateStatus(); });
    sm.on('deep', () => { touchSession(); session.deepHits++; });
    sm.on('slap', () => { if (session.active) session.ballSlaps++; });
    sm.on('insert', e => { touchSession(); if (!session.firstEntry) session.firstEntry = { speed: e.speed }; });
    sm.on('withdraw', () => { if (session.active) session.fullWithdrawals++; });
    sm.on('outstroke', e => { touchSession(); session.outStrokes.push(e); });
    sm.on('cum', e => {
        touchSession();
        if (e.boy) session.boyCum++;
        else if (e.where === 'womb') session.cumWomb++;
        else session.cumVag++;
        updateStatus();
    });
    sm.on('cervix_pop', () => { touchSession(); session.cervixPierced = true; });
    sm.on('cervix_breach', () => {
        touchSession(); session.cervixBreached = true;
        $('#sillyxray_break').removeClass('sillyxray-rec-on');
        toastr.warning('Cervix gave way', BRAND);
    });
    sm.on('womb_breach', () => {
        touchSession(); session.wombBreached = true;
        $('#sillyxray_break').removeClass('sillyxray-rec-on');
        toastr.warning('Womb fully claimed', BRAND);
    });
    sm.on('gate_pop', e => { touchSession(); session.entryPopStrain = e.strainSec; });
    sm.on('gate_retreat', () => { touchSession(); session.entryAttempts++; });
    sm.on('hymen_strain', e => { touchSession(); session.hymenStretches = e.count; });
    sm.on('prostate_grind', () => { touchSession(); if (sceneCfg.recvHasCock && sceneCfg.entry === 'anal') session.prostateGrinds++; });
    sm.on('cervix_strain', e => { touchSession(); session.cervixStretches = e.count; });
    sm.on('womb_strain', e => { touchSession(); session.wombStretches = e.count; });
    sm.on('hymen_break', e => {
        touchSession(); session.hymenBreak = e;
        $('#sillyxray_break').removeClass('sillyxray-rec-on');
        toastr.warning('Hymen broke', BRAND);
    });
    sm.on('move', e => {
        liveStats.depth = e.depthNorm;
        session.lastDepth = e.depthNorm;
        session.endedInside = e.inside;
        { const st = sim?.state; if (st && sceneCfg?.entry === 'anal' && st.LREF && st.L > st.LREF + 1 && st.d > st.L - 2.5 && !session.stomachReached) { session.stomachReached = true; extras?.trackStat?.('stomachReach'); } }   // v5.1
        const now = performance.now() / 1000;
        if (session.active) {
            const still = Math.abs(e.vel) < 0.02;
            if (still && e.inside && e.depthNorm > 0.15) {
                if (session.pauseStart === null) session.pauseStart = now;
            } else if (session.pauseStart !== null) {
                const len = now - session.pauseStart;
                if (len > 1.5) session.pauses.push(len);
                session.pauseStart = null;
                if (!still) session.lastActivityT = now;
            }
        }
    });
    }
    bindSimEvents(sim); if (sim2) bindSimEvents(sim2);

    // Moving the device from one hole to the other: the active simulation swaps, nothing is rebuilt, each canal keeps its own state.
    function swapActiveHole() {
        if (!sim2) return false;
        closePart();   // v5.1: what was done in the hole you leave stays in the report
        [sim, sim2] = [sim2, sim];
        const st = settings(); st.entry = sceneCfg.entry === 'vag' ? 'anal' : 'vaginal';
        Object.assign(sceneCfg, scene(st));
        applyLook(); session.holeSwitches = (session.holeSwitches || 0) + 1; touchSession();
        updateOrgasmButtons(); updateOverlay();
        return true;
    }
    swapHole = swapActiveHole;
}

// v4.2: pause. Stops live / auto / recording and drops the pending action; the physics scene is left alone.
function stopEverything() {
    if (liveMode) toggleLive();
    if (recordMode) { recordMode = false; $('#sillyxray_recBtn').removeClass('sillyxray-rec-on').html('⏺ <span class="sx-fl">Rec</span>'); }
    setAutoLoop(false);
    clearTimeout(liveTimer);
    resetSession();
    setExtensionPrompt(MODULE, '', extension_prompt_types.IN_CHAT, 0);
    injectionStaged = false;
    updateStatus();
}
// v4.2: the exact text a send would produce right now, without sending or resetting anything.
function previewText() {
    if (!session.active) return '';
    const ctx = getContext(), raw = composeOutgoing('');
    return ctx.substituteParams ? ctx.substituteParams(raw) : raw;
}

function togglePanel() {
    const panel = document.getElementById('sillyxray_panel');
    panelOpen = !panelOpen;
    panel.style.display = panelOpen ? 'flex' : 'none';
    if (!panelOpen && liveMode) toggleLive();
    if (!panelOpen) setAutoLoop(false);
    if (panelOpen) { initGame(); renderer.resize(); gameLoop(performance.now()); uiHooks.firstOpen?.(); }
    else if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
}

// ---------------------------------------------------------------------------
// UI bootstrap
// ---------------------------------------------------------------------------
globalThis.SXR_PROBE = () => sim ? { d: +sim.state.d.toFixed(2), vag: +sim.state.cum.vag.toFixed(3) } : null;
globalThis.SXR_STATE = () => sim?.state ?? null;   // v5.0: read-only peek for testing and debugging from the console
globalThis.SXR_BULGE = () => renderer?.bulgeLevel?.() ?? 0;

let disposeLumiverse = null;
export async function start(lv) {
    if (disposeLumiverse) { try { disposeLumiverse(); } catch { /* ignore */ } }
    const cleanups = [], intervals = [];
    const setInterval = (fn, ms) => { const id = window.setInterval(fn, ms); intervals.push(id); return id; };
    disposeLumiverse = () => {
        intervals.forEach(id => window.clearInterval(id));
        for (const c of cleanups) { try { c(); } catch { /* ignore */ } }
        $('#sillyxray_panel, #extensions_settings2, #sxr_toasts').remove();
        panelOpen = false;
    };
    // host element the settings drawer is built into; layout.js then moves each control into the panel
    $('#extensions_settings2').remove();
    $('body').append('<div id="extensions_settings2" style="display:none"></div>');
    $('#sillyxray_panel').remove();
    cleanups.push(addStyles(lv.css));
    const s = settings();
    migrateMerged(s);   // v4.9: merged duplicate controls (mood, location, dares, edging, blindfold, mirror)

    setInterval(() => {
        if (liveMode || recordMode || !session.active || pendingLanding || extras?.isPaused()) return;
        const idle = performance.now() / 1000 - session.lastActivityT;
        const hasContent = session.strokes.length > 0 || session.deepHits > 0
            || session.cumVag > 0 || session.cumWomb > 0 || session.cervixPierced || session.firstEntry || extras?.pending();
        if (settings().autoSendIdle === true && idle > settings().idleEndSec && hasContent) deliverSummary();   // v5.1: only when turned on
    }, 1000);

    setInterval(() => {
        if (!panelOpen) return;
        updateStatus(); renderCombo(false); extras?.tick(); refreshScenery();
        const qw = document.getElementById('sillyxray_qwomb');
        if (sim && qw && document.activeElement !== qw) qw.value = Math.round(sim.state.cum.womb * 100);
        if (settings().autoMode) $('#sillyxray_autostage').text(autoStageName());
    }, 250);

    eventSource.on(event_types.GENERATION_ENDED, (p) => {
        if (!liveMode) return;
        const text = typeof p === 'string' ? p : (typeof p?.content === 'string' ? p.content : '');
        if (text) showBubbles(extractQuotes(text));
    });

    // Build options
    const posOptions = Object.entries(POSITIONS).map(([v, p]) => `<option value="${v}">${p.label}</option>`).join('');
    const skinOptions = Object.entries(SKIN_TONES).map(([v, t]) => `<option value="${v}">${t.label}</option>`).join('');
    const genderOptions = `<option value="male">Male ♂</option><option value="female">Female ♀</option><option value="futa">Futa ⚥</option>`;
    const pronOptions = `<option value="auto">Auto</option><option value="she">she/her</option><option value="he">he/him</option><option value="they">they/them</option><option value="it">it/its</option>`;

    // -----------------------------------------------------------------------
    // Panel HTML — compact, clean, dropdowns
    // -----------------------------------------------------------------------
    $('body').append(`
    <div id="sillyxray_panel" style="display:none;" data-theme="neon">
        <div id="sillyxray_header">
            <span class="sillyxray-title">🛸 <b>Bogos X-Ray</b></span>
            <div class="sillyxray-header-btn sxr-guide-btn" id="sxr_guide_btn" title="How to use it" role="button" tabindex="0">❔ Guide</div>
            <select id="sillyxray_pos" title="Position">${posOptions}</select>
            <span class="sx-grow"></span>
            <div class="sillyxray-header-btn" id="sxr_search_btn" title="Find a setting" role="button" tabindex="0">🔍</div>
            <div class="sillyxray-header-btn" id="sxr_xray_toggle" title="Toggle X-ray view" role="button" tabindex="0">🩻</div>
            <div class="sillyxray-header-btn" id="sxr_tongue_toggle" title="Toggle tongue mode" role="button" tabindex="0">👅</div>
            <div class="sillyxray-header-btn" id="sxr_theme_btn" title="Next colour theme" role="button" tabindex="0">🎨</div>
            <div class="sillyxray-header-btn" id="sxr_focus_btn" title="Hide or show the controls" role="button" tabindex="0">⛶</div>
            <div class="sillyxray-header-btn" id="sillyxray_close" title="Close" role="button" tabindex="0">✕</div>
        </div>
        <div id="sillyxray_canvas_wrap">
            <canvas id="sillyxray_canvas"></canvas>
            <div id="sxr_show_dock" class="menu_button" role="button" tabindex="0" title="Show the tabs and buttons again">⌃ Show controls</div>
            <div id="sxr_effects" aria-label="Active effects"></div>
            <div id="sxr_labels"><div id="sillyxray_overlay" class="sillyxray-overlay" style="display:none;"></div><span id="sillyxray_status"></span></div>
            <div id="sxr_hud">
                <div id="sillyxray_arousal" class="sx-meter sx-meter-r" title="Receiver arousal"><span class="sx-meter-ico">♥</span><div id="sillyxray_arousal_bar"><div id="sillyxray_arousal_fill"></div></div><span id="sxr_heat" class="sx-meter-txt"></span></div>
                <div id="sillyxray_garousal" class="sx-meter sx-meter-g" title="Giver arousal"><span class="sx-meter-ico">♦</span><div id="sillyxray_garousal_bar"><div id="sillyxray_garousal_fill"></div></div></div>
            </div>
            <div id="sxr_hole_btn" class="sxr-canvas-btn" role="button" tabindex="0" title="Switch between the two holes" style="display:none;">⇅ Anal</div>
            <div id="sxr_combo" aria-live="polite"></div>
            <div id="sxr_fx" aria-hidden="true"></div>
        </div>
        <div id="sillyxray_chat" style="display:none;"></div>
        <div id="sxr_new_controls" hidden>
            <div id="sxr_slots_box">
                <div class="sxg-row"><input id="sxr_slot_name" class="text_pole" type="text" maxlength="40" placeholder="Name this setup…" autocomplete="off"><div class="menu_button" id="sxr_slot_save" role="button" tabindex="0">💾 Save</div></div>
                <div id="sxr_slot_list"></div>
                <label class="sillyxray-q"><input id="sxr_percharacter" type="checkbox"> Remember the setup per character <span id="sxr_char_now" class="sxr-note"></span></label>
            </div>
            <label class="sillyxray-q"><input id="sxr_editsend" type="checkbox"> Edit the report before End &amp; Send</label>
            <label class="sillyxray-q">Report length <select id="sxr_replen"><option value="short">Short (key moments only)</option><option value="normal">Normal</option><option value="detailed">Detailed</option></select></label>
            <div id="sxr_debug_row" class="sxr-row"><div class="menu_button" id="sxr_debug_copy" role="button" tabindex="0">🐞 Copy debug info</div><span class="sxr-note">Paste this when you report a bug. No chat text or names.</span></div>
            <div class="sxg-row" id="sxr_tour_row"><div class="menu_button" id="sxr_tour_again" role="button" tabindex="0">▶ Show the tour again</div><div class="menu_button" id="sxr_guide_open2" role="button" tabindex="0">❔ Open the guide</div></div>
        </div>

        <div id="sxr_dock">
            <div id="sxr_tabs" role="tablist">
                <div class="sxr-tab sxr-tab-on" data-pane="play" role="tab" tabindex="0"><span class="sx-ti">▶</span><span class="sx-tl">Play</span></div>
                <div class="sxr-tab" data-pane="touch" role="tab" tabindex="0"><span class="sx-ti">💬</span><span class="sx-tl">Touch</span><i id="sxr_tray_n" class="sx-badge"></i></div>
                <div class="sxr-tab" data-pane="fun" role="tab" tabindex="0"><span class="sx-ti">🎲</span><span class="sx-tl">Fun</span></div>
                <div class="sxr-tab" data-pane="scene" role="tab" tabindex="0"><span class="sx-ti">👥</span><span class="sx-tl">Scene</span></div>
                <div class="sxr-tab" data-pane="more" role="tab" tabindex="0"><span class="sx-ti">⚙</span><span class="sx-tl">More</span></div>
            </div>
            <div id="sxr_dock_body">

                <!-- PLAY: what you reach for during a scene -->
                <div class="sxr-pane" data-pane="play">
                    <div id="sillyxray_sayrow">
                        <input id="sillyxray_say" class="text_pole" type="text" placeholder="Say something (sent with the next turn)…" enterkeyhint="done" autocomplete="off">
                    </div>
                    <div id="sillyxray_finish">
                        <div class="menu_button sx-cta sx-cta-g" id="sillyxray_cum_giver" role="button" tabindex="0">💦 Cum</div>
                        <div class="menu_button sx-cta sx-cta-r" id="sillyxray_cum_recv" role="button" tabindex="0">💦 She squirts</div>
                        <div class="menu_button sx-cta sx-cta-b" id="sillyxray_cum_both" role="button" tabindex="0">💦 Both</div>
                    </div>
                    <div id="sillyxray_main">
                        <div class="menu_button" id="sillyxray_break" role="button" tabindex="0">💥 Break</div>
                        <div class="menu_button" id="sillyxray_womb" role="button" tabindex="0">💦 Womb</div>
                        <div class="menu_button" id="sillyxray_clean" title="Wipe cum and marks off" role="button" tabindex="0">🧻 Clean</div>
                        <div class="menu_button" id="sillyxray_squeeze" title="Receiver squeezes and pushes cum out" role="button" tabindex="0">🫳 Squeeze</div>
                        <div class="menu_button" id="sillyxray_plug" title="Plug: keeps everything inside" role="button" tabindex="0">🔌 Plug</div>
                        <div class="menu_button" id="sillyxray_surprise" title="Random surprise" role="button" tabindex="0">🎲 Surprise</div>
                        <div class="menu_button" id="sillyxray_pee_giver" style="display:none;" role="button" tabindex="0">🚽 Giver pisses</div>
                        <div class="menu_button" id="sillyxray_pee_recv" style="display:none;" role="button" tabindex="0">🚽 Receiver pisses</div>
                    </div>
                    <div id="sillyxray_phal" style="display:none;">
                        <div class="sx-phal-row">
                            <div class="menu_button" id="sxr_ph_tend" title="Tendrils: auto / out / in" role="button" tabindex="0">🌿 Tendrils: auto</div>
                            <div class="menu_button" id="sxr_ph_wrig" title="Wriggle: auto / max / off" role="button" tabindex="0">🌀 Wriggle: auto</div>
                            <div class="menu_button" id="sxr_ph_sheath" title="Retract the cock into the body / bring it out" role="button" tabindex="0">🐾 Sheath</div>
                            <div class="menu_button" id="sxr_ph_m0" title="He does not like his mate" role="button" tabindex="0">😠</div>
                            <div class="menu_button" id="sxr_ph_m1" title="Happy and connected" role="button" tabindex="0">🙂</div>
                            <div class="menu_button" id="sxr_ph_m2" title="Truly loves her / him" role="button" tabindex="0">💖</div>
                            <div class="menu_button" id="sxr_ph_scent" title="Breathing in the pure scent of the partner" role="button" tabindex="0">🌸 Scent</div>
                        </div>
                        <div id="sxr_ph_read"></div>
                    </div>
                    <div id="sillyxray_auto" style="display:none;">
                        <div class="menu_button" id="sillyxray_autoloop" role="button" tabindex="0">▶ Start loop</div>
                        <div class="menu_button" id="sillyxray_autoin" role="button" tabindex="0">💥 Deeper</div>
                        <div class="menu_button" id="sillyxray_autoout" role="button" tabindex="0">↩ Shallower</div>
                        <span id="sillyxray_autostage">At lips</span>
                        <label class="sillyxray-q">Pace <input id="sillyxray_qpace" type="number" min="0.05" max="4" step="0.05"></label>
                    </div>
                </div>

                <!-- TOUCH: quick actions, either side -->
                <div class="sxr-pane" data-pane="touch" style="display:none;">
                    <div id="sxr_who" role="radiogroup" aria-label="Who is doing it">
                        <div class="sx-seg-b sx-g" data-who="g" role="radio" tabindex="0"><span class="sx-seg-t">Giver does it</span><span class="sx-seg-n" id="sxr_who_g">You</span></div>
                        <div class="sx-seg-b sx-r" data-who="r" role="radio" tabindex="0"><span class="sx-seg-t">Receiver does it</span><span class="sx-seg-n" id="sxr_who_r">Her</span></div>
                    </div>
                    <div id="sxr_cats"></div>
                    <div id="sxr_quick"></div>
                    <div class="sx-hint">Tap to add. Press and hold, or right-click, to take one away. Chain several quickly for a combo.</div>
                    <div class="sx-rowline">
                        <div class="menu_button" id="sxr_q_rand" role="button" tabindex="0">🎲 Random touch</div>
                        <div class="menu_button" id="sxr_q_undo" role="button" tabindex="0">↶ Undo</div>
                        <div class="menu_button" id="sxr_q_clear" role="button" tabindex="0">Clear all</div>
                    </div>
                    <div class="sx-label">Queued for the next report</div>
                    <div id="sxr_tray"></div>
                    <details class="sx-acc" open><summary><span class="sx-acc-i">💬</span><span class="sx-acc-t">Say a line</span></summary>
                        <div class="sx-acc-body"><div id="sxr_voice_cats"></div><div id="sxr_voice"></div></div></details>
                    <details class="sx-acc"><summary><span class="sx-acc-i">🎭</span><span class="sx-acc-t">Mood</span></summary>
                        <div class="sx-acc-body"><div id="sxr_tones"></div><div class="sx-hint">The mood adds a line to the report and nudges how fast arousal builds.</div></div></details>
                </div>

                <!-- FUN -->
                <div class="sxr-pane" data-pane="fun" style="display:none;">
<div class="sx-label">Quick presets</div>
                <div id="sxr_presets">
                    <div class="menu_button" data-preset="slow">🌙 Slow &amp; romantic</div>
                    <div class="menu_button" data-preset="rough">🔥 Rough</div>
                    <div class="menu_button" data-preset="phal">🌿 Phalaean, bonded</div>
                    <div class="menu_button" data-preset="breed">🥛 Breeding</div>
                </div>
<details class="sx-acc" open><summary><span class="sx-acc-i">🎯</span><span class="sx-acc-t">Games &amp; props</span></summary><div class="sx-acc-body">
                <div class="sxr-grid">
                    <label class="sillyxray-q">Location <select id="sxr_loc"></select></label>
                    <label class="sillyxray-q"><input id="sxr_gm_edge" type="checkbox"> Edging (holds the receiver at the brink)</label>
                    <div class="sillyxray-q"><div class="menu_button" id="sxr_gm_release" role="button" tabindex="0">🌊 Let them finish</div></div>
                    <label class="sillyxray-q"><input id="sxr_gm_spot" type="checkbox"> Sweet spot hunt <b id="sxr_spot_read"></b></label>
                    <div class="sillyxray-q"><div class="menu_button" id="sxr_gm_spotmove" role="button" tabindex="0">🎯 Hide the spot elsewhere</div></div>
                    <label class="sillyxray-q"><input id="sxr_gm_sync" type="checkbox"> Rhythm sync bonus <b id="sxr_sync_read"></b></label>
                </div>
                <div class="sxr-note">Props (each adds a little arousal and a line in the report):</div>
                <div id="sxr_gm_props"></div>
                <div class="sxr-note">Enchantments (arousal boost, report line, glow):</div>
                <div id="sxr_gm_ench"></div>
                <div class="sxr-grid">
                    <label class="sillyxray-q">Giver race <select id="sxr_gm_grace"></select></label>
                    <label class="sillyxray-q">Receiver race <select id="sxr_gm_rrace"></select></label>
                </div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">🍑</span><span class="sx-acc-t">Finish &amp; spank</span></summary><div class="sx-acc-body">
                <div class="sxr-grid">
                    <label class="sillyxray-q">Spank force <select id="sxr_pl_spank"><option value="soft">Soft</option><option value="normal">Normal</option><option value="hard">Hard</option><option value="random">Random</option></select></label>
                </div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">♦</span><span class="sx-acc-t">Giver arousal</span></summary><div class="sx-acc-body">
                <div class="sxr-grid">
                    <label class="sillyxray-q"><input id="sxr_pl_gar" type="checkbox"> Track giver arousal</label>
                    <label class="sillyxray-q"><input id="sxr_pl_gauto" type="checkbox"> Giver finishes on their own</label>
                    <label class="sillyxray-q">Giver arousal speed × <input id="sxr_pl_grate" type="number"></label>
                </div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">✨</span><span class="sx-acc-t">Effects</span></summary><div class="sx-acc-body">
                <div class="sxr-grid">
                    <label class="sillyxray-q"><input id="sillyxray_qpiss" type="checkbox"> Piss buttons</label>
                    <label class="sillyxray-q"><input id="sillyxray_qwet" type="checkbox"> Wet shine</label>
                    <label class="sillyxray-q"><input id="sillyxray_qglow" type="checkbox"> Glow X-ray</label>
                    <label class="sillyxray-q"><input id="sillyxray_qhearts" type="checkbox"> Hearts on orgasm</label>
                    <label class="sillyxray-q"><input id="sillyxray_qshake" type="checkbox"> Screen shake on impact</label>
                    <label class="sillyxray-q"><input id="sillyxray_qstomach" type="checkbox"> Stomach view for anal (zooms out)</label>
                    <label class="sillyxray-q">Oil shine <input id="sillyxray_qoil" type="number" min="0.3" max="2.5" step="0.1"> ×</label>
                    <label class="sillyxray-q"><input id="sillyxray_qvisbg" type="checkbox"> Location backdrops</label>
                    <label class="sillyxray-q"><input id="sillyxray_qvisprops" type="checkbox"> Props and marks on the body</label>
                    <label class="sillyxray-q"><input id="sillyxray_qviscards" type="checkbox"> Cards for items off-camera</label>
                    <label class="sillyxray-q"><input id="sillyxray_qautospank" type="checkbox"> Auto-spank</label>
                    <label class="sillyxray-q">Time speed <input id="sillyxray_qtimespeed" type="number" min="0.1" max="3" step="0.1"> ×</label>
                </div>
</div></details>
                </div>

                <!-- SCENE -->
                <div class="sxr-pane" data-pane="scene" style="display:none;">
<details class="sx-acc" open><summary><span class="sx-acc-i">👥</span><span class="sx-acc-t">People &amp; setup</span></summary><div class="sx-acc-body">
                <div id="sillyxray_identity">
                    <div class="sxr-id-group">
                        <label class="sxr-id-label">Giver</label>
                        <input id="sillyxray_qgiver" class="text_pole sxr-name-input" type="text" placeholder="Name ({{user}})">
                        <select id="sillyxray_qgivergender" class="sxr-gender-sel">${genderOptions}</select>
                    </div>
                    <div class="sxr-id-group">
                        <label class="sxr-id-label">Receiver</label>
                        <input id="sillyxray_qreceiver" class="text_pole sxr-name-input" type="text" placeholder="Name ({{char}})">
                        <select id="sillyxray_qrecvgender" class="sxr-gender-sel">${genderOptions}</select>
                    </div>
                </div>
                <div id="sillyxray_scenerow">
                    <label class="sxr-id-label">Giver uses</label>
                    <select id="sillyxray_qdevice" class="sxr-gender-sel"></select>
                    <label class="sxr-id-label">Into</label>
                    <select id="sillyxray_qentry" class="sxr-gender-sel"></select>
                </div>
                <label class="sillyxray-q"><input id="sxr_touchhands" type="checkbox"> Hands / tongue when you press and hold the body (off: a tap is always a spank)</label>
                <div class="sxr-grid">
                    <label class="sillyxray-q" data-ctx="always"><input id="sillyxray_qasreceiver" type="checkbox"> I'm the receiver</label>
                    <label class="sillyxray-q" data-ctx="always"><input id="sillyxray_qautoorg" type="checkbox"> Receiver finishes on their own</label>
                    <label class="sillyxray-q" data-ctx="always">Receiver arousal speed <input id="sillyxray_qarousal" type="number" min="0.2" max="4" step="0.1"> ×</label>
                </div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">📏</span><span class="sx-acc-t">Bodies</span></summary><div class="sx-acc-body">
                <div id="sillyxray_quick" class="sxr-grid">
                    <label class="sillyxray-q" data-ctx="cock">Cock size <input id="sillyxray_qsize" type="number" min="1" max="24" step="0.5"> in</label>
                    <label class="sillyxray-q" data-ctx="finger">Finger length <input id="sillyxray_qfinger" type="number" min="1" max="6" step="0.1"> in</label>
                    <label class="sillyxray-q" data-ctx="tongue">Tongue length <input id="sillyxray_qtongue" type="number" min="1" max="5" step="0.1"> in</label>
                    <label class="sillyxray-q" data-ctx="rcock">Receiver cock <input id="sillyxray_qrcock" type="number" min="1" max="24" step="0.5"> in</label>
                    <label class="sillyxray-q" data-ctx="vag">Womb fill <input id="sillyxray_qwomb" type="number" min="0" max="1000" step="5"> %</label>
                    <label class="sillyxray-q" data-ctx="always">Receiver skin <select id="sillyxray_qher">${skinOptions}</select></label>
                    <label class="sillyxray-q" data-ctx="always">Giver skin <select id="sillyxray_qhim">${skinOptions}</select></label>
                </div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">🎨</span><span class="sx-acc-t">Look &amp; colours</span></summary><div class="sx-acc-body">
                <div class="sxr-grid">
                    <label class="sillyxray-q"><input id="sillyxray_ucher" type="checkbox"> Custom receiver skin <input id="sillyxray_cher" type="color" value="#f7cdd2"></label>
                    <label class="sillyxray-q"><input id="sillyxray_uchim" type="checkbox"> Custom giver skin <input id="sillyxray_chim" type="color" value="#e0a77d"></label>
                    <label class="sillyxray-q">X-ray colours <select id="sillyxray_xtheme"><option value="rose">Rose</option><option value="crimson">Crimson</option><option value="ocean">Ocean</option><option value="mono">Mono</option></select></label>
                    <label class="sillyxray-q">Room <select id="sillyxray_bgtheme"><option value="plum">Plum</option><option value="midnight">Midnight</option><option value="daylight">Daylight</option></select></label>
                    <label class="sillyxray-q">Breast size <input id="sillyxray_qbreast" type="number" min="0.6" max="1.6" step="0.05"> ×</label>
                    <label class="sillyxray-q" data-ctx="cock">Giver girth <input id="sillyxray_qgirth" type="number" min="0.6" max="1.5" step="0.05"> ×</label>
                    <label class="sillyxray-q" data-ctx="rcock">Receiver cock girth <input id="sillyxray_qrgirth" type="number" min="0.6" max="1.6" step="0.05"> ×</label>
                    <label class="sillyxray-q">Splash size (looks only) <input id="sillyxray_qcumamt" type="number" min="0.2" max="3" step="0.1"> ×</label>
                    <label class="sillyxray-q">Lip colour <input id="sillyxray_lip" type="color" value="#e58b9b"></label>
                    <label class="sillyxray-q"><input id="sillyxray_qcumflation" type="checkbox"> Cumflation (belly and stomach swell as they fill)</label>
                    <label class="sillyxray-q"><input id="sillyxray_qfluidphys" type="checkbox"> Fluid physics (flows in and out with the device)</label>
                </div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">🧝</span><span class="sx-acc-t">Fantasy</span></summary><div class="sx-acc-body">
                <div class="sxr-grid">
                    <label class="sillyxray-q" data-ctx="cock">Cock / strap-on type <select id="sillyxray_cocktype"><option value="human">Human</option><option value="horse">Horse</option><option value="canine">Canine (knot)</option><option value="knotted">Knotted</option><option value="ribbed">Ribbed</option><option value="feline">Feline (barbed)</option><option value="demon">Demon</option><option value="dragon">Dragon</option><option value="tentacle">Tentacle</option><option value="alien">Alien (glowing)</option><option value="crystal">Crystal</option><option value="phalaean">Phalaean (tendrils)</option></select></label>
                    <label class="sillyxray-q" data-ctx="rcock">Receiver cock type <select id="sillyxray_rcocktype"><option value="human">Human</option><option value="horse">Horse</option><option value="canine">Canine (knot)</option><option value="knotted">Knotted</option><option value="ribbed">Ribbed</option><option value="feline">Feline (barbed)</option><option value="demon">Demon</option><option value="dragon">Dragon</option><option value="tentacle">Tentacle</option><option value="alien">Alien (glowing)</option><option value="crystal">Crystal</option><option value="phalaean">Phalaean (tendrils)</option></select></label>
                    <label class="sillyxray-q" data-ctx="strap">Strap-on colour <select id="sillyxray_strapcolor"><option value="pink">Pink</option><option value="black">Black</option><option value="red">Red</option><option value="purple">Purple</option><option value="blue">Blue</option><option value="white">White</option><option value="gold">Gold</option><option value="glitter">Glitter</option></select></label>
                    <label class="sillyxray-q" data-ctx="always">Cum colour <select id="sillyxray_cumcolor"><option value="classic">Classic</option><option value="pink">Pink</option><option value="gold">Gold</option><option value="blue">Blue</option><option value="green">Green</option><option value="black">Black</option><option value="glitter">Glitter</option><option value="rainbow">Rainbow</option></select></label>
                </div>
</div></details>

<details class="sx-acc"><summary><span class="sx-acc-i">🩻</span><span class="sx-acc-t">Cut-away background</span></summary><div class="sx-acc-body">
                <div class="sxr-grid">
                    <label class="sillyxray-q">Cut-away fill <select id="sillyxray_fillmode"><option value="full">Full anatomy</option><option value="tissue">Tissue only</option><option value="solid">Solid colour</option><option value="none">Empty</option></select></label>
                    <label class="sillyxray-q">Cut-away colour <input id="sillyxray_fillcolor" type="color" value="#4a1830"></label>
                </div>
</div></details>
                </div>

                <!-- MORE -->
                <div class="sxr-pane" data-pane="more" style="display:none;">
<details class="sx-acc" open><summary><span class="sx-acc-i">🖼️</span><span class="sx-acc-t">Interface</span></summary><div class="sx-acc-body">
<div class="sxr-grid">
                    <label class="sillyxray-q">Theme <select id="sxr_ui_theme"></select></label>
                    <label class="sillyxray-q"><input id="sxr_ui_deco" type="checkbox"> Theme decorations over the scene (snow, bats, UFOs…)</label>
                    <label class="sillyxray-q">Performance <select id="sxr_perf"><option value="auto">Auto (lighter on phones)</option><option value="normal">Normal</option><option value="lite">Phone / battery saver</option><option value="max">Max quality</option></select></label>
                    <div class="sxr-note" id="sxr_perf_note"></div>
                    <label class="sillyxray-q"><input id="sxr_ui_fx" type="checkbox"> Floating emoji and combo pop-ups</label>
                    <label class="sillyxray-q"><input id="sxr_ui_hap" type="checkbox"> Vibrate on touch and finish (phones)</label>
                    <label class="sillyxray-q"><input id="sxr_ui_compact" type="checkbox"> Compact controls</label>
                </div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">🏆</span><span class="sx-acc-t">Stats &amp; badges</span></summary><div class="sx-acc-body">
<div id="sxr_stats"></div>
<div class="sx-label">Badges</div>
<div id="sxr_badges"></div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">🌿</span><span class="sx-acc-t">Phalaean</span></summary><div class="sx-acc-body">
                <div class="sxr-note" id="sxr_ph_none">Pick "Phalaean (tendrils)" as the cock type (Scene tab, Fantasy) to use this.</div>
                <div class="sxr-grid">
                    <label class="sillyxray-q">Bond (happy / love) <input id="sxr_ph_bond" type="number"> <span id="sxr_ph_prev"></span></label>
                    <label class="sillyxray-q"><input id="sxr_ph_scentc" type="checkbox"> Breathing in the partner's pure scent</label>
                    <label class="sillyxray-q">Giver tendrils <select id="sxr_ph_tmode"><option value="auto">Auto (out while inside)</option><option value="out">Always out</option><option value="in">Retracted</option></select></label>
                    <label class="sillyxray-q">Wriggle <select id="sxr_ph_wmode"><option value="auto">Auto (follows strokes)</option><option value="max">Constant</option><option value="off">Still</option></select></label>
                    <label class="sillyxray-q"><input id="sxr_ph_gsheath" type="checkbox"> Giver cock retracted in the sheath</label>
                    <label class="sillyxray-q"><input id="sxr_ph_rsheath" type="checkbox"> Receiver cock retracted in the sheath</label>
                    <label class="sillyxray-q"><input id="sxr_ph_rtend" type="checkbox"> Receiver tendrils out</label>
                    <label class="sillyxray-q">Main cock length (in) <input id="sxr_ph_main" type="number"></label>
                    <label class="sillyxray-q">Tendril length (in) <input id="sxr_ph_tlen" type="number"></label>
                </div>
                <div class="sxr-note">Bond 0 = dislikes his mate (a little clear fluid), 50 = happy and connected (a normal human load), 100 = truly loves (4x amount, 2x thickness), and with her scent 5x / 3x. Values between those points are interpolated. Tendrils feel everything but only the main cock can cum.</div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">💧</span><span class="sx-acc-t">Leaking</span></summary><div class="sx-acc-body">
                <div class="sxr-grid">
                    <label class="sillyxray-q"><input id="sxr_lk_show" type="checkbox"> Show leaking</label>
                    <label class="sillyxray-q"><input id="sxr_lk_strand" type="checkbox"> Thick strands</label>
                    <label class="sillyxray-q"><input id="sxr_lk_pud" type="checkbox"> Puddles on the sheets</label>
                    <label class="sillyxray-q"><input id="sxr_lk_plug" type="checkbox"> Plug (keeps it inside)</label>
                    <label class="sillyxray-q">Leak speed × <input id="sxr_lk_rate" type="number"></label>
                    <label class="sillyxray-q">Leaks once fuller than <input id="sxr_lk_thr" type="number"> loads</label>
                    <label class="sillyxray-q"><input id="sxr_lk_pre" type="checkbox"> Precum from the tip</label>
                    <label class="sillyxray-q">Precum amount × <input id="sxr_lk_preamt" type="number"></label>
                </div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">🥛</span><span class="sx-acc-t">Loads</span></summary><div class="sx-acc-body">
                <div class="sxr-grid">
                    <label class="sillyxray-q">Load size × <input id="sxr_ld_size" type="number"></label>
                    <label class="sillyxray-q">Thickness × <input id="sxr_ld_visc" type="number"></label>
                </div>
                <div class="sxr-note">Thick fluid flows slowly and hangs in strands; thin fluid runs in quick drops. Phalaean mood multiplies these.</div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">⚙️</span><span class="sx-acc-t">Physics</span></summary><div class="sx-acc-body">
                <div class="sxr-grid">
                    <label class="sillyxray-q" data-ctx="vag"><input id="sillyxray_qvirgin" type="checkbox"> Virgin</label>
                    <label class="sillyxray-q" data-ctx="vag"><input id="sillyxray_qcervixpen" type="checkbox"> Womb penetration</label>
                    <label class="sillyxray-q" data-ctx="always"><input id="sillyxray_qautoaim" type="checkbox"> Auto-aim into the hole</label>
                    <label class="sillyxray-q" data-ctx="always">Cock firmness <input id="sillyxray_qfirm" type="number" min="0" max="1" step="0.05"> (0 floppy – 1 rigid)</label>
                    <label class="sillyxray-q" data-ctx="xray">Tightness <input id="sillyxray_qtight" type="number" min="0.1" max="4" step="0.1"> ×</label>
                    <label class="sillyxray-q" data-ctx="xray">Canal length <input id="sillyxray_qlen" type="number" min="0.4" max="2.0" step="0.05"> ×</label>
                </div>
                <div class="sxr-hint">More limits (min / max for every slider, reset) are in the Extensions drawer.</div>
</div></details>
<details class="sx-acc"><summary><span class="sx-acc-i">📝</span><span class="sx-acc-t">Report text</span></summary><div class="sx-acc-body">
<div class="sx-label">Extra things the giver did</div>
                <textarea id="sillyxray_customgiver" class="text_pole sxr-ta" rows="3" placeholder="e.g. whispers praise, grips her hips, bites her neck…"></textarea>
<div class="sx-label">Extra things the receiver did</div>
                <textarea id="sillyxray_customreceiver" class="text_pole sxr-ta" rows="3" placeholder="e.g. moans, digs her nails into his back…"></textarea>
<div class="sx-label">OOC note (not an action by either character)</div>
                <textarea id="sillyxray_oocnote" class="text_pole sxr-ta" rows="3" placeholder="e.g. the room is dark, a storm is outside, the lights flicker…"></textarea>
                <div class="sxr-hint">These are added to the generated scene summary every time it is sent.</div>
</div></details>
                </div>
            </div>
        </div>

        <div id="sillyxray_footer">
            <div class="menu_button sx-fb" id="sillyxray_recBtn" role="button" tabindex="0" title="Record strokes">⏺ <span class="sx-fl">Rec</span></div>
            <div class="menu_button sx-fb" id="sillyxray_liveBtn" role="button" tabindex="0" title="Live mode: send while you play">📡 <span class="sx-fl">Live</span></div>
            <div class="menu_button sx-fb" id="sxr_undo" role="button" tabindex="0" title="Rewind the last few seconds (Ctrl+Z)">↶ <span class="sx-fl">Undo</span></div>
            <div class="menu_button sx-fb" id="sillyxray_clear" role="button" tabindex="0" title="Start over: empties both holes, forgets this take and puts bodies, genders and position back to normal. Your settings, themes and achievements stay">🧹 <span class="sx-fl">Clear</span></div>
            <div class="menu_button sx-send" id="sillyxray_send" role="button" tabindex="0" title="End this turn and send the report"><span class="sx-fl2">End &amp;&nbsp;</span>Send ➤</div>
        </div>
    </div>`);

    overlayEl = document.getElementById('sillyxray_overlay');

    $('#sillyxray_qautoorg').prop('checked', !!s.autoOrgasm).on('change', function () { s.autoOrgasm = this.checked; saveSettingsDebounced(); });
    $('#sillyxray_qarousal').val(s.arousalRate ?? 1).on('change', function () {
        s.arousalRate = Math.min(4, Math.max(0.2, Number(this.value) || 1)); this.value = s.arousalRate; saveSettingsDebounced();
    });

    $('#sillyxray_qautoaim').prop('checked', s.autoAim !== false).on('change', function () { s.autoAim = this.checked; saveSettingsDebounced(); });
    $('#sillyxray_qfirm').val(s.firmness ?? 0.7).on('change', function () {
        s.firmness = Math.min(lim('firmness').max, Math.max(lim('firmness').min, Number(this.value))); this.value = s.firmness; if (sceneCfg) sceneCfg.firmness = s.firmness; saveSettingsDebounced();
    });
    // Fun tab
    const sel = (id, key, rebuild) => $(id).val(s[key]).on('change', function () { s[key] = this.value; saveSettingsDebounced(); rebuild ? rebuildGame() : applyLook(); });
    sel('#sillyxray_cocktype', 'cockType', true); sel('#sillyxray_rcocktype', 'recvCockType', false);
    $('#sillyxray_rcocktype').on('change', () => updateOrgasmButtons());
    sel('#sillyxray_strapcolor', 'strapColor', false); sel('#sillyxray_cumcolor', 'cumColor', false); sel('#sillyxray_fillmode', 'fillMode', false);
    $('#sillyxray_fillcolor').val(s.fillColor || '#4a1830').on('input', function () { s.fillColor = this.value; saveSettingsDebounced(); applyLook(); });
    const chk = (id, key, after) => $(id).prop('checked', !!s[key]).on('change', function () { s[key] = this.checked; saveSettingsDebounced(); applyLook(); after?.(); });
    const piss = () => { $('#sillyxray_pee_giver, #sillyxray_pee_recv').toggle(!!settings().pissEnabled); };
    chk('#sillyxray_qpiss', 'pissEnabled', piss); piss();
    chk('#sillyxray_qwet', 'wetShine'); chk('#sillyxray_qglow', 'glowXray'); chk('#sillyxray_qhearts', 'heartsOn'); chk('#sillyxray_qshake', 'shake');
    chk('#sillyxray_qstomach', 'stomachView');
    chk('#sillyxray_qvisbg', 'visBackdrop', refreshScenery); chk('#sillyxray_qvisprops', 'visProps', refreshScenery); chk('#sillyxray_qviscards', 'visCards', refreshScenery);
    chk('#sillyxray_qfluidphys', 'fluidPhysics');
    chk('#sillyxray_qcumflation', 'cumflation', () => { for (const x of [sim, sim2]) x?.setOptions({ cumflation: !!settings().cumflation }); toastr.info(settings().cumflation ? 'Cumflation on: the belly and stomach swell as they fill' : 'Cumflation off: only the womb fills; the rest pours back out', BRAND); }); chk('#sillyxray_qautospank', 'autoSpank'); updatePregNote();
    $('#sillyxray_qtimespeed').val(s.timeSpeed || 1).on('change', function () { s.timeSpeed = Math.min(lim('timeSpeed').max, Math.max(lim('timeSpeed').min, Number(this.value) || 1)); this.value = s.timeSpeed; saveSettingsDebounced(); });
    $('#sillyxray_pee_giver').on('click', () => doPiss('giver')); $('#sillyxray_pee_recv').on('click', () => doPiss('receiver'));
    $('#sillyxray_surprise, #sillyxray_surprise2').on('click', surprise);
    // Output tab: custom instructions + OOC
    for (const [id, key] of [['#sillyxray_customgiver', 'customGiver'], ['#sillyxray_customreceiver', 'customReceiver'], ['#sillyxray_oocnote', 'oocNote']]) {
        $(id).val(s[key] || '').on('input', function () { s[key] = this.value; saveSettingsDebounced(); });
    }

    // Look tab
    const lookSet = (key, val) => { s[key] = val; saveSettingsDebounced(); };
    $('#sillyxray_ucher').prop('checked', !!s.customHer).on('change', function () { lookSet('customHer', this.checked ? $('#sillyxray_cher').val() : ''); applyLook(); });
    $('#sillyxray_cher').val(s.customHer || '#f7cdd2').on('input', function () { if ($('#sillyxray_ucher').prop('checked')) { lookSet('customHer', this.value); applyLook(); } });
    $('#sillyxray_uchim').prop('checked', !!s.customHim).on('change', function () { lookSet('customHim', this.checked ? $('#sillyxray_chim').val() : ''); applyLook(); });
    $('#sillyxray_chim').val(s.customHim || '#e0a77d').on('input', function () { if ($('#sillyxray_uchim').prop('checked')) { lookSet('customHim', this.value); applyLook(); } });
    $('#sillyxray_xtheme').val(s.xrayTheme || 'rose').on('change', function () { lookSet('xrayTheme', this.value); applyLook(); });
    $('#sillyxray_bgtheme').val(s.bgTheme || 'plum').on('change', function () { lookSet('bgTheme', this.value); applyLook(); });
    $('#sillyxray_lip').val(s.lipColor || '#e58b9b').on('input', function () { lookSet('lipColor', this.value); applyLook(); });
    const numLook = (id, key, dflt, rebuild) => $(id).val(s[key] ?? dflt).on('change', function () {
        s[key] = Math.min(Number(this.max), Math.max(Number(this.min), Number(this.value) || dflt)); this.value = s[key]; saveSettingsDebounced(); rebuild ? rebuildGame() : applyLook();
    });
    numLook('#sillyxray_qbreast', 'breastSize', 1, false);
    numLook('#sillyxray_qcumamt', 'cumAmount', 1, false);
    numLook('#sillyxray_qgirth', 'girth', 1, true);
    numLook('#sillyxray_qrgirth', 'recvGirth', 1, true);
    numLook('#sillyxray_qoil', 'oilShine', 1.4, false); $('#sillyxray_qoil').on('change', refreshScenery);
    $('#sillyxray_clean').on('click', () => { renderer?.clean?.(); });


    // ===== v3.8 controls =====
    const cockOpts = Object.entries(COCK_TYPES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    $('#sillyxray_cocktype, #sillyxray_rcocktype').html(cockOpts);
    function applyLimitAttrs() {
        const map = { sillyxray_qfirm: 'firmness', sillyxray_qtimespeed: 'timeSpeed', sillyxray_qrgirth: 'recvGirth', sillyxray_qgirth: 'girth', sillyxray_qbreast: 'breastSize', sillyxray_qcumamt: 'cumAmount',
            sxr_ph_bond: 'phalBond', sxr_ph_main: 'phalMainInches', sxr_ph_tlen: 'phalTendrilInches', sxr_lk_rate: 'leakRate', sxr_lk_thr: 'leakThreshold', sxr_lk_preamt: 'precumAmount',
            sxr_ld_size: 'loadSize', sxr_ld_visc: 'loadVisc', sxr_pl_grate: 'giverArousalRate' };
        for (const [id, key] of Object.entries(map)) { const el = document.getElementById(id), l = lim(key); if (el && l) { el.min = l.min; el.max = l.max; el.step = l.step; } }
    }
    function bindNum(id, key, after) {
        $('#' + id).val(settings()[key]).on('change', function () {
            const l = lim(key); let v = Number(this.value); if (!Number.isFinite(v)) v = settings()[key];
            v = Math.min(l.max, Math.max(l.min, v)); this.value = v; settings()[key] = v; saveSettingsDebounced(); after?.();
        });
    }
    function bindChk(id, key, after) { $('#' + id).prop('checked', !!settings()[key]).on('change', function () { settings()[key] = this.checked; saveSettingsDebounced(); after?.(); }); }
    function bindSel(id, key, after) { $('#' + id).val(settings()[key]).on('change', function () { settings()[key] = this.value; saveSettingsDebounced(); after?.(); }); }
    function phalReadout() {
        const s = settings(), sem = phalaeanSemen(s.phalBond, s.phalScent), d = describeSemen(sem);
        const txt = `x${sem.amount.toFixed(2)} amount, x${sem.viscosity.toFixed(2)} thickness, ${d.color}`;
        $('#sxr_ph_prev').text(txt); $('#sxr_ph_read').text(txt);
        $('#sxr_ph_scent').toggleClass('sxr-on', !!s.phalScent); $('#sxr_ph_sheath').toggleClass('sxr-on', !!(sceneCfg?.giverPhalaean ? s.phalSheathed : s.phalRSheathed));
        $('#sxr_ph_tend').text('🌿 Tendrils: ' + s.phalTendrilMode); $('#sxr_ph_wrig').text('🌀 Wriggle: ' + s.phalWriggleMode);
    }
    function syncFunUi() {
        const s = settings();
        $('#sxr_ph_bond').val(s.phalBond); $('#sxr_ph_scentc').prop('checked', !!s.phalScent); $('#sxr_ph_tmode').val(s.phalTendrilMode); $('#sxr_ph_wmode').val(s.phalWriggleMode);
        $('#sxr_ph_gsheath').prop('checked', !!s.phalSheathed); $('#sxr_ph_rsheath').prop('checked', !!s.phalRSheathed); $('#sxr_ph_rtend').prop('checked', !!s.phalRTendrils);
        $('#sxr_ph_main').val(s.phalMainInches); $('#sxr_ph_tlen').val(s.phalTendrilInches);
        $('#sxr_lk_show').prop('checked', s.leakShow !== false); $('#sxr_lk_strand').prop('checked', s.leakStrands !== false); $('#sxr_lk_pud').prop('checked', s.leakPuddles !== false); $('#sxr_lk_plug').prop('checked', !!s.leakPlug);
        $('#sxr_lk_rate').val(s.leakRate); $('#sxr_lk_thr').val(s.leakThreshold); $('#sxr_lk_pre').prop('checked', !!s.precumOn); $('#sxr_lk_preamt').val(s.precumAmount);
        $('#sxr_ld_size').val(s.loadSize); $('#sxr_ld_visc').val(s.loadVisc);
        $('#sxr_pl_spank').val(s.spankForce); $('#sxr_pl_gar').prop('checked', !!s.giverArousalOn); $('#sxr_pl_gauto').prop('checked', !!s.giverAutoOrgasm); $('#sxr_pl_grate').val(s.giverArousalRate);
        $('#sillyxray_plug').toggleClass('sxr-on', !!s.leakPlug);
        $('#sillyxray_cocktype').val(s.cockType); $('#sillyxray_rcocktype').val(s.recvCockType);
        // v4.9: presets change these too; keep their boxes in step
        $('#sillyxray_qcumamt').val(s.cumAmount ?? 1); $('#sillyxray_qautoorg').prop('checked', !!s.autoOrgasm);
        $('#sillyxray_qautospank').prop('checked', !!s.autoSpank); $('#sillyxray_qhearts').prop('checked', !!s.heartsOn); $('#sillyxray_qshake').prop('checked', !!s.shake);
        $('#sillyxray_qtimespeed').val(s.timeSpeed || 1); $('#sillyxray_qarousal').val(s.arousalRate ?? 1); $('#sxr_gm_edge').prop('checked', !!s.edging);
        uiHooks.loc?.();
        phalReadout();
    }
    function applyAll() { applyLimitAttrs(); syncFunUi(); applyLook(); }

    bindSel('sxr_pl_spank', 'spankForce');
    bindNum('sxr_ph_bond', 'phalBond', syncFunUi); bindChk('sxr_ph_scentc', 'phalScent', syncFunUi);
    bindSel('sxr_ph_tmode', 'phalTendrilMode', syncFunUi); bindSel('sxr_ph_wmode', 'phalWriggleMode', syncFunUi);
    bindChk('sxr_ph_gsheath', 'phalSheathed', syncFunUi); bindChk('sxr_ph_rsheath', 'phalRSheathed', syncFunUi); bindChk('sxr_ph_rtend', 'phalRTendrils', syncFunUi);
    bindNum('sxr_ph_main', 'phalMainInches', () => rebuildGame()); bindNum('sxr_ph_tlen', 'phalTendrilInches');
    bindChk('sxr_lk_show', 'leakShow', applyLook); bindChk('sxr_lk_strand', 'leakStrands', applyLook); bindChk('sxr_lk_pud', 'leakPuddles', applyLook); bindChk('sxr_lk_plug', 'leakPlug', () => { applyLook(); syncFunUi(); });
    bindNum('sxr_lk_rate', 'leakRate'); bindNum('sxr_lk_thr', 'leakThreshold'); bindChk('sxr_lk_pre', 'precumOn'); bindNum('sxr_lk_preamt', 'precumAmount');
    bindNum('sxr_ld_size', 'loadSize'); bindNum('sxr_ld_visc', 'loadVisc');
    bindChk('sxr_pl_gar', 'giverArousalOn'); bindChk('sxr_pl_gauto', 'giverAutoOrgasm'); bindNum('sxr_pl_grate', 'giverArousalRate');

    $('#sxr_ph_tend').on('click', () => { const m = ['auto', 'out', 'in']; setPhal('phalTendrilMode', m[(m.indexOf(settings().phalTendrilMode) + 1) % 3]); });
    $('#sxr_ph_wrig').on('click', () => { const m = ['auto', 'max', 'off']; setPhal('phalWriggleMode', m[(m.indexOf(settings().phalWriggleMode) + 1) % 3]); });
    $('#sxr_ph_sheath').on('click', () => { const k = sceneCfg?.giverPhalaean ? 'phalSheathed' : 'phalRSheathed'; setPhal(k, !settings()[k]); });
    $('#sxr_ph_scent').on('click', () => setPhal('phalScent', !settings().phalScent));
    [5, 55, 100].forEach((v, i) => $('#sxr_ph_m' + i).on('click', () => setPhal('phalBond', v)));
    $('#sillyxray_plug').on('click', () => { setPhal('leakPlug', !settings().leakPlug); applyLook(); toastr.info(settings().leakPlug ? 'Plugged: nothing leaks out' : 'Plug removed', BRAND); });
    $('#sillyxray_squeeze').on('click', () => {
        const out = sim?.squeeze?.(1) || 0;
        if (out > 0.005) { session.squeezes++; touchSession(); toastr.info('Squeeze: a gush of cum runs out', BRAND); }
        else toastr.info(settings().leakPlug ? 'The plug blocks it' : 'Nothing to push out yet', BRAND);
    });

    // ===== v4.1 Touch tab: quick actions for either side =====
    let qSide = s.quickSide === 'r' ? 'r' : 'g';
    let qCat = QUICK_CATS.some(c => c.id === s.quickCat) ? s.quickCat : 'all';
    let vCat = VOICE_LINES[s.voiceCat] ? s.voiceCat : 'sweet';
    const quickMap = side => (side === 'r' ? session.quickR : session.quick);
    const quickLog = [];   // newest last: { kind: 'q' | 'say', side, id }
    const lastLogIdx = (pred) => { for (let i = quickLog.length - 1; i >= 0; i--) if (pred(quickLog[i])) return i; return -1; };
    const anatFlags = (R) => ({
        recvHasCock: R.recvHasCock, recvHasPussy: R.recvHasPussy, recvHasBreasts: R.recvHasPussy,
        giverHasCock: R.giverHasCock, giverHasPussy: R.giverHasPussy, giverHasBreasts: R.giverHasPussy,
    });
    const mkChip = (cls, text) => $('<div role="button" tabindex="0"></div>').addClass(cls).text(text);

    function addQuick(side, id) {
        const a = QUICK_ACTIONS.find(x => x.id === id); if (!a) return;
        touchSession();                                   // first: starting a session resets the counters
        const m = quickMap(side); m[id] = (m[id] || 0) + 1;
        quickLog.push({ kind: 'q', side, id });
        comboHit(); buzz(12); fxBurst([a.icon], 3 + Math.min(5, combo.n));
        renderQuickInner(scene()); checkBadges();
    }
    function removeQuick(side, id) {
        const m = quickMap(side); if (!m[id]) return;
        m[id]--; if (m[id] <= 0) delete m[id];
        const i = lastLogIdx(e => e.kind === 'q' && e.side === side && e.id === id); if (i >= 0) quickLog.splice(i, 1);
        renderQuickInner(scene());
    }
    function addSaid(side, text) {
        touchSession();
        if (!session.said) session.said = [];
        if (session.said.length >= 12) { session.said.shift(); const i = quickLog.findIndex(e => e.kind === 'say'); if (i >= 0) quickLog.splice(i, 1); }
        session.said.push({ side, text });
        quickLog.push({ kind: 'say' });
        comboHit(); buzz(10); fxBurst(['💬'], 3);
        renderTray(); checkBadges();
    }
    function removeSaid(i) {
        if (!session.said?.[i]) return;
        session.said.splice(i, 1);
        const k = lastLogIdx(e => e.kind === 'say'); if (k >= 0) quickLog.splice(k, 1);
        renderTray();
    }
    function undoLast() {
        const e = quickLog[quickLog.length - 1]; if (!e) { toastr.info('Nothing to undo', BRAND); return; }
        if (e.kind === 'q') removeQuick(e.side, e.id); else removeSaid((session.said?.length || 1) - 1);
    }
    function renderTray() {
        const box = $('#sxr_tray').empty(), nm = sideNames(); let total = 0;
        for (const side of ['g', 'r']) for (const a of QUICK_ACTIONS) {
            const n = quickMap(side)?.[a.id]; if (!n) continue; total += n;
            const c = $('<div class="sx-tchip" role="button" tabindex="0" title="Tap to remove one"></div>').addClass(side === 'g' ? 'sx-g' : 'sx-r');
            $('<span class="sx-tchip-w"></span>').text(side === 'g' ? nm.g : nm.r).appendTo(c);
            $('<span></span>').text(`${a.icon} ${a.label}${n > 1 ? ` ×${n}` : ''}`).appendTo(c);
            $('<b aria-hidden="true">✕</b>').appendTo(c);
            c.on('click', () => removeQuick(side, a.id)).appendTo(box);
        }
        (session.said || []).forEach((v, i) => {
            total++;
            const c = $('<div class="sx-tchip" role="button" tabindex="0" title="Tap to remove"></div>').addClass(v.side === 'r' ? 'sx-r' : 'sx-g');
            $('<span class="sx-tchip-w"></span>').text(v.side === 'r' ? nm.r : nm.g).appendTo(c);
            $('<span></span>').text(`💬 “${v.text}”`).appendTo(c);
            $('<b aria-hidden="true">✕</b>').appendTo(c);
            c.on('click', () => removeSaid(i)).appendTo(box);
        });
        if (!total) { box.append('<div class="sx-empty">Nothing queued yet.</div>'); quickLog.length = 0; }
        $('#sxr_tray_n').text(total || '').toggleClass('on', !!total);
    }
    function bindQuickChip(chip, id) {
        let timer = null, fired = false;
        const clear = () => { clearTimeout(timer); timer = null; };
        chip.on('pointerdown', () => { fired = false; clear(); timer = setTimeout(() => { fired = true; removeQuick(qSide, id); buzz(10); }, 520); });
        chip.on('pointerup pointerleave pointercancel', clear);
        chip.on('click', ev => { if (fired) { fired = false; ev.preventDefault(); return; } addQuick(qSide, id); });
        chip.on('contextmenu', ev => { ev.preventDefault(); clear(); fired = true; removeQuick(qSide, id); });
    }
    function renderQuickInner(R = scene()) {
        const anat = anatFlags(R), nm = sideNames(), tok = quickTokens();
        $('#sxr_who_g').text(nm.g); $('#sxr_who_r').text(nm.r);
        $('#sxr_who .sx-seg-b').each(function () { const on = this.dataset.who === qSide; $(this).toggleClass('on', on).attr('aria-checked', String(on)); });
        const cats = $('#sxr_cats').empty();
        for (const c of QUICK_CATS) mkChip('sx-chip' + (qCat === c.id ? ' on' : ''), `${c.icon} ${c.label}`)
            .on('click', () => { qCat = c.id; settings().quickCat = c.id; saveSettingsDebounced(); renderQuickInner(scene()); }).appendTo(cats);
        const box = $('#sxr_quick').empty().attr('data-side', qSide);
        const mine = quickMap(qSide) || {}, theirs = quickMap(qSide === 'g' ? 'r' : 'g') || {};
        let shown = 0;
        for (const a of QUICK_ACTIONS) {
            if (qCat !== 'all' && a.cat !== qCat) continue;
            if (!quickActionVisible(a, anat, qSide)) continue;
            shown++;
            const n = mine[a.id] || 0, o = theirs[a.id] || 0;
            const chip = $('<div class="sx-q" role="button" tabindex="0"></div>').toggleClass('has', n > 0)
                .attr('title', `${a.label}: ${quickActionText(a, tok, nm.r, qSide, nm.g)}${o ? ` (the other side did this ×${o})` : ''}`);
            $('<span class="sx-q-i"></span>').text(a.icon).appendTo(chip);
            $('<span class="sx-q-l"></span>').text(a.label).appendTo(chip);
            if (n) $('<i class="sx-q-n"></i>').text(n).appendTo(chip);
            bindQuickChip(chip, a.id); chip.appendTo(box);
        }
        if (!shown) box.append('<div class="sx-empty">Nothing in this group fits the current bodies.</div>');
        renderVoice(); renderTray();
    }
    function renderVoice() {
        const nm = sideNames();
        const cats = $('#sxr_voice_cats').empty();
        for (const [k, v] of Object.entries(VOICE_LINES)) mkChip('sx-chip' + (vCat === k ? ' on' : ''), `${v.icon} ${v.label}`)
            .on('click', () => { vCat = k; settings().voiceCat = k; saveSettingsDebounced(); renderVoice(); }).appendTo(cats);
        const box = $('#sxr_voice').empty();
        $('<div class="sx-hint"></div>').text(`Spoken by ${qSide === 'r' ? nm.r : nm.g}. Switch the side in the bar above.`).appendTo(box);
        for (const line of (VOICE_LINES[vCat]?.lines || [])) mkChip('sx-line ' + (qSide === 'r' ? 'sx-r' : 'sx-g'), `“${line}”`).on('click', () => addSaid(qSide, line)).appendTo(box);
    }
    function renderTones() {
        const box = $('#sxr_tones').empty();
        for (const t of TONES) mkChip('sx-chip' + (settings().tone === t.id ? ' on' : ''), `${t.icon} ${t.label}`).on('click', () => {
            const st = settings(); st.tone = st.tone === t.id ? '' : t.id; saveSettingsDebounced(); touchSession();
            if (st.tone) fxBurst([t.icon], 4);
            renderTones();
        }).appendTo(box);
    }
    function renderBadges() {
        const have = settings().badges || {}, box = $('#sxr_badges').empty();
        for (const b of BADGES) {
            const t = $('<div class="sx-badge-tile"></div>').toggleClass('got', !!have[b.id]).attr('title', b.desc);
            $('<span class="sx-bt-i"></span>').text(have[b.id] ? b.icon : '🔒').appendTo(t);
            $('<span class="sx-bt-l"></span>').text(b.label).appendTo(t);
            $('<span class="sx-bt-d"></span>').text(b.desc).appendTo(t);
            t.appendTo(box);
        }
    }
    $('#sxr_who .sx-seg-b').on('click', function () {
        qSide = this.dataset.who === 'r' ? 'r' : 'g'; settings().quickSide = qSide; saveSettingsDebounced(); renderQuickInner(scene());
    });
    $('#sxr_q_undo').on('click', undoLast);
    $('#sxr_q_clear').on('click', () => { session.quick = {}; session.quickR = {}; session.said = []; quickLog.length = 0; renderQuickInner(scene()); });
    $('#sxr_q_rand').on('click', () => {
        const R = scene(), anat = anatFlags(R), side = Math.random() < 0.5 ? 'g' : 'r';
        const pool = QUICK_ACTIONS.filter(a => quickActionVisible(a, anat, side)); if (!pool.length) return;
        const a = pool[Math.floor(Math.random() * pool.length)], nm = sideNames();
        addQuick(side, a.id); toastr.info(`${side === 'g' ? nm.g : nm.r}: ${a.icon} ${a.label}`, 'Random touch');
    });
    setInterval(() => { try { renderEffects(); } catch (e) { /* ignore */ } }, 700);   // chips follow every setting, whichever tab changed it
    uiHooks.quick = renderQuickInner; uiHooks.sync = syncFunUi; uiHooks.badges = renderBadges;
    renderTones(); renderBadges();
    // ---- games & props ----
    function applyAmbience() { refreshScenery(); const g = AMBIENCE[settings().ambience]?.glow || enchantGlow(settings().enchOn || []); $('#sillyxray_canvas_wrap').css('box-shadow', g ? `inset 0 0 46px ${g}` : ''); }
    // v4.9: one location picker. It used to be two (Fun "Setting" and Spice "Setting") that both went into the report.
    { const AMB_ONLY = ['candle', 'rain', 'neon'];
      const opts = ['<option value="">No location</option>']
          .concat(AMB_ONLY.map(k => `<option value="amb:${k}">${AMBIENCE[k].label}</option>`))
          .concat(Object.keys(PLACES).map(k => `<option value="place:${k}">${PLACE_LABELS[k]}</option>`));
      const cur = () => { const st = settings(), p = normalizeSpice(st.spice).place; return p ? `place:${p}` : (st.ambience && st.ambience !== 'none' ? `amb:${st.ambience}` : ''); };
      $('#sxr_loc').html(opts.join('')).val(cur()).on('change', function () {
          const st = settings(), [kind, key] = String(this.value).split(':');
          st.ambience = kind === 'amb' ? key : 'none';
          st.spice = { ...normalizeSpice(st.spice), place: kind === 'place' ? key : '' };
          saveSettingsDebounced(); applyAmbience(); touchSession();
      });
      uiHooks.loc = () => $('#sxr_loc').val(cur()); }
    applyAmbience();
    bindChk('sxr_gm_edge', 'edging'); bindChk('sxr_gm_spot', 'sweetSpotOn'); bindChk('sxr_gm_sync', 'syncOn');
    $('#sxr_gm_release').on('click', () => { arousal = 0.08; refractory = 7; doOrgasm('receiver'); });
    $('#sxr_gm_spotmove').on('click', () => { games.spot = 0.3 + Math.random() * 0.55; toastr.info('The sweet spot moved somewhere new', BRAND); });
    function renderProps() {
        const box = $('#sxr_gm_props').empty(), on = settings().propsOn || [];
        for (const p of PROPS) $('<div class="menu_button sxr-chip"></div>').text(`${p.icon} ${p.label}`).toggleClass('sxr-on', on.includes(p.id)).on('click', () => {
            const cur = settings().propsOn || []; settings().propsOn = cur.includes(p.id) ? cur.filter(x => x !== p.id) : [...cur, p.id]; saveSettingsDebounced(); touchSession(); renderProps();
        }).appendTo(box);
    }
    renderProps();
    function renderEnch() {
        const box = $('#sxr_gm_ench').empty(), on = settings().enchOn || [];
        for (const e of ENCHANTS) $('<div class="menu_button sxr-chip"></div>').text(`${e.icon} ${e.label}`).toggleClass('sxr-on', on.includes(e.id)).on('click', () => {
            const cur = settings().enchOn || []; settings().enchOn = cur.includes(e.id) ? cur.filter(x => x !== e.id) : [...cur, e.id]; saveSettingsDebounced(); touchSession(); renderEnch(); applyAmbience();
        }).appendTo(box);
    }
    renderEnch();
    const raceOpts = Object.entries(RACES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    $('#sxr_gm_grace, #sxr_gm_rrace').html(raceOpts);
    bindSel('sxr_gm_grace', 'giverRace', () => touchSession()); bindSel('sxr_gm_rrace', 'recvRace', () => touchSession());
    const PRESETS = {
        slow: { timeSpeed: 0.8, arousalRate: 0.8, giverArousalRate: 0.8, spankForce: 'soft', autoSpank: false, heartsOn: true },
        rough: { spankForce: 'hard', autoSpank: true, arousalRate: 1.6, giverArousalRate: 1.6, shake: true, timeSpeed: 1.3 },
        phal: { cockType: 'phalaean', phalBond: 100, phalScent: true, phalTendrilMode: 'auto', phalWriggleMode: 'auto', phalSheathed: false, heartsOn: true },
        breed: { loadSize: 2, loadVisc: 1.5, cumAmount: 1.5, leakPlug: true, autoOrgasm: true, giverAutoOrgasm: true },
    };
    $('#sxr_presets [data-preset]').on('click', function () {
        Object.assign(settings(), PRESETS[this.dataset.preset]); saveSettingsDebounced(); applyAll(); rebuildGame();
        toastr.success('Preset applied', BRAND);
    });
    setInterval(() => {
        if (!$('#sxr_stats').is(':visible')) return;
        const c = sim?.state?.cum; if (!c) return;
        const s = settings(), sem = phalaeanSemen(s.phalBond, s.phalScent);
        $('#sxr_stats').html(['Cum inside: ' + c.vag.toFixed(2) + ' loads (womb ' + c.womb.toFixed(2) + ')', 'Leaked so far: ' + c.leaked.toFixed(2) + ' loads, flow ' + (c.flow || 0).toFixed(3) + '/s',
            'Giver arousal: ' + Math.round(Math.min(1, gAr) * 100) + '%', 'Spanks this report: ' + session.spanks + ' (' + session.hardSpanks + ' hard)', 'Loads this report: ' + session.loads.length,
            'Phalaean now: x' + sem.amount.toFixed(2) + ' amount, x' + sem.viscosity.toFixed(2) + ' thickness, ' + sem.tier].map(x => '<div class="sxr-stat">' + x + '</div>').join(''));
    }, 500);
    applyAll();

    // Dock: tabs, collapse, theme, compact mode
    // v6.0: themes restyle buttons, tabs and inputs (data-btn), not only colours; seasonal ones add a decoration layer
    let lastDeco = '';
    function applyUiTheme() {
        const st = settings();
        if (st.uiTheme !== AUTO_SEASON && !THEMES[st.uiTheme]) st.uiTheme = DEFAULT_THEME;
        const id = resolveTheme(st.uiTheme), T = THEMES[id];
        const pnl = $('#sillyxray_panel');
        pnl.attr('data-theme', id).attr('data-btn', T.btn).toggleClass('sx-rainbow', !!T.rainbow)
            .toggleClass('sx-compact', !!st.uiCompact).toggleClass('sx-collapsed', !!st.dockCollapsed).toggleClass('sx-lite', !!PERF.lite);
        const el = pnl[0]; if (el) for (const [k, v] of Object.entries(T.vars)) el.style.setProperty(k, v);
        $('#sxr_ui_theme').val(st.uiTheme);
        $('#sxr_focus_btn').attr('aria-pressed', String(!!st.dockCollapsed));
        renderDeco(T.deco && st.uiDeco !== false ? T.deco : '');
        if (extras?.trackStat && !st.themesSeen?.includes(id)) { st.themesSeen = [...(st.themesSeen || []), id]; extras.trackStat('themesTried', id, true); if (T.season) extras.trackStat('seasonsTried', id, true); }
    }
    function renderDeco(kind) {
        const key = `${kind}|${PERF.lite}`;
        if (key === lastDeco) return; lastDeco = key;
        const wrap = document.getElementById('sillyxray_canvas_wrap'); if (!wrap) return;
        wrap.querySelector('#sxr_deco')?.remove();
        if (!kind || !DECO[kind]) return;
        const box = document.createElement('div'); box.id = 'sxr_deco'; box.setAttribute('aria-hidden', 'true'); box.dataset.kind = kind;
        for (const p of decoParticles(kind, PERF.lite ? Math.ceil(DECO[kind].n / 2) : undefined)) {
            const sp = document.createElement('span'); sp.className = `sxd sxd-${p.anim}`; sp.textContent = p.g;
            sp.style.cssText = `left:${p.x}%;font-size:${p.size}px;animation-delay:${p.delay}s;animation-duration:${p.dur}s`;
            box.appendChild(sp);
        }
        wrap.appendChild(box);
    }
    function setDockPane(name, toggleCollapse) {
        const st = settings(), cur = $('#sxr_tabs .sxr-tab-on').attr('data-pane');
        void cur; void toggleCollapse;   // v1.0.1: tapping a tab (even the open one) never hides the controls; only ⛶ / the Controls pill do
        st.dockCollapsed = false; st.dockPane = name; saveSettingsDebounced(); applyUiTheme();
        $('#sxr_tabs .sxr-tab').each(function () { const on = this.dataset.pane === name; $(this).toggleClass('sxr-tab-on', on).attr('aria-selected', String(on)); });
        $('#sxr_dock_body .sxr-pane').each(function () { this.style.display = this.dataset.pane === name ? 'block' : 'none'; });
        $('#sxr_dock_body').scrollTop(0);
        if (name === 'touch') renderQuickInner(scene());
    }
    { const o = themeOptions(); $('#sxr_ui_theme').html(`<optgroup label="Themes">${o.base.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</optgroup><optgroup label="Seasonal">${o.seasonal.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</optgroup>`); }
    bindSel('sxr_ui_theme', 'uiTheme', applyUiTheme);
    bindChk('sxr_ui_deco', 'uiDeco', applyUiTheme);
    bindChk('sxr_ui_fx', 'uiFx'); bindChk('sxr_ui_hap', 'haptics'); bindChk('sxr_ui_compact', 'uiCompact', applyUiTheme);
    function applyPerf() {
        const st = settings(), mob = looksMobile(); setPerf(st.perfMode || 'auto', mob);
        $('#sxr_perf_note').text(`${PERF.lite ? 'Light mode on' : 'Full quality'}${st.perfMode === 'auto' ? (mob ? ' (phone detected)' : ' (computer detected)') : ''}: ${PERF.fps ? PERF.fps + ' fps cap, ' : ''}sharpness ×${PERF.dpr}, ${Math.round(PERF.cap * 100)}% particles.`);
        renderer?.resize?.(); applyUiTheme();
    }
    bindSel('sxr_perf', 'perfMode', applyPerf); applyPerf();
    bindSel('sxr_replen', 'reportLength');
    $('#sxr_theme_btn').on('click', () => {
        const st = settings(), ks = [...Object.keys(THEMES).filter(k => !THEMES[k].season), AUTO_SEASON];
        st.uiTheme = ks[(ks.indexOf(st.uiTheme) + 1) % ks.length]; saveSettingsDebounced(); applyUiTheme();
        toastr.info(st.uiTheme === AUTO_SEASON ? `Match the season: ${THEMES[resolveTheme(AUTO_SEASON)].name}` : THEMES[st.uiTheme].name, 'Theme');
    });
    $('#sxr_focus_btn').on('click', () => { const st = settings(); st.dockCollapsed = !st.dockCollapsed; saveSettingsDebounced(); applyUiTheme(); });
    $('#sxr_show_dock').on('click pointerdown', ev => { ev.stopPropagation(); ev.preventDefault(); const st = settings(); st.dockCollapsed = false; saveSettingsDebounced(); applyUiTheme(); });
    // MDRG overhaul: X-ray toggle — switches between outer body view and X-ray innards
    $('#sxr_xray_toggle').on('click', () => {
        const st = settings();
        st.xrayOn = !st.xrayOn;
        if (sceneCfg) sceneCfg.xrayOn = st.xrayOn;
        saveSettingsDebounced();
        $('#sxr_xray_toggle').toggleClass('sx-toggle-on', st.xrayOn).attr('aria-pressed', String(st.xrayOn));
        toastr.info(st.xrayOn ? 'X-ray ON — innards visible' : 'X-ray OFF — outer body only', BRAND);
    });
    // MDRG overhaul: tongue mode toggle — swaps hand interactions to tongue
    // v5.1: hand / tongue touches are opt-in; the 👅 button only shows when they are on
    $('#sxr_touchhands').prop('checked', s.touchHands === true).on('change', function () { s.touchHands = this.checked; saveSettingsDebounced(); $('#sxr_tongue_toggle').toggle(this.checked); rebuildGame(); });
    $('#sxr_tongue_toggle').toggle(s.touchHands === true);
    $('#sxr_tongue_toggle').on('click', () => {
        const st = settings();
        st.tongueMode = !st.tongueMode;
        if (touchSys) touchSys.toggleMode();
        saveSettingsDebounced();
        $('#sxr_tongue_toggle').toggleClass('sx-toggle-on', st.tongueMode).attr('aria-pressed', String(st.tongueMode));
        toastr.info(st.tongueMode ? 'Tongue mode ON 👅' : 'Hand mode ON ✋', BRAND);
    });
    // Set initial toggle states
    { const st = settings();
      $('#sxr_xray_toggle').toggleClass('sx-toggle-on', !!st.xrayOn).attr('aria-pressed', String(!!st.xrayOn));
      $('#sxr_tongue_toggle').toggleClass('sx-toggle-on', !!st.tongueMode).attr('aria-pressed', String(!!st.tongueMode));
    }
    $('#sxr_tabs').on('click', '.sxr-tab[data-pane]', function () { setDockPane(this.dataset.pane, true); });   // delegated: layout.js rebuilds the tabs
    $('#sillyxray_panel').on('keydown', '[role="button"], [role="tab"], [role="radio"]', function (ev) {
        if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === this) { ev.preventDefault(); this.click(); }
    });
    try {
        extras = mountExtras({
            $, settings, save: saveSettingsDebounced, toast: toastr, scene, names: () => effectiveNames(settings()),
            touch: touchSession, applySeat, stopAll: stopEverything, preview: previewText, deliver: () => deliverSummary({ manual: true }),
            setDockPane, panelOpen: () => panelOpen, viewLabel: v => POSITIONS[v]?.label || v,
            defaults: defaultSettings, flush: flushSettings, applyLook, resetBody: resetBodyTap,
            setView: v => { s.view = v; $('#sillyxray_pos').val(v).trigger('change'); },
        });
        console.log(`[Bogos X-Ray] ${VERSION} loaded (group, spice, poses)`);
    } catch (err) {
        extras = null;
        console.error('[Bogos X-Ray] the v4.2 layer failed to start; the rest of the extension still works.', err);
        toastr.error(`The ${VERSION} extras failed to start: ${err?.message || err}. See the browser console.`, BRAND);
    }
    applyUiTheme();
    { const st = settings(), want = migratePane(st.dockPane); st.dockCollapsed = false; setDockPane(want, false); applyUiTheme(); renderQuickInner(scene()); }

    // Launcher: Lumiverse input-bar action (floating button fallback)
    cleanups.push(addLauncher(togglePanel));

    // -----------------------------------------------------------------------
    // Panel wiring
    // -----------------------------------------------------------------------
    $('#sillyxray_pos').val(s.view).on('change', function () {
        s.view = this.value;
        $('#sillyxray_view').val(s.view);
        saveSettingsDebounced(); rebuildGame(); updateOrgasmButtons();
    });
    $('#sillyxray_pos').on('pointerdown', ev => ev.stopPropagation());
    $('#sillyxray_close').on('click', togglePanel);
    $('#sillyxray_send').on('click', () => deliverSummary({ manual: true }));
    $('#sillyxray_clear').on('click', resetBodyTap);
    $('#sxr_undo').on('click', () => rewindScene());

    // Identity — Giver name
    $('#sillyxray_qgiver').val(s.giverName).on('input change', function () { setName('g', this.value, '#sillyxray_qgiver'); });
    // Identity — Receiver name
    $('#sillyxray_qreceiver').val(s.receiverName).on('input change', function () { setName('r', this.value, '#sillyxray_qreceiver'); });

    // Gender dropdowns
    function applyGiverGender(val) {
        s.giverGender = val;
        s.femaleGiver = (val === GENDER.FEMALE || val === GENDER.FUTA);
        // boyMode in sim is about receiver anatomy
        saveSettingsDebounced();
        syncGenderUi(s);
        rebuildGame();
    }
    function applyReceiverGender(val) {
        s.receiverGender = val;
        s.boyMode = (val === GENDER.MALE);
        s.receiverGirl = (val !== GENDER.MALE);
        saveSettingsDebounced();
        syncGenderUi(s);
        rebuildGame();
    }

    // v4.2: seat a roster person as the active giver ('g') or receiver ('r')
    function applySeat(side, seat) {
        if (side === 'g') {
            s.giverName = seat.name; s.giverPronouns = seat.pron;
            $('#sillyxray_qgiver, #sillyxray_giver').val(seat.name); $('#sillyxray_giverpron').val(seat.pron);
            applyGiverGender(seat.gender);
        } else {
            s.receiverName = seat.name; s.takerPronouns = seat.pron;
            $('#sillyxray_qreceiver, #sillyxray_receiver').val(seat.name); $('#sillyxray_takerpron').val(seat.pron);
            applyReceiverGender(seat.gender);
        }
        saveSettingsDebounced();
        refreshNames();
    }
    $('#sillyxray_qgivergender').val(s.giverGender).on('change', function () { applyGiverGender(this.value); });
    $('#sillyxray_qrecvgender').val(s.receiverGender).on('change', function () { applyReceiverGender(this.value); });

    // Play as receiver
    function setPlayAsReceiver(v) {
        s.playAsReceiver = !!v;
        $('#sillyxray_qasreceiver').prop('checked', s.playAsReceiver);
        $('#sillyxray_asreceiver').prop('checked', s.playAsReceiver);
        $('#sillyxray_qgiver, #sillyxray_qreceiver, #sillyxray_giver, #sillyxray_receiver').prop('disabled', false);
        saveSettingsDebounced();
        refreshNames();
        if (liveMode) setLivePrompt(true);
    }
    $('#sillyxray_qasreceiver').prop('checked', s.playAsReceiver).on('change', function () { setPlayAsReceiver(this.checked); });

    // Virgin
    $('#sillyxray_qvirgin').prop('checked', s.virginMode).on('change', function () {
        s.virginMode = this.checked;
        $('#sillyxray_virgin').prop('checked', s.virginMode);
        sim?.setVirgin(s.virginMode); saveSettingsDebounced();
    });

    // finger / tongue length, receiver cock size
    const bindLen = (id, key, dflt, rebuild = true) => $(id).val(s[key] ?? dflt).on('change', function () {
        s[key] = Math.min(Number(this.max), Math.max(Number(this.min), Number(this.value) || dflt));
        this.value = s[key]; saveSettingsDebounced(); if (rebuild) rebuildGame();
    });
    bindLen('#sillyxray_qfinger', 'fingerInches', 2.8);
    bindLen('#sillyxray_qtongue', 'tongueInches', 2.2);
    bindLen('#sillyxray_qrcock', 'boyPenisInches', 6);

    // Womb penetration
    $('#sillyxray_qcervixpen').prop('checked', s.cervixPenetration !== false).on('change', function () {
        s.cervixPenetration = this.checked;
        $('#sillyxray_cervixpen').prop('checked', s.cervixPenetration);
        saveSettingsDebounced(); rebuildGame();
    });

    // Size
    $('#sillyxray_qsize').val(s.penisInches).on('change', function () {
        const L = lim('penisInches');
        s.penisInches = Math.min(L.max, Math.max(L.min, Number(this.value) || 10));
        this.value = s.penisInches; saveSettingsDebounced(); rebuildGame();
    });

    // Tight
    $('#sillyxray_qtight').val(s.tightness).on('change', function () {
        const L = lim('tightness');
        s.tightness = Math.min(L.max, Math.max(L.min, Number(this.value) || 1));
        this.value = s.tightness;
        $('#sillyxray_tightness').val(s.tightness);
        sim?.setOptions({ tightness: s.tightness }); saveSettingsDebounced();
    });

    // Len
    $('#sillyxray_qlen').val(s.canalLength).on('change', function () {
        const L = lim('canalLength');
        s.canalLength = Math.min(L.max, Math.max(L.min, Number(this.value) || 1));
        this.value = s.canalLength; saveSettingsDebounced(); rebuildGame();
    });

    // Womb fill
    $('#sillyxray_qwomb').val(0).on('change', function () {
        if (!sim) return;
        const capPct = settings().wombCapacity * 100;
        const pct = Math.min(capPct, Math.max(0, Number(this.value) || 0));
        this.value = Math.round(pct);
        sim.state.cum.womb = pct / 100;
        if (pct > 0 && sim.state.cum.wombCount === 0) sim.state.cum.wombCount = Math.max(1, Math.round(pct / 75));
        if (pct === 0) sim.state.cum.wombCount = 0;
    });

    // Skin
    $('#sillyxray_qher').val(s.skinHer).on('change', function () {
        s.skinHer = this.value; applyLook(); saveSettingsDebounced();
    });
    $('#sillyxray_qhim').val(s.skinHim).on('change', function () {
        s.skinHim = this.value; applyLook(); saveSettingsDebounced();
    });

    // Footer buttons
    $('#sillyxray_recBtn').on('click', toggleRecord);
    $('#sillyxray_liveBtn').on('click', toggleLive);
    $('#sillyxray_qdevice').on('change', function () {
        s.device = this.value; saveSettingsDebounced(); rebuildGame(); updateOrgasmButtons();
    });
    // v5.0: the canvas hole button. With both holes kept ready it just moves over; otherwise it switches the entry.
    $('#sxr_hole_btn').on('click', () => {
        const R = sceneCfg || scene(); if (!R.recvHasPussy) return;
        const want = R.entry === 'anal' ? 'vaginal' : 'anal';
        if (sim2 && swapHole()) { saveSettingsDebounced(); } else { s.entry = want; saveSettingsDebounced(); rebuildGame(); }
        $('#sillyxray_qentry').val(want); updateOrgasmButtons(); updateOverlay(); buzz(15);
    });
    $('#sillyxray_qentry').on('change', function () {
        const want = this.value === 'anal' ? 'anal' : this.value === 'vaginal' ? 'vag' : '';
        if (want && sim2 && sceneCfg && sceneCfg.entry !== want && swapHole()) { saveSettingsDebounced(); return; }   // both holes: just move over, nothing is rebuilt
        if (this.value === 'vaginal' || this.value === 'anal') { s.entry = this.value; saveSettingsDebounced(); }
        rebuildGame(); updateOrgasmButtons();
    });
    
    $('#sillyxray_cum_giver').on('click', () => doOrgasm('giver'));
    $('#sillyxray_cum_recv').on('click', () => doOrgasm('receiver'));
    $('#sillyxray_cum_both').on('click', () => doOrgasm('both'));

    $('#sillyxray_break').on('click', function () {
        if (!sim) return;
        const rg = settings().receiverGender;
        if (rg === GENDER.MALE) return;
        const st = sim.state;
        if (wombSealed()) { toastr.info('The cervix is sealed while pregnant', BRAND); return; }
        if (!st.hymen.present && st.pierce && st.wombBroken) { toastr.info('Nothing left to break', BRAND); return; }
        touchSession(); sim.armBreak(); $(this).addClass('sillyxray-rec-on');
        toastr.warning(st.hymen.present ? 'Armed — next stroke tears hymen' : st.pierce ? 'Armed — womb depths will yield' : 'Armed — cervix will break', BRAND);
    });

    $('#sillyxray_womb').on('click', () => {
        if (!sim || settings().receiverGender === GENDER.MALE) return;
        if (wombSealed()) { toastr.info('The cervix is sealed while pregnant', BRAND); return; }
        touchSession(); sim.slamToWomb();
    });

    // Auto loop
    $('#sillyxray_autoloop').on('click', () => { if (sim) setAutoLoop(!autoLoop); });
    $('#sillyxray_autoin').on('click', autoDeeper);
    $('#sillyxray_autoout').on('click', autoShallower);
    $('#sillyxray_qpace').val(s.autoPace).on('change', function () {
        const L = lim('autoPace');
        s.autoPace = Math.min(L.max, Math.max(L.min, Number(this.value) || 0.7));
        this.value = s.autoPace; saveSettingsDebounced();
    });
    updateAutoUi();

    // Panel dragging
    (() => {
        const panel = document.getElementById('sillyxray_panel');
        const header = document.getElementById('sillyxray_header');
        let sx = 0, sy = 0, px = 0, py = 0, moving = false;
        header.addEventListener('pointerdown', ev => {
            if (ev.target.closest('.sillyxray-header-btn, select, input')) return;
            moving = true; header.setPointerCapture(ev.pointerId);
            sx = ev.clientX; sy = ev.clientY;
            const r = panel.getBoundingClientRect();
            px = r.left; py = r.top;
        });
        header.addEventListener('pointermove', ev => {
            if (!moving) return;
            panel.style.left = `${px + ev.clientX - sx}px`;
            panel.style.top = `${py + ev.clientY - sy}px`;
            panel.style.right = 'auto'; panel.style.bottom = 'auto';
        });
        header.addEventListener('pointerup', () => { moving = false; });
    })();

    // -----------------------------------------------------------------------
    // Settings drawer
    // -----------------------------------------------------------------------
    function buildLimitsSection() {
        const labels = {
            penisInches: 'Penis size (in)', boyPenisInches: 'Alt penis size (in)',
            maxDepthPct: 'Max depth (%)', tightness: 'Tightness (×)',
            canalTightness: 'Canal tightness (×)', canalLength: 'Canal length (×)',
            wombCapacity: 'Womb capacity (%)', wallDamping: 'Wall damping',
            jiggleScale: 'Body jiggle', shaftDamping: 'Shaft damping',
            autoPace: 'Auto pace (s)', idleEndSec: 'Idle timeout (s)', liveTurnSec: 'Live turn (s)',
            phalBond: 'Phalaean bond', phalMainInches: 'Phalaean cock (in)', phalTendrilInches: 'Tendril length (in)',
            leakRate: 'Leak speed (×)', leakThreshold: 'Leak threshold (loads)', precumAmount: 'Precum amount (×)',
            loadSize: 'Load size (×)', loadVisc: 'Thickness (×)', giverArousalRate: 'Giver arousal speed (×)', arousalRate: 'Receiver arousal speed (×)',
            breastSize: 'Breast size (×)', cumAmount: 'Splash size (×)', girth: 'Giver girth (×)', recvGirth: 'Receiver girth (×)',
            firmness: 'Cock firmness', timeSpeed: 'Time speed (×)',
        };
        return Object.entries(DEFAULT_LIMITS).map(([key, def]) => {
            const cur = s.limits?.[key] || {};
            return `<div class="sillyxray-limrow">
                <span class="sillyxray-limkey">${labels[key] || key}</span>
                <label>Min<input class="sillyxray-limval text_pole" type="number" data-key="${key}" data-bound="min" value="${cur.min ?? def.min}" step="${def.step}"></label>
                <label>Max<input class="sillyxray-limval text_pole" type="number" data-key="${key}" data-bound="max" value="${cur.max ?? def.max}" step="${def.step}"></label>
            </div>`;
        }).join('');
    }

    $('#extensions_settings2').append(`
    <div class="silly-xray-settings">
        <div class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header">
                <b>${BRAND} ${VERSION}</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content">
                <p class="sillyxray-hint">Open the scene from the <b>Bogos X-Ray</b> button in the message bar. Characters, bodies, mood and looks are set in the panel itself; this drawer holds how the report reaches the chat, the prompts, and the advanced limits.</p>

                <h4 class="sxr-dh">📨 Sending</h4>
                <label>Delivery mode</label>
                <div class="sxr-row2">
                    <div class="sxr-col"><label>Your name (for {{user}})</label><input id="sxr_lv_user" class="text_pole" type="text" placeholder="e.g. Shivam"></div>
                    <div class="sxr-col"><label>Character name (for {{char}})</label><input id="sxr_lv_char" class="text_pole" type="text" placeholder="auto if Lumiverse shares it"></div>
                </div>
                <select id="sillyxray_mode" class="text_pole">
                    <option value="inject">Invisible injection</option>
                    <option value="auto">Auto-send &amp; generate</option>
                    <option value="append">Append to message box</option>
                </select>
                <div class="sxr-row2">
                    <div class="sxr-col"><label>Injection depth</label><input id="sillyxray_depth" class="text_pole" type="number" min="0" max="20" step="1"></div>
                    <div class="sxr-col"><label class="checkbox_label"><input id="sillyxray_autoidle" type="checkbox"> Auto-send after idle (s)</label><input id="sillyxray_idle" class="text_pole" type="number" min="1" max="300" step="1"></div>
                </div>
                <div class="sxr-row2">
                    <div class="sxr-col"><label>Live mode: seconds per turn</label><input id="sillyxray_liveturn" class="text_pole" type="number" min="5" max="600" step="5"></div>
                    <div class="sxr-col"><label>Speech display</label>
                        <select id="sillyxray_bubbleplace" class="text_pole">
                            <option value="below">Chat strip below</option>
                            <option value="overlay">Bubbles over scene</option>
                        </select></div>
                </div>

                <h4 class="sxr-dh">✍️ Prompts</h4>
                <label>Live mode system prompt</label>
                <textarea id="sillyxray_liveprompt" class="text_pole" rows="4"></textarea>
                <label>Action summary preamble</label>
                <textarea id="sillyxray_preamble" class="text_pole" rows="4"></textarea>
                <label>Narration guide</label>
                <textarea id="sillyxray_styleguide" class="text_pole" rows="3"></textarea>

                <!-- v4.9: these controls are created here (their wiring lives below) and moved into the panel by layout.js -->
                <div id="sxr_adopt" hidden>
                    <select id="sillyxray_giverpron">${pronOptions}</select>
                    <select id="sillyxray_takerpron">${pronOptions}</select>
                    <input id="sillyxray_automode" type="checkbox">
                    <input id="sillyxray_blood" type="checkbox">
                    <input id="sillyxray_wombcap" type="number" min="100" max="2000" step="50">
                    <input id="sillyxray_jelly" type="range" min="1" max="20" step="1">
                    <input id="sillyxray_jiggle" type="range" min="0" max="5" step="0.1">
                </div>

                <h4 class="sxr-dh">📏 Slider limits</h4>
                <p class="sillyxray-hint">Override min / max for each control in the panel.</p>
                <div id="sillyxray_limits">${buildLimitsSection()}</div>

                <h4 class="sxr-dh">🧩 Phrase pack &amp; reset</h4>
                <label>Phrase pack (JSON overrides)</label>
                <textarea id="sillyxray_phrasepack" class="text_pole" rows="5" placeholder='{ "entry_slam": "..." }'></textarea>
                <div class="flex-container" style="flex-wrap:wrap;gap:6px;margin-top:6px;">
                    <div class="menu_button" id="sillyxray_pp_export">Export defaults</div>
                    <div class="menu_button" id="sillyxray_pp_check">Check pack</div>
                    <div class="menu_button" id="sillyxray_pp_reset">Reset pack</div>
                    <div class="menu_button sillyxray-danger" id="sillyxray_reset_all">⚠ Reset ALL settings</div>
                </div>
            </div>
        </div>
    </div>`);

    // Settings drawer wiring
    $('#sillyxray_view').val(s.view).on('change', function () {
        s.view = this.value; $('#sillyxray_pos').val(s.view);
        saveSettingsDebounced(); rebuildGame(); updateOrgasmButtons();
    });

    $('#sillyxray_giver').val(s.giverName).on('input change', function () { setName('g', this.value, '#sillyxray_giver'); });
    $('#sillyxray_receiver').val(s.receiverName).on('input change', function () { setName('r', this.value, '#sillyxray_receiver'); });

    $('#sillyxray_givergender').val(s.giverGender).on('change', function () { applyGiverGender(this.value); });
    $('#sillyxray_recvgender').val(s.receiverGender).on('change', function () { applyReceiverGender(this.value); });

    $('#sillyxray_asreceiver').prop('checked', s.playAsReceiver).on('change', function () { setPlayAsReceiver(this.checked); });

    $('#sillyxray_giverpron').val(s.giverPronouns).on('change', function () { s.giverPronouns = this.value; saveSettingsDebounced(); });
    $('#sillyxray_takerpron').val(s.takerPronouns).on('change', function () { s.takerPronouns = this.value; saveSettingsDebounced(); });

    $('#sxr_lv_user').val(s.lvUserName).on('input', function () { s.lvUserName = this.value; saveSettingsDebounced(); refreshNames(); });
    $('#sxr_lv_char').val(s.lvCharName).on('input', function () { s.lvCharName = this.value; saveSettingsDebounced(); refreshNames(); });
    $('#sillyxray_mode').val(s.mode).on('change', function () { s.mode = this.value; saveSettingsDebounced(); });
    $('#sillyxray_depth').val(s.injectDepth).on('input', function () { s.injectDepth = Number(this.value); saveSettingsDebounced(); });
    $('#sillyxray_idle').val(s.idleEndSec).on('input', function () { s.idleEndSec = Number(this.value); saveSettingsDebounced(); });
    $('#sillyxray_autoidle').prop('checked', s.autoSendIdle === true).on('change', function () { s.autoSendIdle = this.checked; saveSettingsDebounced(); });
    $('#sillyxray_liveturn').val(s.liveTurnSec).on('input', function () { s.liveTurnSec = Math.max(5, Number(this.value) || 30); saveSettingsDebounced(); });
    $('#sillyxray_liveprompt').val(s.livePrompt).on('input', function () { s.livePrompt = this.value; saveSettingsDebounced(); if (liveMode) setLivePrompt(true); });
    $('#sillyxray_preamble').val(s.actionPreamble).on('input', function () { s.actionPreamble = this.value; saveSettingsDebounced(); });
    $('#sillyxray_styleguide').val(s.styleGuide).on('input', function () { s.styleGuide = this.value; saveSettingsDebounced(); });
    $('#sillyxray_phrasepack').val(s.phrasePackText).on('input', function () { s.phrasePackText = this.value; saveSettingsDebounced(); });
    $('#sillyxray_bubbleplace').val(s.bubblePlace).on('change', function () { s.bubblePlace = this.value; saveSettingsDebounced(); });

    $('#sillyxray_automode').prop('checked', s.autoMode).on('change', function () {
        s.autoMode = this.checked; if (!s.autoMode) setAutoLoop(false); updateAutoUi(); saveSettingsDebounced();
    });
    $('#sillyxray_virgin').prop('checked', s.virginMode).on('change', function () {
        s.virginMode = this.checked; $('#sillyxray_qvirgin').prop('checked', s.virginMode);
        sim?.setVirgin(s.virginMode); saveSettingsDebounced();
    });
    $('#sillyxray_cervixpen').prop('checked', s.cervixPenetration !== false).on('change', function () {
        s.cervixPenetration = this.checked; $('#sillyxray_qcervixpen').prop('checked', s.cervixPenetration);
        saveSettingsDebounced(); rebuildGame();
    });
    $('#sillyxray_blood').prop('checked', s.bloodEnabled).on('change', function () {
        s.bloodEnabled = this.checked; sim?.setOptions({ blood: s.bloodEnabled }); saveSettingsDebounced();
    });
    $('#sillyxray_pensize').val(s.penisInches).on('input', function () {
        const L = lim('penisInches');
        s.penisInches = Math.min(L.max, Math.max(L.min, Number(this.value) || 10));
        saveSettingsDebounced(); rebuildGame();
    });
    $('#sillyxray_tightness').val(s.tightness).on('input', function () {
        s.tightness = Number(this.value); $('#sillyxray_qtight').val(s.tightness);
        sim?.setOptions({ tightness: s.tightness }); saveSettingsDebounced();
    });
    $('#sillyxray_wombcap').val(Math.round(s.wombCapacity * 100)).on('input', function () {
        const L = lim('wombCapacity');
        const pct = Math.min(L.max, Math.max(L.min, Number(this.value) || 300));
        s.wombCapacity = pct / 100; sim?.setOptions({ wombCapacity: s.wombCapacity }); saveSettingsDebounced();
    });
    $('#sillyxray_jelly').val(s.wallDamping).on('input', function () {
        s.wallDamping = Number(this.value); sim?.setOptions({ wallDamping: s.wallDamping }); saveSettingsDebounced();
    });
    $('#sillyxray_jiggle').val(s.jiggleScale).on('input', function () {
        s.jiggleScale = Number(this.value); sim?.setOptions({ jiggleScale: s.jiggleScale }); saveSettingsDebounced();
    });
    $('#sillyxray_her_tone').val(s.skinHer).on('change', function () {
        s.skinHer = this.value; $('#sillyxray_qher').val(s.skinHer);
        applyLook(); saveSettingsDebounced();
    });
    $('#sillyxray_him_tone').val(s.skinHim).on('change', function () {
        s.skinHim = this.value; $('#sillyxray_qhim').val(s.skinHim);
        applyLook(); saveSettingsDebounced();
    });

    // Limit fields
    $(document).on('change', '.sillyxray-limval', function () {
        const key = $(this).data('key'), bound = $(this).data('bound'), val = Number(this.value);
        if (!s.limits) s.limits = {};
        if (!s.limits[key]) s.limits[key] = {};
        s.limits[key][bound] = val; saveSettingsDebounced();
    });

    // Phrase pack
    $('#sillyxray_pp_check').on('click', () => {
        const t = (settings().phrasePackText || '').trim();
        if (!t) { toastr.info('Empty — defaults in use', BRAND); return; }
        try {
            const pack = JSON.parse(t);
            const keys = Object.keys(pack), unknown = keys.filter(k => !(k in DEFAULT_PHRASES));
            toastr.success(`${keys.length - unknown.length} overrides${unknown.length ? '; unknown: ' + unknown.join(', ') : ''}`, BRAND);
        } catch (err) { toastr.error(`Invalid JSON: ${err.message}`, BRAND); }
    });
    $('#sillyxray_pp_export').on('click', () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(DEFAULT_PHRASES, null, 2)], { type: 'application/json' }));
        a.download = 'silly-xray-phrases.json'; a.click(); URL.revokeObjectURL(a.href);
    });
    $('#sillyxray_pp_reset').on('click', () => {
        settings().phrasePackText = ''; $('#sillyxray_phrasepack').val(''); saveSettingsDebounced();
        toastr.info('Phrase pack cleared', BRAND);
    });
    $('#sillyxray_reset_all').on('click', resetAllTap);


    // v5.0: a narrow panel gets a compact header (see .sx-narrow in style.css)
    try { const pnl = document.getElementById('sillyxray_panel'); // v1.0.2: phones get an explicit pixel height from the visible viewport (some Android WebViews squashed the panel to a thin line)
    const fitPhone = () => { const h = Math.round(window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight || 0); if (h > 200) pnl.style.setProperty('--sxr-h', h + 'px'); };
    fitPhone(); window.addEventListener('resize', fitPhone); window.visualViewport?.addEventListener('resize', fitPhone); window.addEventListener('orientationchange', () => setTimeout(fitPhone, 300));
    new ResizeObserver(() => { pnl.classList.toggle('sx-narrow', pnl.clientWidth < 640); pnl.classList.toggle('sx-tiny', pnl.clientWidth < 460); }).observe(pnl); } catch { /* old browser: full header */ }
    // ---- v5.0: guide, first-run tour, settings search, tab swipe, saved scenes, per-character setups ----
    const tour = createTour($, {
        before: () => { const st = settings(); st.dockCollapsed = false; setDockPane('play', false); },
        done: () => { settings().tourDone = true; saveSettingsDebounced(); },
    });
    const guide = mountGuide($, { startTour: () => tour.start() });
    $('#sxr_guide_btn, #sxr_guide_open2').on('click', () => guide.open());
    $('#sxr_tour_again').on('click', () => tour.start());
    const whatsNew = mountWhatsNew($, { seen: () => { settings().lastSeenVersion = VERSION; saveSettingsDebounced(); }, openGuide: () => guide.open() });
    uiHooks.firstOpen = () => {
        const st = settings();
        if (!st.tourDone) { st.lastSeenVersion = VERSION; saveSettingsDebounced(); setTimeout(() => { if (panelOpen && !tour.active()) tour.start(); }, 700); return; }
        if (shouldShowWhatsNew(st.lastSeenVersion, VERSION, st.tourDone)) setTimeout(() => { if (panelOpen && !tour.active()) whatsNew.open(); }, 600);
    };
    $('#sxr_debug_copy').on('click', async () => {
        const pnl = document.getElementById('sillyxray_panel');
        const txt = debugInfo({ brand: BRAND, version: VERSION, settings: settings(), ua: navigator.userAgent, screen: `${screen.width}x${screen.height}`,
            panel: pnl ? `${pnl.clientWidth}x${pnl.clientHeight}` : '?', dpr: window.devicePixelRatio, perf: `${PERF.mode}${PERF.lite ? ' (lite)' : ''}`, errors: errRing });
        try { await navigator.clipboard.writeText(txt); toastr.success('Debug info copied. Paste it into your bug report.', BRAND); }
        catch { const ta = $('<textarea readonly style="width:100%;height:160px"></textarea>').val(txt); $('#sxr_debug_row').after(ta); ta[0].select(); toastr.info('Copy the text box below.', BRAND); }
    });
    // v6.0: bring every control back in step with settings (used after Clear scene resets the body)
    uiHooks.resync = () => {
        const st = settings();
        try { syncControls($, st); } catch (e) { console.warn('[bogos-xray] sync controls', e); }
        try { syncGenderUi(st); } catch (e) { console.warn('[bogos-xray] sync gender', e); }
        try { uiHooks.sync(); renderTones(); renderProps(); renderEnch(); extras?.refreshSpice?.(); extras?.refreshPose?.(); } catch (e) { console.warn('[bogos-xray] sync fun', e); }
        $('#sillyxray_pos').val(st.view);
    };
    bindChk('sxr_editsend', 'editBeforeSend');

    // load a scene snapshot (a saved scene or a character's setup) and bring every control and the canvas in step
    function loadSceneData(data, label) {
        const st = settings();
        const set = applyScene(st, data, defaultSettings);
        saveSettingsDebounced();
        try { syncControls($, st); } catch (e) { console.warn('[bogos-xray] sync controls', e); }
        try { syncGenderUi(st); } catch (e) { console.warn('[bogos-xray] sync gender', e); }
        try { uiHooks.sync(); renderTones(); renderProps(); renderEnch(); extras?.refreshSpice?.(); extras?.refreshPose?.(); } catch (e) { console.warn('[bogos-xray] sync fun', e); }
        $('#sillyxray_pos').val(st.view);
        applyAmbience(); applyLook(); rebuildGame(); updateOrgasmButtons(); renderEffects();
        if (label) toastr.success(`${label} loaded`, BRAND);
        return set;
    }
    function renderSlots() {
        const list = settings().sceneSlots || [], box = $('#sxr_slot_list').empty();
        if (!list.length) { box.append('<div class="sxr-note">No saved setups yet. Name the current one above and tap Save.</div>'); return; }
        for (const sl of list) {
            const row = $('<div class="sxr-slot"></div>');
            $('<span class="sxr-slot-n"></span>').text(sl.name).appendTo(row);
            $('<span class="sxr-slot-d"></span>').text(new Date(sl.at).toLocaleDateString()).appendTo(row);
            $('<div class="menu_button" role="button" tabindex="0">Load</div>').on('click', () => loadSceneData(sl.data, `“${sl.name}”`)).appendTo(row);
            $('<div class="menu_button sxr-slot-del" role="button" tabindex="0" title="Delete">✕</div>').on('click', function () {
                if (!$(this).hasClass('sx-armed')) { $(this).addClass('sx-armed').text('Delete?'); setTimeout(() => $(this).removeClass('sx-armed').text('✕'), 3000); return; }
                settings().sceneSlots = deleteSlot(settings().sceneSlots, sl.name); saveSettingsDebounced(); renderSlots();
            }).appendTo(row);
            box.append(row);
        }
    }
    $('#sxr_slot_save').on('click', () => {
        const nm = String($('#sxr_slot_name').val() || '').trim() || `Setup ${(settings().sceneSlots || []).length + 1}`;
        const had = !!findSlot(settings().sceneSlots, nm);
        settings().sceneSlots = saveSlot(settings().sceneSlots, nm, settings()); saveSettingsDebounced(); renderSlots();
        $('#sxr_slot_name').val(''); toastr.success(had ? `“${nm}” updated` : `“${nm}” saved`, BRAND);
    });
    $('#sxr_slot_name').on('keydown', ev => { if (ev.key === 'Enter') $('#sxr_slot_save').trigger('click'); });
    renderSlots();

    // per character: switching chats stores the old partner's setup and loads the new partner's (if there is one)
    let charNow = characterKey(getContext());
    const showChar = () => { const nm = characterLabel(getContext()); $('#sxr_char_now').text(settings().perCharacter && nm ? `(now: ${nm})` : ''); };
    const storeChar = key => { if (!key || !settings().perCharacter) return; const st = settings(); st.charProfiles = { ...(st.charProfiles || {}), [key]: snapshotScene(st) }; saveSettingsDebounced(); };
    $('#sxr_percharacter').prop('checked', !!settings().perCharacter).on('change', function () {
        settings().perCharacter = this.checked; saveSettingsDebounced(); showChar();
        if (this.checked) { storeChar(charNow); toastr.info('Each character now keeps their own setup', BRAND); }
    });
    if (event_types.CHAT_CHANGED) eventSource.on(event_types.CHAT_CHANGED, () => {
        const next = characterKey(getContext());
        if (next === charNow) return;
        storeChar(charNow); charNow = next; showChar();
        if (!settings().perCharacter || !next) return;
        const prof = settings().charProfiles?.[next];
        if (prof) loadSceneData(prof, `${characterLabel(getContext()) || 'Character'}'s setup`);
    });
    setInterval(() => { if (panelOpen) storeChar(charNow); }, 15000);   // keep the current partner's setup fresh
    setInterval(() => { if (panelOpen && !extras?.isPaused?.()) takeUndoSnap(); }, 1000);   // v6.0: undo history
    document.addEventListener('keydown', ev => {
        if (!panelOpen || !(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== 'z' || ev.shiftKey) return;
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return;
        if (!document.getElementById('sillyxray_panel')?.contains(document.activeElement) && document.activeElement !== document.body) return;
        ev.preventDefault(); rewindScene();
    });
    showChar();

    // v4.9: regroup every control into the new tabs (layout.js). If this fails the old tabs simply stay.
    try {
        const r = applyLayout($);
        if (r.missing.length) console.warn('[Bogos X-Ray] layout: controls not found', r.missing);
        if (r.leftovers) console.warn(`[Bogos X-Ray] layout: ${r.leftovers} control(s) were not in the layout and went to Settings > More`);
        $('#sxr_labels').append($('#sxr_effects'));   // the effect chips sit under the status line instead of on top of it
        const search = mountSearch($, { setDockPane: n => { settings().dockCollapsed = false; setDockPane(n, false); } });
        $('#sxr_search_btn').on('click', () => search.toggle());
        mountSwipe($, { tabs: () => TAB_IDS, current: () => $('#sxr_tabs .sxr-tab-on').attr('data-pane'), setDockPane: n => setDockPane(n, false), buzz });
        updateContextRows();
    } catch (err) { console.error('[Bogos X-Ray] layout failed; the old tabs are kept.', err); }
    { const st = settings(); st.dockCollapsed = false; setDockPane(migratePane(st.dockPane), false); applyUiTheme(); }

    // Initial sync
    syncGenderUi(s);
    updateAutoUi();
    updateOverlay();

    return disposeLumiverse;
}
