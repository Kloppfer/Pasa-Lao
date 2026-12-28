// Swallows the second tap of a double tap when the first one has just changed what is under the finger.
const PAUSE_MS = 350;
let changedAt = -Infinity;

// Call after every change of the view, the exercise or the feedback.
export function ignoreTaps(): void {
  changedAt = performance.now();
}

// Clicks from the keyboard and from screen readers have detail 0 and always pass.
export function isStrayTap(event: Pick<UIEvent, 'detail' | 'timeStamp'>, since = changedAt): boolean {
  return event.detail !== 0 && event.timeStamp - since < PAUSE_MS;
}

export function guardTaps(root: HTMLElement): void {
  root.addEventListener(
    'click',
    (event) => {
      if (!isStrayTap(event)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true },
  );
}
