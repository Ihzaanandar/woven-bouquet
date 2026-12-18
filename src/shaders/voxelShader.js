import * as THREE from 'three';

export const VOXEL_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aOrigin;
  attribute vec3 aNormal;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAppearTime;
  attribute float aTravelDur;
  attribute float aSeed;
  attribute vec4 aMeta; // x: partType, y: height, z: dewFactor, w: swayFactor

  uniform float uTime;
  uniform float uWeaveEnd;
  uniform float uDewStart;
  uniform float uUnravel;
  uniform float uPointScale;
  uniform float uViewportHeight;
  uniform float uStitchGap;
  uniform float uColorJitter;
  uniform float uAoStrength;
  uniform vec3 uDomeCenter;
  uniform float uDomeRadius;
  uniform float uDewBoost;
  uniform float uInstant;

  varying vec3 vLitColor;
  varying float vVisible;

  vec3 curlDisplacement(vec3 p, float t, float seed) {
    float ph = seed * 6.2831853 + t * 2.4;
    float s1 = sin(p.y * 2.7 + ph);
    float c1 = cos(p.z * 2.7 - ph * 0.8);
    float s2 = sin(p.z * 2.3 + ph * 1.1);
    float c2 = cos(p.x * 2.5 + ph * 0.7);
    return vec3(s1 - c2, c1 + s2 * 0.6, s2 - s1) * 0.34;
  }

  void main() {
    float dewMask = aMeta.z;
    float swayWeight = aMeta.w;

    // Pre-spawn subtle dark-space dust particles (0 - 1.35s)
    if (uInstant < 0.5 && uTime < aAppearTime) {
      if (aSeed < 0.015 && uTime < 1.35) {
        vec3 dustPos = aOrigin * 0.45 + vec3(
          sin(uTime * 0.9 + aSeed * 120.0) * 1.9,
          cos(uTime * 0.7 + aSeed * 80.0) * 1.3 + 0.6,
          sin(uTime * 0.8 + aSeed * 210.0) * 1.9
        );
        vec4 mvDust = modelViewMatrix * vec4(dustPos, 1.0);
        gl_Position = projectionMatrix * mvDust;
        gl_PointSize = clamp(2.4 * (uViewportHeight / max(-mvDust.z, 0.3)) * 0.005, 1.4, 3.8);
        float dustFade = 0.25 * sin(clamp(uTime / 1.35, 0.0, 1.0) * 3.14159);
        vLitColor = vec3(0.75, 0.80, 0.95) * dustFade;
        vVisible = 1.0;
        return;
      }
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vVisible = 0.0;
      return;
    }

    float idleBlend = smoothstep(uWeaveEnd - 0.5, uWeaveEnd + 1.5, uTime);
    vec3 swayOffset = vec3(
      sin(uTime * 1.25 + position.y * 1.6 + position.z * 1.1),
      cos(uTime * 0.95 + position.x * 1.8) * 0.35,
      cos(uTime * 1.15 + position.x * 1.4 - position.y * 1.2)
    ) * (0.020 * swayWeight * idleBlend * (1.0 - uUnravel));

    vec3 targetPos = position + swayOffset;

    float tProg = uInstant > 0.5
      ? 1.0
      : clamp((uTime - aAppearTime) / max(aTravelDur, 0.001), 0.0, 1.0);

    float eased = 1.0 - pow(1.0 - tProg, 3.0);
    float arcAmp = sin(tProg * 3.14159265);
    vec3 curl = curlDisplacement(targetPos, tProg, aSeed) * arcAmp;
    vec3 currentPos = mix(aOrigin, targetPos, eased) + curl;

    if (uUnravel > 0.001) {
      vec3 outDir = normalize(targetPos - uDomeCenter + vec3(0.0001, 0.15, 0.0001));
      vec3 swirl = curlDisplacement(targetPos * 1.4, uUnravel * 2.0, aSeed) * 2.4;
      currentPos += (outDir * 2.6 + vec3(0.0, 1.2, 0.0) + swirl) * (uUnravel * uUnravel);
    }

    vec4 worldPos4 = modelMatrix * vec4(currentPos, 1.0);
    vec4 mvPos = viewMatrix * worldPos4;
    gl_Position = projectionMatrix * mvPos;

    float camDist = max(-mvPos.z, 0.25);
    float sizeFactor = mix(0.65, 1.0, eased) * (1.0 - uUnravel * 0.85);
    gl_PointSize = clamp(aSize * sizeFactor * uPointScale * (uViewportHeight / camDist), 1.5, 28.0);

    // ±4% thread color variation
    float jitter = (aSeed - 0.5) * 2.0 * uColorJitter;
    vec3 baseCol = clamp(aColor * (1.0 + jitter), 0.0, 1.25);

    // Per-voxel normal lighting computed once per vertex (10x faster than per-fragment)
    vec3 V = normalize(cameraPosition - worldPos4.xyz);
    vec3 N = normalize(mat3(modelMatrix) * aNormal);
    if (dot(N, V) < 0.0) N = -N;

    // Warm key light from top-left-front
    vec3 Lkey = vec3(-0.506, 0.715, 0.506); // normalized (-0.58, 0.82, 0.58)
    float ndlKey = max(dot(N, Lkey), 0.0);
    float halfLambert = dot(N, Lkey) * 0.42 + 0.58;
    vec3 keyCol = vec3(1.05, 0.98, 0.90) * mix(halfLambert * 0.60, ndlKey, 0.58);

    // Subtle cool fill from lower right
    vec3 Lfill = vec3(0.811, -0.262, 0.525); // normalized (0.68, -0.22, 0.44)
    float ndlFill = max(dot(N, Lfill), 0.0);
    vec3 fillCol = vec3(0.24, 0.26, 0.34) * ndlFill;

    // Cool rim light from behind
    vec3 Lrim = vec3(0.214, 0.535, -0.817); // normalized (0.22, 0.55, -0.84)
    float rimFresnel = pow(1.0 - max(dot(N, V), 0.0), 2.2);
    float rimDir = max(dot(N, Lrim) * 0.5 + 0.5, 0.0);
    vec3 rimCol = vec3(0.62, 0.78, 1.05) * rimFresnel * rimDir * 0.58;

    // Dome ambient occlusion
    float distCenter = length(targetPos - uDomeCenter);
    float domeAo = smoothstep(0.20, uDomeRadius * 0.88, distCenter);
    float isDomePart = step(1.5, aMeta.x);
    float ao = mix(1.0, mix(1.0 - uAoStrength, 1.0, domeAo), isDomePart);

    // Dew sparkle on petals
    float dewEnable = smoothstep(uDewStart, uDewStart + 1.2, uTime);
    float glintWave = sin(uTime * 3.6 + aSeed * 137.5) * 0.5 + 0.5;
    float dew = dewMask * dewEnable * pow(glintWave, 18.0);

    vec3 ambient = vec3(0.24, 0.21, 0.23);
    vec3 lit = baseCol * (ambient + keyCol * 1.08 + fillCol) * ao + rimCol * ao;
    lit += vec3(1.0, 0.98, 1.0) * (dew * uDewBoost);

    // Smooth fade to black when arriving or unraveling (avoids alpha blending overhead)
    float fade = mix(0.85, 1.0, eased) * (1.0 - smoothstep(0.60, 1.0, uUnravel));
    vLitColor = lit * fade;
    vVisible = 1.0 - step(0.98, uUnravel);
  }
