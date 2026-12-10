'use strict';
// ─── Perfil do jogador: conquistas (selos) e números rápidos ─────────────

// Histórico do jogador, em ordem cronológica: um item por torneio + a sequência de partidas
function _pxHistorico(gp) {
  const tours = G.tours
    .filter(t => (t.rounds || []).length && t.players.some(x => tpMatchesGP(x, gp)))
    .sort((a, b) => ((a.date || a.createdAt || '') > (b.date || b.createdAt || '') ? 1 : -1));
  const torneios = [], partidas = [];
  tours.forEach(t => {
    const tp = t.players.find(x => tpMatchesGP(x, gp));
    const ordem = typeof ordemFinal === 'function' ? ordemFinal(t) : getStandings(t.players, t.rounds).map(s => t.players.find(p => p.id === s.id));
    const pos = tp.limitlessPlace || (ordem.findIndex(p => p && p.id === tp.id) + 1) || null;
    const total = t.players.filter(p => !p.dq).length;
    let w = 0, l = 0, tt = 0;
    const reg = res => { partidas.push({ res, data: t.date || '' }); if (res === 'w') w++; else if (res === 'l') l++; else tt++; };
    [...t.rounds].sort((a, b) => a.number - b.number).forEach(r => r.pairings.forEach(p => {
      if (p.result == null) return;
      if (p.p2 === 'BYE' || p.isBye) { if (p.p1 === tp.id) reg('w'); return; }
      const s1 = p.p1 === tp.id, s2 = p.p2 === tp.id;
      if (!s1 && !s2) return;
      if (p.result === R.TIE) reg('t');
      else if (p.result === R.DL) reg('l');
      else reg((p.result === R.P1) === s1 ? 'w' : 'l');
    }));
    (t.topBracket || []).forEach(rd => rd.matches.forEach(m => {
      if (!m.winner || (m.p1 !== tp.id && m.p2 !== tp.id)) return;
      reg((m.winner === 'p1') === (m.p1 === tp.id) ? 'w' : 'l');
    }));
    torneios.push({ t, tp, pos, total, w, l, tt, deck: tp.deckArchetype || null, data: t.date || '', venueId: t.venueId });
  });
  return { torneios, partidas };
}

function _pxData(d) { return d ? d.split('-').reverse().join('/') : ''; }

