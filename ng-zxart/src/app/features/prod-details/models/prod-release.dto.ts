import {LaunchFileDto} from '../../emulator/models/launch-file.dto';
import {
  ProdGroupRefDto,
  ProdHardwareInfoDto,
  ProdLanguageInfoDto,
  ProdLinkInfoDto,
  ProdPartyInfoDto,
  ProdVotingDto,
} from './prod-core.dto';
import {ProdFileDto} from './prod-file.dto';

export interface ProdReleaseFormatDto {
  format: string;
  emoji: string;
}

export interface ProdReleaseDto {
  id: number;
  title: string;
  url: string;
  year: number;
  version: string;
  releaseType: string;
  releaseTypeLabel: string | null;
  /** What the release runs on — its own codes plus its production's; the emulator is set up from it. */
  runsOnHardware: string[];
  description: string;
  isRealtime: boolean;
  party: ProdPartyInfoDto | null;
  languages: ProdLanguageInfoDto[];
  hardware: ProdHardwareInfoDto[];
  releaseBy: ProdGroupRefDto[];
  formats: ProdReleaseFormatDto[];
  isDownloadable: boolean;
  isPlayable: boolean;
  downloadUrl: string | null;
  playUrl: string | null;
  fileName: string | null;
  emulatorType: string | null;
  launchFileId: number | null;
  launchFilePath: string | null;
  /** Every file the visitor may start, the recommended one first. */
  launchFiles: LaunchFileDto[];
  prodLegalStatus: string;
  prodExternalLink: string;
  downloadsCount: number;
  playsCount: number;
  voting: ProdVotingDto;
  externalLinks: ProdLinkInfoDto[];
  screenshots: ProdFileDto[];
}

export interface ProdReleasesPayload {
  releases: ProdReleaseDto[];
}
