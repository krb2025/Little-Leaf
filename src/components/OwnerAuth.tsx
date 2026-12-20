import { FormEvent, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Loader2 } from "lucide-react";
import { BrandLogo } from "./Bits";
import LeafMascot from "./LeafMascot";
import { useAuth } from "../context/AuthContext";

// Dedicated owner sign-in. There is no registration here on purpose: the owner
// role is granted only through SQL run by the store owner, never from this screen.
export default function OwnerAuth({ onBack }: { onBack: () => void }) {
  const { signIn, reset, configured } = useAuth();
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(""); setOk(""); const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim(), password = String(f.get("password") ?? "");
    setBusy(true);
    try {
      if (mode === "login") await signIn(email, password);
      else { await reset(email); setOk("If that email has an account, a reset link is on its way."); }
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-mint p-4">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card w-full max-w-md space-y-4 bg-cream p-6 shadow-[5px_5px_0_#202020]">
        <div className="flex items-center justify-between">
          <button className="btn-ghost !min-h-[40px] !px-2" onClick={onBack} aria-label="Back to welcome"><ArrowLeft size={18} /><span className="text-sm font-bold">Back</span></button>
          <span className="chip bg-[#CDE6F7]">Owner panel</span>
        </div>
        <div className="flex justify-center"><BrandLogo /></div>
        <div className="flex justify-center"><LeafMascot size={100} /></div>
        <h1 className="text-center text-xl font-extrabold">{mode === "login" ? "Owner sign in" : "Reset owner password"}</h1>
        <p className="text-center text-sm font-semibold text-text/70">This door is for the store owner only. New accounts can't be created here.</p>
        {!configured && <p className="card bg-[#FFE9A8] p-3 text-sm font-semibold">The store isn't connected to its database yet. Add your Supabase URL and key to <code>.env.local</code>, then restart.</p>}
        <form onSubmit={submit} className="space-y-3">
          <input name="email" type="email" className="input" placeholder="Owner email" autoComplete="email" required />
          {mode === "login" && <input name="password" type="password" className="input" placeholder="Password" autoComplete="current-password" required />}
          {err && <p role="alert" className="text-sm font-bold text-[#B3261E]">{err}</p>}{ok && <p role="status" className="text-sm font-bold">{ok}</p>}
          <button disabled={busy || !configured} className="btn-primary w-full disabled:opacity-60">{busy && <Loader2 size={16} className="animate-spin" />}{mode === "login" ? "Log in as Owner" : "Send reset link"}</button>
        </form>
        <div className="flex justify-center text-sm font-bold">
          {mode === "login"
            ? <button className="underline" onClick={() => { setMode("forgot"); setErr(""); setOk(""); }}>Forgot password?</button>
            : <button className="underline" onClick={() => { setMode("login"); setErr(""); setOk(""); }}>Back to owner log in</button>}
        </div>
      </motion.div>
    </main>
  );
}
