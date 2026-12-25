<?php

declare(strict_types=1);

namespace ZxArt\Releases\Services;

use ZxArt\Releases\Dto\LaunchFileCandidateDto;

/**
 * Which files of a release an emulator can start, the recommended one first: a
 * native program wins over a tape, and a shallower file over a deeper one, so a
 * game's own program beats a loader buried in a source tree.
 *
 * @psalm-type LaunchStructureRow = array{id: int, parentId: int, fileName: string, type: string, ...}
 */
final readonly class LaunchFilesResolverService
{
    /**
     * What starts a release best, by extension. The types of different machines
     * never meet in one release, so the order only has to be right within one
     * machine.
     *
     * For the Next a program beats a NextZXOS command, which beats a
     * NextBASIC program, which beats a snapshot, which beats a tape; `.b` is
     * TR-DOS BASIC and comes last. For TSConf a native program beats a TR-DOS
     * disk, which beats a whole SD card image — the card carries the release's
     * data files, and the program on it is what gets started.
     */
    private const array PRIORITIES = [
        'nex' => 0,
        'spg' => 0,
        'dot' => 1,
        'bas' => 2,
        'snx' => 3,
        'tap' => 4,
        'tzx' => 4,
        'b' => 5,
        'trd' => 6,
        'scl' => 6,
        'img' => 7,
    ];

    private const int DEFAULT_PRIORITY = 9;

    private const string FOLDER_TYPE = 'folder';

    /**
     * Parsed structure types that hold files in their own right, mirroring
     * ZxParsingItem::holdsSeparateFiles() — everything else is one medium
     * whose catalogue entries are its contents, not files to start.
     */
    private const array SEPARATE_FILE_HOLDERS = [self::FOLDER_TYPE, 'zip', 'rar', '7z', 'tar'];

    /**
     * @param array<LaunchStructureRow> $structure
     * @param string[] $types the extensions the emulator can start
     * @param bool $isServedWhole the emulator is handed the release file itself,
     *     so it cannot reach into an archive inside that file
     * @return list<LaunchFileCandidateDto>
     */
    public function findLaunchFiles(array $structure, array $types, bool $isServedWhole): array
    {
        $rows = array_column($structure, null, 'id');
        $ranked = [];
        foreach ($rows as $row) {
            $extension = strtolower(pathinfo($row['fileName'], PATHINFO_EXTENSION));
            if (!in_array($extension, $types, true)) {
                continue;
            }
            $ancestors = $this->getAncestors($row, $rows);
            if (!$this->isReachable($ancestors, $isServedWhole)) {
                continue;
            }
            $ranked[] = [
                'rank' => [self::PRIORITIES[$extension] ?? self::DEFAULT_PRIORITY, count($ancestors)],
                'file' => new LaunchFileCandidateDto($row['id'], $this->buildPath($row, $ancestors)),
            ];
        }
        usort($ranked, static fn(array $first, array $second): int => $first['rank'] <=> $second['rank']);

        return array_column($ranked, 'file');
    }

    /**
     * What the file sits in, the release file itself first.
     *
     * @param LaunchStructureRow $row
     * @param array<int, LaunchStructureRow> $rows
     * @return list<LaunchStructureRow>
     */
    private function getAncestors(array $row, array $rows): array
    {
        $ancestors = [];
        $parent = $rows[$row['parentId']] ?? null;
        while ($parent !== null) {
            array_unshift($ancestors, $parent);
            $parent = $rows[$parent['parentId']] ?? null;
        }

        return $ancestors;
    }

    /**
     * @param list<LaunchStructureRow> $ancestors
     */
    private function isReachable(array $ancestors, bool $isServedWhole): bool
    {
        foreach ($ancestors as $level => $ancestor) {
            if (!in_array($ancestor['type'], self::SEPARATE_FILE_HOLDERS, true)) {
                return false;
            }
            $isNestedArchive = $level > 0 && $ancestor['type'] !== self::FOLDER_TYPE;
            if ($isServedWhole && $isNestedArchive) {
                return false;
            }
        }

        return true;
    }

    /**
     * The path as the emulator meets it once the release is unpacked: relative
     * to the archive root, whose own name is no part of it, or the bare name
     * when the release is that one file.
     *
     * @param LaunchStructureRow $row
     * @param list<LaunchStructureRow> $ancestors
     */
    private function buildPath(array $row, array $ancestors): string
    {
        $folders = array_column(array_slice($ancestors, 1), 'fileName');

        return implode('/', [...$folders, $row['fileName']]);
    }
}
