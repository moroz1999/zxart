<?php

declare(strict_types=1);

namespace ZxArt\ElementPrivileges;

use privilegesManager;
use structureElement;
use structureManager;
use ZxArt\Shared\StructureType;
use ZxArt\ElementPrivileges\Dto\ElementPrivilegesDto;
use ZxArt\Tags\Exception\TagsException;

readonly class ElementPrivilegesService
{
    public function __construct(
        private structureManager $structureManager,
        private privilegesManager $privilegesManager,
    ) {
    }

    /**
     * @param string[] $requestedPrivileges
     * @param string[] $expectedTypes structure types the element may have; empty accepts any type
     */
    public function getPrivileges(
        int $elementId,
        array $requestedPrivileges,
        array $expectedTypes = [],
    ): ElementPrivilegesDto
    {
        foreach ($expectedTypes as $expectedType) {
            if (StructureType::tryFrom($expectedType) === null) {
                throw new TagsException('Invalid element type', 400);
            }
        }

        $element = $this->structureManager->getElementById($elementId);
        if (
            !$element instanceof structureElement
            || ($expectedTypes !== [] && !in_array($element->structureType, $expectedTypes, true))
        ) {
            throw new TagsException('Element not found', 404);
        }

        $normalizedPrivileges = [];
        foreach ($requestedPrivileges as $privilegeName) {
            $normalizedPrivilegeName = trim($privilegeName);
            if ($normalizedPrivilegeName === '') {
                continue;
            }

            if (str_contains($normalizedPrivilegeName, '.')) {
                [$childType, $childAction] = explode('.', $normalizedPrivilegeName, 2);
                $normalizedPrivileges[$normalizedPrivilegeName] = $this->privilegesManager->checkPrivilegesForAction(
                    $elementId,
                    $childAction,
                    $childType,
                ) === true;
            } else {
                $normalizedPrivileges[$normalizedPrivilegeName] = $this->privilegesManager->checkPrivilegesForAction(
                    $elementId,
                    $normalizedPrivilegeName,
                    (string)$element->structureType,
                ) === true;
            }
        }

        return new ElementPrivilegesDto(
            elementId: $elementId,
            privileges: $normalizedPrivileges,
        );
    }
}
