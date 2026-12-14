import { ImageOff } from "lucide-react";
/** Real uploaded cover, or a clean placeholder (never an unrelated illustration). */
export default function ProductImage({ src, alt, className = "" }: { src?: string | null; alt: string; className?: string }) {
  return src
    ? <img src={src} alt={alt} loading="lazy" decoding="async" className={`h-full w-full object-cover ${className}`} />
    : <div className={`flex h-full w-full flex-col items-center justify-center gap-1 bg-mint text-text/50 ${className}`} role="img" aria-label={`${alt} — no image yet`}><ImageOff size={26} /><span className="text-xs font-bold">No image yet</span></div>;
}
