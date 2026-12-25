<?php

declare(strict_types=1);

namespace ZxArt\Assistant\Comments;

use Override;
use ZxArt\Assistant\Actions\Arguments;
use ZxArt\Assistant\Actions\IdArgumentsDto;
use ZxArt\Assistant\Actions\ReadAction;
use ZxArt\Comments\CommentDto as SiteCommentDto;
use ZxArt\Comments\CommentsService;
use ZxArt\Comments\Exception\CommentNotFoundException;
use ZxArt\Comments\Exception\CommentOperationException;

/**
 * Reads what visitors wrote under an entity.
 *
 * @psalm-api
 */
final readonly class GetCommentsAction implements ReadAction
{
    public function __construct(
        private CommentsService $commentsService,
    ) {
    }

    #[Override]
    public function name(): string
    {
        return 'get_comments';
    }

    #[Override]
    public function description(): string
    {
        return 'Reads the comments visitors left on an entity (prod, release, author, group or an alias), with the replies '
            . 'to them: author, date, text and whether the corrections a comment asks for are already made (handled). '
            . 'The comments of a prod and of its releases are separate.';
    }

    #[Override]
    public function schema(): string
    {
        return IdArgumentsDto::SCHEMA;
    }

    /**
     * @throws CommentNotFoundException
     * @throws CommentOperationException
     */
    #[Override]
    public function read(Arguments $arguments): EntityCommentsDto
    {
        return new EntityCommentsDto($this->comments($this->commentsService->getCommentsTree(IdArgumentsDto::from($arguments)->id)));
    }

    /**
     * @param array<array-key, SiteCommentDto> $comments
     * @return list<CommentDto>
     */
    private function comments(array $comments): array
    {
        return array_values(array_map(fn(SiteCommentDto $comment): CommentDto => new CommentDto(
            id: $comment->id,
            author: $comment->author?->name,
            date: $comment->date,
            text: CommentText::plain($comment->content),
            handled: $comment->handled,
            replies: $this->comments($comment->children),
        ), $comments));
    }
}
