# CarDissect — Fleet Visual QA (`docs/FLEET_VISUAL_QA.md`)

| Vehicle / Route | Viewport | Result | Key Observation |
|---|---|---|---|
| `/car/bentley-continental-gt-speed` | `1440×900` | PASS | Deep British Racing Green `grand-tourer` clearcoat, upright grille, quad headlamps, contact shadow, `0` errors |
| `/drive/lamborghini-huracan-sto` | `1440×900` | PASS | `High 60 fps`, `track-satin` finish, rear louvers & roof scoop |
| `/drive/rimac-nevera` | `1440×900` | PASS | `High 60 fps`, `EV · AWD` badge, full-width rear lightbar |
| `/drive/bentley-continental-gt-speed` (`Proving` / `Circuit` / `Scenic` / `Studio`) | `1920×1080` | PASS | All 4 distinct lighting/sky/asphalt profiles switch cleanly at `60 fps`; rear taillight material precedence fixed (`materials.tail` before `lamp`) |
| `/drive/bentley-continental-gt-speed` | `375×812` | PASS | `bodyWidth = 375px`, `0` horizontal overflow, clean mobile controls |
