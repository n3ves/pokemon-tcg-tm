'use strict';
// ─── Evolução do meta ────────────────────────────────────────
// Fatia de cada deck ao longo do tempo (por torneio ou por mês), em barras empilhadas de 100%.

const EV_CORES = ['#e85d04', '#2ec4b6', '#4895ef', '#faa307', '#9b5de5', '#e63946', '#48cae4', '#f48c06'];
const EV_OUTROS = '#94a3b8';

function evFiltro() {
  G._ev = G._ev || { agrupar: 'torneio', top: 6 };
  return G._ev;
}
function setEv(campo, valor) { evFiltro()[campo] = valor; render(); }

const EV_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function calcEvolucao(fMu, fEv) {
  let limite = null;
  if (fMu.periodo !== 'all') {
    const d = new Date(); d.setMonth(d.getMonth() - Number(fMu.periodo));
    limite = d.toISOString().slice(0, 10);
  }
  const tours = G.tours
    .filter(t => t.players.some(p => p.deckArchetype))
    .filter(t => !fMu.venueId || t.venueId === fMu.venueId)
    .filter(t => !limite || (t.date || '') >= limite)
    .sort((a, b) => ((a.date || '') > (b.date || '') ? 1 : -1));

  // grupos (colunas do gráfico)
  const grupos = [];
  tours.forEach(t => {
    const chave = fEv.agrupar === 'mes' ? (t.date || '').slice(0, 7) : t.id;
    let g = grupos.find(x => x.chave === chave);
    if (!g) {
      const [y, m, d] = (t.date || '----').split('-');
      g = {
        chave,
        rotulo: fEv.agrupar === 'mes' ? `${EV_MESES[+m - 1] || '?'}/${(y || '').slice(2)}` : `${d}/${m}`,
        titulo: fEv.agrupar === 'mes' ? `${EV_MESES[+m - 1] || '?'} de ${y}` : t.name,
        torneios: 0, total: 0, decks: {},
      };
      grupos.push(g);
    }
    g.torneios++;
    t.players.forEach(tp => {
      if (!tp.deckArchetype) return;
      g.total++;
      g.decks[tp.deckArchetype] = (g.decks[tp.deckArchetype] || 0) + 1;
    });
  });

  // decks principais = mais usados no período inteiro
  const totais = {};
  grupos.forEach(g => Object.entries(g.decks).forEach(([d, n]) => { totais[d] = (totais[d] || 0) + n; }));
  const principais = Object.entries(totais).sort((a, b) => b[1] - a[1]).slice(0, fEv.top).map(([d]) => d);

  // tendência: fatia na metade mais recente × metade mais antiga dos grupos
  const meio = Math.floor(grupos.length / 2);
  const fatia = (arr, d) => {
    const tot = arr.reduce((s, g) => s + g.total, 0);
    return tot ? arr.reduce((s, g) => s + (g.decks[d] || 0), 0) / tot : 0;
  };
  const totalGeral = Object.values(totais).reduce((s, n) => s + n, 0);
  const tabela = Object.entries(totais).sort((a, b) => b[1] - a[1]).map(([d, n]) => ({
    deck: d, usos: n, fatia: n / (totalGeral || 1),
    antes: grupos.length >= 4 ? fatia(grupos.slice(0, meio), d) : null,
    depois: grupos.length >= 4 ? fatia(grupos.slice(meio), d) : null,
  }));

  return { tours, grupos, principais, tabela, totalGeral };
}

