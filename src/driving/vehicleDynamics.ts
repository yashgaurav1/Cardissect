import type { DrivingVehicleConfig } from './vehicleConfig';
import { dragForce, launchShare, rollingForce, rpmAt, wheelForce } from './powertrain';
import { projectOntoTrack, type TrackDefinition } from './trackModel';
import { createZeroDamage, type VehicleControlInput, type VehicleDynamicState } from './vehicleState';

export * from './vehicleState';

const G = 9.81;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Slip angle where the tyre pulls hardest, front and rear. The rear peaks a little sooner and higher, so a car pushes wide before it spins. */
const PEAK = { front: 0.115, rear: 0.105 };
const CURVE = 1.4;

/** Sideways pull as a share of the most the tyre has: climbs steeply, peaks, then falls away gently. */
function tyrePull(slip: number, peak: number): number {
  return Math.sin(CURVE * Math.atan((Math.tan(Math.PI / 2 / CURVE) * slip) / peak));
}

/** Sideways grip over the real tyre's: it comes in with speed, so the car stays calm at walking pace and turns hard where corners need it. */
export const extraGrip = (cfg: DrivingVehicleConfig, speedMS: number) => 1 + (cfg.cornerGrip - 1) * clamp((speedMS - 7) / 13, 0.15, 1);

/** The most the front wheels can usefully turn at a speed: the corner the tyres can hold, plus their best slip angle. */
export function steerLimit(cfg: DrivingVehicleConfig, speedMS: number): number {
  const v2 = Math.max(1, speedMS * speedMS);
  return Math.min((cfg.maxSteerDeg * Math.PI) / 180, (cfg.wheelbaseM * cfg.tyreMu * extraGrip(cfg, speedMS) * G) / v2 + PEAK.front * 1.05);
}

/** Changes gear, or keeps a change going. Returns the share of drive that gets through. */
function gearbox(s: VehicleDynamicState, cfg: DrivingVehicleConfig, u: number, throttle: number, h: number): number {
  const last = cfg.gearRatios.length;
  const here = rpmAt(cfg, s.gear, u);
  if (s.shiftLeftS <= 0 && last > 1) {
    const below = s.gear > 1 ? rpmAt(cfg, s.gear - 1, u) : Infinity;
    const up = s.gear < last && here > cfg.redlineRPM * (throttle > 0.5 ? 0.975 : 0.62 + throttle * 0.5);
    const down = below < cfg.redlineRPM * (throttle > 0.8 ? 0.8 : s.brake > 0.1 ? 0.74 : 0.5) * (s.gear === 2 ? 0.66 : 1); // first gear is for hairpins and starts
    if (!s.manualGears && (up || down)) {
      s.gear += up ? 1 : -1;
      s.shiftLeftS = cfg.shiftTimeS;
    } else if (s.manualGears && s.gear > 1 && here < cfg.idleRPM * 1.1) s.gear -= 1; // never stall
  }
  s.shiftLeftS = Math.max(0, s.shiftLeftS - h);
  return s.shiftLeftS > 0 ? 0.08 : 1;
}

