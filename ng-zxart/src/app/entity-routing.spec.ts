import {APP_BASE_HREF, Location} from '@angular/common';
import {HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse, provideHttpClient, withInterceptors} from '@angular/common/http';
import {Component} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {provideRouter, Router, Routes} from '@angular/router';
import {RouterTestingHarness} from '@angular/router/testing';
import {TranslateModule} from '@ngx-translate/core';
import {firstValueFrom, of, ReplaySubject, throwError} from 'rxjs';
import {afterEach, describe, expect, it} from 'vitest';
import {APP_ROUTES} from './app.routes';
import {editPrivilegeGuard} from './shared/guards/edit-privilege.guard';
import {CurrentUserService} from './shared/services/current-user.service';
import {RootPrivilegeService} from './shared/services/root-privilege.service';

@Component({selector: 'zx-route-probe', standalone: true, template: 'Page opened'})
class RouteProbeComponent {}

function routesWithPageProbes(routes: Routes): Routes {
  return routes.map(route => {
    const children = route.children ? routesWithPageProbes(route.children) : undefined;
    if (route.loadComponent && (route.path?.includes(':id') || route.path === '' || route.path === 'geo')) {
      return {...route, children, loadComponent: undefined, component: RouteProbeComponent};
    }
    return {...route, children};
  });
}

function configureRoutes(respond: HttpInterceptorFn, mayManage = true): HttpRequest<unknown>[] {
  const requests: HttpRequest<unknown>[] = [];
  TestBed.configureTestingModule({
    imports: [TranslateModule.forRoot()],
    providers: [
      {provide: APP_BASE_HREF, useValue: '/'},
      {provide: CurrentUserService, useValue: {user$: of({id: 20, userName: 'visitor'})}},
      {provide: RootPrivilegeService, useValue: {has: () => of(mayManage)}},
      provideRouter(routesWithPageProbes(APP_ROUTES)),
      provideHttpClient(withInterceptors([(request, next) => {
        requests.push(request);
        return respond(request, next);
      }])),
    ],
  });
  return requests;
}

function rejectRequest(request: HttpRequest<unknown>, status = 404) {
  return throwError(() => new HttpErrorResponse({url: request.urlWithParams, status}));
}

function expectNotFound(harness: RouterTestingHarness, url: string): void {
  expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('common.not-found');
  expect(harness.routeNativeElement?.textContent).not.toContain('Page opened');
  expect(TestBed.inject(Location).path()).toBe(url);
}

