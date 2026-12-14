import { AuthProvider, useAuth } from "./context/AuthContext";
import { AppProvider } from "./components/AppContext";
import AuthScreen from "./components/AuthScreen";
import LeafMascot from "./components/LeafMascot";
import OwnerDashboard from "./owner/OwnerDashboard";
import CustomerDashboard from "./customer/CustomerDashboard";

function Gate() {
  const { user, role, loading } = useAuth();
  if (loading) return <main className="flex min-h-screen flex-col items-center justify-center gap-2 bg-mint"><LeafMascot size={110} /><p className="font-extrabold">Loading Little Leaf…</p></main>;
  if (!user) return <AuthScreen />;
  // Role comes from the database; RLS enforces it again on every query, so this switch is only for choosing which UI to show.
  return role === "owner" ? <OwnerDashboard key="owner" /> : <CustomerDashboard key="customer" />;
}
export default function App() { return <AuthProvider><AppProvider><Gate /></AppProvider></AuthProvider>; }