// ── Conquistas ──
function calcConquistas(gp) {
  const { torneios, partidas } = _pxHistorico(gp);
  const n = torneios.length;
  const titulos = torneios.filter(x => x.pos === 1);
  const top4 = torneios.filter(x => x.pos && x.pos <= 4 && x.total >= 4);
  const invictos = torneios.filter(x => x.l === 0 && x.w + x.tt >= 3);
  const perfeitos = torneios.filter(x => x.l === 0 && x.tt === 0 && x.w >= 3);

  // sequência de vitórias (em partidas, atravessando torneios): quando bateu 5 e 10 pela 1ª vez
  let seq = 0, quando5 = null, quando10 = null;
  partidas.forEach(p => { seq = p.res === 'w' ? seq + 1 : 0; if (seq >= 5 && !quando5) quando5 = p.data; if (seq >= 10 && !quando10) quando10 = p.data; });
  const melhorSeq = partidas.reduce((a, p) => { a.c = p.res === 'w' ? a.c + 1 : 0; a.m = Math.max(a.m, a.c); return a; }, { c: 0, m: 0 }).m;

  // campanha positiva (mais V que D) com decks diferentes
  const decksPositivos = [];
  torneios.forEach(x => { if (x.deck && x.w > x.l && !decksPositivos.some(d => d.deck === x.deck)) decksPositivos.push({ deck: x.deck, data: x.data }); });
  // mesmo deck em vários torneios
  const porDeck = {};
  torneios.forEach(x => { if (x.deck) (porDeck[x.deck] = porDeck[x.deck] || []).push(x); });
  const deckFiel = Object.entries(porDeck).sort((a, b) => b[1].length - a[1].length)[0];
  // presença na loja nos últimos 3 meses (local mais frequente)
  const lim = new Date(); lim.setMonth(lim.getMonth() - 3); const limS = lim.toISOString().slice(0, 10);
  const contLocal = {}; torneios.forEach(x => { if (x.venueId) contLocal[x.venueId] = (contLocal[x.venueId] || 0) + 1; });
  const localFav = Object.entries(contLocal).sort((a, b) => b[1] - a[1])[0]?.[0];
  const daLoja = G.tours.filter(t => (t.rounds || []).length && (!localFav || t.venueId === localFav) && (t.date || '') >= limS);
  const foiNaLoja = torneios.filter(x => (!localFav || x.venueId === localFav) && x.data >= limS).length;
  const pctPresenca = daLoja.length ? foiNaLoja / daLoja.length : 0;

  const marco = (alvo) => ({ ok: n >= alvo, prog: Math.min(n, alvo), alvo, data: n >= alvo ? torneios[alvo - 1].data : null });
  const S = (id, icone, nome, desc, ok, data, prog, alvo, cor) => ({ id, icone, nome, desc, ok, data, prog, alvo, cor });

  return [
    S('estreia', 'ti-door-enter', 'Estreia', 'Jogou o primeiro torneio', n >= 1, torneios[0]?.data, Math.min(n, 1), 1, 'var(--c-info)'),
    ...[10, 25, 50, 100].map(a => { const m = marco(a); return S('t' + a, 'ti-calendar-check', `${a} torneios`, `Participou de ${a} torneios`, m.ok, m.data, m.prog, a, 'var(--c-info)'); }),
    S('top4', 'ti-podium', 'Top 4', 'Terminou um torneio no top 4', top4.length > 0, top4[0]?.data, Math.min(top4.length, 1), 1, 'var(--c-warn)'),
    S('titulo', 'ti-trophy', 'Campeão', 'Venceu um torneio', titulos.length >= 1, titulos[0]?.data, Math.min(titulos.length, 1), 1, 'var(--accent)'),
    S('bi', 'ti-trophy', 'Bicampeão', 'Venceu 2 torneios', titulos.length >= 2, titulos[1]?.data, Math.min(titulos.length, 2), 2, 'var(--accent)'),
    S('penta', 'ti-crown', 'Pentacampeão', 'Venceu 5 torneios', titulos.length >= 5, titulos[4]?.data, Math.min(titulos.length, 5), 5, 'var(--accent)'),
    S('invicto', 'ti-shield-check', 'Invicto', 'Terminou um torneio sem derrota (3+ partidas)', invictos.length > 0, invictos[0]?.data, Math.min(invictos.length, 1), 1, 'var(--c-ok)'),
    S('perfeito', 'ti-star', 'Campanha perfeita', 'Ganhou todas as partidas de um torneio (3+)', perfeitos.length > 0, perfeitos[0]?.data, Math.min(perfeitos.length, 1), 1, 'var(--c-ok)'),
    S('seq5', 'ti-flame', 'Embalado', '5 vitórias seguidas', !!quando5, quando5, Math.min(melhorSeq, 5), 5, 'var(--c-err)'),
    S('seq10', 'ti-flame', 'Imparável', '10 vitórias seguidas', !!quando10, quando10, Math.min(melhorSeq, 10), 10, 'var(--c-err)'),
    S('versatil', 'ti-cards', 'Versátil', 'Campanha positiva com 3 decks diferentes', decksPositivos.length >= 3, decksPositivos[2]?.data, Math.min(decksPositivos.length, 3), 3, 'var(--c-sec)'),
    S('fiel-deck', 'ti-heart', 'Fiel ao deck', `10 torneios com o mesmo deck${deckFiel ? ' (' + deckFiel[0] + ')' : ''}`, (deckFiel?.[1].length || 0) >= 10, deckFiel?.[1][9]?.data, Math.min(deckFiel?.[1].length || 0, 10), 10, 'var(--c-sec)'),
    S('fiel-loja', 'ti-building-store', 'Cliente fiel', 'Presença em 75%+ dos torneios da loja nos últimos 3 meses (mín. 4)',
      daLoja.length >= 4 && pctPresenca >= 0.75, null, Math.round(pctPresenca * 100), 75, 'var(--c-warn)'),
  ];
}

function renderPlayerConquistas(gp) {
  const selos = calcConquistas(gp);
  if (!selos[0].ok) return '';
  const ganhos = selos.filter(s => s.ok), faltam = selos.filter(s => !s.ok);
  const aberto = G._pxSelosTodos;
  const selo = s => `
    <div class="px-selo ${s.ok ? 'ok' : ''}" style="--sc:${s.cor}" title="${esc(s.desc)}${s.ok && s.data ? ' · ' + _pxData(s.data) : ''}">
      <div class="px-ic"><i class="ti ${s.icone}"></i></div>
      <div style="min-width:0">
        <div class="px-nome">${esc(s.nome)}</div>
        <div class="px-sub">${s.ok ? (s.data ? 'desde ' + _pxData(s.data) : 'conquistado') : (s.id === 'fiel-loja' ? `${s.prog}% de presença` : `${s.prog}/${s.alvo}`)}</div>
        ${!s.ok ? `<div class="px-prog"><div style="width:${Math.round(s.prog / s.alvo * 100)}%"></div></div>` : ''}
      </div>
    </div>`;
  return `
<div class="mb16">
  <div class="fx sb2 mb12" style="align-items:center;flex-wrap:wrap;gap:8px">
    <div><h2>Conquistas</h2><div class="muted small mt4">${ganhos.length} de ${selos.length} selos</div></div>
    <button class="btn btn-sm" onclick="G._pxSelosTodos=!G._pxSelosTodos;render()">${aberto ? 'Só as conquistadas' : `Ver as que faltam (${faltam.length})`}</button>
  </div>
  <div class="px-grid">${ganhos.map(selo).join('')}${aberto ? faltam.map(selo).join('') : ''}</div>
</div>`;
}

