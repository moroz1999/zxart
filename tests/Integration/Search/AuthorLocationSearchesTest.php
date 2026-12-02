<?php

declare(strict_types=1);

namespace ZxArt\Tests\Integration\Search;

require_once __DIR__ . '/../Entities/EntityWriteTestCase.php';

use Illuminate\Database\Connection;
use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use ZxArt\Authors\Dto\AuthorAliasFieldsDto;
use ZxArt\Authors\Dto\AuthorFieldsDto;
use ZxArt\Authors\UseCases\CreateAuthorAliasCommand;
use ZxArt\Authors\UseCases\CreateAuthorAliasHandler;
use ZxArt\Authors\UseCases\CreateAuthorCommand;
use ZxArt\Authors\UseCases\CreateAuthorHandler;
use ZxArt\MusicSearch\Dbal\MusicSearchDbal;
use ZxArt\MusicSearch\Dto\MusicSearchQuery;
use ZxArt\MusicSearch\MusicSearchSort;
use ZxArt\PictureSearch\Dbal\PictureSearchDbal;
use ZxArt\PictureSearch\Dto\PictureSearchQuery;
use ZxArt\PictureSearch\PictureSearchOrder;
use ZxArt\PictureSearch\PictureSearchResultsType;
use ZxArt\PictureSearch\PictureSearchSort;
use ZxArt\Shared\DatabaseTable;
use ZxArt\Tests\Integration\Entities\EntityWriteTestCase;

/**
 * A work published under an alias belongs to the place of the alias's author:
 * the music and picture searches find it by the author's country and city, and
 * find the author through it.
 */
#[RunTestsInSeparateProcesses]
final class AuthorLocationSearchesTest extends EntityWriteTestCase
{
    private const int COUNTRY_UNITED_KINGDOM = 47542;
    private const int CITY_LONDON = 47543;
    private const int PICTURE = 990_000_301;
    private const int TUNE = 990_000_302;

    private int $authorId;

    #[\Override]
    protected function setUp(): void
    {
        parent::setUp();
        $this->signIn([self::PUBLIC_VISITORS, self::REGISTERED_USERS], [
            ['author', 'publicReceive'],
        ]);
        $this->authorId = $this->container->get(CreateAuthorHandler::class)->handle(new CreateAuthorCommand(
            new AuthorFieldsDto(
                title: 'Qzxlocated',
                countryId: self::COUNTRY_UNITED_KINGDOM,
                cityId: self::CITY_LONDON,
                displayInMusic: true,
                displayInGraphics: true,
            ),
        ))->id;
        $aliasId = $this->container->get(CreateAuthorAliasHandler::class)->handle(new CreateAuthorAliasCommand(
            new AuthorAliasFieldsDto(title: 'Qzxlocated-alias', authorId: $this->authorId),
        ))->id;

        $this->insertRelaxed(DatabaseTable::ZxMusic, ['id' => self::TUNE, 'title' => 'Qzxlocated Theme', 'languageId' => 0]);
        $this->insertRelaxed(DatabaseTable::ZxPicture, ['id' => self::PICTURE, 'title' => 'Qzxlocated Screen', 'languageId' => 0]);
        $this->link($aliasId, self::TUNE, 'authorMusic');
        $this->link($aliasId, self::PICTURE, 'authorPicture');
    }

    public function testATuneOfAnAliasIsFoundByTheCountryAndTheCityOfItsAuthor(): void
    {
        $dbal = $this->container->get(MusicSearchDbal::class);

        self::assertSame([self::TUNE], $dbal->buildTunesQuery($this->musicQuery([self::COUNTRY_UNITED_KINGDOM], []))->pluck('id'));
        self::assertSame([self::TUNE], $dbal->buildTunesQuery($this->musicQuery([], [self::CITY_LONDON]))->pluck('id'));
    }

    public function testAMusicAuthorIsFoundThroughATuneOfTheirAlias(): void
    {
        $ids = $this->container->get(MusicSearchDbal::class)->buildAuthorsQuery($this->musicQuery([self::COUNTRY_UNITED_KINGDOM], []))->pluck('id');

        self::assertSame([$this->authorId], $ids);
    }

    public function testAPictureOfAnAliasIsFoundByTheCountryAndTheCityOfItsAuthor(): void
    {
        $dbal = $this->container->get(PictureSearchDbal::class);

        self::assertSame([self::PICTURE], $dbal->buildPicturesQuery($this->pictureQuery([self::COUNTRY_UNITED_KINGDOM], []))->pluck('id'));
        self::assertSame([self::PICTURE], $dbal->buildPicturesQuery($this->pictureQuery([], [self::CITY_LONDON]))->pluck('id'));
    }

    public function testAGraphicsAuthorIsFoundThroughAPictureOfTheirAlias(): void
    {
        $ids = $this->container->get(PictureSearchDbal::class)->buildAuthorsQuery($this->pictureQuery([self::COUNTRY_UNITED_KINGDOM], []))->pluck('id');

        self::assertSame([$this->authorId], $ids);
    }

    private function db(): Connection
    {
        return $this->container->get(Connection::class);
    }

    /**
     * @param array<string, int|string> $row
     */
    private function insertRelaxed(DatabaseTable $table, array $row): void
    {
        $this->db()->statement("SET SESSION sql_mode = ''");
        try {
            $this->db()->table($table->value)->insert($row);
        } finally {
            $this->db()->statement("SET SESSION sql_mode = DEFAULT");
        }
    }

    private function link(int $parentId, int $childId, string $type): void
    {
        $this->db()->table(DatabaseTable::StructureLinks->value)->insert([
            'parentStructureId' => $parentId,
            'childStructureId' => $childId,
            'type' => $type,
        ]);
    }

    /**
     * The title narrows the results to what the test wrote: the database holds
     * many works of authors from the same place.
     *
     * @param int[] $countryIds
     * @param int[] $cityIds
     */
    private function musicQuery(array $countryIds, array $cityIds): MusicSearchQuery
    {
        return new MusicSearchQuery(
            'qzxlocated', null, null, null, null, null, null, false, [], [], $countryIds, $cityIds,
            PictureSearchResultsType::Items, MusicSearchSort::Title, PictureSearchOrder::Asc, 0, 10,
        );
    }

    /**
     * @param int[] $countryIds
     * @param int[] $cityIds
     */
    private function pictureQuery(array $countryIds, array $cityIds): PictureSearchQuery
    {
        return new PictureSearchQuery(
            'qzxlocated', null, null, null, null, null, false, false, false, false, [], [], $countryIds, $cityIds,
            PictureSearchResultsType::Items, PictureSearchSort::Title, PictureSearchOrder::Asc, 0, 10,
        );
    }
}
