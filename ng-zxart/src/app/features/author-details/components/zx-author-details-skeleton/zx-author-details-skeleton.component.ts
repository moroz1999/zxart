import {ChangeDetectionStrategy, Component} from '@angular/core';
import {ZxSkeletonVisibilityDirective} from '../../../../shared/ui/zx-skeleton/zx-skeleton-visibility.directive';
import {ZxInlineComponent} from '../../../../shared/ui/zx-inline/zx-inline.component';
import {ZxPanelComponent} from '../../../../shared/ui/zx-panel/zx-panel.component';
import {ZxSkeletonBoneComponent} from '../../../../shared/ui/zx-skeleton/components/zx-skeleton-bone/zx-skeleton-bone.component';
import {ZxStackComponent} from '../../../../shared/ui/zx-stack/zx-stack.component';

@Component({
  selector: 'zx-author-details-skeleton',
  standalone: true,
  hostDirectives: [ZxSkeletonVisibilityDirective],
  imports: [ZxInlineComponent, ZxPanelComponent, ZxSkeletonBoneComponent, ZxStackComponent],
  templateUrl: './zx-author-details-skeleton.component.html',
  styleUrl: './zx-author-details-skeleton.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZxAuthorDetailsSkeletonComponent {}
