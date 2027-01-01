import type { FleetPart, ShapeSpec, Vec3 } from '../fleet/fleetTypes';

/** The pieces of the 911's own model that the dressed cabin takes over from the driver's seat. Its seats, floor and cage stay. */
export const REPLACED_911 = /^(Interior(Dash|Door|Mid|Selector|Steering|Instrument|Screen|Pedals)|BodyWindshield$)/;

const part = (id: string, name: string, shape: ShapeSpec, pos: Vec3, side: FleetPart['side'] = 'C', assembly = 'Cockpit', rot?: Vec3): FleetPart =>
  ({ id, name, system: assembly === 'Glazing' ? '15' : '80', assembly, side, shape, pos, rot, sys: [0, 0, 0], part: [0, 0, 0] }) as FleetPart;

/** Where things sit in the 911's model, for the cockpit builder: wheel centre from blender/scripts/body_cabin.py, the rest measured on the model. */
export const CABIN_911: FleetPart[] = [
  part('dash', 'Dashboard', { kind: 'dash', w: 1.5, h: 0.16, d: 0.34, cowlX: -0.375 }, [0, 0.745, -0.66]),
  part('wheel', 'Steering wheel', { kind: 'ring', r: 0.18, tube: 0.016 }, [-0.375, 0.795, -0.43], 'L', 'Cockpit', [-0.35, 0, 0]),
  part('glass', 'Windscreen', { kind: 'grid', pts: [[[0, 0.935, -0.95], [0, 1.24, -0.25]]] }, [0, 0, 0], 'C', 'Glazing'),
  ...([-1, 1] as const).map((s) => part(`window${s}`, 'Side glass', { kind: 'grid', pts: [[[s * 0.72, 0.925, -0.8], [s * 0.6, 1.17, 0.1]]] }, [0, 0, 0], s < 0 ? 'L' : 'R', 'Glazing')),
  ...([-1, 1] as const).map((s) => part(`door${s}`, 'Door card', { kind: 'block', w: 0.045, h: 0.42, d: 1.0 }, [s * 0.79, 0.47, -0.32], s < 0 ? 'L' : 'R', 'Trim')),
  part('console', 'Centre console', { kind: 'block', w: 0.2, h: 0.2, d: 0.85 }, [0, 0.36, -0.1]),
  part('lever', 'Gear selector lever', { kind: 'shaft', r: 0.016, len: 0.11 }, [0, 0.5, -0.27]),
  part('pedals', 'Pedal box', { kind: 'block', w: 0.3, h: 0.18, d: 0.08 }, [-0.375, 0.28, -0.88], 'L'),
  part('engine', 'Engine', { kind: 'block', w: 0.1, h: 0.1, d: 0.1 }, [0, 0.4, 1.9]),
].map((p) => (p.name === 'Engine' ? { ...p, system: '20', assembly: 'Engine' } : p)) as FleetPart[];
