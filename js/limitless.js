/**
 * Zard - Player Tracker — Importador Limitless
 * Parseia o HTML das páginas de pairings do Limitless (limitlesstcg.com)
 * e converte para o formato de torneio do Zard.
 *
 * Fluxo:
 *   1. Usuário cola o pacote exportado (META + PLAYERS + ROUND n) ou só o HTML das rodadas
 *   2. parseLimitlessInputText separa as seções; parseLimitlessHTML lê as partidas
 *   3. Vínculo obrigatório: cada jogador do Limitless → um jogador do cadastro
 *      (divisão, Player ID e nome passam a vir sempre do cadastro)
 *   4. buildTourFromLimitless monta o objeto de torneio
 */

// ── Parser ────────────────────────────────────────────────────────────────────

function parseLimitlessHTML(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const tables = doc.querySelectorAll('table[data-round]');
  if (!tables.length) {
    throw new Error('Nenhuma tabela de pairings encontrada. Verifique se colou o HTML completo das páginas de "Pairings".');
  }

  const playersMap = new Map(); // limitlessId → { limitlessId, name }
  const roundsMap  = new Map(); // roundNum → [matches]

  tables.forEach(table => {
    const roundNum = parseInt(table.getAttribute('data-round'), 10);
    if (!roundNum) return;
    if (!roundsMap.has(roundNum)) roundsMap.set(roundNum, []);

    table.querySelectorAll('tr[data-match]').forEach(tr => {
      const cells = tr.querySelectorAll('td.player');
      const gameCells = tr.querySelectorAll('td.games');
      if (cells.length < 2) {
        // Pode ser um BYE (só 1 jogador)
        if (cells.length === 1) {
          const p = _extractPlayer(cells[0]);
          if (p) {
            playersMap.set(p.limitlessId, p);
            roundsMap.get(roundNum).push({ p1: p.limitlessId, p2: null, isBye: true, winner: p.limitlessId, g1: 0, g2: 0 });
          }
        }
        return;
      }

      const p1 = _extractPlayer(cells[0]);
      const p2 = _extractPlayer(cells[1]);
      if (!p1 || !p2) return;

      playersMap.set(p1.limitlessId, p1);
      playersMap.set(p2.limitlessId, p2);

      // Limitless: data-winner = id do vencedor, ou "0" quando a partida terminou empatada.
      const winner    = tr.getAttribute('data-winner') || null;
      const completed = tr.getAttribute('data-completed') === '1';
      const g1 = gameCells[0] ? parseInt(gameCells[0].getAttribute('data-count')||'0', 10) : 0;
      const g2 = gameCells[1] ? parseInt(gameCells[1].getAttribute('data-count')||'0', 10) : 0;

      roundsMap.get(roundNum).push({
        p1: p1.limitlessId, p2: p2.limitlessId,
        isBye: false, winner, completed, g1, g2,
      });
    });
  });

  const rounds = [...roundsMap.entries()]
    .sort((a,b) => a[0]-b[0])
    .map(([num, matches]) => ({ number: num, matches }));

  return {
    players: [...playersMap.values()],
    rounds,
  };
}

function _extractPlayer(td) {
  const limitlessId = td.getAttribute('data-id');
  const nameEl = td.querySelector('.name');
  if (!limitlessId || !nameEl) return null;
  return {
    limitlessId,
    name: nameEl.textContent.trim(),
  };
}

// ── Pacote exportado (META / PLAYERS / ROUND n) ─────────────────────────────

// Divide o texto nos marcadores <!-- ===== NOME ===== -->
function _splitLimitlessSections(text) {
  const re = /<!--\s*=====\s*(.*?)\s*=====\s*-->/g;
  const marks = [];
  let m;
  while ((m = re.exec(text))) marks.push({ title: m[1], start: m.index, end: re.lastIndex });
  return marks.map((mk, i) => ({
    title: mk.title,
    body: text.slice(mk.end, i + 1 < marks.length ? marks[i + 1].start : text.length).trim(),
  }));
}

