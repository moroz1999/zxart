import {APP_BASE_HREF} from '@angular/common';
import {HttpErrorResponse, HttpRequest, HttpResponse, provideHttpClient, withInterceptors} from '@angular/common/http';
import {DeferBlockBehavior, TestBed} from '@angular/core/testing';
import {provideNoopAnimations} from '@angular/platform-browser/animations';
import {provideRouter, RouteReuseStrategy} from '@angular/router';
import {RouterTestingHarness} from '@angular/router/testing';
import {TranslateModule} from '@ngx-translate/core';
import {SvgIconRegistryService} from 'angular-svg-icon';
import {of, throwError} from 'rxjs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {APP_ROUTES} from './app.routes';
import {CommentsListComponent} from './features/comments/components/comments-list/comments-list.component';
import {PictureGalleryService} from './features/picture-gallery/services/picture-gallery.service';
import {ZxProdHeroComponent} from './features/prod-details/components/zx-prod-hero/zx-prod-hero.component';
import {ProdCoreDto} from './features/prod-details/models/prod-core.dto';
import {ProdFileDto} from './features/prod-details/models/prod-file.dto';
import {RatingsListComponent} from './features/ratings/components/ratings-list/ratings-list.component';
import {ZxReleaseHeroComponent} from './features/release-details/components/zx-release-hero/zx-release-hero.component';
import {ReleaseDetailsDto} from './features/release-details/models/release-details.dto';
import {GALLERY_OPENER} from './shared/models/gallery-opener';
import {CurrentUserService} from './shared/services/current-user.service';
import {RootPrivilegeService} from './shared/services/root-privilege.service';
import {RecordRouteReuseStrategy} from './shared/utils/record-route-reuse.strategy';

function screenshot(id: number): ProdFileDto {
  return {
    id,
    title: `Screenshot ${id}`,
    fileName: `${id}.png`,
    author: null,
    imageUrl: `/thumb/${id}.png`,
    fullImageUrl: `/large/${id}.png`,
    downloadUrl: `/download/${id}.png`,
    isImage: true,
  };
}

function prodDetails(id: number) {
  return {
    elementId: id,
    title: `Production ${id}`,
    h1: `Production ${id}`,
    categoriesPaths: [],
    tags: [],
    generatedDescription: '',
    metadata: {
      title: `Production ${id}`,
      description: '',
      noIndex: false,
      openGraph: {},
      twitter: {},
      languageLinks: {},
      structuredData: null,
    },
    tabs: {
      hasReleases: false,
      hasScreenshots: true,
      hasCovers: false,
      hasMaps: false,
      hasRzx: false,
      hasPictures: false,
      hasTunes: false,
      hasArticles: false,
      hasMentions: false,
      hasSeriesProds: false,
      isInSeries: false,
      hasCompilations: false,
      hasDescription: false,
      hasInstructions: false,
      hasTextInstructions: false,
    },
  } satisfies Partial<ProdCoreDto>;
}

function releaseDetails(id: number) {
  return {
    id,
    title: `Release ${id}`,
    screenshots: [screenshot(id)],
    canReorderScreenshots: false,
    prod: {
      id: 42, title: 'Parent production', url: '/prod/42', categoriesPaths: [],
      year: 2000, authorNames: [], thumbnailUrl: null,
    },
    tabs: {hasScreenshots: true, hasCovers: false, hasPictures: false, hasInstructions: false, hasStructure: false},
  } satisfies Partial<ReleaseDetailsDto>;
}

function openedScreenshot(harness: RouterTestingHarness, selector: string): HTMLImageElement | undefined {
  return harness.routeNativeElement?.querySelector<HTMLImageElement>(`${selector} img`) ?? undefined;
}

async function openPage(harness: RouterTestingHarness, url: string): Promise<void> {
  await harness.navigateByUrl(url);
  await harness.fixture.whenStable();
  harness.detectChanges();
}

