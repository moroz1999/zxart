<?php

declare(strict_types=1);

namespace ZxArt\Releases\Dto;

use Symfony\Component\ObjectMapper\Attribute\Map;
use ZxArt\Releases\Rest\LaunchFileRestDto;

#[Map(target: LaunchFileRestDto::class)]
final readonly class LaunchFileDto
{
    public function __construct(
        public string $path,
        public string $playUrl,
    ) {
    }
}