function parseLimitlessInputText(text) {
  const sections = _splitLimitlessSections(text);
  const isBundle = sections.some(s => /^META$/i.test(s.title));
  if (!isBundle) {
    const parsed = parseLimitlessHTML(text);
    return { ...parsed, meta: null, info: {}, warnings: [], bundle: false };
  }

  let meta = null, playersJson = null;
  const roundsHtml = [];
  sections.forEach(sec => {
    if (/^META$/i.test(sec.title)) {
      try { meta = JSON.parse(sec.body); } catch (e) { throw new Error('Bloco META com JSON inválido: ' + e.message); }
    } else if (/^PLAYERS$/i.test(sec.title)) {
      try { playersJson = JSON.parse(sec.body); } catch (e) { throw new Error('Bloco PLAYERS com JSON inválido: ' + e.message); }
    } else if (/^ROUND\b/i.test(sec.title)) {
      roundsHtml.push(sec.body);
    }
  });
  if (!roundsHtml.length) throw new Error('Nenhum bloco ROUND encontrado no arquivo.');

  const parsed = parseLimitlessHTML(roundsHtml.join('\n'));
  const info = {};
  const warnings = [];

  (playersJson || []).forEach(p => {
    if (!p.usuario) return;
    info[p.usuario] = {
      place:   p.colocacao ?? null,
      record:  p.record || '',
      points:  p.pontos ?? null,
      drop:    !!p.drop,
      deck:    (p.deck || '').trim(),
      deckList: (p.decklist?.texto_ptcgl || '').trim(),
      // ícones do deck: "deck_icons" (URLs) ou "deck_pokemon" (nomes/slugs, ex.: "dragapult")
      icons: (Array.isArray(p.deck_icons) ? p.deck_icons : Array.isArray(p.deck_pokemon) ? p.deck_pokemon : [])
        .map(x => String(x || '').trim()).filter(Boolean).slice(0, 2),
      country: p.pais || '',
    };
    // jogador que está na lista mas não aparece em nenhuma partida
    if (!parsed.players.some(x => x.limitlessId === p.usuario)) {
      parsed.players.push({ limitlessId: p.usuario, name: (p.nome || p.usuario).trim() });
      warnings.push(`${p.nome || p.usuario} está na lista de jogadores, mas não aparece em nenhuma rodada.`);
    }
  });
  // ordena pela colocação oficial quando existir
  parsed.players.sort((a, b) => (info[a.limitlessId]?.place ?? 999) - (info[b.limitlessId]?.place ?? 999));

  if (meta?.rodadas && meta.rodadas !== parsed.rounds.length)
    warnings.push(`O META diz ${meta.rodadas} rodadas, mas vieram ${parsed.rounds.length}. Confira se colou todas.`);
  if (meta?.jogadores && meta.jogadores !== parsed.players.length)
    warnings.push(`O META diz ${meta.jogadores} jogadores, mas foram encontrados ${parsed.players.length}.`);
  parsed.players.forEach(lp => {
    if (playersJson && !info[lp.limitlessId]) warnings.push(`${lp.name} joga nas rodadas, mas não está no bloco PLAYERS (sem deck).`);
  });

  return { ...parsed, meta, info, warnings, bundle: true };
}

// ── Vínculo com o cadastro ────────────────────────────────────────────────────