describe('navigation between records on guarded entity routes', () => {
  const requests: HttpRequest<unknown>[] = [];

  beforeEach(() => {
    requests.length = 0;
    vi.stubGlobal('IntersectionObserver', class {
      private readonly targets = new Set<Element>();

      constructor(private readonly callback: IntersectionObserverCallback) {}

      observe(target: Element): void {
        this.targets.add(target);
        queueMicrotask(() => {
          if (this.targets.has(target)) {
            this.callback([{target, isIntersecting: true} as IntersectionObserverEntry], this as unknown as IntersectionObserver);
          }
        });
      }

      unobserve(target: Element): void {
        this.targets.delete(target);
      }

      disconnect(): void {
        this.targets.clear();
      }
    });

    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      imports: [TranslateModule.forRoot()],
      providers: [
        {provide: APP_BASE_HREF, useValue: '/'},
        {provide: CurrentUserService, useValue: {user$: of({id: null, userName: 'anonymous'})}},
        {provide: RootPrivilegeService, useValue: {has: () => of(true)}},
        {provide: SvgIconRegistryService, useValue: {loadSvg: () => undefined, getSvgByName: () => undefined}},
        {provide: PictureGalleryService, useValue: {loadItems: vi.fn(), open: vi.fn()}},
        {provide: GALLERY_OPENER, useExisting: PictureGalleryService},
        provideRouter(APP_ROUTES),
        {provide: RouteReuseStrategy, useClass: RecordRouteReuseStrategy},
        provideNoopAnimations(),
        provideHttpClient(withInterceptors([request => {
          requests.push(request);
          const id = Number(request.params.get('id'));
          switch (request.url) {
            case '/prod-details/':
              return of(new HttpResponse({body: prodDetails(id)}));
            case '/prod-screenshots/':
              return of(new HttpResponse({body: {files: [screenshot(id)]}}));
            case '/release-details/':
              return of(new HttpResponse({body: releaseDetails(id)}));
            case '/user-groups-data/':
              return of(new HttpResponse({body: [42, 43].map(groupId => ({
                id: groupId, groupName: `User group ${groupId}`, description: '', membersCount: 0,
              }))}));
            case '/element-privileges/':
              return of(new HttpResponse({body: {publicReceive: false}}));
            default:
              return throwError(() => new HttpErrorResponse({url: request.urlWithParams, status: 404}));
          }
        }])),
      ],
    });
    for (const component of [ZxProdHeroComponent, ZxReleaseHeroComponent, RatingsListComponent, CommentsListComponent]) {
      TestBed.overrideComponent(component, {set: {template: ''}});
    }
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('updates the visible gallery when navigating between productions with screenshots', async () => {
    const harness = await RouterTestingHarness.create();
    const screenshots = 'zx-prod-screenshots-section';

    await openPage(harness, '/prod/42');
    expect(openedScreenshot(harness, screenshots)?.getAttribute('src')).toBe('/thumb/42.png');

    await openPage(harness, '/prod/43');
    expect(requests.filter(request => request.url === '/prod-screenshots/').map(request => request.params.get('id')))
      .toEqual(['42', '43']);
    expect(openedScreenshot(harness, screenshots)?.getAttribute('src')).toBe('/thumb/43.png');
  });

  it('preserves the production gallery when opening a tab of the same production', async () => {
    const harness = await RouterTestingHarness.create();
    const screenshots = 'zx-prod-screenshots-section';

    await openPage(harness, '/prod/42');
    const firstScreenshot = openedScreenshot(harness, screenshots);
    expect(firstScreenshot).toBeDefined();

    await openPage(harness, '/prod/42/discussion');
    expect(openedScreenshot(harness, screenshots)).toBe(firstScreenshot);
    expect(requests.filter(request => request.url === '/prod-screenshots/')).toHaveLength(1);
  });

  it('updates the visible gallery when navigating between releases with screenshots', async () => {
    const harness = await RouterTestingHarness.create();
    const screenshots = 'zx-release-screenshots-section';

    await openPage(harness, '/release/42');
    expect(openedScreenshot(harness, screenshots)?.getAttribute('src')).toBe('/thumb/42.png');

    await openPage(harness, '/release/43');
    expect(requests.filter(request => request.url === '/release-details/').map(request => request.params.get('id')))
      .toEqual(['42', '43']);
    expect(openedScreenshot(harness, screenshots)?.getAttribute('src')).toBe('/thumb/43.png');
  });

  it('updates the form when navigating between user group records', async () => {
    const harness = await RouterTestingHarness.create();
    const groupName = () => harness.routeNativeElement?.querySelector<HTMLInputElement>('#group-name input')?.value;

    await openPage(harness, '/manage/user-groups/42');
    expect(groupName()).toBe('User group 42');

    await openPage(harness, '/manage/user-groups/43');
    expect(groupName()).toBe('User group 43');
  });
});
