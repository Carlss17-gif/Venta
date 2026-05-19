/* js/app.js — Carl's Jr Dashboard v6 (multi-tienda, períodos reales) */

let curStore = '';

function storeLabel(s) {
  if (!s) return 'Todas';
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const fmt = n => parseFloat(n||0).toLocaleString('es-MX',{minimumFractionDigits:2});
const fi  = n => parseInt(n||0).toLocaleString('es-MX');

/* ── SCORING ──────────────────────────────────────────────────── */
function calcScore(emps) {
  if (!emps.length) return [];
  const toV = e => parseFloat(e.value||0);
  const toQ = e => parseInt(e.qty||0);
  const toC = e => parseFloat(e.conversion||0);
  const mV = Math.max(...emps.map(toV)) || 1;
  const mQ = Math.max(...emps.map(toQ)) || 1;
  const mC = Math.max(...emps.map(toC)) || 1;
  return emps.map(e => ({
    ...e,
    score: Math.round(((toV(e)/mV)*100 + (toQ(e)/mQ)*100 + (toC(e)/mC)*100) / 3)
  })).sort((a,b) => b.score - a.score);
}

/* ── API ──────────────────────────────────────────────────────── */
async function api(path, opts={}) {
  const r = await fetch('/api'+path, opts);
  const d = await r.json();
  if (!r.ok) throw new Error(d.error||'Error del servidor');
  return d;
}

/* ── UPLOAD ───────────────────────────────────────────────────── */
async function uploadFile(file) {
  const st=document.getElementById('uploadStatus');
  const pr=document.getElementById('uploadProgress');
  const tx=document.getElementById('progressText');
  st.textContent=''; st.className='upload-status';
  pr.style.display='block';
  tx.textContent=`Procesando ${file.name}…`;

  const fd=new FormData(); fd.append('pdf', file);
  try {
    const d = await api('/upload',{method:'POST',body:fd});
    pr.style.display='none';

    if (d.warning) {
      st.textContent = d.warning;
      st.className   = 'upload-status warn';
      toast(d.warning, 'warn');
    } else {
      st.textContent = `✅ ${d.message} · ${d.period_label}`;
      st.className   = 'upload-status ok';
      toast(`✅ ${storeLabel(d.store)} — ${d.employees} empleados`);
    }

    curStore = d.store;
    document.getElementById('storeSelect').value = d.store;
    document.getElementById('storeSub').textContent = `${storeLabel(d.store).toUpperCase()} · ${d.period_label}`;
    renderWeek(d.week_data, d.period_label, d.grand_total, d.store, d.is_duplicate);
    await loadStores();
  } catch(e) {
    pr.style.display='none';
    st.textContent='❌ '+e.message; st.className='upload-status err';
    toast('❌ '+e.message, 'err');
  }
}

/* ── RENDER SEMANA ────────────────────────────────────────────── */
function renderWeek(employees, periodLabel, grandTotal, store, isDuplicate) {
  if (!employees||!employees.length) return;
  const ranked = calcScore(employees);

  document.getElementById('periodBadge').textContent = periodLabel || '—';
  document.getElementById('dupWarning').style.display = isDuplicate ? 'block' : 'none';
  document.getElementById('tVenta').textContent = '$'+fmt(grandTotal);
  document.getElementById('tItems').textContent = fi(ranked.reduce((s,e)=>s+(e.qty||0),0));
  document.getElementById('tPeriod').textContent = periodLabel||'—';
  document.getElementById('tEmps').textContent  = ranked.length;
  if (ranked.length) {
    document.getElementById('tLider').textContent    = ranked[0].name.split(' ').slice(-2).join(' ');
    document.getElementById('tLiderSub').textContent = `Score ${ranked[0].score}/100`;
  }
  renderCastles(ranked);
  renderTable(ranked);
  renderReportSection(ranked, grandTotal, `${storeLabel(store)} — ${periodLabel}`);
}

/* ── LOAD STORES ──────────────────────────────────────────────── */
async function loadStores() {
  try {
    const { stores } = await api('/months');
    const sel = document.getElementById('storeSelect');
    const cur = sel.value;
    sel.innerHTML = '<option value="">Todas las tiendas</option>';
    (stores||[]).forEach(s => {
      const o=document.createElement('option');
      o.value=s; o.textContent=storeLabel(s);
      if(s===cur) o.selected=true;
      sel.appendChild(o);
    });
  } catch(e) {}
}

/* ── CASTLES ──────────────────────────────────────────────────── */
const FC=[['#D0021B','#FF4444'],['#6d28d9','#8b5cf6'],['#92400e','#d97706'],
          ['#1e3a8a','#2563eb'],['#14532d','#16a34a']];
const MC=['#FFD200','#C0C0C0','#cd7f32','#60a5fa','#4ade80',
          '#f87171','#fb923c','#a78bfa','#34d399','#f472b6'];

function monito(rank,name){
  const col=MC[(rank-1)%MC.length],delay=((rank-1)*0.28)%1.5;
  const ini=name.trim().split(' ').map(w=>w[0]||'').slice(0,2).join('');
  return `<svg class="monito-svg" viewBox="0 0 54 54"><g class="monito-body" style="animation-delay:${delay}s">
    <circle cx="18" cy="18" r="7" fill="${col}" opacity=".85"/>
    <circle cx="36" cy="18" r="7" fill="${col}" opacity=".85"/>
    <circle cx="27" cy="24" r="14" fill="${col}"/>
    <circle cx="22" cy="22" r="2.8" fill="#111"/><circle cx="32" cy="22" r="2.8" fill="#111"/>
    <circle cx="23" cy="21" r="1" fill="white" opacity=".85"/><circle cx="33" cy="21" r="1" fill="white" opacity=".85"/>
    <ellipse cx="27" cy="27" rx="7" ry="5" fill="rgba(0,0,0,.18)"/>
    <path d="M23 28 Q27 32 31 28" stroke="#111" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse cx="27" cy="44" rx="10" ry="7.5" fill="${col}" opacity=".8"/>
    <line x1="17" y1="38" x2="10" y2="44" stroke="${col}" stroke-width="4" stroke-linecap="round"/>
    <line x1="37" y1="38" x2="44" y2="44" stroke="${col}" stroke-width="4" stroke-linecap="round"/>
    <text x="27" y="47" text-anchor="middle" font-family="Bebas Neue,sans-serif" font-size="7.5" fill="rgba(0,0,0,.45)">${ini}</text>
  </g></svg>`;
}

function tower(rank,sc){
  const fl=Math.max(2,Math.round((sc/100)*14));
  const [c0,c1]=FC[Math.min(rank-1,4)];
  const W=100,FH=13,GAP=3,H=fl*(FH+GAP)+28;
  let s=`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
  s+=`<rect x="4" y="${H-14}" width="${W-8}" height="14" rx="4" fill="${c0}" opacity=".35"/>`;
  for(let f=0;f<fl;f++){
    const fw=Math.max(30,W-8-f*4.4),fx=(W-fw)/2,fy=H-14-(f+1)*(FH+GAP);
    const col=f%2===0?c0:c1,op=(0.65+(f/fl)*0.35).toFixed(2);
    s+=`<rect x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${fw.toFixed(1)}" height="${FH}" rx="3" fill="${col}" opacity="${op}"/>`;
    if(fw>32) s+=`<rect x="${(fx+7).toFixed(1)}" y="${(fy+3).toFixed(1)}" width="7" height="7" rx="2" fill="rgba(255,255,100,.55)"/>`;
    if(fw>55) s+=`<rect x="${(fx+fw-14).toFixed(1)}" y="${(fy+3).toFixed(1)}" width="7" height="7" rx="2" fill="rgba(255,255,100,.55)"/>`;
  }
  const ty=H-14-fl*(FH+GAP)-14;
  s+=`<polygon points="${W/2},${ty} ${W/2-7},${ty+12} ${W/2+7},${ty+12}" fill="${rank===1?'#FFD200':c1}"/>`;
  if(rank===1) s+=`<text x="${W/2}" y="${ty-2}" text-anchor="middle" font-size="11">👑</text>`;
  return s+'</svg>';
}

