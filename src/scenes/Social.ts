import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace } from '../ui/kit';
import { newSceneCtx, resolveMove, MOVE_LABELS, TOPICS, type Move, type SceneCtx, type Actor, type Deltas, type Topic } from '../core/social';
import { counterMove, resolveChallenge, type Challenge } from '../core/counter';
import { stakesScale } from '../core/scene';
import { makeRng } from '../core/rng';
import { generateCharacter, type Character } from '../core/characters';
import { meetFriend, type Friend } from '../core/friends';
import { session, saveNow, clamp } from '../game';
import { CULTURES, familyPull } from '../data/cultures';
import { ETHIOPIA_SCENES, earnedReward, forbiddenMove, type SceneDef, type SceneId } from '../data/ethiopia/scenes';
import { resolveConflict, CONFLICT_STYLES, type ConflictStyle } from '../core/conflict';
import { FIGHT_TOPICS, pickFightTopic, type FightTopic } from '../core/calendar';
import { stageFor, perceive, xpFrom, canPreview, STAGES } from '../core/competence';
import { endWeek } from '../core/week';

const CULTURE = CULTURES.ethiopia;
const ALL_MOVES: Move[] = [
  'flirt', 'joke', 'compliment', 'defer', 'share-true', 'hold-hands',
  'ask-theirs', 'share-yours', 'inside-joke', 'check', 'show-off', 'excuse',
];
const NO_TARGET: Move[] = ['excuse'];
// Amharic-English phrases a couple can coin together (ቆንጆ = beautiful, እሺ = okay).
const PHRASES = ['ቆንጆ honey', 'ishi, babe', 'betam cute', 'a shiro emergency', 'the coffee look'];
const ROLE_LABEL: Record<string, string> = { partner: 'your partner', elder: 'grandfather', mother: 'mother', brother: 'brother', vendor: 'scarf vendor', stranger: 'a stranger', advocate: 'your stand-in elder' };

/** One social scene (dinner, coffee ceremony, Merkato…), driven by its SceneDef. */
export class Social extends Phaser.Scene {
  private def!: SceneDef;
  private ctx!: SceneCtx;
  private pending: Move | null = null;
  private challenge: Challenge | null = null;
  private honored = 0;
  private nextTopic: Topic = 'food';
  private lastHidden: string | null = null;
  private logText!: Phaser.GameObjects.Text;
  private counterText!: Phaser.GameObjects.Text;
  private apText!: Phaser.GameObjects.Text;
  private seatBars = new Map<string, Phaser.GameObjects.Graphics>();
  private local = new Map<string, number>(); // standing with people outside the family
  private stranger: Friend | null = null;
  private moveButtons: ReturnType<typeof button>[] = [];
  private rng = makeRng(Date.now());
  private busy = false;
  private vulnerability = 0; // honest moments that landed (for consensus in a big fight)
  private topic: FightTopic | null = null;
  private finaleButtons: Phaser.GameObjects.Container[] = [];
  private fightOutcome = '';

  constructor() { super('Social'); }

