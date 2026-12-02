<?php

use App\Users\CurrentUserService;
use ZxArt\ElementPrivileges\ElementPrivilegesService;
use ZxArt\Hardware\Dto\HardwareItemDto;
use ZxArt\Hardware\HardwareCatalogService;
use ZxArt\NgAssetsProvider;
use ZxArt\PageMetadata\PageMetadataDto;
use ZxArt\PageMetadata\PageMetadataService;
use ZxArt\Playlists\PlaylistService;
use ZxArt\Shared\StructureType;
use ZxArt\Spa\SpaRouter;
use ZxArt\Tags\TagSection;
use ZxArt\Urls\EntityUrlResolver;
use ZxArt\UserPreferences\CurrentThemeProvider;
use ZxArt\Users\Dto\UserGroupItemDto;
use ZxArt\Users\Exception\UserDataException;
use ZxArt\Users\UserDetailsService;
use ZxArt\Users\UserGroupsService;

class publicApplication extends controllerApplication implements ThemeCodeProviderInterface
{
    use DbLoggableApplication;

    protected $applicationName = 'public';
    /** @var DesignTheme */
    protected $currentTheme;
    protected $themeCode = '';
    protected $protocolRedirection = true;
    public $rendererName = 'smarty';
    /** @var ConfigManager */
    protected $configManager;

    #[Override]
    public function initialize()
    {
        $this->configManager = $this->getService(ConfigManager::class);
        $this->themeCode = $this->configManager->get('main.publicTheme');
        $this->startSession('public', $this->configManager->get('main.publicSessionLifeTime'));
        $this->createRenderer();
    }

    #[Override]
    public function execute($controller)
    {
        $this->startDbLogging();
        $this->checkBotUAs();

        $cache = $this->getService(Cache::class);
        $cache->enable();

        $designThemesManager = $this->getService(DesignThemesManager::class);
        $designThemesManager->setCurrentThemeCode($this->getThemeCode());
        $this->currentTheme = $designThemesManager->getCurrentTheme();

        $requestUri = (string)$this->getService(requestHeadersManager::class)->getUri();
        if ($this->getService(SpaRouter::class)->isSpaRequest($requestUri)) {
            $pageExists = $this->getService(PageMetadataService::class)->pathExists($requestUri)
                && $this->isPlaylistAvailable($requestUri)
                && $this->isManagedRecordAvailable($requestUri);
            if (!$pageExists) {
                $this->log404Error($requestUri);
                $this->deleteOld404();
                CmsHttpResponse::getInstance()->setStatusCode('404');
            }
            $this->renderSpa($requestUri, !$pageExists);
            $this->saveDbLog();
            return null;
        }

        if ($this->redirectLegacyEmailVerification($controller)) {
            return null;
        }

        if ($this->redirectLegacyClaimApproval($controller)) {
            return null;
        }

        $this->redirectLegacyRequest($controller, $requestUri);
        $this->handle404($requestUri);
        $this->saveDbLog();

        return null;
    }

    private function isPlaylistAvailable(string $requestUri): bool
    {
        $path = (string)parse_url($requestUri, PHP_URL_PATH);
        if (preg_match('#^/playlist/(\d+)/?$#', $path, $matches) !== 1) {
            return true;
        }

        $user = $this->getService(CurrentUserService::class)->getCurrentUser();
        return $user->userName !== 'anonymous'
            && $this->getService(PlaylistService::class)->isOwnedBy((int)$matches[1], (int)$user->id);
    }

    private function isManagedRecordAvailable(string $requestUri): bool
    {
        $path = (string)parse_url($requestUri, PHP_URL_PATH);
        if (preg_match('#^/manage/(hardware|categories|countries|cities|users|user-groups)/(\d+)/?$#', $path, $matches) !== 1) {
            return true;
        }

        $collection = $matches[1];
        $id = (int)$matches[2];
        $privilege = match ($collection) {
            'hardware' => 'editHardware',
            'categories' => 'zxProdCategory.receive',
            'countries' => 'country.receive',
            'cities' => 'city.receive',
            'users' => 'manageUsers',
            'user-groups' => 'userGroup.receive',
        };

        $structureManager = $this->getService(structureManager::class);
        $privileges = $this->getService(ElementPrivilegesService::class)
            ->getPrivileges($structureManager->getRootElementId(), [$privilege]);
        if (($privileges->privileges[$privilege] ?? false) !== true) {
            return true; // The management route handles denied access without looking up the record.
        }

        return match ($collection) {
            'hardware' => array_any(
                $this->getService(HardwareCatalogService::class)->getItems(),
                static fn(HardwareItemDto $item): bool => $item->id === $id,
            ),
            'categories' => $structureManager->getElementById($id)?->structureType === StructureType::ZxProdCategory->value,
            'countries' => $structureManager->getElementById($id)?->structureType === StructureType::Country->value,
            'cities' => $structureManager->getElementById($id)?->structureType === StructureType::City->value,
            'users' => $this->isManagedUserAvailable($id),
            'user-groups' => array_any(
                $this->getService(UserGroupsService::class)->getGroups(),
                static fn(UserGroupItemDto $group): bool => $group->id === $id,
            ),
        };
    }

