'use strict';
// ─── Frequência ──────────────────────────────────────────────
// Mapa de calor de presença: quem mais aparece nos torneios da loja.
// Linhas = jogadores (mais presentes primeiro), colunas = torneios (ordem cronológica).

const FREQ_PERIODOS = [
  { id: '3',   label: '3 meses'  },
  { id: '6',   label: '6 meses'  },
  { id: '12',  label: '12 meses' },
  { id: 'all', label: 'Tudo'     },
];
const FREQ_LIMITE_LINHAS = 25;

function freqFiltro() {
  G._freq = G._freq || { venueId: '', periodo: 'all', todos: false };
  return G._freq;
}
function setFreq(campo, valor) { freqFiltro()[campo] = valor; render(); }

function freqNormNome(n) {
  return String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
}
function freqDataCurta(d) {
  if (!d) return '—';
  const [y, m, dd] = d.split('-');
  return `${dd}/${m}`;
}

function calcFrequencia({ venueId, periodo }) {
  let limite = null;
  if (periodo !== 'all') {
    const d = new Date(); d.setMonth(d.getMonth() - Number(periodo));
    limite = d.toISOString().slice(0, 10);
  }

  const tours = G.tours
    .filter(t => t.rounds?.length > 0)
    .filter(t => !venueId || t.venueId === venueId)
    .filter(t => !limite || (t.date || '') >= limite)
    .sort((a, b) => ((a.date || a.createdAt || '') > (b.date || b.createdAt || '') ? 1 : -1));

  const pessoas = new Map();
  tours.forEach((t, idx) => {
    const st = getStandings(t.players, t.rounds);
    t.players.filter(tp => !tp.dq).forEach(tp => {
      const gp  = G.players.find(x => tpMatchesGP(tp, x));
      const key = gp ? 'g:' + gp.id : 'n:' + freqNormNome(tp.name);
      if (!pessoas.has(key)) pessoas.set(key, { key, nome: gp?.name || tp.name || '?', gpId: gp?.id || null, presencas: new Map() });
      const s   = calcStats(tp.id, t.rounds);
      const jog = s.w + s.l + s.t;
      pessoas.get(key).presencas.set(idx, {
        pos: st.findIndex(x => x.id === tp.id) + 1,
        total: st.length,
        w: s.w, l: s.l, t: s.t,
        wr: jog ? s.w / jog : 0,
        drop: !!tp.dropped,
      });
    });
  });

  const n = tours.length;
  const linhas = [...pessoas.values()].map(p => {
    const idxs = [...p.presencas.keys()].sort((a, b) => a - b);
    // sequência atual: presenças seguidas contando do torneio mais recente para trás
    let atual = 0;
    for (let i = n - 1; i >= 0 && p.presencas.has(i); i--) atual++;
    // maior sequência
    let maior = 0, corrida = 0;
    for (let i = 0; i < n; i++) { corrida = p.presencas.has(i) ? corrida + 1 : 0; maior = Math.max(maior, corrida); }
    const titulos = [...p.presencas.values()].filter(x => x.pos === 1).length;
    return {
      ...p,
      qtd: idxs.length,
      pct: n ? idxs.length / n : 0,
      seqAtual: atual,
      seqMaior: maior,
      primeira: idxs[0],
      ultima: idxs[idxs.length - 1],
      titulos,
    };
  }).sort((a, b) => b.qtd - a.qtd || b.seqAtual - a.seqAtual || a.nome.localeCompare(b.nome));

  return { tours, linhas };
}

