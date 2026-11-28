import { describe, it, expect } from 'vitest';
import { meetFriend, doTogether, askToHelpMove, friendWarning } from '../../src/core/friends';
import { newSceneCtx, resolveMove, type Actor } from '../../src/core/social';
import { CULTURES } from '../../src/data/cultures';
import { makeRng } from '../../src/core/rng';

describe('friendships (Rawlins)', () => {
  it('start task-based and deepen into maintenance after enough shared time', () => {
    let f = meetFriend(5, 'language exchange');
    expect(f.purpose).toBe('task');
    for (let i = 0; i < 4; i++) f = doTogether(f, { disclosed: i >= 2 }).friend;
    expect(f.purpose).toBe('maintenance');
  });
  it('spending time with a friend restores spirit', () => {
    expect(doTogether(meetFriend(1, 'market run'), { disclosed: false }).spirit).toBeGreaterThan(0);
  });
  it('the "help me move" test: an instant yes makes them high-obligation', () => {
    const f = meetFriend(2, 'church choir');
    expect(askToHelpMove(f, 'yes').friend.obligation).toBe('high');
    expect(askToHelpMove(f, 'hesitate').friend.obligation).toBe('low');
  });
  it('a close friend warns you when the partner is up to something', () => {
    let f = meetFriend(3, 'neighbor');
    f = { ...f, closeness: 70 };
    const warnings = Array.from({ length: 20 }, (_, s) => friendWarning(f, 'money', makeRng(s))).filter(Boolean);
    expect(warnings.length).toBeGreaterThan(5);
    expect(warnings[0]!.suspicion).toBeGreaterThan(0);
    expect(friendWarning({ ...f, closeness: 20 }, 'money', makeRng(1))).toBeNull();
    expect(friendWarning(f, 'sincere', makeRng(1))).toBeNull();
  });
});

const actor = (id: string, role: Actor['role'], pride = 50): Actor => ({ id, name: id, role, pride, traits: [] });
const fam = [actor('partner', 'partner'), actor('mother', 'mother'), actor('elder', 'elder')];

describe('taboo topics', () => {
  it('a joke on a local taboo offends even on a great roll, unless you know the etiquette', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: true, actors: fam, playerValues: [], playerTraits: [], taboos: CULTURES.ethiopia.taboos });
    expect(resolveMove(ctx, 'joke', 'mother', 0.99, { topic: 'religion' }).outcome).toBe('offend');
    const wise = newSceneCtx({ pdaTolerance: 2, isPublic: true, actors: fam, playerValues: [], playerTraits: [], taboos: CULTURES.ethiopia.taboos, knowsTaboos: true });
    expect(resolveMove(wise, 'joke', 'mother', 0.99, { topic: 'religion' }).outcome).not.toBe('offend');
  });
});

describe('curiosity vs. lecturing', () => {
  it('asking about their culture builds standing and competence', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: true, actors: fam, playerValues: [], playerTraits: [] });
    const r = resolveMove(ctx, 'ask-theirs', 'elder', 0.5);
    expect(r.deltas.standing?.elder).toBeGreaterThan(0);
    expect(r.deltas.language).toBeGreaterThan(0);
  });
  it('sharing more than you ask starts to read as lecturing', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: true, actors: fam, playerValues: [], playerTraits: [] });
    expect(resolveMove(ctx, 'share-yours', 'mother', 0.5).outcome).toBe('land'); // a little is charming
    resolveMove(ctx, 'share-yours', 'mother', 0.5);
    const third = resolveMove(ctx, 'share-yours', 'mother', 0.5);
    expect(third.outcome).toBe('offend');
    expect(ctx.lecturing).toBeGreaterThan(1);
  });
});

describe('perception check', () => {
  it('reveals what really happened and teaches you', () => {
    const ctx = newSceneCtx({ pdaTolerance: 2, isPublic: true, actors: fam, playerValues: [], playerTraits: [] });
    const r = resolveMove(ctx, 'check', 'partner', 0.5);
    expect(r.outcome).toBe('land');
    expect(r.reveal).toBe(true);
    expect(r.deltas.language).toBeGreaterThan(0);
  });
});
