<?php

declare(strict_types=1);

namespace ZxArt\MusicSearch\Dbal;

use Illuminate\Database\Connection;
use Illuminate\Database\Query\Builder;
use ZxArt\Search\Dbal\TitleMatch;
use LanguagesManager;
use tagsManager;
use ZxArt\MusicSearch\Dto\MusicSearchQuery;

/**
 * Builds the music-search SQL directly against the music, author, alias and
 * structure-link tables. Filtering lives here; ordering, pagination and element
 * loading are applied by the caller on the returned query.
 */
readonly final class MusicSearchDbal
{
    private const string MUSIC_TABLE = 'module_zxmusic';
    private const string AUTHORS_TABLE = 'module_author';
    private const string ALIASES_TABLE = 'module_authoralias';
    private const string LINKS_TABLE = 'structure_links';
    private const string AUTHOR_MUSIC_LINK = 'authorMusic';
    private const int MIN_YEAR = 1970;

    /** @var string[] */
    private const array REALTIME_COMPO = ['realtime', 'realtimeay', 'realtimebeeper'];

    public function __construct(
        private Connection $db,
        private tagsManager $tagsManager,
        private LanguagesManager $languagesManager,
        private TitleMatch $titleMatch,
    ) {
    }

    /**
     * Query over tunes matching the content and author-location filters.
     */
    public function buildTunesQuery(MusicSearchQuery $query): Builder
    {
        $builder = $this->db->table(self::MUSIC_TABLE);
        $this->applyContentFilters($builder, $query);
        $this->applyAuthorLocation($builder, $query->authorCountryIds, $query->authorCityIds);
        return $builder;
    }

    /**
     * Query over music authors, optionally narrowed to authors of tunes that
     * match the content filters and to the given locations.
     */
    public function buildAuthorsQuery(MusicSearchQuery $query): Builder
    {
        $builder = $this->db->table(self::AUTHORS_TABLE)
            ->where('languageId', '=', $this->getCurrentLanguageId())
            ->where('displayInMusic', '=', 1);
        if ($query->authorCountryIds !== []) {
            $builder->whereIn('country', $query->authorCountryIds);
        }
        if ($query->authorCityIds !== []) {
            $builder->whereIn('city', $query->authorCityIds);
        }
        if ($this->hasContentFilters($query)) {
            $contentQuery = $this->db->table(self::MUSIC_TABLE)->select('id');
            $this->applyContentFilters($contentQuery, $query);
            $creditedIds = $this->db->table(self::LINKS_TABLE)
                ->select(self::LINKS_TABLE . '.parentStructureId')
                ->where(self::LINKS_TABLE . '.type', '=', self::AUTHOR_MUSIC_LINK)
                ->whereIn(self::LINKS_TABLE . '.childStructureId', $contentQuery);
            // a tune credited to an alias counts for the alias's author
            $builder->where(function (Builder $where) use ($creditedIds) {
                $where->whereIn('id', $creditedIds)
                    ->orWhereIn('id', $this->db->table(self::ALIASES_TABLE)
                        ->select('authorId')
                        ->whereIn('id', $creditedIds));
            });
        }
        return $builder;
    }

    private function applyContentFilters(Builder $builder, MusicSearchQuery $query): void
    {
        if ($query->titleWord !== null) {
            $this->titleMatch->where($builder, ['title', 'internalTitle'], $query->titleWord);
        }
        $years = $this->buildYearRange($query->startYear, $query->endYear);
        if ($years !== []) {
            $builder->whereIn('year', $years);
        }
        if ($query->minPartyPlace !== null) {
            $builder->where('partyplace', '<=', $query->minPartyPlace)->where('partyplace', '!=', 0);
        }
        if ($query->minRating !== null) {
            $builder->where('votes', '>=', $query->minRating);
        }
        if ($query->formatGroup !== null) {
            $builder->where('formatGroup', '=', $query->formatGroup);
        }
        if ($query->format !== null) {
            $builder->where('type', '=', $query->format);
        }
        if ($query->realtimeOnly) {
            $builder->whereIn('compo', self::REALTIME_COMPO);
        }
        if ($query->tagsInclude !== []) {
            $ids = $this->tagsManager->getConnectedElementIdsByNames($query->tagsInclude);
            // no tagged work leaves nothing to find
            $builder->whereIn('id', $ids);
        }
        if ($query->tagsExclude !== []) {
            $ids = $this->tagsManager->getConnectedElementIdsByNames($query->tagsExclude, false);
            if ($ids !== []) {
                $builder->whereNotIn('id', $ids);
            }
        }
    }

    /**
     * @param int[] $countryIds
     * @param int[] $cityIds
     */
    private function applyAuthorLocation(Builder $builder, array $countryIds, array $cityIds): void
    {
        if ($countryIds === [] && $cityIds === []) {
            return;
        }
        $authorIds = $this->db->table(self::AUTHORS_TABLE)
            ->select('id')
            ->where('languageId', '=', $this->getCurrentLanguageId());
        if ($countryIds !== []) {
            $authorIds->whereIn('country', $countryIds);
        }
        if ($cityIds !== []) {
            $authorIds->whereIn('city', $cityIds);
        }
        // an alias has no place of its own: it is where its author is
        $aliasIds = $this->db->table(self::ALIASES_TABLE)
            ->select('id')
            ->whereIn('authorId', $authorIds);
        $builder->whereIn('id', function (Builder $sub) use ($authorIds, $aliasIds) {
            $sub->select(self::LINKS_TABLE . '.childStructureId')
                ->from(self::LINKS_TABLE)
                ->where(self::LINKS_TABLE . '.type', '=', self::AUTHOR_MUSIC_LINK)
                ->where(function (Builder $credited) use ($authorIds, $aliasIds) {
                    $credited->whereIn(self::LINKS_TABLE . '.parentStructureId', $authorIds)
                        ->orWhereIn(self::LINKS_TABLE . '.parentStructureId', $aliasIds);
                });
        });
    }

    private function getCurrentLanguageId(): int
    {
        return (int)$this->languagesManager->getCurrentLanguageId();
    }

    private function hasContentFilters(MusicSearchQuery $query): bool
    {
        return $query->titleWord !== null
            || $query->startYear !== null
            || $query->endYear !== null
            || $query->minRating !== null
            || $query->minPartyPlace !== null
            || $query->formatGroup !== null
            || $query->format !== null
            || $query->realtimeOnly
            || $query->tagsInclude !== []
            || $query->tagsExclude !== [];
    }

    /**
     * @return int[]
     */
    private function buildYearRange(?int $startYear, ?int $endYear): array
    {
        $start = $startYear ?? 0;
        $end = $endYear ?? 0;
        if ($start > 0 && $end === 0) {
            $end = (int)date('Y');
        }
        if ($end > 0 && $start === 0) {
            $start = self::MIN_YEAR;
        }
        if ($start <= 0 || $end <= 0) {
            return [];
        }
        if ($start > $end) {
            [$start, $end] = [$end, $start];
        }
        return range($start, $end);
    }
}
