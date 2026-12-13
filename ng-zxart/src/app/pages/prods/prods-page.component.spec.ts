import {ComponentFixture, TestBed} from '@angular/core/testing';
import {ActivatedRoute, Params, Router} from '@angular/router';
import {BreakpointObserver} from '@angular/cdk/layout';
import {TranslateModule} from '@ngx-translate/core';
import {SvgIconRegistryService} from 'angular-svg-icon';
import {BehaviorSubject, of, Subject} from 'rxjs';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {BreadcrumbService} from '../../shared/services/breadcrumb.service';
import {CurrentUserService} from '../../shared/services/current-user.service';
import {ElementsService} from '../../shared/services/elements.service';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {ZxProdCategory} from '../../entities/zx-prods-category/models/zx-prod-category';
import {ZxProdCategoryDto} from '../../entities/zx-prods-category/models/zx-prod-category-dto';
import {ProdsPageComponent} from './prods-page.component';

const CATALOGUE_ID = 100;
const GAMES_ID = 92177;
const DEMOS_ID = 204819;

interface CategoryRequest {
  categoryId: number;
  reply: Subject<ZxProdCategory>;
}

function category(id: number, selected: Partial<ZxProdCategoryDto['selectorValues']> = {}): ZxProdCategory {
  return new ZxProdCategory({
    id,
    h1: `Category ${id}`,
    title: `Category ${id}`,
    structureType: 'zxProdCategory',
    prodsAmount: 500,
    selectorValues: {
      page: 1, letter: '', years: [], statuses: [], countries: [], hw: [], formats: [], releaseTypes: [],
      languages: [], releases: false, includeSubcategoriesProds: true,
      ...selected,
    },
  } as unknown as ZxProdCategoryDto);
}

describe('ProdsPageComponent', () => {
  let queryParams: BehaviorSubject<Params>;
  let requests: CategoryRequest[];
  let navigate: ReturnType<typeof vi.fn>;
  let fixture: ComponentFixture<ProdsPageComponent>;

  function open(params: Params, phone = false): void {
    queryParams = new BehaviorSubject<Params>(params);
    TestBed.configureTestingModule({
      imports: [ProdsPageComponent, TranslateModule.forRoot()],
      providers: [
        {provide: ActivatedRoute, useValue: {queryParams}},
        {provide: Router, useValue: {navigate}},
        {provide: CurrentUserService, useValue: {isAuthenticated$: of(false)}},
        {provide: BreadcrumbService, useValue: {setEntityTrail: () => undefined}},
        {provide: PageMetadataService, useValue: {applyPlainTitle: () => undefined}},
        {provide: SvgIconRegistryService, useValue: {loadSvg: () => undefined}},
        {provide: BreakpointObserver, useValue: {observe: () => of({matches: phone, breakpoints: {}})}},
        {
          provide: ElementsService,
          useValue: {
            getModel: (categoryId: number) => {
              const reply = new Subject<ZxProdCategory>();
              requests.push({categoryId, reply});
              return reply;
            },
          },
        },
      ],
    });
    TestBed.overrideComponent(ProdsPageComponent, {set: {template: '', imports: []}});
    fixture = TestBed.createComponent(ProdsPageComponent);
    fixture.detectChanges();
  }

  function answer(request: CategoryRequest, id: number, selected: Partial<ZxProdCategoryDto['selectorValues']> = {}): void {
    request.reply.next(category(id, selected));
    request.reply.complete();
  }

  beforeEach(() => {
    requests = [];
    navigate = vi.fn();
  });

  it('opens the catalogue root after a category that was opened first', () => {
    open({cat: String(GAMES_ID)});
    answer(requests[0], GAMES_ID);

    queryParams.next({});

    // Without an id the backend resolves the catalogue root by its type.
    expect(requests.map(request => request.categoryId)).toEqual([GAMES_ID, 0]);
  });

  it('opens the catalogue root again after browsing from it into a category', () => {
    open({});
    answer(requests[0], CATALOGUE_ID);
    queryParams.next({cat: String(GAMES_ID)});
    answer(requests[1], GAMES_ID);

    queryParams.next({});
    answer(requests[2], CATALOGUE_ID);

    expect(fixture.componentInstance.model.id).toBe(CATALOGUE_ID);
  });

  it('keeps the category opened first in filter and pagination links', () => {
    open({cat: String(GAMES_ID)});
    answer(requests[0], GAMES_ID);

    expect(fixture.componentInstance.paginationQueryParams['cat']).toBe(GAMES_ID);

    fixture.componentInstance.yearsChanged(['1987']);
    expect(navigate).toHaveBeenLastCalledWith([], expect.objectContaining({
      queryParams: {years: '1987', cat: GAMES_ID},
    }));
  });

  it('keeps the catalogue root free of a category in filter links', () => {
    open({});
    answer(requests[0], CATALOGUE_ID);

    fixture.componentInstance.yearsChanged(['1987']);
    expect(navigate).toHaveBeenLastCalledWith([], expect.objectContaining({queryParams: {years: '1987'}}));
  });

  it('ignores the answer for a category that has been left', () => {
    open({cat: String(GAMES_ID)});
    queryParams.next({cat: String(DEMOS_ID)});

    answer(requests[0], GAMES_ID);
    expect(fixture.componentInstance.loading).toBe(true);

    answer(requests[1], DEMOS_ID);
    expect(fixture.componentInstance.model.id).toBe(DEMOS_ID);
    expect(fixture.componentInstance.loading).toBe(false);
  });

  it('keeps the latest category when the answers arrive out of order', () => {
    open({cat: String(GAMES_ID)});
    queryParams.next({cat: String(DEMOS_ID)});

    answer(requests[1], DEMOS_ID);
    answer(requests[0], GAMES_ID);

    expect(fixture.componentInstance.model.id).toBe(DEMOS_ID);
  });

  it('on a phone starts with the filters folded away under one button', () => {
    open({}, true);
    answer(requests[0], CATALOGUE_ID);

    expect(fixture.componentInstance.filtersShown).toBe(false);
  });

  it('on a phone unfolds the filters on that button and folds them again', () => {
    open({}, true);
    answer(requests[0], CATALOGUE_ID);

    fixture.componentInstance.toggleFilters();
    expect(fixture.componentInstance.filtersShown).toBe(true);

    fixture.componentInstance.toggleFilters();
    expect(fixture.componentInstance.filtersShown).toBe(false);
  });

  it('on a computer always shows the filters', () => {
    open({});
    answer(requests[0], CATALOGUE_ID);

    expect(fixture.componentInstance.filtersShown).toBe(true);
  });

  it('counts the filters in use on the folding button, not the category, sorting or page', () => {
    open({cat: String(GAMES_ID), years: '1987,1988', hw: 'zxnext', letter: 'a', sorting: 'title,asc', page: '2'}, true);
    // the answer names the filters it was given, as the backend does
    answer(requests[0], GAMES_ID, {years: ['1987', '1988'], hw: ['zxnext'], letter: 'a', page: 2});

    expect(fixture.componentInstance.activeFiltersCount).toBe(3);
  });
});
