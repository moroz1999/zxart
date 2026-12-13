import {TestBed} from '@angular/core/testing';
import {BreakpointObserver} from '@angular/cdk/layout';
import {provideRouter} from '@angular/router';
import {of} from 'rxjs';
import {describe, expect, it} from 'vitest';
import {ZxPaginationComponent} from './zx-pagination.component';

/** The page numbers and dots a pagination shows, left to right. */
function shown(currentPage: number, pagesAmount: number, phone: boolean, visibleAmount = 1): string[] {
  TestBed.configureTestingModule({
    imports: [ZxPaginationComponent],
    providers: [
      provideRouter([]),
      {provide: BreakpointObserver, useValue: {observe: () => of({matches: phone, breakpoints: {}})}},
    ],
  });
  const fixture = TestBed.createComponent(ZxPaginationComponent);
  fixture.componentRef.setInput('pagesAmount', pagesAmount);
  fixture.componentRef.setInput('currentPage', currentPage);
  fixture.componentRef.setInput('visibleAmount', visibleAmount);
  fixture.detectChanges();
  return fixture.componentInstance.pageItems.map(item => item.text);
}

describe('ZxPaginationComponent', () => {
  it('on a phone keeps to one line: the first, the current and the last page', () => {
    expect(shown(20, 40, true)).toEqual(['1', '...', '20', '...', '40']);
  });

  it('on a phone shows the first three pages at the start', () => {
    expect(shown(1, 40, true)).toEqual(['1', '2', '3', '...', '40']);
  });

  it('on a phone shows the last three pages at the end', () => {
    expect(shown(40, 40, true)).toEqual(['1', '...', '38', '39', '40']);
  });

  it('on a phone ignores a wider window asked for by the page', () => {
    expect(shown(20, 40, true, 2)).toEqual(['1', '...', '20', '...', '40']);
  });

  it('on a computer shows the pages around the current one', () => {
    expect(shown(20, 40, false)).toEqual(['1', '...', '19', '20', '21', '...', '40']);
  });
});
