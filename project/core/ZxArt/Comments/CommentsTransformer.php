<?php
declare(strict_types=1);

namespace ZxArt\Comments;

use App\Users\CurrentUserService;
use commentElement;
use privilegesManager;
use structureElement;
use userElement;
use ZxArt\Urls\EntityUrlResolver;

/**
 * Service for transforming comment entities into DTOs.
 */
readonly class CommentsTransformer
{
    public function __construct(
        private EntityUrlResolver $entityUrlResolver,
        private privilegesManager $privilegesManager,
        private CurrentUserService $currentUserService,
    ) {
    }

    /**
     * Transforms a commentElement object into CommentDto.
     *
     * @param commentElement $comment Comment object
     * @param CommentDto[] $children List of child comments (already transformed)
     */
    public function transformToDto(commentElement $comment, array $children = [], ?string $languageCode = null): CommentDto
    {
        $isEditable = $comment->isEditable();
        $currentUserId = (int)$this->currentUserService->getCurrentUser()->id;
        $isOwnComment = $currentUserId > 0 && $currentUserId === (int)$comment->userId;

        // The right to edit someone's comment; its author holds it on their own
        // from the moment it is posted, yet edits only while the comment is fresh,
        // as CommentsService::updateComment() decides.
        $hasEditPrivilege = $this->privilegesManager->checkPrivilegesForAction((int)$comment->id, 'publicForm', 'comment') === true;
        $canEdit = $isOwnComment ? $isEditable : $hasEditPrivilege;

        $hasDeletePrivilege = $this->privilegesManager->checkPrivilegesForAction((int)$comment->id, 'delete', 'comment');
        $canDelete = $hasDeletePrivilege && ($isOwnComment ? $isEditable : true);

        $mayMarkHandled = $this->privilegesManager->checkPrivilegesForAction((int)$comment->id, 'markHandled', 'comment') === true;
        $handled = $mayMarkHandled ? (int)$comment->getValue('handled') === 1 : null;

        return $this->buildDto($comment, $children, $languageCode, $canEdit, $canDelete, $hasEditPrivilege, $handled);
    }

    /**
     * Transforms a comment for a list shared by all visitors: no actions are granted
     * and no privileges are checked, so the result does not depend on the current user.
     */
    public function transformToReadOnlyDto(commentElement $comment, ?string $languageCode = null): CommentDto
    {
        return $this->buildDto($comment, [], $languageCode, false, false, false, null);
    }

    /**
     * @param CommentDto[] $children
     */
    private function buildDto(
        commentElement $comment,
        array $children,
        ?string $languageCode,
        bool $canEdit,
        bool $canDelete,
        bool $canRetranslate,
        ?bool $handled,
    ): CommentDto
    {
        $authorUser = $comment->getUserElement();

        $badges = [];
        $url = null;
        $authorName = html_entity_decode((string)$comment->getAuthorName(), ENT_QUOTES);

        if ($authorUser instanceof userElement) {
            $badges = $authorUser->getBadgetTypes();
            $authorElement = $authorUser->getAuthorElement();
            $url = $authorElement instanceof structureElement
                ? $this->entityUrlResolver->urlFor($authorElement)
                : null;
            $authorName = html_entity_decode((string)$authorUser->getTitle(), ENT_QUOTES);
        }

        $authorDto = $authorName !== ''
            ? new CommentAuthorDto(
                name: $authorName,
                url: $url,
                badges: $badges,
            )
            : null;

        $targetDto = null;
        $target = $comment->getInitialTarget();
        if ($target instanceof structureElement) {
            $targetDto = $this->buildTargetDto($target);
        }

        $parentId = null;
        $parent = $comment->getParentElement();
        if ($parent instanceof commentElement && $parent->structureType === 'comment') {
            $parentId = (int)$parent->id;
        }

        return new CommentDto(
            id: (int)$comment->id,
            author: $authorDto,
            date: (string)$comment->dateCreated,
            content: $comment->getDecoratedContent(),
            originalContent: strip_tags((string)$comment->getValue('content')),
            translated: $languageCode !== null ? $comment->getDecoratedTranslatedContent($languageCode) : '',
            canEdit: $canEdit,
            canDelete: $canDelete,
            target: $targetDto,
            parentId: $parentId,
            children: $children,
            canRetranslate: $canRetranslate,
            handled: $handled,
        );
    }

    private function buildTargetDto(structureElement $target): CommentTargetDto
    {
        $type = (string)$target->structureType;
        $imageUrl = null;
        $authorName = null;

        if ($type === 'zxPicture') {
            /** @var \zxPictureElement $target */
            $imageUrl = $target->getImageUrl(1);
            $authorName = $this->getTargetAuthorName($target);
        } elseif ($type === 'zxProd') {
            /** @var \zxProdElement $target */
            $imageUrl = $target->getImageUrl(0, 'prodImage');
            $authorName = $this->getTargetAuthorName($target);
        } elseif ($type === 'zxRelease') {
            /** @var \zxReleaseElement $target */
            $imageUrl = $target->getImageUrl(0, 'prodImage');
            $authorName = $this->getTargetAuthorName($target);
        } elseif ($type === 'zxMusic') {
            /** @var \zxMusicElement $target */
            $authorName = $this->getTargetAuthorName($target);
        } elseif ($type === 'party') {
            /** @var \partyElement $target */
            $imageUrl = $target->image ? $target->getImageUrl() : null;
        }

        return new CommentTargetDto(
            title: html_entity_decode((string)$target->getTitle(), ENT_QUOTES),
            url: $this->entityUrlResolver->urlFor($target),
            type: $type,
            imageUrl: $imageUrl,
            authorName: $authorName !== null ? html_entity_decode($authorName, ENT_QUOTES) : null,
        );
    }

    private function getTargetAuthorName(structureElement $target): ?string
    {
        if (method_exists($target, 'getAuthorNamesString')) {
            $names = $target->getAuthorNamesString();
            return $names !== '' ? $names : null;
        }
        return null;
    }
}
