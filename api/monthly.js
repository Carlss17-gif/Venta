// api/monthly.js  (CommonJS)
// Acumulado por tienda — solo semanas NO duplicadas
const supabase = require('../js/supabase');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const store = req.query.store || null;

  try {
    // Ventas acumuladas (no duplicadas)
    let salesQ = supabase
      .from('employee_sales')
      .select('name, qty, value, combos, queso, conversion, categories, week_id, store')
      .eq('is_duplicate', false);
    if (store) salesQ = salesQ.eq('store', store);

    // Semanas (todas, incluidas duplicadas para mostrar historial)
    let weeksQ = supabase
      .from('weeks')
      .select('id, filename, period_label, date_from, date_to, grand_total, uploaded_at, store, is_duplicate')
      .order('date_from', { ascending: true });
    if (store) weeksQ = weeksQ.eq('store', store);

    const [{ data: sales, error: sErr }, { data: weeks, error: wErr }] = await Promise.all([salesQ, weeksQ]);
    if (sErr) throw new Error(sErr.message);
    if (wErr) throw new Error(wErr.message);

    // Período real: desde la fecha más temprana hasta la más reciente (no duplicadas)
    const validWeeks = (weeks||[]).filter(w => !w.is_duplicate);
    const allFromDates = validWeeks.filter(w=>w.date_from).map(w=>w.date_from).sort();
    const allToDates   = validWeeks.filter(w=>w.date_to).map(w=>w.date_to).sort();
    const periodStart  = allFromDates[0] || null;
    const periodEnd    = allToDates[allToDates.length-1] || null;

    // Acumular por empleado
    const empMap = {};
    for (const s of (sales||[])) {
      if (!empMap[s.name]) empMap[s.name] = { name:s.name, qty:0, value:0, combos:0, queso:0, categories:{} };
      const e = empMap[s.name];
      e.qty    += s.qty;
      e.value  += parseFloat(s.value);
      e.combos += s.combos;
      e.queso  += s.queso;
      for (const [cat, d] of Object.entries(s.categories||{})) {
        if (!e.categories[cat]) e.categories[cat] = { qty:0, val:0 };
        e.categories[cat].qty += (d.qty||0);
        e.categories[cat].val += (d.val||0);
      }
    }

    const employees = Object.values(empMap).map(e => ({
      ...e,
      value:      parseFloat(e.value.toFixed(2)),
      conversion: e.combos > 0 ? Math.round((e.queso/e.combos)*1000)/10 : 0
    })).sort((a,b) => b.value - a.value);

    // Etiqueta del período
    const fmt = d => d ? new Date(d+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'}) : '?';
    const periodLabel = periodStart && periodEnd
      ? `${fmt(periodStart)} — ${fmt(periodEnd)}`
      : 'Sin período definido';

    return res.status(200).json({
      store,
      period_label:  periodLabel,
      period_start:  periodStart,
      period_end:    periodEnd,
      weeks_count:   validWeeks.length,
      grand_total:   parseFloat(employees.reduce((s,e)=>s+e.value,0).toFixed(2)),
      employees,
      weeks: weeks||[]
    });

  } catch (err) {
    console.error('[monthly]', err.message);
    return res.status(500).json({ error: err.message });
  }
};
