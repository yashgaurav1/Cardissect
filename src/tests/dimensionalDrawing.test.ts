import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DimensionalDrawing } from '../components/DimensionalDrawing';
import { VehicleRecord } from '../types/vehicle';

describe('DimensionalDrawing data integrity across fleet (2.7)', () => {
  it('never renders an empty dimension label or dash on any vehicle record', () => {
    const dir = path.resolve(__dirname, '..', 'data', 'vehicles');
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));

    assert.strictEqual(files.length, 60, 'Must check all 60 fleet vehicles');

    for (const f of files) {
      const data: VehicleRecord = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const markup = renderToStaticMarkup(React.createElement(DimensionalDrawing, { vehicle: data }));

      // Must never have empty or dash dimension text
      assert.ok(
        !/Height:\s*(?:—|\s*<)/i.test(markup),
        `Vehicle ${data.id} rendered empty or dash Height dimension`
      );
      assert.ok(
        !/Length:\s*(?:—|\s*<)/i.test(markup),
        `Vehicle ${data.id} rendered empty or dash Length dimension`
      );
      assert.ok(
        !/Wheelbase:\s*(?:—|\s*<)/i.test(markup),
        `Vehicle ${data.id} rendered empty or dash Wheelbase dimension`
      );
      assert.ok(
        !/overhang:\s*(?:—|\s*<)/i.test(markup),
        `Vehicle ${data.id} rendered empty or dash Overhang dimension`
      );
    }
  });

  it('omits height line completely when height is null', () => {
    const mockVehicle: any = {
      id: 'test-car',
      make: 'Test',
      model: 'Car',
      dimensions: {
        lengthMM: { value: 4500, unit: 'mm', confidence: 'published' },
        wheelbaseMM: { value: 2700, unit: 'mm', confidence: 'published' },
        heightMM: null,
      },
    };

    const markup = renderToStaticMarkup(React.createElement(DimensionalDrawing, { vehicle: mockVehicle }));
    assert.strictEqual(markup.includes('Height:'), false, 'Should not render Height text when heightMM is null');
  });
});
