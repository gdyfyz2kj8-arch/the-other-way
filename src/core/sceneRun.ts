import { newSceneCtx, resolveMove, MOVE_LABELS, TOPICS, type Move, type SceneCtx, type Actor, type Deltas, type Topic, type Outcome } from './social';
import { counterMove, resolveChallenge, type Challenge } from './counter';
import { stakesScale } from './scene';
import { makeRng, type Rng } from './rng';
import { generateCharacter, type Character } from './characters';
import { meetFriend, type Friend } from './friends';
import { CULTURES, familyPull } from '../data/cultures';
import { earnedReward, forbiddenMove, type SceneDef } from '../data/scenes';
import { packOf } from '../data/packs';
import { fill, type CountryPack } from '../data/pack';
import { resolveConflict, CONFLICT_STYLES, type ConflictStyle } from './conflict';
import { pickFightTopic, type FightTopic } from './calendar';
import { stageFor, perceive, xpFrom } from './competence';
import { endWeek } from './week';
import { gainScale, familyGainScale, proofChance } from './balance';
import { sameSexDisapproval } from './wvs';
import type { GameState, LogEntry } from './state';
import { stingChallenge, stingChance, answerSting, startColdWar, inColdWar, tryBreakIce } from './pride';
import { voiceId, pad2, type VoiceSlot } from './voice/id';
import { rivalOf, jealousy, jealousLine, saboteurChallenge } from './family';
import { pickWord, wordFits, learnWord, type Word } from './language';
import { confessionalMoment, confessionalOptions, recordConfessional, type ConfessionKind } from './confessional';
import { tryCutIn, answerCut, planCut, type CutIn } from './interrupt';
import type { SceneProgress } from './sceneProgress';

export const ALL_MOVES: Move[] = [
  'flirt', 'joke', 'compliment', 'defer', 'share-true', 'hold-hands',
  'ask-theirs', 'share-yours', 'inside-joke', 'check', 'speak', 'show-off', 'excuse',
];
export const NO_TARGET: Move[] = ['excuse'];
const clamp = (v: number) => Math.max(0, Math.min(100, v));

export interface PlayResult { ok: boolean; text: string; outcome: Outcome; seen: Outcome; missed?: string }
export interface CounterResult { say: string; challenge: Challenge | null; voiceId: string | null; by: string }

/**
 * One social scene's rules, with no Phaser in sight: the Social screen draws it,
 * and the balance simulator plays it thousands of times.
 */
export class SceneRun {
  readonly ctx: SceneCtx;
  readonly people = new Map<string, Character>();
  readonly local = new Map<string, number>(); // standing with people outside the family
  readonly rng: Rng;
  readonly topic: FightTopic | null;
  /** This country's customs, words and people. */
  readonly pack: CountryPack;
  private readonly culture: (typeof CULTURES)[string];
  stranger: Friend | null = null;
  challenge: Challenge | null = null;
  /** Who asked the open challenge. The result is about them only if you answer them. */
  challengeBy: string | null = null;
  private prevShown = '';
  honored = 0;
  vulnerability = 0; // honest moments that landed (for consensus in a big fight)
  nextTopic: Topic = 'food';
  fightOutcome = '';
  nextWord: Word | null = null;
  /** The confessional moment this scene produced, offered once it ends. */
  moment: LogEntry | null = null;
  readonly coldOpen: string[] = []; // who isn't speaking to you as the scene starts
  private lastHidden: string | null = null;
  private last: { move: Move; target: string; outcome: Outcome; seen: Outcome } | null = null;
  private logStart: number;
  private sceneWeek: number;
  private notes: string[] = [];
  private jealousSeen = new Set<string>();
  private stings = 0;
  private sabotaged = false;
  private translated = false;
  /** The partner cut in on this beat. Your next move answers them. */
  cutIn: CutIn | null = null;
  /** Voice id for that line: `<country>.interrupt.partner.<key>`. */
  cutVoiceId: string | null = null;
  private cutUsed = false;
  /** Real results the player misread. Shown right away, and again at the end of the scene. */
  readonly missedRecap: string[] = [];
  /** The line currently waiting above someone's head, so a reload can put it back. */
  bubble: { by: string; say: string; voiceId: string | null } | null = null;

