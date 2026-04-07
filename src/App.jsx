import { useState, useEffect } from "react";
import { supabase } from "./lib/supabase";
import { MO } from "./lib/commission";
import Auth from "./components/Auth";
import CloserView from "./components/CloserView";
import ManagerView from "./components/ManagerView";

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("closer");
  const [month, setMonth] = useState(new Date().getMonth());
  const [year, setYear] = useState(new Date().getFullYear());

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) loadProfile(session.user.id);
      else setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) loadProfile(session.user.id);
      else { setProfile(null); setLoading(false); }
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadProfile = async (userId) => {
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
    setProfile(data);
    setLoading(false);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#F7F8FA", fontFamily: "'Instrument Sans',sans-serif", color: "#8B8FA3" }}>
        Cargando...
      </div>
    );
  }

  if (!session) return <Auth />;
  if (!profile) return <div style={{ padding: 40, textAlign: "center" }}>Cargando perfil...</div>;

  const isManager = profile.role === "manager";

  return (
    <div style={{ fontFamily: "'Instrument Sans',sans-serif", background: "#F7F8FA", minHeight: "100vh", color: "#1a1a2e" }}>
      <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet" />

      <header style={{ background: "#fff", borderBottom: "2px solid #ECEDF0", padding: "0 24px", display: "flex", alignItems: "center", justifyContent: "space-between", height: 56 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <h1 style={{ margin: 0, fontSize: 16, fontWeight: 800, letterSpacing: "-.03em", display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "linear-gradient(135deg,#2563EB,#7C3AED)" }} /> ComisiónApp
          </h1>
          {isManager && (
            <div style={{ display: "flex", gap: 2, background: "#F1F2F5", borderRadius: 8, padding: 3 }}>
              {["closer", "manager"].map(v => (
                <button key={v} onClick={() => setView(v)} style={{ padding: "6px 14px", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit", background: view === v ? "#1a1a2e" : "transparent", color: view === v ? "#fff" : "#8B8FA3" }}>
                  {v === "closer" ? "Mi panel" : "Equipo"}
                </button>
              ))}
            </div>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <select value={month} onChange={e => setMonth(+e.target.value)} style={{ padding: "6px 8px", border: "1px solid #DDDFE5", borderRadius: 6, fontSize: 11, fontFamily: "inherit" }}>{MO.map((m, i) => <option key={i} value={i}>{m}</option>)}</select>
          <select value={year} onChange={e => setYear(+e.target.value)} style={{ padding: "6px 8px", border: "1px solid #DDDFE5", borderRadius: 6, fontSize: 11, fontFamily: "inherit" }}>{[2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}</select>
          <div style={{ width: 1, height: 24, background: "#ECEDF0", margin: "0 4px" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: "#EFF6FF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "#2563EB" }}>
              {(profile.full_name || profile.email || "?").substring(0, 2).toUpperCase()}
            </div>
            <div style={{ fontSize: 11 }}>
              <div style={{ fontWeight: 700 }}>{profile.full_name}</div>
              <div style={{ color: "#8B8FA3", fontSize: 9 }}>{isManager ? "Mánager" : "Closer"}</div>
            </div>
          </div>
          <button onClick={signOut} style={{ padding: "6px 12px", background: "#fff", color: "#64748B", border: "1px solid #ECEDF0", borderRadius: 6, cursor: "pointer", fontSize: 11, fontWeight: 600, fontFamily: "inherit" }}>Salir</button>
        </div>
      </header>

      <main style={{ maxWidth: 1180, margin: "0 auto", padding: "20px 24px" }}>
        {isManager && view === "manager"
          ? <ManagerView user={session.user} month={month} year={year} />
          : <CloserView user={session.user} profile={profile} month={month} year={year} onProfileUpdate={setProfile} />
        }
      </main>
    </div>
  );
}
