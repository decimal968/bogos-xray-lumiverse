// Shared skin-tone presets for both renderers. Interior anatomy (mucosa,
// ribs, womb lining, cavity) stays pink at every tone — it's mucosa — so a
// preset only recolors her outer body and his shaft/balls.

export const SKIN_TONES = {
    anime:     { label: 'Anime pink',   her: { skin: '#f7cdd2', skinLine: '#b25a72' }, him: { shaft: '#f3bfa9', shaftLine: '#b06550', glans: '#eb9f9d', glansLine: '#c96b62' } },
    fair:      { label: 'Fair',         her: { skin: '#f9e2d2', skinLine: '#c07d6e' }, him: { shaft: '#f5d8c2', shaftLine: '#a8705a', glans: '#eeb3a2', glansLine: '#c67a68' } },
    porcelain: { label: 'Porcelain',    her: { skin: '#fceee6', skinLine: '#c89080' }, him: { shaft: '#f9dfd0', shaftLine: '#b07560', glans: '#f2c0b0', glansLine: '#c88070' } },
    light:     { label: 'Light',        her: { skin: '#f2cdad', skinLine: '#a96d55' }, him: { shaft: '#eec4a2', shaftLine: '#9c6247', glans: '#e3a189', glansLine: '#b96f55' } },
    peach:     { label: 'Peach',        her: { skin: '#f0c090', skinLine: '#a06040' }, him: { shaft: '#e8b87e', shaftLine: '#946038', glans: '#dc9e72', glansLine: '#a86848' } },
    tan:       { label: 'Tan',          her: { skin: '#dfab84', skinLine: '#8f5741' }, him: { shaft: '#d7a077', shaftLine: '#85512f', glans: '#c98a67', glansLine: '#9d5c41' } },
    olive:     { label: 'Olive',        her: { skin: '#c99a70', skinLine: '#7a4e30' }, him: { shaft: '#be8e62', shaftLine: '#6e4428', glans: '#b07c56', glansLine: '#844e34' } },
    caramel:   { label: 'Caramel',      her: { skin: '#c48050', skinLine: '#7a4428' }, him: { shaft: '#b87444', shaftLine: '#6e3c24', glans: '#a86440', glansLine: '#7c3e28' } },
    brown:     { label: 'Brown',        her: { skin: '#b97f5b', skinLine: '#6e4130' }, him: { shaft: '#af744f', shaftLine: '#623b26', glans: '#a26547', glansLine: '#774431' } },
    sienna:    { label: 'Sienna',       her: { skin: '#a06040', skinLine: '#5c3020' }, him: { shaft: '#965538', shaftLine: '#522818', glans: '#884830', glansLine: '#643020' } },
    deep:      { label: 'Deep',         her: { skin: '#8b5b41', skinLine: '#4d2d1f' }, him: { shaft: '#7d5037', shaftLine: '#40291b', glans: '#734630', glansLine: '#50301f' } },
    ebony:     { label: 'Ebony',        her: { skin: '#6b3e28', skinLine: '#3a1e10' }, him: { shaft: '#5e3420', shaftLine: '#301808', glans: '#562e1c', glansLine: '#3a1e10' } },
};

export function herTone(name) { return (SKIN_TONES[name] || SKIN_TONES.anime).her; }
export function himTone(name) { return (SKIN_TONES[name] || SKIN_TONES.anime).him; }
