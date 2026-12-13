import {toSupportedEmulatorType} from '../../emulator/engines/emulator-engine';
import {ProdReleaseDto} from './prod-release.dto';

/**
 * The release a production's "Play online" starts: of those that run in the
 * browser, the one played most, the first of them on a tie.
 */
export function releaseToPlay(releases: ProdReleaseDto[]): ProdReleaseDto | null {
  let chosen: ProdReleaseDto | null = null;
  for (const release of releases) {
    if (runsInBrowser(release) && (chosen === null || release.playsCount > chosen.playsCount)) {
      chosen = release;
    }
  }
  return chosen;
}

function runsInBrowser(release: ProdReleaseDto): boolean {
  return release.isPlayable
    && release.isDownloadable
    && release.playUrl !== null
    && toSupportedEmulatorType(release.emulatorType) !== null;
}
