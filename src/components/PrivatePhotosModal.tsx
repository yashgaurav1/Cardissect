/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState, useEffect } from 'react';
import { X, Image as ImageIcon, ExternalLink } from 'lucide-react';
import { IS_PERSONAL_BUILD } from '../types/privateAssets';

interface PrivatePhotosModalProps {
  slug: string;
  carName: string;
  isOpen: boolean;
  onClose: () => void;
}

interface PhotoAsset {
  carId: string;
  kind: string;
  filePath: string;
  sourceNote: string;
  dateAdded: string;
}

export function PrivatePhotosModal({ slug, carName, isOpen, onClose }: PrivatePhotosModalProps) {
  const [photos, setPhotos] = useState<PhotoAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoAsset | null>(null);

  useEffect(() => {
    if (!isOpen || !IS_PERSONAL_BUILD) return;
    setLoading(true);

    fetch('/api/private-assets/manifest.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((manifest) => {
        if (!manifest?.assets) {
          setPhotos([]);
          return;
        }
        const matches = manifest.assets.filter(
          (a: any) => a.carId === slug && a.kind === 'photo'
        );
        setPhotos(matches);
        if (matches.length > 0) setSelectedPhoto(matches[0]);
      })
      .catch(() => setPhotos([]))
      .finally(() => setLoading(false));
  }, [isOpen, slug]);

  if (!isOpen || !IS_PERSONAL_BUILD) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-obsidian/90 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Private Photos Archive"
    >
      <div className="bg-surface border border-surface-border w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-ivory font-sans">
        {/* Header */}
        <div className="h-14 px-6 border-b border-surface-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ImageIcon size={16} className="text-titanium" />
            <h2 className="font-serif text-xl text-ivory">
              {carName} <span className="font-mono text-xs text-stone uppercase tracking-wider ml-2">Personal Archive</span>
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-stone hover:text-ivory p-1.5 transition-colors"
            aria-label="Close photos dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="py-12 text-center text-stone font-mono text-xs">
              Reading private-assets manifest...
            </div>
          ) : photos.length === 0 ? (
            <div className="py-12 text-center space-y-3 font-mono text-xs text-stone">
              <p>No owner-supplied photos found for this vehicle in personal build.</p>
              <p className="text-[12px] text-ivory-muted">
                Add image files to <code className="text-titanium">private-assets/photos/{slug}/</code> and register them in <code className="text-titanium">private-assets/manifest.json</code>.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Active Large Photo */}
              {selectedPhoto && (
                <div className="space-y-3">
                  <div className="bg-obsidian border border-surface-border flex items-center justify-center max-h-[55vh] overflow-hidden">
                    <img
                      src={`/api/private-assets/${selectedPhoto.filePath}`}
                      alt={selectedPhoto.sourceNote}
                      className="max-h-[55vh] w-auto object-contain"
                    />
                  </div>
                  <div className="flex items-start justify-between text-xs border-t border-surface-border pt-2 font-mono">
                    <span className="text-stone">
                      Photo (personal build): <strong className="text-ivory">{selectedPhoto.sourceNote}</strong>
                    </span>
                    <span className="text-stone shrink-0 ml-4">{selectedPhoto.dateAdded}</span>
                  </div>
                </div>
              )}

              {/* Thumbnails grid */}
              {photos.length > 1 && (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 pt-2 border-t border-surface-border">
                  {photos.map((p, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedPhoto(p)}
                      className={`aspect-video bg-obsidian border overflow-hidden transition-all ${
                        selectedPhoto?.filePath === p.filePath
                          ? 'border-titanium ring-1 ring-titanium'
                          : 'border-surface-border opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={`/api/private-assets/${p.filePath}`}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
