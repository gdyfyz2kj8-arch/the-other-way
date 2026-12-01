import type { GameState } from '../state';
import type { Ending } from '../endings';
import { endingTitle, ENDINGS } from '../endings';
import { buildTellAllPrompt, type RunLog } from './prompt';
import type { TellAllLine } from './library';
import { SECRETS } from '../secrets';
import { packOf } from '../../data/packs';

const SPEAKERS: TellAllLine['speaker'][] = ['HOST', 'YOU', 'PARTNER', 'FAMILY', 'AUDIENCE', 'VERDICT'];

/** Turn the run into the compact log the AI writes from. The game decides what happened. */
export function runLogFor(st: GameState, ending: Ending): RunLog {
  const motive = st.partner.motive === 'sincere' ? 'nothing: it was always real' : st.partner.motive.replace('-', ' ');
  return {
    playerName: st.player.name,
    partnerName: st.partner.name,
    country: packOf(st).name,
    ending: `${endingTitle(ending, st.country)} (${ENDINGS[ending].tone})`,
    partnerMotive: motive,
    bombshell: `The brother knew the whole time. ${st.player.name}'s own secret: ${SECRETS[st.secret.id].label}${st.secret.revealed ? ' (already out)' : ' (never told)'}.`,
    moments: st.log.filter((e) => e.kind !== 'counter' && e.kind !== 'move').map((e) => {
      if (e.kind !== 'confessional') return e;
      const [kind, moment, line] = e.text.split('|');
      return { ...e, text: `Confessional to camera (${kind}) about "${moment}": "${line}". Play it back to the partner.` };
    }),
  };
}

/** Parse "SPEAKER: line" output into script lines. Unknown speakers become HOST. */
export function parseScript(text: string, names: { you: string; them: string }): TellAllLine[] {
  const out: TellAllLine[] = [];
  for (const raw of text.replace(/<think>[\s\S]*?<\/think>/g, '').split('\n')) {
    const m = raw.trim().match(/^\**([A-Za-z .'-]{2,24})\**\s*:\s*(.+)$/);
    if (!m) continue;
    let who = m[1].trim().toUpperCase();
    if (who === names.you.toUpperCase()) who = 'YOU';
    if (who === names.them.toUpperCase()) who = 'PARTNER';
    const speaker = (SPEAKERS as string[]).includes(who) ? (who as TellAllLine['speaker']) : 'HOST';
    out.push({ speaker, text: m[2].trim().slice(0, 300) });
  }
  return out;
}

/** Write the Tell-All on the phone with a small open model (WebGPU). Throws on failure. */
export async function aiTellAll(st: GameState, ending: Ending, onProgress: (s: string) => void): Promise<TellAllLine[]> {
  const { CreateMLCEngine } = await import('@mlc-ai/web-llm');
  const model = 'Qwen3-1.7B-q4f16_1-MLC';
  const llm = await CreateMLCEngine(model, { initProgressCallback: (p) => onProgress(p.text) });
  onProgress('Writing the Tell-All…');
  const reply = await llm.chat.completions.create({
    messages: [{ role: 'user', content: buildTellAllPrompt(runLogFor(st, ending)) + '\n/no_think' }],
    temperature: 0.9,
    max_tokens: 500,
  });
  const lines = parseScript(reply.choices[0]?.message?.content ?? '', { you: st.player.name, them: st.partner.name });
  if (lines.length < 6) throw new Error('too short');
  if (!lines.some((l) => l.speaker === 'VERDICT')) lines.push({ speaker: 'VERDICT', text: endingTitle(ending, st.country) });
  return lines;
}
