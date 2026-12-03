<?php

declare(strict_types=1);

namespace ZxArt\Controllers;

use CmsHttpResponse;
use controller;
use Monolog\Logger;
use Override;
use Symfony\Component\ObjectMapper\ObjectMapper;
use Throwable;
use ZxArt\Prods\Exception\ProdDetailsException;
use ZxArt\Prods\ProdRelatedProdsService;
use ZxArt\Prods\Rest\ProdSummariesRestDto;

class ProdCompilationItems extends LoggedControllerApplication
{
    public $rendererName = 'json';

    public function __construct(
        controller $controller,
        Logger $logger,
        private readonly ProdRelatedProdsService $prodRelatedProdsService,
        private readonly ObjectMapper $objectMapper,
    ) {
        parent::__construct($controller, $logger);
    }

    #[Override]
    public function initialize(): void
    {
        $this->startSession('public');
        $this->createRenderer();
    }

    #[Override]
    public function execute($controller): void
    {
        try {
            $elementId = $this->getElementId();
            $dto = $this->prodRelatedProdsService->getCompilationItems($elementId);
            $this->renderer->assign('body', $this->objectMapper->map($dto, ProdSummariesRestDto::class));
        } catch (ProdDetailsException $e) {
            $statusCode = $e->getStatusCode();
            $this->logThrowable('ProdCompilationItems::execute', $e, $statusCode);
            $this->assignError($e->getMessage(), $statusCode);
        } catch (Throwable $e) {
            $this->logThrowable('ProdCompilationItems::execute', $e);
            $this->assignError('Internal server error');
        }

        $this->renderer->display();
    }

    private function getElementId(): int
    {
        $elementId = (int)($this->getParameter('id') ?? 0);
        if ($elementId <= 0) {
            throw new ProdDetailsException('Missing required parameter: id', 400);
        }

        return $elementId;
    }

    private function assignError(string $message, int $statusCode = 500): void
    {
        CmsHttpResponse::getInstance()->setStatusCode((string)$statusCode);
        $this->renderer->assign('body', ['errorMessage' => $message]);
    }
}
