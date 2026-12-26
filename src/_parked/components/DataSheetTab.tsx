'use client';

import React, { useMemo } from 'react';
import { useVehicleStore } from '../stores/vehicleStore';
import { getVehicleData, getAllVehicles } from '../data/vehicleRegistry';
import { ExternalLink, ShieldCheck, Zap, Cog, Download, FileText, Printer } from 'lucide-react';

export function DataSheetTab() {
  const { activeVehicleId, setActiveVehicle, vehicleData } = useVehicleStore();
  const v = vehicleData || getVehicleData(activeVehicleId);
  const allVehicles = useMemo(() => getAllVehicles().sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model)), []);

  const downloadJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(v, null, 2));
    const dl = document.createElement('a');
    dl.setAttribute('href', dataStr);
    dl.setAttribute('download', `${v.id}-ads2026-homologation.json`);
    dl.click();
  };

  const downloadMarkdown = () => {
    let md = `# ${v.make} ${v.model} (${v.generation || ''})\n\n`;
    md += `**Category:** ${v.category.toUpperCase()} | **Layout:** ${v.layout} | **Standard:** ADS-2026\n\n`;
    md += `## 1. Specifications & Dimensions\n`;
    md += `- Length: ${v.dimensions.lengthMM?.value ?? '—'} mm\n`;
    md += `- Width: ${v.dimensions.widthMM?.value ?? '—'} mm\n`;
    md += `- Height: ${v.dimensions.heightMM?.value ?? '—'} mm\n`;
    md += `- Wheelbase: ${v.dimensions.wheelbaseMM?.value ?? '—'} mm\n`;
    md += `- Kerb Weight: ${v.mass.curbWeightDIN_KG?.value ?? v.mass.dryWeightKG?.value ?? '—'} kg\n\n`;
    md += `## 2. Powertrain & Performance\n`;
    if (v.engine) {
      md += `- Engine: ${v.engine.displacementCC?.value ?? '—'} cc ${v.engine.architecture} (${v.engine.aspiration})\n`;
      md += `- Power: ${v.engine.peakPowerHP?.value ?? '—'} HP (${v.engine.peakPowerKW?.value ?? '—'} kW) @ ${v.engine.peakPowerRPM?.value ?? '—'} RPM\n`;
      md += `- Torque: ${v.engine.peakTorqueNM?.value ?? '—'} Nm @ ${v.engine.peakTorqueRPM?.value ?? '—'} RPM\n`;
      md += `- Redline: ${v.engine.redlineRPM?.value ?? '—'} RPM\n`;
    }
    if (v.electricDrive) {
      md += `- EV Architecture: ${v.electricDrive.motorCount}× ${v.electricDrive.motorType} (${v.electricDrive.systemVoltageV?.value ?? '—'}V)\n`;
      md += `- Combined Output: ${v.electricDrive.combinedOutputPowerKW?.value ?? '—'} kW (${v.electricDrive.combinedOutputTorqueNM?.value ?? '—'} Nm)\n`;
    }
    md += `- 0-100 km/h: ${v.performance.acceleration0to100KMH?.value ?? '—'} s\n`;
    md += `- Top Speed: ${v.performance.topSpeedKMH?.value ?? '—'} km/h\n`;
    md += `- 100-0 km/h Braking: ${v.performance.braking100to0M?.value ?? '—'} m\n\n`;
    md += `## 3. Verified Parts Inventory (${v.partsTree?.length || 0} Components)\n`;
    md += `| Code | Name | Material | Mass (kg) | Confidence |\n`;
    md += `|---|---|---|---|---|\n`;
    v.partsTree?.forEach((p) => {
      md += `| ${p.systemCode}.${p.subCode} | ${p.name} | ${p.material} | ${p.massKG?.value ?? '—'} | ${p.massKG?.confidence ?? 'estimated'} |\n`;
    });
    const dataStr = 'data:text/markdown;charset=utf-8,' + encodeURIComponent(md);
    const dl = document.createElement('a');
    dl.setAttribute('href', dataStr);
    dl.setAttribute('download', `${v.id}-technical-dossier.md`);
    dl.click();
  };

  const renderValueWithSource = (field: any, unitLabel?: string) => {
    if (!field || field.value === null || field.value === undefined) {
      return <span className="text-ivory-dim">—</span>;
    }

    const badgeColor =
      field.confidence === 'published'
        ? 'text-emerald-400 border-emerald-950 bg-emerald-950/40'
        : field.confidence === 'derived'
        ? 'text-sky-400 border-sky-950 bg-sky-950/40'
        : 'text-amber-400 border-amber-950 bg-amber-950/40';

    return (
      <div className="flex items-center gap-2">
        <span className="font-mono text-ivory font-medium">
          {field.value} {unitLabel || field.unit}
        </span>
        <span
          className={`font-mono text-[8px] uppercase tracking-wider px-1.5 py-0.5 border rounded ${badgeColor}`}
          title={field.notes || `Confidence: ${field.confidence}`}
        >
          {field.confidence}
        </span>
        {field.source && (
          <a
            href={field.source}
            target="_blank"
            rel="noreferrer"
            className="text-titanium hover:text-titanium-bright transition-colors"
            title={`Source: ${field.source}`}
          >
            <ExternalLink size={11} />
          </a>
        )}
      </div>
    );
  };

  const isEV = !v.engine && !!v.electricDrive;

  return (
    <div className="w-full h-full p-4 lg:p-8 overflow-y-auto bg-background text-ivory font-mono text-[11px] space-y-8 select-text">
      {/* Header Info & Actions */}
      <div className="border-b border-surface-border pb-6 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] text-titanium uppercase tracking-widest">
              TECHNICAL DOSSIER & HOMOLOGATION
            </span>
            <span className="text-ivory-dim">/</span>
            <select
              value={activeVehicleId}
              onChange={(e) => setActiveVehicle(e.target.value, getVehicleData(e.target.value))}
              className="bg-surface-elevated border border-surface-border rounded px-2 py-0.5 text-ivory text-[10px] font-mono focus:outline-none focus:border-titanium cursor-pointer"
            >
              {allVehicles.map((car) => (
                <option key={car.id} value={car.id} className="bg-surface text-ivory">
                  {car.make} {car.model} ({car.productionStart})
                </option>
              ))}
            </select>
          </div>
          <h1 className="font-serif text-3xl text-ivory font-light">
            {v.make} <em className="italic">{v.model}</em> ({v.generation})
          </h1>
          <p className="text-ivory-muted text-[11px] mt-1">
            ADS-2026 Evidentiary Record · {v.assemblyLocation} · {v.category.toUpperCase()} · LAYOUT: {v.layout}
          </p>
        </div>

        {/* Action Buttons & Verified Badge */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={downloadJson}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-surface-elevated border border-surface-border text-ivory hover:border-titanium hover:text-titanium-bright transition-all text-[10px]"
            title="Download Raw ADS-2026 JSON Evidentiary Dataset"
          >
            <Download size={12} />
            <span>EXPORT JSON</span>
          </button>

          <button
            onClick={downloadMarkdown}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-surface-elevated border border-surface-border text-ivory hover:border-titanium hover:text-titanium-bright transition-all text-[10px]"
            title="Download Formatted Markdown Technical Dossier"
          >
            <FileText size={12} />
            <span>EXPORT MD</span>
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-surface-elevated border border-surface-border text-ivory hover:border-titanium hover:text-titanium-bright transition-all text-[10px]"
            title="Print or Save PDF Technical Specification Sheet"
          >
            <Printer size={12} />
            <span>PRINT / PDF</span>
          </button>

          <div className="flex items-center gap-1.5 bg-surface-elevated px-2.5 py-1.5 rounded border border-emerald-900/60 text-emerald-400">
            <ShieldCheck size={13} />
            <span className="text-[10px] uppercase font-bold tracking-wider">
              100% EVIDENTIARY
            </span>
          </div>
        </div>
      </div>

      {/* Grid of Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* 1. CHASSIS & GEOMETRY */}
        <div className="bg-surface/80 border border-surface-border p-4 rounded-lg space-y-3">
          <h3 className="text-[10px] uppercase text-titanium tracking-wider border-b border-surface-border/60 pb-2 flex items-center justify-between">
            <span>10 · Chassis & Dimensions</span>
            <span className="text-ivory-dim font-normal">{v.structureType.replace(/_/g, ' ')}</span>
          </h3>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Wheelbase</span>
              {renderValueWithSource(v.dimensions.wheelbaseMM)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Length</span>
              {renderValueWithSource(v.dimensions.lengthMM)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Width (Body)</span>
              {renderValueWithSource(v.dimensions.widthMM)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Height</span>
              {renderValueWithSource(v.dimensions.heightMM)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Track (Front / Rear)</span>
              <span className="text-ivory font-medium">
                {v.dimensions.trackFrontMM.value} / {v.dimensions.trackRearMM.value} mm
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Ground Clearance</span>
              {renderValueWithSource(v.dimensions.groundClearanceMM)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Torsional Rigidity</span>
              {renderValueWithSource(v.torsionalRigidityNMPerDeg)}
            </div>
          </div>
        </div>

        {/* 2. POWERTRAIN (ICE / EV / HYBRID) */}
        <div className="bg-surface/80 border border-surface-border p-4 rounded-lg space-y-3">
          <h3 className="text-[10px] uppercase text-titanium tracking-wider border-b border-surface-border/60 pb-2 flex items-center gap-1.5">
            {isEV ? <Zap size={12} className="text-sky-400" /> : <Cog size={12} className="text-titanium" />}
            <span>20 · Powertrain & Energy Spec</span>
          </h3>
          <div className="space-y-2">
            {v.engine && (
              <>
                <div className="flex justify-between items-center">
                  <span className="text-ivory-muted">Engine Architecture</span>
                  <span className="text-ivory font-medium">{v.engine.architecture}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-ivory-muted">Displacement</span>
                  {renderValueWithSource(v.engine.displacementCC)}
                </div>
                {v.engine.boreMM && v.engine.strokeMM && (
                  <div className="flex justify-between items-center">
                    <span className="text-ivory-muted">Bore × Stroke</span>
                    <span className="text-ivory">
                      {v.engine.boreMM.value} × {v.engine.strokeMM.value} mm
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-ivory-muted">Engine Peak Power</span>
                  {renderValueWithSource(v.engine.peakPowerKW, `kW (${v.engine.peakPowerHP.value} hp)`)}
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-ivory-muted">Engine Peak Torque</span>
                  {renderValueWithSource(v.engine.peakTorqueNM)}
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-ivory-muted">Redline Speed</span>
                  {renderValueWithSource(v.engine.redlineRPM)}
                </div>
              </>
            )}

            {v.electricDrive && (
              <>
                <div className="flex justify-between items-center pt-1 border-t border-surface-border/50">
                  <span className="text-ivory-muted">Electric Motors</span>
                  <span className="text-sky-400 font-medium">{v.electricDrive.motorCount}x {v.electricDrive.motorType?.split(' ')[0] || 'PMSM'}</span>
                </div>
                {v.electricDrive.batteryGrossKWH && (
                  <div className="flex justify-between items-center">
                    <span className="text-ivory-muted">Battery Gross Capacity</span>
                    {renderValueWithSource(v.electricDrive.batteryGrossKWH)}
                  </div>
                )}
                {v.electricDrive.systemVoltageV && (
                  <div className="flex justify-between items-center">
                    <span className="text-ivory-muted">Architecture Voltage</span>
                    {renderValueWithSource(v.electricDrive.systemVoltageV)}
                  </div>
                )}
                {v.electricDrive.combinedOutputPowerKW && (
                  <div className="flex justify-between items-center">
                    <span className="text-ivory-muted">Combined Electric Power</span>
                    {renderValueWithSource(v.electricDrive.combinedOutputPowerKW)}
                  </div>
                )}
                {v.electricDrive.combinedOutputTorqueNM && (
                  <div className="flex justify-between items-center">
                    <span className="text-ivory-muted">Combined Electric Torque</span>
                    {renderValueWithSource(v.electricDrive.combinedOutputTorqueNM)}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* 3. AERODYNAMICS & DOWNFORCE */}
        <div className="bg-surface/80 border border-surface-border p-4 rounded-lg space-y-3">
          <h3 className="text-[10px] uppercase text-titanium tracking-wider border-b border-surface-border/60 pb-2">
            65 · Aerodynamics & CFD
          </h3>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Drag Coefficient (Cd)</span>
              {renderValueWithSource(v.aerodynamics.dragCoefficientCd)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Frontal Area</span>
              {renderValueWithSource(v.aerodynamics.frontalAreaM2)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Peak Downforce</span>
              {renderValueWithSource(v.aerodynamics.downforceMaxKG)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Downforce Rated Speed</span>
              {renderValueWithSource(v.aerodynamics.downforceSpeedKMH)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Active DRS Feature</span>
              <span className={v.aerodynamics.dragReductionSystemDRS ? 'text-emerald-400 font-bold' : 'text-ivory-dim'}>
                {v.aerodynamics.dragReductionSystemDRS ? 'Active' : 'Fixed Aero'}
              </span>
            </div>
          </div>
        </div>

        {/* 4. MASS & BALANCE */}
        <div className="bg-surface/80 border border-surface-border p-4 rounded-lg space-y-3">
          <h3 className="text-[10px] uppercase text-titanium tracking-wider border-b border-surface-border/60 pb-2">
            Mass & Weight Distribution
          </h3>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">DIN Curb Weight</span>
              {renderValueWithSource(v.mass.curbWeightDIN_KG)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Dry Weight</span>
              {renderValueWithSource(v.mass.dryWeightKG)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Weight Distribution (F/R)</span>
              <span className="text-ivory">
                {v.mass.weightDistributionFront?.value ?? '—'}% / {v.mass.weightDistributionRear?.value ?? '—'}%
              </span>
            </div>
          </div>
        </div>

        {/* 5. TRANSMISSION & DRIVELINE */}
        <div className="bg-surface/80 border border-surface-border p-4 rounded-lg space-y-3">
          <h3 className="text-[10px] uppercase text-titanium tracking-wider border-b border-surface-border/60 pb-2 flex items-center justify-between">
            <span>30 · {v.transmission.speeds}-Speed {v.transmission.type}</span>
            <span className="text-ivory-dim font-normal truncate max-w-[140px]">{v.transmission.designation}</span>
          </h3>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {v.transmission.gearRatios?.map((r) => (
              <div key={r.gear} className="flex justify-between items-center text-[10px]">
                <span className="text-ivory-muted">Gear {r.gear}</span>
                <span className="text-ivory font-medium">{r.ratio.toFixed(2)} : 1</span>
              </div>
            ))}
            <div className="flex justify-between items-center pt-1 border-t border-surface-border/60 text-[10px]">
              <span className="text-ivory-muted">Final Drive Ratio</span>
              {renderValueWithSource(v.transmission.finalDriveRatio)}
            </div>
          </div>
        </div>

        {/* 6. BRAKING & CHASSIS */}
        <div className="bg-surface/80 border border-surface-border p-4 rounded-lg space-y-3">
          <h3 className="text-[10px] uppercase text-titanium tracking-wider border-b border-surface-border/60 pb-2">
            50 & 55 · Braking & Dynamics
          </h3>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Front Discs</span>
              {renderValueWithSource(v.chassis.brakesFront?.discDiameterMM, `mm ${v.chassis.brakesFront?.material || ''}`)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Rear Discs</span>
              {renderValueWithSource(v.chassis.brakesRear?.discDiameterMM, `mm ${v.chassis.brakesRear?.material || ''}`)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">0–100 km/h (0-62 mph)</span>
              {renderValueWithSource(v.performance.acceleration0to100KMH)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">0–200 km/h (0-124 mph)</span>
              {renderValueWithSource(v.performance.acceleration0to200KMH)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Top Speed (Vmax)</span>
              {renderValueWithSource(v.performance.topSpeedKMH)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">100–0 km/h Braking</span>
              {renderValueWithSource(v.performance.braking100to0M)}
            </div>
            <div className="flex justify-between items-center">
              <span className="text-ivory-muted">Nürburgring Nordschleife</span>
              {renderValueWithSource(v.performance.nurburgringLapTimeSec, 's')}
            </div>
          </div>
        </div>
      </div>

      {/* ADS-2026 Complete Parts Inventory Table */}
      <div className="pt-4 border-t border-surface-border">
        <h3 className="text-[11px] uppercase text-titanium tracking-wider mb-3">
          ADS-2026 Parts Inventory ({v.partsTree?.length || 0} Verified Components)
        </h3>
        <div className="border border-surface-border rounded-lg overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-elevated text-[9px] uppercase text-ivory-dim border-b border-surface-border">
                <th className="p-2.5">Code</th>
                <th className="p-2.5">Component Name</th>
                <th className="p-2.5">Material</th>
                <th className="p-2.5">Mass (kg)</th>
                <th className="p-2.5">Confidence</th>
                <th className="p-2.5">OEM Supplier</th>
                <th className="p-2.5">Primary Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border/60 text-[10px]">
              {v.partsTree?.map((part) => (
                <tr key={part.id} className="hover:bg-surface-elevated/40">
                  <td className="p-2.5 text-titanium font-bold">{part.systemCode}.{part.subCode}</td>
                  <td className="p-2.5 text-ivory font-medium">{part.name}</td>
                  <td className="p-2.5 text-ivory-muted">{part.material}</td>
                  <td className="p-2.5 text-ivory">{part.massKG?.value ?? '—'} kg</td>
                  <td className="p-2.5">
                    <span className="uppercase text-[8px] px-1.5 py-0.5 rounded bg-surface-elevated text-ivory-muted">
                      {part.massKG?.confidence ?? 'estimated'}
                    </span>
                  </td>
                  <td className="p-2.5 text-ivory-dim">{part.supplierOEM ? part.supplierOEM.split('/')[0] : '—'}</td>
                  <td className="p-2.5">
                    {part.massKG?.source ? (
                      <a
                        href={part.massKG.source}
                        target="_blank"
                        rel="noreferrer"
                        className="text-titanium hover:underline flex items-center gap-1"
                      >
                        <ExternalLink size={10} /> Link
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
