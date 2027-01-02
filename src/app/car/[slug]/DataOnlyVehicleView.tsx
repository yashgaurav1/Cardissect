import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteHeader } from '../../../components/SiteHeader';
import { DimensionalDrawing } from '../../../components/DimensionalDrawing';
import { VehicleRecord, SourcedNumber } from '../../../types/vehicle';
import { layoutWords } from '../../../utils/layoutWords';
import { safeHostname, isValidUrl } from '../../../utils/url';

interface Note { id: number; label: string; value: string; figure: SourcedNumber }
interface Row { label: string; value: string; note?: number }

const sentence = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' ');
/** Our notes without the remarks about what the record said before. */
const tidy = (t: string) => t.replace(/\s*\((?:prior|previous)[^)]*\)/gi, '').replace(/^Reconciled from/, 'From').replace(/([^.])$/, '$1.');
const h2 = 'font-serif text-[40px] leading-none lg:text-[72px]';

/** The record of one car: its side view with measurements, every figure we hold, and where each came from. */
export function DataOnlyVehicleView({ vehicle }: { vehicle: VehicleRecord }) {
  const notes: Note[] = [];
  /** One figure as a row, with a numbered note that says where it is from. A missing figure is a dash. */
  const figure = (label: string, item: SourcedNumber | null | undefined, unit = ''): Row => {
    if (item?.value == null) return { label, value: '—' };
    const value = `${item.value.toLocaleString('en-GB')}${unit}`;
    notes.push({ id: notes.length + 1, label, value, figure: item });
    return { label, value, note: notes.length };
  };
  const text = (label: string, value: string | null | undefined): Row => ({ label, value: value ? sentence(value) : '—' });

  const { engine, electricDrive: ev, dimensions: d, performance: p, mass, transmission } = vehicle;
  const size = {
    length: figure('Length', d?.lengthMM, ' mm'), width: figure('Width', d?.widthMM, ' mm'), height: figure('Height', d?.heightMM, ' mm'),
    wheelbase: figure('Wheelbase', d?.wheelbaseMM, ' mm'), overhangFront: figure('Front overhang', d?.overhangFrontMM, ' mm'), overhangRear: figure('Rear overhang', d?.overhangRearMM, ' mm'),
  };
  const groups: { title: string; rows: Row[] }[] = [
    { title: 'Performance', rows: [
      figure('0 to 100 km/h', p?.acceleration0to100KMH, ' s'), figure('0 to 200 km/h', p?.acceleration0to200KMH, ' s'), figure('Top speed', p?.topSpeedKMH, ' km/h'),
      figure('Weight, ready to drive', mass?.curbWeightDIN_KG, ' kg'), figure('Weight, dry', mass?.dryWeightKG, ' kg'), figure('Drag coefficient', vehicle.aerodynamics?.dragCoefficientCd),
    ] },
    { title: engine ? 'Engine' : 'Motors', rows: [
      ...(engine ? [
        text('Layout', engine.architecture), text('Breathing', engine.aspiration.replace(/_/g, ' ').toLowerCase()), figure('Displacement', engine.displacementCC, ' cc'),
        figure('Peak power', engine.peakPowerKW, ' kW'), figure('Peak power, in horsepower', engine.peakPowerHP, ' hp'), figure('Peak torque', engine.peakTorqueNM, ' Nm'),
        figure('Redline', engine.redlineRPM, ' rpm'), figure('Compression ratio', engine.compressionRatio, ':1'),
      ] : []),
      ...(ev ? [
        text('Electric motors', String(ev.motorCount)), figure(engine ? 'Power with the motors' : 'Peak power', ev.combinedOutputPowerKW, ' kW'),
        ...(engine ? [] : [figure('Peak torque', ev.combinedOutputTorqueNM, ' Nm')]),
        figure('Battery', ev.batteryGrossKWH, ' kWh'), figure('System voltage', ev.systemVoltageV, ' V'),
      ] : []),
    ] },
    { title: 'Chassis', rows: [
      text('Structure', vehicle.structureType.toLowerCase().replace('aluminum', 'aluminium')), figure('Torsional rigidity', vehicle.torsionalRigidityNMPerDeg, ' Nm per degree'),
      text('Front suspension', vehicle.chassis?.frontSuspension), text('Rear suspension', vehicle.chassis?.rearSuspension),
      { label: 'Gearbox', value: `${transmission.speeds ? `${transmission.speeds}-speed ` : ''}${transmission.type}` },
    ] },
    { title: 'Size', rows: Object.values(size) },
  ];

  const estimated = notes.filter((n) => n.figure.confidence === 'estimated').length;
  const quoted = notes.filter((n) => n.figure.figureFound === true).length;
  const standing = [
    quoted > 0 && `${quoted} of these ${notes.length} figures were found on the page they cite.`,
    estimated === notes.length ? 'All of these figures are estimates.' : estimated > 0 && `${estimated} ${estimated === 1 ? 'is an estimate' : 'are estimates'}, and marked.`,
    !quoted && !estimated && `All ${notes.length} figures name a source.`,
  ].filter(Boolean).join(' ');
  const years = `${vehicle.productionStart}${vehicle.productionEnd ? ` to ${vehicle.productionEnd}` : ''}`;

  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <SiteHeader make={vehicle.make} model={vehicle.model} />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
        <header className="grid items-end gap-x-16 gap-y-7 lg:grid-cols-[1.5fr_1fr]">
          <h1 className="font-serif leading-[0.9] tracking-[-0.02em]">
            <span className="block text-[32px] text-ivory/80 lg:text-[48px]">{vehicle.make}</span>
            <em className="block text-[56px] italic lg:text-[120px]">{vehicle.model}</em>
          </h1>
          <div className="lg:pb-3">
            <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80 lg:text-[17px]">
              {layoutWords(vehicle.layout, !!engine) ?? sentence(vehicle.category)}. {vehicle.assemblyLocation ? `Built in ${vehicle.assemblyLocation}, ${years}.` : `Built ${years}.`}
            </p>
            <Link href={`/car/${vehicle.id}`} className="mt-6 inline-flex min-h-[52px] items-center gap-3 bg-ivory px-7 text-[15px] font-medium text-background transition-opacity hover:opacity-90">Open in 3D <ArrowRight size={16} aria-hidden /></Link>
          </div>
        </header>

        <div className="mt-10 lg:mt-14">
          <DimensionalDrawing vehicle={vehicle} footnotes={Object.fromEntries(Object.entries(size).map(([key, r]) => [key, r.note]))} />
        </div>

        <section className="mt-24 lg:mt-36">
          <div className="grid items-end gap-x-16 gap-y-5 lg:grid-cols-[1.5fr_1fr]">
            <h2 className={h2}>Specifications</h2>
            <p className="max-w-md text-[16px] leading-[1.65] text-ivory/80">{standing} The small numbers lead to the sources below.</p>
          </div>
          <div className="mt-12 grid gap-x-16 gap-y-14 md:grid-cols-2 lg:mt-16">
            {groups.map((g) => (
              <div key={g.title}>
                <h3 className="font-serif text-[28px] leading-none">{g.title}</h3>
                <dl className="mt-5 border-b border-surface-border">
                  {g.rows.map((r) => (
                    <div key={r.label} className="grid grid-cols-[1fr_1.25fr] items-baseline gap-5 border-t border-surface-border py-3">
                      <dt className="text-[14px] text-ivory-muted">{r.label}</dt>
                      <dd className="text-[16px] tabular-nums">
                        {r.value}
                        {r.note && <a href={`#source-${r.note}`} aria-label={`Source ${r.note}`} className="ml-1 inline-block px-1 align-super text-[11px] leading-none text-ivory-muted hover:text-ivory">{r.note}</a>}
                        {r.note && notes[r.note - 1].figure.confidence === 'estimated' && <span className="ml-1 text-[13px] text-ivory-muted">est.</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>

        {notes.length > 0 && (
          <section className="mt-24 lg:mt-36">
            <h2 className={h2}>Sources</h2>
            <ol className="mt-10 border-b border-surface-border lg:mt-14">
              {notes.map(({ id, label, value, figure: f }) => (
                <li key={id} id={`source-${id}`} className="grid scroll-mt-20 grid-cols-[28px_1fr] gap-x-3 gap-y-1 border-t border-surface-border py-4 text-[14px] leading-[1.6] target:bg-surface md:grid-cols-[28px_1fr_1.6fr_180px] md:gap-x-6">
                  <span className="tabular-nums text-ivory-muted">{id}</span>
                  <span className="text-ivory">{label}, {value}</span>
                  <span className="break-words text-ivory-muted max-md:col-start-2">{sentence(f.confidence)}{f.figureFound === true ? ', found on the page' : ''}.{f.notes ? ` ${tidy(f.notes)}` : ''}</span>
                  {f.source && isValidUrl(f.source)
                    ? <a href={f.source} target="_blank" rel="noopener noreferrer" className="break-words text-ivory underline decoration-ivory-dim underline-offset-4 hover:decoration-ivory max-md:col-start-2">{safeHostname(f.source)}</a>
                    : <span className="text-ivory-muted max-md:col-start-2">No document</span>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>
    </div>
  );
}
