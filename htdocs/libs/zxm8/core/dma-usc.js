/**
 * ZX-M8XXX - DMA Ultra Sound Card (A. Inozemtsev / WitchCraft)
 * @license GPL-3.0
 *
 * A sound card that plays its samples by DMA: an i8237 (KR1810VT37) takes a
 * byte from the Spectrum's RAM each time a timer of an i8253 (KR580VI53)
 * asks, and gives it to that channel's DAC; four channels, 8-bit, each with
 * a 6-bit volume. Written from the card's own documents (the programming
 * guide in ZxPilot, the setting-up notes "metod", the schematic), as found
 * on zxbyte.org/dma_ultra_sound_card.htm.
 *
 * Ports: low byte #77, A11-A8 the chip.
 *   #xC77   the 8237, its register in A15-A12: #0C77 / #1C77 the address /
 *           count of channel 0 (#2C77 / #3C77 channel 1 ...), 16-bit, low
 *           byte first; #8C77 command (W) / status (R), #9C77 request,
 *           #AC77 single mask, #BC77 mode, #CC77 clear the byte flip-flop,
 *           #DC77 master clear, #EC77 clear the mask, #FC77 all the mask
 *   #0777 / #1777 / #2777 / #3777   a channel's bank: 64K, the Pentagon
 *           pages 4b..4b+3, whatever #7FFD pages in
 *   #F777   the interrupt mask (below)
 *   #xD77   the first 8253, #xE77 the second (A15-A14 the counter, 3 its
 *           control word); counters 0 and 1 of each, clocked at 3.5 MHz,
 *           ask for channels 0-1 and 2-3; counter 2 of each (1.75 MHz) is
 *           for the extra timer interrupts
 *   #xF77   a channel's volume, 0-63 (A15-A14 the channel)
 * Channels A and B go to the left, C and D to the right (the schematic's
 * mixer). Each transfer holds the CPU off the bus: the docs give 437,500 of
 * them a second as half the machine's speed, 4 T each.
 *
 *
 * Interrupts (as the journal publication, "Radiolyubitel. Vash komp'yuter"
 * 4-5/2000, gives them): the end of a transfer (a channel's terminal count)
 * and counter 2 of each 8253 ask for one, each only while the mask (#F777)
 * lets it: bit 0 the end of a transfer, bit 1 the first timer, bit 2 the
 * second; bit 3 SET masks the machine's own frame interrupt. A request made
 * while the CPU has interrupts off waits for EI. On the acknowledge the card
 * puts its vector on the bus: bits 3-0 set, bit 4 clear for the end of a
 * transfer, bit 5 for the first timer, bit 6 for the second, bit 7 set for
 * the frame interrupt (#FF the frame, #5F the first timer, #6F an end of a
 * transfer, #EF both of those last...), then all its requests clear.
 *
 * Done: playing (single transfers, memory read, address up or down,
 * auto-initialisation), the verify mode's bus stealing, the status and
 * read-back registers, software requests, the timers' rates, the
 * interrupts. Not yet: memory-to-memory transfers.
 */

export const USC_STEAL = 4;                 // T-states a transfer takes from the CPU

// An i8253 counter, as far as the card needs it: its count and when it
// was loaded, its output a pulse every `count` ticks (modes 2 and 3) or
// once (the others)
class Counter {
    constructor(div) { this.div = div; this.reset(); }
    reset() {
        this.mode = 0; this.rw = 3; this.count = 0; this.loaded = -1;
        this.low = null; this.latch = null; this.readHigh = false; this.next = Infinity;
    }
    period() { return (this.count || 0x10000) * this.div; }
    control(v, now) {
        const rw = (v >> 4) & 3;
        if (rw === 0) { this.latch = this.value(now); this.readHigh = false; return; }
        this.rw = rw; this.mode = (v >> 1) & 7; this.low = null; this.readHigh = false;
        this.loaded = -1; this.next = Infinity;          // it waits for its count
    }
    write(v, now) {
        if (this.rw === 1) this._load(v, now);
        else if (this.rw === 2) this._load(v << 8, now);
        else if (this.low === null) this.low = v;
        else { this._load(this.low | (v << 8), now); this.low = null; }
    }
    _load(n, now) { this.count = n & 0xFFFF; this.loaded = now; this.next = now + this.period(); }
    value(now) {
        if (this.loaded < 0) return this.count;
        const p = this.count || 0x10000, ticks = Math.floor((now - this.loaded) / this.div);
        const periodic = this.mode === 2 || this.mode === 3 || this.mode === 6 || this.mode === 7;
        return periodic ? (p - (ticks % p)) & 0xFFFF : Math.max(0, p - ticks) & 0xFFFF;
    }
    read(now) {
        const v = this.latch !== null ? this.latch : this.value(now);
        let out;
        if (this.rw === 1) out = v & 0xFF;
        else if (this.rw === 2) out = v >> 8;
        else { out = this.readHigh ? v >> 8 : v & 0xFF; this.readHigh = !this.readHigh; }
        if (this.rw !== 3 || !this.readHigh) this.latch = null;
        return out;
    }
    // past a pulse: when the next one comes
    advance() {
        const periodic = this.mode === 2 || this.mode === 3 || this.mode === 6 || this.mode === 7;
        this.next = periodic ? this.next + this.period() : Infinity;
    }
}

