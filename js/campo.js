'use strict';
// ═══ Live · Campo: Pokémon Ativo, Banco, energias, condições, habilidade e Estádio ═══
// Dados das cartas (HP, ataques, habilidade, tipos) vêm da API pública pokemontcg.io.
// Se a API não achar a carta, dá para seguir só com nome e HP digitado.

// nomes oficiais em português (Energia de Planta, Energia Elétrica…)
const CP_ENERGIAS = { G: 'Planta', R: 'Fogo', W: 'Água', L: 'Elétrica', P: 'Psíquica', F: 'Luta', D: 'Escuridão', M: 'Metal', N: 'Dragão', C: 'Incolor', A: 'Arco-Íris (qualquer tipo)' };
const CP_TIPO_API = { Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P', Fighting: 'F', Darkness: 'D', Metal: 'M', Dragon: 'N', Colorless: 'C', Fairy: 'P' };
const CP_CONDICOES = [['envenenado', '☠️', 'Envenenado'], ['queimado', '🔥', 'Queimado'], ['paralisado', '⚡', 'Paralisado'], ['confuso', '💫', 'Confuso'], ['dormindo', '💤', 'Dormindo']];
const CP_EXCLUSIVAS = ['paralisado', 'confuso', 'dormindo'];   // só uma delas por vez (regra do jogo)
const CP_BANCO_MAX = 5;
// Estádios que mudam o tamanho do Banco: Área Zero (Area Zero Underdepths) → 8 para quem tem Pokémon Tera em jogo
const cpEhAreaZero = e => /area zero|área zero|zona zero/i.test(e?.nome || '');
function cpTemTera(j) { return [j.ativo, ...(j.banco || [])].some(sl => sl && sl.tera); }
function cpBancoMax(lado, st = LIVE.st) {
  const j = st.j[lado];
  if (j.bancoExtra) return 8;
  return cpEhAreaZero(st.estadio) && cpTemTera(j) ? 8 : CP_BANCO_MAX;
}
function cpTera(lado, i) { cpMut(lado, i, sl => { sl.tera = !sl.tera; }); }
function cpBancoExtra(lado) { liveMut(s => { s.j[lado].bancoExtra = !s.j[lado].bancoExtra; }); }
const _cpCache = new Map();

// ── API pokemontcg.io ──
async function cpApi(q, pageSize = 12) {
  const k = q + '|' + pageSize;
  if (_cpCache.has(k)) return _cpCache.get(k);
  const url = `https://api.pokemontcg.io/v2/cards?q=${encodeURIComponent(q)}&pageSize=${pageSize}&orderBy=-set.releaseDate`
    + '&select=id,name,hp,types,abilities,attacks,images,number,set,supertype,subtypes';
  const r = await fetch(url);
  if (!r.ok) throw new Error('API ' + r.status);
  const lista = (await r.json()).data || [];
  _cpCache.set(k, lista);
  return lista;
}
function cpNormalizar(card, base = {}) {
  const ab = (card.abilities || []).find(a => !/^Tera\b/i.test(a.name || ''));
  return {
    nome: base.nome || card.name, set: base.set || card.set?.ptcgoCode || '', num: base.num || card.number || '',
    imgApi: card.images?.small || '',
    hp: Number(card.hp) || 0, dano: 0,
    tipos: (card.types || []).map(t => CP_TIPO_API[t] || 'C'),
    hab: ab ? ab.name : '', habUsada: false,
    atq: (card.attacks || []).slice(0, 2).map(a => ({ n: a.name, c: (a.cost || []).map(t => CP_TIPO_API[t] || 'C').join(''), d: a.damage || '' })),
    tera: (card.subtypes || []).includes('Tera'),
    en: [], cond: [],
  };
}
// acha a carta: primeiro pelo set+número da lista (TWM 128), depois pelo nome (mais recente)
async function cpBuscarCarta(c) {
  const memo = (() => { try { return JSON.parse(localStorage.getItem('zardHpMax') || '{}'); } catch (e) { return {}; } })();
  const chave = `${c.nome}|${c.set || ''}|${c.num || ''}`;
  let nomeEn = '';   // nome em português vira o nome oficial em inglês no servidor
  // 1º) Limitless, pela rotina do próprio site (tem as coleções novas)
  if (/^https?:/.test(location.protocol)) {
    try {
      const qs = c.set && c.num ? `set=${encodeURIComponent(c.set)}&num=${encodeURIComponent(c.num)}` : `nome=${encodeURIComponent(c.nome)}`;
      let r = await fetch('/api/card?' + qs);
      if (!r.ok && c.set && c.num) r = await fetch('/api/card?nome=' + encodeURIComponent(c.nome));
      if (!r.ok && /json/.test(r.headers.get('content-type') || '')) { try { nomeEn = (await r.clone().json()).nomeEn || ''; } catch (e) {} }
      if (r.ok && /json/.test(r.headers.get('content-type') || '')) {
        const d = await r.json();
        nomeEn = d.nomeEn || '';
        if (d.hp) return { nome: c.nome, set: c.set || d.set || '', num: c.num || d.num || '', imgApi: '', hp: d.hp, dano: 0, tipos: d.tipos || [],
          hab: /^Tera\b/i.test(d.hab || '') ? '' : (d.hab || ''), habUsada: false, atq: (d.atq || []).slice(0, 2), tera: !!d.tera || /^Tera\b/i.test(d.hab || ''), en: [], cond: [], achou: true };
      }
    } catch (e) {}
  }
  // 2º) pokemontcg.io
  try {
    let lista = [];
    if (c.set && c.num) lista = await cpApi(`set.ptcgoCode:${c.set} number:${String(c.num).replace(/^0+/, '')}`, 3);
    if (!lista.length) {
      const nm = (nomeEn || c.nome).replace(/"/g, '');
      lista = await cpApi(`name:"${nm}" supertype:Pokémon`, 6);
      if (!lista.length) lista = await cpApi(`name:"${nm.replace(/\s+ex$/i, '')}*" supertype:Pokémon`, 6);
    }
    if (lista.length) return { ...cpNormalizar(lista[0], c), achou: true };
  } catch (e) { /* sem internet ou API fora: segue manual */ }
  return { nome: c.nome, set: c.set || '', num: c.num || '', imgApi: '', hp: memo[chave] || 0, dano: 0, tipos: [], hab: '', habUsada: false, atq: [], en: [], cond: [], achou: false };
}

// ── estado ──
const cpJ = lado => LIVE.st.j[lado];
function cpSlot(j, i) { return i < 0 ? j.ativo : j.banco[i]; }
function cpMut(lado, i, fn) { liveMut(s => { const sl = cpSlot(s.j[lado], i); if (sl) fn(sl, s.j[lado], s); }); }

async function cpColocar(lado, onde, valor) {   // onde: -1 = Ativo, 'banco'
  if (valor === '') return;
  const j = cpJ(lado);
  let base;
  if (valor === '__buscar') {
    const nome = prompt('Nome do Pokémon (em português ou inglês):'); if (!nome) return render();
    base = { nome: nome.trim(), set: '', num: '' };
  } else base = { ...j.pokes[+valor] };
  if (!base?.nome) return;
  // entra na hora (aparece "carregando") e completa quando a API responder
  const temp = { ...base, hp: 0, dano: 0, tipos: [], hab: '', habUsada: false, atq: [], en: [], cond: [], carregando: true };
  let idx;
  liveMut(s => { const jj = s.j[lado]; if (onde === -1) { jj.ativo = temp; idx = -1; } else if (jj.banco.length < cpBancoMax(lado, s)) { jj.banco.push(temp); idx = jj.banco.length - 1; } });
  const dados = await cpBuscarCarta(base);
  liveMut(s => {
    const jj = s.j[lado], alvo = idx === -1 ? jj.ativo : jj.banco[idx];
    if (!alvo || alvo.nome !== base.nome) return;
    Object.assign(alvo, dados, { dano: alvo.dano, en: alvo.en, cond: alvo.cond, carregando: false });
    delete alvo.achou;
  });
  if (!dados.achou) notify(`Não achei "${base.nome}" na base de cartas — preencha o HP à mão.`, 'warn');
}

function cpHp(lado, i, v) {
  const n = Math.max(0, parseInt(v, 10) || 0);
  cpMut(lado, i, sl => { sl.hp = n; try { const m = JSON.parse(localStorage.getItem('zardHpMax') || '{}'); m[`${sl.nome}|${sl.set || ''}|${sl.num || ''}`] = n; localStorage.setItem('zardHpMax', JSON.stringify(m)); } catch (e) {} });
}
function cpDano(lado, i, d) { cpMut(lado, i, sl => { sl.dano = Math.max(0, (sl.dano || 0) + d); }); }
function cpCurar(lado, i) { cpMut(lado, i, sl => { sl.dano = 0; }); }
function cpEnergia(lado, i, tipo) { if (tipo) cpMut(lado, i, sl => { sl.en = [...(sl.en || []), tipo]; }); }
function cpTirarEnergia(lado, i, k) { cpMut(lado, i, sl => { sl.en = (sl.en || []).filter((_, x) => x !== k); }); }
function cpHabilidade(lado, i) { cpMut(lado, i, sl => { sl.habUsada = !sl.habUsada; }); }
function cpCondicao(lado, c) {
  cpMut(lado, -1, sl => {
    const tem = (sl.cond || []).includes(c);
    let nova = (sl.cond || []).filter(x => x !== c);
    if (!tem) { if (CP_EXCLUSIVAS.includes(c)) nova = nova.filter(x => !CP_EXCLUSIVAS.includes(x)); nova.push(c); }
    sl.cond = nova;
  });
}
// Banco → Ativo. Ao sair do Ativo, as condições especiais acabam (regra do jogo).
function cpPromover(lado, i) {
  liveMut(s => {
    const j = s.j[lado], b = j.banco[i]; if (!b) return;
    if (j.ativo) { j.ativo.cond = []; j.banco[i] = j.ativo; } else j.banco.splice(i, 1);
    j.ativo = b;
  });
}
function cpRemover(lado, i) { liveMut(s => { const j = s.j[lado]; if (i < 0) j.ativo = null; else j.banco.splice(i, 1); }); }
function cpNocaute(lado, i) {
  const sl = cpSlot(cpJ(lado), i); if (!sl) return;
  const n = _lvPremiosValor(sl.nome), op = lado === 'l' ? 'r' : 'l';
  liveMut(s => {
    const j = s.j[lado]; if (i < 0) j.ativo = null; else j.banco.splice(i, 1);
    s.j[op].premios = Math.max(0, s.j[op].premios - n);
    s.ko = { lado, nome: sl.nome, set: sl.set, num: sl.num, imgApi: sl.imgApi, em: liveAgora() };
  });
  notify(`${sl.nome} nocauteado — ${cpJ(op).nome} pega ${n} prêmio${n > 1 ? 's' : ''}`, 'info');
}
function cpSetLista(lado, txt) { liveMut(s => { s.j[lado].pokes = livePokesDaLista(txt); s.j[lado].treinos = cpTreinosDaLista(txt); }); }
function cpTreinosDaLista(txt) {
  if (!txt || typeof simLerLista !== 'function') return [];
  return simLerLista(txt).filter(c => c.tipo === 'trainer').map(c => ({ nome: c.nome, set: c.set, num: c.num }));
}

// ── Estádio ──
async function cpEstadio(valor) {
  valor = String(valor || '').trim();
  if (!valor) return liveMut(s => { s.estadio = null; });
  const treinos = [...(cpJ('l').treinos || []), ...(cpJ('r').treinos || [])];
  const daLista = treinos.find(t => t.nome.toLowerCase() === valor.toLowerCase());
  const est = { nome: valor, set: daLista?.set || '', num: daLista?.num || '', imgApi: '' };
  est.em = liveAgora();
  liveMut(s => { s.estadio = est; });
  if (!est.set) {
    // nome em português ou inglês: o servidor acha a carta (para a imagem) e mantém o nome digitado
    const id = await cpAcharId(valor);
    if (id.set) return liveMut(s => { if (s.estadio?.nome === valor) Object.assign(s.estadio, { set: id.set, num: id.num }); });
    try {
      const l = await cpApi(`name:"${(id.nomeEn || valor).replace(/"/g, '')}*" subtypes:Stadium`, 1);
      if (l[0]) liveMut(s => { if (s.estadio?.nome === valor) Object.assign(s.estadio, { nome: l[0].name, imgApi: l[0].images?.small || '' }); });
    } catch (e) {}
  }
}

// ── visual ──
function cpEnergiaOpcoes() { return Object.entries(CP_ENERGIAS).map(([k, v]) => `<option value="${k}">Energia ${k === 'A' ? v : (/^(Elétrica|Psíquica)$/.test(v) ? v : 'de ' + v)}</option>`).join(''); }
function cpEnergiaChip(t, extra = '') { return `<span class="cp-en cp-en-${t}" title="${CP_ENERGIAS[t] || t}" ${extra}><img src="/img/energia/${t}.png" alt="${t}" onerror="this.replaceWith('${t}')"></span>`; }
function cpImg(sl) { return (typeof simImgUrls === 'function' && sl.set && sl.num ? simImgUrls(sl)[0] : '') || sl.imgApi || ''; }

function cpSlotHtml(lado, sl, i) {
  const ativo = i < 0, hpAtual = sl.hp ? Math.max(0, sl.hp - (sl.dano || 0)) : null, img = cpImg(sl);
  return `<div class="cp-slot ${ativo ? 'ativo' : ''}">
    <div class="cp-img">${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</div>
    <div class="cp-info">
      <div class="cp-nome">${ativo ? '<span class="lv-pill">ATIVO</span>' : ''}${esc(sl.nome)}<button class="cp-tera ${sl.tera ? 'on' : ''}" onclick="cpTera('${lado}',${i})" title="Pokémon Tera (conta para o Área Zero)">TERA</button>${sl.carregando ? ' <span class="muted small">carregando…</span>' : ''}</div>
      <div class="cp-hp">
        <label title="HP máximo">HP <input type="number" min="0" step="10" value="${sl.hp || ''}" placeholder="?" onchange="cpHp('${lado}',${i},this.value)"></label>
        <b class="${hpAtual !== null && hpAtual <= sl.hp / 4 ? 'baixo' : ''}">${hpAtual !== null ? `${hpAtual}/${sl.hp}` : sl.dano ? `−${sl.dano}` : ''}</b>
      </div>
      <div class="cp-bt">
        <button onclick="cpDano('${lado}',${i},-10)" title="Curar 10">−10</button>
        ${[10, 30, 50, 100].map(d => `<button onclick="cpDano('${lado}',${i},${d})">+${d}</button>`).join('')}
        <button onclick="cpCurar('${lado}',${i})" title="Curar tudo">♥</button>
      </div>
      <div class="cp-en-linha cp-en-ligadas">
        ${(sl.en || []).length ? sl.en.map((t, k) => cpEnergiaChip(t, `onclick="cpTirarEnergia('${lado}',${i},${k})" title="Tirar Energia ${esc(CP_ENERGIAS[t] || t)}"`)).join('') : '<span class="muted small">sem energia</span>'}
      </div>
      <div class="cp-en-paleta" title="Clique para ligar uma energia">
        ${Object.entries(CP_ENERGIAS).map(([k, v]) => `<button onclick="cpEnergia('${lado}',${i},'${k}')" title="Ligar Energia ${esc(v.replace(/ \(.*/, ''))}">${cpEnergiaChip(k)}</button>`).join('')}
      </div>
      ${sl.hab ? `<button class="cp-hab ${sl.habUsada ? 'on' : ''}" onclick="cpHabilidade('${lado}',${i})" title="Marcar/desmarcar o uso da habilidade neste turno">
        <b>HABILIDADE</b> ${esc(sl.hab)} <span>${sl.habUsada ? '✓ usada' : 'usar'}</span></button>` : ''}
      ${ativo ? `<div class="cp-cond">${CP_CONDICOES.map(([k, ic, rot]) => `<button class="${(sl.cond || []).includes(k) ? 'on' : ''}" onclick="cpCondicao('${lado}','${k}')" title="${rot}">${ic} ${rot}</button>`).join('')}</div>` : ''}
      <div class="cp-en-linha">${cpFerramentaHtml(lado, i, sl)}</div>
      <div class="cp-bt">
        ${cpEvolucaoSelect(lado, i, sl)}
        ${cpInvoluirHtml(lado, i, sl)}
        ${!ativo ? `<button onclick="cpPromover('${lado}',${i})" title="Mover para o Ativo">↑ Ativo</button>` : ''}
        <button class="ko" onclick="cpNocaute('${lado}',${i})" title="Nocaute: sai do campo e o oponente pega os prêmios">KO</button>
        <button onclick="cpRemover('${lado}',${i})" title="Tirar do campo sem nocaute">×</button>
      </div>
    </div>
  </div>`;
}

function cpCampoHtml(lado) {
  const j = cpJ(lado);
  const opcoes = () => `${(j.pokes || []).map((c, k) => `<option value="${k}">${esc(c.nome)}${c.set ? ` · ${esc(c.set)} ${esc(c.num)}` : ''}</option>`).join('')}<option value="__buscar">Buscar pelo nome…</option>`;
  return `
    <div class="lv-lbl">Campo</div>
    ${j.ativo ? cpSlotHtml(lado, j.ativo, -1) : `<select class="lv-add" onchange="cpColocar('${lado}',-1,this.value)"><option value="">+ Pokémon Ativo…</option>${opcoes()}</select>`}
    ${(j.banco || []).map((b, i) => cpSlotHtml(lado, b, i)).join('')}
    ${(() => { const max = cpBancoMax(lado), n = (j.banco || []).length;
      return `${n > max ? `<div class="cp-aviso">⚠️ Banco com ${n} — o limite agora é ${max}. Descarte até ficar com ${max} (×).</div>` : ''}
      ${n < max ? `<select class="lv-add" onchange="cpColocar('${lado}','banco',this.value)"><option value="">+ Banco (${n}/${max})…</option>${opcoes()}</select>` : ''}
      <label class="cp-extra"><input type="checkbox" ${j.bancoExtra ? 'checked' : ''} onchange="cpBancoExtra('${lado}')"> Banco de 8 (manual)</label>
      ${max > CP_BANCO_MAX && !j.bancoExtra ? '<span class="cp-extra-ok">Área Zero + Tera: Banco de 8 ativo</span>' : ''}`; })()}
    <details class="lv-lista" ${(j.pokes || []).length ? '' : 'open'}><summary>${(j.pokes || []).length ? `Lista do jogador: ${j.pokes.length} Pokémon` : 'Colar a lista do jogador (para escolher os Pokémon)'}</summary>
      <textarea placeholder="Pokémon: 19&#10;4 Dreepy TWM 128&#10;…" onchange="cpSetLista('${lado}',this.value)"></textarea></details>`;
}

// Só os Estádios das duas listas (mesma consulta de categoria das Ferramentas)
const CP_ESTADIO_NOMES = /\b(stadium|est[áa]dio|tower|torre|arena|gym|gin[áa]sio|zone|zona|area zero|underdepths|factory|f[áa]brica|town|city|cidade|artazon|mesagoza|levincia|jamming|lake|lago|cave|caverna|ruins|ru[íi]nas|forest|floresta|beach|praia|temple|templo|academy|academia|league|hall|grand tree|[áa]rvore|court|path|depths|pyre|lab|laborat[óo]rio|mansion|mans[ãa]o|castle|castelo|mountain|montanha|crater|cratera|swamp|p[âa]ntano|grounds|park|parque|hideout|esconderijo)\b/i;
function cpEhEstadio(c) { const k = cpCategoria(c); return k && k !== '?' ? k === 'estadio' : CP_ESTADIO_NOMES.test(c.nome || ''); }
function cpEstadioOpcoes() {
  const vistos = new Set();
  return [...(cpJ('l').treinos || []), ...(cpJ('r').treinos || [])]
    .filter(c => cpEhEstadio(c) && !vistos.has(c.nome.toLowerCase()) && vistos.add(c.nome.toLowerCase()));
}
function cpEstadioEscolher(v) {
  if (v === '__digitar') { const nome = prompt('Nome do Estádio (em português ou inglês):'); return nome ? cpEstadio(nome) : render(); }
  cpEstadio(v);
}
function cpEstadioHtml() {
  cpClassificar('l'); cpClassificar('r');
  const e = LIVE.st.estadio, ops = cpEstadioOpcoes();
  const procurando = [...(cpJ('l').treinos || []), ...(cpJ('r').treinos || [])].some(c => _cpCatPend.has(cpCatChave(c)));
  const atualFora = e && !ops.some(c => c.nome.toLowerCase() === e.nome.toLowerCase());
  return `<div class="cp-estadio">
    <div class="lv-lbl">Estádio em jogo</div>
    <div class="fx gap6"><select onchange="cpEstadioEscolher(this.value)" style="flex:1;min-width:0">
      <option value="" ${e ? '' : 'selected'}>Nenhum</option>
      ${atualFora ? `<option selected>${esc(e.nome)}</option>` : ''}
      ${ops.map(c => `<option ${e && e.nome.toLowerCase() === c.nome.toLowerCase() ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}
      ${!ops.length ? `<option value="" disabled>${procurando ? 'procurando estádios nas listas…' : 'nenhum estádio nas listas'}</option>` : ''}
      <option value="__digitar">Digitar o nome…</option></select>
      ${e ? `<button class="btn btn-xs" onclick="cpEstadio('')" title="Tirar o Estádio">×</button>` : ''}</div>
    ${e ? `<button class="btn btn-sm mt8 cp-est-usar ${e.usado ? 'on' : ''}" style="width:100%" onclick="liveEstadioUsar()" title="Para Estádios com efeito “uma vez durante o seu turno”. Libera sozinho no Fim do turno.">${e.usado ? '✓ Efeito usado neste turno' : '⚡ Usar o efeito do Estádio'}</button>` : ''}
  </div>`;
}

// ── Stream Deck (celular): aba "Campo" ──
let CP_ABA = 'turno';
function cpAba(a) { CP_ABA = a; render(); }
function cpDeckCol(lado) {
  const j = cpJ(lado), a = j.ativo, cor = lado === 'l' ? 'a' : 'b';
  const toque = js => `lvdToque(()=>${js})`;
  const ativo = a ? `
    <div class="cpd-ativo">
      <div class="cpd-nome">${esc(a.nome)}</div>
      <div class="cpd-hp">${a.hp ? `${Math.max(0, a.hp - (a.dano || 0))}<small>/${a.hp}</small>` : a.dano ? `−${a.dano}` : '—'}</div>
      <div class="cpd-grade">
        ${[10, 20, 30, 50, 100].map(d => `<button class="lvd-t" onclick="${toque(`cpDano('${lado}',-1,${d})`)}">+${d}</button>`).join('')}
        <button class="lvd-t" onclick="${toque(`cpDano('${lado}',-1,-10)`)}">−10</button>
      </div>
      <div class="cpd-cond">${CP_CONDICOES.map(([k, ic, rot]) => `<button class="lvd-t ${(a.cond || []).includes(k) ? 'on' : ''}" title="${rot}" onclick="${toque(`cpCondicao('${lado}','${k}')`)}">${ic}</button>`).join('')}</div>
      <div class="cpd-linha">
        <select class="cpd-en" onchange="cpEnergia('${lado}',-1,this.value)"><option value="">+ energia</option>${cpEnergiaOpcoes()}</select>
        ${a.hab ? `<button class="lvd-t ${a.habUsada ? 'on' : ''}" onclick="${toque(`cpHabilidade('${lado}',-1)`)}">${a.habUsada ? '✓ HAB.' : 'HAB.'}</button>` : ''}
        <button class="lvd-t cpd-ko" onclick="${toque(`cpNocaute('${lado}',-1)`)}">KO</button>
      </div>
      ${cpEvolucaoSelect(lado, -1, a, 'cpd-en cpd-evo')}
      ${cpInvoluirHtml(lado, -1, a, 'lvd-t cpd-inv')}
      ${a.ferr ? `<div class="cpd-ferr">🔧 ${esc(a.ferr.nome)}</div>` : cpFerramentaHtml(lado, -1, a, 'cpd-en cpd-evo')}
    </div>` : `<div class="cpd-vazio">Sem Ativo — promova do Banco ou escolha no painel.</div>`;
  const banco = (j.banco || []).map((b, i) => `
    <div class="cpd-bc">
      <div class="cpd-bc-n"><span>${esc(b.nome)}</span><b>${b.hp ? Math.max(0, b.hp - (b.dano || 0)) : b.dano ? '−' + b.dano : ''}</b></div>
      <div class="cpd-bc-bt">
        <button class="lvd-t" onclick="${toque(`cpDano('${lado}',${i},10)`)}">+10</button>
        <button class="lvd-t" onclick="${toque(`cpDano('${lado}',${i},30)`)}">+30</button>
        <button class="lvd-t" onclick="${toque(`cpPromover('${lado}',${i})`)}" title="Vai para o Ativo">↑</button>
        <button class="lvd-t cpd-ko" onclick="${toque(`cpNocaute('${lado}',${i})`)}">KO</button>
      </div>
      ${b.hab || cpAntecessor(b) || cpEvolucoes(lado, b).diretas.length + cpEvolucoes(lado, b).rara.length ? `<div class="cpd-bc-extra">
        ${b.hab ? `<button class="lvd-t ${b.habUsada ? 'on' : ''}" onclick="${toque(`cpHabilidade('${lado}',${i})`)}">${b.habUsada ? '✓ HAB.' : 'HAB.'}</button>` : ''}
        ${cpEvolucaoSelect(lado, i, b, 'cpd-en cpd-evo')}${cpInvoluirHtml(lado, i, b, 'lvd-t cpd-inv')}</div>` : ''}
    </div>`).join('');
  const cartas = cpCartasDaLista(lado), d = j.destaque, dOn = cpDestaqueAtivo(d);
  return `<div class="lvd-col lvd-${cor}"><div class="lvd-nome">${esc(j.nome)}</div>${ativo}
    ${banco ? `<div class="cpd-rot">BANCO</div>${banco}` : ''}
    <div class="cpd-rot">DESTAQUE</div>
    <select class="cpd-en cpd-evo" onchange="cpDestacar('${lado}',this.value);this.value=''"><option value="">✨ Mostrar carta…</option>
      ${cartas.map((c, k) => `<option value="${k}">${esc(c.nome)}</option>`).join('')}<option value="__buscar">Buscar pelo nome…</option></select>
    ${d ? `<button class="lvd-t ${dOn ? 'on' : ''}" onclick="lvdToque(()=>cpDestaqueMostrar('${lado}',${!dOn}))">${dOn ? 'Esconder ' : 'Mostrar '}${esc(d.nome)}</button>` : ''}
    <button class="lvd-t cpd-abrir" onclick="lvdToque(()=>cpgAbrir('${lado}'))">🗂️ Ativo + Banco<small>abrir para mexer</small></button></div>`;
}

// ── Evoluir ──
// "Dragapult ex" → dragapult; "Mega Lucario ex" → lucario; "N's Zoroark ex" → zoroark
function cpEspecie(nome) {
  const n = String(nome || '').replace(/\b(ex|EX|V|VSTAR|VMAX|GX)\b/g, ' ').replace(/^.*?['’]s\s+/, '')
    .replace(/\b(Mega|Alolan|Galarian|Hisuian|Paldean|Radiant|Dark|Light|Shining|Ancient|Future)\b/gi, ' ').trim();
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const pal = n.split(/\s+/).filter(Boolean);
  if (typeof EVOLUI_DE === 'undefined') return norm(n);
  for (let i = 0; i < pal.length; i++) { const k = norm(pal.slice(i).join('')); if (k in EVOLUI_DE) return k; }
  for (const p of pal) { const k = norm(p); if (k in EVOLUI_DE) return k; }
  return norm(n);
}
// cartas da lista que evoluem deste Pokémon (e as que dá para pôr com Bala Rara)
function cpEvolucoes(lado, sl) {
  const pokes = cpJ(lado).pokes || [], esp = cpEspecie(sl.nome), mapa = typeof EVOLUI_DE !== 'undefined' ? EVOLUI_DE : {};
  const diretas = [], rara = [];
  pokes.forEach((c, k) => {
    const de = mapa[cpEspecie(c.nome)];
    if (!de) return;
    if (de === esp) diretas.push(k);
    else if (mapa[de] === esp) rara.push(k);
  });
  return { diretas, rara };
}
function cpEvolucaoSelect(lado, i, sl, cls = 'cp-add-en') {
  const { diretas, rara } = cpEvolucoes(lado, sl), pokes = cpJ(lado).pokes || [];
  if (!diretas.length && !rara.length) return '';
  const op = k => `<option value="${k}">${esc(pokes[k].nome)}${pokes[k].set ? ` · ${esc(pokes[k].set)} ${esc(pokes[k].num)}` : ''}</option>`;
  return `<select class="${cls} cp-evo" onchange="cpEvoluir('${lado}',${i},this.value)"><option value="">⤴ Evoluir…</option>
    ${diretas.map(op).join('')}${rara.length ? `<optgroup label="Com Bala Rara">${rara.map(op).join('')}</optgroup>` : ''}</select>`;
}
// Evoluir: mantém dano e energias; condições especiais acabam (regra do jogo); habilidade nova liberada
async function cpEvoluir(lado, i, valor) {
  if (valor === '') return;
  const base = { ...(cpJ(lado).pokes || [])[+valor] }; if (!base.nome) return;
  const antes = cpSlot(cpJ(lado), i); if (!antes) return;
  const de = antes.nome;
  cpMut(lado, i, sl => {
    const anterior = { nome: sl.nome, set: sl.set || '', num: sl.num || '', imgApi: sl.imgApi || '', hp: sl.hp || 0, tipos: sl.tipos || [], hab: sl.hab || '', atq: sl.atq || [], tera: !!sl.tera };
    sl.evoHist = [...(sl.evoHist || []), anterior].slice(-3);
    Object.assign(sl, { nome: base.nome, set: base.set, num: base.num, imgApi: '', hp: 0, tipos: [], hab: '', habUsada: false, atq: [], cond: [], carregando: true, evoluiuDe: de });
  });
  const dados = await cpBuscarCarta(base);
  liveMut(s => {
    const sl = cpSlot(s.j[lado], i);
    if (!sl || sl.nome !== base.nome) return;
    Object.assign(sl, { hp: dados.hp, tipos: dados.tipos, hab: dados.hab, atq: dados.atq, tera: !!dados.tera, imgApi: dados.imgApi || '', carregando: false });
    s.evo = { lado, de, para: base.nome, set: base.set, num: base.num, em: liveAgora() };
  });
  notify(`${de} evoluiu para ${base.nome}`, 'ok');
}
// Involuir (Spray de Involução, MT Involução…): volta para o estágio anterior.
// Dano, energias e ferramenta ficam; condições especiais acabam (como ao evoluir).
function cpAntecessor(sl) {
  if (sl.evoHist?.length) return sl.evoHist[sl.evoHist.length - 1].nome;
  const de = typeof EVOLUI_DE !== 'undefined' ? EVOLUI_DE[cpEspecie(sl.nome)] : '';
  return de || '';
}
function cpInvoluirHtml(lado, i, sl, cls = '') {
  const ant = cpAntecessor(sl); if (!ant || sl.carregando) return '';
  const nome = sl.evoHist?.length ? ant : (cpAcharPorEspecie(lado, ant)?.nome || ant.charAt(0).toUpperCase() + ant.slice(1));
  return `<button class="${cls}" onclick="cpInvoluir('${lado}',${i})" title="Involuir para ${esc(nome)}">⤵ Involuir<small> → ${esc(nome)}</small></button>`;
}
function cpAcharPorEspecie(lado, esp) { return (cpJ(lado).pokes || []).find(c => cpEspecie(c.nome) === esp); }
async function cpInvoluir(lado, i) {
  const sl0 = cpSlot(cpJ(lado), i); if (!sl0) return;
  const de = sl0.nome;
  if (sl0.evoHist?.length) {
    let para = '';
    cpMut(lado, i, sl => { const ant = sl.evoHist.pop(); para = ant.nome; Object.assign(sl, ant, { cond: [], habUsada: false, carregando: false, evoluiuDe: '' }); });
    liveMut(s => { s.evo = { lado, de, para, em: liveAgora(), inv: true }; });
    return notify(`${de} involuiu para ${para}`, 'ok');
  }
  const esp = cpAntecessor(sl0); if (!esp) return notify(`${de} não involui.`, 'warn');
  const base = { ...(cpAcharPorEspecie(lado, esp) || { nome: esp.charAt(0).toUpperCase() + esp.slice(1), set: '', num: '' }) };
  cpMut(lado, i, sl => { Object.assign(sl, { nome: base.nome, set: base.set || '', num: base.num || '', imgApi: '', hp: 0, tipos: [], hab: '', habUsada: false, atq: [], cond: [], tera: false, carregando: true, evoluiuDe: '' }); });
  const dados = await cpBuscarCarta(base);
  liveMut(s => {
    const sl = cpSlot(s.j[lado], i);
    if (!sl || sl.nome !== base.nome) return;
    Object.assign(sl, { hp: dados.hp, tipos: dados.tipos, hab: dados.hab, atq: dados.atq, tera: !!dados.tera, imgApi: dados.imgApi || '', carregando: false });
    s.evo = { lado, de, para: base.nome, em: liveAgora(), inv: true };
  });
  notify(`${de} involuiu para ${base.nome}`, 'ok');
}

// fim do turno: habilidades "uma vez por turno" liberam de novo
function cpLiberarHabilidades(lado) {
  liveMut(s => { const j = s.j[lado]; [j.ativo, ...(j.banco || [])].forEach(sl => { if (sl) sl.habUsada = false; }); });
}

// limpa slots que já estavam salvos com "Tera" no lugar da habilidade
function cpLimparTera(st) {
  ['l', 'r'].forEach(l => { const j = st.j?.[l]; if (!j) return;
    [j.ativo, ...(j.banco || [])].forEach(sl => { if (sl && /^Tera\b/i.test(sl.hab || '')) { sl.hab = ''; sl.habUsada = false; sl.tera = true; } }); });
}


// ═══ Ferramentas (Pokémon Tool) ═══
async function cpAcharId(nome) {
  if (!/^https?:/.test(location.protocol)) return {};
  try { const r = await fetch('/api/card?so=id&nome=' + encodeURIComponent(nome)); if (r.ok && /json/.test(r.headers.get('content-type') || '')) return await r.json(); } catch (e) {}
  return {};
}
async function cpFerramenta(lado, i, valor) {
  if (valor === '') return;
  if (valor === '__tirar') return cpMut(lado, i, sl => { delete sl.ferr; });
  let f;
  if (valor === '__digitar') {
    const nome = prompt('Nome da Ferramenta (em português ou inglês):'); if (!nome) return render();
    f = { nome: nome.trim(), set: '', num: '' };
  } else f = { ...(cpJ(lado).treinos || [])[+valor] };
  if (!f?.nome) return;
  cpMut(lado, i, sl => { sl.ferr = { nome: f.nome, set: f.set || '', num: f.num || '' }; });
  if (!f.set) { const id = await cpAcharId(f.nome); if (id.set) cpMut(lado, i, sl => { if (sl.ferr?.nome === f.nome) Object.assign(sl.ferr, { set: id.set, num: id.num }); }); }
}
// Quais Treinadores da lista são Ferramentas: pergunta a categoria à Limitless (/api/card?so=tipo),
// depois à pokemontcg.io; enquanto não sabe, usa os nomes típicos de Ferramenta (inglês e português).
const CP_FERR_NOMES = /\b(belt|band|cape|charm|board|helmet|goggles|capsule|technical machine|seal stone|crystal|balloon|brace|fan|pearl|mochi|baton|powerglass|amulet|gemstone|exp\.? share|vest|bangle|glasses|cinto|faixa|capa|amuleto|prancha|capacete|[óo]culos|c[áa]psula|m[áa]quina t[ée]cnica|pedra|cristal|bal[ãa]o|bast[ãa]o|p[ée]rola|leque|colete|bracelete)\b/i;
let _cpCats = null; const _cpCatPend = new Set();
function cpCats() { if (!_cpCats) { try { _cpCats = JSON.parse(localStorage.getItem('zardCatCarta') || '{}'); } catch (e) { _cpCats = {}; } } return _cpCats; }
const cpCatChave = c => c.set && c.num ? `${c.set}-${c.num}` : 'n:' + String(c.nome || '').toLowerCase();
function cpCategoria(c) { return cpCats()[cpCatChave(c)] || ''; }
function cpEhFerramenta(c) { const k = cpCategoria(c); return k && k !== '?' ? k === 'ferramenta' : CP_FERR_NOMES.test(c.nome || ''); }
async function cpBuscarCategoria(c) {
  if (/^https?:/.test(location.protocol)) {
    try {
      const qs = c.set && c.num ? `set=${encodeURIComponent(c.set)}&num=${encodeURIComponent(c.num)}` : 'nome=' + encodeURIComponent(c.nome);
      const r = await fetch('/api/card?so=tipo&' + qs);
      if (r.ok && /json/.test(r.headers.get('content-type') || '')) { const j = await r.json(); if (j.cat) return j.cat; }
    } catch (e) {}
  }
  try {
    const l = c.set && c.num ? await cpApi(`set.ptcgoCode:${c.set} number:${String(c.num).replace(/^0+/, '')}`, 1) : await cpApi(`name:"${String(c.nome).replace(/"/g, '')}"`, 1);
    const st = l[0]?.subtypes || [], sup = l[0]?.supertype || '';
    if (st.includes('Pokémon Tool')) return 'ferramenta';
    if (st.includes('Supporter')) return 'apoiador';
    if (st.includes('Stadium')) return 'estadio';
    if (st.includes('Item')) return 'item';
    if (/Energy/.test(sup)) return 'energia';
    if (l[0]) return 'pokemon';
  } catch (e) {}
  return '';
}
function cpClassificar(lado) {
  const faltam = (cpJ(lado).treinos || []).filter(c => !cpCategoria(c) && !_cpCatPend.has(cpCatChave(c)));
  if (!faltam.length) return;
  faltam.forEach(c => _cpCatPend.add(cpCatChave(c)));
  Promise.all(faltam.map(async c => { const cat = await cpBuscarCategoria(c); cpCats()[cpCatChave(c)] = cat || '?'; }))
    .then(() => { try { localStorage.setItem('zardCatCarta', JSON.stringify(cpCats())); } catch (e) {} faltam.forEach(c => _cpCatPend.delete(cpCatChave(c))); if (/^live/.test(G.view)) render(); });
}
function cpFerramentaHtml(lado, i, sl, cls = 'cp-add-en') {
  if (sl.ferr) return `<span class="cp-ferr" title="Ferramenta">🔧 ${esc(sl.ferr.nome)} <button onclick="cpFerramenta('${lado}',${i},'__tirar')" title="Tirar a ferramenta">×</button></span>`;
  cpClassificar(lado);
  const t = (cpJ(lado).treinos || []).map((c, k) => [c, k]).filter(([c]) => cpEhFerramenta(c));
  const procurando = (cpJ(lado).treinos || []).some(c => _cpCatPend.has(cpCatChave(c)));
  return `<select class="${cls}" onchange="cpFerramenta('${lado}',${i},this.value)"><option value="">🔧 ferramenta</option>
    ${t.map(([c, k]) => `<option value="${k}">${esc(c.nome)}</option>`).join('')}${!t.length ? `<option value="" disabled>${procurando ? 'procurando ferramentas na lista…' : 'nenhuma ferramenta na lista'}</option>` : ''}<option value="__digitar">Digitar o nome…</option></select>`;
}

