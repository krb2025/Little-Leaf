import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AppProvider } from "./components/AppContext";
import AuthScreen from "./components/AuthScreen";
import WelcomeScreen from "./components/WelcomeScreen";
import OwnerAuth from "./components/OwnerAuth";
import ResetPassword from "./components/ResetPassword";
import LeafMascot from "./components/LeafMascot";
import OwnerDashboard from "./owner/OwnerDashboard";
import CustomerDashboard from "./customer/CustomerDashboard";

type Entry = "welcome" | "user" | "owner";

const storedEntry = (): Entry => {
  try { const v = localStorage.getItem("ll.entry"); return v === "user" || v === "owner" ? v : "welcome"; } catch { return "welcome"; }
};
const storedOwnerHint = (): boolean => {
  try { return localStorage.getItem("ll.ownerHint") === "1"; } catch { return false; }
};

function Gate() {
  const { user, role, loading, signOut, recovery, clearRecovery } = useAuth();
  const [entry, setEntry] = useState<Entry>(storedEntry);
  // Remembers where a signed-in visitor was headed; used to route an already
  // signed-in owner straight back to their panel instead of the customer side.
  const [ownerHint, setOwnerHint] = useState(storedOwnerHint);

  const choose = (e: Entry) => {
    setEntry(e); setOwnerHint(e === "owner");
    try { localStorage.setItem("ll.entry", e); localStorage.setItem("ll.ownerHint", e === "owner" ? "1" : "0"); } catch { /* private mode */ }
  };

  useEffect(() => { if (!user) { setEntry(storedEntry()); setOwnerHint(storedOwnerHint()); } }, [user]);

  if (loading) return <main className="flex min-h-screen flex-col items-center justify-center gap-2 bg-mint"><LeafMascot size={110} /><p className="font-extrabold">Loading Little Leaf…</p></main>;

  // Arrived from a password-reset email link: show the set-new-password screen first.
  if (user && recovery) return <ResetPassword />;

  if (!user) {
    if (entry === "welcome") return <WelcomeScreen onUser={() => choose("user")} onOwner={() => choose("owner")} />;
    if (entry === "owner") return <OwnerAuth onBack={() => choose("user")} />;
    return <AuthScreen onBack={() => choose("welcome")} />;
  }

  // Role comes from the database (my_role); RLS enforces it again on every query,
  // so this switch only picks which UI to show. A customer who picked "Owner" on
  // the welcome screen, or typed an owner URL, still lands on the customer side.
  if (role === "owner") return <OwnerDashboard key="owner" />;
  if (role === "customer") {
    if (ownerHint) {
      // Signed in as a customer but came through the owner door: sign out and
      // show owner sign-in again rather than silently dropping them elsewhere.
      return (
        <main className="flex min-h-screen items-center justify-center bg-mint p-4">
          <div className="card w-full max-w-md space-y-4 bg-cream p-6 text-center shadow-[5px_5px_0_#202020]">
            <div className="flex justify-center"><LeafMascot size={110} /></div>
            <h1 className="text-xl font-extrabold">This is the owner door</h1>
            <p className="text-sm font-semibold text-text/70">You're signed in as a Little Leaf customer, so there's no owner panel for this account.</p>
            <div className="flex flex-col gap-2">
              <button className="btn-primary" onClick={() => { setOwnerHint(false); choose("user"); }}>Go to my User Dashboard</button>
              <button className="btn-ghost" onClick={() => { signOut(); choose("welcome"); }}>Log out</button>
            </div>
          </div>
        </main>
      );
    }
    return <CustomerDashboard key="customer" />;
  }
  return null;
}

export default function App() {
  return <AuthProvider><AppProvider><Gate /></AppProvider></AuthProvider>;
}
