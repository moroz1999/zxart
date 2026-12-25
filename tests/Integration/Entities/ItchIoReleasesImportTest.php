<?php

declare(strict_types=1);

namespace ZxArt\Tests\Integration\Entities;

require_once __DIR__ . '/EntityWriteTestCase.php';
require_once __DIR__ . '/../../Doubles/Time/FakeClock.php';

use App\Paths\PathsManager;
use App\Users\CurrentUserService;
use GuzzleHttp\Client;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Psr7\Response;
use Monolog\Logger;
use Override;
use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use ZipArchive;
use ZxArt\Prods\Dto\ProdFieldsDto;
use ZxArt\Prods\UseCases\CreateProdCommand;
use ZxArt\Prods\UseCases\CreateProdHandler;
use ZxArt\Releases\ItchIo\ItchIoDownloads;
use ZxArt\Releases\ItchIo\ItchIoPageParser;
use ZxArt\Releases\ItchIo\ItchIoReleasesImporter;
use ZxArt\Releases\ItchIo\ItchIoThrottle;
use ZxArt\Releases\Services\ArchiveFileResolverService;
use ZxArt\Tests\Doubles\Time\FakeClock;
use zxProdElement;

/**
 * Releases taken from a production's itch.io game, with itch.io and its storage
 * answered from a script: a game page offering one file its creator marked as
 * running on Windows, then that file.
 */
#[RunTestsInSeparateProcesses]
final class ItchIoReleasesImportTest extends EntityWriteTestCase
{
    private const string TAPE = __DIR__ . '/../Import/fixtures/files/alpha.tap';

    #[Override]
    protected function tearDown(): void
    {
        // the rollback takes the rows back, not the stored files
        $releasesPath = $this->container->get(PathsManager::class)->getPath('releases');
        foreach ($this->newElementIds() as $elementId) {
            if (is_file($releasesPath . $elementId)) {
                unlink($releasesPath . $elementId);
            }
        }
        parent::tearDown();
    }

    public function testATapeMarkedAsRunningOnAPcIsTaken(): void
    {
        $prod = $this->createProd();

        $added = $this->importer('LosAnillos.tap', (string)file_get_contents(self::TAPE))->import($prod);

        self::assertSame(1, $added);
        self::assertSame(['LosAnillos.tap'], $this->releaseFileNames());
    }

    public function testAnArchiveMarkedAsRunningOnAPcIsNotTakenEvenWithATapeInside(): void
    {
        $prod = $this->createProd();

        $added = $this->importer('LosAnillos.zip', $this->archiveWithEmulatorAndTape())->import($prod);

        self::assertSame(0, $added);
        self::assertSame([], $this->releaseFileNames());
    }

    private function createProd(): zxProdElement
    {
        $this->signIn([self::PUBLIC_VISITORS, self::REGISTERED_USERS]);
        $prodId = $this->container->get(CreateProdHandler::class)->handle(new CreateProdCommand(new ProdFieldsDto(
            title: 'Goldmaster Demo',
            year: 2026,
            externalLink: 'https://goldmaster.itch.io/los-anillos',
        )))->id;
        $prod = $this->structureManager->getElementById($prodId);
        self::assertInstanceOf(zxProdElement::class, $prod);

        return $prod;
    }

    private function importer(string $fileName, string $data): ItchIoReleasesImporter
    {
        $page = '<html><head><meta name="csrf_token" value="TOKEN" /></head><body><div class="upload">'
            . '<a href="javascript:void(0);" data-upload_id="21731133" class="button download_btn">Download</a>'
            . '<div class="info_column"><div class="upload_name"><strong title="' . $fileName . '" class="name">' . $fileName . '</strong>'
            . ' <span class="download_platforms"><span aria-hidden="true" class="icon icon-windows8" title="Download for Windows"></span> </span>'
            . '</div></div></div></body></html>';
        $itchIo = $this->client(
            new Response(200, [], $page),
            new Response(200, [], '{"url":"https:\/\/storage.example\/21731133"}'),
        );
        $storage = $this->client(new Response(200, ['Content-Disposition' => 'attachment; filename="' . $fileName . '"'], $data));

        return new ItchIoReleasesImporter(
            new ItchIoDownloads(new ItchIoPageParser(), $itchIo, new ItchIoThrottle(new FakeClock())),
            $this->container->get(ArchiveFileResolverService::class),
            $this->structureManager,
            $this->container->get(CurrentUserService::class),
            $storage,
            $this->container->get(Logger::class),
        );
    }

    private function client(Response ...$responses): Client
    {
        return new Client(['handler' => HandlerStack::create(new MockHandler($responses))]);
    }

    private function archiveWithEmulatorAndTape(): string
    {
        $path = (string)tempnam(sys_get_temp_dir(), 'itchio');
        $zip = new ZipArchive();
        $zip->open($path, ZipArchive::OVERWRITE);
        $zip->addFromString('emulator.exe', 'MZ');
        $zip->addFile(self::TAPE, 'alpha.tap');
        $zip->close();
        $data = (string)file_get_contents($path);
        unlink($path);

        return $data;
    }

    /**
     * @return list<string> the files of the releases the test made
     */
    private function releaseFileNames(): array
    {
        return array_values(array_map('strval', $this->db->table('module_zxrelease')
            ->whereIn('id', $this->newElementIds())
            ->distinct()
            ->pluck('fileName')));
    }
}
