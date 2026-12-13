import {EmulatorType} from '../engines/emulator-engine';

/** Name and home page of the emulator behind an emulator type, credited in the dialog. */
export interface EmulatorHomepage {
  readonly name: string;
  readonly url: string;
}

const MAME: EmulatorHomepage = {
  name: 'MAME',
  url: 'https://www.mamedev.org/',
};

/** `null` until the project the emulator comes from is known. */
export const EMULATOR_HOMEPAGES: Record<EmulatorType, EmulatorHomepage | null> = {
  zx81: {name: 'JtyOne', url: 'https://github.com/hammingweight/zx81-javascript-emulator'},
  tsconf: MAME,
  samcoupe: MAME,
  zxnext: MAME,
  atm: MAME,
  profi: MAME,
  pentevo: MAME,
  sprinter: MAME,
  zxm8: {name: 'ZX-M8XXX', url: 'https://github.com/Bedazzle/ZX-M8XXX'},
};