  async create(data: { sceneId?: SceneId }) {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    this.def = ETHIOPIA_SCENES[data?.sceneId ?? 'dinner'];
    this.cameras.main.fadeIn(300);
    this.rng = makeRng(st.seed + st.week * 101 + this.def.id.length);
    Object.assign(this, { challenge: null, pending: null, lastHidden: null, moveButtons: [], busy: false, honored: 0, vulnerability: 0, finaleButtons: [], fightOutcome: '' });
    this.topic = this.def.finale === 'conflict' ? pickFightTopic(st) : null;
    this.seatBars = new Map();
    this.local = new Map();
    this.drawSetting();

    // Cast: the family from the save; vendors and strangers generated for this week.
    const people = new Map<string, Character>();
    const actors: Actor[] = [];
    for (const who of this.def.cast) {
      let c: Character | undefined;
      if (who === 'partner') c = st.partner;
      else if (who === 'vendor') c = this.unique((n) => generateCharacter(st.seed + st.week * 17 + n, 'm', 'ethiopia'));
      else if (who === 'stranger') { this.stranger = this.unique((n) => meetFriend(st.seed + st.week * 29 + n, this.def.reward?.friend ?? 'chance')); c = this.stranger; }
      else if (who === 'advocate') {
        const base = this.unique((n) => generateCharacter(st.seed + 404 + n, 'm', 'ethiopia'));
        c = { ...base, name: `Ato ${base.name}`, age: 68 };
        this.local.set('advocate', 50);
      }
      else c = st.relatives.find((r) => r.id === who);
      if (!c) continue;
      people.set(who, c);
      actors.push({ id: who, name: c.name, role: who, pride: c.pride, traits: c.traits });
      if (who === 'vendor' || who === 'stranger') this.local.set(who, 35);
    }
    this.ctx = newSceneCtx({
      pdaTolerance: CULTURE.pdaTolerance, isPublic: this.def.spec.isPublic, actors, actions: this.def.spec.actions,
      playerValues: st.player.values, playerTraits: st.player.traits,
      closeness: (st.meters.loveYou + st.meters.loveThem) / 2, insidePhrases: st.insidePhrases,
      taboos: CULTURE.taboos, knowsTaboos: st.etiquettes.includes('Elder Respect') || st.etiquettes.includes('Church'),
    });

    const spots = actors.length === 4
      ? [[W / 2 - 370, 140], [W / 2 - 130, 52], [W / 2 + 130, 52], [W / 2 + 370, 140]]
      : actors.length === 3 ? [[W / 2 - 340, 120], [W / 2, 60], [W / 2 + 340, 120]] : [[W / 2, 90]];
    for (const [i, a] of actors.entries()) {
      const key = await loadFace(this, people.get(a.id)!);
      if (!this.scene.isActive()) return;
      this.seat(spots[i][0], spots[i][1], a, key);
    }

    text(this, 20, 14, `${this.def.spec.title} · week ${st.week}`, 22, COLORS.cream, { fontStyle: '700' });
    this.apText = text(this, 20, 44, '', 19, '#f2a541');
    const stage = STAGES[stageFor(st.meters.language)];
    text(this, W - 20, 16, `${stage.name}\n${stage.feel}`, 15, COLORS.sand, { fontStyle: 'italic', align: 'right', wordWrap: { width: 300 } }).setOrigin(1, 0);

    this.logText = text(this, W / 2, 284, '', 19, COLORS.cream, {
      align: 'center', wordWrap: { width: W - 160 }, backgroundColor: '#00000055', padding: { x: 14, y: 8 },
    }).setOrigin(0.5, 0.5);
    this.counterText = text(this, W / 2, 342, '', 18, '#f2d7a0', { align: 'center', wordWrap: { width: W - 160 }, fontStyle: 'italic' }).setOrigin(0.5, 0.5);

    const moves = ALL_MOVES.filter((m) => !this.def.hidden?.includes(m));
    const perRow = 6, bw = 198, bh = 62, gap = 10, left = (W - (bw * perRow + gap * (perRow - 1))) / 2;
    moves.forEach((m, i) => {
      const bx = left + bw / 2 + (i % perRow) * (bw + gap);
      const by = H - 2 * (bh + gap) + bh / 2 + Math.floor(i / perRow) * (bh + gap) - 4;
      this.moveButtons.push(button(this, bx, by, bw, bh, MOVE_LABELS[m], () => this.pick(m), i % 2 ? COLORS.teal : COLORS.clay));
    });
    this.rollTopic();
    this.log(this.topic ? `${FIGHT_TOPICS[this.topic].title}. ${FIGHT_TOPICS[this.topic].setup(st.partner.name)} The last of your ${this.def.spec.actions} actions decides how it ends.` : this.def.intro);
    this.refreshAp();
  }

  /** Generate someone whose name doesn't clash with anyone you already know. */
  private unique<T extends Character>(make: (n: number) => T): T {
    const st = session.state!;
    const taken = new Set([st.partner.name, st.player.name, ...st.relatives.map((r) => r.name), ...st.friends.map((f) => f.name)]);
    for (let n = 0; n < 50; n++) {
      const c = make(n * 7919);
      if (!taken.has(c.name)) return c;
    }
    return make(0);
  }