  constructor(readonly st: GameState, readonly def: SceneDef, seed = st.seed + st.week * 101 + def.id.length) {
    this.rng = makeRng(seed);
    this.pack = packOf(st);
    this.culture = CULTURES[st.country] ?? CULTURES.ethiopia;
    this.topic = def.finale === 'conflict' ? pickFightTopic(st) : null;
    const actors: Actor[] = [];
    for (const who of def.cast) {
      let c: Character | undefined;
      if (who === 'partner') c = st.partner;
      else if (who === 'vendor') c = this.unique((n) => generateCharacter(st.seed + st.week * 17 + n, 'm', st.country));
      else if (who === 'stranger') { this.stranger = this.unique((n) => meetFriend(st.seed + st.week * 29 + n, def.reward?.friend ?? 'chance', st.country)); c = this.stranger; }
      else if (who === 'advocate') {
        if (!st.goBetween) {
          const base = this.unique((n) => generateCharacter(st.seed + 404 + n, 'm', st.country));
          st.goBetween = { ...base, name: this.pack.advocate.title(base.name), age: 68 };
        }
        c = st.goBetween;
        this.local.set('advocate', 50);
      } else c = st.relatives.find((r) => r.id === who);
      if (!c) continue;
      this.people.set(who, c);
      actors.push({ id: who, name: c.name, role: who, pride: c.pride, traits: c.traits });
      if (who === 'vendor' || who === 'stranger') this.local.set(who, 35);
    }
    this.ctx = newSceneCtx({
      // A same-sex couple keeps affection more private where WVS shows strong disapproval.
      pdaTolerance: st.flags.sameSex && sameSexDisapproval(st.country) >= 0.5 ? Math.max(1, this.culture.pdaTolerance - 1) : this.culture.pdaTolerance, isPublic: def.spec.isPublic, actors, actions: def.spec.actions,
      playerValues: st.player.values, playerTraits: st.player.traits,
      closeness: (st.meters.loveYou + st.meters.loveThem) / 2, insidePhrases: st.insidePhrases,
      taboos: this.culture.taboos, knowsTaboos: this.pack.tabooEtiquettes.some((e) => st.etiquettes.includes(e)),
    });
    this.rollTopic();
    this.logStart = st.log.length;
    this.sceneWeek = st.week;
    // A cold war: they won't speak to you, and you start an action down.
    for (const a of actors) if (inColdWar(st, a.id) && this.ctx.ap > 4) { this.ctx.ap -= 1; this.ctx.apPerRound -= 1; this.coldOpen.push(a.name); }
  }

  /** Generate someone whose name doesn't clash with anyone you already know. */
  private unique<T extends Character>(make: (n: number) => T): T {
    const st = this.st;
    const taken = new Set([st.partner.name, st.player.name, ...st.relatives.map((r) => r.name), ...st.friends.map((f) => f.name)]);
    for (let n = 0; n < 50; n++) {
      const c = make(n * 7919);
      if (!taken.has(c.name)) return c;
    }
    return make(0);
  }

  get finaleDue() { return !!this.def.finale && this.ctx.ap === 1; }
  get over() { return this.ctx.ap <= 0; }

  standingOf(id: string) {
    if (id === 'partner') return this.st.meters.loveThem;
    return this.local.get(id) ?? this.st.standing[id] ?? 40;
  }

  rollTopic() { this.nextTopic = this.rng.pick(TOPICS); this.nextWord = pickWord(this.st, this.pack.lang.words, this.rng); }

