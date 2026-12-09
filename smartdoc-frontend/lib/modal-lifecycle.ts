const locks = new WeakMap<Document, { count: number; overflow: string }>();

/** Keep scrolling locked until the last nested modal has released its lock. */
export function lockModalScroll(document: Document) {
  const lock = locks.get(document) || { count: 0, overflow: document.body.style.overflow };
  lock.count++;
  locks.set(document, lock);
  document.body.style.overflow = "hidden";
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--lock.count === 0) {
      document.body.style.overflow = lock.overflow;
      locks.delete(document);
    }
  };
}
