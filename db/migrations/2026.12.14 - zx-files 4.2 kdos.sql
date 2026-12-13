-- zx-files 4.2 reads K-DOS, the file system of the Kempston Disc, off a DSK image: the
-- `.kdi` disks x128 writes, and the same disks published as `.dsk`. The parsed file
-- structure can then hold them as containers instead of opaque files.

ALTER TABLE `engine_files_registry`
    CHANGE `type` `type`
        ENUM ('folder','trd','tap','scl','file','zip','7z','rar','tar','tzx','nex','snx','dsk','fdi','udi','opd','mgt','img','d80','kdi')
        CHARACTER SET utf8mb3 COLLATE utf8mb3_estonian_ci NOT NULL;

-- Releases holding a K-DOS disk keep the flat structure, and the empty format list, they
-- were parsed into. Their registry rows are dropped and `parsed` cleared, so the
-- `parseReleases` crontab job builds the structure and the formats again.
CREATE TEMPORARY TABLE `tmp_zxfiles_kdos_containers` (`id` MEDIUMINT UNSIGNED NOT NULL PRIMARY KEY);

INSERT IGNORE INTO `tmp_zxfiles_kdos_containers` (`id`)
SELECT `id`
FROM `engine_module_zxrelease`
WHERE LOWER(SUBSTRING_INDEX(`fileName`, '.', -1)) = 'kdi';

INSERT IGNORE INTO `tmp_zxfiles_kdos_containers` (`id`)
SELECT DISTINCT f.`elementId`
FROM `engine_files_registry` f
         JOIN `engine_module_zxrelease` r ON r.`id` = f.`elementId`
WHERE f.`type` = 'file'
  AND LOWER(SUBSTRING_INDEX(f.`fileName`, '.', -1)) = 'kdi';

-- A K-DOS disk named .dsk is told apart only by its contents; the releases that state a
-- Kempston Disc are the ones that can hold one.
INSERT IGNORE INTO `tmp_zxfiles_kdos_containers` (`id`)
SELECT DISTINCT h.`elementId`
FROM `engine_module_zxrelease_hw_required` h
         JOIN `engine_hardware` hw ON hw.`id` = h.`hardwareId`
WHERE hw.`code` IN ('kdi', 'kdi128');

DELETE f
FROM `engine_files_registry` f
         JOIN `tmp_zxfiles_kdos_containers` t ON t.`id` = f.`elementId`;

UPDATE `engine_module_zxrelease` r
    JOIN `tmp_zxfiles_kdos_containers` t ON t.`id` = r.`id`
SET r.`parsed` = 0;

DROP TEMPORARY TABLE `tmp_zxfiles_kdos_containers`;
