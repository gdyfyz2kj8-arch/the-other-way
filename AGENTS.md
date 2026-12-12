# The Other Way: handoff for AI agents

Paused 2026-12-12. Read docs/HANDOFF.md first.

Read this first, before you touch dialogue or anything else. It tells you what the game is,
what you must never break, how dialogue is built, how to add to it, and what is left to do.

## 1. What this is, and for whom

*The Other Way* is a turn-based romance-and-survival game for the browser, made by the
Hall family ("the House of Doofus Aurelias") as a **Christmas 2026 gift for Deanna**. It is
inspired by the TV format where an American moves abroad for love. The player falls for
someone from another country, moves there for 52 weeks, wins over (or loses) the family,
survives the elders' negotiation, a big fight and a wedding, lives as newlyweds, may uncover
a scheming partner, and ends on a Tell-All couch.

- Live: https://gdyfyz2kj8-arch.github.io/the-other-way/ (GitHub Pages, deploys on every push to `main`).
- Repo: `gdyfyz2kj8-arch/the-other-way`. Stack: Phaser 3 + TypeScript + Vite, Vitest, Playwright.
- Six playable countries: Ethiopia (the handcrafted first map: Deanna studies the Queen of
  Sheba), Mexico, Japan, Egypt, the Philippines, Vietnam.
- Design doc (Claude Docs): "The Other Way: Game Design Doc". Culture database (Claude
  Sheet): "90 Day Game — Culture Database (20 Countries)", with a *WVS figures* tab.
  Design system (Claude artifact): "The Other Way" design system (tokens, fonts, art direction).

### Hard rules (never break these)

1. **Strictly romantic. No sexual content.** The partner's side hustles are PG-13 and only
   referred to, never shown. Public affection is a *mechanic* (it can offend), never content.
2. **Free, with no paid APIs.** No keys, no servers. The only AI is the Tell-All writer, a
   small open model (Qwen3-1.7B through WebLLM) running on the player's own computer, with a
   scripted fallback (`src/core/tellall/library.ts`).
3. **Desktop browser** (1280×720, FIT scale). Mouse first; keyboard shortcuts optional.
4. **Playable by someone who never plays games.** Plain words, two clicks to any move,
   tips that explain, nothing locked without saying why.
5. **Never call anything a "wave" in words a player or the owner reads.** The game's units are
   scenes and weeks. Name the survey round by its years: "World Values Survey (2017–2022)".
   (Code comments may still say WVS Wave 7; the formal citation keeps its own title.)
6. **Every culture claim about values, family pressure or tension is backed by the World
   Values Survey (WVS) Wave 7** and cited. Holidays, customs and words come from separate
   cultural research and need a native-speaker check. Never invent a statistic. Phrase
   culture as a tendency ("family approval tends to weigh heavily"), never a rule.
7. **Original characters only.** No real people, no cast members from the show, no
   copyrighted characters, no quotes from the show.
8. **Respect, not mockery.** The joke is always on the player's ego, never on the culture.
   No poverty-porn: every country shows its modern side too.
9. **Saves must keep loading.** New state goes in optional fields or in `st.flags`
   (e.g. `tone.listen`), never a required field without a migration (`src/core/save.ts`).

## 2. Run, test, ship

```bash
npm install
npm run dev                 # local server
npm test                    # unit tests (Vitest) — must stay green
npm run e2e                 # browser tests (Playwright, ~10 min); uses /usr/bin/google-chrome
npm run sim -- 400 --country=egypt   # headless balance simulator, four player types
npm run build               # production build (Pages does this on push)
```

- `tests/core/packs.test.ts` validates every country pack (see §5); run it after any
  dialogue change.
- Known flake: the e2e test "wedding → married-life ask → confrontation → Tell-All" can time
  out when run in parallel on a slow machine. Re-run it alone (`npx playwright test -g wedding`)
  before calling it a failure.
- The e2e helper `tapMove(page, move)` calls `Social.revealMove(move)`, which opens the
  move's theme on the wheel and returns its screen position. Keep that method if you change
  the wheel.
- Tests skip the first-time tips by setting `localStorage` keys `tow-tips-map` and
  `tow-tips-scene` to `'1'`.
- Commits: small, descriptive, and end with the attribution lines your harness requires.
  Push to `main` deploys. Don't commit `.env` files or secrets (there are none; keep it so).

## 3. Where dialogue lives

