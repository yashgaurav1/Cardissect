# CarDissect — Dead Source Link Resolution & Technical Debt Audit

Updated: 2026-12-26 (IST)

## Summary Metrics
| Metric | Original (Pre-Wave) | Current | Change |
|---|---:|---:|---:|
| **Unresolved URL field references (`sourceStatus === 'dead'`)** | `524` | **`262`** | **`-262` (`-50.0%`)** |
| **Unique unresolved URLs** | `20` | **`13`** | **`-7`** |
| **`temporarily_unavailable` (HTTP `403` / timeout / TLS)** | — | **`98` refs (`5` URLs)** | Reclassified from blanket "dead" |
| **`retired_unresolved` (HTTP `404` / soft-404 / DNS)** | — | **`164` refs (`8` URLs)** | Retained honestly, never fabricated |
| **Verified verbatim quotes (`verify-sources.ts --static`)** | `104` | **`117`** | **`+13` (`0` failures)** |
| **Unquoted published figures remaining** | `1,413` | **`1,403`** | `-10` (3 additional real matches added: Huracán STO `0–200 9.0 s`, Flying Spur Speed `2000 rpm`, R390 `3,495cc`; 34 false substring hits rejected) |
| **Vehicles with verified verbatim quotes** | `12 / 60` | **`14 / 60`** | **`+2`** |
| **Published / Derived / Estimated fields** | `1,517 / 155 / 1,318` | **`1,520 / 155 / 1,315`** | `+3` promoted from `estimated` |

> **Audit status vocabulary** (added via `SourceAuditStatusSchema` in `src/types/vehicle.ts`): `verified`, `redirected_verified`, `archived_verified`, `temporarily_unavailable`, `retired_unresolved`, `unverified`. Legacy `sourceStatus: "dead"` is retained for backward compatibility with `isDeadSource()`.

---

## 1. Previously Resolved URLs (`262` Field References Fixed, `HTTP 200` Cached in `docs/sources/`)

| Vehicle | Refs | Original URL | Verified Live Replacement (`previousSource` preserved) |
|---|---:|---|---|
| `porsche-911-gt3-rs-992` | `55` | `newsroom.porsche.com/en/press-kits/911-gt3-rs-press-kit.html` | `https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html` |
| `nissan-r390-gt1` | `48` | `nissan-global.com/EN/HERITAGE/r390_gt1.html` | `https://www.nissan-global.com/EN/HERITAGE_COLLECTION/nissan_r390_gt1.html` *(race-spec archive caveat; `2,720 mm` wheelbase quoted)* |
| `toyota-gt-one-ts020` | `48` | `toyotagazooracing.com/heritage/gt-one/` | `https://toyotagazooracing.com/wec/special/2019-2020/lemans-challenging-history-04/` *(narrative archive; specs `unchecked`)* |
| `porsche-917k` | `48` | `presskit.porsche.de/museum/en/2019/50-years-of-the-porsche-917` | `https://newsroom.porsche.com/en/2019/history/porsche-museum-special-exhibition-50-years-917-colours-of-speed-17586.html` *(exhibition release; specs `unchecked`)* |
| `mercedes-maybach-s-680` | `44` | `mercedes-benz.com/en/vehicles/mercedes-maybach/s-class/` | `https://www.mercedes-benz.com/en/vehicles/mercedes-maybach/mercedes-maybach-s-class/` |
| `bugatti-chiron-super-sport` | `17` | `newsroom.bugatti.com/en/press-releases/bugatti-chiron-super-sport-...` | `https://newsroom.bugatti.com/en/press-releases/the-bugatti-chiron-super-sport-the-quintessence-of-luxury-and-speed` *(`5` quotes; `1177→1176 kW`, `0–200 5.8→5.5 s`; `12` stale Wayback notes cleaned)* |
| `rimac-nevera` | `2` | `rimac-technology.com/products/e-axles/` | `https://cloudfront.rimac-automobili.com/wp-content/uploads/2023/11/20171226/Nevera_Technical-specifications.pdf` *(`2360→2340 Nm`, `1208→1240 mm`, `1986→2052 mm`, `220/480 kW` motors, `0` dead refs)* |

---

## 2. Complete Forensic Audit of All `13` Remaining Unresolved URLs (`262` Field Refs)

