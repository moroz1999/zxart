import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

/** The player is served as it is, outside the Angular sources, and has no types. */
const PLAYER_MODULE = '../../../../../../htdocs/libs/zxm8/ui/player.js';

interface Player {
  destroy(): void;
}

interface PlayerModule {
  create(container: HTMLElement, options: Record<string, unknown>): Promise<Player>;
}

/** A browser that holds the sound until the person clicks or presses a key. */
class BlockedAudioContext {
  readonly state = 'suspended';
  readonly sampleRate = 44100;
  readonly destination = {};

  createGain(): unknown {
    return {gain: {value: 1}, connect: vi.fn(), disconnect: vi.fn()};
  }

  createScriptProcessor(): unknown {
    return {connect: vi.fn(), disconnect: vi.fn()};
  }

  close(): Promise<void> {
    return Promise.resolve();
  }

  resume(): Promise<void> {
    return new Promise<void>(() => undefined);
  }
}

/** A drawing context that takes every call and draws nothing. */
function blankCanvasContext(): unknown {
  const imageData = (width: number, height: number) => ({width, height, data: new Uint8ClampedArray(width * height * 4)});
  return new Proxy({} as Record<string, unknown>, {
    get: (target, property: string) => target[property]
      ?? (property === 'createImageData' ? imageData : () => undefined),
    set: (target, property: string, value: unknown) => {
      target[property] = value;
      return true;
    },
  });
}

describe('ZX-M8XXX player when the browser holds the sound', () => {
  let container: HTMLElement;
  let player: Player | null = null;

  beforeEach(() => {
    vi.stubGlobal('AudioContext', BlockedAudioContext);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.endsWith('.rom')
      ? new Response(new Uint8Array(65536))
      : new Response(null, {status: 404})));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockImplementation((() => blankCanvasContext()) as unknown as HTMLCanvasElement['getContext']);
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    player?.destroy();
    player = null;
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function startPlayer(): Promise<{started: ReturnType<typeof vi.fn>; statuses: string[]}> {
    const {create} = await import(/* @vite-ignore */ PLAYER_MODULE) as PlayerModule;
    const statuses: string[] = [];
    const started = vi.fn();
    void create(container, {onStatus: (_text: string, kind: string) => statuses.push(kind)}).then(created => {
      player = created;
      started();
    });
    await vi.waitFor(() => expect(statuses).toContain('ready'));
    return {started, statuses};
  }

  it('finishes its start all the same, which is what its F2 and restart wait for', async () => {
    const {started, statuses} = await startPlayer();

    await vi.waitFor(() => expect(started).toHaveBeenCalled());
    expect(statuses).not.toContain('error');
  });

  it('offers a button that turns the sound on', async () => {
    await startPlayer();

    await vi.waitFor(
      () => expect(container.querySelector<HTMLButtonElement>('.zxm8-unmute')!.hidden).toBe(false),
      {timeout: 2000},
    );
  });
});
