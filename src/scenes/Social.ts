import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace, loadBody, DISPLAY } from '../ui/kit';
import { PASTEL, DS } from '../ui/theme';
import { showGuide, seenTips, guideOpen, SCENE_TIPS, MOVE_HINTS } from '../ui/tutorial';
import { makeWheel, styleName, THEMES } from '../ui/wheel';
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
import { voice } from '../core/voice/player';
import { clipFor } from '../core/voice/clips';
import { parseVoiceId, variantFor } from '../core/voice/id';
import { mountVoiceToggle } from '../core/voice/toggle';
import { mountDebugPanel } from '../ui/debugPanel';
import { audio } from '../core/audio/manager';
import { tagSfx } from '../core/audio/tags';
import { consensusSucceeded, DAY_PAPER, returnTile, walkAway } from '../core/fightSmoke';
import { mountFightPocket, type FightPocket } from './fightPocket';

/** Keyboard shortcuts for the move buttons, in order. */


/** One social scene (dinner, coffee ceremony, Merkato…): draws a SceneRun and takes taps. */
export class Social extends Phaser.Scene {
  private def!: SceneDef;
  run!: SceneRun;
  private pending: Move | null = null;
  private logText!: Phaser.GameObjects.Text;
  private counterText!: Phaser.GameObjects.Text;
  private captionText!: Phaser.GameObjects.Text;
  private apText!: Phaser.GameObjects.Text;
  private seatBars = new Map<string, Phaser.GameObjects.Graphics>();
  private seatBelow = new Map<string, number>();
  wheel!: ReturnType<typeof makeWheel>;
  /** Where a move's button is, opening its theme first (used by the tests). */
  revealMove(m: Move) { return this.wheel.reveal(m); }
  backButton: ReturnType<typeof button> | null = null;
  /** The pocket world, only while a big fight is underway. */
  pocket: FightPocket | null = null;
  private busy = false;
  private bailed = false;
  private closed = false;
  private finaleButtons: Phaser.GameObjects.Container[] = [];

  constructor() { super('Social'); }

  get ctx() { return this.run.ctx; }

