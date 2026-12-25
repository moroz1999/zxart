-- Comments whose corrections are made --------------------------------------------
ALTER TABLE `engine_module_comment`
    ADD COLUMN IF NOT EXISTS `handled` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_translated`;

-- Who sees and sets the mark. privilegesManager reads $user->privileges from the
-- session, so a member sees it after their next login.
INSERT INTO `engine_privilege_relations` (`privilegeId`, `elementId`, `type`, `userId`, `module`, `action`)
SELECT 0, `root`.`id`, 1, `grp`.`id`, 'comment', 'markHandled'
FROM `engine_structure_elements` `root`
         JOIN `engine_module_user_group` `grp`
              ON `grp`.`groupName` IN ('developers', 'Catalogues managers', 'AI assistant users')
WHERE `root`.`marker` = 'public_root'
  AND NOT EXISTS (SELECT 1
                  FROM (SELECT * FROM `engine_privilege_relations`) `existing`
                  WHERE `existing`.`userId` = `grp`.`id`
                    AND `existing`.`elementId` = `root`.`id`
                    AND `existing`.`module` = 'comment'
                    AND `existing`.`action` = 'markHandled');

-- The `seq` up to which a run of the assistant has read its conversation ----------
ALTER TABLE `engine_ai_run`
    ADD COLUMN IF NOT EXISTS `readSeq` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `stopRequested`;
