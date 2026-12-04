import {APP_BASE_HREF} from '@angular/common';
import {HttpErrorResponse, HttpRequest, HttpResponse, provideHttpClient, withInterceptors} from '@angular/common/http';
import {TestBed} from '@angular/core/testing';
import {provideNoopAnimations} from '@angular/platform-browser/animations';
import {provideRouter, RouteReuseStrategy} from '@angular/router';
import {RouterTestingHarness} from '@angular/router/testing';
import {TranslateModule} from '@ngx-translate/core';
import {SvgIconRegistryService} from 'angular-svg-icon';
import {of, throwError} from 'rxjs';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {APP_ROUTES} from './app.routes';
import {ZxAuthorDetailsComponent} from './features/author-details/components/zx-author-details/zx-author-details.component';
import {ZxGroupDetailsComponent} from './features/group-details/components/zx-group-details/zx-group-details.component';
import {ZxPartyDetailsComponent} from './features/party-details/components/zx-party-details/zx-party-details.component';
import {ZxPictureDetailsComponent} from './features/picture-details/components/zx-picture-details/zx-picture-details.component';
import {ZxPressDetailsComponent} from './features/press-details/components/zx-press-details/zx-press-details.component';
import {ZxProdDetailsComponent} from './features/prod-details/components/zx-prod-details/zx-prod-details.component';
import {ZxReleaseDetailsComponent} from './features/release-details/components/zx-release-details/zx-release-details.component';
import {ZxTuneDetailsComponent} from './features/tune-details/components/zx-tune-details/zx-tune-details.component';
import {CurrentUserService} from './shared/services/current-user.service';
import {RecordRouteReuseStrategy} from './shared/utils/record-route-reuse.strategy';

/** The fields any entity page needs to name itself, its metadata and its trail. */
function record(id: number) {
  const title = `Record ${id}`;
  return {
    id,
    elementId: id,
    title,
    h1: title,
    shortTitle: title,
    breadcrumbs: [],
    categoriesPaths: [],
    authors: [],
    people: [],
    groups: [],
    software: [],
    pictures: [],
    tunes: [],
    parties: [],
    publication: null,
    externalLink: '',
    year: '2000',
    prod: {id: 1, title: 'Parent production', url: '/prod/1', categoriesPaths: []},
    metadata: {
      title, description: '', noIndex: false, openGraph: {}, twitter: {}, languageLinks: {}, structuredData: null,
    },
  };
}

describe('heading of entity pages', () => {
  const requests: HttpRequest<unknown>[] = [];

  beforeEach(() => {
    requests.length = 0;
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        {provide: APP_BASE_HREF, useValue: '/'},
        {provide: CurrentUserService, useValue: {user$: of({id: null, userName: 'anonymous'})}},
        {provide: SvgIconRegistryService, useValue: {loadSvg: () => undefined, getSvgByName: () => undefined}},
        provideRouter(APP_ROUTES),
        {provide: RouteReuseStrategy, useClass: RecordRouteReuseStrategy},
        provideNoopAnimations(),
        provideHttpClient(withInterceptors([request => {
          requests.push(request);
          return request.url.endsWith('-details/')
            ? of(new HttpResponse({body: record(Number(request.params.get('id')))}))
            : throwError(() => new HttpErrorResponse({url: request.urlWithParams, status: 404}));
        }])),
      ],
    });
    // The page names itself from its own data, so its heading must not depend
    // on anything the details below it render.
    for (const component of [
      ZxAuthorDetailsComponent, ZxGroupDetailsComponent, ZxPartyDetailsComponent, ZxPictureDetailsComponent,
      ZxPressDetailsComponent, ZxProdDetailsComponent, ZxReleaseDetailsComponent, ZxTuneDetailsComponent,
    ]) {
      TestBed.overrideComponent(component, {set: {template: ''}});
    }
  });

  afterEach(() => TestBed.resetTestingModule());

  it.each(['author', 'group', 'party', 'picture', 'press', 'prod', 'release', 'tune'])(
    'renders the title of the opened %s with the page itself',
    async section => {
      const harness = await RouterTestingHarness.create();
      const heading = () => harness.routeNativeElement?.querySelector('h1')?.textContent;

      await harness.navigateByUrl(`/${section}/42`);
      expect(heading()).toBe('Record 42');

      await harness.navigateByUrl(`/${section}/43`);
      expect(heading()).toBe('Record 43');

      expect(requests.filter(request => request.url === `/${section}-details/`).map(request => request.params.get('id')))
        .toEqual(['42', '43']);
    },
  );
});
