<?php

declare(strict_types=1);

namespace ZxArt\Tests\Integration\Entities;

require_once __DIR__ . '/EntityWriteTestCase.php';

use App\Paths\PathsManager;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use ZxArt\Forms\FormCreateType;
use ZxArt\Prods\Dto\ProdFieldsDto;
use ZxArt\Prods\UseCases\CreateProdCommand;
use ZxArt\Prods\UseCases\CreateProdHandler;

/**
 * Music and graphics uploaded from a production's page belong to it.
 */
#[RunTestsInSeparateProcesses]
final class ProdWorksUploadTest extends EntityWriteTestCase
{
    private string $stagedPath = '';

    #[\Override]
    protected function tearDown(): void
    {
        // the rollback takes the rows back, not the stored files
        $uploads = $this->container->get(PathsManager::class)->getPath('uploads');
        $paths = array_map(static fn(int $id): string => $uploads . $id, $this->newElementIds());
        foreach ([...$paths, $this->stagedPath] as $path) {
            if (is_file($path)) {
                unlink($path);
            }
        }
        parent::tearDown();
    }

    /**
     * @return iterable<string, array{FormCreateType, string, string, array<string, string>, string}>
     */
    public static function uploads(): iterable
    {
        yield 'music' => [FormCreateType::MusicBatch, 'music', 'goldmaster.daw', ['formatGroup' => 'aynext'], 'module_zxmusic'];
        yield 'graphics' => [FormCreateType::PictureBatch, 'image', 'goldmaster.scr', ['type' => 'standard'], 'module_zxpicture'];
    }

    /**
     * @param array<string, string> $fields
     */
    #[DataProvider('uploads')]
    public function testAWorkUploadedFromAProductionBelongsToIt(FormCreateType $form, string $fileField, string $fileName, array $fields, string $table): void
    {
        $this->signIn([self::PUBLIC_VISITORS, self::REGISTERED_USERS]);
        $prodId = $this->container->get(CreateProdHandler::class)->handle(new CreateProdCommand(new ProdFieldsDto(title: 'Goldmaster Demo')))->id;
        $before = $this->newElementIds();

        $this->submitAddForm($form, $fields + ['prod' => (string)$prodId, $fileField => [$this->stage($fileName)]], $prodId);

        $works = array_values(array_diff($this->newElementIds(), $before));
        self::assertCount(1, $works);
        self::assertSame($prodId, (int)$this->storedRow($table, $works[0], ['prod'])['prod']);
        self::assertSame($works, $this->linkedChildren($prodId, 'gameLink'));
    }

    /**
     * @return array{tmp_name: string, name: string}
     */
    private function stage(string $fileName): array
    {
        $paths = $this->container->get(PathsManager::class);
        $cachePath = $paths->getPath('uploadsCache');
        $paths->ensureDirectory($cachePath);
        $this->stagedPath = (string)tempnam($cachePath, 'upload');
        file_put_contents($this->stagedPath, str_repeat("\0", 6912));

        return ['tmp_name' => $this->stagedPath, 'name' => $fileName];
    }
}
