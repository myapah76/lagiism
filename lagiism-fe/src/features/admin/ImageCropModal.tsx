import { RotateCcw, X, ZoomIn } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

interface ImageCropModalProps {
  file: File | null;
  aspectRatio: number; // e.g., 16/9 for hero, 16/10 for origin story, 3/4 for product
  aspectLabel: string;
  outputWidth?: number;
  previewOverlay?: {
    eyebrow?: string;
    headline?: string;
    badge?: string;
  };
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  file,
  aspectRatio,
  aspectLabel,
  outputWidth = 1600,
  previewOverlay,
  onCancel,
  onConfirm,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(
    null
  );
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!file) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNaturalSize(null);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [file, onCancel]);

  if (!file || !objectUrl) return null;

  // Compute displayed image base dimensions so it covers the crop frame at zoom = 1
  const getBaseDims = (frameW: number, frameH: number) => {
    if (!naturalSize) return { baseW: frameW, baseH: frameH };
    const imgRatio = naturalSize.w / naturalSize.h;
    const frameRatio = frameW / frameH;
    if (imgRatio > frameRatio) {
      // Image is wider than frame -> fit height, overflow width
      return { baseW: frameH * imgRatio, baseH: frameH };
    }
    // Image is taller than frame -> fit width, overflow height
    return { baseW: frameW, baseH: frameW / imgRatio };
  };

  const clampOffset = (nextX: number, nextY: number, nextZoom: number) => {
    const frame = frameRef.current;
    if (!frame || !naturalSize) return { x: nextX, y: nextY };
    const frameW = frame.clientWidth;
    const frameH = frame.clientHeight;
    const { baseW, baseH } = getBaseDims(frameW, frameH);
    const maxX = Math.max(0, (baseW * nextZoom - frameW) / 2);
    const maxY = Math.max(0, (baseH * nextZoom - frameH) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.origX + dx, dragStartRef.current.origY + dy, zoom));
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom));
  };

  const handleReset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleCropConfirm = async () => {
    const frame = frameRef.current;
    const img = imgRef.current;
    if (!frame || !img || !naturalSize) return;

    setProcessing(true);
    try {
      const frameW = frame.clientWidth;
      const frameH = frame.clientHeight;
      const { baseW, baseH } = getBaseDims(frameW, frameH);
      const renderedW = baseW * zoom;
      const renderedH = baseH * zoom;

      // Top-left of the image inside the frame coordinate space
      const imgLeft = (frameW - renderedW) / 2 + offset.x;
      const imgTop = (frameH - renderedH) / 2 + offset.y;

      // Convert frame viewport (0, 0, frameW, frameH) back to source image pixels
      const scaleX = naturalSize.w / renderedW;
      const scaleY = naturalSize.h / renderedH;
      const srcX = Math.max(0, -imgLeft * scaleX);
      const srcY = Math.max(0, -imgTop * scaleY);
      const srcW = Math.min(naturalSize.w - srcX, frameW * scaleX);
      const srcH = Math.min(naturalSize.h - srcY, frameH * scaleY);

      const targetW = Math.min(outputWidth, Math.round(srcW));
      const targetH = Math.round(targetW / aspectRatio);

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable');

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, targetW, targetH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
      );
      if (!blob) throw new Error('Failed to encode cropped image');

      const baseName = file.name.replace(/\.[^.]+$/, '');
      const croppedFile = new File([blob], `${baseName}-cropped.jpg`, {
        type: 'image/jpeg',
      });
      onConfirm(croppedFile);
    } finally {
      setProcessing(false);
    }
  };

  const frameStyle = frameRef.current
    ? getBaseDims(frameRef.current.clientWidth, frameRef.current.clientHeight)
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop and preview image"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-4xl bg-white text-black border border-black shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-black bg-[#F4F3EF]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#555555]">
              CROP &amp; LIVE PREVIEW // {aspectLabel}
            </p>
            <h3 className="font-mono text-xs font-bold uppercase mt-0.5">
              DRAG TO REPOSITION · ZOOM TO FRAME BEFORE UPLOAD
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel crop"
            className="p-1.5 border border-transparent hover:border-black cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 md:p-6 space-y-5">
          {/* Interactive Crop Frame */}
          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ aspectRatio: String(aspectRatio) }}
            className={`relative w-full overflow-hidden border-2 border-black bg-[#0E0E0E] select-none touch-none ${
              dragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <img
              ref={imgRef}
              src={objectUrl}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
              }}
              style={
                frameStyle
                  ? {
                      width: `${frameStyle.baseW}px`,
                      height: `${frameStyle.baseH}px`,
                      transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                    }
                  : {
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      transform: `translate(-50%, -50%) scale(${zoom})`,
                    }
              }
              className="absolute left-1/2 top-1/2 max-w-none pointer-events-none"
            />

            {/* Subtle Rule-of-Thirds Grid */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3"
            >
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="border border-white/15" />
              ))}
            </div>

            {/* Optional Live Homepage Overlay Preview */}
            {previewOverlay && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none bg-gradient-to-b from-black/30 via-transparent to-black/75 flex flex-col justify-between p-4 md:p-6"
              >
                <div className="flex justify-end">
                  {previewOverlay.badge && (
                    <span className="bg-black/75 text-[#F4F3EF] border border-white/20 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em]">
                      {previewOverlay.badge}
                    </span>
                  )}
                </div>
                <div>
                  {previewOverlay.eyebrow && (
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#EAE8E1]/90">
                      {previewOverlay.eyebrow}
                    </p>
                  )}
                  {previewOverlay.headline && (
                    <p className="text-xl sm:text-3xl font-black uppercase tracking-[-0.04em] text-[#F4F3EF] mt-1 leading-none">
                      {previewOverlay.headline}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Controls: Zoom Slider + Reset + Confirm */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#E0E0E0] pt-4">
            <div className="flex items-center gap-3 flex-1 max-w-sm">
              <ZoomIn size={16} className="text-[#555555] shrink-0" aria-hidden="true" />
              <input
                type="range"
                min={1}
                max={3}
                step={0.02}
                value={zoom}
                onChange={(e) => handleZoomChange(Number(e.target.value))}
                aria-label="Zoom image"
                className="flex-1 accent-black cursor-pointer"
              />
              <span className="font-mono text-xs font-bold w-12 text-right">
                {zoom.toFixed(2)}×
              </span>
              <button
                type="button"
                onClick={handleReset}
                title="Reset crop"
                className="inline-flex items-center gap-1 border border-black px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer"
              >
                <RotateCcw size={12} aria-hidden="true" />
                RESET
              </button>
            </div>

            <div className="flex items-center gap-2.5 justify-end">
              <button
                type="button"
                onClick={onCancel}
                disabled={processing}
                className="border border-black px-4 py-2.5 font-mono text-xs font-bold uppercase hover:bg-[#F4F4F4] cursor-pointer"
              >
                CANCEL
              </button>
              <button
                type="button"
                onClick={handleCropConfirm}
                disabled={processing || !naturalSize}
                className="bg-black text-white border border-black px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
              >
                {processing ? 'PROCESSING...' : 'CROP & UPLOAD'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
