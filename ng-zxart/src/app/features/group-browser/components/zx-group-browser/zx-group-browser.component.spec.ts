import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, Router} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {of} from 'rxjs';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ZxGroupBrowserComponent} from './zx-group-browser.component';
import {GroupBrowserService} from '../../services/group-browser.service';

describe('ZxGroupBrowserComponent', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('loads the selected letter and reloads when the letter changes', () => {
    const groupBrowserService = {
      getPaged: vi.fn(() => of({total: 0, items: []})),
      getFilterOptions: vi.fn(() => of({countries: [], cities: []})),
    };
    const emptyParams = convertToParamMap({});

    TestBed.configureTestingModule({
      imports: [ZxGroupBrowserComponent],
      providers: [
        {provide: GroupBrowserService, useValue: groupBrowserService},
        {provide: ActivatedRoute, useValue: {paramMap: of(emptyParams), queryParamMap: of(emptyParams)}},
        {provide: Router, useValue: {navigate: vi.fn()}},
        {provide: TranslateService, useValue: {currentLang: 'en'}},
      ],
    });
    TestBed.overrideComponent(ZxGroupBrowserComponent, {set: {template: ''}});

    const fixture = TestBed.createComponent(ZxGroupBrowserComponent);
    fixture.componentRef.setInput('letter', 'a');
    fixture.detectChanges();

    expect(groupBrowserService.getPaged).toHaveBeenLastCalledWith(
      0,
      0,
      50,
      'title,asc',
      '',
      null,
      null,
      'a',
      '',
      '',
    );
    expect(groupBrowserService.getFilterOptions).toHaveBeenLastCalledWith(0, 'a', '');

    fixture.componentRef.setInput('letter', 'b');
    fixture.detectChanges();

    expect(groupBrowserService.getPaged).toHaveBeenCalledTimes(2);
    expect(groupBrowserService.getPaged.mock.calls[1][7]).toBe('b');
    expect(groupBrowserService.getFilterOptions).toHaveBeenCalledTimes(2);
    expect(groupBrowserService.getFilterOptions.mock.calls[1][1]).toBe('b');
  });
});
