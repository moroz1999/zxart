<?php

declare(strict_types=1);

namespace ZxArt\Assistant\Comments;

use ZxArt\Assistant\Actions\Arguments;

/**
 * The arguments of `set_comment_handled`.
 */
final readonly class SetCommentHandledArgumentsDto
{
    public const string SCHEMA = <<<'JSON'
        {
            "type": "object",
            "properties": {
                "id": {"type": "integer", "description": "the comment"},
                "handled": {"type": "boolean", "description": "true once its corrections are made, false to take the mark back"}
            },
            "required": ["id", "handled"],
            "additionalProperties": false
        }
        JSON;

    public function __construct(
        public int $id,
        public bool $handled,
    ) {
    }

    public static function from(Arguments $arguments): self
    {
        return new self(
            id: $arguments->id('id'),
            handled: $arguments->flag('handled'),
        );
    }
}
