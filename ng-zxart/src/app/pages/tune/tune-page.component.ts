import {ChangeDetectionStrategy, Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ActivatedRoute} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {Observable, shareReplay, tap} from 'rxjs';
import {ZxTuneDetailsComponent} from '../../features/tune-details/components/zx-tune-details/zx-tune-details.component';
import {
  ZxTuneDetailsSkeletonComponent,
} from '../../features/tune-details/components/zx-tune-details-skeleton/zx-tune-details-skeleton.component';
import {TuneDetailsDto} from '../../features/tune-details/models/tune-details.dto';
import {TuneDetailsApiService} from '../../features/tune-details/services/tune-details-api.service';
import {BreadcrumbService} from '../../shared/services/breadcrumb.service';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';

/** Routed page for `tune/:id`: owns the record and hands it down to the view. */
@Component({
  selector: 'zx-tune-page',
  standalone: true,
  imports: [
    CommonModule,
    ZxTuneDetailsComponent,
    ZxTuneDetailsSkeletonComponent,
    HeadingDirective,
    ZxPageLayoutComponent,
  ],
  templateUrl: './tune-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TunePageComponent {
  readonly details$: Observable<TuneDetailsDto | null> = this.api.getDetails(Number(this.route.snapshot.paramMap.get('id'))).pipe(
    tap(details => this.applyPageContext(details)),
    shareReplay({bufferSize: 1, refCount: true}),
  );

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: TuneDetailsApiService,
    private readonly pageMetadata: PageMetadataService,
    private readonly breadcrumbs: BreadcrumbService,
    private readonly translate: TranslateService,
  ) {}

  private applyPageContext(details: TuneDetailsDto | null): void {
    if (details === null) {
      this.breadcrumbs.setNotFoundTrail();
      return;
    }
    this.pageMetadata.applyEntityMetadata(details.metadata);
    this.breadcrumbs.setEntityTrail({
      items: [
        {title: this.translate.instant('menu.music'), url: '/music'},
        ...(details.authors.length ? [{title: details.authors[0].name, url: details.authors[0].url}] : []),
      ],
      currentTitle: details.title,
    });
  }
}
