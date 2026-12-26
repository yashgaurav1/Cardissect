import { describe, it } from 'node:test';
import assert from 'node:assert';
import { VehicleRecordSchema, PartNodeSchema } from './vehicle';
import benchmarkData from '../data/vehicles/porsche-911-gt3-rs-992.json';

describe('VehicleRecordSchema & Evidentiary Data Integrity', () => {
  it('should validate the benchmark Porsche 911 GT3 RS record successfully', () => {
    const result = VehicleRecordSchema.safeParse(benchmarkData);
    assert.strictEqual(result.success, true, 'Benchmark vehicle JSON must be 100% valid');
  });

  it('should reject invalid ADS-2026 system codes', () => {
    const invalidPart = {
      id: '99-10-C-invalid-part',
      systemCode: '99', // Invalid code
      subCode: '10',
      name: 'Invalid Component',
      side: 'C',
      material: 'Steel',
      massKG: {
        value: 10,
        unit: 'kg',
        source: 'https://example.com',
        confidence: 'published',
      },
      supplierOEM: null,
      explodeVector: [0, 0, 0],
      explodeDistanceMM: 0,
      meshIdentifier: 'mesh_invalid',
    };

    const result = PartNodeSchema.safeParse(invalidPart);
    assert.strictEqual(result.success, false, 'Invalid system code 99 must be rejected');
  });

  it('should reject unverified numeric values with malformed confidence level', () => {
    const invalidNumber = {
      value: 1450,
      unit: 'kg',
      source: null,
      confidence: 'invented_guess', // Invalid confidence
    };

    const recordCopy = JSON.parse(JSON.stringify(benchmarkData));
    recordCopy.mass.curbWeightDIN_KG = invalidNumber;

    const result = VehicleRecordSchema.safeParse(recordCopy);
    assert.strictEqual(result.success, false, 'Invalid confidence level must be rejected');
  });

  it('should reject vehicle records with production start prior to 1886', () => {
    const recordCopy = JSON.parse(JSON.stringify(benchmarkData));
    recordCopy.productionStart = 1750; // Before Benz Patent-Motorwagen

    const result = VehicleRecordSchema.safeParse(recordCopy);
    assert.strictEqual(result.success, false, 'Year prior to automobile era must be rejected');
  });
});
