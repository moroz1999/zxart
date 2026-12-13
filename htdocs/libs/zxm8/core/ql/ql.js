// ql.js — the Sinclair QL as one object, for ql.html, the player and tests.
//
// The machine itself is QLRun's (https://github.com/josef-jelinek/QLRun,
// MIT, (c) 2026 Josef Jelinek), vendored in this folder as it is: the 68008
// (cpu.js), the ZX8301 / ZX8302 and the IPC with the keyboard, the beeper
// and the microdrives (machine.js), the QSound cards (ay.js, fm.js), the
// floppy and hard disk drivers (disk.js, fdd.js, hdd.js), the mice (pe.js,
// qimsi.js) and the host keyboard map (keyboard.js, joystick.js). This file
// only wraps it: a framebuffer of RGBA pixels, the sound as two channels at
// the host's rate, PC keys by KeyboardEvent.code, and scripted key presses.

import * as machine from './machine.js';
import * as keyboard from './keyboard.js';
import * as cpu from './cpu.js';
import * as disk from './disk.js';
import * as qimsi from './qimsi.js';
import * as pe from './pe.js';

export const FB_W = 512;
export const FB_H = 256;

// The QL's eight colours: index bit 0 blue, bit 1 red, bit 2 green
const PALETTE = new Uint32Array(8);
for (let i = 0; i < 8; i++) {
    const r = (i >> 1) & 1, g = (i >> 2) & 1, b = i & 1;
    PALETTE[i] = 0xFF000000 | (b * 255) << 16 | (g * 255) << 8 | (r * 255);
}

// The mix of QLRun's sound.worklet.js: the beeper through 100k, the AY's
// channels through their own resistors; A left, B centre, C right
const AY_OHMS = 47000, BEEP_OHMS = 100000;
const AY_RATIO = BEEP_OHMS / AY_OHMS;
const BEEP_GAIN = 0.95 / (1.5 * AY_RATIO + 1.25);
const AY_GAIN = BEEP_GAIN * AY_RATIO;

// A character as the QL's keys type it: [PC key code, shifted]
const SHIFTED = { '!': 'Digit1', '@': 'Digit2', '#': 'Digit3', '$': 'Digit4', '%': 'Digit5', '^': 'Digit6', '&': 'Digit7',
    '*': 'Digit8', '(': 'Digit9', ')': 'Digit0', '_': 'Minus', '+': 'Equal', '"': 'Quote', ':': 'Semicolon',
    '<': 'Comma', '>': 'Period', '?': 'Slash', '{': 'BracketLeft', '}': 'BracketRight', '~': 'Backquote', '|': 'Backslash' };
const PLAIN = { ' ': 'Space', '\n': 'Enter', '-': 'Minus', '=': 'Equal', "'": 'Quote', ';': 'Semicolon', ',': 'Comma',
    '.': 'Period', '/': 'Slash', '[': 'BracketLeft', ']': 'BracketRight', '`': 'Backquote', '\\': 'Backslash' };
function charKey(ch) {
    if (/[a-z]/.test(ch)) return ['Key' + ch.toUpperCase(), false];
    if (/[A-Z]/.test(ch)) return ['Key' + ch, true];
    if (/[0-9]/.test(ch)) return ['Digit' + ch, false];
    if (PLAIN[ch]) return [PLAIN[ch], false];
    if (SHIFTED[ch]) return [SHIFTED[ch], true];
    return null;
}

export class QL {
    constructor() {
        this.keys = { rows: new Uint8Array(8), shift: false, ctrl: false, alt: false, queue: [] };
        // keyboard.js's state without its on-screen face (no DOM here)
        this.kbd = { keys: this.keys, hostHeld: [], pointerHeld: [], overlayKeys: [], pulses: [], pulseRaf: 0, sticks: new Uint8Array(2) };
        this.m = machine.create(this.keys);
        this.fb = new Uint32Array(FB_W * FB_H);
        this.frames = 0;
        this.bootKey = 'F1';
        this.mouse = 'off';
        this._boot = null;
        this._typing = [];
        this._mdvIdle = 0;
        this._mdvIo = 0;
        this._mdvIoAt = -100;
        this._typeKey = null;
        this.sampleRate = 48000;
        this.soundOn = false;
        this.audioL = new Float32Array(0);
        this.audioR = new Float32Array(0);
        this._fbVersion = -1;
        this._pole = 1 - 2 * Math.PI * 20 / 48000;
        this._xl = this._xr = this._dl = this._dr = 0;
    }

