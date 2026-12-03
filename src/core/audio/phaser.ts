import Phaser from 'phaser';
import { audioUrl } from './catalog';
import { audio, type AudioBackend, type SoundHandle } from './manager';

interface Job {
  key: string;
  files: readonly string[];
  host?: object;
  resolve: (status: 'ok' | 'missing') => void;
}

/**
 * Loads through the active scene (ogg, then mp3) and plays on the shared
 * sound manager, so a bed keeps going across a scene change.
 */
export class PhaserAudioBackend implements AudioBackend {
  private queue: Job[] = [];
  private flushing = false;
  private waiting = false;
  private inflight = new Map<string, Promise<'ok' | 'missing'>>();

  constructor(private game: Phaser.Game, private baseUrl: string) {}

  has(key: string) {
    try { return this.game.cache.audio.exists(key); } catch { return false; }
  }

  load(key: string, files: readonly string[], host?: object): Promise<'ok' | 'missing'> {
    if (this.has(key)) return Promise.resolve('ok');
    const pending = this.inflight.get(key);
    if (pending) return pending;
    const promise = new Promise<'ok' | 'missing'>((resolve) => {
      this.queue.push({ key, files, host, resolve });
      queueMicrotask(() => this.flush());
    });
    this.inflight.set(key, promise);
    return promise;
  }

  play(key: string, opts: { loop: boolean; volume: number }): SoundHandle | null {
    try {
      if (!this.has(key)) return null;
      const snd = this.game.sound.add(key, { loop: opts.loop, volume: opts.volume });
      snd.play();
      const s = snd as Phaser.Sound.WebAudioSound;
      return {
        get volume() { return s.volume; },
        setVolume: (v) => { try { s.setVolume(v); } catch { /* gone */ } },
        stop: () => { try { s.stop(); } catch { /* gone */ } },
        destroy: () => { try { s.destroy(); } catch { /* gone */ } },
        onceEnded: (cb) => { s.once('complete', cb); },
      };
    } catch {
      return null;
    }
  }

  /**
   * Art (the paintings) uses the same scene loader. Adding music to a load
   * that is already running makes that load wait on a long decode, so a
   * painting or the title menu can miss its moment. Wait until the loader is
   * idle, then take a batch of our own.
   */
  private flush() {
    if (this.flushing || this.waiting || !this.queue.length) return;
    const scene = this.sceneOf(this.queue);
    if (!scene?.load) {
      const batch = this.queue.splice(0);
      for (const job of batch) this.settle(job, 'missing');
      return;
    }
    if (scene.load.isLoading()) {
      this.waiting = true;
      const again = () => {
        scene.load.off('complete', again);
        scene.events.off('shutdown', again);
        this.waiting = false;
        this.flush();
      };
      scene.load.once('complete', again);
      scene.events.once('shutdown', again);
      return;
    }
    const batch = this.queue.splice(0);
    this.flushing = true;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      this.flushing = false;
      scene.events?.off('shutdown', finish);
      scene.load.off('complete', finish);
      for (const job of batch) this.settle(job, this.has(job.key) ? 'ok' : 'missing');
      this.flush();
    };
    try {
      for (const job of batch) {
        if (this.has(job.key)) continue;
        scene.load.audio(job.key, job.files.map((f) => audioUrl(this.baseUrl, f)));
      }
      scene.load.once('complete', finish);
      scene.events.once('shutdown', finish);
      if (!scene.load.isLoading()) scene.load.start();
    } catch {
      finish();
    }
  }

  private settle(job: Job, status: 'ok' | 'missing') {
    this.inflight.delete(job.key);
    job.resolve(status);
  }

  private sceneOf(batch: Job[]): Phaser.Scene | undefined {
    const live = (host: Phaser.Scene | undefined) => !!(host?.load && host.sys?.isActive());
    for (const job of batch) {
      const host = job.host as Phaser.Scene | undefined;
      if (live(host)) return host;
    }
    const active = this.game.scene.getScenes(true)[0];
    return live(active) ? active : undefined;
  }
}

/** A button click plays ui_click, or whatever `sfx` data the button carries. */
export class AudioClickPlugin extends Phaser.Plugins.ScenePlugin {
  boot() {
    const ev = this.systems?.events;
    if (!ev) return;
    ev.on('create', this.bind, this);
    ev.once('destroy', () => {
      ev.off('create', this.bind, this);
      this.scene?.input?.off('gameobjectup', this.onUp, this);
    });
  }

  private bind() {
    const input = this.scene?.input;
    if (!input) return;
    input.off('gameobjectup', this.onUp, this);
    input.on('gameobjectup', this.onUp, this);
  }

  private onUp(_pointer: Phaser.Input.Pointer, obj: Phaser.GameObjects.GameObject) {
    try {
      const custom = obj?.getData?.('sfx');
      if (custom === false) return;
      const key = typeof custom === 'string' ? custom : 'ui_click';
      void audio.sfx(key, this.scene ?? undefined);
    } catch { /* a click sound never blocks the click */ }
  }
}

/** Call once the game exists, before the player can click. */
export function installAudio(game: Phaser.Game) {
  audio.use(new PhaserAudioBackend(game, import.meta.env.BASE_URL || '/'));
  for (const scene of game.scene.getScenes(true)) audio.prime(scene);
}

export { audio };