/** One slice of time: engine, tyres on two axles, body, then the road and its barriers. */
function slice(s: VehicleDynamicState, input: VehicleControlInput, cfg: DrivingVehicleConfig, track: TrackDefinition, h: number): void {
  const [fx, fz] = [Math.sin(s.yaw), Math.cos(s.yaw)];
  const [lx, lz] = [fz, -fx]; // towards the driver's left
  const u = s.vx * fx + s.vz * fz;
  const v = s.vx * lx + s.vz * lz;
  const speed = Math.hypot(u, v);
  const road = projectOntoTrack(track, s.x, s.z);
  const off = Math.abs(road.lateral);
  s.surface = off > track.roadHalfM + 1 ? 'grass' : off > track.roadHalfM - 0.1 ? 'kerb' : 'asphalt';

  const { throttle, brake, handbrake } = s;
  const backing = s.engineRunning && throttle < 0.1 && (u < -0.3 || (u < 0.6 && brake > 0.2));

  // Weight on each axle: at rest, plus what braking and pulling move, plus the wings
  const front = cfg.frontWeightPct / 100;
  const [a, b] = [cfg.wheelbaseM * (1 - front), cfg.wheelbaseM * front]; // centre of mass to each axle
  const wings = cfg.downforceMaxKG * G * Math.min(1.4, ((speed * 3.6) / 285) ** 2);
  const moved = (cfg.massKG * s.longG * G * cfg.cgHeightM) / cfg.wheelbaseM;
  const loadF = Math.max(cfg.massKG * G * 0.12, cfg.massKG * G * front + wings * 0.42 - moved);
  const loadR = Math.max(cfg.massKG * G * 0.12, cfg.massKG * G * (1 - front) + wings * 0.58 + moved);
  const grip = cfg.tyreMu * (s.surface === 'grass' ? 0.5 : s.surface === 'kerb' ? 0.95 : 1) * (1 - s.damage.suspension * 0.12);
  const [holdF, holdR] = [grip * loadF, grip * 1.1 * loadR];
  const extra = extraGrip(cfg, speed); // over the real tyre, sideways and under braking only
  const sport = cfg.cornerGrip > 1;

  // Steering. When the tail steps out the wheel eases towards the slide, as a driver's hands would
  const drift = speed > 4 && u > 0 ? Math.atan2(v, u) : 0;
  const catching = Math.sign(drift) * Math.max(0, Math.abs(drift) - 0.07) * (handbrake ? 0.2 : 0.75);
  const most = (cfg.maxSteerDeg * Math.PI) / 180;
  let wanted = clamp(clamp(input.steer, -1, 1) * steerLimit(cfg, speed) + catching + s.damage.alignmentPullRad, -most, most);
  // Against a rail the wheel cannot turn any further into it
  if (off > road.sample.barrierHalf - SIDE_M - 0.05 && wanted * road.lateral < 0) wanted *= 0.15;
  s.steerAngleRad += (wanted - s.steerAngleRad) * Math.min(1, h * 16);

  const roll = Math.max(3, Math.abs(u));
  const slipF = Math.atan2(v + a * s.yawRate, roll) - s.steerAngleRad * Math.sign(u || 1);
  const slipR = Math.atan2(v - b * s.yawRate, roll);
  s.slipFront = Math.min(3, Math.abs(slipF) / PEAK.front) * Math.min(1, speed / 6);
  s.slipRear = Math.min(3, Math.abs(slipR) / PEAK.rear) * Math.min(1, speed / 6);
  const pullF = tyrePull(slipF, PEAK.front);
  const pullR = tyrePull(slipR, PEAK.rear);

  // Drive
  let push = 0;
  if (backing) {
    s.gear = 0;
    push = u > -11 ? -brake * cfg.massKG * 3.2 : 0;
  } else if (s.engineRunning) {
    if (s.gear === 0) s.gear = 1;
    const through = gearbox(s, cfg, u, throttle, h);
    const nearTop = clamp((cfg.topSpeedKMH / 3.6 - u) / 1.2, 0, 1);
    push = wheelForce(cfg, s.gear, u, throttle) * launchShare(cfg.launchScale, u) * through * nearTop * (1 - Math.min(0.28, s.damage.front * 0.16 + s.damage.suspension * 0.14));
    // In sport the engine eases while the front tyres are at their limit, so a held throttle does not carry the car wide
    if (sport && !handbrake && u > 12) push *= 1 - 0.8 * Math.min(1, (u - 12) / 8) * clamp((Math.abs(slipF) / PEAK.front - 0.7) / 0.5, 0, 1);
    if (throttle < 0.04 && u > 2) push = -cfg.massKG * (cfg.powertrain === 'EV' ? 1.1 : 0.35 + (0.5 * s.rpm) / cfg.redlineRPM);
  }
  const toFront = cfg.drivetrain === 'FWD' ? 1 : cfg.drivetrain === 'AWD' ? 0.4 : 0;
  if (u < -0.5 && throttle > 0.1) push = cfg.massKG * 8; // rolling back: the throttle first brings the car to rest
  let alongF = push * toFront;
  let alongR = push * (1 - toFront);
  // Traction control: what the tyre is not using to corner. The launch fit applies here too, or quick cars could never match their figures
  const spare = (pull: number) => Math.sqrt(Math.max(0.12, 1 - (pull * 0.92) ** 2));
  const launch = launchShare(cfg.launchScale, u);
  const [mostF, mostR] = [holdF * spare(pullF) * launch * 0.98, holdR * spare(pullR) * launch * 0.98];
  if (alongF > mostF || alongR > mostR) s.tcActive = throttle > 0.1;
  alongF = Math.min(alongF, mostF);
  alongR = Math.min(alongR, mostR);

  if (!backing && brake > 0 && Math.abs(u) > 0.05) {
    const ask = brake * 1.08 * Math.sign(u);
    const bite = 1 + (extra - 1) * 0.45;
    if (brake > 0.92 && speed > 8) s.absActive = true;
    alongF -= Math.min(Math.abs(ask), 0.96) * Math.sign(u) * holdF * bite * Math.max(0.55, spare(pullF));
    alongR -= Math.min(Math.abs(ask), 0.62) * Math.sign(u) * holdR * bite * Math.max(0.2, spare(pullR));
  }
  if (handbrake && speed > 0.3) alongR = -Math.sign(u) * holdR * 0.7;

  // Each tyre shares its grip between the two directions. In sport the wheel still answers while the driver brakes
  const least = sport ? 0.62 : 0.1;
  const left = (along: number, hold: number) => Math.sqrt(Math.max(least, 1 - Math.min(1, Math.abs(along) / Math.max(1, hold * Math.max(1, launch))) ** 2));
  const sideF = -pullF * holdF * extra * left(alongF, holdF);
  const sideR = -pullR * holdR * extra * left(alongR, holdR) * (handbrake ? 0.45 : 1);

  const scrub = s.surface === 'grass' ? cfg.massKG * 1.5 * Math.min(1, speed / 5) * Math.sign(u) : 0;
  const along = alongF * Math.cos(s.steerAngleRad) + alongR - sideF * Math.sin(s.steerAngleRad) - dragForce(cfg, u) - rollingForce(cfg) * Math.tanh(u * 2) - scrub - cfg.massKG * G * road.sample.slope * (fx * road.sample.tx + fz * road.sample.tz);
  const across = sideF * Math.cos(s.steerAngleRad) + sideR + alongF * Math.sin(s.steerAngleRad);
  const [ax, ay] = [along / cfg.massKG, across / cfg.massKG];

  s.vx += (ax * fx + ay * lx) * h;
  s.vz += (ax * fz + ay * lz) * h;
  s.yawRate += ((a * sideF * Math.cos(s.steerAngleRad) - b * sideR) / (cfg.massKG * a * b * (sport ? 0.9 : 1.08))) * h;

  // Stability control: lets the car slide a little, then gathers it up. The handbrake switches it off
  if (!handbrake && speed > 6) {
    const limit = (1.12 * grip * extra * (G + wings / cfg.massKG)) / speed;
    if (Math.abs(s.yawRate) > limit) s.yawRate += (Math.sign(s.yawRate) * limit - s.yawRate) * Math.min(1, h * 7);
    if (Math.abs(drift) > 0.14) s.yawRate += (drift - Math.sign(drift) * 0.14) * 11 * h;
  }
  // A handbrake slide in sport swings out to an angle the driver can hold, never right round
  if (handbrake && sport && Math.abs(drift) > 0.5) s.yawRate += ((drift - Math.sign(drift) * 0.5) * 26 - s.yawRate * 3) * h;
  // Walking pace: wheels simply roll where they point
  const slow = 1 - clamp((Math.abs(u) - 2) / 3.5, 0, 1);
  if (slow > 0) {
    const k = slow * Math.min(1, h * 14);
    const rolling = (u * Math.tan(s.steerAngleRad)) / cfg.wheelbaseM;
    s.yawRate += (rolling - s.yawRate) * k;
    const side = s.vx * lx + s.vz * lz;
    const shift = (rolling * b - side) * k;
    s.vx += lx * shift;
    s.vz += lz * shift;
  }
  if (Math.hypot(s.vx, s.vz) < 0.12 && throttle < 0.05 && (brake < 0.05 || !s.engineRunning)) s.vx = s.vz = s.yawRate = 0;

  s.yaw += s.yawRate * h;
  s.x += s.vx * h;
  s.z += s.vz * h;
  s.distanceM += speed * h;
  s.wheelSpinRad += (u / cfg.wheelRadiusM) * h;

  // Engine speed on the dial
  const turning = backing ? cfg.idleRPM + (Math.abs(u) / 11) * 2600 : rpmAt(cfg, s.gear, u);
  const held = cfg.powertrain === 'EV' ? turning : Math.max(cfg.idleRPM, s.gear <= 1 && !backing ? cfg.redlineRPM * 0.42 * throttle : 0, turning);
  s.rpm = s.engineRunning ? s.rpm + (Math.min(cfg.redlineRPM, held) - s.rpm) * Math.min(1, h * (s.shiftLeftS > 0 ? 26 : 18)) : Math.max(0, s.rpm - 1800 * h);

  // The body leans and dives on its springs
  const ease = Math.min(1, h * 12);
  s.longG += (ax / G - s.longG) * ease;
  s.latG += (ay / G / extra - s.latG) * ease; // the body leans as the real car would
  const stiff = cfg.suspStiffness > 100000 ? 1.5 : 2.3;
  s.pitchRate += ((-s.longG * stiff - s.pitchDeg) * 130 - s.pitchRate * 13) * h;
  s.rollRate += ((s.latG * stiff - s.rollDeg) * 130 - s.rollRate * 13) * h;
  s.pitchDeg = clamp(s.pitchDeg + s.pitchRate * h, -5, 5);
  s.rollDeg = clamp(s.rollDeg + s.rollRate * h, -6, 6);

  meetBarrier(s, track, h);
}

