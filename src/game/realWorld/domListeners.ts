export interface DomListeners {
  /** Listen for `type` on `target` until `removeAll()` (`options`: e.g. not passive, to stop a wheel scrolling the page). */
  on<E extends Event>(
    target: EventTarget,
    type: string,
    handler: (event: E) => void,
    options?: AddEventListenerOptions
  ): void;
  removeAll(): void;
}

/** The DOM listeners an input module adds, kept so its `dispose()` takes every one off. */
export function createDomListeners(): DomListeners {
  const listeners: Array<[EventTarget, string, EventListener]> = [];
  return {
    on(target, type, handler, options) {
      target.addEventListener(type, handler as EventListener, options);
      listeners.push([target, type, handler as EventListener]);
    },
    removeAll() {
      for (const [target, type, handler] of listeners) target.removeEventListener(type, handler);
      listeners.length = 0;
    }
  };
}
