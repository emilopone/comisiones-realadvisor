import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { calcSale, MO, fmt } from "../lib/commission";
import { generateInvoiceExcel } from "../lib/excel";
import { EightSaleBonus } from "./Common";
import SaleCard from "./SaleCard";

export default function ManagerView({ user, month, year }) {
  const [closers, setClosers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCloser, setSelectedCloser] = useState(null);
  const [closerData, setCloserData] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectFor, setShowRejectFor] = useState(null);

  // ─── Load all closers and their invoice status ───
  const loadAll = async () => {
    setLoading(true);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("*")
      .order("full_name");

    const result = [];
    for (const p of profiles || []) {
      // Sales count for the period
      const { data: salesData } = await supabase
        .from("sales")
        .select("*, sale_services(*)")
        .eq("closer_id", p.id)
        .eq("period_month", month)
        .eq("period_year", year);

      const sales = (salesData || []).map(s => ({
        id: s.id, customer: s.customer, date: s.sale_date,
        paymentType: s.payment_type, source: s.source, discounts: s.discounts || [],
        commPct: s.commission_pct, status: s.status,
        services: (s.sale_services || []).sort((a, b) => a.position - b.position).map(sv => ({ id: sv.id, product: sv.product })),
      }));

      // Bonuses
      const { data: bonusData } = await supabase
        .from("monthly_bonuses")
        .select("*")
        .eq("closer_id", p.id)
        .eq("period_month", month)
        .eq("period_year", year);

      const eight = (bonusData || []).find(b => b.is_eight_sale_bonus);
      const eightActive = eight?.is_active ?? false;
      const otherBonuses = (bonusData || []).filter(b => !b.is_eight_sale_bonus);

      // Calculate totals
      let comm = 0, totalRed = 0;
      sales.forEach(s => { const r = calcSale(s); comm += r.tc; totalRed += r.tRed; });
      const eightBonus = eightActive ? totalRed : 0;
      const otherBonTotal = otherBonuses.reduce((a, b) => a + (b.bonus_type === "percentage" ? (comm + eightBonus) * parseFloat(b.value) / 100 : parseFloat(b.value)), 0);
      const grand = comm + eightBonus + otherBonTotal;

      // Invoice status
      const { data: inv } = await supabase
        .from("invoices")
        .select("*")
        .eq("closer_id", p.id)
        .eq("period_month", month)
        .eq("period_year", year)
        .maybeSingle();

      result.push({
        profile: p,
        salesCount: sales.length,
        comm, totalRed, eightActive, eightBonus, otherBonTotal, grand,
        invoice: inv,
        sales,
        bonuses: otherBonuses.map(b => ({ id: b.id, name: b.name, type: b.bonus_type, value: parseFloat(b.value) })),
      });
    }
    setClosers(result);
    setLoading(false);
  };

  useEffect(() => { loadAll(); }, [month, year]);

  // ─── Open closer detail ───
  const openDetail = (closer) => {
    setSelectedCloser(closer.profile.id);
    setCloserData(closer);
  };

  // ─── Approve / Reject / Pay ───
  const approveInvoice = async (closer) => {
    if (!closer.invoice) return;
    await supabase.from("invoices").update({
      status: "approved", approved_at: new Date().toISOString(), approved_by: user.id,
    }).eq("id", closer.invoice.id);
    loadAll();
    if (selectedCloser === closer.profile.id) setSelectedCloser(null);
  };

  const rejectInvoice = async (closer, reason) => {
    if (!closer.invoice || !reason) return;
    await supabase.from("invoices").update({
      status: "rejected", rejection_reason: reason,
    }).eq("id", closer.invoice.id);
    setShowRejectFor(null);
    setRejectReason("");
    loadAll();
  };

  const markAsPaid = async (closer) => {
    if (!closer.invoice) return;
    await supabase.from("invoices").update({
      status: "paid", paid_at: new Date().toISOString(),
    }).eq("id", closer.invoice.id);
    loadAll();
  };

  const downloadExcel = (closer) => {
    const totals = {
      comm: closer.comm, totalSourceRed: closer.totalRed,
      eightBonus: closer.eightBonus, otherBon: closer.otherBonTotal, grand: closer.grand, count: closer.salesCount,
    };
    generateInvoiceExcel({
      closer: closer.profile, sales: closer.sales, bonuses: closer.bonuses,
      eightSaleBonus: closer.eightActive, totals, month, year,
      invoiceNumber: closer.invoice?.invoice_number,
    });
  };

  // ─── Team aggregate ───
  const teamTotals = closers.reduce((a, c) => ({
    closers: a.closers + 1,
    pending: a.pending + (c.invoice?.status === "submitted" ? 1 : 0),
    approved: a.approved + (c.invoice?.status === "approved" ? 1 : 0),
    paid: a.paid + (c.invoice?.status === "paid" ? 1 : 0),
    notSubmitted: a.notSubmitted + (!c.invoice || c.invoice?.status === "draft" ? 1 : 0),
    totalGrand: a.totalGrand + c.grand,
  }), { closers: 0, pending: 0, approved: 0, paid: 0, notSubmitted: 0, totalGrand: 0 });

  if (loading) return <div style={{ padding: 40, textAlign: "center", color: "#8B8FA3" }}>Cargando equipo...</div>;

  // ─── DETAIL VIEW ───
  if (selectedCloser && closerData) {
    const c = closerData;
    const inv = c.invoice;
    const status = inv?.status || "draft";

    return (
      <div>
        <button onClick={() => setSelectedCloser(null)} style={{ marginBottom: 14, padding: "7px 14px", background: "#fff", color: "#475569", border: "1px solid #ECEDF0", borderRadius: 7, cursor: "pointer", fontSize: 11, fontWeight: 600, fontFamily: "inherit" }}>← Volver al equipo</button>

        {/* CLOSER HEADER */}
        <div style={{ background: "#fff", borderRadius: 12, padding: 20, border: "1px solid #ECEDF0", marginBottom: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{c.profile.full_name}</h2>
              <p style={{ margin: "4px 0 0", fontSize: 12, color: "#8B8FA3" }}>{c.profile.email} · NIF: {c.profile.nif || "—"}</p>
            </div>
            <div style={{ textAlign: "right" }}>
              <span style={{ display: "inline-block", padding: "4px 12px", borderRadius: 20, fontSize: 10, fontWeight: 700,
                background: status === "paid" ? "#D1FAE5" : status === "approved" ? "#DBEAFE" : status === "submitted" ? "#FEF3C7" : status === "rejected" ? "#FEF2F2" : "#F1F5F9",
                color: status === "paid" ? "#065F46" : status === "approved" ? "#1E40AF" : status === "submitted" ? "#92400E" : status === "rejected" ? "#DC2626" : "#64748B",
              }}>
                {status === "paid" ? "Pagada" : status === "approved" ? "Aprobada" : status === "submitted" ? "Pendiente revisión" : status === "rejected" ? "Rechazada" : "No enviada"}
              </span>
              {inv && <p style={{ margin: "6px 0 0", fontSize: 10, color: "#94A3B8", fontFamily: "'JetBrains Mono',monospace" }}>Factura {inv.invoice_number}</p>}
            </div>
          </div>
        </div>

        {/* STATS */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 18 }}>
          {[
            { l: "Clientes", v: c.salesCount, c: "#2563EB" },
            { l: "Comisiones (con −20%)", v: `${fmt(c.comm)}€`, c: "#10B981" },
            { l: "Bonus / Ajustes", v: `${fmt(c.eightBonus + c.otherBonTotal)}€`, c: "#F59E0B" },
            { l: "Total a pagar", v: `${fmt(c.grand)}€`, c: "#7C3AED" },
          ].map((x, i) => (
            <div key={i} style={{ background: "#fff", borderRadius: 12, padding: "16px 18px", border: "1px solid #ECEDF0", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: x.c }} />
              <p style={{ margin: 0, fontSize: 10, color: "#8B8FA3", fontWeight: 600, textTransform: "uppercase", letterSpacing: ".06em" }}>{x.l}</p>
              <p style={{ margin: "5px 0", fontSize: 22, fontWeight: 800, fontFamily: "'JetBrains Mono',monospace" }}>{x.v}</p>
            </div>
          ))}
        </div>

        <EightSaleBonus salesCount={c.salesCount} totalSourceReduction={c.totalRed} bonusActive={c.eightActive} onToggle={() => {}} />

        {/* COLUMN HEADERS */}
        <div style={{ display: "grid", gridTemplateColumns: "minmax(160px,2fr) 1fr 80px 70px 50px 90px 28px", gap: 8, padding: "8px 16px", fontSize: 9, fontWeight: 700, color: "#8B8FA3", textTransform: "uppercase", letterSpacing: ".07em" }}>
          <span>Cliente</span><span>Servicios</span><span>Pago</span><span>Fuente</span><span style={{ textAlign: "right" }}>%</span><span style={{ textAlign: "right" }}>Comisión</span><span></span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {c.sales.map(s => <SaleCard key={s.id} sale={s} onUpdate={() => {}} onRemove={() => {}} onUpdateSvcs={() => {}} readOnly />)}
        </div>

        {c.sales.length === 0 && <div style={{ padding: 40, textAlign: "center", color: "#94A3B8", fontSize: 13 }}>Este closer no tiene ventas en este periodo.</div>}

        {/* TOTALS */}
        <div style={{ marginTop: 18, background: "#fff", borderRadius: 10, border: "1px solid #ECEDF0", overflow: "hidden" }}>
          <div style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", borderBottom: "1px solid #F1F2F5" }}>
            <span style={{ fontSize: 12, fontWeight: 700 }}>Subtotal comisiones (con reducción SDR/INB)</span>
            <span style={{ fontSize: 14, fontWeight: 800, fontFamily: "'JetBrains Mono',monospace" }}>{fmt(c.comm)}€</span>
          </div>
          {c.eightActive && c.eightBonus > 0 && (
            <div style={{ padding: "10px 16px", display: "flex", justifyContent: "space-between", borderBottom: "1px solid #F1F2F5", background: c.salesCount >= 8 ? "#ECFDF5" : "#FEF2F2" }}>
              <span style={{ fontSize: 11, color: c.salesCount >= 8 ? "#059669" : "#DC2626", fontWeight: 600 }}>{c.salesCount >= 8 ? "✓" : "⚠"} Eliminación reducción 20% ({c.salesCount} ventas {c.salesCount >= 8 ? "≥" : "<"} 8)</span>
              <span style={{ fontSize: 12, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace", color: c.salesCount >= 8 ? "#059669" : "#DC2626" }}>+{fmt(c.eightBonus)}€</span>
            </div>
          )}
          {c.bonuses.map(b => (
            <div key={b.id} style={{ padding: "10px 16px", display: "flex", justifyContent: "space-between", borderBottom: "1px solid #F1F2F5", background: "#FFFBF5" }}>
              <span style={{ fontSize: 11, color: "#92400E" }}>{b.name} ({b.type === "percentage" ? `${b.value}%` : `${fmt(b.value)}€`})</span>
              <span style={{ fontSize: 12, fontWeight: 700, fontFamily: "'JetBrains Mono',monospace", color: "#EA580C" }}>{fmt(b.type === "percentage" ? (c.comm + c.eightBonus) * b.value / 100 : b.value)}€</span>
            </div>
          ))}
          <div style={{ padding: "14px 16px", display: "flex", justifyContent: "space-between", background: "#1a1a2e" }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>TOTAL A PAGAR AL CLOSER</span>
            <span style={{ fontSize: 20, fontWeight: 800, fontFamily: "'JetBrains Mono',monospace", color: "#93C5FD" }}>{fmt(c.grand)}€</span>
          </div>
        </div>

        {/* ACTIONS */}
        <div style={{ marginTop: 18, padding: 16, background: "#fff", borderRadius: 10, border: "1px solid #ECEDF0", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 700 }}>Acciones disponibles</p>
            <p style={{ margin: "3px 0 0", fontSize: 11, color: "#8B8FA3" }}>
              {status === "submitted" && "Revisa el desglose y aprueba o rechaza la factura"}
              {status === "approved" && "Factura aprobada — pendiente de marcar como pagada cuando se realice el pago"}
              {status === "paid" && "Factura pagada — proceso completo"}
              {status === "rejected" && "Factura rechazada — el closer puede corregir y reenviar"}
              {status === "draft" && "El closer aún no ha enviado la factura"}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => downloadExcel(c)} style={{ padding: "10px 18px", background: "#fff", color: "#475569", border: "1px solid #ECEDF0", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>↓ Excel</button>
            {status === "submitted" && (<>
              <button onClick={() => setShowRejectFor(c.profile.id)} style={{ padding: "10px 18px", background: "#FEF2F2", color: "#DC2626", border: "1px solid #FCA5A5", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>Rechazar</button>
              <button onClick={() => approveInvoice(c)} style={{ padding: "10px 22px", background: "#10B981", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit", boxShadow: "0 4px 14px rgba(16,185,129,.3)" }}>✓ Aprobar</button>
            </>)}
            {status === "approved" && (
              <button onClick={() => markAsPaid(c)} style={{ padding: "10px 22px", background: "#7C3AED", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>Marcar como pagada</button>
            )}
          </div>
        </div>

        {/* REJECT MODAL */}
        {showRejectFor === c.profile.id && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setShowRejectFor(null)}>
            <div onClick={e => e.stopPropagation()} style={{ background: "#fff", borderRadius: 12, padding: 24, width: 420, maxWidth: "90%" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 800 }}>Rechazar factura</h3>
              <p style={{ margin: "0 0 14px", fontSize: 12, color: "#64748B" }}>Indica el motivo del rechazo. El closer lo verá y podrá corregir.</p>
              <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Ej: La venta de Cliente X no aparece en la Billing App..." rows={4} style={{ width: "100%", padding: "10px", border: "1px solid #DDDFE5", borderRadius: 8, fontSize: 12, fontFamily: "inherit", boxSizing: "border-box", resize: "vertical" }} />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
                <button onClick={() => setShowRejectFor(null)} style={{ padding: "9px 18px", background: "#F1F2F5", color: "#64748B", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}>Cancelar</button>
                <button onClick={() => rejectInvoice(c, rejectReason)} disabled={!rejectReason} style={{ padding: "9px 18px", background: rejectReason ? "#DC2626" : "#94A3B8", color: "#fff", border: "none", borderRadius: 8, cursor: rejectReason ? "pointer" : "not-allowed", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>Rechazar</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ─── TEAM LIST VIEW ───
  return (
    <div>
      <div style={{ marginBottom: 18 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Panel del Mánager</h2>
        <p style={{ margin: "3px 0 0", color: "#8B8FA3", fontSize: 12 }}>Vista consolidada del equipo · {MO[month]} {year}</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 12, marginBottom: 20 }}>
        {[
          { l: "Closers activos", v: teamTotals.closers, c: "#2563EB" },
          { l: "Pendientes revisión", v: teamTotals.pending, c: "#F59E0B" },
          { l: "Aprobadas", v: teamTotals.approved, c: "#10B981" },
          { l: "Pagadas", v: teamTotals.paid, c: "#7C3AED" },
          { l: "Total a pagar", v: `${fmt(teamTotals.totalGrand)}€`, c: "#1a1a2e" },
        ].map((x, i) => (
          <div key={i} style={{ background: "#fff", borderRadius: 12, padding: "16px 18px", border: "1px solid #ECEDF0", position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: x.c }} />
            <p style={{ margin: 0, fontSize: 10, color: "#8B8FA3", fontWeight: 600, textTransform: "uppercase" }}>{x.l}</p>
            <p style={{ margin: "5px 0", fontSize: 20, fontWeight: 800, fontFamily: "'JetBrains Mono',monospace" }}>{x.v}</p>
          </div>
        ))}
      </div>

      <div style={{ background: "#fff", borderRadius: 10, border: "1px solid #ECEDF0", overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(180px,2fr) 80px 100px 100px 100px 110px 130px 100px", gap: 8, padding: "12px 16px", fontSize: 9, fontWeight: 700, color: "#8B8FA3", textTransform: "uppercase", letterSpacing: ".07em", borderBottom: "2px solid #ECEDF0", background: "#FAFBFC" }}>
          <span>Closer</span><span>Ventas</span><span style={{ textAlign: "right" }}>Comisiones</span><span style={{ textAlign: "right" }}>Bonus</span><span style={{ textAlign: "right" }}>Total</span><span>Estado</span><span></span><span></span>
        </div>
        {closers.length === 0 && <div style={{ padding: 40, textAlign: "center", color: "#94A3B8", fontSize: 13 }}>No hay closers en el equipo todavía.</div>}
        {closers.map((c, i) => {
          const status = c.invoice?.status || "draft";
          return (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(180px,2fr) 80px 100px 100px 100px 110px 130px 100px", gap: 8, padding: "14px 16px", alignItems: "center", borderBottom: "1px solid #F1F2F5", cursor: "pointer", transition: "background .15s" }}
              onClick={() => openDetail(c)}
              onMouseEnter={e => e.currentTarget.style.background = "#FAFBFC"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#EFF6FF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "#2563EB", flexShrink: 0 }}>{(c.profile.full_name || "?").split(" ").map(x => x[0]).join("").substring(0, 2)}</div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{c.profile.full_name || c.profile.email}</div>
                  <div style={{ fontSize: 10, color: "#8B8FA3" }}>{c.profile.email}</div>
                </div>
              </div>
              <span style={{ fontSize: 12 }}>{c.salesCount}{c.salesCount >= 8 && <span style={{ marginLeft: 4, fontSize: 9, padding: "1px 5px", background: "#D1FAE5", color: "#065F46", borderRadius: 8 }}>8+</span>}</span>
              <span style={{ fontSize: 12, textAlign: "right", fontFamily: "'JetBrains Mono',monospace" }}>{fmt(c.comm)}€</span>
              <span style={{ fontSize: 12, textAlign: "right", fontFamily: "'JetBrains Mono',monospace", color: "#EA580C" }}>+{fmt(c.eightBonus + c.otherBonTotal)}€</span>
              <span style={{ fontSize: 13, textAlign: "right", fontFamily: "'JetBrains Mono',monospace", fontWeight: 800, color: "#2563EB" }}>{fmt(c.grand)}€</span>
              <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 20, fontSize: 10, fontWeight: 700, textAlign: "center",
                background: status === "paid" ? "#D1FAE5" : status === "approved" ? "#DBEAFE" : status === "submitted" ? "#FEF3C7" : status === "rejected" ? "#FEF2F2" : "#F1F5F9",
                color: status === "paid" ? "#065F46" : status === "approved" ? "#1E40AF" : status === "submitted" ? "#92400E" : status === "rejected" ? "#DC2626" : "#64748B",
              }}>
                {status === "paid" ? "Pagada" : status === "approved" ? "Aprobada" : status === "submitted" ? "Pendiente" : status === "rejected" ? "Rechazada" : "No enviada"}
              </span>
              <div onClick={e => { e.stopPropagation(); openDetail(c); }} style={{ fontSize: 11, color: "#2563EB", fontWeight: 600, textAlign: "center" }}>Ver detalle →</div>
              <div onClick={e => e.stopPropagation()} style={{ display: "flex", justifyContent: "flex-end", gap: 4 }}>
                {status === "submitted" && <button onClick={() => approveInvoice(c)} style={{ padding: "5px 10px", background: "#10B981", color: "#fff", border: "none", borderRadius: 5, cursor: "pointer", fontSize: 10, fontWeight: 700, fontFamily: "inherit" }}>Aprobar</button>}
                {status === "approved" && <button onClick={() => markAsPaid(c)} style={{ padding: "5px 10px", background: "#7C3AED", color: "#fff", border: "none", borderRadius: 5, cursor: "pointer", fontSize: 10, fontWeight: 700, fontFamily: "inherit" }}>Pagada</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