function renderCastles(ranked){
  const g=document.getElementById('castleGrid');
  if(!ranked.length){g.innerHTML='<div class="empty-state"><div class="es-icon">🏰</div><h3>Sin datos</h3><p>Sube el Excel semanal</p></div>';return;}
  g.innerHTML=ranked.map((e,i)=>{
    const rk=i+1,sn=e.name.split(' ').slice(-2).join(' ');
    const sp=rk===1?`<div class="sparkle-wrap">${[0,1,2,3].map(s=>`<div class="sparkle" style="--tx:${(s-1.5)*18}px;--ty:${-8-s*7}px;animation-delay:${s*.35}s;left:${s*7}px;top:${s*5}px"></div>`).join('')}</div>`:'';
    return `<div class="castle-card rank${Math.min(rk,5)}">
      ${rk===1?'<div class="crown">👑</div>':''}
      <div style="position:relative">${sp}${monito(rk,e.name)}${tower(rk,e.score)}</div>
      <div class="rank-badge">#${rk}</div>
      <div class="emp-name">${sn}</div>
      <div class="emp-score">${e.score}<span style="font-size:11px;color:var(--muted)">/100</span></div>
      <div class="emp-value">$${fmt(e.value)}</div>
      <div class="mini-metrics">
        <div class="mpill">🍔 <span>${fi(e.qty)}</span></div>
        <div class="mpill">🧀 <span>${parseFloat(e.conversion||0).toFixed(1)}%</span></div>
      </div></div>`;
  }).join('');
}

