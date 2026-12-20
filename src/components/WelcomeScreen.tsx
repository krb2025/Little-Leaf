import { motion } from "framer-motion";
import { ShoppingBag, Store } from "lucide-react";
import { BrandLogo } from "./Bits";
import LeafMascot from "./LeafMascot";
import { useAuth } from "../context/AuthContext";

export default function WelcomeScreen({ onUser, onOwner }: { onUser: () => void; onOwner: () => void }) {
  const { configured } = useAuth();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-mint p-4">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card w-full max-w-xl space-y-5 bg-cream p-6 text-center shadow-[5px_5px_0_#202020] sm:p-8">
        <div className="flex justify-center"><BrandLogo /></div>
        <div className="flex justify-center"><LeafMascot size={130} /></div>
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">Welcome to Little Leaf! 🌿</h1>
          <p className="mt-1.5 text-sm font-medium sm:text-base">Your little world of creativity starts here.</p>
        </div>
        {!configured && <p className="card bg-[#FFE9A8] p-3 text-sm font-semibold">The store isn't connected to its database yet. Add your Supabase URL and key to <code>.env.local</code>, then restart.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <motion.div whileHover={{ y: -3 }} className="card flex flex-col items-center gap-3 bg-white p-5">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-ink bg-leaf"><ShoppingBag size={26} /></span>
            <p className="text-sm font-semibold">I'm here to explore and shop!</p>
            <button onClick={onUser} disabled={!configured} className="btn-primary w-full disabled:opacity-60">Continue as User</button>
          </motion.div>
          <motion.div whileHover={{ y: -3 }} className="card flex flex-col items-center gap-3 bg-white p-5">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-ink bg-[#CDE6F7]"><Store size={26} /></span>
            <p className="text-sm font-semibold">I'm here to manage my store!</p>
            <button onClick={onOwner} disabled={!configured} className="btn-primary w-full bg-[#CDE6F7] disabled:opacity-60">Continue as Owner</button>
          </motion.div>
        </div>
      </motion.div>
    </main>
  );
}
