import {ChangeDetectionStrategy, Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ActivatedRoute, Router} from '@angular/router';
import {Observable, shareReplay, tap} from 'rxjs';
import {childRouteParam} from '../../shared/utils/child-route-param';
import {ZxGroupDetailsComponent} from '../../features/group-details/components/zx-group-details/zx-group-details.component';
import {
  ZxGroupDetailsSkeletonComponent,
} from '../../features/group-details/components/zx-group-details-skeleton/zx-group-details-skeleton.component';
import {GroupCoreDto} from '../../features/group-details/models/group-core.dto';
import {GroupCoreApiService} from '../../features/group-details/services/group-core-api.service';
import {BreadcrumbService} from '../../shared/services/breadcrumb.service';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';

/** Routed page for `group/:id`: owns the record and hands it down to the view. */
@Component({
  selector: 'zx-group-page',
  standalone: true,
  imports: [
    CommonModule,
    ZxGroupDetailsComponent,
    ZxGroupDetailsSkeletonComponent,
    HeadingDirective,
    ZxPageLayoutComponent,
  ],
  templateUrl: './group-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupPageComponent {
  readonly core$: Observable<GroupCoreDto | null> = this.api.getCore(Number(this.route.snapshot.paramMap.get('id'))).pipe(
    tap(core => this.applyPageContext(core)),
    shareReplay({bufferSize: 1, refCount: true}),
  );

  /** Active tab lives on the `:tab` child route, absent on the default tab. */
  readonly tab$: Observable<string | null> = childRouteParam(this.route, this.router, 'tab');

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly api: GroupCoreApiService,
    private readonly pageMetadata: PageMetadataService,
    private readonly breadcrumbs: BreadcrumbService,
  ) {}

  private applyPageContext(core: GroupCoreDto | null): void {
    if (core === null) {
      this.breadcrumbs.setNotFoundTrail();
      return;
    }
    this.pageMetadata.applyPlainTitle(core.title);
    this.breadcrumbs.setEntityTrail({items: core.breadcrumbs, currentTitle: core.title});
  }
}
