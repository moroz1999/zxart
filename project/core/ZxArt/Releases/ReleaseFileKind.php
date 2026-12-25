<?php

declare(strict_types=1);

namespace ZxArt\Releases;

use Override;
use ZxArt\Shared\Elements\AttachedFileKind;
use ZxArt\Shared\Elements\AttachedFileTypes;

/**
 * The file lists of a release, besides its own file.
 */
enum ReleaseFileKind: string implements AttachedFileKind
{
    case Screenshots = 'screenshots';
    case Inlays = 'inlays';
    case Info = 'info';
    case Ads = 'ads';

    #[Override]
    public function propertyName(): string
    {
        return match ($this) {
            self::Screenshots => 'screenshotsSelector',
            self::Inlays => 'inlayFilesSelector',
            self::Info => 'infoFilesSelector',
            self::Ads => 'adFilesSelector',
        };
    }

    #[Override]
    public function maxBytes(): int
    {
        return $this === self::Info ? AttachedFileTypes::MAX_DOCUMENT_BYTES : AttachedFileTypes::MAX_IMAGE_BYTES;
    }

    /**
     * Instructions may also be a PDF or plain text. A screenshot is of any
     * type: a raw machine screen carries no signature, so its bytes may be
     * detected as anything. The other lists take browser images.
     */
    #[Override]
    public function accepts(string $contentType): bool
    {
        return $this === self::Screenshots
            || in_array($contentType, $this === self::Info ? AttachedFileTypes::DOCUMENTS : AttachedFileTypes::IMAGES, true);
    }
}
