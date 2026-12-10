// Flight Home (OB5): the rules, pure TypeScript. `src/game/realWorld/flight/` draws them.
export {
  bubbleSeenAt,
  droneSeenAt,
  podSeenAt,
  saucerSeenAt,
  shipOutcome,
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  tryAgain,
  type Bolt,
  type Bubble,
  type Flight,
  type FlightEvent,
  type FlightInput,
  type FlightPhase,
  type Saucer,
  type ShipOutcome
} from './flight';
export {
  FLIGHT_HOME,
  slotAt,
  sweepPath,
  type Dive,
  type FlightPlan,
  type SearchlightPlan,
  type Vec,
  type WaveName
} from './flightPlan';
export { beamSeenAt, coneSeenAt, searchlightSeenAt, type Searchlight } from './searchlight';
// Getting hit is OB4's meter.
export { hurtLevel, type Hurt } from '../shootBack';
