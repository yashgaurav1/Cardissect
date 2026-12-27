# CarDissect — Visual Reconstruction & Performance Audit (`docs/VISUAL_RECONSTRUCTION_AUDIT.md`)

**Inspected Routes:** `/car/porsche-911-gt3-rs-992`, `/garage`, `/drive/porsche-911-gt3-rs-992`, `/drive/porsche-911-gt3-rs-992?cockpit=1`  
**Inspected Viewports:** `1440×900`, `1366×768`, `375×812`

---

## Root Causes Identified

1. **Header Navigation Overlap (`src/components/SiteHeader.tsx`):**
   - The vehicle title + badge (`Porsche 911 GT3 RS · Concept stand-in model`) uses `lg:absolute lg:left-1/2 lg:-translate-x-1/2`. Adding `Drive` and `Multiplayer` links expanded the right-side nav bar leftward, causing direct overlap at `1440×900` and `1366×768`.
   - **Fix:** Replace `lg:absolute` centering with a responsive flex layout (`flex-1 min-w-0 justify-center` with `truncate` / compact nav spacing) so header items can never collide at any viewport width.

2. **Vehicle Viewer Studio Lighting & Seam Artifacts (`src/scene/StudioCanvas.tsx`, `src/scene/StudioLighting.tsx`, `src/stores/uiStore.ts`):**
   - Viewer defaults to a flat white `#F7F6F3` backdrop instead of the dark automotive studio, and shadow-bias / coplanar door-jamb meshes show sawtooth aliasing along panel shutlines.
   - **Fix:** Default to dark studio lighting with refined key/fill/rim + subtle reflective studio turntable floor, and tune directional shadow bias/normalBias to eliminate shutline sawtooth artifacts.

3. **Cockpit Camera Placed on Passenger Side (`src/components/drive/CircuitCanvas.tsx`, `src/driving/vehicleConfig.ts`):**
   - In Three.js right-handed coordinates (`+Y` up), when facing `+Z` (`yaw = 0`), `+X` is **left** and `-X` is **right**. `CircuitCanvas.tsx` computed `rightX = Math.cos(s.yaw)` (`+X`) and `cockpitEye` used `-0.40`, placing the camera on the **passenger seat** with the steering wheel cropped on the bottom-left and the center console/bolster blocking the foreground.
   - **Fix:** Correct the driver-side lateral offset (`+0.36` along `+X` / proper right vector sign) and fine-tune `ey`/`ez` so the camera sits squarely behind the steering wheel with unobstructed forward visibility and a live 3D cockpit instrument display.

4. **Circuit Tiling Lattice, Crude Trees & Floating Grandstand Roof (`src/driving/trackMaterials.ts`, `src/components/drive/CircuitScenery.tsx`, `src/driving/trackScenery.ts`):**
   - `makeAsphaltTextures()` used a deterministic `(i * 73) % size` lattice that produced a visible repeating dot grid across the asphalt.
   - Trees used single cones (`coneGeometry`), and the grandstand canopy lacked vertical steel support columns.
   - **Fix:** Replace the lattice with a proper PRNG multi-scale mineral asphalt & roughness generator, add grandstand support columns, multi-tier seating, architectural pit-lane signage/glass bays, catch fencing, and multi-cluster broadleaf + pine tree canopies.

5. **Garage & HUD Polish (`src/components/GarageCatalogue.tsx`, `src/components/drive/DrivingHud.tsx`):**
   - Garage cards still rely on uniform dark boxes; Drive HUD uses boxed developer-style rectangles.
   - **Fix:** Elevate the Garage showroom hero & card hierarchy, streamline the Motorsport HUD with a clean tachometer arc/bar, restrained status pills, and an optional dev FPS readout for performance verification.
