# Balance pass — 2026-11-28

Measured with `npm run sim` (headless full years, four kinds of player). Knobs live in `src/core/balance.ts`.

| | Before | After |
|---|---|---|
| Careful player: both loves 95+ | 100% of runs, by week 8 | 0% |
| Spammer (repeats the best move): both loves 95+ | 89%, by week 3 | 0%, and never married |
| Careful player, sincere partner → True Love | 29% (spirit had no way back up) | ~56% |
| Casual player, sincere partner → True Love | — | ~40% |
| Careful player exposes a schemer | 100% | ~90% (needs proof; cover stories) |
| Casual player is fooled by a schemer | — | ~26% |
| Careful player's family standing at year end | 99 | ~90 |

What changed:
- Repeating a move on the same person pays half the second time and falls flat the third (each with its own line).
- Gains shrink as a meter climbs (quadratic); love and family standing are easy to grow from the middle, hard at the top.
- Love fades a little every week: faster above 75, faster on weeks apart, faster once married.
- Defer and Ask About Theirs can now go unnoticed (20% / 12%).
- Friends lift spirit each week (this was designed but never wired in); spirit recovers slowly below 55.
- Families forgive slowly (standing below 35 rises 1 a week); suspicion cools 1 a week.
- Sincere partners' asks carry small red herrings; schemers have a cover story half the time.
- An accusation needs proof: it sticks with chance (suspicion − 30) / 50; a failed one costs love and halves suspicion.
- True Love needs both loves ≥ 65 and family ≥ 50. An unconfessed secret comes out on the Tell-All couch.
- New sixth ending, **Good on Paper**: a sincere marriage that survived but never caught fire (was mislabelled Lost Myself).
