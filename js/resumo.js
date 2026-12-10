'use strict';
// ─── Resumo para postar ──────────────────────────────────────
// Gera o texto do pós-torneio para WhatsApp ou Instagram.

// Mensagens de encerramento. Cada torneio pega uma (sempre a mesma para o mesmo torneio)
// e o botão "Outra mensagem" passa para a seguinte. {local} vira o nome da loja.
const MENSAGENS_FINAIS = [
  'Valeu a todos que vieram!',
  'Obrigado por mais um torneio incrível!',
  'GG a todos! Até a próxima.',
  'Até a próxima, treinadores!',
  'Que venha o próximo!',
  'Valeu pelos GGs, galera!',
  'Mais um na conta. Obrigado, pessoal!',
  'Nos vemos na próxima mesa!',
  'Obrigado por jogarem com a gente!',
  'Foi demais! Até a próxima.',
  'Embaralha aí que logo tem mais!',
  'Obrigado pela presença de cada um!',
  'Até a próxima batalha!',
  'Boas partidas e até a próxima!',
  'A comunidade agradece. Até já!',
  'Que torneio! Valeu, treinadores.',
  'Obrigado por fazerem parte disso!',
  'Valeu, galera! Bora pro próximo?',
  'Até a próxima na {local}!',
  'A {local} agradece a presença!',
];
const MENSAGENS_EMOJI = ['💪', '🔥', '⚡', '🃏', '🏆', '🙌'];

