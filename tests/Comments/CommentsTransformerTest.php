<?php

declare(strict_types=1);

namespace ZxArt\Tests\Comments;

use App\Users\CurrentUser;
use App\Users\CurrentUserService;
use commentElement;
use PHPUnit\Framework\Attributes\AllowMockObjectsWithoutExpectations;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use privilegesManager;
use structureElement;
use userElement;
use ZxArt\Comments\CommentsTransformer;
use ZxArt\Urls\EntityUrlResolver;

#[AllowMockObjectsWithoutExpectations]
class CommentsTransformerTest extends TestCase
{
    private CommentsTransformer $transformer;
    private privilegesManager&MockObject $privilegesManager;
    private CurrentUser&MockObject $currentUser;
    /** @var list<string> comment actions the current user holds */
    private array $granted = [];

    protected function setUp(): void
    {
        $this->privilegesManager = $this->createMock(privilegesManager::class);
        $this->privilegesManager->method('checkPrivilegesForAction')
            ->willReturnCallback(fn(int $id, string $action): bool => in_array($action, $this->granted, true));

        $this->currentUser = $this->getMockBuilder(CurrentUser::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['__destruct', 'writeStorage'])
            ->getMock();
        $this->currentUser->id = 0;
        $currentUserService = $this->createMock(CurrentUserService::class);
        $currentUserService->method('getCurrentUser')->willReturn($this->currentUser);

        $entityUrlResolver = $this->createMock(EntityUrlResolver::class);
        $entityUrlResolver->method('urlFor')->willReturn('/author/42');
        $this->transformer = new CommentsTransformer(
            $entityUrlResolver,
            $this->privilegesManager,
            $currentUserService,
        );
    }

    public function testTransformToDtoReturnsNullAuthorWhenAuthorNameIsEmpty(): void
    {
        $comment = $this->createMock(commentElement::class);
        $comment->method('getUserElement')->willReturn(false);
        $comment->method('getAuthorName')->willReturn('');
        $comment->method('getDecoratedContent')->willReturn('<p>content</p>');
        $comment->method('getValue')->with('content')->willReturn('<p>content</p>');
        $comment->method('isEditable')->willReturn(false);
        $comment->method('getInitialTarget')->willReturn(null);
        $comment->method('getParentElement')->willReturn(null);

        $dto = $this->transformer->transformToDto($comment);

        $this->assertSame(0, $dto->id);
        $this->assertNull($dto->author);
        $this->assertSame('', $dto->date);
        $this->assertSame('<p>content</p>', $dto->content);
        $this->assertSame('content', $dto->originalContent);
        $this->assertFalse($dto->canEdit);
        $this->assertFalse($dto->canDelete);
        $this->assertNull($dto->target);
        $this->assertNull($dto->parentId);
        $this->assertSame([], $dto->children);
    }

    public function testTransformToDtoUsesSpaUrlForConnectedAuthor(): void
    {
        $author = $this->createMock(structureElement::class);
        $user = $this->createMock(userElement::class);
        $user->method('getAuthorElement')->willReturn($author);
        $user->method('getBadgetTypes')->willReturn(['vip']);
        $user->method('getTitle')->willReturn('Test user');

        $comment = $this->createMock(commentElement::class);
        $comment->method('getUserElement')->willReturn($user);
        $comment->method('getDecoratedContent')->willReturn('<p>content</p>');
        $comment->method('getValue')->with('content')->willReturn('<p>content</p>');
        $comment->method('isEditable')->willReturn(false);
        $comment->method('getInitialTarget')->willReturn(null);
        $comment->method('getParentElement')->willReturn(null);

        $dto = $this->transformer->transformToDto($comment);

        $this->assertNotNull($dto->author);
        $this->assertSame('Test user', $dto->author->name);
        $this->assertSame('/author/42', $dto->author->url);
        $this->assertSame(['vip'], $dto->author->badges);
    }

