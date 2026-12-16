import {HttpClient} from '@angular/common/http';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {firstValueFrom, of} from 'rxjs';
import {describe, expect, it} from 'vitest';
import {SearchService} from './search.service';

const TYPES = ['author', 'party', 'group', 'zxProd', 'zxPicture', 'zxMusic', 'pressArticle'];

describe('SearchService', () => {
  it('gives every kind of result an icon of its own that exists', async () => {
    const sets = TYPES.map(type => ({type, items: [{title: type, url: `/${type}/1`}]}));
    const service = new SearchService({get: () => of({sets})} as unknown as HttpClient);

    const icons = (await firstValueFrom(service.search('elite'))).map(group => group.icon);

    expect(icons).toHaveLength(TYPES.length);
    expect(new Set(icons).size).toBe(TYPES.length);
    expect(icons.filter(icon => !existsSync(resolve(`src/assets/svg/${icon}.svg`)))).toEqual([]);
  });
});
