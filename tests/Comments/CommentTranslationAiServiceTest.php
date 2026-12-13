<?php

declare(strict_types=1);

namespace ZxArt\Tests\Comments;

use PHPUnit\Framework\TestCase;
use ZxArt\Ai\Service\PromptSender;
use ZxArt\Comments\CommentTranslationAiService;

class CommentTranslationAiServiceTest extends TestCase
{
    public function testTheTranslationIsAskedOfTheRequestedModel(): void
    {
        $promptSender = $this->createMock(PromptSender::class);
        $promptSender->expects($this->once())->method('send')
            ->with($this->anything(), $this->anything(), null, true, PromptSender::MODEL_4_1, 42)
            ->willReturn('{"text_en":"Hi","text_ru":"Привет","text_es":"Hola","original_lang":"ru"}');

        $translation = (new CommentTranslationAiService($promptSender))->translate(42, 'Привет', PromptSender::MODEL_4_1);

        $this->assertSame('Hola', $translation->textEs);
    }
}
