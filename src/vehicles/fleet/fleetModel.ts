import type { AnatomyNode } from '../../types/anatomy';
import { add, fig, scale, slugify, FLEET_SYSTEM_NAMES, type FleetGeometryKind, type FleetModel, type FleetPart, type Rec, type Vec3 } from './fleetTypes';
import { deriveContext, type FleetContext } from './fleetContext';
import { addPowertrain } from './fleetPowertrain';
import { addChassis } from './fleetChassis';
import { addAeroAndClosures } from './fleetAero';
import { applyPeriod } from './fleetPeriod';
import { fitF1 } from './f1Mechanics';
import { fitF40 } from './f40Mechanics';
import { fit959 } from './p959Mechanics';
import { blenderBodyOf, keepBlenderParts, type BlenderBodyEntry } from './blenderBodies';
import { separateSystems } from './fleetSeparation';

export * from './fleetTypes';

/** Cars whose mechanical parts are laid out one by one. */
const OWN_LAYOUT: Record<string, (c: FleetContext) => void> = { 'ferrari-f40': fitF40, 'mclaren-f1': fitF1, 'porsche-959': fit959 };

/**
 * Illustrative dissection for any car in the fleet, built only from its own record.
 * See fleetTypes.ts for the frame and conventions.
 */
export function buildFleetModel(record: Rec, body: BlenderBodyEntry | null = blenderBodyOf(record.id)): FleetModel {
  const c = deriveContext(record);
  addPowertrain(c);
  addAeroAndClosures(c, addChassis(c));
  applyPeriod(c.parts, record);
  OWN_LAYOUT[String(record.id)]?.(c);
  keepBlenderParts(c.parts, body);
  separateSystems(c.parts, c);
  const { parts, electric, hybrid, defaults, ev, awd, arch, dispL, enginePos, L } = c;

  // ---------------------------------------------------------------- default part offsets (radial from assembly centre)
  const byAsm = new Map<string, FleetPart[]>();
  for (const p of parts) {
    const k = `${p.system}|${p.assembly}`;
    if (!byAsm.has(k)) byAsm.set(k, []);
    byAsm.get(k)!.push(p);
  }
  byAsm.forEach((list) => {
    const c: Vec3 = [0, 0, 0];
    list.forEach((p) => {
      c[0] += p.pos[0] / list.length;
      c[1] += p.pos[1] / list.length;
      c[2] += p.pos[2] / list.length;
    });
    list.forEach((p, i) => {
      if (!Number.isNaN(p.part[0])) return;
      const dv: Vec3 = [p.pos[0] - c[0], p.pos[1] - c[1], p.pos[2] - c[2]];
      const len = Math.hypot(...dv);
      p.part = len < 0.05 ? [0, 0.15 + 0.08 * (i % 3), 0] : scale(dv, 0.8);
    });
  });

  // ---------------------------------------------------------------- link record parts to geometry
  const recordParts: Rec[] = Array.isArray(record.partsTree) ? record.partsTree : [];
  const used = new Set<string>();
  const unmatched: Rec[] = [];
  // Order matters: specific internals and structure come before the broad engine rule, which would
  // otherwise claim any name containing "engine" (e.g. "Monocoque Tub & Engine Support Subframe"). Battery and
  // motor entries come before the gearbox ("Transmission-Integrated ... Motor", id "transmission-tunnel-battery"),
  // and suspension before the engine internals ("Twin-Valve ... Damping").
  const rules: [RegExp, (p: FleetPart, side: string) => boolean, FleetGeometryKind][] = [
    [/^(?!.*(aerofoil|airbrake)).*((?<!air)brake|rotor|\bdisc|ccb|carbon.ceramic|csic)/, (p, s) => p.system === '50' && p.shape.kind === 'disc' && (s === 'C' || p.side === s || (s.length === 1 && p.side.endsWith(s))), 'brake-disc'],
    [/exhaust|silencer|muffler|tailpipe/, (p) => p.system === '35' && p.shape.kind === 'silencer' && p.side === 'C', 'exhaust-silencer'],
    [/steering wheel/, (p) => p.system === '80' && /steering wheel/i.test(p.name), 'steering-wheel'],
    [/instrument|cluster|gauge|binnacle|tft|\bdisplay|touch ?screen|\bhmi\b/, (p) => p.system === '75' && /instrument|central display/i.test(p.name), 'instrument-cluster'],
    [/\bseats?\b/, (p) => p.system === '80' && /seat/i.test(p.name), 'seat'],
    [/^(?!.*\bdoors?\b).*(glazing|canopy|windscreen|windshield|\bglass\b(?!.*(fascia|roof)))/, (p) => p.system === '15' && /windscreen/i.test(p.name), 'glazing'],
    [/cockpit|shifter|shift knob|gear (lever|selector)|centre console|center console|interior|dashboard|the gallery/, (p) => p.system === '80' && /console|dashboard/i.test(p.name), 'cockpit'],
    [/grille|pantheon/, (p) => p.system === '15' && /grille/i.test(p.name), 'radiator-grille'],
    [/monocoque|monocage|\btub\b|spaceframe|chassis(?! control)|bodyshell|unibody|carbon.cell|monocell|monofuselage|passenger cell|driving cell/, (p) => p.system === '10' && /floor/i.test(p.name), 'chassis-monocoque'],
    [/plenum|throttle|carburet|induction|snorkel|ram-air|intake manifold|air ?box/, (p) => p.system === '20' && /intake plenum/i.test(p.name), 'intake-plenum'],
    [/^(?!.*\b\d+(\.\d+)?l\b).*cooling fan/, (p) => p.system === '60' && /fan/i.test(p.name), 'cooling-radiator'],
    [/\bdoors?\b/, (p, s) => p.system === '15' && /door/i.test(p.name) && (s === 'C' || p.side === s || (s.length === 1 && p.side.endsWith(s))), 'door'],
    [/\broof\b(?!.{0,4}(wing|spoiler))|targa/, (p) => p.system === '15' && /roof panel/i.test(p.name), 'body-panel'],
    [/bodywork|body shell|body panels|coachwork|fenders|outer body/, (p) => p.system === '15' && p.shape.kind === 'body', 'body-envelope'],
    [/decklid|kamm tail|engine cover|rear clamshell|louvres|louvers/, (p) => p.system === '15' && /decklid/i.test(p.name), 'body-panel'],
    [/bonnet|\bhood\b|clamshell|cofango|frunk lid/, (p) => p.system === '15' && /bonnet/i.test(p.name), 'body-panel'],
    [/diffuser|venturi|underbody|ground.effect|tunnels/, (p) => p.system === '65' && /diffuser/i.test(p.name), 'diffuser'],
    [/\bwing\b|aerofoil|airfoil|airbrake|spoiler|gurney|\bdrs\b|rear aero|aero system|aerodynamics suite|trailing lip|ducktail/, (p) => p.system === '65' && /^rear wing/i.test(p.name), 'rear-wing'],
    [/splitter|dive plane|flaps|canard/, (p) => p.system === '65' && /splitter|rear wing/i.test(p.name), 'rear-wing'],
    [/injection pump|fuel pump/, (p) => p.system === '70' && /fuel pump/i.test(p.name), 'fuel-pump'],
    [/suspension|damper|wishbone|anti-roll|roll.control|earc|spring|pushrod|strut|hydropneumatic|chassis control|\brcc\b|active ride|hydraulic actuator/, (p, s) => p.system === '40' && /damper/i.test(p.name) && (s === 'C' || p.side === s || p.side[0] === s[0]), 'suspension-damper'],
    [/crankshaft|\bcrank\b/, (p) => p.system === '20' && /crankshaft/i.test(p.name), 'crankshaft'],
    [/connecting rod|\brods?\b/, (p) => p.system === '20' && /connecting rod/i.test(p.name), 'connecting-rod'],
    [/piston/, (p) => p.system === '20' && /^piston/i.test(p.name), 'piston'],
    [/cylinder head|valvetrain|camshaft|rocker|\bdohc\b/, (p) => p.system === '20' && /cylinder head/i.test(p.name), 'cylinder-head'],
    [/subframe|crash (rail|structure)/, (p, s) => p.system === '10' && /rail/i.test(p.name) && (s[0] !== 'R' || /^rear/i.test(p.name)), 'structure-rail'],
    [/roll ?cage|\bcage\b|roll hoop|roll-over/, (p) => p.system === '10' && /a-pillar/i.test(p.name), 'structure-rail'],
    [/differential|\bdiff\b|e-?diff|torque vector|ptv/, (p) => p.system === '30' && /^rear differential/i.test(p.name), 'differential'],
    [/torque tube|propeller|prop ?shaft/, (p) => p.system === '30' && /propeller/i.test(p.name), 'propeller-shaft'],
    [/battery|accumulator|\bpack\b|phev|kwh|\bcells?\b/, (p) => (electric || hybrid ? p.system === '25' && /pack|tray/i.test(p.name) : p.system === '75' && /12 V/.test(p.name)), 'battery-pack'],
    [/motor|hykers|kers|mgu|e-module|drive unit|axial.flux|radial.flux|ipas/, (p, s) => p.system === '25' && /motor/i.test(p.name) && (s === 'C' || p.side[0] === s[0]), 'electric-motor'],
    [/gearbox|transmission|transaxle|dct|pdk|\bspeed\b|e-?axle|reduction|\basg\b/, (p) => (p.system === '30' && p.assembly === 'Gearbox' && p.shape.kind === 'block') || (p.system === '25' && /reduction/i.test(p.name)), 'gearbox'],
    [/turbo|supercharger|compressor|blower/, (p) => p.system === '20' && /turbo/i.test(p.name), 'turbocharger'],
    [/engine|\bv8|\bv10|\bv12|\bv6|\bw16|\bv16|flat-?(\d|six|twelve|plane)|boxer|hot-v|\bi6|block|core/, (p) => p.system === '20' && /crankcase|cylinder bank|^engine block/i.test(p.name), 'engine-block'],
    [/radiator|cooling|intercooler/, (p) => p.system === '60' && /radiator/i.test(p.name), 'cooling-radiator'],
    [/steering/, (p) => p.system === '45' && /rack/i.test(p.name), 'steering-rack'],
    [/\becu\b|control unit|engine management/, (p) => p.system === '75' && /control unit/i.test(p.name), 'control-unit'],
    [/fuel tank|fuel cell|\btank\b/, (p) => p.system === '70' && /fuel tank/i.test(p.name), 'fuel-tank'],
    [/wheel|tyre|tire|rim/, (p, s) => p.system === '55' && /rim/i.test(p.name) && (s === 'C' || p.side === s || (s.length === 2 && p.side === s)), 'wheel-rim'],
  ];
  for (const rp of recordParts) {
    const text = `${rp.name ?? ''} ${rp.id ?? ''}`.toLowerCase();
    const side = String(rp.side ?? 'C');
    // A main engine entry ("4.0L Twin-Turbo V8 Engine Block") must link to the block, not a turbo:
    // names that are about the engine as a whole skip the turbo rule.
    const isEngineEntry = /\bengine\b|\bblock\b|\bice\b|\bunit\b|\b\d+(\.\d+)?\s?-?l(iter|itre)?\b|\b[vw]\d{1,2}\b|flat-?\d|boxer/.test(text) && !/turbocharger|supercharger|mount|control|carburet|induction|plenum/.test(text);
    // An entry naming the whole engine links to the block, not to one of its internals or a turbo.
    const ENGINE_INTERNALS: FleetGeometryKind[] = ['turbocharger', 'crankshaft', 'connecting-rod', 'piston', 'cylinder-head', 'intake-plenum'];
    let rule: (typeof rules)[number] | undefined;
    let target: FleetPart | undefined;
    for (const r of rules) {
      if (isEngineEntry && ENGINE_INTERNALS.includes(r[2])) continue;
      if (!r[0].test(text)) continue;
      target = parts.find((p) => !used.has(p.id) && !p.recordId && r[1](p, side));
      if (target) {
        rule = r;
        break;
      }
    }
    if (target && typeof rp.id === 'string') {
      used.add(target.id);
      target.recordId = rp.id;
      target.id = rp.id;
      target.geomKind = rule![2];
      target.baseName = target.name;
      if (typeof rp.name === 'string') target.name = rp.name;
    } else unmatched.push(rp);
  }

  // ---------------------------------------------------------------- anatomy tree
  const none = (reason: string) => ({ source: 'none' as const, reason });
  const root: AnatomyNode = { id: `car-${record.id}`, name: `${record.make} ${record.model}`, systemCode: '00', parentId: null, kind: 'car', geometry: none('Whole car'), explode: { axis: [0, 0, 0], distance: 0, order: 0 }, visibleFrom: 0, fidelity: 'illustrative', children: [] };
  const sysNodes = new Map<string, AnatomyNode>();
  const asmNodes = new Map<string, AnatomyNode>();
  const sysNode = (code: string) => {
    let n = sysNodes.get(code);
    if (!n) {
      n = { id: `sys-${code}`, name: FLEET_SYSTEM_NAMES[code] ?? `System ${code}`, systemCode: code, parentId: root.id, kind: 'system', geometry: none('System grouping'), explode: { axis: [0, 0, 0], distance: 0, order: 0 }, visibleFrom: 0, fidelity: 'illustrative', children: [] };
      sysNodes.set(code, n);
    }
    return n;
  };
  const asmNode = (code: string, name: string) => {
    const key = `${code}|${name}`;
    let n = asmNodes.get(key);
    if (!n) {
      const sys = sysNode(code);
      n = { id: `asm-${code}-${slugify(name)}`, name, systemCode: code, parentId: sys.id, kind: 'assembly', geometry: none('Assembly grouping'), explode: { axis: [0, 0, 0], distance: 0, order: 1 }, visibleFrom: 1, fidelity: 'illustrative', children: [] };
      sys.children!.push(n);
      asmNodes.set(key, n);
    }
    return n;
  };
  for (const p of parts) {
    const a = asmNode(p.system, p.assembly);
    const total = add(p.sys, p.part);
    const dist = Math.hypot(...total);
    a.children!.push({ id: p.id, name: p.name, systemCode: p.system, parentId: a.id, kind: 'part', geometry: { source: 'generator', generator: p.shape.kind }, explode: { axis: dist > 0 ? scale(total, 1 / dist) : [0, 1, 0], distance: dist, order: 2 }, visibleFrom: p.system === '15' || p.system === '55' ? 0 : 1, fidelity: 'illustrative', evidence: p.recordId ? [p.recordId] : null });
  }
  for (const rp of unmatched) {
    if (typeof rp.id !== 'string') continue;
    const code = String(rp.systemCode ?? rp.id.slice(0, 2));
    const a = asmNode(code, 'Listed in the record');
    a.children!.push({ id: rp.id, name: String(rp.name ?? rp.id), systemCode: code, parentId: a.id, kind: 'part', geometry: none('Listed in the car record; not drawn in the illustrative layout'), explode: { axis: [0, 1, 0], distance: 0, order: 2 }, visibleFrom: 1, fidelity: 'illustrative', evidence: [rp.id] });
  }
  root.children = Array.from(sysNodes.values()).sort((x, y) => x.systemCode.localeCompare(y.systemCode));

  const enginePhrase = electric ? `${fig(ev.motorCount) ?? (awd ? 2 : 1)}-motor electric` : `${arch} ${dispL.toFixed(1)} L`;
  const posPhrase = electric ? 'battery in the floor' : `${enginePos.replace('-', ' ')}-engined`;
  return {
    slug: String(record.id),
    parts,
    anatomy: root,
    defaultsUsed: Array.from(new Set(defaults)),
    summary: `${enginePhrase}, ${posPhrase}, ${awd ? 'all-wheel drive' : 'rear-wheel drive'}`,
    lengthM: L,
  };
}

const cache = new Map<string, FleetModel>();
/** Memoised per record id; the record never changes during a visit. */
export function getFleetModel(record: Rec): FleetModel {
  const key = String(record.id);
  let m = cache.get(key);
  if (!m) {
    m = buildFleetModel(record);
    cache.set(key, m);
  }
  return m;
}

