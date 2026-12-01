import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace } from '../ui/kit';
import { MOVE_LABELS, type Move, type Actor } from '../core/social';
import { session, saveNow } from '../game';
import type { SceneDef, SceneId } from '../data/scenes';
import { packOf } from '../data/packs';
import { sceneDef } from '../data/pack';
import { CONFLICT_STYLES, type ConflictStyle } from '../core/conflict';
import { stageFor, canPreview, STAGES } from '../core/competence';
import { SceneRun, ALL_MOVES, NO_TARGET } from '../core/sceneRun';
import { rivalryReason } from '../core/family';
import type { ConfessionKind } from '../core/confessional';

/** Keyboard shortcuts for the move buttons, in order. */
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'q', 'w', 'e'];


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
  moveIds: Move[] = [];
  backButton: ReturnType<typeof button> | null = null;
  private busy = false;
  private finaleButtons: Phaser.GameObjects.Container[] = [];

  constructor() { super('Social'); }

  get ctx() { return this.run.ctx; }

  async create(data: { sceneId?: SceneId }) {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    this.def = sceneDef(packOf(st), data?.sceneId ?? 'dinner');
    this.cameras.main.fadeIn(300);
    Object.assign(this, { pending: null, moveButtons: [], moveIds: [], busy: false, finaleButtons: [], backButton: null, confessionalButtons: [] });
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

    this.logText = text(this, W / 2, 316, '', 19, COLORS.cream, {
      align: 'center', wordWrap: { width: W - 160 }, backgroundColor: '#00000055', padding: { x: 14, y: 8 },
    }).setOrigin(0.5, 0.5);
    this.counterText = text(this, W / 2, 392, '', 18, '#f2d7a0', { align: 'center', wordWrap: { width: W - 160 }, fontStyle: 'italic' }).setOrigin(0.5, 0.5);

    const moves = ALL_MOVES.filter((m) => !this.def.hidden?.includes(m));
    const perRow = 7, bw = 170, bh = 62, gap = 10, left = (W - (bw * perRow + gap * (perRow - 1))) / 2;
    moves.forEach((m, i) => {
      const bx = left + bw / 2 + (i % perRow) * (bw + gap);
      const by = H - 2 * (bh + gap) + bh / 2 + Math.floor(i / perRow) * (bh + gap) - 4;
      const b = button(this, bx, by, bw, bh, this.label(m), () => this.pick(m), i % 2 ? COLORS.teal : COLORS.clay);
      b.add(text(this, -bw / 2 + 8, -bh / 2 + 4, KEYS[i].toUpperCase(), 13, '#f3e6cf99', { fontStyle: '700' }));
      this.moveButtons.push(b);
      this.moveIds.push(m);
    });
    // Keyboard: a key per move; Escape cancels picking a target.
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.pending) { this.pending = null; return this.log('Never mind.'); }
      const i = KEYS.indexOf(e.key.toLowerCase());
      if (i >= 0 && i < this.moveIds.length && this.moveButtons[i]?.visible) this.pick(this.moveIds[i]);
    });
    const topic = this.run.topic;
    const fight = topic ? this.run.pack.fights[topic] : null;
    let intro = fight ? `${fight.title}. ${fight.setup(st.partner.name)} The last of your ${this.def.spec.actions} actions decides how it ends.` : this.def.intro;
    if (this.def.id === 'dinner' && !st.flags.rivalTold) {
      st.flags.rivalTold = true;
      intro += `\nFamily politics: ${rivalryReason(st)}`;
    }
    if (this.run.coldOpen.length) intro += `\n❄ Cold war: ${this.run.coldOpen.join(' and ')} won't speak to you. You start an action down. Someone has to go first.`;
    this.log(intro);
    this.refreshAp();
  }

  private drawSetting() {
    const g = this.add.graphics();
    const p = this.run.pack;
    const label = this.def.props?.label;
    const tag = (y: number, color = '#5a3a22', size = 17) => label && text(this, W / 2, y, label, size, color).setOrigin(0.5);
    const flag = (i: number) => p.colors[i % 3];
    g.fillGradientStyle(0x3b2a20, 0x3b2a20, 0x24190f, 0x24190f, 1).fillRect(0, 0, W, H);
    switch (this.def.setting) {
      case 'dinner':
        g.fillStyle(0x6b4a2f, 1).fillEllipse(W / 2, 195, 600, 150);
        g.fillStyle(0xd9c3a0, 1).fillEllipse(W / 2, 190, 280, 60);
        tag(190);
        break;
      case 'coffee':
        g.fillStyle(0x5f7f3a, 1).fillEllipse(W / 2, 210, 640, 140); // fresh grass strewn on the floor
        g.fillStyle(0x2b1a12, 1).fillCircle(W / 2 - 30, 196, 26).fillRect(W / 2 - 34, 160, 8, 18); // the pot
        g.fillStyle(0x7a3b22, 1).fillCircle(W / 2 - 30, 190, 22);
        for (let i = 0; i < 6; i++) g.fillStyle(0xf3e6cf, 1).fillCircle(W / 2 + 30 + i * 20, 214, 7); // little cups
        g.fillStyle(0xcfcfcf, 0.35).fillEllipse(W / 2 - 120, 150, 30, 80); // incense smoke
        tag(180, '#e8dcc0', 16);
        break;
      case 'tea': // tatami, a low table, a single scroll
        g.fillStyle(0xcdbf8a, 1).fillRect(0, 230, W, H - 230);
        for (let i = 0; i < 8; i++) g.lineStyle(2, 0x9c8f5e, 1).strokeRect(i * 160, 230, 160, 120);
        g.fillStyle(0xeee6d0, 1).fillRect(W / 2 - 40, 40, 80, 150); // the hanging scroll
        g.fillStyle(0x2b2b2b, 1).fillRect(W / 2 - 4, 70, 8, 90);
        g.fillStyle(0x3a2a1c, 1).fillCircle(W / 2 + 160, 250, 22); // the kettle
        g.fillStyle(0x6f8f4f, 1).fillCircle(W / 2 - 160, 250, 14); // a bowl of matcha
        tag(214, '#3a2a1c', 16);
        break;
      case 'market': {
        for (let i = 0; i < 6; i++) g.fillStyle([0xc8553d, 0xf2a541, 0x2e6f74, 0x8c2f39, 0x5b4b8a, 0x3d6b35][i], 1).fillTriangle(60 + i * 200, 250, 160 + i * 200, 210, 260 + i * 200, 250);
        for (let i = 0; i < 6; i++) g.fillStyle(0x5a3a22, 1).fillRect(70 + i * 200, 250, 180, 18);
        tag(238, '#f3e6cf', 20);
        break;
      }
      case 'shimagle':
        g.fillStyle(0x4a3226, 1).fillRect(0, 230, W, 360); // the sitting room
        g.fillStyle(0x6b2a1a, 0.5).fillRect(0, 222, W, 8);
        tag(244, '#e8dcc0', 16);
        break;
      case 'wedding':
        g.fillStyle(0x5a3d2b, 1).fillRect(0, 230, W, 360); // the hall's wooden floor
        for (let i = 0; i < 14; i++) g.fillStyle(flag(i), 1).fillTriangle(i * 95, 0, i * 95 + 95, 0, i * 95 + 47, 34); // bunting
        g.fillStyle(0xf2a541, 0.25).fillEllipse(W / 2, 236, 900, 40);
        tag(244, '#f3e6cf', 16);
        break;
      case 'shrine': // a torii gate and gravel
        g.fillStyle(0x24324a, 1).fillRect(0, 0, W, 240);
        g.fillStyle(0xbdb5a6, 1).fillRect(0, 240, W, 350);
        g.fillStyle(0xc0392b, 1).fillRect(W / 2 - 150, 90, 20, 160).fillRect(W / 2 + 130, 90, 20, 160).fillRect(W / 2 - 190, 84, 380, 18).fillRect(W / 2 - 160, 120, 320, 12);
        tag(266, '#3a2a1c', 16);
        break;
      case 'altar': // an ofrenda / a family altar: candles, flowers, photos
        g.fillStyle(0x1d1420, 1).fillRect(0, 0, W, H);
        for (let t = 0; t < 3; t++) g.fillStyle(0x5a2a5a - t * 0x080008, 1).fillRect(W / 2 - 260 + t * 40, 150 + t * 40, 520 - t * 80, 40);
        for (let i = 0; i < 18; i++) g.fillStyle(this.def.props?.colors?.[i % 2] ?? 0xf2a541, 1).fillCircle(W / 2 - 250 + i * 29, 246, 8); // flowers
        for (let i = 0; i < 7; i++) g.fillStyle(0xf3e6cf, 1).fillRect(W / 2 - 180 + i * 60, 120, 8, 26).fillStyle(0xf2a541, 0.9).fillCircle(W / 2 - 176 + i * 60, 114, 6); // candles
        tag(282, '#f3e6cf', 16);
        break;
      case 'street': // a procession or a fiesta: lights strung across the street
        g.fillStyle(0x161a2a, 1).fillRect(0, 0, W, 250);
        g.fillStyle(0x4a4038, 1).fillRect(0, 250, W, 340);
        for (let i = 0; i < 30; i++) g.fillStyle(flag(i), 1).fillCircle(20 + i * 42, 40 + Math.sin(i / 2) * 16, 6); // string lights
        tag(266, '#f3e6cf', 16);
        break;
      case 'courtyard': // a family courtyard: tiles, a fountain or a tree, plastic chairs
        g.fillStyle(0xd8c49a, 1).fillRect(0, 230, W, 360);
        for (let i = 0; i < 16; i++) g.lineStyle(1, 0xb39a6b, 1).strokeRect(i * 80, 230, 80, 80);
        g.fillStyle(0x3d6b35, 1).fillCircle(140, 200, 60).fillCircle(W - 140, 200, 60);
        tag(244, '#5a3a22', 16);
        break;
      case 'bonfire':
        g.fillStyle(0x141a2e, 1).fillRect(0, 0, W, 240); // dusk
        g.fillStyle(0x3a2a1c, 1).fillRect(0, 240, W, 350);
        g.fillStyle(0xf2a541, 0.9).fillTriangle(W / 2 - 70, 250, W / 2 + 70, 250, W / 2, 120);
        g.fillStyle(0xe5484d, 0.8).fillTriangle(W / 2 - 40, 250, W / 2 + 40, 250, W / 2, 160);
        if (this.def.props?.colors?.[0] !== undefined) {
          g.fillStyle(this.def.props.colors[0], 1);
          for (let i = 0; i < 9; i++) g.fillCircle(90 + i * 135, 236, 7); // flowers along the ground line
        } else {
          g.fillStyle(0xf3e6cf, 1).fillRect(W / 2 - 3, 96, 6, 34).fillRect(W / 2 - 14, 104, 28, 6); // the cross on top of the demera
          for (let i = 0; i < 9; i++) g.fillStyle(0xfcdd09, 1).fillCircle(90 + i * 135, 236, 7); // meskel daisies along the ground line
        }
        tag(266, '#f3e6cf', 16);
        break;
      case 'river':
        g.fillStyle(0xbfd8e8, 1).fillRect(0, 0, W, 240); // dawn
        g.fillStyle(0x2e6f74, 1).fillRect(0, 230, W, 360);
        for (let i = 0; i < 12; i++) g.fillStyle(0xf3e6cf, 0.5).fillEllipse(60 + i * 110, 300 + (i % 3) * 30, 70, 10);
        for (let i = 0; i < 6; i++) g.fillStyle(flag(i), 1).fillRect(100 + i * 200, 150, 40, 60); // processional umbrellas / banners
        tag(272, '#f3e6cf', 16);
        break;
      case 'feast':
        g.fillStyle(0x5a3d2b, 1).fillRect(0, 230, W, 360);
        g.fillStyle(0x6b4a2f, 1).fillEllipse(W / 2, 195, 700, 160);
        g.fillStyle(0xd9c3a0, 1).fillEllipse(W / 2, 190, 360, 70);
        tag(190);
        break;
      case 'fight':
        g.fillStyle(0x10141f, 1).fillRect(0, 0, W, H); // late at night
        g.fillStyle(0x2d3e50, 1).fillRect(80, 120, 180, 120); // a window
        g.fillStyle(0xf3e6cf, 0.9).fillCircle(200, 160, 16); // the moon over the city
        break;
    }
  }

  private seat(x: number, y: number, a: Actor, key: string) {
    const c = this.add.container(x, y);
    const ring = this.add.circle(0, 0, 48, a.id === 'partner' ? COLORS.clay : COLORS.teal);
    const face = this.add.image(0, 0, key).setDisplaySize(84, 100);
    const mask = this.make.graphics({}).fillCircle(x, y, 44);
    face.setMask(mask.createGeometryMask());
    const p = this.run.pack;
    const role: Record<string, string> = { partner: 'your partner', ...p.roles, vendor: 'vendor', stranger: 'a stranger', advocate: p.advocate.label };
    const name = text(this, 0, 54, `${a.name} · ${role[a.id] ?? a.role}`, 16, COLORS.cream, { align: 'center' }).setOrigin(0.5, 0);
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
    const w = this.run.nextWord;
    const hint = m === 'joke' && canPreview(stageFor(st.meters.language))
      ? `  (It'll be about ${t}${this.ctx.taboos.includes(t) ? ', which is risky here' : ''}.)`
      : m === 'speak' && w ? (canPreview(stageFor(st.meters.language)) ? `  (You'll try ${w.am}, ${w.roman}: "${w.means}.")` : `  (Something comes to mind: ${w.am}…)`) : '';
    if (m === 'speak' && !w) return this.log(`You don't know any ${this.run.pack.lang.name} yet. Ask about theirs, and listen.`);
    this.log(`${this.label(m)}: who at? Click someone.${hint}`);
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
    const back = () => (this.backButton = button(this, W / 2, 490, 320, 60, 'Back to the compound', () => {
      st.pos.tile = [5, 8];
      saveNow();
      this.scene.start('Explore');
    }, 0x5b4b8a));
    const choices = this.run.confessionalChoices();
    if (!choices.length) return back();
    this.time.delayedCall(1800, () => this.confessionalBooth(choices, back));
  }

  /** The talking head: alone with the camera, after a big night. */
  confessionalButtons: ReturnType<typeof button>[] = [];
  private confessionalBooth(choices: ReturnType<SceneRun['confessionalChoices']>, back: () => void) {
    const st = session.state!;
    const layer = this.add.container(0, 0).setDepth(40);
    const shade = this.add.rectangle(0, 0, W, H, 0x000000, 0.82).setOrigin(0).setInteractive();
    const rec = text(this, 40, 30, '● REC  CONFESSIONAL', 22, '#e5484d', { fontStyle: '800' });
    const about = text(this, W / 2, 110, `About tonight: ${this.run.moment!.text}`, 22, COLORS.cream, { align: 'center', wordWrap: { width: W - 200 } }).setOrigin(0.5, 0);
    const ask = text(this, W / 2, 190, 'The producer leans in. "So. How do you feel about what happened?"', 20, COLORS.sand, { fontStyle: 'italic', align: 'center', wordWrap: { width: W - 200 } }).setOrigin(0.5, 0);
    layer.add([shade, rec, about, ask]);
    const bw = 380, gap = 18, left = (W - (bw * 3 + gap * 2)) / 2;
    this.confessionalButtons = choices.map((c, i) => {
      const x = left + bw / 2 + i * (bw + gap);
      const b = button(this, x, 330, bw, 70, c.label, () => {
        const line = this.run.confess(c.kind as ConfessionKind);
        saveNow();
        layer.destroy();
        this.counterText.setText(`On camera: "${line}"\nIt airs in a few weeks. ${st.partner.name} will see it.`);
        back();
      }, [COLORS.teal, 0x5b4b8a, COLORS.clay][i]);
      const hint = text(this, x, 372, c.line, 15, COLORS.sand, { align: 'center', wordWrap: { width: bw - 10 }, fontStyle: 'italic' }).setOrigin(0.5, 0);
      layer.add([b, hint]);
      return b;
    });
  }

  private refreshAp() {
    const used = this.ctx.apPerRound - this.ctx.ap;
    this.apText.setText(`Action ${Math.min(used + 1, this.ctx.apPerRound)} of ${this.ctx.apPerRound} · ${'●'.repeat(this.ctx.ap)}${'○'.repeat(used)}`);
  }

  private log(s: string) { this.logText.setText(s); }

  /** A move's button label, in this country's words ("Try Amharic", "Try Spanish"…). */
  private label(m: Move) { return m === 'speak' ? this.run.pack.lang.move : MOVE_LABELS[m]; }
}
