import {firstValueFrom, of} from 'rxjs';
import {describe, expect, it} from 'vitest';
import {CurrentUserService} from '../../../shared/services/current-user.service';
import {RadioPresetCriteriaService} from './radio-preset-criteria.service';

describe('RadioPresetCriteriaService', () => {
  it('plays Turbo Sound Next tunes in the AY preset', async () => {
    const service = new RadioPresetCriteriaService({user$: of(null)} as unknown as CurrentUserService);

    const criteria = await firstValueFrom(service.buildCriteria('ay'));

    expect(criteria.formatGroupsInclude).toContain('aynext');
  });
});
