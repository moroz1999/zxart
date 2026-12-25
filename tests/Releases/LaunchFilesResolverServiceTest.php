<?php

declare(strict_types=1);

namespace ZxArt\Tests\Releases;

use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\TestCase;
use ZxArt\Releases\Dto\LaunchFileCandidateDto;
use ZxArt\Releases\Services\LaunchFilesResolverService;

/**
 * Which files of a release a visitor may choose between when it is played, and
 * in what order they are offered.
 */
#[CoversClass(LaunchFilesResolverService::class)]
final class LaunchFilesResolverServiceTest extends TestCase
{
    private const array SPECTRUM_TYPES = ['tap', 'trd', 'z80'];

    private LaunchFilesResolverService $service;

    protected function setUp(): void
    {
        $this->service = new LaunchFilesResolverService();
    }

    public function testEveryRunnableFileOfAnArchiveIsOffered(): void
    {
        $structure = [
            $this->row(1, 0, 'game.zip', 'zip'),
            $this->row(2, 1, 'part1.tap', 'tap'),
            $this->row(3, 1, 'readme.txt', 'file'),
            $this->row(4, 1, 'part2.TAP', 'tap'),
        ];

        $this->assertSame(['part1.tap', 'part2.TAP'], $this->offeredPaths($structure, self::SPECTRUM_TYPES));
    }

    public function testAReleaseOfOneFileOffersThatFile(): void
    {
        $this->assertSame(
            ['game.tap'],
            $this->offeredPaths([$this->row(1, 0, 'game.tap', 'tap')], self::SPECTRUM_TYPES),
        );
    }

    /** A native program wins over a tape, and a shallower file over a deeper one. */
    public function testTheRecommendedFileComesFirst(): void
    {
        $structure = [
            $this->row(1, 0, 'game.zip', 'zip'),
            $this->row(2, 1, 'src', 'folder'),
            $this->row(3, 2, 'loader.nex', 'file'),
            $this->row(4, 1, 'game.tap', 'tap'),
            $this->row(5, 1, 'game.nex', 'file'),
        ];

        $this->assertSame(
            ['game.nex', 'src/loader.nex', 'game.tap'],
            $this->offeredPaths($structure, ['nex', 'tap']),
        );
    }

    public function testWhatATapeOrADiskHoldsIsNotOffered(): void
    {
        $structure = [
            $this->row(1, 0, 'game.zip', 'zip'),
            $this->row(2, 1, 'disk.trd', 'trd'),
            $this->row(3, 2, 'inner.tap', 'file'),
        ];

        $this->assertSame(['disk.trd'], $this->offeredPaths($structure, self::SPECTRUM_TYPES));
    }

    /** An emulator handed the whole archive opens that archive only, not one inside it. */
    public function testAFileOfANestedArchiveIsNotOfferedWhenTheArchiveIsServedWhole(): void
    {
        $structure = $this->structureWithNestedArchive();

        $this->assertSame(['game.tap'], $this->offeredPaths($structure, self::SPECTRUM_TYPES));
    }

    public function testAFileOfANestedArchiveIsOfferedWhenFilesAreServedOneByOne(): void
    {
        $structure = $this->structureWithNestedArchive();

        $this->assertSame(
            ['game.tap', 'more.zip/extra.tap'],
            $this->offeredPaths($structure, self::SPECTRUM_TYPES, false),
        );
    }

    /** The id is what a file served on its own is asked for by. */
    public function testAnOfferedFileKeepsItsId(): void
    {
        $files = $this->service->findLaunchFiles([$this->row(17, 0, 'game.tap', 'tap')], self::SPECTRUM_TYPES, false);

        $this->assertSame(17, $files[0]->id);
    }

    /**
     * @return list<array{id: int, parentId: int, fileName: string, type: string}>
     */
    private function structureWithNestedArchive(): array
    {
        return [
            $this->row(1, 0, 'game.zip', 'zip'),
            $this->row(2, 1, 'more.zip', 'zip'),
            $this->row(3, 2, 'extra.tap', 'tap'),
            $this->row(4, 1, 'game.tap', 'tap'),
        ];
    }

    /**
     * @return array{id: int, parentId: int, fileName: string, type: string}
     */
    private function row(int $id, int $parentId, string $fileName, string $type): array
    {
        return ['id' => $id, 'parentId' => $parentId, 'fileName' => $fileName, 'type' => $type];
    }

    /**
     * @param list<array{id: int, parentId: int, fileName: string, type: string}> $structure
     * @param list<string> $types
     * @return list<string>
     */
    private function offeredPaths(array $structure, array $types, bool $isServedWhole = true): array
    {
        return array_map(
            static fn(LaunchFileCandidateDto $file): string => $file->path,
            $this->service->findLaunchFiles($structure, $types, $isServedWhole),
        );
    }
}
