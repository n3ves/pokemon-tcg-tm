'use strict';
// ═══ Live da loja: painel de controle (só admin) + overlay para o OBS (/overlay) ═══
// O estado fica na mesma tabela do timer online (timer_state), na linha id 'live'.
// Todo mundo pode LER (o overlay no OBS não precisa de login); só admin logado ALTERA.
// O cronômetro guarda a hora de término no relógio do servidor, então cada tela calcula o tempo sozinha.

const LIVE_ID = 'live';
const LIVE_ACOES = [['apoiador', 'Apoiador'], ['energia', 'Energia'], ['recuo', 'Recuo']];

function liveJogadorPadrao(n) {
  return { nome: `JOGADOR ${n}`, deck: '', icones: [], placar: 0, rec: { w: 0, l: 0, d: 0 }, premios: 6, acoes: { apoiador: false, energia: false, recuo: false },
    pokes: [], ativo: null, banco: [] };
}
function livePadrao() {
  return { rev: 0, por: '', cena: 'partida', formato: '43', md: 'md3', linkLive: '', competitivo: true, fundo: 'transparente', camera: false, cameraAjuste: 'preencher', rodada: 'RODADA 1', evento: '',
    j: { l: liveJogadorPadrao(1), r: liveJogadorPadrao(2) },
    timer: { total: 50 * 60, restante: 50 * 60, rodando: false, fim: 0 } };
}

const LIVE = {
  st: livePadrao(), status: 'carregando', offset: 0, iniciado: false, tmPub: null, tmTick: null,
  dev: Math.random().toString(36).slice(2, 10),
};

