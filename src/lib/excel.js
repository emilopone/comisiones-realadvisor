import * as XLSX from 'xlsx';
import { calcSale, calcSvc, MO, PAY, DISC_OPTS, PRODUCTS, fmt } from './commission';

export function generateInvoiceExcel({ closer, sales, bonuses, eightSaleBonus, totals, month, year, invoiceNumber }) {
  const wb = XLSX.utils.book_new();

  // ─── Sheet 1: Invoice header ──────────────────────────
  const headerRows = [
    ["FACTURA", "", "", "", "", ""],
    [`#${invoiceNumber || (month + 1).toString().padStart(2, "0")}`, "", "", "", "", ""],
    [],
    ["DE:", "", "", "PARA:", "", ""],
    [closer.full_name || "", "", "", "RealAdvisor SA", "", ""],
    [closer.address || "", "", "", "Route de Saint-Julien 198", "", ""],
    ["NIF: " + (closer.nif || ""), "", "", "CH-1228 Plan-les-Ouates", "", ""],
    ["", "", "", "Switzerland", "", ""],
    ["", "", "", "VAT: CHE-373.280.297", "", ""],
    [],
    ["Periodo:", `${MO[month]} ${year}`, "", "", "", ""],
    ["Fecha emisión:", new Date().toLocaleDateString("es-ES"), "", "", "", ""],
    [],
    ["═══════════════════════════════════════════════════════════════════"],
    ["DESGLOSE DE COMISIONES POR VENTA"],
    ["═══════════════════════════════════════════════════════════════════"],
    [],
    ["Cliente", "Fecha", "Servicios", "Pago", "Fuente", "Desc.", "% Com.", "Comisión"],
  ];

  const ws1 = XLSX.utils.aoa_to_sheet(headerRows);

  // Append sales rows
  const salesRows = sales.map(s => {
    const { tc } = calcSale(s);
    const services = (s.services || []).map(svc => svc.product).join(" + ");
    const discs = (s.discounts || []).map(d => DISC_OPTS[d]?.short).filter(Boolean).join(" + ") || "—";
    return [
      s.customer,
      s.date,
      services,
      PAY[s.paymentType]?.l || s.paymentType,
      s.source,
      discs,
      `${s.commPct}%`,
      Number(tc.toFixed(2)),
    ];
  });

  XLSX.utils.sheet_add_aoa(ws1, salesRows, { origin: -1 });

  // Totals
  const totalsRows = [
    [],
    ["", "", "", "", "", "", "Subtotal comisiones", Number(totals.comm.toFixed(2))],
  ];

  if (eightSaleBonus && totals.eightBonus > 0) {
    totalsRows.push(["", "", "", "", "", "", `Eliminación reducción 20% (${sales.length} ventas ≥ 8)`, Number(totals.eightBonus.toFixed(2))]);
  }

  bonuses.forEach(b => {
    const val = b.type === "percentage" ? (totals.comm + totals.eightBonus) * b.value / 100 : b.value;
    totalsRows.push(["", "", "", "", "", "", `${b.name} (${b.type === "percentage" ? `${b.value}%` : `${fmt(b.value)}€`})`, Number(val.toFixed(2))]);
  });

  totalsRows.push([]);
  totalsRows.push(["", "", "", "", "", "", "TOTAL A FACTURAR", Number(totals.grand.toFixed(2))]);
  totalsRows.push([]);
  totalsRows.push(["", "", "", "", "", "", "IVA 0%", 0]);
  totalsRows.push([]);
  totalsRows.push(["═══════════════════════════════════════════════════════════════════"]);
  totalsRows.push(["DATOS BANCARIOS"]);
  totalsRows.push(["═══════════════════════════════════════════════════════════════════"]);
  totalsRows.push(["Beneficiario:", closer.full_name || ""]);
  totalsRows.push(["Banco:", closer.bank || ""]);
  totalsRows.push(["IBAN:", closer.iban || ""]);
  totalsRows.push(["BIC/SWIFT:", closer.bic || ""]);

  XLSX.utils.sheet_add_aoa(ws1, totalsRows, { origin: -1 });

  // Column widths
  ws1["!cols"] = [
    { wch: 28 }, { wch: 12 }, { wch: 30 }, { wch: 12 }, { wch: 8 }, { wch: 20 }, { wch: 35 }, { wch: 14 },
  ];

  XLSX.utils.book_append_sheet(wb, ws1, "Factura");

  // ─── Sheet 2: Detalle por servicio (verificación para mánager) ───
  const detailHeader = [
    ["DETALLE DE VERIFICACIÓN POR SERVICIO"],
    [],
    ["Cliente", "Servicio", "Categoría", "Pago", "Fee anual", "MRR", "Mult.", "Com. plan", "Activ. base", "Activ. pagada", "Com. activ.", "% Com.", "Bruto", "−20% SDR/INB", "Neto"],
  ];

  const detailRows = [];
  sales.forEach(s => {
    (s.services || []).forEach(svc => {
      const c = calcSvc(svc.product, s.paymentType, s.discounts, s.commPct, s.source);
      const pt = PAY[s.paymentType];
      detailRows.push([
        s.customer,
        svc.product,
        PRODUCTS[svc.product]?.cat || "",
        pt?.l || s.paymentType,
        Number(c.feeAnual.toFixed(2)),
        Number(c.mrr.toFixed(2)),
        pt?.m || 0,
        Number(c.commPlan.toFixed(2)),
        Number(c.actBase.toFixed(2)),
        Number(c.actPaid.toFixed(2)),
        Number(c.commAct.toFixed(2)),
        `${s.commPct}%`,
        Number(c.totalPreSource.toFixed(2)),
        c.sourceReduction > 0 ? Number((-c.sourceReduction).toFixed(2)) : 0,
        Number(c.total.toFixed(2)),
      ]);
    });
  });

  const ws2 = XLSX.utils.aoa_to_sheet([...detailHeader, ...detailRows]);
  ws2["!cols"] = [
    { wch: 28 }, { wch: 18 }, { wch: 18 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 6 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 8 }, { wch: 12 }, { wch: 14 }, { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, ws2, "Verificación");

  // Generate and download
  const filename = `Factura_${closer.full_name?.split(" ")[0] || "Closer"}_${MO[month]}_${year}.xlsx`;
  XLSX.writeFile(wb, filename);
}
