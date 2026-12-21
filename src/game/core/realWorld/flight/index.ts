// Flight Home (OB5): the rules, pure TypeScript. `src/game/realWorld/flight/` draws them.
export {
  bubbleSeenAt,
  droneSeenAt,
  nextStage,
  podSeenAt,
  saucerSeenAt,
  shipOutcome,
  SHIP_SKIPPED,
  startFlight,
  stepFlight,
  tryAgain,
  type Bubble,
  type FlightCheckpoint,
  type Flight,
  type FlightEvent,
  type FlightInput,
  type FlightPhase,
  type Impact,
  type Saucer,
  type ShipOutcome
} from './flight';
export {
  diverAt,
  FLIGHT_HOME,
  slotAt,
  sweepPath,
  type BossName,
  type DanilosShot,
  type Dive,
  type Enemy,
  type EnemyShot,
  type FlightPlan,
  type LandmarkName,
  type PatternName,
  type PowerUpKind,
  type ProjectileKind,
  type SearchlightPlan,
  type SpacePlan,
  type StageName,
  type Vec,
  type WaveName,
  type WeaponName
} from './flightPlan';
export {
  holdFire,
  lanesThrough,
  paceOf,
  volleyShots,
  windUpsSeen,
  type Lane,
  type Shooter,
  type Volley,
  type WindUp
} from './patterns';
export { flyProjectiles, type Projectile } from './projectiles';
export { endingAt, storyStopOf, type FlightStoryStop } from './ending';
export { earthSizeAt } from './home';
export { buddySeenAt, POWER_UP_KINDS, powerUpSeenAt, type Drop, type PowerUps } from './powerUps';
export { owned, volley, WEAPONS, type Arsenal, type WeaponDrop } from './weapons';
export { bossSeenAt, launchAt, type Boss } from './boss';
export {
  beamsSeen,
  cycleAt,
  emitterAt,
  hangarAt,
  isDark,
  mothershipAt,
  scoopSeenAt,
  type BeamPhase,
  type BeamSeen,
  type Mothership,
  type Scoop
} from './mothership';
export {
  armsAt,
  firstWave,
  mostOf,
  runOf,
  stagePlanOf,
  stageStart,
  waveIn,
  waveOf,
  type RunWave,
  type StageStats
} from './stages';
export { beamSeenAt, coneSeenAt, searchlightSeenAt, type Searchlight } from './searchlight';
export { chunksSeen, nebulaSightOf, spaceOf, type ChunkSeen, type HazardEvent } from './space';
// Getting hit is OB4's meter.
export { hurtLevel, type Hurt } from '../shootBack';
