# CarDissect — Model Quality & Asset Assessment Report

Audited: 2026-12-26 (`60/60` vehicles, `15,139` synthesized mechanical & exterior parts, `0` NaN values).

> **Tagline:** Explore beyond the surface.

## Honest Asset Classification Summary

| Category | Count | Real-World Fidelity | Source / Licensing |
|---|---:|---|---|
| Stand-in exterior GLB + 9 lazy-loaded mechanical system GLBs | 1 (`porsche-911-gt3-rs-992`) | Stand-in concept silhouette (**explicitly labelled**, not a Porsche body) paired with bespoke flat-6 mechanical cutaway GLBs (`20–70.glb`, 1.5 MB) and precomputed CSG casings | `CarConcept` (Khronos `glTF-Sample-Assets`, CC-BY-4.0) + original procedural mechanical geometry |
| Procedural fleet vehicles (illustrative layouts) | 59 | Exact published dimensions, wheelbase, tracks, ground clearance, tyre/wheel sizes, brake rotor sizes, engine architecture, cylinder count, bore/stroke, turbo count, and battery pack geometry. Silhouette and trim use per-car `bodyTraits.ts` drawing profiles (**explicitly labelled** as illustrative, not scanned CAD of the real car) | Original TypeScript procedural synthesizers (`src/vehicles/fleet/`) |

## External Asset Sourcing Check
- **Khronos `glTF-Sample-Assets`:** Evaluated `CarConcept` (CC-BY-4.0, already integrated as stand-in shell), `ToyCar` (CC0, stylized toy proportions — unsuitable for engineering dissection), and `ClearCoatCarPaint` (CC0, used as PBR clearcoat micro-flake material reference for `fleetTextures.ts`).
- **Sketchfab / GrabCAD / manufacturer CAD:** Not redistributed automatically because publicly viewable models do not grant redistribution rights without explicit per-asset licenses or manufacturer authorization.
- **Upgrade path:** Drop any licensed multi-part GLB into `public/models/<slug>/model.glb` with a matching `manifest.json` and `anatomy.index.json`; the existing `VehicleModel` + `CameraRig` + `StudioLighting` + `PartInspector` stack renders it directly with zero architectural rewrite.

## Visual & Engineering Fidelity Upgrades Completed (Waves 1–7 + Masterpiece Elevation)
- **Surfacing & proportions:** Uniform-`y` body cross-sections (`M = 128`), C1-smooth 2D radial wheel-arch wells (zero rim bleed), door-shoulder-clamped exterior mirrors (`60/60` clean).
- **Studio lighting & environments:** 4 zero-download procedural `<Lightformer>` studio environments (`Lab`, `Photo`, `Atelier`, `Rim`) with twin overhead softbox blades, **negative-fill dark horizon strips** for crisp automotive shoulder reflections, calibrated `AgXToneMapping` exposure per environment, grounded contact shadow patches aligned to exact wheel tracks, and a subtle architectural floor turntable ring.
- **PBR material pipeline:** Zero-download procedural `Canvas2D` bump maps for metallic clearcoat micro-flake (`paint`), 2×2 twill carbon weave (`trim` + curved panel UVs), brushed satin alloy (`metal`), sand-cast engineering aluminium/steel (`solid`), tyre rain grooves/sipes (`tyre`), and Fresnel headlamp prism ridges (`lamp`). All GPU textures disposed cleanly on unmount.
- **Exterior, aero & cabin detail:** Dark-bezeled DRL/projector headlamps, louvered front/side/bonnet ducts with dark `5×5` recessed backing, split front intake vertical fins, front splitter tie-rods + canards (where records name them), wing mounting brackets + diffuser strakes, rear valance fins + central F1 rain light, hollow rolled-lip twin/quad tailpipes, flush fuel-filler / charging-port flaps, A-pillar windscreen edge trim, raised wipers, deep smoked glasshouse, forged gunmetal rims with stepped centre-lock hub collars, machined concentric pad-wear rotor grooves, cabin gauge bezels, gear selector lever, and twin shift paddles.
- **Deep engine-bay, brake & suspension micro-components:** Individual intake runners linking plenum to every cylinder head port, bank-mounted fuel rails, anodized oil filler cap, serpentine accessory belt loop, turbo intercooler charge pipes & wastegate actuators, EV battery cooling busbars, coilover strut top-mount plates, and flexible braided brake hoses — all anchored at true component midpoints for exact `Systems` separation (`>= 0.15 m` on all `60/60` cars) and smart camera framing.
- **Smart camera presets:** Added `Engine` (auto-labels `Battery` on EVs and auto-reveals `Body off` from `Outside`) and `Wheel` close-ups computed mathematically from each vehicle's live geometry.

## Fleet Audit Table (`60/60` Cars)

