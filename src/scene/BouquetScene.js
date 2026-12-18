import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createVoxelMaterial } from '../shaders/voxelShader.js';
import { createButterflyPoints, BUTTERFLY_PALETTES } from '../generators/butterfly.js';
import { createOcclusionCore } from '../generators/innerCore.js';
import { ButterflyTrail } from '../shaders/trailShader.js';
import {
  catmullRomPoint,
  catmullRomTangent,
  LILAC_WAYPOINTS,
  MORPHO_WAYPOINTS,
} from '../utils/spline.js';
import { clamp, smoothstep } from '../utils/math.js';

export class BouquetScene {
  constructor(canvas, stageFrame, config, maxDpr = 2.0) {
    this.canvas = canvas;
    this.stageFrame = stageFrame;
    this.config = config;
    this.baseMaxDpr = maxDpr;
    this.currentMaxDpr = maxDpr;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.setClearColor(0x000000, 1);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000000);

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    this.camera.position.set(0.0, 1.4, 9.2);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.target.set(0, 0.7, 0);
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 26.0;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 0.55;

    this.userInteracted = false;
    this.controls.addEventListener('start', () => {
      this.userInteracted = true;
    });

    this.bouquetGroup = new THREE.Group();
    this.scene.add(this.bouquetGroup);

    this.bouquetPoints = null;
    this.bouquetMaterial = createVoxelMaterial(config);

    this.occlusionCore = createOcclusionCore(config);
    this.bouquetGroup.add(this.occlusionCore.group);

    // Butterfly 1: Blue Morpho
    this.morpho = createButterflyPoints('morpho', 1.0);
    this.bouquetGroup.add(this.morpho.points);
    this.morphoTrail = new ButterflyTrail(
      850,
      BUTTERFLY_PALETTES.morpho.trailA,
      BUTTERFLY_PALETTES.morpho.trailB
    );
    this.bouquetGroup.add(this.morphoTrail.points);

    // Butterfly 2: Lilac-Pink with Gold edge
    this.lilac = createButterflyPoints('lilac', 0.80);
    this.bouquetGroup.add(this.lilac.points);
    this.lilacTrail = new ButterflyTrail(
      750,
      BUTTERFLY_PALETTES.lilac.trailA,
      BUTTERFLY_PALETTES.lilac.trailB
    );
    this.bouquetGroup.add(this.lilacTrail.points);

    this.elapsed = 0;
    this.viewportHeightPx = 900;
    this.autoRotateEnabled = true;

    // Unravel state for preset transitions
    this.unravelActive = false;
    this.unravelProgress = 0;
    this._onUnravelComplete = null;

    // Adaptive DPR monitor for smooth frame pacing across any device
    this._fpsAccumTime = 0;
    this._fpsFrames = 0;
    this._lowFpsStreak = 0;
    this._isPaused = document.hidden;

