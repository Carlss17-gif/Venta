// api/upload.js  (CommonJS)
const supabase     = require('../js/supabase');
const Busboy       = require('busboy');
const { parseXLS } = require('../js/parser');

module.exports.config = { api: { bodyParser: false } };

function readFile(req) {
  return new Promise((resolve, reject) => {
    const bb = Busboy({ headers: req.headers });
    let buffer = null, filename = 'reporte.xls';
    bb.on('file', (field, stream, info) => {
      filename = info.filename || 'reporte.xls';
      const chunks = [];
      stream.on('data', c => chunks.push(c));
      stream.on('end',  () => { buffer = Buffer.concat(chunks); });
    });
    bb.on('finish', () => {
      if (!buffer) return reject(new Error('No se recibió ningún archivo'));
      resolve({ buffer, filename });
    });
    bb.on('error', reject);
    req.pipe(bb);
  });
}

// Detectar traslape: busca semanas de la misma tienda que se traslapen con dateFrom-dateTo
async function checkDuplicate(store, dateFrom, dateTo) {
  if (!dateFrom || !dateTo) return false;
  const { data, error } = await supabase
    .from('weeks')
    .select('id, date_from, date_to, period_label')
    .eq('store', store)
    .eq('is_duplicate', false)  // solo contra semanas válidas
    .lte('date_from', dateTo)   // empieza antes de que termine la nueva
    .gte('date_to',   dateFrom); // termina después de que empieza la nueva
  if (error || !data) return false;
  return data.length > 0 ? data[0] : false;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST')   return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { buffer, filename } = await readFile(req);
    const parsed = parseXLS(buffer, filename);

    // Verificar traslape
    const overlap = await checkDuplicate(parsed.store, parsed.dateFrom, parsed.dateTo);
    const isDuplicate = !!overlap;
    const warning = isDuplicate
      ? `⚠️ Ya existe una semana que se traslapa (${overlap.period_label}). Los datos se guardaron pero NO se suman al acumulado.`
      : null;

    // Guardar semana
    const { data: week, error: wErr } = await supabase
      .from('weeks')
      .insert({
        filename,
        period_label: parsed.periodLabel,
        date_from:    parsed.dateFrom,
        date_to:      parsed.dateTo,
        store:        parsed.store,
        grand_total:  parsed.grandTotal,
        is_duplicate: isDuplicate
      })
      .select().single();
    if (wErr) throw new Error('DB weeks: ' + wErr.message);

    // Guardar ventas
    const rows = parsed.employees.map(e => ({
      week_id:      week.id,
      name:         e.name,
      qty:          e.qty,
      value:        e.value,
      combos:       e.combos,
      queso:        e.queso,
      conversion:   e.conversion,
      store:        parsed.store,
      categories:   e.categories,
      is_duplicate: isDuplicate
    }));
    const { error: sErr } = await supabase.from('employee_sales').insert(rows);
    if (sErr) throw new Error('DB sales: ' + sErr.message);

    return res.status(200).json({
      ok:           true,
      week_id:      week.id,
      employees:    parsed.employees.length,
      grand_total:  parsed.grandTotal,
      period_label: parsed.periodLabel,
      date_from:    parsed.dateFrom,
      date_to:      parsed.dateTo,
      store:        parsed.store,
      is_duplicate: isDuplicate,
      warning,
      week_data:    parsed.employees,
      message:      `${parsed.employees.length} empleados guardados (${parsed.store})`
    });

  } catch (err) {
    console.error('[upload]', err.message);
    return res.status(500).json({ error: err.message });
  }
};
