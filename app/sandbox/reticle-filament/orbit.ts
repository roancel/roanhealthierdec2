export const MAX_ORBS = 5;

export interface Phone { x: number; y: number; width: number; height: number; round: number }
/** Where an orb is, how large, and which way it is turned: column by column, what was across, down and toward the reader. */
export interface Placed { x: number; y: number; z: number; radius: number; arcs: number; spin: number[]; look: number; seek: number; found: number; /** How far it has turned blue. */ blue: number; /** How far its rings of dots have fanned apart (0 one ring, 1 three). */ spread?: number; /** Its thinking trace: how far through the pulse (0, none), and which way the tag lies (radians, on the screen). */ pulse?: number; pulseDir?: number; /** How far the gradient under it is slid (pixels), to set its band where wanted at rest. */ band?: [number, number] }