  /** Steps 1–2 of an action: answer any open challenge, then make your move. */
  play(m: Move, target: string): PlayResult {
    const st = this.st;
    const scale = stakesScale(this.def.spec.stakes);
    const lines: string[] = [];

    if (this.challenge?.id.startsWith('sting:')) {
      const id = this.challenge.id.slice(6);
      const actor = this.ctx.actors.find((a) => a.id === id)!;
      const ans = answerSting(this.challenge, actor, st.player.pride, m);
      this.applyDeltas(ans.deltas, scale);
      lines.push((ans.kind === 'swallow' ? 'You let it go. ' : ans.kind === 'double-down' ? 'You pushed back. ' : 'You let it pass. ') + ans.text);
      st.log.push({ week: st.week, kind: ans.kind === 'swallow' ? 'pride-swallowed' : 'pride-doubled', text: `${actor.name} stung you; you ${ans.kind === 'swallow' ? 'swallowed your pride' : ans.kind === 'double-down' ? 'doubled down' : 'pretended not to hear'}`, weight: ans.coldWar ? 8 : 4 });
      if (ans.coldWar) {
        startColdWar(st, id);
        st.log.push({ week: st.week, kind: 'cold-war', text: `A cold war with ${actor.name} began`, weight: 8 });
      }
      this.challenge = null;
      this.challengeBy = null;
    } else if (this.challenge?.id.startsWith('cut:') && this.cutIn) {
      const ans = answerCut(this.cutIn, m, st.partner.name);
      this.applyDeltas(ans.deltas, scale);
      const mark = ans.band === 'grace' ? '✓ ' : ans.band === 'ego' ? '✗ ' : '… ';
      lines.push(mark + ans.text);
      st.log.push({ week: st.week, kind: 'cut-in', text: ans.log, weight: ans.weight });
      this.challenge = null;
      this.challengeBy = null;
      this.cutIn = null;
      this.cutVoiceId = null;
    } else if (this.challenge) {
      const asked = this.challengeBy;
      const asker = this.ctx.actors.find((a) => a.id === asked)?.name;
      if (asked && target !== asked) {
        lines.push(asker ? `You left ${asker} waiting.` : 'You left that question waiting.');
        st.log.push({ week: st.week, kind: 'challenge', text: `${this.challenge.id}: aimed at someone else`, weight: 4 });
      } else {
        const ch = resolveChallenge(this.challenge, m);
        this.applyDeltas(ch.deltas, scale);
        if (ch.honored) this.honored += 1;
        const lead = ch.honored
          ? (asker ? `You gave ${asker} what the moment needed. ` : 'You gave them what the moment needed. ')
          : (asker ? `${asker} hoped for something else. ` : 'That was not what they were hoping for. ');
        lines.push(lead + ch.text);
        st.log.push({ week: st.week, kind: 'challenge', text: `${this.challenge.id}: ${ch.honored ? 'honored' : 'fumbled'}`, weight: ch.honored ? 4 : 6 });
      }
      this.challenge = null;
      this.challengeBy = null;
    }

    const forbidden = forbiddenMove(this.def, m, target);
    if (forbidden && this.ctx.ap > 0) this.ctx.ap -= 1;
    const w = m === 'speak' ? this.nextWord : null;
    const wordTry = w ? { ...w, fits: wordFits(w, { sceneId: this.def.id, target, afterOffend: this.last?.outcome === 'offend' }) } : null;
    const r = forbidden ?? resolveMove(this.ctx, m, target, this.rng.next(), { topic: m === 'joke' ? this.nextTopic : undefined, word: wordTry });
    if (!r.ok) return { ok: false, text: r.text, outcome: r.outcome, seen: r.outcome };
    if (m === 'share-true' && r.outcome === 'land' && target === 'partner') this.vulnerability += 1;
    if (w && wordTry) {
      st.log.push({ week: st.week, kind: wordTry.fits ? 'word' : 'word-blunder', text: wordTry.fits ? `Said ${w.roman} ("${w.means}") at exactly the right moment` : r.text, weight: wordTry.fits ? 3 : w.rude ? 7 : 6 });
    }
    if (m === 'joke' || m === 'speak') this.rollTopic();
    // Curiosity is how you learn the language.
    if (m === 'ask-theirs' && r.outcome === 'land' && target !== 'partner' && this.rng.next() < 0.35) {
      const nw = learnWord(st, this.pack.lang.words);
      if (nw) this.notes.push(`New word for your phrasebook: ${nw.am} (${nw.roman}), "${nw.means}."`);
    }
    // Breaking a cold war: someone has to go first.
    if (tryBreakIce(st, target, m, r.outcome === 'land')) {
      const who = this.ctx.actors.find((a) => a.id === target)!.name;
      r.deltas = { ...r.deltas, playerPride: (r.deltas.playerPride ?? 0) - 3, ...(target === 'partner' ? { loveThem: (r.deltas.loveThem ?? 0) + 4 } : { standing: { ...r.deltas.standing, [target]: (r.deltas.standing?.[target] ?? 0) + 4 } }) };
      this.notes.push(`You break the silence first. ${who} pretends not to be relieved. The cold war is over.`);
      st.log.push({ week: st.week, kind: 'cold-war-ended', text: `Broke the cold war with ${who} first`, weight: 7 });
    }
    const familyDelta = Object.entries(r.deltas.standing ?? {}).filter(([id]) => !this.local.has(id)).reduce((a, [, b]) => a + b, 0);
    if (familyDelta < 0) r.deltas.loveThem = (r.deltas.loveThem ?? 0) + Math.round(familyDelta * familyPull(this.culture) / 2);
    this.applyDeltas(r.deltas, scale);

    const stage = stageFor(st.meters.language);
    const seen = perceive(r.outcome, stage);
    const hidden = seen !== r.outcome;
    st.meters.language = clamp(st.meters.language + xpFrom(r.outcome, stage));
    const who = this.ctx.actors.find((a) => a.id === target)?.name ?? target;

    let shown = r.text;
    let missed: string | undefined;
    if (r.reveal) {
      shown = this.lastHidden ? `${r.text} Turns out: ${this.lastHidden}` : r.text;
      this.lastHidden = null;
    } else if (hidden) {
      shown = misreadLine(m, who, this.pack.lang.name);
      this.lastHidden = r.text;
      missed = `What actually happened: ${r.text} You read that as a win. It was not.`;
      this.missedRecap.push(`${MOVE_LABELS[m]} with ${who}: ${r.text}`);
      st.log.push({ week: st.week, kind: 'hidden-blunder', text: `Thought "${MOVE_LABELS[m]}" with ${who} went great. It did not.`, weight: 8 });
    }
    if (this.ctx.lecturing >= 3 && m === 'share-yours') {
      st.log.push({ week: st.week, kind: 'lecturing', text: `Explained America during the ${this.def.spec.title.toLowerCase()}. Again.`, weight: 6 });
    }

    let coined = '';
    const phrases = this.pack.lang.insidePhrases;
    if (target === 'partner' && r.outcome === 'land' && (m === 'joke' || m === 'flirt') && st.insidePhrases.length < phrases.length && this.rng.next() < 0.35) {
      coined = phrases[st.insidePhrases.length];
      st.insidePhrases.push(coined);
      this.ctx.insidePhrases = st.insidePhrases;
      st.log.push({ week: st.week, kind: 'inside-phrase', text: `Coined "${coined}" together`, weight: 5 });
    }
    st.log.push({ week: st.week, kind: 'move', text: `${MOVE_LABELS[m]} → ${who}: ${r.outcome}`, weight: r.outcome === 'offend' ? 7 : r.outcome === 'land' ? 3 : 2 });

    const mark = seen === 'land' ? 'That landed. ' : seen === 'offend' ? 'That went badly. ' : 'Not much changed. ';
    let sentence = mark + shown + (r.adaptation ? '  (Adapting, not changing who you are.)' : '') + (coined ? `  New inside phrase: "${coined}"` : '');
    if (sentence === this.prevShown) sentence = `${who}: ${sentence}`;
    this.prevShown = sentence;
    lines.push(sentence);
    lines.push(...this.notes.splice(0));
    this.last = { move: m, target, outcome: r.outcome, seen };
    return { ok: true, text: lines.join('\n'), outcome: r.outcome, seen, missed };
  }

