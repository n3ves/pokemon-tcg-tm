'use strict';
// ─── Timer online (controle remoto) ──────────────────────────
// O relógio da loja fica numa linha do Supabase (tabela timer_state, id 'loja').
// • Admin logado controla de qualquer aparelho (ex.: o celular em "Controle remoto").
// • A TV (logada ou não) só acompanha, em tempo real.
// • Sem a tabela criada, o timer continua funcionando só no aparelho (modo local).
// O estado guarda "quanto faltava no momento da ação" + a hora do servidor; cada
// aparelho calcula o resto sozinho, então o relógio não depende de mensagens por segundo.

const ZTO_ID = 'loja';
const ZTO = { status: 'carregando', offset: 0, ultimoRev: 0, aplicando: false, tmPub: null,
  dev: (() => { try { let d = sessionStorage.getItem('ztDev'); if (!d) { d = Math.random().toString(36).slice(2, 10); sessionStorage.setItem('ztDev', d); } return d; } catch (e) { return Math.random().toString(36).slice(2, 10); } })() };

const ZTO_SQL = `-- Timer online da loja (rode uma vez no SQL Editor do Supabase)
create table if not exists public.timer_state (
  id text primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create or replace function public.timer_state_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists timer_state_touch on public.timer_state;
create trigger timer_state_touch before insert or update on public.timer_state
  for each row execute function public.timer_state_touch();

create or replace function public.timer_agora() returns timestamptz language sql stable as $$ select now() $$;
grant execute on function public.timer_agora() to anon, authenticated;

alter table public.timer_state enable row level security;
drop policy if exists "timer: todos leem" on public.timer_state;
create policy "timer: todos leem" on public.timer_state for select using (true);
drop policy if exists "timer: admin altera" on public.timer_state;
create policy "timer: admin altera" on public.timer_state for all to authenticated using (true) with check (true);

do $$ begin
  alter publication supabase_realtime add table public.timer_state;
exception when duplicate_object then null; end $$;

insert into public.timer_state (id) values ('loja') on conflict (id) do nothing;`;

function ztoOnline() { return ZTO.status === 'on'; }
function ztoPodeControlar() { return !ztoOnline() || (typeof isLoggedIn === 'function' && isLoggedIn()); }

