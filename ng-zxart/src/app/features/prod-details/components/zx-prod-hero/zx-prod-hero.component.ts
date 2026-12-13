import {ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Input, OnInit} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {forkJoin} from 'rxjs';
import {CommonModule} from '@angular/common';
import {TranslateModule, TranslateService} from '@ngx-translate/core';
import {SvgIconComponent, SvgIconRegistryService} from 'angular-svg-icon';
import {environment} from '../../../../../environments/environment';
import {ProdCategoryRefDto, ProdCoreDto} from '../../models/prod-core.dto';
import {ProdReleaseDto} from '../../models/prod-release.dto';
import {releaseToPlay} from '../../models/release-to-play';
import {ProdReleasesApiService} from '../../services/prod-releases-api.service';
import {ElementPrivilegesApiService} from '../../../../shared/services/element-privileges-api.service';
import {ZxEmulatorPlayButtonComponent} from '../../../../shared/ui/zx-emulator-play-button/zx-emulator-play-button.component';
import {ZxProdEditingControlsComponent} from '../zx-prod-editing-controls/zx-prod-editing-controls.component';
import {ZxButtonComponent} from '../../../../shared/ui/zx-button/zx-button.component';
import {ZxButtonControlsComponent} from '../../../../shared/ui/zx-button-controls/zx-button-controls.component';
import {ZxChipComponent} from '../../../../shared/ui/zx-chip/zx-chip.component';
import {ZxHardwareIconComponent} from '../../../../shared/ui/zx-hardware-icon/zx-hardware-icon.component';
import {ZxInlineComponent} from '../../../../shared/ui/zx-inline/zx-inline.component';
import {ZxCalloutComponent} from '../../../../shared/ui/zx-callout/zx-callout.component';
import {ZxAddedByComponent} from '../../../../shared/ui/zx-added-by/zx-added-by.component';
import {ZxItemControlsComponent} from '../../../../shared/ui/zx-item-controls/zx-item-controls.component';
import {ZxProdPeopleRowComponent} from '../../../../shared/ui/zx-prod-people-row/zx-prod-people-row.component';
import {ZxYoutubeEmbedComponent} from '../../../../shared/ui/zx-youtube-embed/zx-youtube-embed.component';
import {ZxHeroComponent} from '../../../../shared/ui/zx-hero/zx-hero.component';
import {ZxHeroTitleComponent} from '../../../../shared/ui/zx-hero-title/zx-hero-title.component';
import {ZxHeroBarComponent} from '../../../../shared/ui/zx-hero-bar/zx-hero-bar.component';
import {ZxFactsComponent} from '../../../../shared/ui/zx-facts/zx-facts.component';
import {ZxFactComponent} from '../../../../shared/ui/zx-facts/zx-fact.component';
import {ZxMetaRowComponent} from '../../../../shared/ui/zx-meta-row/zx-meta-row.component';
import {ZxExtLinkDto, ZxExtLinksComponent} from '../../../../shared/ui/zx-ext-links/zx-ext-links.component';
import {ZxCounterItem, ZxCountersComponent} from '../../../../shared/ui/zx-counters/zx-counters.component';
import {ZxPartyProvenanceComponent} from '../../../../shared/lib/zx-party-provenance/zx-party-provenance.component';
import {ZxLanguageFlagComponent} from '../../../../shared/ui/zx-language-flag/zx-language-flag.component';

