export interface DomListeners {
  /** Listen for `type` on `target` until `removeAll()`. */
  on<E extends Event>(target: EventTarget, type: string, handler: (event: E) => void): void;
  removeAll(): void;
}

/** The DOM listeners an input module adds, kept so its `dispose()` takes every one off. */
export function createDomListeners(): DomListeners {
  const listeners: Array<[EventTarget, string, EventListener]> = [];
  return {
    on(target, type, handler) {
      target.addEventListener(type, handler as EventListener);
      listeners.push([target, type, handler as EventListener]);
    },
    removeAll() {
      for (const [target, type, handler] of listeners) target.removeEventListener(type, handler);
      listeners.length = 0;
    }
  };
}
