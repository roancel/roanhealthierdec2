// The two upper wards stop at successive structural bays. The plant enclosure
// above them forms the first, shallower setback of the continuous roof profile.
export function terracedBayCount(level: number) {
  if (level === 5) return 6;
  if (level === 4) return 7;
  return 12;
}

export const terracedLiftWidth = 1.86;

// Each car sits half a shaft-width to the right of its bay's left column.
export const terracedLifts = [2, 5, 8, 11].map(bay => ({
  bay,
  x: -30 + bay * 5 + terracedLiftWidth / 2,
  z: 4.8,
  floors: [0, 1, 2, 3, 4, 5].filter(level => bay < terracedBayCount(level)).length,
}));
export const lowestTerraceLevel = 4;
export const terraceSlabThickness = 0.21;

export function terracedRoof(floorY: (level: number) => number): [number, number][] {
  const high = floorY(6);
  return [
    [-31.5, high + 1.8], [-5.8, high + 1.8],
    [-5.2, high], [0, high],
    [1.05, floorY(5)], [5.6, floorY(5)],
    [6.65, floorY(lowestTerraceLevel)], [31.5, floorY(lowestTerraceLevel)],
  ];
}
