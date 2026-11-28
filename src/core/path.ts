export type Tile = [number, number]; // [x, y]

const BLOCKED = 1;
const key = (x: number, y: number) => `${x},${y}`;
const walkable = (g: number[][], x: number, y: number) =>
  y >= 0 && y < g.length && x >= 0 && x < g[0].length && g[y][x] !== BLOCKED;

/** Tiles reachable from `from` (flood fill, 4-way). */
function reachable(grid: number[][], from: Tile): Set<string> {
  const seen = new Set([key(...from)]);
  const queue: Tile[] = [from];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (walkable(grid, nx, ny) && !seen.has(key(nx, ny))) {
        seen.add(key(nx, ny));
        queue.push([nx, ny]);
      }
    }
  }
  return seen;
}

/**
 * A* on a grid (1 = blocked). If the target can't be reached, walks to the
 * reachable tile closest to it instead, so a tap never leaves the player stuck.
 */
export function findPath(grid: number[][], from: Tile, to: Tile): Tile[] {
  const reach = reachable(grid, from);
  let goal = to;
  if (!reach.has(key(...to))) {
    let best = from, bestD = Infinity;
    for (const k of reach) {
      const [x, y] = k.split(',').map(Number);
      const d = Math.abs(x - to[0]) + Math.abs(y - to[1]);
      if (d < bestD) { bestD = d; best = [x, y]; }
    }
    goal = best;
  }
  if (goal[0] === from[0] && goal[1] === from[1]) return [from];

  const h = (x: number, y: number) => Math.abs(x - goal[0]) + Math.abs(y - goal[1]);
  const open: { t: Tile; f: number }[] = [{ t: from, f: h(...from) }];
  const g = new Map([[key(...from), 0]]);
  const came = new Map<string, Tile>();
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const { t: [x, y] } = open.shift()!;
    if (x === goal[0] && y === goal[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!walkable(grid, nx, ny)) continue;
      const cost = g.get(key(x, y))! + 1;
      if (cost < (g.get(key(nx, ny)) ?? Infinity)) {
        g.set(key(nx, ny), cost);
        came.set(key(nx, ny), [x, y]);
        open.push({ t: [nx, ny], f: cost + h(nx, ny) });
      }
    }
  }
  const path: Tile[] = [goal];
  let cur = goal;
  while (came.has(key(...cur))) {
    cur = came.get(key(...cur))!;
    path.unshift(cur);
  }
  return path;
}
