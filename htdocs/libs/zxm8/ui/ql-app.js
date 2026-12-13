// ql-app.js — the Sinclair QL page (ql.html) and player: the machine
// (core/ql/), its screen, the keyboard, the sound, and the media a release
// comes on, run 50 frames a second.
//
// A medium is started the way a user starts it: reset, F1 at the start
// screen (core/ql/ql.js), then mdv1_boot runs by itself, or what to start is
// typed in (LRUN flp1_boot, LRUN mdv1_game_bas, EXEC_W mdv1_game; see
// core/ql/ql-media.js). While a microdrive turns the machine runs fast: a
// cartridge is read at the tape's speed, and a program takes a minute or two.

import { QL, FB_W, FB_H } from '../core/ql/ql.js';
import { mdvDirectory, diskDirectory, launchCommand, winOfFiles, hasQdosHeader, mediumNeeds } from '../core/ql/ql-media.js';
import { orderDisks, diskLabel } from '../core/disk-set.js';
import { ZipLoader } from '../core/loaders/zip.js';

// The ROMs, in roms/ (not in the repository: see roms/readme.txt)
export const QL_ROMS = {
    js: { file: 'ql-js.rom', name: 'JS' },
    jsu: { file: 'ql-jsu.rom', name: 'JSU (US)' },
    minerva: { file: 'ql-minerva.rom', name: 'Minerva 1.98' },
};
export const QL_TK2 = 'ql-tk2.rom';
export const QL_QSOUND = 'ql-qsound.rom';
export const QL_MICE = { off: 'none', qimsi: 'QIMSI', pe: 'Pointer Env.' };
export const QL_RAMS = [128, 640, 896];

