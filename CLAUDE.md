# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Chameleon — a Figma plugin for generating and managing color design tokens. From a base color it generates shade ramps, an automatic dark theme, and an optional WCAG-oriented A11Y palette, then exports to **Figma Variables** (applied directly into the file) or to **JSON** (Figma-native or Token Studio format).

## Commands

```
npm run build      # production build → dist/
npm run dev         # development build, watch mode (alias: npm run start)
npm run clean       # remove dist/
```

There are **no tests and no linter** configured. After code changes, run `npm run build` and confirm it compiles (the Cursor rule mandates this).

Windows / PowerShell environment: run commands on separate lines, do **not** use `&&` or Unix-style chaining.

To load in Figma: build, then import `manifest.json` via Figma → Plugins → Development → Import plugin from manifest. After editing only `ui.html`, `scripts/touch-ui.js` can re-stamp it so Figma reloads.

## Two-thread architecture (critical to understand)

Figma plugins run two separate JS contexts. This repo treats them very differently:

- **Main thread (sandbox):** [code.js](code.js) at the repo root. Hand-written plain JS, has the `figma.*` API. **It is NOT compiled from TypeScript.** Webpack's `afterEmit` hook in [webpack.config.js](webpack.config.js) copies the root `code.js` verbatim into `dist/code.js` (no minification, no transpile). Edit `code.js` directly. Note: [src/code.ts](src/code.ts) exists but is **dead/legacy** — webpack's only entry is `ui`, so `src/code.ts` is never built.
- **UI thread:** [src/ui.tsx](src/ui.tsx) → React app, the only webpack entry. Compiled to `dist/ui.js` and **inlined into `dist/ui.html`** (Figma requires a single self-contained HTML; `InlineChunkHtmlPlugin` does this). The UI has no `figma.*` access.

The manifest ([manifest.json](manifest.json)) points `main` → `dist/code.js`, `ui` → `dist/ui.html`. `networkAccess` is `none` — the plugin must work fully offline.

The two threads talk only via `postMessage`. UI → main: `parent.postMessage({ pluginMessage: {...} }, '*')`. Main → UI: `figma.ui.postMessage({...})`. Message `type` strings are the contract; see the `PluginMessage` union in [src/types.ts](src/types.ts) and the `if (msg.type === ...)` handlers in [code.js](code.js). Key flows: `EXPORT_TO_FIGMA` (UI sends token data, main applies it as Figma Variables), `GET_FIGMA_COLLECTIONS` / `IMPORT_FIGMA_COLLECTION` (read existing variables back), `CLOSE_PLUGIN`, `NOTIFY`.

## State model

Single Zustand store: [src/store.ts](src/store.ts) (`useTokensStore`), persisted to `localStorage` under key `chameleon-tokens-storage`. Token-mutating logic lives **outside** the store in [src/storeActions.ts](src/storeActions.ts) (`globalTokenActions`, `semanticTokenActions`, `componentTokenActions`, `exportActions`) — these call `useTokensStore.setState(...)` directly rather than being store methods.

Three token tiers, each split by theme (`light` / `dark`):
- **global** — color palettes; each palette has a `baseColor` and a generated `shades[]` ramp.
- **semantic** — named tokens that reference global shades (e.g. `reference: 'global.primary.500'`), grouped into categories. The full default semantic set is defined in `createSemanticTokens` in [src/storeActions.ts](src/storeActions.ts).
- **component** — per-component, per-state tokens (largely scaffolded; export TODO).

### The light-is-source-of-truth invariant (important)

**Light theme is authoritative; dark is always derived.** Almost every action in [src/storeActions.ts](src/storeActions.ts) sets `operationalTheme = 'light'`, mutates the light theme, then calls `generateDarkTheme()` ([src/utils/darkThemeGenerator.ts](src/utils/darkThemeGenerator.ts)) to regenerate the dark palettes. When the user is editing in dark mode, the action first maps the dark palette back to its light counterpart **by `name`** (dark and light palettes share names, not IDs) and edits the light one. Do not write dark palettes directly — change light and regenerate.

## Color generation

- [src/utils/colorShadeGenerator.ts](src/utils/colorShadeGenerator.ts) — shade ramp generation. Two algorithms selected by the store's `a11yMode` flag: standard `generateColorShades` (aesthetic, base color centered at shade 500) and `generateA11yColorShades` (perceived-brightness scale, guaranteed contrast ≥ ~1.3:1 between neighbors). Shade count is user-configurable 5–15.
- [src/utils/darkThemeGenerator.ts](src/utils/darkThemeGenerator.ts) — inverts the lightness scale (50 ↔ 900), keeps base at 500, boosts saturation for dark shades.
- [src/utils/contrastChecker.ts](src/utils/contrastChecker.ts) — WCAG contrast checks.
- Color math throughout uses **colord** with `mix`, `names`, `a11y` plugins.
- [src/utils/shadeLocks.ts](src/utils/shadeLocks.ts) — **manual mode**. When the user pins (`locked`) shades, `applyLockedShades` re-interpolates the unlocked shades that sit between anchors (perceptual LAB mix). Anchors are the ramp ends + locked shades **only** — the base shade is *not* an automatic anchor (it anchors solely if the user explicitly locks it); with no locks the ramp is returned untouched. Locks are per-theme. In the UI the yellow base dot is hidden ([ColorPaletteRow.tsx](src/components/ColorPaletteRow.tsx)) once the center swatch value diverges from `baseColor`, while the `isBase` data flag stays intact (export + dark-theme generation depend on it). `manualMode` is a UI-only gate, not persisted.

Toggling A11Y mode or changing shade count triggers a full regeneration of every palette from its stored `baseColor`.

## Export / import modules

Feature modules under [src/modules/](src/modules/), each with `components/`, `hooks/`, `utils/`, and a barrel `index.ts`:
- **export** — `convertToFigma.ts` (Figma Variables JSON with collections/modes/aliases) and `convertToTokenStudio.ts` (Token Studio format). `exportActions.exportToFigma` in [src/storeActions.ts](src/storeActions.ts) drives both, with `mode: 'apply'` (postMessage to main thread) or `'download'` (blob download).
- **import** / **import-export** / **tokenStudio** — modals and parsers for reading tokens back in.

`ref/*.json` are reference fixtures (real Token Studio / editor exports) for testing import/export shapes.

## UI conventions

- React 18 + Zustand. Component primitives in [src/components/ui/](src/components/ui/) are Radix-based (shadcn-style: `class-variance-authority` + `clsx` + `tailwind-merge`, `cn()` helper in [src/lib/utils.ts](src/lib/utils.ts)). Styling is a mix of these utilities and CSS Modules in [src/styles/](src/styles/).
- Webpack import aliases exist (`@components`, `@styles`, `@utils`, `@pages`, `@store`) but most code uses relative imports; `@pages`/`@store` point at paths that aren't directories.
- **Language rule** (from `.cursor/rules/`): all code, comments, identifiers, and UI text must be in **English** by default — only switch UI to Russian if explicitly requested. Note that much of the existing codebase still has Russian comments; new code should be English.

## Gotchas

- Editing `src/code.ts` does nothing — edit root [code.js](code.js) for main-thread logic.
- The plugin window is fixed at 800×720 (`figma.showUI` in [code.js](code.js)).
- Persisted store can hold stale data across reloads; the reset flow clears `localStorage` (`chameleon-tokens-storage`) and restarts the plugin via `figma.root.setRelaunchData` + `figma.closePlugin`.
