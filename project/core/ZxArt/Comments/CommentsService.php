<?php
declare(strict_types=1);

namespace ZxArt\Comments;

use App\Users\CurrentUserService;
use commentElement;
use CommentsHolderInterface;
use JsonException;
use privilegesManager;
use structureManager;
use UnexpectedValueException;
use ZxArt\Ai\Service\PromptSender;
use ZxArt\Comments\Exception\CommentAccessDeniedException;
use ZxArt\Comments\Exception\CommentNotFoundException;
use ZxArt\Comments\Exception\CommentOperationException;
use ZxArt\Comments\Dbal\CommentsDbal;
use ZxArt\LinkTypes;

/**
 * Service for managing comments.
 * Provides operations for creating, updating, deleting, and retrieving a comment tree.
 */
readonly class CommentsService
{
    public const int COMMENTS_PER_PAGE = 50;
    public const int LATEST_COMMENTS_LIMIT = 10;

    public function __construct(
        private structureManager    $structureManager,
        private CurrentUserService  $currentUserService,
        private privilegesManager   $privilegesManager,
        private LatestCommentsCache  $latestCommentsCache,
        private CommentsTransformer  $transformer,
        private CommentsDbal   $commentsDbal,
        private CommentContentPurifier $contentPurifier,
        private CommentTranslationAiService $translationAiService,
    )
    {
    }

    /**
     * Returns a paginated list of all comments sorted by date descending.
     *
     * @param int $page Page number (1-based)
     * @throws CommentOperationException
     */
    public function getAllCommentsPaginated(int $page = 1, ?string $languageCode = null): CommentsListDto
    {
        $count = $this->commentsDbal->countAll();

        $pagesAmount = (int)ceil($count / self::COMMENTS_PER_PAGE);

        if ($page < 1) {
            $page = 1;
        }
        if ($page > $pagesAmount && $pagesAmount > 0) {
            $page = $pagesAmount;
        }

        $offset = ($page - 1) * self::COMMENTS_PER_PAGE;

        $ids = $this->commentsDbal->getIdsPaginated($offset, self::COMMENTS_PER_PAGE);

        $comments = [];
        foreach ($ids as $id) {
            $comment = $this->structureManager->getElementById($id);
            if ($comment instanceof commentElement) {
                $comments[] = $this->transformer->transformToDto($comment, [], $languageCode);
            }
        }

        return new CommentsListDto(
            comments: $comments,
            currentPage: $page,
            pagesAmount: $pagesAmount,
            totalCount: $count,
        );
    }

    /**
     * Returns a comment tree for the specified element.
     *
     * @param int $elementId Target element ID
     * @return CommentDto[]
     * @throws CommentNotFoundException|CommentOperationException If the target element is not found
     */
    public function getCommentsTree(int $elementId, ?string $languageCode = null): array
    {
        $element = $this->structureManager->getElementById($elementId);
        if ($element === null) {
            throw new CommentNotFoundException("Target element not found: {$elementId}");
        }

        return $this->buildTree($elementId, [], $languageCode);
    }

    /**
     * Returns one comment, without the replies to it.
     *
     * @throws CommentNotFoundException If comment is not found
     */
    public function getComment(int $commentId): CommentDto
    {
        $commentElement = $this->structureManager->getElementById($commentId);
        if (!($commentElement instanceof commentElement)) {
            throw new CommentNotFoundException("Comment not found: {$commentId}");
        }

        return $this->transformer->transformToDto($commentElement);
    }

    /**
     * Returns the reply tree (nested children) of a single comment, transformed to DTOs.
     *
     * @return CommentDto[]
     */
    public function getReplies(int $commentId, ?string $languageCode = null): array
    {
        return $this->buildTree($commentId, [], $languageCode);
    }

    /**
     * Recursively builds the comment tree.
     *
     * @param int $parentId Parent element ID
     * @param int[] $visited Visited IDs to prevent infinite recursion
     * @return CommentDto[]
     * @throws CommentOperationException
     * @throws CommentOperationException
     */
    private function buildTree(int $parentId, array $visited = [], ?string $languageCode = null): array
    {
        if (in_array($parentId, $visited, true)) {
            return [];
        }
        $visited[] = $parentId;

        $tree = [];
        $comments = $this->getCommentsList($parentId);

        foreach ($comments as $comment) {
            $children = $this->buildTree((int)$comment->id, $visited, $languageCode);
            $tree[] = $this->transformer->transformToDto($comment, $children, $languageCode);
        }

        return $tree;
    }

    /**
     * Returns a flat list of comments for an element.
     *
     * @param int $parentId Parent element ID (target or another comment)
     * @return commentElement[]
     */
    public function getCommentsList(int $parentId): array
    {
        $parentElement = $this->structureManager->getElementById($parentId);
        if ($parentElement === null) {
            return [];
        }

        $commentsList = [];
        $approvalRequired = false;

        /** @var commentElement[] $comments */
        $comments = $this->structureManager->getElementsChildren($parentId, null, LinkTypes::COMMENT_TARGET->value, 'comment');

        foreach ($comments as $commentElement) {
            if ($approvalRequired === false || $commentElement->approved === 1) {
                $commentsList[] = $commentElement;
            }
        }

        return $commentsList;
    }

    /**
     * Returns a paginated list of comments on all works of the given author.
     *
     * @param int $authorId Author element ID (or alias ID)
     * @param int $page Page number (1-based)
     */
    public function getAuthorCommentsPaginated(
        int $authorId,
        int $page = 1,
        ?string $languageCode = null,
        int $perPage = self::COMMENTS_PER_PAGE,
    ): CommentsListDto
    {
        $count = $this->commentsDbal->countByAuthorId($authorId);
        $pagesAmount = $count > 0 ? (int)ceil($count / $perPage) : 1;

        if ($page < 1) {
            $page = 1;
        }
        if ($page > $pagesAmount && $pagesAmount > 0) {
            $page = $pagesAmount;
        }

        $offset = ($page - 1) * $perPage;
        $ids = $this->commentsDbal->getIdsByAuthorId($authorId, $offset, $perPage);

        $comments = [];
        foreach ($ids as $id) {
            $comment = $this->structureManager->getElementById($id);
            if ($comment instanceof commentElement) {
                $children = $this->buildTree((int)$comment->id, [], $languageCode);
                $comments[] = $this->transformer->transformToDto($comment, $children, $languageCode);
            }
        }

        return new CommentsListDto(
            comments: $comments,
            currentPage: $page,
            pagesAmount: $pagesAmount,
            totalCount: $count,
        );
    }

    /**
     * Adds a new comment.
     *
     * @param int $targetId Target ID (element or another comment)
     * @param string $content Comment text
     * @throws CommentAccessDeniedException If user is not authorized or comments are disabled
     * @throws CommentNotFoundException If target is not found
     * @throws CommentOperationException If failed to create comment element
     */
    public function addComment(int $targetId, string $content): CommentDto
    {
        $user = $this->currentUserService->getCurrentUser();
        if ($user->isAuthorized() === false) {
            throw new CommentAccessDeniedException("User must be authorized to add comments");
        }

        $content = $this->contentPurifier->purify($content);
        if (trim($content) === '') {
            throw new CommentOperationException("Comment content cannot be empty");
        }

        $targetElement = $this->structureManager->getElementById($targetId);
        if ($targetElement === null) {
            throw new CommentNotFoundException("Target element not found: {$targetId}");
        }

        if (!($targetElement instanceof CommentsHolderInterface) && $targetElement->structureType !== 'comment') {
            throw new CommentOperationException("Target element does not support comments");
        }

        $areCommentsAllowed = $targetElement->areCommentsAllowed();
        if ($areCommentsAllowed === false) {
            throw new CommentAccessDeniedException("Comments are not allowed for this element");
        }

        /**
         * Create the comment element.
         * @var commentElement|null $commentElement
         */
        $commentElement = $this->structureManager->createElement('comment', 'show', $targetId, false, LinkTypes::COMMENT_TARGET->value);
        if (!($commentElement instanceof commentElement)) {
            throw new CommentOperationException("Failed to create comment element");
        }

        $commentElement->content = $content;
        $this->resetTranslationFields($commentElement);
        $commentElement->userId = (int)$user->id;
        $commentElement->dateTime = time();
        $commentElement->targetType = (string)$targetElement->structureType;
        $commentElement->persistElementData();

        if ((int)$user->id !== 0) {
            $this->privilegesManager->setPrivilege((int)$user->id, (int)$commentElement->id, 'comment', 'delete', 1);
            $this->privilegesManager->setPrivilege((int)$user->id, (int)$commentElement->id, 'comment', 'publicReceive', 1);
            $this->privilegesManager->setPrivilege((int)$user->id, (int)$commentElement->id, 'comment', 'publicForm', 1);

            $user->refreshPrivileges();
        }

        $initialTarget = $targetElement instanceof commentElement ? $targetElement->getInitialTarget() : $targetElement;
        if ($initialTarget instanceof CommentsHolderInterface) {
            $initialTarget->recalculateComments();
        }

        $this->clearCommentsCache();

        return $this->transformer->transformToDto($commentElement);
    }

    /**
     * Updates an existing comment.
     *
     * @param int $commentId Comment ID
     * @param string $content New text
     * @throws CommentNotFoundException If comment is not found
     * @throws CommentAccessDeniedException If no permission to edit
     * @throws CommentOperationException
     */
    public function updateComment(int $commentId, string $content): CommentDto
    {
        $commentElement = $this->structureManager->getElementById($commentId);
        if (!($commentElement instanceof commentElement)) {
            throw new CommentNotFoundException("Comment not found: {$commentId}");
        }

        if ($this->mayEdit($commentElement, $commentId)) {
            $content = $this->contentPurifier->purify($content);
            if (trim($content) === '') {
                throw new CommentOperationException("Comment content cannot be empty");
            }

            $commentElement->content = $content;
            $this->resetTranslationFields($commentElement);
            // the new text may ask for something else
            $commentElement->setValue('handled', 0);
            $commentElement->persistElementData();

            $this->clearCommentsCache();

            return $this->transformer->transformToDto($commentElement);
        }

        throw new CommentAccessDeniedException("No permission to update comment: {$commentId}");
    }

    /**
     * Deletes a comment.
     *
     * @throws CommentNotFoundException If comment is not found
     * @throws CommentAccessDeniedException If no permission to delete
     */
    public function deleteComment(int $commentId): bool
    {
        $commentElement = $this->structureManager->getElementById($commentId);
        if (!($commentElement instanceof commentElement)) {
            throw new CommentNotFoundException("Comment not found: {$commentId}");
        }
        $user = $this->currentUserService->getCurrentUser();

        $isAuthor = (int)$commentElement->userId === (int)$user->id;
        $hasPrivilege = $this->privilegesManager->checkPrivilegesForAction($commentId, 'delete', 'comment');

        if ($hasPrivilege === true || ($isAuthor === true && $commentElement->isEditable() === true)) {
            $initialTarget = $commentElement->getInitialTarget();
            $commentElement->deleteElementData();
            if ($initialTarget instanceof CommentsHolderInterface) {
                $initialTarget->recalculateComments();
            }
            $this->clearCommentsCache();
            return true;
        }

        throw new CommentAccessDeniedException("No permission to delete comment: {$commentId}");
    }

    /**
     * Returns the latest comments sorted by date descending, read-only.
     * The widget-sized list is shared by all visitors and cached per language.
     *
     * @param int $limit Maximum number of comments to return
     * @return CommentDto[]
     */
    public function getLatestComments(int $limit = self::LATEST_COMMENTS_LIMIT, ?string $languageCode = null): array
    {
        $cacheable = $limit === self::LATEST_COMMENTS_LIMIT && $languageCode !== null;
        if ($cacheable) {
            $cached = $this->latestCommentsCache->get($languageCode);
            if ($cached !== null) {
                return $cached;
            }
        }

        $ids = $this->commentsDbal->getLatestIds($limit);

        $comments = [];
        foreach ($ids as $id) {
            $comment = $this->structureManager->getElementById($id);
            if ($comment instanceof commentElement) {
                $comments[] = $this->transformer->transformToReadOnlyDto($comment, $languageCode);
            }
        }

        if ($cacheable) {
            $this->latestCommentsCache->set($languageCode, $comments);
        }

        return $comments;
    }

    /**
     * Clears the cached latest-comments list in every language.
     */
    public function clearCommentsCache(): void
    {
        $this->latestCommentsCache->clear();
    }

    /**
     * Translates a comment again at once, for whoever may edit someone's
     * comment; a translation that fails leaves the old one in place.
     *
     * @throws CommentNotFoundException If comment is not found
     * @throws CommentAccessDeniedException If no permission to edit it
     * @throws JsonException|UnexpectedValueException If the translation could not be made
     */
    public function retranslateComment(int $commentId, ?string $languageCode): CommentDto
    {
        $commentElement = $this->structureManager->getElementById($commentId);
        if (!($commentElement instanceof commentElement)) {
            throw new CommentNotFoundException("Comment not found: {$commentId}");
        }
        if ($this->privilegesManager->checkPrivilegesForAction($commentId, 'publicForm', 'comment') !== true) {
            throw new CommentAccessDeniedException("No permission to retranslate comment: {$commentId}");
        }

        // The batch model at its low temperature would answer the same text the
        // same way, repeating the translation being corrected.
        $translation = $this->translationAiService->translate(
            $commentId,
            (string)$commentElement->getValue('content'),
            PromptSender::MODEL_4_1,
        );
        foreach ($translation->columns() as $column => $value) {
            $commentElement->setValue($column, $value);
        }
        $commentElement->persistElementData();
        $this->clearCommentsCache();

        return $this->transformer->transformToDto($commentElement, [], $languageCode);
    }

    /**
     * Marks that the corrections a comment asks for are made, or takes the mark
     * back. The latest-comments list does not tell it, so it stays cached.
     *
     * @throws CommentNotFoundException If comment is not found
     * @throws CommentAccessDeniedException If no permission to mark it
     */
    public function setHandled(int $commentId, bool $handled, ?string $languageCode = null): CommentDto
    {
        $commentElement = $this->structureManager->getElementById($commentId);
        if (!($commentElement instanceof commentElement)) {
            throw new CommentNotFoundException("Comment not found: {$commentId}");
        }
        if ($this->privilegesManager->checkPrivilegesForAction($commentId, 'markHandled', 'comment') !== true) {
            throw new CommentAccessDeniedException("No permission to mark comment as handled: {$commentId}");
        }

        $commentElement->setValue('handled', $handled ? 1 : 0);
        $commentElement->persistElementData();

        return $this->transformer->transformToDto($commentElement, [], $languageCode);
    }

    /**
     * The author edits their comment while it is fresh; anyone else needs the
     * right to edit it. The author holds that right on their own comment from
     * the moment it is posted, so it does not stretch the author's window.
     */
    private function mayEdit(commentElement $commentElement, int $commentId): bool
    {
        $userId = (int)$this->currentUserService->getCurrentUser()->id;
        if ($userId > 0 && (int)$commentElement->userId === $userId) {
            return $commentElement->isEditable();
        }

        return $this->privilegesManager->checkPrivilegesForAction($commentId, 'publicForm', 'comment') === true;
    }

    private function resetTranslationFields(commentElement $commentElement): void
    {
        $commentElement->setValue('text_en', '');
        $commentElement->setValue('text_ru', '');
        $commentElement->setValue('text_es', '');
        $commentElement->setValue('is_translated', 0);
    }
}