    private function isManagedUserAvailable(int $id): bool
    {
        if ($id <= 0) {
            return false;
        }

        try {
            $this->getService(UserDetailsService::class)->getDetails($id);
            return true;
        } catch (UserDataException $exception) {
            if ($exception->getStatusCode() === 404) {
                return false;
            }
            throw $exception;
        }
    }

    /**
     * Verification links mailed before the SPA took over the public URLs point at
     * the registration element's `verifyEmail` action. That action is gone, so the
     * accounts they belong to could never be verified; send them to the SPA page
     * instead, which accepts the very same signature.
     */
    private function redirectLegacyEmailVerification(controller $controller): bool
    {
        if ($controller->getParameter('action') !== 'verifyEmail') {
            return false;
        }

        $email = trim((string)$controller->getParameter('email'));
        $key = trim((string)$controller->getParameter('key'));
        if ($email === '' || $key === '') {
            return false;
        }

        $controller->redirect(
            rtrim((string)$controller->baseURL, '/')
            . '/verify-email?email=' . rawurlencode($email)
            . '&key=' . rawurlencode($key),
            '301',
        );

        return true;
    }

    /**
     * Claim approval links mailed before the SPA took over the public URLs point
     * at the author's `approveClaim` action, which used to approve the claim on
     * the spot. Send them to the SPA page instead: it names both sides of the
     * claim and asks the moderator to confirm.
     */
    private function redirectLegacyClaimApproval(controller $controller): bool
    {
        if ($controller->getParameter('action') !== 'approveClaim') {
            return false;
        }

        $authorId = (int)$controller->getParameter('id');
        $userId = (int)$controller->getParameter('userId');
        if ($authorId <= 0 || $userId <= 0) {
            return false;
        }

        $controller->redirect(
            rtrim((string)$controller->baseURL, '/')
            . '/approve-claim?authorId=' . $authorId
            . '&userId=' . $userId,
            '301',
        );

        return true;
    }

    private function redirectLegacyRequest(controller $controller, string $requestUri): void
    {
        if ($controller->requestedFile) {
            return;
        }

        $structureManager = $this->getService(structureManager::class);
        $currentElement = $structureManager->getCurrentElement();
        if (!$currentElement instanceof structureElement) {
            return;
        }

        $redirectionManager = $this->getService(RedirectionManager::class);
        if ($this->protocolRedirection === true) {
            $redirectionManager->checkProtocolRedirection();
        }
        $redirectionManager->checkDomainRedirection();

        if ($controller->getParameter('action')) {
            return;
        }

        $query = parse_url($requestUri, PHP_URL_QUERY);
        $query = is_string($query) && $query !== '' ? $query : null;
        if ($this->redirectLanguageRoot($controller, $structureManager, $currentElement, $query)) {
            return;
        }

        $spaUrl = null;
        if ($currentElement instanceof tagElement) {
            $section = TagSection::tryFrom((string)$this->getService(SectionLogics::class)->getArtItemsType());
            $spaUrl = $section?->tagPath($currentElement->getId());
        }
        $spaUrl ??= $this->getService(EntityUrlResolver::class)->resolve($currentElement);
        if ($spaUrl === null) {
            return;
        }

        if ($query !== null) {
            $querySeparator = str_contains($spaUrl, '?') ? '&' : '?';
            $spaUrl .= $querySeparator . $query;
        }
        $controller->redirect($controller->baseURL . ltrim($spaUrl, '/'), '301');
    }

    private function redirectLanguageRoot(
        controller $controller,
        structureManager $structureManager,
        structureElement $currentElement,
        ?string $query,
    ): bool {
        $languagesManager = $this->getService(LanguagesManager::class);
        $currentLanguageId = (int)$languagesManager->getCurrentLanguageId();
        $currentLanguageElement = $currentLanguageId > 0
            ? $structureManager->getElementById($currentLanguageId)
            : null;
        $firstPageElement = $currentLanguageElement instanceof languageElement
            ? $currentLanguageElement->getFirstPageElement()
            : null;
        $isLanguageRoot = $currentElement->structureType === StructureType::Root->value
            || $currentElement->structureType === StructureType::Language->value;
        $isFirstPage = $firstPageElement instanceof structureElement
            && (int)$firstPageElement->id === (int)$currentElement->id;
        if (!$isLanguageRoot && !$isFirstPage) {
            return false;
        }

        $homeUrl = $controller->baseURL;
        if ($query !== null) {
            $homeUrl .= '?' . $query;
        }
        $controller->redirect($homeUrl, '301');
        return true;
    }

