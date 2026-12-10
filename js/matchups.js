'use strict';
// ─── Matchups ────────────────────────────────────────────────
// Tabela deck × deck: cada célula é o desempenho do deck da LINHA contra o da COLUNA.
// Aproveitamento = pontos conquistados / pontos possíveis = (3V + E) / (3 × partidas),
// o mesmo critério do Limitless.

const MU_TOPS = [{ id: 8, label: 'Top 8' }, { id: 12, label: 'Top 12' }, { id: 0, label: 'Todos' }];
const MU_MINS = [1, 3, 5];

function muFiltro() {
  G._mu = G._mu || { venueId: '', periodo: 'all', top: 12, min: 3 };
  return G._mu;
}
function setMu(campo, valor) { muFiltro()[campo] = valor; render(); }

function muPct(r) { const n = r.w + r.l + r.t; return n ? (3 * r.w + r.t) / (3 * n) : null; }
// Para ranquear: puxa amostras pequenas para 50% (como se cada deck tivesse +4 partidas empatadas em 50%).
// Assim 3-0 não passa na frente de 30-10.
function muScore(r) { const n = r.w + r.l + r.t, k = 4; return (3 * r.w + r.t + 1.5 * k) / (3 * (n + k)); }
function muTxtPct(p) { return p === null ? '—' : (Math.round(p * 1000) / 10).toString().replace('.', ',') + '%'; }

function calcMatchups({ venueId, periodo }) {
  let limite = null;
  if (periodo !== 'all') {
    const d = new Date(); d.setMonth(d.getMonth() - Number(periodo));
    limite = d.toISOString().slice(0, 10);
  }
  const tours = G.tours
    .filter(t => t.rounds?.length)
    .filter(t => !venueId || t.venueId === venueId)
    .filter(t => !limite || (t.date || '') >= limite);

  const decks = {};      // nome → { usos, jogadores:Set, torneios:Set, w,l,t (todas as partidas) }
  const mu = {};         // "A" → { "B" → {w,l,t} }   (do ponto de vista de A)
  const reg = (a, b, res) => {
    mu[a] = mu[a] || {}; mu[a][b] = mu[a][b] || { w: 0, l: 0, t: 0 };
    mu[a][b][res]++;
  };
  let partidasComDeck = 0;

  tours.forEach(t => {
    const deckDe = {};
    t.players.forEach(tp => {
      if (!tp.deckArchetype) return;
      deckDe[tp.id] = tp.deckArchetype;
      const d = decks[tp.deckArchetype] = decks[tp.deckArchetype] || { usos: 0, jogadores: new Set(), torneios: new Set(), w: 0, l: 0, t: 0, byes: 0, top: 0 };
      d.usos++; d.jogadores.add(tp.gid || tp.id); d.torneios.add(t.id);
    });
    // quem ficou em 1º com cada deck
    const st = getStandings(t.players, t.rounds);
    const campeao = st[0] && t.players.find(p => p.id === st[0].id);
    if (campeao?.deckArchetype && t.status === 'finished') decks[campeao.deckArchetype].top++;

    t.rounds.forEach(r => r.pairings.forEach(p => {
      if (p.isBye || p.p2 === 'BYE') { const d = deckDe[p.p1]; if (d) decks[d].byes++; return; }
      if (p.result == null) return;
      const a = deckDe[p.p1], b = deckDe[p.p2];
      const resA = p.result === R.P1 ? 'w' : p.result === R.P2 ? 'l' : p.result === R.TIE ? 't' : 'l'; // DL = derrota p/ os dois
      const resB = p.result === R.P1 ? 'l' : p.result === R.P2 ? 'w' : p.result === R.TIE ? 't' : 'l';
      if (a) decks[a][resA]++;
      if (b) decks[b][resB]++;
      if (a && b) { reg(a, b, resA); reg(b, a, resB); partidasComDeck++; }
    }));
  });

  const lista = Object.entries(decks).map(([nome, d]) => {
    const pts = 3 * (d.w + d.byes) + d.t;   // pontos de torneio: BYE vale vitória, como na Visão geral
    return {
      nome, usos: d.usos, jogadores: d.jogadores.size, torneios: d.torneios.size, titulos: d.top,
      w: d.w, l: d.l, t: d.t, byes: d.byes, n: d.w + d.l + d.t, pts, pct: muPct(d),
    };
  }).sort((a, b) => b.usos - a.usos || b.n - a.n);

  const totalUsos = lista.reduce((s, d) => s + d.usos, 0);
  return { tours, lista, mu, totalUsos, partidasComDeck };
}

// Cor da célula: vermelho (perde) → neutro → verde-água (ganha). Pouca amostra = mais apagado.
function muCor(p, n, min) {
  if (p === null) return 'background:var(--surface)';
  const dist = Math.min(Math.abs(p - 0.5) / 0.35, 1);             // 0 em 50%, 1 a partir de ±35 pts
  const forca = Math.round(dist * (n >= min ? 55 : 18));
  const cor = p >= 0.5 ? 'var(--c-ok)' : 'var(--c-err)';
  return `background:color-mix(in srgb,${cor} ${forca}%,var(--surface))`;
}

