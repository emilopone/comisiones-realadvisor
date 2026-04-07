// ═══════════════════════════════════════════════════════════════════
// CATALOG — REALADVISOR 2026
// ═══════════════════════════════════════════════════════════════════
export const PRODUCTS = {
  "One":            { cat: "Escaparate Digital", act: 490,  p: { anual: 1990, semestral: 2190, mensual: 2388 } },
  "Start":          { cat: "Escaparate Digital", act: 750,  p: { anual: 2990, semestral: 3290, mensual: 3588 } },
  "Pro":            { cat: "Escaparate Digital", act: 990,  p: { anual: 4990, semestral: 5490, mensual: 5988 } },
  "Expert":         { cat: "Escaparate Digital", act: 1190, p: { anual: 7990, semestral: 8790, mensual: 9588 } },
  "CMA One":        { cat: "Informes CMA/AVM",  act: 0,    p: { anual: 990,  semestral: 1090, mensual: 1188 } },
  "CMA Start":      { cat: "Informes CMA/AVM",  act: 0,    p: { anual: 1490, semestral: 1640, mensual: 1788 } },
  "CMA Pro":        { cat: "Informes CMA/AVM",  act: 0,    p: { anual: 1990, semestral: 2190, mensual: 2388 } },
  "CMA Expert":     { cat: "Informes CMA/AVM",  act: 0,    p: { anual: 2490, semestral: 2740, mensual: 2988 } },
  "Mapa Prospección": { cat: "Lead Magnet", act: 0, p: { anual: 690, semestral: 760, mensual: 828 } },
  "Valoración Web":   { cat: "Lead Magnet", act: 0, p: { anual: 1990, semestral: 2190, mensual: 2388 } },
};

export const PAY = {
  anual:     { l: "Anual",     m: 3 },
  semestral: { l: "Semestral", m: 2 },
  mensual:   { l: "Mensual",   m: 1 },
};

export const DISC_OPTS = {
  act50:    { l: "50% dto. en activación",  short: "50% Act.",  group: "act" },
  act100:   { l: "100% dto. en activación", short: "100% Act.", group: "act" },
  "2meses": { l: "2 meses gratis",          short: "2m gratis", group: "fee" },
};

export const SRC = ["SDR", "OUT", "INB"];
export const MO = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
export const fmt = n => Number(n || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ═══════════════════════════════════════════════════════════════════
// COMMISSION ENGINE
// ═══════════════════════════════════════════════════════════════════
export function calcSvc(productKey, paymentType, discounts = [], commPct = 100, source = "OUT") {
  const prod = PRODUCTS[productKey];
  if (!prod) return { feeAnual: 0, feeBase: 0, mrr: 0, commPlan: 0, actBase: 0, actPaid: 0, commAct: 0, totalPreSource: 0, sourceReduction: 0, total: 0 };

  const pt = PAY[paymentType] || PAY.anual;
  const ds = Array.isArray(discounts) ? discounts : [];
  const base = prod.p[paymentType] || prod.p.anual;

  let feeAnual = base;
  if (ds.includes("2meses") && prod.cat === "Escaparate Digital") {
    feeAnual = base - (base / 12) * 2;
  }
  const mrr = feeAnual / 12;
  const commPlan = mrr * pt.m;

  let actPaid = prod.cat === "Escaparate Digital" ? prod.act : 0;
  if (prod.cat === "Escaparate Digital") {
    if (ds.includes("act100")) actPaid = 0;
    else if (ds.includes("act50")) actPaid = prod.act * 0.5;
  }
  const commAct = actPaid * 0.25;

  const pct = (commPct ?? 100) / 100;
  const totalPreSource = (commPlan + commAct) * pct;

  const isReduced = source === "SDR" || source === "INB";
  const sourceReduction = isReduced ? totalPreSource * 0.20 : 0;

  return {
    feeBase: base,
    feeAnual,
    mrr,
    commPlan: commPlan * pct,
    actBase: prod.act,
    actPaid,
    commAct: commAct * pct,
    totalPreSource,
    sourceReduction,
    total: totalPreSource - sourceReduction,
  };
}

export function calcSale(sale) {
  let tc = 0, tPre = 0, tRed = 0;
  const det = [];
  const services = sale.services || sale.sale_services || [];
  for (const svc of services) {
    const productKey = svc.product;
    const c = calcSvc(productKey, sale.paymentType || sale.payment_type, sale.discounts, sale.commPct ?? sale.commission_pct, sale.source);
    tc += c.total;
    tPre += c.totalPreSource;
    tRed += c.sourceReduction;
    det.push({ ...c, product: productKey, cat: PRODUCTS[productKey]?.cat });
  }
  return { tc, tPre, tRed, det };
}

// Helper to convert DB sale to UI shape
export function dbToUiSale(dbSale) {
  return {
    id: dbSale.id,
    customer: dbSale.customer,
    date: dbSale.sale_date,
    paymentType: dbSale.payment_type,
    source: dbSale.source,
    discounts: dbSale.discounts || [],
    commPct: dbSale.commission_pct,
    status: dbSale.status,
    services: (dbSale.sale_services || []).sort((a, b) => a.position - b.position).map(s => ({ id: s.id, product: s.product })),
    closer_id: dbSale.closer_id,
    period_month: dbSale.period_month,
    period_year: dbSale.period_year,
  };
}
