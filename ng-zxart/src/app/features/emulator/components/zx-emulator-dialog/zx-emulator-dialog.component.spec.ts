import {TestBed} from '@angular/core/testing';
import {DIALOG_DATA, DialogRef} from '@angular/cdk/dialog';
import {TranslateModule} from '@ngx-translate/core';
import {SvgIconRegistryService} from 'angular-svg-icon';
import {of} from 'rxjs';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {EmulatorDialogData, ZxEmulatorDialogComponent} from './zx-emulator-dialog.component';
import {EmulatorScreenshotService} from '../../services/emulator-screenshot.service';
import {AnalyticsService} from '../../../../shared/services/analytics.service';

function render(data: Partial<EmulatorDialogData>) {
  const requestFullscreen = vi.fn().mockResolvedValue(undefined);
  Element.prototype.requestFullscreen = requestFullscreen;
  const dialogRef = {close: vi.fn()};
  TestBed.configureTestingModule({
    imports: [ZxEmulatorDialogComponent, TranslateModule.forRoot()],
    providers: [
      {provide: DIALOG_DATA, useValue: {emulatorType: 'zxm8', fileUrl: '/file/1/game.tap', ...data}},
      {provide: DialogRef, useValue: dialogRef},
      {provide: EmulatorScreenshotService, useValue: {upload: vi.fn()}},
      {provide: AnalyticsService, useValue: {reachGoal: vi.fn()}},
      {provide: SvgIconRegistryService, useValue: {loadSvg: vi.fn(), getSvgByName: vi.fn().mockReturnValue(of(undefined))}},
    ],
  });
  const fixture = TestBed.createComponent(ZxEmulatorDialogComponent);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  return {fixture, host, dialogRef, requestFullscreen};
}

describe('ZxEmulatorDialogComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    document.body.innerHTML = '';
  });

  it('has no title, and its close button floats over the emulator', () => {
    const {host} = render({});

    expect(host.querySelector('.zx-dialog__header')).toBeNull();
    expect(host.querySelector('.zx-emulator-dialog__canvas-wrap zx-close-button')).not.toBeNull();
  });

  it('on a phone shows the emulator alone, with nothing but a close button around it', () => {
    const {host} = render({immersive: true});

    expect(host.querySelector('.zx-emulator-dialog__footer')).toBeNull();
    expect(host.querySelector('iframe')).not.toBeNull();
    expect(host.querySelector('zx-close-button')).not.toBeNull();
  });

  it('on a phone asks the browser for the full screen as it opens', () => {
    const {host, requestFullscreen} = render({immersive: true});

    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    expect(requestFullscreen.mock.contexts[0]).toBe(host);
  });

  it('on a phone closes from its close button', () => {
    const {host, dialogRef} = render({immersive: true});

    host.querySelector<HTMLButtonElement>('zx-close-button button')!.click();

    expect(dialogRef.close).toHaveBeenCalled();
  });

  it('on a computer keeps its controls under the emulator, and leaves the full screen to the person', () => {
    const {host, requestFullscreen} = render({});

    expect(host.querySelector('.zx-emulator-dialog__footer')).not.toBeNull();
    expect(requestFullscreen).not.toHaveBeenCalled();
  });
});
