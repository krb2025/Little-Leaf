import { FormEvent, useState } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { BrandLogo } from "./Bits";
import LeafMascot from "./LeafMascot";
import { useAuth } from "../context/AuthContext";

// Shown after the user arrives from a password-reset email link. The recovery
// session is already active; this screen sets the new password.
export default function ResetPassword() {
  const { signOut, clearRecovery } = useAuth();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [ok, setOk] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(""); setOk(false);
    const f = new FormData(e.currentTarget);
    const pw = String(f.get("pw")), confirm = String(f.get("confirm"));
    if (pw.length < 8) return setErr("Use at least 8 characters.");
    if (pw !== confirm) return setErr("The two passwords don't match.");
    setBusy(true);
    try {
      const { error } = await supabaseUpdate(pw);
      if (error) setErr(error.message);
      else { setOk(true); await signOut(); }
    } finally { setBusy(false); }
  };
  const supabaseUpdate = async (pw: string) => (await import("../lib/supabase")).supabase.auth.updateUser({ password: pw });
  return (
    <main className="flex min-h-screen items-center justify-center bg-mint p-4">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card w-full max-w-md space-y-4 bg-cream p-6 shadow-[5px_5px_0_#202020]">
        <div className="flex justify-center"><BrandLogo /></div>
        <div className="flex justify-center"><LeafMascot size={100} /></div>
        {ok ? <>
          <h1 className="text-center text-xl font-extrabold">Password updated!</h1>
          <p className="text-center text-sm font-semibold text-text/70">Your new password is ready. Log in with it now.</p>
          <button className="btn-primary w-full" onClick={() => { clearRecovery(); window.location.assign(window.location.origin); }}>Back to log in</button>
        </> : <>
          <h1 className="text-center text-xl font-extrabold">Choose a new password</h1>
          <form onSubmit={submit} className="space-y-3">
            <input name="pw" type="password" className="input" placeholder="New password (min 8 characters)" autoComplete="new-password" required />
            <input name="confirm" type="password" className="input" placeholder="Confirm new password" autoComplete="new-password" required />
            {err && <p role="alert" className="text-sm font-bold text-[#B3261E]">{err}</p>}
            <button disabled={busy} className="btn-primary w-full disabled:opacity-60">{busy && <Loader2 size={16} className="animate-spin" />}{busy ? "Saving…" : "Save new password"}</button>
          </form>
        </>}
      </motion.div>
    </main>);
}
