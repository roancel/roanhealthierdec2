import { Vector3, type IUniform, type LoadingManager } from "three";

// Adapted from three.js r186 Sky.js (MIT, see procedural-LICENSE.txt).
// https://github.com/mrdoob/three.js/blob/r186/examples/jsm/objects/Sky.js
const shader = /* glsl */ `
uniform vec3 studyBetaR;
uniform vec3 studyBetaM;
uniform vec3 studySunDirection;
uniform float studySunEnergy;
uniform float studyCloudCoverage;
uniform float studyCloudDensity;
uniform float studyCloudElevation;
uniform float studyCloudScale;
uniform float studyCloudPhase;

// Gradient at a lattice corner; sinless hash so every GPU produces the same clouds
vec2 studyGradient( vec2 i ) {
  vec3 p = fract( i.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
  p += dot( p, p.yzx + 33.33 );
  return fract( ( p.xx + p.yz ) * p.zy ) * 2.0 - 1.0;
}

// 2D gradient noise: isotropic lobes like Perlin at value-noise cost
float studyNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  vec2 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); // quintic fade
  float a = dot( studyGradient( i ), f );
  float b = dot( studyGradient( i + vec2( 1.0, 0.0 ) ), f - vec2( 1.0, 0.0 ) );
  float c = dot( studyGradient( i + vec2( 0.0, 1.0 ) ), f - vec2( 0.0, 1.0 ) );
  float d = dot( studyGradient( i + vec2( 1.0, 1.0 ) ), f - vec2( 1.0, 1.0 ) );
  return mix( mix( a, b, u.x ), mix( c, d, u.x ), u.y ) * 1.6; // ~[-1,1]
}

// fBm; per-octave drift makes clouds billow instead of scrolling as a rigid stamp
float studyFbm( vec2 p, float drift ) {
  float result = 0.0;
  float amplitude = 1.0;
  for ( int i = 0; i < 4; i ++ ) {
    result += amplitude * studyNoise( p );
    amplitude *= 0.5;
    p = p * 2.0 + drift;
  }
  return result;
}

// constants for atmospheric scattering
const float studyPi = 3.141592653589793238462643383279502884197169;

// optical length at zenith for molecules
const float studyRayleighLength = 8.4E3;
const float studyMieLength = 1.25E3;
// 66 arc seconds -> degrees, and the cosine of that
const float studySunDiscCos = 0.999956676946448443553574619906976478926848692873900859324;

// 3.0 / ( 16.0 * pi )
const float studyRayleighFactor = 0.05968310365946075;
// 1.0 / ( 4.0 * pi )
const float studyMieFactor = 0.07957747154594767;

float studyRayleighPhase( float cosTheta ) {
  return studyRayleighFactor * ( 1.0 + pow( cosTheta, 2.0 ) );
}

float studyHgPhase( float cosTheta, float g ) {
  float g2 = pow( g, 2.0 );
  float inverse = 1.0 / pow( 1.0 - 2.0 * g * cosTheta + g2, 1.5 );
  return studyMieFactor * ( ( 1.0 - g2 ) * inverse );
}

vec3 sampleStudySky(vec3 direction, vec3 clearSky) {
  direction = normalize( direction );

  // optical length
  // cutoff angle at 90 to avoid singularity in next formula.
  float zenithAngle = acos( max( 0.0, direction.y ) );
  float inverse = 1.0 / ( cos( zenithAngle ) + 0.15 * pow( 93.885 - ( ( zenithAngle * 180.0 ) / studyPi ), -1.253 ) );
  float sR = studyRayleighLength * inverse;
  float sM = studyMieLength * inverse;

  // combined extinction factor
  vec3 Fex = exp( -( studyBetaR * sR + studyBetaM * sM ) );

  // in scattering
  float cosTheta = dot( direction, studySunDirection );

  float rPhase = studyRayleighPhase( cosTheta * 0.5 + 0.5 );
  vec3 betaRTheta = studyBetaR * rPhase;

  float mPhase = studyHgPhase( cosTheta, 0.72 );
  vec3 betaMTheta = studyBetaM * mPhase;

  vec3 Lin = pow( studySunEnergy * ( ( betaRTheta + betaMTheta ) / ( studyBetaR + studyBetaM ) ) * ( 1.0 - Fex ), vec3( 1.5 ) );
  Lin *= mix( vec3( 1.0 ), pow( studySunEnergy * ( ( betaRTheta + betaMTheta ) / ( studyBetaR + studyBetaM ) ) * Fex, vec3( 1.0 / 2.0 ) ), clamp( pow( 1.0 - studySunDirection.y, 5.0 ), 0.0, 1.0 ) );

  // Keep the common blue of the four studies while retaining the angular
  // brightness change caused by the Rayleigh/Mie atmosphere.
  vec3 luminanceWeights = vec3(0.2126, 0.7152, 0.0722);
  float scattering = dot(Lin * 0.04, luminanceWeights);
  float skyGain = mix(0.97, 1.03, scattering / (1.0 + scattering));
  vec3 texColor = min(vec3(1.0), clearSky * skyGain);

  float sundisc = clamp((cosTheta - studySunDiscCos) * 50000.0, 0.0, 1.0);
  texColor = mix(texColor, vec3(1.0, 0.99, 0.965), sundisc);

  // Clouds
  if ( direction.y > 0.0 && studyCloudCoverage > 0.0 ) {

    // Project to cloud plane (higher elevation = clouds appear lower/closer)
    float elevation = mix( 1.0, 0.1, studyCloudElevation );
    vec2 cloudUV = direction.xz / ( direction.y * elevation );
    cloudUV *= studyCloudScale;
    // Place an open part of the noise field over the tower.
    cloudUV += vec2(0.018552, 0.006681);

    // Cloud density field
    float evolve = studyCloudPhase * 300.0;
    float cloudNoise = clamp( studyFbm( cloudUV * 1000.0, evolve ) * 0.7 + 0.5, 0.0, 1.0 );

    // Large-scale coverage variation: clear gaps next to dense banks
    float region = studyNoise( cloudUV * 300.0 ) * 0.37 + 0.5;
    float cov = clamp( studyCloudCoverage + ( region - 0.5 ) * 0.6, 0.0, 1.0 );

    // Carve clouds where noise rises above the coverage level
    float threshold = 1.0 - cov;
    float cloudMask = smoothstep( threshold, threshold + 0.3, cloudNoise );

    // Fade clouds near horizon (adjusted by elevation)
    float horizonFade = smoothstep(0.018, 0.08 + 0.12 * studyCloudElevation, direction.y);
    cloudMask *= horizonFade;

    // Cloud lighting from the sky's own radiance
    float dayFactor = smoothstep( -0.08, 0.3, studySunDirection.y );
    vec3 sunColor = studySunEnergy * Fex * 0.22 * 0.04; // 0.22 ~ albedo/pi, 0.04 = exposure; the aerial composite adds the eye-leg extinction
    vec3 skyAmbient = Lin * 0.04 + vec3( 0.0, 0.0003, 0.00075 );

    // Beer-powder self-shadow from the sampled density
    float depth = max( 0.0, cloudNoise - threshold );
    float beer = exp( depth * -4.0 );
    float powder = 1.0 - beer * beer; // beer*beer == exp(-8*depth)
    float shade = mix( 0.45, 1.0, clamp( beer * powder * 2.6, 0.0, 1.0 ) ); // 2.6 = 1/0.385, normalizes beer*powder peak to 1

    // Henyey-Greenstein forward lobe ( g = 0.7 ): silver lining on rims toward the sun
    float silver = clamp( 0.51 / pow( 1.49 - cosTheta * 1.4, 1.5 ), 0.0, 3.0 ); // 0.51=1-g^2, 1.49=1+g^2, 1.4=2g
    float edge = cloudMask * ( 1.0 - cloudMask ) * 4.0;

    vec3 cloudColor = skyAmbient + sunColor * shade;
    cloudColor += sunColor * silver * edge * 0.6;
    cloudColor *= max( dayFactor, 0.03 );

    // Cloud opacity via Beer's law: density sets how solid the clouds get
    float alpha = ( 1.0 - exp( depth * studyCloudDensity * -12.0 ) ) * horizonFade;

    // Develop the scattered cloud radiance separately from the clear sky.
    // The directional light sets the highlight while dense cores receive cool fill.
    float cloudLight = dot(cloudColor, luminanceWeights);
    float daylight = cloudLight / (1.0 + cloudLight);
    float highlight = clamp(daylight * 0.56 + shade * 0.4 + edge * silver * 0.12, 0.0, 1.0);
    vec3 cloud = mix(vec3(0.45, 0.54, 0.68), vec3(1.0, 0.995, 0.98), highlight);

    // Atmospheric extinction softens the contrast of distant banks.
    float transmittance = mix(dot(Fex, luminanceWeights), 1.0, smoothstep(0.03, 0.24, direction.y));
    texColor = mix(texColor, cloud, alpha * transmittance);
  }

  return texColor;
}
`;

