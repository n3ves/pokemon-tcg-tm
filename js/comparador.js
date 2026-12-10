// ═══ Comparador de listas: o que muda entre a Lista 1 e a Lista 2 ═══
const CMP = (() => {
  const base = { l1: { nome: 'Lista 1', lista: '' }, l2: { nome: 'Lista 2', lista: '' }, iguais: false };
  try { const s = JSON.parse(localStorage.getItem('zardComparador') || 'null'); if (s) return { ...base, ...s, l1: { ...base.l1, ...s.l1 }, l2: { ...base.l2, ...s.l2 } }; } catch (e) {}
  return base;
})();
function cmpSalvar() { try { localStorage.setItem('zardComparador', JSON.stringify(CMP)); } catch (e) {} }

const CMP_TIPOS = [['pokemon', 'Pokémon'], ['trainer', 'Treinadores'], ['energy', 'Energias']];
const _cmpNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

// Junta as duas listas carta a carta. Mesma carta = mesmo set+número, ou mesmo nome
// (Pokémon só pelo nome quando a lista não traz set/número — outra impressão pode ter outros ataques).
function cmpCalcular() {
  const grupos = [];
  const achar = c => grupos.find(g => g.tipo === c.tipo && (
    (c.set && g.chaves.has(`${c.set}|${c.num}`)) ||
    ((c.tipo !== 'pokemon' || !c.set || !g.temSet) && g.nomes.has(_cmpNorm(c.nome)))));
  ['l1', 'l2'].forEach(lado => simLerLista(CMP[lado].lista).forEach(c => {
    let g = achar(c);
    if (!g) { g = { tipo: c.tipo, carta: c, chaves: new Set(), nomes: new Set(), temSet: false, l1: 0, l2: 0, nomesPorLado: {} }; grupos.push(g); }
    if (c.set) { g.chaves.add(`${c.set}|${c.num}`); g.temSet = true; if (!g.carta.set) g.carta = c; }
    g.nomes.add(_cmpNorm(c.nome));
    g[lado] += c.qtd;
    g.nomesPorLado[lado] = g.nomesPorLado[lado] || c.nome;
  }));
  grupos.forEach(g => {
    g.dif = g.l2 - g.l1;
    // nome exibido: o da Lista 1; se a Lista 2 chama diferente (outro idioma), mostra os dois
    const n1 = g.nomesPorLado.l1, n2 = g.nomesPorLado.l2;
    g.nome = n1 || n2;
    g.outroNome = n1 && n2 && _cmpNorm(n1) !== _cmpNorm(n2) ? n2 : '';
  });
  return grupos;
}