function renderFrequencia() {
  const f = freqFiltro();
  const { tours, linhas } = calcFrequencia(f);
  const n = tours.length;

  const filtros = `
<div class="fx gap8 mb16" style="flex-wrap:wrap;align-items:center">
  <select style="width:auto;min-width:200px" onchange="setFreq('venueId',this.value)">
    <option value="">Todos os locais</option>
    ${G.venues.filter(v => v.active !== false).map(v =>
      `<option value="${v.id}" ${f.venueId === v.id ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}
  </select>
  <div class="fx gap6" style="flex-wrap:wrap">
    ${FREQ_PERIODOS.map(p =>
      `<div class="chip ${f.periodo === p.id ? 'on' : ''}" onclick="setFreq('periodo','${p.id}')">${p.label}</div>`).join('')}
  </div>
</div>`;

  const cabecalho = `
<div class="mb16">
  <h1 class="mb4">Frequência</h1>
  <div class="muted small">Quem mais aparece nos torneios — presença, sequências e quem anda sumido.</div>
</div>`;

  if (!n) {
    return cabecalho + filtros + `<div class="card empty"><i class="ti ti-flame" style="font-size:28px"></i><div class="mt8">Nenhum torneio com rodadas nesse filtro.</div></div>`;
  }

  // ── KPIs ──
  const totalPresencas = linhas.reduce((s, l) => s + l.qtd, 0);
  const fieis = linhas.filter(l => l.pct >= 0.75 && l.qtd >= 2).length;
  const kpis = `
<div class="sgrid mb16">
  <div class="sc"><div class="sv">${n}</div><div class="sl">Torneios</div></div>
  <div class="sc" style="--kpi:var(--c-info)"><div class="sv">${linhas.length}</div><div class="sl">Jogadores diferentes</div></div>
  <div class="sc" style="--kpi:var(--c-warn)"><div class="sv">${(totalPresencas / n).toFixed(1).replace('.', ',')}</div><div class="sl">Média por torneio</div></div>
  <div class="sc" style="--kpi:var(--c-ok)"><div class="sv">${fieis}</div><div class="sl">Fiéis (75%+)</div></div>
</div>`;

  // ── Pódio de presença ──
  const top = linhas.slice(0, 3);
  const podio = `
<div class="freq-podio mb16">
  ${top.map((l, i) => `
  <div class="card freq-top ${i === 0 ? 'freq-top-1' : ''}" ${l.gpId ? `style="cursor:pointer" onclick="nav('pdetail',{pid:'${l.gpId}'})"` : ''}>
    <div class="fx sb2" style="align-items:flex-start">
      <div class="freq-rank">${i + 1}º</div>
      ${l.seqAtual >= 2 ? `<span class="badge bw" title="Torneios seguidos até o mais recente"><i class="ti ti-flame"></i> ${l.seqAtual} seguidos</span>` : ''}
    </div>
    <div class="freq-nome">${esc(l.nome)}</div>
    <div class="fx gap8" style="align-items:baseline">
      <span class="freq-num">${l.qtd}</span><span class="muted small">de ${n} torneios</span>
    </div>
    <div class="prog mt8"><div class="prog-f" style="width:${Math.round(l.pct * 100)}%"></div></div>
    <div class="muted small mt4">${Math.round(l.pct * 100)}% de presença${l.titulos ? ` · ${l.titulos} título${l.titulos > 1 ? 's' : ''}` : ''}</div>
  </div>`).join('')}
</div>`;

  // ── Mapa de calor ──
  const visiveis = f.todos ? linhas : linhas.slice(0, FREQ_LIMITE_LINHAS);
  const maxJog = Math.max(...tours.map(t => t.players.filter(p => !p.dq).length), 1);
  const corCelula = pr => {
    const forca = Math.round(35 + pr.wr * 65); // 35% (sem vitórias) → 100% (só vitórias)
    return `background:color-mix(in srgb,var(--accent) ${forca}%,var(--surface))`;
  };

  const mapa = `
<div class="card mb16" style="padding:0;overflow:hidden">
  <div class="fx sb2" style="padding:14px 18px;border-bottom:1px solid var(--border);flex-wrap:wrap;gap:8px">
    <h3><i class="ti ti-grid-dots"></i> Mapa de presença</h3>
    <div class="fx gap8 muted small" style="align-items:center;flex-wrap:wrap">
      <span class="freq-cel freq-vazio"></span> ausente
      <span class="freq-cel" style="${corCelula({ wr: 0 })}"></span>
      <span class="freq-cel" style="${corCelula({ wr: .5 })}"></span>
      <span class="freq-cel" style="${corCelula({ wr: 1 })}"></span> presente (mais forte = mais vitórias)
      <span class="freq-cel" style="${corCelula({ wr: 1 })}"><i class="freq-camp"></i></span> campeão
    </div>
  </div>
  <div class="freq-scroll">
    <table class="freq-tab">
      <thead>
        <tr>
          <th class="freq-fix">Jogador</th>
          ${tours.map(t => {
            const q = t.players.filter(p => !p.dq).length;
            return `<th class="freq-col" title="${esc(t.name)} — ${q} jogadores">
              <div class="freq-barra"><div style="height:${Math.round(q / maxJog * 100)}%"></div></div>
              <div class="freq-data">${freqDataCurta(t.date)}</div>
            </th>`;
          }).join('')}
          <th class="freq-tot">Total</th>
        </tr>
      </thead>
      <tbody>
        ${visiveis.map(l => `
        <tr>
          <td class="freq-fix" ${l.gpId ? `style="cursor:pointer" onclick="nav('pdetail',{pid:'${l.gpId}'})"` : ''}>
            <span class="freq-nm">${esc(l.nome)}</span>
            ${l.gpId ? '' : '<span class="muted" title="Não vinculado ao cadastro de jogadores" style="font-size:10px"> · s/ cadastro</span>'}
          </td>
          ${tours.map((t, i) => {
            const pr = l.presencas.get(i);
            if (!pr) return `<td class="freq-td"><span class="freq-cel freq-vazio" title="${esc(t.name)} — ausente"></span></td>`;
            const tip = `${t.name} — ${pr.pos}º de ${pr.total} · ${pr.w}V ${pr.l}D ${pr.t}E${pr.drop ? ' · drop' : ''}`;
            return `<td class="freq-td"><span class="freq-cel" style="${corCelula(pr)}" title="${esc(tip)}">${pr.pos === 1 ? '<i class="freq-camp"></i>' : ''}</span></td>`;
          }).join('')}
          <td class="freq-tot">
            <div class="fx gap6" style="align-items:center;justify-content:flex-end">
              <span class="mono" style="font-weight:600">${l.qtd}</span>
              <span class="muted small" style="width:34px;text-align:right">${Math.round(l.pct * 100)}%</span>
            </div>
          </td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>
  ${linhas.length > FREQ_LIMITE_LINHAS ? `
  <div style="padding:10px 18px;border-top:1px solid var(--border)" class="tc">
    <button class="btn btn-sm" onclick="setFreq('todos',${!f.todos})">
      ${f.todos ? 'Mostrar só os ' + FREQ_LIMITE_LINHAS + ' mais presentes' : `Mostrar todos (${linhas.length})`}
    </button>
  </div>` : ''}
</div>`;

  // ── Sumidos e novatos ──
  const sumidos = linhas
    .filter(l => l.qtd >= 3 && n - 1 - l.ultima >= 3)
    .sort((a, b) => b.qtd - a.qtd)
    .slice(0, 8);
  const novatos = linhas
    .filter(l => l.primeira >= n - 2)
    .sort((a, b) => a.primeira - b.primeira || b.qtd - a.qtd)
    .slice(0, 8);

  const linhaLista = (l, extra) => `
    <div class="fx gap8" style="padding:7px 0;border-bottom:1px solid var(--border);align-items:center;${l.gpId ? 'cursor:pointer' : ''}"
      ${l.gpId ? `onclick="nav('pdetail',{pid:'${l.gpId}'})"` : ''}>
      <div class="av" style="width:28px;height:28px;font-size:11px">${esc(l.nome.trim().charAt(0).toUpperCase())}</div>
      <span style="flex:1;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(l.nome)}</span>
      <span class="muted small">${extra}</span>
    </div>`;

  const listas = `
<div class="g2 gap12 mb16">
  <div class="card">
    <h3 class="mb4"><i class="ti ti-user-question"></i> Andam sumidos</h3>
    <div class="muted small mb10">Vieram 3+ vezes, mas faltaram aos últimos 3 torneios.</div>
    ${sumidos.length
      ? sumidos.map(l => linhaLista(l, `${l.qtd} presenças · última em ${freqDataCurta(tours[l.ultima].date)}`)).join('')
      : '<div class="muted small">Ninguém sumido por enquanto.</div>'}
  </div>
  <div class="card">
    <h3 class="mb4"><i class="ti ti-user-plus"></i> Chegaram agora</h3>
    <div class="muted small mb10">Primeira presença nos 2 torneios mais recentes.</div>
    ${novatos.length
      ? novatos.map(l => linhaLista(l, `estreou em ${freqDataCurta(tours[l.primeira].date)}`)).join('')
      : '<div class="muted small">Nenhum estreante recente.</div>'}
  </div>
</div>`;

  // No celular a tabela rola de lado: abre já mostrando os torneios mais recentes
  setTimeout(() => { const sc = document.querySelector('.freq-scroll'); if (sc) sc.scrollLeft = sc.scrollWidth; }, 0);

  return cabecalho + filtros + kpis + podio + mapa + listas;
}

// Card resumido para o dashboard
function renderFreqHomeCard() {
  const { tours, linhas } = calcFrequencia({ venueId: '', periodo: '6' });
  const top = linhas.slice(0, 5);
  return `
<div class="card">
  <div class="fx sb2 mb10">
    <h3><i class="ti ti-flame" style="color:var(--accent)"></i> Mais presentes</h3>
    <button class="btn btn-xs" onclick="nav('freq')">Ver mapa</button>
  </div>
  ${!top.length ? '<div class="muted small tc">Nenhum torneio nos últimos 6 meses</div>' :
    top.map((l, i) => `
    <div class="fx gap8" style="padding:5px 0;border-bottom:1px solid var(--border);align-items:center;${l.gpId ? 'cursor:pointer' : ''}"
      ${l.gpId ? `onclick="nav('pdetail',{pid:'${l.gpId}'})"` : ''}>
      <span class="mono muted" style="font-size:12px;width:20px">${i + 1}º</span>
      <span style="flex:1;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(l.nome)}</span>
      <div style="width:44px;height:4px;background:var(--surface-2);border-radius:2px;overflow:hidden">
        <div style="width:${Math.round(l.pct * 100)}%;height:100%;background:var(--accent)"></div>
      </div>
      <span class="mono muted" style="font-size:11px;width:38px;text-align:right">${l.qtd}/${tours.length}</span>
    </div>`).join('')}
  <div class="muted mt8" style="font-size:11px">Últimos 6 meses</div>
</div>`;
}
