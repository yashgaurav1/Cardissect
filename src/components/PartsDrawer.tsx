'use client';

import React, { useMemo, useState } from 'react';
import { ChevronRight, Crosshair, Eye, EyeOff, RotateCcw, Search, X } from 'lucide-react';
import { PART_STORIES } from '../data/partStories';
import { useVehicleStore } from '../stores/vehicleStore';
import { AnatomyNode, flattenAnatomyTree } from '../types/anatomy';

export { PartInspector } from './PartInspector';

interface PartsDrawerProps {
  /** The car's parts tree: car, system, assembly, part. */
  anatomy?: AnatomyNode | null;
  /** The 911 has written stories for its key parts; other cars start from the parts their own record names. */
  hasStories?: boolean;
  isOpen: boolean;
  onClose: () => void;
}

/** A short way in: the car's most telling parts, in the order you would look at them. */
function startingPoints(parts: AnatomyNode[], hasStories: boolean): { id: string; title: string }[] {
  if (hasStories) return PART_STORIES.slice(0, 10).map((s) => ({ id: s.partId, title: s.title }));
  const named = parts.filter((p) => p.evidence?.length && p.geometry.source !== 'none');
  const order = ['20', '25', '30', '50', '40', '35', '65', '10', '55', '80', '60', '15'];
  return order.flatMap((code) => named.filter((p) => p.systemCode === code).slice(0, 1)).slice(0, 8).map((p) => ({ id: p.id, title: p.name }));
}

