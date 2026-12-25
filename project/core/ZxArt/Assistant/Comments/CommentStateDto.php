<?php

declare(strict_types=1);

namespace ZxArt\Assistant\Comments;

/**
 * What a plan shows of the comment it marks.
 */
final readonly class CommentStateDto
{
    public function __construct(
        public int $id,
        /** The beginning of its text. */
        public string $title,
        /** Null when the user may not mark it. */
        public ?bool $handled,
    ) {
    }
}
