'use strict';
// ─── Meu resumo ──────────────────────────────────────────────
// Qualquer pessoa, sem login: abre um torneio já jogado, clica no próprio nome
// e gera o resumo pessoal (rodada a rodada, decks dos adversários) para postar
// Usa só os dados que vieram do Limitless.

function _mrDataBr(d) { return d ? d.split('-').reverse().join('/') : ''; }

function calcResumoJogador(t, tpId) {
  const tp = t.players.find(p => p.id === tpId);
  if (!tp) return null;
  const nomeDe = id => t.players.find(p => p.id === id)?.name || '?';
  const deckDe = id => t.players.find(p => p.id === id)?.deckArchetype || '';
  const rodadas = [];
  [...(t.rounds || [])].sort((a, b) => a.number - b.number).forEach(r => {
    const p = r.pairings.find(x => x.p1 === tp.id || x.p2 === tp.id);
    if (!p) { if (!tp.dropped) return; rodadas.push({ n: r.number, drop: true }); return; }
    if (p.isBye || p.p2 === 'BYE') { rodadas.push({ n: r.number, bye: true, res: 'V' }); return; }
    const sou1 = p.p1 === tp.id, adv = sou1 ? p.p2 : p.p1;
    let res = null;
    if (p.result === R.TIE) res = 'E';
    else if (p.result === R.DL) res = 'D';
    else if (p.result === R.P1 || p.result === R.P2) res = (p.result === R.P1) === sou1 ? 'V' : 'D';
    rodadas.push({ n: r.number, advNome: nomeDe(adv), advDeck: deckDe(adv), res, mesa: p.table });
  });
  // top cut
  (t.topBracket || []).forEach((rd, i) => rd.matches.forEach(m => {
    if (m.p1 !== tp.id && m.p2 !== tp.id) return;
    const sou1 = m.p1 === tp.id, adv = sou1 ? m.p2 : m.p1;
    const tam = rd.matches.length * 2;
    rodadas.push({ n: tam <= 2 ? 'Final' : tam <= 4 ? 'Semi' : `Top ${tam}`, top: true, advNome: nomeDe(adv), advDeck: deckDe(adv),
      res: !m.winner ? null : (m.winner === 'p1') === sou1 ? 'V' : 'D' });
  }));
  const c = { V: 0, D: 0, E: 0 }; rodadas.forEach(r => { if (r.res) c[r.res]++; });
  const ordem = typeof ordemFinal === 'function' ? ordemFinal(t) : getStandings(t.players, t.rounds).map(s => t.players.find(p => p.id === s.id));
  const pos = tp.limitlessPlace || (ordem.findIndex(p => p && p.id === tp.id) + 1) || null;
  const total = t.players.filter(p => !p.dq).length;
  const local = t.venueId && typeof venueName === 'function' ? venueName(t.venueId) : '';
  return { t, tp, rodadas, c, pos, total, local, deck: tp.deckArchetype || '' };
}

function _mrRec(c) { return `${c.V}-${c.D}${c.E ? '-' + c.E : ''}`; }
function _mrPos(R) { return R.pos ? `${R.pos}º de ${R.total}` : ''; }

// ── texto ──
function gerarTextoJogador(R, formato) {
  const wa = formato !== 'instagram', b = s => wa ? `*${s}*` : s;
  const ic = { V: '✅', D: '❌', E: '🤝' };
  const L = [];
  L.push(`🏆 ${b(R.t.name)}`);
  L.push([_mrDataBr(R.t.date), R.local].filter(Boolean).join(' · '));
  L.push('');
  L.push(`👤 ${b(R.tp.name)} · ${_mrPos(R)}${R.tp.dropped ? ' (drop)' : ''} · ${b(_mrRec(R.c))}`);
  if (R.deck) L.push(`🃏 Deck: ${R.deck}`);
  L.push('');
  R.rodadas.forEach(r => {
    const rot = typeof r.n === 'number' ? `R${r.n}` : r.n;
    if (r.drop) return L.push(`${rot} — drop`);
    if (r.bye) return L.push(`${rot} ✅ BYE`);
    L.push(`${rot} ${ic[r.res] || '⏳'} vs ${r.advNome}${r.advDeck ? ' — ' + r.advDeck : ''}`);
  });
  L.push('');
  L.push(wa ? '_Resumo gerado no Zard · Player Tracker_' : 'Resumo gerado no Zard · Player Tracker');
  if (!wa) { L.push(''); L.push('#PokemonTCG #PokemonTCGBrasil' + (R.local ? ' #' + R.local.replace(/[^A-Za-z0-9À-ÿ]/g, '') : '')); }
  return L.join('\n');
}

