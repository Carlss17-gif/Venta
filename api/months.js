// api/months.js  (CommonJS) — devuelve tiendas disponibles y períodos
const supabase = require('../js/supabase');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const { data, error } = await supabase
      .from('weeks')
      .select('store, date_from, date_to')
      .order('date_from', { ascending: false });
    if (error) throw new Error(error.message);

    const stores = [...new Set((data||[]).map(r=>r.store).filter(Boolean))];
    return res.status(200).json({ stores });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
