<?php
declare(strict_types=1);

namespace ZxArt\Controllers;

use CmsHttpResponse;
use controller;
use DbLoggableApplication;
use Monolog\Logger;
use Symfony\Component\ObjectMapper\ObjectMapper;
use JsonException;
use Throwable;
use UnexpectedValueException;
use ZxArt\Comments\CommentRestDto;
use ZxArt\Comments\CommentsListRestDto;
use ZxArt\Comments\CommentsService;
use ZxArt\Comments\Exception\CommentAccessDeniedException;
use ZxArt\Comments\Exception\CommentsException;

class CommentsData extends LoggedControllerApplication
{
    use DbLoggableApplication;

    public $rendererName = 'json';

    public function __construct(
        controller                       $controller,
        Logger                           $logger,
        private readonly ObjectMapper    $objectMapper,
        private readonly CommentsService $commentsService,
    )
    {
        parent::__construct($controller, $logger);
    }

    public function initialize(): void
    {
        $this->startSession('public');
        $this->createRenderer();
    }

    public function execute($controller): void
    {
        $this->startDbLogging();

        $action = $this->getParameter('action');
        if (!$action) {
            $this->handleGet();
        } elseif ($action === 'list') {
            $this->handleList();
        } elseif ($action === 'add') {
            $this->handleAdd();
        } elseif ($action === 'update') {
            $this->handleUpdate();
        } elseif ($action === 'delete') {
            $this->handleDelete();
        } elseif ($action === 'retranslate') {
            $this->handleRetranslate();
        } elseif ($action === 'setHandled') {
            $this->handleSetHandled();
        } elseif ($action === 'latest') {
            $this->handleLatest();
        } elseif ($action === 'byAuthor') {
            $this->handleByAuthor();
        } else {
            $this->assignError('Unknown action', 400);
        }
        $this->renderer->display();
        
        $this->saveDbLog();
    }

    protected function handleList(): void
    {
        $page = (int)$this->getParameter('page') ?: 1;
        $languageCode = $this->getLanguageCodeParameter();

        try {
            $listDto = $this->commentsService->getAllCommentsPaginated($page, $languageCode);
            $this->assignSuccess($this->objectMapper->map($listDto, CommentsListRestDto::class));
        } catch (Throwable $e) {
            $this->logThrowable('CommentsData::handleList', $e);
            $this->assignError('Internal server error');
        }
    }

    protected function handleGet(): void
    {
        $elementId = (int)$this->getParameter('id');
        if (!$elementId) {
            $this->assignError('No ID provided', 400);
            return;
        }
        $languageCode = $this->getLanguageCodeParameter();

        try {
            $internalTree = $this->commentsService->getCommentsTree($elementId, $languageCode);
            $restTree = array_map(fn($dto) => $this->objectMapper->map($dto, CommentRestDto::class), $internalTree);
            $this->assignSuccess($restTree);
        } catch (CommentsException $e) {
            $this->logThrowable('CommentsData::handleGet', $e);
            $this->assignError($e->getMessage(), 400);
        } catch (Throwable $e) {
            $this->logThrowable('CommentsData::handleGet', $e);
            $this->assignError('Internal server error');
        }
    }

    protected function handleAdd(): void
    {
        $targetId = (int)$this->getParameter('id');
        $content = $this->getParameter('content');

        if (!$targetId || !$content) {
            $this->assignError('Missing parameters', 400);
            return;
        }

        try {
            $commentDto = $this->commentsService->addComment($targetId, $content);
            $this->assignSuccess($this->objectMapper->map($commentDto, CommentRestDto::class));
        } catch (CommentsException $e) {
            $this->logThrowable('CommentsData::handleAdd', $e);
            $this->assignError($e->getMessage(), 400);
        } catch (Throwable $e) {
            $this->logThrowable('CommentsData::handleAdd', $e);
            $this->assignError('Failed to add comment');
        }
    }

    protected function handleUpdate(): void
    {
        $commentId = (int)$this->getParameter('id');
        $content = $this->getParameter('content');

        if (!$commentId || !$content) {
            $this->assignError('Missing parameters', 400);
            return;
        }

        try {
            $commentDto = $this->commentsService->updateComment($commentId, $content);
            $this->assignSuccess($this->objectMapper->map($commentDto, CommentRestDto::class));
        } catch (CommentsException $e) {
            $this->logThrowable('CommentsData::handleUpdate', $e);
            $this->assignError($e->getMessage(), 400);
        } catch (Throwable $e) {
            $this->logThrowable('CommentsData::handleUpdate', $e);
            $this->assignError('Failed to update comment');
        }
    }