function renderEvolucao() {
  const fMu = muFiltro(), f = evFiltro();
  const { tours, grupos, principais, tabela, totalGeral } = calcEvolucao(fMu, f);
  const cor = d => { const i = principais.indexOf(d); return i >= 0 ? EV_CORES[i % EV_CORES.length] : EV_OUTROS; };

  const filtros = `
<div class="fx gap8 mb16" style="flex-wrap:wrap;align-items:center">
  <select style="width:auto;min-width:190px" onchange="setMu('venueId',this.value)">
    <option value="">Todos os locais</option>
    ${G.venues.filter(v => v.active !== false).map(v => `<option value="${v.id}" ${fMu.venueId === v.id ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}
  </select>
  <div class="fx gap6" style="flex-wrap:wrap">
    ${FREQ_PERIODOS.map(p => `<div class="chip ${fMu.periodo === p.id ? 'on' : ''}" onclick="setMu('periodo','${p.id}')">${p.label}</div>`).join('')}
  </div>
</div>`;

  if (!grupos.length) {
    return filtros + `<div class="card empty"><i class="ti ti-chart-area" style="font-size:28px"></i><div class="mt8">Nenhum torneio com decks registrados nesse filtro.</div></div>`;
  }

  const legenda = `
<div class="fx gap12 mb12" style="flex-wrap:wrap">
  ${principais.map(d => `<span class="fx gap6 small" style="align-items:center"><span class="ev-sw" style="background:${cor(d)}"></span>${deckIconsHtml(d,{size:20})}${esc(d)}</span>`).join('')}
  ${tabela.length > principais.length ? `<span class="fx gap6 small muted" style="align-items:center"><span class="ev-sw" style="background:${EV_OUTROS}"></span>Outros (${tabela.length - principais.length})</span>` : ''}
</div>`;

  const colunas = grupos.map(g => {
    const segs = [];
    principais.forEach(d => { if (g.decks[d]) segs.push({ d, n: g.decks[d] }); });
    const outros = g.total - segs.reduce((s, x) => s + x.n, 0);
    const outrosLista = Object.entries(g.decks).filter(([d]) => !principais.includes(d)).sort((a, b) => b[1] - a[1]).map(([d, n]) => `${d} (${n})`).join(', ');
    return `
    <div class="ev-col">
      <div class="ev-bar" title="${esc(g.titulo)} — ${g.total} decks registrados">
        ${segs.map(s => {
          const p = s.n / g.total;
          return `<div class="ev-seg" style="flex:${s.n};background:${cor(s.d)}" title="${esc(g.titulo)}: ${esc(s.d)} — ${s.n} de ${g.total} (${Math.round(p * 100)}%)">${p >= 0.12 ? Math.round(p * 100) + '%' : ''}</div>`;
        }).join('')}
        ${outros ? `<div class="ev-seg" style="flex:${outros};background:${EV_OUTROS}" title="${esc(g.titulo)}: outros — ${esc(outrosLista)}">${outros / g.total >= 0.12 ? Math.round(outros / g.total * 100) + '%' : ''}</div>` : ''}
      </div>
      <div class="ev-lbl">${esc(g.rotulo)}</div>
      <div class="ev-n">${g.total}</div>
    </div>`;
  }).join('');

  const grafico = `
<div class="card mb16">
  <div class="fx sb2 mb12" style="flex-wrap:wrap;gap:10px;align-items:center">
    <div>
      <h3><i class="ti ti-chart-area-line"></i> Fatia de cada deck ao longo do tempo</h3>
      <div class="muted small mt4">Cada coluna soma 100% dos decks registrados${f.agrupar === 'mes' ? ' no mês' : ' no torneio'} · o número embaixo é quantos decks</div>
    </div>
    <div class="fx gap6" style="flex-wrap:wrap;align-items:center">
      <div class="chip ${f.agrupar === 'torneio' ? 'on' : ''}" style="padding:4px 10px;font-size:12px" onclick="setEv('agrupar','torneio')">Por torneio</div>
      <div class="chip ${f.agrupar === 'mes' ? 'on' : ''}" style="padding:4px 10px;font-size:12px" onclick="setEv('agrupar','mes')">Por mês</div>
      <span class="muted small" style="margin-left:6px">Destacar</span>
      ${[4, 6, 8].map(n => `<div class="chip ${f.top === n ? 'on' : ''}" style="padding:4px 10px;font-size:12px" onclick="setEv('top',${n})">${n}</div>`).join('')}
    </div>
  </div>
  ${legenda}
  <div class="ev-scroll"><div class="ev-chart">${colunas}</div></div>
</div>`;

  const seta = (antes, depois) => {
    if (antes === null) return '<span class="muted">—</span>';
    const dif = (depois - antes) * 100;
    if (Math.abs(dif) < 3) return `<span class="muted">estável</span>`;
    return dif > 0
      ? `<span style="color:var(--c-ok-tx);font-weight:600">▲ ${dif.toFixed(0)} pts</span>`
      : `<span style="color:var(--c-err-tx);font-weight:600">▼ ${Math.abs(dif).toFixed(0)} pts</span>`;
  };
  const pct = v => v === null ? '—' : Math.round(v * 100) + '%';

  const tab = `
<div class="card p0 mb16">
  <div style="padding:14px 18px;border-bottom:1px solid var(--border)">
    <h3>Quem sobe e quem cai</h3>
    <div class="muted small mt4">${grupos.length >= 4 ? `Compara a primeira metade do período (${grupos.length - Math.ceil(grupos.length / 2)} ${f.agrupar === 'mes' ? 'meses' : 'torneios'}) com a segunda` : 'Precisa de pelo menos 4 colunas no gráfico para comparar'}</div>
  </div>
  <div style="overflow-x:auto">
  <table style="width:100%">
    <thead><tr><th>Deck</th><th>Usos</th><th>Fatia no período</th><th>Antes</th><th>Agora</th><th>Tendência</th></tr></thead>
    <tbody>
      ${tabela.map(r => `<tr>
        <td><div class="fx gap8" style="align-items:center"><span class="ev-sw" style="background:${cor(r.deck)}"></span>${deckIconsHtml(r.deck,{size:22})}<span style="font-weight:500">${esc(r.deck)}</span></div></td>
        <td class="mono">${r.usos}</td>
        <td class="mono">${pct(r.fatia)}</td>
        <td class="mono muted">${pct(r.antes)}</td>
        <td class="mono">${pct(r.depois)}</td>
        <td>${seta(r.antes, r.depois)}</td>
      </tr>`).join('')}
    </tbody>
  </table>
  </div>
</div>`;

  setTimeout(() => { const sc = document.querySelector('.ev-scroll'); if (sc) sc.scrollLeft = sc.scrollWidth; }, 0);

  return filtros
    + `<div class="muted small mb12">${tours.length} torneios · ${totalGeral} decks registrados · ${tabela.length} decks diferentes</div>`
    + grafico + tab;
}
