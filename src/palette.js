// The colours of the world's walls, in one place.
//
// These are the surfaces the player stands next to for the whole walk: the castle's stone, the
// hall's own walls, the town's houses. They were dark once — a near-black plum for the houses, a
// #3a2a3f corridor, #5a3726 planks — and under a moonlit sky that reads as a black slab with a
// lamp or two stuck on it, however good the geometry is.
//
// Keeping them here means the palette can be measured: tests/night-light.test.js holds every one of
// these above a floor, so "the walls went dark again" fails a test instead of waiting for someone to
// notice in a screenshot.

import { edition } from './memories.js';

// ---------- the castle ------------------------------------------------------

// Every edition keeps the same readable castle silhouette and collision layout, but the active edition can
// dress it in its own materials. The original house keeps its warm storybook cream; Fatemeh and Mahshid's
// birthday house gets a moonlit gothic palette without turning the walls into unreadable black slabs.
const STORYBOOK_CASTLE = Object.freeze({
  style: 'storybook',
  motif: 'heart',
  stone: Object.freeze({
    wall: '#efe2d3', wallShade: '#dccabb', plinth: '#c4b3a6', trim: '#f7efe4', hallWall: '#e3d3c2',
  }),
  stoneLight: '#fff8f1',
  roof: '#e98fb1',
  roofDeep: '#b5557a',
  roomRoof: '#a9b6c4',
  outerRoof: '#d79ab0',
  metal: '#f5c96a',
  doorMetal: '#e9b96a',
  archMetal: '#d9a441',
  archRose: '#f6c3d6',
  archJewel: '#ff9cc2',
  door: Object.freeze({
    leaf: '#fde8f1', panel: '#f6c3d6', glass: '#ffe3ef', glow: '#ff9fcb', glassGlowIntensity: 0.55,
    heart: '#ff7fae', heartGlow: '#ff4f8f', heartGlowIntensity: 0.25,
    bow: '#ff8cba', bowGlow: '#ff5c9c', bowGlowIntensity: 0.18,
    jewel: '#ff9cc2', jewelGlow: '#ff6fa6', jewelGlowIntensity: 0.3, jamb: '#fbf1f5', sill: '#e9dccb',
  }),
  details: Object.freeze({
    flag: '#ff8fab', spire: '#fff1f7', spireGlow: '#3a2030', petal: '#ffb6cf', flowerBox: '#5fa87c',
    heart: '#ff6fa0', heartGlow: '#c0335f', heartGlowIntensity: 0.35,
    banner: '#c2456f', rose: '#d8577f', leaf: '#2c6b52', ivy: '#3f8a5e', lantern: '#ffcf7a', bulb: '#ffdca8',
    windowDim: '#5b4a3a', windowBright: '#ffd38a',
    glassCore: '#fff3d6', glassMid: '#ffb3c8', glassEdge: '#7b5ea7',
    glassPetalA: 'rgba(255,214,140,0.92)', glassPetalB: 'rgba(255,120,160,0.88)', glassCenter: '#fff6e0',
    slot: '#1b1420', outerGlass: '#241a2c', outerGlassGlow: '#3a2418', outerGlassGlowIntensity: 0.35,
    streak: '#8f8074', glowCore: 'rgba(255,244,214,1)', glowOuter: 'rgba(255,208,140,0.65)', glowTint: '#ffe6b8',
    bunting: Object.freeze(['#ff6fa0', '#ff8fab', '#ffe6f0']),
    balloons: Object.freeze(['#ff8fab', '#ffd9e6', '#c8a2ff', '#ffd9e6', '#ff8fab', '#9fd6ff']),
  }),
});