  /** Step 3: someone at the table answers your move. */
  counter(): CounterResult {
    if (!this.last) return { say: '', challenge: null, voiceId: null, by: '' };
    const st = this.st;
    const present = (id: string) => this.ctx.actors.some((a) => a.id === id);
    let c = counterMove(this.ctx, this.last, this.rng, this.def.pool, this.pack.family);
    let slot: VoiceSlot | null = c.line ?? null;
    // A brother you've lost sets you up.
    if (!this.sabotaged && present('brother') && this.rng.next() < 0.4) {
      const sab = saboteurChallenge(st, this.rng);
      if (sab) {
        this.sabotaged = true;
        c = { actorId: 'brother', text: `${this.ctx.actors.find((a) => a.id === 'brother')!.name} grins at you across the room.`, deltas: {}, challenge: sab };
        slot = { slot: 'sabotage', speaker: 'brother', key: sab.id };
        st.log.push({ week: st.week, kind: 'sabotage', text: sab.id.replace('sabotage-', 'The brother set you up: '), weight: 7 });
      }
    }
    // The partner cuts in: a rescue, a pile-on, or a "help" that helps them.
    // Once a scene. An open offense talks over a challenge; a softer moment waits.
    // The dice are only rolled once the moment qualifies, so quiet beats stay on the old stream.
    if (!this.cutUsed && !c.challenge?.id.startsWith('sabotage')) {
      const situation = {
        partnerPresent: present('partner'),
        othersPresent: this.ctx.actors.some((a) => a.id !== 'partner'),
        coldWar: inColdWar(st, 'partner'),
        finaleOrOver: this.finaleDue || this.over,
        loveThem: st.meters.loveThem,
        loveYou: st.meters.loveYou,
        partnerPride: st.partner.pride,
        playerPride: st.player.pride,
        motive: st.partner.motive,
        last: this.last,
      };
      const plan = planCut(situation);
      if (plan && (plan.strong || !c.challenge)) {
        // A side roll, so a quiet decision doesn't reshuffle challenges, stings and translations.
        const side = makeRng((st.seed * 17 + st.week * 131 + this.ctx.ap * 17 + this.def.id.length) >>> 0);
        const cut = tryCutIn({
          ...situation,
          rng: side,
          roll: side.next(),
          lines: this.pack.cuts,
          country: this.pack.id,
          partnerName: st.partner.name,
          hasChallenge: !!c.challenge,
        });
        if (cut) {
          this.cutUsed = true;
          this.cutIn = cut;
          this.cutVoiceId = cut.voiceId;
          c = { actorId: 'partner', text: `${st.partner.name} cuts in: “${cut.say}” ${cut.gloss}`, deltas: {}, challenge: cut.challenge };
          // The words they actually say. Named keys, not a source-order index.
          slot = { slot: 'interrupt', speaker: 'partner', key: cut.voiceId.split('.').pop()! };
        }
      }
    }
    // A proud person stings you.
    if (!c.challenge && this.stings < 2) {
      const stinger = this.rng.shuffle([...this.ctx.actors]).find((a) => this.rng.next() < stingChance(a.pride, st.player.pride));
      if (stinger) {
        this.stings += 1;
        const ch = stingChallenge(stinger, this.rng, this.pack.stings);
        c = { actorId: stinger.id, text: `${stinger.name} has a remark for you.`, deltas: {}, challenge: { ...ch, text: fill(ch.text, this.pack) } };
        slot = ch.voiceKey ? { slot: 'sting', speaker: stinger.id, key: ch.voiceKey } : null;
      }
    }
    this.applyDeltas(c.deltas, stakesScale(this.def.spec.stakes));
    const actorName = this.ctx.actors.find((a) => a.id === c.actorId)?.name ?? '';
    let say = c.text.startsWith(actorName) ? c.text : `${actorName}: ${c.text}`;
    // While your grasp of the language is weak, your partner translates for you. Mostly.
    const family = ['mother', 'elder', 'brother'].includes(c.actorId);
    if (family && present('partner') && !this.translated && stageFor(st.meters.language) <= 1 && this.rng.next() < 0.3) {
      this.translated = true;
      if (st.partner.motive !== 'sincere') {
        const list = this.pack.lang.mistranslations;
        const index = Math.floor(this.rng.next() * list.length);
        const mt = list[index];
        st.mistranslations.push({ week: st.week, said: mt.said, told: mt.told, caught: false });
        say += `  ${st.partner.name} translates: "${mt.told}"`;
        slot = { slot: 'mistranslation', speaker: 'partner', key: pad2(index + 1) };
      } else {
        const list = this.pack.lang.softenings;
        const index = Math.floor(this.rng.next() * list.length);
        say += `  ${list[index]}`;
        slot = { slot: 'softening', speaker: 'partner', key: pad2(index + 1) };
      }
    }
    this.challenge = c.challenge ?? null;
    this.challengeBy = c.challenge ? c.actorId : null;
    this.st.log.push({ week: this.st.week, kind: 'counter', text: say, weight: 1 });
    const id = slot ? voiceId(this.pack.id, slot.slot === '@scene' ? this.def.id : slot.slot, slot.speaker, slot.key) : null;
    const by = c.actorId;
    this.bubble = by ? { by, say, voiceId: id } : null;
    return { say, challenge: this.challenge, voiceId: id, by };
  }

