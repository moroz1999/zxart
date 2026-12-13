<?php
declare(strict_types=1);

namespace ZxArt\Comments;

use JsonException;
use structureManager;
use UnexpectedValueException;
use ZxArt\Ai\Service\PromptSender;
use ZxArt\Comments\Dbal\CommentsDbal;

/**
 * @psalm-api
 */
final readonly class CommentTranslationService
{
    private const int BATCH_SIZE = 20;

    public function __construct(
        private CommentsDbal $commentsDbal,
        private CommentTranslationAiService $aiService,
        private structureManager $structureManager,
        private LatestCommentsCache $latestCommentsCache,
    ) {
    }

    /**
     * @return array{processed: int, failed: int, attempts: CommentTranslationAttemptDto[]}
     */
    public function translateNextBatch(): array
    {
        $processed = 0;
        $failed = 0;
        $attempts = [];
        $comments = $this->commentsDbal->getUntranslatedComments(self::BATCH_SIZE);

        foreach ($comments as $comment) {
            try {
                $translation = $this->aiService->translate($comment->id, $comment->text, PromptSender::MODEL_4O_MINI);
                $this->commentsDbal->saveTranslation($comment->id, $translation);
                // The translation is written past the element, so its cached copy is stale.
                $this->structureManager->clearElementCache($comment->id);
                $processed++;
                $attempts[] = new CommentTranslationAttemptDto(
                    commentId: $comment->id,
                    sourceText: $comment->text,
                    translation: $translation,
                    error: null,
                );
            } catch (JsonException | UnexpectedValueException $e) {
                $failed++;
                $attempts[] = new CommentTranslationAttemptDto(
                    commentId: $comment->id,
                    sourceText: $comment->text,
                    translation: null,
                    error: $e->getMessage(),
                );
            }
        }

        if ($processed > 0) {
            $this->latestCommentsCache->clear();
        }

        return [
            'processed' => $processed,
            'failed' => $failed,
            'attempts' => $attempts,
        ];
    }
}
