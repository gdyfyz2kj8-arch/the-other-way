import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace } from '../ui/kit';
import { MOVE_LABELS, type Move, type Actor } from '../core/social';
import { session, saveNow } from '../game';
import { ETHIOPIA_SCENES, type SceneDef, type SceneId } from '../data/ethiopia/scenes';
import { CONFLICT_STYLES, type ConflictStyle } from '../core/conflict';
import { FIGHT_TOPICS } from '../core/calendar';
import { stageFor, canPreview, STAGES } from '../core/competence';
import { SceneRun, ALL_MOVES, NO_TARGET } from '../core/sceneRun';

const ROLE_LABEL: Record<string, string> = { partner: 'your partner', elder: 'grandfather', mother: 'mother', brother: 'brother', vendor: 'scarf vendor', stranger: 'a stranger', advocate: 'your stand-in elder' };

/** One social scene (dinner, coffee ceremony, Merkato…): draws a SceneRun and takes taps. */
export class Social extends Phaser.Scene {
  private def!: SceneDef;
  run!: SceneRun;
  private pending: Move | null = null;
  private logText!: Phaser.GameObjects.Text;
  private counterText!: Phaser.GameObjects.Text;
  private apText!: Phaser.GameObjects.Text;
  private seatBars = new Map<string, Phaser.GameObjects.Graphics>();
  private moveButtons: ReturnType<typeof button>[] = [];
  private busy = false;
  private finaleButtons: Phaser.GameObjects.Container[] = [];

  constructor() { super('Social'); }

  get ctx() { return this.run.ctx; }

  async create(data: { sceneId?: SceneId }) {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    this.def = ETHIOPIA_SCENES[data?.sceneId ?? 'dinner'];
    this.cameras.main.fadeIn(300);
    Object.assign(this, { pending: null, moveButtons: [], busy: false, finaleButtons: [] });
    this.seatBars = new Map();
    this.run = new SceneRun(st, this.def);
    this.drawSetting();
    const actors = this.ctx.actors;
    const spots = actors.length === 4
      ? [[W / 2 - 370, 140], [W / 2 - 130, 52], [W / 2 + 130, 52], [W / 2 + 370, 140]]
      : actors.length === 3 ? [[W / 2 - 340, 120], [W / 2, 60], [W / 2 + 340, 120]] : [[W / 2, 90]];
    for (const [i, a] of actors.entries()) {
      const key = await loadFace(this, this.run.people.get(a.id)!);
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
    const topic = this.run.topic;
    this.log(topic ? `${FIGHT_TOPICS[topic].title}. ${FIGHT_TOPICS[topic].setup(st.partner.name)} The last of your ${this.def.spec.actions} actions decides how it ends.` : this.def.intro);
    this.refreshAp();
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
  private standingOf(id: string) { return this.run.standingOf(id); }

  private drawBar(id: string) {
    const bar = this.seatBars.get(id);
    if (!bar) return;
    bar.clear().fillStyle(0x000000, 0.4).fillRoundedRect(-50, 78, 100, 8, 4);
    bar.fillStyle(id === 'partner' ? COLORS.clay : COLORS.gold, 1).fillRoundedRect(-50, 78, Math.max(4, this.standingOf(id)), 8, 4);
  }
  private drawBars() { this.ctx.actors.forEach((a) => this.drawBar(a.id)); }

  private pick(m: Move) {
    if (this.busy || this.ctx.ap <= 0) return;
    if (NO_TARGET.includes(m)) return this.apply(m, this.ctx.actors[0].id);
    this.pending = m;
    const st = session.state!;
    const t = this.run.nextTopic;
    const hint = m === 'joke' && canPreview(stageFor(st.meters.language))
      ? `  (It'll be about ${t}${this.ctx.taboos.includes(t) ? ', which is risky here' : ''}.)` : '';
    this.log(`${MOVE_LABELS[m]}: who at?${hint}`);
  }

  private aim(id: string) {
    if (!this.pending || this.busy) return;
    const m = this.pending;
    this.pending = null;
    this.apply(m, id);
  }

  private apply(m: Move, target: string) {
    const r = this.run.play(m, target);
    this.log(r.text);
    if (!r.ok) return;
    this.drawBars();
    this.counterText.setText('');
    this.refreshAp();
    saveNow();

    // The counter-action, after a beat.
    this.busy = true;
    this.time.delayedCall(900, () => {
      const c = this.run.counter();
      this.drawBars();
      this.counterText.setText(c.challenge ? `${c.say}\n▶ ${c.challenge.text}  Your next move is your answer.` : c.say);
      saveNow();
      this.busy = false;
      if (this.def.finale === 'conflict' && this.run.finaleDue) this.time.delayedCall(1200, () => this.showConflictFinale());
      else if (this.def.finale === 'verdict' && this.run.finaleDue) this.time.delayedCall(1200, () => this.showVerdict());
      else if (this.run.over) this.time.delayedCall(1400, () => this.finish());
    });
  }

  /** The last action of a big fight: choose how it ends (Romano's four styles). */
  private showConflictFinale() {
    this.moveButtons.forEach((b) => b.setVisible(false));
    this.run.challenge = null;
    this.counterText.setText('');
    const v = this.run.vulnerability;
    this.log(`Last action. How does this end?${v ? `  (${v} honest moment${v > 1 ? 's' : ''} landed tonight.)` : '  (Nothing honest has landed tonight. Working it out will be hard.)'}`);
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
    this.run.challenge = null;
    this.counterText.setText('');
    this.log(`Last action. Suspicion: ${Math.round(st.meters.suspicion)}. Do you believe ${st.partner.name}?`);
    this.finaleButtons.push(
      button(this, W / 2 - 220, H - 90, 380, 76, `Accuse ${st.partner.name}`, () => this.endVerdict(true), 0x8c2f39),
      button(this, W / 2 + 220, H - 90, 380, 76, `Trust ${st.partner.name}`, () => this.endVerdict(false), COLORS.teal),
    );
  }

  private endVerdict(accuse: boolean) {
    this.finaleButtons.forEach((b) => b.destroy());
    this.run.endVerdict(accuse);
    this.refreshAp();
    this.finish();
  }

  private endFight(style: ConflictStyle) {
    this.finaleButtons.forEach((b) => b.destroy());
    this.run.endFight(style);
    this.refreshAp();
    this.finish();
  }

  private finish() {
    const st = session.state!;
    const { news, week } = this.run.finish();
    saveNow();
    this.drawBars();
    this.moveButtons.forEach((b) => b.setVisible(false));
    this.log(`${this.def.endLine}\nTheir love: ${Math.round(st.meters.loveThem)} · Your spirit: ${Math.round(st.meters.spirit)} · $${st.player.money.toLocaleString()}`);
    this.counterText.setText([this.run.fightOutcome, ...news, ...week].filter(Boolean).join('\n'));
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
