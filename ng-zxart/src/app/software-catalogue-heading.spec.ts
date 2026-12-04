import {APP_BASE_HREF} from '@angular/common';
import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting} from '@angular/common/http/testing';
import {provideNoopAnimations} from '@angular/platform-browser/animations';
import {provideRouter} from '@angular/router';
import {RouterTestingHarness} from '@angular/router/testing';
import {TranslateModule} from '@ngx-translate/core';
import {SvgIconRegistryService} from 'angular-svg-icon';
import {of} from 'rxjs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {APP_ROUTES} from './app.routes';
import {ZxProdCategory} from './entities/zx-prods-category/models/zx-prod-category';
import {ZxProdCategoryDto} from './entities/zx-prods-category/models/zx-prod-category-dto';
import {BreadcrumbService} from './shared/services/breadcrumb.service';
import {CurrentUserService} from './shared/services/current-user.service';
import {ElementsService} from './shared/services/elements.service';

const GAMES_ID = 92177;
const ARCADE_ID = 92178;

/** The backend marks the whole chain down to the browsed category as selected. */
function catalogue(id: number): ZxProdCategory {
  return new ZxProdCategory({
    id,
    h1: '',
    title: '',
    structureType: 'zxProdCategory',
    prodsAmount: 0,
    categoriesSelector: [{
      id: GAMES_ID,
      name: 'Games',
      selected: id === GAMES_ID || id === ARCADE_ID,
      children: [{id: ARCADE_ID, name: 'Arcade', selected: id === ARCADE_ID}],
    }],
    selectorValues: {
      page: 1, letter: '', years: [], statuses: [], countries: [], hw: [], formats: [], releaseTypes: [],
      languages: [], releases: false, includeSubcategoriesProds: true,
    },
  } as unknown as ZxProdCategoryDto);
}

describe('heading of the software catalogue', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    });
    Element.prototype.scrollIntoView = vi.fn();
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        {provide: APP_BASE_HREF, useValue: '/'},
        {provide: CurrentUserService, useValue: {user$: of({id: null}), isAuthenticated$: of(false)}},
        {provide: SvgIconRegistryService, useValue: {loadSvg: () => undefined, getSvgByName: () => undefined}},
        {provide: ElementsService, useValue: {getModel: (id: number) => of(catalogue(id))}},
        provideRouter(APP_ROUTES),
        provideNoopAnimations(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('names the browsed category with the first render and the section at the root', async () => {
    const setEntityTrail = vi.spyOn(TestBed.inject(BreadcrumbService), 'setEntityTrail');
    const harness = await RouterTestingHarness.create();
    const heading = () => harness.routeNativeElement?.querySelector('h1')?.textContent?.trim();

    await harness.navigateByUrl(`/prods?cat=${ARCADE_ID}`);
    expect(heading()).toBe('Arcade');
    expect(setEntityTrail).toHaveBeenLastCalledWith({
      items: [
        {title: 'menu.software', url: '/prods'},
        {title: 'Games', url: '/prods', queryParams: {cat: GAMES_ID}},
      ],
      currentTitle: 'Arcade',
    });

    await harness.navigateByUrl(`/prods?cat=${GAMES_ID}`);
    expect(heading()).toBe('Games');

    await harness.navigateByUrl('/prods');
    expect(heading()).toBe('menu.software');
  });
});