const MOONLIT_GOTHIC_CASTLE = Object.freeze({
  style: 'moonlit-gothic',
  motif: 'crescent',
  stone: Object.freeze({
    wall: '#d0d1df', wallShade: '#c0c1d1', plinth: '#b2b3c5', trim: '#e4e3ed', hallWall: '#bfc0d0',
  }),
  stoneLight: '#eeedf5',
  roof: '#514b67',
  roofDeep: '#342e49',
  roomRoof: '#625b75',
  outerRoof: '#5a536d',
  metal: '#d6d4e2',
  doorMetal: '#cbc7da',
  archMetal: '#d0ccdf',
  archRose: '#766383',
  archJewel: '#d1a4da',
  // Dark oak leaves with silver straps and a lancet of violet glass: the gothic door, not a pale one
  door: Object.freeze({
    leaf: '#3a2f3d', panel: '#2a2233', glass: '#8a78c2', glow: '#ffb866', glassGlowIntensity: 0.72,
    heart: '#c9c3dc', heartGlow: '#6a5b8f', heartGlowIntensity: 0.22,
    bow: '#c9c5d8', bowGlow: '#5c4b82', bowGlowIntensity: 0.16,
    jewel: '#e6dcff', jewelGlow: '#b79cff', jewelGlowIntensity: 0.3, jamb: '#4a4256', sill: '#5a5268',
  }),
  details: Object.freeze({
    flag: '#66527a', spire: '#c7c3dc', spireGlow: '#514966', petal: '#b597c4', flowerBox: '#374847',
    heart: '#aa597f', heartGlow: '#562a50', heartGlowIntensity: 0.24,
    banner: '#45364f', rose: '#71304c', leaf: '#243b3a', ivy: '#3a5149', thorn: '#857e98', gargoyle: '#777385', lantern: '#ffd09b', bulb: '#ffd09b',
    windowDim: '#39314f', windowBright: '#ffd3a1',
    glassCore: '#ffd9ad', glassMid: '#78649a', glassEdge: '#2c2746',
    glassPetalA: 'rgba(190,151,220,0.92)', glassPetalB: 'rgba(224,153,188,0.90)', glassCenter: '#ffe1bd',
    slot: '#211b32', outerGlass: '#493b62', outerGlassGlow: '#9a74ad', outerGlassGlowIntensity: 0.32,
    streak: '#6b687d', glowCore: 'rgba(255,232,196,1)', glowOuter: 'rgba(255,182,120,0.62)', glowTint: '#ffd4a1',
    bunting: Object.freeze(['#4b3a56', '#765b80', '#b98fac']),
    balloons: Object.freeze(['#59436a', '#7f617e', '#c3b5d6', '#8e6c95', '#b5778f', '#69718e']),
  }),
});

export function castleThemeForEdition(editionId) {
  return editionId === 'nocturnal-think' ? MOONLIT_GOTHIC_CASTLE : STORYBOOK_CASTLE;
}

export const castleTheme = castleThemeForEdition(edition.id);
export const castleStone = castleTheme.stone;

