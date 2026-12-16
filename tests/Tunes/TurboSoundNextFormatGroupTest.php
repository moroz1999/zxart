<?php

declare(strict_types=1);

namespace ZxArt\Tests\Tunes;

use musicUploadFormElement;
use PHPUnit\Framework\Attributes\AllowMockObjectsWithoutExpectations;
use PHPUnit\Framework\TestCase;
use zxMusicElement;
use ZxArt\Tunes\MusicCollectionFilter;

/**
 * Turbo Sound Next, the three AY chips of the ZX Spectrum Next, is a sound
 * group of its own: an uploader can pick it, and the TurboSound top lists it.
 */
#[AllowMockObjectsWithoutExpectations]
final class TurboSoundNextFormatGroupTest extends TestCase
{
    private const string TURBO_SOUND_NEXT = 'aynext';

    public function testTheTuneFormOffersTurboSoundNext(): void
    {
        $tune = $this->createPartialMock(zxMusicElement::class, []);

        self::assertContains(self::TURBO_SOUND_NEXT, $tune->getFormatGroups());
    }

    public function testTheBatchUploadFormOffersTurboSoundNext(): void
    {
        $form = $this->createPartialMock(musicUploadFormElement::class, []);

        self::assertContains(self::TURBO_SOUND_NEXT, $form->getFormatGroups());
    }

    public function testTheTurboSoundTopIncludesTurboSoundNext(): void
    {
        self::assertContains(self::TURBO_SOUND_NEXT, MusicCollectionFilter::TurboSound->formatGroups());
    }
}
