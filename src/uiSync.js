// Put every panel control back in step with the settings (v5.0), after a saved scene or a character's setup is
// loaded. Each control is still wired where it was; this only rewrites what it shows. Pure table + one DOM function.

// control id -> settings key. Checkboxes show `!!value`, except the ones in DEFAULT_ON, which are on unless false.
export const CONTROL_KEYS = {
    sillyxray_qgivergender: 'giverGender', sillyxray_qrecvgender: 'receiverGender', sillyxray_giverpron: 'giverPronouns', sillyxray_takerpron: 'takerPronouns',
    sillyxray_pos: 'view', sxr_touchhands: 'touchHands',
    sillyxray_qhim: 'skinHim', sillyxray_qher: 'skinHer', sillyxray_lip: 'lipColor',
    sillyxray_qsize: 'penisInches', sillyxray_qgirth: 'girth', sillyxray_cocktype: 'cockType', sillyxray_strapcolor: 'strapColor', sillyxray_qfirm: 'firmness',
    sillyxray_qfinger: 'fingerInches', sillyxray_qtongue: 'tongueInches', sxr_gm_grace: 'giverRace', sxr_gm_rrace: 'recvRace',
    sillyxray_qbreast: 'breastSize', sillyxray_qrcock: 'boyPenisInches', sillyxray_qrgirth: 'recvGirth', sillyxray_rcocktype: 'recvCockType', sillyxray_jiggle: 'jiggleScale',
    sillyxray_qtight: 'tightness', sillyxray_qlen: 'canalLength', sillyxray_jelly: 'wallDamping', sillyxray_qvirgin: 'virginMode', sillyxray_blood: 'bloodEnabled',
    sillyxray_qcervixpen: 'cervixPenetration',
    sxr_ph_bond: 'phalBond', sxr_ph_scentc: 'phalScent', sxr_ph_tmode: 'phalTendrilMode', sxr_ph_wmode: 'phalWriggleMode', sxr_ph_gsheath: 'phalSheathed',
    sxr_ph_rsheath: 'phalRSheathed', sxr_ph_rtend: 'phalRTendrils', sxr_ph_main: 'phalMainInches', sxr_ph_tlen: 'phalTendrilInches',
    
    sillyxray_qcumflation: 'cumflation', sxr_ld_size: 'loadSize', sxr_ld_visc: 'loadVisc', sillyxray_qcumamt: 'cumAmount', sillyxray_cumcolor: 'cumColor', sillyxray_qfluidphys: 'fluidPhysics',
    sxr_lk_show: 'leakShow', sxr_lk_strand: 'leakStrands', sxr_lk_pud: 'leakPuddles', sxr_lk_plug: 'leakPlug', sxr_lk_rate: 'leakRate', sxr_lk_thr: 'leakThreshold',
    sxr_lk_pre: 'precumOn', sxr_lk_preamt: 'precumAmount', sillyxray_qpiss: 'pissEnabled',
    sxr_gm_edge: 'edging', sxr_gm_spot: 'sweetSpotOn', sxr_gm_sync: 'syncOn',
};
export const DEFAULT_ON = new Set(['fluidPhysics', 'leakShow', 'leakStrands', 'leakPuddles', 'bloodEnabled']);

/** Rewrite every listed control from `s`. Special cases: custom skin colours and womb capacity (stored as a factor, shown in %). */
export function syncControls($, s) {
    for (const [id, key] of Object.entries(CONTROL_KEYS)) {
        const el = document.getElementById(id);
        if (!el || document.activeElement === el) continue;
        if (el.type === 'checkbox') el.checked = DEFAULT_ON.has(key) ? s[key] !== false : !!s[key];
        else if (s[key] !== undefined && s[key] !== null) el.value = s[key];
    }
    $('#sillyxray_ucher').prop('checked', !!s.customHer); if (s.customHer) $('#sillyxray_cher').val(s.customHer);
    $('#sillyxray_uchim').prop('checked', !!s.customHim); if (s.customHim) $('#sillyxray_chim').val(s.customHim);
    if (s.wombCapacity) $('#sillyxray_wombcap').val(Math.round(s.wombCapacity * 100));
}
