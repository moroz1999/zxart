<?php
declare(strict_types=1);

namespace ZxArt\Comments;

/**
 * @psalm-api
 */
readonly class CommentDto
{
    /**
     * @param CommentDto[] $children
     */
    public function __construct(
        public int $id,
        public ?CommentAuthorDto $author,
        public string $date,
        public string $content,
        public string $originalContent,
        public string $translated,
        public bool $canEdit,
        public bool $canDelete,
        public ?CommentTargetDto $target = null,
        public ?int $parentId = null,
        public array $children = [],
        public bool $canRetranslate = false,
        /** Whether the corrections it asks for are made; null when the reader may not know. */
        public ?bool $handled = null,
    ) {
    }
}
