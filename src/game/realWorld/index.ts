// The real world's only entry: the shell loads it with a dynamic import (ADR-0007).
export {
  bootRealWorld,
  type RealWorldCallbacks,
  type RealWorldHandle,
  type RealWorldOptions,
  type RealWorldText
} from './bootRealWorld';
export type { StoryStopId } from '@/game/core/realWorld';
