<?php

declare(strict_types=1);

namespace ZxArt\Tests\Integration\Entities;

require_once __DIR__ . '/EntityWriteTestCase.php';

use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use ZxArt\Prods\Dto\ProdFieldsDto;
use ZxArt\Prods\ProdReleasesService;
use ZxArt\Prods\UseCases\CreateProdCommand;
use ZxArt\Prods\UseCases\CreateProdHandler;
use ZxArt\Releases\Dto\ReleaseFieldsDto;
use ZxArt\Releases\Services\ReleaseDetailsService;
use ZxArt\Releases\UseCases\CreateReleaseCommand;
use ZxArt\Releases\UseCases\CreateReleaseHandler;

/**
 * A release records only how it differs from its production, so the hardware
 * it is played on is its own codes together with what it inherits — the
 * emulator is set up from that, not from the release's own codes alone.
 */
#[RunTestsInSeparateProcesses]
final class ReleaseRunsOnHardwareTest extends EntityWriteTestCase
{
    public function testAReleaseWithoutHardwareOfItsOwnRunsOnItsProductionsMachine(): void
    {
        [$prodId, $releaseId] = $this->createSamReleaseWithoutHardware();

        $releases = $this->container->get(ProdReleasesService::class)->getReleases($prodId)->releases;

        self::assertCount(1, $releases);
        self::assertContains('samcoupe', $releases[0]->runsOnHardware);
        self::assertContains('saa', $releases[0]->runsOnHardware);
    }

    public function testTheReleasePageGivesTheSameHardwareToTheEmulator(): void
    {
        [, $releaseId] = $this->createSamReleaseWithoutHardware();

        $details = $this->container->get(ReleaseDetailsService::class)->getDetails($releaseId);

        self::assertContains('samcoupe', $details->runsOnHardware);
        self::assertContains('saa', $details->runsOnHardware);
    }

    /**
     * @return array{int, int}
     */
    private function createSamReleaseWithoutHardware(): array
    {
        $this->signIn([self::PUBLIC_VISITORS, self::REGISTERED_USERS]);
        $prodId = $this->container->get(CreateProdHandler::class)->handle(new CreateProdCommand(
            new ProdFieldsDto(title: 'Goldmaster Demo', year: 2018, hardware: ['samcoupe', 'saa']),
        ))->id;
        $releaseId = $this->container->get(CreateReleaseHandler::class)->handle(new CreateReleaseCommand(
            new ReleaseFieldsDto(title: 'Goldmaster Disk', year: 2018, version: '1.0', releaseFormats: ['dsk'], prodId: $prodId),
        ))->id;

        return [$prodId, $releaseId];
    }
}
