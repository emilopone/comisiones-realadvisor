import { useState } from "react";
import { calcSale, calcSvc, PAY, DISC_OPTS, PRODUCTS, SRC, fmt } from "../lib/commission";
import { ProdSel, Chk, SourceBadge } from "./Common";

export default function SaleCard({ sale, onUpdate, onRemove, onUpdateSvcs, readOnly }) {
  const [exp, setExp] = useState(false);
  const { tc, tRed, det } = calcSale(sale);
  const st = sale.status === "Paid" ? { bg: "#D1FAE5", c: "#065F46", l: "Paid" } : { bg: "#DBEAFE", c: "#1E40AF", l: "Processing" };
  const hasEsc = (sale.services || []).some(s => PRODUCTS[s.product]?.cat === "Escaparate Digital");
  const isReduced = sale.source === "SDR" || sale.source === "INB";

  const toggleDisc = key => {
    if (readOnly) return;
    const cur = [...(sale.discounts || [])];
    const opt = DISC_OPTS[key];
    if (opt.group === "act") {
      const o = key === "act50" ? "act100" : "act50";
      const fl = cur.filter(d => d !== o && d !== key);
      if (!cur.includes(key)) fl.push(key);
      onUpdate(sale.id, "discounts", fl);
    } else {
      onUpdate(sale.id, "discounts", cur.includes(key) ? cur.filter(d => d !== key) : [...cur, key]);
    }
  };

  return (
    <div style={{ background: "#fff", border: `1px solid ${isReduced ? "#FECACA" : "#ECEDF0"}`, borderRadius: 10, overflow: "hidden", boxShadow: exp ? "0 2px 12px rgba(0,0,0,.06)" : "none" }}>
      <div onClick={() => setExp(!exp)} style={{ display: "grid", gridTemplateColumns: "minmax(160px,2fr) 1fr 80px 70px 50px 90px 28px", alignItems: "center", gap: 8, padding: "12px 16px", cursor: "pointer", borderBottom: exp ? "1px solid #F1F2F5" : "none" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 9, color: "#94A3B8", transform: exp ? "rotate(90deg)" : "none", transition: "transform .15s" }}>▶</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>{sale.customer}</div>
            <div style={{ fontSize: 10, color: "#8B8FA3" }}>{sale.date} · <span style={{ display: "inline-block", padding: "1px 6px", borderRadius: 10, fontSize: 9, fontWeight: 700, background: st.bg, color: st.c }}>{st.l}</span></div>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
          {(sale.services || []).map((svc, i) => {
            const prod = PRODUCTS[svc.product];
            const price = prod?.p[sale.paymentType] || 0;
            return <span key={i} style={{ fontSize: 10, padding: "2px 7px", borderRadius: 5, background: "#F1F2F5", color: "#475569" }}>{svc.product} <span style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 600 }}>{fmt(price)}€</span></span>;
          })}
        </div>

        <span style={{ fontSize: 10, color: "#8B8FA3" }}>{PAY[sale.paymentType]?.l}</span>
        <SourceBadge source={sale.source} />
        <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono',monospace", color: sale.commPct !== 100 ? "#DC2626" : "#8B8FA3", textAlign: "right", fontWeight: sale.commPct !== 100 ? 700 : 400 }}>{sale.commPct}%</span>

        <div style={{ textAlign: "right" }}>
          {isReduced && <div style={{ fontSize: 9, textDecoration: "line-through", color: "#94A3B8", fontFamily: "'JetBrains Mono',monospace" }}>{fmt(tc + tRed)}€</div>}
          <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 13, fontWeight: 800, color: "#2563EB" }}>{fmt(tc)}€</div>
        </div>

        <div onClick={e => e.stopPropagation()} style={{ textAlign: "center" }}>
          {!readOnly && (
            <button onClick={() => onRemove(sale.id)} style={{ background: "none", border: "none", color: "#CBD5E1", cursor: "pointer", fontSize: 14, padding: 0 }}
              onMouseEnter={e => e.target.style.color = "#EF4444"} onMouseLeave={e => e.target.style.color = "#CBD5E1"}>×</button>
          )}
        </div>
      </div>

      {exp && (
        <div style={{ padding: "16px 16px 16px 36px", background: "#FAFBFC" }} onClick={e => e.stopPropagation()}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <div>
                  <label style={{ fontSize: 9, color: "#8B8FA3", fontWeight: 600, display: "block", marginBottom: 3 }}>① Tipo de pago</label>
                  <select disabled={readOnly} value={sale.paymentType} onChange={e => onUpdate(sale.id, "paymentType", e.target.value)} style={{ padding: "7px 8px", border: "1px solid #DDDFE5", borderRadius: 6, fontSize: 11, fontFamily: "inherit", width: "100%", boxSizing: "border-box" }}>
                    {Object.entries(PAY).map(([k, v]) => <option key={k} value={k}>{v.l} ({v.m} MRR)</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 9, color: "#8B8FA3", fontWeight: 600, display: "block", marginBottom: 3 }}>② Fuente</label>
                  <select disabled={readOnly} value={sale.source} onChange={e => onUpdate(sale.id, "source", e.target.value)} style={{ padding: "7px 8px", border: `1px solid ${isReduced ? "#FCA5A5" : "#DDDFE5"}`, borderRadius: 6, fontSize: 11, fontFamily: "inherit", width: "100%", boxSizing: "border-box", background: isReduced ? "#FEF2F2" : "#fff" }}>
                    {SRC.map(s => <option key={s} value={s}>{s}{(s === "SDR" || s === "INB") ? " (−20%)" : ""}</option>)}
                  </select>
                  {isReduced && <p style={{ margin: "3px 0 0", fontSize: 9, color: "#DC2626", fontWeight: 600 }}>Reducción 20%: −{fmt(tRed)}€</p>}
                </div>
              </div>
              <div>
                <label style={{ fontSize: 9, color: "#8B8FA3", fontWeight: 600, display: "block", marginBottom: 3 }}>③ % Comisión</label>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="number" min={0} max={100} disabled={readOnly} value={sale.commPct} onChange={e => onUpdate(sale.id, "commPct", Math.min(100, Math.max(0, parseInt(e.target.value) || 0)))}
                    style={{ padding: "7px 8px", border: `1px solid ${sale.commPct !== 100 ? "#FCA5A5" : "#DDDFE5"}`, borderRadius: 6, fontSize: 13, fontFamily: "'JetBrains Mono',monospace", width: 80, textAlign: "right", fontWeight: 700, color: sale.commPct !== 100 ? "#DC2626" : "#1a1a2e", background: sale.commPct !== 100 ? "#FEF2F2" : "#fff" }} />
                  <span style={{ fontSize: 11, color: "#8B8FA3" }}>%</span>
                  {sale.commPct !== 100 && <span style={{ fontSize: 10, color: "#DC2626", fontWeight: 600 }}>Venta compartida</span>}
                </div>
              </div>
              {hasEsc && (
                <div>
                  <label style={{ fontSize: 9, color: "#8B8FA3", fontWeight: 600, display: "block", marginBottom: 6 }}>Descuentos aplicados</label>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {Object.entries(DISC_OPTS).map(([k, v]) => <Chk key={k} checked={(sale.discounts || []).includes(k)} onChange={() => toggleDisc(k)} label={v.l} />)}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label style={{ fontSize: 9, color: "#8B8FA3", fontWeight: 600, display: "block", marginBottom: 6 }}>Servicios contratados</label>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {(sale.services || []).map((svc, i) => {
                  const c = calcSvc(svc.product, sale.paymentType, sale.discounts, sale.commPct, sale.source);
                  const prod = PRODUCTS[svc.product];
                  const catCol = prod?.cat === "Escaparate Digital" ? "#2563EB" : prod?.cat === "Informes CMA/AVM" ? "#059669" : "#D97706";
                  return (
                    <div key={i} style={{ background: "#fff", borderRadius: 8, border: "1px solid #ECEDF0", padding: "10px 12px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                        <div style={{ width: 3, height: 20, borderRadius: 2, background: catCol, flexShrink: 0 }} />
                        <ProdSel value={svc.product} onChange={e => { if (readOnly) return; const ns = [...sale.services]; ns[i] = { ...ns[i], product: e.target.value }; onUpdateSvcs(sale.id, ns); }}
                          style={{ padding: "4px 6px", border: "1px solid #DDDFE5", borderRadius: 5, fontSize: 11, fontFamily: "inherit", flex: 1 }} />
                        {!readOnly && sale.services.length > 1 && <button onClick={() => onUpdateSvcs(sale.id, sale.services.filter((_, j) => j !== i))} style={{ background: "none", border: "none", color: "#DC2626", cursor: "pointer", fontSize: 14 }}>×</button>}
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 4, fontSize: 10, fontFamily: "'JetBrains Mono',monospace" }}>
                        <div><span style={{ color: "#8B8FA3", fontFamily: "inherit" }}>Fee/año</span><br /><b>{fmt(c.feeAnual)}€</b></div>
                        <div><span style={{ color: "#8B8FA3", fontFamily: "inherit" }}>MRR</span><br /><b>{fmt(c.mrr)}€</b></div>
                        <div><span style={{ color: "#8B8FA3", fontFamily: "inherit" }}>Com. plan</span><br /><b>{fmt(c.commPlan)}€</b></div>
                      </div>
                      {c.actBase > 0 && <div style={{ marginTop: 4, fontSize: 10, fontFamily: "'JetBrains Mono',monospace", color: "#8B8FA3" }}>Act: {fmt(c.actBase)}€ → pagado: {fmt(c.actPaid)}€ → com: <b style={{ color: "#1a1a2e" }}>{fmt(c.commAct)}€</b></div>}
                      <div style={{ marginTop: 6, display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10, fontFamily: "'JetBrains Mono',monospace" }}>
                        {c.sourceReduction > 0 && <span style={{ color: "#DC2626" }}>−20% SDR/INB: −{fmt(c.sourceReduction)}€</span>}
                        <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 800, color: "#2563EB" }}>{fmt(c.total)}€</span>
                      </div>
                    </div>
                  );
                })}
                {!readOnly && (
                  <button onClick={() => onUpdateSvcs(sale.id, [...(sale.services || []), { product: "CMA One" }])} style={{ padding: "8px 14px", background: "#F1F2F5", color: "#475569", border: "1px dashed #CBD5E1", borderRadius: 8, cursor: "pointer", fontSize: 11, fontWeight: 600, fontFamily: "inherit" }}>+ Añadir servicio</button>
                )}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14, padding: "10px 14px", background: "#1a1a2e", borderRadius: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 11, color: "#94A3B8" }}>
              {det.length} servicio{det.length > 1 ? "s" : ""} · {PAY[sale.paymentType]?.l} · {sale.source}{isReduced ? " (−20%)" : ""}
              {(sale.discounts || []).length > 0 && <> · {sale.discounts.map(d => DISC_OPTS[d]?.short).filter(Boolean).join(" + ")}</>}
              {sale.commPct !== 100 && <span style={{ color: "#FCA5A5" }}> · {sale.commPct}% compartida</span>}
            </span>
            <span style={{ fontSize: 16, fontWeight: 800, color: "#93C5FD", fontFamily: "'JetBrains Mono',monospace" }}>{fmt(tc)}€</span>
          </div>
        </div>
      )}
    </div>
  );
}
