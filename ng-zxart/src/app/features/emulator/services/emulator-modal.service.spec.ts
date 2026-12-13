import {Subject} from 'rxjs';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Dialog} from '@angular/cdk/dialog';
import {EmulatorModalService} from './emulator-modal.service';
import {PHONE_SCREEN_QUERY} from '../models/phone-screen';

/** Stubs the media query a phone is told by. */
function stubPhone(isPhone: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === PHONE_SCREEN_QUERY ? isPhone : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function openEmulator() {
  const open = vi.fn().mockReturnValue({closed: new Subject<void>()});
  const service = new EmulatorModalService({open} as unknown as Dialog);
  service.open({emulatorType: 'zxm8', fileUrl: '/file/1/game.tap'});
  const [, config] = open.mock.calls[0] as [unknown, {data: {immersive?: boolean}; panelClass: string | string[]}];
  return config;
}

describe('EmulatorModalService', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('opens the emulator over the whole screen on a phone', () => {
    stubPhone(true);

    const config = openEmulator();

    expect(config.data.immersive).toBe(true);
    expect(config.panelClass).toContain('zx-emulator-immersive');
  });

  it('opens the emulator as a dialog on a computer', () => {
    stubPhone(false);

    const config = openEmulator();

    expect(config.data.immersive).toBeFalsy();
    expect(config.panelClass).not.toContain('zx-emulator-immersive');
  });
});
