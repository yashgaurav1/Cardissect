import React from 'react';
import Link from 'next/link';
import { SiteHeader } from '../../../components/SiteHeader';
import { DimensionalDrawing } from '../../../components/DimensionalDrawing';
import { VehicleRecord, SourcedNumber } from '../../../types/vehicle';
import { silhouetteOf } from '../../../vehicles/fleet/silhouette';
import { safeHostname, isValidUrl } from '../../../utils/url';
import { ArrowLeft, ExternalLink } from 'lucide-react';

export function DataOnlyVehicleView({ vehicle }: { vehicle: VehicleRecord }) {
  // Build indexed footnotes dynamically from all sourced parameters
  const footnotes: { id: number; label: string; value: string; source: string | null; confidence: string; notes?: string; verified?: boolean }[] = [];

  function registerFootnote(
    label: string,
    item: SourcedNumber | null | undefined,
    formatVal?: (v: number) => string
  ): { valueStr: string; footnoteId: number | null } {
    if (!item || item.value == null) return { valueStr: '—', footnoteId: null };
    const valStr = formatVal ? formatVal(item.value) : `${item.value} ${item.unit}`.trim();
    const existing = footnotes.find((f) => f.label === label && f.source === item.source && f.confidence === item.confidence);
    if (existing) return { valueStr: valStr, footnoteId: existing.id };
    const id = footnotes.length + 1;
    footnotes.push({ id, label, value: valStr, source: item.source, confidence: item.confidence, notes: item.notes, verified: item.figureFound === true });
    return { valueStr: valStr, footnoteId: id };
  }

  // Sourced dimensional fields
  const lenFn = registerFootnote('Overall length', vehicle.dimensions?.lengthMM, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} mm`);
  const widthFn = registerFootnote('Overall width', vehicle.dimensions?.widthMM, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} mm`);
  const heightFn = registerFootnote('Overall height', vehicle.dimensions?.heightMM, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} mm`);
  const wbFn = registerFootnote('Wheelbase', vehicle.dimensions?.wheelbaseMM, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} mm`);
  const ohfFn = registerFootnote('Front overhang', vehicle.dimensions?.overhangFrontMM, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} mm`);
  const ohrFn = registerFootnote('Rear overhang', vehicle.dimensions?.overhangRearMM, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} mm`);

  // Powertrain & Output (ICE + Electric / Hybrid)
  const ev = vehicle.electricDrive;
  const dispFn = registerFootnote('Displacement', vehicle.engine?.displacementCC, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} cc`);
  const powerFn = vehicle.engine
    ? registerFootnote('Peak power (hp)', vehicle.engine.peakPowerHP, (v) => `${v} hp`)
    : registerFootnote('Combined electric power', ev?.combinedOutputPowerKW, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} kW`);
  const powerKwFn = vehicle.engine ? registerFootnote('Peak power (kW)', vehicle.engine.peakPowerKW, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} kW`) : null;
  const torqueFn = vehicle.engine
    ? registerFootnote('Peak torque', vehicle.engine.peakTorqueNM, (v) => `${v} Nm`)
    : registerFootnote('Combined electric torque', ev?.combinedOutputTorqueNM, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} Nm`);
  const redlineFn = registerFootnote('Redline', vehicle.engine?.redlineRPM, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} rpm`);
  const compFn = registerFootnote('Compression ratio', vehicle.engine?.compressionRatio, (v) => `${v}:1`);
  const voltFn = registerFootnote('System voltage', ev?.systemVoltageV, (v) => `${v} V`);
  const battFn = registerFootnote('Battery capacity (gross)', ev?.batteryGrossKWH, (v) => `${v} kWh`);
  const evPowerFn = vehicle.engine && ev ? registerFootnote('Combined system power', ev.combinedOutputPowerKW, (v) => `${v} kW`) : null;

  // Mass & Performance
  const weightFn = registerFootnote('Curb weight (DIN)', vehicle.mass?.curbWeightDIN_KG, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} kg`);
  const topSpeedFn = registerFootnote('Top speed', vehicle.performance?.topSpeedKMH, (v) => `${v} km/h`);
  const accelFn = registerFootnote('0–100 km/h acceleration', vehicle.performance?.acceleration0to100KMH, (v) => `${v} s`);
  const accel200Fn = registerFootnote('0–200 km/h acceleration', vehicle.performance?.acceleration0to200KMH, (v) => `${v} s`);
  const cdFn = registerFootnote('Drag coefficient', vehicle.aerodynamics?.dragCoefficientCd, (v) => `${v}`);

  // Structure
  const rigidityFn = registerFootnote('Torsional rigidity', vehicle.torsionalRigidityNMPerDeg, (v) => `${v.toLocaleString('en-US').replace(/,/g, ' ')} Nm/deg`);

  const unsourced = footnotes.filter((f) => f.confidence === 'estimated').length;
  const quoted = footnotes.filter((f) => f.verified).length;

  const drawingFootnotes = {
    length: lenFn.footnoteId ?? undefined,
    height: heightFn.footnoteId ?? undefined,
    wheelbase: wbFn.footnoteId ?? undefined,
    overhangFront: ohfFn.footnoteId ?? undefined,
    overhangRear: ohrFn.footnoteId ?? undefined,
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-ivory pointer-events-auto">
      <SiteHeader make={vehicle.make} model={vehicle.model} />

      <main className="flex-1 max-w-5xl mx-auto px-6 py-12 w-full space-y-12">
        {/* Navigation Breadcrumb */}
        <div>
          <Link
            href="/garage"
            className="inline-flex items-center gap-2 font-sans text-xs text-ivory-muted hover:text-ivory transition-colors mb-6"
          >
            <ArrowLeft size={14} />
            <span>Garage</span>
          </Link>

          {/* Museum Object Title Block */}
          <div className="space-y-2">
            <p className="font-mono text-xs text-ivory-muted">
              {vehicle.assemblyLocation ? `${vehicle.assemblyLocation.toUpperCase()} · ` : ''}
              {vehicle.productionStart}
              {vehicle.productionEnd ? `–${vehicle.productionEnd}` : ''}
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl text-ivory tracking-tight">
              {vehicle.make} <span className="italic">{vehicle.model}</span>
            </h1>
            <p className="font-sans text-base text-ivory-muted pt-1">
              {vehicle.layout} · {vehicle.structureType.replace(/_/g, ' ')} ·{' '}
              {vehicle.engine
                ? `${vehicle.engine.architecture} (${vehicle.engine.aspiration})`
                : vehicle.electricDrive
                ? `${vehicle.electricDrive.motorCount}-motor electric`
                : vehicle.category}
            </p>
          </div>
        </div>

        {/* What this page is, and the way into the 3D view */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl font-sans text-sm leading-relaxed text-ivory-muted">
            {vehicle.review?.status === 'script-verified'
              ? 'An automated check has found every quoted figure in its source.'
              : unsourced === footnotes.length
                ? 'These figures are estimates. None is tied to a specific document yet, so treat them as provisional.'
                : unsourced === 0
                  ? `All ${footnotes.length} figures below come with a source.`
                  : `${quoted > 0 ? `${quoted} of ${footnotes.length} figures quoted directly from a live primary source. ` : ''}${unsourced} ${quoted > 0 ? 'are' : `of the ${footnotes.length} figures below are`} estimates without a specific document behind them.`}
          </p>
          <Link href={`/car/${vehicle.id}`} className="inline-flex shrink-0 items-center justify-center bg-ivory px-5 py-3 font-sans text-[15px] font-medium text-background transition-opacity hover:opacity-90">
            Take it apart in 3D
          </Link>
        </div>

        {/* Side drawing with dimensions */}
        <DimensionalDrawing vehicle={vehicle} silhouette={silhouetteOf(vehicle as never)} footnotes={drawingFootnotes} />

        {/* Two-Column Footnoted Specifications */}
        <div className="space-y-6">
          <h2 className="font-serif text-2xl text-ivory border-b border-surface-border pb-3">
            Technical specifications
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 font-sans text-sm">
            {/* Column 1: Powertrain & Transmission */}
            <div className="space-y-6">
              <div>
                <h3 className="font-serif text-lg text-ivory mb-3">Powertrain & Output</h3>
                <dl className="divide-y divide-surface-border border-t border-b border-surface-border">
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Architecture</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {vehicle.engine ? `${vehicle.engine.architecture} · ${vehicle.engine.aspiration}` : 'Electric drive'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Displacement</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {dispFn.valueStr}
                      {dispFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{dispFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">{vehicle.engine ? 'Peak power (hp)' : 'Peak power (kW)'}</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {powerFn.valueStr}
                      {powerFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{powerFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  {powerKwFn && (
                    <div className="py-2.5 flex justify-between items-baseline gap-4">
                      <dt className="text-ivory-muted text-xs">Peak power (kW)</dt>
                      <dd className="font-mono text-xs text-ivory text-right">
                        {powerKwFn.valueStr}
                        {powerKwFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{powerKwFn.footnoteId}]</sup>}
                      </dd>
                    </div>
                  )}
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Peak torque</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {torqueFn.valueStr}
                      {torqueFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{torqueFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Engine redline</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {redlineFn.valueStr}
                      {redlineFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{redlineFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Compression ratio</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {compFn.valueStr}
                      {compFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{compFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  {ev && (
                    <>
                      <div className="py-2.5 flex justify-between items-baseline gap-4">
                        <dt className="text-ivory-muted text-xs">Battery / voltage</dt>
                        <dd className="font-mono text-xs text-ivory text-right">
                          {battFn.valueStr}{battFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{battFn.footnoteId}]</sup>} · {voltFn.valueStr}{voltFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{voltFn.footnoteId}]</sup>}
                        </dd>
                      </div>
                      {evPowerFn && (
                        <div className="py-2.5 flex justify-between items-baseline gap-4">
                          <dt className="text-ivory-muted text-xs">Combined system power</dt>
                          <dd className="font-mono text-xs text-ivory text-right">
                            {evPowerFn.valueStr}{evPowerFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{evPowerFn.footnoteId}]</sup>}
                          </dd>
                        </div>
                      )}
                    </>
                  )}
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Transmission</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {vehicle.transmission.speeds}-speed {vehicle.transmission.type}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Chassis & Suspension */}
              <div>
                <h3 className="font-serif text-lg text-ivory mb-3">Chassis & Structure</h3>
                <dl className="divide-y divide-surface-border border-t border-b border-surface-border">
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Chassis structure</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {vehicle.structureType.replace(/_/g, ' ')}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Torsional rigidity</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {rigidityFn.valueStr}
                      {rigidityFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{rigidityFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Front suspension</dt>
                    <dd className="font-sans text-xs text-ivory text-right">
                      {vehicle.chassis?.frontSuspension || '—'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Rear suspension</dt>
                    <dd className="font-sans text-xs text-ivory text-right">
                      {vehicle.chassis?.rearSuspension || '—'}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Column 2: Dimensions & Performance */}
            <div className="space-y-6">
              <div>
                <h3 className="font-serif text-lg text-ivory mb-3">Dimensions & Geometry</h3>
                <dl className="divide-y divide-surface-border border-t border-b border-surface-border">
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Length</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {lenFn.valueStr}
                      {lenFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{lenFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Width</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {widthFn.valueStr}
                      {widthFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{widthFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Height</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {heightFn.valueStr}
                      {heightFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{heightFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Wheelbase</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {wbFn.valueStr}
                      {wbFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{wbFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Front overhang</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {ohfFn.valueStr}
                      {ohfFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{ohfFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Rear overhang</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {ohrFn.valueStr}
                      {ohrFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{ohrFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                </dl>
              </div>

              <div>
                <h3 className="font-serif text-lg text-ivory mb-3">Mass & Performance</h3>
                <dl className="divide-y divide-surface-border border-t border-b border-surface-border">
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Curb weight (DIN)</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {weightFn.valueStr}
                      {weightFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{weightFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Drag coefficient</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {cdFn.valueStr}
                      {cdFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{cdFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">Top speed</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {topSpeedFn.valueStr}
                      {topSpeedFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{topSpeedFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">0–100 km/h</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {accelFn.valueStr}
                      {accelFn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{accelFn.footnoteId}]</sup>}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-ivory-muted text-xs">0–200 km/h</dt>
                    <dd className="font-mono text-xs text-ivory text-right">
                      {accel200Fn.valueStr}
                      {accel200Fn.footnoteId && <sup className="text-ivory-muted ml-0.5">[{accel200Fn.footnoteId}]</sup>}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>

        {/* Footnotes & Evidentiary Citations */}
        {footnotes.length > 0 && (
          <div className="border-t border-surface-border pt-8 space-y-4">
            <h3 className="font-serif text-xl text-ivory">Footnotes & primary citations</h3>
            <ol className="space-y-2.5 font-sans text-xs text-ivory-muted">
              {footnotes.map((fn) => (
                <li key={fn.id} className="flex items-start gap-2">
                  <span className="font-mono text-ivory font-medium min-w-[24px]">[{fn.id}]</span>
                  <div>
                    <span className="text-ivory">{fn.label}</span>: {fn.value} (
                    <span className="capitalize">{fn.confidence}</span>
                    {fn.verified ? ' · Quote checked' : ''}
                    {fn.notes ? ` · ${fn.notes}` : ''})
                    {fn.source && isValidUrl(fn.source) ? (
                      <>
                        {' — '}
                        <a
                          href={fn.source}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-ivory hover:underline"
                        >
                          <span>{safeHostname(fn.source)}</span>
                          <ExternalLink size={10} />
                        </a>
                      </>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </main>
    </div>
  );
}