// ═══ Carta em destaque (aparece no lugar do Banco, no painel do jogador) ═══
const CP_DESTAQUE_SEG = 10;
function cpCartasDaLista(lado) {
  const j = cpJ(lado);
  return [...(j.treinos || []).map(c => ({ ...c, tipo: 'trainer' })), ...(j.pokes || []).map(c => ({ ...c, tipo: 'pokemon' }))];
}
async function cpDestacar(lado, valor) {
  if (valor === '') return;
  let c;
  if (valor === '__buscar') {
    const nome = prompt('Nome da carta (em português ou inglês):'); if (!nome) return render();
    c = { nome: nome.trim(), set: '', num: '', tipo: '' };
  } else c = { ...cpCartasDaLista(lado)[+valor] };
  if (!c?.nome) return;
  const auto = LIVE.st.destaqueAuto !== false;
  const cat = c.tipo === 'pokemon' ? 'pokemon' : (cpCategoria(c) || '').replace('?', '');
  liveMut(s => { s.j[lado].destaque = { nome: c.nome, set: c.set || '', num: c.num || '', tipo: c.tipo || '', cat, visivel: true, em: liveAgora(), ate: auto ? liveAgora() + CP_DESTAQUE_SEG * 1000 : 0 }; });
  if (!c.set) { const id = await cpAcharId(c.nome); if (id.set) { c.set = id.set; c.num = id.num; liveMut(s => { const d = s.j[lado].destaque; if (d?.nome === c.nome) Object.assign(d, { set: id.set, num: id.num }); }); } }
  if (!cat) { const k = await cpBuscarCategoria(c); if (k) liveMut(s => { const d = s.j[lado].destaque; if (d?.nome === c.nome) d.cat = k; }); }
}
function cpDestaqueMostrar(lado, mostrar) {
  const auto = LIVE.st.destaqueAuto !== false;
  liveMut(s => { const d = s.j[lado].destaque; if (!d) return; d.visivel = mostrar; if (mostrar) { d.em = liveAgora(); d.ate = auto ? liveAgora() + CP_DESTAQUE_SEG * 1000 : 0; } });
}
function cpDestaqueAtivo(d) { return !!(d && d.visivel && (!d.ate || liveAgora() < d.ate)); }
function cpDestaqueHtml(lado) {
  const j = cpJ(lado), d = j.destaque, cartas = cpCartasDaLista(lado), ativo = cpDestaqueAtivo(d);
  const tr = cartas.map((c, k) => [c, k]).filter(([c]) => c.tipo === 'trainer'), pk = cartas.map((c, k) => [c, k]).filter(([c]) => c.tipo === 'pokemon');
  const op = ([c, k]) => `<option value="${k}">${esc(c.nome)}</option>`;
  const u = d ? cpImg(d) : '';
  return `<div class="lv-lbl">Carta em destaque</div>
    <div class="cp-dest">
      <select onchange="cpDestacar('${lado}',this.value);this.value=''"><option value="">✨ Mostrar uma carta…</option>
        ${tr.length ? `<optgroup label="Treinadores">${tr.map(op).join('')}</optgroup>` : ''}${pk.length ? `<optgroup label="Pokémon">${pk.map(op).join('')}</optgroup>` : ''}
        <option value="__buscar">Buscar pelo nome…</option></select>
      ${d ? `<div class="cp-dest-atual ${ativo ? 'on' : ''}">
        <div class="cp-img">${u ? `<img src="${esc(u)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</div>
        <div style="flex:1;min-width:0"><b>${esc(d.nome)}</b><div class="muted small">${ativo ? 'no ar' + (d.ate ? ' (some sozinha)' : '') : 'escondida'}</div></div>
        <button class="btn btn-xs ${ativo ? '' : 'btn-p'}" onclick="cpDestaqueMostrar('${lado}',${!ativo})">${ativo ? 'Esconder' : 'Mostrar'}</button></div>` : ''}
    </div>`;
}
function cpDestaqueAuto(v) { liveMut(s => { s.destaqueAuto = v; }); }

// ═══ Tablet: tela "Ativo + Banco" ═══
// Mostra o Ativo e o Banco em quadros grandes; toca num deles e os controles aparecem embaixo, em botões grandes.
let LVD_CAMPO = null;   // { lado, sel: -1 (Ativo) | índice do Banco, add: '' | 'ativo' | 'banco' }
function cpgAbrir(lado) { LVD_CAMPO = { lado, sel: -1, add: '', abrindo: true }; render(); }
function cpgFechar() { LVD_CAMPO = null; render(); }
function cpgSel(i) { LVD_CAMPO.sel = i; LVD_CAMPO.add = ''; render(); }
function cpgAdd(onde) { LVD_CAMPO.add = LVD_CAMPO.add === onde ? '' : onde; render(); }
async function cpgColocar(valor) {
  const { lado, add } = LVD_CAMPO;
  LVD_CAMPO.add = '';
  const nBanco = (cpJ(lado).banco || []).length;
  const feito = cpColocar(lado, add === 'ativo' ? -1 : 'banco', valor);
  // seleciona o Pokémon que acabou de entrar (se entrou mesmo)
  if (LVD_CAMPO && (add === 'ativo' ? cpJ(lado).ativo : (cpJ(lado).banco || []).length > nBanco)) LVD_CAMPO.sel = add === 'ativo' ? -1 : nBanco;
  render();
  await feito; if (LVD_CAMPO) render();
}
function cpgAcao(fn) { lvdToque(fn); setTimeout(() => { if (!LVD_CAMPO) return; const j = cpJ(LVD_CAMPO.lado); if (LVD_CAMPO.sel >= 0 && !(j.banco || [])[LVD_CAMPO.sel]) LVD_CAMPO.sel = j.ativo ? -1 : 0; render(); }, 0); }
function cpgPromover(i) { cpgAcao(() => cpPromover(LVD_CAMPO.lado, i)); LVD_CAMPO.sel = -1; }

function cpgTile(lado, sl, i, sel) {
  const img = cpImg(sl), pc = sl.hp ? Math.max(0, 1 - (sl.dano || 0) / sl.hp) * 100 : 100;
  return `<button class="cpg-tile ${i < 0 ? 'ativo' : ''} ${sel ? 'sel' : ''}" onclick="cpgSel(${i})">
    <div class="cpg-arte">${img ? `<img src="${esc(img)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
      ${i < 0 ? '<span class="cpg-tag">ATIVO</span>' : ''}${sl.tera ? '<span class="cpg-tag tera">TERA</span>' : ''}</div>
    <div class="cpg-nm">${esc(sl.nome)}</div>
    <div class="cpg-hp"><b>${sl.hp ? Math.max(0, sl.hp - (sl.dano || 0)) : sl.dano ? '−' + sl.dano : '?'}</b>${sl.hp ? `<small>/${sl.hp}</small>` : ''}</div>
    <div class="cpg-barra"><i style="width:${pc}%" class="${pc <= 25 ? 'baixo' : pc <= 50 ? 'medio' : ''}"></i></div>
    <div class="cpg-mini">${(sl.en || []).map(t => cpEnergiaChip(t)).join('')}${(sl.cond || []).map(c => (CP_CONDICOES.find(x => x[0] === c) || [])[1] || '').join('')}${sl.ferr ? '🔧' : ''}${sl.hab ? `<span class="cpg-hab ${sl.habUsada ? 'on' : ''}">HAB</span>` : ''}</div>
  </button>`;
}

function cpgControles(lado, sl, i) {
  const t = js => `cpgAcao(()=>${js})`, ativo = i < 0;
  return `<div class="cpg-ctrl">
    <div class="cpg-ctrl-topo">
      <div><div class="cpg-ctrl-nm">${ativo ? '<span class="cpg-tag">ATIVO</span> ' : '<span class="cpg-tag banco">BANCO</span> '}${esc(sl.nome)}${sl.carregando ? ' <small>carregando…</small>' : ''}</div>
        <div class="cpg-ctrl-hp"><b>${sl.hp ? Math.max(0, sl.hp - (sl.dano || 0)) : '—'}</b><small>/ <input type="number" inputmode="numeric" min="0" step="10" value="${sl.hp || ''}" placeholder="HP" onchange="cpHp('${lado}',${i},this.value)"></small></div></div>
      <div class="cpg-acoes">
        ${!ativo ? `<button class="lvd-t cpg-sobe" onclick="cpgPromover(${i})">↑ Vai para o Ativo</button>` : ''}
        <button class="lvd-t cpd-ko" onclick="${t(`cpNocaute('${lado}',${i})`)}">KO</button>
        <button class="lvd-t" onclick="${t(`cpRemover('${lado}',${i})`)}" title="Tirar do campo sem nocaute">Tirar</button>
      </div>
    </div>
    <div class="cpg-sec"><span>DANO</span><div class="cpg-dano">
      ${[10, 20, 30, 40, 50, 60, 100, 120].map(d => `<button class="lvd-t" onclick="${t(`cpDano('${lado}',${i},${d})`)}">+${d}</button>`).join('')}
      <button class="lvd-t cpg-cura" onclick="${t(`cpDano('${lado}',${i},-10)`)}">−10</button>
      <button class="lvd-t cpg-cura" onclick="${t(`cpDano('${lado}',${i},-30)`)}">−30</button>
      <button class="lvd-t cpg-cura" onclick="${t(`cpCurar('${lado}',${i})`)}">♥ Curar</button></div></div>
    <div class="cpg-sec"><span>ENERGIAS <small>toque na ligada para tirar</small></span>
      <div class="cpg-en-ligadas">${(sl.en || []).length ? sl.en.map((e, k) => `<button class="cpg-en on" onclick="${t(`cpTirarEnergia('${lado}',${i},${k})`)}" title="Tirar">${cpEnergiaChip(e)}<i>×</i></button>`).join('') : '<em>nenhuma</em>'}</div>
      <div class="cpg-en-paleta">${Object.entries(CP_ENERGIAS).map(([k, v]) => `<button class="cpg-en" onclick="${t(`cpEnergia('${lado}',${i},'${k}')`)}" title="Energia ${esc(v)}">${cpEnergiaChip(k)}<small>${esc(v.replace(/ \(.*/, ''))}</small></button>`).join('')}</div></div>
    ${ativo ? `<div class="cpg-sec"><span>CONDIÇÕES</span><div class="cpg-cond">${CP_CONDICOES.map(([k, ic, rot]) => `<button class="lvd-t ${(sl.cond || []).includes(k) ? 'on' : ''}" onclick="${t(`cpCondicao('${lado}','${k}')`)}">${ic}<small>${rot}</small></button>`).join('')}</div></div>` : ''}
    <div class="cpg-sec cpg-linha">
      ${sl.hab ? `<button class="lvd-t cpg-hab-bt ${sl.habUsada ? 'on' : ''}" onclick="${t(`cpHabilidade('${lado}',${i})`)}"><small>HABILIDADE</small>${esc(sl.hab)} ${sl.habUsada ? '✓' : ''}</button>` : ''}
      <button class="lvd-t ${sl.tera ? 'on' : ''}" onclick="${t(`cpTera('${lado}',${i})`)}">TERA</button>
      ${sl.ferr ? `<button class="lvd-t" onclick="${t(`cpFerramenta('${lado}',${i},'__tirar')`)}">🔧 ${esc(sl.ferr.nome)} ×</button>` : cpFerramentaHtml(lado, i, sl, 'cpd-en cpg-sel')}
      ${cpEvolucaoSelect(lado, i, sl, 'cpd-en cpg-sel')}
      ${cpInvoluirHtml(lado, i, sl, 'lvd-t cpg-inv')}
    </div>
  </div>`;
}

function cpGerenciarHtml() {
  if (!LVD_CAMPO) return '';
  const { lado, add } = LVD_CAMPO, j = cpJ(lado), banco = j.banco || [], max = cpBancoMax(lado, LIVE.st);
  if (LVD_CAMPO.sel >= 0 && !banco[LVD_CAMPO.sel]) LVD_CAMPO.sel = -1;
  if (LVD_CAMPO.sel < 0 && !j.ativo && banco.length) LVD_CAMPO.sel = 0;
  const sel = LVD_CAMPO.sel, alvo = sel < 0 ? j.ativo : banco[sel];
  const pokes = (j.pokes || []).map((c, k) => `<button class="lvd-t" onclick="cpgColocar('${k}')">${esc(c.nome)}</button>`).join('');
  const abrindo = LVD_CAMPO.abrindo; LVD_CAMPO.abrindo = false;   // anima só ao abrir, não a cada toque
  return `<div class="cpg ${abrindo ? 'abrindo' : ''}" role="dialog" aria-label="Ativo e Banco">
    <div class="cpg-topo"><b>${esc(j.nome)}</b><span>Ativo + Banco ${banco.length}/${max}</span>
      <button class="cpg-x" onclick="cpgFechar()" title="Fechar">×</button></div>
    <div class="cpg-tiles">
      ${j.ativo ? cpgTile(lado, j.ativo, -1, sel < 0) : `<button class="cpg-tile cpg-novo ${add === 'ativo' ? 'sel' : ''}" onclick="cpgAdd('ativo')"><b>+</b>Ativo</button>`}
      <div class="cpg-div"></div>
      ${banco.map((b, i) => cpgTile(lado, b, i, sel === i)).join('')}
      ${banco.length < max ? `<button class="cpg-tile cpg-novo ${add === 'banco' ? 'sel' : ''}" onclick="cpgAdd('banco')"><b>+</b>Banco</button>` : ''}
    </div>
    ${add ? `<div class="cpg-ctrl"><div class="cpg-sec"><span>COLOCAR NO ${add === 'ativo' ? 'ATIVO' : 'BANCO'}</span>
        <div class="cpg-lista">${pokes}<button class="lvd-t" onclick="cpgColocar('__buscar')">🔎 Buscar pelo nome…</button></div></div></div>`
      : alvo ? cpgControles(lado, alvo, sel) : '<div class="cpg-ctrl cpg-vazio">Toque em “+ Ativo” para colocar um Pokémon.</div>'}
  </div>`;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && LVD_CAMPO) cpgFechar(); });
