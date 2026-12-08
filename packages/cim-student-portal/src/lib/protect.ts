// Makes copying and saving the site's contents harder for the ordinary visitor. It is a deterrent,
// not a lock: a browser always lets a determined person open its tools or photograph the screen.

const typing = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable="true"], .allow-copy'));

/** True for the key presses that save, view the source of, or inspect a page. */
export function isBlockedKey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>, printable = false) {
  const key = e.key.toLowerCase();
  if (key === 'f12') return true;
  const mod = e.ctrlKey || e.metaKey;
  if (!mod) return false;
  if ((e.shiftKey || e.altKey) && ['i', 'j', 'c'].includes(key)) return true;
  if (key === 'p') return !printable;
  return key === 's' || key === 'u';
}

export function protectContent(doc: Document = document) {
  const stop = (e: Event) => {
    if (!typing(e.target)) e.preventDefault();
  };
  for (const name of ['contextmenu', 'copy', 'cut', 'dragstart']) doc.addEventListener(name, stop, true);
  doc.addEventListener(
    'keydown',
    (e) => {
      // Invoices and certificates are meant to be printed
      if (isBlockedKey(e, Boolean(doc.querySelector('.print-sheet')))) e.preventDefault();
    },
    true,
  );
  doc.documentElement.classList.add('protected');
}
