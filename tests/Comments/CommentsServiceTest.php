<?php

declare(strict_types=1);

namespace ZxArt\Tests\Comments;

use App\Users\CurrentUser;
use App\Users\CurrentUserService;
use commentElement;
use PHPUnit\Framework\Attributes\AllowMockObjectsWithoutExpectations;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use privilegesManager;
use structureManager;
use UnexpectedValueException;
use ZxArt\Ai\Service\PromptSender;
use ZxArt\Comments\CommentContentPurifier;
use ZxArt\Comments\CommentTranslationAiService;
use ZxArt\Comments\CommentTranslationDto;
use ZxArt\Comments\CommentDto;
use ZxArt\Comments\CommentsService;
use ZxArt\Comments\CommentsTransformer;
use ZxArt\Comments\Exception\CommentAccessDeniedException;
use ZxArt\Comments\Exception\CommentOperationException;
use ZxArt\Comments\LatestCommentsCache;
use ZxArt\Comments\Dbal\CommentsDbal;
use zxPictureElement;

#[AllowMockObjectsWithoutExpectations]
class CommentsServiceTest extends TestCase
{
    private structureManager&MockObject $structureManager;
    private CurrentUserService&MockObject $currentUserService;
    private CurrentUser&MockObject $user;
    private CommentsDbal&MockObject $commentsDbal;
    private privilegesManager&MockObject $privilegesManager;
    private LatestCommentsCache&MockObject $latestCommentsCache;
    private CommentsTransformer&MockObject $transformer;
    private CommentTranslationAiService&MockObject $translationAiService;
    private CommentsService $service;

    protected function setUp(): void
    {
        $this->structureManager = $this->createMock(structureManager::class);
        $this->user = $this->getMockBuilder(CurrentUser::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['isAuthorized', 'refreshPrivileges', '__destruct', 'writeStorage'])
            ->getMock();
        $this->currentUserService = $this->createMock(CurrentUserService::class);
        $this->currentUserService->method('getCurrentUser')->willReturn($this->user);
        $this->commentsDbal = $this->createMock(CommentsDbal::class);
        $this->privilegesManager = $this->createMock(privilegesManager::class);
        $this->latestCommentsCache = $this->createMock(LatestCommentsCache::class);
        $this->transformer = $this->createMock(CommentsTransformer::class);
        $this->translationAiService = $this->createMock(CommentTranslationAiService::class);

        $this->service = new CommentsService(
            structureManager: $this->structureManager,
            currentUserService: $this->currentUserService,
            privilegesManager: $this->privilegesManager,
            latestCommentsCache: $this->latestCommentsCache,
            transformer: $this->transformer,
            commentsDbal: $this->commentsDbal,
            contentPurifier: new CommentContentPurifier(),
            translationAiService: $this->translationAiService,
        );
    }

    public function testAddCommentRejectsUnauthorizedUser(): void
    {
        $this->user->method('isAuthorized')->willReturn(false);

        $this->expectException(CommentAccessDeniedException::class);
        $this->service->addComment(1, 'Some content');
    }

    public function testAddCommentRejectsEmptyContent(): void
    {
        $this->user->method('isAuthorized')->willReturn(true);

        $this->expectException(CommentOperationException::class);
        $this->expectExceptionMessage('empty');
        $this->service->addComment(1, '');
    }

    public function testAddCommentRejectsWhitespaceOnlyContent(): void
    {
        $this->user->method('isAuthorized')->willReturn(true);

        $this->expectException(CommentOperationException::class);
        $this->expectExceptionMessage('empty');
        $this->service->addComment(1, '   ');
    }

    public function testAddCommentRejectsContentThatIsOnlyMarkup(): void
    {
        $this->user->method('isAuthorized')->willReturn(true);

        $this->expectException(CommentOperationException::class);
        $this->expectExceptionMessage('empty');
        $this->service->addComment(1, '<script>alert(1)</script>');
    }

    public function testAddCommentRecalculatesTargetComments(): void
    {
        $this->user->method('isAuthorized')->willReturn(true);
        $work = $this->createMock(zxPictureElement::class);
        $work->method('areCommentsAllowed')->willReturn(true);
        $this->structureManager->method('getElementById')->with(1)->willReturn($work);
        $this->structureManager->method('createElement')->willReturn($this->createMock(commentElement::class));

        $work->expects($this->once())->method('recalculateComments');

        $this->service->addComment(1, 'Nice one');
    }

    public function testAddReplyRecalculatesCommentsOfTheInitialTarget(): void
    {
        $this->user->method('isAuthorized')->willReturn(true);
        $work = $this->createMock(zxPictureElement::class);
        $parentComment = $this->createMock(commentElement::class);
        $parentComment->method('areCommentsAllowed')->willReturn(true);
        $parentComment->method('getInitialTarget')->willReturn($work);
        $this->structureManager->method('getElementById')->with(5)->willReturn($parentComment);
        $this->structureManager->method('createElement')->willReturn($this->createMock(commentElement::class));

        $work->expects($this->once())->method('recalculateComments');

        $this->service->addComment(5, 'Agreed');
    }

