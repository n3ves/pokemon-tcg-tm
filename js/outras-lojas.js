// ═══ Eventos Próximos · agenda de Cups e Challenges da região (dados do pokedata.ovh via coletor) ═══
const OL = { carregado: false, carregando: false, erro: '', eventos: [], tipo: 'todos', periodo: '30', cidade: '' };
const OL_ZARD = { lat: -22.8931, lng: -43.5655 };   // ZardPoint, para a distância

function olHoje() { return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }); }
function olEhZard(e) { return /zard\s*point/i.test(e.loja || ''); }
function olEhCup(e) { return /cup/i.test(e.tipo || ''); }

async function olCarregar(forcar) {
  if (OL.carregando || (OL.carregado && !forcar)) return;
  OL.carregando = true; OL.erro = '';
  try {
    const r = await fetch(`${SB_URL}/rest/v1/eventos_externos?select=guid,tipo,nome,data,hora,loja,endereco,cidade,url,lat,lng,custo,inscritos,visto_em&data=gte.${olHoje()}&order=data.asc,hora.asc`,
      { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } });
    if (!r.ok) throw new Error(r.status === 404 ? 'tabela' : 'HTTP ' + r.status);
    OL.eventos = (await r.json()).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    OL.carregado = true;
  } catch (e) { OL.erro = e.message; }
  OL.carregando = false;
  if (G.view === 'outras' || G.view === 'home') render();
}