const MEDIA = /\.(mdv|img|win)$/i;
export const isQlMediaName = (n) => MEDIA.test(String(n || '').split(/[?#]/)[0]);

const store = {
    get(k, d) { try { const v = localStorage.getItem('zxm8-ql-' + k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('zxm8-ql-' + k, String(v)); } catch (e) { /* not kept */ } },
};

// o: { canvas, status, romBase, config: {rom, ram, tk2, mouse, qsound, fast}
//      (else as kept), keep: false not to keep the settings, fitMedium: true to
//      set RAM, QSound and the mouse from what the medium's programs ask
//      (ql-media.js mediumNeeds; the player's way), reset, pause, sound, labels,
//      files: {mdv1, mdv2, flp}, save, diskSet: {box, prev, next, label}, drop,
//      onPauseChange, onMedia }
export async function createQlApp(o) {
    const q = new QL();
    const offs = [];
    const on = (t, ev, fn, opt) => { t.addEventListener(ev, fn, opt); offs.push(() => t.removeEventListener(ev, fn, opt)); };
    const say = (t) => { if (o.status) o.status.textContent = t; };
    const keep = o.keep !== false;

    // ---- the machine as set: ROM, RAM, Toolkit II ----
    const cfg = {
        rom: store.get('rom', 'js'), ram: +store.get('ram', 640), tk2: store.get('tk2', '0') === '1', fast: store.get('fast', '1') !== '0',
        mouse: store.get('mouse', 'qimsi'), qsound: store.get('qsound', '1') !== '0',
        ...(o.config || {}),
    };
    if (!QL_ROMS[cfg.rom]) cfg.rom = 'js';
    if (!QL_RAMS.includes(+cfg.ram)) cfg.ram = 640;
    const roms = {};
    const fetchRom = async (file) => {
        if (roms[file] !== undefined) return roms[file];
        let data = null;
        try {
            const r = await fetch(o.romBase + file);
            if (r.ok) data = new Uint8Array(await r.arrayBuffer());
        } catch (e) { /* missing */ }
        roms[file] = data;
        return data;
    };
    const applyConfig = async () => {
        let rom = await fetchRom(QL_ROMS[cfg.rom].file);
        if (!rom && cfg.rom !== 'js') {
            say(`roms/${QL_ROMS[cfg.rom].file} is missing: JS instead`);
            cfg.rom = 'js';
            rom = await fetchRom(QL_ROMS.js.file);
        }
        if (!rom) throw new Error(`roms/${QL_ROMS.js.file} (the QL's JS ROM, 48K) is missing`);
        const err = q.loadRom(rom);
        if (err) throw new Error(err);
        q.setRamKb(+cfg.ram);
        // QIMSI's registers sit in the cartridge slot: Toolkit II or the mouse
        const wantTk2 = cfg.tk2 && cfg.mouse !== 'qimsi';
        const tk2 = wantTk2 ? await fetchRom(QL_TK2) : null;
        if (wantTk2 && !tk2) say(`roms/${QL_TK2} is missing: no Toolkit II`);
        q.loadCartRom(tk2);
        q.setMouse(QL_MICE[cfg.mouse] ? cfg.mouse : 'off');
        // QSound's card sits at $C0000: with it the RAM ends there (640K)
        const qs = cfg.qsound && cfg.ram < 896 ? await fetchRom(QL_QSOUND) : null;
        q.setQsound(qs);
    };
    try {
        await applyConfig();
    } catch (e) {
        say(e.message);
        throw e;
    }
    q.reset();
    // a setting changed: the machine starts again with it (and the medium)
    const configure = async (changes) => {
        Object.assign(cfg, changes);
        if (keep) for (const k of Object.keys(changes)) store.set(k, typeof cfg[k] === 'boolean' ? (cfg[k] ? 1 : 0) : cfg[k]);
        if ('rom' in changes || 'ram' in changes || 'tk2' in changes || 'mouse' in changes || 'qsound' in changes) {
            await applyConfig();
            restart();
        }
    };

    // ---- screen: the QL's 512 x 256 drawn 4:3 on a 1024 x 768 canvas,
    // each pixel 2 x 3 (a mode 8 pixel is two of them already) ----
    const canvas = o.canvas;
    canvas.width = FB_W * 2; canvas.height = FB_H * 3;
    const ctx = canvas.getContext('2d');
    const native = document.createElement('canvas');
    native.width = FB_W; native.height = FB_H;
    const nctx = native.getContext('2d');
    const img = nctx.createImageData(FB_W, FB_H);
    const out = new Uint32Array(img.data.buffer);
    const draw = () => {
        out.set(q.fb);
        nctx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(native, 0, 0, canvas.width, canvas.height);
    };
    // the picture at the QL's own 512 x 256, for tools and screenshots
    const getNativeCanvas = () => { out.set(q.fb); nctx.putImageData(img, 0, 0); return native; };

    // ---- keyboard ----
    const typingInField = (e) => e.target && e.target.closest && e.target.closest('input, select, textarea');
    on(window, 'keydown', (e) => {
        if (typingInField(e) || e.ctrlKey && /^Key[RTWNL]$/.test(e.code)) return;   // the browser's own
        // F8: a screenshot (the QL has F1-F5 only; F3, the Spectrum page's, is a QL key)
        if (e.code === 'F8') { e.preventDefault(); if (!e.repeat) saveScreenshot(e.shiftKey); return; }
        if (q.key(e.code, true)) e.preventDefault();
    });
    on(window, 'keyup', (e) => { if (!typingInField(e) && q.key(e.code, false)) e.preventDefault(); });
    on(window, 'blur', () => q.releaseAll());

    // ---- mouse ----
    // QIMSI: a click on the screen captures the pointer, Esc lets it go;
    // the Pointer Environment: the QL's pointer follows the host's
    const peAt = (e) => {
        const r = canvas.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) q.mouseAt((e.clientX - r.left) * FB_W / r.width, (e.clientY - r.top) * FB_H / r.height);
    };
    on(canvas, 'mousedown', (e) => {
        if (q.mouse === 'off') return;
        e.preventDefault();
        canvas.focus({ preventScroll: true });
        if (q.mouse === 'pe') { peAt(e); q.mouseButtons(e.buttons); return; }
        if (document.pointerLockElement === canvas) q.mouseButtons(e.buttons);
        else { const r = canvas.requestPointerLock?.(); if (r && r.catch) r.catch(() => {}); }
    });
    on(window, 'mouseup', (e) => {
        if (q.mouse === 'pe') q.mouseButtons(e.buttons);
        else if (document.pointerLockElement === canvas) q.mouseButtons(e.buttons);
    });
    on(canvas, 'mousemove', (e) => {
        if (q.mouse === 'pe') { peAt(e); return; }
        if (q.mouse !== 'qimsi' || document.pointerLockElement !== canvas || !canvas.clientWidth) return;
        const k = FB_W / canvas.clientWidth;               // a count a QL mode 4 pixel
        q.mouseMove(e.movementX * k, e.movementY * k);
    });
    let wheel = 0;
    on(canvas, 'wheel', (e) => {
        if (document.pointerLockElement !== canvas) return;
        e.preventDefault();
        wheel += e.deltaMode === 0 ? e.deltaY / 100 : e.deltaMode === 1 ? e.deltaY / 3 : e.deltaY;
        const whole = Math.trunc(wheel);
        wheel -= whole;
        if (whole) q.mouseWheel(whole);
    }, { passive: false });
    on(canvas, 'contextmenu', (e) => { if (q.mouse !== 'off') e.preventDefault(); });
    on(document, 'pointerlockchange', () => { if (document.pointerLockElement !== canvas) q.mouseButtons(0); });

    // ---- sound ----
    let audio = null, node = null, soundOn = false;
    const setSound = async (v) => {
        soundOn = v;
        if (v && !audio) {
            audio = new AudioContext();
            await audio.audioWorklet.addModule(new URL('../core/audio-processor.js', import.meta.url));
            node = new AudioWorkletNode(audio, 'zx-audio-processor', { outputChannelCount: [2] });
            node.connect(audio.destination);
            q.sampleRate = audio.sampleRate;
        }
        if (audio) { if (v) await audio.resume(); else await audio.suspend(); }
        const lb = o.labels || {};
        if (o.sound) o.sound.textContent = v ? (lb.soundOn ?? '🔊 Sound on') : (lb.soundOff ?? '🔇 Sound off');
    };

    // ---- the loop ----
    let paused = false, last = performance.now(), acc = 0;
    const frameMs = () => 1000 / q.frameHz();
    const setPaused = (p) => {
        paused = !!p;
        if (o.pause) o.pause.textContent = paused ? ((o.labels || {}).run ?? '▶ Run') : ((o.labels || {}).pause ?? '⏸ Pause');
        if (paused) { q.releaseAll(); draw(); }
        o.onPauseChange?.(paused);
    };
    const frameListeners = new Set();
    const onFrame = (cb) => { frameListeners.add(cb); return () => frameListeners.delete(cb); };
    const frame = (fast = false) => {
        q.soundOn = soundOn && !!node && !fast;
        q.runFrame();
        if (q.soundOn && q.audioL.length) node.port.postMessage({ left: q.audioL.slice(), right: q.audioR.slice() });
        for (const cb of frameListeners) { try { cb(q); } catch (e) { console.error(e); } }
    };
    // fast while a microdrive is read or written (not only turning: a program
    // may leave a motor on): up to 12 frames a tick, as long as the tick
    // allows (the page stays as quick to answer)
    const tick = (now) => {
        if (!paused) {
            acc += Math.min(now - last, 100);
            const ms = frameMs();
            while (acc >= ms) { frame(); acc -= ms; }
            if (cfg.fast && q.microdriveActive) {
                const t0 = performance.now();
                for (let i = 0; i < 12 && q.microdriveActive && performance.now() - t0 < 10; i++) frame(true);
            }
            draw();
        }
        last = now;
        if (!stopped) raf = requestAnimationFrame(tick);
    };
    let stopped = false, raf = requestAnimationFrame(tick);

    // ---- media ----
    // what is in: { mdv1, mdv2, flp, win } names; the last opened, to start again
    const names = { mdv1: '', mdv2: '', flp: '', win: '' };
    let current = null;                           // { kind, command }
    // A set of floppies (or cartridges) for the first drive, in their names'
    // order (core/disk-set.js), swapped with ◀ ▶ as a hand would
    let set = null;                               // { kind, items: [{name, data}], i }
    const showSet = () => {
        const d = o.diskSet;
        if (!d) return;
        if (d.box) d.box.style.display = set ? 'inline-flex' : 'none';
        if (d.label) d.label.textContent = set ? `${set.i + 1}/${set.items.length} ${diskLabel(set.items[set.i].name)}` : '';
        if (d.label && set) d.label.title = set.items.map((x, k) => `${k + 1}: ${x.name}`).join('\n');
    };
    const kindOf = (n) => (/\.img$/i.test(n) ? 'flp' : /\.win$/i.test(n) ? 'win' : 'mdv');
    // a medium into its drive (mdv: drive 0 or 1); null or why not
    const put = (kind, data, name, drive = 0) => {
        let err;
        if (kind === 'mdv') { err = q.insertMdv(drive, data, name); if (!err) names[drive ? 'mdv2' : 'mdv1'] = name; }
        else { err = q.insertDisk(kind, data, name); if (!err) names[kind] = name; }
        return err;
    };
    const setDisk = (k) => {
        if (!set) return;
        set.i = (k + set.items.length) % set.items.length;
        const it = set.items[set.i];
        const err = put(set.kind, it.data, it.name);
        say(err ? `${it.name}: ${err}` : `${set.kind === 'flp' ? 'FLP1_' : 'MDV1_'}: ${it.name}`);
        showSet();
    };

    // The command that starts a medium, from its directory
    const commandFor = (kind, data, prefer) => {
        const dev = kind === 'mdv' ? 'mdv1_' : kind === 'flp' ? 'flp1_' : 'win1_';
        const dir = kind === 'mdv' ? mdvDirectory(data) : diskDirectory(kind, data);
        return dir ? launchCommand(dev, dir.files, prefer) : '';
    };
    // start the machine again with what is in, typing the medium's command
    const restart = () => {
        q.reset();
        if (current && current.command) q.type(current.command + '\n', 25);
        draw();
    };

    // file: a File, or anything with a name and arrayBuffer(); prefer: the
    // file to take from a zip, or to start (zxart's launchFilePath).
    // drive: 0 the first drive of its kind (and the machine starts with it),
    // 1 MDV2_ (nothing starts). True when it went in.
    const open = async (file, andBoot = true, prefer = '', drive = 0) => {
        try {
            let data = new Uint8Array(await file.arrayBuffer()), name = file.name || 'medium';
            let items = null;
            // loose QL files (a zip of them, or one with its QDOS header):
            // a hard disk is made of them for WIN1_
            const loose = (list) => {
                const fl = list.filter(f => !f.name.endsWith('/') && f.data.byteLength > 0)
                    .map(f => ({ name: f.name.replace(/^\/+/, ''), data: new Uint8Array(f.data) }));
                const img = fl.length ? winOfFiles(fl) : null;
                if (!img) throw new Error('these files do not make a QL hard disk');
                return img;
            };
            if (ZipLoader.isZip(data)) {
                const all = await ZipLoader.extract(data);
                const files = all.filter(f => isQlMediaName(f.name));
                // a release on several floppies and on a hard disk too (a zip
                // of its files in the zip): the hard disk, with no disks to swap
                const floppies = files.filter(x => kindOf(x.name) === 'flp');
                if (drive === 0 && floppies.length > 1 && floppies.length === files.length && !prefer) {
                    for (const z of all.filter(x => /\.zip$/i.test(x.name))) {
                        try {
                            const inner = await ZipLoader.extract(new Uint8Array(z.data));
                            if (inner.length && !inner.some(x => isQlMediaName(x.name) || /\.zip$/i.test(x.name))) {
                                files.length = 0;
                                files.push({ name: z.name.replace(/\.zip$/i, '') + '.win', data: loose(inner) });
                                break;
                            }
                        } catch (e) { /* not one: the floppies, then */ }
                    }
                }
                if (!files.length) {
                    data = loose(all);
                    name = name.replace(/\.zip$/i, '') + '.win';
                    files.push({ name, data });
                }
                const want = prefer.split(/[\\/]/).pop().toLowerCase();
                let f = files.find(x => x.name.split('/').pop().toLowerCase() === want);
                const sameKind = files.filter(x => kindOf(x.name) === kindOf((f || files[0]).name));
                if (drive === 0 && sameKind.length > 1 && kindOf(sameKind[0].name) !== 'win') {
                    items = orderDisks(sameKind).map(x => ({ name: x.name, data: new Uint8Array(x.data) }));
                }
                f = f || (items ? items[0] : files[0]);
                data = new Uint8Array(f.data); name = f.name;
            } else if (!isQlMediaName(name)) {
                if (!hasQdosHeader(data)) throw new Error('not a QL medium (.mdv, .img, .win, a .zip of them or of QL files)');
                data = loose([{ name, data }]);
                name += '.win';
            }
            const kind = kindOf(name);
            // the player fits the machine to the programs: RAM, QSound, mouse
            if (o.fitMedium && drive === 0 && andBoot) {
                const dir = kind === 'mdv' ? mdvDirectory(data) : diskDirectory(kind, data);
                if (dir) {
                    const n = mediumNeeds(dir.files);
                    const want = { ram: n.big ? 896 : 640, qsound: !n.big, mouse: n.pe ? 'pe' : 'qimsi' };
                    if (Object.keys(want).some(k => cfg[k] !== want[k])) { Object.assign(cfg, want); await applyConfig(); }
                }
            }
            if (drive === 0) {
                set = items ? { kind, items, i: Math.max(0, items.findIndex(x => x.name === name)) } : null;
                showSet();
            }
            const err = put(kind, data, name, kind === 'mdv' ? drive : 0);
            if (err) throw new Error(err);
            say(`${kind === 'mdv' ? (drive ? 'MDV2_' : 'MDV1_') : kind === 'flp' ? 'FLP1_' : 'WIN1_'}: ${name}`);
            if (andBoot && drive === 0) {
                // a floppy or a hard disk starts from its own drive: none in MDV1_
                // (the ROM would look there for a boot first)
                if (kind !== 'mdv' && names.mdv1) { q.ejectMdv(0); names.mdv1 = ''; }
                if (kind === 'mdv') { for (const k of ['flp', 'win']) if (names[k]) { q.ejectDisk(k); names[k] = ''; } }
                const launch = prefer && !/\.(mdv|img|win|zip)$/i.test(prefer) ? prefer : '';
                current = { kind, command: commandFor(kind, data, launch) };
                restart();
            }
            o.onMedia?.(names);
            o.canvas.focus({ preventScroll: true });
            return true;
        } catch (e) {
            say(`${file.name || ''}: ${e.message}`);
            return false;
        }
    };
    // several files at once: a set for the first drive
    const openMany = async (list) => {
        const files = [...list];
        if (files.length === 1) return open(files[0]);
        const media = files.filter(f => isQlMediaName(f.name));
        if (!media.length) return open(files[0]);
        const kind = kindOf(media[0].name);
        const items = orderDisks(await Promise.all(media.filter(f => kindOf(f.name) === kind)
            .map(async f => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) }))));
        const ok = await open({ name: items[0].name, arrayBuffer: async () => items[0].data });
        if (ok && items.length > 1) { set = { kind, items, i: 0 }; showSet(); }
        return ok;
    };

    if (o.files) {
        const f = o.files;
        if (f.mdv1) on(f.mdv1, 'change', () => { if (f.mdv1.files.length) openMany(f.mdv1.files); f.mdv1.value = ''; });
        if (f.mdv2) on(f.mdv2, 'change', () => { if (f.mdv2.files[0]) open(f.mdv2.files[0], false, '', 1); f.mdv2.value = ''; });
        if (f.flp) on(f.flp, 'change', () => { if (f.flp.files.length) openMany(f.flp.files); f.flp.value = ''; });
    }
    if (o.drop) {
        on(o.drop, 'dragover', (e) => e.preventDefault());
        on(o.drop, 'drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) openMany(e.dataTransfer.files); });
    }
    if (o.diskSet) {
        if (o.diskSet.prev) on(o.diskSet.prev, 'click', () => { setDisk(set ? set.i - 1 : 0); canvas.focus({ preventScroll: true }); });
        if (o.diskSet.next) on(o.diskSet.next, 'click', () => { setDisk(set ? set.i + 1 : 0); canvas.focus({ preventScroll: true }); });
        showSet();
    }
    // the first drive's medium as it is now (what was written to it too)
    const saveMedium = () => {
        const s = names.flp && current?.kind === 'flp' ? q.saveDisk('flp') : names.win && current?.kind === 'win' ? q.saveDisk('win') : q.saveMdv(0);
        if (!s) { say('nothing to save'); return; }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([s.bytes], { type: 'application/octet-stream' }));
        a.download = (s.name || 'ql').split(/[\\/]/).pop();
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    if (o.save) on(o.save, 'click', saveMedium);
    // A screenshot as a PNG: the picture 4:3 as on the screen (1024 x 768),
    // or (native) the QL's own 512 x 256, a mode 8 pixel two across
    const screenshot = (native = false, type = 'image/png') => {
        draw();
        const c = native ? getNativeCanvas() : canvas;
        return new Promise(res => c.toBlob(res, type));
    };
    const saveScreenshot = async (native = false) => {
        const blob = await screenshot(native);
        if (!blob) return;
        const medium = (names.win || names.flp || names.mdv1 || 'ql').split(/[\\/]/).pop().replace(/\.[^.]*$/, '');
        const t = new Date(), p2 = (n) => String(n).padStart(2, '0');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${medium}_${t.getFullYear()}${p2(t.getMonth() + 1)}${p2(t.getDate())}_${p2(t.getHours())}${p2(t.getMinutes())}${p2(t.getSeconds())}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        say(`screenshot: ${a.download}${native ? ' (512 x 256)' : ''}`);
    };
    if (o.shot) on(o.shot, 'click', (e) => { saveScreenshot(e.shiftKey); canvas.focus({ preventScroll: true }); });
    if (o.reset) on(o.reset, 'click', () => { restart(); canvas.focus(); });
    if (o.pause) on(o.pause, 'click', () => setPaused(!paused));
    if (o.sound) on(o.sound, 'click', () => setSound(!soundOn));

    // runFrames(n): n frames as the page runs them (fast ones too), for tests
    const runFrames = (n) => {
        for (let i = 0; i < n; i++) frame(cfg.fast && q.microdriveActive);
        draw();
        return n;
    };
    const destroy = () => {
        stopped = true;
        cancelAnimationFrame(raf);
        offs.forEach(f => f());
        if (audio) audio.close().catch(() => {});
        if (document.pointerLockElement === canvas) document.exitPointerLock();
    };
    canvas.focus();
    say('');
    return { machine: q, config: cfg, getNativeCanvas, screenshot, saveScreenshot, configure, onFrame, open, openMany, restart, setDisk, saveMedium,
        diskSet: () => (set ? { names: set.items.map(x => x.name), index: set.i } : null),
        media: () => ({ ...names }), command: () => current?.command || '',
        setSound, pause: setPaused, isPaused: () => paused, draw, runFrames, destroy, say,
        soundState: () => (audio ? audio.state : 'none') };
}
