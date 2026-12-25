<?php

declare(strict_types=1);

namespace ZxArt\Assistant\Comments;

final readonly class EntityCommentsDto
{
    /**
     * @param list<CommentDto> $comments
     */
    public function __construct(
        public array $comments,
    ) {
    }
}