function _ztoHeaders() {
  const tk = (G?.auth?.token) || SB_KEY;
  return { apikey: SB_KEY, Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' };
}

// Diferença entre o relógio do servidor e o deste aparelho
async function ztoSincronizarRelogio() {
  try {
    const t0 = Date.now();
    const r = await fetch(SB_URL + '/rest/v1/rpc/timer_agora', { method: 'POST', headers: _ztoHeaders(), body: '{}' });
    const t1 = Date.now();
    if (!r.ok) return;
    const agora = Date.parse(await r.json());
    if (!isNaN(agora)) ZTO.offset = agora - (t0 + t1) / 2;
  } catch (e) {}
}

async function ztoBuscar(forcar = false) {
  try {
    const r = await fetch(SB_URL + `/rest/v1/timer_state?id=eq.${ZTO_ID}&select=*`, { headers: _ztoHeaders() });
    if (!r.ok) {
      const txt = await r.text().catch(() => '');
      ZTO.status = (r.status === 404 || /timer_state|PGRST205|42P01/.test(txt)) ? 'semtabela' : 'erro';
      return;
    }
    const rows = await r.json();
    const antes = ZTO.status;
    ZTO.status = 'on';
    if (rows[0]) ztoAplicar(rows[0], forcar || antes !== 'on');
    if (antes !== 'on') _ztoRedesenhar();
  } catch (e) { if (ZTO.status !== 'on') ZTO.status = 'erro'; }
}

async function ztoIniciar() {
  if (typeof SB_URL === 'undefined') { ZTO.status = 'erro'; return; }
  await ztoSincronizarRelogio();
  await ztoBuscar(true);
  _ztoRedesenhar();
}

function _ztoRedesenhar() {
  if (typeof G === 'undefined') return;
  document.body.classList.toggle('zt-somente-ver', !ztoPodeControlar());
  if (G.view === 'timer' || G.view === 'timercontrole') { try { render(); } catch (e) {} }
  else if (typeof ztAtualizarTela === 'function') ztAtualizarTela(true);
}

// Recebe o estado (da busca ou do Realtime) e ajusta o relógio local
function ztoAplicar(row, forcar) {
  if (row?.id && row.id !== ZTO_ID) return;
  const st = row?.state || {};
  if (!st.rev) return;
  if (!forcar && (st.por === ZTO.dev || st.rev <= ZTO.ultimoRev)) return;   // eco nosso, repetido ou fora de ordem
  ZTO.ultimoRev = st.rev;
  const s = ztEstado();
  const tocava = s.acabou && !s.mudo;
  const decorrido = Math.max(0, ((Date.now() + ZTO.offset) - Date.parse(row.updated_at)) / 1000);
  Object.assign(s, { modo: st.modo || s.modo, total: st.total || s.total, rotulo: st.rotulo ?? s.rotulo, livreMin: st.livreMin || s.livreMin, mudo: !!st.mudo });
  if (st.acabou) {
    Object.assign(s, { acabou: true, fimEm: null, restante: 0, acabouEm: Date.now() - ((st.overtime || 0) + decorrido) * 1000 });
  } else if (st.rodando) {
    Object.assign(s, { acabou: false, acabouEm: null, fimEm: Date.now() + ((st.restante || 0) - decorrido) * 1000 });
  } else {
    Object.assign(s, { acabou: false, acabouEm: null, fimEm: null, restante: st.restante ?? s.total });
  }
  if (tocava && (!s.acabou || s.mudo)) ztAlarmeParar();
  if (s.acabou && !s.mudo && !tocava) ztAlarmeIniciar();
  if (s.fimEm && typeof ztTVAtivo === 'function' && ztTVAtivo()) _ztWakeLigar();
  ZTO.aplicando = true;
  try { ztSalvar(); } finally { ZTO.aplicando = false; }
  if (G.view === 'timer' || G.view === 'timercontrole') { try { render(); } catch (e) {} }
  else ztAtualizarTela(true);
}

// Envia o estado atual (só admin, só no modo online)
function ztoPublicar() {
  if (!ztoOnline() || ZTO.aplicando || !(typeof isLoggedIn === 'function' && isLoggedIn())) return;
  clearTimeout(ZTO.tmPub);
  ZTO.tmPub = setTimeout(async () => {
    const s = ztEstado();
    const rev = Date.now();
    ZTO.ultimoRev = rev;
    const row = { id: ZTO_ID, state: {
      modo: s.modo, total: s.total, rotulo: s.rotulo || '', livreMin: s.livreMin,
      rodando: !!s.fimEm, restante: ztRestante(), acabou: !!s.acabou, overtime: ztOvertime(), mudo: !!s.mudo,
      rev, por: ZTO.dev } };
    try { await sbFetch('POST', 'timer_state', row, '?on_conflict=id'); ZTO.ultimoEnvio = Date.now(); ztoIndicador(); }
    catch (e) { notify('Não consegui enviar para a TV: ' + (e.message || '').slice(0, 80), 'err'); }
  }, 120);
}

// Ações: no modo online só o admin mexe; depois de mexer, publica
['ztModo', 'ztLivre', 'ztPlay', 'ztPausar', 'ztReset', 'ztAjustar', 'ztRotulo', 'ztSilenciar', 'ztToggle'].forEach(nome => {
  const original = window[nome];
  if (typeof original !== 'function') return;
  window[nome] = function (...args) {
    if (!ztoPodeControlar()) { notify('O timer da loja é controlado pela organização', 'warn'); return; }
    const r = original.apply(this, args);
    if (nome !== 'ztToggle') ztoPublicar();
    if (G.view === 'timercontrole' && nome !== 'ztRotulo') { try { render(); } catch (e) {} }
    return r;
  };
});

// Indicador de status (no Timer e no Controle)
function ztoIndicador() {
  const el = document.getElementById('zto-status'); if (!el) return;
  el.innerHTML = ztoStatusHtml();
}
function ztoStatusHtml() {
  if (ZTO.status === 'on') return `<span class="zto-dot on"></span> Online · ${ztoPodeControlar() ? 'você controla' : 'acompanhando a loja'}`;
  if (ZTO.status === 'carregando') return `<span class="zto-dot"></span> Embaralhando…`;
  return `<span class="zto-dot off"></span> Só neste aparelho`;
}

function ztoCopiarSQL() {
  navigator.clipboard?.writeText(ZTO_SQL).then(() => notify('SQL copiado. Cole no SQL Editor do Supabase e clique em Run.', 'ok'))
    .catch(() => notify('Não consegui copiar', 'err'));
}
function ztoCopiarLink(hash) {
  const url = location.origin + location.pathname + hash;
  navigator.clipboard?.writeText(url).then(() => notify('Link copiado: ' + url, 'ok')).catch(() => prompt('Copie o link:', url));
}

// Bloco extra na página do Timer (status, botão de controle remoto, instruções)
function ztoBlocoTimer() {
  const admin = typeof isLoggedIn === 'function' && isLoggedIn();
  const st = `<span id="zto-status" class="zto-status">${ztoStatusHtml()}</span>`;
  if (ZTO.status === 'on') return `
<div class="fx gap8 mb12" style="align-items:center;flex-wrap:wrap">
  ${st}
  ${admin ? `<button class="btn btn-sm btn-p" onclick="nav('timercontrole')"><i class="ti ti-device-mobile"></i> Controle remoto</button>
  <button class="btn btn-sm" onclick="ztoCopiarLink('#tv')"><i class="ti ti-link"></i> Link do telão</button>
  <button class="btn btn-sm" onclick="ztoCopiarLink('#controle')"><i class="ti ti-link"></i> Link do controle</button>`
  : `<span class="muted small">Faça login como admin para controlar.</span>`}
</div>`;
  if (!admin) return '';
  if (ZTO.status === 'semtabela') return `
<div class="lim-alert mb12" style="font-size:13px">
  <div class="fx sb2" style="gap:10px;align-items:center;flex-wrap:wrap">
    <div><b>Controle remoto ainda não ativado.</b> Rode este SQL uma vez no Supabase (SQL Editor → New query → Run) e recarregue a página.</div>
    <button class="btn btn-sm" onclick="ztoCopiarSQL()"><i class="ti ti-copy"></i> Copiar SQL</button>
  </div>
</div>`;
  return `<div class="mb12">${st} <button class="btn btn-xs" onclick="ztoIniciar()">Tentar de novo</button></div>`;
}

// ── Tela "Controle remoto" (feita para o celular) ──
function renderTimerControle() {
  const admin = typeof isLoggedIn === 'function' && isLoggedIn();
  if (!admin) return `
<div class="card empty" style="max-width:460px;margin:0 auto">
  <i class="ti ti-lock" style="font-size:30px"></i>
  <div class="mt8"><b>Controle remoto do timer</b></div>
  <div class="muted small mt4">Só o admin da loja controla o relógio. Entre com a sua conta.</div>
  <button class="btn btn-p mt12" onclick="G.modal={type:'login'};render()"><i class="ti ti-lock"></i> Entrar</button>
</div>`;
  if (ZTO.status !== 'on') return `
<div class="card" style="max-width:520px;margin:0 auto">
  <h2 class="mb8">Controle remoto</h2>
  ${ztoBlocoTimer()}
  <button class="btn mt8" onclick="nav('timer')"><i class="ti ti-arrow-left"></i> Voltar ao timer</button>
</div>`;
  const s = ztEstado(), r = ztRestante(), m = ZT_MODOS.find(x => x.id === s.modo) || ZT_MODOS[0];
  setTimeout(() => ztAtualizarTela(true), 0);
  return `
<div class="zr">
  <div class="fx sb2 mb12" style="align-items:center;gap:8px">
    <button class="ib" onclick="nav('timer')" title="Voltar"><i class="ti ti-arrow-left"></i></button>
    <h2 style="flex:1">Controle remoto</h2>
    <span id="zto-status" class="zto-status">${ztoStatusHtml()}</span>
  </div>

  <div id="zt-palco" class="zr-visor ${s.acabou ? 'zt-acabou' : ''}">
    <span class="zt-tag" id="zt-tag">${s.acabou ? 'OVERTIME' : m.rotulo}</span>
    <div id="zt-dig" class="zr-dig">${ztTextoRelogio()}</div>
    <div class="zt-barra" style="margin:6px auto 0"><div id="zt-prog" style="width:${s.total ? (1 - r / s.total) * 100 : 0}%"></div></div>
  </div>

  <button id="zt-bplay" class="zr-play" onclick="ztToggle()"><i class="ti ${s.acabou ? (s.mudo ? 'ti-rotate' : 'ti-bell-off') : ztRodando() ? 'ti-player-pause' : 'ti-player-play'}"></i></button>
  <div class="zr-legenda">${s.acabou ? (s.mudo ? 'Toque para encerrar e zerar' : 'Toque para silenciar o alarme') : ztRodando() ? 'Pausar' : (r < s.total ? 'Continuar' : 'Iniciar rodada')}</div>

  <div class="zr-grade">
    <button class="zr-b" onclick="ztAjustar(-60)">−1 min</button>
    <button class="zr-b" onclick="if(confirm('Zerar o timer?'))ztReset()"><i class="ti ti-rotate"></i> Zerar</button>
    <button class="zr-b" onclick="ztAjustar(60)">+1 min</button>
  </div>

  <div class="lbl mt16 mb8">Modo</div>
  <div class="zr-modos">
    ${ZT_MODOS.map(x => `<button class="zr-modo ${s.modo === x.id ? 'on' : ''}" onclick="${s.modo === x.id ? '' : `if(!ztRodando()||confirm('Trocar o modo zera o tempo atual. Continuar?'))`}ztModo('${x.id}')">${x.rotulo}<span>${x.id === 'cus' ? (s.livreMin || x.min) : x.min} min</span></button>`).join('')}
  </div>
  ${s.modo === 'cus' ? `<label class="fx gap8 mt8 small" style="align-items:center">Tempo livre <input type="number" min="1" max="240" value="${s.livreMin || 20}" style="width:90px" onchange="ztLivre(this.value)"> min</label>` : ''}

  <div class="lbl mt16 mb8">Texto do telão</div>
  <input class="zr-rotulo" value="${esc(s.rotulo || '')}" placeholder="ex: Pokénight #023 · Rodada 2" oninput="ztRotulo(this.value)">

  <div class="fx gap8 mt16" style="flex-wrap:wrap">
    <button class="btn btn-sm" id="zt-bsom" onclick="ztSom()"><i class="ti ${s.som ? 'ti-volume' : 'ti-volume-off'}"></i></button>
    <span class="muted small" style="align-self:center">Som neste celular</span>
    <button class="btn btn-sm" style="margin-left:auto" onclick="ztoCopiarLink('#tv')"><i class="ti ti-link"></i> Link do telão</button>
  </div>
  <div class="muted small mt12">Na TV, abra o link do telão (não precisa login). Tudo que você fizer aqui aparece lá na hora.</div>
</div>`;
}

// Link direto: .../#controle
function _ztoAbrirControle() {
  if (location.hash !== '#controle' || typeof G === 'undefined') return;
  G.view = 'timercontrole';
  try { render(); } catch (e) {}
}
window.addEventListener('load', () => setTimeout(() => { ztoIniciar(); _ztoAbrirControle(); }, 600));
window.addEventListener('hashchange', _ztoAbrirControle);
// ao voltar para a aba (ou a TV acordar), confere o estado
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ZTO.status !== 'semtabela') ztoBuscar(); });
// conferência periódica enquanto o timer está na tela (cobre quedas do Realtime)
setInterval(() => {
  if (ZTO.status === 'on' && (G?.view === 'timer' || G?.view === 'timercontrole' || (typeof ztTVAtivo === 'function' && ztTVAtivo()))) ztoBuscar();
}, 30000);
