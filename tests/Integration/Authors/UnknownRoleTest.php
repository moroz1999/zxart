<?php

declare(strict_types=1);

namespace ZxArt\Tests\Integration\Authors;

use controller;
use Illuminate\Database\Connection;
use PHPUnit\Framework\TestCase;
use ZxArt\Authors\Dbal\AuthorshipDbal;
use ZxArt\Shared\EntityType;

/**
 * The role "unknown" stands for nothing being known about what an author did:
 * it is stored only while it is the sole role, whichever way the credit is
 * written. The records are written by the test, each test is rolled back.
 */
final class UnknownRoleTest extends TestCase
{
    private const int ELEMENT_ID = 990_000_201;
    private const int AUTHOR_ID = 990_000_202;

    private Connection $db;
    private AuthorshipDbal $dbal;

    #[\Override]
    protected function setUp(): void
    {
        $container = controller::getInstance()->getContainer();
        $this->db = $container->get(Connection::class);
        $this->dbal = $container->get(AuthorshipDbal::class);
        $this->db->beginTransaction();
    }

    #[\Override]
    protected function tearDown(): void
    {
        $this->db->rollBack();
    }

    public function testASavedCreditWithAKnownRoleLosesUnknown(): void
    {
        $this->dbal->setAuthorship(self::ELEMENT_ID, self::AUTHOR_ID, EntityType::Prod, ['unknown', 'code'], null, null);

        self::assertSame(['code'], $this->storedRoles());
    }

    public function testACreditSavedByALegacyFormWithAKnownRoleLosesUnknown(): void
    {
        $this->dbal->saveAuthorship(self::ELEMENT_ID, self::AUTHOR_ID, EntityType::Prod, ['unknown', 'code']);

        self::assertSame(['code'], $this->storedRoles());
    }

    public function testAnImportedKnownRoleReplacesTheStoredUnknown(): void
    {
        $this->dbal->setAuthorship(self::ELEMENT_ID, self::AUTHOR_ID, EntityType::Prod, ['unknown'], null, null);

        $this->dbal->addAuthorship(self::ELEMENT_ID, self::AUTHOR_ID, EntityType::Prod, ['music']);

        self::assertSame(['music'], $this->storedRoles());
    }

    public function testAnImportedUnknownAddsNothingToAStoredKnownRole(): void
    {
        $this->dbal->setAuthorship(self::ELEMENT_ID, self::AUTHOR_ID, EntityType::Prod, ['music'], null, null);

        $this->dbal->addAuthorship(self::ELEMENT_ID, self::AUTHOR_ID, EntityType::Prod, ['unknown']);

        self::assertSame(['music'], $this->storedRoles());
    }

    public function testUnknownStaysWhileItIsTheOnlyRole(): void
    {
        $this->dbal->setAuthorship(self::ELEMENT_ID, self::AUTHOR_ID, EntityType::Prod, ['unknown'], null, null);

        self::assertSame(['unknown'], $this->storedRoles());
    }

    /**
     * @return list<string>
     */
    private function storedRoles(): array
    {
        $records = $this->dbal->findByElement(self::ELEMENT_ID, EntityType::Prod);
        self::assertCount(1, $records);

        return $records[0]->roles;
    }
}
