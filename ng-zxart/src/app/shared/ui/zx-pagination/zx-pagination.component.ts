import {
    ChangeDetectionStrategy,
    ChangeDetectorRef,
    Component,
    DestroyRef,
    EventEmitter,
    Input,
    OnChanges,
    Output,
    SimpleChanges,
} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {BreakpointObserver} from '@angular/cdk/layout';
import {ZxBreakpoints} from '../../breakpoints';
import {PageItemInterface} from './page-item.interface';
import {NgForOf, NgIf} from '@angular/common';
import {ZxButtonComponent} from '../zx-button/zx-button.component';
import {ActivatedRoute, Params, Router} from '@angular/router';

@Component({
    selector: 'zx-pagination',
    templateUrl: './zx-pagination.component.html',
    styleUrls: ['./zx-pagination.component.scss'],
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        NgIf,
        NgForOf,
        ZxButtonComponent,
    ],
})
export class ZxPaginationComponent implements OnChanges {
    @Input() currentPage = 0;
    @Input() pagesAmount = 0;
    @Input() visibleAmount = 1;
    @Input() queryParams: Params = {};
    @Input() loading = false;
    @Output() pageChange = new EventEmitter<number>();

    pageItems: PageItemInterface[] = [];

    /** A phone keeps the pagination to one line: no pages around the current one but the edges. */
    private phone = false;

    constructor(
        private readonly router: Router,
        private readonly route: ActivatedRoute,
        breakpoints: BreakpointObserver,
        cdr: ChangeDetectorRef,
        destroyRef: DestroyRef,
    ) {
        breakpoints.observe(ZxBreakpoints.MobileAll).pipe(takeUntilDestroyed(destroyRef)).subscribe(state => {
            this.phone = state.matches;
            this.buildItems();
            cdr.markForCheck();
        });
    }

    /**
     * Hosts commonly build `queryParams` in a getter, so its identity changes on
     * every check and this hook runs on every check too. Rebuilding the items
     * then would replace the pressed link mid-click — the button's ripple runs a
     * check between pointerdown and click — and the click would never land, so
     * only the inputs the layout is made of trigger a rebuild.
     */
    ngOnChanges(changes: SimpleChanges): void {
        if (!changes['currentPage'] && !changes['pagesAmount'] && !changes['visibleAmount']) {
            return;
        }
        this.buildItems();
    }

    private buildItems(): void {
        const visibleAmount = this.phone ? 0 : this.visibleAmount;

        if (this.currentPage > this.pagesAmount) {
            this.currentPage = this.pagesAmount;
        } else if (this.currentPage < 1) {
            this.currentPage = 1;
        }

        let start = this.currentPage - visibleAmount;
        let end = this.currentPage + visibleAmount;

        if (this.currentPage <= visibleAmount + 2) {
            end = visibleAmount * 2 + 3;
        }

        if (this.currentPage >= this.pagesAmount - visibleAmount - 2) {
            start = this.pagesAmount - visibleAmount * 2 - 2;
        }

        if (start < 1) {
            start = 1;
        }
        if (end > this.pagesAmount) {
            end = this.pagesAmount;
        }

        this.pageItems = [];
        const pageType = 'page' as const;
        const dotsType = 'dots' as const;

        if (start > 1) {
            this.pageItems.push({number: 1, type: pageType, text: '1'});
        }
        if (start > 2) {
            this.pageItems.push({number: 0, type: dotsType, text: '...'});
        }

        for (let i = start; i <= end; i++) {
            this.pageItems.push({number: i, type: pageType, text: i.toString()});
        }

        if (end < this.pagesAmount - 1) {
            this.pageItems.push({number: 0, type: dotsType, text: '...'});
        }
        if (end < this.pagesAmount) {
            this.pageItems.push({number: this.pagesAmount, type: pageType, text: this.pagesAmount.toString()});
        }
    }

    /** Keeps the rendered links alive across a rebuild, so a press is never lost. */
    trackByPage(index: number, item: PageItemInterface): string {
        return `${item.type}:${item.number}:${index}`;
    }

    pageClicked(event: MouseEvent, newPageNumber: number): void {
        event.stopPropagation();
        event.preventDefault();
        if (newPageNumber > 0 && newPageNumber <= this.pagesAmount) {
            this.pageChange.emit(newPageNumber);
        }
    }

    previousPageActive(): boolean {
        return this.currentPage > 1;
    }

    nextPageActive(): boolean {
        return this.currentPage < this.pagesAmount;
    }

    makeHref(number: number): string {
        return this.router.serializeUrl(this.router.createUrlTree([], {
            relativeTo: this.route,
            queryParams: {
                ...this.queryParams,
                page: number > 1 ? number : null,
            },
        }));
    }
}