    private function handle404(string $requestUri): void
    {
        if ($this->checkBotWords($requestUri) !== null) {
            $this->renderer->fileNotFound();
            exit;
        }

        $redirectionManager = $this->getService(RedirectionManager::class);
        if ($redirectionManager->checkRedirectionUrl($requestUri)) {
            return;
        }

        $this->log404Error($requestUri);
        $this->deleteOld404();
        CmsHttpResponse::getInstance()->setStatusCode('404');
        $this->renderSpa($requestUri, true);
    }

    private function renderSpa(string $requestUri, bool $forceNoIndex = false): void
    {
        $ngAssetsProvider = $this->getService(NgAssetsProvider::class);
        $languagesManager = $this->getService(LanguagesManager::class);
        $currentLanguage = $languagesManager->getCurrentLanguage();
        $settingsManager = $this->getService(settingsManager::class);
        $themeColor = $settingsManager->getSetting('primary_color');
        $themeColor = $themeColor ?: $this->configManager->get('colors.primary_color');
        $metadata = $this->getService(PageMetadataService::class)->getForPath($requestUri);
        if ($forceNoIndex) {
            $metadata = new PageMetadataDto(
                $metadata->title,
                $metadata->description,
                true,
                $metadata->openGraph,
                $metadata->twitter,
                $metadata->languageLinks,
                $metadata->structuredData,
            );
        }

        $this->renderer->assign('ngScriptUrls', $ngAssetsProvider->getScriptUrls());
        $this->renderer->assign('ngStyleUrls', $ngAssetsProvider->getStyleUrls());
        $this->renderer->assign('currentThemeClass', $this->getService(CurrentThemeProvider::class)->getThemeClass());
        $this->renderer->assign('currentLanguage', $currentLanguage);
        $this->renderer->assign('themeColor', $themeColor);
        $this->renderer->assign('pageMetadata', $metadata);
        $this->renderer->assign('structuredDataJson', $this->encodeStructuredData($metadata));
        $this->renderer->assign('controller', controller::getInstance());
        $this->renderer->setCacheControl('no-cache');
        $this->renderer->template = $this->currentTheme->template('index.spa.tpl');
        $this->renderer->display();
    }

    private function encodeStructuredData(PageMetadataDto $metadata): ?string
    {
        if ($metadata->structuredData === null) {
            return null;
        }

        return json_encode(
            $metadata->structuredData,
            JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE
            | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT,
        );
    }

    private function checkBotWords(string $errorUrl): ?string
    {
        $botWordsConfig = $this->configManager->getConfig('botrequests');
        if ($botWordsConfig === null) {
            return null;
        }

        $botWords = (array)$botWordsConfig->getData();
        foreach ($botWords as $botWord => $value) {
            if (is_string($botWord) && stripos($errorUrl, $botWord) !== false) {
                return $botWord;
            }
        }

        return null;
    }

    private function log404Error(string $errorUrl): void
    {
        $referer = (string)($this->getService(requestHeadersManager::class)->getReferer() ?: '');
        $database = $this->getService('db');
        $row = $database->table('404_log')->where('errorUrl', '=', $errorUrl)->take(1)->get();
        $record = array_shift($row);
        if ($record) {
            $database->table('404_log')->whereId($record['id'])->increment('count', 1, [
                'date' => time(),
                'httpReferer' => $referer,
            ]);
            return;
        }

        $database->table('404_log')->insert([
            'errorUrl' => $errorUrl,
            'count' => 1,
            'httpReferer' => $referer,
            'date' => time(),
        ]);
    }

    private function deleteOld404(): void
    {
        $this->getService('db')->table('404_log')
            ->where('date', '<', time() - 3600 * 24 * 7)
            ->where('redirectionId', '=', 0)
            ->delete();
    }

    #[Override]
    public function getUrlName()
    {
        return '';
    }

    #[Override]
    public function getThemeCode()
    {
        return $this->themeCode;
    }

    public function getCurrentTheme(): DesignTheme
    {
        return $this->currentTheme;
    }

    public function checkBotUAs(): void
    {
        $bots = ['IZaBEE', 'DotBot', 'SemrushBot', 'AhrefsBot', 'BLEXBot', 'ubermetrics', 'Cliqzbot'];
        $userAgent = $_SERVER['HTTP_USER_AGENT'] ?? '';
        if ($userAgent === '') {
            return;
        }

        foreach ($bots as $bot) {
            if (stripos($userAgent, $bot) !== false) {
                exit;
            }
        }
    }
}
