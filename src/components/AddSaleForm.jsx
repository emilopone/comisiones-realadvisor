import { useState } from "react";
import { calcSale, calcSvc, PAY, DISC_OPTS, PRODUCTS, SRC, fmt } from "../lib/commission";
import { ProdSel, Chk } from "./Common";

export default function AddSaleForm({ onAdd, onCancel }) {
  const [f, setF] = useState({ customer: "", date: new Date().toISOString().split("T")[0], paymentType: "anual", source: "SDR", discounts: ["act100"], commPct: 100, status: "Paid", services: [{ product: "One" }] });
  const u = (k, v) => setF({ ...f, [k]: v });
  const { tc, tRed } = calcSale(f);
  const hasEsc = f.services.some(s => PRODUCTS[s.product]?.cat === "Escaparate Digital");
  const isReduced = f.source === "SDR" || f.source === "INB";

  const toggleD = key => {
    const cur = [...f.discounts];
    const opt = DISC_OPTS[key];
    if (opt.group === "act") {
      const o = key === "act50" ? "act100" : "act50";
      const fl = cur.filter(d => d !== o && d !== key);
      if (!cur.includes(key)) fl.push(key);
      u("discounts", fl);
    } else {
      u("discounts", cur.includes(key) ? cur.filter(d => d !== key) : [...cur, key]);
    }
  };

  return (
    <div style={{ background: "#fff", border: "1px solid #ECEDF0", borderRadius: 10, padding: 20, marginTop: 12 }}>
      <h3 style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 800 }}>Nueva venta</h3>

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 10, marginBottom: 16 }}>
        <div>
          <label style={{ fontSize: 9, color: "#8B8FA3", fontWeight: 600, display: "block", marginBottom: 3 }}>Cliente</label>
          <input value={f.customer} onChange={e => u("customer", e.target.value)} placeholder="Nombre del cliente" style={{ padding: "8px 10px", border: "1px solid #DDDFE5", borderRadius: 6, fontSize: 12, fontFamily: "inherit", width: "100%", boxSizing: "border-box" }} />
        </div>
        <div>
          <label style={{ fontSize: 9, color: "#8B8FA3", fontWeight: 600, display: "block", marginBottom: 3 }}>Fecha</label>
          <input type="date" value={f.date} onChange={e => u("date", e.target.value)} style={{ padding: "8px 10px", border: "1px solid #DDDFE5", borderRadius: 6, fontSize: 12, fontFamily: "inherit", width: "100%", boxSizing: "border-box" }} />
        </div>
      </div>

      <div style={{ marginBottom: 16, padding: 14, background: "#F8FAFC", borderRadius: 8, border: "1px solid #ECEDF0" }}>
        <label style={{ fontSize: 10, color: "#2563EB", fontWeight: 800, display: "block", marginBottom: 8 }}>① Servicios contratados</label>
        {f.services.map((svc, i) => {
          const c = calcSvc(svc.product, f.paymentType, f.discounts, f.commPct, f.source);
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, background: "#fff", padding: "8px 10px", borderRadius: 6, border: "1px solid #ECEDF0" }}>
              <ProdSel value={svc.product} onChange={e => { const ns = [...f.services]; ns[i] = { product: e.target.value }; u("services", ns); }}
                style={{ padding: "5px 8px", border: "1px solid #DDDFE5", borderRadius: 6, fontSize: 11, fontFamily: "inherit", flex: 1 }} />
              <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: "#8B8FA3" }}>{fmt(c.feeAnual)}€/año</span>
              <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, color: "#2563EB" }}>{fmt(c.total)}€</span>
              {f.services.length > 1 && <button onClick={() => u("services", f.services.filter((_, j) => j !== i))} style={{ background: "none", border: "none", color: "#DC2626", cursor: "pointer", fontSize: 14 }}>×</button>}
            </div>
          );
        })}
        <button onClick={() => u("services", [...f.services, { product: "CMA One" }])} style={{ padding: "7px", background: "#F1F2F5", color: "#475569", border: "1px dashed #CBD5E1", borderRadius: 6, cursor: "pointer", fontSize: 10, fontFamily: "inherit", width: "100%" }}>+ Añadir servicio</button>
      </div>

      <div style={{ marginBottom: 16, padding: 14, background: "#F8FAFC", borderRadius: 8, border: "1px solid #ECEDF0" }}>
        <label style={{ fontSize: 10, color: "#2563EB", fontWeight: 800, display: "block", marginBottom: 8 }}>② Tipo de pago</label>
        <div style={{ display: "flex", gap: 6 }}>
          {Object.entries(PAY).map(([k, v]) => (
            <button key={k} onClick={() => u("paymentType", k)} style={{ flex: 1, padding: "10px", border: `2px solid ${f.paymentType === k ? "#2563EB" : "#ECEDF0"}`, borderRadius: 8, background: f.paymentType === k ? "#EFF6FF" : "#fff", cursor: "pointer", textAlign: "center", fontFamily: "inherit" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: f.paymentType === k ? "#2563EB" : "#475569" }}>{v.l}</div>
              <div style={{ fontSize: 10, color: "#8B8FA3" }}>{v.m} MRR</div>
            </button>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 16, padding: 14, background: isReduced ? "#FEF2F2" : "#F8FAFC", borderRadius: 8, border: `1px solid ${isReduced ? "#FCA5A5" : "#ECEDF0"}` }}>
        <label style={{ fontSize: 10, color: "#2563EB", fontWeight: 800, display: "block", marginBottom: 8 }}>③ Fuente</label>
        <div style={{ display: "flex", gap: 6 }}>
          {SRC.map(s => {
            const red = s === "SDR" || s === "INB";
            return (
              <button key={s} onClick={() => u("source", s)} style={{ flex: 1, padding: "10px", border: `2px solid ${f.source === s ? (red ? "#DC2626" : "#10B981") : "#ECEDF0"}`, borderRadius: 8, background: f.source === s ? (red ? "#FEF2F2" : "#ECFDF5") : "#fff", cursor: "pointer", textAlign: "center", fontFamily: "inherit" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: f.source === s ? (red ? "#DC2626" : "#059669") : "#475569" }}>{s}</div>
                {red ? <div style={{ fontSize: 9, color: "#DC2626", fontWeight: 600 }}>−20% comisión</div> : <div style={{ fontSize: 9, color: "#059669", fontWeight: 600 }}>Sin reducción</div>}
              </button>
            );
          })}
        </div>
        {isReduced && <p style={{ margin: "8px 0 0", fontSize: 10, color: "#DC2626" }}>Reducción del 20% aplicada: −{fmt(tRed)}€</p>}
      </div>

      <div style={{ marginBottom: 16, padding: 14, background: "#F8FAFC", borderRadius: 8, border: "1px solid #ECEDF0" }}>
        <label style={{ fontSize: 10, color: "#2563EB", fontWeight: 800, display: "block", marginBottom: 8 }}>④ % Comisión</label>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <input type="number" min={0} max={100} value={f.commPct} onChange={e => u("commPct", Math.min(100, Math.max(0, parseInt(e.target.value) || 0)))}
            style={{ padding: "8px 10px", border: `1px solid ${f.commPct !== 100 ? "#FCA5A5" : "#DDDFE5"}`, borderRadius: 6, fontSize: 14, fontFamily: "'JetBrains Mono',monospace", width: 80, textAlign: "right", fontWeight: 700, color: f.commPct !== 100 ? "#DC2626" : "#1a1a2e", background: f.commPct !== 100 ? "#FEF2F2" : "#fff" }} />
          <span style={{ fontSize: 12, color: "#8B8FA3" }}>%</span>
          {f.commPct !== 100 ? <span style={{ fontSize: 11, color: "#DC2626", fontWeight: 600, background: "#FEF2F2", padding: "3px 8px", borderRadius: 6 }}>Venta compartida con otro closer</span> : <span style={{ fontSize: 11, color: "#8B8FA3" }}>100% = venta individual</span>}
        </div>
      </div>

      {hasEsc && (
        <div style={{ marginBottom: 16, padding: 14, background: "#F8FAFC", borderRadius: 8, border: "1px solid #ECEDF0" }}>
          <label style={{ fontSize: 10, color: "#8B8FA3", fontWeight: 700, display: "block", marginBottom: 8 }}>Descuentos aplicados al cliente</label>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {Object.entries(DISC_OPTS).map(([k, v]) => <Chk key={k} checked={f.discounts.includes(k)} onChange={() => toggleD(k)} label={v.l} />)}
          </div>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 14, borderTop: "1px solid #F1F2F5" }}>
        <span style={{ fontSize: 14, fontWeight: 800, color: "#2563EB", fontFamily: "'JetBrains Mono',monospace" }}>Total comisión: {fmt(tc)}€</span>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onCancel} style={{ padding: "9px 18px", background: "#F1F2F5", color: "#64748B", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}>Cancelar</button>
          <button onClick={() => { if (f.customer && f.date) onAdd(f); }} style={{ padding: "9px 24px", background: "#2563EB", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>Añadir venta</button>
        </div>
      </div>
    </div>
  );
}
