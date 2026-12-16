-- The role "unknown" says nothing is known about what an author did, so it is
-- dropped wherever a known role is stored beside it.
UPDATE `engine_authorship`
SET `roles` = JSON_REMOVE(`roles`, JSON_UNQUOTE(JSON_SEARCH(`roles`, 'one', 'unknown')))
WHERE JSON_VALID(`roles`)
  AND JSON_LENGTH(`roles`) > 1
  AND JSON_SEARCH(`roles`, 'one', 'unknown') IS NOT NULL;
