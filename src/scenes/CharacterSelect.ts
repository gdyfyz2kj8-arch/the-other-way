import Phaser from 'phaser';
import { W, H, COLORS, text, button, loadFace, DISPLAY, plateText, INK, INK_MUTED, PLATE_FILL, PLATE_INK, type InkPlate } from '../ui/kit';
import { generateCharacter, type Character } from '../core/characters';
import { randomSeed } from '../core/rng';
import { newGame } from '../core/state';
import { session, saveNow } from '../game';
import { SECRETS, drawSecret } from '../core/secrets';
import { availablePacks, pack } from '../data/packs';
import type { CountryId } from '../core/country';
import { cultureNotes } from '../core/wvs';
import { audio } from '../core/audio/manager';
import { tagSfx } from '../core/audio/tags';

const CARD_W = 196;
const CARD_H = 444;

export class CharacterSelect extends Phaser.Scene {
  private chosen: Character | null = null;
  private cards: Phaser.GameObjects.Container[] = [];
  private go!: ReturnType<typeof button>;
  private country: CountryId = 'ethiopia';
  private chips: { id: CountryId; redraw: () => void }[] = [];
  private blurb!: InkPlate;

  constructor() { super('CharacterSelect'); }

  create() {
    this.add.rectangle(0, 0, W, H, COLORS.dark).setOrigin(0);
    plateText(this, W / 2, 32, 'Who falls in love this time?\nThese cards are you. Pick one.', 26, { fontFamily: DISPLAY, align: 'center', lineSpacing: 4 });
    button(this, 110, 34, 160, 56, '↻ Reroll', () => this.roll(), COLORS.teal);
    this.go = tagSfx(button(this, W - 170, 34, 300, 56, 'Pick yourself first', () => this.start()), 'ui_confirm');
    this.go.setEnabled(false);
    if (audio.isUnlocked()) void audio.playCue({ place: 'title' }, this);
    this.destinations();
    this.roll();
  }

  private async roll() {
    this.cards.forEach((c) => c.destroy());
    this.cards = [];
    this.chosen = null;
    this.go.setLabel('Pick yourself first');
    this.go.setEnabled(false);
    const seed = randomSeed();
    const people = [0, 1, 2].map((i) => generateCharacter(seed + i, 'f', 'us'))
      .concat([3, 4, 5].map((i) => generateCharacter(seed + i, 'm', 'us')));
    const gap = (W - 6 * CARD_W) / 7;
    for (const [i, p] of people.entries()) {
      const key = await loadFace(this, p);
      if (!this.scene.isActive()) return;
      this.cards.push(this.card(gap + CARD_W / 2 + i * (CARD_W + gap), 70 + CARD_H / 2, p, key));
    }
  }

  private card(x: number, y: number, p: Character, faceKey: string) {
    const c = this.add.container(x, y);
    const bg = this.add.graphics();
    const draw = (on: boolean) => {
      bg.clear();
      bg.fillStyle(PLATE_FILL, 1).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
      bg.lineStyle(on ? 4 : 2, on ? COLORS.gold : PLATE_INK, 1).strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
    };
    draw(false);
    const face = this.add.image(0, -CARD_H / 2 + 98, faceKey).setDisplaySize(150, 180);
    const name = text(this, 0, -2, `${p.name}, ${p.age}`, 24, INK, { fontStyle: '700' }).setOrigin(0.5, 0);
    const town = text(this, 0, 30, p.hometown, 16, INK_MUTED).setOrigin(0.5, 0);
    const vals = text(this, 0, 58, `Values\n${p.values.join(' · ')}`, 16, INK, { align: 'center', wordWrap: { width: CARD_W - 20 } }).setOrigin(0.5, 0);
    const traits = text(this, 0, vals.y + vals.height + 8, p.traits.join(', '), 16, INK_MUTED).setOrigin(0.5, 0);
    const money = text(this, 0, traits.y + traits.height + 8, `$${p.money.toLocaleString()} saved`, 16, INK_MUTED).setOrigin(0.5, 0);
    const secret = text(this, 0, money.y + money.height + 6, `Your secret: ${SECRETS[drawSecret(p.seed)].label}`, 15, INK).setOrigin(0.5, 0);
    c.add([bg, face, name, town, vals, traits, money, secret]);
    c.setSize(CARD_W, CARD_H).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => {
      this.chosen = p;
      this.cards.forEach((k) => (k.getData('draw') as (b: boolean) => void)(k === c));
      this.go.setLabel(`Fly to ${pack(this.country).city} ✈`);
      this.go.setEnabled(true);
    });
    c.setData('draw', draw);
    return c;
  }

  /** The row of destinations: one chip per country pack. */
  private destinations() {
    const packs = availablePacks();
    const cw = 186, ch = 54, y = 574;
    const gap = (W - packs.length * cw) / (packs.length + 1);
    plateText(this, W / 2, y - 36, 'Where are you flying?', 18);
    packs.forEach((p, i) => {
      const x = gap + cw / 2 + i * (cw + gap);
      const c = this.add.container(x, y);
      const g = this.add.graphics();
      const label = text(this, 0, 4, p.name.replace(/^the /, 'The '), 20, INK, { fontStyle: '700' }).setOrigin(0.5);
      const redraw = () => {
        const on = this.country === p.id;
        g.clear();
        g.fillStyle(PLATE_FILL, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 12);
        // the flag's colors, as a stripe along the top
        p.colors.forEach((col, k) => g.fillStyle(col, 1).fillRect(-cw / 2 + 10 + k * ((cw - 20) / p.colors.length), -ch / 2 + 6, (cw - 20) / p.colors.length, 6));
        g.lineStyle(on ? 3 : 2, on ? COLORS.gold : PLATE_INK, 1).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 12);
      };
      c.add([g, label]);
      c.setSize(cw, ch).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => this.pick(p.id as CountryId));
      this.chips.push({ id: p.id as CountryId, redraw });
    });
    this.blurb = plateText(this, W / 2, y + 52, '', 16, { align: 'center', fontStyle: '600', wordWrap: { width: W - 160 } }, 0.5, 0);
    this.pick(this.country);
  }

  private pick(id: CountryId) {
    this.country = id;
    audio.warmCountry(id, this);
    this.chips.forEach((c) => c.redraw());
    const p = pack(id);
    if (this.chosen) this.go.setLabel(`Fly to ${p.city} ✈`);
    // one WVS fact: the biggest gap from the US, so the choice means something
    const notes = cultureNotes(id).sort((a, b) => Math.abs(b.here - b.us) - Math.abs(a.here - a.us));
    const n = notes[0];
    this.blurb.setText(n ? `In ${p.name}, ${Math.round(n.here * 100)}% ${n.label} (US: ${Math.round(n.us * 100)}%). World Values Survey, Wave 7.` : '');
  }

  private start() {
    if (!this.chosen) return;
    session.debug = false;
    session.state = newGame(randomSeed(), this.chosen, undefined, this.country);
    saveNow();
    this.scene.start('Explore', { arriving: true });
  }
}
