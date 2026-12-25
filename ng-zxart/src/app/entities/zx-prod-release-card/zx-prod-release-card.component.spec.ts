import {TestBed} from '@angular/core/testing';
import {BreakpointObserver} from '@angular/cdk/layout';
import {provideNoopAnimations} from '@angular/platform-browser/animations';
import {provideRouter} from '@angular/router';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting} from '@angular/common/http/testing';
import {TranslateModule} from '@ngx-translate/core';
import {SvgIconRegistryService} from 'angular-svg-icon';
import {of} from 'rxjs';
import {describe, expect, it, vi} from 'vitest';
import {EmulatorModalService} from '../../features/emulator/services/emulator-modal.service';
import {release} from '../../features/prod-details/models/prod-release.fixture';
import {VoteService} from '../../shared/services/vote.service';
import {ZxProdReleaseCardComponent} from './zx-prod-release-card.component';

const launchFiles = [
  {path: 'part1.tap', playUrl: '/play/7/part1.tap'},
  {path: 'part2.tap', playUrl: '/play/7/part2.tap'},
];

/** A release card on a screen that can or cannot hover. */
function render(canHover: boolean) {
  const open = vi.fn();
  TestBed.configureTestingModule({
    imports: [ZxProdReleaseCardComponent, TranslateModule.forRoot()],
    providers: [
      provideNoopAnimations(),
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {provide: EmulatorModalService, useValue: {open}},
      {provide: VoteService, useValue: {send: () => of(null)}},
      {provide: SvgIconRegistryService, useValue: {loadSvg: () => undefined, getSvgByName: () => of(undefined)}},
      {provide: BreakpointObserver, useValue: {isMatched: (query: string) => query === '(hover: none)' && !canHover}},
    ],
  });
  const fixture = TestBed.createComponent(ZxProdReleaseCardComponent);
  fixture.componentRef.setInput('release', release(7, {playUrl: '/play/7', launchFiles}));
  fixture.componentRef.setInput('canUploadScreenshot', false);
  fixture.detectChanges();
  return {host: fixture.nativeElement as HTMLElement, open};
}

function playButton(host: HTMLElement): HTMLElement | undefined {
  return [...host.querySelectorAll('zx-button')].find(button => button.textContent?.includes('release-row.play')) as HTMLElement | undefined;
}

describe('ZxProdReleaseCardComponent', () => {
  it('on a touch screen offers to play the release without anything to hover over', () => {
    const {host} = render(false);

    expect(playButton(host)).toBeDefined();
  });

  it('on a touch screen starts the emulator from the card', () => {
    const {host, open} = render(false);

    (playButton(host)?.querySelector('button') as HTMLElement).click();

    expect(open).toHaveBeenCalledWith(expect.objectContaining({fileUrl: '/play/7'}));
  });

  it('hands the emulator every file the release can be started from', () => {
    const {host, open} = render(false);

    (playButton(host)?.querySelector('button') as HTMLElement).click();

    expect(open).toHaveBeenCalledWith(expect.objectContaining({launchFiles}));
  });

  it('with a mouse keeps the card quiet until the pointer comes over it', () => {
    const {host} = render(true);

    expect(playButton(host)).toBeUndefined();
  });
});