@Component({
  selector: 'zx-prod-hero',
  standalone: true,
  imports: [ZxLanguageFlagComponent, ZxEmulatorPlayButtonComponent,
    CommonModule,
    TranslateModule,
    SvgIconComponent,
    ZxProdEditingControlsComponent,
    ZxButtonComponent,
    ZxButtonControlsComponent,
    ZxChipComponent,
    ZxHardwareIconComponent,
    ZxInlineComponent,
    ZxCalloutComponent,
    ZxAddedByComponent,
    ZxItemControlsComponent,
    ZxProdPeopleRowComponent,
    ZxYoutubeEmbedComponent,
    ZxHeroComponent,
    ZxHeroTitleComponent,
    ZxHeroBarComponent,
    ZxFactsComponent,
    ZxFactComponent,
    ZxMetaRowComponent,
    ZxExtLinksComponent,
    ZxCountersComponent,
    ZxPartyProvenanceComponent,
  ],
  templateUrl: './zx-prod-hero.component.html',
  styleUrls: ['./zx-prod-hero.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZxProdHeroComponent implements OnInit {
  @Input({required: true}) core!: ProdCoreDto;

  /** What "Play online" starts; null hides it. */
  playRelease: ProdReleaseDto | null = null;
  canUploadScreenshot = false;

  constructor(
    private readonly translate: TranslateService,
    private readonly iconReg: SvgIconRegistryService,
    private readonly releasesApi: ProdReleasesApiService,
    private readonly privilegesApi: ElementPrivilegesApiService,
    private readonly cdr: ChangeDetectorRef,
    private readonly destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    this.iconReg.loadSvg(`${environment.svgUrl}cart.svg`, 'cart')?.subscribe();
    this.iconReg.loadSvg(`${environment.svgUrl}dollar.svg`, 'dollar')?.subscribe();
    forkJoin({
      releases: this.releasesApi.getReleases(this.core.elementId),
      privileges: this.privilegesApi.getPrivileges(this.core.elementId, ['uploadScreenshot']),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({releases, privileges}) => {
      this.playRelease = releaseToPlay(releases);
      this.canUploadScreenshot = privileges.uploadScreenshot === true;
      this.cdr.markForCheck();
    });
  }

  get showDonateButton(): boolean {
    return this.core.legalStatus === 'donationware' && this.core.externalLink !== '';
  }

  get showBuyButton(): boolean {
    return this.core.legalStatus === 'insales' && this.core.externalLink !== '';
  }

  /** With a donate/buy button in the hero bar, the plain link is the homepage. */
  get externalLinkLabelKey(): string {
    if (this.showDonateButton || this.showBuyButton) {
      return 'prod-details.homepage';
    }
    return 'prod-details.open_externallink';
  }

  /**
   * Every category of every path, root first, so the whole chain a production is
   * filed under is on screen. Paths that share a section repeat it, so an id is
   * kept only the first time it appears.
   */
  get categories(): ProdCategoryRefDto[] {
    const seen = new Set<number>();
    const categories: ProdCategoryRefDto[] = [];
    for (const path of this.core.categoriesPaths) {
      for (const category of path.categories) {
        if (!seen.has(category.id)) {
          seen.add(category.id);
          categories.push(category);
        }
      }
    }
    return categories;
  }

  get showLegalStatus(): boolean {
    return this.core.legalStatus !== 'unknown';
  }

  /** The prod's own site plus its catalogued outbound links, in one meta row. */
  get externalLinks(): ZxExtLinkDto[] {
    const links: ZxExtLinkDto[] = [];
    if (this.core.externalLink) {
      links.push({url: this.core.externalLink, label: this.translate.instant(this.externalLinkLabelKey)});
    }
    for (const link of this.core.links) {
      links.push({url: link.url, label: link.name});
    }
    return links;
  }

  get counters(): ZxCounterItem[] {
    const items: ZxCounterItem[] = [];
    if (this.core.voting.votes > 0) {
      items.push({value: this.core.voting.votes.toFixed(2), labelKey: 'hero.rating'});
    }
    items.push({value: this.core.voting.votesAmount, labelKey: 'hero.votes'});
    if (this.core.legalStatus !== 'insales') {
      items.push({value: this.core.downloadsCount, labelKey: 'hero.downloads'});
      items.push({value: this.core.playsCount, labelKey: 'hero.plays'});
    }
    return items;
  }
}
