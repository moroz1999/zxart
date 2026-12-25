<?php

declare(strict_types=1);

namespace ZxArt\Assistant\Comments;

/**
 * A comment's text as it was typed: the storage keeps it as HTML.
 */
final readonly class CommentText
{
    public static function plain(string $stored): string
    {
        $withLines = preg_replace('~<br\s*/?>\R?~i', "\n", $stored) ?? $stored;

        return trim(html_entity_decode(strip_tags($withLines), ENT_QUOTES | ENT_HTML5));
    }
}
