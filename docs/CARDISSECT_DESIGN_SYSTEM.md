# CarDissect — Design System (`docs/CARDISSECT_DESIGN_SYSTEM.md`)

## 1. Colour Architecture
- **Background (`bg-background`):** Warm Obsidian `#0E0E0F`
- **Surface (`bg-surface` / `bg-surface-elevated`):** Graphite `#161618` / `#1E1E21`
- **Borders (`border-surface-border`):** `1px` architectural hairlines (`#2A2A2E`)
- **Text (`text-ivory`, `text-ivory-muted`, `text-stone`):** Ivory `#F4F1EA`, Muted `#B8B3A8`, Stone `#8E897F`
- **Metal Accent (`text-titanium`, `border-titanium`):** Titanium `#A7A298`
- **Saturated Rule:** Vehicle paint (e.g. Carmine `#8B231E`, FIA Kerb `#A8221E`) is the sole saturated colour on screen.

## 2. Typography
- **Display Serif (`font-serif`):** Cormorant Garamond (vehicle names with italic model emphasis)
- **UI Sans (`font-sans`):** Inter (navigation, prose, controls)
- **Technical Mono (`font-mono`):** JetBrains Mono (tabular telemetry, ADS-2026 codes, odometer, specs)

## 3. Component & Motion Rules
- Zero `backdrop-blur`, zero `shadow-sm/md/lg/xl`, zero generic rounded SaaS cards, zero banned neon Tailwind palettes.
- Motion uses weighted transitions and respects `prefers-reduced-motion`.
- Every non-workbench page root includes `pointer-events-auto`.