function liveAgora() { return Date.now() + LIVE.offset; }
function liveRestante(t = LIVE.st.timer) { return t.rodando ? (t.fim - liveAgora()) / 1000 : t.restante; }
function liveFmt(seg) {
  const neg = seg < 0, s = Math.abs(neg ? Math.floor(seg) : Math.ceil(seg));
  return (neg ? '-' : '') + String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

async function liveIniciar() {
  if (LIVE.iniciado) return;
  LIVE.iniciado = true;
  try {
    const t0 = Date.now();
    const r = await fetch(SB_URL + '/rest/v1/rpc/timer_agora', { method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' }, body: '{}' });
    if (r.ok) { const ag = Date.parse(await r.json()); if (!isNaN(ag)) LIVE.offset = ag - (t0 + Date.now()) / 2; }
  } catch (e) {}
  try {
    const r = await fetch(SB_URL + `/rest/v1/timer_state?id=eq.${LIVE_ID}&select=*`, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } });
    if (!r.ok) throw new Error(r.status);
    const row = (await r.json())[0];
    if (row?.state?.rev) liveAplicar(row, true);
    LIVE.status = 'on';
  } catch (e) { LIVE.status = 'off'; }
  if (G.view === 'live') render();
}

// chega do realtime (config.js) ou da busca inicial
function liveAplicar(row, forcar) {
  const st = row?.state;
  if (!st?.rev) return;
  if (st.por === LIVE.dev && !forcar) return;
  const conhecidas = new Set(LIVE.st.ops || []);
  const novidade = (st.ops || []).some(id => !conhecidas.has(id));
  if (!forcar && st.rev <= LIVE.st.rev && !novidade) return;
  const base = livePadrao();
  LIVE.st = { ...base, ...st, j: { l: { ...base.j.l, ...st.j?.l }, r: { ...base.j.r, ...st.j?.r } }, timer: { ...base.timer, ...st.timer } };
  // alterações feitas aqui nos últimos segundos que o outro estado não tinha: refaz por cima
  const tem = new Set(st.ops || []), agora = Date.now();
  LIVE.ops = (LIVE.ops || []).filter(o => agora - o.t < 15000);
  const faltam = LIVE.ops.filter(o => !tem.has(o.id));
  if (faltam.length) {
    faltam.forEach(o => { try { o.fn(LIVE.st); } catch (e) {} });
    LIVE.st.ops = [...(LIVE.st.ops || []), ...faltam.map(o => o.id)].slice(-80);
    LIVE.st.rev = Math.max(LIVE.st.rev + 1, Date.now()); LIVE.st.por = LIVE.dev;
    clearTimeout(LIVE.tmPub); LIVE.tmPub = setTimeout(livePublicar, 120);
  }
  if (typeof cpLimparTera === 'function') cpLimparTera(LIVE.st);
  if (G.view === 'live' || G.view === 'livedeck') render();
}

// altera o estado e publica (com um pequeno atraso para juntar cliques seguidos)
function liveMut(fn, { redesenhar = true } = {}) {
  if (!isLoggedIn()) return notify('Entre como admin para controlar a live.', 'warn');
  fn(LIVE.st);
  const id = `${LIVE.dev}.${LIVE.seq = (LIVE.seq || 0) + 1}`;
  LIVE.st.ops = [...(LIVE.st.ops || []), id].slice(-80);
  (LIVE.ops = LIVE.ops || []).push({ id, fn, t: Date.now() });
  LIVE.st.rev = Math.max(LIVE.st.rev + 1, Date.now());
  LIVE.st.por = LIVE.dev;
  if (redesenhar) render();
  clearTimeout(LIVE.tmPub);
  LIVE.tmPub = setTimeout(livePublicar, 120);
}
async function livePublicar() {
  try { await sbFetch('POST', 'timer_state', { id: LIVE_ID, state: LIVE.st }, '?on_conflict=id'); LIVE.status = 'on'; }
  catch (e) { LIVE.status = 'off'; notify('Não consegui enviar para o overlay. Confira a conexão.', 'err'); }
  const el = document.getElementById('lv-status'); if (el) el.outerHTML = liveStatusHtml();
}

// ── ações ──
const liveJ = (lado, fn) => liveMut(s => fn(s.j[lado]));
// placar da partida; ao fechar a MD3 (2 jogos) ou MD1 (1 jogo), mostra a tela de vencedor
function livePlacar(lado, d) {
  let fechou = false;
  liveMut(s => {
    const j = s.j[lado], alvo = s.md === 'md1' ? 1 : 2, antes = j.placar;
    j.placar = Math.max(0, j.placar + d);
    if (d > 0 && antes < alvo && j.placar >= alvo) { s.vencedor = lado; s.cena = 'vencedor'; s.vencCamp = liveCampanhaCampeao(s, lado); fechou = true; }
  });
  if (fechou) notify(`🏆 ${LIVE.st.j[lado].nome} venceu a partida — tela de vencedor no ar`, 'ok');
}
// Campanha do campeão no torneio (V-D-E), já contando esta vitória
function liveCampanhaCampeao(s, lado) {
  const rec = s.j[lado].rec || { w: 0, l: 0, d: 0 };
  const out = { lado, w: (rec.w || 0) + 1, l: rec.l || 0, d: rec.d || 0 };
  const m = s.mesa, t = m && G.tours.find(x => x.id === m.tour);
  if (t) {
    try {
      const pid = lado === 'l' ? m.p1 : m.p2;
      const rounds = t.rounds.map(r => ({ ...r, pairings: r.pairings.map((p, i) => r.number === m.rodada && i === m.idx ? { ...p, result: pid === p.p1 ? R.P1 : R.P2 } : p) }));
      const c = liveCampanha({ rounds }, pid, m.rodada + 1);
      Object.assign(out, { w: c.w, l: c.l, d: c.d });
    } catch (e) {}
  }
  if (!(s.evento || t) && !(rec.w || rec.l || rec.d)) return null;   // sem torneio e sem campanha: não mostra
  return out;
}
function liveRec(lado, k, d) { liveJ(lado, j => { j.rec[k] = Math.max(0, j.rec[k] + d); }); }
function livePremio(lado, i) { liveJ(lado, j => { j.premios = Math.min(6 - (j.pen || 0), i < j.premios ? i : i + 1); }); }
// Penalidade Prize Card / Double Prize Card: os últimos prêmios ficam em vermelho. Ninguém pega a carta,
// só deixam de contar — o jogador precisa pegar menos prêmios. n < 0 desfaz.
function livePenalidade(lado, n) {
  liveMut(s => {
    const j = s.j[lado]; j.pen = j.pen || 0;
    if (n > 0) { const k = Math.min(n, j.premios); j.premios -= k; j.pen += k; s.penEm = { lado, n: k, em: liveAgora() }; }
    else { const k = Math.min(-n, j.pen); j.pen -= k; j.premios += k; }
  });
}
// Prize loss / ajuste: n negativo = pegou prêmios (restam menos); positivo = devolve
function livePremioAjuste(lado, n) { liveJ(lado, j => { j.premios = Math.max(0, Math.min(6, j.premios + n)); }); }
function livePremioMenos(lado) { liveJ(lado, j => { j.premios = Math.max(0, j.premios - 1); }); }
function liveAcao(lado, a) { liveJ(lado, j => { j.acoes[a] = !j.acoes[a]; }); }
// Fim do turno: limpa ações e habilidades de quem jogou, libera o Estádio e passa a vez para o outro lado
function liveFimTurno(lado) {
  liveMut(s => {
    const j = s.j[lado];
    j.acoes = { apoiador: false, energia: false, recuo: false };
    [j.ativo, ...(j.banco || [])].forEach(sl => { if (sl) sl.habUsada = false; });
    if (s.estadio) s.estadio.usado = false;
    s.vez = lado === 'l' ? 'r' : 'l';
  });
}
// De quem é a vez (aparece como um brilho correndo na lateral do painel no overlay)
function liveVez(lado) { liveMut(s => { s.vez = s.vez === lado ? '' : lado; }); }
function liveTrocarVez() { liveMut(s => { s.vez = s.vez === 'l' ? 'r' : 'l'; }); }
// Estádio com efeito "uma vez durante o seu turno": marca como usado até o fim do turno
function liveEstadioUsar() { liveMut(s => { if (!s.estadio) return; s.estadio.usado = !s.estadio.usado; s.estadio.usadoEm = s.estadio.usado ? liveAgora() : 0; }); }
function liveNome(lado, v) { liveMut(s => { s.j[lado].nome = v.toUpperCase(); }, { redesenhar: false }); }
function liveDeck(lado, v) {
  liveMut(s => { s.j[lado].deck = v; s.j[lado].icones = typeof deckIcons === 'function' ? deckIcons(v) : []; }, { redesenhar: false });
}
function liveRodada(v) { liveMut(s => { s.rodada = v.toUpperCase(); }, { redesenhar: false }); }
function liveSet(k, v) { liveMut(s => { s[k] = v; }); }
function liveTrocarLados() { liveMut(s => { [s.j.l, s.j.r] = [s.j.r, s.j.l]; if (s.vez) s.vez = s.vez === 'l' ? 'r' : 'l'; }); }

function liveTimerPlay() {
  liveMut(s => {
    const t = s.timer;
    if (t.rodando) { t.restante = liveRestante(t); t.rodando = false; }
    else { t.fim = liveAgora() + t.restante * 1000; t.rodando = true; }
  });
}
function liveTimerReset() { liveMut(s => { Object.assign(s.timer, { rodando: false, restante: s.timer.total }); }); }
function liveTimerPreset(min) { liveMut(s => { s.timer = { total: min * 60, restante: min * 60, rodando: false, fim: 0 }; }); }
function liveTimerAjuste(seg) { liveMut(s => { const t = s.timer; if (t.rodando) t.fim += seg * 1000; else t.restante = Math.max(0, t.restante + seg); }); }

function liveNovaPartida() {
  if (!confirm('Começar nova partida? Placar, prêmios, V/D/E, ações e cronômetro voltam ao início. Nomes e rodada ficam.')) return;
  liveMut(s => {
    ['l', 'r'].forEach(l => Object.assign(s.j[l], { placar: 0, premios: 6, rec: { w: 0, l: 0, d: 0 }, acoes: { apoiador: false, energia: false, recuo: false }, pen: 0, ativo: null, banco: [] }));
    s.judge = { on: false };
    s.timer = { ...s.timer, restante: s.timer.total, rodando: false, fim: 0 };
    s.estadio = null;
  });
}
function liveNovoJogo() {   // entre os jogos de uma MD3: só prêmios e ações
  liveMut(s => { ['l', 'r'].forEach(l => Object.assign(s.j[l], { premios: 6, pen: 0, acoes: { apoiador: false, energia: false, recuo: false }, ativo: null, banco: [] })); s.estadio = null; s.vez = ''; });
}

// ── Mesa do torneio: puxa nomes, decks e campanha até a rodada atual ──
function liveMesasDisponiveis() {
  const out = [];
  G.tours.filter(t => t.status === 'rounds' && t.rounds?.length).forEach(t => {
    const r = t.rounds[t.rounds.length - 1];
    r.pairings.forEach((m, i) => {
      if (m.isBye || !m.p2) return;
      const p1 = t.players.find(p => p.id === m.p1), p2 = t.players.find(p => p.id === m.p2);
      if (p1 && p2) out.push({ k: `${t.id}|${r.number}|${i}`, label: `${t.name} · Rodada ${r.number} · Mesa ${m.table || i + 1}: ${p1.name} × ${p2.name}` });
    });
  });
  return out;
}
function liveCampanha(t, pid, ateRodada) {
  const rec = { w: 0, l: 0, d: 0 };
  t.rounds.filter(r => r.number < ateRodada).forEach(r => r.pairings.forEach(m => {
    if (m.p1 !== pid && m.p2 !== pid) return;
    if (m.isBye || m.result === R.BYE) { rec.w++; return; }
    const eu = m.p1 === pid ? R.P1 : R.P2;
    if (m.result === eu) rec.w++;
    else if (m.result === R.TIE) rec.d++;
    else if (m.result) rec.l++;
  }));
  return rec;
}
function liveCarregarMesa(chave) {
  if (!chave) return;
  const [tid, num, idx] = chave.split('|');
  const t = G.tours.find(x => x.id === tid), r = t?.rounds.find(x => String(x.number) === num), m = r?.pairings[+idx];
  if (!m) return;
  const montar = pid => {
    const p = t.players.find(x => x.id === pid);
    return { ...liveJogadorPadrao(1), nome: p.name.toUpperCase(), deck: p.deckArchetype || '',
      icones: p.deckArchetype && typeof deckIcons === 'function' ? deckIcons(p.deckArchetype) : [], rec: liveCampanha(t, pid, r.number),
      pokes: livePokesDaLista(p.deckList), treinos: typeof cpTreinosDaLista === 'function' ? cpTreinosDaLista(p.deckList) : [] };
  };
  liveMut(s => {
    s.j = { l: montar(m.p1), r: montar(m.p2) };
    s.rodada = `RODADA ${r.number}`;
    s.evento = t.name;
    s.tourId = t.id;
    s.mesa = { tour: t.id, rodada: r.number, idx: +idx, p1: m.p1, p2: m.p2 };
    s.timer = { ...s.timer, restante: s.timer.total, rodando: false, fim: 0 };
  });
  notify('Mesa carregada no overlay', 'ok');
}

// ── Campo: Pokémon Ativo e Banco ──
// slot = { nome, set, num, hpMax, dano }; posição -1 = Ativo, 0..4 = Banco
function livePokesDaLista(txt) {
  if (!txt || typeof simLerLista !== 'function') return [];
  const vistos = new Set();
  return simLerLista(txt).filter(c => c.tipo === 'pokemon').map(c => ({ nome: c.nome, set: c.set, num: c.num }))
    .filter(c => { const k = `${c.nome}|${c.set}|${c.num}`; if (vistos.has(k)) return false; vistos.add(k); return true; });
}
function liveSetLista(lado, txt) { liveMut(s => { s.j[lado].pokes = livePokesDaLista(txt); }); }
const _lvHpMem = (() => { try { return JSON.parse(localStorage.getItem('zardHpMax') || '{}'); } catch (e) { return {}; } })();
const _lvChave = c => `${c.nome}|${c.set || ''}|${c.num || ''}`;
function _lvSlot(j, i) { return i < 0 ? j.ativo : j.banco[i]; }
function _lvPremiosValor(nome) { return /\bmega\b/i.test(nome) && /\bex\b/i.test(nome) ? 3 : /\bVMAX\b/.test(nome) ? 3 : /\b(ex|EX|V|VSTAR|GX)\b/.test(nome) ? 2 : 1; }

function liveColocar(lado, onde, valor) {   // onde: -1 = Ativo, 'banco' = novo no Banco
  if (valor === '') return;
  const j = LIVE.st.j[lado];
  let c;
  if (valor === '__outro') {
    const nome = prompt('Nome do Pokémon:'); if (!nome) return render();
    c = { nome: nome.trim(), set: '', num: '' };
  } else c = { ...j.pokes[+valor] };
  if (!c?.nome) return;
  c.hpMax = _lvHpMem[_lvChave(c)] || 0; c.dano = 0;
  liveMut(s => { const jj = s.j[lado]; if (onde === -1) jj.ativo = c; else if (jj.banco.length < 5) jj.banco.push(c); });
}
function liveHpMax(lado, i, v) {
  const n = Math.max(0, parseInt(v, 10) || 0);
  liveMut(s => { const sl = _lvSlot(s.j[lado], i); if (!sl) return; sl.hpMax = n; _lvHpMem[_lvChave(sl)] = n; });
  try { localStorage.setItem('zardHpMax', JSON.stringify(_lvHpMem)); } catch (e) {}
}
function liveDano(lado, i, d) { liveMut(s => { const sl = _lvSlot(s.j[lado], i); if (sl) sl.dano = Math.max(0, (sl.dano || 0) + d); }); }
function liveCurar(lado, i) { liveMut(s => { const sl = _lvSlot(s.j[lado], i); if (sl) sl.dano = 0; }); }
function liveRemoverSlot(lado, i) { liveMut(s => { const j = s.j[lado]; if (i < 0) j.ativo = null; else j.banco.splice(i, 1); }); }
// Nocaute: sai do campo e o oponente pega os prêmios (1, 2 para ex/V, 3 para Mega ex/VMAX)
function liveNocaute(lado, i) {
  const sl = _lvSlot(LIVE.st.j[lado], i); if (!sl) return;
  const n = _lvPremiosValor(sl.nome), op = lado === 'l' ? 'r' : 'l';
  liveMut(s => { const j = s.j[lado]; if (i < 0) j.ativo = null; else j.banco.splice(i, 1); s.j[op].premios = Math.max(0, s.j[op].premios - n); });
  notify(`${sl.nome} nocauteado — ${LIVE.st.j[op].nome} pega ${n} prêmio${n > 1 ? 's' : ''}`, 'info');
}
// Banco → Ativo (troca com o Ativo atual, se houver)
function livePromover(lado, i) {
  liveMut(s => { const j = s.j[lado], b = j.banco[i]; if (!b) return; if (j.ativo) j.banco[i] = j.ativo; else j.banco.splice(i, 1); j.ativo = b; });
}

function liveCampoHtml(lado) {
  const j = LIVE.st.j[lado];
  const opcoes = sel => `${j.pokes.map((c, k) => `<option value="${k}">${esc(c.nome)}${c.set ? ` · ${esc(c.set)} ${esc(c.num)}` : ''}</option>`).join('')}<option value="__outro">Outro (digitar)…</option>`;
  const linha = (sl, i) => {
    const hp = sl.hpMax ? Math.max(0, sl.hpMax - (sl.dano || 0)) : null;
    const u = typeof simImgUrls === 'function' ? simImgUrls(sl)[0] : '';
    return `<div class="lv-slot ${i < 0 ? 'ativo' : ''}">
      <div class="lv-slot-img">${u ? `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</div>
      <div class="lv-slot-info">
        <div class="lv-slot-nome">${i < 0 ? '<span class="lv-pill">ATIVO</span>' : ''}${esc(sl.nome)}</div>
        <div class="lv-slot-hp">
          <label title="HP máximo (fica guardado para a próxima vez)">HP <input type="number" min="0" step="10" value="${sl.hpMax || ''}" placeholder="?" onchange="liveHpMax('${lado}',${i},this.value)"></label>
          <b class="${hp !== null && hp <= sl.hpMax / 4 ? 'baixo' : ''}">${hp !== null ? `${hp}/${sl.hpMax}` : sl.dano ? `−${sl.dano}` : ''}</b>
        </div>
        <div class="lv-slot-bt">
          <button onclick="liveDano('${lado}',${i},-10)" title="Curar 10">−10</button>
          ${[10, 30, 50, 100].map(d => `<button onclick="liveDano('${lado}',${i},${d})">+${d}</button>`).join('')}
          <button onclick="liveCurar('${lado}',${i})" title="Curar tudo">♥</button>
          ${i >= 0 ? `<button onclick="livePromover('${lado}',${i})" title="Mover para o Ativo">↑ Ativo</button>` : ''}
          <button class="ko" onclick="liveNocaute('${lado}',${i})" title="Nocaute: sai do campo e o oponente pega os prêmios">KO</button>
          <button onclick="liveRemoverSlot('${lado}',${i})" title="Tirar do campo sem nocaute">×</button>
        </div>
      </div>
    </div>`;
  };
  return `
    <div class="lv-lbl">Campo</div>
    ${j.ativo ? linha(j.ativo, -1) : `<select class="lv-add" onchange="liveColocar('${lado}',-1,this.value)"><option value="">+ Pokémon Ativo…</option>${opcoes()}</select>`}
    ${j.banco.map((b, i) => linha(b, i)).join('')}
    ${j.banco.length < 5 ? `<select class="lv-add" onchange="liveColocar('${lado}','banco',this.value)"><option value="">+ Banco (${j.banco.length}/5)…</option>${opcoes()}</select>` : ''}
    <details class="lv-lista" ${j.pokes.length ? '' : 'open'}><summary>${j.pokes.length ? `${j.pokes.length} Pokémon da lista` : 'Colar a lista do jogador (para escolher os Pokémon)'}</summary>
      <textarea placeholder="Pokémon: 19&#10;4 Dreepy TWM 128&#10;…" onchange="liveSetLista('${lado}',this.value)"></textarea></details>`;
}

// ── Estatísticas do jogador na loja (aparecem no overlay) ──
function _lvAcharJogador(gid, nome) {
  const n = String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return G.players.find(p => gid && (p.id === gid || p.playerId === gid))
    || G.players.find(p => p.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim() === n) || null;
}
function liveInfo(gp) {
  if (!gp || typeof calcElo !== 'function') return null;
  const rt = calcElo(), meu = rt[gp.playerId] || rt[gp.id];
  if (!meu || !meu.games) return null;
  const classif = G.players.map(p => ({ id: p.id, r: rt[p.playerId] || rt[p.id] })).filter(x => x.r && x.r.games >= 10).sort((a, b) => b.r.rating - a.r.rating);
  const pos = classif.findIndex(x => x.id === gp.id);
  const ids = new Set([gp.id, gp.playerId].filter(Boolean));
  const fin = G.tours.filter(t => t.status === 'finished');
  const torneios = fin.filter(t => t.players.some(p => ids.has(p.gid))).length;
  const titulos = typeof ordemFinal === 'function' ? fin.filter(t => { const c = ordemFinal(t)[0]; return c && ids.has(c.gid); }).length : 0;
  return { posicao: pos >= 0 ? pos + 1 : 0, elo: Math.round(meu.rating), wr: Math.round(meu.w / meu.games * 100), torneios, titulos };
}
function liveVincular(lado, nome) {
  const gp = _lvAcharJogador(null, nome);
  liveMut(s => { s.j[lado].info = liveInfo(gp); if (gp && !s.j[lado].deck) { /* mantém o deck digitado */ } });
}
function liveInfoHtml(lado) {
  const inf = LIVE.st.j[lado].info;
  return `<div class="lv-lbl">No overlay: na ZardPoint</div>
    ${inf ? `<div class="lv-info">${[[inf.posicao ? '#' + inf.posicao : '—', 'ranking'], [inf.elo, 'ELO'], [inf.wr + '%', 'win rate'], [inf.titulos || inf.torneios, inf.titulos ? 'títulos' : 'torneios']]
      .map(([v, t]) => `<div><b>${esc(v)}</b><span>${t}</span></div>`).join('')}
      <button class="btn btn-xs" title="Tirar do overlay" onclick="liveMut(s=>{s.j['${lado}'].info=null})">×</button></div>`
    : `<div class="muted small" style="text-align:center">Digite um nome cadastrado (ou carregue a mesa) para mostrar ranking, ELO e títulos.</div>`}`;
}

// ── Cenas do overlay ──
const LIVE_CENAS = [['inicio', '🎬', 'Já vai começar'], ['preparo', '⏳', 'Preparação'], ['partida', '🎮', 'Partida'], ['vencedor', '🏆', 'Vencedor'], ['intervalo', '☕', 'Intervalo'], ['fim', '👋', 'Fim da live']];
function liveCena(c) { liveMut(s => { s.cena = c; }); }

// ── Revisão pelo Judge: aviso no centro da tela do overlay ──
function liveJudge() { liveMut(s => { s.judge = s.judge?.on ? { on: false } : { on: true, em: liveAgora() }; }); }

// ── Tela de intervalo (entre as partidas) ──
// intervalo = { msg, tabela: [{ pos, nome, rec, pts, deck }], tabelaEvento }
function liveIntervalo(fn) { liveMut(s => { s.intervalo = s.intervalo || {}; fn(s.intervalo, s); }); }
function liveIntervaloTabela(tid) {
  if (!tid) return liveIntervalo(iv => { iv.tabela = []; iv.tabelaEvento = ''; });
  const t = G.tours.find(x => x.id === tid); if (!t || typeof getStandings !== 'function') return;
  const st = getStandings(t.players, t.rounds).slice(0, 8);
  liveIntervalo(iv => {
    iv.tourId = t.id;
    iv.tabelaEvento = t.name;
    iv.tabela = st.map((p, i) => ({ pos: i + 1, nome: p.name, rec: `${p.w}-${p.l}-${p.t}`, pts: p.mp, deck: p.deckArchetype || '' }));
  });
  notify('Classificação enviada para a tela de intervalo', 'ok');
}
function liveIntervaloHtml() {
  const s = LIVE.st, iv = s.intervalo || {};
  const tours = [...G.tours].filter(t => t.rounds?.length).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 12);
  const tidPadrao = iv.tourId || s.tourId || tours[0]?.id || '';
  return `<details class="card lv-intervalo mb16" ${s.cena === 'intervalo' ? 'open' : ''}>
    <summary><b>☕ Tela de intervalo</b> <span class="muted small">— entre as partidas: mensagem, última partida e classificação</span></summary>
    <div class="lv-iv-grid">
      <label>Mensagem<input value="${esc(iv.msg ?? '')}" placeholder="A próxima partida começa em instantes" onchange="liveIntervalo(iv=>{iv.msg=this.value})"></label>
      <label>Classificação <span class="muted small">(top 8, foto do momento em que você envia)</span>
        <div class="fx gap6"><select id="lv-iv-tour" style="flex:1;min-width:0">${tours.map(t => `<option value="${esc(t.id)}" ${t.id === tidPadrao ? 'selected' : ''}>${esc(t.name)}${t.date ? ' · ' + esc(String(t.date).slice(0, 10).split('-').reverse().join('/')) : ''}</option>`).join('') || '<option value="">Nenhum torneio com rodadas</option>'}</select>
          <button class="btn btn-sm btn-p" ${tours.length ? '' : 'disabled'} onclick="liveIntervaloTabela(document.getElementById('lv-iv-tour').value)">${iv.tabela?.length ? 'Atualizar' : 'Mostrar'}</button>
          ${iv.tabela?.length ? `<button class="btn btn-sm" onclick="liveIntervaloTabela('')" title="Tirar a classificação da tela">×</button>` : ''}</div>
        ${iv.tabela?.length ? `<span class="muted small">Na tela: ${esc(iv.tabelaEvento || '')} — 1º ${esc(iv.tabela[0].nome)}</span>` : ''}</label>
    </div>
  </details>`;
}
function liveCenasHtml(deck) {
  const atual = LIVE.st.cena || 'partida';
  return LIVE_CENAS.map(([id, ic, rot]) => `<button class="${deck ? 'lvd-t ' : ''}lv-cena ${atual === id ? 'on' : ''}" onclick="${deck ? `lvdToque(()=>liveCena('${id}'))` : `liveCena('${id}')`}">
    <span>${ic}</span>${rot}</button>`).join('');
}

// patrocínio de cada lado: { logo: url da imagem, nome }
function livePatro(lado, campo, valor) {
  liveMut(s => {
    s.patro = s.patro || { l: {}, r: {} };
    if (campo === null) s.patro[lado] = {};
    else s.patro[lado] = { ...(s.patro[lado] || {}), [campo]: String(valor || '').trim() };
  });
}

function liveCopiarLink() {
  const url = location.origin + '/overlay';
  navigator.clipboard?.writeText(url).then(() => notify('Link do overlay copiado', 'ok')).catch(() => notify(url, 'info'));
}

// ── Tela ──
function liveStatusHtml() {
  const on = LIVE.status === 'on';
  return `<span id="lv-status" class="lv-status ${on ? 'on' : LIVE.status === 'off' ? 'off' : ''}"><span></span>${on ? 'Overlay ao vivo' : LIVE.status === 'off' ? 'Sem conexão' : 'Embaralhando…'}</span>`;
}

function liveTimerHtml() {
  const seg = liveRestante();
  return `<div id="lv-timer" class="lv-timer ${seg < 0 ? 'over' : seg <= 300 ? 'warn' : ''}">${liveFmt(seg)}</div>`;
}
function liveTick() {
  if (G.view !== 'live' && G.view !== 'livedeck') { clearInterval(LIVE.tmTick); LIVE.tmTick = null; return; }
  const el = document.getElementById('lv-timer'); if (!el) return;
  const seg = liveRestante();
  el.textContent = liveFmt(seg);
  el.className = 'lv-timer ' + (seg < 0 ? 'over' : seg <= 300 ? 'warn' : '');
}

function renderLive() {
  if (!isLoggedIn()) return `
<h1 class="mb8">Live da loja</h1>
<div class="card empty" style="padding:32px"><i class="ti ti-lock" style="font-size:28px"></i>
  <div class="mt8">Área do admin. Entre para controlar o overlay da live.</div>
  <button class="btn btn-p btn-sm mt12" onclick="G.modal={type:'login'};render()"><i class="ti ti-lock"></i> Entrar</button></div>`;
  liveIniciar();
  if (!LIVE.tmTick) LIVE.tmTick = setInterval(liveTick, 250);
  const s = LIVE.st, mesas = liveMesasDisponiveis();
  const decks = [...new Set(G.tours.flatMap(t => t.players.map(p => p.deckArchetype)).filter(Boolean))].sort();

  const jogador = lado => {
    const j = s.j[lado];
    return `<div class="card lv-pl lv-${lado} ${s.vez === lado ? 'lv-na-vez' : ''}">
      <div class="lv-pl-head"><span class="lv-tag">${lado === 'l' ? '← ESQUERDA' : 'DIREITA →'}</span>
        <button class="btn btn-xs lv-vez ${s.vez === lado ? 'on' : ''}" onclick="liveVez('${lado}')" title="Marca de quem é a vez (brilho na lateral do overlay)">${s.vez === lado ? '▶ Jogando agora' : 'É a vez dele'}</button>
        ${(j.icones || []).length && typeof deckIconsHtml === 'function' ? deckIconsHtml(j.deck, { size: 24 }) : ''}</div>
      <input class="lv-nome" list="lv-jogadores" value="${esc(j.nome)}" oninput="liveNome('${lado}',this.value)" onkeydown="if(event.key==='Enter')this.blur()" placeholder="NOME">
      <input class="lv-deck" list="lv-decks" value="${esc(j.deck)}" onchange="liveDeck('${lado}',this.value);render()" placeholder="Deck (opcional)">
      <div class="lv-lbl">Prêmios restantes</div>
      <div class="lv-premios">${[0, 1, 2, 3, 4, 5].map(i => { const pn = j.pen || 0; return i < pn ? '<span class="pen" title="Penalidade: Prize Card"></span>'
          : `<span class="${i < pn + j.premios ? 'on' : ''}" onclick="livePremio('${lado}',${i - pn})"></span>`; }).join('')}
        <b>${j.premios}</b></div>
      <div class="lv-pen">
        <span title="Penalidade: os prêmios ficam em vermelho e deixam de contar (ninguém pega a carta)">Penalidade</span>
        <button class="btn btn-xs" onclick="livePenalidade('${lado}',1)" title="Prize Card (−1)">Prize Card</button>
        <button class="btn btn-xs lv-pen-2" onclick="livePenalidade('${lado}',2)">Double Prize Card</button>
        ${j.pen ? `<button class="btn btn-xs" onclick="livePenalidade('${lado}',-1)" title="Desfazer 1">↩︎ desfazer</button>` : ''}</div>
      <div class="lv-prem-aj" title="Prize loss / ajuste: tira ou coloca vários prêmios de uma vez">
        <span>Pegou</span>${[1, 2, 3, 4].map(n => `<button class="btn btn-xs" onclick="livePremioAjuste('${lado}',-${n})">−${n}</button>`).join('')}
        <span>Devolver</span>${[1, 2, 4].map(n => `<button class="btn btn-xs" onclick="livePremioAjuste('${lado}',${n})">+${n}</button>`).join('')}</div>
      <div class="lv-lbl">Placar da partida</div>
      <div class="lv-placar"><button class="btn" onclick="livePlacar('${lado}',-1)">−</button><b>${j.placar}</b><button class="btn btn-p" onclick="livePlacar('${lado}',1)">+</button></div>
      <div class="lv-lbl">Campanha (V / D / E)</div>
      <div class="lv-rec">${[['w', 'V', 'ok'], ['l', 'D', 'err'], ['d', 'E', '']].map(([k, rot, cor]) => `
        <div><b class="${cor}">${j.rec[k]}</b><div class="fx gap4"><button class="btn btn-xs" onclick="liveRec('${lado}','${k}',-1)">−</button><button class="btn btn-xs" onclick="liveRec('${lado}','${k}',1)">+${rot}</button></div></div>`).join('')}</div>
      ${typeof cpCampoHtml === 'function' ? cpCampoHtml(lado) + cpDestaqueHtml(lado) : ''}
      <div class="lv-lbl">Ações do turno</div>
      <div class="lv-acoes">${LIVE_ACOES.map(([k, rot]) => `<button class="${j.acoes[k] ? 'on' : ''}" onclick="liveAcao('${lado}','${k}')">${rot}</button>`).join('')}</div>
      <button class="btn btn-sm mt8" style="width:100%" onclick="liveFimTurno('${lado}')"><i class="ti ti-player-track-next"></i> Fim do turno (limpa ações e passa a vez)</button>
    </div>`;
  };

  return `
<div class="fx mb16" style="align-items:flex-end;gap:12px;flex-wrap:wrap">
  <div style="flex:1;min-width:220px">
    <h1 class="mb4">Live da loja</h1>
    <div class="muted small">Controle o overlay da transmissão. Tudo aparece na hora na tela do OBS.</div>
  </div>
  ${liveStatusHtml()}
  <div class="fx gap6">
    <button class="btn btn-sm" onclick="nav('livedeck')"><i class="ti ti-device-mobile"></i> Modo Stream Deck</button>
    <button class="btn btn-sm" onclick="liveCopiarLink()"><i class="ti ti-link"></i> Copiar link do overlay</button>
    <a class="btn btn-sm btn-p" href="/overlay" target="_blank" rel="noopener"><i class="ti ti-external-link"></i> Abrir overlay</a>
  </div>
</div>

<div class="lv-cenas mb12">${liveCenasHtml()}</div>
${liveIntervaloHtml()}
<div class="lv-mesa mb16">
  ${mesas.length ? `<select onchange="liveCarregarMesa(this.value);this.value=''">
    <option value="">📋 Carregar mesa de um torneio em andamento…</option>
    ${mesas.map(m => `<option value="${esc(m.k)}">${esc(m.label)}</option>`).join('')}</select>` : `<div class="muted small">Quando houver torneio em andamento, dá para carregar a mesa direto daqui.</div>`}
</div>

<datalist id="lv-jogadores">${G.players.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>
<datalist id="lv-decks">${decks.map(d => `<option value="${esc(d)}">`).join('')}</datalist>
<div class="lv-grid">
  ${jogador('l')}
  <div class="card lv-centro">
    <input class="lv-rodada" value="${esc(s.rodada)}" oninput="liveRodada(this.value)" onkeydown="if(event.key==='Enter')this.blur()" placeholder="RODADA 1 / TOP 8">
    <input class="lv-evento" value="${esc(s.evento || '')}" oninput="liveMut(st=>{st.evento=this.value},{redesenhar:false})" onkeydown="if(event.key==='Enter')this.blur()" placeholder="Nome do evento (opcional)">
    ${liveTimerHtml()}
    <div class="fx gap6" style="justify-content:center">
      <button class="btn btn-p lv-big" onclick="liveTimerPlay()">${s.timer.rodando ? '<i class="ti ti-player-pause"></i> Pausar' : '<i class="ti ti-player-play"></i> Iniciar'}</button>
      <button class="btn lv-big" onclick="liveTimerReset()"><i class="ti ti-rotate"></i> Zerar</button>
    </div>
    <div class="fx gap6 mt8" style="justify-content:center;flex-wrap:wrap">
      <button class="btn btn-sm" onclick="liveTimerAjuste(-60)">−1 min</button>
      ${[50, 30, 25].map(m => `<button class="btn btn-sm ${s.timer.total === m * 60 ? 'btn-p' : ''}" onclick="liveTimerPreset(${m})">${m} min</button>`).join('')}
      <button class="btn btn-sm" onclick="liveTimerAjuste(60)">+1 min</button>
    </div>
    <button class="btn lv-judge ${s.judge?.on ? 'on' : ''}" onclick="liveJudge()" title="Mostra o aviso no centro do overlay (tecla J)">${s.judge?.on ? '⚖️ Revisão em andamento — tirar aviso' : '⚖️ Revisão pelo Judge'}</button>
    ${typeof cpEstadioHtml === 'function' ? cpEstadioHtml() : ''}
    <div class="sep"></div>
    <button class="btn btn-sm" style="width:100%" onclick="liveNovoJogo()"><i class="ti ti-cards"></i> Próximo jogo da MD3 <span class="muted small">(prêmios e ações)</span></button>
    <button class="btn btn-sm mt8 lv-perigo" style="width:100%" onclick="liveNovaPartida()"><i class="ti ti-refresh"></i> Nova partida</button>
  </div>
  ${jogador('r')}
</div>

<div class="card mt16 lv-atalhos">
  <div class="lv-lbl mb8">Atalhos de teclado</div>
  <div>${[['Q', 'Esq. — tira prêmio'], ['W', 'Esq. — placar +1'], ['S', 'Esq. — placar −1'], ['O', 'Dir. — tira prêmio'], ['I', 'Dir. — placar +1'], ['K', 'Dir. — placar −1'], ['T', 'Passa a vez'], ['E', 'Usar o Estádio'], ['J', 'Revisão pelo Judge'], ['Espaço', 'Cronômetro iniciar/pausar'], ['←', 'Cronômetro zerar']]
    .map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('')}</div>
  <div class="muted small mt12"><b>No OBS:</b> Fonte → Navegador → cole o link do overlay, 1920 × 1080. Com "Fundo transparente" ligado, deixe o overlay acima da câmera.</div>
</div>

<div class="card mt16 lv-config">
  <h3 class="mb12"><i class="ti ti-settings"></i> Configurações</h3>
  <div class="lv-toggles">
    <label><input type="checkbox" ${s.competitivo ? 'checked' : ''} onchange="liveSet('competitivo',this.checked)"> Modo competitivo <span class="muted small">(desligado = só nomes e cronômetro)</span></label>
    <label><input type="checkbox" ${s.fundo === 'transparente' ? 'checked' : ''} onchange="liveSet('fundo',this.checked?'transparente':'escuro')"> Fundo transparente <span class="muted small">(para pôr por cima da câmera no OBS)</span></label>
    <label><input type="checkbox" ${s.camera ? 'checked' : ''} onchange="liveSet('camera',this.checked)"> Câmera do computador do overlay</label>
    ${s.camera ? `<label>Enquadramento <select style="width:auto" onchange="liveSet('cameraAjuste',this.value)">
      <option value="preencher" ${s.cameraAjuste !== 'inteira' ? 'selected' : ''}>Preencher o quadrado</option>
      <option value="inteira" ${s.cameraAjuste === 'inteira' ? 'selected' : ''}>Imagem inteira (com faixas)</option></select></label>` : ''}
    <label>Partida <select style="width:auto" onchange="liveSet('md',this.value)">
      <option value="md3" ${s.md !== 'md1' ? 'selected' : ''}>MD3 (vence com 2)</option>
      <option value="md1" ${s.md === 'md1' ? 'selected' : ''}>MD1 (vence com 1)</option></select></label>
    <label>Câmera <select style="width:auto" onchange="liveSet('formato',this.value)">
      <option value="43" ${s.formato !== 'quadrado' ? 'selected' : ''}>4:3 — 1440×1080 em 240,0</option>
      <option value="quadrado" ${s.formato === 'quadrado' ? 'selected' : ''}>Quadrada — 1080×1080 em 420,0</option></select></label>
    <label><input type="checkbox" ${s.destaqueAuto !== false ? 'checked' : ''} onchange="cpDestaqueAuto(this.checked)"> Carta em destaque some sozinha após 10 s</label>
    <button class="btn btn-sm" onclick="liveTrocarLados()"><i class="ti ti-arrows-exchange"></i> Trocar lados</button>
  </div>
  <div class="lv-som">
    <label><input type="checkbox" ${s.som !== false ? 'checked' : ''} onchange="liveSet('som',this.checked)"> 🔊 Som nas transições</label>
    <input type="range" min="0" max="100" step="5" value="${s.volume ?? 70}" ${s.som === false ? 'disabled' : ''} onchange="liveSet('volume',+this.value)" title="Volume">
    <span class="muted small">${s.volume ?? 70}%</span>
    <button class="btn btn-xs" ${s.som === false ? 'disabled' : ''} onclick="liveSet('testeSom',Date.now())">▶ Testar som</button>
    <span class="muted small">No OBS, marque "Controlar áudio via OBS" na fonte do overlay.</span>
  </div>
  <div class="lv-som">
    <label><input type="checkbox" ${s.musica ? 'checked' : ''} onchange="liveSet('musica',this.checked)"> 🎵 Música 8-bit de fundo</label>
    <input type="range" min="0" max="100" step="5" value="${s.musicaVol ?? 35}" ${s.musica ? '' : 'disabled'} onchange="liveSet('musicaVol',+this.value)" title="Volume da música">
    <span class="muted small">${s.musicaVol ?? 35}%</span>
    <label class="muted small">Durante a partida
      <input type="range" min="0" max="60" step="2" value="${s.musicaVolPartida ?? 12}" ${s.musica ? '' : 'disabled'} onchange="liveSet('musicaVolPartida',+this.value)" title="Volume da música enquanto rola a partida"></label>
    <span class="muted small">${s.musicaVolPartida ?? 12}%</span>
  </div>
  <div class="lv-lbl" style="text-align:left;margin-top:16px">Patrocínios <span class="muted" style="text-transform:none;letter-spacing:0;font-weight:400">— link da imagem da logo (PNG com fundo transparente fica melhor)</span></div>
  <div class="lv-patros">${['l', 'r'].map(l => { const p = s.patro?.[l] || {}; return `
    <div class="lv-patro">
      <div class="lv-patro-prev">${p.logo ? `<img src="${esc(p.logo)}" alt="" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{textContent:'link inválido'}))">` : `<span>${l === 'l' ? 'Esquerda' : 'Direita'}</span>`}</div>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px">
        <input placeholder="https://…/logo.png" value="${esc(p.logo || '')}" onchange="livePatro('${l}','logo',this.value)">
        <div class="fx gap6"><input style="flex:1" placeholder="Nome (aparece se não tiver logo)" value="${esc(p.nome || '')}" onchange="livePatro('${l}','nome',this.value)">
          ${p.logo || p.nome ? `<button class="btn btn-xs" title="Tirar" onclick="livePatro('${l}',null)">×</button>` : ''}</div>
      </div>
    </div>`; }).join('')}</div>
</div>`;
}

document.addEventListener('keydown', e => {
  if (G.view !== 'live' || G.modal || !isLoggedIn()) return;
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
  const k = e.key.toLowerCase();
  const mapa = { q: () => livePremioMenos('l'), w: () => livePlacar('l', 1), s: () => livePlacar('l', -1),
    o: () => livePremioMenos('r'), i: () => livePlacar('r', 1), k: () => livePlacar('r', -1), t: liveTrocarVez, e: liveEstadioUsar, j: liveJudge };
  if (mapa[k]) { mapa[k](); return; }
  if (e.code === 'Space') { e.preventDefault(); liveTimerPlay(); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); liveTimerReset(); }
});


// ═══ Modo Stream Deck: botões grandes para o celular durante a partida (/live/deck) ═══
function lvdToque(fn) { try { navigator.vibrate?.(12); } catch (e) {} fn(); }
let _lvdWake = null;
async function lvdManterTela() {
  try { if ('wakeLock' in navigator && !_lvdWake && document.visibilityState === 'visible') { _lvdWake = await navigator.wakeLock.request('screen'); _lvdWake.addEventListener('release', () => { _lvdWake = null; }); } } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (G.view === 'livedeck') lvdManterTela(); });
function livePremioMais(lado) { liveJ(lado, j => { j.premios = Math.min(6, j.premios + 1); }); }

function renderLiveDeck() {
  if (!isLoggedIn()) return renderLive();
  liveIniciar(); lvdManterTela();
  if (!LIVE.tmTick) LIVE.tmTick = setInterval(liveTick, 250);
  const s = LIVE.st, t = s.timer;
  const col = lado => {
    const j = s.j[lado], cor = lado === 'l' ? 'a' : 'b';
    return `<div class="lvd-col lvd-${cor} ${s.vez === lado ? 'lvd-na-vez' : ''}">
      <button class="lvd-t lvd-nome" onclick="lvdToque(()=>liveVez('${lado}'))">${s.vez === lado ? '▶ ' : ''}${esc(j.nome)}</button>
      <button class="lvd-t lvd-premio" onclick="lvdToque(()=>livePremioMenos('${lado}'))">
        <span class="lvd-cartas">${[0, 1, 2, 3, 4, 5].map(i => { const pn = j.pen || 0; return `<i class="${i < pn ? 'pen' : i < pn + j.premios ? 'on' : ''}"></i>`; }).join('')}</span>
        <b>PEGOU PRÊMIO</b><small>restam ${j.premios}</small></button>
      <div class="lvd-prem-aj">
        ${[-2, -3, -4].map(n => `<button class="lvd-t lvd-mini" onclick="lvdToque(()=>livePremioAjuste('${lado}',${n}))">${n}</button>`).join('')}
        ${[1, 2, 4].map(n => `<button class="lvd-t lvd-mini lvd-dev" onclick="lvdToque(()=>livePremioAjuste('${lado}',${n}))">+${n}</button>`).join('')}
      </div>
      <div class="lvd-pen">
        <button class="lvd-t lvd-mini lvd-pen-bt" onclick="lvdToque(()=>livePenalidade('${lado}',2))">⚠ Double Prize Card</button>
        ${j.pen ? `<button class="lvd-t lvd-mini" onclick="lvdToque(()=>livePenalidade('${lado}',-1))" title="Desfazer 1">↩︎</button>` : ''}
        <button class="lvd-t lvd-mini" onclick="lvdToque(()=>livePlacar('${lado}',-1))">− jogo</button>
      </div>
      <button class="lvd-t lvd-jogo" onclick="lvdToque(()=>livePlacar('${lado}',1))">
        <span class="lvd-dots">${[0, 1].map(i => `<i class="${i < j.placar ? 'on' : ''}"></i>`).join('')}</span><b>VENCEU O JOGO</b></button>
      ${LIVE_ACOES.map(([k, rot]) => `<button class="lvd-t lvd-acao ${j.acoes[k] ? 'on' : ''}" onclick="lvdToque(()=>liveAcao('${lado}','${k}'))">${rot}</button>`).join('')}
      <button class="lvd-t lvd-fim" onclick="lvdToque(()=>liveFimTurno('${lado}'))">FIM DO TURNO</button>
    </div>`;
  };
  const aba = typeof CP_ABA !== 'undefined' && CP_ABA === 'campo' ? 'campo' : 'turno';
  const lado = l => `<div class="lvd-lado lvd-lado-${l}"><div class="lvd-turno">${col(l)}</div><div class="lvd-campo">${typeof cpDeckCol === 'function' ? cpDeckCol(l) : ''}</div></div>`;
  // celular: abas Turno | Campo; tablet deitado: tudo na tela (campo por fora, turno perto do centro)
  return `<div id="lvd" class="aba-${aba}">
    <div class="lvd-topo">
      <button class="lvd-voltar" onclick="nav('live')" title="Voltar ao painel completo">‹</button>
      ${liveStatusHtml()}
      <div class="lvd-rodada">${esc(s.rodada || '')}</div>
    </div>
    <div class="lvd-cenas">${liveCenasHtml(true)}</div>
    <div class="lvd-main">
      ${lado('l')}
      <div class="lvd-centro">
        <div class="lvd-relogio">
          <div id="lv-timer" class="lv-timer">${liveFmt(liveRestante())}</div>
          <button class="lvd-t lvd-play ${t.rodando ? 'on' : ''}" onclick="lvdToque(liveTimerPlay)">${t.rodando ? '❚❚ PAUSAR' : '▶ INICIAR'}</button>
        </div>
        <div class="lvd-abas"><button class="${aba === 'turno' ? 'on' : ''}" onclick="cpAba('turno')">Turno</button><button class="${aba === 'campo' ? 'on' : ''}" onclick="cpAba('campo')">Campo</button></div>
      </div>
      ${lado('r')}
      <div class="lvd-rodape">
        <button class="lvd-t" onclick="lvdToque(()=>liveTimerAjuste(-60))">−1 min</button>
        <button class="lvd-t" onclick="lvdToque(()=>liveTimerAjuste(60))">+1 min</button>
        <button class="lvd-t lvd-judge ${s.judge?.on ? 'on' : ''}" onclick="lvdToque(liveJudge)">${s.judge?.on ? '⚖️ Tirar aviso do Judge' : '⚖️ Judge'}</button>
        ${s.estadio ? `<button class="lvd-t ${s.estadio.usado ? 'on' : ''}" onclick="lvdToque(liveEstadioUsar)">${s.estadio.usado ? '✓ Estádio usado' : '⚡ Usar Estádio'}</button>` : ''}
        <button class="lvd-t" onclick="lvdToque(liveNovoJogo)">Próximo jogo</button>
        <button class="lvd-t" onclick="lvdToque(liveTimerReset)">Zerar tempo</button>
      </div>
    </div>
    ${typeof cpGerenciarHtml === 'function' ? cpGerenciarHtml() : ''}
  </div>`;
}