/** Half a car's width, so paint meets the rail rather than the middle of the car. */
const SIDE_M = 0.95;

/** What rubbing along a rail takes off a car's speed each second, in m/s. */
const RAIL_DRAG = 7.5;

function meetBarrier(s: VehicleDynamicState, track: TrackDefinition, h: number): void {
  const road = projectOntoTrack(track, s.x, s.z);
  const sp = road.sample;
  s.y = sp.y;
  s.trackS = road.s;
  const facing = Math.sin(s.yaw) * sp.tx + Math.cos(s.yaw) * sp.tz;
  s.slopeRad = Math.atan(sp.slope) * facing;
  s.scrapeMS *= Math.exp(-12 * h);
  const wall = sp.barrierHalf - SIDE_M;
  if (Math.abs(road.lateral) <= wall) return;
  const side = Math.sign(road.lateral);
  s.x = sp.x + sp.nx * side * wall;
  s.z = sp.z + sp.nz * side * wall;
  const into = (s.vx * sp.nx + s.vz * sp.nz) * side;
  const rub = s.vx * sp.tx + s.vz * sp.tz;
  // The rail holds the flank, not the nose: a car pressed against it lies along it and slides
  const aim = Math.atan2(sp.tx * Math.sign(facing || 1), sp.tz * Math.sign(facing || 1)) - s.yaw;
  const askew = Math.atan2(Math.sin(aim), Math.cos(aim));
  if (Math.abs(askew) > 0.1) s.yaw += (askew - Math.sign(askew) * 0.1) * Math.min(1, h * 7) * Math.min(1, Math.abs(rub) / 5);
  if (into > 0) {
    const drag = Math.min(Math.abs(rub), RAIL_DRAG * Math.min(1, Math.abs(rub) / 9) * h) * Math.sign(rub); // at a crawl the car can always get free
    s.vx -= drag * sp.tx;
    s.vz -= drag * sp.tz;
    s.scrapeMS = Math.abs(rub);
    s.scrapeX = s.x + sp.nx * side * SIDE_M;
    s.scrapeZ = s.z + sp.nz * side * SIDE_M;
  }
  if (into <= 0.15) return;
  const bounce = Math.abs(sp.curvature) > 0.0065 ? 0.1 : 0.2; // tyre wall or steel rail
  s.vx -= (1 + bounce) * into * side * sp.nx;
  s.vz -= (1 + bounce) * into * side * sp.nz;
  // Scraping along costs speed in proportion to how hard the car leans on the rail
  const along = s.vx * sp.tx + s.vz * sp.tz;
  const lost = Math.min(Math.abs(along), into * 0.35) * Math.sign(along);
  s.vx -= lost * sp.tx;
  s.vz -= lost * sp.tz;
  // The rail turns the nose back along the road
  const way = Math.sign(along || facing || 1);
  const turn = Math.atan2(Math.sin(Math.atan2(sp.tx * way, sp.tz * way) - s.yaw), Math.cos(Math.atan2(sp.tx * way, sp.tz * way) - s.yaw));
  s.yawRate = s.yawRate * 0.5 + clamp(turn, -0.8, 0.8) * Math.min(3, 0.6 + into * 0.25);
  if (into <= Math.max(2.2, s.damage.lastImpactMS)) return;

  const severity = Math.min(0.6, (into - 2) / 30);
  const nose = (Math.sin(s.yaw) * sp.nx + Math.cos(s.yaw) * sp.nz) * side;
  const zone = nose > 0.45 ? 'front' : nose < -0.45 ? 'rear' : Math.sin(s.yaw) * sp.nz - Math.cos(s.yaw) * sp.nx > 0 === side > 0 ? 'right' : 'left';
  s.damage[zone] = Math.min(1, s.damage[zone] + severity);
  if (into > 9) {
    s.damage.suspension = Math.min(1, s.damage.suspension + severity * 0.6);
    s.damage.alignmentPullRad = clamp(s.damage.alignmentPullRad + (zone === 'left' ? -0.01 : 0.01) * severity, -0.02, 0.02);
  }
  s.damage.lastImpactMS = into;
  s.damage.lastImpactZone = zone;
}