| What | File |
|---|---|
| The 13 moves, their labels and generic outcome lines | `src/core/social.ts` (`MOVE_LABELS`, `TIRED`, outcome text) |
| How a move resolves (culture, taboos, fatigue, pride, misses) | `src/core/sceneRun.ts`, `src/core/social.ts` |
| Family reactions and challenges ("counters") | `src/core/counter.ts` (`Challenge`), `src/core/family.ts` (rivalries, sabotage) |
| The move wheel (themes, costs, locks, play style) | `src/ui/wheel.ts` |
| Hover hint for each move | `src/ui/tutorial.ts` (`MOVE_HINTS`) |
| Tutorial pages and first-time tips | `src/ui/tutorial.ts` (`HOW_TO_PLAY`, `MAP_TIPS`, `SCENE_TIPS`) |
| One country's content | `src/data/<country>/index.ts` (Ethiopia is split into `scenes.ts`, `family.ts`, `words.ts`, `fights.ts`, `seasons.ts`) |
| The pack contract | `src/data/pack.ts` (`CountryPack`) |
| Shared builders | `src/data/shared.ts` (`spec`, `holiday`, `fightScene`, `confrontationScene`, `mapFrom`) |
| Pride stings, cold wars | `src/core/pride.ts` |
| Confessionals (talking to camera) | `src/core/confessional.ts` |
| Schemes (a dishonest partner's asks) | `src/core/scheme.ts` |
| Friends and their warnings | `src/core/friends.ts` |
| The player's secret | `src/core/secrets.ts` |
| Language competence stages (the top-right note) | `src/core/competence.ts` |
| Tell-All: scripted lines, AI prompt, parser | `src/core/tellall/library.ts`, `prompt.ts`, `ai.ts` |
| WVS numbers and the rules that use them | `src/data/wvs.json`, `src/core/wvs.ts`, `src/data/cultures.ts` |

Tokens like `{city}`, `{foreigner}`, `{staple}`, `{wiseFigure}`, `{papers}`, `{community}`,
`{secretTown}`, `{exportBiz}`, `{airport}`, `{lang}`, `{country}` are filled from the pack's
`flavor` by `fill()` in `src/data/pack.ts`. Use them in shared text so it fits every country.

## 4. How a conversation works (the model you're writing for)

1. **The wheel.** Moves are grouped into six fixed tones, always in the same place:
   Listen (Ask About Theirs, What Did You Mean?), Show respect (Defer, Try the language),
   Open up (Be Honest, Compliment, Talk About Home), Romance (Flirt, Hold Hands, Our Thing),
   Lighten up (Joke, Show Off), Step out (Excuse Yourself). Click a tone, then a move, then
   a person. Each move shows its cost ("Safe", "A little risky", "Risky in public"…). Locked
   moves stay visible, greyed, with the reason. After a few choices the hub names the
   player's style (the Listener, the Romantic…), counted in `st.flags['tone.<id>']`.
2. **A scene** has a cast, a number of actions, an intro, an end line, a `pool` of
   `challenges` and `ambient` beats, optional `forbidden` moves (with the line shown when
   broken), `hidden` moves (absent here), and a `reward` (an etiquette, a friend, approval).
3. **Challenges** are the heart of it: a relative or stranger does something that asks for a
   reply. `{ by, id, text, expects: Move[], bonus, penalty, goodText, badText }`. If the
   player's next move is in `expects`, they get `bonus` and `goodText`; otherwise `penalty`
   and `badText`.
4. **Culture modulates everything.** Each country's public-affection tolerance, family
   approval and taboo topics come from WVS (`cultures.ts`), so the same Joke or Hold Hands
   lands differently in Tokyo and Cairo. Taboo topics make jokes and some questions misfire.
5. **The partner can mistranslate or soften** what relatives say (`lang.mistranslations`,
   `lang.softenings`) until the player learns words (`lang.words`, used by Try the language).
6. **Big fights** pick a topic from `fights`, ordered by the biggest WVS gap from the US;
   the last action's style (give in / split the difference / make our own / work it out)
   decides how it ends.
7. **Consequences are delayed** on purpose: pride stings, cold wars, a relative turning
   saboteur, confessionals aired weeks later, a hidden blunder revealed at the Tell-All.

### Design principles to keep (from Danny Allen, "The Three Ds of Narrative Design")

- **Dialog:** one consistent tone template so players build a character. Cover many
  personalities in the grey area, not just nice/rude. Always offer a way out.
- **Decision:** every choice has a visible cost; no perfect answers; consequences may arrive
  later. Gate options behind growth (words learned, closeness) and say why they're locked.
- **iDentity:** the player should recognise themselves in how they play (the style name,
  their values, their secret, the Tell-All verdict).
- **Clarity beats artistry.** Short, specific, concrete lines.

## 5. Writing rules

- Second person for the player ("you"); present tense; warm, curious, a little wry.
- Lines are short: a challenge `text` ≤ ~200 characters, `goodText`/`badText` ≤ ~140.
- Real curly quotes (“ ”, ’). Sentence case. No emoji in dialogue.
- `goodText` should feel earned and specific; `badText` should sting but be funny, never cruel.
- Name food, places and customs precisely and respectfully (doro wat, not "stew").
- Native words: give the script (`am`), a romanisation (`roman`) and the meaning; mark rude
  ones `rude: true`. Flag every new word for native-speaker review in the commit message.
- Every new values/family/tension claim gets a WVS citation in a code comment, e.g.
  `// 82% vs US 10%: having children is a duty to society (Q37)`. Check the question
  number against `src/data/wvs.json` labels: Q27 is "make my parents proud", Q37 is
  "children are a duty to society", Q22 is gay neighbours, Q25 is unmarried-couple neighbours.
  (These were mixed up once; don't repeat it.)

### Checklist for any dialogue change

1. `by` must be someone in the scene's `cast`; `expects` must be real moves; at least one
   expected move should be one a careful player would plausibly choose.
2. Holidays: `week` in 1–52, unique and in order within a pack; a fast's etiquette must be
   earnable (a holiday reward with `needFlag: 'fasted'`).
3. Packs need ≥ 5 holidays, ≥ 10 words, ≥ 3 mistranslations, ≥ 5 inside phrases, ≥ 3 fights
   with a valid `basis` (`gender` | `family` | `faith` | `children`), and reachable map hotspots.
4. `npm test` green (especially `packs.test.ts`).
5. `npm run sim -- 400 --country=<id>`: a careful player should reach True Love roughly
   55–70% of the time and a casual one 35–60%. Today Egypt (75%) and the Philippines (73%)
   run easy; fix with WVS-grounded pressure, not arbitrary penalties.
6. Look at it: run the game, play the scene, check nothing overlaps (the wheel sits at
   y≈612; the log at y≈392; people at the top).

## 6. Adding things

- **A challenge:** add it to a scene's `pool.challenges` in the country pack (or to the
  family pool in `family` for dinner-style scenes).
- **A scene or holiday:** use `holiday(id, title, actions, setting, cast, intro, endLine, challenges, extra)`
  from `shared.ts`; settings are drawn in `Social.ts` (`drawSetting`).
- **A country:** copy the shape of `src/data/vietnam/index.ts`; the country must be in WVS
  Wave 7 (`src/data/wvs.json`); register it in `src/core/country.ts` (`COUNTRIES`,
  `REGION_OF`), `src/core/characters.ts` (names, towns) and `src/data/packs.ts`.
- **A move:** rare and expensive (touches social rules, counters, the wheel, costs, hints,
  tests). Propose it to the owner first.

## 7. What's next (in rough priority order)

1. **Companion interruptions** (Allen's suggestion): the partner cuts in mid-scene, to rescue
   the player or to make things worse, based on love, pride and motive.
2. **More grey-area replies** inside each tone (e.g. two flavours of honesty: tactful vs blunt).
3. **Native-speaker review** of all phrasebook words (Amharic, Spanish, Japanese, Arabic,
   Tagalog, Vietnamese), especially tones and politeness levels.
4. **Balance** Egypt and the Philippines down into the bands above.
5. **Unique map layouts** for Japan, Egypt, the Philippines and Vietnam (they share one).
6. **Art:** low-cost cel shading is in (ink outlines, one hard shadow, hatching; see
   `src/core/faces.ts`). Owner's direction: "Borderlands meets Paprika and Studio Ghibli".
   Next: hand-wobbled ink, ink on map walls, bolder dream colours for the Tell-All and
   confessionals. Do not use the studio's name, characters or stills.
7. **The other 14 countries** in the culture database, as patches in 2027.
8. **Before any commercial sale:** WVS data is licensed for non-profit use only (ask the WVS
   Association for permission or replace the data), and the title must change (Discovery owns
   the "90 Day Fiancé The Other Way" mark). Get a lawyer's read on both.
9. Keep the design doc and the culture sheet in sync with what ships.

Tools: Meshy (3D) is installed but blocked until `api.meshy.ai` and `www.meshy.ai` are allowed
in claude.ai Settings → Capabilities, and costs credits; ask before spending. The owner
rejected the mojulo 3D look; don't use it.

## 8. Working with the family

- The owner is Ryan; the household calls itself the House of Doofus Aurelias and likes
  affectionate sarcasm about how dumb they are. Keep it playful, drop it if anyone is upset.
- Their guiding lens is Alan Watts' *The Book*: we're part of one whole, not separate egos
  against the world; favour play, connection, and working with things rather than against
  them. The game already embodies it: the family is not an enemy to beat, and the player
  loses by fighting the culture and wins by going with it. Keep that spirit in new dialogue.
- Report results plainly: what changed, how it was checked, what's still rough. Ask before
  anything costly, irreversible, or public (pricing, sharing, spending credits).
