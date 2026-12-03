/** Rectangles in game pixels. x,y is the top-left corner. */
export interface Rect { x: number; y: number; w: number; h: number }

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/**
 * Where people stand. Low enough that a speech bubble fits above every head,
 * and wide enough that a bonfire or a table can sit in the middle.
 */
export function seatSpots(count: number, width = 1280): { x: number; y: number }[] {
  if (count <= 1) return [{ x: width / 2, y: 214 }];
  if (count === 2) return [{ x: width / 2 - 280, y: 236 }, { x: width / 2 + 280, y: 236 }];
  if (count === 3) return [
    { x: 200, y: 242 },
    { x: width / 2, y: 220 },
    { x: width - 200, y: 242 },
  ];
  const n = Math.max(count, 1);
  const xs = n === 4
    ? [150, 424, 856, 1130]
    : Array.from({ length: n }, (_, i) => 150 + (i * (width - 300)) / (n - 1));
  return xs.map((x, i) => ({ x, y: i === 0 || i === xs.length - 1 ? 246 : 224 }));
}

/**
 * A speech bubble above a head. It stays on the screen and steps aside from
 * obstacles (the title, the Voice control, other heads). The tail still aims
 * at headX / headTop.
 */
export function placeBubble(headX: number, headTop: number, w: number, h: number, screenW: number, screenH: number, obstacles: Rect[], margin = 8): Rect {
  const clampX = (x: number) => Math.max(margin, Math.min(x, screenW - margin - w));
  const clampY = (y: number) => Math.max(margin, Math.min(y, screenH - margin - h));
  let x = clampX(headX - w / 2);
  let y = clampY(headTop - 14 - h);
  const box = (): Rect => ({ x, y, w, h });
  for (let n = 0; n < 16; n++) {
    const hit = obstacles.find((o) => overlaps(box(), o));
    if (!hit) break;
    const pushLeft = x + w - hit.x;
    const pushRight = hit.x + hit.w - x;
    const pushUp = y + h - hit.y;
    const options = [
      { cost: pushLeft, go: () => { x = clampX(hit.x - w - 6); } },
      { cost: pushRight, go: () => { x = clampX(hit.x + hit.w + 6); } },
      { cost: pushUp, go: () => { y = clampY(hit.y - h - 6); } },
    ].sort((a, b) => a.cost - b.cost);
    const at = `${x},${y}`;
    options[0].go();
    if (`${x},${y}` === at) break;
  }
  // Stay with the speaker. A bubble that has slid across the room is pointing at the wrong person.
  if (Math.abs(x + w / 2 - headX) > 240) x = clampX(headX - w / 2);
  y = clampY(Math.min(y, headTop - 14 - h));
  // Title, stage note, and Voice sit along the top. Clear them even if that leaves the bubble a little left of the head.
  for (let n = 0; n < 6; n++) {
    const hit = obstacles.find((o) => o.y < 160 && overlaps(box(), o));
    if (!hit) break;
    const left = hit.x - w - 6;
    if (left >= margin) x = left;
    else y = clampY(hit.y - h - 6);
  }
  return box();
}

/** Plain words for the bar under a person. Bands match the 0–100 meter. */
export function standingPhrase(id: string, value: number): string {
  const band = value < 20 ? 'not at all' : value < 40 ? 'not yet' : value < 60 ? 'a little' : value < 80 ? 'quite a bit' : 'a lot';
  if (id === 'partner') return `Loves you: ${band}`;
  if (id === 'vendor' || id === 'stranger') return `Warming to you: ${band}`;
  return `Approves of you: ${band}`;
}

/** Who is in the room, said without a hover. */
export function heardBy(names: string[]): string {
  const who = names.filter(Boolean);
  if (!who.length) return '';
  if (who.length === 1) return `${who[0]} can hear this.`;
  return `${who.join(', ')} can hear this.`;
}

/**
 * When the partner is not in this scene, say their name and who is.
 * The map still shows the partner; this keeps that name from looking renamed.
 */
export function roomLine(partner: string, present: { id: string; name: string }[]): string | null {
  if (present.some((p) => p.id === 'partner')) return null;
  return `${partner} is not in this room. Here with you: ${present.map((p) => p.name).join(', ')}.`;
}

