import { useState } from "react";
import { motion } from "framer-motion";

/** Original Little Leaf mascot — "Leafy". Pure SVG + CSS animation. */
export default function LeafMascot({ size = 160, onClick }: { size?: number; onClick?: () => void }) {
  const [hop, setHop] = useState(false);
  const poke = () => { setHop(true); setTimeout(() => setHop(false), 650); onClick?.(); };
  return (
    <motion.div initial={{ scale: 0, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 180, damping: 12, delay: 0.15 }} style={{ width: size, height: size * 1.1 }}>
      <svg viewBox="0 0 200 220" role="img" aria-label="Leafy, the Little Leaf mascot" className={`mascot ${hop ? "hop" : ""}`} onClick={poke}
        width="100%" height="100%" strokeLinecap="round" strokeLinejoin="round">
        {/* feet */}
        <ellipse cx="78" cy="208" rx="17" ry="8" fill="#85B65B" stroke="#202020" strokeWidth="4" />
        <ellipse cx="122" cy="208" rx="17" ry="8" fill="#85B65B" stroke="#202020" strokeWidth="4" />
        {/* left arm */}
        <path d="M32 142 Q12 150 18 168" fill="none" stroke="#202020" strokeWidth="4" />
        <circle cx="18" cy="170" r="8" fill="#C8F29A" stroke="#202020" strokeWidth="4" />
        {/* sprout */}
        <path d="M100 22 C100 10 106 4 116 2" fill="none" stroke="#202020" strokeWidth="4" />
        <path d="M116 2 C128 -2 138 6 138 14 C128 18 118 12 116 2Z" fill="#85B65B" stroke="#202020" strokeWidth="4" />
        {/* body */}
        <path d="M100 20 C160 40 187 100 172 152 C162 190 126 206 100 206 C74 206 38 190 28 152 C13 100 40 40 100 20Z" fill="#C8F29A" stroke="#202020" strokeWidth="4" />
        <path d="M100 30 L100 62 M100 48 L84 38 M100 48 L116 38" fill="none" stroke="#85B65B" strokeWidth="4" />
        {/* eyes */}
        {[75, 125].map((x) => (
          <g key={x} className="eye">
            <ellipse cx={x} cy="106" rx="15" ry="19" fill="#fff" stroke="#202020" strokeWidth="4" />
            <circle cx={x + 2} cy="110" r="9" fill="#202020" />
            <circle cx={x + 5} cy="105" r="3.2" fill="#fff" />
          </g>
        ))}
        {/* cheeks + smile */}
        <ellipse cx="55" cy="138" rx="9" ry="6" fill="#F6B8AE" opacity=".8" />
        <ellipse cx="145" cy="138" rx="9" ry="6" fill="#F6B8AE" opacity=".8" />
        <path d="M82 138 Q100 170 118 138 Z" fill="#202020" stroke="#202020" strokeWidth="4" />
        <path d="M91 153 Q100 146 109 153 Q100 162 91 153Z" fill="#F6B8AE" />
        {/* waving arm */}
        <g className="arm">
          <path d="M166 142 Q192 134 190 108" fill="none" stroke="#202020" strokeWidth="4" />
          <circle cx="190" cy="104" r="9" fill="#C8F29A" stroke="#202020" strokeWidth="4" />
        </g>
      </svg>
    </motion.div>
  );
}
