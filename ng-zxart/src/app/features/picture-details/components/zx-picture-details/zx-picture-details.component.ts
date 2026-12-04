import {ChangeDetectionStrategy, Component, Input} from '@angular/core';
import {CommonModule} from '@angular/common';
import {TranslateModule} from '@ngx-translate/core';
import {PictureDetailsDto, PictureDownloadDto} from '../../models/picture-details.dto';

import {ZxPanelComponent} from '../../../../shared/ui/zx-panel/zx-panel.component';
import {ZxStackComponent} from '../../../../shared/ui/zx-stack/zx-stack.component';
import {ZxInlineComponent} from '../../../../shared/ui/zx-inline/zx-inline.component';
import {ZxGridComponent} from '../../../../shared/ui/zx-grid/zx-grid.component';
import {ZxGridItemDirective} from '../../../../shared/ui/zx-grid/zx-grid-item.directive';
import {TagsListComponent} from '../../../../shared/lib/tags-list/tags-list.component';
import {ZxItemControlsComponent} from '../../../../shared/ui/zx-item-controls/zx-item-controls.component';
import {ZxCalloutComponent} from '../../../../shared/ui/zx-callout/zx-callout.component';
import {ZxAddedByComponent} from '../../../../shared/ui/zx-added-by/zx-added-by.component';
import {ZxPartyProvenanceComponent} from '../../../../shared/lib/zx-party-provenance/zx-party-provenance.component';
import {ZxProdContextComponent} from '../../../../entities/zx-prod-context/components/zx-prod-context/zx-prod-context.component';
import {TextDirective} from '../../../../shared/ui/typography/directives/text.directive';
import {ZxPreformattedComponent} from '../../../../shared/ui/zx-preformatted/zx-preformatted.component';
import {ZxHeroComponent} from '../../../../shared/ui/zx-hero/zx-hero.component';
import {ZxHeroTitleComponent} from '../../../../shared/ui/zx-hero-title/zx-hero-title.component';
import {ZxHeroBarComponent} from '../../../../shared/ui/zx-hero-bar/zx-hero-bar.component';
import {ZxChipComponent} from '../../../../shared/ui/zx-chip/zx-chip.component';
import {ZxButtonControlsComponent} from '../../../../shared/ui/zx-button-controls/zx-button-controls.component';
import {ZxCounterItem, ZxCountersComponent} from '../../../../shared/ui/zx-counters/zx-counters.component';
import {ZxCreditGroup, ZxCreditsRowComponent} from '../../../../shared/ui/zx-credits-row/zx-credits-row.component';
import {ZxDownloadButtonComponent} from '../../../../shared/ui/zx-download-button/zx-download-button.component';

import {ZxPictureViewerComponent} from '../zx-picture-viewer/zx-picture-viewer.component';
import {ZxPictureMetaPanelComponent} from '../zx-picture-meta-panel/zx-picture-meta-panel.component';
import {ZxPictureDownloadsPanelComponent} from '../zx-picture-downloads-panel/zx-picture-downloads-panel.component';
import {ZxPictureMaterialsSectionComponent} from '../zx-picture-materials-section/zx-picture-materials-section.component';
import {ZxPictureStagesSectionComponent} from '../zx-picture-stages-section/zx-picture-stages-section.component';
import {ZxPictureRelatedSectionComponent} from '../zx-picture-related-section/zx-picture-related-section.component';
import {ZxPictureEditingControlsComponent} from '../zx-picture-editing-controls/zx-picture-editing-controls.component';

import {CommentsListComponent} from '../../../comments/components/comments-list/comments-list.component';
import {RatingsListComponent} from '../../../ratings/components/ratings-list/ratings-list.component';


import {RouterLink} from '@angular/router';@Component({
  selector: 'zx-picture-details-view',
  standalone: true,
  imports: [RouterLink, 
    CommonModule,
    TranslateModule,
    ZxPanelComponent,
    ZxStackComponent,
    ZxInlineComponent,
    ZxGridComponent,
    ZxGridItemDirective,
    TagsListComponent,
    ZxItemControlsComponent,
    ZxCalloutComponent,
    ZxAddedByComponent,
    ZxPartyProvenanceComponent,
    ZxProdContextComponent,
    TextDirective,
    ZxPreformattedComponent,
    ZxHeroComponent,
    ZxHeroTitleComponent,
    ZxHeroBarComponent,
    ZxChipComponent,
    ZxButtonControlsComponent,
    ZxCountersComponent,
    ZxCreditsRowComponent,
    ZxDownloadButtonComponent,
    ZxPictureViewerComponent,
    ZxPictureMetaPanelComponent,
    ZxPictureDownloadsPanelComponent,
    ZxPictureMaterialsSectionComponent,
    ZxPictureStagesSectionComponent,
    ZxPictureRelatedSectionComponent,
    ZxPictureEditingControlsComponent,
    CommentsListComponent,
    RatingsListComponent,
  ],
  templateUrl: './zx-picture-details.component.html',
  styleUrls: ['./zx-picture-details.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZxPictureDetailsComponent {
  @Input({required: true}) details!: PictureDetailsDto;

  formatSearchUrl(details: PictureDetailsDto): string {
    return `/pictures/search?pictureType=${encodeURIComponent(details.type)}`;
  }

  creditGroups(details: PictureDetailsDto): ZxCreditGroup[] {
    return [
      {
        labelKey: 'picture-details.artist',
        people: details.authors.map(author => ({title: author.name, url: author.url})),
      },
      {
        labelKey: 'picture-details.original-author',
        people: details.originalAuthors.map(author => ({title: author.name, url: author.url})),
      },
    ];
  }

  counters(details: PictureDetailsDto): ZxCounterItem[] {
    const items: ZxCounterItem[] = [];
    if (details.votes > 0) {
      items.push({value: details.votes.toFixed(2), labelKey: 'hero.rating'});
    }
    items.push({value: details.votesAmount, labelKey: 'hero.votes'});
    items.push({value: details.views, labelKey: 'picture-details.views'});
    return items;
  }

  /** The main file offered in the hero bar; the full list stays in the downloads panel. */
  primaryDownload(details: PictureDetailsDto): PictureDownloadDto | null {
    return details.downloads[0] ?? null;
  }
}
