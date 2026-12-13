<?php

declare(strict_types=1);

namespace ZxArt\Tests\Releases;

use PHPUnit\Framework\Attributes\AllowMockObjectsWithoutExpectations;
use PHPUnit\Framework\TestCase;
use ZxArt\Hardware\HardwareCatalogService;
use ZxArt\Hardware\HardwareGroup;
use ZxArt\Releases\Services\EmulatorResolverService;

/**
 * Emulator selection, and in particular what it does with hardware a release did
 * not state itself.
 *
 * The service is handed a release's *effective* set, so after the prod/release
 * split it routinely sees codes that live on the production. That is deliberate —
 * a release repeating nothing still has to resolve a machine — but it means the
 * production can decide a release's playability, which the tests below pin down.
 */
#[AllowMockObjectsWithoutExpectations]
class EmulatorResolverServiceTest extends TestCase
{
    private EmulatorResolverService $service;

    protected function setUp(): void
    {
        $catalog = $this->createMock(HardwareCatalogService::class);
        $catalog->method('getCategoryOf')->willReturnCallback(
            static fn(string $code): ?HardwareGroup => match (true) {
                in_array($code, ['ay', 'beeper', 'gs', 'ngs', 'ts'], true) => HardwareGroup::SOUND,
                in_array($code, ['zx48', 'zx128', 'pentagon128', 'pentagon2666', 'timex2048', 'timex2068', 'samcoupe', 'tsconf', 'zx811', 'atm', 'atm2', 'baseconf', 'scorpion', 'scorpion1024', 'profi', 'sprinter'], true) => HardwareGroup::COMPUTERS,
                in_array($code, ['tape'], true) => HardwareGroup::STORAGE,
                default => null,
            },
        );

        $this->service = new EmulatorResolverService($catalog);
    }

    public function testASpectrumReleaseResolvesFromItsFormatAlone(): void
    {
        // no hardware at all: ZX-M8XXX matches on the extension, which is why
        // a release carrying no codes is still playable
        $this->assertSame('zxm8', $this->service->resolveEmulator([], ['tap']));
    }

    public function testTheMachineDoesNotHaveToBeStatedForASpectrumRelease(): void
    {
        $this->assertSame('zxm8', $this->service->resolveEmulator(['zx48'], ['tap']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['zx128'], ['tap']));
    }

    public function testAMachineOfItsOwnFamilyWins(): void
    {
        $this->assertSame('zx81', $this->service->resolveEmulator(['zx811'], ['p']));
        $this->assertSame('tsconf', $this->service->resolveEmulator(['tsconf'], ['spg']));
    }

    /**
     * ZX-M8XXX takes every Spectrum format, the disks of the interfaces it
     * emulates and the Timex cartridge included.
     */
    public function testZxm8TakesTheSpectrumFormats(): void
    {
        foreach (['tap', 'tzx', 'sna', 'z80', 'szx', 'trd', 'scl', 'udi', 'dsk', 'mgt', 'opd', 'mdr', 'kdi', 'd80'] as $format) {
            $this->assertSame('zxm8', $this->service->resolveEmulator([], [$format]), $format);
        }
        $this->assertSame('zxm8', $this->service->resolveEmulator(['timex2068'], ['dck']));
    }

    /**
     * General Sound plays where a General Sound is fitted — ZX-M8XXX fits one
     * to any Spectrum, so a General Sound track needs no MAME machine.
     */
    public function testAGeneralSoundReleaseIsPlayable(): void
    {
        $this->assertSame('zxm8', $this->service->resolveEmulator(['gs'], ['tap']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['gs'], ['trd']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['ngs'], ['scl']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['pentagon128', 'gs'], ['trd']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['scorpion', 'gs'], ['trd']));
        $this->assertSame('tsconf', $this->service->resolveEmulator(['tsconf', 'gs'], ['spg']));
        $this->assertSame('profi', $this->service->resolveEmulator(['profi', 'ngs'], ['scl']));
    }

