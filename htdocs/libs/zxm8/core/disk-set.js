/**
 * ZX-M8XXX - a set of disks, for a game or a program on more than one
 * @license GPL-3.0
 *
 * No looking into the disks: their order is their names'. A name in the
 * TOSEC way - "NetWalk (1998) (Disk 1 of 3).trd", "(Side B)" - gives its
 * place; the rest go after them, in their names' order (numbers by their
 * value: s2 before s10). For any machine: the page keeps the set and swaps
 * the disk in its drive.
 *
 *   orderDisks(['g (Disk 2 of 2).mgt', 'g (Disk 1 of 2).mgt'])  // by place
 *   diskLabel('g (Disk 2 of 2).mgt')                         // 'Disk 2 of 2'
 */

const PLACE = /\((?:disk|disc)\s*(\d+)(?:\s*of\s*(\d+))?\)|\(side\s*([a-z])\)/gi;

// a disk's place in its set from its name: [disk, side] (side 0 for none), or null
export function diskPlace(name) {
    let disk = null, side = 0;
    for (const m of String(name).matchAll(PLACE)) {
        if (m[1]) disk = +m[1];
        else side = m[3].toLowerCase().charCodeAt(0) - 96;
    }
    return disk === null && !side ? null : [disk ?? 0, side];
}

// what to call it in the set: "Disk 2 of 3", "Side B", else its name
export function diskLabel(name) {
    const base = String(name).split(/[\\/]/).pop();
    const parts = [...base.matchAll(PLACE)].map(m => m[0].slice(1, -1));
    return parts.length ? parts.join(' ') : base;
}

// numbers by their value, punctuation not counted (s1 before s_hd-boot)
const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base', ignorePunctuation: true });

// names (or items with .name) in the set's order
export function orderDisks(items) {
    const nameOf = (x) => (typeof x === 'string' ? x : x.name).split(/[\\/]/).pop();
    return [...items].sort((a, b) => {
        const pa = diskPlace(nameOf(a)), pb = diskPlace(nameOf(b));
        if (pa && pb) return pa[0] - pb[0] || pa[1] - pb[1] || natural.compare(nameOf(a), nameOf(b));
        if (pa || pb) return pa ? -1 : 1;
        return natural.compare(nameOf(a), nameOf(b));
    });
}
