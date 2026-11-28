import { describe, it, expect } from 'vitest';
import { chooseTellAllEngine } from '../../src/core/tellall/capability';
import { buildTellAllPrompt, pickMoments, type RunLog } from '../../src/core/tellall/prompt';

const log: RunLog = {
  playerName: 'Kayla',
  partnerName: 'Dawit',
  country: 'Ethiopia',
  ending: 'Technically Married',
  partnerMotive: 'money',
  bombshell: 'What the brother knew all along.',
  moments: Array.from({ length: 30 }, (_, i) => ({ week: i + 1, kind: 'move', text: `moment ${i + 1}`, weight: i % 7 })),
};

describe('tell-all engine choice', () => {
  it('chooses fallback when navigator.gpu missing', () => {
    expect(chooseTellAllEngine({})).toBe('library');
  });
  it('uses on-device AI when WebGPU is there', () => {
    expect(chooseTellAllEngine({ gpu: {} })).toBe('webllm');
  });
  it('falls back on low-memory devices', () => {
    expect(chooseTellAllEngine({ gpu: {}, deviceMemory: 2 })).toBe('library');
  });
});

describe('tell-all prompt', () => {
  it('picks 8–12 of the heaviest moments, in story order', () => {
    const m = pickMoments(log.moments);
    expect(m.length).toBeGreaterThanOrEqual(8);
    expect(m.length).toBeLessThanOrEqual(12);
    expect(m.map((x) => x.week)).toEqual([...m.map((x) => x.week)].sort((a, b) => a - b));
  });
  it('contains the ending, the bombshell and the rules, under 3000 chars', () => {
    const p = buildTellAllPrompt(log);
    expect(p).toContain('Technically Married');
    expect(p).toContain('What the brother knew all along.');
    expect(p).toMatch(/no sexual content/i);
    expect(p.length).toBeLessThanOrEqual(3000);
  });
});

import { parseScript } from '../../src/core/tellall/ai';
describe('AI script parsing', () => {
  it('maps names to speakers and drops chatter', () => {
    const out = parseScript('Sure! Here it is:\n**HOST**: Welcome back.\nKAYLA: I regret nothing.\nDawit: Nothing?\nAUDIENCE: (gasps)\n<think>hmm</think>\nVERDICT: Technically married.', { you: 'Kayla', them: 'Dawit' });
    expect(out.map((l) => l.speaker)).toEqual(['HOST', 'YOU', 'PARTNER', 'AUDIENCE', 'VERDICT']);
  });
});
