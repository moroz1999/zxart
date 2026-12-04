import {ChangeDetectionStrategy, Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ActivatedRoute} from '@angular/router';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {map, Observable, shareReplay, startWith, tap} from 'rxjs';
import {ZxPressDetailsComponent} from '../../features/press-details/components/zx-press-details/zx-press-details.component';
import {
  ZxPressDetailsSkeletonComponent,
} from '../../features/press-details/components/zx-press-details-skeleton/zx-press-details-skeleton.component';
import {
  ZxPressEditingControlsComponent,
} from '../../features/press-details/components/zx-press-editing-controls/zx-press-editing-controls.component';
import {PressDetailsDto} from '../../features/press-details/models/press-details.dto';
import {PressDetailsApiService} from '../../features/press-details/services/press-details-api.service';
import {BreadcrumbService} from '../../shared/services/breadcrumb.service';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {TextDirective} from '../../shared/ui/typography/directives/text.directive';
import {ZxInlineComponent} from '../../shared/ui/zx-inline/zx-inline.component';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';

/** Catalogue category the press issues live in; mirrors the main menu entry. */
const PRESS_CATEGORY_ID = 244858;

interface PressPageState {
  loading: boolean;
  details: PressDetailsDto | null;
}

/** Routed page for `press/:id`: owns the record and hands it down to the view. */
@Component({
  selector: 'zx-press-page',
  standalone: true,
  imports: [
    CommonModule,
    TranslateModule,
    ZxPressDetailsComponent,
    ZxPressDetailsSkeletonComponent,
    ZxPressEditingControlsComponent,
    HeadingDirective,
    TextDirective,
    ZxInlineComponent,
    ZxPageLayoutComponent,
  ],
  templateUrl: './press-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PressPageComponent {
  readonly elementId = Number(this.route.snapshot.paramMap.get('id'));

  readonly state$: Observable<PressPageState> = this.api.getDetails(this.elementId).pipe(
    tap(details => this.applyPageContext(details)),
    map(details => ({loading: false, details})),
    startWith({loading: true, details: null}),
    shareReplay({bufferSize: 1, refCount: true}),
  );

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: PressDetailsApiService,
    private readonly pageMetadata: PageMetadataService,
    private readonly breadcrumbs: BreadcrumbService,
    private readonly translate: TranslateService,
  ) {}

  private applyPageContext(details: PressDetailsDto | null): void {
    if (details === null) {
      this.breadcrumbs.setNotFoundTrail();
      return;
    }
    this.pageMetadata.applyPlainTitle(details.title);
    this.breadcrumbs.setEntityTrail({
      items: [
        {title: this.translate.instant('menu.software'), url: '/prods'},
        {title: this.translate.instant('menu.soft.press'), url: '/prods', queryParams: {cat: PRESS_CATEGORY_ID}},
        ...(details.publication ? [{title: details.publication.title, url: details.publication.url}] : []),
      ],
      currentTitle: details.shortTitle,
    });
  }
}