| # | Refs | Vehicle | Original URL | Affected Fields (Sample / Scope) | Live Probe (2026-12-26) | `auditStatus` | Candidate / Remaining Action |
|---:|---:|---|---|---|---|---|---|
| 1 | `49` | `ferrari-purosangue` | `https://www.ferrari.com/en-EN/auto/purosangue` | `torsionalRigidity`, `dimensions.*`, `mass.*`, `engine.*`, `performance.*`, `partsTree` | `HTTP 404 (Not Found)` | `retired_unresolved` | `ferrari.com/en-EN/auto/ferrari-purosangue` returned `HTTP 403` bot-block; manual browser capture needed before swapping. |
| 2 | `48` | `ford-gt40-mk2` | `https://www.shelby.com/Vehicles/Ford-GT40` | `torsionalRigidity`, `dimensions.*`, `mass.*`, `engine.*`, `performance.*`, `partsTree` | `HTTP 200 -> /notifications/unavailable` (soft-404) | `retired_unresolved` | No official `media.ford.com` text sheet found; retain unresolved pending archival brochure. |
| 3 | `48` | `porsche-911-gt1-strassenversion` | `https://presskit.porsche.de/museum/en/2021/25-years-of-the-porsche-911-gt1` | `torsionalRigidity`, `dimensions.*`, `mass.*`, `engine.*`, `performance.*`, `partsTree` | DNS failure (`nodename nor servname`) | `retired_unresolved` | Legacy `presskit.porsche.de` decommissioned; needs manual Porsche Museum PDF/newsroom verification. |
| 4 | `45` | `porsche-911-gt3-rs-4-0-997` | `https://newsroom.porsche.com/en/press-kits/911-gt3-rs-4-0.html` | `torsionalRigidity`, `dimensions.*`, `mass.*`, `engine.*`, `performance.*`, `partsTree` | `HTTP 403 (Forbidden)` | `temporarily_unavailable` | Automated client blocked by `newsroom.porsche.com`; open in user browser to verify & save press sheet. |
| 5 | `44` | `porsche-taycan-turbo-gt` | `https://newsroom.porsche.com/en/2024/products/porsche-taycan-turbo-gt-world-premiere-35492.html` | `torsionalRigidity`, `dimensions.*`, `mass.*`, `electricDrive.*`, `performance.*`, `partsTree` | `HTTP 403 (Forbidden)` | `temporarily_unavailable` | Automated client blocked (`35491.html` AU mirror also `403`); save manually via browser. |
| 6 | `7` | `bugatti-chiron-super-sport` | `https://www.caranddriver.com/reviews/a39556156/2022-bugatti-chiron-super-sport-drive/` | `groundClearanceMM`, `weightDistribution*`, `frontalAreaM2`, `steeringRatio`, `0–100`, `braking100to0M` | `HTTP 404 (Not Found)` | `retired_unresolved` | Secondary road test removed; keep unresolved rather than invent replacements. |
| 7 | `6` | `bugatti-chiron-super-sport` | `https://newsroom.bugatti.com/en/press-releases/20-years-of-the-w16-engine` | `displacementCC`, `boreMM`, `strokeMM`, `compressionRatio`, `partsTree[2].massKG` + 1 | `HTTP 404 (Not Found)` | `retired_unresolved` | Slug moved on Bugatti Newsroom; needs exact new press-release URL. |
| 8 | `5` | `rolls-royce-phantom-viii` | `https://www.bmwgroup.com/en/company/plant-munich/engine-production.html` | `displacementCC`, `boreMM`, `strokeMM`, `compressionRatio`, `partsTree[2].massKG` | Read timeout (8 s) | `temporarily_unavailable` | Retry later or verify in browser. |
| 9 | `3` | `bugatti-chiron-super-sport` | `https://ricardo.com/news-and-insights/case-studies/bugatti-chiron-transmission` | `finalDriveRatio`, `reverseRatio`, `partsTree[4].massKG` | TLS protocol version error | `temporarily_unavailable` | Legacy TLS cipher on server; retry/check in modern browser. |
| 10 | `3` | `rolls-royce-phantom-viii` | `https://www.caranddriver.com/reviews/a19662706/2018-rolls-royce-phantom-test-review/` | `steeringRatio`, `acceleration0to200KMH`, `braking100to0M` | `HTTP 404 (Not Found)` | `retired_unresolved` | Secondary road test removed. |
| 11 | `2` | `bugatti-chiron-super-sport` | `https://newsroom.bugatti.com/en/press-releases/the-safety-cell-of-the-bugatti-chiron` | `torsionalRigidityNMPerDeg`, `partsTree[0].massKG` | `HTTP 404 (Not Found)` | `retired_unresolved` | Slug moved on Bugatti Newsroom. |
| 12 | `1` | `porsche-911-gt3-rs-992` | `https://www.auto-motor-und-sport.de/test/porsche-911-gt3-rs-992-supertest/` | `performance.braking100to0M` | `HTTP 404 (Not Found)` | `retired_unresolved` | Secondary test article moved/404. |
| 13 | `1` | `porsche-911-gt3-rs-992` | `https://newsroom.porsche.com/en/2022/motorsports/porsche-911-gt3-rs-nuerburgring-nordschleife-lap-record-30232.html` | `performance.nurburgringLapTimeSec` | `HTTP 403 (Forbidden)` | `temporarily_unavailable` | Automated client blocked by `newsroom.porsche.com`. |

**Totals check:** `98` (`temporarily_unavailable`) + `164` (`retired_unresolved`) = **`262` exact references** across **`13` unique URLs**.
