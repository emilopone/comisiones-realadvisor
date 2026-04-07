import { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { calcSale, MO, fmt } from "../lib/commission";
import { generateInvoiceExcel } from "../lib/excel";
import { EightSaleBonus } from "./Common";
import SaleCard from "./SaleCard";
import AddSaleForm from "./AddSaleForm";

export default function CloserView({ user, profile, month, year, onProfileUpdate }) {
  const [sales, setSales] = useState([]);
  const [bonuses, setBonuses] = useState([]);
  const [eightSaleBonus, setEightSaleBonus] = useState(false);
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [showProf, setShowProf] = useState(false);
  const [editProf, setEditProf] = useState(profile);
  const [savingProf, setSavingProf] = useState(false);

  useEffect(() => { setEditProf(profile); }, [profile]);

  // ─── Load sales and bonuses for the period ───
  const loadData = async () => {
    setLoading(true);
    const { data: salesData } = await supabase
      .from("sales")
      .select("*, sale_services(*)")
      .eq("closer_id", user.id)
      .eq("period_month", month)
      .eq("period_year", year)
      .order("sale_date", { ascending: true });

    setSales((salesData || []).map(s => ({
      id: s.id,
      customer: s.customer,
      date: s.sale_date,
      paymentType: s.payment_type,
      source: s.source,
      discounts: s.discounts || [],
      commPct: s.commission_pct,
      status: s.status,
      services: (s.sale_services || []).sort((a, b) => a.position - b.position).map(sv => ({ id: sv.id, product: sv.product })),
    })));

    const { data: bonusData } = await supabase
      .from("monthly_bonuses")
      .select("*")
      .eq("closer_id", user.id)
      .eq("period_month", month)
      .eq("period_year", year);

    const eight = (bonusData || []).find(b => b.is_eight_sale_bonus);
    setEightSaleBonus(eight?.is_active ?? true);
    setBonuses((bonusData || []).filter(b => !b.is_eight_sale_bonus).map(b => ({
      id: b.id, name: b.name, type: b.bonus_type, value: parseFloat(b.value),
    })));

    const { data: invData } = await supabase
      .from("invoices")
      .select("*")
      .eq("closer_id", user.id)
      .eq("period_month", month)
      .eq("period_year", year)
      .maybeSingle();
    setInvoice(invData);

    setLoading(false);
  };

  useEffect(() => { loadData(); }, [user.id, month, year]);

  // ─── Totals ───
  const totals = useMemo(() => {
    let comm = 0, totalSourceRed = 0;
    sales.forEach(s => { const r = calcSale(s); comm += r.tc; totalSourceRed += r.tRed; });
    const eightBonus = eightSaleBonus ? totalSourceRed : 0;
    const otherBon = bonuses.reduce((a, b) => a + (b.type === "percentage" ? (comm + eightBonus) * b.value / 100 : b.value), 0);
    return { comm, totalSourceRed, eightBonus, otherBon, grand: comm + eightBonus + otherBon, count: sales.length };
  }, [sales, bonuses, eightSaleBonus]);

  // ─── Sale CRUD ───
  const handleAdd = async (saleData) => {
    const { data: newSale, error } = await supabase
      .from("sales")
      .insert({
        closer_id: user.id,
        customer: saleData.customer,
        sale_date: saleData.date,
        payment_type: saleData.paymentType,
        source: saleData.source,
        discounts: saleData.discounts,
        commission_pct: saleData.commPct,
        status: saleData.status,
        period_month: month,
        period_year: year,
      })
      .select()
      .single();

    if (error) { alert("Error añadiendo venta: " + error.message); return; }

    if (saleData.services && saleData.services.length > 0) {
      await supabase.from("sale_services").insert(
        saleData.services.map((svc, i) => ({ sale_id: newSale.id, product: svc.product, position: i }))
      );
    }
    setShowAdd(false);
    loadData();
  };

  const handleUpdate = async (id, key, value) => {
    const dbKey = { paymentType: "payment_type", commPct: "commission_pct" }[key] || key;
    setSales(prev => prev.map(s => s.id === id ? { ...s, [key]: value } : s));
    await supabase.from("sales").update({ [dbKey]: value }).eq("id", id);
  };

  const handleUpdateSvcs = async (saleId, newSvcs) => {
    setSales(prev => prev.map(s => s.id === saleId ? { ...s, services: newSvcs } : s));
    // Replace all sale_services
    await supabase.from("sale_services").delete().eq("sale_id", saleId);
    if (newSvcs.length > 0) {
      await supabase.from("sale_services").insert(
        newSvcs.map((svc, i) => ({ sale_id: saleId, product: svc.product, position: i }))
      );
    }
  };

  const handleRemove = async (id) => {
    if (!confirm("¿Eliminar esta venta?")) return;
    await supabase.from("sales").delete().eq("id", id);
    setSales(prev => prev.filter(s => s.id !== id));
  };

  // ─── Bonus management ───
  const addBonus = async () => {
    const { data } = await supabase.from("monthly_bonuses").insert({
      closer_id: user.id, period_month: month, period_year: year,
      name: "", bonus_type: "percentage", value: 0,
    }).select().single();
    if (data) setBonuses(prev => [...prev, { id: data.id, name: "", type: "percentage", value: 0 }]);
  };

  const updateBonus = async (id, key, value) => {
    setBonuses(prev => prev.map(b => b.id === id ? { ...b, [key]: value } : b));
    const dbKey = { type: "bonus_type" }[key] || key;
    await supabase.from("monthly_bonuses").update({ [dbKey]: value }).eq("id", id);
  };

  const removeBonus = async (id) => {
    await supabase.from("monthly_bonuses").delete().eq("id", id);
    setBonuses(prev => prev.filter(b => b.id !== id));
  };

  const toggleEightBonus = async () => {
    const newVal = !eightSaleBonus;
    setEightSaleBonus(newVal);
    // Find or create the special bonus row
    const { data: existing } = await supabase
      .from("monthly_bonuses")
      .select("*")
      .eq("closer_id", user.id)
      .eq("period_month", month)
      .eq("period_year", year)
      .eq("is_eight_sale_bonus", true)
      .maybeSingle();

    if (existing) {
      await supabase.from("monthly_bonuses").update({ is_active: newVal }).eq("id", existing.id);
    } else {
      await supabase.from("monthly_bonuses").insert({
        closer_id: user.id, period_month: month, period_year: year,
        name: "Eliminación reducción 20% (8 ventas)", bonus_type: "fixed", value: 0,
        is_eight_sale_bonus: true, is_active: newVal,
      });
    }
  };

  // ─── Profile save ───
  const saveProfile = async () => {
    setSavingProf(true);
    const { error } = await supabase.from("profiles").update({
      full_name: editProf.full_name, nif: editProf.nif, address: editProf.address,
      bank: editProf.bank, iban: editProf.iban, bic: editProf.bic,
    }).eq("id", user.id);
    setSavingProf(false);
    if (!error) { onProfileUpdate(editProf); setShowProf(false); }
    else alert("Error: " + error.message);
  };

  // ─── Invoice management ───
  const submitInvoice = async () => {
    const payload = {
      closer_id: user.id, period_month: month, period_year: year,
      base_commission: totals.comm, bonus_total: totals.eightBonus + totals.otherBon, grand_total: totals.grand,
      status: "submitted", submitted_at: new Date().toISOString(),
      invoice_number: `${profile.full_name?.split(" ")[0] || "INV"}-${year}${(month + 1).toString().padStart(2, "0")}`,
    };
    if (invoice) {
      await supabase.from("invoices").update(payload).eq("id", invoice.id);
    } else {
      await supabase.from("invoices").insert(payload);
    }
    loadData();
    alert("Factura enviada al mánager para revisión");
  };

  const downloadExcel = () => {
    generateInvoiceExcel({
      closer: profile, sales, bonuses, eightSaleBonus, totals, month, year,
      invoiceNumber: invoice?.invoice_number,
    });
  };

  if (loading) return <div style={{ padding: 40, textAlign: "center", color: "#8B8FA3" }}>Cargando...</div>;

  const invoiceStatus = invoice?.status;
  const isLocked = invoiceStatus === "approved" || invoiceStatus === "paid";

  return (
    <div>
      {/* INVOICE STATUS BANNER */}
      {invoice && (
        <div style={{ marginBottom: 18, padding: "12px 16px", borderRadius: 10, display: "flex", alignItems: "center", gap: 12,
          background: invoiceStatus === "paid" ? "#D1FAE5" : invoiceStatus === "approved" ? "#DBEAFE" : invoiceStatus === "submitted" ? "#FEF3C7" : invoiceStatus === "rejected" ? "#FEF2F2" : "#F1F5F9",
          border: `1px solid ${invoiceStatus === "paid" ? "#6EE7B7" : invoiceStatus === "approved" ? "#93C5FD" : invoiceStatus === "submitted" ? "#FDE68A" : invoiceStatus === "rejected" ? "#FCA5A5" : "#CBD5E1"}`,
        }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#1a1a2e" }}>
              Factura {invoice.invoice_number}: {
                invoiceStatus === "paid" ? "✓ Pagada" :
                invoiceStatus === "approved" ? "✓ Aprobada por mánager (pendiente de pago)" :
                invoiceStatus === "submitted" ? "⏳ Enviada al mánager — pendiente de revisión" :
                invoiceStatus === "rejected" ? "✕ Rechazada" : "Borrador"
              }
            </div>
            {invoice.rejection_reason && <div style={{ fontSize: 11, color: "#DC2626", marginTop: 3 }}>Motivo: {invoice.rejection_reason}</div>}
          </div>
          <div style={{ fontSize: 14, fontWeight: 800, fontFamily: "'JetBrains Mono',monospace" }}>{fmt(invoice.grand_total)}€</div>
        </div>
      )}

      {/* STATS */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 18 }}>
        {[
          { l: "Clientes", v: totals.count, s: `${MO[month]} ${year}`, c: "#2563EB" },
          { l: "Comisiones", v: `${fmt(totals.comm)}€`, s: `Con −20% SDR/INB`, c: "#10B981" },
          { l: "Bonus / Ajustes", v: `${fmt(totals.eightBonus + totals.otherBon)}€`, s: eightSaleBonus ? `Incl. +${fmt(totals.eightBonus)}€ elim. 20%` : "Sin elim. 20%", c: "#F59E0B" },
          { l: "Total a facturar", v: `${fmt(totals.grand)}€`, s: "Final", c: "#7C3AED" },
        ].map((x, i) => (
          <div key={i} style={{ background: "#fff", borderRadius: 12, padding: "16px 18px", border: "1px solid #ECEDF0", position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: x.c }} />
            <p style={{ margin: 0, fontSize: 10, color: "#8B8FA3", fontWeight: 600, textTransform: "uppercase", letterSpacing: ".06em" }}>{x.l}</p>
            <p style={{ margin: "5px 0 2px", fontSize: 22, fontWeight: 800, fontFamily: "'JetBrains Mono',monospace" }}>{x.v}</p>
            <p style={{ margin: 0, fontSize: 10, color: "#8B8FA3" }}>{x.s}</p>
          </div>
        ))}
      </div>

      <EightSaleBonus salesCount={totals.count} totalSourceReduction={totals.totalSourceRed} bonusActive={eightSaleBonus} onToggle={isLocked ? () => {} : toggleEightBonus} />

      {/* OTHER BONUSES */}
      <div style={{ background: "#FFFBF5", border: "1px solid #F5E6D0", borderRadius: 10, padding: 16, marginBottom: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: bonuses.length ? 10 : 0 }}>
          <h3 style={{ margin: 0, fontSize: 12, fontWeight: 800, color: "#92400E" }}>Otros bonus / Ajustes</h3>
          {!isLocked && <button onClick={addBonus} style={{ padding: "6px 12px", background: "#EA580C", color: "#fff", border: "none", borderRadius: 7, cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "inherit" }}>+ Añadir</button>}
        </div>
        {bonuses.map(b => (
          <div key={b.id} style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 6 }}>
            <input disabled={isLocked} value={b.name} onChange={e => updateBonus(b.id, "name", e.target.value)} placeholder="Nombre" style={{ padding: "6px 8px", border: "1px solid #DDDFE5", borderRadius: 6, fontSize: 11, fontFamily: "inherit", flex: 1 }} />
            <select disabled={isLocked} value={b.type} onChange={e => updateBonus(b.id, "type", e.target.value)} style={{ padding: "6px 8px", border: "1px solid #DDDFE5", borderRadius: 6, fontSize: 11, fontFamily: "inherit" }}>
              <option value="percentage">%</option><option value="fixed">€</option>
            </select>
            <input disabled={isLocked} type="number" value={b.value} onChange={e => updateBonus(b.id, "value", parseFloat(e.target.value) || 0)} style={{ padding: "6px 8px", border: "1px solid #DDDFE5", borderRadius: 6, fontSize: 11, fontFamily: "'JetBrains Mono',monospace", width: 60, textAlign: "right" }} />
            {!isLocked && <button onClick={() => removeBonus(b.id)} style={{ background: "none", border: "none", color: "#DC2626", cursor: "pointer", fontSize: 15 }}>×</button>}
          </div>
        ))}
        {!bonuses.length && <p style={{ fontSize: 11, color: "#B45309", textAlign: "center", margin: "8px 0 0", opacity: .5 }}>Sin ajustes adicionales</p>}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>Ventas del periodo</h2>
        <button onClick={() => setShowProf(!showProf)} style={{ padding: "7px 14px", background: "#fff", color: "#64748B", border: "1px solid #ECEDF0", borderRadius: 7, cursor: "pointer", fontSize: 11, fontWeight: 600, fontFamily: "inherit" }}>{showProf ? "Ocultar" : "Datos fiscales"}</button>
      </div>

      {showProf && (
        <div style={{ background: "#fff", border: "1px solid #ECEDF0", borderRadius: 10, padding: 16, marginBottom: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            {[{ l: "Nombre", f: "full_name" }, { l: "NIF", f: "nif" }, { l: "Dirección", f: "address" }, { l: "Banco", f: "bank" }, { l: "IBAN", f: "iban" }, { l: "BIC", f: "bic" }].map(({ l, f }) => (
              <div key={f}>
                <label style={{ fontSize: 9, color: "#8B8FA3", fontWeight: 600, display: "block", marginBottom: 2 }}>{l}</label>
                <input value={editProf[f] || ""} onChange={e => setEditProf({ ...editProf, [f]: e.target.value })} style={{ padding: "6px 8px", border: "1px solid #DDDFE5", borderRadius: 6, fontSize: 11, fontFamily: "inherit", width: "100%", boxSizing: "border-box" }} />
              </div>
            ))}
          </div>
          <button onClick={saveProfile} disabled={savingProf} style={{ marginTop: 10, padding: "8px 16px", background: "#2563EB", color: "#fff", border: "none", borderRadius: 7, cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "inherit" }}>{savingProf ? "Guardando..." : "Guardar"}</button>
        </div>
      )}

      {/* COLUMN HEADERS */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(160px,2fr) 1fr 80px 70px 50px 90px 28px", gap: 8, padding: "8px 16px", fontSize: 9, fontWeight: 700, color: "#8B8FA3", textTransform: "uppercase", letterSpacing: ".07em" }}>
        <span>Cliente</span><span>Servicios</span><span>Pago</span><span>Fuente</span><span style={{ textAlign: "right" }}>%</span><span style={{ textAlign: "right" }}>Comisión</span><span></span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {sales.map(s => <SaleCard key={s.id} sale={s} onUpdate={handleUpdate} onRemove={handleRemove} onUpdateSvcs={handleUpdateSvcs} readOnly={isLocked} />)}
      </div>

      {!isLocked && (showAdd ? <AddSaleForm onAdd={handleAdd} onCancel={() => setShowAdd(false)} />
        : <button onClick={() => setShowAdd(true)} style={{ marginTop: 10, padding: "10px 18px", background: "#fff", color: "#64748B", border: "1px dashed #CBD5E1", borderRadius: 10, cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit", width: "100%" }}>+ Añadir venta</button>
      )}

      {sales.length === 0 && <div style={{ padding: 40, textAlign: "center", color: "#94A3B8", fontSize: 13 }}>No hay ventas en {MO[month]} {year}. Añade tu primera venta.</div>}

      {/* TOTALS */}
      <div style={{ marginTop: 18, background: "#fff", borderRadius: 10, border: "1px solid #ECEDF0", overflow: "hidden" }}>
        <div style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", borderBottom: "1px solid #F1F2F5" }}>
          <span style={{ fontSize: 12, fontWeight: 700 }}>Subtotal comisiones (con reducción SDR/INB)</span>
          <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "'JetBrains Mono',monospace" }}>{fmt(totals.comm)}€</span>
        </div>
        {eightSaleBonus && totals.eightBonus > 0 && (
          <div style={{ padding: "10px 16px", display: "flex", justifyContent: "space-between", borderBottom: "1px solid #F1F2F5", background: totals.count >= 8 ? "#ECFDF5" : "#FEF2F2" }}>
            <span style={{ fontSize: 11, color: totals.count >= 8 ? "#059669" : "#DC2626", fontWeight: 600 }}>{totals.count >= 8 ? "✓" : "⚠"} Eliminación reducción 20% ({totals.count} ventas {totals.count >= 8 ? "≥" : "<"} 8)</span>
            <span style={{ fontSize: 12, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace", color: totals.count >= 8 ? "#059669" : "#DC2626" }}>+{fmt(totals.eightBonus)}€</span>
          </div>
        )}
        {bonuses.map(b => (
          <div key={b.id} style={{ padding: "10px 16px", display: "flex", justifyContent: "space-between", borderBottom: "1px solid #F1F2F5", background: "#FFFBF5" }}>
            <span style={{ fontSize: 11, color: "#92400E" }}>{b.name} ({b.type === "percentage" ? `${b.value}%` : `${fmt(b.value)}€`})</span>
            <span style={{ fontSize: 12, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace", color: "#EA580C" }}>{fmt(b.type === "percentage" ? (totals.comm + totals.eightBonus) * b.value / 100 : b.value)}€</span>
          </div>
        ))}
        <div style={{ padding: "14px 16px", display: "flex", justifyContent: "space-between", background: "#1a1a2e" }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>TOTAL A FACTURAR</span>
          <span style={{ fontSize: 20, fontWeight: 800, fontFamily: "'JetBrains Mono',monospace", color: "#93C5FD" }}>{fmt(totals.grand)}€</span>
        </div>
      </div>

      {/* ACTIONS */}
      <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end", gap: 10 }}>
        <button onClick={downloadExcel} style={{ padding: "12px 22px", background: "#fff", color: "#475569", border: "1px solid #ECEDF0", borderRadius: 10, cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>↓ Descargar Excel</button>
        {!isLocked && sales.length > 0 && (
          <button onClick={submitInvoice} style={{ padding: "12px 28px", background: "#2563EB", color: "#fff", border: "none", borderRadius: 10, cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "inherit", boxShadow: "0 4px 14px rgba(37,99,235,.3)" }}>
            {invoice?.status === "submitted" ? "Reenviar al mánager" : "Enviar al mánager →"}
          </button>
        )}
      </div>
    </div>
  );
}
