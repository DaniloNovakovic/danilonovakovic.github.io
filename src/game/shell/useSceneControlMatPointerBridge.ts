import { useCallback, useEffect, useReducer, useRef, type PointerEvent, type RefObject } from 'react';
import { bridgeActions, type SceneControlPointerEventKind } from '@/game/bridge/store';
import { GAME_DESIGN_HEIGHT, GAME_DESIGN_WIDTH } from '@/game/sharedSceneRuntime/designSize';
import type { SceneId } from '@/game/scenes/sceneIds';
import { reduceControlMatDragIndicator } from '@/shared/ui';

interface UseSceneControlMatPointerBridgeOptions {
  disabled: boolean;
  frameRef: RefObject<HTMLElement | null>;
  ownerSceneId: SceneId;
  showPointerVisual?: boolean;
}

// Fallow scores one cognitive point per hook call; the branching here is ~2. The remaining hooks are
// the pointer handlers React needs as stable callbacks, so splitting further would only scatter them.
// fallow-ignore-next-line complexity
export function useSceneControlMatPointerBridge({
  disabled,
  frameRef,
  ownerSceneId,
  showPointerVisual = false
}: UseSceneControlMatPointerBridgeOptions) {
  const activePointerIdRef = useRef<number | null>(null);
  const activePointerTargetRef = useRef<HTMLElement | null>(null);
  const lastPointerEventRef = useRef<SceneControlPointerEventSnapshot | null>(null);
  const {
    clear: clearPointerVisual,
    showAt: showPointerVisualAt,
    state: pointerVisual
  } = useControlMatPointerVisual(showPointerVisual);

  const dispatchPointer = useCallback(
    (kind: SceneControlPointerEventKind, event: SceneControlPointerEventSnapshot) => {
      const frame = frameRef.current;
      if (!frame) return;
      const rect = frame.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const designPoint = mapClientPointToEnvelopedDesignPoint({
        clientX: event.clientX,
        clientY: event.clientY,
        rect
      });

      bridgeActions.dispatchSceneControlPointerEvent(ownerSceneId, {
        kind,
        pointerId: event.pointerId,
        timestamp: event.timeStamp,
        x: designPoint.x,
        y: designPoint.y
      });
    },
    [frameRef, ownerSceneId]
  );

  const dispatchActiveMove = useCallback(
    (event: SceneControlPointerEventSnapshot) => {
      if (activePointerIdRef.current !== event.pointerId) return;
      dispatchPointer('move', event);
    },
    [dispatchPointer]
  );
  const { cancel: cancelPendingMove, schedule: scheduleMove } = useAnimationFrameCoalescer(dispatchActiveMove);

  const forgetActivePointer = useCallback(() => {
    activePointerIdRef.current = null;
    activePointerTargetRef.current = null;
    lastPointerEventRef.current = null;
    clearPointerVisual();
  }, [clearPointerVisual]);

  const dispatchActivePointerCancel = useCallback(() => {
    const pointerId = activePointerIdRef.current;
    if (pointerId === null) return;
    cancelPendingMove();
    const event = lastPointerEventRef.current;
    if (event && event.pointerId === pointerId) {
      dispatchPointer('cancel', event);
    }
    releasePointerCapture(activePointerTargetRef.current, pointerId);
    forgetActivePointer();
  }, [cancelPendingMove, dispatchPointer, forgetActivePointer]);

  useEffect(() => {
    if (disabled) {
      dispatchActivePointerCancel();
    }
  }, [disabled, dispatchActivePointerCancel]);

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (disabled || shouldIgnoreControlMatEvent(event.target)) return;
      const eventSnapshot = readPointerEventSnapshot(event);
      activePointerIdRef.current = event.pointerId;
      activePointerTargetRef.current = event.currentTarget;
      lastPointerEventRef.current = eventSnapshot;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      showPointerVisualAt('begin', event);
      cancelPendingMove();
      dispatchPointer('down', eventSnapshot);
    },
    [cancelPendingMove, disabled, dispatchPointer, showPointerVisualAt]
  );

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (disabled || activePointerIdRef.current !== event.pointerId) return;
      const eventSnapshot = readPointerEventSnapshot(event);
      lastPointerEventRef.current = eventSnapshot;
      showPointerVisualAt('move', event);
      scheduleMove(eventSnapshot);
    },
    [disabled, scheduleMove, showPointerVisualAt]
  );

  const endPointer = useCallback(
    (kind: 'up' | 'cancel', event: PointerEvent<HTMLElement>) => {
      if (activePointerIdRef.current !== event.pointerId) return;
      const eventSnapshot = readPointerEventSnapshot(event);
      cancelPendingMove();
      if (!disabled) {
        dispatchPointer(kind, eventSnapshot);
      }
      forgetActivePointer();
      releasePointerCapture(event.currentTarget, event.pointerId);
    },
    [cancelPendingMove, disabled, dispatchPointer, forgetActivePointer]
  );

  const onPointerUp = useCallback((event: PointerEvent<HTMLElement>) => endPointer('up', event), [endPointer]);
  const onPointerCancel = useCallback((event: PointerEvent<HTMLElement>) => endPointer('cancel', event), [endPointer]);

  return {
    onPointerCancel,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    pointerVisual: disabled || !showPointerVisual ? null : pointerVisual
  };
}