// ---------- the rest of the world -------------------------------------------
// The same scene keeps its routes and collision layout in every edition. These palettes only dress it;
// the birthday edition gets a cooler, moonlit gothic pass while the other houses retain their originals.
const STORYBOOK_WORLD = Object.freeze({
  style: 'storybook',
  sky: Object.freeze({
    top: '#05061a', mid: '#15133a', horizon: '#372a58', glow: '#5a2a5e',
    moon: '#f3e3c3', crater: 'rgba(170,140,110,0.55)', craterEdge: 'rgba(170,140,110,0)',
    haloCore: 'rgba(255,236,200,0.9)', haloMid: 'rgba(255,200,225,0.28)', haloEdge: 'rgba(255,200,225,0)',
    cloud: 'rgba(190,150,200,0.9)', cloudEdge: 'rgba(190,150,200,0)', cloudOpacity: 0.16,
    stars: Object.freeze(['#fff4e0', '#cfe0ff', '#ffc2e0']),
  }),
  ground: Object.freeze({
    grass: '#2f5244', pathStone: '#c9bfd1', plazaBase: '#7f7488', plazaKerb: '#9a8fa6',
    plazaStoneBase: Object.freeze([186, 176, 196]), plazaStoneSpread: Object.freeze([30, 28, 26]),
    pathMarker: '#ffd6a0', pathMetal: '#d9a441', pathGlint: '#b58cff', medallion: '#7a1f3d',
  }),
  garden: Object.freeze({
    trunk: '#4a3323', leaves: '#3e7a5c', blossom: '#e7a0b8', bush: '#3a6b55',
    rosePetals: Object.freeze(['#8f2343', '#bb3657', '#d8577f', '#a52d58']),
    roseCenter: '#f0a54b', roseLeaf: '#2c6b52', ivy: '#3f8a5e', thorn: '#543347',
    topiary: '#3a6b55', topiaryTrim: '#d9a441', grassShade: 1, grassGlowTint: '#897b52',
    mistOpacity: 0, mistColor: '#ffffff', mistCore: 'rgba(255,255,255,0)', mistMid: 'rgba(255,255,255,0)', mistEdge: 'rgba(255,255,255,0)',
    flowers: Object.freeze(['#ff8fb8', '#c9a7ff', '#fff4fb', '#ffc2d9', '#ffe08a', '#e7a0b8']),
    lampMetal: '#302a2d', lampBulb: '#ffd9a0', lampGlow: '#ffcf96', lampGlowCore: 'rgba(255,220,160,1)',
    lampGlowMid: 'rgba(255,190,120,0.35)', lampGlowEdge: 'rgba(255,190,120,0)',
    pathMarker: '#ffd6a0', entranceGlow: '#ffc28b', firefly: '#fff2a8',
    bedGlow: 'rgba(255,194,135,0.18)', bedGlowEdge: 'rgba(255,194,135,0)',
    tuftColors: Object.freeze(['#456b53', '#52765b', '#3c634d', '#5a7860']),
    grassFlowers: Object.freeze(['#f2b9ce', '#f6eff1']),
    benchWood: '#775043', benchMetal: '#b88a5e', benchFlower: '#edb6c8', benchLight: '#ffca9c',
    butterflies: Object.freeze(['#ff9ac1', '#ffd3e6', '#c9a7ff', '#fff3c4', '#ffb3d9', '#9fd8ff']),
  }),
  hall: Object.freeze({
    wall: '#7b6478', vault: '#5e4770', floorLight: '#a8703f', floorDark: '#945f34',
    floorInlay: '#d9a441', runner: '#7a1d36', runnerShade: '#5a1126', runnerAccent: '#a33a5c', runnerMetal: '#e6b660', runnerEmissive: '#ff3f6e',
    roomRunner: '#7a2650', roomRunnerMetal: '#e0b060', roomRunnerAccent: '#f2a7c3', roomBulb: '#ffd6ea', roomLight: '#ffd0e6',
    lanterns: Object.freeze(['#ffb771', '#ff8fab', '#ffd98a', '#f7a4ff', '#ffc2a1']),
    shafts: '#ffd7a0', dust: '#ffe6b8', bulb: '#ffe2a8', crystal: '#ffd6ea', crystalGlow: '#c77aa6', crystalIntensity: 0.6,
    trimGlow: '#5a3a10', roomVelvet: '#3b1c36', roomFloor: '#2a1426', roomCeiling: '#1f0f1d',
    windowCore: '#5a2350', windowMid: '#1d1433', windowEdge: '#0b0c1c', windowGlow: 'rgba(255,120,150,0.55)', windowGlowEdge: 'rgba(255,120,150,0)', windowStroke: '#ffcf8a',
    glint: Object.freeze(['#fff4cf', '#ffd66b', '#ffb8d4', '#ffffff', '#ff9ac0']),
  }),
  town: Object.freeze({
    walls: Object.freeze(['#f3ddc0', '#eebf9e', '#efc6d3', '#f5e6ae']),
    roofs: Object.freeze(['#d4739f', '#b95f8a', '#e08cae']),
    stone: Object.freeze(['#9a8fa4', '#a89aa8', '#8d8298', '#b3a6ae', '#9c8d8a']),
    stoneLight: '#bdb0be', timber: '#7a5240', door: '#8d4a52', pots: '#b06a4e', leaves: '#4f8a68',
    laneKerb: '#9c93a6', laneLowWall: '#96889c', metal: '#d9a441', flag: '#ff8fab', face: '#ffe2a8',
    plaza: '#cfc6dc', gateDark: '#140d1a', gateIron: '#b8b6c8', windowWarm: Object.freeze(['#ffd58a', '#ffb866', '#fff0c2', '#ffc27a']),
    glow: '#ffcf96', lampSprite: '#ffd6a0', glowCore: 'rgba(255,220,160,1)', glowMid: 'rgba(255,190,120,0.35)', glowEdge: 'rgba(255,190,120,0)',
    lamp: '#ffb771', plazaLight: '#ffd0a0',
    laneBase: '#463b49', laneMortar: 'rgba(20,12,20,0.45)', laneStoneStart: 66, laneStoneRange: 26,
    laneInlay: 'rgba(217,164,65,0.5)',
  }),
  flowerShop: Object.freeze({
    roses: Object.freeze([
      Object.freeze({ petal: '#e0384f', ribbon: '#ffe0e6' }), Object.freeze({ petal: '#ffc93c', ribbon: '#fff2c9' }),
      Object.freeze({ petal: '#fbf1f4', ribbon: '#ffd9e6' }), Object.freeze({ petal: '#a97cf0', ribbon: '#ece0ff' }),
      Object.freeze({ petal: '#ff9a5c', ribbon: '#ffe3d2' }),
    ]),
    roseLeaf: '#2f7a4a', roseStem: '#356b45', roseSheen: '#ffd6e6', roseDefaultPetal: '#ff5f8f', roseDefaultRibbon: '#ffe6f0', bouquetRibbon: '#fff1f7', sellerRose: '#ff7fa8',
    wood: '#6b4630', woodDark: '#4a3021', counter: '#8a5a3c',
    metal: '#e9b96a', awningLight: '#ffd9e6', awningDark: '#ff9dbd', awningFlower: '#ffb6cf',
    signLight: '#fff6fa', signDark: '#ffd3e4', signFlower: '#ffb6cf', signMetal: '#d9a441', signInk: '#6b2d5c',
    leaves: '#3f7a55', bucket: '#9aa6b2', sellerDress: '#6f8f6a', sellerApron: '#f6eee2', sellerHat: '#e8cf9a',
    lantern: '#ffd79a', lanternLight: '#ffc48a', halo: '#ffcf96', haloCore: 'rgba(255,206,150,0.85)', haloMid: 'rgba(255,186,120,0.22)', haloEdge: 'rgba(255,186,120,0)',
    pot: '#7a4b3c', blossom: '#f19bbd', bead: '#ffe6b0', vase: '#f7e6ee',
  }),
  decor: Object.freeze({
    doorFlash: '#ffc4e1', flashMid: 'rgba(255,190,225,0.7)', flashEdge: 'rgba(255,150,200,0)',
    heartParticle: '#ff8fc0', dust: '#ffe6b8', shafts: '#ffd7a0',
    fountainStone: '#e8dcea', fountainBottom: '#2d2440', water: '#365779', waterGlow: '#0b1a2e',
    moonReflection: 'rgba(255,246,220,1)', moonReflectionMid: 'rgba(255,240,210,0.35)', moonReflectionEdge: 'rgba(255,240,210,0)',
    envelopeGlowCore: 'rgba(255,220,170,1)', envelopeGlowEdge: 'rgba(255,200,150,0)',
    ripple: '#dfe9ff', spray: '#dff4ff',
    flowers: Object.freeze(['#ff8fb8', '#c9a7ff', '#fff4fb', '#ffc2d9', '#ffe08a', '#e7a0b8']),
    benchWood: '#775043', benchMetal: '#b88a5e', benchFlower: '#edb6c8', benchLight: '#ffca9c',
  }),
});

