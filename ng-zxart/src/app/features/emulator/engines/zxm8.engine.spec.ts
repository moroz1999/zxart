import {afterEach, describe, expect, it, vi} from 'vitest';
import {EmulatorStartOptions, ScreenSelection} from './emulator-engine';
import {Zxm8Engine} from './zxm8.engine';

interface Started {
  engine: Zxm8Engine;
  frame: HTMLIFrameElement;
  posted: unknown[];
  ready: Promise<void>;
}

function start(fileUrl: string, options: EmulatorStartOptions = {}): Started {
  const engine = new Zxm8Engine();
  const container = document.createElement('div');
  document.body.appendChild(container);
  const ready = engine.start(document.createElement('canvas'), fileUrl, container, options);
  const frame = container.querySelector('iframe')!;
  const posted: unknown[] = [];
  vi.spyOn(frame.contentWindow!, 'postMessage').mockImplementation((message: unknown) => {
    posted.push(message);
  });
  return {engine, frame, posted, ready};
}

function fromPlayer(frame: HTMLIFrameElement, data: unknown): void {
  window.dispatchEvent(new MessageEvent('message', {data, source: frame.contentWindow}));
}

describe('Zxm8Engine', () => {
  let current: Started | null = null;

  afterEach(() => {
    current?.engine.destroy();
    current = null;
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('offers the shown screen, either screen page and both as a gigascreen for a Spectrum release', () => {
    current = start('/file/1/game.trd', {hardware: ['pentagon128']});

    expect(current.engine.screenSelections).toEqual(['shown', '48', '128', 'giga']);
  });

  it('offers no screenshot for a SAM Coupé or a Sinclair QL release', () => {
    current = start('/file/1/game.dsk', {hardware: ['samcoupe']});
    expect(current.engine.screenSelections).toEqual([]);
    current.engine.destroy();

    current = start('/file/2/game.mdv');
    expect(current.engine.screenSelections).toEqual([]);
  });

  const cases: Array<[ScreenSelection, string, string, number]> = [
    ['shown', 'scr', 'standard', 6912],
    ['48', 'scr5', 'standard', 6912],
    ['128', 'scr7', 'standard', 6912],
    ['giga', 'giga', 'gigascreen', 13824],
  ];
  for (const [selection, playerType, format, size] of cases) {
    it(`takes the "${selection}" screenshot from the player and uploads it as ${format}`, async () => {
      current = start('/file/1/game.trd');
      const {engine, frame, posted} = current;

      const shot = engine.captureScreenshot(selection);
      expect(posted).toEqual([{zxm8: 'screenshot', type: playerType}]);
      const blob = new Blob([new Uint8Array(size)]);
      fromPlayer(frame, {zxm8: 'screenshot', blob});

      await expect(shot).resolves.toEqual({data: blob, format});
    });
  }

  it('does not ask the player for a screenshot of a SAM Coupé', async () => {
    current = start('/file/1/game.mgt', {hardware: ['samcoupe']});

    await expect(current.engine.captureScreenshot('shown')).resolves.toBeNull();
    expect(current.posted).toEqual([]);
  });

  it('passes F2 pressed inside the player on to the page as the screenshot key', () => {
    const onScreenshotKey = vi.fn();
    current = start('/file/1/game.tap', {onScreenshotKey});

    fromPlayer(current.frame, {zxm8: 'key', key: 'F2'});

    expect(onScreenshotKey).toHaveBeenCalledTimes(1);
  });

  it('leaves the keyboard focus where the player has put it once the player is ready', async () => {
    current = start('/file/1/game.trd');
    const focusFrame = vi.spyOn(current.frame, 'focus');

    fromPlayer(current.frame, {zxm8: 'status', text: '', kind: 'ready'});
    await current.ready;

    expect(focusFrame).not.toHaveBeenCalled();
  });

  it('ignores a key message that did not come from its own player', () => {
    const onScreenshotKey = vi.fn();
    current = start('/file/1/game.tap', {onScreenshotKey});

    window.dispatchEvent(new MessageEvent('message', {data: {zxm8: 'key', key: 'F2'}, source: window}));

    expect(onScreenshotKey).not.toHaveBeenCalled();
  });
});