  async create(data: { sceneId?: SceneId }) {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    this.def = sceneDef(packOf(st), data?.sceneId ?? 'dinner');
    this.cameras.main.fadeIn(300);
    Object.assign(this, { pending: null, busy: false, bailed: false, closed: false, pocket: null, finaleButtons: [], backButton: null, confessionalButtons: [] });
    this.seatBars = new Map();
    this.seatBelow = new Map();
    this.run = new SceneRun(st, this.def);
    void audio.playCue({ place: 'social', country: st.country, archetype: this.def.archetype }, this);
    if (this.def.archetype === 'big-fight' || this.def.archetype === 'confrontation') void audio.sfx('drama_sting', this);
    if (this.def.finale === 'conflict') {
      void audio.playPocket('fight-smoke', this);
      this.pocket = await mountFightPocket(this, {
        run: this.run,
        onAim: (id) => this.aim(id),
        onWalkAway: () => this.leaveUnfinished(),
      });
      if (!this.scene.isActive()) return;
    } else {
      this.drawSetting();
      const actors = this.ctx.actors;
      const spots = actors.length === 4
        ? [[W / 2 - 370, 120], [W / 2 - 130, 60], [W / 2 + 130, 60], [W / 2 + 370, 120]]
        : actors.length === 3 ? [[W / 2 - 340, 120], [W / 2, 60], [W / 2 + 340, 120]] : [[W / 2, 90]];
      for (const [i, a] of actors.entries()) {
        const who = this.run.people.get(a.id)!;
        const key = await loadFace(this, who);
        const bodyKey = await loadBody(this, who);
        if (!this.scene.isActive()) return;
        this.seat(spots[i][0], spots[i][1], a, key, bodyKey, actors.length > 1 && spots[i][1] === 60);
      }
    }

    const dayPaper = !!this.pocket && this.pocket.origin.timeOfDay === 'day';
    if (this.pocket) {
      this.add.graphics().fillStyle(dayPaper ? DAY_PAPER : 0x10303a, 0.94).fillRoundedRect(12, 8, 560, 96, 14);
    }
    const dayInk = '#000000';
    text(this, 20, 12, `${this.def.spec.title} · week ${st.week}`, 24, dayPaper ? dayInk : COLORS.cream, { fontFamily: DISPLAY });
    this.apText = text(this, 20, 44, '', 19, dayPaper ? dayInk : '#e8b14a');
    const stage = STAGES[stageFor(st.meters.language)];
    text(this, W - 20, 16, `${stage.name}\n${stage.feel}`, 15, COLORS.sand, { fontStyle: 'italic', align: 'right' }).setOrigin(1, 0); // two lines, never wrapped

    this.logText = text(this, W / 2, 392, '', 19, COLORS.cream, {
      align: 'center', wordWrap: { width: W - 160 }, backgroundColor: '#10303acc', padding: { x: 14, y: 8 },
    }).setOrigin(0.5, 0.5);
    this.counterText = text(this, W / 2, 470, '', 18, '#f2d7a0', { align: 'center', wordWrap: { width: W - 160 }, fontStyle: 'italic' }).setOrigin(0.5, 0.5);
    // Subtitle for a recorded line, above the log and clear of the wheel (hub y=612, top choice ~509).
    this.captionText = text(this, W / 2, 336, '', 16, '#1d211c', {
      align: 'center', wordWrap: { width: W - 200 },
      fontFamily: '"Alegreya Sans", "Hiragino Sans", "Noto Sans JP", sans-serif',
      backgroundColor: '#f3ead4ee', padding: { x: 10, y: 4 },
    }).setOrigin(0.5).setVisible(false);
    mountVoiceToggle(this, W - 90, 96);
    this.events.once('shutdown', () => voice.stop());

    // The moves, grouped by theme on a wheel; what each does shows beside it.
    const hint = text(this, W / 2 + 330, 612, '', 18, COLORS.sand, { fontStyle: 'italic', wordWrap: { width: 300 } }).setOrigin(0, 0.5);
    text(this, W / 2 - 330, 612, 'Pick a theme, then a move,\nthen the person you mean.', 17, COLORS.sand, { align: 'right' }).setOrigin(1, 0.5);
    this.wheel = makeWheel(this, {
      x: W / 2, y: 612,
      available: ALL_MOVES.filter((m) => !this.def.hidden?.includes(m)),
      locked: (m) => m === 'inside-joke' && !this.ctx.insidePhrases.length ? 'you two don’t have an inside joke yet. Share a laugh first.'
        : m === 'speak' && !this.run.nextWord ? `you don’t know any ${this.run.pack.lang.name} yet. Ask about theirs, and listen.` : null,
      style: () => styleName(styleCounts(session.state!)),
      label: (m) => this.label(m),
      hint: (m) => this.run.cutIn?.hint(m) ?? MOVE_HINTS[m] ?? '',
      onPick: (m) => this.pick(m),
      onHint: (h) => hint.setText(h),
    });
    // Keyboard: numbers pick round the wheel; Escape steps back, or cancels choosing a person.
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (guideOpen(this) || !this.wheel.root.visible) return;
      if (e.key === 'Escape' && this.pending) { this.pending = null; return this.log('Never mind.'); }
      this.wheel.key(e);
    });
    const topic = this.run.topic;
    const fight = topic ? this.run.pack.fights[topic] : null;
    let intro = fight ? `${fight.title}. ${fight.setup(st.partner.name)} The last of your ${this.def.spec.actions} actions decides how it ends.` : this.def.intro;
    if (this.pocket) {
      intro += `\n\nYou are somewhere else: ${this.pocket.arena.place}. Purple air, and no door. Talk it through with the moves below. To leave the argument unfinished, press Walk away, or step on the tile marked Leave.`;
      text(this, 28, 72, 'Talk it through, or press Walk away.', 16, dayPaper ? '#000000' : COLORS.cream);
    }
    if (this.def.id === 'dinner' && !st.flags.rivalTold) {
      st.flags.rivalTold = true;
      intro += `\nFamily politics: ${rivalryReason(st)}`;
    }
    if (this.run.coldOpen.length) intro += `\n❄ Cold war: ${this.run.coldOpen.join(' and ')} won't speak to you. You start an action down. Someone has to go first.`;
    this.log(intro);
    this.refreshAp();
    mountDebugPanel(this);
    this.pocket?.liftHud();
    if (!seenTips('scene')) showGuide(this, SCENE_TIPS, undefined, 'scene');
  }

  private drawSetting() {
    const g = this.add.graphics();
    const p = this.run.pack;
    const label = this.def.props?.label;
    const tag = (y: number, color = '#5a3a22', size = 17) => label && text(this, W / 2, y, label, size, color).setOrigin(0.5);
    const flag = (i: number) => p.colors[i % 3];
    g.fillGradientStyle(PASTEL.dusk, PASTEL.dusk, 0x2b2d42, 0x2b2d42, 1).fillRect(0, 0, W, H); // a soft painted evening
    switch (this.def.setting) {
      case 'dinner':
        g.fillStyle(0x9c6b4e, 1).fillEllipse(W / 2, 240, 600, 150);
        g.fillStyle(PASTEL.cream, 1).fillEllipse(W / 2, 250, 280, 60);
        g.lineStyle(3, 0x1d1712, 1).strokeEllipse(W / 2, 240, 600, 150).strokeEllipse(W / 2, 250, 280, 60); // ink lines, to match the people
        tag(250, '#4a2e1f');
        break;
      case 'coffee': // low on the floor, in front of whoever sits at the back
        g.fillStyle(PASTEL.grass, 1).fillEllipse(W / 2, 266, 640, 120); // fresh grass strewn on the floor
        g.fillStyle(0x2b1a12, 1).fillCircle(W / 2 - 30, 258, 24).fillRect(W / 2 - 34, 224, 8, 18); // the pot
        g.fillStyle(0x7a3b22, 1).fillCircle(W / 2 - 30, 252, 20);
        for (let i = 0; i < 6; i++) g.fillStyle(0xf3e6cf, 1).fillCircle(W / 2 + 30 + i * 20, 270, 7); // little cups
        g.fillStyle(0xcfcfcf, 0.35).fillEllipse(W / 2 - 150, 200, 30, 80); // incense smoke
        tag(300, '#1f2c56', 16);
        break;
      case 'tea': // tatami, a low table, a single scroll
        g.fillStyle(PASTEL.straw, 1).fillRect(0, 230, W, H - 230);
        for (let i = 0; i < 8; i++) g.lineStyle(2, 0xd8c49a, 1).strokeRect(i * 160, 230, 160, 120);
        g.fillStyle(0xeee6d0, 1).fillRect(W / 2 + 160, 40, 70, 150); // the hanging scroll, beside whoever kneels at the back
        g.fillStyle(0x2b2b2b, 1).fillRect(W / 2 + 191, 70, 8, 90);
        g.fillStyle(0x3a2a1c, 1).fillCircle(W / 2 + 160, 250, 22); // the kettle
        g.fillStyle(0x6f8f4f, 1).fillCircle(W / 2 - 160, 250, 14); // a bowl of matcha
        tag(290, '#3a2a1c', 16);
        break;
      case 'market': {
        for (let i = 0; i < 6; i++) g.fillStyle([PASTEL.petal, PASTEL.gold, PASTEL.mint, PASTEL.rose, PASTEL.cloud, PASTEL.grass][i], 1).fillTriangle(60 + i * 200, 250, 160 + i * 200, 210, 260 + i * 200, 250);
        for (let i = 0; i < 6; i++) g.fillStyle(0x9c6b4e, 1).fillRect(70 + i * 200, 250, 180, 18);
        tag(238, '#1f2c56', 20);
        break;
      }
      case 'shimagle':
        g.fillStyle(PASTEL.evening, 1).fillRect(0, 230, W, 360); // the sitting room
        g.fillStyle(PASTEL.rose, 0.6).fillRect(0, 222, W, 8);
        tag(244, '#e8dcc0', 16);
        break;
      case 'wedding':
        g.fillStyle(DS.plum, 1).fillRect(0, 230, W, 360); // the hall's floor
        for (let i = 0; i < 14; i++) g.fillStyle(flag(i), 1).fillTriangle(i * 95, 0, i * 95 + 95, 0, i * 95 + 47, 34); // bunting
        g.fillStyle(0xe8b14a, 0.25).fillEllipse(W / 2, 236, 900, 40);
        tag(244, '#f3ead4', 16);
        break;
      case 'shrine': // a torii gate and gravel
        g.fillGradientStyle(PASTEL.cloud, PASTEL.cloud, PASTEL.sky, PASTEL.sky, 1).fillRect(0, 0, W, 240);
        g.fillStyle(PASTEL.mist, 1).fillRect(0, 240, W, 350);
        g.fillStyle(0xc0392b, 1).fillRect(W / 2 - 150, 90, 20, 160).fillRect(W / 2 + 130, 90, 20, 160).fillRect(W / 2 - 190, 84, 380, 18).fillRect(W / 2 - 160, 120, 320, 12);
        tag(266, '#3a2a1c', 16);
        break;
      case 'altar': // an ofrenda / a family altar: candles, flowers, photos
        g.fillStyle(0x1d1420, 1).fillRect(0, 0, W, H);
        for (let t = 0; t < 3; t++) g.fillStyle(0x5a2a5a - t * 0x080008, 1).fillRect(W / 2 - 260 + t * 40, 150 + t * 40, 520 - t * 80, 40);
        for (let i = 0; i < 18; i++) g.fillStyle(this.def.props?.colors?.[i % 2] ?? PASTEL.gold, 1).fillCircle(W / 2 - 250 + i * 29, 246, 8); // flowers
        for (let i = 0; i < 7; i++) g.fillStyle(0xf3e6cf, 1).fillRect(W / 2 - 180 + i * 60, 120, 8, 26).fillStyle(0xe8b14a, 0.9).fillCircle(W / 2 - 176 + i * 60, 114, 6); // candles
        tag(282, '#f3ead4', 16);
        break;
      case 'street': // a procession or a fiesta: lights strung across the street
        g.fillGradientStyle(PASTEL.night, PASTEL.night, PASTEL.evening, PASTEL.evening, 1).fillRect(0, 0, W, 250);
        g.fillStyle(PASTEL.dusk, 1).fillRect(0, 250, W, 340);
        for (let i = 0; i < 30; i++) g.fillStyle(flag(i), 1).fillCircle(20 + i * 42, 40 + Math.sin(i / 2) * 16, 6); // string lights
        tag(266, '#f3ead4', 16);
        break;
      case 'courtyard': // a family courtyard: tiles, a fountain or a tree, plastic chairs
        g.fillStyle(PASTEL.linen, 1).fillRect(0, 230, W, 360);
        for (let i = 0; i < 16; i++) g.lineStyle(1, 0xe3cfa0, 1).strokeRect(i * 80, 230, 80, 80);
        g.fillStyle(PASTEL.sage, 1).fillCircle(140, 200, 60).fillCircle(W - 140, 200, 60);
        g.fillStyle(PASTEL.grass, 1).fillCircle(120, 180, 34).fillCircle(W - 160, 176, 34);
        tag(244, '#5a3a22', 16);
        break;
      case 'bonfire':
        g.fillGradientStyle(PASTEL.night, PASTEL.night, PASTEL.evening, PASTEL.evening, 1).fillRect(0, 0, W, 240); // dusk
        g.fillStyle(0x2b2d42, 1).fillRect(0, 240, W, 350);
        g.fillStyle(0xe8b14a, 0.9).fillTriangle(W / 2 - 70, 250, W / 2 + 70, 250, W / 2, 120);
        g.fillStyle(0xe5484d, 0.8).fillTriangle(W / 2 - 40, 250, W / 2 + 40, 250, W / 2, 160);
        if (this.def.props?.colors?.[0] !== undefined) {
          g.fillStyle(this.def.props.colors[0], 1);
          for (let i = 0; i < 9; i++) g.fillCircle(90 + i * 135, 236, 7); // flowers along the ground line
        } else {
          g.fillStyle(0xf3e6cf, 1).fillRect(W / 2 - 3, 96, 6, 34).fillRect(W / 2 - 14, 104, 28, 6); // the cross on top of the demera
          for (let i = 0; i < 9; i++) g.fillStyle(0xfcdd09, 1).fillCircle(90 + i * 135, 236, 7); // meskel daisies along the ground line
        }
        tag(266, '#f3ead4', 16);
        break;
      case 'river':
        g.fillGradientStyle(PASTEL.cloud, PASTEL.cloud, PASTEL.pink, PASTEL.pink, 1).fillRect(0, 0, W, 240); // dawn
        g.fillStyle(PASTEL.seafoam, 1).fillRect(0, 230, W, 360);
        for (let i = 0; i < 12; i++) g.fillStyle(0xf3e6cf, 0.5).fillEllipse(60 + i * 110, 300 + (i % 3) * 30, 70, 10);
        for (let i = 0; i < 6; i++) g.fillStyle(flag(i), 1).fillRect(100 + i * 200, 150, 40, 60); // processional umbrellas / banners
        tag(272, '#f3ead4', 16);
        break;
      case 'feast':
        g.fillStyle(DS.plum, 1).fillRect(0, 230, W, 360);
        g.fillStyle(0x9c6b4e, 1).fillEllipse(W / 2, 240, 700, 160);
        g.fillStyle(PASTEL.cream, 1).fillEllipse(W / 2, 250, 360, 70);
        g.lineStyle(3, 0x1d1712, 1).strokeEllipse(W / 2, 240, 700, 160).strokeEllipse(W / 2, 250, 360, 70); // ink lines, to match the people
        tag(250, '#4a2e1f');
        break;
      case 'fight':
        g.fillStyle(0x141c38, 1).fillRect(0, 0, W, H); // late at night
        g.fillStyle(PASTEL.evening, 1).fillRect(80, 120, 180, 120); // a window
        g.fillStyle(PASTEL.wheat, 0.95).fillCircle(200, 160, 16); // the moon over the city
        break;
    }
  }

  /** A person: round portrait on a body. The back row stands behind the table, so only shows to the waist. */
  private seat(x: number, y: number, a: Actor, key: string, bodyKey: string, back = false) {
    const c = this.add.container(x, y);
    const body = this.add.image(0, 23, bodyKey).setOrigin(0.5, 0).setDisplaySize(110, 150);
    if (back) body.setCrop(0, 0, 120, 96);
    const below = back ? 114 : 168; // where the name goes: under the waist, or under the feet
    this.seatBelow.set(a.id, below);
    const ring = this.add.circle(0, 0, 48, a.id === 'partner' ? COLORS.clay : COLORS.teal);
    const face = this.add.image(0, 0, key).setDisplaySize(84, 100);
    const mask = this.make.graphics({}).fillCircle(x, y, 44);
    face.setMask(mask.createGeometryMask());
    const p = this.run.pack;
    const role: Record<string, string> = { partner: 'your partner', ...p.roles, vendor: 'vendor', stranger: 'a stranger', advocate: p.advocate.label };
    const name = text(this, 0, below, `${a.name} · ${role[a.id] ?? a.role}`, 16, COLORS.cream, { align: 'center' }).setOrigin(0.5, 0);
    const bar = this.add.graphics();
    c.add([body, ring, face, name, bar]);
    this.seatBars.set(a.id, bar);
    c.setSize(150, 260).setInteractive({ hitArea: new Phaser.Geom.Rectangle(0, 80, 150, 260), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
    c.on('pointerup', () => this.aim(a.id));
    this.drawBar(a.id);
  }
  private standingOf(id: string) { return this.run.standingOf(id); }

  private drawBar(id: string) {
    const bar = this.seatBars.get(id);
    if (!bar) return;
    const by = (this.seatBelow.get(id) ?? 168) + 24;
    bar.clear().fillStyle(0x000000, 0.4).fillRoundedRect(-50, by, 100, 8, 4);
    bar.fillStyle(id === 'partner' ? COLORS.clay : COLORS.gold, 1).fillRoundedRect(-50, by, Math.max(4, this.standingOf(id)), 8, 4);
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
    // remember the tone, for the play style on the wheel's hub
    const theme = THEMES.find((t) => t.moves.includes(m));
    if (theme) { const st = session.state!; st.flags[`tone.${theme.id}`] = Number(st.flags[`tone.${theme.id}`] ?? 0) + 1; }

    const r = this.run.play(m, target);
    this.log(r.text);
    void audio.sfx(!r.ok || r.outcome !== 'land' ? 'move_fail' : 'move_success', this);
    // "Turns out:" is the hidden blunder coming into the open (see sceneRun).
    if (r.ok && r.text.includes('Turns out:')) void audio.sfx('drama_sting', this);
    if (!r.ok) return;
    this.drawBars();
    this.counterText.setText('');
    this.captionText.setText('').setVisible(false);
    voice.stop();
    this.refreshAp();
    saveNow();

    // The counter-action, after a beat.
    this.busy = true;
    this.time.delayedCall(900, () => {
      const c = this.run.counter();
      this.drawBars();
      this.counterText.setText(c.challenge ? `${c.say}\n▶ ${c.challenge.text}  Your next move is your answer.` : c.say);
      this.playVoice(c.voiceId);
      saveNow();
      this.busy = false;
      this.pocket?.syncTension();
      if (this.bailed || this.closed) return;
      if (this.def.finale === 'conflict' && this.run.finaleDue) this.time.delayedCall(1200, () => this.showConflictFinale());
      else if (this.def.finale === 'verdict' && this.run.finaleDue) this.time.delayedCall(1200, () => this.showVerdict());
      else if (this.run.over) this.time.delayedCall(1400, () => this.finish());
    });
  }

  /** The last action of a big fight: choose how it ends (Romano's four styles). */
  private showConflictFinale() {
    if (this.bailed || this.closed) return;
    this.pocket?.lockExits();
    this.wheel.setVisible(false);
    this.run.challenge = null;
    this.counterText.setText('');
    const v = this.run.vulnerability;
    this.log(`Last action. How does this end?${v ? `  (${v} honest moment${v > 1 ? 's' : ''} landed tonight.)` : '  (Nothing honest has landed tonight. Working it out will be hard.)'}`);
    const styles = Object.keys(CONFLICT_STYLES) as ConflictStyle[];
    const bw = 300, gap = 10, left = (W - (bw * 4 + gap * 3)) / 2;
    styles.forEach((style, i) => {
      const x = left + bw / 2 + i * (bw + gap);
      const b = button(this, x, H - 92, bw, 70, CONFLICT_STYLES[style].label, () => this.endFight(style), [COLORS.clay, COLORS.teal, COLORS.plum, 0x3d6b35][i]);
      const blurb = text(this, x, H - 44, CONFLICT_STYLES[style].blurb, 14, COLORS.sand, { align: 'center', wordWrap: { width: bw - 10 } }).setOrigin(0.5, 0);
      this.finaleButtons.push(b, this.add.container(0, 0, [blurb]));
    });
    this.pocket?.liftHud();
    saveNow();
  }

  /** The confrontation's last action: accuse them, or trust them. */
  private showVerdict() {
    const st = session.state!;
    this.wheel.setVisible(false);
    this.run.challenge = null;
    this.counterText.setText('');
    this.log(`Last action. Suspicion: ${Math.round(st.meters.suspicion)}. Do you believe ${st.partner.name}?`);
    this.finaleButtons.push(
      button(this, W / 2 - 220, H - 90, 380, 76, `Accuse ${st.partner.name}`, () => this.endVerdict(true), COLORS.rust),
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
    const mania = consensusSucceeded(this.run.lastFight);
    if (this.pocket) this.pocket.exit({ reason: 'resolve', mania, done: () => this.finish() });
    else this.finish();
  }

  /** Leave the argument unfinished. No gold flash, a small hit to love and spirit. */
  private leaveUnfinished() {
    if (this.bailed || this.closed || this.pocket?.lockedExits) return;
    this.bailed = true;
    const st = session.state!;
    const topic = this.run.topic;
    const title = topic ? this.run.pack.fights[topic].title : 'A fight';
    this.run.fightOutcome = walkAway(st, title);
    this.run.ctx.ap = 0;
    this.wheel?.setVisible(false);
    const go = () => this.finish();
    if (this.pocket) this.pocket.exit({ reason: 'walk-away', mania: false, done: go });
    else go();
  }

  private finish() {
    if (this.closed) return;
    this.closed = true;
    const st = session.state!;
    const { news, week } = this.run.finish();
    saveNow();
    this.drawBars();
    this.wheel.setVisible(false);
    this.log(`${this.def.endLine}\nTheir love: ${Math.round(st.meters.loveThem)} · Your spirit: ${Math.round(st.meters.spirit)} · $${st.player.money.toLocaleString()}`);
    this.counterText.setText([this.run.fightOutcome, ...news, ...week].filter(Boolean).join('\n'));
    const back = () => {
      this.backButton = tagSfx(button(this, W / 2, 490, 320, 60, 'Back to the compound', () => {
        st.pos.tile = returnTile(st);
        saveNow();
        this.scene.start('Explore');
      }, COLORS.plum), 'ui_back');
      this.pocket?.liftHud();
    };
    const choices = this.run.confessionalChoices();
    if (!choices.length) return back();
    this.time.delayedCall(1800, () => this.confessionalBooth(choices, back));
  }

  /** The talking head: alone with the camera, after a big night. */
  confessionalButtons: ReturnType<typeof button>[] = [];
  private confessionalBooth(choices: ReturnType<SceneRun['confessionalChoices']>, back: () => void) {
    const st = session.state!;
    void audio.sfx('rec_confessional', this);
    void audio.playCue({ place: 'confessional' }, this);
    const layer = this.add.container(0, 0).setDepth(400);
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
        void audio.resumeBed(this);
        saveNow();
        layer.destroy();
        this.counterText.setText(`On camera: "${line}"\nIt airs in a few weeks. ${st.partner.name} will see it.`);
        back();
      }, [COLORS.teal, COLORS.plum, COLORS.clay][i]);
      const hint = text(this, x, 372, c.line, 15, COLORS.sand, { align: 'center', wordWrap: { width: bw - 10 }, fontStyle: 'italic' }).setOrigin(0.5, 0);
      layer.add([b, hint]);
      return b;
    });
  }

  private refreshAp() {
    this.wheel?.refresh();
    const used = this.ctx.apPerRound - this.ctx.ap;
    this.apText.setText(`Action ${Math.min(used + 1, this.ctx.apPerRound)} of ${this.ctx.apPerRound} · ${'●'.repeat(this.ctx.ap)}${'○'.repeat(used)}`);
  }

  private playVoice(id: string | null) {
    const clip = id ? clipFor(id) : undefined;
    this.captionText?.setText(clip?.spokenText ?? '').setVisible(!!clip?.spokenText);
    if (!id) { voice.stop(); return; }
    const parsed = parseVoiceId(id);
    const st = session.state;
    if (!parsed || !st) { voice.stop(); return; }
    const who: Parameters<typeof variantFor>[1] = { partner: st.partner.gender, player: st.player.gender };
    for (const [role, person] of this.run.people) {
      if (person.gender === 'm' || person.gender === 'f') {
        if (role === 'partner' || role === 'stranger' || role === 'vendor' || role === 'mother' || role === 'brother' || role === 'elder' || role === 'advocate') {
          who[role] = person.gender;
        }
      }
    }
    const variant = variantFor(parsed.speaker, who);
    if (!variant) { voice.stop(); return; }
    void voice.play({ country: parsed.country, id, variant });
  }

  private log(s: string) { this.logText.setText(s); }

  /** A move's button label, in this country's words ("Try Amharic", "Try Spanish"…). */
  private label(m: Move) { return m === 'speak' ? this.run.pack.lang.move : MOVE_LABELS[m]; }
}

/** How often the player has reached for each tone, kept in the save's flags. */
export function styleCounts(st: { flags: Record<string, boolean | number | string> }): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(st.flags)) if (k.startsWith('tone.')) out[k.slice(5)] = Number(v);
  return out;
}
