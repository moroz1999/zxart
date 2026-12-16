<?php

use App\Logging\EventsLog;
use App\Paths\PathsManager;
use ZxArt\LinkTypes;
use ZxArt\Queue\QueueService;
use ZxArt\Queue\QueueType;
use ZxArt\Tags\TagsHolderInterface;

/**
 * Class zxMusicElement
 *
 * @property string $partyplace @deprecated use {@see self::getPartyPlace()} - DB column is text, magic-property returns string
 * @property int $denyPlaying
 * @property string $commentsAmount @deprecated use {@see self::getCommentsAmount()} - DB column is text, magic-property returns string
 * @property string $title
 * @property string|null $mp3Name
 * @property string $file
 * @property string $fileName
 * @property string $trackerFile
 * @property string $trackerFileName
 * @property string|null $exeFile
 * @property string|null $audioFile
 * @property string|null $audioFileName
 * @property string|null $exeFileName
 * @property string $votes @deprecated use {@see self::getVotes()} - magic-property returns DB string
 * @property string $votesAmount @deprecated use {@see self::getVotesAmount()} - DB column is text, magic-property returns string
 * @property string $plays @deprecated use {@see self::getPlaysCount()} - DB column is text, magic-property returns string
 * @property string $type
 * @property string $compo
 * @property string $formatGroup
 */
