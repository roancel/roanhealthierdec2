import * as T from "three";
import { bodyRadius, createSphero } from "../sphero-model";
import { floorY, pitch, promenade, stories } from "./building";
import { roundedFurniture } from "./gradient/curves";

interface TrafficLayout {
  floors: number;
  lifts: { x: number; z: number; floors: number }[];
  laneSpacing?: number;
  walkersPerFloor?: number;
  figureScale?: number;
  liftWidth?: number;
  liftCornerRadius?: number;
  renderLayer?: number;
  contactMaterial?: T.Material;
  ramp: T.Vector3[];
  galleryScale?: (level: number) => number;
  conversationAt?: T.Vector3;
}
const originalLayout: TrafficLayout = { floors: stories, lifts: [{ x: 32.19, z: 3, floors: stories }], laneSpacing: 18.5, ramp: promenade };

export function createTraffic(
  scene: T.Scene, shell: T.MeshStandardMaterial, blueprint = false, layout = originalLayout,
) {
  const geometry = new T.SphereGeometry(1, 24, 16);
  const paintedHeads = (blueprint ? ["#000000"] : ["#ed6750", "#366cba", "#efb632", "#288d83", "#9471ba", "#df839c"]).map(
    (color) => new T.MeshStandardMaterial({ color, roughness: 0.48 }),
  );
  const finishes = [shell, ...paintedHeads];
  const remaining: T.MeshStandardMaterial[] = [];
  const size = layout.figureScale ?? 0.255;
  const vehicles: {
    move: (time: number, p: T.Vector3) => void;
    group: T.Group;
    body: T.Mesh;
    head: T.Mesh;
    reach: number;
  }[] = [];

  const footprint = layout.contactMaterial ? new T.PlaneGeometry(2.35, 1.83).rotateX(-Math.PI / 2) : null;
  function assignLayer(group:T.Group) {
    if (layout.renderLayer === undefined) return;
    group.traverse(child => {
      child.layers.set(layout.renderLayer!);
      if (child instanceof T.Mesh && child.material !== layout.contactMaterial) {
        const m=child.material as T.Material;
        m.stencilWrite = true;
        m.stencilRef = 1;
        m.stencilFunc = T.AlwaysStencilFunc;
        m.stencilZPass = T.ReplaceStencilOp;
      }
    });
  }
  function createVehicle() {
    // Draw without replacement so every finish appears in the crowd.
    if (remaining.length === 0) remaining.push(...finishes);
    const index = Math.floor(Math.random() * remaining.length);
    const [headMaterial] = remaining.splice(index, 1);
    const { body, head } = createSphero(geometry, shell, headMaterial);
    const group = new T.Group();
    group.add(body, head);
    if (footprint && layout.contactMaterial) {
      const shadow=new T.Mesh(footprint,layout.contactMaterial);
      shadow.position.y=.055;
      group.add(shadow);
    }
    group.scale.setScalar(size);
    assignLayer(group);
    return { group, body, head, reach: head.position.y - bodyRadius };
  }

  function add(move: (time: number, p: T.Vector3) => void) {
    const vehicle = createVehicle();
    scene.add(vehicle.group);
    vehicles.push({ ...vehicle, move });
  }

  // Unfold the route and reflect it at the ends so both lanes stay on the deck.
  const route = new T.CurvePath<T.Vector3>();
  for (let i = 1; i < layout.ramp.length; i++)
    route.add(new T.LineCurve3(layout.ramp[i - 1], layout.ramp[i]));
  const length = route.curves.length ? route.getLength() : 0;
  for (let i = 0; length > 0 && i < 14; i++) {
    add((time, p) => {
      const u = ((i + 0.25) / 14 + time / ((length * 2) / 1.55)) % 1;
      p.copy(route.getPoint(1 - Math.abs(2 * u - 1)));
      p.z += 0.33 * Math.tanh(25 * Math.sin(2 * Math.PI * u));
    });
  }
  for (let level = 0; level < layout.floors; level++) {
    const scale = layout.galleryScale?.(level) ?? 1;
    const count = layout.walkersPerFloor ?? 3;
    const spacing = (layout.laneSpacing ?? 60 / count) * scale;
    const floorCenter = -30 + 29.5 * scale;
    const reach = layout.walkersPerFloor ? spacing * 0.25 : 8.4 * scale;
    for (let lane = 0; lane < count; lane++) {
      const middle = floorCenter + (lane - (count - 1) / 2) * spacing;
      const phase = lane * 1.83 + level * 2.3;
      add((time, p) =>
        p.set(
          middle + reach * Math.sin(time * (0.14 + lane * 0.018) + phase),
          floorY(level),
          2.68 + 0.13 * lane,
        ),
      );
    }
  }

  const conversation = new T.Group();
  conversation.name = "Terrace conversation";
  const speakers: { head: T.Mesh; direction: number; reach: number }[] = [];
  if (layout.conversationAt) {
    conversation.position.copy(layout.conversationAt);
    scene.add(conversation);
    for (const direction of [1, -1]) {
      const { body, head } = createSphero(geometry, shell, paintedHeads[0]);
      const figure = new T.Group();
      figure.scale.setScalar(size);
      figure.position.x = -direction * 0.8;
      figure.add(body, head);
      conversation.add(figure);
      speakers.push({ head, direction, reach: head.position.y - body.position.y });
    }
  }

  const deckWidth = (layout.liftWidth ?? 1.66) - 0.01;
  const platformGeometry = layout.liftCornerRadius
    ? roundedFurniture(deckWidth, 0.15, 1.3, layout.liftCornerRadius, 0.018)
    : new T.BoxGeometry(deckWidth, 0.15, 1.3);
  const platformMaterial = new T.MeshStandardMaterial({ color: blueprint ? "#000000" : "#ec542e" });
  const lifts = layout.lifts.map(({ x, z, floors }, index) => {
    const car = new T.Group();
    car.name = `Sphero lift ${index + 1}`;
    const platform = new T.Mesh(platformGeometry, platformMaterial);
    platform.position.y = -0.076;
    car.add(platform, createVehicle().group);
    car.position.set(x, floorY(0), z);
    assignLayer(car);
    scene.add(car);
    const topStop = floors - 1;
    // Stagger departures, including direction, across the elevation.
    const phase = index * 2 * topStop / layout.lifts.length;
    return { car, topStop, phase };
  });
  const ahead = new T.Vector3(),
    lean = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);

  return {
    update(time: number) {
      for (const { move, group, body, head, reach } of vehicles) {
        move(time, group.position);
        move(time + 0.09, ahead);
        lean.subVectors(ahead, group.position);
        lean.y = 0;
        lean.multiplyScalar(1 / size);
        lean.y = reach;
        lean.normalize();
        head.position.copy(body.position).addScaledVector(lean, reach);
        head.quaternion.setFromUnitVectors(up, lean);
        body.rotation.z = -group.position.x / size;
      }
      // A turn includes a quiet beat before the other figure answers.
      for (const [index, { head, direction, reach }] of speakers.entries()) {
        const turn = time % 5.6 - index * 2.8;
        let nod = 0;
        if (turn >= 0 && turn < 2.2) {
          const phase = turn / 2.2;
          const beats = index === 0 ? 3 : 2;
          nod = Math.sin(Math.PI * phase) ** 2 * Math.sin(Math.PI * beats * phase) ** 2;
        }
        const lean = direction * (0.19 + 0.64 * nod);
        head.position.set(reach * Math.sin(lean), bodyRadius + reach * Math.cos(lean), 0);
      }
      for (const { car, topStop, phase } of lifts) {
        const trip = (time / 2.8 + phase) % (2 * topStop);
        const level = topStop - Math.abs(trip - topStop);
        const stop = Math.floor(level);
        car.position.y = floorY(stop) + pitch * T.MathUtils.smootherstep(level - stop, 0.18, 0.82);
      }
    },
    dispose() {
      conversation.removeFromParent();
      geometry.dispose();
      paintedHeads.forEach((material) => material.dispose());
      for (const { car } of lifts) car.removeFromParent();
      footprint?.dispose();
      platformGeometry.dispose();
      platformMaterial.dispose();
    },
  };
}
