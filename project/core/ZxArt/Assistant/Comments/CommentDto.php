<?php

declare(strict_types=1);

namespace ZxArt\Assistant\Comments;

/**
 * A comment as the assistant reads it, with the replies to it.
 */
final readonly class CommentDto
{
    /**
     * @param bool|null $handled whether its corrections are made; null when the user may not know
     * @param list<CommentDto> $replies
     */
    public function __construct(
        public int $id,
        public ?string $author,
        public string $date,
        public string $text,
        public ?bool $handled,
        public array $replies,
    ) {
    }
}
