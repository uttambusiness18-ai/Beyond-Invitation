type ScrollLock = { count: number; restore: () => void };
const locks = new WeakMap<Document, ScrollLock>();

/** Overlapping cart/checkout transitions share one lock and restore original styles. */
export function lockBodyScroll(): () => void {
  const documentNode = document;
  let lock = locks.get(documentNode);
  if (!lock) {
    const body = documentNode.body;
    const overflow = body.style.getPropertyValue("overflow");
    const overflowPriority = body.style.getPropertyPriority("overflow");
    const padding = body.style.getPropertyValue("padding-right");
    const paddingPriority = body.style.getPropertyPriority("padding-right");
    const scrollbar = Math.max(
      0,
      window.innerWidth - documentNode.documentElement.clientWidth,
    );
    if (scrollbar > 0) {
      body.style.setProperty(
        "padding-right",
        `${(parseFloat(getComputedStyle(body).paddingRight) || 0) + scrollbar}px`,
      );
    }
    body.style.setProperty("overflow", "hidden");
    lock = {
      count: 0,
      restore() {
        if (overflow)
          body.style.setProperty("overflow", overflow, overflowPriority);
        else body.style.removeProperty("overflow");
        if (padding)
          body.style.setProperty("padding-right", padding, paddingPriority);
        else body.style.removeProperty("padding-right");
      },
    };
    locks.set(documentNode, lock);
  }
  lock.count += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    lock.count -= 1;
    if (lock.count === 0) {
      lock.restore();
      locks.delete(documentNode);
    }
  };
}
