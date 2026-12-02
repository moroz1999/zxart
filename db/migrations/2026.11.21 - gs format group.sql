-- MOD tunes are General Sound modules: they move to the GS sound group.
UPDATE `engine_module_zxmusic`
SET `formatGroup` = 'gs'
WHERE `type` = 'MOD';
