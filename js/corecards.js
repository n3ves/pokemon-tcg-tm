'use strict';
// ─── Core Cards ──────────────────────────────────────────────
// Lê as listas (formato PTCGL) dos jogadores e mostra quais cartas aparecem,
// em quantas listas, com quantas cópias — filtrando por deck e colocação.

const CC_COLOCACOES = [
  { id: 1,  label: 'Campeões' },
  { id: 4,  label: 'Top 4' },
  { id: 8,  label: 'Top 8' },
  { id: 12, label: 'Top 12' },
  { id: 0,  label: 'Todos' },
];
const CC_TIPOS = [
  { id: '',        label: 'Todas' },
  { id: 'pokemon', label: 'Pokémon' },
  { id: 'trainer', label: 'Treinador' },
  { id: 'energy',  label: 'Energia' },
];
const CC_TIPO_NOME = { pokemon: 'Pokémon', trainer: 'Treinador', energy: 'Energia' };

function ccFiltro() {
  G._cc = G._cc || { deck: '', top: 0, tipo: '' };
  return G._cc;
}
function setCc(campo, valor) { ccFiltro()[campo] = valor; render(); }

// Imagem da carta pelo CDN do Limitless: tpci/{SET}/{SET}_{NNN}_R_EN.png
// Tenta a versão pequena (_SM) primeiro; se falhar, a grande; se falhar de novo, mostra o quadro com o nome.
const CC_IMG_BASE = 'https://limitlesstcg.nyc3.digitaloceanspaces.com/tpci';
function ccImagensLigadas() { try { return localStorage.getItem('ccImagens') !== '0'; } catch (e) { return true; } }
function ccToggleImagens() { try { localStorage.setItem('ccImagens', ccImagensLigadas() ? '0' : '1'); } catch (e) {} render(); }
function cardImageUrls(card) {
  if (!card.set || !card.num || !ccImagensLigadas()) return null;
  const set = card.set.toUpperCase();
  const num = /^\d+$/.test(card.num) ? card.num.padStart(3, '0') : card.num;
  const base = `${CC_IMG_BASE}/${set}/${set}_${num}_R_EN`;
  return [`${base}_SM.png`, `${base}.png`];
}
function cardImageUrl(card) { return cardImageUrls(card)?.[0] || null; }
// onerror da <img>: passa para a próxima URL ou some (o quadro com o nome fica por baixo)
function ccImgErro(img) {
  const prox = img.dataset.alt;
  if (prox) { img.dataset.alt = ''; img.src = prox; } else img.remove();
}

// "4 Dreepy TWM 128" → { qtd, nome, set, num, tipo }
function parseDeckList(texto) {
  const cartas = [];
  let secao = '';
  String(texto || '').split(/\r?\n/).forEach(raw => {
    const l = raw.trim();
    if (!l) return;
    const cab = l.match(/^(pok[eé]mon|trainer|treinador|energy|energia)\s*:?/i);
    if (cab && !/^\d/.test(l)) {
      const c = cab[1].toLowerCase();
      secao = c.startsWith('pok') ? 'pokemon' : (c.startsWith('tr') ? 'trainer' : 'energy');
      return;
    }
    let m = l.match(/^(\d+)\s+(.+?)\s+([A-Za-z0-9-]{2,7})\s+([0-9]+[a-zA-Z]?)$/);
    let carta;
    if (m) carta = { qtd: +m[1], nome: m[2].trim(), set: m[3].toUpperCase(), num: m[4] };
    else if ((m = l.match(/^(\d+)\s+(.+)$/))) carta = { qtd: +m[1], nome: m[2].trim(), set: '', num: '' };
    else return;
    carta.tipo = secao || (/\benergy\b/i.test(carta.nome) ? 'energy' : 'trainer');
    cartas.push(carta);
  });
  return cartas;
}

// Treinadores e energias com o mesmo nome são a mesma carta (reimpressões);
// Pokémon com o mesmo nome podem ser cartas diferentes, então entram set + número.
function ccChave(c) {
  return c.tipo === 'pokemon' && c.set ? `${c.nome}|${c.set}|${c.num}` : `${c.nome}|${c.tipo}`;
}

