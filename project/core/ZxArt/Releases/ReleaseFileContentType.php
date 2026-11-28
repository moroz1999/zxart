<?php

declare(strict_types=1);

namespace ZxArt\Releases;

/**
 * The media type a release file is served with. It comes from the file name's
 * extension only: guessing from the bytes misreads machine formats (a TR-DOS
 * image passes for a V7 tar archive), so anything unlisted is plain binary.
 */
final class ReleaseFileContentType
{
    private const string BINARY = 'application/octet-stream';

    private const array BY_EXTENSION = [
        'zip' => 'application/zip',
        'rar' => 'application/vnd.rar',
        '7z' => 'application/x-7z-compressed',
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'gif' => 'image/gif',
        'pdf' => 'application/pdf',
        'txt' => 'text/plain',
    ];

    public static function forFileName(string $fileName): string
    {
        $extension = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));
        return self::BY_EXTENSION[$extension] ?? self::BINARY;
    }
}
