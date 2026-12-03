import type { GameState, LogEntry } from './state';
import type { Deltas } from './social';

/**
 * The show's talking heads. After a big moment you sit down alone with the
 * camera and say… something. Episodes air every few weeks, and everyone you
 * live with watches. The Tell-All plays the tape back to your partner's face.
 */
export type ConfessionKind = 'honest' | 'spin' | 'roast';
export const AIR_EVERY = 6;
/** Confessionals are for the big nights only: at most one every few weeks. */
export const CONFESS_GAP = 4;
export const CONFESS_WEIGHT = 7;
// Hidden blunders stay hidden: you don't know yet. The Tell-All reveals them.
const SKIP = new Set(['counter', 'move', 'confessional', 'episode', 'hidden-blunder']);

/** The biggest moment since `from` in the log, if it's worth a confessional. */
export function confessionalMoment(st: GameState, from: number): LogEntry | null {
  const lastWeek = st.confessionals.at(-1)?.week ?? -99;
  if (st.week - lastWeek < CONFESS_GAP) return null;
  const fresh = st.log.slice(from).filter((e) => !SKIP.has(e.kind) || (e.kind === 'move' && e.weight >= 7));
  const best = fresh.sort((a, b) => b.weight - a.weight)[0];
  return best && best.weight >= CONFESS_WEIGHT ? best : null;
}

const ROAST: Record<string, string> = {
  Proud: 'acts like {wiseFigure} herself, but cannot find the remote',
  Stubborn: 'has never once, in recorded history, been wrong. Just ask',
  Jealous: 'checks my phone more than I do',
  Flashy: 'wore sunglasses indoors. To church',
  Frugal: 'once haggled with a vending machine',
  Anxious: 'has a backup plan for the backup plan',
  Clumsy: 'has broken three of his mother\'s coffee cups. Three',
  Charming: 'could charm a parking ticket into an apology. Annoying',
};

export function confessionalOptions(st: GameState, m: LogEntry): { kind: ConfessionKind; label: string; blurb: string; line: string }[] {
  const p = st.partner.name;
  const roastTrait = st.partner.traits.find((t) => ROAST[t]);
  const bad = /offend|fumbled|blunder|did not|failed|caught|wasn't|false/i.test(`${m.kind} ${m.text}`);
  return [
    { kind: 'honest', label: 'Tell the truth', blurb: 'Say what really happened. Your partner hears this later. Honesty usually helps.', line: bad ? 'Honestly? I blew it. I wanted them to like me so much that I forgot to just be me.' : 'Honestly? That meant more to me than I let them see.' },
    { kind: 'spin', label: 'Spin it', blurb: 'Make it sound like you meant to do that. They may not believe you.', line: bad ? 'That was a strategy. I knew exactly what I was doing. Next question.' : 'Did it go well? Obviously. I\'m very good at this.' },
    { kind: 'roast', label: `Roast ${p}`, blurb: `Joke about ${p}. They will see it when this airs.`, line: roastTrait ? `Look, I love ${p}. But ${p} ${ROAST[roastTrait]}.` : `Look, I love ${p}. But ${p} thinks "on time" is a suggestion.` },
  ];
}

const NOW: Record<ConfessionKind, Deltas> = {
  honest: { spirit: 1, playerPride: -2 },
  spin: { playerPride: 3 },
  roast: { playerPride: 2 },
};

export function recordConfessional(st: GameState, m: LogEntry, kind: ConfessionKind, line: string): Deltas {
  st.confessionals.push({ week: st.week, moment: m.text, kind, line, aired: false });
  st.log.push({ week: st.week, kind: 'confessional', text: `${kind}|${m.text}|${line}`, weight: kind === 'roast' ? 8 : kind === 'honest' ? 6 : 5 });
  return NOW[kind];
}

/** Every AIR_EVERY weeks the episode airs, and the household watches. */
export function airEpisode(st: GameState): { lines: string[]; deltas: { loveThem: number; family: number; spirit: number } } {
  const unaired = st.confessionals.filter((c) => !c.aired);
  const d = { loveThem: 0, family: 0, spirit: 0 };
  if (st.week % AIR_EVERY !== 0 || !unaired.length) return { lines: [], deltas: d };
  const p = st.partner.name;
  const lines = [`📺 The episode aired. The whole family watched it together, on the big TV.`];
  for (const c of unaired) {
    c.aired = true;
    if (c.kind === 'honest') { d.loveThem += 3; lines.push(`${p} saw your confessional about week ${c.week} and squeezed your hand during it.`); }
    if (c.kind === 'spin') { d.family -= 2; lines.push(`The family watched you call week ${c.week} "a strategy." The brother has started calling you "the strategist."`); }
    if (c.kind === 'roast') { d.loveThem -= 6; d.family += 1; lines.push(`${p} watched you roast them on national television. The brother has it on his phone now. ${p} is not laughing.`); }
  }
  st.log.push({ week: st.week, kind: 'episode', text: `The episode aired with ${unaired.length} confessional${unaired.length > 1 ? 's' : ''}`, weight: 4 });
  return { lines, deltas: d };
}
