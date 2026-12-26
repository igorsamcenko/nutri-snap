# Interface density review — 26 December 2026

Baseline: d01c0bc (category navigation). Goal: compact, readable controls without reducing tap targets or changing nutrition calculations.

## Observed and addressed
- Food entry: 416×780 simulated phone. Main plus food-entry header consumed 254 CSS px; single header now 166 px. Back, selected date, meal, three modes and theme remain available. A normal milk row went from 101 to 60 CSS px. Long names and source/brand information wrap naturally; no truncated title or separate oversized badge. Portion and edit buttons retain at least 44 px.
- Dashboard: summary spacing, water card (160 → 129 px), meal cards and daily review use a cohesive spacing/radius hierarchy. Decorative water glow removed without changing a tracked volume.
- Calendar: month controls previously caused horizontal overflow at 320 px; wrapped controls preserve navigation.
- Plan, own recipe, progress and reports: unified card/section spacing and inputs; chart labels retain readable contrast; no change to calculation.
- Profile & settings: reduced oversized avatar and form spacing, separated text and water switch on one row, database stats no longer truncate labels. Backup/data buttons remain accessible.
- Portion and custom product sheets: reduced excessive margins and type scale, fixed footer remains reachable.
- Photo/Barcode: remaining navigation is usable after adding food; the Undo toast previously intercepted the barcode tab. Toast moves away from fixed navigation with scroll clearance, including active camera dock.

## Validation
- Browser at 320×640, 416×780 and 1280×800 in both themes: dashboard/water, calendar, plan, progress, profile, settings, category and text search, apple 150 g = 78 kcal, return, manual photo entry, empty barcode validation, theme switching and diary.
- 416 px separate synthetic session: menu file import, 150 g plan portion = 165 kcal, completing day and report range, own product creation and editing, recipe creation/record, JSON backup download. No private real diary or external APIs used.
- Native camera device, paid network AI/model results, online barcode service and PWA cache live update require separate integration verification. Network use was isolated during functional checks.
