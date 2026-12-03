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
import { claimShellBust, clearShellBust } from './sw/shellGuard';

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

/** Keep the evening if this tab is about to go away mid-scene. */
function stashOpenScene(): boolean {
  const social = game.scene.getScene('Social') as { scene: { isActive(): boolean }; stash?: () => void } | null;
  if (!social?.scene.isActive()) return false;
  social.stash?.();
  return true;
}

function sessionStore(): Storage | null {
  try { return sessionStorage; } catch { return null; }
}

// A reload in the middle of a scene would otherwise throw the evening away with no warning.
window.addEventListener('beforeunload', (e) => {
  if (!stashOpenScene()) return;
  e.preventDefault();
  e.returnValue = '';
});

// A tab left open across a deploy 404s on a lazy chunk (Tell-All, WebLLM, a scene).
// Stash, then reload once. A boot that succeeds clears the guard so a later incident can try again.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (!claimShellBust(sessionStore())) return;
  stashOpenScene();
  location.reload();
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // BASE_URL is /the-other-way/ on GitHub Pages and / in any root deploy.
  // updateViaCache: 'none' so the browser revalidates sw.js itself on every visit.
  const base = import.meta.env.BASE_URL;
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base, updateViaCache: 'none' }).catch(() => {});
}

clearShellBust(sessionStore());
(window as unknown as { __game: Phaser.Game }).__game = game;
if (import.meta.env.DEV) (window as unknown as { __session: typeof session }).__session = session; // for tests
