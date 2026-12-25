<?php

declare(strict_types=1);

namespace ZxArt\Prods\Rest;

use Symfony\Component\ObjectMapper\Attribute\Map;
use Symfony\Component\ObjectMapper\Transform\MapCollection;
use ZxArt\Releases\Rest\LaunchFileRestDto;

readonly class ProdReleaseRestDto
{
    /**
     * @param string[]                   $runsOnHardware
     * @param ProdLanguageInfoRestDto[]  $languages
     * @param ProdHardwareInfoRestDto[]  $hardware
     * @param ProdGroupRefRestDto[]      $releaseBy
     * @param ProdReleaseFormatRestDto[] $formats
     * @param LaunchFileRestDto[]        $launchFiles
     * @param ProdLinkInfoRestDto[]      $externalLinks
     * @param ProdFileRestDto[]          $screenshots
     */
    public function __construct(
        public int $id,
        public string $title,
        public string $url,
        public int $year,
        public string $version,
        public string $releaseType,
        public ?string $releaseTypeLabel,
        public array $runsOnHardware,
        public string $description,
        public bool $isRealtime,
        public ?ProdPartyInfoRestDto $party,
        #[Map(transform: MapCollection::class)]
        public array $languages,
        #[Map(transform: MapCollection::class)]
        public array $hardware,
        #[Map(transform: MapCollection::class)]
        public array $releaseBy,
        #[Map(transform: MapCollection::class)]
        public array $formats,
        public bool $isDownloadable,
        public bool $isPlayable,
        public ?string $downloadUrl,
        public ?string $playUrl,
        public ?string $fileName,
        public ?string $emulatorType,
        public ?int $launchFileId,
        public ?string $launchFilePath,
        #[Map(transform: MapCollection::class)]
        public array $launchFiles,
        public string $prodLegalStatus,
        public string $prodExternalLink,
        public int $downloadsCount,
        public int $playsCount,
        public ProdVotingRestDto $voting,
        #[Map(transform: MapCollection::class)]
        public array $externalLinks,
        #[Map(transform: MapCollection::class)]
        public array $screenshots,
    ) {
    }
}
