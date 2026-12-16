import {OverlayContainer} from '@angular/cdk/overlay';
import {TestBed} from '@angular/core/testing';
import {NoopAnimationsModule} from '@angular/platform-browser/animations';
import {TranslateModule} from '@ngx-translate/core';
import {SvgIconRegistryService} from 'angular-svg-icon';
import {of} from 'rxjs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {EntityLookupApiService} from '../../api/entity-lookup-api.service';
import {ZxMultiEntityAutocompleteComponent} from './zx-multi-entity-autocomplete.component';

/** Stands for the icon registry: an icon is an svg carrying its own name. */
function namedSvg(name: string): SVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('data-icon', name);
  return svg;
}

describe('ZxMultiEntityAutocompleteComponent', () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('tells a production from a release of the same name by their icons', () => {
    const found = [
      {id: 1, title: 'Elite', type: 'zxProd'},
      {id: 2, title: 'Elite', type: 'zxRelease'},
    ];
    TestBed.configureTestingModule({
      imports: [ZxMultiEntityAutocompleteComponent, NoopAnimationsModule, TranslateModule.forRoot()],
      providers: [
        {provide: EntityLookupApiService, useValue: {lookup: () => of(found)}},
        {
          provide: SvgIconRegistryService,
          useValue: {
            loadSvg: (_url: string, name: string) => of(namedSvg(name)),
            getSvgByName: (name: string) => of(namedSvg(name)),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(ZxMultiEntityAutocompleteComponent);
    fixture.componentRef.setInput('types', 'zxProd,zxRelease');
    fixture.detectChanges();

    fixture.componentInstance.onQueryChange('elite');
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    const options = [...TestBed.inject(OverlayContainer).getContainerElement().querySelectorAll('.zx-mea__option')];
    const icons = options.map(option => option.querySelector('svg')?.getAttribute('data-icon'));
    expect(options.map(option => option.textContent?.trim())).toEqual(['Elite', 'Elite']);
    expect(icons.every(Boolean)).toBe(true);
    expect(new Set(icons).size).toBe(2);
  });
});