export function PartsDrawer({ anatomy, hasStories = false, isOpen, onClose }: PartsDrawerProps) {
  const parts = useMemo(() => (anatomy ? flattenAnatomyTree(anatomy).filter((n) => n.kind === 'part') : []), [anatomy]);
  const start = useMemo(() => startingPoints(parts, hasStories), [parts, hasStories]);
  const [query, setQuery] = useState('');
  const [system, setSystem] = useState('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const selectedPartId = useVehicleStore((s) => s.selectedPartId);
  const selectPart = useVehicleStore((s) => s.selectPart);
  const isolatedPartId = useVehicleStore((s) => s.isolatedPartId);
  const isolatePart = useVehicleStore((s) => s.isolatePart);
  const hiddenPartIds = useVehicleStore((s) => s.hiddenPartIds);
  const toggleHidePart = useVehicleStore((s) => s.toggleHidePart);
  const showAllHiddenParts = useVehicleStore((s) => s.showAllHiddenParts);
  const systems = anatomy?.children ?? [];

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length && system === 'all') return null;
    return parts.filter((p) => (system === 'all' || p.systemCode === system) && words.every((w) => `${p.name} ${p.id}`.toLowerCase().includes(w)));
  }, [query, system, parts]);

  if (!isOpen) return null;

  const row = (p: AnatomyNode) => (
    <PartRow
      key={p.id}
      part={p}
      selected={selectedPartId === p.id}
      isolated={isolatedPartId === p.id}
      hidden={hiddenPartIds.includes(p.id)}
      onSelect={() => selectPart(p.id)}
      onIsolate={() => isolatePart(isolatedPartId === p.id ? null : p.id)}
      onToggleHide={() => toggleHidePart(p.id)}
    />
  );

  return (
    <aside className="z-30 flex h-full w-full shrink-0 flex-col border-r border-surface-border bg-surface font-sans pointer-events-auto md:w-80 md:animate-from-left" aria-label="Parts directory">
      <div className="flex items-center justify-between border-b border-surface-border py-2 pl-4 pr-2">
        <h2 className="text-[15px] font-medium text-ivory">
          Parts <span className="ml-1 font-mono text-xs font-normal text-ivory-muted">{results ? `${results.length} of ${parts.length}` : parts.length}</span>
        </h2>
        <button onClick={onClose} className="p-2 text-ivory-muted transition-colors hover:text-ivory" aria-label="Close parts panel"><X size={16} /></button>
      </div>

      <div className="space-y-2 border-b border-surface-border p-3">
        <div className="relative">
          <Search size={14} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-ivory-muted" />
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a part" aria-label="Find a part" className="w-full border border-surface-border bg-background py-2 pl-9 pr-3 text-sm text-ivory placeholder:text-ivory-muted focus:border-ivory-muted" />
        </div>
        <select value={system} onChange={(e) => setSystem(e.target.value)} aria-label="Filter by system" className="w-full cursor-pointer border border-surface-border bg-background px-3 py-2 text-sm text-ivory">
          <option value="all">All systems</option>
          {systems.map((s) => <option key={s.id} value={s.systemCode}>{s.systemCode} {s.name}</option>)}
        </select>
        {hiddenPartIds.length > 0 && (
          <button
            type="button"
            onClick={showAllHiddenParts}
            className="flex w-full items-center justify-between border border-surface-border bg-surface-elevated px-3 py-1.5 text-xs text-ivory hover:border-ivory transition-colors"
          >
            <span>{hiddenPartIds.length} hidden part{hiddenPartIds.length === 1 ? '' : 's'}</span>
            <span className="inline-flex items-center gap-1 text-titanium"><RotateCcw size={11} aria-hidden /> Show all</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        {results ? (
          results.length ? results.map(row) : <p className="px-4 py-8 text-center text-sm text-ivory-muted">No part matches. Try a shorter word, or all systems.</p>
        ) : (
          <>
            {start.length > 0 && (
              <nav aria-label="Start here" className="border-b border-surface-border py-3">
                <h3 className="px-4 pb-1 text-xs text-ivory-muted">Start here</h3>
                {start.map((s) => (
                  <button key={s.id} type="button" onClick={() => selectPart(s.id)} aria-current={selectedPartId === s.id ? 'true' : undefined} className={`block w-full px-4 py-1.5 text-left text-sm leading-snug transition-colors hover:bg-surface-elevated ${selectedPartId === s.id ? 'bg-surface-elevated text-titanium' : 'text-ivory'}`}>
                    {s.title}
                  </button>
                ))}
              </nav>
            )}
            {systems.map((sys) => (
              <section key={sys.id} className="border-b border-surface-border">
                <Toggle open={!!expanded[sys.id]} onClick={() => setExpanded((e) => ({ ...e, [sys.id]: !e[sys.id] }))} count={flattenAnatomyTree(sys).filter((n) => n.kind === 'part').length}>
                  <span className="mr-2 font-mono text-xs text-titanium">{sys.systemCode}</span>
                  {sys.name}
                </Toggle>
                {expanded[sys.id] && sys.children?.map((asm) => (
                  <div key={asm.id} className="border-t border-surface-border">
                    <h4 className="px-4 pb-1 pt-3 text-xs text-ivory-muted">{asm.name}</h4>
                    {asm.children?.map(row)}
                  </div>
                ))}
              </section>
            ))}
          </>
        )}
      </div>
    </aside>
  );
}

function Toggle({ open, onClick, count, children }: { open: boolean; onClick: () => void; count: number; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={open} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-ivory transition-colors hover:bg-surface-elevated">
      <ChevronRight size={14} aria-hidden className={`shrink-0 text-ivory-muted transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <span className="font-mono text-xs text-ivory-muted">{count}</span>
    </button>
  );
}

function PartRow({ part, selected, isolated, hidden, onSelect, onIsolate, onToggleHide }: { part: AnatomyNode; selected: boolean; isolated: boolean; hidden: boolean; onSelect: () => void; onIsolate: () => void; onToggleHide: () => void }) {
  return (
    <div className={`flex items-center transition-colors ${selected ? 'bg-surface-elevated' : 'hover:bg-surface-elevated'} ${hidden ? 'opacity-50' : ''}`}>
      <div role="button" tabIndex={0} onClick={onSelect} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); } }} aria-pressed={selected} className={`min-w-0 flex-1 cursor-pointer py-2 pl-4 pr-1 text-sm leading-snug ${selected ? 'text-titanium' : 'text-ivory'} ${hidden ? 'line-through' : ''}`}>
        {part.name}
      </div>
      {part.geometry.source !== 'none' && (
        <div className="flex items-center pr-1.5">
          <button onClick={onIsolate} className={`p-1.5 transition-colors ${isolated ? 'text-titanium' : 'text-ivory-muted hover:text-ivory'}`} title={isolated ? 'Show the whole car' : 'Isolate this part'} aria-label={isolated ? 'Show the whole car' : `Isolate ${part.name}`}>
            <Crosshair size={13} />
          </button>
          <button onClick={onToggleHide} className={`p-1.5 transition-colors ${hidden ? 'text-titanium' : 'text-ivory-muted hover:text-ivory'}`} title={hidden ? 'Show this part' : 'Hide this part'} aria-label={hidden ? `Show ${part.name}` : `Hide ${part.name}`}>
            {hidden ? <EyeOff size={13} /> : <Eye size={13} />}
          </button>
        </div>
      )}
    </div>
  );
}
