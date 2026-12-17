export type WheelColor = 'red' | 'green' | 'yellow' | 'brown' | 'white';

export const WHEEL_COLOR_IDS: readonly WheelColor[] = [
  'red',
  'green',
  'yellow',
  'brown',
  'white',
] as const;

export interface WheelSlice {
  id: WheelColor;
  label: string;
  hex: string;
  borderHex: string;
  textHex: string;
  swatchClass: string;
}

// Equal 72° visual slices for all 5 colors.
export const WHEEL_SLICES: readonly WheelSlice[] = [
  {
    id: 'red',
    label: 'Vermelho',
    hex: '#DC2626',
    borderHex: '#B91C1C',
    textHex: '#FFFFFF',
    swatchClass: 'bg-[#DC2626]',
  },
  {
    id: 'green',
    label: 'Verde',
    hex: '#16A34A',
    borderHex: '#15803D',
    textHex: '#FFFFFF',
    swatchClass: 'bg-[#16A34A]',
  },
  {
    id: 'yellow',
    label: 'Amarelo',
    hex: '#EAB308',
    borderHex: '#CA8A04',
    textHex: '#18181B',
    swatchClass: 'bg-[#EAB308]',
  },
  {
    id: 'brown',
    label: 'Castanho',
    hex: '#78350F',
    borderHex: '#451A03',
    textHex: '#FFFFFF',
    swatchClass: 'bg-[#78350F]',
  },
  {
    id: 'white',
    label: 'Branco',
    hex: '#FFFFFF',
    borderHex: '#D4D4D8',
    textHex: '#18181B',
    swatchClass: 'bg-white border border-zinc-300',
  },
] as const;

export const SLICE_ANGLE_DEG = 360 / WHEEL_SLICES.length; // 72°

// Hidden probability weights (1-5 scale) — never exposed in the public UI.
export const HIDDEN_WEIGHTS: Record<WheelColor, number> = {
  red: 5,
  green: 5,
  yellow: 4,
  brown: 2,
  white: 1,
};

export const TOTAL_WEIGHT = Object.values(HIDDEN_WEIGHTS).reduce(
  (acc, weight) => acc + weight,
  0,
);

function getSecureUnitRandom(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return buffer[0] / 4294967296;
  }
  return Math.random();
}

export function pickWeightedColor(): WheelSlice {
  let cursor = getSecureUnitRandom() * TOTAL_WEIGHT;
  for (const slice of WHEEL_SLICES) {
    const weight = HIDDEN_WEIGHTS[slice.id];
    if (cursor < weight) {
      return slice;
    }
    cursor -= weight;
  }
  return WHEEL_SLICES[0];
}

export function getSliceById(id: WheelColor): WheelSlice {
  return WHEEL_SLICES.find((slice) => slice.id === id) ?? WHEEL_SLICES[0];
}

/**
 * Computes a smooth clockwise rotation target so the winning slice
 * stops unambiguously under the top pointer (0° / 12 o'clock).
 */
export function computeTargetRotation(
  currentRotationDeg: number,
  winningColor: WheelColor,
): number {
  const sliceIndex = WHEEL_SLICES.findIndex((s) => s.id === winningColor);
  const safeIndex = sliceIndex >= 0 ? sliceIndex : 0;

  const sliceCenterLocal = safeIndex * SLICE_ANGLE_DEG + SLICE_ANGLE_DEG / 2;
  // Keep a 12-degree safety margin away from the 72-degree slice borders.
  const maxOffset = SLICE_ANGLE_DEG / 2 - 12; // 24°
  const jitter = (getSecureUnitRandom() * 2 - 1) * maxOffset;
  const targetLocalAngle = sliceCenterLocal + jitter;

  const targetModRotation = (360 - (targetLocalAngle % 360) + 360) % 360;
  const currentMod = ((currentRotationDeg % 360) + 360) % 360;
  const forwardDelta = (targetModRotation - currentMod + 360) % 360;

  const extraTurns = 6 + Math.floor(getSecureUnitRandom() * 3); // 6..8 full turns
  return currentRotationDeg + extraTurns * 360 + forwardDelta;
}

export function getSliceIndexAtRotation(rotationDeg: number): number {
  const pointerLocalAngle = (360 - (((rotationDeg % 360) + 360) % 360)) % 360;
  return Math.floor(pointerLocalAngle / SLICE_ANGLE_DEG) % WHEEL_SLICES.length;
}
