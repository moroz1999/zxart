<?php

declare(strict_types=1);

namespace ZxArt\Releases\ItchIo;

/**
 * Release file types a native PC, Mac or Android build comes in as well: such
 * a file is a release only when its creator marked no platform on it.
 */
enum NativeBuildFileType: string
{
    case Zip = 'zip';
    case Rar = 'rar';
    case SevenZip = '7z';
    case Tar = 'tar';
    case Iso = 'iso';
    case Img = 'img';
    case Bin = 'bin';
}
