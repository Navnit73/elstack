"use client";
import { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Draw-to-sign box (mouse, pen or finger). Calls onChange with a PNG data URL, or null when cleared.
 * Ink is always dark on white so the image reads the same in the PDF and in dark mode.
 */
export function SignaturePad({ onChange, label = "Draw your signature" }: { onChange: (png: string | null) => void; label?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [empty, setEmpty] = useState(true);
  const inked = useRef(false);
  const notify = useRef(onChange); // latest callback without re-running the sizing effect (which clears the box)
  useEffect(() => { notify.current = onChange; });

  // Size the bitmap to the box (and screen density) so strokes stay sharp.
  useEffect(() => {
    const c = canvas.current!;
    let width = 0;
    const fit = () => {
      const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      if (Math.round(r.width) === width) return; // phones fire resize when the address bar hides; only a real width change resets
      width = Math.round(r.width);
      c.width = r.width * dpr; c.height = r.height * dpr;
      const ctx = c.getContext("2d")!;
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#0f1729";
      inked.current = false; setEmpty(true); notify.current(null);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const point = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; last.current = point(e); };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return;
    const p = point(e), ctx = canvas.current!.getContext("2d")!;
    ctx.beginPath(); ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    last.current = p;
    if (!inked.current) { inked.current = true; setEmpty(false); }
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false; last.current = null;
    if (inked.current) notify.current(exportPng(canvas.current!));
  };
  const clear = () => {
    const c = canvas.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    inked.current = false; setEmpty(true); notify.current(null);
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-lg border bg-white">
        <canvas ref={canvas} aria-label={label} role="img" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          className="block h-36 w-full cursor-crosshair touch-none" />
        {empty && <span className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-slate-400">{label}</span>}
        <span aria-hidden className="pointer-events-none absolute inset-x-6 bottom-8 border-b border-dashed border-slate-300" />
      </div>
      <div className="mt-1 flex justify-end">
        <Button type="button" variant="ghost" size="sm" onClick={clear} disabled={empty}><Eraser /> Clear</Button>
      </div>
    </div>
  );
}

/** White background (PDFs and emails expect it), downscaled to keep the image small. */
function exportPng(src: HTMLCanvasElement) {
  const scale = Math.min(1, 600 / src.width);
  const out = document.createElement("canvas");
  out.width = Math.round(src.width * scale); out.height = Math.round(src.height * scale);
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(src, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}