    // The system ROM (JS, JSU, Minerva: up to 48K); null or why not
    loadRom(bytes) { return machine.setSysRom(this.m, bytes); }
    // A 16K ROM in the cartridge slot at $C000 (Toolkit II)
    loadCartRom(bytes) { return bytes ? machine.insertRomCartridge(this.m, bytes, 0) : machine.ejectRomCartridge(this.m, 0); }
    setRamKb(kb) { return machine.setRamKb(this.m, kb); }
    // bootKey: the key that answers the start screen's F1 monitor / F2 TV,
    // pressed for the user once QDOS is up; null leaves it to them
    reset(bootKey = this.bootKey) {
        machine.reset(this.m);
        this.releaseAll();
        this._boot = bootKey ? { key: bootKey, stage: 0, at: this.frames } : null;
        this._typing = [];
        this._typeKey = null;
    }
    // QDOS's system variables are in place (their ident, $D2540000)
    qdosUp() {
        const base = cpu.qdosSysvarBase(this.m.cpu, this.m.mem);
        return cpu.readPointerLong(this.m.mem, base) === cpu.qdosSysvarIdent;
    }
    // QLAY .mdv images in drives 1-8 (0-based here)
    insertMdv(drive, bytes, name) { return machine.insertMdv(this.m, drive, bytes, name); }
    ejectMdv(drive) { machine.ejectMdv(this.m, drive); }
    saveMdv(drive) { return machine.saveMdv(this.m, drive); }
    mdvInfo(drive) { return machine.mdvInfo(this.m, drive); }

    // The mouse: 'off', 'qimsi' (QIMSI's PS/2 mouse at $FED0, over the
    // cartridge slot: no Toolkit II with it) or 'pe' (the host pointer put
    // into a loaded Pointer Environment)
    setMouse(model) {
        const n = { off: machine.mouseOff, qimsi: machine.mouseQimsi, pe: machine.mousePe }[model] ?? machine.mouseOff;
        machine.setMouseModel(this.m, n);
        this.mouse = model === 'qimsi' || model === 'pe' ? model : 'off';
    }
    // QIMSI: a move in mouse counts (y down), wheel steps; PE: a place on the
    // 512 x 256 screen; both: buttons (bit 0 left, 1 right, 2 middle)
    mouseMove(dx, dy) { qimsi.move(this.m.qimsi, dx, dy); }
    mouseWheel(steps) { qimsi.scroll(this.m.qimsi, steps); }
    mouseAt(x, y) { pe.move(this.m.pe, Math.max(0, Math.min(FB_W - 1, x | 0)), Math.max(0, Math.min(FB_H - 1, y | 0))); }
    mouseButtons(mask) {
        if (this.mouse === 'pe') pe.setButtons(this.m.pe, mask); else qimsi.setButtons(this.m.qimsi, mask);
    }
    // QSound (the AY card): its 8K ROM, then on; null: off
    setQsound(rom) {
        if (rom && machine.setQsoundRom(this.m, rom) === null) { machine.setQsoundModel(this.m, machine.qsoundOriginal); return true; }
        machine.setQsoundModel(this.m, machine.qsoundOff);
        return false;
    }

    // A QL5A / QL5B floppy image (.img) as FLP1_, a QLWA hard disk (.win)
    // as WIN1_: QLRun's host drivers, linked into any ROM. null or why not
    insertDisk(kind, bytes, name) { return disk.insert(this.m.disks[kind], new Uint8Array(bytes), name); }
    ejectDisk(kind) { disk.eject(this.m.disks[kind]); }
    saveDisk(kind) { return disk.save(this.m.disks[kind]); }
    diskInfo(kind) { return disk.info(this.m.disks[kind]); }

    // A PC key (KeyboardEvent.code) down or up; false when the QL has no such key
    key(code, down) {
        let used = false;
        const e = { code, repeat: false, preventDefault() { used = true; } };
        if (down) keyboard.handleKeyDown(this.kbd, e); else keyboard.handleKeyUp(this.kbd, e);
        return used;
    }
    releaseAll() {
        this.kbd.hostHeld.length = 0; this.kbd.pointerHeld.length = 0; this.kbd.pulses.length = 0;
        keyboard.handleKeyUp(this.kbd, { code: 'ShiftLeft', repeat: false, preventDefault() {} });
    }

