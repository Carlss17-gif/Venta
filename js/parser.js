// js/parser.js  (CommonJS)
const XLSX = require('xlsx');

const CAT_NAMES = new Set([
  'Combos','Promociones','Para Acompanar','Bebidas',
  'Hamburguesas','Extras','Postres','Diversos','Modificadores','Pan','Aderezos'
]);
const SKIP_NAMES = new Set([
  'Grand Totals','CARL`S JR','Employee Sales by Category',
  'Category/Product','End of Report',
  'EOI','  EOI','Delivery','  Delivery'
]);

function detectStore(filename) {
  const f = (filename || '').toLowerCase();
  if (f.includes('oaxaca'))   return 'oaxaca';
  if (f.includes('tehuacan')) return 'tehuacan';
  if (f.includes('puebla'))   return 'puebla';
  if (f.includes('cdmx') || f.includes('mexico')) return 'cdmx';
  const m = f.match(/store\s*#?\s*(\d+)/);
  if (m) return `store${m[1]}`;
  return 'general';
}

// Parsea "lunes, 20 de abril de 2026" → "2026-04-20"
function parseDateES(str) {
  if (!str) return null;
  const MONTHS = {
    enero:'01',febrero:'02',marzo:'03',abril:'04',mayo:'05',junio:'06',
    julio:'07',agosto:'08',septiembre:'09',octubre:'10',noviembre:'11',diciembre:'12'
  };
  const m = str.trim().match(/(\d{1,2})\s+de\s+(\w+)\s+de\s+(\d{4})/i);
  if (!m) return null;
  const day   = m[1].padStart(2,'0');
  const month = MONTHS[m[2].toLowerCase()];
  const year  = m[3];
  if (!month) return null;
  return `${year}-${month}-${day}`;
}

function parseXLS(buffer, filename) {
  const wb   = XLSX.read(buffer, { type: 'buffer' });
  const ws   = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });

  const store = detectStore(filename);

  // Extraer fechas From / To desde col 10, row 3
  let dateFrom = null, dateTo = null, dateFromRaw = '', dateToRaw = '';
  const dateCell = rows[3] && rows[3][10] != null ? String(rows[3][10]) : '';
  if (dateCell) {
    const fromM = dateCell.match(/From\s*:\s*([^\n]+)/i);
    const toM   = dateCell.match(/To\s*:\s*([^\n]+)/i);
    if (fromM) { dateFromRaw = fromM[1].trim(); dateFrom = parseDateES(dateFromRaw); }
    if (toM)   { dateToRaw   = toM[1].trim();   dateTo   = parseDateES(dateToRaw);   }
  }

  // Fallback: buscar en primeras 10 filas
  if (!dateFrom) {
    for (let i = 0; i < Math.min(10, rows.length); i++) {
      for (let j = 0; j < rows[i].length; j++) {
        const cell = rows[i][j] != null ? String(rows[i][j]) : '';
        if (cell.includes('From')) {
          const fromM = cell.match(/From\s*:\s*([^\n]+)/i);
          const toM   = cell.match(/To\s*:\s*([^\n]+)/i);
          if (fromM) { dateFromRaw = fromM[1].trim(); dateFrom = parseDateES(dateFromRaw); }
          if (toM)   { dateToRaw   = toM[1].trim();   dateTo   = parseDateES(dateToRaw);   }
          break;
        }
      }
      if (dateFrom) break;
    }
  }

  // Etiqueta legible del período
  const periodLabel = dateFromRaw && dateToRaw
    ? `${dateFromRaw} — ${dateToRaw}`
    : (dateFromRaw || new Date().toLocaleDateString('es-MX'));

  const empTotals  = {};
  const catSubs    = [];
  const quesoItems = [];

  for (let i = 0; i < rows.length; i++) {
    const row  = rows[i];
    const col0 = row[0]  != null ? String(row[0]).trim()  : null;
    const col1 = row[1]  != null ? String(row[1]).trim()  : null;
    const col2 = row[2]  != null ? String(row[2]).trim()  : null;
    const qty  = row[11] != null ? parseFloat(row[11])    : null;
    const val  = row[16] != null ? parseFloat(row[16])    : null;

    if (col0 && qty != null && val != null &&
        !SKIP_NAMES.has(col0) && !CAT_NAMES.has(col0) && qty >= 20 && val >= 100) {
      const name = col0.replace(/\s+/g, ' ');
      if (!empTotals[name] || val > empTotals[name].value)
        empTotals[name] = { name, qty, value: val, row_idx: i };
    }

    if (col1 && CAT_NAMES.has(col1) && qty != null && val != null)
      catSubs.push({ cat: col1, qty, val, row_idx: i });

    if (col2 === 'Salsa de Queso' && qty != null)
      quesoItems.push({ qty, row_idx: i });
  }

  if (Object.keys(empTotals).length === 0)
    throw new Error('No se encontraron empleados. Verifica que sea el reporte "Employee Sales by Category".');

  let grandTotal = 0;
  for (let i = 0; i < rows.length; i++) {
    const c = rows[i][0] != null ? String(rows[i][0]).trim() : null;
    if (c === 'Grand Totals' && rows[i][16] != null) { grandTotal = parseFloat(rows[i][16]); break; }
  }

  const empList = Object.values(empTotals).sort((a, b) => a.row_idx - b.row_idx);
  const employees = empList.map((emp, idx) => {
    const start = idx > 0 ? empList[idx-1].row_idx : 0;
    const end   = emp.row_idx;
    const categories = {};
    for (const s of catSubs)
      if (s.row_idx > start && s.row_idx <= end)
        categories[s.cat] = {
          qty: (categories[s.cat]?.qty || 0) + s.qty,
          val: (categories[s.cat]?.val || 0) + s.val
        };
    const queso  = quesoItems.filter(q => q.row_idx > start && q.row_idx <= end).reduce((s,q) => s+q.qty, 0);
    const combos = categories['Combos']?.qty || 0;
    const conv   = combos > 0 ? Math.round((queso/combos)*1000)/10 : 0;
    return { name: emp.name, qty: emp.qty, value: emp.value, combos, queso, conversion: conv, categories };
  });

  return { employees, grandTotal, periodLabel, dateFrom, dateTo, store };
}

module.exports = { parseXLS };
