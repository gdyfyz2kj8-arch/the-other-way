import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace, loadBody, DISPLAY, plateText, paperPanel, type InkPlate, type Tone, INK, DUSK_INK } from '../ui/kit';
import { toneFor } from '../ui/ink';
import { PASTEL, DS } from '../ui/theme';
import { showGuide, seenTips, guideOpen, sceneTips, MOVE_HINTS } from '../ui/tutorial';
import { makeWheel, styleName, THEMES } from '../ui/wheel';
import { MOVE_LABELS, type Move, type Actor } from '../core/social';
import { session, saveNow } from '../game';
import type { SceneDef, SceneId } from '../data/scenes';
import { packOf } from '../data/packs';
import { sceneDef } from '../data/pack';
import { CONFLICT_STYLES, type ConflictStyle } from '../core/conflict';
import { stageFor, canPreview, STAGES } from '../core/competence';
import { SceneRun, ALL_MOVES } from '../core/sceneRun';
import { rivalryReason } from '../core/family';
import type { ConfessionKind } from '../core/confessional';
import { voice } from '../core/voice/player';
import { clipFor } from '../core/voice/clips';
import { parseVoiceId, variantFor } from '../core/voice/id';
import { mountVoiceToggle } from '../core/voice/toggle';
import { mountDebugPanel } from '../ui/debugPanel';
import { placeBubble, seatSpots, standingPhrase, takeGloss, type Rect } from '../ui/layout';
import { mountSaveButton } from '../ui/saveButton';
import type { CounterResult } from '../core/sceneRun';
import { isScreen, placementsIn } from '../data/gallery';
import { hangRoom, type HungPiece } from '../ui/wallArt';
import { audio } from '../core/audio/manager';
import { tagSfx } from '../core/audio/tags';
import { consensusSucceeded, returnTile, walkAway } from '../core/fightSmoke';
import { creepSmoke, mountFightPocket, type FightPocket } from './fightPocket';

/** Keyboard shortcuts for the move buttons, in order. */


/** One social scene (dinner, coffee ceremony, Merkato…): draws a SceneRun and takes taps. */
export class Social extends Phaser.Scene {
  private def!: SceneDef;
  run!: SceneRun;
  private pending: Move | null = null;
  private logHead!: InkPlate;
  private logText!: InkPlate;
  private counterText!: InkPlate;
  private cueText!: Phaser.GameObjects.Text;
  private sideNote!: InkPlate;
  private apText!: InkPlate;
  private tone: Tone = 'day';
  private seatBars = new Map<string, Phaser.GameObjects.Graphics>();
  private seatLabels = new Map<string, InkPlate>();
  private seatPos = new Map<string, { x: number; y: number }>();
  private rings = new Map<string, Phaser.GameObjects.Arc>();
  private bubble?: Phaser.GameObjects.Container;
  bubbleText = '';
  bubbleRect: Rect | null = null;
  private continueZone!: Phaser.GameObjects.Zone;
  /** 'play' is choosing a move. Other phases are one beat at a time. */
  phase: 'play' | 'aim' | 'confirm' | 'beat' | 'finale' | 'end' = 'play';
  continueArmed = false;
  private nextBeat: (() => void) | null = null;
  private confirmLayer?: Phaser.GameObjects.Container;
  wheel!: ReturnType<typeof makeWheel>;
  /** Where a move's button is, opening its theme first (used by the tests). */
  revealMove(m: Move) { return this.wheel.reveal(m); }
  /** Head of the person with this id, in game pixels (used by the tests). */
  seatOf(id: string) { return this.seatPos.get(id) ?? null; }
  barLabel(id: string) { return this.seatLabels.get(id)?.text ?? ''; }
  backButton: ReturnType<typeof button> | null = null;
  busy = false;
  pocket: FightPocket | null = null;
  private bailed = false;
  private closed = false;
  private finaleButtons: Phaser.GameObjects.Container[] = [];

  constructor() { super('Social'); }

  get ctx() { return this.run.ctx; }

  async create(data: { sceneId?: SceneId }) {
    const st = session.state;
    if (!st) return this.scene.start('Title');
    this.def = sceneDef(packOf(st), data?.sceneId ?? 'dinner');
    this.tone = toneFor(this.def.setting);
    this.cameras.main.fadeIn(300);
    Object.assign(this, { pending: null, busy: false, bailed: false, closed: false, pocket: null, finaleButtons: [], backButton: null, confessionalButtons: [] });
    this.seatBars = new Map();
    this.seatLabels = new Map();
    this.seatPos = new Map();
    this.rings = new Map();
    this.phase = 'play';
    this.continueArmed = false;
    this.nextBeat = null;
    this.bubble = undefined;
    this.bubbleText = '';
    this.bubbleRect = null;
    const progress = st.sceneProgress;
    const resume = !!(progress && progress.sceneId === this.def.id && progress.week === st.week);
    this.run = new SceneRun(st, this.def);
    if (resume && progress) this.run.restore(progress);
    else if (progress) st.sceneProgress = null;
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
      if (this.pocket.origin.timeOfDay !== 'night') this.tone = 'day';
      this.seatPos.set('partner', { x: 640, y: 90 });
    } else {
      this.drawSetting();
      this.hung = [];
      if (this.def.setting === 'dinner' || this.def.setting === 'tea') {
        this.hung = (await hangRoom(this, this.def.setting, placementsIn(this.def.setting).filter(isScreen))).filter((h): h is HungPiece => !!h);
        if (!this.scene.isActive()) return;
      }
      const actors = this.ctx.actors;
      const spots = seatSpots(actors.length, W);
      for (const [i, a] of actors.entries()) {
        const who = this.run.people.get(a.id)!;
        const key = await loadFace(this, who);
        const bodyKey = await loadBody(this, who);
        if (!this.scene.isActive()) return;
        this.seat(spots[i].x, spots[i].y, a, key, bodyKey);
      }
    }

