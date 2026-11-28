import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace } from '../ui/kit';
import { newSceneCtx, resolveMove, endRound, MOVE_LABELS, type Move, type SceneCtx, type Actor, type Deltas } from '../core/social';
import { makeRng } from '../core/rng';
import { session, saveNow, clamp } from '../game';
import { CULTURES, familyPull } from '../data/cultures';
import { stageFor, perceive, xpFrom, STAGES } from '../core/competence';

const ROUNDS = 3;
const CULTURE = CULTURES.ethiopia;
const MOVES: Move[] = ['flirt', 'joke', 'compliment', 'defer', 'share-true', 'show-off', 'hold-hands', 'inside-joke', 'excuse'];
// Amharic-English phrases a couple can coin together (ቆንጆ = beautiful, እሺ = okay).
const PHRASES = ['ቆንጆ honey', 'ishi, babe', 'betam cute', 'a shiro emergency', 'the coffee look'];
const NO_TARGET: Move[] = ['excuse'];

// What the family does between your moves. Lines in Amharic are shown the way a
// newcomer hears them, with the partner's (suspiciously short) translation.
const NPC_BEATS: { who: 'mother' | 'brother' | 'elder'; line: string; deltas: Deltas }[] = [
  { who: 'mother', line: 'says something long and warm in Amharic. Your partner translates: "She says welcome." It was much longer than "welcome."', deltas: { suspicion: 2 } },
  { who: 'brother', line: 'leans back. "So. In America, how much does a house cost? Roughly. Just curious."', deltas: { suspicion: 3 } },
  { who: 'elder', line: 'tells a story about the Queen of Sheba and King Solomon. Everyone has heard it. Everyone listens anyway.', deltas: {} },
  { who: 'mother', line: 'puts a second helping of doro wat on your plate. Then a third. Refusing is not an option.', deltas: { spirit: -2 } },
  { who: 'brother', line: 'asks, very politely, why you are not married yet at your age.', deltas: { spirit: -3 } },
  { who: 'elder', line: 'watches you eat with your right hand and nods once. You will think about that nod for days.', deltas: {} },
];

export class Dinner extends Phaser.Scene {
  private ctx!: SceneCtx;
  private pending: Move | null = null;
  private logText!: Phaser.GameObjects.Text;
  private apText!: Phaser.GameObjects.Text;
  private seatBars = new Map<string, Phaser.GameObjects.Graphics>();
  private moveButtons: ReturnType<typeof button>[] = [];
  private rng = makeRng(Date.now());

  constructor() { super('Dinner'); }

  async create() {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    this.cameras.main.fadeIn(300);
    this.rng = makeRng(st.seed + st.week * 101);

    const g = this.add.graphics();
    g.fillGradientStyle(0x3b2a20, 0x3b2a20, 0x24190f, 0x24190f, 1).fillRect(0, 0, W, H);
    g.fillStyle(0x6b4a2f, 1).fillEllipse(W / 2, 205, 620, 170); // the table
    g.fillStyle(0xd9c3a0, 1).fillEllipse(W / 2, 200, 300, 70); // injera platter
    text(this, W / 2, 200, 'injera · doro wat · shiro', 18, '#5a3a22').setOrigin(0.5);

    const actors: Actor[] = [
      { id: 'partner', name: st.partner.name, role: 'partner', pride: st.partner.pride, traits: st.partner.traits },
      ...st.relatives.map((r) => ({ id: r.id, name: r.name, role: r.role, pride: r.pride, traits: r.traits }) as Actor),
    ];
    this.ctx = newSceneCtx({
      pdaTolerance: CULTURE.pdaTolerance, isPublic: true, actors,
      playerValues: st.player.values, playerTraits: st.player.traits,
      closeness: (st.meters.loveYou + st.meters.loveThem) / 2, insidePhrases: st.insidePhrases,
    });

    const seats: Record<string, [number, number]> = { partner: [W / 2 - 360, 150], mother: [W / 2 - 130, 60], elder: [W / 2 + 130, 60], brother: [W / 2 + 360, 150] };
    for (const a of actors) {
      const person = a.id === 'partner' ? st.partner : st.relatives.find((r) => r.id === a.id)!;
      const key = await loadFace(this, person);
      this.seat(seats[a.id][0], seats[a.id][1], a, key);
    }

    text(this, 24, 18, `Family dinner · week ${st.week}`, 22, COLORS.cream, { fontStyle: '700' });
    this.apText = text(this, 24, 48, '', 20, '#f2a541');
    const stage = STAGES[stageFor(st.meters.language)];
    text(this, 24, 76, `${stage.name}: ${stage.feel}`, 15, COLORS.sand, { fontStyle: 'italic', wordWrap: { width: 330 } });
    this.logText = text(this, W / 2, 316, 'Tap a move, then tap who it\'s aimed at.', 20, COLORS.cream, {
      align: 'center', wordWrap: { width: W - 120 }, backgroundColor: '#00000055', padding: { x: 14, y: 10 },
    }).setOrigin(0.5, 0.5);

    const perRow = 5, bw = 232, bh = 64, gap = 12, left = (W - (bw * perRow + gap * (perRow - 1))) / 2;
    MOVES.forEach((m, i) => {
      const bx = left + bw / 2 + (i % perRow) * (bw + gap);
      const by = H - 2 * (bh + gap) + bh / 2 + Math.floor(i / perRow) * (bh + gap) - 6;
      this.moveButtons.push(button(this, bx, by, bw, bh, MOVE_LABELS[m], () => this.pick(m), i % 2 ? COLORS.teal : COLORS.clay));
    });
    button(this, W - 120, 34, 210, 56, 'End round ▸', () => this.nextRound(), 0x5b4b8a);
    this.refreshAp();
  }

