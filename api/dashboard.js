// api/dashboard.js  (CommonJS)
const supabase = require('../js/supabase');

function monthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const month = req.query.month || monthKey();
  const store = req.query.store || null;   // filtrar por tienda si se pasa

  try {
    let empQ  = supabase.from('monthly_totals').select('*').eq('month_key', month);
    let wekQ  = supabase.from('weeks').select('*').eq('month_key', month).order('uploaded_at', { ascending: false });

    if (store) { empQ = empQ.eq('store', store); wekQ = wekQ.eq('store', store); }

    const [empRes, weekRes] = await Promise.all([empQ, wekQ]);
    if (empRes.error)  throw new Error(empRes.error.message);
    if (weekRes.error) throw new Error(weekRes.error.message);

    const employees  = empRes.data  || [];
    const weeks      = weekRes.data || [];
    const grandTotal = employees.reduce((s, e) => s + parseFloat(e.total_value || 0), 0);
    const totalQty   = employees.reduce((s, e) => s + parseInt(e.total_qty   || 0), 0);

    return res.status(200).json({ month, store, weeks_count: weeks.length, grand_total: grandTotal, total_qty: totalQty, employees, weeks });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
