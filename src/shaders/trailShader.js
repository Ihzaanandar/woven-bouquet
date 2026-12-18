import * as THREE from 'three';

/**
 * Sparkling voxel-glitter particle trail following each butterfly.
 * Uses partial buffer updateRanges so only newly emitted particles upload to GPU.
 */
export class ButterflyTrail {
  constructor(maxParticles = 850, colorA = [0.22, 0.82, 1.0], colorB = [0.12, 0.42, 0.98]) {
    this.maxParticles = maxParticles;
    this.cursor = 0;
    this.colorA = colorA;
    this.colorB = colorB;

    this.positions = new Float32Array(maxParticles * 3);
    this.velocities = new Float32Array(maxParticles * 3);
    this.birthTimes = new Float32Array(maxParticles).fill(-99);
    this.lifetimes = new Float32Array(maxParticles).fill(1.5);
    this.colors = new Float32Array(maxParticles * 3);
    this.sizes = new Float32Array(maxParticles);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aVelocity', new THREE.BufferAttribute(this.velocities, 3));
    this.geometry.setAttribute('aBirth', new THREE.BufferAttribute(this.birthTimes, 1));
    this.geometry.setAttribute('aLife', new THREE.BufferAttribute(this.lifetimes, 1));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));

    this._attrs = [
      this.geometry.attributes.position,
      this.geometry.attributes.aVelocity,
      this.geometry.attributes.aBirth,
      this.geometry.attributes.aLife,
      this.geometry.attributes.aColor,
      this.geometry.attributes.aSize,
    ];

    this.material = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute vec3 aVelocity;
        attribute float aBirth;
        attribute float aLife;
        attribute vec3 aColor;
        attribute float aSize;

        uniform float uTime;
        uniform float uViewportHeight;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float age = uTime - aBirth;
          if (age < 0.0 || age > aLife) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            gl_PointSize = 0.0;
            vAlpha = 0.0;
            return;
          }

          float t = age / aLife;
          vec3 p = position + aVelocity * age + vec3(0.0, -0.08 * age * age, 0.0);
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPos;

          float dist = max(-mvPos.z, 0.25);
          float shrink = 1.0 - smoothstep(0.3, 1.0, t);
          gl_PointSize = clamp(aSize * shrink * 0.032 * (uViewportHeight / dist), 1.5, 20.0);

          vColor = mix(vec3(1.0), aColor, smoothstep(0.0, 0.25, t));
          vAlpha = (1.0 - smoothstep(0.15, 1.0, t)) * 0.85;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.01) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float box = max(abs(uv.x), abs(uv.y));
          float radial = length(uv);
          float core = 1.0 - smoothstep(0.12, 0.24, box);
          float halo = exp(-radial * radial * 14.0) * 0.45;
          float intensity = core + halo;
          if (intensity < 0.03) discard;
          gl_FragColor = vec4(vColor * intensity, vAlpha * intensity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uViewportHeight: { value: 900 },
      },
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  emit(origin, time, count = 3) {
    const startIdx = this.cursor;
    for (let k = 0; k < count; k++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxParticles;

      const i3 = idx * 3;
      this.positions[i3] = origin[0] + (Math.random() - 0.5) * 0.16;
      this.positions[i3 + 1] = origin[1] + (Math.random() - 0.5) * 0.14;
      this.positions[i3 + 2] = origin[2] + (Math.random() - 0.5) * 0.16;

      this.velocities[i3] = (Math.random() - 0.5) * 0.26;
      this.velocities[i3 + 1] = (Math.random() - 0.35) * 0.24;
      this.velocities[i3 + 2] = (Math.random() - 0.5) * 0.26;

      this.birthTimes[idx] = time;
      this.lifetimes[idx] = 1.1 + Math.random() * 0.8;

      const m = Math.random();
      this.colors[i3] = this.colorA[0] + (this.colorB[0] - this.colorA[0]) * m;
      this.colors[i3 + 1] = this.colorA[1] + (this.colorB[1] - this.colorA[1]) * m;
      this.colors[i3 + 2] = this.colorA[2] + (this.colorB[2] - this.colorA[2]) * m;

      this.sizes[idx] = 0.7 + Math.random() * 0.9;
    }

    const firstCount = Math.min(count, this.maxParticles - startIdx);
    const wrapCount = count - firstCount;

    for (const attr of this._attrs) {
      const stride = attr.itemSize;
      attr.clearUpdateRanges();
      attr.addUpdateRange(startIdx * stride, firstCount * stride);
      if (wrapCount > 0) {
        attr.addUpdateRange(0, wrapCount * stride);
      }
      attr.needsUpdate = true;
    }
  }

  reset() {
    this.birthTimes.fill(-99);
    this.geometry.attributes.aBirth.clearUpdateRanges();
    this.geometry.attributes.aBirth.needsUpdate = true;
  }

  update(time, viewportHeight) {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uViewportHeight.value = viewportHeight;
  }
}
