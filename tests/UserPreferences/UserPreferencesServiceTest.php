<?php

declare(strict_types=1);

namespace ZxArt\Tests\UserPreferences;

use App\Users\CurrentUserService;
use App\Users\CurrentUser;
use PHPUnit\Framework\Attributes\AllowMockObjectsWithoutExpectations;
use PHPUnit\Framework\TestCase;
use ZxArt\UserPreferences\DefaultUserPreferencesProvider;
use ZxArt\UserPreferences\Domain\Exception\InvalidPreferenceCodeException;
use ZxArt\UserPreferences\Domain\Exception\InvalidPreferenceValueException;
use ZxArt\UserPreferences\Domain\Exception\PreferenceNotConfiguredException;
use ZxArt\UserPreferences\Domain\Preference;
use ZxArt\UserPreferences\Domain\PreferenceCode;
use ZxArt\UserPreferences\Domain\UserPreferenceValue;
use ZxArt\UserPreferences\Dto\PreferenceDto;
use ZxArt\UserPreferences\PreferenceValidator;
use ZxArt\UserPreferences\Dbal\PreferencesDbal;
use ZxArt\UserPreferences\Dbal\UserPreferenceValuesDbal;
use ZxArt\UserPreferences\UserPreferencesService;

#[AllowMockObjectsWithoutExpectations]
class UserPreferencesServiceTest extends TestCase
{
    private function getDefaultPreferencesCount(): int
    {
        return count((new DefaultUserPreferencesProvider())->getDefaults());
    }

    private function createCurrentUserServiceMock(CurrentUser $user): CurrentUserService
    {
        $currentUserService = $this->createMock(CurrentUserService::class);
        $currentUserService->method('getCurrentUser')->willReturn($user);

        return $currentUserService;
    }

    private function createUserMock(bool $isAuthorized = false, ?int $userId = null): CurrentUser
    {
        $user = $this->getMockBuilder(CurrentUser::class)
            ->disableOriginalConstructor()
            ->onlyMethods(['isAuthorized', '__destruct', 'writeStorage'])
            ->getMock();

        $user->method('isAuthorized')->willReturn($isAuthorized);
        $user->storage = [];

        if ($userId !== null) {
            $user->id = $userId;
        }

        return $user;
    }

    public function testGetAllPreferencesReturnsDefaultsForAnonymousUser(): void
    {
        $user = $this->createUserMock(false);

        $preferencesRepo = $this->createMock(PreferencesDbal::class);
        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $preferences = $service->getAllPreferences();

        $this->assertCount($this->getDefaultPreferencesCount(), $preferences);
        $this->assertInstanceOf(PreferenceDto::class, $preferences[0]);
        $this->assertNull($this->findPreferenceByCode($preferences, PreferenceCode::THEME->value));
        $this->assertSame(
            'eng',
            $this->findPreferenceByCode($preferences, PreferenceCode::LANGUAGE->value)?->value,
        );
    }

    public function testGetAllPreferencesReturnsMergedPreferencesForLoggedInUser(): void
    {
        $user = $this->createUserMock(true, 5);

        $preferencesRepo = $this->createMock(PreferencesDbal::class);
        $preferencesRepo->method('findAll')->willReturn([
            new Preference(1, PreferenceCode::THEME, 'string'),
        ]);

        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);
        $valuesRepo->method('findByUserId')->with(5)->willReturn([
            new UserPreferenceValue(5, 1, 'dark'),
        ]);

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $preferences = $service->getAllPreferences();

