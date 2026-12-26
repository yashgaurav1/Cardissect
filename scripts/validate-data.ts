import fs from 'fs';
import path from 'path';
import { VehicleRecordSchema, VehicleRecord, PartNode } from '../src/types/vehicle';
import { VehicleOverrideSchema } from '../src/types/vehicleOverride';

const VEHICLES_DIR = path.resolve(__dirname, '../src/data/vehicles');
const OVERRIDES_DIR = path.resolve(__dirname, '../src/vehicles/fleet/overrides');

interface ValidationError {
  file: string;
  field: string;
  message: string;
}

const errors: ValidationError[] = [];

const contradictionRules: Record<string, RegExp[]> = {
  '10': [/\b(brake|rotor|caliper|piston|spark plug|crankshaft|camshaft|gearbox|differential)\b/i],
  '20': [/\b(brake|caliper|rotor|steering rack|wheel rim|tire|tyre)\b/i],
  '30': [/\b(steering wheel|radiator|brake pad|caliper|tire|tyre)\b/i],
  '35': [/\b(wishbone|damper|suspension|spring|caliper|brake disc)\b/i],
  '40': [/\b(radiator|piston|spark plug|camshaft|crankshaft|brake|caliper|rotor|disc)\b/i],
  '45': [/\b(exhaust|piston|brake rotor|caliper|differential)\b/i],
  '50': [/\b(crankshaft|camshaft|gearbox|differential|steering rack|radiator)\b/i],
  '55': [/\b(battery cell|exhaust|piston|camshaft|damper|shock)\b/i],
  '60': [/\b(brake pad|caliper|steering wheel|piston|crankshaft)\b/i],
};

function validatePartNode(part: PartNode, file: string, parentPath: string = '') {
  const currentPath = parentPath ? `${parentPath} > ${part.id}` : part.id;
  const validSystems = ['10', '15', '20', '25', '30', '35', '40', '45', '50', '55', '60', '65', '70', '80'];

  if (!validSystems.includes(part.systemCode)) {
    errors.push({
      file,
      field: `${currentPath}.systemCode`,
      message: `Invalid ADS-2026 system code '${part.systemCode}'. Must be one of: ${validSystems.join(', ')}`,
    });
  }

  // ADS-2026 contradiction check (Phase A/B gate)
  const rules = contradictionRules[part.systemCode];
  if (rules && !part.name.includes('Aero Disc') && !part.name.includes('Airbrake')) {
    for (const r of rules) {
      if (r.test(part.name)) {
        errors.push({
          file,
          field: `${currentPath}.systemCode`,
          message: `Part '${part.name}' contradicts ADS-2026 system code '${part.systemCode}' (contradiction ${r}).`,
        });
      }
    }
  }

  if (part.massKG.value !== null) {
    if (!part.massKG.source) {
      errors.push({
        file,
        field: `${currentPath}.massKG.source`,
        message: 'Numeric mass requires a source URL or homologation reference.',
      });
    }
  }

  if (part.children && part.children.length > 0) {
    for (const child of part.children) {
      validatePartNode(child, file, currentPath);
    }
  }
}

