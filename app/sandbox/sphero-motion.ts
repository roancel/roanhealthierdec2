import { MathUtils, Quaternion, Vector3, type Mesh } from "three";

const loopSeconds = 7.2;
const circleStart = 2.3;
const circleEnd = 5.8;
const up = new Vector3(0, 1, 0);
const zAxis = new Vector3(0, 0, 1);

function progress(time: number, start: number, end: number) {
  return MathUtils.smootherstep(time, start, end);
}

export function createSpheroMotion(body: Mesh, head: Mesh) {
  const radius = body.position.y;
  const headReach = head.position.y - radius;
  // At this radius a no-slip lap returns the shell to its entry orientation.
  const lapRadius = Math.sqrt(3) * radius;
  const lapAxis = new Vector3(lapRadius / radius, 1, 0).normalize();
  const turn = new Quaternion();
  const entryRoll = new Quaternion().setFromAxisAngle(zAxis, -lapRadius / radius);
  const ahead = new Vector3();

  function sample(time: number, position: Vector3) {
    const t = time % loopSeconds;
    if (t >= circleStart && t < circleEnd) {
      const u = (t - circleStart) / (circleEnd - circleStart);
      // Ease into the lap, cruise around its middle, then ease to a stop.
      const angle = 2 * Math.PI * u - Math.sin(2 * Math.PI * u);
      position.set(lapRadius * Math.cos(angle), radius, lapRadius * Math.sin(angle));
      return angle;
    }
    const x = -progress(t, 0.3, 1.02)
      + 2 * progress(t, 1.08, 2.16)
      - progress(t, circleEnd + 0.05, 6.65);
    position.set(x * lapRadius, radius, 0);
    return 0;
  }

  return (seconds: number) => {
    const angle = sample(seconds, body.position);
    if (angle) {
      // In the frame turning with the path, the rolling axis is constant.
      body.quaternion.setFromAxisAngle(up, -angle)
        .multiply(turn.setFromAxisAngle(lapAxis, 2 * angle))
        .multiply(entryRoll);
    } else {
      body.quaternion.setFromAxisAngle(zAxis, -body.position.x / radius);
    }

    // Anticipate starts and reversals while keeping the head on a fixed-radius arc.
    sample(seconds + 0.14, ahead);
    ahead.sub(body.position);
    ahead.y = headReach;
    ahead.normalize();
    head.position.copy(body.position).addScaledVector(ahead, headReach);
    head.quaternion.setFromUnitVectors(up, ahead);
  };
}
