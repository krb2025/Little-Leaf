import { createContext, ReactNode, useContext, useEffect, useState, useCallback } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import type { Role } from "../lib/types";

interface A { user: User | null; role: Role; name: string; loading: boolean; configured: boolean; recovery: boolean;
  signIn: (e: string, p: string) => Promise<void>; signUp: (n: string, e: string, p: string) => Promise<{ needsConfirm: boolean }>;
  signOut: () => Promise<void>; reset: (e: string) => Promise<void>; setName: (n: string) => void; clearRecovery: () => void; }
const Ctx = createContext<A>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<Role>("guest");
  const [name, setName] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      setSession(s);
      // A PASSWORD_RECOVERY event means the user arrived from the reset email link:
      // they hold a temporary session whose only purpose is setting a new password.
      if (e === "PASSWORD_RECOVERY") setRecovery(true);
      if (!s) { setRole("guest"); setName(""); setLoading(false); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;
  useEffect(() => {          // role comes from the DATABASE (my_role), never from browser state or user metadata
    if (!uid) return; let live = true; setLoading(true);
    (async () => {
      const [r, p] = await Promise.all([supabase.rpc("my_role"), supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle()]);
      if (!live) return;
      setRole(r.error ? "customer" : (r.data as Role)); setName(p.data?.full_name ?? ""); setLoading(false);
    })();
    return () => { live = false; };
  }, [uid]);

  const signIn = useCallback(async (email: string, password: string) => { const { error } = await supabase.auth.signInWithPassword({ email, password }); if (error) throw new Error(error.message); }, []);
  const signUp = useCallback(async (full_name: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name } } });
    if (error) throw new Error(error.message); return { needsConfirm: !data.session };
  }, []);
  const signOut = useCallback(async () => { await supabase.auth.signOut(); setRecovery(false); }, []);
  const reset = useCallback(async (email: string) => { const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }); if (error) throw new Error(error.message); }, []);

  return <Ctx.Provider value={{ user: session?.user ?? null, role, name, loading, configured: isSupabaseConfigured, recovery, clearRecovery: () => setRecovery(false), signIn, signUp, signOut, reset, setName }}>{children}</Ctx.Provider>;
}
