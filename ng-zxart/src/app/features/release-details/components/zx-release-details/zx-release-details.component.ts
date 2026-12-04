import {ChangeDetectionStrategy, Component, Input} from '@angular/core';
import {CommonModule} from '@angular/common';
import {TranslateModule} from '@ngx-translate/core';
import {ReleaseDetailsDto} from '../../models/release-details.dto';
import {ZxReleaseHeroComponent} from '../zx-release-hero/zx-release-hero.component';
import {ZxReleaseScreenshotsSectionComponent} from '../zx-release-screenshots-section/zx-release-screenshots-section.component';
import {ZxReleaseInlaysSectionComponent} from '../zx-release-inlays-section/zx-release-inlays-section.component';
import {ZxReleaseInstructionsSectionComponent} from '../zx-release-instructions-section/zx-release-instructions-section.component';
import {ZxPreformattedComponent} from '../../../../shared/ui/zx-preformatted/zx-preformatted.component';
import {ZxStackComponent} from '../../../../shared/ui/zx-stack/zx-stack.component';
import {HeadingDirective} from '../../../../shared/ui/typography/directives/heading.directive';
import {TextDirective} from '../../../../shared/ui/typography/directives/text.directive';
import {CommentsListComponent} from '../../../comments/components/comments-list/comments-list.component';
import {RatingsListComponent} from '../../../ratings/components/ratings-list/ratings-list.component';
import {ZxReleaseFileStructureComponent} from '../zx-release-file-structure/zx-release-file-structure.component';
import {ZxProdPicturesSectionComponent} from '../../../prod-details/components/zx-prod-pictures-section/zx-prod-pictures-section.component';

@Component({
  selector: 'zx-release-details-view',
  standalone: true,
  imports: [
    CommonModule,
    TranslateModule,
    ZxReleaseHeroComponent,
    ZxReleaseScreenshotsSectionComponent,
    ZxReleaseInlaysSectionComponent,
    ZxReleaseInstructionsSectionComponent,
    ZxPreformattedComponent,
    ZxStackComponent,
    HeadingDirective,
    TextDirective,
    CommentsListComponent,
    RatingsListComponent,
    ZxReleaseFileStructureComponent,
    ZxProdPicturesSectionComponent,
  ],
  templateUrl: './zx-release-details.component.html',
  styleUrl: './zx-release-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZxReleaseDetailsComponent {
  @Input({required: true}) details!: ReleaseDetailsDto;
}
