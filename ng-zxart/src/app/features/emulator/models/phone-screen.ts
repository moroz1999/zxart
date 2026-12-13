/**
 * A phone: a touch screen too small for the emulator to share it with a
 * dialog — narrower than a laptop, or as low as a phone held sideways.
 */
export const PHONE_SCREEN_QUERY =
  '(pointer: coarse) and (max-width: 991.98px), (pointer: coarse) and (max-height: 575.98px)';

export function isPhoneScreen(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(PHONE_SCREEN_QUERY).matches;
}