    plateText(this, 20, 16, `${this.def.spec.title} · week ${st.week}`, 22, { fontFamily: DISPLAY, align: 'left' }, 0, 0, this.tone);
    this.apText = plateText(this, 20, 58, '', 20, { fontStyle: '700', align: 'left' }, 0, 0, this.tone);
    const stage = STAGES[stageFor(st.meters.language)];
    this.stageNote(stage.name, stage.feel);

    const logX = this.pocket ? W - 16 : W / 2;
    const logY = this.pocket ? 330 : 430;
    this.logHead = plateText(this, logX, logY, '', 18, { fontStyle: '700', align: this.pocket ? 'right' : 'center' }, this.pocket ? 1 : 0.5, 0, this.tone);
    this.logText = plateText(this, logX, logY + 26, '', this.pocket ? 16 : 20, { align: this.pocket ? 'right' : 'center', wordWrap: { width: this.pocket ? 260 : 700 } }, this.pocket ? 1 : 0.5, 0, this.tone);
    this.counterText = plateText(this, W / 2, 520, '', 20, { align: 'center', wordWrap: { width: W - 200 } }, 0.5, 0, this.tone).setVisible(false);
    this.cueText = text(this, W / 2, 14, '', 18, '#1a120c', {
      fontStyle: '700', align: 'center', backgroundColor: '#ffe7a3', padding: { x: 14, y: 6 },
    }).setOrigin(0.5).setVisible(false).setDepth(45);
    this.sideNote = plateText(this, 16, this.pocket ? 560 : 468, 'Pick a tone, then a move, then the person you mean.', 16, { fontStyle: '600', align: 'left', wordWrap: { width: 240 }, lineSpacing: 3 }, 0, 0, this.tone);
    if (this.pocket) this.sideNote.setDepth(900);
    // Voice sits top-right. Bubbles are placed to leave this rectangle clear.
    mountVoiceToggle(this, W - 90, 96);
    mountSaveButton(this, W - 90, 158, () => this.persist());
    this.events.once('shutdown', () => voice.stop());
    this.continueZone = this.add.zone(W / 2, H / 2, W, H).setDepth(40);
    this.continueZone.on('pointerup', () => this.advance());
    this.continueZone.disableInteractive();

