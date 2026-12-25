import {ProdReleaseDto} from './prod-release.dto';

/** A release for tests: playable in the browser unless the fields say otherwise. */
export function release(id: number, fields: Partial<ProdReleaseDto> = {}): ProdReleaseDto {
  return {
    id, title: `Release ${id}`, url: `/release/${id}`, year: 1990, version: '', releaseType: 'original',
    releaseTypeLabel: null, runsOnHardware: [], description: '', isRealtime: false, party: null,
    languages: [], hardware: [], releaseBy: [], formats: [], isDownloadable: true, isPlayable: true,
    downloadUrl: `/file/${id}`, playUrl: `/play/${id}`, fileName: `game${id}.tap`, emulatorType: 'zxm8',
    launchFileId: null, launchFilePath: null, launchFiles: [], prodLegalStatus: 'allowed', prodExternalLink: '',
    downloadsCount: 0, playsCount: 0, voting: {votes: 0, votesAmount: 0, userVote: null, denyVoting: false},
    externalLinks: [], screenshots: [],
    ...fields,
  } as ProdReleaseDto;
}
