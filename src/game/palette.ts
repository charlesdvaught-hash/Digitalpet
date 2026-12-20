import type { CreatureTypeId } from '../engine/organoidBrain';

/**
 * Late-SNES 16-bit inspired curated color ramps (hue-shifted shadows & highlights,
 * warm-indigo/plum outlines instead of flat #000000).
 */

export const SNES_PALETTE = {
  // Outlines & deep UI ink
  ink: '#1f162a',
  shadowGrass: '#244d38',

  // Grass & courtyard turf
  grassDark: '#336e45',
  grassMid: '#4c9952',
  grassLight: '#72bf5e',
  grassSun: '#a3de76',
  clover: '#3e8549',
  flowerYellow: '#ffe169',
  flowerWhite: '#faf6e8',
  flowerPink: '#f27999',
  flowerBlue: '#84d2f6',

  // Canopy leaves
  canopyDark: '#23523b',
  canopyMid: '#377a4c',
  canopyLight: '#5aa65b',

  // Cedar fence & wooden rails
  woodDark: '#572d26',
  woodMid: '#8a4c36',
  woodLight: '#bd764a',
  woodHi: '#e3a66f',

  // Stone mat at trainer's feet
  stoneDark: '#595d75',
  stoneMid: '#7f849c',
  stoneLight: '#aab0c7',
  stoneHi: '#d8deeb',

  // Trainer sneakers
  shoeDark: '#872434',
  shoeMid: '#cc3b46',
  shoeHi: '#ff7070',
  shoeTrim: '#f7f2e7',
  pantDark: '#2c3d69',
  pantMid: '#425b94',

  // Ball (classic bright arcade striped ball)
  ballDark: '#9e2835',
  ballMid: '#e64545',
  ballHi: '#ff8a75',
  ballCream: '#fff5de',

  // Treat berry/biscuit
  treatDark: '#8f461f',
  treatMid: '#db7c32',
  treatHi: '#ffbe66',
  treatLeaf: '#6bc458',

  // Emotes & UI highlights
  cream: '#fbf6e8',
  gold: '#ffd64d',
  heart: '#ff6694',
  heartDark: '#b82e5c',
  sweat: '#70d6ff',
  napMat: '#d97a54',
  napMatHi: '#f5b076',
  napMatDark: '#8f4232',
} as const;

export interface CreaturePalette {
  outline: string;
  dark: string;
  mid: string;
  light: string;
  belly: string;
  spot: string;
  accent: string;
  cheek: string;
  eyeWhite: string;
  wingOrFin: string;
  wingGlint: string;
}

export const CREATURE_PALETTES: Record<CreatureTypeId, CreaturePalette> = {
  // Tuffet — Moss-Shell Beetle
  bug: {
    outline: '#1a2129',
    dark: '#1f5c4a',
    mid: '#34946c',
    light: '#74d188',
    belly: '#f5efc4',
    spot: '#ffe066',
    accent: '#b4eb86',
    cheek: '#ff829b',
    eyeWhite: '#fffaf0',
    wingOrFin: '#8be072',
    wingGlint: '#e8ffb8',
  },
  // Pipwisp — Star-Cap Sprite
  fairy: {
    outline: '#24152b',
    dark: '#9e477f',
    mid: '#e076ad',
    light: '#ffc4df',
    belly: '#fff2eb',
    spot: '#ffd64d',
    accent: '#fff29c',
    cheek: '#ff6b8b',
    eyeWhite: '#fffaf5',
    wingOrFin: '#8ce8ff',
    wingGlint: '#e6fcff',
  },
  // Inkip — Tide-Puff Squid
  squid: {
    outline: '#161b33',
    dark: '#29599c',
    mid: '#4aa2e8',
    light: '#8ad8ff',
    belly: '#e8fcff',
    spot: '#ffd64d',
    accent: '#ff82b2',
    cheek: '#ff7fa8',
    eyeWhite: '#fffaf5',
    wingOrFin: '#ff9ec7',
    wingGlint: '#ffe0ef',
  },
};
