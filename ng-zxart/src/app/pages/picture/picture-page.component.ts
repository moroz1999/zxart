import {ChangeDetectionStrategy, Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ActivatedRoute} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {Observable, shareReplay, tap} from 'rxjs';
import {ZxPictureDetailsComponent} from '../../features/picture-details/components/zx-picture-details/zx-picture-details.component';
import {
  ZxPictureDetailsSkeletonComponent,
} from '../../features/picture-details/components/zx-picture-details-skeleton/zx-picture-details-skeleton.component';
import {PictureDetailsDto} from '../../features/picture-details/models/picture-details.dto';
import {PictureDetailsApiService} from '../../features/picture-details/services/picture-details-api.service';
import {AnalyticsService} from '../../shared/services/analytics.service';
import {BreadcrumbService} from '../../shared/services/breadcrumb.service';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';

/** Routed page for `picture/:id`: owns the record and hands it down to the view. */
@Component({
  selector: 'zx-picture-page',
  standalone: true,
  imports: [
    CommonModule,
    ZxPictureDetailsComponent,
    ZxPictureDetailsSkeletonComponent,
    HeadingDirective,
    ZxPageLayoutComponent,
  ],
  templateUrl: './picture-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PicturePageComponent {
  readonly details$: Observable<PictureDetailsDto | null> = this.api.getDetails(Number(this.route.snapshot.paramMap.get('id'))).pipe(
    tap(details => this.applyPageContext(details)),
    shareReplay({bufferSize: 1, refCount: true}),
  );

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: PictureDetailsApiService,
    private readonly analytics: AnalyticsService,
    private readonly pageMetadata: PageMetadataService,
    private readonly breadcrumbs: BreadcrumbService,
    private readonly translate: TranslateService,
  ) {}

  private applyPageContext(details: PictureDetailsDto | null): void {
    if (details === null) {
      this.breadcrumbs.setNotFoundTrail();
      return;
    }
    this.pageMetadata.applyEntityMetadata(details.metadata);
    this.breadcrumbs.setEntityTrail({
      items: [
        {title: this.translate.instant('menu.graphics'), url: '/pictures'},
        ...(details.authors.length ? [{title: details.authors[0].name, url: details.authors[0].url}] : []),
      ],
      currentTitle: details.title,
    });
    this.api.logView(details.id).subscribe();
    this.analytics.reachGoal('viewimage');
  }
}
