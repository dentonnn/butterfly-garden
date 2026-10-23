// Per-chapter colour palettes (Breath of the Wild-inspired: soft, painterly, warm light, cool haze). Pure.
export const PALETTES = {
  spring: { sky: { zenith: 0x5aa7c9, horizon: 0xf3e4c3 }, sun: 0xffe9c6, ground: 0x8fae6a, groundDark: 0x6f9452, grassTip: 0xc9d97a, grassBase: 0x4f7a3c,
    canopy: [0x5f9a4f, 0x8bbf63], trunk: 0x6f4d33, haze: 0xb9cfd9, water: 0x4d93b3, waterLight: 0x9fd3e6, hemiSky: 0xcfe6f2, hemiGround: 0x5e7a42, cloud: 0xfff8ee },
  autumn: { sky: { zenith: 0x6a9ab8, horizon: 0xf7d6a1 }, sun: 0xffd9a0, ground: 0xb0a35a, groundDark: 0x8f7f3f, grassTip: 0xe0c26a, grassBase: 0x7d6a34,
    canopy: [0xd0742f, 0xe9a33a], trunk: 0x5e4028, haze: 0xd9c7ad, water: 0x5e8fa3, waterLight: 0xb6d3dc, hemiSky: 0xf2e1c2, hemiGround: 0x7a6a3a, cloud: 0xfff1dc },
  winter: { sky: { zenith: 0x8fb3cc, horizon: 0xeef2f5 }, sun: 0xfff2dc, ground: 0xdde5ea, groundDark: 0xbfcbd3, grassTip: 0xeaf0f2, grassBase: 0xa7b6bd,
    canopy: [0x7d6a58, 0x9a8a78], trunk: 0x4f4036, haze: 0xdfe8ee, water: 0xcfe0ea, waterLight: 0xf2f8fb, hemiSky: 0xe9f1f6, hemiGround: 0x9aa7ae, cloud: 0xffffff },
  bush: { sky: { zenith: 0x87b56c, horizon: 0xe8f0c9 }, sun: 0xffeab0, ground: 0x6b553c, groundDark: 0x54442e, grassTip: 0x8ac06a, grassBase: 0x3f6a34,
    canopy: [0x2f7a3a, 0x63b554], trunk: 0x5d4530, haze: 0xa8c69a, water: 0x74b39e, waterLight: 0xb8e4d2, hemiSky: 0xcfe3b5, hemiGround: 0x4a5e35, cloud: 0xf4fbec },
};
export function paletteFor(chapter) { return PALETTES[chapter?.id] ?? PALETTES.spring; }
