import {TestBed} from '@angular/core/testing';
import {TranslateModule} from '@ngx-translate/core';
import {SvgIconRegistryService} from 'angular-svg-icon';
import {of} from 'rxjs';
import {describe, expect, it} from 'vitest';
import {ElementPrivilegesApiService} from '../../../../shared/services/element-privileges-api.service';
import {ProdCoreDto} from '../../models/prod-core.dto';
import {ProdReleaseDto} from '../../models/prod-release.dto';
import {release} from '../../models/prod-release.fixture';
import {ProdReleasesApiService} from '../../services/prod-releases-api.service';
import {ZxProdHeroComponent} from './zx-prod-hero.component';

function render(releases: ProdReleaseDto[]) {
  TestBed.configureTestingModule({
    imports: [ZxProdHeroComponent, TranslateModule.forRoot()],
    providers: [
      {provide: ProdReleasesApiService, useValue: {getReleases: () => of(releases)}},
      {provide: ElementPrivilegesApiService, useValue: {getPrivileges: () => of({uploadScreenshot: true})}},
      {provide: SvgIconRegistryService, useValue: {loadSvg: () => undefined}},
    ],
  });
  // the hero's own markup is a wall of shared components; what is tested is what it offers to play
  TestBed.overrideComponent(ZxProdHeroComponent, {set: {template: '', imports: []}});
  const fixture = TestBed.createComponent(ZxProdHeroComponent);
  fixture.componentRef.setInput('core', {elementId: 5, legalStatus: 'allowed', externalLink: ''} as ProdCoreDto);
  fixture.detectChanges();
  return fixture.componentInstance;
}

describe('ZxProdHeroComponent', () => {
  it('offers to play the production online, with the release people play most', () => {
    const hero = render([release(1, {playsCount: 2}), release(2, {playsCount: 9})]);

    expect(hero.playRelease?.id).toBe(2);
  });

  it('offers no play when none of the releases runs in the browser', () => {
    const hero = render([release(1, {isPlayable: false})]);

    expect(hero.playRelease).toBeNull();
  });

  it('lets the player take a screenshot when the visitor may upload one', () => {
    const hero = render([release(1)]);

    expect(hero.canUploadScreenshot).toBe(true);
  });
});