function validateVehicleFile(filename: string) {
  const filePath = path.join(VEHICLES_DIR, filename);
  console.log(`[VALIDATOR] Checking: ${filename}...`);

  try {
    const rawData = fs.readFileSync(filePath, 'utf-8');
    const json = JSON.parse(rawData);

    // Zod schema parse
    const result = VehicleRecordSchema.safeParse(json);
    if (!result.success) {
      for (const issue of result.error.issues) {
        errors.push({
          file: filename,
          field: issue.path.join('.'),
          message: issue.message,
        });
      }
      return;
    }

    const data: VehicleRecord = result.data;

    // Physical bounds assertions
    const curbWeight = data.mass.curbWeightDIN_KG.value;
    if (curbWeight !== null && (curbWeight < 500 || curbWeight > 3500)) {
      errors.push({
        file: filename,
        field: 'mass.curbWeightDIN_KG',
        message: `Physical bounds violation: Curb weight ${curbWeight} kg outside range (500 - 3500 kg).`,
      });
    }

    // Power-to-weight calculation & validation
    if (data.engine && data.engine.peakPowerHP.value !== null && curbWeight !== null) {
      const hp = data.engine.peakPowerHP.value;
      const hpPerTonne = (hp / curbWeight) * 1000;
      if (hpPerTonne < 100 || hpPerTonne > 2500) {
        errors.push({
          file: filename,
          field: 'engine.peakPowerHP',
          message: `Physical bounds violation: Power-to-weight ${hpPerTonne.toFixed(1)} hp/tonne outside range (100 - 2500 hp/tonne).`,
        });
      }
    }

    // Top speed validation
    const topSpeed = data.performance.topSpeedKMH.value;
    if (topSpeed !== null && (topSpeed < 180 || topSpeed > 520)) {
      errors.push({
        file: filename,
        field: 'performance.topSpeedKMH',
        message: `Physical bounds violation: Top speed ${topSpeed} km/h outside range (180 - 520 km/h).`,
      });
    }

    // Parts tree recursive validation
    for (const part of data.partsTree) {
      validatePartNode(part, filename);
    }

  } catch (err: any) {
    errors.push({
      file: filename,
      field: 'root',
      message: `Failed to parse or read JSON: ${err.message}`,
    });
  }
}

function run() {
  console.log('------------------------------------------------------------');
  console.log('Cardissect Vehicle Record Schema & Integrity Validator');
  console.log('------------------------------------------------------------');

  if (!fs.existsSync(VEHICLES_DIR)) {
    console.error(`Error: Directory not found: ${VEHICLES_DIR}`);
    process.exit(1);
  }

  const files = fs.readdirSync(VEHICLES_DIR).filter(f => f.endsWith('.json'));
  if (files.length === 0) {
    console.warn('Warning: No vehicle JSON records found to validate.');
    process.exit(0);
  }

  for (const file of files) {
    validateVehicleFile(file);
  }

  // Validate canonical vehicle overrides (every override requires source URL and quote)
  if (fs.existsSync(OVERRIDES_DIR)) {
    const overrideFiles = fs.readdirSync(OVERRIDES_DIR).filter((f) => f.endsWith('.json'));
    for (const ofile of overrideFiles) {
      try {
        const raw = fs.readFileSync(path.join(OVERRIDES_DIR, ofile), 'utf-8');
        const json = JSON.parse(raw);
        const parsed = VehicleOverrideSchema.safeParse(json);
        if (!parsed.success) {
          errors.push({
            file: `overrides/${ofile}`,
            field: 'schema',
            message: parsed.error.message,
          });
        } else {
          const checkField = (field: string, obj: any) => {
            if (!obj) return;
            if (!obj.source || typeof obj.source !== 'string' || !obj.source.startsWith('http')) {
              errors.push({
                file: `overrides/${ofile}`,
                field: `${field}.source`,
                message: `Override field ${field} must have a valid HTTP/HTTPS source URL.`,
              });
            }
            if (!obj.quote || typeof obj.quote !== 'string' || obj.quote.trim().length === 0) {
              errors.push({
                file: `overrides/${ofile}`,
                field: `${field}.quote`,
                message: `Override field ${field} must have an exact non-empty quote.`,
              });
            }
          };
          checkField('engineOrientation', parsed.data.engineOrientation);
          checkField('gearboxPosition', parsed.data.gearboxPosition);
          checkField('driverPosition', parsed.data.driverPosition);
        }
      } catch (e: any) {
        errors.push({
          file: `overrides/${ofile}`,
          field: 'json',
          message: e.message,
        });
      }
    }
  }

  console.log('------------------------------------------------------------');
  if (errors.length > 0) {
    console.error(`FAIL: Found ${errors.length} validation errors across vehicle records:\n`);
    for (const err of errors) {
      console.error(`  [${err.file}] :: ${err.field} -> ${err.message}`);
    }
    console.error('\nBuild aborted due to strict data integrity violations.');
    process.exit(1);
  } else {
    console.log(`SUCCESS: All ${files.length} vehicle record(s) passed schema and integrity validation.`);
    console.log('All parts carry 2-digit ADS codes. Numeric fields have source URLs. Physical bounds intact.');
    console.log('------------------------------------------------------------');
    process.exit(0);
  }
}

run();
