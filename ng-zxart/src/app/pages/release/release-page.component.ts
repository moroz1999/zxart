import {ChangeDetectionStrategy, Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ActivatedRoute} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {Observable, shareReplay, tap} from 'rxjs';
import {ZxReleaseDetailsComponent} from '../../features/release-details/components/zx-release-details/zx-release-details.component';
import {
  ZxReleaseDetailsSkeletonComponent,
} from '../../features/release-details/components/zx-release-details-skeleton/zx-release-details-skeleton.component';
import {ReleaseDetailsDto} from '../../features/release-details/models/release-details.dto';
import {ReleaseDetailsApiService} from '../../features/release-details/services/release-details-api.service';
import {BreadcrumbService} from '../../shared/services/breadcrumb.service';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';

/** Routed page for `release/:id`: owns the record and hands it down to the view. */
@Component({
  selector: 'zx-release-page',
  standalone: true,
  imports: [
    CommonModule,
    ZxReleaseDetailsComponent,
    ZxReleaseDetailsSkeletonComponent,
    HeadingDirective,
    ZxPageLayoutComponent,
  ],
  templateUrl: './release-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReleasePageComponent {
  readonly details$: Observable<ReleaseDetailsDto | null> = this.api.getDetails(Number(this.route.snapshot.paramMap.get('id'))).pipe(
    tap(details => this.applyPageContext(details)),
    shareReplay({bufferSize: 1, refCount: true}),
  );

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: ReleaseDetailsApiService,
    private readonly pageMetadata: PageMetadataService,
    private readonly breadcrumbs: BreadcrumbService,
    private readonly translate: TranslateService,
  ) {}

  private applyPageContext(details: ReleaseDetailsDto | null): void {
    if (details === null) {
      this.breadcrumbs.setNotFoundTrail();
      return;
    }
    this.pageMetadata.applyPlainTitle(details.title);
    const categories = details.prod.categoriesPaths.length ? details.prod.categoriesPaths[0].categories : [];
    this.breadcrumbs.setEntityTrail({
      items: [
        {title: this.translate.instant('menu.software'), url: '/prods'},
        ...categories.map(category => ({title: category.title, url: '/prods', queryParams: {cat: category.id}})),
        {title: details.prod.title, url: details.prod.url},
      ],
      currentTitle: details.title,
    });
  }
}