    protected function handleDelete(): void
    {
        $commentId = (int)$this->getParameter('id');
        if (!$commentId) {
            $this->assignError('Missing ID', 400);
            return;
        }

        try {
            $this->commentsService->deleteComment($commentId);
            $this->assignSuccess(null);
        } catch (CommentsException $e) {
            $this->logThrowable('CommentsData::handleDelete', $e);
            $this->assignError($e->getMessage(), 400);
        } catch (Throwable $e) {
            $this->logThrowable('CommentsData::handleDelete', $e);
            $this->assignError('Failed to delete comment');
        }
    }

    protected function handleSetHandled(): void
    {
        $commentId = (int)$this->getParameter('id');
        if (!$commentId) {
            $this->assignError('Missing ID', 400);
            return;
        }

        try {
            $commentDto = $this->commentsService->setHandled(
                $commentId,
                (int)$this->getParameter('handled') === 1,
                $this->getLanguageCodeParameter(),
            );
            $this->assignSuccess($this->objectMapper->map($commentDto, CommentRestDto::class));
        } catch (CommentAccessDeniedException $e) {
            $this->assignError($e->getMessage(), 403);
        } catch (CommentsException $e) {
            $this->assignError($e->getMessage(), 400);
        } catch (Throwable $e) {
            $this->logThrowable('CommentsData::handleSetHandled', $e);
            $this->assignError('Failed to mark comment as handled');
        }
    }

    protected function handleRetranslate(): void
    {
        $commentId = (int)$this->getParameter('id');
        if (!$commentId) {
            $this->assignError('Missing ID', 400);
            return;
        }

        try {
            $commentDto = $this->commentsService->retranslateComment($commentId, $this->getLanguageCodeParameter());
            $this->assignSuccess($this->objectMapper->map($commentDto, CommentRestDto::class));
        } catch (CommentAccessDeniedException $e) {
            $this->assignError($e->getMessage(), 403);
        } catch (CommentsException $e) {
            $this->assignError($e->getMessage(), 400);
        } catch (JsonException | UnexpectedValueException $e) {
            // the translator answered with nothing usable, even after its retries
            $this->logThrowable('CommentsData::handleRetranslate', $e);
            $this->assignError('Translation failed', 502);
        } catch (Throwable $e) {
            $this->logThrowable('CommentsData::handleRetranslate', $e);
            $this->assignError('Failed to retranslate comment');
        }
    }

    protected function handleLatest(): void
    {
        $limit = (int)$this->getParameter('limit') ?: 10;
        $languageCode = $this->getLanguageCodeParameter();

        try {
            $comments = $this->commentsService->getLatestComments($limit, $languageCode);
            $restComments = array_map(
                fn($dto) => $this->objectMapper->map($dto, CommentRestDto::class),
                $comments
            );
            $this->assignSuccess($restComments);
        } catch (Throwable $e) {
            $this->logThrowable('CommentsData::handleLatest', $e);
            $this->assignError('Internal server error');
        }
    }

    protected function handleByAuthor(): void
    {
        $authorId = (int)$this->getParameter('id');
        if (!$authorId) {
            $this->assignError('No ID provided', 400);
            return;
        }
        $page = max(1, (int)($this->getParameter('page') ?: 1));
        $perPage = max(1, (int)($this->getParameter('perPage') ?: CommentsService::COMMENTS_PER_PAGE));
        $languageCode = $this->getLanguageCodeParameter();

        try {
            $listDto = $this->commentsService->getAuthorCommentsPaginated($authorId, $page, $languageCode, $perPage);
            $this->assignSuccess($this->objectMapper->map($listDto, CommentsListRestDto::class));
        } catch (Throwable $e) {
            $this->logThrowable('CommentsData::handleByAuthor', $e);
            $this->assignError('Internal server error');
        }
    }

    private function assignSuccess(mixed $data): void
    {
        $this->renderer->assign('body', $data);
    }

    private function getLanguageCodeParameter(): ?string
    {
        $languageCode = (string)($this->getParameter('lang') ?? '');
        if ($languageCode === '') {
            return null;
        }

        return $languageCode;
    }

    private function assignError(string $message, int $statusCode = 500): void
    {
        CmsHttpResponse::getInstance()->setStatusCode((string)$statusCode);
        $this->renderer->assign('body', ['errorMessage' => $message]);
    }

    public function getUrlName()
    {
        return '';
    }
}
