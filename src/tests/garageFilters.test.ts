import { describe, it } from 'node:test';
import assert from 'node:assert';
import { GarageRowItem } from '../components/GarageCatalogue';

// Filter helper duplicating the pure logic of GarageCatalogue for unit validation
function filterCatalogue(
  rows: GarageRowItem[],
  search: string,
  eraFilter: string,
  layoutFilter: string,
  availabilityFilter: string
): GarageRowItem[] {
  return rows.filter((r) => {
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      const full = `${r.make} ${r.model} ${r.powertrain} ${r.year ?? ''} ${r.layout}`.toLowerCase();
      if (!full.includes(q)) return false;
    }

    if (eraFilter !== 'all') {
      const yr = r.year ?? 2000;
      if (eraFilter === 'modern' && yr < 2010) return false;
      if (eraFilter === 'analog' && (yr < 1990 || yr >= 2010)) return false;
      if (eraFilter === 'classic' && yr >= 1990) return false;
    }

    if (layoutFilter !== 'all') {
      if (layoutFilter === 'rear' && !r.layout.startsWith('Rear')) return false;
      if (layoutFilter === 'mid' && !r.layout.startsWith('Mid')) return false;
      if (layoutFilter === 'front' && !['FR', 'F-AWD', 'F-Mid-RWD', 'F-Mid-AWD'].includes(r.layout)) return false;
    }

    if (availabilityFilter === '3d' && !r.has3D) return false;
    if (availabilityFilter === 'spec' && r.has3D) return false;

    return true;
  });
}

describe('Garage Catalogue Filter Suite (T1)', () => {
  const sampleRows: GarageRowItem[] = [
    {
      id: 'porsche-911-gt3-rs-992',
      make: 'Porsche',
      model: '911 GT3 RS',
      year: 2022,
      layout: 'Rear-Engine, RWD',
      powertrain: '4.0L Naturally Aspirated Flat-6',
      has3D: true,
      standIn: true,
      lengthMM: 4572,
      wheelbaseMM: 2457,
      silhouette: { body: '', glass: null, wing: null, wheels: [], paint: '' },
      reviewStatus: 'reviewed',
      evidence: { published: 12, derived: 4, estimated: 0 },
    },
    {
      id: 'ferrari-f40',
      make: 'Ferrari',
      model: 'F40',
      year: 1987,
      layout: 'Mid-Engine, RWD',
      powertrain: '2.9L Twin-Turbo V8',
      has3D: false,
      standIn: false,
      lengthMM: 4358,
      wheelbaseMM: 2450,
      silhouette: { body: '', glass: null, wing: null, wheels: [], paint: '' },
      reviewStatus: 'unreviewed',
      evidence: { published: 8, derived: 2, estimated: 1 },
    },
    {
      id: 'mclaren-f1',
      make: 'McLaren',
      model: 'F1',
      year: 1993,
      layout: 'Mid-Engine, RWD',
      powertrain: '6.1L Naturally Aspirated V12',
      has3D: false,
      standIn: false,
      lengthMM: 4287,
      wheelbaseMM: 2718,
      silhouette: { body: '', glass: null, wing: null, wheels: [], paint: '' },
      reviewStatus: 'unreviewed',
      evidence: { published: 10, derived: 3, estimated: 0 },
    },
    {
      id: 'aston-martin-vanquish-2025',
      make: 'Aston Martin',
      model: 'Vanquish',
      year: 2025,
      layout: 'FR',
      powertrain: '5.2L Twin-Turbo V12',
      has3D: false,
      standIn: false,
      lengthMM: 4850,
      wheelbaseMM: 2885,
      silhouette: { body: '', glass: null, wing: null, wheels: [], paint: '' },
      reviewStatus: 'unreviewed',
      evidence: { published: 6, derived: 1, estimated: 2 },
    },
  ];

  it('filters by era (classic, analog, modern)', () => {
    const classic = filterCatalogue(sampleRows, '', 'classic', 'all', 'all');
    assert.strictEqual(classic.length, 1);
    assert.strictEqual(classic[0].id, 'ferrari-f40');

    const analog = filterCatalogue(sampleRows, '', 'analog', 'all', 'all');
    assert.strictEqual(analog.length, 1);
    assert.strictEqual(analog[0].id, 'mclaren-f1');

    const modern = filterCatalogue(sampleRows, '', 'modern', 'all', 'all');
    assert.strictEqual(modern.length, 2);
  });

  it('filters by powertrain layout (rear, mid, front)', () => {
    const rear = filterCatalogue(sampleRows, '', 'all', 'rear', 'all');
    assert.strictEqual(rear.length, 1);
    assert.strictEqual(rear[0].id, 'porsche-911-gt3-rs-992');

    const mid = filterCatalogue(sampleRows, '', 'all', 'mid', 'all');
    assert.strictEqual(mid.length, 2);

    const front = filterCatalogue(sampleRows, '', 'all', 'front', 'all');
    assert.strictEqual(front.length, 1);
    assert.strictEqual(front[0].id, 'aston-martin-vanquish-2025');
  });

  it('filters by 3D model availability', () => {
    const with3D = filterCatalogue(sampleRows, '', 'all', 'all', '3d');
    assert.strictEqual(with3D.length, 1);
    assert.strictEqual(with3D[0].id, 'porsche-911-gt3-rs-992');

    const specOnly = filterCatalogue(sampleRows, '', 'all', 'all', 'spec');
    assert.strictEqual(specOnly.length, 3);
  });

  it('filters by multi-term search query', () => {
    const searchMake = filterCatalogue(sampleRows, 'porsche', 'all', 'all', 'all');
    assert.strictEqual(searchMake.length, 1);
    assert.strictEqual(searchMake[0].id, 'porsche-911-gt3-rs-992');

    const searchEngine = filterCatalogue(sampleRows, 'v12', 'all', 'all', 'all');
    assert.strictEqual(searchEngine.length, 2);
  });
});