// ── imagem ──
async function desenharResumoJogador(R, opc, comIcones = true) {
  const [W, H] = RI_TAM[opc.imgFormato] || RI_TAM.post;
  const C = RI_TEMAS[opc.imgTema] || RI_TEMAS.escuro;
  const story = opc.imgFormato === 'story';
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const DISP = '"Outfit", system-ui, sans-serif', SANS = '"IBM Plex Sans", system-ui, sans-serif', MONO = '"IBM Plex Mono", monospace';
  try { await Promise.all(['800 120px Outfit', '700 60px Outfit', '600 36px Outfit', '400 30px "IBM Plex Sans"', '500 30px "IBM Plex Mono"'].map(f => document.fonts.load(f))); } catch (e) {}

  // ícones: meu deck + decks dos adversários
  const icones = {};
  if (comIcones) {
    const decks = [...new Set([R.deck, ...R.rodadas.map(r => r.advDeck)].filter(Boolean))];
    await Promise.all(decks.map(async d => {
      const imgs = (await Promise.all(deckIcons(d).map(_riCarregarIcone))).filter(Boolean);
      if (imgs.length) icones[d] = imgs;
    }));
  }
  const desenhaIcones = (deck, x, cy, h, alinhar = 'esq') => {
    const imgs = icones[deck] || [];
    if (!imgs.length) return 0;
    const ws = imgs.map(im => Math.min(h * 1.35, im.width * (h / im.height)));
    const total = ws.reduce((s, w) => s + w, 0) + (ws.length - 1) * 4;
    let ix = alinhar === 'dir' ? x - total : x;
    ctx.imageSmoothingEnabled = false;
    imgs.forEach((im, k) => { ctx.drawImage(im, ix, cy - h / 2, ws[k], h); ix += ws[k] + 4; });
    ctx.imageSmoothingEnabled = true;
    return total;
  };

  // fundo
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.9, -40, 0, W * 0.9, -40, W * 0.9);
  g.addColorStop(0, C.acc + '55'); g.addColorStop(1, C.acc + '00');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.acc; ctx.fillRect(0, 0, W, 10);

  const P = 80;
  let y = story ? 150 : 96;
  // linha do torneio
  ctx.fillStyle = C.mut; ctx.font = `600 28px ${SANS}`;
  ctx.fillText(_riCorta(ctx, [R.t.name, R.local].filter(Boolean).join(' · ').toUpperCase(), W - 2 * P - 220), P, y);
  ctx.font = `500 28px ${MONO}`; ctx.textAlign = 'right'; ctx.fillText(_mrDataBr(R.t.date), W - P, y); ctx.textAlign = 'left';

  // jogador + record + deck
  y += story ? 120 : 100;
  ctx.font = `800 ${story ? 140 : 120}px ${DISP}`;
  const rec = _mrRec(R.c);
  const wRec = ctx.measureText(rec).width;
  ctx.fillStyle = C.acc; ctx.textAlign = 'right'; ctx.fillText(rec, W - P, y + 20); ctx.textAlign = 'left';
  ctx.fillStyle = C.tx; ctx.font = `700 ${story ? 64 : 58}px ${DISP}`;
  const linhasNome = _riQuebra(ctx, R.tp.name, W - 2 * P - wRec - 40, 2);
  linhasNome.forEach((l, i) => ctx.fillText(l, P, y - 30 + i * 64));
  let yInfo = y - 30 + (linhasNome.length - 1) * 64 + 56;
  ctx.fillStyle = C.mut; ctx.font = `400 32px ${SANS}`;
  const posTxt = R.pos ? `${R.pos}º lugar de ${R.total}` : '';
  ctx.fillText([posTxt, R.tp.dropped ? 'drop' : ''].filter(Boolean).join(' · '), P, yInfo);
  // medalha
  if (R.pos && R.pos <= 3 && !R.tp.dropped) {
    ctx.beginPath(); ctx.arc(P + ctx.measureText(posTxt).width + 30, yInfo - 11, 13, 0, Math.PI * 2);
    ctx.fillStyle = RI_MEDALHA[R.pos - 1]; ctx.fill();
  }
  y = Math.max(y + 70, yInfo + 30);
  // meu deck
  if (R.deck) {
    _riRet(ctx, P, y, W - 2 * P, 110, 22);
    ctx.fillStyle = C.acc + (opc.imgTema === 'escuro' ? '22' : '12'); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = C.acc; ctx.stroke();
    const wi = desenhaIcones(R.deck, P + 26, y + 55, 76);
    ctx.fillStyle = C.mut; ctx.font = `600 22px ${SANS}`;
    ctx.fillText('DECK', P + 26 + (wi ? wi + 20 : 0), y + 44);
    ctx.fillStyle = C.tx; ctx.font = `700 40px ${DISP}`;
    ctx.fillText(_riCorta(ctx, R.deck, W - 2 * P - 60 - wi), P + 26 + (wi ? wi + 20 : 0), y + 86);
    y += 110;
  }

  // rodadas
  y += story ? 70 : 46;
  ctx.fillStyle = C.acc; ctx.font = `700 26px ${SANS}`;
  ctx.fillText('RODADAS'.split('').join(String.fromCharCode(8202)), P, y);
  y += 22;
  const rodape = 90, gap = 12;
  const n = Math.max(R.rodadas.length, 1);
  const espaco = H - y - rodape - 40;
  const hRow = Math.max(64, Math.min(story ? 190 : 150, Math.floor((espaco - gap * (n - 1)) / n)));
  const ihCol = Math.min(hRow - 24, 96);
  const algumIcone = R.rodadas.some(r => icones[r.advDeck]);
  const wCol = algumIcone ? Math.round(ihCol * 1.35 * 2 + 4) : 0;
  const corRes = { V: '#2ec4b6', D: '#e63946', E: '#faa307' };
  R.rodadas.forEach((r, i) => {
    const ry = y + i * (hRow + gap), cy = ry + hRow / 2;
    const cor = r.res ? corRes[r.res] : C.borda;
    _riRet(ctx, P, ry, W - 2 * P, hRow, 18);
    ctx.fillStyle = C.card; ctx.fill();
    ctx.fillStyle = cor + (opc.imgTema === 'escuro' ? '30' : '22'); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = C.borda; ctx.stroke();
    // número
    ctx.fillStyle = cor; ctx.font = `800 ${typeof r.n === 'number' ? 40 : 26}px ${DISP}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(typeof r.n === 'number' ? String(r.n) : r.n, P + 56, cy + 2);
    // resultado
    ctx.font = `800 ${Math.min(52, hRow * 0.5)}px ${DISP}`;
    ctx.textAlign = 'right';
    ctx.fillText(r.drop ? '—' : r.res || '·', W - P - 34, cy + 2);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    // adversário
    const x0 = P + 112;
    if (r.bye || r.drop) {
      ctx.fillStyle = C.mut; ctx.font = `600 34px ${DISP}`;
      ctx.fillText(r.bye ? 'BYE' : 'Drop', x0, cy + 12);
      return;
    }
    desenhaIcones(r.advDeck, x0, cy, ihCol);
    const tx = x0 + (wCol ? wCol + 20 : 0), maxW = W - P - 110 - tx;
    const grande = hRow >= 90;
    ctx.fillStyle = C.tx; ctx.font = `600 ${grande ? 34 : 28}px ${DISP}`;
    ctx.fillText(_riCorta(ctx, r.advDeck || 'Deck não informado', maxW), tx, r.advNome ? cy - (grande ? 4 : 2) : cy + 12);
    if (r.advNome) {
      ctx.fillStyle = C.mut; ctx.font = `400 ${grande ? 26 : 22}px ${SANS}`;
      ctx.fillText(_riCorta(ctx, 'vs ' + r.advNome, maxW), tx, cy + (grande ? 32 : 26));
    }
  });

  // rodapé
  ctx.fillStyle = C.borda; ctx.fillRect(P, H - rodape - 10, W - 2 * P, 2);
  ctx.fillStyle = C.mut; ctx.font = `500 24px ${SANS}`;
  ctx.fillText('Zard · Player Tracker', P, H - rodape + 40);
  ctx.textAlign = 'right'; ctx.fillText(R.local ? `Torneio na ${R.local}` : 'Resumo do jogador', W - P, H - rodape + 40); ctx.textAlign = 'left';
  return cv;
}

// ── modal ──
function openMeuResumo(tpId) {
  const t = ct(); if (!t) return;
  G._mr = Object.assign({ aba: 'resumo', formato: 'whatsapp', imgFormato: 'post', imgTema: 'escuro' }, G._mr || {}, { tpId, img: null });
  G.modal = { type: 'meu-resumo' }; render();
}
function setMr(campo, valor) {
  G._mr[campo] = valor;
  if (['imgFormato', 'imgTema', 'tpId'].includes(campo)) G._mr.img = null;
  render();
}
async function gerarImagemJogador() {
  const t = ct(), R = t && calcResumoJogador(t, G._mr.tpId); if (!R) return;
  const box = document.getElementById('mr-prev');
  if (box) box.innerHTML = '<div class="muted small" style="padding:60px 0;text-align:center"><div class="spinner" style="margin:0 auto 10px"></div>Gerando imagem…</div>';
  let cv = await desenharResumoJogador(R, G._mr, true), url;
  try { url = cv.toDataURL('image/png'); }
  catch (e) { cv = await desenharResumoJogador(R, G._mr, false); url = cv.toDataURL('image/png'); }
  G._mr.img = { url, cv, nome: `${R.tp.name}-${R.t.name}`.replace(/[^\wÀ-ÿ\-]+/g, '_') + '.png' };
  const b2 = document.getElementById('mr-prev');
  if (b2) b2.innerHTML = `<img src="${url}" alt="Prévia" style="max-width:100%;max-height:56vh;border-radius:12px;border:1px solid var(--border);display:block;margin:0 auto">`;
}
function baixarImagemJogador() {
  const r = G._mr?.img; if (!r) return;
  const a = document.createElement('a'); a.href = r.url; a.download = r.nome; document.body.appendChild(a); a.click(); a.remove();
}
async function _mrBlob() { const r = G._mr?.img; return r ? await new Promise(res => r.cv.toBlob(res, 'image/png')) : null; }
async function copiarImagemJogador() {
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': await _mrBlob() })]); notify('Imagem copiada', 'ok'); }
  catch (e) { notify('Esse navegador não deixa copiar imagem. Use "Baixar".', 'warn'); }
}
async function compartilharImagemJogador() {
  try {
    const t = ct(), R = calcResumoJogador(t, G._mr.tpId);
    const file = new File([await _mrBlob()], G._mr.img.nome, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text: gerarTextoJogador(R, 'instagram') });
    else baixarImagemJogador();
  } catch (e) { if (e?.name !== 'AbortError') baixarImagemJogador(); }
}
function copiarTextoJogador() {
  const txt = document.getElementById('mr-txt')?.value || '';
  navigator.clipboard?.writeText(txt).then(() => notify('Resumo copiado', 'ok')).catch(() => { document.getElementById('mr-txt')?.select(); notify('Selecionei o texto: use Ctrl+C', 'warn'); });
}

function renderMeuResumoModal() {
  const t = ct(); if (!t) return '';
  const o = G._mr;
  const R = calcResumoJogador(t, o.tpId);
  if (!R) return '<div class="empty">Jogador não encontrado</div>';
  const jogadores = [...t.players].filter(p => !p.dq).sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  const abas = `
<div class="tabs" style="margin:0 0 14px;display:inline-flex">
  <div class="tab ${o.aba === 'resumo' ? 'on' : ''}" onclick="setMr('aba','resumo')"><i class="ti ti-list-details"></i> Resumo</div>
  <div class="tab ${o.aba === 'texto' ? 'on' : ''}" onclick="setMr('aba','texto')"><i class="ti ti-align-left"></i> Texto</div>
  <div class="tab ${o.aba === 'imagem' ? 'on' : ''}" onclick="setMr('aba','imagem')"><i class="ti ti-photo"></i> Imagem</div>
</div>`;
  const topo = `
<div class="mtitle"><i class="ti ti-user-star"></i> Meu resumo</div>
<div class="fx gap8 mb12" style="align-items:center;flex-wrap:wrap">
  <span class="muted small">Jogador:</span>
  <select style="width:auto;min-width:200px" onchange="setMr('tpId',this.value)">
    ${jogadores.map(p => `<option value="${p.id}" ${p.id === o.tpId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
  </select>
</div>
${abas}`;

  if (o.aba === 'texto') {
    return topo + `
<div class="fx gap6 mb12">
  <div class="chip ${o.formato === 'whatsapp' ? 'on' : ''}" onclick="setMr('formato','whatsapp')"><i class="ti ti-brand-whatsapp"></i> WhatsApp</div>
  <div class="chip ${o.formato === 'instagram' ? 'on' : ''}" onclick="setMr('formato','instagram')"><i class="ti ti-brand-instagram"></i> Instagram</div>
</div>
<textarea id="mr-txt" style="width:100%;height:300px;font-size:13px;line-height:1.55;resize:vertical">${esc(gerarTextoJogador(R, o.formato))}</textarea>
<div class="fx gap6 mt12" style="justify-content:flex-end">
  <button class="btn" onclick="closeM()">Fechar</button>
  <button class="btn btn-p" onclick="copiarTextoJogador()"><i class="ti ti-copy"></i> Copiar texto</button>
</div>`;
  }
  if (o.aba === 'imagem') {
    if (!o.img) setTimeout(gerarImagemJogador, 0);
    return topo + `
<div class="fx gap6 mb12" style="flex-wrap:wrap">
  <div class="chip ${o.imgFormato === 'post' ? 'on' : ''}" onclick="setMr('imgFormato','post')">Post 4:5</div>
  <div class="chip ${o.imgFormato === 'story' ? 'on' : ''}" onclick="setMr('imgFormato','story')">Story 9:16</div>
  <div class="chip ${o.imgTema === 'escuro' ? 'on' : ''}" onclick="setMr('imgTema','escuro')"><i class="ti ti-moon"></i> Escuro</div>
  <div class="chip ${o.imgTema === 'claro' ? 'on' : ''}" onclick="setMr('imgTema','claro')"><i class="ti ti-sun"></i> Claro</div>
</div>
<div id="mr-prev" style="background:var(--surface-2);border-radius:12px;padding:12px;min-height:200px">${o.img ? `<img src="${o.img.url}" alt="Prévia" style="max-width:100%;max-height:56vh;border-radius:12px;border:1px solid var(--border);display:block;margin:0 auto">` : ''}</div>
<div class="fx gap6 mt12" style="justify-content:flex-end;flex-wrap:wrap">
  <button class="btn" onclick="closeM()">Fechar</button>
  <button class="btn" onclick="copiarImagemJogador()"><i class="ti ti-copy"></i> Copiar</button>
  <button class="btn" onclick="compartilharImagemJogador()"><i class="ti ti-share-2"></i> Compartilhar</button>
  <button class="btn btn-p" onclick="baixarImagemJogador()"><i class="ti ti-download"></i> Baixar PNG</button>
</div>`;
  }

  // aba Resumo: visão estilo TrainingCourt
  const linhas = R.rodadas.map(r => `
    <tr class="di-row di-${r.res || 'n'}">
      <td class="di-rn">${typeof r.n === 'number' ? r.n : `<span style="font-size:12px">${r.n}</span>`}</td>
      <td>${r.bye ? '<b>BYE</b>' : r.drop ? '<span class="muted">drop</span>' : `<div class="fx gap8" style="align-items:center;min-width:0">
        <span class="mr-ic">${r.advDeck ? deckIconsHtml(r.advDeck, { size: 34 }) : ''}</span>
        <div style="min-width:0"><div class="small" style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.advDeck || 'Deck não informado')}</div>
        <div class="muted" style="font-size:11px">vs ${esc(r.advNome)}</div></div></div>`}</td>
      <td class="di-res">${r.drop ? '—' : r.res || '·'}</td>
    </tr>`).join('');
  return topo + `
<div class="di-cab mb12">
  <div style="min-width:0">
    <div class="di-titulo" style="font-family:var(--font-display);font-weight:700">${esc(R.tp.name)}</div>
    <div class="muted small">${esc(t.name)} · ${_mrDataBr(t.date)}</div>
    <div class="fx gap6 mt8" style="flex-wrap:wrap">
      ${R.pos ? `<span class="di-tag di-tag-col">${R.pos}º de ${R.total}</span>` : ''}
      ${R.tp.dropped ? '<span class="di-tag">Drop</span>' : ''}
      ${R.local ? `<span class="di-tag"><i class="ti ti-building-store"></i> ${esc(R.local)}</span>` : ''}
    </div>
  </div>
  <div style="text-align:right;flex-shrink:0">
    <div class="di-rec-g">${_mrRec(R.c)}</div>
    ${R.deck ? deckIconsHtml(R.deck, { size: 40 }) : ''}
    <div class="muted" style="font-size:11px">${esc(R.deck || 'deck não informado')}</div>
  </div>
</div>
<div class="card p0" style="overflow:hidden">
  <table class="di-tab mr-tab" style="width:100%">
    <thead><tr><th style="width:64px">Rodada</th><th>Adversário</th><th style="text-align:right;width:84px" title="Resultado">Res.</th></tr></thead>
    <tbody>${linhas || '<tr><td colspan="3" class="muted small tc">Nenhuma partida</td></tr>'}</tbody>
  </table>
</div>
<div class="fx gap6 mt12" style="justify-content:flex-end;flex-wrap:wrap">
  <button class="btn" onclick="closeM()">Fechar</button>
  <button class="btn" onclick="setMr('aba','texto')"><i class="ti ti-align-left"></i> Texto</button>
  <button class="btn btn-p" onclick="setMr('aba','imagem')"><i class="ti ti-photo"></i> Gerar imagem</button>
</div>`;
}
