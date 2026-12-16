import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe, expect, it} from 'vitest';
import {MUSIC_SEARCH_FORMAT_GROUPS} from './music-search-filters';

describe('music search sound groups', () => {
  it('offers Turbo Sound Next', () => {
    expect(MUSIC_SEARCH_FORMAT_GROUPS).toContain('aynext');
  });

  it.each(['en', 'ru', 'es'])('names Turbo Sound Next and every offered group in %s', language => {
    const bundle = JSON.parse(readFileSync(resolve(`src/assets/i18n/${language}.json`), 'utf8'));
    const labels: Record<string, string> = bundle.player.formatGroup;

    expect(labels['aynext'] ?? '').toContain('Turbo Sound Next');
    expect(MUSIC_SEARCH_FORMAT_GROUPS.filter(group => !labels[group])).toEqual([]);
  });
});
