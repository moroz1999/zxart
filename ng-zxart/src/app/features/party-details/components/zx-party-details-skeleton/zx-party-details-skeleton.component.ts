import {ChangeDetectionStrategy, Component} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ZxSkeletonVisibilityDirective} from '../../../../shared/ui/zx-skeleton/zx-skeleton-visibility.directive';
import {ZxInlineComponent} from '../../../../shared/ui/zx-inline/zx-inline.component';
import {ZxPanelComponent} from '../../../../shared/ui/zx-panel/zx-panel.component';
import {ZxProdsListSkeletonComponent} from '../../../../shared/ui/zx-skeleton/components/zx-prods-list-skeleton/zx-prods-list-skeleton.component';
import {ZxSkeletonBoneComponent} from '../../../../shared/ui/zx-skeleton/components/zx-skeleton-bone/zx-skeleton-bone.component';
import {ZxStackComponent} from '../../../../shared/ui/zx-stack/zx-stack.component';

@Component({
  selector: 'zx-party-details-skeleton',
  standalone: true,
  hostDirectives: [ZxSkeletonVisibilityDirective],
  imports: [
    CommonModule,
    ZxInlineComponent,
    ZxPanelComponent,
    ZxProdsListSkeletonComponent,
    ZxSkeletonBoneComponent,
    ZxStackComponent,
  ],
  templateUrl: './zx-party-details-skeleton.component.html',
  styleUrl: './zx-party-details-skeleton.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZxPartyDetailsSkeletonComponent {
  readonly skeletonTabs = [0, 1, 2, 3];
}