    public function testDeleteCommentRecalculatesCommentsOfTheInitialTarget(): void
    {
        $work = $this->createMock(zxPictureElement::class);
        $comment = $this->createMock(commentElement::class);
        $comment->method('getInitialTarget')->willReturn($work);
        $this->structureManager->method('getElementById')->with(7)->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')->willReturn(true);

        $work->expects($this->once())->method('recalculateComments');

        $this->service->deleteComment(7);
    }

    #[TestWith([true, 1])]
    #[TestWith([false, 0])]
    public function testWhoeverHoldsTheRightMarksACommentHandledAndUnmarksIt(bool $handled, int $expected): void
    {
        $stored = [];
        $comment = $this->storingComment($stored);
        $this->structureManager->method('getElementById')->with(7)->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')->with(7, 'markHandled', 'comment')->willReturn(true);
        $comment->expects($this->once())->method('persistElementData');

        $this->service->setHandled(7, $handled, 'eng');

        $this->assertSame($expected, $stored['handled'] ?? null);
    }

    public function testACommentIsNotMarkedHandledWithoutTheRight(): void
    {
        $comment = $this->createMock(commentElement::class);
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')->willReturn(false);
        $comment->expects($this->never())->method('persistElementData');

        $this->expectException(CommentAccessDeniedException::class);
        $this->service->setHandled(7, true, 'eng');
    }

    public function testAnEditedCommentIsNoLongerHandled(): void
    {
        $stored = ['handled' => 1];
        $comment = $this->storingComment($stored);
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')->willReturn(true);

        $this->service->updateComment(7, 'The year is wrong too');

        $this->assertSame(0, $stored['handled']);
    }

    /**
     * @param array<string, mixed> $stored collects what is set
     */
    private function storingComment(array &$stored): commentElement&MockObject
    {
        $comment = $this->createMock(commentElement::class);
        $comment->method('setValue')->willReturnCallback(static function (string $field, mixed $value) use (&$stored): void {
            $stored[$field] = $value;
        });

        return $comment;
    }

    public function testLatestCommentsAreServedFromCache(): void
    {
        $cached = [new CommentDto(1, null, '', 'text', 'text', '', false, false)];
        $this->latestCommentsCache->method('get')->with('eng')->willReturn($cached);

        $this->commentsDbal->expects($this->never())->method('getLatestIds');

        $this->assertSame($cached, $this->service->getLatestComments(10, 'eng'));
    }

    public function testLatestCommentsMissIsBuiltReadOnlyAndStored(): void
    {
        $comment = $this->createMock(commentElement::class);
        $dto = new CommentDto(3, null, '', 'text', 'text', '', false, false);
        $this->latestCommentsCache->method('get')->willReturn(null);
        $this->commentsDbal->method('getLatestIds')->with(10)->willReturn([3]);
        $this->structureManager->method('getElementById')->with(3)->willReturn($comment);
        $this->transformer->method('transformToReadOnlyDto')->with($comment, 'eng')->willReturn($dto);

        $this->latestCommentsCache->expects($this->once())->method('set')->with('eng', [$dto]);

        $this->assertSame([$dto], $this->service->getLatestComments(10, 'eng'));
    }

    public function testLatestCommentsWithCustomLimitBypassCache(): void
    {
        $this->commentsDbal->method('getLatestIds')->willReturn([]);

        $this->latestCommentsCache->expects($this->never())->method('get');
        $this->latestCommentsCache->expects($this->never())->method('set');

        $this->service->getLatestComments(5, 'eng');
    }

    public function testAddCommentClearsLatestCommentsCache(): void
    {
        $this->user->method('isAuthorized')->willReturn(true);
        $work = $this->createMock(zxPictureElement::class);
        $work->method('areCommentsAllowed')->willReturn(true);
        $this->structureManager->method('getElementById')->willReturn($work);
        $this->structureManager->method('createElement')->willReturn($this->createMock(commentElement::class));

        $this->latestCommentsCache->expects($this->once())->method('clear');

        $this->service->addComment(1, 'Nice one');
    }

    public function testUpdateCommentClearsLatestCommentsCache(): void
    {
        $comment = $this->createMock(commentElement::class);
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')->willReturn(true);

        $this->latestCommentsCache->expects($this->once())->method('clear');

        $this->service->updateComment(7, 'Edited');
    }

    public function testDeleteCommentClearsLatestCommentsCache(): void
    {
        $comment = $this->createMock(commentElement::class);
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')->willReturn(true);

        $this->latestCommentsCache->expects($this->once())->method('clear');

        $this->service->deleteComment(7);
    }

    public function testAuthorCommentsUseRequestedPageSize(): void
    {
        $this->commentsDbal
            ->method('countByAuthorId')
            ->with(7)
            ->willReturn(40);
        $this->commentsDbal
            ->expects($this->once())
            ->method('getIdsByAuthorId')
            ->with(7, 10, 10)
            ->willReturn([]);

        $result = $this->service->getAuthorCommentsPaginated(7, 2, null, 10);

        $this->assertSame(2, $result->currentPage);
        $this->assertSame(4, $result->pagesAmount);
        $this->assertSame(40, $result->totalCount);
    }

