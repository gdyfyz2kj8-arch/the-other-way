import type { CountryId } from '../core/country';
import { shadeOf } from '../core/faces';

/** Colours for the 6×5 home interior. Visual only: no new culture claims. */
export interface HomeLook {
  wall: number;
  floor: number;
  rug: number;
  /** The door. */
  trim: number;
  pot: number;
}

const num = (hex: string) => parseInt(hex.slice(1), 16);
const dark = (n: number, k: number) => num(shadeOf(`#${n.toString(16).padStart(6, '0')}`, k));

export const HOME_LOOK: Record<CountryId, HomeLook> = {
  ethiopia: { wall: 0xd9a867, floor: 0xc4784a, rug: 0x8c4a32, trim: 0x8c2f39, pot: 0x2b1a12 },
  mexico: { wall: 0xe6c99a, floor: 0xc9a27a, rug: 0x9c3b3b, trim: 0x6a3a24, pot: 0xc45a3a },
  japan: { wall: 0xe7e0d4, floor: 0xd8c49a, rug: 0x6b4a2f, trim: 0x6b3a2a, pot: 0x3a2a1c },
  egypt: { wall: 0xe4d2a8, floor: 0xd2b48c, rug: 0x1f6f78, trim: 0x6a4a2a, pot: 0xc4a574 },
  philippines: { wall: 0xf0d8b0, floor: 0xc4a574, rug: 0x8c2f39, trim: 0x5a3a22, pot: 0x7a9a4a },
  vietnam: { wall: 0xe9dcc4, floor: 0xcbb892, rug: 0x3d6b4f, trim: 0x6b4a2f, pot: 0x4a6b3a },
};

export const wallSides = (wall: number) => ({ l: dark(wall, 0.28), r: dark(wall, 0.4) });
