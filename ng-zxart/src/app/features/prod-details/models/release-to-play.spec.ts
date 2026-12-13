import {describe, expect, it} from 'vitest';
import {releaseToPlay} from './release-to-play';
import {release} from './prod-release.fixture';

describe('releaseToPlay', () => {
  it('starts the release people play most', () => {
    const releases = [release(1, {playsCount: 3}), release(2, {playsCount: 40}), release(3, {playsCount: 7})];

    expect(releaseToPlay(releases)?.id).toBe(2);
  });

  it('takes the first of equally played releases', () => {
    expect(releaseToPlay([release(1), release(2)])?.id).toBe(1);
  });

  it('passes over releases that cannot run in the browser, however popular', () => {
    const releases = [
      release(1, {playsCount: 90, isPlayable: false}),
      release(2, {playsCount: 80, isDownloadable: false}),
      release(3, {playsCount: 70, playUrl: null}),
      release(4, {playsCount: 60, emulatorType: 'unknown-machine'}),
      release(5, {playsCount: 1}),
    ];

    expect(releaseToPlay(releases)?.id).toBe(5);
  });

  it('offers nothing when no release runs in the browser', () => {
    expect(releaseToPlay([release(1, {isPlayable: false})])).toBeNull();
  });
});
