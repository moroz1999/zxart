import {ChangeDetectionStrategy, Component, ElementRef, Input, ViewChild} from '@angular/core';
import {CommonModule} from '@angular/common';
import {TranslateModule} from '@ngx-translate/core';
import {AuthorCoreDto} from '../../models/author-core.dto';
import {ZxAuthorHeaderComponent} from '../zx-author-header/zx-author-header.component';
import {ZxAuthorCollaboratorsComponent} from '../zx-author-collaborators/zx-author-collaborators.component';
import {ZxAuthorMentionsComponent} from '../zx-author-mentions/zx-author-mentions.component';
import {ZxStackComponent} from '../../../../shared/ui/zx-stack/zx-stack.component';
import {ZxAuthorMiniDashboardComponent} from '../zx-author-mini-dashboard/zx-author-mini-dashboard.component';
import {ZxAuthorRatingsComponent} from '../zx-author-ratings/zx-author-ratings.component';
import {ZxAuthorCommentsComponent} from '../zx-author-comments/zx-author-comments.component';
import {ZxGridComponent} from '../../../../shared/ui/zx-grid/zx-grid.component';
import {ZxGridItemDirective} from '../../../../shared/ui/zx-grid/zx-grid-item.directive';
import {ZxTabsComponent} from '../../../../shared/ui/zx-tabs/zx-tabs.component';
import {ZxTabComponent} from '../../../../shared/ui/zx-tabs/zx-tab.component';
import {ZxTabContentDirective} from '../../../../shared/ui/zx-tabs/zx-tab-content.directive';
import {ZxAuthorGraphicsTabComponent} from '../zx-author-graphics-tab/zx-author-graphics-tab.component';
import {ZxAuthorMusicTabComponent} from '../zx-author-music-tab/zx-author-music-tab.component';
import {ZxAuthorSoftwareTabComponent} from '../zx-author-software-tab/zx-author-software-tab.component';
import {CommentsListComponent} from '../../../comments/components/comments-list/comments-list.component';
import {scrollToElementIfHidden} from '../../scroll-to-tabs';
type AuthorTabId = 'best' | 'gfx' | 'music' | 'software' | 'collaborators' | 'mentions' | 'discussion';

@Component({
  selector: 'zx-author-details-view',
  standalone: true,
  imports: [
    CommonModule,
    TranslateModule,
    ZxAuthorHeaderComponent,
    ZxAuthorCollaboratorsComponent,
    ZxStackComponent,
    ZxAuthorMiniDashboardComponent,
    ZxAuthorRatingsComponent,
    ZxAuthorCommentsComponent,
    ZxGridComponent,
    ZxGridItemDirective,
    ZxTabsComponent,
    ZxTabComponent,
    ZxTabContentDirective,
    ZxAuthorGraphicsTabComponent,
    ZxAuthorMusicTabComponent,
    ZxAuthorSoftwareTabComponent,
    ZxAuthorMentionsComponent,
    CommentsListComponent,
  ],
  templateUrl: './zx-author-details.component.html',
  styleUrl: './zx-author-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZxAuthorDetailsComponent {
  @Input({required: true}) core!: AuthorCoreDto;
  /** Active tab id from the route (`author/:id/:tab`); null = default tab. */
  @Input() activeTab: string | null = null;
  @ViewChild(ZxTabsComponent, {read: ElementRef}) private tabsRef!: ElementRef<HTMLElement>;

  getInitialTabIndex(core: AuthorCoreDto): number {
    const index = this.activeTab ? this.getTabs(core).indexOf(this.activeTab as AuthorTabId) : -1;

    return index >= 0 ? index : 0;
  }

  getTabHref(tabId: AuthorTabId): string {
    return `/author/${this.core.id}/${encodeURIComponent(tabId)}`;
  }

  private getTabs(core: AuthorCoreDto): AuthorTabId[] {
    const tabs: AuthorTabId[] = [];

    if (core.tabs.hasPictures || core.tabs.hasTunes || core.tabs.hasProds) tabs.push('best');
    if (core.tabs.hasPictures) tabs.push('gfx');
    if (core.tabs.hasTunes) tabs.push('music');
    if (core.tabs.hasProds) tabs.push('software');

    if (core.tabs.hasCollaborators) tabs.push('collaborators');
    if (core.tabs.hasMentions) tabs.push('mentions');
    tabs.push('discussion');

    return tabs;
  }

  onTabChange(_: number): void {
    scrollToElementIfHidden(this.tabsRef?.nativeElement);
  }
}
