import * as T from "three";
import type { GradientSky } from "./gradient/sky";
import { Reflector } from "three/addons/objects/Reflector.js";

const atmosphere = `
  uniform sampler2D panorama;
  float longitude(vec3 ray){return atan(ray.z,ray.x)/6.2831853+.77;}
  vec3 twilight(vec3 sky){
    float cool=1.-smoothstep(.44,.96,max(sky.r,max(sky.g,sky.b)));
    return sky*mix(vec3(.89,.88,.97),vec3(.50,.74,1.30),cool);
  }
  vec3 horizon(vec3 direction){
    float sun=exp(17.*(cos((longitude(direction)-.595)*6.2831853)-1.));
    return mix(vec3(.245,.285,.375),vec3(.63,.48,.37),sun);
  }
  float air(float metres){return 1.-exp(-pow(max(0.,metres)*.00175,1.48));}
`;

function districtRandom() {
  let seed = 119327;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Only the sky is at infinity. Streets, rooftops and windows occupy world space.
export function buildTowerHorizon(scene: T.Scene, invalidate: () => void, manager: T.LoadingManager) {
  const district = new T.Group();
  district.name = "Distant city";
  scene.add(district);
  const skyMap = new T.TextureLoader(manager).load("/tower/dusk-sky.webp", () => {
    if (district.parent) invalidate();
  });
  skyMap.colorSpace = T.SRGBColorSpace;
  skyMap.wrapS = T.RepeatWrapping;
  const skyMaterial = new T.ShaderMaterial({
    uniforms: { panorama: { value: skyMap } },
    depthWrite: false,
    toneMapped: false,
    side: T.BackSide,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      ${atmosphere}
      void main(){
        vec3 d=normalize(ray);
        float latitude=asin(clamp(d.y,0.,1.))/3.14159265+.5;
        float v=(latitude-.46875)/.53125;
        vec3 cloud=twilight(texture2D(panorama,vec2(longitude(d),v)).rgb);
        gl_FragColor=vec4(mix(horizon(d),cloud,smoothstep(.005,.065,d.y)),1.);
        #include <colorspace_fragment>
      }`,
  });
  const domeGeometry = new T.SphereGeometry(1, 48, 32);
  const dome = new T.Mesh(domeGeometry, skyMaterial);
  dome.frustumCulled = false;
  dome.renderOrder = -20;
  district.add(dome);

  const maps = ["city-glass", "city-masonry", "city-residential", "city-ribbon"].map((name) => {
    const map = new T.TextureLoader(manager).load("/tower/" + name + ".webp", () => {
      if (district.parent) invalidate();
    });
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  });
  const roofs = ["roof-membrane", "roof-gravel", "roof-zinc", "city-streets"].map((name) => {
    const map = new T.TextureLoader(manager).load("/tower/" + name + ".webp", () => {
      if (district.parent) invalidate();
    });
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    return map;
  });
  const cityMaterial = new T.ShaderMaterial({
    uniforms: {
      panorama: { value: skyMap },
      felt: { value: roofs[0] },
      gravel: { value: roofs[1] },
      zinc: { value: roofs[2] },
      glazing: { value: maps[0] },
      masonry: { value: maps[1] },
      homes: { value: maps[2] },
      ribbon: { value: maps[3] },
    },
    vertexShader: `
      varying vec2 metres,roofUV;
      varying vec3 face,world;
      varying float kind, depth, orientation;
      void main(){
        vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        metres=uv*vec2(abs(normal.x)>.5?span.z:span.x,span.y);
        roofUV=uv;face=normal;world=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        kind=instanceColor.r;
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        orientation=dot(n,normalize(vec3(.85,.28,.26)));
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
        depth=-mv.z;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      ${atmosphere}
      uniform sampler2D glazing,masonry,homes,ribbon,felt,gravel,zinc;
      varying vec2 metres,roofUV;
      varying vec3 face,world;
      varying float kind,depth,orientation;
      void main(){
        vec2 st=metres/vec2(21.,18.);
        vec3 col;
        if(kind<.2)col=texture2D(glazing,st).rgb;
        else if(kind<.45)col=texture2D(masonry,st).rgb;
        else if(kind<.70)col=texture2D(homes,st).rgb;
        else col=texture2D(ribbon,st).rgb;
        col*=vec3(.84,.90,1.10)*(.64+.34*orientation);
        if(face.y>.5){
          col=kind<.34?texture2D(felt,roofUV).rgb:(kind<.66?texture2D(gravel,roofUV).rgb:texture2D(zinc,roofUV).rgb);
          col*=vec3(.55,.64,.75);
        }
        if(face.y<.5)col*=mix(.63,1.,smoothstep(0.,2.3,metres.y));
        col=mix(col,horizon(world-cameraPosition),air(depth));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const rand = districtRandom(),
    pose = new T.Object3D();
  const entries: { matrix: T.Matrix4; kind: number }[] = [];
  function mass(x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, kind: number) {
    pose.position.set(x, y, z);
    pose.rotation.y = yaw;
    pose.scale.set(w, h, d);
    pose.updateMatrix();
    entries.push({ matrix: pose.matrix.clone(), kind });
  }
  // Low quay blocks in front, larger towers grouped in distinct neighborhoods behind them.
  for (let row = 0; row < 15; row++) {
    const z = -98 - row * 32;
    for (let x = -330; x < 320; ) {
      const w = 7 + rand() * 14,
        d = 7 + rand() * 8;
      const cluster = 0.5 + 0.5 * Math.sin(x * 0.038 + row * 0.49);
      const high = row > 2 && row < 8 && cluster > 0.62 && rand() > 0.62;
      const h = row < 2 ? 5 + rand() * 7 : 6 + rand() * 11 + (high ? 10 + rand() * 18 : 0);
      const cx = x + w * 0.5,
        cz = z + rand() * 4.6,
        yaw = 0.065 * Math.sin(row * 1.73),
        kind = rand();
      mass(cx, h * 0.5, cz, w, h, d, yaw, kind);
      if (high || rand() > 0.64) {
        const cap = high ? 2.2 + rand() * 3.1 : 0.8 + rand() * 1.1;
        mass(cx, h + cap * 0.5, cz, w * 0.59, cap, d * 0.63, yaw, kind);
        if (high && rand() > 0.56) mass(cx, h + cap + 1.8, cz, 0.15, 3.6, 0.15, yaw, 0.11);
      }
      x += w + 4 + rand() * 8;
    }
  }
  const cube = new T.BoxGeometry();
  const buildings = new T.InstancedMesh(cube, cityMaterial, entries.length);
  entries.forEach(({ matrix, kind }, i) => {
    buildings.setMatrixAt(i, matrix);
    buildings.setColorAt(i, new T.Color(kind, 0, 0));
  });
  district.add(buildings);
  // The opposite neighborhood also appears in reflections looking out of the glazing.
  const opposite = buildings.clone();
  opposite.rotation.y = Math.PI;
  opposite.position.z = 28;
  district.add(opposite);
  const skylineMap = new T.TextureLoader(manager).load("/tower/river-skyline.webp", () => {
    if (district.parent) invalidate();
  });
  skylineMap.colorSpace = T.SRGBColorSpace;
  skylineMap.anisotropy = 4;
  const farMaterial = new T.ShaderMaterial({
    uniforms: { photo: { value: skylineMap }, panorama: { value: skyMap } },
    vertexShader: `varying vec2 st;varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${atmosphere} varying vec3 world;uniform sampler2D photo;varying vec2 st;void main(){
      vec4 city=texture2D(photo,st);if(city.a<.48)discard;
      gl_FragColor=vec4(mix(city.rgb*.85,horizon(world-cameraPosition),air(length(world-cameraPosition))),1.);
      #include <colorspace_fragment>
    }`,
  });
  const farShape = new T.PlaneGeometry(490, 82.04);
  const farCity = new T.Mesh(farShape, farMaterial);
  farCity.position.set(-109, 39.4, -680);
  district.add(farCity);
  const skylineBack = farCity.clone();
  skylineBack.position.set(21, 39.4, 695);
  skylineBack.rotation.y = Math.PI;
  district.add(skylineBack);
  const bedMaterial = new T.ShaderMaterial({
    uniforms: { street: { value: roofs[3] }, panorama: { value: skyMap } },
    vertexShader: `varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader: `${atmosphere} uniform sampler2D street; varying vec3 world;void main(){
      vec3 block=texture2D(street,world.xz/58.).rgb*vec3(.70,.81,1.);
      float dist=length(world-cameraPosition);
      gl_FragColor=vec4(mix(block,horizon(world-cameraPosition),air(dist)),1.);
      #include <colorspace_fragment>
    }`,
  });
  const ground = new T.Mesh(cube, bedMaterial);
  ground.position.set(0, -0.79, -778);
  ground.scale.set(2200, 1, 1420);
  district.add(ground);
  const waterGeometry = new T.PlaneGeometry(780, 40);
  const river = new Reflector(waterGeometry, {
    textureWidth: 1024,
    textureHeight: 576,
    multisample: 0,
    clipBias: 0.003,
    shader: {
      name: "Quay reflections",
      uniforms: {
        color: { value: new T.Color() },
        textureMatrix: { value: new T.Matrix4() },
        tDiffuse: { value: null },
        strength: { value: 1 },
      },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 projected;varying vec3 world;
        void main(){world=(modelMatrix*vec4(position,1.)).xyz;projected=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse;uniform float strength;varying vec4 projected;varying vec3 world;
        void main(){
          vec2 p=projected.xy/projected.w;
          float wave=sin(world.z*6.2+1.7*sin(world.x*1.42+world.z*.78))*.5+sin(world.z*3.11-world.x*.85)*.38;
          vec2 wobble=vec2(.0012*wave,.0029*wave);
          vec3 mirror=texture2D(tDiffuse,p+wobble).rgb*.50;
          mirror+=texture2D(tDiffuse,p-wobble*.59+vec2(.0015,.002)).rgb*.25;
          mirror+=texture2D(tDiffuse,p+wobble*.78-vec2(.0015,.002)).rgb*.25;
          vec3 water=vec3(.045,.077,.11);
          gl_FragColor=vec4(mix(water,mirror,.55*strength),1.);
          #include <colorspace_fragment>
        }`,
    },
  });
  river.userData.planarReflection = true;
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -0.34, -48);
  const reflect = river.onBeforeRender.bind(river);
  let reflection = true;
  river.onBeforeRender = (...args) => {
    if (!reflection || !district.visible) return;
    const hidden = scene.children.filter(
      (child) => child !== district && child.visible && !(child instanceof T.Light),
    );
    hidden.forEach((child) => {
      child.visible = false;
    });
    try {
      reflect(...args);
    } finally {
      hidden.forEach((child) => {
        child.visible = true;
      });
    }
  };
  district.add(river);
  const quayMaterial = new T.MeshStandardMaterial({ color: "#787574", roughness: 0.94 });
  for (const z of [-28.6, -68.1]) {
    const quay = new T.Mesh(cube, quayMaterial);
    quay.scale.set(700, 0.8, 1.8);
    quay.position.set(0, 0.05, z);
    district.add(quay);
  }
  return {
    water(on: boolean) {
      reflection = on;
      (river.material as T.ShaderMaterial).uniforms.strength.value = on ? 1 : 0;
    },
    dispose() {
      district.removeFromParent();
      opposite.dispose();
      skylineMap.dispose();
      farMaterial.dispose();
      farShape.dispose();
      buildings.dispose();
      cube.dispose();
      cityMaterial.dispose();
      domeGeometry.dispose();
      skyMaterial.dispose();
      skyMap.dispose();
      waterGeometry.dispose();
      river.dispose();
      [...maps, ...roofs].forEach((t) => t.dispose());
      bedMaterial.dispose();
      quayMaterial.dispose();
    },
  };
}

// A direction-only gradient fills the main view and the glass reflection probes.
export function buildGradientHorizon(scene: T.Scene, gradientSky: GradientSky) {
  const geometry = new T.BoxGeometry(2, 2, 2);
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    toneMapped: false,
    dithering: true,
    uniforms: gradientSky.uniforms,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      #include <common>
      #include <dithering_pars_fragment>
      varying vec3 ray;
      ${gradientSky.shader}
      void main() {
        gl_FragColor = vec4(sampleSky(normalize(ray)), 1.);
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }`,
  });
  const sky = new T.Mesh(geometry, material);
  sky.name = "Gradient backdrop";
  sky.frustumCulled = false;
  sky.renderOrder = -20;
  scene.add(sky);
  return {
    dispose() {
      sky.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
