import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {TranslateModule} from '@ngx-translate/core';
import {HeadingDirective} from '../../shared/ui/typography/directives/heading.directive';
import {ZxPageLayoutComponent} from '../../shared/ui/zx-page-layout/zx-page-layout.component';

/**
 * Shared fallback for missing pages and failed route loads.
 */
@Component({
  selector: 'zx-not-found',
  standalone: true,
  imports: [TranslateModule, HeadingDirective, ZxPageLayoutComponent],
  templateUrl: './not-found.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundComponent {
  readonly titleKey = (inject(ActivatedRoute).snapshot.data['titleKey'] as string | undefined) ?? 'common.not-found';
}