function renderTable(ranked){
  const tb=document.getElementById('tableBody');
  if(!ranked.length){tb.innerHTML='<tr><td colspan="9" class="empty-row">Sube el Excel semanal</td></tr>';return;}
  const mx=ranked[0].score||1;
  tb.innerHTML=ranked.map((e,i)=>{
    const rk=i+1,rc=rk===1?'rn1':rk===2?'rn2':rk===3?'rn3':'';
    const cv=parseFloat(e.conversion||0),cc=cv>=30?'cv-badge':cv>=10?'cv-badge cv-mid':'cv-badge cv-low';
    return `<tr>
      <td><span class="rank-num ${rc}">#${rk}</span></td>
      <td style="font-weight:800">${e.name}</td>
      <td class="val-y">$${fmt(e.value)}</td>
      <td>${fi(e.qty)}</td><td>${e.combos||0}</td><td>${e.queso||0}</td>
      <td><span class="${cc}">${cv.toFixed(1)}%</span></td>
      <td><span class="val-y">${e.score}</span></td>
      <td><div class="bar-wrap"><div class="bar-fill" style="width:${Math.round(e.score/mx*100)}%"></div></div></td>
    </tr>`;
  }).join('');
}

function renderReportSection(ranked, grandTotal, label){
  document.getElementById('repTitle').textContent = label||'DETALLE';
  const g=document.getElementById('repGrid');
  if(!ranked.length){g.innerHTML='<div class="empty-state" style="grid-column:1/-1"><div class="es-icon">📊</div><h3>Sin datos</h3></div>';return;}
  const tv=ranked.reduce((s,e)=>s+parseFloat(e.value||0),0);
  g.innerHTML=ranked.map((e,i)=>{
    const rk=i+1,pct=tv>0?((parseFloat(e.value||0)/tv)*100).toFixed(1):'0.0';
    const cats=Object.entries(e.categories||{});
    return `<div class="rep-card">
      <div class="rep-name">${e.name}<span class="rep-rank">#${rk}</span></div>
      <div class="rep-row"><span class="rep-label">Venta Total</span>    <span class="rep-val hl">$${fmt(e.value)}</span></div>
      <div class="rep-row"><span class="rep-label">% del Total</span>    <span class="rep-val">${pct}%</span></div>
      <div class="rep-row"><span class="rep-label">Items</span>          <span class="rep-val">${fi(e.qty)}</span></div>
      <div class="rep-row"><span class="rep-label">Combos</span>         <span class="rep-val">${e.combos||0}</span></div>
      <div class="rep-row"><span class="rep-label">Salsa de Queso</span> <span class="rep-val">${e.queso||0}</span></div>
      <div class="rep-row"><span class="rep-label">Conversión</span>     <span class="rep-val hl">${parseFloat(e.conversion||0).toFixed(1)}%</span></div>
      <div class="rep-row"><span class="rep-label">Score</span>          <span class="rep-val hl">${e.score}/100</span></div>
      ${cats.map(([cat,d])=>`<div class="rep-row"><span class="rep-label">↳ ${cat}</span><span class="rep-val">${fi(d.qty||0)} · $${fmt(d.val||0)}</span></div>`).join('')}
    </div>`;
  }).join('');
}

