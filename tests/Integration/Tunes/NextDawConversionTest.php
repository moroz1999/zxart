<?php

declare(strict_types=1);

namespace ZxArt\Tests\Integration\Tunes;

use App\Users\CurrentUserService;
use Cache;
use controller;
use DI\Container;
use Illuminate\Database\Connection;
use mp3ConversionManager;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use PHPUnit\Framework\TestCase;
use renderer;
use structureManager;
use zxMusicElement;

/**
 * What the conversion server reports about a tune decides its sound group, and
 * a converted NextDAW tune is converted again once its sound settings change.
 * The server's answer is given by the test; the rest runs as the conversion
 * cron does, in a transaction that is rolled back.
 */
#[RunTestsInSeparateProcesses]
final class NextDawConversionTest extends TestCase
{
    private Container $container;
    private Connection $db;
    private structureManager $structureManager;

    #[\Override]
    protected function setUp(): void
    {
        $this->container = controller::getInstance()->getContainer();
        // resolved first, so that every service after it works on the admin structure
        $this->structureManager = $this->container->get('adminStructureManager');
        $this->db = $this->container->get(Connection::class);
        renderer::getFactory()->setContainer($this->container);
        renderer::createInstance('smarty');
        $this->container->get(Cache::class)->enable(false, false, true);
        $user = $this->container->get(CurrentUserService::class)->getCurrentUser();
        $user->switchUser($user->checkUser('crontab', null, true));
        $this->structureManager->setRequestedPath([]);
        $this->structureManager->setPrivilegeChecking(false);

        $this->db->beginTransaction();
        // only the test's own tune is to be converted
        $this->db->table('conversion_queue')->delete();
        $this->expectOutputRegex('/success/');
    }

    #[\Override]
    protected function tearDown(): void
    {
        $this->db->rollBack();
    }

    /**
     * @return iterable<string, array{string, int, string}> file type, channels, sound group
     */
    public static function convertedTypes(): iterable
    {
        yield 'NextDAW project' => ['DAW', 9, 'aynext'];
        yield 'NextDAW runtime song' => ['NDR', 9, 'aynext'];
        yield 'TurboSound of two chips' => ['TS', 6, 'ts'];
    }

    #[DataProvider('convertedTypes')]
    public function testConversionRecognisesTheSoundGroupWhateverWasPicked(string $type, int $channels, string $formatGroup): void
    {
        $tune = $this->convertedTune($type, $channels);

        self::assertEquals(
            [['type' => $type, 'formatGroup' => $formatGroup]],
            $this->db->table('module_zxmusic')->where('id', '=', $tune->getId())->get(['type', 'formatGroup']),
        );
        self::assertSame('success', $this->queueStatus($tune));
    }

    /**
     * @return iterable<string, array{string, string}> field, new value
     */
    public static function soundSettings(): iterable
    {
        yield 'chip' => ['chipType', 'ay'];
        yield 'channel order' => ['channelsType', 'ABC'];
        yield 'chip frequency' => ['frequency', '1750000'];
        yield 'interrupt frequency' => ['intFrequency', '60'];
    }

    #[DataProvider('soundSettings')]
    public function testChangedSoundSettingQueuesTheNextDawTuneAgain(string $field, string $value): void
    {
        $tune = $this->convertedTune('DAW', 9);
        $tune->formatGroup = 'aynext';

        $tune->$field = $value;
        $tune->persistElementData();

        self::assertSame('awaiting', $this->queueStatus($tune));
    }

    private function convertedTune(string $type, int $channels): zxMusicElement
    {
        $catalogueId = (int)$this->structureManager->getElementIdByMarker('musicCatalogue');
        $tune = $this->structureManager->createElement('zxMusic', 'show', $catalogueId);
        self::assertInstanceOf(zxMusicElement::class, $tune);
        $tune->prepareActualData();
        $tune->title = 'Goldmaster Tune';
        $tune->structureName = 'Goldmaster Tune';
        $tune->file = (string)$tune->getId();
        $tune->fileName = 'goldmaster.' . strtolower($type);
        $tune->formatGroup = 'ay';
        $tune->chipType = 'ym';
        $tune->channelsType = 'ACB';
        $tune->frequency = '1770000';
        $tune->intFrequency = '50';
        $tune->persistElementData();

        $conversion = $this->getMockBuilder(mp3ConversionManager::class)
            ->onlyMethods(['sendConversionRequest'])
            ->getMock();
        $conversion->expects(self::once())->method('sendConversionRequest')->willReturn(json_encode([
            'data' => [[
                'id' => $tune->getId(),
                'mp3Name' => $tune->getId() . '_goldmaster.mp3',
                'title' => 'Goldmaster',
                'author' => '',
                'time' => '01:23',
                'channels' => $channels,
                'type' => $type,
                'container' => $type,
                'program' => 'Goldmaster Tracker',
            ]],
        ], JSON_THROW_ON_ERROR));
        $conversion->setContainer($this->container);
        $conversion->convertQueueItems();

        return $tune;
    }

    private function queueStatus(zxMusicElement $tune): string
    {
        return (string)$this->db->table('conversion_queue')->where('elementId', '=', $tune->getId())->value('status');
    }
}