function _resumoMsgIdx(t) {
  const base = [...String(t.id || t.name || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (base + (G._resumo?.msgDesloc || 0)) % MENSAGENS_FINAIS.length;
}
function mensagemFinal(t, local) {
  let i = _resumoMsgIdx(t), m = MENSAGENS_FINAIS[i];
  if (m.includes('{local}') && !local) m = MENSAGENS_FINAIS[(i + 1) % MENSAGENS_FINAIS.length];
  return m.replace('{local}', local || '');
}
function outraMensagem() {
  G._resumo.msgDesloc = (G._resumo.msgDesloc || 0) + 1;
  G._resumoImg = null;
  render();
}

// Ordem final: com top cut, campeão e finalista vêm da chave; senão, classificação suíça
function ordemFinal(t) {
  const swiss = getStandings(t.players, t.rounds).map(s => t.players.find(p => p.id === s.id)).filter(Boolean);
  if (!t.topBracket?.length) return swiss;
  const posSwiss = id => swiss.findIndex(p => p.id === id);
  const ordem = [];
  const add = id => { if (id && id !== 'BYE' && !ordem.includes(id)) ordem.push(id); };
  [...t.topBracket].reverse().forEach(rodada => {
    const venc = rodada.matches.map(m => m.winner === 'p1' ? m.p1 : m.winner === 'p2' ? m.p2 : null).filter(Boolean);
    const perd = rodada.matches.map(m => m.winner === 'p1' ? m.p2 : m.winner === 'p2' ? m.p1 : null).filter(Boolean);
    if (rodada === t.topBracket[t.topBracket.length - 1]) venc.forEach(add);
    perd.sort((a, b) => posSwiss(a) - posSwiss(b)).forEach(add);
  });
  swiss.forEach(p => add(p.id));
  return ordem.map(id => t.players.find(p => p.id === id)).filter(Boolean);
}

function _resumoDados(t) {
  const ordem = ordemFinal(t);
  const ativos = t.players.filter(p => !p.dq);
  const tamTop = t.settings?.topCutSize || (ativos.length >= 16 ? 8 : 4);
  const top = ordem.slice(0, Math.min(tamTop, 8, ordem.length));

  const rec = tp => { const s = calcStats(tp.id, t.rounds); return { ...s, txt: `${s.w}-${s.l}-${s.t}` }; };

  // deck mais jogado
  const usos = {};
  ativos.forEach(p => { if (p.deckArchetype) usos[p.deckArchetype] = (usos[p.deckArchetype] || 0) + 1; });
  const maisJogado = Object.entries(usos).sort((a, b) => b[1] - a[1])[0];

  // histórico de presença por jogador (torneios anteriores a este)
  const anteriores = G.tours.filter(x => x.id !== t.id && x.rounds?.length && (x.date || '') < (t.date || '9999'));
  const gpDe = tp => G.players.find(x => tpMatchesGP(tp, x));
  const presencasAntes = tp => {
    const gp = gpDe(tp);
    if (!gp) return null;
    return anteriores.filter(x => x.players.some(o => tpMatchesGP(o, gp))).length;
  };

  const estreantes = [], marcos = [];
  ativos.forEach(tp => {
    const n = presencasAntes(tp);
    if (n === null) return;
    if (n === 0) estreantes.push(tp.name);
    const total = n + 1;
    if ([10, 25, 50, 75, 100].includes(total)) marcos.push({ nome: tp.name, total });
  });

  const invictos = ativos.filter(tp => { const s = rec(tp); return s.l === 0 && s.w + s.t > 0; }).map(tp => tp.name);
  const local = t.venueId ? venueName(t.venueId) : '';
  const [y, m, d] = (t.date || '').split('-');
  const data = d ? `${d}/${m}/${y}` : '';
  const modo = (typeof TOUR_MODES !== 'undefined' ? TOUR_MODES.find(x => x.id === t.mode)?.name : '') || '';

  return { t, top, rec, maisJogado, estreantes, marcos, invictos, local, data, modo, jogadores: ativos.length };
}

function gerarResumo(t, formato, opc) {
  const D = _resumoDados(t);
  const wa = formato === 'whatsapp';
  const b = s => wa ? `*${s}*` : s;           // negrito no WhatsApp
  const med = ['🥇', '🥈', '🥉'];
  const L = [];

  L.push(`🏆 ${b(t.name)}`);
  L.push([D.data, D.local].filter(Boolean).join(' · '));
  L.push(`${D.jogadores} jogadores · ${t.rounds.length} rodadas${D.modo && D.modo !== 'Personalizado' ? ' · ' + D.modo : ''}`);
  L.push('');
  L.push(b(D.top.length <= 4 ? 'Top 4' : `Top ${D.top.length}`));
  D.top.forEach((tp, i) => {
    const r = D.rec(tp);
    const pos = med[i] || `${i + 1}º`;
    const deck = opc.decks && tp.deckArchetype ? ` — ${tp.deckArchetype}` : '';
    L.push(`${pos} ${i === 0 ? b(tp.name) : tp.name}${deck} (${r.txt})`);
  });

  const dest = [];
  if (opc.decks && D.maisJogado) dest.push(`🃏 Deck mais jogado: ${D.maisJogado[0]} (${D.maisJogado[1]} jogador${D.maisJogado[1] > 1 ? 'es' : ''})`);
  if (D.invictos.length) dest.push(`🔥 Invicto${D.invictos.length > 1 ? 's' : ''}: ${D.invictos.join(', ')}`);
  if (opc.estreantes && D.estreantes.length) dest.push(`👋 Estreia${D.estreantes.length > 1 ? 's' : ''}: ${D.estreantes.join(', ')}. Bem-vind${D.estreantes.length > 1 ? 'os' : 'o(a)'}!`);
  D.marcos.forEach(mc => dest.push(`🎉 ${mc.nome} chegou a ${mc.total} torneios com a gente!`));
  if (dest.length) { L.push(''); L.push(b('Destaques')); dest.forEach(x => L.push(x)); }

  L.push('');
  L.push(`${mensagemFinal(t, D.local)} ${MENSAGENS_EMOJI[_resumoMsgIdx(t) % MENSAGENS_EMOJI.length]}`);
  if (!wa && opc.hashtags) {
    L.push('');
    L.push(['#PokemonTCG', '#PokemonTCGBrasil', D.local ? '#' + D.local.replace(/[^A-Za-z0-9À-ÿ]/g, '') : '', '#TCGRio'].filter(Boolean).join(' '));
  }
  return L.join('\n');
}

function openResumo() {
  const t = ct(); if (!t) return;
  G._resumo = G._resumo || { aba: 'texto', formato: 'whatsapp', decks: true, estreantes: true, hashtags: true, imgFormato: 'post', imgTema: 'escuro' };
  G._resumo.aba = G._resumo.aba || 'texto';
  G._resumoImg = null; G._resumoSemIcone = false; G._resumo.msgDesloc = 0;
  G.modal = { type: 'resumo' };
  render();
}
function setResumo(campo, valor) {
  G._resumo[campo] = valor;
  if (campo !== 'aba' && campo !== 'formato' && campo !== 'hashtags') G._resumoImg = null;   // opções que mudam a imagem
  render();   // a aba Imagem gera de novo quando não há imagem pronta
}

function copiarResumo() {
  const txt = document.getElementById('resumo-txt')?.value || '';
  navigator.clipboard?.writeText(txt)
    .then(() => notify('Resumo copiado. É só colar no ' + (G._resumo.formato === 'whatsapp' ? 'WhatsApp' : 'Instagram'), 'ok'))
    .catch(() => { document.getElementById('resumo-txt')?.select(); notify('Selecionei o texto: use Ctrl+C', 'warn'); });
}


// ─── Imagem do resumo (canvas) ───────────────────────────────
const RI_TAM = { post: [1080, 1350], story: [1080, 1920] };
const RI_TEMAS = {
  escuro: { bg: '#16100b', bg2: '#201810', card: '#241a11', borda: '#3d2e1e', tx: '#f5ede4', mut: '#b09a85', acc: '#f97316' },
  claro:  { bg: '#faf7f4', bg2: '#f4ede6', card: '#ffffff', borda: '#e8ddd2', tx: '#2a2018', mut: '#82715f', acc: '#ea580c' },
};
const RI_MEDALHA = ['#f5b301', '#aab4bf', '#c17a3f'];

function _riCarregar(url) {
  return new Promise(res => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    const fim = ok => { clearTimeout(tm); res(ok ? im : null); };
    const tm = setTimeout(() => fim(false), 3000);
    im.onload = () => fim(true);
    im.onerror = () => fim(false);
    im.src = url;
  });
}
// Primeiro pelo proxy do próprio app (/api/img, na Vercel), que libera o uso no canvas;
// se não existir (ex.: rodando local), tenta direto no servidor de imagens.
// Ordem de tentativa (para cada ícone):
//   1. /api/img  → proxy do próprio app (só existe no deploy da Vercel, se a pasta api foi publicada)
//   2. images.weserv.nl → serviço público de imagens que libera o uso em canvas (CORS)
//   3. direto no Limitless (só funciona se ele liberar CORS)
// Guarda o que já carregou para não baixar de novo a cada troca de opção.
const _riCache = {};
const _riFonte = {};   // url → 'proxy' | 'weserv' | 'direto' | 'falha' (diagnóstico)
async function _riCarregarIcone(url) {
  if (url in _riCache) return _riCache[url];
  const tentativas = [];
  if (/^https?:/.test(location.protocol) && /^https:\/\//.test(url)) tentativas.push('/api/img?u=' + encodeURIComponent(url));
  if (/^https:\/\//.test(url)) tentativas.push('https://images.weserv.nl/?url=' + encodeURIComponent(url) + '&output=png');
  // direto: com um parâmetro extra, porque o Chrome reaproveita a imagem já mostrada na tela (sem permissão CORS) e falha
  tentativas.push(url + (url.includes('?') ? '&' : '?') + 'canvas=1');
  for (const t of tentativas) {
    const im = await _riCarregar(t);
    if (im) { _riFonte[url] = t.startsWith('/api/') ? 'proxy' : t.includes('weserv') ? 'weserv' : 'direto'; return (_riCache[url] = im); }
  }
  _riFonte[url] = 'falha';
  return (_riCache[url] = null);
}
function _riCorta(ctx, txt, max) {
  if (ctx.measureText(txt).width <= max) return txt;
  while (txt.length > 1 && ctx.measureText(txt + '…').width > max) txt = txt.slice(0, -1);
  return txt + '…';
}
function _riQuebra(ctx, txt, max, linhas) {
  const pal = txt.split(' '), out = [];
  let atual = '';
  pal.forEach(p => {
    const teste = atual ? atual + ' ' + p : p;
    if (ctx.measureText(teste).width > max && atual) { out.push(atual); atual = p; } else atual = teste;
  });
  if (atual) out.push(atual);
  if (out.length > linhas) { out.length = linhas; out[linhas - 1] = _riCorta(ctx, out[linhas - 1] + '…', max); }
  return out;
}
function _riRet(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

async function desenharResumo(t, opc, comIcones = true) {
  const D = _resumoDados(t);
  const [W, H] = RI_TAM[opc.imgFormato] || RI_TAM.post;
  const C = RI_TEMAS[opc.imgTema] || RI_TEMAS.escuro;
  const story = opc.imgFormato === 'story';
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const DISP = '"Outfit", system-ui, sans-serif', SANS = '"IBM Plex Sans", system-ui, sans-serif', MONO = '"IBM Plex Mono", monospace';
  try { await Promise.all(['700 80px Outfit', '600 40px Outfit', '400 30px "IBM Plex Sans"', '600 30px "IBM Plex Sans"', '500 36px "IBM Plex Mono"'].map(f => document.fonts.load(f))); } catch (e) {}

  // ícones dos decks do top
  const icones = {};
  G._resumoIconesFalhos = [];
  if (comIcones && opc.decks) {
    const decks = [...new Set(D.top.map(p => p.deckArchetype).filter(Boolean))];
    await Promise.all(decks.map(async d => {
      const urls = deckIcons(d);
      const imgs = (await Promise.all(urls.map(_riCarregarIcone))).filter(Boolean);
      if (imgs.length) icones[d] = imgs;
      else if (urls.length) G._resumoIconesFalhos.push(d);
    }));
  }

  // fundo
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.9, -40, 0, W * 0.9, -40, W * 0.9);
  g.addColorStop(0, C.acc + '55'); g.addColorStop(1, C.acc + '00');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.acc; ctx.fillRect(0, 0, W, 10);

  const P = 80;
  let y = story ? 150 : 100;

  // marca + data
  // logo da ZardPoint (se não carregar, volta o selo com o Z)
  const logo = await _riCarregar('/logo-160.png');
  let xTxt = P + 72;
  if (logo) { ctx.drawImage(logo, P - 6, y - 50, 76, 76); xTxt = P + 86; }
  else {
    _riRet(ctx, P, y - 34, 52, 52, 14); ctx.fillStyle = C.acc; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `700 30px ${DISP}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Z', P + 26, y - 7);
  }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.tx; ctx.font = `700 30px ${DISP}`;
  ctx.fillText((D.local || 'Zard').toUpperCase(), xTxt, y + 2);
  ctx.fillStyle = C.mut; ctx.font = `500 28px ${MONO}`; ctx.textAlign = 'right';
  ctx.fillText(D.data, W - P, y + 2); ctx.textAlign = 'left';

  // ── layout: calcula alturas antes de desenhar, para centralizar o bloco na vertical ──
  const dest = [];
  if (opc.decks && D.maisJogado) dest.push(['Deck mais jogado', `${D.maisJogado[0]} (${D.maisJogado[1]})`]);
  if (D.invictos.length) dest.push([D.invictos.length > 1 ? 'Invictos' : 'Invicto', D.invictos.join(', ')]);
  if (opc.estreantes && D.estreantes.length) dest.push([D.estreantes.length > 1 ? 'Estreias' : 'Estreia', D.estreantes.join(', ')]);
  D.marcos.forEach(m => dest.push(['Marco', `${m.nome}: ${m.total} torneios`]));
  const destMostrar = dest.slice(0, story ? 4 : 3);
  ctx.font = `700 ${story ? 88 : 76}px ${DISP}`;
  const linhasTitulo = _riQuebra(ctx, t.name, W - 2 * P, 2).length;
  const altCabecalho = (story ? 130 : 110) + (linhasTitulo - 1) * (story ? 96 : 84) + 58 + (story ? 110 : 80) + 26;
  const rodape = 90;
  const altDest = destMostrar.length ? 64 + 52 + (destMostrar.length - 1) * 56 : 0;
  const gap = 16;
  const espaco = H - y - altCabecalho - rodape - altDest - 40;
  const hRow = Math.min(story ? 180 : 150, Math.floor((espaco - gap * (D.top.length - 1)) / Math.max(D.top.length, 1)));
  const sobra = Math.max(0, espaco - (D.top.length * (hRow + gap) - gap));
  ctx.save(); ctx.translate(0, Math.round(sobra / 2));

  // título
  y += story ? 130 : 110;
  ctx.fillStyle = C.tx; ctx.font = `700 ${story ? 88 : 76}px ${DISP}`;
  _riQuebra(ctx, t.name, W - 2 * P, 2).forEach((l, i) => ctx.fillText(l, P, y + i * (story ? 96 : 84)));
  y += (_riQuebra(ctx, t.name, W - 2 * P, 2).length - 1) * (story ? 96 : 84);
  y += 58;
  ctx.fillStyle = C.mut; ctx.font = `400 32px ${SANS}`;
  ctx.fillText(`${D.jogadores} jogadores · ${t.rounds.length} rodadas${D.modo && D.modo !== 'Personalizado' ? ' · ' + D.modo : ''}`, P, y);

  // top
  y += story ? 110 : 80;
  ctx.fillStyle = C.acc; ctx.font = `700 26px ${SANS}`;
  ctx.fillText(`TOP ${D.top.length}`.split('').join(String.fromCharCode(8202)), P, y);
  y += 26;

  const grande = hRow >= 120;

  D.top.forEach((tp, i) => {
    const r = D.rec(tp);
    const ry = y + i * (hRow + gap);
    _riRet(ctx, P, ry, W - 2 * P, hRow, 22);
    ctx.fillStyle = i === 0 ? C.acc + (opc.imgTema === 'escuro' ? '26' : '14') : C.card; ctx.fill();
    ctx.lineWidth = i === 0 ? 3 : 2; ctx.strokeStyle = i === 0 ? C.acc : C.borda; ctx.stroke();

    // posição
    const cx = P + 26 + (grande ? 34 : 26), cy = ry + hRow / 2, rr = grande ? 34 : 26;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.fillStyle = RI_MEDALHA[i] || (opc.imgTema === 'escuro' ? '#3d2e1e' : '#efe6dc'); ctx.fill();
    ctx.fillStyle = i < 3 ? '#1b1209' : C.tx; ctx.font = `700 ${grande ? 32 : 26}px ${DISP}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), cx, cy + 1);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

    // placar
    ctx.font = `500 ${grande ? 36 : 30}px ${MONO}`; ctx.fillStyle = i === 0 ? C.acc : C.mut; ctx.textAlign = 'right';
    ctx.fillText(r.txt, W - P - 30, cy + (grande ? 12 : 10)); ctx.textAlign = 'left';
    const larguraPlacar = ctx.measureText(r.txt).width + 50;

    // ícones do deck, grandes, à direita (antes do placar) — como na lista de decks
    const temDeck = opc.decks && tp.deckArchetype;
    const imgs = temDeck ? (icones[tp.deckArchetype] || []) : [];
    let larguraIcones = 0;
    if (imgs.length) {
      const ih = Math.min(hRow - 34, i === 0 ? (grande ? 100 : 76) : (grande ? 84 : 62));
      const ws = imgs.map(im => Math.min(ih * 1.35, im.width * (ih / im.height)));
      larguraIcones = ws.reduce((s, w) => s + w, 0) + (ws.length - 1) * 4 + 24;
      let ix = W - P - 30 - larguraPlacar - larguraIcones + 24;
      ctx.imageSmoothingEnabled = false;   // sprites são pixel art: ampliar sem borrar
      imgs.forEach((im, k) => { ctx.drawImage(im, ix, cy - ih / 2, ws[k], ih); ix += ws[k] + 4; });
      ctx.imageSmoothingEnabled = true;
    }

    // nome + deck
    const tx = cx + rr + 26;
    const maxW = W - P - 30 - larguraPlacar - larguraIcones - tx;
    ctx.fillStyle = C.tx; ctx.font = `${i === 0 ? 700 : 600} ${grande ? 44 : 34}px ${DISP}`;
    ctx.fillText(_riCorta(ctx, tp.name, maxW), tx, temDeck ? cy - (grande ? 8 : 4) : cy + 14);
    if (temDeck) {
      ctx.fillStyle = i === 0 ? C.acc : C.mut; ctx.font = `${i === 0 ? 600 : 400} ${grande ? 30 : 24}px ${SANS}`;
      ctx.fillText(_riCorta(ctx, tp.deckArchetype, maxW), tx, cy + (grande ? 44 : 32));
    }
  });
  y += D.top.length * (hRow + gap) - gap;

  // destaques
  if (destMostrar.length) {
    y += 64;
    ctx.fillStyle = C.acc; ctx.font = `700 26px ${SANS}`;
    ctx.fillText('DESTAQUES'.split('').join(String.fromCharCode(8202)), P, y);
    destMostrar.forEach(([rot, val], i) => {
      const ly = y + 52 + i * 56;
      ctx.beginPath(); ctx.arc(P + 8, ly - 10, 7, 0, Math.PI * 2); ctx.fillStyle = C.acc; ctx.fill();
      ctx.font = `600 30px ${SANS}`; ctx.fillStyle = C.tx;
      const lr = rot + ':  ';
      ctx.fillText(lr, P + 30, ly);
      const w = ctx.measureText(lr).width;
      ctx.font = `400 30px ${SANS}`; ctx.fillStyle = C.mut;
      ctx.fillText(_riCorta(ctx, val, W - 2 * P - 30 - w), P + 30 + w, ly);
    });
  }

  ctx.restore();

  // rodapé
  ctx.fillStyle = C.borda; ctx.fillRect(P, H - rodape - 10, W - 2 * P, 2);
  ctx.fillStyle = C.mut; ctx.font = `500 24px ${SANS}`;
  ctx.fillText('Zard · Player Tracker', P, H - rodape + 40);
  const assinatura = 'Zard · Player Tracker';
  const larguraAss = ctx.measureText(assinatura).width + 40;
  ctx.textAlign = 'right'; ctx.fillText(_riCorta(ctx, mensagemFinal(t, D.local), W - 2 * P - larguraAss), W - P, H - rodape + 40); ctx.textAlign = 'left';

  return cv;
}