  private seat(x: number, y: number, a: Actor, key: string) {
    const c = this.add.container(x, y);
    const ring = this.add.circle(0, 0, 52, a.id === 'partner' ? COLORS.clay : COLORS.teal);
    const face = this.add.image(0, 0, key).setDisplaySize(90, 108);
    const mask = this.make.graphics({}).fillCircle(x, y, 48);
    face.setMask(mask.createGeometryMask());
    const role = a.id === 'partner' ? 'your partner' : a.role === 'elder' ? 'grandfather' : a.role;
    const name = text(this, 0, 60, `${a.name}\n${role}`, 17, COLORS.cream, { align: 'center' }).setOrigin(0.5, 0);
    const bar = this.add.graphics();
    c.add([ring, face, name, bar]);
    this.seatBars.set(a.id, bar);
    c.setSize(120, 160).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => this.aim(a.id));
    this.drawBar(a.id);
  }

  private drawBar(id: string) {
    const st = session.state!;
    const v = id === 'partner' ? st.meters.loveThem : st.standing[id] ?? 40;
    const bar = this.seatBars.get(id)!;
    bar.clear().fillStyle(0x000000, 0.4).fillRoundedRect(-50, 108, 100, 8, 4);
    bar.fillStyle(id === 'partner' ? COLORS.clay : COLORS.gold, 1).fillRoundedRect(-50, 108, Math.max(4, v), 8, 4);
  }

  private pick(m: Move) {
    if (this.ctx.ap <= 0) return this.log('Out of moves. Tap "End round".');
    if (NO_TARGET.includes(m)) return this.apply(m, 'partner');
    this.pending = m;
    this.log(`${MOVE_LABELS[m]}: who at?`);
  }

  private aim(id: string) {
    if (!this.pending) return;
    const m = this.pending;
    this.pending = null;
    this.apply(m, id);
  }

  private apply(m: Move, target: string) {
    const st = session.state!;
    const r = resolveMove(this.ctx, m, target, this.rng.next());
    if (!r.ok) return this.log(r.text);
    // The family's opinion pulls on the partner, harder in collectivist cultures.
    const familyDelta = Object.values(r.deltas.standing ?? {}).reduce((a, b) => a + b, 0);
    if (familyDelta < 0) r.deltas.loveThem = (r.deltas.loveThem ?? 0) + Math.round(familyDelta * familyPull(CULTURE) / 2);
    this.applyDeltas(r.deltas);

    const stage = stageFor(st.meters.language);
    const seen = perceive(r.outcome, stage);
    const hidden = seen !== r.outcome;
    st.meters.language = clamp(st.meters.language + xpFrom(r.outcome, stage));
    if (hidden) {
      st.log.push({ week: st.week, kind: 'hidden-blunder', text: `Thought "${MOVE_LABELS[m]}" with ${target} went great. It did not.`, weight: 8 });
    }
    // A shared laugh can become "our thing".
    let coinedPhrase = '';
    if (target === 'partner' && r.outcome === 'land' && (m === 'joke' || m === 'flirt') && st.insidePhrases.length < PHRASES.length && this.rng.next() < 0.35) {
      const phrase = PHRASES[st.insidePhrases.length];
      st.insidePhrases.push(phrase);
      coinedPhrase = phrase;
      this.ctx.insidePhrases = st.insidePhrases;
      st.log.push({ week: st.week, kind: 'inside-phrase', text: `Coined "${phrase}" together`, weight: 5 });
    }
    if (r.valueBroken) {
      st.log.push({ week: st.week, kind: 'value-broken', text: `Went against ${r.valueBroken} at dinner (${MOVE_LABELS[m]})`, weight: 6 });
    }
    st.log.push({ week: st.week, kind: 'move', text: `${MOVE_LABELS[m]} → ${target}: ${r.outcome}`, weight: r.outcome === 'offend' ? 7 : r.outcome === 'land' ? 3 : 2 });
    const mark = seen === 'land' ? '✓ ' : seen === 'offend' ? '✗ ' : '… ';
    const shown = hidden ? `You're pretty sure that went great. ${actorsName(this.ctx, target)} smiles. Probably.` : r.text;
    const coined = coinedPhrase ? `  New inside phrase: "${coinedPhrase}"` : '';
    this.log(mark + shown + (r.adaptation ? '  (Adapting, not changing who you are.)' : '') + coined);
    this.refreshAp();
    saveNow(); // phones kill apps without warning
  }

  private applyDeltas(d: Deltas) {
    const st = session.state!;
    const m = st.meters;
    if (d.loveThem) m.loveThem = clamp(m.loveThem + d.loveThem);
    if (d.loveYou) m.loveYou = clamp(m.loveYou + d.loveYou);
    if (d.spirit) m.spirit = clamp(m.spirit + d.spirit);
    if (d.suspicion) m.suspicion = clamp(m.suspicion + d.suspicion);
    if (d.playerPride) st.player.pride = clamp(st.player.pride + d.playerPride);
    for (const [id, v] of Object.entries(d.standing ?? {})) st.standing[id] = clamp((st.standing[id] ?? 40) + v);
    ['partner', ...st.relatives.map((r) => r.id)].forEach((id) => this.drawBar(id));
  }

  private nextRound() {
    const st = session.state!;
    const beat = this.rng.pick(NPC_BEATS);
    const who = st.relatives.find((r) => r.role === beat.who)!;
    this.applyDeltas(beat.deltas);
    if (this.ctx.round >= ROUNDS) return this.finish(`${who.name} ${beat.line}`);
    endRound(this.ctx);
    this.log(`${who.name} ${beat.line}`);
    this.refreshAp();
  }

  private finish(lastBeat: string) {
    const st = session.state!;
    st.week += 1;
    saveNow();
    this.moveButtons.forEach((b) => b.setEnabled(false));
    this.log(`${lastBeat}\n\nDinner is over. ${st.partner.name} walks you to the gate. Their love: ${Math.round(st.meters.loveThem)}. Your spirit: ${Math.round(st.meters.spirit)}.`);
    button(this, W / 2, 420, 320, 64, 'Back to the compound', () => {
      st.pos.tile = [7, 4];
      saveNow();
      this.scene.start('Explore');
    }, 0x5b4b8a);
  }

  private refreshAp() {
    this.apText.setText(`Round ${this.ctx.round} of ${ROUNDS} · Moves left: ${'●'.repeat(this.ctx.ap)}${'○'.repeat(this.ctx.apPerRound - this.ctx.ap)}`);
  }

  private log(s: string) { this.logText.setText(s); }
}

const actorsName = (ctx: SceneCtx, id: string) => ctx.actors.find((a) => a.id === id)?.name ?? id;