/** A wheel's width past the kerb, measured at the middle of the car: beyond this all four wheels are off the road. */
const OFF_ROAD_M = 1.9;

/** Counts laps. Every checkpoint has to be passed in order, so a lap cannot be cut short; `before` is where the car was a moment ago. */
function countLap(s: VehicleDynamicState, track: TrackDefinition, before: number, raceTimeSec: number, totalLaps: number): void {
  if (s.lapCounts && Math.abs(projectOntoTrack(track, s.x, s.z).lateral) > track.roadHalfM + OFF_ROAD_M) s.lapCounts = false;
  const at = Math.floor(s.trackS * track.checkpointCount) % track.checkpointCount;
  // The first lap begins at the line itself, wherever the car was put down
  if (at === s.nextCheckpoint && (s.lapStarted || (before > 0.9 && s.trackS < 0.1))) {
    if (at === 0) {
      if (!s.lapStarted) s.lapStarted = true;
      else {
        s.lastLapSec = raceTimeSec - s.lapStartSec;
        s.lastLapCounts = s.lapCounts;
        if (s.lapCounts) s.bestLapSec = s.bestLapSec === null ? s.lastLapSec : Math.min(s.bestLapSec, s.lastLapSec);
        if (s.lap >= totalLaps && !s.finished) {
          s.finished = true;
          s.finishTimeSec = raceTimeSec;
        } else s.lap += 1;
      }
      s.lapStartSec = raceTimeSec;
      s.lapCounts = true;
    }
    s.nextCheckpoint = (at + 1) % track.checkpointCount;
  }
  s.progressScore = s.lapStarted ? s.lap - 1 + s.trackS : s.trackS - 1;
  // Just over the line but not yet counted, or rolled back behind it
  if (s.lapStarted && s.nextCheckpoint === 1 && s.trackS > 0.9) s.progressScore -= 1;
}

