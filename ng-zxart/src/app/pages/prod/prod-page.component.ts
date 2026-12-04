import {ChangeDetectionStrategy, Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {Observable, shareReplay, tap} from 'rxjs';
import {childRouteParam} from '../../shared/utils/child-route-param';
import {ZxProdDetailsComponent} from '../../features/prod-details/components/zx-prod-details/zx-prod-details.component';
import {
  ZxProdDetailsSkeletonComponent,
} from '../../shared/ui/zx-skeleton/components/zx-prod-details-skeleton/zx-prod-details-skeleton.component';
import {ProdCoreDto} from '../../features/prod-details/models/prod-core.dto';
import {ProdCoreApiService} from '../../features/prod-details/services/prod-core-api.service';
import {BreadcrumbService} from '../../shared/services/breadcrumb.service';
import {PageMetadataService} from '../../shared/services/page-metadata.service';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';

/** Routed page for `prod/:id`: owns the record and hands it down to the view. */
@Component({
  selector: 'zx-prod-page',
  standalone: true,
  imports: [
    CommonModule,
    ZxProdDetailsComponent,
    ZxProdDetailsSkeletonComponent,
    HeadingDirective,
    ZxPageLayoutComponent,
  ],
  templateUrl: './prod-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProdPageComponent {
  readonly core$: Observable<ProdCoreDto | null> = this.api.getCore(Number(this.route.snapshot.paramMap.get('id'))).pipe(
    tap(core => this.applyPageContext(core)),
    shareReplay({bufferSize: 1, refCount: true}),
  );

  /** Active tab lives on the `:tab` child route, absent on the default tab. */
  readonly tab$: Observable<string | null> = childRouteParam(this.route, this.router, 'tab');

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly api: ProdCoreApiService,
    private readonly pageMetadata: PageMetadataService,
    private readonly breadcrumbs: BreadcrumbService,
    private readonly translate: TranslateService,
  ) {}

  private applyPageContext(core: ProdCoreDto | null): void {
    if (core === null) {
      this.breadcrumbs.setNotFoundTrail();
      return;
    }
    this.pageMetadata.applyEntityMetadata(core.metadata);
    const categories = core.categoriesPaths.length ? core.categoriesPaths[0].categories : [];
    this.breadcrumbs.setEntityTrail({
      items: [
        {title: this.translate.instant('menu.software'), url: '/prods'},
        ...categories.map(category => ({title: category.title, url: '/prods', queryParams: {cat: category.id}})),
      ],
      currentTitle: core.title,
    });
  }
}