    public function testReadOnlyDtoGrantsNoActionsWithoutCheckingPrivileges(): void
    {
        $comment = $this->createMock(commentElement::class);
        $comment->method('getUserElement')->willReturn(false);
        $comment->method('getAuthorName')->willReturn('Guest');
        $comment->method('getDecoratedContent')->willReturn('<p>content</p>');
        $comment->method('getValue')->with('content')->willReturn('<p>content</p>');
        $comment->method('isEditable')->willReturn(true);
        $comment->method('getInitialTarget')->willReturn(null);
        $comment->method('getParentElement')->willReturn(null);

        $this->privilegesManager->expects($this->never())->method('checkPrivilegesForAction');

        $dto = $this->transformer->transformToReadOnlyDto($comment, 'eng');

        $this->assertFalse($dto->canEdit);
        $this->assertFalse($dto->canDelete);
        $this->assertSame('<p>content</p>', $dto->content);
    }

    public function testWhetherACommentIsHandledIsToldOnlyToWhoeverMayMarkIt(): void
    {
        $this->currentUser->id = 5;
        $this->assertNull($this->transformer->transformToDto($this->comment(authorId: 9, fresh: false))->handled);

        $this->granted = ['markHandled'];
        $this->assertFalse($this->transformer->transformToDto($this->comment(authorId: 9, fresh: false))->handled);
    }

    public function testTheAuthorOfACommentIsNotToldWhetherItIsHandled(): void
    {
        $this->currentUser->id = 9;
        $this->granted = ['publicForm', 'publicReceive', 'delete'];

        $this->assertNull($this->transformer->transformToDto($this->comment(authorId: 9, fresh: true))->handled);
    }

    public function testTheListSharedByAllVisitorsNeverTellsWhatIsHandled(): void
    {
        $this->granted = ['markHandled'];

        $this->assertNull($this->transformer->transformToReadOnlyDto($this->comment(authorId: 9, fresh: false))->handled);
    }

    public function testAnEditorMayEditAndRetranslateSomeoneElsesCommentAtAnyTime(): void
    {
        $this->currentUser->id = 5;
        $this->granted = ['publicForm', 'publicReceive'];

        $dto = $this->transformer->transformToDto($this->comment(authorId: 9, fresh: false));

        $this->assertTrue($dto->canEdit);
        $this->assertTrue($dto->canRetranslate);
    }

    public function testAVisitorMayNotEditSomeoneElsesFreshComment(): void
    {
        // every registered visitor holds publicReceive on comments: it is not an editing right
        $this->currentUser->id = 5;
        $this->granted = ['publicReceive'];

        $dto = $this->transformer->transformToDto($this->comment(authorId: 9, fresh: true));

        $this->assertFalse($dto->canEdit);
        $this->assertFalse($dto->canRetranslate);
    }

    public function testTheAuthorMayEditTheirCommentWhileItIsFresh(): void
    {
        $this->currentUser->id = 9;
        $this->granted = ['publicForm', 'publicReceive'];

        $this->assertTrue($this->transformer->transformToDto($this->comment(authorId: 9, fresh: true))->canEdit);
    }

    public function testTheAuthorMayNotEditTheirCommentOnceTheWindowHasPassed(): void
    {
        // the author holds publicForm on their own comment from the moment it is posted
        $this->currentUser->id = 9;
        $this->granted = ['publicForm', 'publicReceive'];

        $this->assertFalse($this->transformer->transformToDto($this->comment(authorId: 9, fresh: false))->canEdit);
    }

    public function testTheSharedReadOnlyListOffersNoRetranslation(): void
    {
        $this->granted = ['publicForm'];

        $this->assertFalse($this->transformer->transformToReadOnlyDto($this->comment(authorId: 9, fresh: false))->canRetranslate);
    }

    private function comment(int $authorId, bool $fresh): commentElement&MockObject
    {
        $comment = $this->createMock(commentElement::class);
        $comment->id = 77;
        // element fields are read through __get, which the mock answers
        $comment->method('__get')->willReturnCallback(static fn(string $name): mixed => $name === 'userId' ? $authorId : null);
        $comment->method('getUserElement')->willReturn(false);
        $comment->method('getAuthorName')->willReturn('Someone');
        $comment->method('getDecoratedContent')->willReturn('text');
        $comment->method('getValue')->willReturn('text');
        $comment->method('isEditable')->willReturn($fresh);
        $comment->method('getInitialTarget')->willReturn(null);
        $comment->method('getParentElement')->willReturn(null);
        return $comment;
    }
}