class zxMusicElement extends ZxArtItem implements
    OpenGraphDataProviderInterface,
    TagsHolderInterface
{
    use CanonicalUrlTrait;
    use MusicSettingsProvider;

    const string MP3_STORAGE_PATH = 'https://music.zxart.ee/music/';
    public $dataResourceName = 'module_zxmusic';
    public $allowedTypes = [];
    public $defaultActionName = 'show';
    public $role = 'content';
    protected $votesType = 'zxMusic';
    protected $authorLinkType = 'authorMusic';
    protected $partyLinkType = 'partyMusic';
    protected $sectionType = 'music';
    protected $metaTitle;

    /**
     * @return void
     */
    protected function setModuleStructure(&$moduleStructure)
    {
        $moduleStructure['title'] = 'text';
        $moduleStructure['description'] = 'text';

        $moduleStructure['party'] = 'text';
        $moduleStructure['partyplace'] = 'text';
        $moduleStructure['compo'] = 'text';
        $moduleStructure['prod'] = 'text';
        $moduleStructure['author'] = 'numbersArray';
        $moduleStructure['type'] = 'text';
        $moduleStructure['year'] = 'naturalNumber';
        $moduleStructure['votes'] = 'floatNumber';
        $moduleStructure['file'] = 'file';
        $moduleStructure['fileName'] = 'fileName';
        $moduleStructure['inspired'] = 'text';
        $moduleStructure['dateAdded'] = 'date';
        $moduleStructure['tags'] = 'array';
        $moduleStructure['tagsAmount'] = 'text';
        $moduleStructure['votesAmount'] = 'text';
        $moduleStructure['commentsAmount'] = 'text';
        $moduleStructure['userId'] = 'text';
        $moduleStructure['denyPlaying'] = 'checkbox';
        $moduleStructure['denyVoting'] = 'checkbox';
        $moduleStructure['denyComments'] = 'checkbox';
        $moduleStructure['time'] = 'text';
        $moduleStructure['channels'] = 'naturalNumber';
        $moduleStructure['container'] = 'text';
        $moduleStructure['program'] = 'text';
        $moduleStructure['internalTitle'] = 'text';
        $moduleStructure['internalAuthor'] = 'text';
        $moduleStructure['mp3Name'] = 'text';
        $moduleStructure['chipType'] = 'text';
        $moduleStructure['channelsType'] = 'text';
        $moduleStructure['frequency'] = 'text';
        $moduleStructure['intFrequency'] = 'text';
        $moduleStructure['zxTunesId'] = 'text';
        $moduleStructure['plays'] = 'text';
        $moduleStructure['embedCode'] = 'code';
        $moduleStructure['formatGroup'] = 'text';

        $moduleStructure['conversionChannelsType'] = 'text';
        $moduleStructure['conversionChipType'] = 'text';
        $moduleStructure['conversionFrequency'] = 'text';
        $moduleStructure['conversionIntFrequency'] = 'text';
        $moduleStructure['converterVersion'] = 'text';
        $moduleStructure['trackerFile'] = 'file';
        $moduleStructure['trackerFileName'] = 'fileName';
        $moduleStructure['exeFile'] = 'file';
        $moduleStructure['exeFileName'] = 'fileName';
        $moduleStructure['audioFile'] = 'file';
        $moduleStructure['audioFileName'] = 'fileName';
        $moduleStructure['mentions'] = [
            'ConnectedElements',
            [
                'linkType' => LinkTypes::PRESS_TUNES->value,
                'role' => 'parent',
            ],
        ];
    }

    /**
     * @return (float|int|mixed|string)[]
     *
     * @psalm-return array{id: int, author: mixed, title: string, link: mixed, votes: float, userVote: mixed, votePercent: mixed, mp3FilePath: mixed, url: mixed,...}
     */
    public function getElementData()
    {
        $data["id"] = $this->getId();
        $data["author"] = $this->getAuthorNamesString();
        $data["title"] = $this->title;
        $data["link"] = $this->URL;
        $data["votes"] = $this->votes;
        $data["votesAmount"] = $this->getVotesAmount();
        $data["userVote"] = $this->getUserVote();
        $data["votePercent"] = $this->getVotePercent();
        $data["mp3FilePath"] = $this->getMp3FilePath();
        $data["url"] = $this->getUrl();
        return $data;
    }

    /**
     * @return string|string[]
     *
     * @psalm-return array<string>|string
     */
    public function getMetaTitle()
    {
        $translationsManager = $this->getService(translationsManager::class);

        $authorNames = $this->getAuthorNames();

        $this->metaTitle = $translationsManager->getTranslationByName("titles.music");
        $this->metaTitle = str_ireplace('%t', $this->title, $this->metaTitle);

        if ($authorNames) {
            $this->metaTitle = str_ireplace('%a', implode(", ", $authorNames), $this->metaTitle);
        }
        return $this->metaTitle;
    }

    /**
     * @return string
     */
    public function getTextContent(): string
    {
        $translationsManager = $this->getService(translationsManager::class);
        $description = (string)($translationsManager->getTranslationByName("descriptions.music") ?? '');
        $authorNames = implode(', ', array_map('strval', $this->getAuthorNames()));
        $partyTitle = $this->getPartyElement()?->title ?? '';
        $releaseTitle = $this->getReleaseElement()?->title ?? '';
        $text = (string)str_ireplace(
            ['%t', '%a', '%p', '%g', '%y'],
            [$this->title, $authorNames, $partyTitle, $releaseTitle, $this->year],
            $description,
        );
        $text = preg_replace('/,\s*,/u', ',', $text) ?? $text;

        if ($tagsTexts = $this->getTagsTexts()) {
            $text .= '. ' . implode(', ', $tagsTexts);
        }

        return $text;
    }

    /**
     * @return void
     */
    public function persistElementData()
    {
        parent::persistElementData();
        $this->checkIfReconversionNeeded();

        $structureManager = $this->getService('structureManager');
        if ($elements = $structureManager->getElementsByType('zxItemsList')) {
            foreach ($elements as $element) {
                if ($element->items = 'music') {
                    $structureManager->clearElementCache($element->getId());
                }
            }
        }
        if ($this->newlyCreated) {
            $queueService = $this->getService(QueueService::class);
            $queueService->checkElementInQueue($this->getPersistedId(), [QueueType::SOCIAL_POST]);
        }
    }

    public function checkIfReconversionNeeded(): bool
    {
        // an uploaded recording is played as it is
        if ($this->getAudioFileId() !== '') {
            return false;
        }
        if ($this->fileName && ($this->getConvertedAudioName() === '' || ($this->getChannelsType() != $this->conversionChannelsType || $this->getChipType() != $this->conversionChipType || $this->getFrequency() != $this->conversionFrequency || $this->getIntFrequency() != $this->conversionIntFrequency) && $this->hasChipChannelsType())) {
            $linksManager = $this->getService(linksManager::class);
            if ($parentIds = $linksManager->getConnectedIdList($this->getId(), 'ayTrack', 'child')) {
                $parentId = reset($parentIds);
                $structureManager = $this->getService('structureManager');
                if ($mainTrackElement = $structureManager->getElementById($parentId)) {
                    $mainTrackElement->reconvertMp3();
                    return true;
                }
            }

            $this->reconvertMp3();
            return true;
        }
        return false;
    }

    public function reconvertMp3(): void
    {
        $mp3ConversionManager = $this->getService(mp3ConversionManager::class);
        $mp3ConversionManager->addToConversionQueue($this->getId());
    }

    /**
     * @return false|string
     */
    public function getOriginalFilePath(): string|false
    {
        $result = false;
        if ($this->fileName) {
            $result = $this->getService(PathsManager::class)->getPath('uploads') . $this->file;
        }
        return $result;
    }

    public function isPlayable(): bool
    {
        $hasAudio = $this->getAudioFileId() !== '' || $this->getConvertedAudioName() !== '';
        return $hasAudio && !$this->isPlayingDenied();
    }

    /**
     * The recording the tune is played from: the uploaded one when there is
     * one, otherwise the conversion server's.
     *
     * @return false|string
     */
    public function getMp3FilePath(): string|false
    {
        $audioFileId = $this->getAudioFileId();
        if ($audioFileId !== '') {
            return $this->getSiteBaseUrl() . 'file/id:' . $audioFileId . '/filename:' . rawurlencode($this->getAudioFileName());
        }
        $convertedAudioName = $this->getConvertedAudioName();
        if ($convertedAudioName !== '') {
            return self::MP3_STORAGE_PATH . $convertedAudioName;
        }
        return false;
    }

    /** Id of the uploaded audio recording, or '' when there is none. */
    public function getAudioFileId(): string
    {
        return (string)$this->audioFile;
    }

    public function getAudioFileName(): string
    {
        return (string)$this->audioFileName;
    }

    /** Name of the recording made by the conversion server, or '' before conversion. */
    public function getConvertedAudioName(): string
    {
        return (string)$this->mp3Name;
    }

    public function isPlayingDenied(): bool
    {
        return (bool)$this->denyPlaying;
    }

    protected function getSiteBaseUrl(): string
    {
        return $this->getService(controller::class)->baseURL;
    }

    public function getFormat(): string
    {
        return (string)$this->type;
    }

    public function getDisplayYear(): ?string
    {
        $year = (int)$this->year;
        return $year > 0 ? (string)$year : null;
    }

    public function getPlaysCount(): int
    {
        return (int)$this->plays;
    }

    public function getVotes(): float
    {
        return (float)$this->votes;
    }

    public function getVotesAmount(): int
    {
        return (int)$this->votesAmount;
    }

    public function getCommentsAmount(): int
    {
        return (int)$this->commentsAmount;
    }

    public function getOriginalFileId(): ?string
    {
        $fileId = (string)$this->file;
        return $fileId !== '' ? $fileId : null;
    }

    public function getTrackerFileId(): ?string
    {
        $fileId = (string)$this->trackerFile;
        return $fileId !== '' ? $fileId : null;
    }

    /** Id of the uploaded executable file, or '' when there is none. */
    public function getExeFileId(): string
    {
        return (string)$this->exeFile;
    }

    public function getCompoName(): ?string
    {
        $compo = (string)$this->compo;
        return $compo !== '' ? $compo : null;
    }

    public function generateConvertedBaseName($extraText = ''): string|null
    {
        $name = $this->getId() . ' ' . implode(",", $this->getAuthorNames()) . ' ' . $this->title;
        if ($extraText) {
            $name .= ' ' . $extraText;
        }
        $name = html_entity_decode($name, ENT_QUOTES);
        $name = preg_replace('/[^a-z\d]/i', '_', $name);
        return $name;
    }

    /**
     * @return string
     */
    public function getFileExtension($extensionType)
    {
        $extension = '';
        if ($extensionType == 'original') {
            if ($info = pathinfo(html_entity_decode($this->fileName, ENT_QUOTES))) {
                if (isset($info['extension'])) {
                    $extension = "." . strtolower($info['extension']);
                }
            }
        } elseif ($extensionType == 'tracker') {
            if ($info = pathinfo(html_entity_decode($this->trackerFileName, ENT_QUOTES))) {
                if (isset($info['extension'])) {
                    $extension = "." . strtolower($info['extension']);
                }
            }
        } elseif ($extensionType === 'exe') {
            $exeExtension = pathinfo(html_entity_decode((string)$this->exeFileName, ENT_QUOTES), PATHINFO_EXTENSION);
            if ($exeExtension !== '') {
                $extension = '.' . strtolower($exeExtension);
            }
        }

        return $extension;
    }

    /**
     * @return bool
     */
    protected function fileExists($extensionType)
    {
        if ($extensionType == 'original') {
            if ($this->fileName) {
                return true;
            }
        } elseif ($extensionType == 'tracker') {
            if ($this->trackerFileName) {
                return true;
            }
        } elseif ($extensionType === 'exe') {
            return (string)$this->exeFileName !== '';
        }

        return false;
    }

    /**
     * @return false|string
     */
    public function getZxTunesUrl(): string|false
    {
        $result = false;
        if ($this->zxTunesId > 0) {
            if ($authors = $this->getRealAuthorsList()) {
                foreach ($authors as $author) {
                    if ($author->zxTunesId > 0) {
                        $result = 'https://zxtunes.com/author.php?id=' . $author->zxTunesId . '&play=' . $this->zxTunesId;
                    }
                }
            }
        }
        return $result;
    }

    public function logPlay(): void
    {
        $this->plays++;
        $this->getService(EventsLog::class)->logEvent($this->getId(), 'play');
        $collection = persistableCollection::getInstance($this->dataResourceName);
        $collection->updateData(['plays' => $this->plays], ['id' => $this->getId()]);

        $structureManager = $this->getService('structureManager');
        $structureManager->clearElementCache($this->getId());
    }

    public function getIso8601Duration(): string
    {
        $duration = '';
        try {
            $duration = (new DateTime($this->time))->format('\P\TG\Mi\S');
        } catch (exception $e) {
        }
        return $duration;
    }

    /**
     * @return string[]
     *
     * @psalm-return list{'play'}
     */
    public function getChartDataEventTypes($type = null)
    {
        return ['play'];
    }

    public function getChipType()
    {
        $chipType = false;
        if (!$this->chipType) {
            foreach ($this->getRealAuthorsList() as $author) {
                $chipType = $author->chipType;
                break;
            }
        } else {
            $chipType = $this->chipType;
        }
        if (!$chipType) {
            $chipType = 'ym';
        }
        return $chipType;
    }

    public function getFrequency()
    {
        $frequency = false;
        if (!$this->frequency) {
            foreach ($this->getRealAuthorsList() as $author) {
                $frequency = $author->frequency;
                break;
            }
        } else {
            $frequency = $this->frequency;
        }
        if (!$frequency) {
            $frequency = 1770000;
        }
        return $frequency;
    }

    public function getIntFrequency()
    {
        $intFrequency = false;
        if (!$this->intFrequency) {
            foreach ($this->getRealAuthorsList() as $author) {
                $intFrequency = $author->intFrequency;
                break;
            }
        } else {
            $intFrequency = $this->intFrequency;
        }
        if (!$intFrequency) {
            $intFrequency = 50;
        }
        return $intFrequency;
    }

    public function getChannelsType()
    {
        $channelsType = false;
        if (!$this->channelsType) {
            foreach ($this->getRealAuthorsList() as $author) {
                $channelsType = $author->channelsType;
                break;
            }
        } else {
            $channelsType = $this->channelsType;
        }
        if (!$channelsType) {
            $channelsType = 'ACB';
        }
        return $channelsType;
    }

    public function hasChipChannelsType(): bool
    {
        return in_array($this->formatGroup, ['ay', 'ts', 'aynext', 'tsfm', 'fm', 'aydigitalay', 'aycovox']);
    }

    /**
     * @return false|string
     */
    public function getOriginalPath(): string|false
    {
        if ($this->file) {
            return $this->getService(PathsManager::class)->getPath('uploads') . $this->file;
        }
        return false;
    }


    public function getLdJsonScriptData()
    {
        $data = [
            "@context" => "http://schema.org/",
            "@type" => "MusicRecording",
            "encodingFormat" => 'audio/mpeg',
            "name" => $this->title,
            "url" => $this->getCanonicalUrl(),
        ];

        $data["description"] = $this->getTextContent();
        $data["commentCount"] = $this->getCommentsAmount();
        $data["author"] = [
            "@type" => 'Person',
            "name" => $this->getAuthorNamesString(),
        ];
        $data["byArtist"] = [
            "@type" => 'Person',
            "name" => $this->getAuthorNamesString(),
        ];
        $votesAmount = $this->getVotesAmount();
        if ($votesAmount > 0) {
            $data["aggregateRating"] = [
                "@type" => 'AggregateRating',
                "ratingValue" => $this->votes,
                "ratingCount" => $votesAmount,
            ];
        }
        if ($path = $this->getMp3FilePath()) {
            $data['audio'] = $path;
            $data['duration'] = $this->getIso8601Duration();
        }
        if ($this->year) {
            $data['datePublished'] = $this->year;
        }
        if ($tags = $this->generateTagsText()) {
            $data['keywords'] = $tags;
        }
        return $data;
    }

    /** @return array<string, string> */
    #[Override]
    public function getOpenGraphData(): array
    {
        $languagesManager = $this->getService(LanguagesManager::class);
        $data = [
            'title' => (string)$this->getMetaTitle(),
            'url' => $this->getCanonicalUrl(),
            'type' => 'music:song',
            'image' => '/images/logo_og.png',
            'description' => (string)$this->getMetaDescription(),
            'locale' => (string)$languagesManager->getCurrentLanguage()->iso6391,
        ];
        $mp3FilePath = $this->getMp3FilePath();
        if ($mp3FilePath !== false) {
            $data['og:audio'] = $mp3FilePath;
        }
        return $data;
    }
}
