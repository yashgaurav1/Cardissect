# Design plan (2026-12-22)

Goal: the 60 cars should be told apart at a glance, look finished from outside, and be the visual
centre of every page. Rules kept: warm near-black ground, ivory type, one metal accent, paint as the only
saturated colour, no badges, and nothing drawn that claims to be the real car.

| # | Problem (seen in the 2026-12-22 contact sheet) | Change |
|---|---|---|
| 1 | Every fleet car has the same shovel nose and chopped-off ends | Six body types (mid-engine, GT, rear-engine, saloon, SUV, roadster), smooth profile curves, rounded nose and tail, a cabin narrower than the body |
| 2 | No lights, mirrors or trim | Head and tail lamps, mirrors, arch trims, side skirts, rear valance; all selectable parts |
| 3 | All 59 cars are the same red | Paint by the marque's national racing colour (Italy red, Britain green, Germany silver, France blue, USA blue and so on). Illustrative, and said so on the page |
| 4 | Garage is a text table with a two-circle sketch | Cards with each car's true-to-scale side silhouette in its paint, all at one scale |
| 5 | Home page text sits on top of the car | Car framed clear of the text column |

Check: contact sheet of all 60, body tests, full verify, walkthrough and fleet run.

## Part two: inside the cars, and every other page

| # | Problem | Change |
|---|---|---|
| 6 | System and part labels point at empty space after an explode | Labels re-place on any camera movement, not only rotation; all systems labelled |
| 7 | Every internal part is the same brown | Neutral material tones: cast aluminium, steel, black plastic, leather, rubber |
| 8 | Seats, dashboard and steering wheel are slabs | Bolstered bucket seat with headrest, shaped dashboard with instrument cowl, spoked wheel, door cards |
| 9 | Body off is white on white; Parts has black shadow patches | Tinted x-ray shell in the car's paint; no ground shadow once the car is in pieces |
| 10 | Specs drawing has no car and cuts off the height | Outline behind the dimensions, dimension chain below the ground line |
| 11 | Part codes page disagrees with the codes the app uses | Codes corrected, each with a small locator drawing |
| 12 | About page says only the 911 opens in 3D | Rewritten to match the site |
| 13 | Faint small print | Muted ivory instead of dim ivory for all text |

## Part three: using it (2026-12-22, second session)

| # | Problem | Change |
|---|---|---|
| 14 | No view from inside a car | "Sit inside": the driver's eye point from each car's own seat and wheel, wide lens, drag to look around. Trim, pillars and window openings are cut from the car's own body surface (`cabinSkin.ts`) |
| 15 | Dashboard up to 0.94 m ahead of the windscreen (Spectre); seats pushed into the wheel on mid-engined cars; McLaren F1, F1 GTR and GMA T.50 drawn left-hand drive | Cabin starts at the windscreen; more room in short cabins; centre driver taken from the record |
| 16 | Phones showed old frames through new ones, and a black shadow | The effects composer leaves the renderer's clearing off; it is switched back on when effects are off |
| 17 | Letting go after a drag selected the part under the pointer | `dragGuard.ts`: a press that moved more than 5 px is not a click |
| 18 | Closing a part could jump back to Outside | The page re-reads its address only when something else changed it |
| 19 | 911 cooling and fuel parts: no highlight when selected, no label | Hidden stand-ins, as every other batched system has |
| 20 | Search shipped all car names in the page code | Fetched on first use from `/car-index.json` |
| 21 | Every car had a touchscreen, engine computer, catalysts and air-conditioning, even the 1954 300 SL | `fleetPeriod.ts`: removed or renamed by production year and gearbox type; parts named in the record stay |
| 22 | Ten parts were explained as something else (ignition coil as a spring, steering wheel as rear steering) | Precise names are matched first; covered by `fleetPeriod.test.ts` |

Checks added: `scripts/workbench-check.ts` (seat view, address, Escape, Tools), `scripts/site-check.ts` (pages at two
sizes, every internal link), `scripts/contact-sheet.ts --views=inside`, `acceptance.ts --fleet --shard=1/2`.
