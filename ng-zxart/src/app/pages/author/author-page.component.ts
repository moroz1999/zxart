import {ChangeDetectionStrategy, Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ActivatedRoute, Router} from '@angular/router';
import {Observable, shareReplay, tap} from 'rxjs';
import {childRouteParam} from '../../shared/utils/child-route-param';
import {ZxAuthorDetailsComponent} from '../../features/author-details/components/zx-author-details/zx-author-details.component';
import {
  ZxAuthorDetailsSkeletonComponent,
} from '../../features/author-details/components/zx-author-details-skeleton/zx-author-details-skeleton.component';
import {AuthorCoreDto} from '../../features/author-details/models/author-core.dto';
import {AuthorCoreApiService} from '../../features/author-details/services/author-core-api.service';
import {BreadcrumbService} from '../../shared/services/breadcrumb.service';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';

/** Routed page for `author/:id`: owns the record and hands it down to the view. */
@Component({
  selector: 'zx-author-page',
  standalone: true,
  imports: [
    CommonModule,
    ZxAuthorDetailsComponent,
    ZxAuthorDetailsSkeletonComponent,
    HeadingDirective,
    ZxPageLayoutComponent,
  ],
  templateUrl: './author-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthorPageComponent {
  readonly core$: Observable<AuthorCoreDto | null> = this.api.getCore(Number(this.route.snapshot.paramMap.get('id'))).pipe(
    tap(core => this.applyPageContext(core)),
    shareReplay({bufferSize: 1, refCount: true}),
  );

  /** Active tab lives on the `:tab` child route, absent on the default tab. */
  readonly tab$: Observable<string | null> = childRouteParam(this.route, this.router, 'tab');

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly api: AuthorCoreApiService,
    private readonly pageMetadata: PageMetadataService,
    private readonly breadcrumbs: BreadcrumbService,
  ) {}

  private applyPageContext(core: AuthorCoreDto | null): void {
    if (core === null) {
      this.breadcrumbs.setNotFoundTrail();
      return;
    }
    this.pageMetadata.applyEntityMetadata(core.metadata);
    this.breadcrumbs.setEntityTrail({items: core.breadcrumbs, currentTitle: core.title});
  }
}