  /** A snapshot of this scene, taken after a whole action (move and reply) has landed. */
  capture(): SceneProgress {
    const extras = ['vendor', 'stranger', 'advocate']
      .filter((id) => this.people.has(id))
      .map((id) => ({ id, person: this.people.get(id)! }));
    return {
      sceneId: this.def.id,
      week: this.st.week,
      sceneWeek: this.sceneWeek,
      ap: this.ctx.ap,
      apPerRound: this.ctx.apPerRound,
      round: this.ctx.round,
      lecturing: this.ctx.lecturing,
      used: { ...this.ctx.used },
      honored: this.honored,
      vulnerability: this.vulnerability,
      challenge: this.challenge,
      challengeBy: this.challengeBy,
      local: [...this.local.entries()],
      nextTopic: this.nextTopic,
      nextWordId: this.nextWord?.id ?? null,
      lastHidden: this.lastHidden,
      last: this.last,
      logStart: this.logStart,
      stings: this.stings,
      sabotaged: this.sabotaged,
      translated: this.translated,
      jealousSeen: [...this.jealousSeen],
      rng: this.rng.getState(),
      fightOutcome: this.fightOutcome,
      coldOpen: [...this.coldOpen],
      missedRecap: [...this.missedRecap],
      extras,
      bubble: this.bubble,
    };
  }

