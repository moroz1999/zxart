<?php

declare(strict_types=1);

namespace ZxArt\Releases\ItchIo;

/**
 * A file a game page offers for download. `name` is the label the creator gave
 * it, which is the file name only when they left it at that. `nativeBuild`
 * says the creator marked it as running on a PC, Mac or Android platform; some
 * mark tapes and snapshots so too, meaning they run there in an emulator.
 */
readonly class ItchIoUpload
{
    public function __construct(
        public int $id,
        public string $name,
        public bool $nativeBuild,
    ) {
    }
}