async function gerarImagemResumo() {
  const t = ct(); if (!t) return;
  const box = document.getElementById('ri-prev');
  if (box) box.innerHTML = '<div class="muted small" style="padding:60px 0;text-align:center"><div class="spinner" style="margin:0 auto 10px"></div>Gerando imagem…</div>';
  let cv = await desenharResumo(t, G._resumo, true), url;
  try { url = cv.toDataURL('image/png'); }
  catch (e) {
    // o servidor dos ícones não liberou o uso no canvas: refaz sem ícones
    cv = await desenharResumo(t, G._resumo, false);
    url = cv.toDataURL('image/png');
    G._resumoSemIcone = true;
  }
  G._resumoImg = { url, cv, nome: (t.name || 'resumo').replace(/[^\w\-]+/g, '_') + '.png' };
  const b2 = document.getElementById('ri-prev');
  if (b2) b2.innerHTML = `<img src="${url}" alt="Prévia" style="max-width:100%;max-height:52vh;border-radius:12px;border:1px solid var(--border);display:block;margin:0 auto">`;
  const av = document.getElementById('ri-aviso');
  const falhos = G._resumoIconesFalhos || [];
  if (av) {
    const fontes = Object.values(_riFonte);
    const viaProxy = fontes.filter(f => f === 'proxy').length;
    const exemplo = Object.keys(_riFonte).find(u => _riFonte[u] === 'falha') || Object.keys(_riFonte)[0];
    const teste = exemplo ? `/api/img?u=${encodeURIComponent(exemplo)}&debug=1` : '';
    if (G._resumoSemIcone || falhos.length) {
      av.innerHTML = `<span style="color:var(--wt)"><i class="ti ti-alert-triangle"></i> `
        + (G._resumoSemIcone ? 'Os ícones dos decks não puderam entrar na imagem.' : `Não consegui carregar o ícone de: ${esc(falhos.join(', '))}.`)
        + `</span>${teste ? ` <a href="${teste}" target="_blank" rel="noopener">Testar o carregador de imagens</a>` : ''}`;
    } else if (fontes.length && !viaProxy) {
      av.textContent = 'Ícones carregados por um caminho alternativo (o carregador do próprio app não respondeu).';
    } else av.textContent = '';
  }
}