    public function testRetranslationNeedsTheRightToEditTheComment(): void
    {
        $this->structureManager->method('getElementById')->willReturn($this->commentByAuthor(9));
        $this->privilegesManager->method('checkPrivilegesForAction')->willReturn(false);

        $this->translationAiService->expects($this->never())->method('translate');

        $this->expectException(CommentAccessDeniedException::class);
        $this->service->retranslateComment(7, 'rus');
    }

    public function testRetranslationStoresTheNewTranslationLeavingTheOriginalLanguageEmpty(): void
    {
        $comment = $this->commentByAuthor(9);
        $comment->method('getValue')->with('content')->willReturn('Привет');
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')
            ->willReturnCallback(static fn(int $id, string $action): bool => $action === 'publicForm');
        $this->translationAiService->method('translate')->with(7, 'Привет')
            ->willReturn(new CommentTranslationDto('Hi', 'Привет', 'Hola', 'ru'));

        $stored = [];
        $comment->method('setValue')->willReturnCallback(function (string $name, mixed $value) use (&$stored): void {
            $stored[$name] = $value;
        });
        $comment->expects($this->once())->method('persistElementData');
        $this->latestCommentsCache->expects($this->once())->method('clear');

        $this->service->retranslateComment(7, 'rus');

        $this->assertSame(['text_en' => 'Hi', 'text_ru' => '', 'text_es' => 'Hola', 'is_translated' => 1], $stored);
    }

    public function testRetranslationAnswersTheCommentInTheRequestedLanguage(): void
    {
        $comment = $this->commentByAuthor(9);
        $comment->method('getValue')->willReturn('Привет');
        $dto = new CommentDto(7, null, '', 'Привет', 'Привет', 'Hi', false, false);
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')->willReturn(true);
        $this->translationAiService->method('translate')->willReturn(new CommentTranslationDto('Hi', 'Привет', 'Hola', 'ru'));
        $this->transformer->method('transformToDto')->with($comment, [], 'eng')->willReturn($dto);

        $this->assertSame($dto, $this->service->retranslateComment(7, 'eng'));
    }

    public function testAFailedRetranslationKeepsTheOldTranslation(): void
    {
        $comment = $this->commentByAuthor(9);
        $comment->method('getValue')->willReturn('Привет');
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')->willReturn(true);
        $this->translationAiService->method('translate')->willThrowException(new UnexpectedValueException('broken'));

        $comment->expects($this->never())->method('setValue');
        $comment->expects($this->never())->method('persistElementData');

        $this->expectException(UnexpectedValueException::class);
        $this->service->retranslateComment(7, 'eng');
    }

    public function testTheAuthorCannotEditTheirCommentOnceTheWindowHasPassed(): void
    {
        // the author holds publicForm on their own comment from the moment it is posted
        $this->user->id = 9;
        $comment = $this->commentByAuthor(9);
        $comment->method('isEditable')->willReturn(false);
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')->willReturn(true);

        $this->expectException(CommentAccessDeniedException::class);
        $this->service->updateComment(7, 'Edited late');
    }

    public function testAnEditorMayEditSomeoneElsesCommentAtAnyTime(): void
    {
        $this->user->id = 5;
        $comment = $this->commentByAuthor(9);
        $comment->method('isEditable')->willReturn(false);
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')
            ->willReturnCallback(static fn(int $id, string $action): bool => $action === 'publicForm');

        $comment->expects($this->once())->method('persistElementData');

        $this->service->updateComment(7, 'Fixed a typo');
    }

    public function testAVisitorCannotEditSomeoneElsesFreshComment(): void
    {
        $this->user->id = 5;
        $comment = $this->commentByAuthor(9);
        $comment->method('isEditable')->willReturn(true);
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')
            ->willReturnCallback(static fn(int $id, string $action): bool => $action === 'publicReceive');

        $this->expectException(CommentAccessDeniedException::class);
        $this->service->updateComment(7, 'Not mine');
    }

    public function testRetranslationAsksAStrongerModelThanTheBatchTranslation(): void
    {
        // the batch model at its low temperature answers the same text the same way,
        // so asking it again would repeat the translation being corrected
        $comment = $this->commentByAuthor(9);
        $comment->method('getValue')->willReturn('Привет');
        $this->structureManager->method('getElementById')->willReturn($comment);
        $this->privilegesManager->method('checkPrivilegesForAction')->willReturn(true);

        $this->translationAiService->expects($this->once())->method('translate')
            ->with(7, 'Привет', PromptSender::MODEL_4_1)
            ->willReturn(new CommentTranslationDto('Hi', 'Привет', 'Hola', 'ru'));

        $this->service->retranslateComment(7, 'eng');
    }

    private function commentByAuthor(int $authorId): commentElement&MockObject
    {
        $comment = $this->createMock(commentElement::class);
        // element fields are read through __get, which the mock answers
        $comment->method('__get')->willReturnCallback(static fn(string $name): mixed => $name === 'userId' ? $authorId : null);
        return $comment;
    }
}