// ── Números rápidos ──
function renderPlayerNumeros(gp) {
  const { torneios, partidas } = _pxHistorico(gp);
  if (!torneios.length || !partidas.length) return '';
  const W = partidas.filter(p => p.res === 'w').length, T = partidas.filter(p => p.res === 't').length;
  const comPos = torneios.filter(x => x.pos);
  const top4 = comPos.filter(x => x.pos <= 4).length;

  // sequências
  let melhorV = 0, piorD = 0, cV = 0, cD = 0;
  partidas.forEach(p => {
    cV = p.res === 'w' ? cV + 1 : 0; cD = p.res === 'l' ? cD + 1 : 0;
    melhorV = Math.max(melhorV, cV); piorD = Math.max(piorD, cD);
  });
  let atual = 0, tipoAtual = partidas[partidas.length - 1].res;
  for (let i = partidas.length - 1; i >= 0 && partidas[i].res === tipoAtual; i--) atual++;
  const nomeAtual = { w: ['vitória', 'vitórias'], l: ['derrota', 'derrotas'], t: ['empate', 'empates'] }[tipoAtual];

  // colocação média: últimos 5 × geral (em % do torneio, para comparar torneios de tamanhos diferentes)
  const media = arr => arr.length ? arr.reduce((s, x) => s + x.pos, 0) / arr.length : null;
  const pctMedia = arr => arr.length ? arr.reduce((s, x) => s + (x.pos - 1) / Math.max(x.total - 1, 1), 0) / arr.length : null;
  const ult5 = comPos.slice(-5);
  const mGeral = media(comPos), mUlt = media(ult5);
  const pGeral = pctMedia(comPos), pUlt = pctMedia(ult5);
  const fase = comPos.length >= 6 && pUlt !== null ? (pUlt < pGeral - 0.08 ? 'boa' : pUlt > pGeral + 0.08 ? 'ruim' : 'normal') : null;
  const fmt = v => v === null ? '—' : (Math.round(v * 10) / 10).toString().replace('.', ',') + 'º';

  const tile = (valor, rot, sub, kpi) => `
    <div class="sc" style="--kpi:${kpi}">
      <div class="sv" style="font-size:24px">${valor}</div>
      <div class="sl">${rot}</div>
      ${sub ? `<div class="muted" style="font-size:11px;margin-top:4px">${sub}</div>` : ''}
    </div>`;

  return `
<div class="mb16">
  <h2 class="mb12">Números</h2>
  <div class="px-num">
    ${tile(`${Math.round(top4 / Math.max(comPos.length, 1) * 100)}%`, 'No top 4', `${top4} de ${comPos.length} torneios`, 'var(--c-warn)')}
    ${tile(`${Math.round(T / partidas.length * 100)}%`, 'Taxa de empate', `${T} de ${partidas.length} partidas`, 'var(--c-neutral)')}
    ${tile(melhorV, 'Melhor sequência', 'vitórias seguidas', 'var(--c-ok)')}
    ${tile(piorD, 'Pior sequência', 'derrotas seguidas', 'var(--c-err)')}
    ${tile(atual, 'Sequência atual', atual === 1 ? nomeAtual[0] : nomeAtual[1], tipoAtual === 'w' ? 'var(--c-ok)' : tipoAtual === 'l' ? 'var(--c-err)' : 'var(--c-neutral)')}
    ${tile(fmt(mUlt), 'Colocação média · últimos 5',
      `geral: ${fmt(mGeral)}${fase === 'boa' ? ' · <b style="color:var(--c-ok-tx)">▲ em boa fase</b>' : fase === 'ruim' ? ' · <b style="color:var(--c-err-tx)">▼ abaixo da média</b>' : ''}`,
      fase === 'boa' ? 'var(--c-ok)' : fase === 'ruim' ? 'var(--c-err)' : 'var(--accent)')}
  </div>
</div>`;
}
