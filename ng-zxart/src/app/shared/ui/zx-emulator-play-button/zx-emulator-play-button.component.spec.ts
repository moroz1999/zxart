import {TestBed} from '@angular/core/testing';
import {SvgIconRegistryService} from 'angular-svg-icon';
import {of} from 'rxjs';
import {describe, expect, it, vi} from 'vitest';
import {EmulatorModalService} from '../../../features/emulator/services/emulator-modal.service';
import {ZxEmulatorPlayButtonComponent} from './zx-emulator-play-button.component';

describe('ZxEmulatorPlayButtonComponent', () => {
  it('hands the emulator every file the release can be started from', () => {
    const open = vi.fn();
    TestBed.configureTestingModule({
      imports: [ZxEmulatorPlayButtonComponent],
      providers: [
        {provide: EmulatorModalService, useValue: {open}},
        {provide: SvgIconRegistryService, useValue: {loadSvg: vi.fn(), getSvgByName: () => of(undefined)}},
      ],
    });
    const launchFiles = [
      {path: 'part1.tap', playUrl: '/play/1/part1.tap'},
      {path: 'part2.tap', playUrl: '/play/1/part2.tap'},
    ];
    const fixture = TestBed.createComponent(ZxEmulatorPlayButtonComponent);
    fixture.componentRef.setInput('isPlayable', true);
    fixture.componentRef.setInput('isDownloadable', true);
    fixture.componentRef.setInput('playUrl', '/play/1');
    fixture.componentRef.setInput('emulatorType', 'zxm8');
    fixture.componentRef.setInput('launchFiles', launchFiles);
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();

    expect(open).toHaveBeenCalledWith(expect.objectContaining({launchFiles}));
  });
});
