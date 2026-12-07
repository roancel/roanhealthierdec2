import * as THREE from "three";
import { MAX_ORBS, type Phone, type Placed } from "./orbit";
import { fragment, vertex } from "./shader";

/** Draws the page's charts and the orbs over them. Null where the browser cannot. */
export function createOrbScene(canvas: HTMLCanvasElement, overlay = false) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance", alpha: overlay, premultipliedAlpha: true });
    if (overlay) renderer.setClearColor(0x000000, 0);
  } catch {
    return null;
  }
  const orbs = Array.from({ length: MAX_ORBS }, () => new THREE.Vector4());
  const arcs = new Array<number>(MAX_ORBS).fill(0);
  const looks = new Array<number>(MAX_ORBS).fill(0);
  const seeks = new Array<number>(MAX_ORBS).fill(0);
  const founds = new Array<number>(MAX_ORBS).fill(0);
  const blues = new Array<number>(MAX_ORBS).fill(0);
  const spreads = new Array<number>(MAX_ORBS).fill(0);
  const pulses = new Array<number>(MAX_ORBS).fill(0);
  const pulseDirs = new Array<number>(MAX_ORBS).fill(0);
  const bands = Array.from({ length: MAX_ORBS }, () => new THREE.Vector2());
  const tones = Array.from({ length: MAX_ORBS }, () => new THREE.Vector2(1, 1));
  const clears = new Array<number>(MAX_ORBS).fill(0);
  /** Six a ball (at most twelve circles; the first six may be lit). */
  const circleLit = new Array<number>(MAX_ORBS * 6).fill(0);
  const spins = Array.from({ length: MAX_ORBS }, () => new THREE.Matrix3());
  const page = new THREE.Vector2();
  let empty = false;
  const dashIn = new THREE.Vector4();
  const uniforms: Record<string, { value: unknown }> = { uSheet: { value: null }, uWords: { value: null }, uPage: { value: page }, uOrbs: { value: orbs }, uArcs: { value: arcs }, uSpin: { value: spins }, uLook: { value: looks }, uSeek: { value: seeks }, uFound: { value: founds }, uBlue: { value: blues }, uRingSpread: { value: spreads }, uPulse: { value: pulses }, uPulseDir: { value: pulseDirs }, uBandShift: { value: bands }, uOrbTone: { value: tones }, uClear: { value: clears }, uCircleLit: { value: circleLit }, uPhoneAt: { value: new THREE.Vector2() }, uPhoneHalf: { value: new THREE.Vector2() }, uCount: { value: 0 }, uRatio: { value: 1 }, uFade: { value: new THREE.Vector2() }, uPan: { value: new THREE.Vector2() }, uPreview: { value: new THREE.Vector4() }, uDashIn: { value: dashIn }, uPreviewCentre: { value: new THREE.Vector2() } };
  for (const name of ["uDay", "uScale", "uVeil", "uOpacity", "uEdges", "uReveal", "uPhoneRound", "uUnit", "uStrength", "uFalloff", "uHaze", "uSpill", "uBounce", "uShadow", "uAmbient", "uSolid", "uReflect", "uMagnify", "uPaperGradient", "uPaperMidAt", "uPaperFadeAt", "uPaperAngle", "uOrbSat", "uOrbBright", "uGloss", "uGlossSize", "uGlossAngle", "uGlossOut", "uGlossRim", "uDispersionEdge", "uGlossSoft", "uWobble", "uWobbleScale", "uWobbleStretch", "uGradPhase", "uGradInner", "uInkOver", "uRimShade", "uEdgeHold", "uWordsOn", "uExport", "uWallEdge", "uWallEdgeWidth", "uWall", "uWallLine", "uWallDark", "uWallHaze", "uSoftbox", "uSoftboxSize", "uTexture", "uTextureScale", "uEdgeGlow", "uEdgeGlowWidth", "uIor", "uDispersion", "uInkAmount", "uHeight", "uBow", "uReach", "uSoft", "uGather", "uFringe", "uBand", "uShowLine", "uWeight", "uReticle", "uCubeOn", "uCubeSize", "uOrbFade", "uTime", "uScreen", "uScreenTint", "uScreenGlow", "uFilRing", "uFilGlass", "uFilTubes", "uFilOn", "uFilR", "uFilWire", "uFilTicks", "uFilTickLen", "uFilPoles", "uFilBend", "uArcStart", "uArcLen", "uDashScale", "uWorldX", "uWorldY", "uStacked", "uOverlay", "uResearch", "uUnderGlow", "uPageInk", "uPageBlur", "uPreviewSpan", "uPreviewOrb", "uHideField", "uGridOn", "uGridOpacity", "uGridSize", "uGridWeight", "uOrbsFull", "uRingDots", "uRingRadius", "uRingDot", "uRingTilt", "uCircles", "uCircleRing", "uCircleSize", "uDialAlpha", "uDialScale", "uDialHead", "uDialEmblem", "uDialRadiusA", "uDialRadiusAng", "uDialCheckA", "uDialCheckS", "uDialMarkA", "uDialMarkRot", "uDialMarkS", "uDialLogoA", "uDialLogoS", "uDialWeight", "uAxisFrom", "uAxisTo", "uCrossStyle", "uDotsOn", "uDotPhase", "uArcsOn", "uArcFrom", "uArcTo", "uDotCycle", "uDotTravel", "uCrossFrom", "uCrossTo", "uFilStyle", "uHexCenter", "uHexTurn", "uHexGap", "uHexGlass", "uHexTube", "uHexBend", "uHexShine", "uHexEdge", "uHexFrost", "uHexShape", "uEnvKind", "uPrismGlowAmount", "uPrismRim", "uPrismStreaks", "uPrismSpacing", "uPrismSharp", "uIridescence", "uGradScale", "uGradProfile", "uGradShoulder", "uGradBlue", "uHorizonSplit", "uHorizonHold", "uStripCore", "uStripReach", "uStripLower", "uStripSoft", "uStripSliver", "uStripSliverAt", "uStripSliverWidth", "uGradSoft", "uGradBandAt", "uGradBandWidth", "uGradBandGlow", "uEnvRefract", "uEnvReflect", "uEnvPeriod", "uEnvSharp", "uEnvAngle", "uEnvDepth", "uEnvDispersion", "uEnvDrift"]) uniforms[name] = { value: 1 };
  for (const name of ["uPageInkColor", "uWallEdgeColor", "uPaperTop", "uPaperMid", "uPaperBottom", "uPaperBelow", "uPaper", "uPhone", "uCharts", "uAccent", "uBody", "uInk", "uLine", "uLamp", "uLampColor", "uCubeColor", "uScreenColor", "uRollColor", "uFilColor", "uEnvLight", "uEnvDark", "uPrismLow", "uPrismHigh", "uPrismGlow", "uHorizonSkyFar", "uHorizonGroundFar", "uStripDark", "uStripNavy", "uStripBlue", "uStripSliverColor", "uDialTrailA", "uDialTrailS", "uDialAccent", "uDialInk", "uGradTop", "uGradBottom", "uGradBand"]) uniforms[name] = { value: new THREE.Vector3() };
  uniforms.uOverlay.value = overlay ? 1 : 0;
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms, depthTest: false, transparent: overlay, premultipliedAlpha: true });
  const geometry = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const eye = new THREE.Camera();
  let [before, pace, eased, fine] = [performance.now(), 16.7, 0, 1];
  let sheet: THREE.CanvasTexture | null = null;
  let words: THREE.CanvasTexture | null = null;

  return {
    maxTexture: renderer.capabilities.maxTextureSize,
    setSheet(print: HTMLCanvasElement) {
      sheet?.dispose();
      sheet = new THREE.CanvasTexture(print);
      sheet.flipY = false;
      sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping;
      sheet.minFilter = THREE.LinearMipmapLinearFilter;
      sheet.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      uniforms.uSheet.value = sheet;
    },
    /** The headline and prompt as drawn for the glass to bend (words-layer); again, once redrawn. */
    setWords(drawn: HTMLCanvasElement) {
      if (words?.image !== drawn) {
        words?.dispose();
        words = new THREE.CanvasTexture(drawn);
        words.flipY = false;
        words.premultiplyAlpha = true;
        words.minFilter = THREE.LinearMipmapLinearFilter;
        words.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        uniforms.uWords.value = words;
      }
      words.needsUpdate = true;
    },
    /** A flat look at the backdrop in a corner: rect (left, top, width, height) from the middle of the page, and the place it centres on; width 0 hides it. */
    setPreview(rect: [number, number, number, number], centre: [number, number]) {
      (uniforms.uPreview.value as THREE.Vector4).set(...rect);
      (uniforms.uPreviewCentre.value as THREE.Vector2).set(...centre);
    },
    /** How far the research has slid, in pixels. */
    setPan(x: number, y: number) {
      (uniforms.uPan.value as THREE.Vector2).set(x, y);
    },
    draw(list: Placed[], phone: Phone, width: number, height: number, fade: [number, number], numbers: Record<string, number>, colors: Record<string, number[]>) {
      if (!sheet) return;
      // Over the page with nothing on it: cleared once, then left alone (it was a full-screen pass every frame for nothing).
      if (overlay && !list.length) {
        if (!empty) renderer.clear();
        empty = true;
        return;
      }
      empty = false;
      // Where it cannot keep up, a little less fine.
      const now = performance.now();
      const took = now - before;
      before = now;
      if (took < 120 && list.length) pace += (took - pace) * 0.04;
      if (pace > 18.2 && now - eased > 1200 && fine > 0.6) {
        fine -= 0.1;
        eased = now;
        pace = 16.7;
      } else if (pace < 15 && now - eased > 3000 && fine < 1) {
        // Keeping up again (still, or a lighter page): back toward full.
        fine = Math.min(1, fine + 0.1);
        eased = now;
      }
      // As fine as the screen, up to 2 device pixels to a CSS pixel: hairlines at the glass's edge stay crisp on a Retina screen.
      const ratio = Math.max(1, Math.min(devicePixelRatio, 2) * fine);
      if (page.x !== width || page.y !== height || renderer.getPixelRatio() !== ratio) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        page.set(width, height);
      }
      uniforms.uRatio.value = canvas.width / width;
      (uniforms.uFade.value as THREE.Vector2).set(...fade);
      (uniforms.uPhoneAt.value as THREE.Vector2).set(phone.x - width / 2, phone.y - height / 2);
      (uniforms.uPhoneHalf.value as THREE.Vector2).set(phone.width / 2, phone.height / 2);
      for (const [name, value] of Object.entries(numbers)) uniforms[name].value = value;
      for (const [name, value] of Object.entries(colors)) {
        const u = uniforms[name].value as THREE.Vector3 | THREE.Vector4;
        u.fromArray(value);
      }
      uniforms.uCount.value = list.length;
      list.forEach((orb, i) => {
        orbs[i].set(orb.x - width / 2, orb.y - height / 2, orb.radius, orb.z);
        arcs[i] = orb.arcs;
        spins[i].fromArray(orb.spin);
        looks[i] = orb.look;
        seeks[i] = orb.seek;
        founds[i] = orb.found;
        blues[i] = orb.blue;
        spreads[i] = orb.spread ?? 0;
        pulses[i] = orb.pulse ?? 0;
        pulseDirs[i] = orb.pulseDir ?? 0;
        bands[i].set(...(orb.band ?? [0, 0]));
        clears[i] = orb.clear ?? 0;
        for (let k = 0; k < 6; k++) circleLit[i * 6 + k] = orb.circleLit?.[k] ?? 0;
        tones[i].set(...(orb.tone ?? [Number(numbers.uOrbSat ?? 1), Number(numbers.uOrbBright ?? 1)]));
      });
      renderer.render(scene, eye);
    },
    destroy() {
      sheet?.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
