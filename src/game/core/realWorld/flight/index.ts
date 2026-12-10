// Flight Home (OB5): the rules, pure TypeScript. `src/game/realWorld/flight/` draws them.
export {
  droneSeenAt,
  shipOutcome,
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  tryAgain,
  type Bolt,
  type Flight,
  type FlightEvent,
  type FlightInput,
  type FlightPhase,
  type ShipOutcome
} from './flight';
export { FLIGHT_HOME, sweepPath, type FlightPlan, type Vec } from './flightPlan';
// Getting hit is OB4's meter.
export { hurtLevel, type Hurt } from '../shootBack';