    // The moves, grouped by theme on a wheel; what each does shows beside it.
    const hint = plateText(this, W / 2 + 330, 616, '', 16, { fontStyle: '600', align: 'left', wordWrap: { width: 240 } }, 0, 0.5, this.tone);
    this.wheel = makeWheel(this, {
      x: W / 2, y: 616,
      available: ALL_MOVES.filter((m) => !this.def.hidden?.includes(m)),
      locked: (m) => m === 'inside-joke' && !this.ctx.insidePhrases.length ? 'you two don’t have an inside joke yet. Share a laugh first.'
        : m === 'speak' && !this.run.nextWord ? `you don’t know any ${this.run.pack.lang.name} yet. Ask about theirs, and listen.` : null,
      style: () => styleName(styleCounts(session.state!)),
      label: (m) => this.label(m),
      hint: (m) => this.run.cutIn?.hint(m) ?? MOVE_HINTS[m] ?? '',
      onPick: (m) => this.pick(m),
      onHint: (h) => { hint.setText(h); hint.setVisible(!!h); },
      tone: this.tone,
    });
    // Keyboard: numbers pick round the wheel; Escape steps back, or cancels choosing a person.
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (guideOpen(this)) return;
      if ((e.key === ' ' || e.key === 'Enter') && this.continueArmed) { this.advance(); return; }
      if (e.key === 'Escape' && this.phase === 'aim') return this.cancelAim();
      if (e.key === 'Escape' && this.phase === 'confirm') return this.cancelConfirm();
      if (!this.wheel.root.visible || (this.phase !== 'play' && this.phase !== 'aim')) return;
      this.wheel.key(e);
    });
    const topic = this.run.topic;
    const fight = topic ? this.run.pack.fights[topic] : null;
    let intro = fight ? `${fight.title}. ${fight.setup(st.partner.name)} The last of your ${this.def.spec.actions} actions decides how it ends.` : this.def.intro;
    if (this.pocket) intro = 'Talk it through, or press Walk away, or step on leave.';
    if (!resume && this.def.id === 'dinner' && !st.flags.rivalTold) {
      st.flags.rivalTold = true;
      intro += `\nFamily politics: ${rivalryReason(st)}`;
    }
    if (this.run.coldOpen.length) intro += `\nCold war: ${this.run.coldOpen.join(' and ')} won't speak to you. You start an action down. Someone has to go first.`;
    this.refreshAp();
    mountDebugPanel(this);
    if (resume && this.ctx.ap <= 0) {
      this.wheel.setVisible(false);
      if (this.run.bubble) this.showSpeech(this.run.bubble.by, this.run.bubble.say, this.run.challenge?.text ?? '', this.run.bubble.voiceId, false);
      this.arm(() => this.finish(), 'This scene is over. Click to see how it went.');
    } else if (resume) {
      this.showLog('', 'Picking up where you left off.');
      if (this.run.bubble) this.showSpeech(this.run.bubble.by, this.run.bubble.say, this.run.challenge?.text ?? '', this.run.bubble.voiceId);
      this.phase = 'play';
      this.busy = false;
    } else {
      const gloss = takeGloss(intro);
      if (gloss) this.sideNote.setText(gloss);
      this.showLog('', intro);
      this.persist();
    }
    this.pocket?.liftHud();
    if (!seenTips('scene')) showGuide(this, sceneTips(this.def.setting), undefined, 'scene');
  }

  /** How well you read the room: light text on a solid panel, clear of the portraits and Voice. */
  private stageNote(name: string, feel: string) {
    const plain = name === 'Unconscious incompetence'
      ? `You can't tell yet\n${feel}`
      : `${name}\n${feel}`;
    if (this.pocket) {
      plateText(this, 24, 100, plain, 16, { align: 'left', fontStyle: '600', wordWrap: { width: 300 }, lineSpacing: 2 }, 0, 0, this.tone).setDepth(900);
      return;
    }
    plateText(this, W - 188, 8, plain, 17, { align: 'center', fontStyle: '600', wordWrap: { width: 280 }, lineSpacing: 2 }, 1, 0, this.tone);
  }

  private drawSetting() {
    const g = this.add.graphics();
    const p = this.run.pack;
    const label = this.def.props?.label;
    const tag = (y: number, _color = INK, size = 17) => label && plateText(this, W / 2, y, label, size, {}, 0.5, 0.5, this.tone);
    const flag = (i: number) => p.colors[i % 3];
    g.fillGradientStyle(PASTEL.dusk, PASTEL.dusk, 0x2b2d42, 0x2b2d42, 1).fillRect(0, 0, W, H); // a soft painted evening
    switch (this.def.setting) {
      case 'dinner':
        g.fillStyle(0x9c6b4e, 1).fillEllipse(W / 2, 240, 600, 150);
        g.fillStyle(PASTEL.cream, 1).fillEllipse(W / 2, 250, 280, 60);
        g.lineStyle(3, 0x1d1712, 1).strokeEllipse(W / 2, 240, 600, 150).strokeEllipse(W / 2, 250, 280, 60); // ink lines, to match the people
        // umber slab so the cheese painting is on a wall, about 14px above the sideboard
        g.fillStyle(0x4a3728, 1).fillRect(1075, 122, 180, 54);
        g.lineStyle(2, 0x1d1712, 1).strokeRect(1075, 122, 180, 54);
        g.fillStyle(0x6a3a24, 1).fillRoundedRect(1090, 176, 150, 34, 4);
        g.lineStyle(2, 0x1d1712, 1).strokeRoundedRect(1090, 176, 150, 34, 4);
        tag(250, '#4a2e1f');
        break;
      case 'coffee': // low on the floor, in front of whoever sits at the back
        g.fillStyle(PASTEL.grass, 1).fillEllipse(W / 2, 266, 640, 120); // fresh grass strewn on the floor
        g.fillStyle(0x2b1a12, 1).fillCircle(W / 2 - 30, 258, 24).fillRect(W / 2 - 34, 224, 8, 18); // the pot
        g.fillStyle(0x7a3b22, 1).fillCircle(W / 2 - 30, 252, 20);
        for (let i = 0; i < 6; i++) g.fillStyle(0xf3e6cf, 1).fillCircle(W / 2 + 30 + i * 20, 270, 7); // little cups
        g.fillStyle(0xcfcfcf, 0.35).fillEllipse(W / 2 - 150, 200, 30, 80); // incense smoke
        if (label) plateText(this, W / 2 + 150, 248, label, 16, {}, 0.5, 0.5, this.tone);
        break;
      case 'tea': // tatami, a low table, an alcove on the left wall
        g.fillStyle(PASTEL.straw, 1).fillRect(0, 230, W, H - 230);
        for (let i = 0; i < 8; i++) g.lineStyle(2, 0xd8c49a, 1).strokeRect(i * 160, 230, 160, 120);
        // the alcove, on the left wall where nobody stands. The tall painting hangs in it.
        g.fillStyle(0xc4b496, 1).fillRect(28, 108, 124, 112);
        g.fillStyle(0xeee6d0, 1).fillRect(44, 118, 92, 92);
        g.lineStyle(2, 0x1d1712, 1).strokeRect(44, 118, 92, 92);
        g.fillStyle(0x3a2a1c, 1).fillCircle(W / 2 + 160, 250, 22); // the kettle
        g.fillStyle(0x6f8f4f, 1).fillCircle(W / 2 - 160, 250, 14); // a bowl of matcha
        tag(150, '#3a2a1c', 16);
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

  /** A person, full length, with a plain-words line under the bar. */
  private seat(x: number, y: number, a: Actor, key: string, bodyKey: string) {
    this.seatPos.set(a.id, { x, y });
    const c = this.add.container(x, y);
    const body = this.add.image(0, 14, bodyKey).setOrigin(0.5, 0).setDisplaySize(96, 118);
    const nameY = 138;
    const ring = this.add.circle(0, 0, 42, a.id === 'partner' ? COLORS.clay : COLORS.teal);
    ring.setStrokeStyle(5, 0x000000, 0);
    const face = this.add.image(0, 0, key).setDisplaySize(76, 90);
    const mask = this.make.graphics({}).fillCircle(x, y, 38);
    face.setMask(mask.createGeometryMask());
    const p = this.run.pack;
    const role: Record<string, string> = { partner: 'your partner', ...p.roles, vendor: 'vendor', stranger: 'a stranger', advocate: p.advocate.label };
    const name = plateText(this, 0, nameY, `${a.name} · ${role[a.id] ?? a.role}`, 16, { align: 'center', wordWrap: { width: 220 } }, 0.5, 0, this.tone);
    const bar = this.add.graphics();
    const label = plateText(this, 0, nameY + 40, '', 17, { fontStyle: '700', align: 'center', wordWrap: { width: 230 } }, 0.5, 0, this.tone);
    c.add([body, ring, face, name, bar, label]);
    this.seatBars.set(a.id, bar);
    this.seatLabels.set(a.id, label);
    this.rings.set(a.id, ring);
    c.setSize(160, 230).setInteractive({ hitArea: new Phaser.Geom.Rectangle(-80, -48, 160, 230), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
    c.on('pointerup', () => this.aim(a.id));
    this.drawBar(a.id);
  }
  private standingOf(id: string) { return this.run.standingOf(id); }

  private drawBar(id: string) {
    const bar = this.seatBars.get(id);
    const label = this.seatLabels.get(id);
    if (!bar) return;
    const by = 160;
    const value = this.standingOf(id);
    bar.clear().fillStyle(0x000000, 0.55).fillRoundedRect(-54, by, 108, 10, 5);
    bar.fillStyle(id === 'partner' ? COLORS.clay : COLORS.gold, 1).fillRoundedRect(-54, by, Math.max(6, value * 1.08), 10, 5);
    label?.setText(standingPhrase(id, value));
  }
  private drawBars() { this.ctx.actors.forEach((a) => this.drawBar(a.id)); }

  private pick(m: Move) {
    if (this.busy || this.phase === 'beat' || this.phase === 'confirm' || this.ctx.ap <= 0) return;
    if (m === 'excuse') return this.confirmStepOut();
    if (m === 'speak' && !this.run.nextWord) {
      this.showLog('Your move', `You don't know any ${this.run.pack.lang.name} yet. Ask about theirs, and listen.`);
      return;
    }
    this.pending = m;
    this.phase = 'aim';
    const st = session.state!;
    const t = this.run.nextTopic;
    const w = this.run.nextWord;
    const hint = m === 'joke' && canPreview(stageFor(st.meters.language))
      ? `\nIt will be about ${t}${this.ctx.taboos.includes(t) ? ', which is risky here' : ''}.`
      : m === 'speak' && w ? (canPreview(stageFor(st.meters.language)) ? `\nYou'll try ${w.am}, ${w.roman}: "${w.means}."` : `\nSomething comes to mind: ${w.am}…`) : '';
    this.showLog('Your move', `Click the person you mean.\nThis is ${this.label(m)}.${hint}`);
    this.markAll(true);
  }

  private cancelAim() {
    this.pending = null;
    this.phase = 'play';
    this.markAll(false);
    this.showLog('', 'Never mind. Pick another tone.');
    this.wheel.close();
  }

  private confirmStepOut() {
    if (this.confirmLayer) return;
    this.phase = 'confirm';
    this.wheel.setEnabled(false);
    const layer = this.add.container(0, 0).setDepth(60);
    const shade = this.add.rectangle(0, 0, W, H, 0x071018, 0.82).setOrigin(0).setInteractive();
    const panel = this.add.graphics();
    paperPanel(panel, W / 2 - 340, 200, 680, 280, 18, this.tone);
    const ink = this.tone === 'dusk' ? DUSK_INK : INK;
    const title = text(this, W / 2, 230, 'Step out of the room?', 32, ink, { fontFamily: DISPLAY }).setOrigin(0.5, 0);
    const body = text(this, W / 2, 290, 'This uses one action and leaves the conversation. You can come back another week.', 22, ink, { align: 'center', wordWrap: { width: 600 } }).setOrigin(0.5, 0);
    layer.add([shade, panel, title, body]);
    layer.add(button(this, W / 2 - 160, 420, 280, 64, 'Stay here', () => this.cancelConfirm(), COLORS.teal));
    layer.add(button(this, W / 2 + 160, 420, 280, 64, 'Yes, step out', () => {
      this.cancelConfirm();
      this.begin(this.label('excuse'), 'excuse', this.ctx.actors[0].id);
    }, COLORS.plum));
    this.confirmLayer = layer;
  }

  private cancelConfirm() {
    this.confirmLayer?.destroy();
    this.confirmLayer = undefined;
    this.phase = 'play';
    this.wheel.setEnabled(true);
  }

  private aim(id: string) {
    if (this.phase !== 'aim' || !this.pending || this.busy) return;
    const m = this.pending;
    const who = this.ctx.actors.find((a) => a.id === id)?.name ?? '';
    this.pending = null;
    this.markAll(false);
    this.begin(`${this.label(m)}, toward ${who}`, m, id);
  }

  /** Beat (a): the move you chose, on its own, before any result. */
  private begin(line: string, m: Move, target: string) {
    this.clearSpeech();
    this.phase = 'beat';
    this.wheel.setEnabled(false);
    this.showLog('Your move', line);
    this.arm(() => this.showResult(m, target));
  }

  /** Beat (b): the result, the bar changes, then the truth if you misread it. */
  private showResult(m: Move, target: string) {
    const theme = THEMES.find((t) => t.moves.includes(m));
    if (theme) { const st = session.state!; st.flags[`tone.${theme.id}`] = Number(st.flags[`tone.${theme.id}`] ?? 0) + 1; this.noteStyle(); }
    const r = this.run.play(m, target);
    void audio.sfx(!r.ok || r.outcome !== 'land' ? 'move_fail' : 'move_success', this);
    // "Turns out:" is the hidden blunder coming into the open (see sceneRun).
    if (r.ok && r.text.includes('Turns out:')) void audio.sfx('drama_sting', this);
    this.wheel.close();
    if (!r.ok) {
      this.showLog('What happened', r.text);
      this.phase = 'play';
      this.busy = false;
      this.wheel.setEnabled(this.ctx.ap > 0);
      return;
    }
    this.drawBars();
    this.refreshAp();
    this.pocket?.syncTension();
    if (this.bailed || this.closed) return;
    if (this.ctx.ap <= 0) this.wheel.setVisible(false);
    this.showLog('What happened', r.text);
    this.arm(() => {
      if (r.missed) {
        this.showLog('What happened', r.missed);
        this.arm(() => this.showReply());
      } else this.showReply();
    });
  }

  /** Beat (c): the next thing someone says. The previous result is already gone. */
  private showReply() {
    const c = this.run.counter();
    this.drawBars();
    this.showLog('', '');
    this.presentReply(c);
  }

  private presentReply(c: CounterResult) {
    const canAnswer = this.ctx.ap > 0 && !this.run.finaleDue;
    if (c.by && (c.challenge || c.say)) this.showSpeech(c.by, c.say, c.challenge?.text ?? '', c.voiceId, canAnswer);
    else this.clearSpeech();
    this.persist();
    if (this.bailed || this.closed) return;
    if (this.def.finale === 'conflict' && this.run.finaleDue) { this.phase = 'finale'; this.busy = false; this.pocket?.lockExits(); this.showConflictFinale(); return; }
    if (this.def.finale === 'verdict' && this.run.finaleDue) { this.phase = 'finale'; this.busy = false; this.showVerdict(); return; }
    if (this.run.over || this.ctx.ap <= 0) {
      this.wheel.setVisible(false);
      this.refreshAp();
      this.arm(() => this.finish(), 'This scene is over. Click to see how it went.');
      return;
    }
    this.phase = 'play';
    this.busy = false;
    this.wheel.setEnabled(true);
    this.refreshAp();
  }

  /** Write the scene, including which action you are on, so a reload can continue. */
  stash() { return this.persist(); }

  private persist() {
    const st = session.state;
    if (!st || !this.run) return saveNow();
    st.sceneProgress = this.run.capture();
    return saveNow();
  }

  /** The last action of a big fight: choose how it ends (Romano's four styles). */
  private showConflictFinale() {
    this.clearSpeech();
    this.wheel.setVisible(false);
    this.run.challenge = null;
    this.run.bubble = null;
    this.counterText.setVisible(false);
    const v = this.run.vulnerability;
    this.showLog('Last action', `How does this end?${v ? `  (${v} honest moment${v > 1 ? 's' : ''} landed tonight.)` : '  Nothing honest has landed tonight. Working it out will be hard.'}`);
    const styles = Object.keys(CONFLICT_STYLES) as ConflictStyle[];
    const bw = 300, gap = 10, left = (W - (bw * 4 + gap * 3)) / 2;
    styles.forEach((style, i) => {
      const x = left + bw / 2 + i * (bw + gap);
      const b = button(this, x, H - 92, bw, 70, CONFLICT_STYLES[style].label, () => this.endFight(style), [COLORS.clay, COLORS.teal, COLORS.plum, 0x3d6b35][i]);
      const blurb = plateText(this, x, H - 8, CONFLICT_STYLES[style].blurb, 16, { align: 'center', fontStyle: '600', wordWrap: { width: bw - 16 } }, 0.5, 1, this.tone);
      this.finaleButtons.push(b, blurb);
    });
    saveNow();
  }

  /** The confrontation's last action: accuse them, or trust them. */
  private showVerdict() {
    const st = session.state!;
    this.clearSpeech();
    this.wheel.setVisible(false);
    this.run.challenge = null;
    this.run.bubble = null;
    this.counterText.setVisible(false);
    this.showLog('Last action', `Suspicion: ${Math.round(st.meters.suspicion)}. Do you believe ${st.partner.name}?`);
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
    if (this.pocket) this.leavePocket(consensusSucceeded(this.run.lastFight));
    else this.finish();
  }

  /** Leave the argument unfinished. No gold flash, a small hit to love and spirit. */
  private leaveUnfinished() {
    if (this.bailed || this.closed || this.pocket?.lockedExits) return;
    this.bailed = true;
    this.nextBeat = null;
    this.continueArmed = false;
    const st = session.state!;
    const topic = this.run.topic;
    const title = topic ? this.run.pack.fights[topic].title : 'A fight';
    this.run.fightOutcome = walkAway(st, title);
    this.run.ctx.ap = 0;
    this.wheel?.setVisible(false);
    this.leavePocket(false);
  }

  /** Mania, if they agreed, then smoke straight back onto the real compound. */
  private leavePocket(mania: boolean) {
    if (this.closed) return;
    this.closed = true;
    const st = session.state!;
    const { news, week } = this.run.finish();
    st.sceneProgress = null;
    const note = [this.run.fightOutcome, ...news, ...week].filter(Boolean).join(' ');
    const choices = this.run.confessionalChoices();
    saveNow();
    const land = () => {
      st.pos.tile = returnTile(st);
      saveNow();
      creepSmoke(this, 'out', () => {
        if (this.scene.isActive()) this.scene.start('Explore', { note, wisps: true, arriving: false });
      });
    };
    const after = () => {
      if (choices.length && this.scene.isActive()) this.confessionalBooth(choices, land);
      else land();
    };
    if (mania && this.pocket) this.pocket.flashMania(after);
    else after();
  }

  private finish() {
    this.phase = 'end';
    this.busy = false;
    this.continueArmed = false;
    this.nextBeat = null;
    this.continueZone?.disableInteractive();
    this.cueText?.setVisible(false);
    this.clearSpeech();
    const st = session.state!;
    const missed = this.run.missedRecap.length
      ? `You misread ${this.run.missedRecap.length === 1 ? 'one moment' : `${this.run.missedRecap.length} moments`} tonight. The real result was shown right after each one.`
      : '';
    const { news, week } = this.run.finish();
    st.sceneProgress = null;
    saveNow();
    this.drawBars();
    this.wheel.setVisible(false);
    this.logHead.setY(250);
    this.logText.setY(286);
    this.showLog('This scene is over', [
      this.def.endLine,
      `Their love: ${Math.round(st.meters.loveThem)} · Your spirit: ${Math.round(st.meters.spirit)} · $${st.player.money.toLocaleString()}`,
      missed,
    ].filter(Boolean).join('\n'));
    this.counterText.setVisible(true).setY(470).setText([this.run.fightOutcome, ...news, ...week].filter(Boolean).join('\n'));
    const back = () => {
      this.backButton = tagSfx(button(this, W / 2, 640, 340, 58, 'Back to the compound', () => {
        st.pos.tile = [5, 8];
        st.sceneProgress = null;
        saveNow();
        this.scene.start('Explore', { arriving: false });
      }, COLORS.plum), 'ui_back');
    };
    const choices = this.run.confessionalChoices();
    if (!choices.length) return back();
    this.time.delayedCall(400, () => this.confessionalBooth(choices, back));
  }

  /** The talking head: alone with the camera, after a big night. */
  confessionalButtons: ReturnType<typeof button>[] = [];
  /** Dinner's painting, hidden while the booth is up so only the couch piece shows. */
  private hung: HungPiece[] = [];
  private async confessionalBooth(choices: ReturnType<SceneRun['confessionalChoices']>, back: () => void) {
    const st = session.state!;
    void audio.sfx('rec_confessional', this);
    void audio.playCue({ place: 'confessional' }, this);
    const layer = this.add.container(0, 0).setDepth(80);
    const shade = this.add.rectangle(0, 0, W, H, 0x071018, 0.96).setOrigin(0).setInteractive();
    const ink = this.tone === 'dusk' ? DUSK_INK : INK;
    const rec = plateText(this, 40, 24, 'Recording · Confessional', 20, { fontStyle: '700', align: 'left' }, 0, 0, this.tone);
    const about = plateText(this, W / 2, 64, `About tonight: ${this.run.moment!.text}`, 20, { align: 'center', wordWrap: { width: W - 200 } }, 0.5, 0, this.tone);
    const ask = plateText(this, W / 2, 130, 'The producer leans in. "So. How do you feel about what happened?"', 18, { align: 'center', wordWrap: { width: W - 200 } }, 0.5, 0, this.tone);
    layer.add([shade, rec, about, ask]);
    if (this.def.setting === 'dinner') this.showHung(false);
    layer.once('destroy', () => { if (this.def.setting === 'dinner') this.showHung(true); });
    await hangRoom(this, 'confessional', placementsIn('confessional').filter(isScreen), { into: layer, depth: 1 });
    if (!this.scene.isActive()) return;
    const bw = 380, gap = 18, left = (W - (bw * 3 + gap * 2)) / 2;
    this.confessionalButtons = choices.map((c, i) => {
      const x = left + bw / 2 + i * (bw + gap);
      const card = this.add.graphics();
      paperPanel(card, x - bw / 2, 200, bw, 360, 16, this.tone);
      const b = button(this, x, 250, bw - 28, 64, c.label, () => {
        const line = this.run.confess(c.kind as ConfessionKind);
        void audio.resumeBed(this);
        saveNow();
        layer.destroy();
        this.counterText.setVisible(true).setY(500).setText(`On camera: "${line}"\nIt airs in a few weeks. ${st.partner.name} will see it.`);
        back();
      }, [COLORS.teal, COLORS.plum, COLORS.clay][i]);
      const blurb = text(this, x, 330, c.blurb, 18, ink, { align: 'center', wordWrap: { width: bw - 36 } }).setOrigin(0.5, 0);
      const said = text(this, x, 330 + blurb.height + 16, `You would say: "${c.line}"`, 16, ink, { align: 'center', wordWrap: { width: bw - 36 } }).setOrigin(0.5, 0);
      layer.add([card, b, blurb, said]);
      return b;
    });
  }

  private showHung(on: boolean) {
    for (const h of this.hung) {
      h.sh.setVisible(on);
      h.art.setVisible(on);
      if (on) h.zone.setInteractive({ useHandCursor: true });
      else h.zone.disableInteractive();
    }
  }

  private refreshAp() {
    this.wheel?.refresh();
    this.noteStyle();
    if (this.ctx.ap <= 0) this.apText.setText('Scene over');
    else if (this.ctx.ap === 1) this.apText.setText('Last action');
    else {
      const used = this.ctx.apPerRound - this.ctx.ap;
      this.apText.setText(`Action ${used + 1} of ${this.ctx.apPerRound} · ${'●'.repeat(this.ctx.ap)}${'○'.repeat(used)}`);
    }
  }

  /** Play a recorded line, and return the subtitle to put in the speech bubble. */
  private playVoice(id: string | null): string {
    const clip = id ? clipFor(id) : undefined;
    const subtitle = clip?.spokenText ?? '';
    if (!id) { voice.stop(); return subtitle; }
    const parsed = parseVoiceId(id);
    const st = session.state;
    if (!parsed || !st) { voice.stop(); return subtitle; }
    const who: Parameters<typeof variantFor>[1] = { partner: st.partner.gender, player: st.player.gender };
    for (const [role, person] of this.run.people) {
      if (person.gender === 'm' || person.gender === 'f') {
        if (role === 'partner' || role === 'stranger' || role === 'vendor' || role === 'mother' || role === 'brother' || role === 'elder' || role === 'advocate') {
          who[role] = person.gender;
        }
      }
    }
    const variant = variantFor(parsed.speaker, who);
    if (!variant) { voice.stop(); return subtitle; }
    void voice.play({ country: parsed.country, id, variant });
    return subtitle;
  }

  private showLog(heading: string, body: string) {
    this.logHead.setText(heading).setVisible(!!heading);
    this.logText.setText(body).setVisible(!!body);
    if (!this.pocket) return;
    // Two plates, one under the other. A fixed 26px step let "Last action" sit on "How does this end?".
    const top = 330;
    this.logHead.setY(top);
    this.logText.setY(heading ? top + this.logHead.height + 10 : top);
  }

  private noteStyle() {
    const name = styleName(styleCounts(session.state!));
    if (!name) return;
    const gloss = takeGloss(name);
    if (gloss) this.sideNote.setText(gloss);
  }

  private arm(next: () => void, cue = 'Click anywhere, or press Space') {
    this.busy = true;
    this.phase = 'beat';
    this.continueArmed = false;
    this.nextBeat = next;
    this.cueText.setVisible(false);
    this.continueZone.disableInteractive();
    this.time.delayedCall(280, () => {
      if (!this.scene.isActive() || this.nextBeat !== next) return;
      this.continueArmed = true;
      this.cueText.setText(cue).setVisible(true);
      this.continueZone.setInteractive();
    });
  }

  advance() {
    if (!this.continueArmed || !this.nextBeat) return;
    const fn = this.nextBeat;
    this.nextBeat = null;
    this.continueArmed = false;
    this.cueText.setVisible(false);
    this.continueZone.disableInteractive();
    fn();
  }

  private showSpeech(by: string, say: string, challenge: string, voiceId: string | null, canAnswer = true) {
    this.clearSpeech();
    const actor = this.ctx.actors.find((a) => a.id === by);
    const name = actor?.name ?? 'Someone';
    const head = this.seatPos.get(by);
    if (!head) return;
    const subtitle = this.playVoice(voiceId);
    const lines = [say, challenge && !say.includes(challenge) ? challenge : ''].filter(Boolean);
    let body = lines.join('\n');
    if (subtitle && !body.includes(subtitle)) body = `${subtitle}\n${body}`;
    const gloss = takeGloss(`${say}\n${challenge}\n${subtitle}`);
    if (gloss) body += `\n\n${gloss}`;
    const cue = canAnswer ? `Answer ${name}` : '';
    this.bubbleText = `${name}. ${body}${cue ? ` ${cue}` : ''}`;
    if (canAnswer) this.markSpeaker(by);

    const wrap = 360;
    const bubbleInk = this.tone === 'dusk' ? DUSK_INK : INK;
    const nameText = text(this, 0, 0, name, 22, bubbleInk, { fontStyle: '700' }).setOrigin(0.5, 0);
    const bodyText = text(this, 0, 0, body, 20, bubbleInk, {
      align: 'center', wordWrap: { width: wrap - 40 }, lineSpacing: 3,
      fontFamily: '"Alegreya Sans", "Hiragino Sans", "Noto Sans JP", sans-serif',
    }).setOrigin(0.5, 0);
    const cueText = text(this, 0, 0, cue, 22, bubbleInk, { fontStyle: '700' }).setOrigin(0.5, 0);
    const h = 18 + 28 + bodyText.height + (cue ? 8 + cueText.height : 0) + 16;
    const w = wrap;
    const rect = placeBubble(head.x, head.y - 42, w, h, W, H, this.obstacles(by), 8);
    this.bubbleRect = rect;
    const g = this.add.graphics();
    const bubbleFill = this.tone === 'dusk' ? 0x10303a : 0xfbf6ea;
    const bubbleEdge = this.tone === 'dusk' ? 0xf3ead4 : 0x1d1712;
    g.fillStyle(0x000000, 0.25).fillRoundedRect(3, 5, w, h, 18);
    g.fillStyle(bubbleFill, 1).fillRoundedRect(0, 0, w, h, 18);
    g.lineStyle(2, bubbleEdge, 1).strokeRoundedRect(0, 0, w, h, 18);
    const tailX = Math.max(22, Math.min(w - 22, head.x - rect.x));
    const tipY = h + 16;
    g.fillStyle(bubbleFill, 1).fillTriangle(tailX - 12, h - 1, tailX + 12, h - 1, tailX, tipY);
    g.lineStyle(2, bubbleEdge, 1).lineBetween(tailX - 12, h - 1, tailX, tipY).lineBetween(tailX + 12, h - 1, tailX, tipY);
    nameText.setPosition(w / 2, 12);
    bodyText.setPosition(w / 2, 42);
    cueText.setPosition(w / 2, 46 + bodyText.height);
    this.bubble = this.add.container(rect.x, rect.y, [g, nameText, bodyText, cueText]).setDepth(35);
  }

  private obstacles(except: string): Rect[] {
    const boxes: Rect[] = [
      { x: 0, y: 0, w: 400, h: 66 },
      { x: 980, y: 0, w: 300, h: 56 },
      { x: W - 176, y: 70, w: 168, h: 56 },
    ];
    for (const [id, pos] of this.seatPos) {
      if (id === except) continue;
      boxes.push({ x: pos.x - 50, y: pos.y - 48, w: 100, h: 96 });
    }
    return boxes;
  }

  private markAll(on: boolean) {
    for (const ring of this.rings.values()) ring.setStrokeStyle(on ? 6 : 0, 0xffe08a, 1);
  }

  private markSpeaker(id: string) {
    this.markAll(false);
    this.rings.get(id)?.setStrokeStyle(8, 0xffe08a, 1);
  }

  private clearSpeech() {
    this.bubble?.destroy();
    this.bubble = undefined;
    this.bubbleText = '';
    this.bubbleRect = null;
    this.markAll(false);
    voice.stop();
  }

  /** A move's button label, in this country's words ("Try Amharic", "Try Spanish"…). */
  private label(m: Move) { return m === 'speak' ? this.run.pack.lang.move : MOVE_LABELS[m]; }
}

/** How often the player has reached for each tone, kept in the save's flags. */
export function styleCounts(st: { flags: Record<string, boolean | number | string> }): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(st.flags)) if (k.startsWith('tone.')) out[k.slice(5)] = Number(v);
  return out;
}