export class DmaUsc {
    /**
     * ram(page) -> the Uint8Array of a 16K RAM page, or null where there is
     * none; onLevel(channel, level, t) gets each DAC's new level
     */
    constructor({ ram, onLevel }) {
        this.ram = ram;
        this.onLevel = onLevel || (() => {});
        // the 8253s: [chip][counter]; counters 0-1 at 3.5 MHz, 2 at 1.75 MHz
        this.timers = [0, 1].map(() => [new Counter(1), new Counter(1), new Counter(2)]);
        this.reset();
    }

    reset() {
        this.ch = [0, 1, 2, 3].map(() => ({ base: 0, baseCount: 0, addr: 0, count: 0, mode: 0, bank: 0, req: false }));
        this.command = 0;
        this.mask = 0x0F;                    // all masked
        this.status = 0;
        this.flip = false;
        this.temp = 0;
        this.volume = [63, 63, 63, 63];
        this.intMask = 0;                    // the frame interrupt on, the card's off
        this.irq = { eot: false, t1: false, t2: false };
        this.sample = [0x80, 0x80, 0x80, 0x80];
        for (const chip of this.timers) for (const c of chip) c.reset();
    }

    // the timer that asks for a channel
    _timer(c) { return this.timers[c >> 1][c & 1]; }

    // when the next request comes (absolute T), Infinity if none can
    get due() {
        let t = Infinity;
        for (let c = 0; c < 4; c++) {
            if (this.ch[c].req && !(this.mask >> c & 1) && !(this.command & 4)) return 0;
            t = Math.min(t, this._timer(c).next);
        }
        return t;
    }

    get active() { return this.due !== Infinity; }

    // ---- ports (low byte #77): true / a value if it is the card's ----
    out(port, v, now) {
        if ((port & 0xFF) !== 0x77) return false;
        this.run(now);
        const sel = (port >> 8) & 0x0F;
        if (sel === 0x0C) this._dmaWrite(port >> 12, v, now);
        else if (sel === 0x07) {
            const r = port >> 12;
            if (r < 4) this.ch[r].bank = v;
            else if (r === 0x0F) this.intMask = v;
        }
        else if (sel === 0x0D || sel === 0x0E) {
            const chip = this.timers[sel - 0x0D], r = (port >> 14) & 3;
            if (r === 3) { const n = (v >> 6) & 3; if (n < 3) chip[n].control(v, now); }
            else chip[r].write(v, now);
        } else if (sel === 0x0F) {
            const c = (port >> 14) & 3;
            this.volume[c] = v & 0x3F;
            this.onLevel(c, this._level(c), now);
        } else return false;
        return true;
    }

    in(port, now) {
        if ((port & 0xFF) !== 0x77) return null;
        this.run(now);
        const sel = (port >> 8) & 0x0F;
        if (sel === 0x0C) {
            const r = port >> 12;
            if (r < 8) {
                const c = this.ch[r >> 1], v = (r & 1) ? c.count : c.addr;
                const out = this.flip ? v >> 8 : v & 0xFF;
                this.flip = !this.flip;
                return out;
            }
            if (r === 8) {
                let req = 0;
                for (let c = 0; c < 4; c++) if (this.ch[c].req) req |= 0x10 << c;
                const s = this.status | req;
                this.status = 0;                             // the TC bits clear when read
                return s;
            }
            if (r === 0x0D) return this.temp;
            return 0xFF;
        }
        if (sel === 0x0D || sel === 0x0E) {
            const r = (port >> 14) & 3;
            return r < 3 ? this.timers[sel - 0x0D][r].read(now) : 0xFF;
        }
        if (sel === 0x07 && (port >> 12) === 0x0F) return this.vector(false);
        return null;
    }