function cmpCartaMini(g) {
  const [u1, u2] = simImgUrls(g.carta);
  return `<div class="cmp-img t-${g.tipo}">${u1 ? `<img src="${u1}" data-alt="${u2}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="simImgErro(this)">` : ''}</div>`;
}
function cmpLinha(g) {
  const d = g.dif;
  return `<div class="cmp-row ${d > 0 ? 'mais' : d < 0 ? 'menos' : ''}">
    ${cmpCartaMini(g)}
    <div class="cmp-nm"><div>${esc(g.nome)}</div><div class="muted small">${g.carta.set ? `${esc(g.carta.set)} ${esc(g.carta.num)}` : ''}${g.outroNome ? ` · na Lista 2: ${esc(g.outroNome)}` : ''}</div></div>
    <div class="cmp-q ${g.l1 ? '' : 'zero'}">${g.l1}</div>
    <div class="cmp-q ${g.l2 ? '' : 'zero'}">${g.l2}</div>
    <div class="cmp-d">${d ? `<span class="cmp-dif ${d > 0 ? 'mais' : 'menos'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</span>` : '<span class="muted">=</span>'}</div>
  </div>`;
}

function cmpTexto() {
  const gs = cmpCalcular().filter(g => g.dif);
  const n1 = CMP.l1.nome || 'Lista 1', n2 = CMP.l2.nome || 'Lista 2';
  const linhas = [`*${n2}* em relação a *${n1}*:`];
  CMP_TIPOS.forEach(([t, rot]) => {
    const l = gs.filter(g => g.tipo === t);
    if (!l.length) return;
    linhas.push('', `${rot}:`);
    l.sort((a, b) => b.dif - a.dif).forEach(g => linhas.push(`${g.dif > 0 ? '+' : '−'}${Math.abs(g.dif)} ${g.nome}${g.l1 && g.l2 ? ` (${g.l1} → ${g.l2})` : ''}`));
  });
  if (!gs.length) linhas.push('As listas são iguais.');
  return linhas.join('\n');
}
function cmpCopiar() {
  navigator.clipboard.writeText(cmpTexto()).then(() => notify('Diferenças copiadas', 'ok')).catch(() => notify('Não consegui copiar.', 'err'));
}

function cmpSetLista(lado, txt) { CMP[lado].lista = txt; cmpSalvar(); cmpAtualizar(); }
function cmpSet(k, v) { CMP[k] = v; cmpSalvar(); render(); }
function cmpTrocar() { [CMP.l1, CMP.l2] = [CMP.l2, CMP.l1]; cmpSalvar(); render(); }
function cmpLimpar(lado) { CMP[lado] = { nome: lado === 'l1' ? 'Lista 1' : 'Lista 2', lista: '' }; cmpSalvar(); render(); }
function cmpCarregar(lado, chave) {
  if (!chave) return;
  const [tid, pid] = chave.split('|');
  const p = G.tours.find(x => x.id === tid)?.players.find(x => x.id === pid);
  if (!p) return;
  CMP[lado] = { nome: p.name + (p.deckArchetype ? ` (${p.deckArchetype})` : ''), lista: p.deckList };
  cmpSalvar(); render();
}
// atualiza só o resultado (o campo de texto não perde o foco)
function cmpAtualizar() {
  ['l1', 'l2'].forEach(l => { const el = document.getElementById('cmp-st-' + l); if (el) el.innerHTML = cmpStatus(l); });
  const r = document.getElementById('cmp-res'); if (r) r.innerHTML = cmpResultadoHtml();
}
function cmpStatus(lado) {
  const cartas = simLerLista(CMP[lado].lista);
  if (!cartas.length) return '<span class="muted">Cole a lista (formato PTCGL / Limitless) ou carregue de um torneio.</span>';
  const soma = t => cartas.filter(c => !t || c.tipo === t).reduce((n, c) => n + c.qtd, 0);
  const total = soma();
  return `<span class="${total === 60 ? 'sim-ok' : 'sim-err'}">${total === 60 ? '✓' : '⚠'} ${total} cartas</span>
    <span class="muted">${soma('pokemon')} Pokémon · ${soma('trainer')} Treinadores · ${soma('energy')} Energias</span>`;
}

function cmpResultadoHtml() {
  const t1 = simLerLista(CMP.l1.lista).length, t2 = simLerLista(CMP.l2.lista).length;
  if (!t1 || !t2) return `<div class="card empty" style="padding:28px">Cole as duas listas para ver as diferenças.</div>`;
  const gs = cmpCalcular();
  const so1 = gs.filter(g => g.l1 && !g.l2), so2 = gs.filter(g => g.l2 && !g.l1), qtd = gs.filter(g => g.l1 && g.l2 && g.dif), iguais = gs.filter(g => !g.dif);
  const trocadas = gs.reduce((n, g) => n + Math.max(0, g.dif), 0);
  const n1 = esc(CMP.l1.nome || 'Lista 1'), n2 = esc(CMP.l2.nome || 'Lista 2');
  const cab = `<div class="cmp-row cmp-cab"><div></div><div>Carta</div><div class="cmp-q" title="${n1}">L1</div><div class="cmp-q" title="${n2}">L2</div><div class="cmp-d">Dif.</div></div>`;
  const bloco = (titulo, sub, lista, aberto = true, extra = '') => !lista.length ? '' : `
    <details class="card cmp-bloco" ${aberto ? 'open' : ''} ${extra}>
      <summary><h3>${titulo} <span class="muted small">(${lista.length})</span></h3><span class="muted small">${sub}</span></summary>
      ${cab}
      ${CMP_TIPOS.map(([t, rot]) => { const l = lista.filter(g => g.tipo === t); return l.length ? `<div class="cmp-tipo">${rot}</div>${l.sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif) || b.l1 + b.l2 - a.l1 - a.l2).map(cmpLinha).join('')}` : ''; }).join('')}
    </details>`;
  return `
<div class="cmp-resumo">
  <div class="cmp-kpi"><b>${trocadas}</b><span>carta${trocadas === 1 ? '' : 's'} trocada${trocadas === 1 ? '' : 's'}</span></div>
  <div class="cmp-kpi"><b class="cmp-dif menos">${so1.length}</b><span>só em ${n1}</span></div>
  <div class="cmp-kpi"><b class="cmp-dif mais">${so2.length}</b><span>só em ${n2}</span></div>
  <div class="cmp-kpi"><b>${qtd.length}</b><span>com quantidade diferente</span></div>
  <div class="cmp-kpi"><b>${iguais.length}</b><span>iguais</span></div>
</div>
${trocadas ? '' : '<div class="card empty mb16">As duas listas são iguais. 🎯</div>'}
${bloco(`Só em ${n1}`, 'saíram', so1)}
${bloco(`Só em ${n2}`, 'entraram', so2)}
${bloco('Quantidade diferente', `+ = a ${n2} tem mais`, qtd)}
${bloco('Iguais nas duas', '', iguais, CMP.iguais, 'ontoggle="CMP.iguais=this.open;cmpSalvar()"')}`;
}

function renderComparador() {
  const salvas = simListasSalvas();
  const box = lado => `<div class="card sim-pl ${lado === 'l1' ? 'sim-a' : 'sim-b'}">
    <div class="sim-head"><span class="sim-tag">${lado === 'l1' ? '1' : '2'}</span>
      <input type="text" class="sim-nome" value="${esc(CMP[lado].nome)}" oninput="CMP.${lado}.nome=this.value;cmpSalvar()" onchange="cmpAtualizar()" aria-label="Nome da lista">
      <button class="btn btn-xs" onclick="cmpLimpar('${lado}')">Limpar</button>
    </div>
    ${salvas.length ? `<select class="mb8" style="width:100%" onchange="cmpCarregar('${lado}',this.value)">
      <option value="">Carregar lista de um torneio…</option>
      ${salvas.map(s => `<option value="${esc(s.k)}">${esc(s.nome)} · ${esc(s.deck)} — ${esc(s.tour)}${s.data ? ' (' + s.data.split('-').reverse().join('/') + ')' : ''}</option>`).join('')}
    </select>` : ''}
    <textarea class="sim-lista" placeholder="Pokémon: 19&#10;4 Dreepy TWM 128&#10;…" oninput="cmpSetLista('${lado}',this.value)">${esc(CMP[lado].lista)}</textarea>
    <div class="sim-status" id="cmp-st-${lado}">${cmpStatus(lado)}</div>
  </div>`;
  return `
<div class="fx mb16" style="align-items:flex-end;gap:12px;flex-wrap:wrap">
  <div style="flex:1;min-width:220px">
    <h1 class="mb4">Comparador de listas</h1>
    <div class="muted small">Cole duas listas e veja o que entrou, o que saiu e o que mudou de quantidade.</div>
  </div>
  <div class="fx gap6">
    <button class="btn btn-sm" onclick="cmpTrocar()"><i class="ti ti-arrows-exchange"></i> Trocar lados</button>
    <button class="btn btn-sm btn-p" onclick="cmpCopiar()"><i class="ti ti-copy"></i> Copiar diferenças</button>
  </div>
</div>
<div class="sim-grid mb16">${box('l1')}${box('l2')}</div>
<div id="cmp-res">${cmpResultadoHtml()}</div>`;
}
