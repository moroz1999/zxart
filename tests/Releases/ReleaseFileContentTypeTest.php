<?php

declare(strict_types=1);

namespace ZxArt\Tests\Releases;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use ZxArt\Releases\ReleaseFileContentType;

/**
 * A release file is served with the media type of its file name's extension,
 * never with one guessed from its bytes: a TR-DOS image is otherwise taken for a
 * V7 tar archive.
 */
class ReleaseFileContentTypeTest extends TestCase
{
    /**
     * @return array<string, array{string, string}>
     */
    public static function fileNames(): array
    {
        return [
            'zip archive' => ['game.zip', 'application/zip'],
            'upper-case extension' => ['GAME.ZIP', 'application/zip'],
            'rar archive' => ['game.rar', 'application/vnd.rar'],
            '7z archive' => ['game.7z', 'application/x-7z-compressed'],
            'png image' => ['screen.png', 'image/png'],
            'jpg image' => ['screen.jpg', 'image/jpeg'],
            'gif image' => ['screen.gif', 'image/gif'],
            'pdf document' => ['manual.pdf', 'application/pdf'],
            'text file' => ['readme.txt', 'text/plain'],
            'trd disk image' => ['MACHINE_QUEEN_SOLAR_DOMINION.trd', 'application/octet-stream'],
            'tap tape image' => ['game.tap', 'application/octet-stream'],
            'no extension' => ['game', 'application/octet-stream'],
            'empty name' => ['', 'application/octet-stream'],
        ];
    }

    #[DataProvider('fileNames')]
    public function testFileNameGivesItsMediaType(string $fileName, string $expected): void
    {
        $this->assertSame($expected, ReleaseFileContentType::forFileName($fileName));
    }
}
