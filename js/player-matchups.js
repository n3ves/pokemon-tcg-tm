'use strict';
// ─── Matchups do jogador ─────────────────────────────────────
// No perfil: com qual deck ele jogou × contra qual deck adversário, quanto ganhou.
// % = pontos (3V + E) ÷ (3 × partidas), o mesmo critério da aba Matchups.

const PMU_SEM_DECK = 'Sem deck registrado';

function pmuFiltro() {
  G._pmu = G._pmu || {};
  if (G._pmu.pid !== G.pid) G._pmu = { pid: G.pid, meu: '', aberto: '' };
  return G._pmu;
}
function setPmu(campo, valor) { pmuFiltro()[campo] = valor; render(); }

function calcPlayerMatchups(gp) {
  const partidas = [];   // { data, torneio, meu, adv, advNome, res: 'w'|'l'|'t' }
  G.tours.forEach(t => {
    const tp = t.players.find(x => tpMatchesGP(x, gp));
    if (!tp) return;
    (t.rounds || []).forEach(r => r.pairings.forEach(p => {
      if (p.isBye || p.p2 === 'BYE' || p.result == null) return;
      const souP1 = p.p1 === tp.id, souP2 = p.p2 === tp.id;
      if (!souP1 && !souP2) return;
      const adv = t.players.find(x => x.id === (souP1 ? p.p2 : p.p1));
      let res;
      if (p.result === R.TIE) res = 't';
      else if (p.result === R.DL) res = 'l';
      else res = (p.result === R.P1) === souP1 ? 'w' : 'l';
      partidas.push({
        data: t.date || '', torneio: t.name, rodada: r.number,
        meu: tp.deckArchetype || PMU_SEM_DECK,
        adv: adv?.deckArchetype || PMU_SEM_DECK,
        advNome: adv?.name || '?', res,
      });
    }));
  });
  partidas.sort((a, b) => (a.data < b.data ? 1 : -1));
  return partidas;
}

function _pmuAgrupa(lista, chave) {
  const m = {};
  lista.forEach(p => {
    const k = p[chave];
    m[k] = m[k] || { w: 0, l: 0, t: 0, partidas: [] };
    m[k][p.res]++; m[k].partidas.push(p);
  });
  return Object.entries(m).map(([nome, r]) => ({ nome, ...r, n: r.w + r.l + r.t, pct: muPct(r) }));
}