function olDistKm(e) {
  if (e.lat == null || e.lng == null) return null;
  const rad = x => x * Math.PI / 180, R = 6371;
  const dLat = rad(e.lat - OL_ZARD.lat), dLng = rad(e.lng - OL_ZARD.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(OL_ZARD.lat)) * Math.cos(rad(e.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function olCusto(c) {
  const s = String(c || '').replace(/[^\d,.]/g, '').replace(',', '.');
  const n = parseFloat(s);
  if (!s || isNaN(n)) return '';
  return 'R$ ' + (Number.isInteger(n) ? n : n.toFixed(2).replace('.', ','));
}

function olDataLabel(iso) {
  const hoje = olHoje();
  const d = new Date(iso + 'T12:00:00');
  const amanha = new Date(hoje + 'T12:00:00'); amanha.setDate(amanha.getDate() + 1);
  const curto = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '').replace(',', '');
  if (iso === hoje) return `Hoje · ${curto}`;
  if (iso === amanha.toLocaleDateString('sv-SE')) return `Amanhã · ${curto}`;
  return curto.charAt(0).toUpperCase() + curto.slice(1);
}

function olFiltrados() {
  const hoje = olHoje();
  let limite = null;
  if (OL.periodo !== 'tudo') { const d = new Date(hoje + 'T12:00:00'); d.setDate(d.getDate() + +OL.periodo); limite = d.toLocaleDateString('sv-SE'); }
  return OL.eventos.filter(e => !olEhZard(e)
    && (OL.tipo === 'todos' || (OL.tipo === 'cup') === olEhCup(e))
    && (!OL.cidade || e.cidade === OL.cidade)
    && (!limite || e.data <= limite));
}

function setOl(k, v) { OL[k] = v; render(); }

function olTextoAgenda(lista) {
  const linhas = ['🏆 *Agenda competitiva — Pokémon TCG (RJ)*', ''];
  let dia = '';
  for (const e of lista) {
    if (e.data !== dia) { dia = e.data; linhas.push(`📅 *${olDataLabel(e.data)}*`); }
    const custo = olCusto(e.custo);
    linhas.push(`• ${e.hora} — ${olEhCup(e) ? 'CUP' : 'Challenge'} na ${e.loja} (${e.cidade})${custo ? ' · ' + custo : ''}`);
  }
  linhas.push('', 'Bora representar a ZardPoint! 🔥');
  return linhas.join('\n');
}

function olCopiarAgenda() {
  const lista = olFiltrados();
  if (!lista.length) return notify('Nada para copiar com esse filtro.', 'warn');
  navigator.clipboard.writeText(olTextoAgenda(lista))
    .then(() => notify(`Agenda copiada (${lista.length} eventos)`, 'ok'))
    .catch(() => notify('Não consegui copiar.', 'err'));
}

function renderOutrasLojas() {
  olCarregar();
  const cab = `
<div class="fx mb16" style="align-items:flex-end;gap:12px;flex-wrap:wrap">
  <div style="flex:1;min-width:220px">
    <h1 class="mb4">Eventos Próximos</h1>
    <div class="muted small">Cups e Challenges que vão rolar no estado do Rio. Bora jogar, treinar e representar a loja.</div>
  </div>
  <div class="fx gap6">
    <button class="btn btn-sm" onclick="olCarregar(true)" title="Recarregar"><i class="ti ti-refresh"></i></button>
    <button class="btn btn-sm btn-p" onclick="olCopiarAgenda()"><i class="ti ti-brand-whatsapp"></i> Copiar agenda</button>
  </div>
</div>`;

  if (!OL.carregado) {
    if (OL.erro === 'tabela') return cab + `<div class="card empty"><i class="ti ti-database-off" style="font-size:28px"></i>
      <div class="mt8">A tabela <code>eventos_externos</code> ainda não existe no Supabase.</div>
      <div class="muted small mt4">Rode o <strong>eventos-externos.sql</strong> no SQL Editor e depois o coletor.</div></div>`;
    if (OL.erro) return cab + `<div class="card empty"><i class="ti ti-wifi-off" style="font-size:28px"></i><div class="mt8">Não consegui carregar (${esc(OL.erro)}).</div>
      <button class="btn btn-sm mt8" onclick="olCarregar(true)">Tentar de novo</button></div>`;
    return cab + `<div class="card empty"><div class="spinner"></div><div class="mt8 muted">Carregando agenda…</div></div>`;
  }

  const outros = OL.eventos.filter(e => !olEhZard(e));
  const cidades = [...new Set(outros.map(e => e.cidade).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const lista = olFiltrados();
  const ultima = OL.eventos.reduce((m, e) => (e.visto_em > m ? e.visto_em : m), '');
  const nCup = lista.filter(olEhCup).length;

  const filtros = `
<div class="fx gap8 mb16" style="flex-wrap:wrap;align-items:center">
  <div class="fx gap6">
    ${[['todos', 'Todos'], ['cup', 'Cups'], ['challenge', 'Challenges']].map(([id, l]) =>
      `<div class="chip ${OL.tipo === id ? 'on' : ''}" onclick="setOl('tipo','${id}')">${l}</div>`).join('')}
  </div>
  <div class="fx gap6">
    ${[['7', '7 dias'], ['30', '30 dias'], ['tudo', 'Tudo']].map(([id, l]) =>
      `<div class="chip ${OL.periodo === id ? 'on' : ''}" onclick="setOl('periodo','${id}')">${l}</div>`).join('')}
  </div>
  <select style="width:auto;min-width:170px" onchange="setOl('cidade',this.value)">
    <option value="">Todas as cidades</option>
    ${cidades.map(c => `<option ${OL.cidade === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
  </select>
</div>`;

  const resumo = `
<div class="ol-stats mb16">
  <div class="ol-stat"><b>${lista.length}</b><span>eventos</span></div>
  <div class="ol-stat"><b>${nCup}</b><span>Cups</span></div>
  <div class="ol-stat"><b>${lista.length - nCup}</b><span>Challenges</span></div>
  <div class="ol-stat"><b>${new Set(lista.map(e => e.loja)).size}</b><span>lojas</span></div>
</div>`;

  if (!lista.length) return cab + filtros + `<div class="card empty"><i class="ti ti-calendar-off" style="font-size:28px"></i><div class="mt8">Nenhum evento nesse filtro.</div></div>`;

  let html = '', dia = '';
  for (const e of lista) {
    if (e.data !== dia) { if (dia) html += '</div>'; dia = e.data; html += `<div class="ol-dia"><div class="ol-dia-tit">${olDataLabel(e.data)}</div>`; }
    const km = olDistKm(e), custo = olCusto(e.custo), cup = olEhCup(e);
    const mapa = e.lat != null ? `https://www.google.com/maps/search/?api=1&query=${e.lat},${e.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.endereco || e.loja)}`;
    html += `
  <div class="ol-ev ${cup ? 'cup' : ''}">
    <div class="ol-hora">${esc(e.hora || '--:--')}</div>
    <div class="ol-info">
      <div class="fx gap6" style="align-items:center;flex-wrap:wrap">
        <span class="ol-tipo ${cup ? 'cup' : ''}">${cup ? 'CUP' : 'CHALLENGE'}</span>
        <strong class="ol-loja">${esc(e.loja)}</strong>
      </div>
      <div class="ol-nome">${esc(e.nome)}</div>
      <div class="ol-meta">
        <span><i class="ti ti-map-pin"></i>${esc(e.cidade)}${km != null ? ` · ~${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km` : ''}</span>
        ${custo ? `<span><i class="ti ti-ticket"></i>${custo}</span>` : ''}
        ${e.inscritos ? `<span><i class="ti ti-users"></i>${e.inscritos}</span>` : ''}
      </div>
    </div>
    <div class="ol-acoes">
      <a class="btn btn-xs" href="${esc(mapa)}" target="_blank" rel="noopener" title="Abrir no mapa"><i class="ti ti-map-2"></i><span class="ol-al">Mapa</span></a>
      ${e.url ? `<a class="btn btn-xs" href="${esc(e.url)}" target="_blank" rel="noopener" title="Página oficial do evento"><i class="ti ti-external-link"></i><span class="ol-al">Evento</span></a>` : ''}
    </div>
  </div>`;
  }
  html += '</div>';

  const rodape = `<div class="muted small mt16" style="text-align:center">Fonte: pokedata.ovh${ultima ? ` · atualizado ${new Date(ultima).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''} · confirme horário e inscrição com a loja</div>`;
  return cab + filtros + resumo + html + rodape;
}

// Cartão da Home: os 3 próximos eventos da região
function renderHomeEventos() {
  olCarregar();
  if (!OL.carregado) return '';
  const agora = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 16);
  const prox = OL.eventos.filter(e => !olEhZard(e) && `${e.data} ${e.hora || '23:59'}` >= agora).slice(0, 3);
  if (!prox.length) return '';
  return `
<div class="fx sb2 mb12" style="align-items:flex-start">
  <h2>Próximos eventos</h2>
  <button class="btn btn-sm" onclick="nav('outras')"><i class="ti ti-calendar-event"></i> Ver todos</button>
</div>
<div class="card" style="padding:4px 16px">
  ${prox.map(e => { const cup = olEhCup(e); return `
  <div class="ol-home" onclick="nav('outras')">
    <div class="ol-home-dt"><b>${esc(olDataLabel(e.data).split(' · ')[0])}</b><span>${esc(e.hora || '')}</span></div>
    <div style="flex:1;min-width:0">
      <div class="fx gap6" style="align-items:center"><span class="ol-tipo ${cup ? 'cup' : ''}">${cup ? 'CUP' : 'CHALLENGE'}</span>
        <strong class="ol-home-loja">${esc(e.loja)}</strong></div>
      <div class="muted small">${esc(e.cidade)}${olCusto(e.custo) ? ' · ' + olCusto(e.custo) : ''}</div>
    </div>
  </div>`; }).join('')}
</div>`;
}
