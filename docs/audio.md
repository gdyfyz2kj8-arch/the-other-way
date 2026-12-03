# Music and sound effects

Static files only. Nothing is generated at runtime, and nothing is stored in the save (`otw.save.v1`). Mute and volume share the voice setting `otw.voice.v1`.

An old setting is `{ "muted": false, "volume": 1 }` and still means the voice channel. Music and effects are extra fields on that same object. A game saved before any of this still loads.

## Files

`src/data/audio/manifest.json` lists every asset: Phaser key, ogg then mp3 (paths relative to `public/`), length, loop, suggested volume. The files live in `public/audio/`. About 32 MB together, so the game does not preload them all.

- The title theme and the UI effects (plus the short drama sting) load as the title screen appears.
- A country's explore, wedding, and hospitality tracks load when that country is in play.
- Fight, elders, confrontation, confessional, Tell-All, and the ending stings load when that scene starts.

Ogg is listed first so a loop can be gapless. A missing file is skipped. The scene continues, and nothing is written to the console by the game.

## What plays where

| Place | Track |
|---|---|
| Title, character select | `music_title` |
| The map | `music_explore_<country>` (neutral bed if that country has none) |
| Wedding, hospitality | `music_wedding_<country>`, `music_hospitality_<country>` |
| Elders, fight, confrontation | the shared loops |
| Dinner, market, a faith day | that country's explore bed, ducked |
| Confessional booth | `music_confessional`, plus the REC blip |
| Tell-All | `music_tellall`, and the ending sting for the ending just earned |
| Fight-smoke pocket | nothing yet |

The pocket hook is `audio.playPocket('fight-smoke', this)`. It stays silent until the manifest has `music_pocket_fight_smoke`. No other code change is required.

Ordinary scenes duck the bed to half. A voice line ducks it further (about a fifth). Ending stings duck the couch while they play. Nothing plays before the first click on the title screen. Changing scenes crossfades over about half a second.

The **Sound** button (title, map, a scene, Tell-All) opens Voice, Music, and Effects. Each one goes full, quiet, off, and remembers it.

Clicks use `ui_click`. Back to the title or the compound uses `ui_back`. Starting a life uses `ui_confirm`. A move that lands uses `move_success`; one that doesn't uses `move_fail`. Reaching a hotspot, advancing a week, and the REC light have their own effects. `drama_sting` plays when a fight or confrontation starts, when a hidden blunder comes out ("Turns out:"), and when a secret is revealed.