/** "Hidden for 1 week" / "Hidden for 3 weeks". */
export function hiddenFor(weeks: number): string {
  const n = Math.max(0, Math.floor(weeks));
  return `Hidden for ${n} week${n === 1 ? '' : 's'}`;
}

/**
 * The line at the bottom of the map. A leftover "you just arrived" flag must
 * not replay week 1's landing line once the week has moved on.
 */
export function exploreLine(o: { week: number; city: string; arrival: string; note: string | null; arriving?: boolean; carried?: string | null }): string {
  if (o.arriving && o.week <= 1) return o.arrival;
  if (o.carried && !/week 1\b/i.test(o.carried) && !/landed at/i.test(o.carried)) {
    return o.carried.startsWith('Week ') ? o.carried : `Week ${o.week}. ${o.carried}`;
  }
  if (o.note) return `Week ${o.week}. ${o.note}`;
  return `Week ${o.week}. A quiet morning in ${o.city}. Somewhere, someone is cooking for twelve.`;
}

export interface Gloss { id: string; plain: string }

const GLOSS: { id: string; test: RegExp; plain: string }[] = [
  { id: 'tell-all', test: /tell-all/i, plain: 'The Tell-All is the interview at the end of the year, on a couch, where the whole story comes out.' },
  { id: 'tone', test: /\btone\b/i, plain: 'A tone is a way of talking. The wheel groups moves by tone: Listen, Show respect, Open up, Romance, Lighten up, and Step out.' },
  { id: 'etiquette', test: /etiquette/i, plain: 'An etiquette is a manner you have learned, such as how to greet an elder. Learning one opens new choices.' },
  { id: 'listener', test: /the Listener/, plain: 'The Listener means you mostly choose the Listen tone: you ask, and you check, instead of talking about yourself.' },
  { id: 'diplomat', test: /the Diplomat/, plain: 'The Diplomat means you mostly choose Show respect: you let them lead, in their way.' },
  { id: 'open-book', test: /the Open Book/, plain: 'The Open Book means you mostly choose Open up: you say what you think and feel.' },
  { id: 'romantic', test: /the Romantic/, plain: 'The Romantic means you mostly choose Romance. Sweet with your partner, risky in front of the family.' },
  { id: 'charmer', test: /the Charmer/, plain: 'The Charmer means you mostly choose Lighten up: jokes and showing off. Fun, and easy to misread.' },
  { id: 'escape', test: /the Escape Artist/, plain: 'The Escape Artist means you often step out of the room instead of staying with the moment.' },
  { id: 'gursha', test: /gursha/i, plain: 'Gursha is a bite of food someone feeds you by hand. It is a sign of affection.' },
  { id: 'coffee-rounds', test: /abol|tona|baraka/i, plain: 'Abol, tona, and baraka are the three rounds of a coffee ceremony. Baraka is the blessing. Leaving before it is rude.' },
  { id: 'pagume', test: /pagume/i, plain: 'Pagume is the thirteenth month of the Ethiopian year. It lasts only five or six days.' },
];

/** The first jargon in `text` this storage has not explained yet. Marks it seen. */
export function takeGloss(text: string, storage?: Storage | null): string | null {
  const store = storage === undefined ? safeStorage() : storage;
  for (const g of GLOSS) {
    if (!g.test.test(text)) continue;
    const key = `tow-gloss-${g.id}`;
    try {
      if (store?.getItem(key) === '1') continue;
      store?.setItem(key, '1');
    } catch { /* private mode: still explain it this once */ }
    return g.plain;
  }
  return null;
}

function safeStorage(): Storage | null {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

/** Push labels apart vertically so their boxes do not sit on each other. */
export function separateLabels(items: { x: number; y: number; w: number; h: number }[]): { x: number; y: number }[] {
  const out = items.map((it) => ({ x: it.x, y: it.y, w: it.w, h: it.h }));
  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = { x: out[i].x - out[i].w / 2, y: out[i].y, w: out[i].w, h: out[i].h };
        const b = { x: out[j].x - out[j].w / 2, y: out[j].y, w: out[j].w, h: out[j].h };
        if (!overlaps(a, b)) continue;
        if (out[j].y >= out[i].y) out[j].y += 26;
        else out[i].y += 26;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return out.map(({ x, y }) => ({ x, y }));
}