  /** Put a saved scene back. The constructor has already built the cast; this overwrites the live bits. */
  restore(p: SceneProgress) {
    this.ctx.ap = p.ap;
    this.ctx.apPerRound = p.apPerRound;
    this.ctx.round = p.round;
    this.ctx.lecturing = p.lecturing;
    this.ctx.used = { ...p.used };
    this.honored = p.honored;
    this.vulnerability = p.vulnerability;
    this.challenge = p.challenge;
    this.challengeBy = p.challengeBy ?? null;
    this.local.clear();
    for (const [id, value] of p.local) this.local.set(id, value);
    this.nextTopic = p.nextTopic;
    this.nextWord = p.nextWordId ? this.pack.lang.words.find((w) => w.id === p.nextWordId) ?? null : null;
    this.lastHidden = p.lastHidden;
    this.last = p.last ? { ...p.last, seen: p.last.outcome } : null;
    this.logStart = p.logStart;
    this.sceneWeek = p.sceneWeek;
    this.stings = p.stings;
    this.sabotaged = p.sabotaged;
    this.translated = p.translated;
    this.jealousSeen = new Set(p.jealousSeen);
    this.rng.setState(p.rng);
    this.fightOutcome = p.fightOutcome;
    this.coldOpen.splice(0, this.coldOpen.length, ...p.coldOpen);
    this.missedRecap.splice(0, this.missedRecap.length, ...p.missedRecap);
    this.bubble = p.bubble;
    for (const extra of p.extras) {
      this.people.set(extra.id, extra.person);
      if (extra.id === 'stranger') this.stranger = extra.person as Friend;
      const actor = this.ctx.actors.find((a) => a.id === extra.id);
      if (actor) {
        actor.name = extra.person.name;
        actor.pride = extra.person.pride;
        actor.traits = extra.person.traits;
      }
    }
  }

  /** The confrontation's last action: accuse them, or trust them. */
  endVerdict(accuse: boolean): string {
    const st = this.st;
    this.ctx.ap = 0;
    this.challenge = null;
    this.challengeBy = null;
    const sincere = st.partner.motive === 'sincere';
    const p = st.partner.name;
    st.flags.confronted = true;
    let text: string;
    if (accuse && !sincere && this.rng.next() >= proofChance(st.meters.suspicion)) {
      // Not enough proof: the denial holds, and now they know you know.
      st.meters.loveThem = clamp(st.meters.loveThem - 10);
      st.meters.loveYou = clamp(st.meters.loveYou - 5);
      st.meters.suspicion = clamp(Math.round(st.meters.suspicion / 2));
      text = `${p} denies everything, calmly, with an answer for each thing you say. You don't have enough. They will be more careful now.`;
      st.log.push({ week: st.week, kind: 'accusation-failed', text: `Accused ${p} without enough proof. The denial held.`, weight: 9 });
    } else if (accuse && !sincere) {
      st.flags.exposed = true;
      st.meters.suspicion = 0;
      st.meters.loveYou = clamp(st.meters.loveYou - 30);
      text = `${p} stops. Starts a denial. Stops again. Then it all comes out: every ask, every paper, every lie. You were right.`;
      st.log.push({ week: st.week, kind: 'exposed', text: `Confronted ${p} and exposed the truth`, weight: 10 });
    } else if (accuse && sincere) {
      st.meters.loveThem = clamp(st.meters.loveThem - 25);
      st.suspicionOfYou = clamp(st.suspicionOfYou + 20);
      text = `${p} just looks at you. "After everything. You think THAT of me?" You were wrong, and you will be paying for this one for a while.`;
      st.log.push({ week: st.week, kind: 'false-accusation', text: `Accused ${p} of scheming. ${p} wasn't.`, weight: 10 });
    } else if (!sincere) {
      st.meters.loveThem = clamp(st.meters.loveThem + 5);
      text = `You decide to trust ${p}. They hold you a little too tightly, and promise there is nothing to worry about.`;
      st.log.push({ week: st.week, kind: 'trusted', text: `Chose to trust ${p}`, weight: 8 });
    } else {
      st.meters.loveThem = clamp(st.meters.loveThem + 10);
      st.meters.suspicion = clamp(st.meters.suspicion - 20);
      text = `You decide to trust ${p}. They exhale for what seems like the first time in weeks. "Thank you."`;
      st.log.push({ week: st.week, kind: 'trusted', text: `Chose to trust ${p}`, weight: 8 });
    }
    this.fightOutcome = text;
    return text;
  }

