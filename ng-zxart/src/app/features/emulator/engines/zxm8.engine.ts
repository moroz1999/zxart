import {EmulatorError} from './emulator-error';
import {
  EmulatorEngine,
  EmulatorScreenshot,
  EmulatorStartOptions,
  EmulatorType,
  ScreenSelection,
  ScreenshotFormat,
} from './emulator-engine';

/** The player page of ZX-M8XXX, served from the libs like the other emulators. */
const PLAYER_URL = '/libs/zxm8/player.html';

/** What the player posts to the page holding it (see its docs/player.md). */
interface PlayerMessage {
  zxm8: 'status' | 'screenshot' | 'key';
  text?: string;
  kind?: 'info' | 'error' | 'ready';
  blob?: Blob | null;
  key?: string;
}

/** The screenshot type the player is asked for, and the format it is uploaded as. */
const SCREENSHOTS: Record<ScreenSelection, {type: string; format: ScreenshotFormat}> = {
  shown: {type: 'scr', format: 'standard'},
  '48': {type: 'scr5', format: 'standard'},
  '128': {type: 'scr7', format: 'standard'},
  giga: {type: 'giga', format: 'gigascreen'},
};

const SPECTRUM_SELECTIONS: ReadonlyArray<ScreenSelection> = ['shown', '48', '128', 'giga'];

/**
 * ZX-M8XXX in its player page, in a frame of its own. The player does the
 * whole start itself: it takes the release file whole (a ZIP, a disk, a tape),
 * picks what to run, and sets the machine and its interfaces up from the
 * release's hardware codes — the 48K or 128K, a Pentagon or a Scorpion, the
 * Beta Disk or +D or Opus, the AY, TurboSound, General Sound, SAA, Covox, a
 * joystick or a mouse. A SAM Coupé or Sinclair QL release it plays on a core
 * of that machine's own. It draws its own screen and a small bar under it
 * (sound, on-screen joystick and keyboard for phones), so the canvas of the
 * dialog stays unused.
 *
 * The frame is on this site's origin; it talks over postMessage all the same,
 * so the player could live anywhere.
 */
export class Zxm8Engine implements EmulatorEngine {
  readonly type: EmulatorType = 'zxm8';
  readonly rendersOwnUi = true;

  private frame: HTMLIFrameElement | null = null;
  private listener: ((e: MessageEvent) => void) | null = null;
  private pendingShot: ((blob: Blob | null) => void) | null = null;
  /** The SAM and the QL have screens of their own, which a .scr is not */
  private spectrumScreen = true;

  get screenSelections(): ReadonlyArray<ScreenSelection> {
    return this.spectrumScreen ? SPECTRUM_SELECTIONS : [];
  }

  start(
    _canvas: HTMLCanvasElement,
    fileUrl: string,
    container: HTMLElement,
    options: EmulatorStartOptions = {},
  ): Promise<void> {
    const name = fileUrl.toLowerCase();
    this.spectrumScreen = !options.hardware?.some(code => code === 'samcoupe' || code === 'sinclairql')
      && !/\.(sad|mdv|win)(\.zip)?$/.test(name);
    const query = new URLSearchParams({url: fileUrl});
    if (options.hardware?.length) {
      query.set('hw', options.hardware.join(','));
    }
    if (options.launchFilePath) {
      query.set('launch', options.launchFilePath);
    }
    // The dialog has Restart and Fullscreen; the player's bar keeps the rest
    const frame = document.createElement('iframe');
    frame.src = `${PLAYER_URL}?${query.toString()}`;
    frame.title = 'ZX-M8XXX';
    // Sound may start from the click that opened the dialog; fullscreen is
    // asked for by this page, a gamepad by the player
    frame.allow = 'autoplay; fullscreen; gamepad';
    // The dialog sizes the box; the player fits the picture in it
    frame.style.cssText = 'display:block;width:100%;height:100%;border:0;background:#000';
    container.appendChild(frame);
    this.frame = frame;

    return new Promise<void>((resolve, reject) => {
      this.listener = (e: MessageEvent) => {
        if (e.source !== frame.contentWindow || !e.data || typeof (e.data as PlayerMessage).zxm8 !== 'string') {
          return;
        }
        const msg = e.data as PlayerMessage;
        if (msg.zxm8 === 'key') {
          if (msg.key === 'F2') {
            options.onScreenshotKey?.();
          }
          return;
        }
        if (msg.zxm8 === 'screenshot') {
          this.pendingShot?.(msg.blob ?? null);
          this.pendingShot = null;
          return;
        }
        if (msg.kind === 'ready') {
          frame.focus();
          resolve();
        } else if (msg.kind === 'error') {
          const http = /HTTP (\d+)/.exec(msg.text ?? '');
          reject(http
            ? new EmulatorError('emulator.error.download', {status: Number(http[1])})
            : new Error(msg.text || 'The emulator could not start'));
        } else if (/^Downloading/.test(msg.text ?? '')) {
          options.onStatus?.('emulator.status.downloading');
        } else {
          const starting = /^Starting (.+?)…?$/.exec(msg.text ?? '');
          if (starting) {
            options.onStatus?.('emulator.status.starting', {name: starting[1]});
          }
        }
      };
      window.addEventListener('message', this.listener);
      frame.addEventListener('error', () => reject(new Error(`Failed to load ${PLAYER_URL}`)));
    });
  }

  /** Asked for from this page, which holds the click that allows it */
  setFullscreen(): void {
    void this.frame?.requestFullscreen?.().catch(() => undefined);
  }

  restart(): void {
    this.post({zxm8: 'restart'});
  }

  /** A Spectrum screen as a .scr, or both screens as a gigascreen */
  captureScreenshot(selection: ScreenSelection): Promise<EmulatorScreenshot | null> {
    if (!this.frame || !this.spectrumScreen) {
      return Promise.resolve(null);
    }
    const {type, format} = SCREENSHOTS[selection];
    return new Promise<EmulatorScreenshot | null>(resolve => {
      this.pendingShot = blob => resolve(blob ? {data: blob, format} : null);
      this.post({zxm8: 'screenshot', type});
    });
  }

  destroy(): void {
    if (this.listener) {
      window.removeEventListener('message', this.listener);
    }
    this.pendingShot?.(null);
    this.pendingShot = null;
    this.listener = null;
    // Taking the frame away stops the machine, its sound and its timers
    this.frame?.remove();
    this.frame = null;
  }

  private post(message: Record<string, unknown>): void {
    this.frame?.contentWindow?.postMessage(message, window.location.origin);
  }
}
