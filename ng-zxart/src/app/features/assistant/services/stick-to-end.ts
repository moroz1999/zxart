/** How far short of the end the reader still counts as at it: fractional scrolling stops a few pixels away. */
const TOLERANCE_PX = 16;

/** The reader sees the end of a scrolled conversation, so what comes next should stay in sight. */
export function isAtEnd(element: Pick<HTMLElement, 'scrollTop' | 'scrollHeight' | 'clientHeight'>): boolean {
  return element.scrollHeight - element.scrollTop - element.clientHeight <= TOLERANCE_PX;
}