describe('entity routes', () => {
  afterEach(() => TestBed.resetTestingModule());

  it.each([
    ['/prod/42/releases', '/prod-details/'],
    ['/release/42', '/release-details/'],
    ['/author/42', '/author-details/'],
    ['/group/42', '/group-details/'],
    ['/party/42', '/party-details/'],
    ['/picture/42', '/picture-details/'],
    ['/tune/42', '/tune-details/'],
    ['/press/42', '/press-details/'],
    ['/prods/tags/42', '/tag-details/'],
    ['/pictures/tags/42', '/tag-details/'],
    ['/music/tags/42', '/tag-details/'],
  ])('opens the shared 404 for %s after only the primary request', async (url, endpoint) => {
    const requests = configureRoutes(request => rejectRequest(request));
    const harness = await RouterTestingHarness.create(url);

    expectNotFound(harness, url);
    expect(requests.map(request => request.url)).toEqual([endpoint]);
    expect(requests[0].params.get('id')).toBe('42');
  });

  it('keeps the original address when the initial entity request returns 404', async () => {
    const url = '/prod/42/releases';
    const previousUrl = document.location.href;
    history.replaceState(null, '', url);
    try {
      const requests = configureRoutes(request => rejectRequest(request));
      const harness = await RouterTestingHarness.create(url);

      expectNotFound(harness, url);
      expect(requests.map(request => request.url)).toEqual(['/prod-details/']);
    } finally {
      history.replaceState(null, '', previousUrl);
    }
  });

  it('waits for the upcoming production before requesting its sections', async () => {
    const detailsRequested = new ReplaySubject<void>(1);
    const detailsResponse = new ReplaySubject<HttpResponse<unknown>>(1);
    const requests = configureRoutes(request => {
      if (request.url === '/prod-details/') {
        detailsRequested.next();
        return detailsResponse;
      }
      return of(new HttpResponse({body: {files: []}}));
    });
    const harness = await RouterTestingHarness.create();
    const navigation = harness.navigateByUrl('/prod/42');
    await firstValueFrom(detailsRequested);
    const requestedBeforeSuccess = requests.map(request => request.url);
    const pageBeforeSuccess = harness.routeNativeElement?.textContent;
    detailsResponse.next(new HttpResponse({body: {elementId: 42, tabs: {hasScreenshots: true}}}));
    detailsResponse.complete();
    await navigation;

    expect(requestedBeforeSuccess).toEqual(['/prod-details/']);
    expect(pageBeforeSuccess).toBeUndefined();
    expect(harness.routeNativeElement?.textContent).toContain('Page opened');
    expect(requests.filter(request => request.url === '/prod-details/')).toHaveLength(1);
  });

  it('treats a missing entity on an edit route as 404', async () => {
    const url = '/prod/42/edit';
    const requests = configureRoutes(request => rejectRequest(request));
    const harness = await RouterTestingHarness.create(url);

    expectNotFound(harness, url);
    expect(requests.map(request => request.url)).toEqual(['/element-privileges/']);
  });

  it('declares the allowed entity types on every privilege-guarded form route', () => {
    const collect = (routes: Routes): Routes => routes.flatMap(route => [route, ...collect(route.children ?? [])]);
    const guarded = collect(APP_ROUTES).filter(route => route.canActivate?.includes(editPrivilegeGuard));

    expect(guarded.length).toBeGreaterThan(0);
    const missing = guarded
      .filter(route => !Array.isArray(route.data?.['entityTypes']) || route.data['entityTypes'].length === 0)
      .map(route => route.path);
    expect(missing).toEqual([]);
  });

  it.each([
    ['/author/42/pictures/add', 'author,authorAlias'],
    ['/author/42/music/add', 'author,authorAlias'],
    ['/author/42/prods/add', 'author,authorAlias'],
    ['/author/42/aliases/add', 'author'],
    ['/author/42/edit', 'author'],
    ['/author/42/join', 'author'],
    ['/author-alias/42/edit', 'authorAlias'],
    ['/author-alias/42/join', 'authorAlias'],
    ['/group/42/prods/add', 'group,groupAlias'],
    ['/group/42/join', 'group'],
    ['/group-alias/42/edit', 'groupAlias'],
    ['/party/42/pictures/add', 'party'],
    ['/prod/42/releases/add', 'zxProd'],
    ['/prod/42/split', 'zxProd'],
    ['/release/42/edit', 'zxRelease'],
    ['/picture/42/edit', 'zxPicture'],
    ['/tune/42/edit', 'zxMusic'],
    ['/press/42/ai', 'pressArticle'],
  ])('opens %s only for an element of the types %s', async (url, types) => {
    const requests = configureRoutes(request => {
      const privileges = (request.params.get('privileges') ?? '').split(',');
      return of(new HttpResponse({status: 200, body: Object.fromEntries(privileges.map(name => [name, true]))}));
    });
    const harness = await RouterTestingHarness.create(url);

    const privilegeRequest = requests.find(request => request.url === '/element-privileges/');
    expect(privilegeRequest?.params.get('type')).toBe(types);
    expect(harness.routeNativeElement?.textContent).toContain('Page opened');
  });

  it.each(['/geo/country/42', '/geo/city/42', '/manage/hardware/42'])(
    'does not mount %s when its entity is missing',
    async url => {
      const requests = configureRoutes(request => rejectRequest(request));
      const harness = await RouterTestingHarness.create(url);

      expectNotFound(harness, url);
      expect(requests).toHaveLength(1);
    },
  );

  it('does not request works for a playlist absent from the current user’s list', async () => {
    const url = '/playlist/42';
    const requests = configureRoutes(request => request.url === '/playlists-data/'
      ? of(new HttpResponse({body: {playlists: []}}))
      : rejectRequest(request));
    const harness = await RouterTestingHarness.create(url);

    expectNotFound(harness, url);
    expect(requests).toHaveLength(1);
  });

  it('renders a loading error when the entity request fails with 500', async () => {
    const requests = configureRoutes(request => rejectRequest(request, 500));
    const harness = await RouterTestingHarness.create('/prod/42');

    const heading = harness.routeNativeElement?.querySelector('h1')?.textContent?.trim();
    expect(heading).toBeTruthy();
    expect(heading).not.toBe('common.not-found');
    expect(harness.routeNativeElement?.textContent).not.toContain('Page opened');
    expect(requests.map(request => request.url)).toEqual(['/prod-details/']);
  });

  it('keeps entity data private when a management privilege is denied', async () => {
    const requests = configureRoutes(request => rejectRequest(request), false);
    await RouterTestingHarness.create('/manage/hardware/42');

    expect(TestBed.inject(Router).url).toBe('/');
    expect(requests).toEqual([]);
  });
});