function renderPlayerMatchups(gp) {
  const f = pmuFiltro();
  const todas = calcPlayerMatchups(gp);
  const comDeck = todas.filter(p => p.adv !== PMU_SEM_DECK);
  if (!comDeck.length) return '';

  const meusDecks = _pmuAgrupa(todas, 'meu').sort((a, b) => b.n - a.n);
  if (f.meu && !meusDecks.some(d => d.nome === f.meu)) f.meu = '';
  const base = f.meu ? todas.filter(p => p.meu === f.meu) : todas;
  const advs = _pmuAgrupa(base, 'adv').sort((a, b) => b.n - a.n || b.pct - a.pct);
  const comparaveis = advs.filter(a => a.nome !== PMU_SEM_DECK && a.n >= 2);
  const melhor = [...comparaveis].sort((a, b) => muScore(b) - muScore(a))[0];
  const pior = [...comparaveis].sort((a, b) => muScore(a) - muScore(b))[0];
  const maisVisto = advs.find(a => a.nome !== PMU_SEM_DECK);
  const totalBase = base.reduce((s, p) => (s[p.res]++, s), { w: 0, l: 0, t: 0 });

  const deckCel = (nome, size = 22) => `<span class="fx gap8" style="align-items:center;min-width:0">
    ${nome === PMU_SEM_DECK ? '' : deckIconsHtml(nome, { size })}
    <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis${nome === PMU_SEM_DECK ? ';color:var(--text-muted);font-style:italic' : ''}">${esc(nome)}</span></span>`;

  const destaque = (titulo, d, kpi) => `
    <div class="sc mu-dest" style="--kpi:${kpi}">
      <div class="sl" style="margin:0 0 6px">${titulo}</div>
      ${d ? `<div class="mu-dest-nome">${deckCel(d.nome, 24)}</div>
        <div class="mu-dest-num">${muTxtPct(d.pct)}</div>
        <div class="muted small">${d.w}V ${d.l}D ${d.t}E em ${d.n} partida${d.n > 1 ? 's' : ''}</div>`
        : `<div class="muted small mt8">Precisa de 2+ partidas contra o mesmo deck</div>`}
    </div>`;

  const seletor = meusDecks.length > 1 || meusDecks[0]?.nome !== PMU_SEM_DECK ? `
  <div class="fx gap6" style="flex-wrap:wrap;align-items:center">
    <span class="muted small">Jogando com:</span>
    <div class="chip ${!f.meu ? 'on' : ''}" style="padding:4px 10px;font-size:12px" onclick="setPmu('meu','')">Todos os decks</div>
    ${meusDecks.map(d => `<div class="chip ${f.meu === d.nome ? 'on' : ''}" style="padding:4px 10px;font-size:12px;display:inline-flex;gap:6px;align-items:center" onclick="setPmu('meu',${esc(JSON.stringify(d.nome))})">
      ${d.nome === PMU_SEM_DECK ? '' : deckIconsHtml(d.nome, { size: 18 })}${esc(d.nome)} <span style="opacity:.7">${d.n}</span></div>`).join('')}
  </div>` : '';

  const linhas = advs.map(a => {
    const aberto = f.aberto === a.nome;
    return `
    <tr class="pmu-row" onclick="setPmu('aberto',${esc(JSON.stringify(aberto ? '' : a.nome))})" style="cursor:pointer">
      <td>${deckCel(a.nome)}</td>
      <td class="mono" style="text-align:center">${a.n}</td>
      <td class="mono" style="text-align:center">${a.w}-${a.l}-${a.t}</td>
      <td style="width:38%">
        <div class="fx gap8" style="align-items:center">
          <div class="pmu-barra"><div style="width:${Math.round(a.pct * 100)}%;background:${a.pct >= 0.5 ? 'var(--c-ok)' : 'var(--c-err)'}"></div><span class="pmu-meio"></span></div>
          <span class="mono" style="font-weight:600;width:54px;text-align:right;${a.n < 2 ? 'color:var(--text-muted)' : ''}">${muTxtPct(a.pct)}</span>
        </div>
      </td>
      <td class="muted" style="width:20px"><i class="ti ti-chevron-${aberto ? 'up' : 'down'}"></i></td>
    </tr>
    ${aberto ? `<tr><td colspan="5" style="background:var(--surface-2);padding:8px 14px">
      ${a.partidas.map(p => `<div class="fx gap8 small" style="padding:4px 0;align-items:center">
        <span class="badge ${p.res === 'w' ? 'bs' : p.res === 'l' ? 'bd' : 'bw'}" style="width:22px;justify-content:center">${p.res === 'w' ? 'V' : p.res === 'l' ? 'D' : 'E'}</span>
        <span class="mono muted" style="width:76px">${p.data ? p.data.split('-').reverse().join('/') : ''}</span>
        <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">vs <b>${esc(p.advNome)}</b> · ${esc(p.torneio)} · R${p.rodada}</span>
        ${!f.meu ? `<span class="muted" style="white-space:nowrap">com ${esc(p.meu)}</span>` : ''}
      </div>`).join('')}
    </td></tr>` : ''}`;
  }).join('');

  return `
<div class="mb16">
  <div class="fx sb2 mb12" style="flex-wrap:wrap;gap:10px;align-items:center">
    <div>
      <h2>Matchups</h2>
      <div class="muted small mt4">Contra quais decks ${esc(gp.name.split(' ')[0])} ganha e perde · ${totalBase.w}V ${totalBase.l}D ${totalBase.t}E${f.meu ? ' com ' + esc(f.meu) : ''}</div>
    </div>
    ${seletor}
  </div>
  <div class="sgrid mb12" style="grid-template-columns:repeat(3,1fr)">
    ${destaque('Melhor matchup', melhor, 'var(--c-ok)')}
    ${destaque('Pior matchup', pior, 'var(--c-err)')}
    ${destaque('Deck que mais enfrentou', maisVisto, 'var(--accent)')}
  </div>
  <div class="card p0" style="overflow-x:auto">
    <table style="width:100%">
      <thead><tr><th>Deck adversário</th><th style="text-align:center">Partidas</th><th style="text-align:center">V-D-E</th><th>Aproveitamento</th><th></th></tr></thead>
      <tbody>${linhas}</tbody>
    </table>
  </div>
  <div class="muted small mt4">Clique num deck para ver as partidas. Com 1 partida só, o número é só referência.</div>
</div>`;
}
