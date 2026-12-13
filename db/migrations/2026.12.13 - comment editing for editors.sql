-- Editing and retranslating someone's comment in the SPA --------------------
-- The `developers` and `Catalogues managers` groups already edit comments in
-- the admin panel, whose grants sit on the admin root. A public request
-- compiles privileges under the **public root**, so this grants them there the
-- action the SPA checks for editing someone's comment: `comment.publicForm`.
-- The same right lets them translate a comment again.
--
-- privilegesManager reads $user->privileges from the session, so a member sees
-- the buttons after their next login.
INSERT INTO `engine_privilege_relations` (`privilegeId`, `elementId`, `type`, `userId`, `module`, `action`)
SELECT 0, `root`.`id`, 1, `grp`.`id`, 'comment', 'publicForm'
FROM `engine_structure_elements` `root`
         JOIN `engine_module_user_group` `grp` ON `grp`.`groupName` IN ('developers', 'Catalogues managers')
WHERE `root`.`marker` = 'public_root'
  AND NOT EXISTS (SELECT 1
                  FROM (SELECT * FROM `engine_privilege_relations`) `existing`
                  WHERE `existing`.`userId` = `grp`.`id`
                    AND `existing`.`elementId` = `root`.`id`
                    AND `existing`.`module` = 'comment'
                    AND `existing`.`action` = 'publicForm');