/** The optional drag indicator under the finger; cleared whenever it is switched off. */
function useControlMatPointerVisual(enabled: boolean) {
  const [state, dispatch] = useReducer(reduceControlMatDragIndicator, null);

  useEffect(() => {
    if (!enabled) dispatch({ type: 'clear' });
  }, [enabled]);

  const showAt = useCallback(
    (type: 'begin' | 'move', event: PointerEvent<HTMLElement>) => {
      if (enabled) dispatch({ point: readControlMatPoint(event), type });
    },
    [enabled]
  );
  const clear = useCallback(() => dispatch({ type: 'clear' }), []);

  return { clear, showAt, state };
}

/** Delivers only the latest scheduled value, once per animation frame; pending work is dropped on unmount. */
function useAnimationFrameCoalescer<T>(flush: (value: T) => void) {
  const pendingRef = useRef<{ value: T } | null>(null);
  const frameRef = useRef<number | null>(null);

  const cancel = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    pendingRef.current = null;
  }, []);

  const flushPending = useCallback(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    frameRef.current = null;
    if (pending) flush(pending.value);
  }, [flush]);

  const schedule = useCallback(
    (value: T) => {
      pendingRef.current = { value };
      if (frameRef.current !== null) return;
      frameRef.current = requestAnimationFrame(flushPending);
    },
    [flushPending]
  );

  useEffect(() => cancel, [cancel]);

  return { cancel, schedule };
}

function readControlMatPoint(event: PointerEvent<HTMLElement>): { x: number; y: number } {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}

interface SceneControlPointerEventSnapshot {
  clientX: number;
  clientY: number;
  pointerId: number;
  timeStamp: number;
}

interface ClientPointToDesignPointInput {
  clientX: number;
  clientY: number;
  rect: DOMRect;
}

function readPointerEventSnapshot(event: PointerEvent<HTMLElement>): SceneControlPointerEventSnapshot {
  return {
    clientX: event.clientX,
    clientY: event.clientY,
    pointerId: event.pointerId,
    timeStamp: event.timeStamp
  };
}

function mapClientPointToEnvelopedDesignPoint({ clientX, clientY, rect }: ClientPointToDesignPointInput): {
  x: number;
  y: number;
} {
  const scale = Math.max(rect.width / GAME_DESIGN_WIDTH, rect.height / GAME_DESIGN_HEIGHT);
  const visibleWidth = rect.width / scale;
  const visibleHeight = rect.height / scale;
  const cropX = (GAME_DESIGN_WIDTH - visibleWidth) / 2;
  const cropY = (GAME_DESIGN_HEIGHT - visibleHeight) / 2;

  return {
    x: cropX + ((clientX - rect.left) / rect.width) * visibleWidth,
    y: cropY + ((clientY - rect.top) / rect.height) * visibleHeight
  };
}

function releasePointerCapture(target: HTMLElement | null, pointerId: number): void {
  try {
    target?.releasePointerCapture?.(pointerId);
  } catch {
    // Pointer capture may already be gone if the browser canceled the gesture first.
  }
}

function shouldIgnoreControlMatEvent(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('button,a,input,select,textarea,[role="button"],[data-scene-control-ignore="true"]'));
}
