# 🦎 Chameleon — Color Tokens

<div align="center">

<img src="./assets/icon.png" width="64" alt="Chameleon icon" />

**Auto-generate color scales. Manage design-system palettes and ship them straight to Figma Variables.**

[![Figma Community](https://img.shields.io/badge/Figma%20Community-install-a259ff?logo=figma&logoColor=white)](https://www.figma.com/community/plugin/1500136549076955309/chameleon-color-tokens)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Status](https://img.shields.io/badge/status-beta-orange.svg)](https://www.figma.com/community/plugin/1500136549076955309/chameleon-color-tokens)

<img src="./assets/01-cover.jpg" width="100%" alt="Chameleon — auto-generate color scales" />

</div>

Chameleon turns color-token work from a chore into a pleasure: start with one base color,
get a complete light **and** dark palette, keep it accessible, and export everything as
native Figma Variables or Token Studio JSON.

## Features

- 🎨 **Palette generation from a base color** — place a base color, get a full shade ramp (5–15 shades per palette)
- 🌒 **Automatic dark theme** — a harmonious dark version of every palette, built on perceptual brightness inversion with saturation correction
- ♿ **A11Y mode** — one toggle re-optimizes all palettes for WCAG: guaranteed contrast between shades, AA from shade 600+, AAA at 700+
- 🧷 **Export to Figma Variables** — collections, modes and aliases fully supported
- 📤 **JSON import & export** — compatible with Figma Variables and Token Studio formats
- ✏️ **Restructure freely** — rename shades, palettes, collections and modes without breaking references
- 🔁 **Full sync** — the plugin UI, Figma Variables and Token Studio all reflect the same tokens

## Screenshots

| | |
|---|---|
| ![Palette from a base color](./assets/02-palette-generation.jpg) | ![Accessibility mode](./assets/03-a11y-mode.jpg) |
| ![Import and export](./assets/04-import-export.jpg) | ![Full sync across tools](./assets/05-full-sync.jpg) |

## Under the hood

- Shade generation runs on a single **OKLab** (perceptual color space) engine for both themes
- Light theme edges: shade 50 ≈ 95% brightness → shade 900 ≈ 20%; dark theme: 15% → 85%
- The base color keeps its position in the ramp and is marked with a star
- A11Y mode builds ramps on perceived brightness with a minimum inter-shade contrast of ≥ 1.3:1 and a built-in WCAG contrast check (AA / AAA per shade)
- Dark theme inverts the brightness scale (lightest shade becomes darkest) while keeping the base color recognizable

## Install

**From Figma Community (recommended):**
[Chameleon — Color Tokens](https://www.figma.com/community/plugin/1500136549076955309/chameleon-color-tokens)

**Development build:**

```bash
npm install
npm run build
# Figma → Plugins → Development → Import plugin from manifest… → manifest.json
```

## Status

Beta — actively developed. Recent work: manual shade locking, OKLab engine unification.
Feedback and bug reports are welcome in [Issues](https://github.com/ikstro/chameleon/issues).

## License

[MIT](./LICENSE) © ikstro

---

Built by [ikstro](https://github.com/ikstro) — design systems & aviation products.
Also: [Follow the Path](https://github.com/ikstro/follow-the-path) (Figma plugin) · [Wind2Ride](https://github.com/ikstro/wind2ride-app) (cycling route planner).
