// Flight Home (OB5): the takeover's second stage, its own lazy chunk (ADR-0007, Act 5 amendment).
export {
  bootFlightHome,
  type FlightCallbacks,
  type FlightHandle,
  type FlightOptions,
  type StageResults
} from './bootFlightHome';
export type { ShipOutcome } from '@/game/core/realWorld/flight';
