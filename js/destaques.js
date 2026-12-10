// ═══ Destaque do mês (Home): campeões, mais vitórias, quem mais subiu no ELO e deck que mais venceu ═══
const LOJA_URL = 'https://www.zardpoint.com.br/';

function _dsJogador(gid) { return G.players.find(p => p.playerId === gid || p.id === gid); }
function _dsData(t) { return (t.date || t.createdAt || '').slice(0, 10); }

function calcDestaques() {
  const fin = G.tours.filter(t => t.status === 'finished' && t.rounds?.length);
  if (!fin.length) return null;
  // mês atual; se não teve torneio ainda, o mês do último torneio
  const hoje = new Date().toLocaleDateString('sv-SE');
  let mes = hoje.slice(0, 7);
  if (!fin.some(t => _dsData(t).startsWith(mes))) mes = fin.map(_dsData).sort().pop().slice(0, 7);
  const tours = fin.filter(t => _dsData(t).startsWith(mes));
  if (!tours.length) return null;

  const vit = {}, decks = {}, titulos = {};
  tours.forEach(t => {
    const porId = Object.fromEntries(t.players.map(p => [p.id, p]));
    t.rounds.forEach(r => r.pairings.forEach(m => {
      if (m.isBye) return;
      const w = m.result === R.P1 ? porId[m.p1] : m.result === R.P2 ? porId[m.p2] : null;
      if (!w) return;
      if (w.gid) vit[w.gid] = (vit[w.gid] || 0) + 1;
      if (w.deckArchetype) decks[w.deckArchetype] = (decks[w.deckArchetype] || 0) + 1;
    }));
    const campeao = ordemFinal(t)[0];
    if (campeao) titulos[campeao.gid || campeao.name] = [...(titulos[campeao.gid || campeao.name] || []), { t, p: campeao }];
  });

  // ELO: antes do mês × agora
  const antes = calcElo({ ate: `${mes}-00` }), depois = calcElo({ ate: `${mes}-31` });
  const subida = Object.keys(depois).filter(id => tours.some(t => t.players.some(p => p.gid === id)))
    .map(id => ({ id, d: depois[id].rating - (antes[id]?.rating ?? 1500) }))
    .sort((a, b) => b.d - a.d)[0];

  const top = obj => Object.entries(obj).sort((a, b) => b[1] - a[1])[0];
  const mv = top(vit), dk = top(decks);
  const nomeMes = new Date(mes + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return {
    mes, nomeMes, nTours: tours.length,
    campeoes: Object.values(titulos).map(l => ({ gp: _dsJogador(l[0].p.gid), nome: l[0].p.name, n: l.length, tours: l.map(x => x.t) }))
      .sort((a, b) => b.n - a.n),
    maisVit: mv && { gp: _dsJogador(mv[0]), n: mv[1] },
    subiu: subida && subida.d > 0 && { gp: _dsJogador(subida.id), d: Math.round(subida.d) },
    deck: dk && { nome: dk[0], n: dk[1] },
  };
}

function renderHomeDestaques() {
  const d = calcDestaques();
  if (!d) return '';
  const link = gp => gp ? `onclick="nav('pdetail',{pid:'${gp.id}'})" style="cursor:pointer"` : '';
  const item = (icone, rotulo, valor, sub, gp) => `
    <div class="ds-item" ${link(gp)}>
      <div class="ds-ic">${icone}</div>
      <div style="min-width:0;flex:1"><div class="ds-rot">${rotulo}</div><div class="ds-val">${valor}</div></div>
      <div class="ds-sub">${sub}</div>
    </div>`;
  const camp = d.campeoes.slice(0, 3);
  return `
<div class="card ds-card">
  <div class="fx sb2 mb10" style="align-items:baseline">
    <h3>⭐ Destaques de ${esc(d.nomeMes.split(' ')[0])}</h3>
    <span class="muted small">${d.nTours} torneio${d.nTours > 1 ? 's' : ''}</span>
  </div>
  ${camp.length ? item('🏆', camp.length > 1 ? 'Campeões' : 'Campeão',
      camp.map(c => esc(c.gp?.name || c.nome) + (c.n > 1 ? ` <span class="muted">×${c.n}</span>` : '')).join(', '),
      camp.length === 1 ? esc(camp[0].tours[0].name) : '', camp.length === 1 ? camp[0].gp : null) : ''}
  ${d.maisVit?.gp ? item('⚔️', 'Mais vitórias', esc(d.maisVit.gp.name), `${d.maisVit.n} vitória${d.maisVit.n > 1 ? 's' : ''}`, d.maisVit.gp) : ''}
  ${d.subiu?.gp ? item('📈', 'Mais subiu no ELO', esc(d.subiu.gp.name), `<span class="rk-mv sobe">+${d.subiu.d}</span>`, d.subiu.gp) : ''}
  ${d.deck ? item(typeof deckIconsHtml === 'function' && deckIconsHtml(d.deck.nome, { size: 22 }) || '🃏', 'Deck que mais venceu', esc(d.deck.nome), `${d.deck.n} vitória${d.deck.n > 1 ? 's' : ''}`) : ''}
</div>`;
}