  /** The last action of a big fight: choose how it ends (Romano's four styles). */
  endFight(style: ConflictStyle): string {
    const st = this.st;
    this.challenge = null;
    this.challengeBy = null;
    const res = resolveConflict(style, { roll: this.rng.next(), vulnerability: this.vulnerability });
    this.ctx.ap = 0;
    this.applyDeltas(res.deltas, stakesScale(this.def.spec.stakes));
    for (const id of Object.keys(st.standing)) st.standing[id] = clamp(st.standing[id] + (res.familyStanding ?? 0));
    const fight = this.topic ? this.pack.fights[this.topic] : null;
    const touched = fight ? fight.value.filter((v) => st.player.values.includes(v)) : [];
    if (res.lingering) {
      const extra = touched.length ? 1 : 0; // giving in on one of YOUR values hurts longer
      st.lingering.push({ spirit: res.lingering.spirit - extra, weeksLeft: res.lingering.weeks, why: this.topic ?? 'a fight' });
    }
    st.flags.fights = Number(st.flags.fights ?? 0) + 1;
    st.log.push({
      week: st.week, kind: 'big-fight',
      text: `${fight ? fight.title : 'A fight'}: ${CONFLICT_STYLES[res.style].label}${res.failed ? ', and it failed' : ''}${res.valueBroken && touched.length ? ` (gave up on ${touched.join(', ')})` : ''}`,
      weight: 9,
    });
    for (let i = 0; i < res.weeksCost - 1; i++) endWeek(st); // consensus takes longer
    this.fightOutcome = `${CONFLICT_STYLES[res.style].label}: ${res.text}` + (res.valueBroken && touched.length ? `  That one cost you some ${touched.join(' and ')}.` : '');
    return this.fightOutcome;
  }

  applyDeltas(d: Deltas, scale = 1) {
    const st = this.st;
    const m = st.meters;
    const s = (v?: number) => Math.round((v ?? 0) * scale);
    // Love is easy to lose and harder to gain the higher it already is.
    const up = (cur: number, v: number) => (v > 0 ? Math.round(v * gainScale(cur)) : v);
    const them = up(m.loveThem, s(d.loveThem));
    m.loveThem = clamp(m.loveThem + them);
    // Reciprocal liking: being liked makes you like them back a little.
    m.loveYou = clamp(m.loveYou + up(m.loveYou, s(d.loveYou) + Math.max(0, Math.round(them / 3))));
    m.spirit = clamp(m.spirit + s(d.spirit));
    m.suspicion = clamp(m.suspicion + s(d.suspicion));
    m.language = clamp(m.language + (d.language ?? 0));
    if (d.playerPride) st.player.pride = clamp(st.player.pride + d.playerPride);
    for (const [id, v] of Object.entries(d.standing ?? {})) {
      if (this.local.has(id)) this.local.set(id, clamp(this.local.get(id)! + s(v)));
      else if (id in st.standing) {
        const gain = s(v) > 0 ? Math.round(s(v) * familyGainScale(st.standing[id])) : s(v);
        st.standing[id] = clamp(st.standing[id] + gain);
        // The family web: the rival notices.
        const rival = rivalOf(st, id);
        const cut = jealousy(s(v)); // they notice the gesture, not your progress
        if (rival && cut && rival in st.standing) {
          st.standing[rival] = clamp(st.standing[rival] + cut);
          const rn = st.relatives.find((r) => r.id === rival)?.name ?? rival;
          const of = st.relatives.find((r) => r.id === id)?.name ?? id;
          if (!this.jealousSeen.has(rival) && this.ctx.actors.some((a) => a.id === rival)) {
            this.jealousSeen.add(rival);
            this.notes.push(fill(jealousLine(rival, rn, of), this.pack));
            st.log.push({ week: st.week, kind: 'rivalry', text: `${rn} resented how warm you were with ${of}`, weight: 5 });
          }
        }
      }
    }
    st.flags.togetherWeek = st.week; // you spent real time together this week
  }