    // The start screen's F1 / F2 box is up: its green frame round white
    promptShown() {
        const px = this.m.pixels, at = (x, y) => px[y * FB_W + x] & 7;
        return at(180, 206) === 4 && at(250, 207) === 4 && at(330, 231) === 4 && at(250, 219) === 7;
    }
    // where the start screen is: 'ram test' / 'prompt' / 'done' (or 'off')
    get bootStage() { return !this._boot ? 'off' : ['ram test', 'ram test', 'prompt', 'prompt', 'prompt'][this._boot.stage]; }
    _tickBoot() {
        const b = this._boot;
        if (!b) return;
        // The RAM test wipes what an earlier run left, then QDOS sets its
        // variables up and BASIC asks. The key goes in when the box is up
        // (or 8 seconds after QDOS, for a ROM with a box of its own: BASIC
        // asks later with more RAM and with Toolkit II), and again while the
        // box stays: a key too early is not taken
        const f = this.frames;
        if (b.stage === 0) { if (!this.qdosUp() || f - b.at > 25) b.stage = 1; }
        else if (b.stage === 1) { if (this.qdosUp()) { b.stage = 2; b.at = f; } }
        else if (b.stage === 2) {
            if ((this.promptShown() && f - b.at >= 5) || f - b.at >= 400) { this.key(b.key, true); b.stage = 3; b.at = f; b.tries = (b.tries || 0) + 1; }
        } else if (b.stage === 3) { if (f - b.at >= 3) { this.key(b.key, false); b.stage = 4; b.at = f; } }
        else if (b.stage === 4 && f - b.at >= 25) {
            if (this.promptShown() && b.tries < 8) { b.stage = 2; b.at = f - 5; } else this._boot = null;
        }
    }
    // Text typed in for the user once the start screen is answered (or now),
    // a key every 4 frames: 'LRUN flp1_boot\n'. ASCII as on the QL's keys
    type(text, delay = 0) {
        let f = 0;
        for (const ch of text) {
            const k = charKey(ch);
            if (!k) continue;
            this._typing.push({ wait: f === 0 ? delay : 0, code: k[0], shift: k[1] });
            f++;
        }
    }
    get typing() { return this._typing.length > 0 || !!this._typeKey; }
    _tickType() {
        // keys pressed while a microdrive turns are lost (the IPC is busy
        // with it), as on the machine: type when it has been still a while
        this._mdvIdle = this.microdriveBusy ? 0 : this._mdvIdle + 1;
        if (this._boot) return;
        const t = this._typeKey;
        if (t) {
            if (--t.left > 0) return;
            if (t.down) {
                this.key(t.code, false);
                if (t.shift) this.key('ShiftLeft', false);
                t.down = false; t.left = 2;
                return;
            }
            this._typeKey = null;
        }
        const n = this._typing[0];
        if (!n) return;
        if (n.wait > 0) { n.wait--; return; }
        if (this._mdvIdle < 25) return;
        this._typing.shift();
        if (n.shift) this.key('ShiftLeft', true);
        this.key(n.code, true);
        this._typeKey = { code: n.code, shift: n.shift, down: true, left: 2 };
    }

    // Joystick contacts, as keyboard.js takes them: a byte of joystick.js bits per stick
    setSticks(s0, s1) { keyboard.setSticks(this.kbd, new Uint8Array([s0, s1])); }

    // One display field (50 a second on a PAL QL)
    runFrame() {
        const m = this.m;
        machine.enableSound(m, this.soundOn);
        if (this.soundOn && m.sampleRate !== this.sampleRate) {
            machine.setSoundRate(m, this.sampleRate);
            this._pole = 1 - 2 * Math.PI * 20 / this.sampleRate;
        }
        this._tickBoot();
        this._tickType();
        this._tickMdvIo();
        machine.runFrame(m);
        this.frames++;
        const a = m.audio, n = a.n;
        if (this.audioL.length !== n) { this.audioL = new Float32Array(n); this.audioR = new Float32Array(n); }
        for (let i = 0; i < n; i++) {
            const beep = a.beep[i] * BEEP_GAIN, fm = a.fm[i];
            const l = (a.a[i] + fm) + 0.5 * (a.b[i] + fm), r = (a.c[i] + fm) + 0.5 * (a.b[i] + fm);
            // AC coupled, as the speaker is: one pole at 20 Hz takes the AY's offset off
            const xl = l * AY_GAIN / 1.5 + beep, xr = r * AY_GAIN / 1.5 + beep;
            this._dl = xl - this._xl + this._pole * this._dl; this._xl = xl;
            this._dr = xr - this._xr + this._pole * this._dr; this._xr = xr;
            this.audioL[i] = this._dl;
            this.audioR[i] = this._dr;
        }
        a.n = 0;
        if (m.frameVersion !== this._fbVersion) {
            this._fbVersion = m.frameVersion;
            const px = m.pixels, fb = this.fb;
            for (let i = 0; i < fb.length; i++) fb[i] = PALETTE[px[i] & 7];
        }
    }
    frameHz() { return machine.frameHz(this.m); }
    // Mode 8 on screen: 256 pixels across, each drawn twice
    get mode8() { return this.m.displayMode8; }
    get microdriveBusy() { return this.m.mdv.selectedMask !== 0; }
    // A microdrive is being read or written: a motor on and bytes passing in
    // the last 10 frames. A program that takes the machine over may leave a
    // motor on for good (STARQLIDER does): that is not a load to hurry
    get microdriveActive() { return this.microdriveBusy && this.frames - this._mdvIoAt <= 10; }
    _tickMdvIo() {
        let n = 0;
        for (const c of this.m.mdv.cartridges) n += c.readCount + c.writeCount;
        if (n !== this._mdvIo) { this._mdvIo = n; this._mdvIoAt = this.frames; }
    }
}
