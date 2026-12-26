'use client';

import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  BookOpen,
  Scale,
  Cpu,
  Layers,
  FileText,
  ExternalLink,
  Code,
  Info,
  CheckCircle2,
} from 'lucide-react';

export type AboutTab = 'about' | 'ads2026' | 'methodology' | 'legal' | 'stack';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: AboutTab;
}

export function AboutModal({ isOpen, onClose, defaultTab = 'about' }: AboutModalProps) {
  const [activeTab, setActiveTab] = useState<AboutTab>(defaultTab);

  if (!isOpen) return null;

  const ADS_SYSTEMS = [
    { code: '10', name: 'Structure & Body-in-White', desc: 'Monocoques, spaceframes, subframes, crash boxes, structural bulkheads.' },
    { code: '15', name: 'Exterior Panels & Glazing', desc: 'Clamshells, hoods, doors, roof, glazing, optical light units.' },
    { code: '20', name: 'Internal Combustion Engine', desc: 'Engine block, rotating assembly, valvetrain, intake, turbos, lubrication.' },
    { code: '25', name: 'Electric Drive & Battery', desc: 'Traction motors, inverters, HV battery pack, immersion cooling, DC-DC.' },
    { code: '30', name: 'Transmission & Driveline', desc: 'Transaxles, clutches, gearsets, differentials, propeller & half-shafts.' },
    { code: '35', name: 'Fuel & Exhaust Systems', desc: 'Fuel cells, direct-injection rails, Inconel headers, catalysts, silencers.' },
    { code: '40', name: 'Suspension Systems', desc: 'Wishbones, pushrods, uprights, coil springs, spool-valve dampers, anti-roll bars.' },
    { code: '45', name: 'Steering System', desc: 'EPAS rack, pinion, column, tie rods, electromechanical rear-wheel steering.' },
    { code: '50', name: 'Braking System', desc: 'Carbon-ceramic rotors, monobloc calipers, brake-by-wire, cooling ducts.' },
    { code: '55', name: 'Wheels & Tyres', desc: 'Forged magnesium/aluminum rims, center-locks, compound carcass, TPMS.' },
    { code: '60', name: 'Cooling & Thermal', desc: 'Radiators, charge-air coolers, heat exchangers, high-temp & low-temp loops.' },
    { code: '65', name: 'Aerodynamics & Active Aero', desc: 'Front splitters, venturi ground-effect tunnels, diffusers, active DRS wings.' },
    { code: '70', name: 'Electrical & Avionics', desc: 'Domain controllers, telemetry wiring harnesses, 48V/12V subsystems, sensors.' },
    { code: '80', name: 'Interior & Coachwork', desc: 'Carbon bucket seats, cockpit binnacle, pedal box, ergonomic switchgear.' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in select-text font-mono text-[11px]">
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-surface border border-surface-border rounded-xl shadow-2xl flex flex-col overflow-hidden text-ivory">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-surface-border flex justify-between items-center bg-surface-elevated/60">
          <div className="flex items-center gap-2.5">
            <span className="font-serif text-xl sm:text-2xl text-ivory tracking-tight">
              AUTODISSECT <em className="text-titanium not-italic">/</em>
            </span>
            <span className="text-[10px] uppercase tracking-widest text-titanium bg-surface px-2 py-0.5 rounded border border-surface-border">
              ENGINEERING COMPENDIUM
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded text-ivory-dim hover:text-ivory hover:bg-surface-elevated transition-colors"
            title="Close modal (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 px-4 sm:px-6 pt-3 border-b border-surface-border bg-surface-elevated/20 overflow-x-auto text-[10px] uppercase tracking-wider">
          {[
            { id: 'about', label: 'Overview', icon: BookOpen },
            { id: 'ads2026', label: 'ADS-2026 Standard', icon: Layers },
            { id: 'methodology', label: 'Evidentiary Protocol', icon: ShieldCheck },
            { id: 'legal', label: 'Legal & Nominative Fair Use', icon: Scale },
            { id: 'stack', label: 'Architecture & Stack', icon: Cpu },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-2 border-b-2 font-mono transition-all shrink-0 ${
                  isActive
                    ? 'border-titanium text-titanium-bright font-bold'
                    : 'border-transparent text-ivory-dim hover:text-ivory'
                }`}
              >
                <Icon size={12} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Body */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-6 flex-1 text-ivory-muted leading-relaxed">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'about' && (
            <div className="space-y-5">
              <div>
                <span className="text-[10px] text-titanium uppercase tracking-widest block mb-1">
                  ATELIER MEETS METROLOGY LAB
                </span>
                <h3 className="font-serif text-2xl text-ivory">
                  Quiet, Expensive, Exact.
                </h3>
              </div>

              <p className="font-sans text-[13px] text-ivory-muted leading-relaxed">
                The <strong className="text-ivory">Global Automobile Dissection Encyclopedia (AutoDissect)</strong> is an independent, non-commercial interactive 3D WebGL engineering digital twin and metrology archive documenting the world’s landmark performance, racing, hypercar, and ultra-luxury automobiles.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                <div className="bg-surface-elevated/70 p-3.5 rounded-lg border border-surface-border">
                  <span className="text-titanium text-[10px] uppercase tracking-wider font-bold block mb-1">
                    60 LANDMARK VEHICLES
                  </span>
                  <p className="text-[11px] text-ivory">
                    From 1950s Le Mans and road icons (300 SL Gullwing, GT40 Mk II, Porsche 917K) to contemporary hybrid and electric hypercars (Chiron, Valkyrie, Jesko, Nevera).
                  </p>
                </div>
                <div className="bg-surface-elevated/70 p-3.5 rounded-lg border border-surface-border">
                  <span className="text-titanium text-[10px] uppercase tracking-wider font-bold block mb-1">
                    4 DISSECTION TIERS
                  </span>
                  <p className="text-[11px] text-ivory">
                    Level 0 (Real Motion), Level 1 (Glass Cutaway Structure), Level 2 (Constraint Assembly Explode), and Level 3 (Live Kinematic Engine & Powertrain).
                  </p>
                </div>
                <div className="bg-surface-elevated/70 p-3.5 rounded-lg border border-surface-border">
                  <span className="text-titanium text-[10px] uppercase tracking-wider font-bold block mb-1">
                    PHYSICS TELEMETRY
                  </span>
                  <p className="text-[11px] text-ivory">
                    Deterministic longitudinal dynamics, Pacejka tyre slip curves, 4-circuit thermal simulation, Venturi ground-effect CFD, and procedural acoustic synthesis.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ADS-2026 STANDARD */}
          {activeTab === 'ads2026' && (
            <div className="space-y-5">
              <div>
                <span className="text-[10px] text-titanium uppercase tracking-widest block mb-1">
                  AUTOMOTIVE DISSECTION STANDARD
                </span>
                <h3 className="font-serif text-2xl text-ivory">
                  ADS-2026 System Classification
                </h3>
                <p className="font-sans text-[12px] text-ivory-dim mt-1">
                  In commercial aerospace, ATA iSpec 2200 standardizes every aircraft subsystem into fixed 2-digit chapters. AutoDissect establishes ADS-2026 as the open automotive equivalent.
                </p>
              </div>

              <div className="border border-surface-border rounded-lg overflow-hidden">
                <table className="w-full text-left text-[10px] font-mono">
                  <thead>
                    <tr className="bg-surface-elevated border-b border-surface-border text-ivory-dim uppercase text-[9px] tracking-wider">
                      <th className="p-2 w-12 text-center">Code</th>
                      <th className="p-2 w-48">System Name</th>
                      <th className="p-2">Primary Engineering Scope & Assembly Focus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border/50">
                    {ADS_SYSTEMS.map((s) => (
                      <tr key={s.code} className="hover:bg-surface-elevated/30">
                        <td className="p-2 text-center text-titanium font-bold">{s.code}</td>
                        <td className="p-2 font-bold text-ivory">{s.name}</td>
                        <td className="p-2 text-ivory-dim">{s.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: METHODOLOGY */}
          {activeTab === 'methodology' && (
            <div className="space-y-5">
              <div>
                <span className="text-[10px] text-titanium uppercase tracking-widest block mb-1">
                  ZERO UNVERIFIED NUMBERS
                </span>
                <h3 className="font-serif text-2xl text-ivory">
                  Evidentiary Protocol & Confidence Tiers
                </h3>
              </div>

              <p className="font-sans text-[12px] text-ivory-muted leading-relaxed">
                Every numerical specification in AutoDissect requires a primary source citation and a strict evidentiary confidence rating. No figures are invented to fill cells.
              </p>

              <div className="space-y-3 pt-2">
                <div className="p-3 rounded-lg border border-emerald-900/60 bg-emerald-950/20">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded font-bold text-emerald-400 bg-emerald-950 border border-emerald-800">
                      PUBLISHED
                    </span>
                    <span className="text-ivory font-bold text-[11px]">Primary Manufacturer Spec</span>
                  </div>
                  <p className="text-[10px] text-ivory-dim">
                    Obtained directly from official manufacturer press releases, homologation documents, technical service manuals, or certified instrumented dynamometer and track telemetry.
                  </p>
                </div>

                <div className="p-3 rounded-lg border border-sky-900/60 bg-sky-950/20">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded font-bold text-sky-400 bg-sky-950 border border-sky-800">
                      DERIVED
                    </span>
                    <span className="text-ivory font-bold text-[11px]">First-Principles Calculation</span>
                  </div>
                  <p className="text-[10px] text-ivory-dim">
                    Calculated deterministically from verified published figures using classical physics (e.g., power-to-weight ratio P/W, specific power PS/L, quadratic aerodynamic drag F_drag = 0.5 · ρ · v² · Cd · A, normal tyre load shifts).
                  </p>
                </div>

                <div className="p-3 rounded-lg border border-amber-900/60 bg-amber-950/20">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded font-bold text-amber-400 bg-amber-950 border border-amber-800">
                      ESTIMATED
                    </span>
                    <span className="text-ivory font-bold text-[11px]">Parametric Mass Breakdown</span>
                  </div>
                  <p className="text-[10px] text-ivory-dim">
                    Applied only to component-level part weights when the total dry/curb mass is published, but sub-assembly distribution is derived through CAD volumetric estimation. Always clearly flagged.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: LEGAL */}
          {activeTab === 'legal' && (
            <div className="space-y-5">
              <div>
                <span className="text-[10px] text-titanium uppercase tracking-widest block mb-1">
                  NON-COMMERCIAL RESEARCH ARCHIVE
                </span>
                <h3 className="font-serif text-2xl text-ivory">
                  Legal & Nominative Fair Use
                </h3>
              </div>

              <div className="space-y-3 text-[11px] font-sans text-ivory-dim leading-relaxed">
                <p>
                  <strong>1. Independence:</strong> AutoDissect is an independent educational and engineering research project. It is not affiliated with, endorsed by, sponsored by, or operated by any automobile manufacturer, motorsport organization, or trademark owner.
                </p>
                <p>
                  <strong>2. Nominative Fair Use:</strong> All manufacturer, marque, and model designations (including but not limited to Porsche, Ferrari, Bugatti, Lamborghini, McLaren, Rolls-Royce, Koenigsegg, Rimac, Aston Martin, Mercedes-Benz, Bentley, Ford, and Toyota) are used strictly under the doctrine of <em>nominative fair use</em> solely to identify historical vehicles, engineering designs, and technical specifications accurately.
                </p>
                <p>
                  <strong>3. Zero Trademark Badges:</strong> This application deliberately omits all manufacturer logos, trademarked crests, stylized wordmarks, and press photography. All vehicle representations are procedurally synthesized digital twins rendered from published metrological dimensions.
                </p>
                <p>
                  <strong>4. Open Source Attribution:</strong> All open-source code libraries, algorithms, and typography (Instrument Serif, Inter/Geist Sans, JetBrains Mono) are utilized in strict compliance with their respective MIT, Apache 2.0, and SIL Open Font licenses.
                </p>
              </div>
            </div>
          )}

          {/* TAB 5: ARCHITECTURE & STACK */}
          {activeTab === 'stack' && (
            <div className="space-y-5">
              <div>
                <span className="text-[10px] text-titanium uppercase tracking-widest block mb-1">
                  WEBGL & ENGINEERING RUNTIME
                </span>
                <h3 className="font-serif text-2xl text-ivory">
                  Unified System Architecture
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[10px]">
                <div className="bg-surface-elevated/60 p-3 rounded border border-surface-border space-y-1">
                  <span className="text-titanium uppercase font-bold block">Front-End & Runtime</span>
                  <p className="text-ivory">Next.js 14 App Router, Strict TypeScript, static export deployed with zero runtime servers.</p>
                </div>
                <div className="bg-surface-elevated/60 p-3 rounded border border-surface-border space-y-1">
                  <span className="text-titanium uppercase font-bold block">3D Graphics & Shaders</span>
                  <p className="text-ivory">Three.js r170+, React Three Fiber, Drei, CustomShaderMaterial, post-processing.</p>
                </div>
                <div className="bg-surface-elevated/60 p-3 rounded border border-surface-border space-y-1">
                  <span className="text-titanium uppercase font-bold block">Decoupled State</span>
                  <p className="text-ivory">Zustand atomic stores running outside React render loop to maintain persistent 60 fps simulation.</p>
                </div>
                <div className="bg-surface-elevated/60 p-3 rounded border border-surface-border space-y-1">
                  <span className="text-titanium uppercase font-bold block">Audio Synthesis</span>
                  <p className="text-ivory">Tone.js & Web Audio API procedural acoustic synthesizer simulating firing-order harmonics & turbo boost.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-surface-border flex flex-col sm:flex-row justify-between items-center gap-3 bg-surface-elevated/40 text-[10px]">
          <span className="text-ivory-dim">
            AUTODISSECT · VERSION 2.0.0 · COMPLETE 60-VEHICLE MANIFEST
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-titanium text-background font-bold uppercase tracking-wider rounded hover:bg-white transition-colors"
          >
            Close Dossier
          </button>
        </div>
      </div>
    </div>
  );
}
