export const MAX_ORBS = 5;

export interface Phone { x: number; y: number; width: number; height: number; round: number }
export interface Orbit { count: number; size: number; across: number; tilt: number; depth: number; perspective: number; start: number; drop: number }
export interface Placed { x: number; y: number; z: number; radius: number; arcs: number }

/** Around the phone and in depth: from the right to the front, off to the left and away behind it. */
export function place(i: number, turned: number, o: Orbit, phone: Phone): Placed {
  const unit = phone.height / 768;
  const angle = (o.start * Math.PI) / 180 + turned + (i / Math.round(o.count)) * Math.PI * 2;
  const z = Math.sin(angle) * o.depth;
  const near = 1 / (1 - (z / o.depth) * o.perspective);
  return {
    x: phone.x + Math.cos(angle) * o.across * unit * near ** 0.35,
    y: phone.y + (o.drop + Math.sin(angle) * o.tilt) * unit,
    z: z * unit,
    radius: o.size * unit * near,
    arcs: turned,
  };
}
