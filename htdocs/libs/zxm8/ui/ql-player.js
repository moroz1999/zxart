// ql-player.js — the embeddable player when the release is for the Sinclair QL.
//
// ui/player.js hands over to this when the hardware list names the QL
// (zxart's "sinclairql") or the machine asked for is it ("ql"), or the file
// is a QLAY cartridge (.mdv): the page that embeds the player sees one player
// either way. It has the same options, the same bar (sound, start again,
// full screen) and returns the same methods: restart, setFullscreen,
// setSound, screenshot, destroy.
//
// The machine is core/ql/ run by ui/ql-app.js, as on ql.html: a cartridge
// goes into MDV1_, a floppy (.img) into FLP1_, a hard disk (.win) into WIN1_;
// F1 is pressed at the start screen, and what starts the program is typed
// (mdv1_boot runs by itself). The player has the JS ROM and fits the rest
// to the medium's programs (core/ql/ql-media.js mediumNeeds): 640K and
// QSound, or 896K without it for a program too big for 640K (QSound's card
// sits where those 256K are); the Pointer Environment's mouse when the
// medium brings ptr_gen, else QIMSI's (a click on the screen captures the
// pointer). A release on several floppies and on a hard disk too plays from
// the hard disk. The on-screen joystick is the QL's own: the cursor keys
// and Space.

import { createQlApp } from './ql-app.js';
import { createTouchJoystick } from './touch-joystick.js';
import { fitWholePixels } from './whole-pixels.js';

const ICON = { reset: '⟲', sound: '🔊', mute: '🔇', full: '⛶', joy: '🎮' };