    /** TurboSound the same: ZX-M8XXX fits the second AY, on a disk or a tape. */
    public function testATurboSoundReleaseGoesToZxm8(): void
    {
        $this->assertSame('zxm8', $this->service->resolveEmulator(['ts'], ['trd']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['pentagon128', 'ay', 'ts'], ['scl']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['ts'], ['z80']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['ts'], ['tap']));
        // A machine of its own still wins, and takes a second AY there.
        $this->assertSame('atm', $this->service->resolveEmulator(['atm2', 'ts'], ['trd']));
    }

    /**
     * A machine of its own still wins, and what happens next is the machine's
     * own doing: the ZX Evolution carries a NeoGS and plays the track, while
     * the ATM Turbo has no ZX Bus to put one on.
     */
    public function testAMachineOfItsOwnWinsOverTheGeneralSoundFallback(): void
    {
        $this->assertSame('pentevo', $this->service->resolveEmulator(['baseconf', 'gs'], ['scl']));
        // The ATM has no ZX Bus, so an ATM release that wants a General Sound
        // runs on the compatible ZX Evolution, which has one.
        $this->assertSame('pentevo', $this->service->resolveEmulator(['atm2', 'gs'], ['trd']));
        $this->assertSame('pentevo', $this->service->resolveEmulator(['atm2', 'ay', 'gs'], ['trd']));
        $this->assertSame('atm', $this->service->resolveEmulator(['atm2', 'ay'], ['trd']));
    }

    /**
     * This is what the effective set routinely produces: release 598464 states
     * no sound of its own and inherits `ay`, `gs` and `ngs` together from
     * production 598457 ("Hi-Color Hero+"). ZX-M8XXX plays them all, on the
     * Timex the release names first.
     */
    public function testSeveralMachinesAndSoundsStayOnZxm8(): void
    {
        $this->assertSame('zxm8', $this->service->resolveEmulator(['ay', 'gs', 'pentagon128'], ['tap', 'scl']));
        $this->assertSame(
            'zxm8',
            $this->service->resolveEmulator(['timex2048', 'timex2068', 'pentagon128', 'tape', 'ay', 'gs', 'ngs'], ['tap']),
        );
    }

    /**
     * A TR-DOS disk is a Spectrum release by format, so ZX-M8XXX would swallow
     * it — only the machine says the memory, video and disk system of a machine
     * it does not emulate are needed. The Scorpion it does emulate.
     */
    public function testAMachineOnlyMameHasWinsForADisk(): void
    {
        $this->assertSame('pentevo', $this->service->resolveEmulator(['baseconf'], ['trd']));
        $this->assertSame('atm', $this->service->resolveEmulator(['atm'], ['trd']));
        $this->assertSame('atm', $this->service->resolveEmulator(['atm2'], ['scl']));
        $this->assertSame('sprinter', $this->service->resolveEmulator(['sprinter'], ['trd']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['scorpion'], ['scl']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['scorpion1024'], ['trd']));
    }

    /**
     * These machines start a disk or a snapshot by themselves. A tape they
     * cannot: MAME would come up at BASIC with it in the deck, so the release
     * goes to ZX-M8XXX, which loads it.
     */
    public function testAMachineOfItsOwnTakesADiskOrASnapshotButNotATape(): void
    {
        $this->assertSame('atm', $this->service->resolveEmulator(['atm'], ['sna']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['atm'], ['tap']));
    }

    /**
     * The Pentagon 2.666 is what nothing here emulates, so a release that runs
     * only there is not offered — and where it also names a machine that can
     * be emulated, only the 2.666 version is out of reach.
     */
    public function testAReleaseOnlyForAnUnsupportedMachineIsNotPlayable(): void
    {
        $this->assertNull($this->service->resolveEmulator(['pentagon2666'], ['trd']));
        $this->assertNull($this->service->resolveEmulator(['pentagon2666', 'ay'], ['tap', 'scl']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['pentagon2666', 'zx128'], ['tap']));
        $this->assertSame('tsconf', $this->service->resolveEmulator(['pentagon2666', 'tsconf'], ['spg']));
    }

