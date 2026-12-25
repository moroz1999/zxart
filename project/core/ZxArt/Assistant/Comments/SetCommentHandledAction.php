<?php

declare(strict_types=1);

namespace ZxArt\Assistant\Comments;

use Override;
use ZxArt\Assistant\Actions\Arguments;
use ZxArt\Assistant\Actions\ChangeKind;
use ZxArt\Assistant\Actions\WriteAction;
use ZxArt\Comments\CommentDto as SiteCommentDto;
use ZxArt\Comments\CommentsService;
use ZxArt\Comments\Exception\CommentAccessDeniedException;
use ZxArt\Comments\Exception\CommentNotFoundException;
use ZxArt\Shared\EntityType;

/**
 * Marks a comment whose corrections are made.
 *
 * @psalm-api
 */
final readonly class SetCommentHandledAction implements WriteAction
{
    private const int TITLE_LENGTH = 200;

    public function __construct(
        private CommentsService $commentsService,
    ) {
    }

    #[Override]
    public function name(): string
    {
        return 'set_comment_handled';
    }

    #[Override]
    public function description(): string
    {
        return 'Marks a comment as handled once the corrections it asks for are made, or takes the mark back. '
            . 'Put it after the actions that make the corrections.';
    }

    #[Override]
    public function schema(): string
    {
        return SetCommentHandledArgumentsDto::SCHEMA;
    }

    #[Override]
    public function kind(): ChangeKind
    {
        return ChangeKind::Update;
    }

    #[Override]
    public function entityType(): EntityType
    {
        return EntityType::Comment;
    }

    /**
     * @throws CommentNotFoundException
     */
    #[Override]
    public function state(Arguments $arguments): CommentStateDto
    {
        $comment = $this->commentsService->getComment(SetCommentHandledArgumentsDto::from($arguments)->id);

        return new CommentStateDto(
            id: $comment->id,
            title: mb_strimwidth(CommentText::plain($comment->content), 0, self::TITLE_LENGTH, '…'),
            handled: $comment->handled,
        );
    }

    /**
     * @throws CommentNotFoundException
     * @throws CommentAccessDeniedException
     */
    #[Override]
    public function write(Arguments $arguments): SiteCommentDto
    {
        $argumentsDto = SetCommentHandledArgumentsDto::from($arguments);

        return $this->commentsService->setHandled($argumentsDto->id, $argumentsDto->handled);
    }
}
