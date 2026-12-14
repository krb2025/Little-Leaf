import { useCallback, useEffect, useState } from "react";
import Cropper, { Area } from "react-easy-crop";
import { Loader2, RotateCw } from "lucide-react";
import { Modal } from "./AppContext";

const ASPECTS = [{ l: "Product 4:3", v: 4 / 3 }, { l: "Square 1:1", v: 1 }, { l: "Portrait 3:4", v: 3 / 4 }, { l: "Wide 16:9", v: 16 / 9 }];
export const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
export const MAX_SOURCE_MB = 10;

export function validateImage(f: File): string | null {
  if (!ACCEPT.includes(f.type)) return "Please choose a JPG, PNG or WEBP image.";
  if (f.size > MAX_SOURCE_MB * 1024 * 1024) return `Image must be under ${MAX_SOURCE_MB} MB.`;
  return null;
}
const load = (u: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Could not read image")); i.src = u; });

async function exportCrop(src: string, a: Area, rot: number): Promise<Blob> {
  const img = await load(src), r = (rot * Math.PI) / 180, sin = Math.abs(Math.sin(r)), cos = Math.abs(Math.cos(r));
  const bw = img.width * cos + img.height * sin, bh = img.width * sin + img.height * cos;
  const big = document.createElement("canvas"); big.width = bw; big.height = bh;
  const g = big.getContext("2d")!; g.translate(bw / 2, bh / 2); g.rotate(r); g.translate(-img.width / 2, -img.height / 2); g.drawImage(img, 0, 0);
  const k = Math.min(1, 1600 / Math.max(a.width, a.height)), out = document.createElement("canvas");
  out.width = Math.round(a.width * k); out.height = Math.round(a.height * k);
  out.getContext("2d")!.drawImage(big, a.x, a.y, a.width, a.height, 0, 0, out.width, out.height);
  return new Promise((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error("Could not export image"))), "image/webp", 0.9));
}

export default function ImageCropperModal({ file, aspect: a0 = 4 / 3, onCancel, onDone }: { file: File | null; aspect?: number; onCancel: () => void; onDone: (blob: Blob) => void }) {
  const [src, setSrc] = useState(""); const [crop, setCrop] = useState({ x: 0, y: 0 }); const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0); const [aspect, setAspect] = useState(a0); const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { if (!file) return; const u = URL.createObjectURL(file); setSrc(u); setCrop({ x: 0, y: 0 }); setZoom(1); setRot(0); setErr(""); return () => URL.revokeObjectURL(u); }, [file]);  // editing-only URL, never stored
  const onComplete = useCallback((_: Area, px: Area) => setArea(px), []);
  const save = async () => { if (!area) return; setBusy(true); setErr(""); try { onDone(await exportCrop(src, area, rot)); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return (
    <Modal open={!!file} onClose={onCancel} title="Edit image">
      <div className="space-y-3">
        <div className="relative h-64 overflow-hidden rounded-xl border-2 border-ink bg-ink sm:h-72">
          {src && <Cropper image={src} crop={crop} zoom={zoom} rotation={rot} aspect={aspect} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={onComplete} />}</div>
        <label className="block text-xs font-bold">Zoom<input type="range" min={1} max={3} step={0.02} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-full accent-[#85B65B]" aria-label="Zoom" /></label>
        <div className="flex flex-wrap items-center gap-2">
          <select className="input !w-auto" value={aspect} onChange={(e) => setAspect(Number(e.target.value))} aria-label="Aspect ratio">{ASPECTS.map((x) => <option key={x.l} value={x.v}>{x.l}</option>)}</select>
          <button type="button" className="btn-ghost" onClick={() => setRot((rot + 90) % 360)}><RotateCw size={16} />Rotate</button></div>
        <p className="text-xs font-semibold text-text/60">Drag to reposition. Pinch or use the slider to zoom.</p>
        {err && <p role="alert" className="text-sm font-bold text-[#B3261E]">{err}</p>}
        <div className="flex gap-2"><button type="button" className="btn-ghost flex-1" onClick={onCancel}>Cancel</button>
          <button type="button" disabled={busy || !area} className="btn-primary flex-1" onClick={save}>{busy && <Loader2 size={16} className="animate-spin" />}Use this image</button></div>
      </div>
    </Modal>);
}
