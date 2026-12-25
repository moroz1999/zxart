<?php

declare(strict_types=1);

namespace ZxArt\Releases\Rest;

final readonly class LaunchFileRestDto
{
    public function __construct(
        public string $path,
        public string $playUrl,
    ) {
    }
}
