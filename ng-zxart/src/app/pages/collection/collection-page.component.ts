import {CommonModule} from '@angular/common';
import {ChangeDetectionStrategy, Component} from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {map, Observable} from 'rxjs';
import {childRouteParam} from '../../shared/utils/child-route-param';
import {ZxGroupBrowserComponent} from '../../features/group-browser/components/zx-group-browser/zx-group-browser.component';
import {PicturesHomeComponent} from '../../features/catalogue-home/components/pictures-home/pictures-home.component';
import {MusicHomeComponent} from '../../features/catalogue-home/components/music-home/music-home.component';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';
import {ZxEditButtonComponent} from '../../shared/ui/zx-edit-button/zx-edit-button.component';
import {CurrentUserService} from '../../shared/services/current-user.service';
import {ZxInlineComponent} from '../../shared/ui/zx-inline/zx-inline.component';

type CollectionKind = 'groups' | 'pictures' | 'music';

interface CollectionVm {
  kind: CollectionKind;
  letter: string;
  titleKey: string;
}

/**
 * Routed collection/list page (`/groups`, `/pictures`, `/music`).
 * The `kind` comes from route data; graphics and music roots mount their
 * catalogue homepages, groups mount their browser.
 */
@Component({
  selector: 'zx-collection-page',
  standalone: true,
  imports: [
    CommonModule,
    TranslateModule,
    ZxGroupBrowserComponent,
    PicturesHomeComponent,
    MusicHomeComponent,
    HeadingDirective,
    ZxEditButtonComponent,
    ZxInlineComponent,
    ZxPageLayoutComponent,
  ],
  templateUrl: './collection-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionPageComponent {
  readonly isAuthenticated$ = this.currentUserService.isAuthenticated$;
  readonly vm$: Observable<CollectionVm> = childRouteParam(this.route, this.router, 'letter').pipe(
    map(letter => ({
      kind: this.kind,
      letter: letter ?? '',
      titleKey: this.titleKey,
    })),
  );

  private get kind(): CollectionKind {
    return this.route.snapshot.data['kind'] as CollectionKind;
  }

  private get titleKey(): string {
    return (this.route.snapshot.data['titleKey'] ?? '') as string;
  }

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly currentUserService: CurrentUserService,
  ) {}

  groupAddUrl(vm: CollectionVm): string {
    return vm.letter ? `/groups/${encodeURIComponent(vm.letter)}/add` : '/groups/add';
  }
}