        // The theme has no default: it is listed only once the user has chosen one.
        $this->assertCount($this->getDefaultPreferencesCount() + 1, $preferences);
        $themePreference = $this->findPreferenceByCode($preferences, 'theme');
        $this->assertNotNull($themePreference);
        $this->assertSame('dark', $themePreference->value);
    }

    public function testGetAllPreferencesOmitsThemeWhenUserHasNoValue(): void
    {
        $user = $this->createUserMock(true, 5);

        $preferencesRepo = $this->createMock(PreferencesDbal::class);
        $preferencesRepo->method('findAll')->willReturn([
            new Preference(1, PreferenceCode::THEME, 'string'),
        ]);

        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);
        $valuesRepo->method('findByUserId')->with(5)->willReturn([]);

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $preferences = $service->getAllPreferences();

        $this->assertCount($this->getDefaultPreferencesCount(), $preferences);
        $this->assertNull($this->findPreferenceByCode($preferences, PreferenceCode::THEME->value));
    }

    public function testSetPreferenceThrowsExceptionForInvalidCode(): void
    {
        $user = $this->createUserMock();
        $preferencesRepo = $this->createMock(PreferencesDbal::class);
        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $this->expectException(InvalidPreferenceCodeException::class);
        $service->setPreference('invalid_code', 'value');
    }

    public function testSetPreferenceThrowsExceptionForInvalidValue(): void
    {
        $user = $this->createUserMock();
        $preferencesRepo = $this->createMock(PreferencesDbal::class);
        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $this->expectException(InvalidPreferenceValueException::class);
        $service->setPreference('theme', 'invalid_value');
    }

    public function testSetPreferenceSavesValueForLoggedInUser(): void
    {
        $user = $this->createUserMock(true, 5);

        $preferencesRepo = $this->createMock(PreferencesDbal::class);
        $preferencesRepo->method('findByCode')
            ->with(PreferenceCode::THEME)
            ->willReturn(new Preference(1, PreferenceCode::THEME, 'string'));
        $preferencesRepo->method('findAll')->willReturn([
            new Preference(1, PreferenceCode::THEME, 'string'),
        ]);

        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);
        $valuesRepo->expects($this->once())
            ->method('upsert')
            ->with(5, 1, 'dark');
        $valuesRepo->method('findByUserId')->willReturn([
            new UserPreferenceValue(5, 1, 'dark'),
        ]);

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $preferences = $service->setPreference('theme', 'dark');

        // The theme has no default: it is listed only once the user has chosen one.
        $this->assertCount($this->getDefaultPreferencesCount() + 1, $preferences);
        $themePreference = $this->findPreferenceByCode($preferences, 'theme');
        $this->assertNotNull($themePreference);
        $this->assertSame('dark', $themePreference->value);
    }

    public function testSetPreferenceDoesNotSaveForAnonymousUser(): void
    {
        $user = $this->createUserMock(false);

        $preferencesRepo = $this->createMock(PreferencesDbal::class);

        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);
        $valuesRepo->expects($this->never())->method('upsert');

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $preferences = $service->setPreference('theme', 'dark');

        $this->assertCount($this->getDefaultPreferencesCount(), $preferences);
        $this->assertNull($this->findPreferenceByCode($preferences, PreferenceCode::THEME->value));
    }

    public function testSetPreferenceThrowsWhenPreferenceIsNotConfigured(): void
    {
        $user = $this->createUserMock(true, 5);
        $preferencesRepo = $this->createMock(PreferencesDbal::class);
        $preferencesRepo->method('findByCode')->with(PreferenceCode::THEME)->willReturn(null);

        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);
        $valuesRepo->expects($this->never())->method('upsert');

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $this->expectException(PreferenceNotConfiguredException::class);
        $service->setPreference('theme', 'dark');
    }

    public function testSetPreferencesSavesValidatedBatchAtomically(): void
    {
        $user = $this->createUserMock(true, 5);
        $themePreference = new Preference(1, PreferenceCode::THEME, 'string');
        $borderPreference = new Preference(2, PreferenceCode::PICTURE_BORDER, 'boolean');

        $preferencesRepo = $this->createMock(PreferencesDbal::class);
        $preferencesRepo->method('findByCode')->willReturnMap([
            [PreferenceCode::THEME, $themePreference],
            [PreferenceCode::PICTURE_BORDER, $borderPreference],
        ]);
        $preferencesRepo->method('findAll')->willReturn([$themePreference, $borderPreference]);

        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);
        $valuesRepo->expects($this->once())
            ->method('upsertMany')
            ->with(5, [1 => 'dark', 2 => '0']);
        $valuesRepo->method('findByUserId')->with(5)->willReturn([
            new UserPreferenceValue(5, 1, 'dark'),
            new UserPreferenceValue(5, 2, '0'),
        ]);

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $preferences = $service->setPreferences([
            new PreferenceDto('theme', 'dark'),
            new PreferenceDto('picture_border', '0'),
        ]);

        $this->assertSame('dark', $this->findPreferenceByCode($preferences, 'theme')?->value);
        $this->assertSame('0', $this->findPreferenceByCode($preferences, 'picture_border')?->value);
    }

    public function testSetPreferencesDeletesThemeForAutomaticMode(): void
    {
        $user = $this->createUserMock(true, 5);
        $themePreference = new Preference(1, PreferenceCode::THEME, 'string');

        $preferencesRepo = $this->createMock(PreferencesDbal::class);
        $preferencesRepo->method('findByCode')
            ->with(PreferenceCode::THEME)
            ->willReturn($themePreference);
        $preferencesRepo->method('findAll')->willReturn([$themePreference]);

        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);
        $valuesRepo->expects($this->once())
            ->method('upsertMany')
            ->with(5, [1 => null]);
        $valuesRepo->method('findByUserId')->with(5)->willReturn([]);

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $preferences = $service->setPreferences([
            new PreferenceDto('theme', null),
        ]);

        $this->assertNull($this->findPreferenceByCode($preferences, PreferenceCode::THEME->value));
    }

    public function testSetPreferencesDoesNotWritePartialBatchWhenPreferenceIsNotConfigured(): void
    {
        $user = $this->createUserMock(true, 5);
        $preferencesRepo = $this->createMock(PreferencesDbal::class);
        $preferencesRepo->method('findByCode')->willReturnMap([
            [PreferenceCode::THEME, new Preference(1, PreferenceCode::THEME, 'string')],
            [PreferenceCode::PICTURE_BORDER, null],
        ]);

        $valuesRepo = $this->createMock(UserPreferenceValuesDbal::class);
        $valuesRepo->expects($this->never())->method('upsertMany');

        $service = new UserPreferencesService(
            $this->createCurrentUserServiceMock($user),
            $preferencesRepo,
            $valuesRepo,
            new DefaultUserPreferencesProvider(),
            new PreferenceValidator(),
        );

        $this->expectException(PreferenceNotConfiguredException::class);
        $service->setPreferences([
            new PreferenceDto('theme', 'dark'),
            new PreferenceDto('picture_border', '0'),
        ]);
    }

    public function testValidateHomepageOrderAcceptsValidModuleIds(): void
    {
        $validator = new PreferenceValidator();
        $result = $validator->validateValue(PreferenceCode::HOMEPAGE_ORDER, 'newProds,newPictures,newTunes');
        $this->assertSame('newProds,newPictures,newTunes', $result);
    }

    public function testValidateHomepageOrderAcceptsEmptyString(): void
    {
        $validator = new PreferenceValidator();
        $result = $validator->validateValue(PreferenceCode::HOMEPAGE_ORDER, '');
        $this->assertSame('', $result);
    }

    public function testValidateHomepageOrderRejectsInvalidModuleId(): void
    {
        $validator = new PreferenceValidator();
        $this->expectException(InvalidPreferenceValueException::class);
        $validator->validateValue(PreferenceCode::HOMEPAGE_ORDER, 'newProds,invalidModule');
    }

    public function testValidateHomepageDisabledAcceptsValidModuleIds(): void
    {
        $validator = new PreferenceValidator();
        $result = $validator->validateValue(PreferenceCode::HOMEPAGE_DISABLED, 'supportProds,unvotedTunes');
        $this->assertSame('supportProds,unvotedTunes', $result);
    }

    public function testValidateLimitAcceptsValidInteger(): void
    {
        $validator = new PreferenceValidator();
        $result = $validator->validateValue(PreferenceCode::HOMEPAGE_NEW_PRODS_LIMIT, '15');
        $this->assertSame('15', $result);
    }

    public function testValidateLimitRejectsZero(): void
    {
        $validator = new PreferenceValidator();
        $this->expectException(InvalidPreferenceValueException::class);
        $validator->validateValue(PreferenceCode::HOMEPAGE_NEW_PRODS_LIMIT, '0');
    }

    public function testValidateLimitRejectsAboveMax(): void
    {
        $validator = new PreferenceValidator();
        $this->expectException(InvalidPreferenceValueException::class);
        $validator->validateValue(PreferenceCode::HOMEPAGE_NEW_PRODS_LIMIT, '51');
    }

    public function testValidateLimitRejectsNonNumeric(): void
    {
        $validator = new PreferenceValidator();
        $this->expectException(InvalidPreferenceValueException::class);
        $validator->validateValue(PreferenceCode::HOMEPAGE_NEW_PRODS_LIMIT, 'abc');
    }

    public function testValidateMinRatingAcceptsValidFloat(): void
    {
        $validator = new PreferenceValidator();
        $result = $validator->validateValue(PreferenceCode::HOMEPAGE_NEW_PRODS_MIN_RATING, '3.5');
        $this->assertSame('3.5', $result);
    }

    public function testValidateMinRatingAcceptsZero(): void
    {
        $validator = new PreferenceValidator();
        $result = $validator->validateValue(PreferenceCode::HOMEPAGE_NEW_PRODS_MIN_RATING, '0');
        $this->assertSame('0', $result);
    }

    public function testValidateMinRatingAcceptsFive(): void
    {
        $validator = new PreferenceValidator();
        $result = $validator->validateValue(PreferenceCode::HOMEPAGE_NEW_PRODS_MIN_RATING, '5');
        $this->assertSame('5', $result);
    }

    public function testValidateMinRatingRejectsAboveFive(): void
    {
        $validator = new PreferenceValidator();
        $this->expectException(InvalidPreferenceValueException::class);
        $validator->validateValue(PreferenceCode::HOMEPAGE_NEW_PRODS_MIN_RATING, '5.1');
    }

    public function testValidateMinRatingRejectsNegative(): void
    {
        $validator = new PreferenceValidator();
        $this->expectException(InvalidPreferenceValueException::class);
        $validator->validateValue(PreferenceCode::HOMEPAGE_NEW_PRODS_MIN_RATING, '-1');
    }

    /**
     * @param PreferenceDto[] $preferences
     */
    private function findPreferenceByCode(array $preferences, string $code): ?PreferenceDto
    {
        foreach ($preferences as $preference) {
            if ($preference->code === $code) {
                return $preference;
            }
        }
        return null;
    }
}
