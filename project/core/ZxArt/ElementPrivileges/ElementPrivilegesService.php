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
     */
    public function getPrivileges(
        int $elementId,
        array $requestedPrivileges,
        ?StructureType $expectedType = null,
    ): ElementPrivilegesDto
    {
        $element = $this->structureManager->getElementById($elementId);
        if (!$element instanceof structureElement || ($expectedType !== null && $element->structureType !== $expectedType->value)) {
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