    this._onResize = this.resize.bind(this);
    this._onVisibility = () => {
      this._isPaused = document.hidden;
    };
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
    document.addEventListener('visibilitychange', this._onVisibility);

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(stageFrame);
    }

    this.resize();
  }

  _getResponsiveFraming() {
    const aspect = this.camera.aspect || 1;
    // On narrow portrait screens (e.g. mobile 390x844), pull camera back so
    // horizontal flare fits cleanly and shift target slightly down above mobile pills.
    if (aspect < 1.05) {
      const zDist = clamp(2.55 / (0.36397 * Math.max(aspect, 0.38)), 9.2, 18.5);
      const yTgt = aspect < 0.75 ? 0.28 : 0.50;
      return { pos: [0.0, 1.15, zDist], tgt: [0.0, yTgt, 0.0] };
    }
    return { pos: [0.0, 1.4, 9.2], tgt: [0.0, 0.7, 0.0] };
  }

  resize() {
    const rect = this.stageFrame.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, this.currentMaxDpr);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    if (!this.userInteracted && (this.elapsed < this.config.TIMING.camZoomStart || this.elapsed > this.config.TIMING.camZoomEnd)) {
      const { pos, tgt } = this._getResponsiveFraming();
      this.camera.position.set(pos[0], pos[1], pos[2]);
      this.controls.target.set(tgt[0], tgt[1], tgt[2]);
    }

    this.viewportHeightPx = h * dpr;
    this.bouquetMaterial.uniforms.uViewportHeight.value = this.viewportHeightPx;
    this.morpho.material.uniforms.uViewportHeight.value = this.viewportHeightPx;
    this.lilac.material.uniforms.uViewportHeight.value = this.viewportHeightPx;
  }

  _monitorFramerate(dt) {
    this._fpsAccumTime += dt;
    this._fpsFrames += 1;
    if (this._fpsAccumTime < 1.2) return;

    const fps = this._fpsFrames / this._fpsAccumTime;
    this._fpsAccumTime = 0;
    this._fpsFrames = 0;

    if (fps < 42 && this.currentMaxDpr > 1.0) {
      this._lowFpsStreak += 1;
      if (this._lowFpsStreak >= 2) {
        this.currentMaxDpr = Math.max(1.0, +(this.currentMaxDpr - 0.35).toFixed(2));
        this._lowFpsStreak = 0;
        this.resize();
      }
    } else {
      this._lowFpsStreak = 0;
    }
  }

  setAutoRotate(enabled) {
    this.autoRotateEnabled = enabled;
  }

  setBouquetData(payload) {
    if (this.bouquetPoints) {
      this.bouquetGroup.remove(this.bouquetPoints);
      this.bouquetPoints.geometry.dispose();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(payload.positions, 3));
    geometry.setAttribute('aOrigin', new THREE.BufferAttribute(payload.origins, 3));
    geometry.setAttribute('aNormal', new THREE.BufferAttribute(payload.normals, 3));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(payload.colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(payload.sizes, 1));
    geometry.setAttribute('aAppearTime', new THREE.BufferAttribute(payload.appearTimes, 1));
    geometry.setAttribute('aTravelDur', new THREE.BufferAttribute(payload.travelDurs, 1));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(payload.seeds, 1));
    geometry.setAttribute('aMeta', new THREE.BufferAttribute(payload.meta, 4));
    geometry.computeBoundingSphere();

    this.bouquetPoints = new THREE.Points(geometry, this.bouquetMaterial);
    this.bouquetPoints.frustumCulled = false;
    this.bouquetGroup.add(this.bouquetPoints);
  }

  startUnravel(callback) {
    this.unravelActive = true;
    this.unravelProgress = 0;
    this._onUnravelComplete = callback;
  }

  replay() {
    this.elapsed = 0;
    this.userInteracted = false;
    this.unravelActive = false;
    this.unravelProgress = 0;
    this.bouquetMaterial.uniforms.uUnravel.value = 0;
    this.bouquetMaterial.uniforms.uInstant.value = 0.0;
    this.controls.autoRotate = false;
    this.morphoTrail.reset();
    this.lilacTrail.reset();

    const { pos, tgt } = this._getResponsiveFraming();
    this.camera.position.set(pos[0], pos[1], pos[2]);
    this.controls.target.set(tgt[0], tgt[1], tgt[2]);
    this.controls.update();
  }

  _updateCinematicCamera(t) {
    const { camZoomStart, camZoomEnd } = this.config.TIMING;
    const { pos: basePos, tgt: baseTgt } = this._getResponsiveFraming();

    if (this.userInteracted) {
      this.controls.autoRotate = this.autoRotateEnabled && t >= camZoomEnd;
      return;
    }

    if (t < camZoomStart) {
      this.controls.autoRotate = false;
      this.camera.position.set(basePos[0], basePos[1], basePos[2]);
      this.controls.target.set(baseTgt[0], baseTgt[1], baseTgt[2]);
      return;
    }

    if (t <= camZoomEnd) {
      this.controls.autoRotate = false;
      const u = clamp((t - camZoomStart) / (camZoomEnd - camZoomStart), 0, 1);

      const posWaypoints = [
        basePos,
        [0.45, 2.75, 4.15],
        [-1.35, 1.95, 3.85],
        [1.15, 1.68, 4.25],
        basePos,
      ];
      const tgtWaypoints = [
        baseTgt,
        [0.05, 2.08, 0.25],
        [-0.35, 1.52, 0.85],
        [0.25, 1.38, 0.75],
        baseTgt,
      ];

      const easedU = smoothstep(0.0, 1.0, u);
      const cp = catmullRomPoint(posWaypoints, easedU);
      const ct = catmullRomPoint(tgtWaypoints, easedU);
      this.camera.position.set(cp[0], cp[1], cp[2]);
      this.controls.target.set(ct[0], ct[1], ct[2]);
      return;
    }

    this.controls.autoRotate = this.autoRotateEnabled;
  }

  _updateButterflies(t, dt) {
    const { weaveStart, weaveEnd } = this.config.TIMING;

    if (t < weaveStart - 0.15) {
      this.morpho.points.visible = false;
    } else {
      this.morpho.points.visible = true;
      const u = Math.max(0, Math.min(1, (t - weaveStart) / (weaveEnd - weaveStart)));
      const pos = catmullRomPoint(MORPHO_WAYPOINTS, u);
      this.morpho.points.position.set(pos[0], pos[1], pos[2]);

      if (t < weaveEnd) {
        const tan = catmullRomTangent(MORPHO_WAYPOINTS, u);
        this.morpho.points.lookAt(pos[0] + tan[0], pos[1] + tan[1] + 0.16, pos[2] + tan[2]);
        this.morpho.material.uniforms.uFlapPhase.value = t * 17.5;
        this.morpho.material.uniforms.uFlapAmp.value = 0.85;
        if (dt > 0) this.morphoTrail.emit(pos, t, 3);
      } else {
        this.morpho.points.rotation.set(-0.35, 0.45, 0.08);
        const slowPulse = Math.max(0, Math.sin(t * 0.9)) * 0.40;
        this.morpho.material.uniforms.uFlapPhase.value = t * 2.6;
        this.morpho.material.uniforms.uFlapAmp.value = 0.16 + slowPulse;
      }
    }

    if (t < weaveStart - 0.1) {
      this.lilac.points.visible = false;
    } else {
      this.lilac.points.visible = true;
      const lilacPerchTime = weaveEnd + 7.2;

      if (t < weaveEnd) {
        const u = Math.max(0, Math.min(1, (t - weaveStart) / (weaveEnd - weaveStart)));
        const pos = catmullRomPoint(LILAC_WAYPOINTS, u * 0.92);
        const tan = catmullRomTangent(LILAC_WAYPOINTS, u * 0.92);
        this.lilac.points.position.set(pos[0], pos[1], pos[2]);
        this.lilac.points.lookAt(pos[0] + tan[0], pos[1] + tan[1] + 0.14, pos[2] + tan[2]);
        this.lilac.material.uniforms.uFlapPhase.value = t * 21.8;
        this.lilac.material.uniforms.uFlapAmp.value = 0.82;
        if (dt > 0) this.lilacTrail.emit(pos, t, 3);
      } else if (t < lilacPerchTime) {
        const k = (t - weaveEnd) / 7.2;
        const angle = 0.8 + k * Math.PI * 1.45;
        const r = 2.35 - k * 0.50;
        const px = Math.cos(angle) * r;
        const py = 2.15 + Math.sin(k * Math.PI * 2.0) * 0.25 - k * 0.22;
        const pz = Math.sin(angle) * r;
        const nx = -Math.sin(angle);
        const nz = Math.cos(angle);
        this.lilac.points.position.set(px, py, pz);
        this.lilac.points.lookAt(px + nx, py + 0.1, pz + nz);
        this.lilac.material.uniforms.uFlapPhase.value = t * 18.0;
        this.lilac.material.uniforms.uFlapAmp.value = 0.72;
        if (dt > 0) this.lilacTrail.emit([px, py, pz], t, 2);
      } else {
        const perch = LILAC_WAYPOINTS[LILAC_WAYPOINTS.length - 1];
        this.lilac.points.position.set(perch[0], perch[1], perch[2]);
        this.lilac.points.rotation.set(-0.25, -0.75, -0.18);
        const slowPulse = Math.max(0, Math.cos(t * 1.1)) * 0.36;
        this.lilac.material.uniforms.uFlapPhase.value = t * 3.1;
        this.lilac.material.uniforms.uFlapAmp.value = 0.14 + slowPulse;
      }
    }
  }

  savePng() {
    // Render synchronously right before capture so preserveDrawingBuffer can stay false
    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `woven-bouquet-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
  }

  startLoop() {
    let last = performance.now();
    const tick = (now) => {
      this._rafId = requestAnimationFrame(tick);
      if (this._isPaused) {
        last = now;
        return;
      }

      const rawDt = (now - last) / 1000;
      last = now;
      const dt = Math.min(rawDt, 0.05);
      this._monitorFramerate(Math.max(rawDt, 0.001));

      this.elapsed += dt;

      if (this.unravelActive) {
        this.unravelProgress = Math.min(1.0, this.unravelProgress + dt * 1.25);
        this.bouquetMaterial.uniforms.uUnravel.value = this.unravelProgress;
        if (this.unravelProgress >= 1.0) {
          this.unravelActive = false;
          if (this._onUnravelComplete) {
            const cb = this._onUnravelComplete;
            this._onUnravelComplete = null;
            cb();
          }
        }
      }

      const t = this.elapsed;
      this.bouquetMaterial.uniforms.uTime.value = t;
      this.occlusionCore.update(t, this.unravelProgress);
      this._updateButterflies(t, dt);
      this._updateCinematicCamera(t);
      this.morphoTrail.update(t, this.viewportHeightPx);
      this.lilacTrail.update(t, this.viewportHeightPx);

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  dispose() {
    cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