function _limNorm(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// Divisão oficial do jogador: sempre do cadastro (ou pelo ano de nascimento)
function limGpDivision(gp) {
  if (!gp) return null;
  if (DIVS.includes(gp.division)) return gp.division;
  return inferDiv(gp.birthDate);
}

// Procura o jogador do cadastro para um usuário do Limitless.
// 1º: o mesmo usuário já foi vinculado num import anterior; 2º: nome (ou apelido) idêntico.
function limAutoMatch(lp) {
  for (const t of G.tours) {
    const tp = (t.players || []).find(x => x.limitlessUser === lp.limitlessId);
    if (tp) {
      const gp = G.players.find(x => tpMatchesGP(tp, x));
      if (gp) return { gpId: gp.id, how: 'usuario' };
    }
  }
  const n = _limNorm(lp.name);
  const byName = G.players.filter(gp => _limNorm(gp.name) === n || (gp.nickname && _limNorm(gp.nickname) === n));
  if (byName.length === 1) return { gpId: byName[0].id, how: 'nome' };
  if (byName.length > 1)  return { gpId: '', how: 'ambiguo', options: byName.map(x => x.id) };
  return { gpId: '', how: '' };
}

function limLinkStatus() {
  const L = G._limitless;
  const counts = {};
  Object.values(L.links).forEach(l => { if (l.gpId) counts[l.gpId] = (counts[l.gpId] || 0) + 1; });
  const pend = [], dup = [];
  L.parsed.players.forEach(lp => {
    const l = L.links[lp.limitlessId];
    if (!l?.gpId || !G.players.find(x => x.id === l.gpId)) pend.push(lp);
    else if (counts[l.gpId] > 1) dup.push(lp);
  });
  return { pend, dup, ok: !pend.length && !dup.length };
}

// ── Builder: converte dados parseados → torneio Zard ──────────────────────────

function buildTourFromLimitless(parsed, meta, links) {
  // links: { limitlessId → { gpId } }   (vínculo obrigatório com o cadastro)
  // meta:  { name, date, mode, venueId, limitlessId, url, format }
  const info = parsed.info || {};

  // 1. Jogadores do torneio — nome, Player ID e divisão vêm do cadastro
  const tpByLimitless = {};
  const players = parsed.players.map(lp => {
    const gp  = G.players.find(x => x.id === links[lp.limitlessId]?.gpId);
    const inf = info[lp.limitlessId] || {};
    const tpId = uid();
    tpByLimitless[lp.limitlessId] = tpId;
    return {
      id:       tpId,
      gid:      gp ? (gp.playerId || gp.id) : tpId,
      playerId: gp?.playerId || '',
      name:     gp?.name || lp.name,
      division: limGpDivision(gp) || 'Masters',
      limitlessUser:  lp.limitlessId,
      limitlessName:  lp.name,
      limitlessPlace: inf.place ?? null,
      deckArchetype:  inf.deck || null,
      deckList:       inf.deckList || null,
      deckIcons:      inf.icons?.length ? inf.icons.map(deckSpriteUrl) : null,
      dropped:  !!inf.drop,
      dq:       false,
      hadBye:   false,
    };
  });

  // 2. Rodadas + pairings
  const rounds = parsed.rounds.map(r => {
    let mesa = 1;
    const pairings = r.matches.map(m => {
      const p1id = tpByLimitless[m.p1];
      if (m.isBye) {
        const pl = players.find(p => p.id === p1id);
        if (pl) pl.hadBye = true;
        return { id: uid(), p1: p1id, p2: 'BYE', result: R.BYE, isBye: true, table: null };
      }
      const p2id = tpByLimitless[m.p2];
      let result = null;
      if (m.winner === m.p1)      result = R.P1;
      else if (m.winner === m.p2) result = R.P2;
      else if (m.winner === '0' && m.completed !== false) result = R.TIE;   // Limitless: "0" = empate
      else if (m.completed && (m.g1 > 0 || m.g2 > 0))
        result = (m.g1 === m.g2) ? R.TIE : (m.g1 > m.g2 ? R.P1 : R.P2);
      return { id: uid(), p1: p1id, p2: p2id, result, isBye: false, table: mesa++ };
    });
    return { number: r.number, pairings };
  });

  // 2b. Drop: no pacote vem marcado; só com HTML, quem some da última rodada saiu
  if (!parsed.bundle) {
    const lastRound = rounds[rounds.length - 1];
    if (lastRound && rounds.length > 1) {
      const inLast = new Set();
      lastRound.pairings.forEach(pr => { inLast.add(pr.p1); if (pr.p2 !== 'BYE') inLast.add(pr.p2); });
      players.forEach(pl => { if (!inLast.has(pl.id)) pl.dropped = true; });
    }
  }

  // 3. Torneio — já finalizado se todas as partidas têm resultado
  const totalRounds = rounds.length;
  const completo = totalRounds > 0 && rounds.every(r => r.pairings.every(p => p.result !== null && p.result !== undefined));
  return {
    id: uid(),
    name: meta.name || 'Torneio importado (Limitless)',
    date: meta.date || new Date().toISOString().slice(0, 10),
    venueId: meta.venueId || null,
    ...venueCityState(meta.venueId || null),
    mode: meta.mode || DEFAULT_TOUR_MODE,
    status: completo ? 'finished' : 'rounds',
    players,
    rounds,
    currentRound: totalRounds,
    topBracket: null,
    settings: {
      totalRounds,
      topCutSize: 0,
      timerMinutes: 50,
      seed: '',
      separateDivisions: false,
      standingsByDiv: false,
      debugMode: false,
      organizerName:    (typeof G !== 'undefined' && G.settings.organizerName)    || '',
      organizerPopId:   (typeof G !== 'undefined' && G.settings.organizerPopId)   || '',
      organizerCity:    (typeof G !== 'undefined' && G.settings.organizerCity)    || '',
      organizerCountry: (typeof G !== 'undefined' && G.settings.organizerCountry) || 'Brazil',
      sourceImport: 'limitless',
      limitlessId:  meta.limitlessId || null,
      limitlessUrl: meta.url || null,
      format:       meta.format || null,
    },
    _timer: 50 * 60,
    _timerOn: false,
  };
}

// Registra decks novos na lista de arquétipos (reaproveita o nome já cadastrado)
function _limRegisterArchetypes(t) {
  G.settings.archetypes = G.settings.archetypes || [];
  t.players.forEach(tp => {
    if (!tp.deckArchetype) return;
    const ex = G.settings.archetypes.find(a => _limNorm(a) === _limNorm(tp.deckArchetype));
    if (ex) tp.deckArchetype = ex;
    else G.settings.archetypes.push(tp.deckArchetype);
  });
  G.settings.archetypes.sort((a, b) => a.localeCompare(b, 'pt'));
}

// ── UI: modal de importação ────────────────────────────────────────────────────

function openLimitlessImport() {
  if (!isLoggedIn()) return notify('Faça login para importar', 'warn');
  G._limitless = null;
  G.modal = { type: 'limitless-import', step: 'paste' };
  render();
}

function parseLimitlessInput() {
  const text = document.getElementById('lim-html')?.value?.trim();
  if (!text) return notify('Cole o conteúdo exportado do Limitless', 'warn');
  let parsed;
  try { parsed = parseLimitlessInputText(text); }
  catch (e) { return notify(e.message || 'Erro ao processar o conteúdo', 'err'); }
  if (!parsed.players.length) return notify('Nenhum jogador encontrado', 'err');

  const links = {};
  parsed.players.forEach(lp => { links[lp.limitlessId] = limAutoMatch(lp); });

  const mt = parsed.meta || {};
  const chave = s => _limNorm(s).replace(/[^a-z0-9]/g, '');   // "Zard Point" == "ZardPoint"
  const org = chave(mt.organizador);
  const venue = org ? G.venues.find(v => v.active !== false && (chave(v.name) === org || chave(v.nickname) === org)) : null;

  G._limitless = {
    parsed, links, creating: null,
    meta: {
      name: mt.nome || '',
      date: mt.data_iso || new Date().toISOString().slice(0, 10),
      mode: DEFAULT_TOUR_MODE,
      venueId: venue?.id || defaultVenueId(),
      limitlessId: mt.id || null,
      url: mt.url || null,
      format: mt.formato || null,
      organizer: mt.organizador || '',
    },
  };
  G.modal = { type: 'limitless-import', step: 'map' };
  render();
}

// Redesenha mantendo a rolagem da lista de jogadores
function _limRender() {
  const sc = document.querySelector('.lim-wrap')?.scrollTop || 0;
  render();
  const el = document.querySelector('.lim-wrap');
  if (el) el.scrollTop = sc;
}

function limLink(limitlessId, gpId) {
  if (!G._limitless) return;
  G._limitless.links[limitlessId] = { gpId: gpId || '', how: gpId ? 'manual' : '' };
  _limRender();
}

function limStartCreate(limitlessId) {
  if (!G._limitless) return;
  G._limitless.creating = limitlessId;
  _limRender();
  setTimeout(() => document.getElementById('lc-pid')?.focus(), 0);
}

function limCancelCreate() {
  if (!G._limitless) return;
  G._limitless.creating = null;
  _limRender();
}

function limAutoDiv(yr) {
  const s = document.getElementById('lc-div');
  if (s && yr && String(yr).length === 4) s.value = inferDiv(yr);
}

function limSaveCreate(limitlessId) {
  const name  = document.getElementById('lc-name')?.value?.trim();
  const pid   = document.getElementById('lc-pid')?.value?.trim() || '';
  const birth = document.getElementById('lc-birth')?.value?.trim() || '';
  const div   = document.getElementById('lc-div')?.value || inferDiv(birth);
  if (!name) return notify('Informe o nome', 'warn');
  if (!birth) return notify('Informe o ano de nascimento: é ele que define a divisão', 'warn');
  if (pid && G.players.some(p => p.playerId === pid)) {
    const ex = G.players.find(p => p.playerId === pid);
    return notify(`O Player ID ${pid} já é de "${ex.name}". Escolha esse jogador na lista.`, 'warn');
  }
  const np = {
    id: uid(), createdAt: Date.now(),
    name, nickname: '', playerId: pid, birthDate: birth, division: div,
    contact: '', city: '', state: '', notes: '',
  };
  G.players.push(np);
  G._limitless.links[limitlessId] = { gpId: np.id, how: 'novo' };
  G._limitless.creating = null;
  saveAll();
  notify(`${name} cadastrado`, 'ok');
  _limRender();
}

function updateLimitlessMeta(field, value) {
  if (!G._limitless) return;
  G._limitless.meta[field] = value;
}

function confirmLimitlessImport() {
  if (!G._limitless) return;
  const { parsed, links, meta } = G._limitless;
  if (!meta.name?.trim()) return notify('Informe o nome do torneio', 'warn');

  const st = limLinkStatus();
  if (st.pend.length) return notify(`Vincule todos os jogadores ao cadastro. Faltam: ${st.pend.map(p => p.name).join(', ')}`, 'warn');
  if (st.dup.length)  return notify(`O mesmo cadastro foi usado para mais de um jogador: ${st.dup.map(p => p.name).join(', ')}`, 'warn');

  if (meta.limitlessId) {
    const dup = G.tours.find(t => t.settings?.limitlessId === meta.limitlessId);
    if (dup) return notify(`Esse torneio já foi importado como "${dup.name}". Apague o antigo antes de importar de novo.`, 'warn');
  }

  const t = buildTourFromLimitless(parsed, meta, links);
  _limRegisterArchetypes(t);
  G.tours.push(t);
  G._limitless = null;
  G.modal = null;
  saveAll();
  const drops = t.players.filter(p => p.dropped).map(p => p.name);
  const decks = t.players.filter(p => p.deckArchetype).length;
  notify(`"${t.name}" importado: ${t.players.length} jogadores, ${t.rounds.length} rodadas`
    + (decks ? `, ${decks} decks` : '')
    + (drops.length ? ` · drop: ${drops.join(', ')}` : ''), 'ok');
  openTour(t.id);
}

function _limCreateRow(lp) {
  const inf = G._limitless.parsed.info[lp.limitlessId] || {};
  return `
<tr class="lim-create"><td colspan="3">
  <div class="lbl mb8">Cadastrar novo jogador para <strong style="text-transform:none;letter-spacing:0">${esc(lp.name)}</strong> (@${esc(lp.limitlessId)})</div>
  <div class="lim-form">
    <div class="f"><label>Nome *</label><input id="lc-name" value="${esc(lp.name)}"></div>
    <div class="f"><label>Player ID</label><input id="lc-pid" placeholder="ex: 5746115" style="font-family:var(--font-mono)"></div>
    <div class="f"><label>Ano de nascimento *</label><input id="lc-birth" type="number" min="1940" max="${new Date().getFullYear()}" placeholder="ex: 2001" oninput="limAutoDiv(this.value)"></div>
    <div class="f"><label>Divisão</label><select id="lc-div">${DIVS.map(d => `<option value="${d}" ${d === 'Masters' ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
  </div>
  <div class="fx gap6 mt8" style="justify-content:flex-end">
    <button class="btn btn-sm" onclick="limCancelCreate()">Cancelar</button>
    <button class="btn btn-sm btn-p" onclick="limSaveCreate('${esc(lp.limitlessId)}')"><i class="ti ti-user-plus"></i> Cadastrar e vincular</button>
  </div>
</td></tr>`;
}

function renderLimitlessModal() {
  const m = G.modal;
  if (m.step === 'paste') {
    return `
<div class="mtitle"><i class="ti ti-file-import"></i> Importar do Limitless</div>
<div class="muted small mb12" style="line-height:1.6">
  Cole o arquivo exportado completo (blocos <span class="mono">META</span>, <span class="mono">PLAYERS</span> e <span class="mono">ROUND</span>). Ele traz decks, listas, drops e colocação.
  Ainda dá para colar só o HTML das páginas de pairings, mas aí vêm apenas as partidas.
</div>
<textarea id="lim-html" placeholder="<!-- ===== META ===== -->&#10;{ ... }&#10;<!-- ===== PLAYERS ===== -->&#10;[ ... ]&#10;<!-- ===== ROUND 1 | ... ===== -->&#10;<html>..." style="width:100%;height:220px;font-family:var(--font-mono);font-size:11px;resize:vertical"></textarea>
<div class="fx gap6 mt12" style="justify-content:flex-end">
  <button class="btn" onclick="closeM()">Cancelar</button>
  <button class="btn btn-p" onclick="parseLimitlessInput()"><i class="ti ti-arrow-right"></i> Processar</button>
</div>`;
  }

  if (m.step !== 'map') return '';
  const L = G._limitless;
  const { parsed, links, meta } = L;
  const st = limLinkStatus();
  const total = parsed.players.length;
  const okCount = total - st.pend.length;
  const playersSorted = [...G.players].sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  const howLabel = { usuario: 'mesmo usuário de import anterior', nome: 'pelo nome', manual: 'escolhido', novo: 'cadastrado agora' };

  const resumo = parsed.bundle ? `
<div class="well mb12">
  <div class="fx gap8" style="flex-wrap:wrap;align-items:center">
    <strong>${esc(parsed.meta?.nome || '')}</strong>
    ${parsed.meta?.formato ? `<span class="badge bn">${esc(parsed.meta.formato)}</span>` : ''}
    ${meta.organizer ? `<span class="badge bi">${esc(meta.organizer)}</span>` : ''}
    <span class="muted small">${parsed.meta?.data || ''} · ${total} jogadores · ${parsed.rounds.length} rodadas · ${Object.values(parsed.info).filter(i => i.deck).length} decks</span>
    ${meta.url ? `<a class="small" href="${esc(meta.url)}" target="_blank" rel="noopener">ver no Limitless <i class="ti ti-external-link"></i></a>` : ''}
  </div>
</div>` : `
<div class="well mb12 small">Importação só com HTML das rodadas: sem decks, colocação oficial nem drop marcado.</div>`;

  const avisos = parsed.warnings?.length ? `
<div class="lim-alert mb12">
  ${parsed.warnings.map(w => `<div><i class="ti ti-alert-triangle"></i> ${esc(w)}</div>`).join('')}
</div>` : '';

  const venueOpts = G.venues.filter(v => v.active !== false)
    .map(v => `<option value="${v.id}" ${meta.venueId === v.id ? 'selected' : ''}>${esc(v.name)}</option>`).join('');

  const linhas = parsed.players.map(lp => {
    const l   = links[lp.limitlessId] || {};
    const gp  = G.players.find(x => x.id === l.gpId);
    const inf = parsed.info[lp.limitlessId] || {};
    const isDup = st.dup.includes(lp);
    const estado = !gp ? 'pend' : isDup ? 'dup' : 'ok';
    const opts = (l.how === 'ambiguo' && !gp)
      ? playersSorted.filter(x => l.options.includes(x.id)).concat(playersSorted.filter(x => !l.options.includes(x.id)))
      : playersSorted;
    const div = limGpDivision(gp);
    const row = `
<tr class="lim-row lim-${estado}">
  <td>
    <div class="fx gap6" style="align-items:center">
      ${inf.place ? `<span class="mono muted" style="font-size:11px;width:22px">${inf.place}º</span>` : ''}
      <div style="min-width:0">
        <div style="font-size:13px;font-weight:500">${esc(lp.name)}${inf.drop ? ' <span class="badge bw">drop</span>' : ''}</div>
        <div class="muted" style="font-size:11px">@${esc(lp.limitlessId)}${inf.record ? ' · ' + esc(inf.record) : ''}${inf.deck ? ' · ' + esc(inf.deck) : ''}</div>
      </div>
    </div>
  </td>
  <td>
    <select onchange="limLink('${esc(lp.limitlessId)}',this.value)" style="font-size:12px">
      <option value="">— escolher no cadastro —</option>
      ${opts.map(x => `<option value="${x.id}" ${x.id === l.gpId ? 'selected' : ''}>${esc(x.name)}${x.playerId ? ' · ' + esc(x.playerId) : ''}</option>`).join('')}
    </select>
    <div style="font-size:11px;margin-top:4px">
      ${estado === 'dup' ? '<span style="color:var(--dt)"><i class="ti ti-alert-circle"></i> cadastro usado em outro jogador</span>'
        : gp ? `<span class="muted"><i class="ti ti-link"></i> ${howLabel[l.how] || 'vinculado'}</span>`
        : l.how === 'ambiguo' ? `<span style="color:var(--wt)"><i class="ti ti-alert-triangle"></i> ${l.options.length} cadastros com esse nome, escolha um</span> · <a href="#" onclick="limStartCreate('${esc(lp.limitlessId)}');return false">cadastrar novo</a>`
        : `<span style="color:var(--dt)"><i class="ti ti-user-x"></i> não encontrado</span> · <a href="#" onclick="limStartCreate('${esc(lp.limitlessId)}');return false">cadastrar novo</a>`}
    </div>
  </td>
  <td>
    ${gp ? `<div class="fx gap6" style="align-items:center">${dbadge(div)}<span class="small">${div}</span></div>
      <div class="muted" style="font-size:11px;margin-top:3px">${gp.playerId ? 'ID ' + esc(gp.playerId) : '<span style="color:var(--wt)">sem Player ID</span>'}</div>
      ${!DIVS.includes(gp.division) && !extractYear(gp.birthDate) ? '<div style="font-size:11px;color:var(--wt)" title="Cadastro sem divisão nem ano de nascimento">presumida, sem nascimento</div>' : ''}` : '<span class="muted small">—</span>'}
  </td>
</tr>`;
    return row + (L.creating === lp.limitlessId ? _limCreateRow(lp) : '');
  }).join('');

  return `
<div class="mtitle"><i class="ti ti-users"></i> Conferir e vincular jogadores</div>
${resumo}
${avisos}
<div class="lim-meta mb12">
  <div class="f"><label>Nome do torneio *</label><input value="${esc(meta.name)}" oninput="updateLimitlessMeta('name',this.value)"></div>
  <div class="f"><label>Data</label><input type="date" value="${esc(meta.date)}" oninput="updateLimitlessMeta('date',this.value)"></div>
  <div class="f"><label>Tipo de torneio</label><select onchange="updateLimitlessMeta('mode',this.value)">
    ${TOUR_MODES.map(md => `<option value="${md.id}" ${meta.mode === md.id ? 'selected' : ''}>${md.name}</option>`).join('')}
  </select></div>
  <div class="f"><label>Local</label><select onchange="updateLimitlessMeta('venueId',this.value||null)">
    <option value="">Sem local</option>${venueOpts}
  </select></div>
</div>

<div class="fx sb2 mb8" style="align-items:center">
  <div class="small"><strong>${okCount} de ${total}</strong> vinculados ao cadastro</div>
  ${st.ok ? '<span class="badge bs"><i class="ti ti-check"></i> tudo certo</span>'
          : `<span class="badge bd">${st.pend.length ? `faltam ${st.pend.length}` : ''}${st.pend.length && st.dup.length ? ' · ' : ''}${st.dup.length ? `${st.dup.length} repetidos` : ''}</span>`}
</div>
<div class="prog mb12"><div class="prog-f" style="width:${Math.round(okCount / total * 100)}%"></div></div>

<div class="lim-wrap">
  <table class="lim-tab">
    <thead><tr><th>Jogador no Limitless</th><th>Cadastro no Zard</th><th>Divisão</th></tr></thead>
    <tbody>${linhas}</tbody>
  </table>
</div>

<div class="muted small mt8">A divisão, o Player ID e o nome usados no torneio vêm sempre do cadastro. O import só libera com todos vinculados.</div>

<div class="fx gap6 mt12" style="justify-content:space-between">
  <button class="btn" onclick="G.modal={type:'limitless-import',step:'paste'};render()"><i class="ti ti-arrow-left"></i> Voltar</button>
  <div class="fx gap6">
    <button class="btn" onclick="closeM()">Cancelar</button>
    <button class="btn btn-p" ${st.ok ? '' : 'disabled style="opacity:.5;cursor:not-allowed"'} onclick="confirmLimitlessImport()">
      <i class="ti ti-check"></i> ${st.ok ? 'Criar torneio' : 'Vincule todos para continuar'}
    </button>
  </div>
</div>`;
}
