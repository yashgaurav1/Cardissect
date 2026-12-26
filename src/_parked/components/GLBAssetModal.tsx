'use client';

import React, { useState, useRef } from 'react';
import { useVehicleStore } from '../stores/vehicleStore';
import { UploadCloud, CheckCircle2, X, RefreshCw, FileCode2, Layers } from 'lucide-react';

interface GLBAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GLBAssetModal({ isOpen, onClose }: GLBAssetModalProps) {
  const { customGLBUrl, setCustomGLBUrl, activeVehicleId, vehicleData } = useVehicleStore();
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
      alert('Please upload a valid 3D binary format (.glb or .gltf)');
      return;
    }

    const url = URL.createObjectURL(file);
    setCustomGLBUrl(url);
    setFileName(file.name);
    setFileSize((file.size / (1024 * 1024)).toFixed(2) + ' MB');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleReset = () => {
    if (customGLBUrl) {
      URL.revokeObjectURL(customGLBUrl);
    }
    setCustomGLBUrl(null);
    setFileName(null);
    setFileSize(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-lg bg-surface border border-titanium/40 rounded-xl shadow-2xl p-6 font-mono text-ivory">
        {/* Header */}
        <div className="flex justify-between items-center border-b border-surface-border pb-3 mb-4">
          <div className="flex items-center gap-2">
            <UploadCloud size={16} className="text-titanium-bright" />
            <h2 className="font-serif text-lg text-ivory tracking-tight">
              CUSTOM GLB ASSET PIPELINE
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-ivory-dim hover:text-ivory transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-[11px] text-ivory-muted mb-4 font-sans leading-relaxed">
          In accordance with Section 5 of the Master Brief, each vehicle has an optional{' '}
          <code className="text-titanium-bright">model.glb</code> slot. Drop a licensed or CAD
          model to override the procedural surface synthesizer in real-time.
        </p>

        {/* Drag and Drop Box */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer transition-colors ${
            isDragging
              ? 'border-titanium-bright bg-surface-elevated/80'
              : 'border-surface-border hover:border-titanium/60 bg-surface-elevated/40'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,.gltf"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFile(e.target.files[0]);
              }
            }}
          />
          <UploadCloud size={32} className="text-titanium mb-3" />
          <span className="text-xs text-ivory font-bold mb-1">
            Drag & drop your .glb model here
          </span>
          <span className="text-[10px] text-ivory-dim">or click to browse from disk</span>
        </div>

        {/* Active Custom Model Status */}
        {customGLBUrl && (
          <div className="mt-4 p-3 bg-surface-elevated border border-emerald-900/60 rounded flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
              <div>
                <div className="text-[11px] text-ivory font-bold truncate max-w-[240px]">
                  {fileName || 'custom-model.glb'}
                </div>
                <div className="text-[9px] text-emerald-400">
                  ACTIVE · {fileSize || 'Binary'} · AUTO-ALIGNED
                </div>
              </div>
            </div>
            <button
              onClick={handleReset}
              className="text-[10px] px-2.5 py-1 bg-surface border border-surface-border hover:border-rose-800 text-rose-300 rounded transition-colors flex items-center gap-1"
            >
              <RefreshCw size={10} />
              Revert
            </button>
          </div>
        )}

        {/* ADS-2026 Manifest Note */}
        <div className="mt-4 pt-3 border-t border-surface-border text-[10px] text-ivory-dim flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <FileCode2 size={12} className="text-titanium" />
            <span>Target Vehicle: {vehicleData?.model || activeVehicleId}</span>
          </div>
          <span className="text-[9px] text-titanium-bright uppercase">ADS-2026 Compatible</span>
        </div>
      </div>
    </div>
  );
}