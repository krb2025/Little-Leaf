import { FormEvent, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Loader2 } from "lucide-react";
import { BrandLogo } from "./Bits";
import LeafMascot from "./LeafMascot";
import { useAuth } from "../context/AuthContext";

export default function AuthScreen({ onBack }: { onBack?: () => void }) {
  const { signIn, signUp, reset, configured } = useAuth();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(""); setOk(""); const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim(), password = String(f.get("password") ?? ""), name = String(f.get("name") ?? "").trim();
    if (mode === "signup" && (name.length < 2 || password.length < 8)) return setErr("Please enter your name and a password of at least 8 characters.");
    setBusy(true);
    try {
      if (mode === "login") await signIn(email, password);
      else if (mode === "signup") { const r = await signUp(name, email, password); if (r.needsConfirm) setOk("Almost there! Check your email to confirm your account, then log in."); }
      else { await reset(email); setOk("If that email has an account, a reset link is on its way."); }
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-mint p-4">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card w-full max-w-md space-y-4 bg-cream p-6 shadow-[5px_5px_0_#202020]">
        <div className="flex items-center justify-between">
          {onBack ? <button className="btn-ghost !min-h-[40px] !px-2" onClick={onBack} aria-label="Back to welcome"><ArrowLeft size={18} /><span className="text-sm font-bold">Back</span></button> : <span />}
          <span className="chip bg-leaf-light">Customer</span>
        </div>
        <div className="flex justify-center"><BrandLogo /></div>
        <div className="flex justify-center"><LeafMascot size={110} /></div>
        <h1 className="text-center text-xl font-extrabold">{mode === "login" ? "Welcome back!" : mode === "signup" ? "Join Little Leaf" : "Reset your password"}</h1>
        {!configured && <p className="card bg-[#FFE9A8] p-3 text-sm font-semibold">The store isn't connected to its database yet. Add your Supabase URL and key to <code>.env.local</code>, then restart.</p>}
        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && <input name="name" className="input" placeholder="Full name" autoComplete="name" required />}
          <input name="email" type="email" className="input" placeholder="Email" autoComplete="email" required />
          {mode !== "forgot" && <input name="password" type="password" className="input" placeholder="Password" autoComplete={mode === "login" ? "current-password" : "new-password"} required />}
          {err && <p role="alert" className="text-sm font-bold text-[#B3261E]">{err}</p>}{ok && <p role="status" className="text-sm font-bold">{ok}</p>}
          <button disabled={busy || !configured} className="btn-primary w-full disabled:opacity-60">{busy && <Loader2 size={16} className="animate-spin" />}{mode === "login" ? "Log in as User" : mode === "signup" ? "Create account" : "Send reset link"}</button>
        </form>
        <div className="flex justify-between text-sm font-bold">
          {mode === "login" ? <><button className="underline" onClick={() => { setMode("signup"); setErr(""); setOk(""); }}>Create an account</button><button className="underline" onClick={() => { setMode("forgot"); setErr(""); setOk(""); }}>Forgot password?</button></>
            : <button className="underline" onClick={() => { setMode("login"); setErr(""); setOk(""); }}>Back to log in</button>}
        </div>
      </motion.div>
    </main>);
}