/** Moves the car on by `dt`, in slices of at most 1/120 s. */
export function stepVehicleDynamics(
  state: VehicleDynamicState,
  input: VehicleControlInput,
  cfg: DrivingVehicleConfig,
  track: TrackDefinition,
  dt: number,
  raceTimeSec: number,
  totalLaps = 2
): VehicleDynamicState {
  const s: VehicleDynamicState = { ...state, damage: { ...state.damage, lastImpactMS: 0 }, absActive: false, tcActive: false };
  s.throttle = s.engineRunning ? clamp(input.throttle, 0, 1) : 0;
  s.brake = clamp(input.brake, 0, 1);
  s.handbrake = !!input.handbrake;
  if (input.gearShift && s.gear > 0) {
    const next = clamp(s.gear + input.gearShift, 1, cfg.gearRatios.length);
    s.manualGears = true;
    if (next !== s.gear && rpmAt(cfg, next, s.speedMS) < cfg.redlineRPM) {
      s.gear = next;
      s.shiftLeftS = cfg.shiftTimeS;
    }
  }
  const slices = clamp(Math.ceil(dt * 120 - 1e-6), 1, 40);
  for (let k = 0; k < slices; k++) slice(s, input, cfg, track, dt / slices);
  countLap(s, track, state.trackS, raceTimeSec, totalLaps);

  // Heat and fuel
  const load = s.throttle * (s.rpm / Math.max(1, cfg.redlineRPM));
  const warm = s.engineRunning ? 84 + load * 16 - Math.min(8, s.speedMS * 0.12) : 45;
  s.engineTempC += (warm - s.engineTempC) * Math.min(1, dt * 0.15);
  s.oilTempC += (warm + 6 - s.oilTempC) * Math.min(1, dt * 0.09);
  if (s.engineRunning && s.throttle > 0.05) s.fuelPct = Math.max(0, s.fuelPct - (0.004 + load * 0.014) * dt);
  s.speedMS = Math.hypot(s.vx, s.vz);
  s.speedKMH = s.speedMS * 3.6;
  return s;
}

