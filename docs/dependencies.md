# Technical Stack & Dependency Audit

This document audits all libraries, packages, and repositories specified in **Section 7 of the Master Brief**. Every dependency has been verified for repository existence, maintenance health, version compatibility, and licensing compliance.

---

## 1. Core Framework & State Architecture

| Dependency / Repository | Ecosystem Package | License | Maintenance & Health | Architectural Role |
|:---|:---|:---|:---|:---|
| **vercel/next.js** | `next` (v15+ App Router) | MIT | Actively maintained by Vercel | Core application shell, SSR/SSG, route segments, deployment target. Strict TypeScript. |
| **mrdoob/three.js** | `three` (r170+) | MIT | Industry gold standard | WebGL 2.0 3D scene graph, math library, WebGLRenderer, PBR shaders. |
| **pmndrs/react-three-fiber** | `@react-three/fiber` | MIT | Actively maintained by Poimandres | Declarative Three.js scene graph inside React, persistent canvas lifecycle. |
| **pmndrs/drei** | `@react-three/drei` | MIT | Actively maintained | R3F helper suite: `Environment`, `ContactShadows`, `Float`, `Html`, `Grid`. |
| **pmndrs/react-postprocessing** | `@react-three/postprocessing` | MIT | Actively maintained | Restrained post-processing pipeline: Bloom, ToneMapping, SSAO, FXAA/SMAA. |
| **pmndrs/zustand** | `zustand` | MIT | Actively maintained | Decoupled atomic reactive state outside React render loop (simulation, selection). |
| **tailwindlabs/tailwindcss** | `tailwindlabs/tailwindcss` | MIT | Actively maintained | Design tokens, typography utility classes, micro-layouts, responsive breakpoints. |
| **shadcn-ui/ui** | `@radix-ui/*` primitives | MIT | Actively maintained | Unstyled, accessible UI foundation; fully restyled for luxury coachbuilder aesthetic. |
| **colinhacks/zod** | `zod` | MIT | Actively maintained | Strict compile-time and runtime validation for automotive technical specifications. |

---

## 2. 3D Graphics Quality, Physics & Performance Engine

| Dependency / Repository | Ecosystem Package | License | Maintenance & Health | Architectural Role |
|:---|:---|:---|:---|:---|
| **gkjohnson/three-mesh-bvh** | `three-mesh-bvh` | MIT | Active (Garrett Johnson) | High-speed spatial raycasting, ray-traced BVH acceleration, measuring tool picking. |
| **gkjohnson/three-bvh-csg** | `three-bvh-csg` | MIT | Active (Garrett Johnson) | Fast Constructive Solid Geometry for mechanical cutaway slicing. |
| **elalish/manifold** | `manifold-3d` | Apache-2.0 | Active (Emmett Lalish) | Build-time-only CSG fallback when three-bvh-csg produces broken solids; strictly build-time, calls delete() on all objects, zero browser bundle leakage. |
| **gkjohnson/three-gpu-pathtracer** | `three-gpu-pathtracer` | MIT | Active (Garrett Johnson) | Optional progressive path tracer for exporting high-resolution 4K studio stills. |
| **FarazzShaikh/THREE-CustomShaderMaterial** | `three-custom-shader-material` | MIT | Active | Injects custom GLSL chunks into MeshPhysicalMaterial (clearcoat flake, thermals). |
| **yomotsu/camera-controls** | `camera-controls` | MIT | Active (Yomotsu) | Kinematically weighted studio camera moves with damping, dolly limits, boundary checks. |
| **pmndrs/detect-gpu** | `detect-gpu` | MIT | Active | Auto-detects client GPU tier (Tier 0 to Tier 3) for dynamic resolution & shadow scaling. |
| **pmndrs/maath** | `maath` | MIT | Active | High-performance delta-time math, quaternion slerp, smooth damp, and vector easing. |
| **pmndrs/gltfjsx** | `gltfjsx` | MIT | Active | Offline CLI pipeline converting GLTF/GLB models to typed R3F component trees. |
| **donmccurdy/glTF-Transform** | `@gltf-transform/core` | MIT | Active (Don McCurdy) | Asset optimization CLI: pruning unused attributes, deduplication, DRACO/Meshopt. |
| **zeux/meshoptimizer** | `meshoptimizer` | MIT | Active (Arseny Kapoulkine) | Ultra-fast geometry vertex-cache optimization and SIMD mesh decompression. |
| **BinomialLLC/basis_universal** | `basis_universal` | Apache-2.0 | Active (Binomial) | KTX2 / Basis Universal supercompressed GPU textures for VRAM economy. |
| **KhronosGroup/glTF-Sample-Assets** | Static repo assets | CC-BY 4.0 / Apache-2.0 | Khronos Group reference | Official physical material validation scenes (coat, transmission, dispersion). |

---

## 3. Motion, Interface & Acoustic Telemetry

| Dependency / Repository | Ecosystem Package | License | Maintenance & Health | Architectural Role |
|:---|:---|:---|:---|:---|
| **greensock/GSAP** | `gsap` (ScrollTrigger) | Standard GreenSock | Commercial friendly / free standard web | Choreographed scroll-driven cinematic progression on the editorial landing page. |
| **darkroomengineering/lenis** | `lenis` | MIT | Highly active (Darkroom) | Hardware-accelerated smooth scrolling with precise virtual scroll synchronization. |
| **motiondivision/motion** | `motion` | MIT | Active | Hardware-accelerated micro-interactions, layout transitions, drawer animations. |
| **theatre-js/theatre** | `@theatre/core` | Apache-2.0 | Active | Runtime camera animation track playback. (Note: `@theatre/studio` is dev-only AGPLv3). |
| **pacocoursey/cmdk** | `cmdk` | MIT | Active (Paco Coursey) | Command palette (Cmd+K / Ctrl+K) for instant car, system, and view navigation. |
| **TanStack/table** | `@tanstack/react-table` | MIT | Highly active (Tanner Linsley) | Headless data sheet grid for 60+ vehicle cross-fleet comparative engineering analysis. |
| **TanStack/virtual** | `@tanstack/react-virtual` | MIT | Highly active | Virtualized rendering for massive parts trees and telemetry log records. |
| **47ng/nuqs** | `nuqs` | MIT | Highly active (François Best) | Type-safe URL search parameters: persists camera angle, car ID, and dissection level. |
| **pmndrs/leva** | `leva` | MIT | Dev-only | Floating parametric tuning GUI; strictly excluded from production production builds. |
| **Tonejs/Tone.js** | `tone` | MIT | Active | Procedural Web Audio engine sound synthesis, Doppler effect, and mechanical clicks. |

---

## 4. Licensing & IP Governance Compliance
- **All Core Runtime Packages** are released under permissive **MIT** or **Apache-2.0** licenses.
- **Theatre.js Studio** (`@theatre/studio`) is used strictly in development environments to sequence cinematic camera movements; the compiled production bundle ships exclusively with the Apache-2.0 runtime `@theatre/core`.
- **GSAP**: Free for standard non-commercial public web deployments. If any commercial paywall is added in future iterations, GSAP Club GreenSock commercial licensing terms apply.
- **No Trademark or Proprietary CAD Infringement**: No OEM 3D models or corporate logos are bundled. All procedural geometries are mathematically synthesized from publicly declared dimensions.
