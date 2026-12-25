<?php

declare(strict_types=1);

namespace ZxArt\Assistant\Chat\Rest;

final readonly class MessageSentRestDto
{
    /**
     * @param int|null $runId the run started for the message; null when a working run will read it
     */
    public function __construct(
        public ?int $runId,
    ) {
    }
}