const MOONLIT_GOTHIC_WORLD = Object.freeze({
  style: 'moonlit-gothic',
  sky: Object.freeze({
    top: '#0a0817', mid: '#19162b', horizon: '#30263e', glow: '#4b3659',
    moon: '#e2e2f2', crater: 'rgba(94,96,131,0.46)', craterEdge: 'rgba(94,96,131,0)',
    haloCore: 'rgba(211,220,255,0.78)', haloMid: 'rgba(160,143,216,0.24)', haloEdge: 'rgba(160,143,216,0)',
    cloud: 'rgba(151,139,171,0.72)', cloudEdge: 'rgba(151,139,171,0)', cloudOpacity: 0.2,
    stars: Object.freeze(['#e3e9ff', '#aebeff', '#d2b8f3']),
  }),
  ground: Object.freeze({
    grass: '#293a39', pathStone: '#8b90a5', plazaBase: '#34364b', plazaKerb: '#73788f',
    plazaStoneBase: Object.freeze([109, 111, 132]), plazaStoneSpread: Object.freeze([28, 29, 38]),
    pathMarker: '#c8c1ee', pathMetal: '#b9b5d0', pathGlint: '#c6c5f1', medallion: '#392640',
  }),
  garden: Object.freeze({
    trunk: '#302a31', leaves: '#354a43', blossom: '#77517e', bush: '#293a35',
    rosePetals: Object.freeze(['#3f1c34', '#592541', '#71304c', '#4b2345']),
    roseCenter: '#b28b75', roseLeaf: '#2b403a', ivy: '#344b45', thorn: '#8b829d',
    topiary: '#283b38', topiaryTrim: '#a9a6bd', grassShade: 0.82, grassGlowTint: '#958878',
    mistOpacity: 0.62, mistColor: '#c6c0dc', mistCore: 'rgba(198,192,220,0.22)', mistMid: 'rgba(198,192,220,0.10)', mistEdge: 'rgba(198,192,220,0)',
    flowers: Object.freeze(['#542c4c', '#74507f', '#9a78ae', '#c1a5d7', '#8d5877', '#d1bedc']),
    lampMetal: '#696b80', lampBulb: '#ffd09b', lampGlow: '#ffd09b', lampGlowCore: 'rgba(255,232,200,0.9)',
    lampGlowMid: 'rgba(255,182,120,0.34)', lampGlowEdge: 'rgba(255,182,120,0)',
    pathMarker: '#cbc5f1', entranceGlow: '#ffd09b', firefly: '#c9c3ff',
    bedGlow: 'rgba(168,145,221,0.16)', bedGlowEdge: 'rgba(168,145,221,0)',
    tuftColors: Object.freeze(['#354b46', '#40554e', '#30463f', '#4c5a51']),
    grassFlowers: Object.freeze(['#9a78ae', '#cec3dc']),
    benchWood: '#413744', benchMetal: '#a9a6bd', benchFlower: '#99749d', benchLight: '#ffd09b',
    butterflies: Object.freeze(['#594b70', '#9a83b5', '#d7c6ed', '#6e5677', '#b180a3', '#8798c1']),
  }),
  hall: Object.freeze({
    wall: '#6d617a', vault: '#554967', floorLight: '#897a92', floorDark: '#6c5e78', floorInlay: '#b9b5d0',
    runner: '#392640', runnerShade: '#251a31', runnerAccent: '#694971', runnerMetal: '#b9b5d0', runnerEmissive: '#8b78b1',
    roomRunner: '#33263f', roomRunnerMetal: '#b9b5d0', roomRunnerAccent: '#77658f', roomBulb: '#ffe1b5', roomLight: '#ffd09b',
    lanterns: Object.freeze(['#ffd09b', '#9b86bd', '#dfc5ee', '#f0d7b5', '#796685']),
    shafts: '#b6a7dc', dust: '#d4c8ef', bulb: '#ffe1b5', crystal: '#9a83b5', crystalGlow: '#775f99', crystalIntensity: 0.68,
    trimGlow: '#352744', roomVelvet: '#382d49', roomFloor: '#2b2c40', roomCeiling: '#222638',
    windowCore: '#514568', windowMid: '#2c2946', windowEdge: '#12182a', windowGlow: 'rgba(255,190,125,0.55)', windowGlowEdge: 'rgba(255,190,125,0)', windowStroke: '#d4d1e4',
    glint: Object.freeze(['#e4e6ff', '#c4c8ff', '#b29be0', '#ffffff', '#cbb4ed']),
  }),
  town: Object.freeze({
    walls: Object.freeze(['#85869a', '#93889c', '#8a7e94', '#7f8698']),
    roofs: Object.freeze(['#40394f', '#51445f', '#5a4a69']),
    stone: Object.freeze(['#77798f', '#898a9e', '#6d7289', '#a09cae', '#807a8a']),
    stoneLight: '#b7b4c7', timber: '#493d4f', door: '#5a435e', pots: '#604653', leaves: '#40534b',
    laneKerb: '#7a7e94', laneLowWall: '#6e7187', metal: '#c4c1d5', flag: '#695876', face: '#ffdcb4',
    plaza: '#9896ab', gateDark: '#191827', gateIron: '#b9b5d0', windowWarm: Object.freeze(['#ffd7a0', '#ffc37f', '#ffe5bb', '#ffd09b']),
    glow: '#ffd09b', lampSprite: '#ffd09b', glowCore: 'rgba(255,232,196,0.9)', glowMid: 'rgba(255,182,120,0.34)', glowEdge: 'rgba(255,182,120,0)',
    lamp: '#ffc28b', plazaLight: '#ffd09b',
    laneBase: '#292b3a', laneMortar: 'rgba(9,10,23,0.58)', laneStoneStart: 70, laneStoneRange: 31,
    laneInlay: 'rgba(188,183,218,0.58)',
  }),
  flowerShop: Object.freeze({
    roses: Object.freeze([
      Object.freeze({ petal: '#862d4a', ribbon: '#cdbbd8' }), Object.freeze({ petal: '#ad8bca', ribbon: '#ded6ee' }),
      Object.freeze({ petal: '#d5c6d9', ribbon: '#aaa4c1' }), Object.freeze({ petal: '#654c79', ribbon: '#c1b4d5' }),
      Object.freeze({ petal: '#a35d79', ribbon: '#dfc2d2' }),
    ]),
    roseLeaf: '#435247', roseStem: '#34423b', roseSheen: '#d7c6ed', roseDefaultPetal: '#71304c', roseDefaultRibbon: '#cdbbd8', bouquetRibbon: '#ded6ee', sellerRose: '#71304c',
    wood: '#493a4f', woodDark: '#30283c', counter: '#67576d',
    metal: '#c4c1d5', awningLight: '#cfcadd', awningDark: '#51445f', awningFlower: '#8d719e',
    signLight: '#bfbad0', signDark: '#73657f', signFlower: '#a17da5', signMetal: '#c4c1d5', signInk: '#352b43',
    leaves: '#40534b', bucket: '#9696aa', sellerDress: '#554a65', sellerApron: '#bcb7ce', sellerHat: '#696078',
    lantern: '#ffd09b', lanternLight: '#ffd09b', halo: '#ffd09b', haloCore: 'rgba(255,206,150,0.85)', haloMid: 'rgba(255,186,120,0.22)', haloEdge: 'rgba(255,186,120,0)',
    pot: '#493a4f', blossom: '#77517e', bead: '#d9d1e7', vase: '#9a91aa',
  }),
  decor: Object.freeze({
    doorFlash: '#c9c4f1', flashMid: 'rgba(187,177,225,0.7)', flashEdge: 'rgba(155,148,204,0)',
    heartParticle: '#b7a5d4', dust: '#d5cbed', shafts: '#b6a7dc',
    fountainStone: '#b2b0c4', fountainBottom: '#202034', water: '#273d59', waterGlow: '#10182b',
    moonReflection: 'rgba(221,228,255,0.92)', moonReflectionMid: 'rgba(221,228,255,0.36)', moonReflectionEdge: 'rgba(221,228,255,0)',
    envelopeGlowCore: 'rgba(255,215,170,0.9)', envelopeGlowEdge: 'rgba(190,165,210,0)',
    ripple: '#c6d0ff', spray: '#d6ddff',
    flowers: Object.freeze(['#542c4c', '#74507f', '#9a78ae', '#c1a5d7', '#d1bedc', '#8d5877']),
    benchWood: '#413744', benchMetal: '#a9a6bd', benchFlower: '#99749d', benchLight: '#ffd09b',
  }),
});

export function worldPaletteForEdition(editionId) {
  return editionId === 'nocturnal-think' ? MOONLIT_GOTHIC_WORLD : STORYBOOK_WORLD;
}

export const worldPalette = worldPaletteForEdition(edition.id);
export const hallInterior = worldPalette.hall;
export const townWalls = worldPalette.town.walls;
export const townRoofs = worldPalette.town.roofs;
export const townStone = worldPalette.town.stone;
export const townStoneLight = worldPalette.town.stoneLight;
export const townTimber = worldPalette.town.timber;
export const townDoor = worldPalette.town.door;
export const townPots = worldPalette.town.pots;
export const townLeaves = worldPalette.town.leaves;
export const laneKerb = worldPalette.town.laneKerb;
export const laneLowWall = worldPalette.town.laneLowWall;

// Relative luminance (WCAG), used by the tests to keep a colour off the floor.
export function luminance(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
