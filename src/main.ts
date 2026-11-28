import Phaser from 'phaser';
import './styles.css';
import { W, H } from './ui/kit';
import { Title } from './scenes/Title';
import { CharacterSelect } from './scenes/CharacterSelect';
import { Explore } from './scenes/Explore';
import { Social } from './scenes/Social';
import { session } from './game';
import { TellAll } from './scenes/TellAll';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1b1410',
  width: W,
  height: H,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true },
  input: { activePointers: 2 },
  scene: [Title, CharacterSelect, Explore, Social, TellAll],
});

// Pause when the phone is turned to portrait (the rotate overlay shows), resume after.
const portrait = window.matchMedia('(orientation: portrait)');
const onTurn = () => (portrait.matches ? game.loop.sleep() : game.loop.wake());
portrait.addEventListener('change', onTurn);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

(window as unknown as { __game: Phaser.Game }).__game = game;
if (import.meta.env.DEV) (window as unknown as { __session: typeof session }).__session = session; // for tests
