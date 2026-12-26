'use client';

import React, { useEffect, useState } from 'react';
import { useUIStore } from '../stores/uiStore';
import { useVehicleStore } from '../stores/vehicleStore';
import {
  X,
  Cpu,
  Activity,
  Layers,
  ShieldCheck,
  Zap,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Sliders,
  Sparkles,
} from 'lucide-react';

interface WebGLInfo {
  version: string;
  shadingLanguageVersion: string;
  vendor: string;
  renderer: string;
  unmaskedVendor: string;
  unmaskedRenderer: string;
  maxTextureSize: number;
  maxCubeMapSize: number;
  maxRenderBufferSize: number;
  maxViewportDims: [number, number];
  maxVertexAttribs: number;
  maxVaryingVectors: number;
  maxAnisotropy: number;
  hasFloatBuffers: boolean;
  hasFloatLinear: boolean;
  hasAnisotropic: boolean;
  hasLoseContext: boolean;
  extensions: string[];
}

export function WebGLDiagnosticsModal() {
  const { gpuModalOpen, toggleGpuModal, qualityTier, setQualityTier, themePalette, orthographic } = useUIStore();
  const { sectionPlanes, dissectionLevel } = useVehicleStore();

  const [webglInfo, setWebglInfo] = useState<WebGLInfo | null>(null);
  const [contextStatus, setContextStatus] = useState<'healthy' | 'lost'>('healthy');
  const [fps, setFps] = useState<number>(60);
  const [activeTab, setActiveTab] = useState<'hardware' | 'limits' | 'extensions' | 'pipeline'>('hardware');

  // Query WebGL capabilities on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const canvas = document.createElement('canvas');
      const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGL2RenderingContext | null;

      if (!gl) return;

      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      const unmaskedVendor = debugInfo
        ? (gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) as string)
        : 'Generic Vendor';
      const unmaskedRenderer = debugInfo
        ? (gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) as string)
        : 'Generic WebGL Renderer';

      const anisoExt =
        gl.getExtension('EXT_texture_filter_anisotropic') ||
        gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic') ||
        gl.getExtension('MOZ_EXT_texture_filter_anisotropic');

      const maxAnisotropy = anisoExt
        ? (gl.getParameter((anisoExt as any).MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number)
        : 1;

      const viewportDims = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
      const extensions = gl.getSupportedExtensions() || [];

      setWebglInfo({
        version: gl.getParameter(gl.VERSION) as string,
        shadingLanguageVersion: gl.getParameter(gl.SHADING_LANGUAGE_VERSION) as string,
        vendor: gl.getParameter(gl.VENDOR) as string,
        renderer: gl.getParameter(gl.RENDERER) as string,
        unmaskedVendor,
        unmaskedRenderer,
        maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
        maxCubeMapSize: gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE) as number,
        maxRenderBufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
        maxViewportDims: [viewportDims[0], viewportDims[1]],
        maxVertexAttribs: gl.getParameter(gl.MAX_VERTEX_ATTRIBS) as number,
        maxVaryingVectors: gl.getParameter(gl.MAX_VARYING_VECTORS) as number,
        maxAnisotropy,
        hasFloatBuffers: !!gl.getExtension('EXT_color_buffer_float'),
        hasFloatLinear: !!gl.getExtension('OES_texture_float_linear'),
        hasAnisotropic: !!anisoExt,
        hasLoseContext: !!gl.getExtension('WEBGL_lose_context'),
        extensions,
      });
    } catch (e) {
      console.warn('WebGL diagnostics query error:', e);
    }
  }, []);

  // Frame timing loop to calculate live render FPS
  useEffect(() => {
    if (!gpuModalOpen) return;
    let frameCount = 0;
    let lastTime = performance.now();
    let animId: number;

    const measureFPS = (time: number) => {
      frameCount++;
      if (time - lastTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (time - lastTime)));
        frameCount = 0;
        lastTime = time;
      }
      animId = requestAnimationFrame(measureFPS);
    };

    animId = requestAnimationFrame(measureFPS);
    return () => cancelAnimationFrame(animId);
  }, [gpuModalOpen]);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && gpuModalOpen) {
        toggleGpuModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gpuModalOpen, toggleGpuModal]);

  if (!gpuModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in select-text font-mono text-[11px]">
      <div className="relative w-full max-w-3xl max-h-[90vh] bg-surface border border-surface-border rounded-xl shadow-2xl flex flex-col overflow-hidden text-ivory">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-surface-border flex justify-between items-center bg-surface-elevated/60">
          <div className="flex items-center gap-2.5">
            <Cpu className="text-titanium-bright" size={18} />
            <span className="font-serif text-lg sm:text-xl text-ivory tracking-tight">
              WEBGL 2.0 <em className="text-titanium not-italic">/</em> GPU METROLOGY
            </span>
            <span className="text-[10px] uppercase tracking-widest text-titanium bg-surface px-2 py-0.5 rounded border border-surface-border">
              DIAGNOSTIC INSPECTOR
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Live FPS Badge */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-surface-elevated rounded border border-surface-border">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-emerald-400 font-bold">{fps} FPS</span>
            </div>

            <button
              onClick={toggleGpuModal}
              className="p-1.5 rounded text-ivory-dim hover:text-ivory hover:bg-surface-elevated transition-colors"
              title="Close modal (Esc)"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 px-4 sm:px-6 pt-3 border-b border-surface-border bg-surface-elevated/20 overflow-x-auto text-[10px] uppercase tracking-wider">
          {[
            { id: 'hardware' as const, label: 'GPU Hardware & Driver', icon: Cpu },
            { id: 'limits' as const, label: 'Hardware Limits & Buffers', icon: Layers },
            { id: 'pipeline' as const, label: 'Metrology Rendering Pipeline', icon: Sliders },
            { id: 'extensions' as const, label: `Extensions (${webglInfo?.extensions.length ?? 0})`, icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2 border-b-2 font-medium transition-all whitespace-nowrap ${
                  isSelected
                    ? 'border-titanium text-titanium-bright bg-surface/40'
                    : 'border-transparent text-ivory-muted hover:text-ivory hover:border-surface-border'
                }`}
              >
                <Icon size={12} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 max-h-[60vh] text-ivory-muted leading-relaxed">
          {/* TAB 1: GPU HARDWARE & DRIVER */}
          {activeTab === 'hardware' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 bg-surface-elevated/80 rounded border border-surface-border space-y-1">
                  <span className="text-[9px] text-ivory-dim uppercase tracking-wider block">UNMASKED GPU ACCELERATOR</span>
                  <span className="text-[12px] font-bold text-ivory block font-mono">
                    {webglInfo?.unmaskedRenderer || 'Detecting WebGL Accelerator...'}
                  </span>
                  <span className="text-[9px] text-titanium-bright block">
                    Vendor: {webglInfo?.unmaskedVendor || 'N/A'}
                  </span>
                </div>

                <div className="p-3 bg-surface-elevated/80 rounded border border-surface-border space-y-1">
                  <span className="text-[9px] text-ivory-dim uppercase tracking-wider block">WEBGL RUNTIME CONTEXT</span>
                  <span className="text-[12px] font-bold text-ivory block font-mono">
                    {webglInfo?.version || 'WebGL 2.0 (OpenGL ES 3.0)'}
                  </span>
                  <span className="text-[9px] text-emerald-400 block flex items-center gap-1">
                    <CheckCircle2 size={11} /> Context Active & Fully Accelerated
                  </span>
                </div>
              </div>

              <div className="p-3 bg-surface-elevated/40 rounded border border-surface-border space-y-2 text-[10px]">
                <span className="text-[9px] font-bold uppercase tracking-wider text-titanium block">
                  GLSL SHADING LANGUAGE & DRIVER IMPLEMENTATION
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="flex justify-between border-b border-surface-border/50 pb-1">
                    <span className="text-ivory-dim">GLSL Shading Language:</span>
                    <span className="text-ivory font-mono">{webglInfo?.shadingLanguageVersion || 'WebGL GLSL ES 3.00'}</span>
                  </div>
                  <div className="flex justify-between border-b border-surface-border/50 pb-1">
                    <span className="text-ivory-dim">Core WebGL Vendor:</span>
                    <span className="text-ivory font-mono">{webglInfo?.vendor || 'WebKit / Chromium'}</span>
                  </div>
                  <div className="flex justify-between border-b border-surface-border/50 pb-1">
                    <span className="text-ivory-dim">Power Preference:</span>
                    <span className="text-amber-400 font-bold uppercase">High-Performance</span>
                  </div>
                  <div className="flex justify-between border-b border-surface-border/50 pb-1">
                    <span className="text-ivory-dim">Local Clipping Support:</span>
                    <span className="text-emerald-400 font-bold uppercase">Enabled (3-Axis Plane Slicing)</span>
                  </div>
                </div>
              </div>

              {/* Context Fault-Tolerance Simulator */}
              <div className="p-3.5 bg-surface-elevated/70 rounded-lg border border-titanium/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={14} className="text-titanium-bright" />
                    <span className="text-[10px] font-bold uppercase text-ivory tracking-wider">
                      WEBGL CONTEXT LOSS & RECOVERY SIMULATOR
                    </span>
                  </div>
                  <span className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase ${
                    contextStatus === 'healthy'
                      ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/50'
                      : 'bg-red-950/80 text-red-400 border border-red-500/50 animate-pulse'
                  }`}>
                    {contextStatus === 'healthy' ? 'CONTEXT HEALTHY' : 'CONTEXT LOST'}
                  </span>
                </div>
                <p className="text-[9px] text-ivory-dim">
                  Cardissect implements resilient WebGL context loss listeners with automatic state serialization and zero data loss on device sleep or driver reset.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => {
                      setContextStatus('lost');
                      setTimeout(() => setContextStatus('healthy'), 1800);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 text-[9px] font-bold uppercase tracking-wider rounded bg-surface border border-surface-border text-ivory hover:text-white hover:border-titanium transition-all shadow-sm"
                  >
                    <RefreshCw size={11} />
                    <span>SIMULATE RECOVERY CYCLE</span>
                  </button>
                  {contextStatus === 'lost' && (
                    <span className="text-[9px] text-amber-400 flex items-center gap-1">
                      <AlertTriangle size={11} /> Re-acquiring WebGL2 framebuffer...
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: HARDWARE LIMITS & BUFFERS */}
          {activeTab === 'limits' && (
            <div className="space-y-3 text-[10px]">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-2.5 bg-surface-elevated/80 rounded border border-surface-border">
                  <span className="text-[9px] text-ivory-dim uppercase block">MAX 2D TEXTURE SIZE</span>
                  <span className="text-[13px] font-bold text-titanium-bright font-mono">
                    {webglInfo?.maxTextureSize.toLocaleString()} px
                  </span>
                  <span className="text-[8px] text-ivory-dim block">Up to 16K Master Maps</span>
                </div>

                <div className="p-2.5 bg-surface-elevated/80 rounded border border-surface-border">
                  <span className="text-[9px] text-ivory-dim uppercase block">MAX CUBEMAP SIZE</span>
                  <span className="text-[13px] font-bold text-titanium-bright font-mono">
                    {webglInfo?.maxCubeMapSize.toLocaleString()} px
                  </span>
                  <span className="text-[8px] text-ivory-dim block">HDR Radiance Probes</span>
                </div>

                <div className="p-2.5 bg-surface-elevated/80 rounded border border-surface-border">
                  <span className="text-[9px] text-ivory-dim uppercase block">MAX RENDERBUFFER SIZE</span>
                  <span className="text-[13px] font-bold text-titanium-bright font-mono">
                    {webglInfo?.maxRenderBufferSize.toLocaleString()} px
                  </span>
                  <span className="text-[8px] text-ivory-dim block">FBO Offscreen Targets</span>
                </div>

                <div className="p-2.5 bg-surface-elevated/80 rounded border border-surface-border">
                  <span className="text-[9px] text-ivory-dim uppercase block">MAX ANISOTROPY</span>
                  <span className="text-[13px] font-bold text-emerald-400 font-mono">
                    {webglInfo?.maxAnisotropy}x
                  </span>
                  <span className="text-[8px] text-ivory-dim block">Glancing-Angle Filtering</span>
                </div>

                <div className="p-2.5 bg-surface-elevated/80 rounded border border-surface-border">
                  <span className="text-[9px] text-ivory-dim uppercase block">MAX VERTEX ATTRIBS</span>
                  <span className="text-[13px] font-bold text-titanium-bright font-mono">
                    {webglInfo?.maxVertexAttribs}
                  </span>
                  <span className="text-[8px] text-ivory-dim block">Vertex Buffer Slots</span>
                </div>

                <div className="p-2.5 bg-surface-elevated/80 rounded border border-surface-border">
                  <span className="text-[9px] text-ivory-dim uppercase block">MAX VARYING VECTORS</span>
                  <span className="text-[13px] font-bold text-titanium-bright font-mono">
                    {webglInfo?.maxVaryingVectors}
                  </span>
                  <span className="text-[8px] text-ivory-dim block">Shader Stage Interpolators</span>
                </div>
              </div>

              <div className="p-3 bg-surface-elevated/50 rounded border border-surface-border space-y-2">
                <span className="text-[9px] font-bold uppercase tracking-wider text-ivory block">
                  MAXIMUM VIEWPORT DIMENSIONS
                </span>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-ivory">
                    Width: {webglInfo?.maxViewportDims[0].toLocaleString()} px
                  </span>
                  <span className="text-surface-border">|</span>
                  <span className="font-mono text-ivory">
                    Height: {webglInfo?.maxViewportDims[1].toLocaleString()} px
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: METROLOGY RENDERING PIPELINE */}
          {activeTab === 'pipeline' && (
            <div className="space-y-3 text-[10px]">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-surface-elevated/80 rounded border border-surface-border">
                <div>
                  <span className="text-[9px] text-ivory-dim uppercase block">GRAPHICS PERFORMANCE TIER</span>
                  <span className="text-[12px] font-bold text-titanium-bright uppercase font-mono">
                    {qualityTier} TIER
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['ultra', 'high', 'performance'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setQualityTier(t)}
                      className={`px-2.5 py-1 text-[9px] uppercase tracking-wider rounded border transition-all ${
                        qualityTier === t
                          ? 'bg-titanium text-background font-bold border-titanium shadow-sm'
                          : 'bg-surface border-surface-border text-ivory-muted hover:text-ivory'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 bg-surface-elevated/60 rounded border border-surface-border space-y-1">
                  <span className="text-[9px] text-ivory-dim uppercase block">POST-PROCESSING BLOOM</span>
                  <span className="text-ivory font-bold block">
                    {qualityTier === 'ultra' ? '0.35 Intensity (HDR Threshold 0.85)' : qualityTier === 'high' ? '0.22 Intensity (HDR Threshold 0.88)' : 'Disabled for Performance'}
                  </span>
                  <span className="text-[8px] text-ivory-dim">Emissive Carbon & Brake Rotor Glow</span>
                </div>

                <div className="p-3 bg-surface-elevated/60 rounded border border-surface-border space-y-1">
                  <span className="text-[9px] text-ivory-dim uppercase block">MULTISAMPLING ANTI-ALIASING (MSAA)</span>
                  <span className="text-ivory font-bold block">
                    {qualityTier === 'ultra' ? '4x Hardware MSAA Samples' : qualityTier === 'high' ? '2x Hardware MSAA Samples' : 'FXAA Single-Pass Fast'}
                  </span>
                  <span className="text-[8px] text-ivory-dim">Edge Dissection Smoothing</span>
                </div>

                <div className="p-3 bg-surface-elevated/60 rounded border border-surface-border space-y-1">
                  <span className="text-[9px] text-ivory-dim uppercase block">PROJECTION MATRICES</span>
                  <span className="text-ivory font-bold block">
                    {orthographic ? 'Orthographic Blueprint Isometric' : 'Perspective 42° Metrology FOV'}
                  </span>
                  <span className="text-[8px] text-ivory-dim">Near Plane: 0.1m • Far Plane: 100m</span>
                </div>

                <div className="p-3 bg-surface-elevated/60 rounded border border-surface-border space-y-1">
                  <span className="text-[9px] text-ivory-dim uppercase block">SECTION CLIPPING PLANES</span>
                  <span className="text-ivory font-bold block">
                    {sectionPlanes.enabled ? `Active (${sectionPlanes.axis.toUpperCase()}-Axis cut)` : 'Inactive (Full Volume)'}
                  </span>
                  <span className="text-[8px] text-ivory-dim">Hardware Stencil Buffer Depth Capping</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: EXTENSIONS */}
          {activeTab === 'extensions' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[9px]">
                <div className="p-2 bg-surface-elevated rounded border border-surface-border flex items-center justify-between">
                  <span>FLOAT BUFFERS</span>
                  <span className={webglInfo?.hasFloatBuffers ? 'text-emerald-400 font-bold' : 'text-red-400'}>
                    {webglInfo?.hasFloatBuffers ? 'SUPPORTED' : 'UNAVAILABLE'}
                  </span>
                </div>
                <div className="p-2 bg-surface-elevated rounded border border-surface-border flex items-center justify-between">
                  <span>FLOAT LINEAR</span>
                  <span className={webglInfo?.hasFloatLinear ? 'text-emerald-400 font-bold' : 'text-red-400'}>
                    {webglInfo?.hasFloatLinear ? 'SUPPORTED' : 'UNAVAILABLE'}
                  </span>
                </div>
                <div className="p-2 bg-surface-elevated rounded border border-surface-border flex items-center justify-between">
                  <span>ANISOTROPIC</span>
                  <span className={webglInfo?.hasAnisotropic ? 'text-emerald-400 font-bold' : 'text-red-400'}>
                    {webglInfo?.hasAnisotropic ? `${webglInfo?.maxAnisotropy}x` : 'UNAVAILABLE'}
                  </span>
                </div>
                <div className="p-2 bg-surface-elevated rounded border border-surface-border flex items-center justify-between">
                  <span>LOSE CONTEXT</span>
                  <span className={webglInfo?.hasLoseContext ? 'text-emerald-400 font-bold' : 'text-red-400'}>
                    {webglInfo?.hasLoseContext ? 'SUPPORTED' : 'UNAVAILABLE'}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-surface-elevated/40 rounded border border-surface-border space-y-1 text-[9px] max-h-48 overflow-y-auto font-mono">
                <span className="text-[9px] text-ivory-dim uppercase tracking-wider block mb-1">
                  COMPLETE EXTENSION INVENTORY ({webglInfo?.extensions.length || 0})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {webglInfo?.extensions.map((ext, idx) => (
                    <div key={idx} className="text-ivory-dim hover:text-ivory py-0.5 truncate">
                      • {ext}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 sm:p-4 border-t border-surface-border bg-surface-elevated/40 flex flex-wrap items-center justify-between gap-2 text-[10px] text-ivory-dim">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-titanium-bright" />
            <span>WebGL 2.0 Hardware Metrology Pipeline Active</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-ivory-dim">PRESS</span>
            <kbd className="px-1.5 py-0.5 rounded bg-surface border border-surface-border text-ivory text-[9px]">
              G
            </kbd>
            <span className="text-ivory-dim">OR ESC TO CLOSE</span>
          </div>
        </div>
      </div>
    </div>
  );
}
