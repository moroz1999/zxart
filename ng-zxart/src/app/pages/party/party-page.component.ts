import {ChangeDetectionStrategy, Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {Observable, shareReplay, tap} from 'rxjs';
import {childRouteParam} from '../../shared/utils/child-route-param';
import {ZxPartyDetailsComponent} from '../../features/party-details/components/zx-party-details/zx-party-details.component';
import {
  ZxPartyDetailsSkeletonComponent,
} from '../../features/party-details/components/zx-party-details-skeleton/zx-party-details-skeleton.component';
import {PartyCoreDto} from '../../features/party-details/models/party-core.dto';
import {PartyCoreApiService} from '../../features/party-details/services/party-core-api.service';
import {BreadcrumbService} from '../../shared/services/breadcrumb.service';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';

/** Routed page for `party/:id`: owns the record and hands it down to the view. */
@Component({
  selector: 'zx-party-page',
  standalone: true,
  imports: [
    CommonModule,
    ZxPartyDetailsComponent,
    ZxPartyDetailsSkeletonComponent,
    HeadingDirective,
    ZxPageLayoutComponent,
  ],
  templateUrl: './party-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartyPageComponent {
  readonly core$: Observable<PartyCoreDto | null> = this.api.getCore(Number(this.route.snapshot.paramMap.get('id'))).pipe(
    tap(core => this.applyPageContext(core)),
    shareReplay({bufferSize: 1, refCount: true}),
  );

  /** Active tab lives on the `:tab` child route, absent on the default tab. */
  readonly tab$: Observable<string | null> = childRouteParam(this.route, this.router, 'tab');

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly api: PartyCoreApiService,
    private readonly pageMetadata: PageMetadataService,
    private readonly breadcrumbs: BreadcrumbService,
    private readonly translate: TranslateService,
  ) {}

  private applyPageContext(core: PartyCoreDto | null): void {
    if (core === null) {
      this.breadcrumbs.setNotFoundTrail();
      return;
    }
    this.pageMetadata.applyEntityMetadata(core.metadata);
    const items = [{title: this.translate.instant('menu.parties'), url: '/parties'}];
    if (core.year) {
      items.push({title: core.year, url: `/parties/${core.year}`});
    }
    this.breadcrumbs.setEntityTrail({items, currentTitle: core.title});
  }
}
