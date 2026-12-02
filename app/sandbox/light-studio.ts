import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export function createLightStudio(pmrem: THREE.PMREMGenerator, plane: THREE.PlaneGeometry) {
  const room = new RoomEnvironment();
  const reflection = pmrem.fromScene(room, 0.06);
  room.dispose();

  const group = new THREE.Group();
  const surface = new THREE.MeshBasicMaterial({ color: "#f4f4f3", toneMapped: false });
  const ground = new THREE.Mesh(plane, surface);
  ground.rotation.x = -Math.PI / 2;

  const cast = new THREE.ShadowMaterial({
    color: "#26282e", depthWrite: false, shadowSide: THREE.BackSide, toneMapped: false,
  });
  const catcher = new THREE.Mesh(plane, cast);
  catcher.rotation.copy(ground.rotation);
  catcher.position.y = 0.001;
  catcher.receiveShadow = true;

  // A compact contact shadow anchors the rolling sphere inside the softer cast shadow.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const falloff = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  falloff.addColorStop(0, "rgba(25, 25, 28, 1)");
  falloff.addColorStop(0.25, "rgba(25, 25, 28, 0.7)");
  falloff.addColorStop(0.65, "rgba(25, 25, 28, 0.18)");
  falloff.addColorStop(1, "rgba(25, 25, 28, 0)");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 128, 128);
  const contactMap = new THREE.CanvasTexture(canvas);
  contactMap.colorSpace = THREE.SRGBColorSpace;
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.8),
    new THREE.MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false, toneMapped: false }),
  );
  contact.rotation.copy(ground.rotation);
  contact.position.y = 0.003;
  contact.renderOrder = 1;
  group.add(ground, catcher, contact);
  return {
    group, reflection, cast, contact,
    dispose() {
      reflection.dispose();
      surface.dispose();
      cast.dispose();
      contact.geometry.dispose();
      contact.material.dispose();
      contactMap.dispose();
    },
  };
}
