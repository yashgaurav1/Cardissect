'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Search, X } from 'lucide-react';
import { useUIStore } from '../stores/uiStore';
import { BrandMark } from './BrandMark';
import { CommandPalette } from './CommandPalette';
import type { AnatomyNode } from '../types/anatomy';
import { IS_PERSONAL_BUILD } from '../types/privateAssets';

interface SiteHeaderProps {
  make?: string;
  model?: string;
  /** Shows a stand-in tag beside the car name when the 3D body is not this car. */
  standIn?: boolean;
  /** Shows an "Illustrative inside" tag: the mechanical parts are laid out from the record. */
  illustrative?: boolean;
  /** Parts the search can jump to (car pages only). */
  parts?: AnatomyNode[];
}

export function SiteHeader({ make, model, standIn = false, illustrative = false, parts }: SiteHeaderProps) {
  const vehicleTitle = make && model;
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { toggleCommandPalette } = useUIStore();

  const links = [
    { href: '/car/porsche-911-gt3-rs-992', label: '911 GT3 RS' },
    { href: '/garage', label: 'Garage' },
    { href: '/drive/porsche-911-gt3-rs-992', label: 'Drive' },
    { href: '/multiplayer', label: 'Multiplayer' },
    { href: '/compare', label: 'Compare' },
    { href: '/coding-system', label: 'Systems' },
    { href: '/about', label: 'About' },
  ];

  return (
    <>
    <header className="h-14 border-b border-surface-border bg-surface px-4 sm:px-6 flex items-center justify-between pointer-events-auto shrink-0 z-50 relative select-none">
      {/* Left: Wordmark */}
      <div className="flex items-center gap-3 shrink-0">
        <Link href="/" aria-label="Car Dissect home" className="rounded-xs">
          <BrandMark />
        </Link>
        {IS_PERSONAL_BUILD && (
          <span
            className="font-mono text-[10px] tracking-wider text-ivory-muted border border-surface-border bg-surface-elevated rounded-xs px-1.5 py-0.5"
            title="Personal non-commercial mode active"
          >
            Personal build
          </span>
        )}
      </div>

      {/* Centre: Car Name in Serif with Italic Emphasis per Section 6 (only at 2xl so nav never collides) */}
      {vehicleTitle && (
        <div className="hidden 2xl:flex flex-1 min-w-0 items-center justify-center px-3 pointer-events-none select-none">
          <span className="font-serif text-base text-ivory tracking-normal truncate">
            {make} <em className="italic font-serif">{model}</em>
          </span>
          {standIn && (
            <span className="ml-2.5 hidden 2xl:inline shrink-0 font-sans text-[12px] text-ivory-muted border border-surface-border px-2 py-0.5">
              Stand-in model
            </span>
          )}
          {illustrative && (
            <span className="ml-2.5 hidden 2xl:inline shrink-0 font-sans text-[12px] text-ivory-muted border border-surface-border px-2 py-0.5">
              Illustrative inside
            </span>
          )}
        </div>
      )}

      {/* Right: Route Links & Command Palette Trigger */}
      <div className="flex items-center gap-2 shrink-0">
        <nav aria-label="Main" className="hidden md:flex items-center gap-1 lg:gap-2.5 font-sans text-[12px] lg:text-[13px] shrink-0">
          {links.map((link) => {
            const isActive =
              link.href === '/'
                ? pathname === '/'
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-1.5 lg:px-2 py-1 whitespace-nowrap transition-colors ${
                  isActive
                    ? 'text-ivory border-b border-ivory font-medium'
                    : 'text-ivory-muted hover:text-ivory'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <button
          onClick={toggleCommandPalette}
          className="flex items-center gap-2 border border-surface-border px-3 py-1.5 font-sans text-[14px] text-ivory-muted transition-colors hover:border-ivory-muted hover:text-ivory md:ml-2"
          title="Search (Ctrl or Cmd + K)"
          aria-label="Search cars and parts"
        >
          <Search size={14} aria-hidden />
          <span className="hidden lg:inline">Search</span>
        </button>

        {/* Mobile Navigation Toggle (<768px, strictly preventing overflow at 390px) */}
        <div className="md:hidden flex items-center">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="px-2.5 py-1 border border-surface-border bg-surface-elevated rounded-sm text-ivory text-sm font-sans flex items-center gap-1.5"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={14} /> : <Menu size={14} />}
            <span>{mobileMenuOpen ? 'Close' : 'Menu'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Panel */}
      {mobileMenuOpen && (
        <div className="md:hidden animate-fade absolute top-14 left-0 right-0 border-b border-surface-border bg-surface p-3 flex flex-col gap-1 z-50 font-sans text-sm">
          {vehicleTitle && (
            <div className="px-3 py-2 border-b border-surface-border mb-1 text-center font-serif text-sm text-ivory">
              {make} <em className="italic">{model}</em>
              {standIn && <span className="block font-sans text-[12px] text-ivory-muted mt-1">Stand-in body</span>}
              {illustrative && <span className="block font-sans text-[12px] text-ivory-muted mt-1">Illustrative inside</span>}
            </div>
          )}
          {links.map((link) => {
            const isActive =
              link.href === '/'
                ? pathname === '/'
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`px-3 py-2 rounded-sm transition-colors flex items-center justify-between ${
                  isActive
                    ? 'bg-surface-elevated text-ivory font-medium border border-surface-active'
                    : 'text-ivory-muted hover:text-ivory hover:bg-surface-elevated'
                }`}
              >
                <span>{link.label}</span>
                {isActive && <span className="text-[12px] text-ivory-muted">Current</span>}
              </Link>
            );
          })}
        </div>
      )}
    </header>
    <CommandPalette parts={parts} />
    </>
  );
}