function calcCoreCards(fMu, fCc) {
  let limite = null;
  if (fMu.periodo !== 'all') {
    const d = new Date(); d.setMonth(d.getMonth() - Number(fMu.periodo));
    limite = d.toISOString().slice(0, 10);
  }
  const tours = G.tours
    .filter(t => t.rounds?.length)
    .filter(t => !fMu.venueId || t.venueId === fMu.venueId)
    .filter(t => !limite || (t.date || '') >= limite)
    .sort((a, b) => ((a.date || '') > (b.date || '') ? 1 : -1));

  const listas = [];            // { data, deck, pos, cartas }
  const decksDisponiveis = new Map();
  tours.forEach(t => {
    const st = getStandings(t.players, t.rounds);
    t.players.forEach(tp => {
      if (!tp.deckList || !tp.deckList.trim()) return;
      if (tp.deckArchetype) decksDisponiveis.set(tp.deckArchetype, (decksDisponiveis.get(tp.deckArchetype) || 0) + 1);
      const pos = tp.limitlessPlace || (st.findIndex(x => x.id === tp.id) + 1) || 999;
      if (fCc.deck && tp.deckArchetype !== fCc.deck) return;
      if (fCc.top && pos > fCc.top) return;
      const cartas = parseDeckList(tp.deckList);
      if (cartas.length) listas.push({ data: t.date || '', tour: t.name, jogador: tp.name, deck: tp.deckArchetype || '—', pos, cartas });
    });
  });

  // agrega por carta
  const mapa = new Map();
  listas.forEach((ls, idx) => {
    const naLista = new Map();
    ls.cartas.forEach(c => {
      const k = ccChave(c);
      naLista.set(k, { ...c, qtd: (naLista.get(k)?.qtd || 0) + c.qtd });
    });
    naLista.forEach((c, k) => {
      if (!mapa.has(k)) mapa.set(k, { chave: k, nome: c.nome, set: c.set, num: c.num, tipo: c.tipo, listas: 0, copias: 0, dist: {}, idxs: [] });
      const a = mapa.get(k);
      a.listas++; a.copias += c.qtd; a.idxs.push(idx);
      const faixa = Math.min(c.qtd, 4);   // 4 = "4 ou mais" (energia básica)
      a.dist[faixa] = (a.dist[faixa] || 0) + 1;
    });
  });

  // tendência: metade mais recente das listas × metade mais antiga
  const meio = Math.floor(listas.length / 2);
  const cartas = [...mapa.values()].map(a => {
    const inc = a.listas / (listas.length || 1);
    let tend = null;
    if (listas.length >= 6) {
      const novas = a.idxs.filter(i => i >= meio).length / (listas.length - meio);
      const antigas = a.idxs.filter(i => i < meio).length / (meio || 1);
      tend = novas - antigas;
    }
    const moda = +Object.entries(a.dist).sort((x, y) => y[1] - x[1] || y[0] - x[0])[0][0];
    return { ...a, inc, media: a.copias / a.listas, moda, tend };
  }).sort((a, b) => b.inc - a.inc || b.media - a.media || a.nome.localeCompare(b.nome));

  return { tours, listas, cartas, decks: [...decksDisponiveis.entries()].sort((a, b) => b[1] - a[1]) };
}

// Lista base: cartas que aparecem em pelo menos metade das listas, com a quantidade mais comum
function ccListaBase(cartas) {
  const base = cartas.filter(c => c.inc >= 0.5);
  const sec = t => base.filter(c => c.tipo === t);
  const linha = c => `${c.moda} ${c.nome}${c.set ? ' ' + c.set + ' ' + c.num : ''}`;
  const bloco = (titulo, arr) => arr.length ? `${titulo}: ${arr.reduce((s, c) => s + c.moda, 0)}\n${arr.map(linha).join('\n')}` : '';
  const texto = [bloco('Pokémon', sec('pokemon')), bloco('Trainer', sec('trainer')), bloco('Energy', sec('energy'))].filter(Boolean).join('\n\n');
  return { texto, total: base.reduce((s, c) => s + c.moda, 0) };
}