/* ── PDF ACUMULADO ────────────────────────────────────────────── */
async function downloadPDF() {
  const store = document.getElementById('storeSelect').value||'';
  const btn   = document.getElementById('btnMonthlyPDF');
  btn.textContent='⏳ Generando…'; btn.disabled=true;

  try {
    const q = store ? `/monthly?store=${store}` : '/monthly';
    const d = await api(q);
    if (!d.employees.length){ toast('⚠️ Sin datos para esta tienda','warn'); return; }

    const ranked = calcScore(d.employees);
    const tv     = ranked.reduce((s,e)=>s+e.value,0);
    const stName = store ? storeLabel(store) : 'Todas las tiendas';

    const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
  body{font-family:Arial,sans-serif;margin:30px;color:#111;font-size:12px}
  h1{font-size:22px;color:#D0021B;margin:0}
  h2{font-size:13px;color:#555;margin:4px 0 20px}
  .header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #D0021B;padding-bottom:12px;margin-bottom:20px}
  .totals{display:flex;gap:20px;margin-bottom:24px;flex-wrap:wrap}
  .total-box{background:#f5f5f5;border-radius:8px;padding:12px 18px;text-align:center}
  .total-box .lbl{font-size:10px;color:#888;text-transform:uppercase;letter-spacing:1px}
  .total-box .val{font-size:20px;font-weight:bold;color:#D0021B;margin-top:4px}
  table{width:100%;border-collapse:collapse;margin-bottom:24px}
  thead tr{background:#D0021B;color:white}
  th{padding:8px 10px;text-align:left;font-size:11px}
  td{padding:7px 10px;border-bottom:1px solid #eee;font-size:11px}
  tr:nth-child(even) td{background:#fafafa}
  .r1{color:#D0021B;font-weight:bold}.r2{color:#555;font-weight:bold}.r3{color:#8B4513;font-weight:bold}
  .emp-section{page-break-inside:avoid;margin-bottom:20px;border:1px solid #ddd;border-radius:8px;overflow:hidden}
  .emp-header{background:#222;color:white;padding:10px 14px;display:flex;justify-content:space-between;align-items:center}
  .emp-header h3{margin:0;font-size:13px}
  .score-badge{background:#FFD200;color:#111;border-radius:20px;padding:2px 10px;font-size:11px;font-weight:bold}
  .cat-table{width:100%;border-collapse:collapse}
  .cat-table td{padding:5px 14px;border-bottom:1px solid #f0f0f0;font-size:11px}
  .cat-name{color:#555}.cat-qty{text-align:right}.cat-val{text-align:right;font-weight:bold;color:#D0021B}
  .dup-row td{background:#fff8e1;color:#f59e0b;font-style:italic}
  .footer{margin-top:30px;padding-top:10px;border-top:1px solid #ddd;font-size:10px;color:#888;text-align:center}
</style></head><body>
<div class="header">
  <div>
    <h1>CARL'S JR — ${stName.toUpperCase()}</h1>
    <h2>Período: ${d.period_label}</h2>
  </div>
  <div style="text-align:right;font-size:11px;color:#888">
    Semanas válidas: ${d.weeks_count} &nbsp;|&nbsp; Generado: ${new Date().toLocaleDateString('es-MX')}
  </div>
</div>
<div class="totals">
  <div class="total-box"><div class="lbl">Venta Total</div><div class="val">$${fmt(d.grand_total)}</div></div>
  <div class="total-box"><div class="lbl">Items</div><div class="val">${fi(ranked.reduce((s,e)=>s+(e.qty||0),0))}</div></div>
  <div class="total-box"><div class="lbl">Empleados</div><div class="val">${ranked.length}</div></div>
  <div class="total-box"><div class="lbl">Semanas</div><div class="val">${d.weeks_count}</div></div>
</div>
<h3 style="margin-bottom:10px;color:#D0021B">📊 Ranking General</h3>
<table>
  <thead><tr><th>#</th><th>Empleado</th><th>Venta ($)</th><th>%</th><th>Items</th><th>Combos</th><th>Queso</th><th>Conversión</th><th>Score</th></tr></thead>
  <tbody>${ranked.map((e,i)=>{
    const rk=i+1,pct=tv>0?((e.value/tv)*100).toFixed(1):'0.0';
    const rc=rk===1?'r1':rk===2?'r2':rk===3?'r3':'';
    return `<tr><td class="${rc}">#${rk}</td><td>${e.name}</td><td><b>$${fmt(e.value)}</b></td><td>${pct}%</td><td>${fi(e."Refresco CH")}</td><td>${e."Refresco MD"||0}</td><td>${e.queso||0}</td><td>${parseFloat(e.conversion||0).toFixed(1)}%</td><td><b>${e.score}</b></td></tr>`;
  }).join('')}</tbody>
</table>
<h3 style="margin-bottom:14px;color:#D0021B">📋 Detalle por Empleado</h3>
${ranked.map((e,i)=>{
  const rk=i+1,pct=tv>0?((e.value/tv)*100).toFixed(1):'0.0';
  return `<div class="emp-section">
    <div class="emp-header">
      <h3>#${rk} ${e.name}</h3>
      <div style="display:flex;gap:10px;align-items:center">
        <span>$${fmt(e.value)} (${pct}%)</span>
        <span class="score-badge">Score ${e.score}</span>
      </div>
    </div>
    <table class="cat-table">
      <tr><td class="cat-name">Items Totales</td><td class="cat-qty">${fi(e.qty)}</td><td></td></tr>
      <tr><td class="cat-name">Combos</td><td class="cat-qty">${e.combos||0}</td><td></td></tr>
      <tr><td class="cat-name">Salsa de Queso</td><td class="cat-qty">${e.queso||0}</td><td class="cat-val">Conv: ${parseFloat(e.conversion||0).toFixed(1)}%</td></tr>
      ${Object.entries(e.categories||{}).map(([cat,d])=>`<tr><td class="cat-name">${cat}</td><td class="cat-qty">${fi(d.qty||0)} items</td><td class="cat-val">$${fmt(d.val||0)}</td></tr>`).join('')}
    </table>
  </div>`;
}).join('')}
${d.weeks&&d.weeks.length?`
<h3 style="margin-top:24px;margin-bottom:10px;color:#D0021B">📅 Semanas del Período</h3>
<table>
  <thead><tr><th>#</th><th>Archivo</th><th>Período</th><th>Grand Total</th><th>Estado</th></tr></thead>
  <tbody>${d.weeks.map((w,i)=>`<tr class="${w.is_duplicate?'dup-row':''}">
    <td>${i+1}</td><td>${w.filename}</td><td>${w.period_label||'—'}</td>
    <td><b>$${fmt(w.grand_total)}</b></td>
    <td>${w.is_duplicate?'⚠️ No sumada (traslape)':'✅ Sumada'}</td>
  </tr>`).join('')}</tbody>
</table>`:''}
<div class="footer">Carl's Jr ${stName} · Período: ${d.period_label} · ${new Date().toLocaleDateString('es-MX')}</div>
</body></html>`;

    const win=window.open('','_blank');
    win.document.write(html); win.document.close();
    win.onload=()=>{win.focus();win.print();};
  } catch(e){
    toast('❌ '+e.message,'err');
  } finally {
    btn.textContent='🖨️ PDF Acumulado'; btn.disabled=false;
  }
}

/* ── TOAST ────────────────────────────────────────────────────── */
let tt;
function toast(msg, type='ok'){
  const t=document.getElementById('toast');
  t.textContent=msg;
  t.className='toast show'+(type==='err'?' err':type==='warn'?' warn':'');
  clearTimeout(tt); tt=setTimeout(()=>{t.className='toast';},4500);
}

/* ── INIT ─────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async ()=>{
  document.querySelectorAll('.tab-btn').forEach(b=>{
    b.addEventListener('click',()=>{
      document.querySelectorAll('.tab-view').forEach(v=>v.classList.remove('active'));
      document.querySelectorAll('.tab-btn').forEach(x=>x.classList.remove('active'));
      document.getElementById('view-'+b.dataset.tab).classList.add('active');
      b.classList.add('active');
    });
  });
  document.getElementById('pdfInput').addEventListener('change', async e=>{
    if(e.target.files[0]){await uploadFile(e.target.files[0]);e.target.value='';}
  });
  const z=document.getElementById('uploadZone');
  z.addEventListener('dragover',  e=>{e.preventDefault();z.classList.add('drag-over');});
  z.addEventListener('dragleave', ()=>z.classList.remove('drag-over'));
  z.addEventListener('drop', async e=>{
    e.preventDefault();z.classList.remove('drag-over');
    if(e.dataTransfer.files[0]) await uploadFile(e.dataTransfer.files[0]);
  });
  document.getElementById('storeSelect').addEventListener('change', e=>{
    curStore=e.target.value;
    document.getElementById('storeSub').textContent=`${storeLabel(curStore).toUpperCase()} · DASHBOARD`;
  });
  document.getElementById('btnMonthlyPDF').addEventListener('click', downloadPDF);
  await loadStores();
});