    /**
     * The SAM Coupé plays on ZX-M8XXX's SAM core, in the formats that core
     * opens; a release only in another floppy format, or a Pro-DOS CP/M disk,
     * stays on MAME. A SAD disk is the SAM's alone, so it needs no code.
     */
    public function testTheSamGoesToZxm8InTheFormatsItOpens(): void
    {
        $this->assertSame('zxm8', $this->service->resolveEmulator(['samcoupe'], ['dsk']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['samcoupe'], ['mgt']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['samcoupe', 'saa'], ['tzx']));
        $this->assertSame('zxm8', $this->service->resolveEmulator([], ['sad']));
        $this->assertSame('samcoupe', $this->service->resolveEmulator(['samcoupe'], ['td0']));
        $this->assertSame('samcoupe', $this->service->resolveEmulator(['samcoupe'], ['cpm']));
    }

    /**
     * The Sinclair QL: a cartridge or a
     * hard disk by its format alone, a floppy image only with the QL's code.
     */
    public function testTheQlGoesToZxm8(): void
    {
        $this->assertSame('zxm8', $this->service->resolveEmulator(['sinclairql'], ['mdv']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['sinclairql'], ['img']));
        $this->assertSame('zxm8', $this->service->resolveEmulator([], ['win']));
        $this->assertNull($this->service->resolveEmulator([], ['img']));
    }

    /** The Timex machines, their cartridges included, are ZX-M8XXX's too. */
    public function testATimexReleaseGoesToZxm8(): void
    {
        $this->assertSame('zxm8', $this->service->resolveEmulator(['timex2048'], ['tap']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['timex2068'], ['tzx']));
        $this->assertSame('zxm8', $this->service->resolveEmulator(['zx48', 'timex2048'], ['z80']));
    }

    public function testAFormatNoEmulatorHandlesResolvesToNothing(): void
    {
        $this->assertNull($this->service->resolveEmulator(['zx48'], ['rom']));
    }

    /**
     * The Next boots NextZXOS off an SD card and the whole release is mounted on
     * it, so the machine alone decides here and no format can rule it out.
     * Whether the release holds anything startable is asked separately, by
     * zxReleaseElement.
     */
    public function testTheNextResolvesFromItsMachineWhateverTheFormat(): void
    {
        $this->assertSame('zxnext', $this->service->resolveEmulator(['zxnext'], ['nex']));
        $this->assertSame('zxnext', $this->service->resolveEmulator(['zxnext'], ['snx']));
        $this->assertSame('zxnext', $this->service->resolveEmulator(['zxnext'], ['tap']));
        $this->assertSame('zxnext', $this->service->resolveEmulator(['zxnext'], []));
    }

    /**
     * A tape on a Next is a Next release, so it must not fall through to
     * ZX-M8XXX: playing it there would run it on the wrong machine.
     */
    public function testANextTapeDoesNotFallThroughToTheSpectrum(): void
    {
        $this->assertSame('zxnext', $this->service->resolveEmulator(['zx128', 'zxnext'], ['tap']));
    }

    public function testOnlyWholeArchiveEmulatorsAreHandedTheReleaseFile(): void
    {
        $this->assertTrue($this->service->servesWholeArchive('zxm8'));
        $this->assertTrue($this->service->servesWholeArchive('zxnext'));
        $this->assertTrue($this->service->servesWholeArchive('tsconf'));
        $this->assertFalse($this->service->servesWholeArchive('samcoupe'));
        $this->assertFalse($this->service->servesWholeArchive(null));
    }

    /** What the Next is offered to start, ranked by zxReleaseElement. */
    public function testTheNextRunsWhatNextZxosCanStart(): void
    {
        $this->assertSame(
            ['nex', 'dot', 'bas', 'snx', 'b', 'tap', 'tzx'],
            $this->service->getRunnableTypesForEmulator('zxnext'),
        );
    }
}