type ProceduralStudy = {
  uniforms: Record<string, IUniform>;
  shader: string;
  dispose(): void;
};

// The r186 vertex stage computes these values uniformly across the whole sky.
// Calculate them once and share them between the background and reflected rays.
export const createProceduralStudy: (manager?: LoadingManager) => ProceduralStudy = () => {
  const sun = new Vector3(23, 10, -43).normalize();
  const sunEnergy = 1000 * (1 - Math.exp(-(1.6110731556870734 - Math.acos(sun.y)) / 1.5));
  const turbidity = 2;
  const mieCoefficient = 0.005;
  const betaM = new Vector3(1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14)
    .multiplyScalar(0.434 * 0.2 * turbidity * 1e-17 * mieCoefficient);

  return {
    uniforms: {
      studyBetaM: { value: betaM },
      studyBetaR: { value: new Vector3(5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5) },
      studySunDirection: { value: sun },
      studySunEnergy: { value: sunEnergy },
      studyCloudCoverage: { value: 0.47 },
      studyCloudDensity: { value: 0.85 },
      studyCloudElevation: { value: 0.45 },
      studyCloudScale: { value: 0.00024 },
      studyCloudPhase: { value: 0.0021 },
    },
    shader,
    dispose() {}, // This analytical study owns no textures or other GPU resources.
  };
};