  private drawSetting() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x3b2a20, 0x3b2a20, 0x24190f, 0x24190f, 1).fillRect(0, 0, W, H);
    if (this.def.setting === 'dinner') {
      g.fillStyle(0x6b4a2f, 1).fillEllipse(W / 2, 195, 600, 150);
      g.fillStyle(0xd9c3a0, 1).fillEllipse(W / 2, 190, 280, 60);
      text(this, W / 2, 190, 'injera · doro wat · shiro', 17, '#5a3a22').setOrigin(0.5);
    } else if (this.def.setting === 'coffee') {
      g.fillStyle(0x5f7f3a, 1).fillEllipse(W / 2, 210, 640, 140); // fresh grass strewn on the floor
      g.fillStyle(0x2b1a12, 1).fillCircle(W / 2 - 30, 196, 26).fillRect(W / 2 - 34, 160, 8, 18); // the jebena
      g.fillStyle(0x7a3b22, 1).fillCircle(W / 2 - 30, 190, 22);
      for (let i = 0; i < 6; i++) g.fillStyle(0xf3e6cf, 1).fillCircle(W / 2 + 30 + i * 20, 214, 7); // little sini cups
      g.fillStyle(0xcfcfcf, 0.35).fillEllipse(W / 2 - 120, 150, 30, 80); // incense smoke
      text(this, W / 2 + 90, 180, 'abol · tona · baraka', 16, '#e8dcc0').setOrigin(0.5);
    } else if (this.def.setting === 'shimagle') {
      g.fillStyle(0x4a3226, 1).fillRect(0, 230, W, 360); // the sitting room
      g.fillStyle(0x6b2a1a, 0.5).fillRect(0, 222, W, 8); // a woven runner along the wall
    } else if (this.def.setting === 'wedding') {
      g.fillStyle(0x5a3d2b, 1).fillRect(0, 230, W, 360); // the hall's wooden floor
      for (let i = 0; i < 14; i++) g.fillStyle([0x078930, 0xfcdd09, 0xda121a][i % 3], 1).fillTriangle(i * 95, 0, i * 95 + 95, 0, i * 95 + 47, 34); // bunting
      g.fillStyle(0xf2a541, 0.25).fillEllipse(W / 2, 236, 900, 40);
    } else if (this.def.setting === 'fight') {
      g.fillStyle(0x10141f, 1).fillRect(0, 0, W, H); // late at night
      g.fillStyle(0x2d3e50, 1).fillRect(80, 120, 180, 120); // a window
      g.fillStyle(0xf3e6cf, 0.9).fillCircle(200, 160, 16); // the moon over Addis
    } else {
      const awnings = [0xc8553d, 0xf2a541, 0x2e6f74, 0x8c2f39, 0x5b4b8a, 0x3d6b35];
      awnings.forEach((c, i) => g.fillStyle(c, 1).fillTriangle(60 + i * 200, 250, 160 + i * 200, 210, 260 + i * 200, 250));
      for (let i = 0; i < 6; i++) g.fillStyle(0x5a3a22, 1).fillRect(70 + i * 200, 250, 180, 18);
      text(this, W / 2, 238, 'Merkato', 20, '#f3e6cf', { fontStyle: '700' }).setOrigin(0.5);
    }
  }

  private seat(x: number, y: number, a: Actor, key: string) {
    const c = this.add.container(x, y);
    const ring = this.add.circle(0, 0, 48, a.id === 'partner' ? COLORS.clay : COLORS.teal);
    const face = this.add.image(0, 0, key).setDisplaySize(84, 100);
    const mask = this.make.graphics({}).fillCircle(x, y, 44);
    face.setMask(mask.createGeometryMask());
    const name = text(this, 0, 54, `${a.name} · ${ROLE_LABEL[a.id] ?? a.role}`, 16, COLORS.cream, { align: 'center' }).setOrigin(0.5, 0);
    const bar = this.add.graphics();
    c.add([ring, face, name, bar]);
    this.seatBars.set(a.id, bar);
    c.setSize(140, 150).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => this.aim(a.id));
    this.drawBar(a.id);
  }

  private standingOf(id: string) {
    const st = session.state!;
    if (id === 'partner') return st.meters.loveThem;
    return this.local.get(id) ?? st.standing[id] ?? 40;
  }

  private drawBar(id: string) {
    const bar = this.seatBars.get(id);
    if (!bar) return;
    bar.clear().fillStyle(0x000000, 0.4).fillRoundedRect(-50, 78, 100, 8, 4);
    bar.fillStyle(id === 'partner' ? COLORS.clay : COLORS.gold, 1).fillRoundedRect(-50, 78, Math.max(4, this.standingOf(id)), 8, 4);
  }

  private rollTopic() { this.nextTopic = this.rng.pick(TOPICS); }

  private pick(m: Move) {
    if (this.busy || this.ctx.ap <= 0) return;
    if (NO_TARGET.includes(m)) return this.apply(m, this.ctx.actors[0].id);
    this.pending = m;
    const st = session.state!;
    const hint = m === 'joke' && canPreview(stageFor(st.meters.language))
      ? `  (It'll be about ${this.nextTopic}${this.ctx.taboos.includes(this.nextTopic) ? ', which is risky here' : ''}.)` : '';
    this.log(`${MOVE_LABELS[m]}: who at?${hint}`);
  }

  private aim(id: string) {
    if (!this.pending || this.busy) return;
    const m = this.pending;
    this.pending = null;
    this.apply(m, id);
  }

  private apply(m: Move, target: string) {
    const st = session.state!;
    const scale = stakesScale(this.def.spec.stakes);
    const lines: string[] = [];

    // 1) If someone handed you a moment, this move is your answer to it.
    if (this.challenge) {
      const ch = resolveChallenge(this.challenge, m);
      this.applyDeltas(ch.deltas, scale);
      if (ch.honored) this.honored += 1;
      lines.push((ch.honored ? '✓ ' : '✗ ') + ch.text);
      st.log.push({ week: st.week, kind: 'challenge', text: `${this.challenge.id}: ${ch.honored ? 'honored' : 'fumbled'}`, weight: ch.honored ? 4 : 6 });
      this.challenge = null;
    }

    // 2) Your move.
    const forbidden = forbiddenMove(this.def, m, target);
    if (forbidden && this.ctx.ap > 0) this.ctx.ap -= 1;
    const r = forbidden ?? resolveMove(this.ctx, m, target, this.rng.next(), { topic: m === 'joke' ? this.nextTopic : undefined });
    if (!r.ok) return this.log(r.text);
    if (m === 'share-true' && r.outcome === 'land' && target === 'partner') this.vulnerability += 1;
    if (m === 'joke') this.rollTopic();
    const familyDelta = Object.entries(r.deltas.standing ?? {}).filter(([id]) => !this.local.has(id)).reduce((a, [, b]) => a + b, 0);
    if (familyDelta < 0) r.deltas.loveThem = (r.deltas.loveThem ?? 0) + Math.round(familyDelta * familyPull(CULTURE) / 2);
    this.applyDeltas(r.deltas, scale);

    const stage = stageFor(st.meters.language);
    const seen = perceive(r.outcome, stage);
    const hidden = seen !== r.outcome;
    st.meters.language = clamp(st.meters.language + xpFrom(r.outcome, stage));
    const who = this.ctx.actors.find((a) => a.id === target)?.name ?? target;

    let shown = r.text;
    if (r.reveal) {
      shown = this.lastHidden ? `${r.text} Turns out: ${this.lastHidden}` : `${r.text} Everything's fine, actually.`;
      this.lastHidden = null;
    } else if (hidden) {
      shown = `You're pretty sure that went great. ${who} smiles. Probably.`;
      this.lastHidden = r.text;
      st.log.push({ week: st.week, kind: 'hidden-blunder', text: `Thought "${MOVE_LABELS[m]}" with ${who} went great. It did not.`, weight: 8 });
    }
    if (this.ctx.lecturing >= 3 && m === 'share-yours') {
      st.log.push({ week: st.week, kind: 'lecturing', text: `Explained America during the ${this.def.spec.title.toLowerCase()}. Again.`, weight: 6 });
    }

    let coined = '';
    if (target === 'partner' && r.outcome === 'land' && (m === 'joke' || m === 'flirt') && st.insidePhrases.length < PHRASES.length && this.rng.next() < 0.35) {
      coined = PHRASES[st.insidePhrases.length];
      st.insidePhrases.push(coined);
      this.ctx.insidePhrases = st.insidePhrases;
      st.log.push({ week: st.week, kind: 'inside-phrase', text: `Coined "${coined}" together`, weight: 5 });
    }
    st.log.push({ week: st.week, kind: 'move', text: `${MOVE_LABELS[m]} → ${who}: ${r.outcome}`, weight: r.outcome === 'offend' ? 7 : r.outcome === 'land' ? 3 : 2 });

    const mark = seen === 'land' ? '✓ ' : seen === 'offend' ? '✗ ' : '… ';
    lines.push(mark + shown + (r.adaptation ? '  (Adapting, not changing who you are.)' : '') + (coined ? `  New inside phrase: "${coined}"` : ''));
    this.log(lines.join('\n'));
    this.counterText.setText('');
    this.refreshAp();
    saveNow();

    // 3) The counter-action, after a beat.
    this.busy = true;
    this.time.delayedCall(900, () => {
      const c = counterMove(this.ctx, { move: m, target, outcome: r.outcome }, this.rng, this.def.pool);
      this.applyDeltas(c.deltas, scale);
      const actorName = this.ctx.actors.find((a) => a.id === c.actorId)?.name ?? '';
      const say = c.text.startsWith(actorName) ? c.text : `${actorName}: ${c.text}`;
      this.challenge = c.challenge ?? null;
      this.counterText.setText(c.challenge ? `${say}\n▶ ${c.challenge.text}  Your next move is your answer.` : say);
      st.log.push({ week: st.week, kind: 'counter', text: say, weight: 1 });
      saveNow();
      this.busy = false;
      if (this.def.finale === 'conflict' && this.ctx.ap === 1) this.time.delayedCall(1200, () => this.showConflictFinale());
      else if (this.def.finale === 'verdict' && this.ctx.ap === 1) this.time.delayedCall(1200, () => this.showVerdict());
      else if (this.ctx.ap <= 0) this.time.delayedCall(1400, () => this.finish());
    });
  }

  /** The last action of a big fight: choose how it ends (Romano's four styles). */
  private showConflictFinale() {
    this.moveButtons.forEach((b) => b.setVisible(false));
    this.challenge = null;
    this.counterText.setText('');
    this.log(`Last action. How does this end?${this.vulnerability ? `  (${this.vulnerability} honest moment${this.vulnerability > 1 ? 's' : ''} landed tonight.)` : '  (Nothing honest has landed tonight. Working it out will be hard.)'}`);
    const styles = Object.keys(CONFLICT_STYLES) as ConflictStyle[];
    const bw = 300, gap = 10, left = (W - (bw * 4 + gap * 3)) / 2;
    styles.forEach((style, i) => {
      const x = left + bw / 2 + i * (bw + gap);
      const b = button(this, x, H - 92, bw, 70, CONFLICT_STYLES[style].label, () => this.endFight(style), [COLORS.clay, COLORS.teal, 0x5b4b8a, 0x3d6b35][i]);
      const blurb = text(this, x, H - 44, CONFLICT_STYLES[style].blurb, 14, COLORS.sand, { align: 'center', wordWrap: { width: bw - 10 } }).setOrigin(0.5, 0);
      this.finaleButtons.push(b, this.add.container(0, 0, [blurb]));
    });
    saveNow();
  }

  /** The confrontation's last action: accuse them, or trust them. */
  private showVerdict() {
    const st = session.state!;
    this.moveButtons.forEach((b) => b.setVisible(false));
    this.challenge = null;
    this.counterText.setText('');
    this.log(`Last action. Suspicion: ${Math.round(st.meters.suspicion)}. Do you believe ${st.partner.name}?`);
    this.finaleButtons.push(
      button(this, W / 2 - 220, H - 90, 380, 76, `Accuse ${st.partner.name}`, () => this.endVerdict(true), 0x8c2f39),
      button(this, W / 2 + 220, H - 90, 380, 76, `Trust ${st.partner.name}`, () => this.endVerdict(false), COLORS.teal),
    );
  }

  private endVerdict(accuse: boolean) {
    const st = session.state!;
    this.finaleButtons.forEach((b) => b.destroy());
    this.ctx.ap = 0;
    const sincere = st.partner.motive === 'sincere';
    const p = st.partner.name;
    st.flags.confronted = true;
    let text: string;
    if (accuse && !sincere) {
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
    this.refreshAp();
    this.finish();
  }

  private endFight(style: ConflictStyle) {
    const st = session.state!;
    this.finaleButtons.forEach((b) => b.destroy());
    const res = resolveConflict(style, { roll: this.rng.next(), vulnerability: this.vulnerability });
    this.ctx.ap = 0;
    this.applyDeltas(res.deltas, stakesScale(this.def.spec.stakes));
    for (const id of Object.keys(st.standing)) st.standing[id] = clamp(st.standing[id] + (res.familyStanding ?? 0));
    const touched = this.topic ? FIGHT_TOPICS[this.topic].value.filter((v) => st.player.values.includes(v)) : [];
    if (res.lingering) {
      const extra = touched.length ? 1 : 0; // giving in on one of YOUR values hurts longer
      st.lingering.push({ spirit: res.lingering.spirit - extra, weeksLeft: res.lingering.weeks, why: this.topic ?? 'a fight' });
    }
    st.flags.fights = Number(st.flags.fights ?? 0) + 1;
    st.log.push({
      week: st.week, kind: 'big-fight',
      text: `${this.topic ? FIGHT_TOPICS[this.topic].title : 'A fight'}: ${CONFLICT_STYLES[res.style].label}${res.valueBroken && touched.length ? ` (gave up on ${touched.join(', ')})` : ''}`,
      weight: 9,
    });
    for (let i = 0; i < res.weeksCost - 1; i++) endWeek(st); // consensus takes longer
    this.fightOutcome = `${CONFLICT_STYLES[res.style].label}: ${res.text}` + (res.valueBroken && touched.length ? `  That one cost you some ${touched.join(' and ')}.` : '');
    this.refreshAp();
    this.finish();
  }

  private applyDeltas(d: Deltas, scale = 1) {
    const st = session.state!;
    const m = st.meters;
    const s = (v?: number) => Math.round((v ?? 0) * scale);
    m.loveThem = clamp(m.loveThem + s(d.loveThem));
    // Reciprocal liking: being liked makes you like them back a little.
    m.loveYou = clamp(m.loveYou + s(d.loveYou) + Math.max(0, Math.round(s(d.loveThem) / 3)));
    m.spirit = clamp(m.spirit + s(d.spirit));
    m.suspicion = clamp(m.suspicion + s(d.suspicion));
    m.language = clamp(m.language + (d.language ?? 0));
    if (d.playerPride) st.player.pride = clamp(st.player.pride + d.playerPride);
    for (const [id, v] of Object.entries(d.standing ?? {})) {
      if (this.local.has(id)) this.local.set(id, clamp(this.local.get(id)! + s(v)));
      else if (id in st.standing) st.standing[id] = clamp(st.standing[id] + s(v));
    }
    this.ctx.actors.forEach((a) => this.drawBar(a.id));
  }

  private finish() {
    const st = session.state!;
    const fam = st.relatives.map((r) => st.standing[r.id] ?? 40);
    const got = earnedReward(this.def, this.honored, { etiquettes: st.etiquettes, friends: st.friends.length }, fam.reduce((a, b) => a + b, 0) / fam.length);
    const news: string[] = [];
    if (this.def.sets) {
      st.flags[this.def.sets] = true;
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
    const week = endWeek(st);
    saveNow();
    this.moveButtons.forEach((b) => b.setVisible(false));
    this.log(`${this.def.endLine}\nTheir love: ${Math.round(st.meters.loveThem)} · Your spirit: ${Math.round(st.meters.spirit)} · $${st.player.money.toLocaleString()}`);
    this.counterText.setText([this.fightOutcome, ...news, ...week].filter(Boolean).join('\n'));
    button(this, W / 2, 430, 320, 60, 'Back to the compound', () => {
      st.pos.tile = [5, 8];
      saveNow();
      this.scene.start('Explore');
    }, 0x5b4b8a);
  }

  private refreshAp() {
    const used = this.ctx.apPerRound - this.ctx.ap;
    this.apText.setText(`Action ${Math.min(used + 1, this.ctx.apPerRound)} of ${this.ctx.apPerRound} · ${'●'.repeat(this.ctx.ap)}${'○'.repeat(used)}`);
  }

  private log(s: string) { this.logText.setText(s); }
}
