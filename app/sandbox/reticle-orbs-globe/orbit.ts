export const MAX_ORBS = 5;

export interface Phone { x: number; y: number; width: number; height: number; round: number }
/** Where an orb is, how large, and which way it is turned: column by column, what was across, down and toward the reader. */
export interface Placed { x: number; y: number; z: number; radius: number; arcs: number; spin: number[]; look: number; seek: number; found: number; /** How far it has turned blue. */ blue: number }