| Vehicle ID | Vehicle | Asset Type | Body Trait Profile | Layout | Parts | Systems | Geometry Check |
|---|---|---|---|---|---:|---:|---|
| `aston-martin-dbx707` | Aston Martin DBX707 | Procedural fleet | Yes | F-AWD | 241 | 15 | Pass |
| `aston-martin-one-77` | Aston Martin One-77 | Procedural fleet | Yes | F-Mid-RWD | 257 | 15 | Pass |
| `aston-martin-valkyrie` | Aston Martin Valkyrie | Procedural fleet | Yes | Mid-RWD | 259 | 16 | Pass |
| `aston-martin-vanquish-2025` | Aston Martin Vanquish | Procedural fleet | Yes | F-Mid-RWD | 252 | 14 | Pass |
| `bentley-continental-gt-speed` | Bentley Continental GT Speed | Procedural fleet | Yes | F-AWD | 253 | 15 | Pass |
| `bentley-flying-spur-speed` | Bentley Flying Spur Speed | Procedural fleet | Yes | F-AWD | 252 | 15 | Pass |
| `bugatti-chiron-super-sport` | Bugatti Chiron Super Sport | Procedural fleet | Yes | Mid-AWD | 306 | 15 | Pass |
| `bugatti-eb110-super-sport` | Bugatti EB110 Super Sport | Procedural fleet | Yes | Mid-AWD | 276 | 15 | Pass |
| `bugatti-tourbillon` | Bugatti Tourbillon | Procedural fleet | Yes | Mid-AWD | 293 | 16 | Pass |
| `bugatti-veyron-16-4` | Bugatti Veyron 16.4 | Procedural fleet | Yes | Mid-AWD | 304 | 15 | Pass |
| `chevrolet-corvette-zr1-c8` | Chevrolet Corvette ZR1 | Procedural fleet | Yes | Mid-RWD | 261 | 15 | Pass |
| `ferrari-12cilindri` | Ferrari 12Cilindri | Procedural fleet | Yes | F-Mid-RWD | 252 | 15 | Pass |
| `ferrari-288-gto` | Ferrari 288 GTO | Procedural fleet | Yes | Mid-RWD | 238 | 15 | Pass |
| `ferrari-296-gtb` | Ferrari 296 GTB | Procedural fleet | Yes | Mid-RWD | 251 | 16 | Pass |
| `ferrari-458-speciale` | Ferrari 458 Speciale | Procedural fleet | Yes | Mid-RWD | 238 | 15 | Pass |
| `ferrari-f40` | Ferrari F40 | Procedural fleet | Yes | Mid-RWD | 244 | 15 | Pass |
| `ferrari-f80` | Ferrari F80 | Procedural fleet | Yes | Mid-AWD | 276 | 16 | Pass |
| `ferrari-laferrari` | Ferrari LaFerrari | Procedural fleet | Yes | Mid-RWD | 281 | 16 | Pass |
| `ferrari-purosangue` | Ferrari Purosangue | Procedural fleet | Yes | F-Mid-AWD | 256 | 14 | Pass |
| `ferrari-sf90-stradale` | Ferrari SF90 Stradale | Procedural fleet | Yes | Mid-AWD | 261 | 16 | Pass |
| `ford-gt-2017` | Ford GT | Procedural fleet | Yes | Mid-RWD | 249 | 15 | Pass |
| `ford-gt40-mk2` | Ford GT40 Mk II | Procedural fleet | Yes | Mid-RWD | 241 | 15 | Pass |
| `gordon-murray-t50` | Gordon Murray Automotive T.50 | Procedural fleet | Yes | Mid-RWD | 256 | 15 | Pass |
| `jaguar-xj220` | Jaguar XJ220 | Procedural fleet | Yes | Mid-RWD | 234 | 15 | Pass |
| `koenigsegg-jesko` | Koenigsegg Jesko | Procedural fleet | Yes | Mid-RWD | 253 | 15 | Pass |
| `lamborghini-huracan-sto` | Lamborghini Huracán STO | Procedural fleet | Yes | Mid-RWD | 280 | 15 | Pass |
| `lamborghini-miura-p400sv` | Lamborghini Miura P400SV | Procedural fleet | Yes | Mid-RWD | 244 | 14 | Pass |
| `lamborghini-revuelto` | Lamborghini Revuelto | Procedural fleet | Yes | Mid-AWD | 287 | 16 | Pass |
| `lamborghini-urus-performante` | Lamborghini Urus Performante | Procedural fleet | Yes | F-AWD | 245 | 15 | Pass |
| `lexus-lfa` | Lexus LFA | Procedural fleet | Yes | F-Mid-RWD | 250 | 15 | Pass |
| `maserati-mc20` | Maserati MC20 | Procedural fleet | Yes | Mid-RWD | 242 | 15 | Pass |
| `mclaren-675lt` | McLaren 675LT | Procedural fleet | Yes | Mid-RWD | 258 | 15 | Pass |
| `mclaren-750s` | McLaren 750S | Procedural fleet | Yes | Mid-RWD | 243 | 15 | Pass |
| `mclaren-artura` | McLaren Artura | Procedural fleet | Yes | Mid-RWD | 270 | 16 | Pass |
| `mclaren-f1-gtr` | McLaren F1 GTR | Procedural fleet | Yes | Mid-RWD | 257 | 15 | Pass |
| `mclaren-f1` | McLaren F1 | Procedural fleet | Yes | Mid-RWD | 261 | 15 | Pass |
| `mclaren-p1` | McLaren P1 | Procedural fleet | Yes | Mid-RWD | 262 | 16 | Pass |
| `mclaren-w1` | McLaren W1 | Procedural fleet | Yes | Mid-RWD | 265 | 16 | Pass |
| `mercedes-amg-one` | Mercedes-AMG ONE | Procedural fleet | Yes | Mid-AWD | 254 | 16 | Pass |
| `mercedes-amg-sl-63-e-perf` | Mercedes-AMG SL 63 S E Performance | Procedural fleet | Yes | F-AWD | 252 | 16 | Pass |
| `mercedes-benz-300-sl` | Mercedes-Benz 300 SL Gullwing | Procedural fleet | Yes | FR | 199 | 14 | Pass |
| `mercedes-benz-clk-gtr` | Mercedes-Benz CLK GTR Strassenversion | Procedural fleet | Yes | Mid-RWD | 263 | 15 | Pass |
| `mercedes-maybach-s-680` | Mercedes-Maybach S 680 | Procedural fleet | Yes | F-AWD | 262 | 14 | Pass |
| `nissan-r390-gt1` | Nissan R390 GT1 | Procedural fleet | Yes | Mid-RWD | 252 | 15 | Pass |
| `pagani-huayra-bc` | Pagani Huayra BC | Procedural fleet | Yes | Mid-RWD | 265 | 15 | Pass |
| `pagani-utopia` | Pagani Utopia | Procedural fleet | Yes | Mid-RWD | 256 | 14 | Pass |
| `pagani-zonda-cinque` | Pagani Zonda Cinque | Procedural fleet | Yes | Mid-RWD | 271 | 15 | Pass |
| `porsche-911-gt1-strassenversion` | Porsche 911 GT1 Strassenversion | Procedural fleet | Yes | Mid-RWD | 243 | 15 | Pass |
| `porsche-911-gt3-rs-4-0-997` | Porsche 911 GT3 RS 4.0 | Procedural fleet | Yes | Rear-RWD | 234 | 15 | Pass |
| `porsche-911-gt3-rs-992` | Porsche 911 GT3 RS | Stand-in GLB + 9 system GLBs | Yes | Rear-RWD | 231 | 15 | Pass |
| `porsche-917k` | Porsche 917K | Procedural fleet | Yes | Mid-RWD | 246 | 15 | Pass |
| `porsche-918-spyder` | Porsche 918 Spyder | Procedural fleet | Yes | Mid-AWD | 261 | 16 | Pass |
| `porsche-959` | Porsche 959 | Procedural fleet | Yes | Rear-AWD | 228 | 15 | Pass |
| `porsche-carrera-gt` | Porsche Carrera GT | Procedural fleet | Yes | Mid-RWD | 256 | 15 | Pass |
| `porsche-taycan-turbo-gt` | Porsche Taycan Turbo GT | Procedural fleet | Yes | Rear-AWD | 187 | 13 | Pass |
| `rimac-nevera` | Rimac Nevera | Procedural fleet | Yes | Quad-Motor-AWD | 200 | 13 | Pass |
| `rolls-royce-phantom-viii` | Rolls-Royce Phantom VIII | Procedural fleet | Yes | FR | 260 | 14 | Pass |
| `rolls-royce-spectre` | Rolls-Royce Spectre | Procedural fleet | Yes | F-AWD | 187 | 12 | Pass |
| `sauber-mercedes-c9` | Sauber-Mercedes C9 | Procedural fleet | Yes | Mid-RWD | 241 | 15 | Pass |
| `toyota-gt-one-ts020` | Toyota GT-One TS020 | Procedural fleet | Yes | Mid-RWD | 243 | 15 | Pass |

*Note: `totalParts: 15,139`, average `252` parts/vehicle (`min: 187` on pure EVs Taycan/Spectre, `max: 306` on Chiron Super Sport W16).*

## Remaining Real-World Fidelity Limitations (Honest Disclosure)
1. **Body shells are parametric lofted envelopes, not manufacturer NURBS/CAD scans:** Sculptural marque-specific crease lines (e.g., Ferrari aero tunnels, Lamborghini Y-shaped DRL clusters, Pagani teardrop mirrors, Rolls-Royce Pantheon mascot/badges) cannot be matched identically from superellipse loft stations alone without properly licensed CAD/GLB meshes.
2. **Engine audio is synthesized Web Audio (not manufacturer recordings):** Authentic dyno/exhaust recordings require licensed audio assets placed into `private-assets/audio/<slug>/` or CC-licensed bundles.
3. **Primary-source quoting (G6):** `104` verified verbatim quotes across `12/60` cars (`3.5%`, `0` failures); `218` dead/soft-404 URL fields honestly marked `dead`; `1,413` published figures still unquoted.
