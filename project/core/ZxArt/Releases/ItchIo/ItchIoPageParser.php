<?php

declare(strict_types=1);

namespace ZxArt\Releases\ItchIo;

use Dom\HTMLDocument;

/**
 * Reads the parts of an itch.io game or download page the download needs.
 * A free game lists its files with download buttons right on the game page. A
 * game that asks for a donation only names them there; the buttons are on a
 * download page, which the "No thanks, just take me to the downloads" link of
 * the donation prompt opens.
 */
final readonly class ItchIoPageParser
{
    public function findTitle(string $html): ?string
    {
        $title = $this->parse($html)->querySelector('title');

        return $title === null ? null : trim((string)$title->textContent);
    }

    public function findCsrfToken(string $html): ?string
    {
        return $this->parse($html)->querySelector('meta[name="csrf_token"]')?->getAttribute('value');
    }

    /**
     * Files with a download button, in page order. A native build carries a
     * platform icon ("Download for Windows") beside its name.
     *
     * @return list<ItchIoUpload>
     */
    public function findUploads(string $html): array
    {
        $uploads = [];
        foreach ($this->parse($html)->querySelectorAll('.upload') as $upload) {
            $id = $upload->querySelector('[data-upload_id]')?->getAttribute('data-upload_id');
            $name = $upload->querySelector('.name[title]')?->getAttribute('title');
            if ($id !== null && $name !== null) {
                $hasPlatformIcon = $upload->querySelector('.download_platforms .icon') !== null;
                $uploads[] = new ItchIoUpload((int)$id, $name, $hasPlatformIcon);
            }
        }
        return $uploads;
    }

    /**
     * Endpoint that answers with the address of the download page, which the
     * donation prompt's "No thanks" link asks for.
     */
    public function findDownloadPageEndpoint(string $html): ?string
    {
        if (preg_match('#"generate_download_url":"([^"]+)"#', $html, $matches) !== 1) {
            return null;
        }
        // a JSON string in a script: only its slashes are escaped
        return str_replace('\\/', '/', $matches[1]);
    }

    private function parse(string $html): HTMLDocument
    {
        return HTMLDocument::createFromString($html, LIBXML_NOERROR, 'UTF-8');
    }
}