    _dmaWrite(r, v, now) {
        if (r < 8) {
            const c = this.ch[r >> 1];
            const set = (old) => this.flip ? (old & 0x00FF) | (v << 8) : (old & 0xFF00) | v;
            if (r & 1) { c.baseCount = set(c.baseCount); c.count = c.baseCount; }
            else { c.base = set(c.base); c.addr = c.base; }
            this.flip = !this.flip;
            return;
        }
        switch (r) {
            case 0x8: this.command = v; break;
            case 0x9: this.ch[v & 3].req = !!(v & 4); break;            // a software request
            case 0xA: this.mask = v & 4 ? this.mask | (1 << (v & 3)) : this.mask & ~(1 << (v & 3)); break;
            case 0xB: this.ch[v & 3].mode = v; break;
            case 0xC: this.flip = false; break;
            case 0xD: {                                                 // master clear
                const banks = this.ch.map(c => c.bank);
                this.ch.forEach((c, i) => Object.assign(c, { req: false, bank: banks[i] }));
                this.command = 0; this.status = 0; this.flip = false; this.mask = 0x0F; this.temp = 0;
                break;
            }
            case 0xE: this.mask = 0; break;
            case 0xF: this.mask = v & 0x0F; break;
        }
    }

    // a channel's DAC output: its sample at its volume about the middle
    _level(c) { return Math.max(0, Math.min(255, 0x80 + Math.round((this.sample[c] - 0x80) * this.volume[c] / 63))); }

    /**
     * Run the card up to `now` (absolute T-states): each timer pulse asks for
     * its channel, each request an unmasked channel has is a transfer.
     * Returns the T-states the transfers took from the CPU.
     */
    run(now) {
        let stolen = 0;
        for (;;) {
            // the earliest pulse due
            let c = -1, t = Infinity;
            for (let k = 0; k < 4; k++) { const n = this._timer(k).next; if (n < t) { t = n; c = k; } }
            // requests already standing go first, at once
            const standing = this.ch.findIndex((x, k) => x.req && !(this.mask >> k & 1));
            if (standing >= 0 && !(this.command & 4)) { stolen += this._transfer(standing, now); continue; }
            if (t > now) break;
            this._timer(c).advance();
            this.ch[c].req = true;
            if (!(this.mask >> c & 1) && !(this.command & 4)) stolen += this._transfer(c, t);
        }
        // the extra timers (counter 2): an interrupt each, when let through
        this.timers.forEach((chip, n) => {
            const k = chip[2];
            while (k.next <= now) {
                k.advance();
                if (n === 0 && (this.intMask & 2)) this.irq.t1 = true;
                if (n === 1 && (this.intMask & 4)) this.irq.t2 = true;
            }
        });
        return stolen;
    }

    // ---- interrupts ----
    // a request of the card's stands
    get irqPending() { return this.irq.eot || this.irq.t1 || this.irq.t2; }
    // the frame interrupt is masked (#F777 bit 3 set)
    get frameMasked() { return !!(this.intMask & 8); }
    // the vector as it stands, with the frame interrupt's bit
    vector(frame) {
        return 0x0F | (frame ? 0x80 : 0) | (this.irq.t2 ? 0 : 0x40) | (this.irq.t1 ? 0 : 0x20) | (this.irq.eot ? 0 : 0x10);
    }
    // the acknowledge: the vector on the bus, the requests cleared
    ack(frame) {
        const v = this.vector(frame);
        this.irq.eot = this.irq.t1 = this.irq.t2 = false;
        return v;
    }

    // one single-mode transfer for channel c at time t
    _transfer(c, t) {
        const ch = this.ch[c];
        ch.req = false;
        const type = (ch.mode >> 2) & 3;                 // 0 verify, 1 write, 2 read
        if (type === 2) {
            const page = this.ram((ch.bank << 2) | (ch.addr >> 14));
            this.sample[c] = page ? page[ch.addr & 0x3FFF] : 0xFF;
            this.temp = this.sample[c];
            this.onLevel(c, this._level(c), t);
        }
        ch.addr = (ch.addr + ((ch.mode & 0x20) ? -1 : 1)) & 0xFFFF;
        if (ch.count === 0) {                            // terminal count
            this.status |= 1 << c;
            if (this.intMask & 1) this.irq.eot = true;
            if (ch.mode & 0x10) { ch.addr = ch.base; ch.count = ch.baseCount; }
            else { ch.count = 0xFFFF; this.mask |= 1 << c; }
        } else ch.count--;
        return USC_STEAL;
    }
}

