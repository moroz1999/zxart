<?php

declare(strict_types=1);

namespace ZxArt\Controllers;

use CmsHttpResponse;
use controller;
use Monolog\Logger;
use Throwable;
use ZxArt\ElementPrivileges\ElementPrivilegesService;
use ZxArt\Shared\StructureType;
use ZxArt\Tags\Exception\TagsException;

class ElementPrivileges extends LoggedControllerApplication
{
    public $rendererName = 'json';

    public function __construct(
        controller $controller,
        Logger $logger,
        private readonly ElementPrivilegesService $elementPrivilegesService,
    ) {
        parent::__construct($controller, $logger);
    }

    public function initialize(): void
    {
        $this->startSession('public');
        $this->createRenderer();
    }

    public function execute($controller): void
    {
        try {
            $elementId = (int)($this->getParameter('id') ?? 0);
            if ($elementId <= 0) {
                throw new TagsException('Missing required parameter: id', 400);
            }

            $privilegesParameter = (string)($this->getParameter('privileges') ?? '');
            if ($privilegesParameter === '') {
                throw new TagsException('Missing required parameter: privileges', 400);
            }

            $requestedPrivileges = explode(',', $privilegesParameter);
            $typeParameter = (string)($this->getParameter('type') ?: '');
            $expectedType = StructureType::tryFrom($typeParameter);
            if ($typeParameter !== '' && $expectedType === null) {
                throw new TagsException('Invalid element type', 400);
            }
            $dto = $this->elementPrivilegesService->getPrivileges($elementId, $requestedPrivileges, $expectedType);
            $this->renderer->assign('body', $dto->privileges);
        } catch (TagsException $e) {
            $statusCode = $e->getStatusCode();
            $this->logThrowable('ElementPrivileges::execute', $e, $statusCode);
            $this->assignError($e->getMessage(), $statusCode);
        } catch (Throwable $e) {
            $this->logThrowable('ElementPrivileges::execute', $e);
            $this->assignError('Internal server error');
        }

        $this->renderer->display();
    }

    private function assignError(string $message, int $statusCode = 500): void
    {
        CmsHttpResponse::getInstance()->setStatusCode((string)$statusCode);
        $this->renderer->assign('body', ['errorMessage' => $message]);
    }
}
