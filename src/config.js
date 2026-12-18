export const CONFIG = {
  // Seed acak tetap agar komposisi buket selalu konsisten setiap dibuka
  SEED: 20260418,

  // Target partikel per tingkat perangkat (desktop ~300k, tablet/laptop hemat ~210k, HP ~120k)
  PARTICLE_TIERS: {
    high: 320000,
    medium: 210000,
    low: 120000,
  },

  // Parameter visual voxel / sulaman
  VOXEL: {
    basePointScale: 1.0,
    stitchGap: 0.12,       // celah tipis antar kotak (efek jahitan jelas)
    colorJitter: 0.04,     // variasi warna ±4%
    aoStrength: 0.26,      // ambient occlusion lembut agar warna pastel tetap cerah
    dewDensity: 0.035,     // sebagian titik pada kelopak berkilau embun
  },

  // Durasi urutan animasi (total ~18 detik sebelum idle)
  TIMING: {
    dustDuration: 1.0,     // 0 - 1s: layar hitam dengan debu samar
    weaveStart: 0.9,       // kupu-kupu masuk dan mulai menenun
    weaveEnd: 11.2,        // buket selesai terbentuk
    dewStart: 11.0,        // kilau embun muncul setelah buket selesai
    camZoomStart: 11.4,    // kamera mulai zoom-in sinematik
    camZoomEnd: 18.0,      // selesai zoom-in + pull-back -> masuk mode idle
  },

  // Pusat kubah buket dalam koordinat dunia
  BOUQUET: {
    domeCenter: [0, 1.35, 0],
    domeRadius: 2.35,
  },

  // Daftar preset buket
  PRESETS: [
    { id: 'stargazer_rose', label: 'Stargazer & Rose' },
    { id: 'pastel_garden', label: 'Pastel Garden' },
    { id: 'sunset', label: 'Sunset' },
    { id: 'mixed_bouquet', label: 'Mixed Bouquet' },
  ],
};

/**
 * Detects device capability tier so phones, tablets, integrated laptops,
 * and desktops all get smooth frame rates without stuttering.
 */
export function detectDeviceProfile() {
  if (typeof window === 'undefined') {
    return { tier: 'high', targetParticles: CONFIG.PARTICLE_TIERS.high, maxDpr: 2.0 };
  }

  const ua = navigator.userAgent || '';
  const isPhone = /Mobi|Android.*Mobile|iPhone|iPod/i.test(ua);
  const isTablet =
    /iPad|Android(?!.*Mobile)|Tablet/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && Math.min(window.innerWidth, window.innerHeight) <= 1024);

  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const screenPixels = window.innerWidth * window.innerHeight;

  if (isPhone || mem <= 2 || cores <= 2) {
    return {
      tier: 'low',
      targetParticles: CONFIG.PARTICLE_TIERS.low,
      maxDpr: 1.5,
    };
  }

  if (isTablet || cores <= 4 || mem <= 4 || window.innerWidth <= 900) {
    return {
      tier: 'medium',
      targetParticles: CONFIG.PARTICLE_TIERS.medium,
      maxDpr: 1.5,
    };
  }

  // Cap DPR slightly on ultra-high-res 4K+ desktop monitors so fillrate stays 60fps
  const maxDpr = screenPixels > 3_000_000 ? 1.5 : 2.0;
  return {
    tier: 'high',
    targetParticles: CONFIG.PARTICLE_TIERS.high,
    maxDpr,
  };
}
