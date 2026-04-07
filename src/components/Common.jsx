import { PRODUCTS, fmt } from "../lib/commission";

export function ProdSel({ value, onChange, style }) {
  const g = {};
  Object.entries(PRODUCTS).forEach(([k, v]) => {
    if (!g[v.cat]) g[v.cat] = [];
    g[v.cat].push(k);
  });
  return (
    <select value={value} onChange={onChange} style={style}>
      {Object.entries(g).map(([c, ps]) => (
        <optgroup key={c} label={c}>
          {ps.map(p => <option key={p} value={p}>{p}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

export function Chk({ checked, onChange, label }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 12, color: checked ? "#1a1a2e" : "#8B8FA3", userSelect: "none" }}
      onClick={e => { e.stopPropagation(); onChange(!checked); }}>
      <div style={{ width: 18, height: 18, borderRadius: 4, border: `2px solid ${checked ? "#2563EB" : "#CBD5E1"}`, background: checked ? "#2563EB" : "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "all .15s" }}>
        {checked && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>}
      </div>
      {label}
    </label>
  );
}

export function SourceBadge({ source }) {
  const reduced = source === "SDR" || source === "INB";
  return (
    <span style={{ fontSize: 11, fontWeight: 700, color: reduced ? "#DC2626" : "#059669", display: "flex", alignItems: "center", gap: 4 }}>
      {source}
      {reduced && <span style={{ fontSize: 8, fontWeight: 600, padding: "1px 4px", background: "#FEF2F2", borderRadius: 3, color: "#DC2626" }}>−20%</span>}
    </span>
  );
}

export function EightSaleBonus({ salesCount, totalSourceReduction, bonusActive, onToggle }) {
  const meets = salesCount >= 8;
  const warn = bonusActive && !meets;
  return (
    <div style={{ background: warn ? "#FEF2F2" : bonusActive ? "#ECFDF5" : "#F8FAFC", border: `1px solid ${warn ? "#FCA5A5" : bonusActive ? "#A7F3D0" : "#ECEDF0"}`, borderRadius: 10, padding: "14px 16px", marginBottom: 12, display: "flex", alignItems: "center", gap: 12 }}>
      <div onClick={onToggle} style={{ width: 40, height: 22, borderRadius: 11, background: bonusActive ? (warn ? "#EF4444" : "#10B981") : "#CBD5E1", cursor: "pointer", position: "relative", flexShrink: 0 }}>
        <div style={{ width: 18, height: 18, borderRadius: "50%", background: "#fff", position: "absolute", top: 2, left: bonusActive ? 20 : 2, transition: "left .2s", boxShadow: "0 1px 3px rgba(0,0,0,.2)" }} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 12, fontWeight: 700 }}>Eliminación de la reducción 20% (SDR/INB)</div>
        <div style={{ fontSize: 10, color: "#64748B", marginTop: 2 }}>
          {bonusActive ? (warn ? <span style={{ color: "#DC2626", fontWeight: 600 }}>⚠ Activado SIN cumplir criterio: {salesCount} ventas, faltan {8 - salesCount}</span> : <span style={{ color: "#059669" }}>✓ Criterio cumplido: {salesCount} ventas ≥ 8. Recupera {fmt(totalSourceReduction)}€</span>) : <span>Requiere 8+ ventas. Llevas {salesCount}.</span>}
        </div>
      </div>
      <div style={{ display: "flex", gap: 2, flexShrink: 0 }}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} style={{ width: 8, height: 8, borderRadius: 2, background: i < salesCount ? (meets ? "#10B981" : "#F59E0B") : "#E2E8F0" }} />
        ))}
      </div>
      {bonusActive && totalSourceReduction > 0 && (
        <div style={{ fontSize: 14, fontWeight: 800, fontFamily: "'JetBrains Mono',monospace", color: warn ? "#DC2626" : "#059669", flexShrink: 0 }}>+{fmt(totalSourceReduction)}€</div>
      )}
    </div>
  );
}
