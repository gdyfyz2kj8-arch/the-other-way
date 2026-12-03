import Phaser from 'phaser';
import './styles.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/alegreya-sans/800.css';
import '@fontsource/young-serif/400.css';
import '@fontsource/caveat/600.css';
import { loadFonts } from './ui/theme';
import { W, H } from './ui/kit';
import { Title } from './scenes/Title';
import { CharacterSelect } from './scenes/CharacterSelect';
import { Explore } from './scenes/Explore';
import { Social } from './scenes/Social';
import { session } from './game';
import { TellAll } from './scenes/TellAll';
import { Home } from './scenes/Home';
import { Finale } from './scenes/Finale';

await loadFonts();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#10303a',
  width: W,
  height: H,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true },
  input: { activePointers: 1 },
  scene: [Title, CharacterSelect, Explore, Social, TellAll, Home, Finale],
});

// F toggles full screen: the game is made for a computer screen.
window.addEventListener('keydown', (e) => {
  if (e.key === 'f' || e.key === 'F') game.scale.isFullscreen ? game.scale.stopFullscreen() : game.scale.startFullscreen();
});

// A reload in the middle of a scene would otherwise throw the evening away with no warning.
window.addEventListener('beforeunload', (e) => {
  const social = game.scene.getScene('Social') as { scene: { isActive(): boolean }; stash?: () => void } | null;
  if (social?.scene.isActive()) {
    social.stash?.();
    e.preventDefault();
    e.returnValue = '';
  }
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // BASE_URL is /the-other-way/ on GitHub Pages and / in any root deploy.
  // updateViaCache: 'none' so the browser revalidates sw.js itself on every visit.
  const base = import.meta.env.BASE_URL;
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: 'none' }).catch(() => {});
}

(window as unknown as { __game: Phaser.Game }).__game = game;
if (import.meta.env.DEV) (window as unknown as { __session: typeof session }).__session = session; // for tests