function renderMatchups() {
  const f = muFiltro();
  const { tours, lista, mu, totalUsos, partidasComDeck } = calcMatchups(f);

  const filtros = `
<div class="fx gap8 mb16" style="flex-wrap:wrap;align-items:center">
  <select style="width:auto;min-width:190px" onchange="setMu('venueId',this.value)">
    <option value="">Todos os locais</option>
    ${G.venues.filter(v => v.active !== false).map(v => `<option value="${v.id}" ${f.venueId === v.id ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}
  </select>
  <div class="fx gap6" style="flex-wrap:wrap">
    ${FREQ_PERIODOS.map(p => `<div class="chip ${f.periodo === p.id ? 'on' : ''}" onclick="setMu('periodo','${p.id}')">${p.label}</div>`).join('')}
  </div>
</div>`;

  if (!partidasComDeck) {
    return filtros + `<div class="card empty"><i class="ti ti-swords" style="font-size:28px"></i>
      <div class="mt8">Ainda não há partidas em que os dois jogadores tenham deck registrado nesse filtro.</div>
      <div class="muted small mt4">Torneios importados no formato novo do Limitless já trazem o deck de todo mundo.</div></div>`;
  }

  // ── destaques ──
  const minDestaque = Math.max(f.min, 5);
  const comAmostra = lista.filter(d => d.n >= minDestaque);
  const maisJogado = lista[0];
  const maisPontos = [...lista].sort((a, b) => b.pts - a.pts)[0];
  const melhor = [...comAmostra].sort((a, b) => muScore(b) - muScore(a))[0];
  const pares = [];
  Object.entries(mu).forEach(([a, linha]) => Object.entries(linha).forEach(([b, r]) => {
    const n = r.w + r.l + r.t;
    if (a !== b && n >= minDestaque) pares.push({ a, b, r, n, p: muPct(r) });
  }));
  const melhorPar = pares.sort((x, y) => muScore(y.r) - muScore(x.r) || y.n - x.n)[0];

  const card = (icone, titulo, nome, linha1, linha2, kpi) => `
  <div class="sc mu-dest" style="--kpi:${kpi}">
    <div class="sl" style="margin:0 0 6px"><i class="ti ${icone}"></i> ${titulo}</div>
    <div class="mu-dest-nome" title="${esc(nome || '')}">${esc(nome || '—')}</div>
    <div class="mu-dest-num">${linha1}</div>
    <div class="muted small">${linha2}</div>
  </div>`;

  const destaques = `
<div class="sgrid mb16">
  ${card('ti-users', 'Mais jogado', maisJogado?.nome,
    `${maisJogado?.usos || 0} usos`,
    `${Math.round((maisJogado?.usos || 0) / (totalUsos || 1) * 100)}% do meta · ${maisJogado?.jogadores || 0} jogadores`, 'var(--accent)')}
  ${card('ti-coins', 'Mais pontos', maisPontos?.nome,
    `${maisPontos?.pts || 0} pts`,
    `${maisPontos?.w}V ${maisPontos?.l}D ${maisPontos?.t}E${maisPontos?.byes ? ` + ${maisPontos.byes} BYE` : ''}`, 'var(--c-warn)')}
  ${card('ti-trending-up', 'Melhor desempenho', melhor?.nome,
    melhor ? muTxtPct(melhor.pct) : '—',
    melhor ? `em ${melhor.n} partidas` : `nenhum deck com ${minDestaque}+ partidas`, 'var(--c-ok)')}
  ${card('ti-swords', 'Matchup mais favorável', melhorPar ? `${melhorPar.a} × ${melhorPar.b}` : '',
    melhorPar ? muTxtPct(melhorPar.p) : '—',
    melhorPar ? `${melhorPar.r.w}V ${melhorPar.r.l}D ${melhorPar.r.t}E` : `nenhum par com ${minDestaque}+ partidas`, 'var(--c-info)')}
</div>`;

  // ── matriz ──
  const decks = f.top ? lista.slice(0, f.top) : lista;
  const ctrl = `
<div class="fx gap8" style="flex-wrap:wrap;align-items:center">
  <span class="muted small">Decks:</span>
  ${MU_TOPS.map(o => `<div class="chip ${f.top === o.id ? 'on' : ''}" style="padding:4px 10px;font-size:12px" onclick="setMu('top',${o.id})">${o.label}</div>`).join('')}
  <span class="muted small" style="margin-left:6px">Destacar com</span>
  ${MU_MINS.map(m => `<div class="chip ${f.min === m ? 'on' : ''}" style="padding:4px 10px;font-size:12px" onclick="setMu('min',${m})">${m}+ partidas</div>`).join('')}
</div>`;

  const cel = (a, b) => {
    const r = mu[a]?.[b];
    if (!r) return `<td class="mu-c mu-vazio" title="${esc(a)} × ${esc(b)}: sem partidas">·</td>`;
    const n = r.w + r.l + r.t, p = muPct(r);
    const tip = `${a} × ${b}: ${r.w}V ${r.l}D ${r.t}E em ${n} partida${n > 1 ? 's' : ''} · ${muTxtPct(p)}`;
    if (a === b) return `<td class="mu-c mu-espelho" title="${esc(tip)}"><div class="mu-p">espelho</div><div class="mu-r">${n} jogos</div></td>`;
    return `<td class="mu-c ${n < f.min ? 'mu-pouco' : ''}" style="${muCor(p, n, f.min)}" title="${esc(tip)}">
      <div class="mu-p">${muTxtPct(p)}</div><div class="mu-r">${r.w}-${r.l}-${r.t}</div></td>`;
  };

  const matriz = `
<div class="card mb16" style="padding:0;overflow:hidden">
  <div class="fx sb2" style="padding:14px 18px;border-bottom:1px solid var(--border);flex-wrap:wrap;gap:10px">
    <div>
      <h3><i class="ti ti-grid-4x4"></i> Deck × deck</h3>
      <div class="muted small mt4">Linha = deck que você joga · coluna = adversário · % de pontos (3V + E) ÷ (3 × partidas)</div>
    </div>
    ${ctrl}
  </div>
  <div class="mu-scroll">
    <table class="mu-tab">
      <thead><tr>
        <th class="mu-fix">Deck</th>
        <th class="mu-ov">Geral</th>
        ${decks.map(d => `<th class="mu-h" title="${esc(d.nome)}"><div>${esc(d.nome)}</div>${deckIcons(d.nome).length ? `<span class="mu-hic">${deckIconsHtml(d.nome,{size:20})}</span>` : ''}</th>`).join('')}
      </tr></thead>
      <tbody>
        ${decks.map(d => `
        <tr>
          <td class="mu-fix">
            <div class="fx gap6" style="align-items:center;min-width:0">${deckIconsHtml(d.nome,{size:22})}<div class="mu-nome" title="${esc(d.nome)}">${esc(d.nome)}</div></div>
            <div class="muted" style="font-size:11px">${d.usos} uso${d.usos > 1 ? 's' : ''} · ${Math.round(d.usos / (totalUsos || 1) * 100)}%</div>
          </td>
          <td class="mu-ov" style="${muCor(d.pct, d.n, f.min)}">
            <div class="mu-p">${muTxtPct(d.pct)}</div><div class="mu-r">${d.w}-${d.l}-${d.t}</div>
          </td>
          ${decks.map(o => cel(d.nome, o.nome)).join('')}
        </tr>`).join('')}
      </tbody>
    </table>
  </div>
  <div class="fx gap12 muted small" style="padding:10px 18px;border-top:1px solid var(--border);flex-wrap:wrap;align-items:center">
    <span class="fx gap6" style="align-items:center"><span class="mu-leg" style="${muCor(0.15, 99, 1)}"></span> perde</span>
    <span class="fx gap6" style="align-items:center"><span class="mu-leg" style="background:var(--surface);border:1px solid var(--border)"></span> equilibrado</span>
    <span class="fx gap6" style="align-items:center"><span class="mu-leg" style="${muCor(0.85, 99, 1)}"></span> ganha</span>
    <span>Células apagadas têm menos de ${f.min} partida${f.min > 1 ? 's' : ''}: pouca amostra, olhe com cuidado.</span>
  </div>
</div>`;

  const resumo = `<div class="muted small mb12">${tours.length} torneios · ${partidasComDeck} partidas com os dois decks conhecidos · ${lista.length} decks diferentes</div>`;

  return filtros + resumo + destaques + matriz;
}

// Abas da página Decklists
function renderGlobalDecklists() {
  const aba = G._deckTab || 'geral';
  const abas = `
<div class="tabs mb16" style="margin:0 0 16px;display:inline-flex">
  <div class="tab ${aba === 'geral' ? 'on' : ''}" onclick="G._deckTab='geral';render()"><i class="ti ti-cards"></i> Visão geral</div>
  <div class="tab ${aba === 'evolucao' ? 'on' : ''}" onclick="G._deckTab='evolucao';render()"><i class="ti ti-chart-area-line"></i> Evolução do meta</div>
  <div class="tab ${aba === 'matchups' ? 'on' : ''}" onclick="G._deckTab='matchups';render()"><i class="ti ti-swords"></i> Matchups</div>
  <div class="tab ${aba === 'cartas' ? 'on' : ''}" onclick="G._deckTab='cartas';render()"><i class="ti ti-layout-grid"></i> Core cards</div>
</div>`;
  if (aba === 'matchups') {
    return abas + `<div class="mb16"><h1 class="mb4">Decklists</h1><div class="muted small">Quem ganha de quem no meta da loja.</div></div>` + renderMatchups();
  }
  if (aba === 'evolucao') {
    return abas + `<div class="mb16"><h1 class="mb4">Decklists</h1><div class="muted small">Como o meta da loja vem mudando.</div></div>` + renderEvolucao();
  }
  if (aba === 'cartas') {
    return abas + `<div class="mb16"><h1 class="mb4">Decklists</h1><div class="muted small">O que está nas listas: cartas fixas, techs e o que está subindo.</div></div>` + renderCoreCards();
  }
  return abas + renderDecklistsGeral();
}
