<?php

declare(strict_types=1);

namespace ZxArt\Tests\Integration\Assistant;

require_once __DIR__ . '/WriteToolTestCase.php';

use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use ZxArt\Assistant\Actions\ChangeKind;
use ZxArt\Comments\CommentsService;
use ZxArt\Comments\Exception\CommentAccessDeniedException;
use ZxArt\Comments\Exception\CommentNotFoundException;
use ZxArt\Prods\Dto\ProdFieldsDto;
use ZxArt\Prods\UseCases\CreateProdCommand;
use ZxArt\Prods\UseCases\CreateProdHandler;
use ZxArt\Shared\EntityType;

/**
 * The assistant reads what visitors wrote under an entity and, once their
 * corrections are made, marks the comments handled.
 */
#[RunTestsInSeparateProcesses]
final class CommentActionsTest extends WriteToolTestCase
{
    private const array EDITOR_RIGHTS = [['zxProd', 'publicReceive'], ['comment', 'markHandled']];

    public function testTheCommentsOfAnEntityAreReadWithTheirReplies(): void
    {
        $this->signIn([self::PUBLIC_VISITORS, self::REGISTERED_USERS], self::EDITOR_RIGHTS);
        $prodId = $this->createProd();
        $commentId = $this->comment($prodId, 'The year is 1987 & not 1988');
        $replyId = $this->comment($commentId, 'Confirmed');

        $read = $this->actionRead('get_comments', json_encode(['id' => $prodId], JSON_THROW_ON_ERROR));

        self::assertCount(1, $read->comments);
        self::assertSame($commentId, $read->comments[0]->id);
        self::assertSame('The year is 1987 & not 1988', $read->comments[0]->text);
        self::assertSame('crontab', $read->comments[0]->author);
        self::assertFalse($read->comments[0]->handled);
        self::assertSame($replyId, $read->comments[0]->replies[0]->id);
        self::assertSame('Confirmed', $read->comments[0]->replies[0]->text);
    }

    public function testAnEntityWithoutCommentsReadsAsAnEmptyList(): void
    {
        $this->signIn([self::PUBLIC_VISITORS, self::REGISTERED_USERS], self::EDITOR_RIGHTS);

        $read = $this->actionRead('get_comments', json_encode(['id' => $this->createProd()], JSON_THROW_ON_ERROR));

        self::assertSame([], $read->comments);
    }

    public function testTheCommentsOfNothingAreRefused(): void
    {
        $this->signIn([self::PUBLIC_VISITORS, self::REGISTERED_USERS], self::EDITOR_RIGHTS);

        $this->expectException(CommentNotFoundException::class);
        $this->actionRead('get_comments', '{"id": 999999999}');
    }

    public function testACommentIsMarkedHandledAndAPlanShowsItsText(): void
    {
        $this->signIn([self::PUBLIC_VISITORS, self::REGISTERED_USERS], self::EDITOR_RIGHTS);
        $commentId = $this->comment($this->createProd(), 'The year is 1987');
        $arguments = json_encode(['id' => $commentId, 'handled' => true], JSON_THROW_ON_ERROR);

        $state = $this->actionState('set_comment_handled', $arguments);
        $result = $this->actionWrite('set_comment_handled', $arguments);

        self::assertSame('The year is 1987', $state?->title);
        self::assertFalse($state->handled);
        self::assertSame($commentId, $result->id);
        self::assertSame(1, (int)$this->storedRow('module_comment', $commentId, ['handled'])['handled']);
        $action = $this->writeAction('set_comment_handled');
        self::assertSame(ChangeKind::Update, $action->kind());
        self::assertSame(EntityType::Comment, $action->entityType());
    }

    public function testACommentIsNotMarkedByAUserWithoutTheRight(): void
    {
        $this->signIn([self::PUBLIC_VISITORS, self::REGISTERED_USERS], [['zxProd', 'publicReceive']]);
        $commentId = $this->comment($this->createProd(), 'The year is 1987');

        $this->expectException(CommentAccessDeniedException::class);
        $this->actionWrite('set_comment_handled', json_encode(['id' => $commentId, 'handled' => true], JSON_THROW_ON_ERROR));
    }

    private function createProd(): int
    {
        return $this->container->get(CreateProdHandler::class)->handle(new CreateProdCommand(new ProdFieldsDto(title: 'Goldwrite Demo')))->id;
    }

    private function comment(int $targetId, string $text): int
    {
        return $this->container->get(CommentsService::class)->addComment($targetId, $text)->id;
    }
}
