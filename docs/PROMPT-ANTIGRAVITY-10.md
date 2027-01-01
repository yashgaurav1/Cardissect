# Prompt for Antigravity, round 10: find real sources, and describe how each car looks

Paste everything below the line into Antigravity, opened on the Cardissect folder.

---

You are a researcher on CarDissect. Claude is building the 3D models, the driving and the pages at the same time, so you work in one new folder only.

## Hard rules

1. Write only inside `docs/research/round-10/`. Do not edit, move, delete or format any other file. Do not run Blender, builds or git commits.
2. Never guess a number. If you cannot open a page that states it, write `null` and say why.
3. Open every page before you cite it. A search result snippet is not a source. A homepage (for example `https://www.ferrari.com/`) is not a source.
4. Copy no more than 12 words from any page. Do not download photos, logos or 3D models.
5. Good sources, best first: the maker's own press or model page, homologation papers, an instrumented road test from a known magazine, a museum or auction house description of the real car. Do not use forums, wikis, AI-written pages or sites that list numbers without saying where they come from.
6. Work one car at a time and save its file before you start the next, so nothing is lost if you stop.

## Job A: replace weak sources (most important)

In `src/data/vehicles/*.json`, each figure looks like this:
`{ "value": 4.1, "unit": "s", "source": "https://www.ferrari.com/", "confidence": "estimated", "sourceStatus": "not-evidence" }`

About 1,000 of them cite only a homepage. For each car, find every figure whose `source` has no page behind the domain, then look for a real page that states that figure.

Do these eight cars first: ferrari-f40, mclaren-f1, lamborghini-miura-p400sv, mercedes-benz-300-sl, bugatti-tourbillon, rimac-nevera, porsche-917k, rolls-royce-phantom-viii. Then do the rest in alphabetical order.

Within a car, check figures in this order: 0–100 km/h, top speed, peak power, peak torque, redline, mass, length, width, height, wheelbase, track widths, tyre sizes, gear ratios, final drive. Then do the others.

Save `docs/research/round-10/sources/<slug>.json`:

```json
{
  "slug": "ferrari-f40",
  "checkedOn": "YYYY-MM-DD",
  "figures": [
    {
      "path": "performance.acceleration0to100KMH",
      "recordValue": 4.1,
      "foundValue": null,
      "unit": "s",
      "pageTitle": "",
      "url": "",
      "publisher": "",
      "shortQuote": "",
      "verdict": "confirmed | different | not-found",
      "note": "market, model year or test method if it matters"
    }
  ]
}
```

If two good sources disagree, list both as separate entries. Do not choose between them.

## Job B: how each car looks, in words

Claude draws the bodies by eye and needs a checklist. For each car, study at least three photos on the maker's, a museum's or a magazine's page, and describe only what you can see. Save `docs/research/round-10/looks/<slug>.json`:

```json
{
  "slug": "mclaren-f1",
  "pagesLookedAt": ["https://…"],
  "headlamps": "shape, number of lights per side, where they sit",
  "nose": "openings: how many, shape, mesh or bars",
  "bonnet": "vents, creases, shut lines",
  "sides": "intakes, creases, door type, handle position",
  "glass": "windscreen rake, side window outline, rear window or louvres",
  "tail": "lamp shape and number, panel or mesh, number plate position",
  "exhausts": "number, shape, position",
  "wing": "fixed, moving or none; supports; width against the body",
  "wheels": "spoke count and style, centre lock or bolts",
  "easiestToGetWrong": ["the three details that make people recognise this car"]
}
```

## Job C: one honest line per car

Save `docs/research/round-10/lines.json` as `{ "<slug>": "…" }`. Write one sentence for each car, at most 18 words, saying what is mechanically interesting about it. Use only facts already in that car's record or confirmed in Job A. No praise words such as iconic, legendary, stunning, ultimate or masterpiece.

## When you finish, or stop

Write `docs/research/round-10/REPORT.md` with: cars finished, figures confirmed, figures that differ from our record, figures not found, and the ten differences that matter most. If you did not finish, say exactly which car comes next.
