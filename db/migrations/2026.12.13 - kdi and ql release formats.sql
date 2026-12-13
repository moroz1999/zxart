-- Release formats missing from the enum, which stored them as an empty string
-- and left the release with no format: `kdi`, a Kempston Disc (K-DOS) disk,
-- and the Sinclair QL's `mdv` (a microdrive cartridge) and `win` (a hard
-- disk). A release with no format is not offered to play.
--
-- The labels live on the front end, in ng-zxart's i18n files.
ALTER TABLE `engine_module_zxrelease_format`
    MODIFY `value` ENUM(
        'bin','d80','dck','dsk','fdi','mdr','mgt','rom','scl','sna','spg','szx','tap','td0',
        'trd','tzx','udi','z80','nex','snx','p','slt','opd','mbd','img','o','tar','z81','d40',
        'mld','$b','$c','sad','cpm','dot','bas','kdi','mdv','win'
    ) NOT NULL;

-- Releases parsed before this carry none of them: re-derive them from the
-- structure already stored, with `/fix/job:release-formats/` (`dry:1` first).
