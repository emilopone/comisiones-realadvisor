import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Auth() {
  const [mode, setMode] = useState("signin"); // signin | signup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(""); setInfo(""); setLoading(true);

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              role: "manager", // First user is manager so it can test both views
            },
          },
        });
        if (error) throw error;
        if (data.user && !data.session) {
          setInfo("Cuenta creada. Revisa tu email para confirmar.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #f7f8fa 0%, #e8eaf0 100%)", fontFamily: "'Instrument Sans', sans-serif", padding: 20 }}>
      <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet" />

      <div style={{ background: "#fff", borderRadius: 16, padding: 40, width: "100%", maxWidth: 420, boxShadow: "0 20px 60px rgba(0,0,0,.08)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <div style={{ width: 14, height: 14, borderRadius: "50%", background: "linear-gradient(135deg,#2563EB,#7C3AED)" }} />
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: "-0.03em" }}>ComisiónApp</h1>
        </div>
        <p style={{ margin: "0 0 28px", fontSize: 13, color: "#8B8FA3" }}>Sistema de comisiones RealAdvisor</p>

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: "#475569", display: "block", marginBottom: 5 }}>Nombre completo</label>
              <input type="text" required value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Tu nombre"
                style={{ width: "100%", padding: "10px 12px", border: "1px solid #DDDFE5", borderRadius: 8, fontSize: 13, fontFamily: "inherit", boxSizing: "border-box", outline: "none" }} />
            </div>
          )}

          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: "#475569", display: "block", marginBottom: 5 }}>Email</label>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@email.com"
              style={{ width: "100%", padding: "10px 12px", border: "1px solid #DDDFE5", borderRadius: 8, fontSize: 13, fontFamily: "inherit", boxSizing: "border-box", outline: "none" }} />
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: "#475569", display: "block", marginBottom: 5 }}>Contraseña</label>
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" minLength={6}
              style={{ width: "100%", padding: "10px 12px", border: "1px solid #DDDFE5", borderRadius: 8, fontSize: 13, fontFamily: "inherit", boxSizing: "border-box", outline: "none" }} />
          </div>

          {error && <div style={{ padding: "10px 12px", background: "#FEF2F2", border: "1px solid #FCA5A5", borderRadius: 8, color: "#DC2626", fontSize: 12, marginBottom: 14 }}>{error}</div>}
          {info && <div style={{ padding: "10px 12px", background: "#ECFDF5", border: "1px solid #A7F3D0", borderRadius: 8, color: "#065F46", fontSize: 12, marginBottom: 14 }}>{info}</div>}

          <button type="submit" disabled={loading} style={{ width: "100%", padding: "12px", background: loading ? "#94A3B8" : "#2563EB", color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: loading ? "wait" : "pointer", fontFamily: "inherit", marginBottom: 14 }}>
            {loading ? "Procesando..." : mode === "signup" ? "Crear cuenta" : "Iniciar sesión"}
          </button>
        </form>

        <div style={{ textAlign: "center", fontSize: 12, color: "#8B8FA3" }}>
          {mode === "signin" ? "¿No tienes cuenta? " : "¿Ya tienes cuenta? "}
          <button onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); setInfo(""); }}
            style={{ background: "none", border: "none", color: "#2563EB", fontWeight: 600, cursor: "pointer", fontFamily: "inherit", fontSize: 12 }}>
            {mode === "signin" ? "Crear cuenta" : "Iniciar sesión"}
          </button>
        </div>

        {mode === "signup" && (
          <div style={{ marginTop: 16, padding: 12, background: "#FFFBF5", borderRadius: 8, border: "1px solid #F5E6D0" }}>
            <p style={{ margin: 0, fontSize: 11, color: "#92400E", lineHeight: 1.5 }}>
              <strong>Modo prueba:</strong> El primer usuario se crea con rol <strong>mánager</strong>, lo que te permite ver tanto el panel de closer como el panel de mánager.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
