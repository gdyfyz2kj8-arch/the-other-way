# Week 1 Skeleton Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable skeleton on iPhone: tap to begin, pick one of six generated characters, tap around a placeholder Addis Ababa family compound, and play one turn-based family dinner with action points. Saves persist, and an on-device AI check runs for the Tell-All.

**Architecture:** Pure TypeScript rule modules in `src/core/` (no Phaser imports, fully unit-tested) and thin Phaser scenes in `src/scenes/` that render the state and forward taps. Content lives in JSON under `src/data/`. Static build, served from GitHub Pages under `/the-other-way/`.

**Tech Stack:** Phaser 3.90, TypeScript 5, Vite 6, Vitest 3, @mlc-ai/web-llm (lazy-loaded), Playwright for the iPhone-viewport smoke test.

**Spec:** [The Other Way: Game Design Doc](https://claude.ai/artifact/2HVWSYL6Z31pcioXmKYEq9), copied to `docs/superpowers/specs/2026-11-28-design.md`.

## Global Constraints

- iPhone first: landscape, touch only, safe-area insets respected, touch targets at least 44 CSS px.
- $0: no paid services, no API keys, no server. Only static files.
- Romance only: no sexual content anywhere, including AI output.
- No real people: generated faces and names only.
- Sound starts only after the first tap ("Tap to begin").
- Saves go to localStorage key `otw.save.v1`.
- Base path `/the-other-way/` in production builds.

## Review Focus

1. Safari private mode or full storage makes `localStorage.setItem` throw. Expected: the game keeps running and shows "Saves are off on this device." (Task 3 test: `save survives a throwing storage`.)
2. A corrupt or old-version save. Expected: it's ignored with a notice, never a crash. (Task 3 test: `load rejects garbage and wrong version`.)
3. A tap on an unreachable or blocked tile. Expected: the player walks to the nearest reachable tile, or doesn't move. Never freezes. (Task 4 test: `path to blocked tile returns nearest reachable`.)
4. Rotating the phone to portrait. Expected: a "Turn your phone sideways" overlay, with the game paused but not reset. (Task 5 Playwright test at 393x852.)
5. A phone with no WebGPU, or not enough memory. Expected: the Tell-All falls back to the line library silently. (Task 6 test: `chooses fallback when navigator.gpu missing`.)

---

### Task 1: Scaffold

**Files:** `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `public/manifest.webmanifest`, `public/sw.js`, `public/icons/icon-512.png`, `src/main.ts`, `src/styles.css`, `tests/smoke.test.ts`

- [ ] Install phaser, vite, typescript, vitest, @playwright/test.
- [ ] `index.html`: viewport `width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no`; `apple-mobile-web-app-capable`; manifest link; `#game` div; `#rotate` overlay shown by CSS `@media (orientation: portrait)`.
- [ ] `vite.config.ts`: `base: process.env.NODE_ENV === 'production' ? '/the-other-way/' : '/'`.
- [ ] Service worker: cache-first for built assets; registered only in production.
- [ ] Test `tests/smoke.test.ts`: imports `src/core/version.ts` and asserts `GAME_VERSION === '0.1.0'`.
- [ ] Run `npx vitest run` → PASS; `npm run build` → dist created. Commit.

### Task 2 is folded into Task 3 (setup lives with its first consumer).

### Task 3: Core rules (RNG, faces, characters, saves)

**Files:** `src/core/rng.ts`, `src/core/faces.ts`, `src/core/characters.ts`, `src/core/state.ts`, `src/core/save.ts`, tests mirrored under `tests/core/`.

**Interfaces (produces):**
- `makeRng(seed: number): Rng` with `next(): number` in [0,1), `int(min,max)`, `pick<T>(a: T[]): T`, `weighted<T>(items: [T, number][]): T`.
- `faceSvg(seed: number, opts: { gender: 'f'|'m' }): string`, a complete `<svg>` with viewBox `0 0 200 240`.
- `type Motive = 'sincere'|'visa'|'money'|'family-pressured'|'secret-past'`.
- `generateCharacter(seed: number, gender: 'f'|'m', country: string): Character` with `{ seed, name, gender, age, values: [Value,Value,Value], traits: [Trait,Trait], money, pride, faceSeed }`.
- `generatePartner(seed, gender, country): Partner`, a Character plus `motive: Motive`.
- `newGame(seed: number): GameState` and `save(state, storage?): SaveResult`, `load(storage?): GameState | null`.

- [ ] Tests: same seed gives the identical character and SVG; different seeds give different results; values are distinct; across 1000 partners, `sincere` is 50–65% (weights: sincere 58, visa 12, money 12, family-pressured 10, secret-past 8).
- [ ] Test `save survives a throwing storage`: storage whose setItem throws → `save` returns `{ ok: false, reason: 'storage' }`.
- [ ] Test `load rejects garbage and wrong version`: '{not json' → null; `{v:0}` → null.
- [ ] Implement, run, commit.

### Task 4: Iso map, pathfinding, social-scene engine

**Files:** `src/core/iso.ts`, `src/core/path.ts`, `src/core/social.ts`, `src/data/ethiopia/compound.json`, tests.

**Interfaces:**
- `isoToScreen(tx, ty, tileW=128, tileH=64): {x,y}` and `screenToIso(x, y, ...)` (inverses, with a floor for the tile).
- `findPath(grid: number[][], from: [n,n], to: [n,n]): [n,n][]` (A*, 4-way; 1 = blocked). On a blocked target, path to the nearest reachable tile by Manhattan distance.
- `type Move = 'flirt'|'joke'|'compliment'|'defer'|'share-true'|'show-off'|'hold-hands'|'excuse'`.
- `resolveMove(ctx: SceneCtx, move: Move, targetId: string, roll: number): MoveResult`, with `ctx = { pdaTolerance: 1..5, public: boolean, actors, ap }`; costs 1 AP each, 2 AP per round.
- Rules pinned here: `hold-hands` in public with `pdaTolerance <= 2` always fails and costs Family standing −10. `show-off` raises the player's pride +5. `share-true` succeeds if `roll + 0.2*(100 - target.pride)/100 > 0.5`.
- [ ] Tests: iso round-trip; path around a wall; `path to blocked tile returns nearest reachable`; AP exhausts after 2 moves; the hold-hands rule at tolerance 2.
- [ ] Implement, run, commit.

### Task 5: Phaser scenes

**Files:** `src/scenes/Boot.ts`, `Title.ts`, `CharacterSelect.ts`, `Explore.ts`, `Dinner.ts`, `src/ui/buttons.ts`, `tests/e2e/smoke.spec.ts`.

- [ ] Title shows "Tap to begin"; the first tap unlocks audio and goes to CharacterSelect.
- [ ] CharacterSelect: two rows (3 women, 3 men), each card a face SVG as a texture, plus name, age and values; tap to choose; "Reroll" button.
- [ ] Explore: compound.json drawn as iso diamonds with procedural colors; tap to walk along findPath; a door tile triggers Dinner.
- [ ] Dinner: four seats (partner, mother, brother, elder), a bottom bar of move buttons, an AP pips display, a log line per move, End Round. Uses `resolveMove`, then saves.
- [ ] Playwright at 852x393 (iPhone landscape): title → tap → select → explore → dinner, with no console errors; screenshot per step. At 393x852 the rotate overlay is visible.
- [ ] Commit.

### Task 6: On-device AI Tell-All spike

**Files:** `src/core/tellall/capability.ts`, `src/core/tellall/prompt.ts`, `src/lab/ai.html`, tests.

- [ ] `chooseTellAllEngine(env: { gpu?: unknown, deviceMemory?: number }): 'webllm'|'library'`. `'library'` when gpu is missing.
- [ ] `buildTellAllPrompt(log: RunLog): string`: system rules (romance only, no real people, roast choices not the player, 250 words) plus the 8–12 picked moments.
- [ ] Test `chooses fallback when navigator.gpu missing`; test that the prompt contains the ending and the moment lines, and never exceeds 3000 chars.
- [ ] `lab/ai.html`: loads WebLLM `Qwen3-0.6B-q4f16_1-MLC`, generates a sample Tell-All from a fake log, and shows the tokens/sec rate. Dad runs it on the iPhone 17 Air.
- [ ] Commit.
