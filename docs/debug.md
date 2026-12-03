# Jumping to a week

Late scenes (the family negotiation, the big fight, the wedding, the Tell-All) can be opened
straight from the address bar. This is in the public build, including the live GitHub Pages
site. It is a playtest shortcut, not a cheat menu in the title screen.

The shortcut never writes `otw.save.v1`. A debug run stays in memory. Refreshing the page
starts that week again from the URL. An old save is left alone and still loads from the title
once you drop the `week` parameter (or after the first jump, the Title button returns you to
the menu).

## Parameters

| Param | Meaning |
|---|---|
| `week` | Week to start, clamped to 1–53. `53` opens the Tell-All. Missing or not a number: ignored, and the game starts normally. |
| `country` | `ethiopia` (the default), `mexico`, `japan`, `egypt`, `philippines`, or `vietnam`. Anything else is ignored and Ethiopia is used. |
| `seed` | Optional. Same seed, same player, partner, and family. Missing or not a number: seed `1`. |
| `debug` | `1` (also `true` or `yes`) shows a small panel: week, country, love, spirit, suspicion, family standing, and buttons for weeks 4, 6, 12, and 53. |

`?week=` also shows that panel, so you can hop again without adding `debug=1`. The panel sits
on the left, under the week card and the scene title, clear of the people, the log, and the move wheel.
Jumping from the panel keeps the same cast and still does not touch the real save.

What the seeded week includes, so the scene that belongs there is actually open:

- **Week 4** — still courting. The elders will meet. The match is not approved yet.
- **Week 5 onward** — the elders have agreed.
- **Week 6** — first big fight is open (no fight finished yet).
- **After week 6** — earlier fights are behind you, on the usual schedule (6, then 10, 14, …).
- **Week 12** — approved, at least one fight done, not married yet. The wedding is open.
- **Week 13 onward** — married, suspicion high enough that the confrontation is open.
- **Week 53** — the year is over. The Tell-All starts.
- Holidays already past are marked celebrated. A fast that started on an earlier week was kept.

Love, spirit, family standing, and the phrasebook are filled in to roughly where a careful
player would be, not maxed out.

## Live URLs

Base: `https://gdyfyz2kj8-arch.github.io/the-other-way/`

### Ethiopia

| Scene | URL |
|---|---|
| The elders' negotiation (week 4) | https://gdyfyz2kj8-arch.github.io/the-other-way/?week=4&country=ethiopia |
| The big fight (week 6) | https://gdyfyz2kj8-arch.github.io/the-other-way/?week=6&country=ethiopia |
| The wedding (week 12) | https://gdyfyz2kj8-arch.github.io/the-other-way/?week=12&country=ethiopia |
| The Tell-All (week 53) | https://gdyfyz2kj8-arch.github.io/the-other-way/?week=53&country=ethiopia |

The glowing spot on the compound is the scene. Walk onto it.

### Japan

| Scene | URL |
|---|---|
| The yuinō (week 4) | https://gdyfyz2kj8-arch.github.io/the-other-way/?week=4&country=japan |
| The big fight (week 6) | https://gdyfyz2kj8-arch.github.io/the-other-way/?week=6&country=japan |
| The shrine wedding (week 12) | https://gdyfyz2kj8-arch.github.io/the-other-way/?week=12&country=japan |
| The Tell-All (week 53) | https://gdyfyz2kj8-arch.github.io/the-other-way/?week=53&country=japan |

Week 12 in Japan is also Shichi-Go-San, so that holiday glows as well as the wedding.

Add `&debug=1` for the panel on a normal visit, or `&seed=7` to pin the cast. Other countries
use the same weeks, for example:

https://gdyfyz2kj8-arch.github.io/the-other-way/?week=12&country=mexico

Locally, the same query works on the dev server (`http://localhost:5174/?week=12&country=ethiopia`).
