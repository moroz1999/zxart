import {ChangeDetectionStrategy, Component, Input, OnChanges} from '@angular/core';
import {SvgIconComponent, SvgIconRegistryService} from 'angular-svg-icon';
import {environment} from '../../../../environments/environment';
import {entityTypeIcon} from '../../models/entity-type-icon';

/** Tells what kind of entity a search result is: a tune, a production, a release, … */
@Component({
  selector: 'zx-entity-type-icon',
  standalone: true,
  imports: [SvgIconComponent],
  templateUrl: './zx-entity-type-icon.component.html',
  styleUrl: './zx-entity-type-icon.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ZxEntityTypeIconComponent implements OnChanges {
  /** Structure type of the entity, e.g. `zxProd`. */
  @Input({required: true}) type!: string;

  iconName = '';

  constructor(private readonly iconReg: SvgIconRegistryService) {}

  ngOnChanges(): void {
    this.iconName = entityTypeIcon(this.type);
    this.iconReg.loadSvg(`${environment.svgUrl}${this.iconName}.svg`, this.iconName)?.subscribe();
  }
}
