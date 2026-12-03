# Voice-over

Characters speak with ordinary mp3 files. Nothing is generated at runtime: no API, no key, no server. The game stays a folder of static files and still loads under the GitHub Pages base path `/the-other-way/`.

Voice settings live in their own `localStorage` key (`otw.voice.v1`). They are not part of the save (`otw.save.v1`), so a game saved before voice-over still loads.

## Ids

A spoken line keeps one id for as long as it stays in the same place:

```
<country>.<slot>.<speaker>.<key>
```

| Piece | Meaning |
|---|---|
| country | Pack id: `japan`, `ethiopia`, … |
| slot | Scene id (`wedding`, `fight`, `tsukimi`), or `family`, `mistranslation`, `softening`, `sting`, `sabotage`, `tellall`, `interrupt` |
| speaker | `partner`, `mother`, `brother`, `elder`, `vendor`, `stranger`, `advocate`, or a Tell-All role: `host`, `you`, `family`, `audience`, `verdict` |
| key | The line's existing challenge id (`video-call`, `serving`) when it has one. Otherwise a source-order index: `a01`, `a02` for ambient beats (counted per speaker inside that scene), `01`, `02` for mistranslations, softenings and stings. The family translation the partner speaks is `translate`. |

Editing the words does not change the id. Inserting or reordering an ambient beat, a sting, a mistranslation or a softening *above* a recorded line does, because those keys are positions. Append new lines. Challenge ids do not move when the wording changes or when other challenges are reordered.

Shared sting lines are numbered first, then that country's own, so a new local sting does not renumber the shared ones.

A partner cut-in uses slot `interrupt` and a named key (`rescue`, `save-face`, `pile-on`, `spotlight`, `cover-visa`, `cover-money`, `cover-secret`). The spoken line is what they say. The joke after it is narration and is not recorded. Renaming a key changes the id; editing the words does not.

Tell-All lines use the same shape (`japan.tellall.partner.reveal-sincere`). A line that quotes the run log is `dynamic: true`. A line that cannot be said once the rolled name is removed is `needsName: true`. Those two are listed so they are not recorded by accident. They are not played.

The text in the manifest is what a person reads aloud. `{city}`, `{lang}` and the other country words are filled in. `{name}` and the other rolled names are removed. Direct speech in quotes is the line; a stage direction with no quote is read as a sentence that names the role ("Your partner…", "The grandfather…"), never the generated proper name.

## Files

```
public/voice/<country>/<id>_m.mp3
public/voice/<country>/<id>_f.mp3
public/voice/<country>/<id>.mp3
```

`_m` and `_f` are for a speaker whose gender is rolled: the partner, a stranger, and the player (`you`) on the Tell-All. A fixed role is one file, `<id>.mp3`, or `<id>_<gender>.mp3` when the recording was made in that role's voice: mother, the Tell-All host, the verdict, and the family voice are female; brother, elder, the go-between, and the vendor are male (the vendor uses this run's vendor if one is on screen). Host, verdict, and family use the other gender only when that is the only file recorded. The game never requests a path that is not in the available list.

The game only requests files listed in `src/data/voice/available.json`. A line with no file is skipped. There is no console error and the scene continues. `npm run voice:manifest` rewrites that list by scanning `public/voice`, and rewrites `src/data/voice/manifest.json`.

Paths go through Vite's `base`, so the same files work at `/voice/...` in dev and `/the-other-way/voice/...` on GitHub Pages.

## Playback

The title screen unlocks sound on the first click, the same click that resumes the Web Audio context. A new line stops the one still playing. The **Sound** button on the title, the map, a scene and the Tell-All opens Voice, Music, and Effects. Voice still cycles "Voice on", "Voice quiet" and "Voice off". That choice, plus music and effects, is the `otw.voice.v1` setting. An older `{ muted, volume }` value is still the voice channel. Music and sound effects are described in [audio.md](audio.md).

When a Japan clip has a `spokenText` (the English line plus a short Japanese phrase), that text is shown as a subtitle above the scene log. It is not part of the save.

## Japan pilot

Eight partner lines, female voice Rie and male voice Sho. The studio ids are in `provisionalId`. The game ids are the ones in this document.

| Game id | Was | Read aloud |
|---|---|---|
| `japan.wedding.partner.a01` | `japan.wedding.ambient.partner` | We did it. |
| `japan.fight.partner.a04` | `japan.fight.ambient.partner` | Mō ii. |
| `japan.mistranslation.partner.01` | `japan.mistranslation.told` | She says the weather is very nice today. |
| `japan.mistranslation.partner.02` | `japan.mistranslation.told.2` | He asks if you like sushi. |
| `japan.mistranslation.partner.03` | `japan.mistranslation.told.3` | She says please, eat more. |
| `japan.softening.partner.01` | `japan.softening.partner` | She says your Japanese is… very brave. |
| `japan.softening.partner.02` | `japan.softening.partner.2` | He says it is fine. Interesting. |
| `japan.family.partner.translate` | `japan.family.translate` | She says welcome. |

The mapping, including `spokenText` for the subtitle, is `src/data/voice/japan-clips.json` (copied to `public/voice/japan/index.json` beside the mp3s). The same file now covers every Japan recording that matches a manifest line, not only the pilot. Lines that still have no file, and studio clips that matched nothing, are listed in `docs/voice-todo-japan.json`.

## Adding audio for a country

1. `npm run voice:manifest` and open that country in `src/data/voice/manifest.json`.
2. Record lines whose `needsName` and `dynamic` are both false. Use `text`. Skip the rest, or rewrite them so they can be said without a proper name.
3. Save the mp3s under `public/voice/<country>/` with the names in each line's `files` array (44.1 kHz, 128 kbps mono is what the Japan pilot uses).
4. Run `npm run voice:manifest` again so `available.json` includes the new files.
5. Optional: add a clips json (id, spokenText) next to `src/data/voice/japan-clips.json` and register it in `src/core/voice/clips.ts` if the recording adds words the subtitle should show.

`npm test` covers the ids, the manifest, and a missing file. `npm run build` checks the static bundle. Browser tests are `npm run e2e`. The wedding Tell-All spec can time out when several browser tests run at once; run `npx playwright test -g wedding` on its own before treating that one as a failure.