/** Each car is two discs, one over each axle; the pair that overlaps most decides the contact. Returns the closing speed in m/s. */
export function resolveCarCollision(a: VehicleDynamicState, b: VehicleDynamicState, massA: number, massB: number): number {
  if (Math.hypot(b.x - a.x, b.z - a.z) > 5) return 0;
  const [reach, wide] = [1.25, 1.95];
  let deepest = 0;
  let hit = { nx: 0, nz: 0, onA: 0, onB: 0 };
  for (const onA of [1, -1]) for (const onB of [1, -1]) {
    const dx = b.x + Math.sin(b.yaw) * reach * onB - a.x - Math.sin(a.yaw) * reach * onA;
    const dz = b.z + Math.cos(b.yaw) * reach * onB - a.z - Math.cos(a.yaw) * reach * onA;
    const gap = Math.max(1e-3, Math.hypot(dx, dz));
    if (wide - gap > deepest) {
      deepest = wide - gap;
      hit = { nx: dx / gap, nz: dz / gap, onA, onB };
    }
  }
  if (!deepest) return 0;
  // Cars deep inside each other are still pushed apart nose from tail, never through one another
  const [cx, cz] = [b.x - a.x, b.z - a.z];
  const apart = Math.hypot(cx, cz);
  if (apart > 0.01 && hit.nx * cx + hit.nz * cz < 0) {
    hit = { ...hit, nx: cx / apart, nz: cz / apart };
  }
  const { nx, nz, onA, onB } = hit;
  const shareA = massB / (massA + massB);
  a.x -= nx * deepest * shareA;
  a.z -= nz * deepest * shareA;
  b.x += nx * deepest * (1 - shareA);
  b.z += nz * deepest * (1 - shareA);
  const closing = -((b.vx - a.vx) * nx + (b.vz - a.vz) * nz);
  if (closing <= 0) return 0;
  const push = (1.25 * closing) / (1 / massA + 1 / massB);
  a.vx -= (push / massA) * nx;
  a.vz -= (push / massA) * nz;
  b.vx += (push / massB) * nx;
  b.vz += (push / massB) * nz;
  // A knock on a corner turns the car a little
  const twist = (s: VehicleDynamicState, on: number, sign: number) => { s.yawRate += clamp(sign * on * (nx * Math.cos(s.yaw) - nz * Math.sin(s.yaw)) * closing * 0.06, -0.6, 0.6); };
  twist(a, onA, -1);
  twist(b, onB, 1);
  if (closing > 2) {
    const severity = Math.min(0.45, (closing - 2) / 24);
    for (const [s, on] of [[a, onA], [b, onB]] as const) {
      const zone = on > 0 ? 'front' : 'rear';
      s.damage[zone] = Math.min(1, s.damage[zone] + severity);
      s.damage.lastImpactMS = Math.max(s.damage.lastImpactMS, closing);
      s.damage.lastImpactZone = zone;
    }
  }
  return closing;
}

/** Puts a car back in the middle of the road where it is, at rest and mended. In a lap against the clock that lap no longer counts. */
export function putOnTrack(s: VehicleDynamicState, track: TrackDefinition, keepLap: boolean): VehicleDynamicState {
  const { sample } = projectOntoTrack(track, s.x, s.z);
  return {
    ...s, x: sample.x, y: sample.y, z: sample.z, yaw: Math.atan2(sample.tx, sample.tz), vx: 0, vz: 0, speedMS: 0, speedKMH: 0, yawRate: 0, gear: 1, shiftLeftS: 0,
    steerAngleRad: 0, pitchDeg: 0, rollDeg: 0, pitchRate: 0, rollRate: 0, latG: 0, longG: 0, slipFront: 0, slipRear: 0, damage: createZeroDamage(),
    ...(keepLap ? {} : { lapStarted: false, nextCheckpoint: 0, lapCounts: true }),
  };
}
