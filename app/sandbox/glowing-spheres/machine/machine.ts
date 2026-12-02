import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { LIFT, RAIL, RAIL_DROP } from "./track";
import type { MachineMaterials } from "./materials";
import type { Simulation } from "./simulation";

const PANE = 0.22;

class RailCurve extends THREE.Curve<THREE.Vector3> {
  private readonly tangent = new THREE.Vector3();
  constructor(private readonly piece: Simulation["pieces"][number], private readonly side: number) {
    super();
  }
  getPoint(t: number, out = new THREE.Vector3()) {
    this.piece.local(t * this.piece.length, out, this.tangent);
    const { x, z } = this.tangent;
    return out.set(out.x - z * this.side * RAIL.halfGauge, -RAIL_DROP, out.z + x * this.side * RAIL.halfGauge);
  }
}

/** Two bare rails per piece, two frosted panes and a lift plate, all floating. */
export function createMachine({ pieces, lift }: Simulation, { chrome, aluminum, glass }: MachineMaterials) {
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = material !== glass;
    parent.add(mesh);
    return mesh;
  };
  const paneY = (body: number) => body - 1 - PANE / 2;
  const tracks = pieces.map((piece) => {
    const track = new THREE.Group();
    track.position.copy(piece.center);
    group.add(track);
    if (piece.kind === "pane") {
      // Panes stop short of the lift plate, which covers the rest of their run.
      const from = LIFT.x + LIFT.half + 0.1;
      const to = Math.max(piece.start.x, piece.start.x + piece.heading.x * piece.length);
      const pane = add(new RoundedBoxGeometry(to - from, PANE, 3, 4, 0.06), glass, track);
      pane.position.set((from + to) / 2 - piece.center.x, -1 - PANE / 2, 0);
      return track;
    }
    for (const side of [-1, 1]) {
      const curve = new RailCurve(piece, side);
      add(new THREE.TubeGeometry(curve, piece.kind === "circle" ? 256 : 1, RAIL.radius, 32), chrome, track);
      for (const t of [0, 1]) {
        add(new THREE.SphereGeometry(RAIL.radius, 32, 24), chrome, track).position.copy(curve.getPoint(t));
      }
    }
    return track;
  });
  const plate = add(new RoundedBoxGeometry(LIFT.half * 2, PANE, LIFT.half * 2, 4, 0.1), aluminum, group);
  plate.position.set(LIFT.x, 0, LIFT.z);

  return {
    group,
    sync() {
      tracks.forEach((track, i) => track.quaternion.copy(pieces[i].pose));
      plate.position.y = paneY(lift.height);
    },
    dispose() {
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
    },
  };
}