`;

export const VOXEL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uStitchGap;

  varying vec3 vLitColor;
  varying float vVisible;

  void main() {
    if (vVisible < 0.5) discard;

    vec2 p = gl_PointCoord - 0.5;
    float box = max(abs(p.x), abs(p.y));
    float limit = 0.5 - uStitchGap;
    if (box > limit) discard;

    // Tactile stitch bevel around each square voxel
    float edgeShade = 1.0 - smoothstep(limit * 0.70, limit, box) * 0.24;
    gl_FragColor = vec4(vLitColor * edgeShade, 1.0);
  }
`;

export function createVoxelMaterial(config) {
  return new THREE.ShaderMaterial({
    vertexShader: VOXEL_VERTEX_SHADER,
    fragmentShader: VOXEL_FRAGMENT_SHADER,
    transparent: false,
    depthWrite: true,
    depthTest: true,
    uniforms: {
      uTime: { value: 0 },
      uWeaveEnd: { value: config.TIMING.weaveEnd },
      uDewStart: { value: config.TIMING.dewStart },
      uUnravel: { value: 0 },
      uPointScale: { value: 0.036 * config.VOXEL.basePointScale },
      uViewportHeight: { value: 900 },
      uStitchGap: { value: config.VOXEL.stitchGap },
      uColorJitter: { value: config.VOXEL.colorJitter },
      uAoStrength: { value: config.VOXEL.aoStrength },
      uDomeCenter: { value: new THREE.Vector3(...config.BOUQUET.domeCenter) },
      uDomeRadius: { value: config.BOUQUET.domeRadius },
      uDewBoost: { value: 1.05 },
      uInstant: { value: 0.0 },
    },
  });
}
