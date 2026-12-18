# Woven Bouquet

An interactive generative 3D voxel-art experience built with **Three.js** and custom **GLSL shaders**, where two procedural butterflies fly in along spiral splines and weave a full bouquet of ~300,000 luminous stitched voxel particles on a pure black canvas.

> **100% Procedural** — Every petal, stamen, leaf, ribbon fold, wrapper pleat, and butterfly wing is generated purely with parametric surface math in a Web Worker. Zero external 3D models, textures, or image assets.

---

## Highlights

- **Two Animated Voxel Butterflies**
  - **Blue Morpho** (electric cyan-blue to deep cobalt, dark margins with white spots) entering from the left.
  - **Lilac–Gold Butterfly** (lilac-pink gradient with warm gold edges, smaller wingspan, faster wingbeat) entering from the right.
  - Both leave colored sparkling particle trails (`AdditiveBlending`) while weaving the bouquet bottom-to-top, then perch and flutter gently during idle.
- **Embroidered 3D Voxel Aesthetic**
  - Custom `THREE.Points` + `ShaderMaterial` rendering crisp square tiles with thin dark stitch gaps, distance-adaptive point sizing, ±4% thread color variation, vertex-computed directional + rim lighting, dome ambient occlusion, and twinkling white dew highlights.
- **11 Procedural Botanical Varieties**
  1. **Stargazer Lily** (magenta petals, crisp white edges, dark midrib, crimson spots, 6 stamens with burnt-orange anthers, plus 3-ribbed closed buds)
  2. **Dusty Pink Rose** (golden-angle spiral petals with curled rims)
  3. **Champagne Rose** (warm cream-gold spiral petals)
  4. **Pale Pink Peony** (ruffled, multi-layered bowl with golden stamen heart)
  5. **Peach Ranunculus** (tightly packed concentric dome)
  6. **White–Pink Tulip** (half-bloomed goblet chalice)
  7. **Pink Carnation** (fringed tiers with serrated margins)
  8. **Bluish-Lilac Hydrangea** (clusters of 4-petal florets)
  9. **Baby's Breath** (branching green sprigs with snowy-white floret clusters)
  10. **Lavender** (slender stalks with tiered violet whorls)
  11. **Foliage** (silvery-sage Eucalyptus sprigs & dark green filler leaves)
- **4 Bouquet Presets with Smooth Unravel Transition**
  - `Stargazer & Rose`, `Pastel Garden`, `Sunset`, and `Mixed Bouquet` — switching presets unravels the current bouquet into swirling particles before both butterflies weave the new arrangement.
- **Cinematic Sequence & Interactive Controls**
  - Opens with a poetic greeting screen while the Web Worker pre-generates the bouquet in the background.
  - ~18-second sequence: ambient dust → two-butterfly spiral weave → dew sparkles → cinematic close-up camera glide → idle breeze sway with `OrbitControls` (damping + auto-rotate toggle + PNG export).
- **Cross-Device Performance**
  - Automatic device tier detection (`high` ~320k, `medium` ~210k, `low` ~120k particles), vertex-lit opaque voxel shader, partial GPU `updateRanges` on butterfly trails, adaptive DPR framerate guard, and responsive portrait camera framing for mobile devices.

---

## Tech Stack

- **Vite** (ES Modules)
- **Three.js** (`THREE.Points`, `ShaderMaterial`, `OrbitControls`)
- **GLSL** (custom vertex-animated weave/curl/sway & square-stitch fragment shaders)
- **Web Workers** (non-blocking procedural geometry generation with fixed-seed PRNG)

---

## Project Structure

```text
├── index.html
├── package.json
└── src/
    ├── config.js               # Fixed seed, particle tiers, timing, presets
    ├── main.js                 # Intro flow, Web Worker orchestration, UI bindings
    ├── style.css               # Fullscreen dark canvas & glass pill UI
    ├── generators/
    │   ├── bouquetLayout.js    # 360° dome composition & preset builder
    │   ├── lily.js             # Stargazer & Sunset lilies + closed buds
    │   ├── rose.js             # Dusty pink, champagne & sunset roses
    │   ├── peony.js            # Ruffled pale-pink peony
    │   ├── ranunculus.js       # Concentric peach ranunculus
    │   ├── tulip.js            # Cup-shaped white-pink & yellow tulips
    │   ├── carnation.js        # Serrated pink & coral carnations
    │   ├── hydrangea.js        # 4-petal bluish-lilac floret clusters
    │   ├── babysBreath.js      # Branching white floret sprigs
    │   ├── lavender.js         # Tiered violet lavender spikes
    │   ├── foliage.js          # Eucalyptus & dark green filler leaves
    │   ├── wrapper.js          # Multi-layered pleated wrapping paper cone
    │   ├── ribbon.js           # Satin waist wrap, butterfly bow & tails
    │   ├── innerCore.js        # Inner foliage filler & bottom-up occlusion core
    │   └── butterfly.js        # Voxel butterflies & wing-flap shader
    ├── scene/
    │   └── BouquetScene.js     # Renderer, OrbitControls, cinematic camera, adaptive DPR
    ├── shaders/
    │   ├── voxelShader.js      # Vertex-lit square-stitch voxel particle shader
    │   └── trailShader.js      # Additive sparkling butterfly trail ring buffer
    ├── utils/
    │   ├── math.js             # Vector basis, sheet normals, PointCollector
    │   ├── rng.js              # Deterministic Mulberry32 PRNG
    │   └── spline.js           # Catmull-Rom flight paths & tangent evaluator
    └── workers/
        └── bouquetWorker.js    # Off-thread bouquet generation & weave timing
```

---

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

---

## Controls

- **Drag / Touch**: Orbit around the bouquet
- **Scroll / Pinch**: Zoom in to inspect individual voxel stitches
- **Preset Pills (bottom-left)**: Switch between `Stargazer & Rose`, `Pastel Garden`, `Sunset`, and `Mixed Bouquet`
- **Action Pills (bottom-right)**:
  - `Rangkai ulang` — Replay the full two-butterfly weaving animation
  - `Putar otomatis` — Toggle slow idle auto-rotation
  - `Simpan gambar` — Export a PNG snapshot of the current view
