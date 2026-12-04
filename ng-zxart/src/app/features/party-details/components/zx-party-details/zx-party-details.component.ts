import {ChangeDetectionStrategy, Component, ElementRef, Input, ViewChild} from '@angular/core';
import {CommonModule} from '@angular/common';
import {TranslateModule} from '@ngx-translate/core';
import {PartyCoreDto} from '../../models/party-core.dto';
import {ZxPartyHeaderComponent} from '../zx-party-header/zx-party-header.component';
import {ZxPartyOverviewComponent} from '../zx-party-overview/zx-party-overview.component';
import {ZxPartyCompoComponent} from '../zx-party-compo/zx-party-compo.component';
import {ZxPartyRatingsComponent} from '../zx-party-ratings/zx-party-ratings.component';
import {ZxPartyCommentsComponent} from '../zx-party-comments/zx-party-comments.component';
import {ZxStackComponent} from '../../../../shared/ui/zx-stack/zx-stack.component';
import {ZxGridComponent} from '../../../../shared/ui/zx-grid/zx-grid.component';
import {ZxGridItemDirective} from '../../../../shared/ui/zx-grid/zx-grid-item.directive';
import {ZxButtonComponent} from '../../../../shared/ui/zx-button/zx-button.component';
import {ZxButtonControlsComponent} from '../../../../shared/ui/zx-button-controls/zx-button-controls.component';
import {ZxTabsComponent} from '../../../../shared/ui/zx-tabs/zx-tabs.component';
import {ZxTabComponent} from '../../../../shared/ui/zx-tabs/zx-tab.component';
import {ZxTabContentDirective} from '../../../../shared/ui/zx-tabs/zx-tab-content.directive';
import {CommentsListComponent} from '../../../comments/components/comments-list/comments-list.component';
import {scrollToElementIfHidden} from '../../scroll-to-tabs';
import {RouterLink} from '@angular/router';
/** Static tab ids; a competition tab is addressed by its `slug` (medium + compo key). */
type PartyTabId = 'overview' | 'activity' | string;

@Component({
  selector: 'zx-party-details-view',
  standalone: true,
  imports: [RouterLink, 
    CommonModule,
    TranslateModule,
    ZxPartyHeaderComponent,
    ZxPartyOverviewComponent,
    ZxPartyCompoComponent,
    ZxPartyRatingsComponent,
    ZxPartyCommentsComponent,
    ZxStackComponent,
    ZxGridComponent,
    ZxGridItemDirective,
    ZxButtonComponent,
    ZxButtonControlsComponent,
    ZxTabsComponent,
    ZxTabComponent,
    ZxTabContentDirective,
    CommentsListComponent,
  ],
  templateUrl: './zx-party-details.component.html',
  styleUrl: './zx-party-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZxPartyDetailsComponent {
  @Input({required: true}) core!: PartyCoreDto;
  /** Active tab id from the route (`party/:id/:tab`); null = default tab. */
  @Input() activeTab: string | null = null;
  @ViewChild(ZxTabsComponent, {read: ElementRef}) private tabsRef!: ElementRef<HTMLElement>;

  getInitialTabIndex(core: PartyCoreDto): number {
    const index = this.activeTab ? this.getTabs(core).indexOf(this.activeTab) : -1;

    return index >= 0 ? index : 0;
  }

  getTabHref(tabId: PartyTabId): string {
    return `/party/${this.core.id}/${encodeURIComponent(tabId)}`;
  }

  onTabChange(_: number): void {
    scrollToElementIfHidden(this.tabsRef?.nativeElement);
  }

  private getTabs(core: PartyCoreDto): PartyTabId[] {
    const tabs: PartyTabId[] = [];

    if (core.tabs.hasOverview) tabs.push('overview');
    for (const compo of core.compos) tabs.push(compo.slug);
    if (core.tabs.hasActivity) tabs.push('activity');

    return tabs;
  }
}
