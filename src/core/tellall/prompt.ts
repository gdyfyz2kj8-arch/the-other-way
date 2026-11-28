export interface Moment {
  week: number;
  kind: string;
  text: string;
  weight: number;
}

export interface RunLog {
  playerName: string;
  partnerName: string;
  country: string;
  ending: string;
  partnerMotive: string;
  bombshell: string;
  moments: Moment[];
}

/** The game decides WHAT happened; the AI only decides how to say it. */
export function pickMoments(moments: Moment[], max = 12, min = 8): Moment[] {
  const count = Math.max(Math.min(min, moments.length), Math.min(max, moments.length));
  return [...moments]
    .map((m, i) => ({ m, i }))
    .sort((a, b) => b.m.weight - a.m.weight || a.i - b.i)
    .slice(0, count)
    .sort((a, b) => a.m.week - b.m.week || a.i - b.i)
    .map(({ m }) => m);
}

export function buildTellAllPrompt(log: RunLog): string {
  const moments = pickMoments(log.moments)
    .map((m) => `- Week ${m.week}: ${m.text.slice(0, 140)}`)
    .join('\n');
  return [
    'You write the reunion "Tell-All" episode of a reality show about an American who moved abroad for love.',
    'Rules: romance only, no sexual content. No real people. Roast the choices, never the person. Under 250 words.',
    'Format: lines like "HOST:", "' + log.playerName.toUpperCase() + ':", "' + log.partnerName.toUpperCase() + ':", "FAMILY:" and "AUDIENCE: (gasps)". End with a one-line verdict.',
    '',
    `Couple: ${log.playerName} and ${log.partnerName}, ${log.country}.`,
    `Ending: ${log.ending}.`,
    `${log.partnerName}'s secret all along: ${log.partnerMotive}. Reveal it near the end.`,
    `Bombshell to drop: ${log.bombshell}`,
    'What actually happened (use these, in order):',
    moments,
  ].join('\n');
}
