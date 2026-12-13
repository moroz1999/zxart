<?php
declare(strict_types=1);

namespace ZxArt\Comments;

final readonly class CommentTranslationDto
{
    public function __construct(
        public string $textEn,
        public string $textRu,
        public string $textEs,
        public string $originalLanguageCode,
    ) {
    }

    /**
     * The comment's translation columns: the one of the language the comment
     * was written in stays empty, the original stands for it.
     *
     * @return array{text_en: string, text_ru: string, text_es: string, is_translated: int}
     */
    public function columns(): array
    {
        return [
            'text_en' => $this->originalLanguageCode === 'en' ? '' : $this->textEn,
            'text_ru' => $this->originalLanguageCode === 'ru' ? '' : $this->textRu,
            'text_es' => $this->originalLanguageCode === 'es' ? '' : $this->textEs,
            'is_translated' => 1,
        ];
    }
}