  /** Close the scene: rewards, story flags, and the end of the week. */
  finish(): { news: string[]; week: string[] } {
    const st = this.st;
    const fam = st.relatives.map((r) => st.standing[r.id] ?? 40);
    const got = earnedReward(this.def, this.honored, { etiquettes: st.etiquettes, friends: st.friends.length, flags: st.flags }, fam.reduce((a, b) => a + b, 0) / fam.length);
    const news: string[] = [];
    if (this.def.sets) {
      st.flags[this.def.sets] = true;
      if (this.def.sets.startsWith('holiday:')) st.log.push({ week: st.week, kind: 'holiday', text: `Celebrated ${this.def.spec.title} with the family`, weight: 5 });
      if (this.def.sets === 'married') {
        st.log.push({ week: st.week, kind: 'married', text: `Married ${st.partner.name}`, weight: 9 });
        news.push(`★ You are married. Six months from now is the minimum win. Fifty-two weeks is the Tell-All.`);
      }
    }
    if (got.approval) {
      st.flags.approved = true;
      st.log.push({ week: st.week, kind: 'approved', text: 'The elders agreed the match', weight: 9 });
      news.push('★ The elders agreed. The family approves the match. The wedding can be planned.');
    } else if (this.def.reward?.approval) {
      news.push('The elders want to meet again. Win over more of the family first.');
    }
    if (got.etiquette) {
      st.etiquettes.push(got.etiquette);
      st.log.push({ week: st.week, kind: 'etiquette', text: `Earned the ${got.etiquette} etiquette`, weight: 5 });
      news.push(`★ Etiquette earned: ${got.etiquette}. New options will open up.`);
    }
    if (got.friend && this.stranger) {
      st.friends.push({ ...this.stranger, metThrough: got.friend, closeness: this.local.get('stranger') ?? 30 });
      st.log.push({ week: st.week, kind: 'friend', text: `Met ${this.stranger.name} through ${got.friend}`, weight: 5 });
      news.push(`★ New friend: ${this.stranger.name}, through ${got.friend}.`);
    }
    this.moment = confessionalMoment(st, this.logStart);
    return { news, week: endWeek(st) };
  }

  /** The camera is rolling: what do you say about tonight? */
  confessionalChoices() { return this.moment ? confessionalOptions(this.st, this.moment) : []; }

  confess(kind: ConfessionKind): string {
    const m = this.moment!;
    const opt = confessionalOptions(this.st, m).find((o) => o.kind === kind)!;
    const now = this.st.week;
    this.st.week = this.sceneWeek; // it was filmed on the night
    const d = recordConfessional(this.st, m, kind, opt.line);
    this.st.week = now;
    const pm = this.st.meters;
    pm.spirit = clamp(pm.spirit + (d.spirit ?? 0));
    if (d.playerPride) this.st.player.pride = clamp(this.st.player.pride + d.playerPride);
    this.moment = null;
    return opt.line;
  }
}

/** Stage 1 reads a miss as a win. The joke stays on the player's ego, and the real line follows. */
function misreadLine(move: Move, who: string, lang: string): string {
  if (move === 'speak') return `You're pretty sure your ${lang} worked. ${who} smiles. Probably.`;
  if (move === 'joke') return `You're pretty sure that was funny. ${who} laughs. Probably.`;
  if (move === 'compliment') return `You're pretty sure that was kind. ${who} smiles. Probably.`;
  return `You're pretty sure that went great. ${who} smiles. Probably.`;
}
