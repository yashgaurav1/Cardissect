export interface MetrologyURLState {
  vehicle?: string;
  tab?: 'film' | 'model' | 'cockpit' | 'fleet' | 'datasheet';
  level?: 0 | 1 | 2 | 3;
  explode?: number; // 0.0 to 1.0
  view?: 'iso' | 'front' | 'rear' | 'top' | 'underside' | 'left' | 'right' | 'three_quarter';
  compare?: string;
  compareMode?: 'ghost_overlay' | 'split_view';
  part?: string;
  overlays?: string[]; // e.g. ['airflow', 'thermal', 'torque', 'coolant']
  theme?: 'direction_a' | 'direction_b';
  units?: 'metric' | 'us' | 'uk';
}

/**
 * Encodes metrology workbench state into canonical shareable permalink URL query parameters.
 */
export function generateMetrologyURL(baseOrigin: string, state: MetrologyURLState): string {
  const url = new URL(baseOrigin);
  if (state.vehicle) url.searchParams.set('vehicle', state.vehicle);
  if (state.tab) url.searchParams.set('tab', state.tab);
  if (state.level !== undefined) url.searchParams.set('level', state.level.toString());
  if (state.explode !== undefined && state.explode > 0) {
    url.searchParams.set('explode', Math.round(state.explode * 100) / 100 + '');
  }
  if (state.view) url.searchParams.set('view', state.view);
  if (state.compare) {
    url.searchParams.set('compare', state.compare);
    if (state.compareMode) url.searchParams.set('mode', state.compareMode);
  }
  if (state.part) url.searchParams.set('part', state.part);
  if (state.overlays && state.overlays.length > 0) {
    url.searchParams.set('overlays', state.overlays.join(','));
  }
  if (state.theme) url.searchParams.set('theme', state.theme);
  if (state.units) url.searchParams.set('units', state.units);
  return url.toString();
}

/**
 * Parses metrology URL search parameters and reconstructs verified workbench state.
 */
export function parseMetrologyURL(searchString: string): MetrologyURLState {
  const params = new URLSearchParams(searchString);
  const state: MetrologyURLState = {};

  const vehicle = params.get('vehicle') || params.get('car');
  if (vehicle) state.vehicle = vehicle;

  const tab = params.get('tab');
  if (tab && ['film', 'model', 'cockpit', 'fleet', 'datasheet'].includes(tab)) {
    state.tab = tab as MetrologyURLState['tab'];
  }

  const level = params.get('level') || params.get('tier');
  if (level !== null && ['0', '1', '2', '3'].includes(level)) {
    state.level = parseInt(level, 10) as MetrologyURLState['level'];
  }

  const explode = params.get('explode');
  if (explode !== null) {
    const val = parseFloat(explode);
    if (!isNaN(val) && val >= 0 && val <= 1) state.explode = val;
  }

  const view = params.get('view');
  if (view && ['iso', 'front', 'rear', 'top', 'underside', 'left', 'right', 'three_quarter'].includes(view)) {
    state.view = view as MetrologyURLState['view'];
  }

  const compare = params.get('compare');
  if (compare) {
    state.compare = compare;
    const mode = params.get('mode');
    if (mode === 'ghost_overlay' || mode === 'split_view') {
      state.compareMode = mode;
    }
  }

  const part = params.get('part');
  if (part) state.part = part;

  const overlays = params.get('overlays');
  if (overlays) {
    state.overlays = overlays.split(',').filter(Boolean);
  }

  const theme = params.get('theme');
  if (theme === 'direction_a' || theme === 'direction_b') {
    state.theme = theme;
  }

  const units = params.get('units');
  if (units === 'metric' || units === 'us' || units === 'uk') {
    state.units = units;
  }

  return state;
}