function ccCopiarBase() {
  const { cartas } = calcCoreCards(muFiltro(), ccFiltro());
  const { texto, total } = ccListaBase(cartas);
  if (!texto) return notify('Nenhuma carta aparece em metade das listas', 'warn');
  navigator.clipboard?.writeText(texto)
    .then(() => notify(`Lista base copiada (${total} cartas). Cola direto no Pokémon TCG Live.`, 'ok'))
    .catch(() => notify('Não consegui copiar automaticamente', 'err'));
}

function renderCoreCards() {
  const fMu = muFiltro(), f = ccFiltro();
  const { tours, listas, cartas, decks } = calcCoreCards(fMu, f);

  const filtrosGerais = `
<div class="fx gap8 mb12" style="flex-wrap:wrap;align-items:center">
  <select style="width:auto;min-width:190px" onchange="setMu('venueId',this.value)">
    <option value="">Todos os locais</option>
    ${G.venues.filter(v => v.active !== false).map(v => `<option value="${v.id}" ${fMu.venueId === v.id ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}
  </select>
  <div class="fx gap6" style="flex-wrap:wrap">
    ${FREQ_PERIODOS.map(p => `<div class="chip ${fMu.periodo === p.id ? 'on' : ''}" onclick="setMu('periodo','${p.id}')">${p.label}</div>`).join('')}
  </div>
</div>
<div class="fx gap8 mb16" style="flex-wrap:wrap;align-items:center">
  <select style="width:auto;min-width:220px" onchange="setCc('deck',this.value)">
    <option value="">Todos os decks</option>
    ${decks.map(([d, n]) => `<option value="${esc(d)}" ${f.deck === d ? 'selected' : ''}>${esc(d)} (${n})</option>`).join('')}
    ${f.deck && !decks.some(([d]) => d === f.deck) ? `<option value="${esc(f.deck)}" selected>${esc(f.deck)} (0)</option>` : ''}
  </select>
  <div class="fx gap6" style="flex-wrap:wrap">
    ${CC_COLOCACOES.map(c => `<div class="chip ${f.top === c.id ? 'on' : ''}" onclick="setCc('top',${c.id})">${c.label}</div>`).join('')}
  </div>
</div>`;

  if (!listas.length) {
    return filtrosGerais + `<div class="card empty"><i class="ti ti-cards" style="font-size:28px"></i>
      <div class="mt8">Nenhuma lista completa nesse filtro.</div>
      <div class="muted small mt4">As listas vêm da importação do Limitless no formato novo (ou do campo "lista" do deck de cada jogador).</div></div>`;
  }

  const visiveis = cartas.filter(c => !f.tipo || c.tipo === f.tipo);
  const base = ccListaBase(cartas);
  const fixas = cartas.filter(c => c.inc >= 0.9).length;
  const tecs = cartas.filter(c => c.inc < 0.25).length;
  const emAlta = cartas.filter(c => c.tend !== null && c.tend >= 0.15).sort((a, b) => b.tend - a.tend).slice(0, 3);

  const resumo = `
<div class="sgrid mb16">
  <div class="sc"><div class="sv">${listas.length}</div><div class="sl">Listas analisadas</div></div>
  <div class="sc" style="--kpi:var(--c-ok)"><div class="sv">${fixas}</div><div class="sl">Cartas em 90%+ das listas</div></div>
  <div class="sc" style="--kpi:var(--c-info)"><div class="sv">${tecs}</div><div class="sl">Techs (menos de 25%)</div></div>
  <div class="sc" style="--kpi:var(--c-warn)">
    <div class="sv" style="font-size:16px;line-height:1.3;min-height:37px;display:flex;align-items:center;justify-content:center">${emAlta.length ? emAlta.map(c => esc(c.nome)).join(', ') : '—'}</div>
    <div class="sl">Em alta</div>
  </div>
</div>`;

  const barras = c => {
    const max = Math.max(...[1, 2, 3, 4].map(q => c.dist[q] || 0), 1);
    return `<div class="cc-dist" title="Quantas listas jogam 1, 2, 3 ou 4+ cópias">
      ${[1, 2, 3, 4].map(q => `<div class="cc-dcol">
        <div class="cc-dbar"><div style="height:${Math.round((c.dist[q] || 0) / max * 100)}%"></div></div>
        <div class="cc-dlbl ${c.dist[q] ? '' : 'cc-dzero'}">${q === 4 ? '4+' : q}</div>
      </div>`).join('')}
    </div>`;
  };

  const tile = c => {
    const urls = cardImageUrls(c);
    const pct = Math.round(c.inc * 1000) / 10;
    const tend = c.tend === null || Math.abs(c.tend) < 0.15 ? ''
      : c.tend > 0 ? `<span class="cc-tend up" title="Aparece mais nas listas recentes">▲</span>`
                   : `<span class="cc-tend down" title="Aparece menos nas listas recentes">▼</span>`;
    return `
<div class="cc-tile cc-${c.tipo}" title="${esc(c.nome)}${c.set ? ' · ' + c.set + ' ' + c.num : ''} — em ${c.listas} de ${listas.length} listas · média ${c.media.toFixed(1).replace('.', ',')} cópias">
  <div class="cc-art">
    <div class="cc-ph"><span class="cc-ph-tipo">${CC_TIPO_NOME[c.tipo]}</span><span class="cc-ph-nome">${esc(c.nome)}</span>${c.set ? `<span class="cc-ph-set">${esc(c.set)} ${esc(c.num)}</span>` : ''}</div>
    ${urls ? `<img src="${esc(urls[0])}" data-alt="${esc(urls[1])}" alt="${esc(c.nome)}" loading="lazy" referrerpolicy="no-referrer" onerror="ccImgErro(this)">` : ''}
    <span class="cc-pct">${String(pct).replace('.', ',')}%</span>
    ${tend}
  </div>
  <div class="cc-info">
    ${urls ? `<div class="cc-nome">${esc(c.nome)}</div>` : ''}
    <div class="muted" style="font-size:11px">${c.listas}/${listas.length} listas · média ${c.media.toFixed(1).replace('.', ',')}</div>
  </div>
  ${barras(c)}
</div>`;
  };

  const grade = `
<div class="card mb16">
  <div class="fx sb2 mb12" style="flex-wrap:wrap;gap:10px;align-items:center">
    <div>
      <h3><i class="ti ti-layout-grid"></i> Core cards</h3>
      <div class="muted small mt4">${f.deck ? esc(f.deck) : 'Todos os decks'} · ${CC_COLOCACOES.find(c => c.id === f.top)?.label || 'Todos'} · ordenado por % de listas que jogam a carta</div>
    </div>
    <div class="fx gap6" style="flex-wrap:wrap;align-items:center">
      ${CC_TIPOS.map(t => `<div class="chip ${f.tipo === t.id ? 'on' : ''}" style="padding:4px 10px;font-size:12px" onclick="setCc('tipo','${t.id}')">${t.label}</div>`).join('')}
      <button class="btn btn-sm" onclick="ccToggleImagens()" title="Imagens vêm do banco de cartas do Limitless">
        <i class="ti ti-photo${ccImagensLigadas() ? '' : '-off'}"></i> ${ccImagensLigadas() ? 'Ocultar imagens' : 'Mostrar imagens'}
      </button>
      <button class="btn btn-sm" onclick="ccCopiarBase()" title="Cartas em 50%+ das listas, na quantidade mais comum, no formato do TCG Live">
        <i class="ti ti-copy"></i> Copiar lista base${base.total ? ` (${base.total})` : ''}
      </button>
    </div>
  </div>
  ${!f.deck ? '<div class="lim-alert mb12" style="font-size:12px"><i class="ti ti-info-circle"></i> Com "Todos os decks" a análise mistura arquétipos diferentes. Escolha um deck para ver o núcleo da lista dele.</div>' : ''}
  <div class="cc-grid">${visiveis.map(tile).join('')}</div>
</div>`;

  const fontes = `
<div class="muted small mb16">${listas.length} listas de ${tours.length} torneios${listas.length < 5 ? ' · amostra pequena, use como referência' : ''}</div>`;

  return filtrosGerais + resumo + grade + fontes;
}
