import { chooseTellAllEngine, detectEnv, TELLALL_MODELS } from '../src/core/tellall/capability';
import { buildTellAllPrompt, type RunLog } from '../src/core/tellall/prompt';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const status = $('status'), out = $('out'), go = $<HTMLButtonElement>('go'), pick = $<HTMLSelectElement>('model');
for (const m of TELLALL_MODELS) pick.add(new Option(m, m));

const sample: RunLog = {
  playerName: 'Kayla', partnerName: 'Dawit', country: 'Ethiopia', ending: 'Technically Married', partnerMotive: 'quietly moving her savings into his cousin\'s "coffee export business"',
  bombshell: 'What the brother knew all along.',
  moments: [
    { week: 1, kind: 'arrival', text: 'Tried to kiss Dawit at Bole Airport. Got a firm handshake.', weight: 8 },
    { week: 2, kind: 'move', text: 'Told a joke about injera at the first family dinner. The grandfather did not laugh.', weight: 6 },
    { week: 3, kind: 'value-broken', text: 'Deferred to the grandfather even though she values Independence.', weight: 6 },
    { week: 5, kind: 'etiquette', text: 'Accepted gursha from Dawit\'s mother. The whole table cheered.', weight: 7 },
    { week: 9, kind: 'clue', text: 'Brother asked, again, how much a house costs in America.', weight: 5 },
    { week: 12, kind: 'wedding', text: 'Kissed the elders\' knees at the wedding exit. Mostly the right knees.', weight: 7 },
    { week: 27, kind: 'money', text: 'Signed papers in Amharic she could not read "for the coffee business".', weight: 9 },
    { week: 40, kind: 'clue', text: 'Ignored the brother when he said "ask him about the cousin".', weight: 8 },
  ],
};

const env = detectEnv();
const engine = chooseTellAllEngine(env);
status.textContent = engine === 'webllm'
  ? 'WebGPU found ✓  This phone can run the AI Tell-All.'
  : 'No WebGPU on this browser ✗  The game would use its written line library instead. (Needs iOS 26 or newer, in Safari.)';
go.disabled = engine !== 'webllm';

go.onclick = async () => {
  go.disabled = true;
  out.textContent = '';
  const model = pick.value;
  try {
    const { CreateMLCEngine } = await import('@mlc-ai/web-llm');
    const t0 = performance.now();
    const llm = await CreateMLCEngine(model, {
      initProgressCallback: (p) => (status.textContent = `Loading ${model}\n${p.text}`),
    });
    const loadSec = ((performance.now() - t0) / 1000).toFixed(1);
    status.textContent = `Model ready in ${loadSec}s. Writing…`;
    const prompt = buildTellAllPrompt(sample) + (model.startsWith('Qwen3') ? '\n/no_think' : '');
    const t1 = performance.now();
    let tokens = 0, text = '';
    const stream = await llm.chat.completions.create({
      messages: [{ role: 'user', content: prompt }], stream: true, temperature: 0.9, max_tokens: 450,
    });
    for await (const chunk of stream) {
      const d = chunk.choices[0]?.delta?.content ?? '';
      if (d) { tokens++; text += d; out.textContent = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim(); }
    }
    const tps = (tokens / ((performance.now() - t1) / 1000)).toFixed(1);
    status.textContent = `Done ✓  ${model}\nLoad: ${loadSec}s · Speed: ${tps} tokens/sec · ${tokens} tokens\nScreenshot this and send it to Claude.`;
  } catch (e) {
    status.textContent = `It failed on this phone: ${(e as Error).message}\nThe game would fall back to the written line library.`;
  } finally {
    go.disabled = false;
  }
};