function baixarImagemResumo() {
  const r = G._resumoImg; if (!r) return;
  const a = document.createElement('a'); a.href = r.url; a.download = r.nome; document.body.appendChild(a); a.click(); a.remove();
}
async function _riBlob() { const r = G._resumoImg; return r ? await new Promise(res => r.cv.toBlob(res, 'image/png')) : null; }
async function copiarImagemResumo() {
  try {
    const blob = await _riBlob();
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    notify('Imagem copiada. Cole no WhatsApp ou no Instagram (Ctrl+V)', 'ok');
  } catch (e) { notify('Esse navegador não deixa copiar imagem. Use "Baixar".', 'warn'); }
}
async function compartilharImagemResumo() {
  try {
    const blob = await _riBlob();
    const file = new File([blob], G._resumoImg.nome, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text: gerarResumo(ct(), 'instagram', G._resumo) });
    else baixarImagemResumo();
  } catch (e) { if (e?.name !== 'AbortError') baixarImagemResumo(); }
}

function renderResumoModal() {
  const t = ct(); if (!t) return '';
  const o = G._resumo;
  const chk = (campo, rot) => `<label class="fx gap6 small" style="align-items:center;cursor:pointer">
    <input type="checkbox" ${o[campo] ? 'checked' : ''} onchange="setResumo('${campo}',this.checked)"> ${rot}</label>`;
  const abas = `
<div class="tabs" style="margin:0 0 14px;display:inline-flex">
  <div class="tab ${o.aba === 'texto' ? 'on' : ''}" onclick="setResumo('aba','texto')"><i class="ti ti-align-left"></i> Texto</div>
  <div class="tab ${o.aba === 'imagem' ? 'on' : ''}" onclick="setResumo('aba','imagem')"><i class="ti ti-photo"></i> Imagem</div>
</div>`;

  if (o.aba === 'imagem') {
    if (!G._resumoImg) setTimeout(gerarImagemResumo, 0);
    return `
<div class="mtitle"><i class="ti ti-share"></i> Resumo para postar</div>
${abas}
<div class="fx sb2 mb12" style="flex-wrap:wrap;gap:10px;align-items:center">
  <div class="fx gap6" style="flex-wrap:wrap">
    <div class="chip ${o.imgFormato === 'post' ? 'on' : ''}" onclick="setResumo('imgFormato','post')">Post 4:5</div>
    <div class="chip ${o.imgFormato === 'story' ? 'on' : ''}" onclick="setResumo('imgFormato','story')">Story 9:16</div>
    <div class="chip ${o.imgTema === 'escuro' ? 'on' : ''}" onclick="setResumo('imgTema','escuro')"><i class="ti ti-moon"></i> Escuro</div>
    <div class="chip ${o.imgTema === 'claro' ? 'on' : ''}" onclick="setResumo('imgTema','claro')"><i class="ti ti-sun"></i> Claro</div>
  </div>
  <div class="fx gap12" style="flex-wrap:wrap">${chk('decks', 'Decks')}${chk('estreantes', 'Estreantes')}</div>
</div>
<div id="ri-prev" style="background:var(--surface-2);border-radius:12px;padding:12px;min-height:200px">${G._resumoImg ? `<img src="${G._resumoImg.url}" alt="Prévia" style="max-width:100%;max-height:52vh;border-radius:12px;border:1px solid var(--border);display:block;margin:0 auto">` : ''}</div>
<div id="ri-aviso" class="muted small mt4"></div>
<div class="fx gap6 mt12" style="justify-content:flex-end;flex-wrap:wrap">
  <button class="btn" onclick="closeM()">Fechar</button>
  <button class="btn" onclick="outraMensagem()" title="Trocar a frase de encerramento"><i class="ti ti-arrows-shuffle"></i> Outra mensagem</button>
  <button class="btn" onclick="copiarImagemResumo()"><i class="ti ti-copy"></i> Copiar imagem</button>
  <button class="btn" onclick="compartilharImagemResumo()"><i class="ti ti-share-2"></i> Compartilhar</button>
  <button class="btn btn-p" onclick="baixarImagemResumo()"><i class="ti ti-download"></i> Baixar PNG</button>
</div>`;
  }

  const txt = gerarResumo(t, o.formato, o);
  return `
<div class="mtitle"><i class="ti ti-share"></i> Resumo para postar</div>
${abas}
<div class="fx sb2 mb12" style="flex-wrap:wrap;gap:10px;align-items:center">
  <div class="fx gap6">
    <div class="chip ${o.formato === 'whatsapp' ? 'on' : ''}" onclick="setResumo('formato','whatsapp')"><i class="ti ti-brand-whatsapp"></i> WhatsApp</div>
    <div class="chip ${o.formato === 'instagram' ? 'on' : ''}" onclick="setResumo('formato','instagram')"><i class="ti ti-brand-instagram"></i> Instagram</div>
  </div>
  <div class="fx gap12" style="flex-wrap:wrap">
    ${chk('decks', 'Decks')}
    ${chk('estreantes', 'Estreantes')}
    ${o.formato === 'instagram' ? chk('hashtags', 'Hashtags') : ''}
  </div>
</div>
<textarea id="resumo-txt" style="width:100%;height:320px;font-size:13px;line-height:1.55;resize:vertical">${esc(txt)}</textarea>
<div class="muted small mt4">Dá para editar o texto antes de copiar.${o.formato === 'whatsapp' ? ' No WhatsApp, o que está entre *asteriscos* sai em negrito.' : ''}</div>
<div class="fx gap6 mt12" style="justify-content:flex-end">
  <button class="btn" onclick="closeM()">Fechar</button>
  <button class="btn" onclick="outraMensagem()" title="Trocar a frase de encerramento"><i class="ti ti-arrows-shuffle"></i> Outra mensagem</button>
  <button class="btn btn-p" onclick="copiarResumo()"><i class="ti ti-copy"></i> Copiar texto</button>
</div>`;
}
