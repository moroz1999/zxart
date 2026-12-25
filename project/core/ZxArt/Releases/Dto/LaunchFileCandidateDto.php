<?php

declare(strict_types=1);

namespace ZxArt\Releases\Dto;

/** A file of a release an emulator can start, as the parsed structure knows it. */
final readonly class LaunchFileCandidateDto
{
    public function __construct(
        public int $id,
        public string $path,
    ) {
    }
}