// The codes and the files that make a release a QL one
export function isQlRelease(opts = {}) {
    const machine = (opts.machine || '').toLowerCase();
    if (machine === 'ql' || machine === 'sinclairql') return true;
    const codes = (opts.hardware || []).map(c => String(c).toLowerCase());
    if (codes.includes('sinclairql')) return true;
    const name = (opts.fileName || opts.url || '').toLowerCase().split(/[?#]/)[0];
    return /\.(mdv|win)(\.zip)?$/.test(name);
}

export async function createQlPlayer(container, opts = {}) {
    const status = (text, kind = 'info') => {
        msg.textContent = kind === 'ready' ? '' : text;
        msg.className = 'zxm8-msg' + (kind === 'error' ? ' zxm8-error' : '');
        if (opts.onStatus) { try { opts.onStatus(text, kind); } catch (e) { /* host's */ } }
    };

    // ---- the page: as the Spectrum player builds it ----
    container.classList.add('zxm8-player');
    container.innerHTML = '';
    const screen = document.createElement('div');
    screen.className = 'zxm8-screen';
    const canvas = document.createElement('canvas');
    canvas.tabIndex = 0;
    canvas.style.imageRendering = 'pixelated';
    // the QL's pixel is 2 x 3 of the canvas, 4:3 as a whole: only whole
    // multiples of the canvas keep it so
    const pixels = fitWholePixels(canvas, screen);
    pixels.setPicture(1024, 768);
    const unmute = document.createElement('button');
    unmute.className = 'zxm8-unmute';
    unmute.textContent = ICON.mute + ' Click for sound';
    unmute.hidden = true;
    const msg = document.createElement('div');
    msg.className = 'zxm8-msg';
    screen.append(canvas, unmute, msg);
    const bar = document.createElement('div');
    bar.className = 'zxm8-bar';
    const button = (label, title, fn) => {
        const b = document.createElement('button');
        b.textContent = label; b.title = title;
        b.addEventListener('click', (e) => { e.preventDefault(); fn(); canvas.focus({ preventScroll: true }); });
        bar.append(b);
        return b;
    };
    if (opts.controls !== false) container.append(screen, bar); else container.append(screen);

    // ---- the release ----
    let media = null;
    async function fetchMedia() {
        if (!opts.url) return null;
        status('Downloading…');
        const res = await fetch(opts.url);
        if (!res.ok) throw new Error(`Could not download the file (HTTP ${res.status})`);
        const data = await res.arrayBuffer();
        const name = opts.fileName || decodeURIComponent(new URL(opts.url, location.href).pathname.split('/').pop() || 'medium');
        return { name, arrayBuffer: async () => data };
    }
    try { media = await fetchMedia(); } catch (e) { status(e.message, 'error'); }

    // ---- the machine ----
    let lastSay = '';
    const statusEl = { set textContent(t) { if (t) lastSay = t; } };
    let app;
    try {
        app = await createQlApp({ canvas, status: statusEl, romBase: opts.romBase || 'roms/', keep: false,
            config: { rom: 'js', ram: 640, tk2: false, mouse: 'qimsi', qsound: true, fast: true }, fitMedium: true });
    } catch (e) {
        status('The QL ROM (roms/ql-js.rom) is missing', 'error');
        throw e;
    }
    async function boot() {
        if (!media) { app.restart(); status('', 'ready'); return; }
        lastSay = '';
        const ok = await app.open(media, true, opts.launchFilePath || '');
        if (ok) status('', 'ready'); else status(lastSay || 'This file could not be loaded', 'error');
    }

    // ---- sound: browsers start it only from a click or a key ----
    let soundOn = opts.sound !== false;
    async function startAudio() {
        if (!soundOn) return;
        try {
            await app.setSound(true);
            unmute.hidden = app.soundState() === 'running';
        } catch (e) { unmute.hidden = true; }
    }
    const onGesture = () => { startAudio(); };
    container.addEventListener('pointerdown', onGesture);
    document.addEventListener('keydown', onGesture);
    unmute.addEventListener('click', () => { startAudio(); canvas.focus({ preventScroll: true }); });

    // ---- on-screen joystick, for phones and tablets ----
    // The Spectrum player's joystick on a stand-in: its Kempston bits become
    // the QL's joystick 1 (cursor keys and Space, core/ql/keyboard.js)
    const q = app.machine;
    let kemp = 0;
    const qlInput = {
        get kempstonState() { return kemp; },
        set kempstonState(v) {
            kemp = v & 0x1F;
            // Kempston: right 1, left 2, down 4, up 8, fire 16 -> core/ql/joystick.js
            const s = (kemp & 8 ? 1 : 0) | (kemp & 4 ? 2 : 0) | (kemp & 2 ? 4 : 0) | (kemp & 1 ? 8 : 0) | (kemp & 16 ? 0x10 : 0);
            q.setSticks(s, 0);
        },
        kempstonExtendedState: 0, kempstonExtendedEnabled: false,
        ula: { keyDown() {}, keyUp() {} },
    };
    const touchScreen = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const joy = createTouchJoystick({ spectrum: qlInput, parent: screen, type: 'kempston' });

    // ---- controls ----
    const btnSound = button(soundOn ? ICON.sound : ICON.mute, 'Sound on / off', () => setSound(!soundOn));
    button(ICON.reset, 'Start again', () => restart());
    const btnJoy = button(ICON.joy, 'On-screen joystick (the cursor keys and Space)', () => showJoystick(!joy.visible));
    button(ICON.full, 'Full screen', () => setFullscreen(!document.fullscreenElement));
    function showJoystick(v) {
        joy.show(v);
        btnJoy.classList.toggle('active', v);
    }
    showJoystick(opts.touch !== undefined ? !!opts.touch : touchScreen);

    function setSound(v) {
        soundOn = !!v;
        btnSound.textContent = soundOn ? ICON.sound : ICON.mute;
        if (soundOn) startAudio(); else app.setSound(false);
    }
    async function restart() {
        try { await boot(); } catch (e) { status(e.message, 'error'); }
    }
    function setFullscreen(v) {
        if (v && !document.fullscreenElement) {
            (container.requestFullscreen ? container.requestFullscreen() : Promise.reject()).catch(() => {});
        } else if (!v && document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        }
    }
    function screenshot(type = 'image/png') {
        return app.screenshot(false, type);
    }
    let destroyed = false;
    function destroy() {
        if (destroyed) return;
        destroyed = true;
        joy.destroy();
        pixels.destroy();
        app.destroy();
        container.removeEventListener('pointerdown', onGesture);
        document.removeEventListener('keydown', onGesture);
        container.innerHTML = '';
    }

    try {
        await boot();
        startAudio();
        setTimeout(() => { if (soundOn && app.soundState() !== 'running') unmute.hidden = false; }, 500);
    } catch (e) {
        status(e.message, 'error');
    }
    canvas.focus({ preventScroll: true });
    // runFrames(n): n frames as the player runs them, for scripts and tests
    return { ql: q, app, machine: 'ql', hardware: { machine: 'ql' }, restart, setFullscreen, setSound,
             screenshot, destroy, runFrames: app.runFrames };
}
