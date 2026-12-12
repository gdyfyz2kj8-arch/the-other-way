# The Other Way: handoff notes (Dec 12, 2026)

*Written Saturday, Dec 12, 2026, for Ryan and for any bot that picks this up later. Ryan moved all his bots to a new project (Callsign Bound) today. These notes describe where The Other Way stopped, so it can be picked up months from now.*

*The 8 AM summary promised for the morning of Dec 3 never went out. The routine \`the-other-way-morning-build-summary\` stopped because the account ran out of Grok Bot usage. These notes cover what that summary would have said.*

*How these notes were checked: the pull request (PR) states below were read from GitHub on Dec 12, 2026, around 10:20 AM PT. I didn't merge, close or comment on anything. Where GitHub differs from the overnight notes of Dec 3, I say what GitHub shows.*

---

## 1. Where things stand, at a glance

**Main is at \`00bfabd\`.** That's a surprise. The overnight notes ended at \`01095c1\` (#12). One more commit landed on main after the campaign: \`00bfabd\` "copy: never say 'wave' to players; name the survey round by its years". It was authored by **Claude**, not through a PR, on **Thu Dec 3, 6:50 PM PT**. It changes 3 files (+15/−9): \`AGENTS.md\`, \`src/core/credits.ts\` and \`src/scenes/CharacterSelect.ts\`. Players now read "World Values Survey (2017–2022)" instead of "Wave 7", and AGENTS.md has a new rule 5 saying never to call anything a "wave" in words a player or the owner reads. The GitHub Pages checks (\`build\`, \`deploy\`) succeeded on it. None of the overnight agents knew about this commit, so every open PR is now 1 commit further behind main than the Dec 3 notes say.

| PR | What it is | GitHub state (Dec 12) | Head | Base | mergeable_state | Next step |
|---|---|---|---|---|---|---|
| #16 | Live playtest round 4 fixes (includes #13) | **open** | \`613f340\` | main (base sha \`01095c1\`) | **clean** | Get the 3 failing e2e tests fixed, run the full suite, merge first |
| #13 | Late-scene fixes after the playtest pass | **open** | \`2b32f67\` | main (base sha \`8bceab7\`) | dirty | Included in #16. Close it once #16 merges. Don't merge it on its own |
| #6 | American-habit culture hooks | **open** | \`33f8e1a\` | main (base sha \`df70b83\`) | **dirty** (conflicts) | Rebase onto main after #16 |
| #7 | Music and sound effects | **open** | \`a70d09f\` | main (base sha \`303fad6\`) | **dirty** (conflicts) | Rebase onto main after #6 |
| #8 | Fight-smoke pocket world | **open** | \`52d3cec\` | \`cursor/music-and-sfx-53fb\` (base sha \`a70d09f\`) | unknown (stacked) | Merge after #7, then retarget to main if needed |
| #14 | Partner voice lines, all 6 countries | **open** | \`c0c9e4d\` | main (base sha \`8bceab7\`) | **clean** | Swap in the recut clips after Wren's rescan, rebase after #7 |
| #12 | Scene openings rewritten | merged Dec 3, 3:12 AM PT as \`01095c1\` | | | | done |
| #15 | Blank-screen fix (service worker) | merged Dec 3, 3:02 AM PT as \`303fad6\` | | | | done; Pip's live check passed |

**Planned merge order (unchanged):** #16 → #6 → #7 → #8 → #14. Everything goes to \`main\` through PRs (Ryan, t50u: "can you upload it all to the git hub repositiory too?").

---

## 2. What the game is

*The Other Way* is a turn-based romance game for the desktop browser, inspired by the TV format where an American moves abroad for love. The player falls for someone from another country and moves there for 52 weeks. They win over (or lose) the family, get through the elders' negotiation, a big fight and a wedding, live as newlyweds, and end on a Tell-All couch. The year ends at a fork: the mushroom park (Mania) or the mazes (Dementia). There are six playable countries: Ethiopia, Mexico, Japan, Egypt, the Philippines and Vietnam.

It's **Ryan's Christmas 2026 gift for his wife, Deanna Hart Hall**. Deanna painted the pictures that hang in the game's rooms.

- **Repo:** https://github.com/gdyfyz2kj8-arch/the-other-way
- **Live build:** https://gdyfyz2kj8-arch.github.io/the-other-way/ (GitHub Pages; it deploys on every push to \`main\`). It answered HTTP 200 on Dec 12.
- **Read first:** \`AGENTS.md\` in the repo root. It's the handoff brief for coding agents and lists the never-break rules: strictly romantic, free with no paid APIs, culture claims backed by the World Values Survey, original characters only, the joke is on the player's ego, easy for non-gamers, and old saves must keep loading. Since \`00bfabd\` it also says never to write "wave" in player-facing text.

### Stack and tests
Phaser 3.90, TypeScript, Vite, Vitest (unit tests) and Playwright (browser tests).

\`\`\`bash
npm install
npm run dev                                   # local server
npx tsc --noEmit && npm test && npx playwright test   # the full check
npm run build                                 # production build
npm run sim -- 400 --country=egypt            # headless balance simulator
npm run voice:manifest                        # regenerate the voice manifest
\`\`\`

Known flake, from AGENTS.md: the e2e test "wedding → married-life ask → confrontation → Tell-All" can time out in parallel on a slow machine. Re-run it alone with \`npx playwright test -g wedding\` before calling it a failure.

The repo has no test CI. Its only checks are the Pages \`build\` and \`deploy\` jobs, and open PR heads have none. So "tests pass" has always meant the coding agent's reported suite. Re-run the suite yourself before merging.

### Save keys (in the browser's localStorage)
| Key | What it holds |
|---|---|
| \`otw.save.v1\` | The game save |
| \`otw.voice.v1\` | Sound settings (voice; #7 adds Music and Effects to the same key) |
| \`otw.madeit.v1\` | The mushroom park: couples who made it, kept apart from the run |
| \`banana.art.<id>\` | Banana easter-egg finds on Deanna's paintings (plus \`otw.bananas.v1\` on the device) |

---

## 3. What's merged into main

| PR | Title | Merge commit | Merged (PT) |
|---|---|---|---|
| #1 | Play character voice-over from static mp3s | \`9f09dbd\` | Dec 3, 12:58 AM |
| #3 | Jump to a week from the URL for late-scene playtests | \`04a5422\` | Dec 3, 1:24 AM |
| #4 | Content fixes: dates, player-ego jokes, Japan Q271, romantic secrets | \`397c280\` | Dec 3, 1:29 AM |
| #2 | The partner cuts into the conversation | \`38a0d82\` | Dec 3, 1:36 AM |
| #10 | Playtest clarity, readable type, and Ryan's credits | \`df70b83\` | Dec 3, 1:58 AM |
| #5 | Hang Deanna's paintings in the rooms | \`fbc4964\` | Dec 3, 2:03 AM |
| #9 | The year ends at a fork: the park, or the mazes | \`8bceab7\` | Dec 3, 2:34 AM |
| #15 | Fix blank screen for returning players (service worker) | \`303fad6\` | Dec 3, 3:02 AM |
| #12 | Rewrite scene openings so each night says what is at stake | \`01095c1\` | Dec 3, 3:12 AM |
| (none) | copy: never say 'wave' to players; name the survey round by its years (by Claude) | \`00bfabd\` | Dec 3, 6:50 PM |

There is no PR #11.

---

## 4. What's open, and what's left on each

### #16: Live playtest round 4 fixes (merge first)
- **Cloud agent:** \`bc-b9389008-3e6c-5a7f-9dca-52b7312a61a5\` (the same agent did #13).
- **State:** open, head \`613f340\` (last commit Dec 3, 3:26 AM PT), 9 commits, mergeable_state **clean**. A local trial merge with current main \`00bfabd\` also came out clean.
- **Includes #13:** #16 carries #13's three commits (late-scene fixes, "who can hear" without hovering, the Japan partner-name lock).
- **Where it stopped:** the agent had updated #16 onto main after #12. Then the browser tests weren't green: **11 of 16 passed, 3 failed and 2 didn't run**.
  1. **Wide-screen readability:** the check at 1366×768 fails because part of the move wheel never finishes appearing.
  2. **Elders fight:** the move buttons get stuck busy.
  3. **Blank-screen fix:** the reload after a new deploy fails, which blocked the two tests that didn't run. Those tests passed on main before #16, so this was treated as a regression from #16.
- The agent was asked to fix all three, get every test passing, and confirm that all six of Pip's and Sage's round-4 fixes are in, with where each lives in the code. **GitHub shows no newer commit: the head is still \`613f340\`.** So treat those fixes as not done.
- The PR description reports an earlier green run (tsc passed, Vitest 251 passed). Trust a fresh full run over that.
- The review is in \`/workspace/the-other-way-content/pr16-review.md\`. It asks for fixes to the injera and telosh glossary lines and to the end-card wording ("a fair amount", "of 100"). The commits "Correct injera and telosh…" suggest these were addressed. Check them against the review.
- **After merging:** close #13 as included, then have Pip check the live build.

### #13: Late-scene fixes after the playtest pass
- Open, head \`2b32f67\`, mergeable_state dirty (it conflicts with main in \`src/data/japan/index.ts\`).
- Its changes are already inside #16. Once #16 merges, close #13 with a note saying it's included. Don't merge it separately.

### #6: American habits the host family can answer
- **Cloud agent:** \`bc-f491a540-6ab6-5cf2-a1d3-5e785ceafb34\`.
- Open, head \`33f8e1a\`, mergeable_state **dirty**. It adds American-habit hooks the host family can answer: shoes at the door, treadmills, storage units, gender-reveal parties, and so on.
- The overnight notes say it passed review and only needs a rebase onto current main. A local trial merge with \`00bfabd\` conflicts in all six country packs (\`egypt/index.ts\`, \`ethiopia/scenes.ts\`, \`japan/index.ts\`, \`mexico/index.ts\`, \`philippines/index.ts\`, \`vietnam/index.ts\`) and in \`src/ui/kit.ts\`. It conflicts the same way with #16's head.
- #12 was written so the two can merge: its commit message says the six dinner and Genna lines "carry the shoes-at-the-door beat, in the same words as the American-habit branch". When resolving, keep that shared wording.
- The review is in \`/workspace/the-other-way-content/pr6-review.md\`.

### #7: Music and sound effects from static files
- **Cloud agent:** \`bc-042751fe-4737-5bda-b069-eefbcc3f53fb\`.
- Open, head \`a70d09f\`. The PR's base sha is now \`303fad6\` (the overnight notes said \`8bceab7\`, so it was rebased onto the service-worker fix). mergeable_state is **dirty**. A local trial merge with \`00bfabd\` conflicts in \`src/main.ts\` and \`src/ui/kit.ts\`. Against #16's head it also conflicts in \`Social.ts\` and \`Title.ts\`.
- Music and effects are static files under \`public/audio/\`. The Sound panel has Voice, Music and Effects, stored in \`otw.voice.v1\`. The PR description reports \`npm test\` 220 passed and e2e 6 passed on its head, and a 51 MB \`dist\`, 32 MB of it audio.
- The PR lists likely conflict spots: \`Social.ts\`, \`Explore.ts\`, \`Title.ts\`, \`CharacterSelect.ts\`, \`TellAll.ts\`, \`main.ts\`, \`voice/player.ts\`, \`voice/toggle.ts\`.

### #8: Carry a big fight into a walkable pocket world
- **Cloud agent:** \`bc-e0c0d42e-a613-5e28-9c15-1084ccae0876\`.
- Open, head \`52d3cec\`. It's **stacked** on the music branch \`cursor/music-and-sfx-53fb\` at \`a70d09f\`. mergeable_state is "unknown", which is normal for a stacked PR that hasn't been recomputed.
- A big fight now carries the couple into one of three small walkable arenas (swamp island, mushroom courtyard, foggy staircase). The arena is rolled fresh and stored on the save.
- **Juniper's review:** "PR #8 at ed6b3d2 is OK to merge after two small fixes." Those fixes were (a) putting the two day fight-cue lines on black-on-cream plates, and (b) stopping the "Last action" plate overlapping "How does this end?". Juniper said no new art check was needed if they landed as described.
- The fixes landed, and fresh stills are in \`/workspace/art/fight-smoke/pr8-round3/\`. I looked at both today. In \`arena-day-hud.png\` both fight cues sit on cream plates with dark text. In \`agreement-flash-peak.png\` "Last action" sits above "How does this end?" with a gap between them.
- The PR description reports tsc passing, 262 unit tests passing, and 11 e2e tests, of which 9 passed in the full run and 2 passed on a rerun.
- Two non-blocking notes from Juniper: the purple dim during the smoke creep washes over the HUD buttons, and the couple isn't visible at the flash peak. I can't see the couple in the round-3 flash-peak still either. Decide whether that's intended.
- GitHub stacks: a stacked PR can't be merged through the API (403) or retargeted (422) until it's unstacked. Merge #7 first, then retarget #8 to main.

### #14: Partner voice lines for all six countries
- **Cloud agent:** \`bc-6f4654dc-a74b-5cad-9c31-7cea27b96298\`.
- Open, head \`c0c9e4d\`, mergeable_state **clean** against current main. A local trial merge with \`00bfabd\` is clean too.
- It adds a male and a female partner recording for every country. Ethiopia had no clips before and plays now. The PR has 796 mp3s under \`public/voice\`, 668 of them new.
- **The clips in the PR are still the old, mostly silent cut.** I compared all 670 recut files in \`/workspace/voice/<country>/\` with the same filenames on the PR head \`c0c9e4d\`: **all 670 differ**, so the swap hasn't happened.
- What's left:
  1. **Wren's rescan** of the 670 recut clips. Voice Maker reported the recut done on Dec 3. I found no rescan report on the box. The only QA report, \`/workspace/scratch/voice-qa/REPORT.md\`, is the earlier scan of the silent cut ("NOT OK. Do not merge as-is").
  2. **Swap** the recut files into \`public/voice/\` on the PR branch.
  3. **Rebase after #7.** The overnight plan expected conflicts in \`Social.ts\` and \`TellAll.ts\`. A local trial merge of today's #7 head with today's #14 head came out **clean**, though. Expect real conflicts once #16 and #6 are in main: a trial merge of #16's head with #14's head conflicts in \`TellAll.ts\`.
  4. Run the full suite, then merge.
- The on-screen laugh line still reads \`(laughs, covers face)\` (\`src/core/tellall/beats.ts\`). That's the game text, and it's fine as a stage direction. The studio \`clips.json\` files now describe the recorded laughs, for example "Hahaha… もう、やだ。" for Japan.

---

## 5. Ryan's decisions

**Card answers, Dec 3, 1:45 AM PT (verbatim):**
- "Yes, merge PRs overnight that pass all tests and teammate review, in the planned order"
- "Keep cream-on-teal text for night scenes only"
- "Let the player pick Work it out and fail on camera"
- "Put Deanna's captions in the credits"
- "Record partner lines for all 6 countries on the free allowance"

**Ryan's other direct messages that night (verbatim):**
- "i'm going to bed soon, I'd like you to coordinate a continued build campaign and present to me the ways in which you'll do that without me, and then consolidate all of the critical build questions at the end"
- "can you upload it all to the git hub repositiory too?"

**Earlier decisions relayed by teammates** (these came through teammates, not in Ryan's own words in the record I have):
- Signposts and plates read **Mania** / **Dementia**. Both are in main (\`src/art/finaleMap.ts\`).
- Game over line: **"You were both just trying to get somewhere."** In main.
- **No Hall signature.** The code comment in \`src/data/captions.ts\` says "The Hall signature is hers, and is not used."
- Dusk HUD only after dark.
- Deanna's captions verbatim.
- The gallery is banana-tap only.
- Credits: **"Thank you to the Hall household, and in particular my beautiful and adoring wife, Deanna Hall."** In main (\`src/data/credits.ts\`), with Deanna's painting captions under "On the paintings".

**Standing preferences:** playful doofus sarcasm about the household; the Alan Watts *The Book* lens (we're part of one whole; favour play and connection); never sanitize war; don't draw on explicit adult titles for the family; ask before spending money or doing anything public; the game stays free, with no paid APIs.

**Approval rule used overnight:** only Ryan's own words count as approval. A teammate's say-so is never approval.

### Open question: night text
Ryan's 1:45 AM answer says **"Keep cream-on-teal text for night scenes only."** Separately, Juniper's card says Ryan picked **dimmer parchment plates at night**. These conflict. The overnight rule was to keep night text cream on teal until Ryan answers. **Ryan hasn't answered in the record I have.** Ask him before changing night text. #8's PR description says "Night plates stay cream on teal."

---

## 6. Lines that need a native speaker

None of these has been checked by a native reader yet. They're questions for a native speaker, not confirmed errors.

| Country | What to check |
|---|---|
| Japan | The Setsubun line that volunteers the player as the demon; the shrine wedding line that calls it "mostly family custom"; the yuinō (who is in the room: the partner is left out, and the "Yuki is not in this room" line); *nakōdo*; honorifics in the room list (only Riku gets -san) |
| Egypt | Colloquial spellings (katb el-kitab, ka'k, shai bel ne'na', shabka, mahr, eidiya); how the formal visit runs; the Fatiha; the stand-in elder who speaks for the player |
| Vietnam | The wedding line about unmarried couples next door; the ăn hỏi (red-lacquered trays, ancestors told, the stand-in uncle) |
| Ethiopia | Fasika: the grandfather waits to say "Christos tenesa"; Timkat: the tabots carried to the water, "the splash is the blessing" |
| Philippines | The pamamanhikan (who speaks, what's brought, the stand-in tito) |
| All voice languages | Spanish, Arabic, Tagalog, Vietnamese, Japanese phrases, and the Amharic. Voice Maker says the Ethiopia Amharic is its own translation and unreviewed. Speech-to-text can't judge Amharic |

The per-country culture reviews are in \`/workspace/the-other-way-content/review-notes/\` (egypt, ethiopia, japan, mexico, philippines, vietnam), with a summary in \`/workspace/the-other-way-content/README.md\`.

---

## 7. Voice, billing and loose ends

**Voice and billing (as of Dec 3):**
- Voice Maker found that 531 of the 668 new partner clips were digital silence. The cause was ffmpeg seeking on the output side. All 670 files were then recut from the raw takes (\`/workspace/voice/_raw/\`).
- Voice Maker re-recorded 31 takes for 1,459.85 credits, including real laughs for every country.
- **ElevenLabs Creator plan: 82,759 of 131,000 included credits used, $0 overage**, as reported by Voice Maker on Dec 3. Ryan asked for the free allowance only. Check the account before any new recording.
- My own check today: all 670 mp3s in \`/workspace/voice/\` decode with a non-silent peak (Japan 58, Mexico 122, Egypt 124, Philippines 122, Vietnam 122, Ethiopia 122). That only shows the files aren't silent. It doesn't check loudness, cuts or pronunciation, and nobody has listened to them.
- The old silent cut is backed up in \`/workspace/voice/_backup_silent/\`.

**The cafe painting isn't hung.** \`src/data/gallery.ts\` says "g03 stays in the manifest for the cafe, which this pass does not build", and "The cafe piece is not hung yet." The gallery test expects g03 not to be placed. Hanging it needs a cafe room, which doesn't exist yet.

**Fog-texture polish.** The overnight list had this as a leftover polish item. I couldn't find a written description of it on the box, so I don't know exactly what it covers. Look at the foggy-staircase arena in #8 and the ending fog in \`/workspace/art/ending/ENDING-ART-SPEC.md\`.

**Service-worker note.** #15 fixed the blank screen returning players saw after a deploy. The old worker cached \`index.html\` forever under \`otw-v1\`. Pip's live test passed: a browser stuck on the old version now loads the title screen by itself, and saves survive. The overnight note said a device stuck on the very old worker might still need **one manual reload**. The live-test screenshots are in \`/workspace/playtest5/\`. #16's failing deploy-reload e2e test touches this area, so re-check it when #16 is fixed.

**Ending stills** for the 8 AM summary are in \`/workspace/art/review/pr9-round3/\`.

---

## 8. Where things live on the box

| Path | What's there |
|---|---|
| \`/workspace/the-other-way/\` | A local clone (checked out on the \`pr9-review-readonly\` branch). \`origin/main\` is at \`00bfabd\` |
| \`/workspace/the-other-way-content/\` | Culture and content reviews: \`README.md\`, \`review-notes/<country>.md\`, \`pr2/4/6/10/12/13/16-review.md\`, \`scene-intros-<country>.md\`, \`american-gross-habits.md\`, \`credits.md\`, \`unbuilt-countries.md\` |
| \`/workspace/art/\` | Art direction and stills: \`round1\`–\`round3b\` (style rounds), \`black-text\`, \`deanna-ref\` (Deanna's reference paintings), \`gallery\` (spec, mockups, \`pr5-review\`), \`ending\` (spec), \`fight-smoke\` (spec, \`pr8-review\`, \`pr8-round2\`, \`pr8-round3\`), \`review/pr9*\` (ending stills) |
| \`/workspace/A-STYLE-SPEC.md\` | The style spec, including "Ryan's style calls (Dec 3, 2026, relayed via BOUNCING BETTY)" |
| \`/workspace/voice/\` | The 670 recut partner clips by country, \`clips.json\` per country, \`_raw/\` takes, \`_tools/\`, \`SUMMARY.md\`, \`_backup_silent/\` |
| \`/workspace/scratch/voice-qa/\` | Wren's QA of the **old silent cut** (\`REPORT.md\`, scans, transcripts) |
| \`/workspace/scratch/the-other-way-pr14/\` | A checkout of the #14 branch (at \`06b307c\`, older than the PR head) |
| \`/workspace/playtest2\` … \`/workspace/playtest5/\` | Pip's playtest screenshots; \`playtest5\` is the service-worker live check |
| \`/workspace/the-other-way-audio/\`, \`/workspace/the-other-way-voice/\` | Music/SFX and voice production folders |
| \`/workspace/*.tar.gz\` | Bundles: gallery, ending art, fight-smoke spec, music mp3/ogg, SFX manifest, Japan voice pilot/full, partner voice, content fix round 1 |
| \`/workspace/repo-review/\`, \`/workspace/repo-review-pr8/\` | Read-only review checkouts |

All these files show a modified time of Dec 12, 10:15 AM PT, which looks like a restore. Don't use file dates to work out what changed when; use git history.

---

## 9. The team

| Who | What they did |
|---|---|
| **DonkeyDriver** (coordinator) | Ran the overnight build: launched and steered the cloud coding agents, checked and merged PRs |
| **Pip** (GameboyFeminizer) | Playtester. Filed the live playtest rounds and checked the service-worker fix live |
| **Sage** (Cross-Cultural Nerd) | Culture, World Values Survey research and content review; the Ethiopia fixes in #12 and the round-4 culture corrections |
| **Juniper** (ArtisticAutist) | Art direction and art review, including the #8 and #9 reviews and the parchment-plates card |
| **Wren** | Music and sound with Ryan's 14-year-old son; did the voice QA scan of the silent cut, and was asked to rescan the recut clips |
| **Voice Maker - Vibe Selecta** | Recorded and recut the partner voice lines in ElevenLabs |
| **BOUNCING BETTY** | Relayed Ryan's style calls on Dec 3 (listed in \`A-STYLE-SPEC.md\`) |
| **Trumpeter** | Named in memory as the bot that recorded the earlier voice audio; DonkeyDriver wired it into the repo |

Cloud coding agents by PR: #6 \`bc-f491a540-6ab6-5cf2-a1d3-5e785ceafb34\`, #7 \`bc-042751fe-4737-5bda-b069-eefbcc3f53fb\`, #8 \`bc-e0c0d42e-a613-5e28-9c15-1084ccae0876\`, #13 and #16 \`bc-b9389008-3e6c-5a7f-9dca-52b7312a61a5\`, #14 \`bc-6f4654dc-a74b-5cad-9c31-7cea27b96298\`. These agents were launched on Dec 3. Months later they may no longer be reachable, and a new agent can pick up each branch instead.

---

## 10. First three things to do when you come back

1. **Re-check GitHub, then finish #16.** Look at main's head and every open PR again, because main already moved once after the campaign (\`00bfabd\`, by Claude). Check out #16 at \`613f340\`, rebase it onto current main, and run \`npx tsc --noEmit && npm test && npx playwright test\`. Fix the three e2e failures if they're still there: the 1366×768 wheel, the elders move buttons stuck busy, and the deploy reload. Merge only when everything passes, then close #13 and have Pip check the live build.
2. **Ask Ryan the open questions.** Night text: cream on teal (his 1:45 AM answer) or Juniper's dimmer parchment plates? Also send him the native-speaker list in section 6, and ask whether the 8 AM summary items still matter to him.
3. **Work down the merge order:** rebase #6 onto main and resolve the pack and \`kit.ts\` conflicts, keeping the shared shoes-at-the-door wording. Then rebase #7 (conflicts in \`main.ts\` and \`kit.ts\`), then merge #8 after #7. Meanwhile, get Wren's rescan of the 670 recut clips in \`/workspace/voice/\`. If it's clean, swap them into #14, rebase #14 after #7, test, and merge. Keep old saves loading at every step.
