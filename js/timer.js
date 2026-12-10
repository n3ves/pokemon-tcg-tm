'use strict';
// ─── Timer da loja ───────────────────────────────────────────
// Cronômetro grande para a rodada (MD3 / MD1 / Top cut), no estilo de telão.
// O tempo é guardado como "termina às X" (não como contagem), então não atrasa
// e continua certo se recarregar a página ou trocar de aba.

const ZT_MODOS = [
  { id: 'md3', rotulo: 'MD3',     nome: 'Melhor de 3 (suíço)',  min: 50 },
  { id: 'md1', rotulo: 'MD1',     nome: 'Melhor de 1 (suíço)',  min: 30 },
  { id: 'top', rotulo: 'TOP CUT', nome: 'Top cut, melhor de 3', min: 75 },
  { id: 'cus', rotulo: 'LIVRE',   nome: 'Tempo personalizado',  min: 20 },
];

function ztEstado() {
  if (G._zt) return G._zt;
  let s = null;
  try { s = JSON.parse(localStorage.getItem('zardTimer') || 'null'); } catch (e) {}
  G._zt = Object.assign({ modo: 'md3', total: 50 * 60, fimEm: null, restante: 50 * 60, rotulo: '', som: true, livreMin: 20, acabou: false }, s || {});
  return G._zt;
}
function ztSalvar() {
  const s = ztEstado();
  try { localStorage.setItem('zardTimer', JSON.stringify({ ...s, alarmeTocando: undefined })); } catch (e) {}
}
function ztRestante() {
  const s = ztEstado();
  if (s.fimEm) return Math.max(0, Math.ceil((s.fimEm - Date.now()) / 1000));
  return s.restante;
}
function ztRodando() { return !!ztEstado().fimEm; }
function ztFmt(seg) {
  const m = Math.floor(seg / 60), s = seg % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ── áudio (Web Audio, sem arquivos) ──
let _ztAudio = null, _ztAlarmeLoop = null;
function _ztCtx() {
  if (!_ztAudio) { try { _ztAudio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  if (_ztAudio?.state === 'suspended') _ztAudio.resume();
  return _ztAudio;
}
function _ztBipe(freq = 880, dur = 0.18, vol = 0.25, quando = 0) {
  const ctx = _ztCtx(); if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'square'; o.frequency.value = freq;
  const t0 = ctx.currentTime + quando;
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  g.gain.setValueAtTime(vol, t0 + dur - 0.03); g.gain.linearRampToValueAtTime(0, t0 + dur);
  o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
// Alarme: um bip contínuo (tom fixo) até silenciar ou zerar
function ztAlarmeIniciar() {
  const s = ztEstado();
  if (_ztAlarmeLoop || !s.som || s.mudo) return;
  const ctx = _ztCtx(); if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'square'; o.frequency.value = 880;
  g.gain.setValueAtTime(0, ctx.currentTime);
  g.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 0.02);
  o.connect(g).connect(ctx.destination); o.start();
  _ztAlarmeLoop = { o, g };
}
function ztAlarmeParar() {
  if (!_ztAlarmeLoop) return;
  const { o, g } = _ztAlarmeLoop, ctx = _ztAudio;
  try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.03); o.stop(ctx.currentTime + 0.05); } catch (e) {}
  _ztAlarmeLoop = null;
}
// Silencia o alarme mas continua contando o overtime
function ztSilenciar() { const s = ztEstado(); s.mudo = true; ztAlarmeParar(); ztSalvar(); ztAtualizarTela(true); }
// o navegador só toca som depois de um clique: se a página recarregou no meio do alarme, o próximo clique religa
document.addEventListener('pointerdown', e => {
  const s = ztEstado();
  if (s.acabou && !s.mudo && !e.target.closest('button')) ztAlarmeIniciar();
}, { capture: true });

// segundos de overtime (contando desde que zerou)
function ztOvertime() { const s = ztEstado(); return s.acabou && s.acabouEm ? Math.max(0, Math.floor((Date.now() - s.acabouEm) / 1000)) : 0; }
function ztTextoRelogio() { const s = ztEstado(); return s.acabou ? '-' + ztFmt(ztOvertime()) : ztFmt(ztRestante()); }

// ── tela sempre acesa enquanto roda ──
let _ztWake = null;
async function _ztWakeLigar() {
  try { if ('wakeLock' in navigator && !_ztWake) { _ztWake = await navigator.wakeLock.request('screen'); _ztWake.addEventListener?.('release', () => { _ztWake = null; }); } } catch (e) {}
}
function _ztWakeDesligar() { try { _ztWake?.release(); } catch (e) {} _ztWake = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ztRodando()) _ztWakeLigar(); });

// ── ações ──
function ztModo(id) {
  const s = ztEstado(), m = ZT_MODOS.find(x => x.id === id); if (!m) return;
  const min = id === 'cus' ? (s.livreMin || m.min) : m.min;
  ztAlarmeParar();
  Object.assign(s, { modo: id, total: min * 60, restante: min * 60, fimEm: null, acabou: false, acabouEm: null, mudo: false });
  _ztWakeDesligar(); ztSalvar(); render();
}
function ztLivre(min) {
  const s = ztEstado();
  const v = Math.max(1, Math.min(240, parseInt(min, 10) || 20));
  s.livreMin = v;
  if (s.modo === 'cus' && !ztRodando()) { s.total = v * 60; s.restante = v * 60; s.acabou = false; }
  ztSalvar(); ztAtualizarTela();
}
function ztPlay() {
  const s = ztEstado(); _ztCtx();
  if (s.fimEm) return;
  if (s.restante <= 0) { s.restante = s.total; s.acabou = false; s.acabouEm = null; s.mudo = false; }
  s.fimEm = Date.now() + s.restante * 1000;
  _ztWakeLigar(); ztSalvar(); ztAtualizarTela(true);
}
function ztPausar() {
  const s = ztEstado();
  if (!s.fimEm) return;
  s.restante = ztRestante(); s.fimEm = null;
  _ztWakeDesligar(); ztSalvar(); ztAtualizarTela(true);
}
// No overtime: 1º toque silencia o alarme (o overtime segue contando); o 2º encerra e zera
function ztToggle() {
  const s = ztEstado();
  if (s.acabou) return s.mudo ? ztReset() : ztSilenciar();
  ztRodando() ? ztPausar() : ztPlay();
}
function ztReset() {
  const s = ztEstado();
  ztAlarmeParar();
  Object.assign(s, { fimEm: null, restante: s.total, acabou: false, acabouEm: null, mudo: false });
  _ztWakeDesligar(); ztSalvar(); render();
}
function ztAjustar(delta) {
  const s = ztEstado();
  if (s.acabou) {
    if (delta <= 0) return;
    // somou tempo no overtime: volta a contar regressivo a partir de +delta
    ztAlarmeParar();
    Object.assign(s, { acabou: false, acabouEm: null, mudo: false, restante: delta, fimEm: Date.now() + delta * 1000 });
  }
  else if (s.fimEm) s.fimEm = Math.max(Date.now(), s.fimEm + delta * 1000);
  else s.restante = Math.max(0, s.restante + delta);
  ztSalvar(); ztAtualizarTela(true);
}
function ztSom() { const s = ztEstado(); s.som = !s.som; if (!s.som) ztAlarmeParar(); ztSalvar(); ztAtualizarTela(true); }
function ztRotulo(v) { const s = ztEstado(); s.rotulo = v; ztSalvar(); }
// ── Modo TV ──
// Ao entrar no Timer, o relógio cobre a tela inteira e o navegador vai para tela cheia.
// O navegador só permite tela cheia a partir de um clique ou tecla; por isso a chamada
// acontece no próprio clique do menu. Se não der (ex.: abriu direto pelo link #tv),
// aparece "toque para tela cheia" e qualquer clique resolve.
function ztTVAtivo() { return document.body.classList.contains('zt-tv'); }
function _ztFull() {
  const el = document.documentElement;
  if (document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
function ztTVLigar() {
  document.body.classList.add('zt-tv');
  _ztFull();
  _ztWakeLigar();                                   // TV não apaga nem com o timer parado
  if (location.hash !== '#tv') history.replaceState(null, '', '#tv');
  _ztOcioso();
  setTimeout(() => ztAtualizarTela(true), 0);
}
function ztTVDesligar() {
  document.body.classList.remove('zt-tv', 'zt-ocioso');
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  if (!ztRodando()) _ztWakeDesligar();
  if (location.hash === '#tv') history.replaceState(null, '', location.pathname + location.search);
  ztAtualizarTela(true);
}
function ztTelaCheia() { ztTVAtivo() ? (document.fullscreenElement ? ztTVDesligar() : _ztFull()) : ztTVLigar(); }

// esconde botões e cursor após 3s sem mexer o mouse
let _ztOciosoTm = null;
function _ztOcioso() {
  document.body.classList.remove('zt-ocioso');
  clearTimeout(_ztOciosoTm);
  _ztOciosoTm = setTimeout(() => { if (ztTVAtivo()) document.body.classList.add('zt-ocioso'); }, 3000);
}
['mousemove', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (ztTVAtivo()) _ztOcioso(); }, { passive: true }));
document.addEventListener('fullscreenchange', () => ztAtualizarTela(true));
// clique no fundo do telão (fora dos botões) volta para tela cheia se tiver saído
document.addEventListener('click', e => {
  if (ztTVAtivo() && !document.fullscreenElement && e.target.closest('#zt-palco') && !e.target.closest('button,input,.chip')) _ztFull();
});

// Ao entrar no Timer pelo menu, já abre no modo TV
if (typeof nav === 'function') {
  const _navOriginal = nav;
  window.nav = function (v, ...resto) {
    if (v === 'timer' && G.view !== 'timer') { const r = _navOriginal(v, ...resto); ztTVLigar(); return r; }
    if (v !== 'timer' && ztTVAtivo()) ztTVDesligar();
    return _navOriginal(v, ...resto);
  };
}
// Link direto (ex.: atalho na TV): .../#tv
function _ztAbrirPeloLink() {
  if (location.hash !== '#tv' || typeof G === 'undefined') return;
  G.view = 'timer';
  try { render(); } catch (e) {}
  ztTVLigar();
}
window.addEventListener('load', () => setTimeout(_ztAbrirPeloLink, 300));
window.addEventListener('hashchange', _ztAbrirPeloLink);

// Duas janelas no mesmo computador (notebook + TV como 2ª tela): as duas ficam sincronizadas
window.addEventListener('storage', e => {
  if (e.key !== 'zardTimer') return;
  const tocava = ztEstado().acabou && !ztEstado().mudo;
  G._zt = null; ztEstado();
  if ((!G._zt.acabou || G._zt.mudo) && tocava) ztAlarmeParar();
  if (G.view === 'timer') render(); else ztAtualizarTela(true);
});

// ── relógio: atualiza só os números, sem redesenhar a página ──
function ztAtualizarTela(botoes) {
  const s = ztEstado(), r = ztRestante();
  const dig = document.getElementById('zt-dig');
  if (dig) {
    dig.textContent = ztTextoRelogio();
    const tag = document.getElementById('zt-tag');
    if (tag) tag.textContent = s.acabou ? 'OVERTIME' : (ZT_MODOS.find(x => x.id === s.modo)?.rotulo || '');
    const palco = document.getElementById('zt-palco');
    palco?.classList.toggle('zt-final', r > 0 && r <= 300);
    palco?.classList.toggle('zt-acabou', s.acabou);
    palco?.classList.toggle('zt-pausado', !s.fimEm && !s.acabou && r < s.total);
    const prog = document.getElementById('zt-prog');
    if (prog) prog.style.width = `${s.total ? (1 - r / s.total) * 100 : 0}%`;
    if (botoes) {
      const bp = document.getElementById('zt-bplay');
      if (bp) {
        bp.innerHTML = `<i class="ti ${s.acabou ? (s.mudo ? 'ti-rotate' : 'ti-bell-off') : ztRodando() ? 'ti-player-pause' : 'ti-player-play'}"></i>`;
        bp.title = s.acabou ? (s.mudo ? 'Encerrar overtime e zerar' : 'Silenciar alarme (o overtime continua)') : 'Iniciar / pausar (espaço)';
      }
      const bs = document.getElementById('zt-bsom');
      if (bs) bs.innerHTML = `<i class="ti ${s.som ? 'ti-volume' : 'ti-volume-off'}"></i>`;
    }
  }
  // mini timer flutuante nas outras telas
  let mini = document.getElementById('zt-mini');
  const mostrarMini = G.view !== 'timer' && G.view !== 'timercontrole' && !ztTVAtivo() && (ztRodando() || s.acabou);
  const dica = document.getElementById('zt-dica');
  if (dica) dica.hidden = !ztTVAtivo() || !!document.fullscreenElement;
  if (mostrarMini) {
    if (!mini) { mini = document.createElement('div'); mini.id = 'zt-mini'; document.body.appendChild(mini); }
    const m = ZT_MODOS.find(x => x.id === s.modo);
    mini.className = s.acabou && !s.mudo ? 'zt-mini zt-mini-alarme' : 'zt-mini';
    mini.innerHTML = s.acabou
      ? `<span onclick="nav('timer')" style="cursor:pointer"><b>OVERTIME</b> ${ztTextoRelogio()}</span>${s.mudo ? '' : '<button onclick="ztSilenciar()">Silenciar</button>'}<button onclick="ztReset()">Encerrar</button>`
      : `<span onclick="nav('timer')" style="cursor:pointer"><b>${m?.rotulo || ''}</b> ${ztFmt(r)}</span>`;
  } else if (mini) mini.remove();
}

function _ztTick() {
  const s = ztEstado();
  if (!s.fimEm) return ztAtualizarTela();
  const r = ztRestante();
  if (r <= 0) {
    s.acabouEm = s.fimEm; s.fimEm = null; s.restante = 0; s.acabou = true; s.mudo = false;
    ztSalvar(); ztAlarmeIniciar(); ztAtualizarTela(true);
    return;
  }
  ztAtualizarTela();
}
setInterval(_ztTick, 250);

// teclado na tela do timer: espaço = iniciar/pausar, R = reset, ↑/↓ = ±1 min, F = tela cheia
document.addEventListener('keydown', e => {
  if (G?.view !== 'timer' || /input|textarea|select/i.test(e.target.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); ztToggle(); }
  else if (e.key === 'r' || e.key === 'R') ztReset();
  else if (e.key === 'ArrowUp') { e.preventDefault(); ztAjustar(60); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); ztAjustar(-60); }
  else if (e.key === 'f' || e.key === 'F') ztTelaCheia();
  else if (e.key === 'Escape' && ztTVAtivo() && !document.fullscreenElement) ztTVDesligar();
  else if (e.key === 'Enter' && ztTVAtivo()) { e.preventDefault(); ztToggle(); }   // botão OK do controle da TV
});

function renderTimerPage() {
  const s = ztEstado(), r = ztRestante(), m = ZT_MODOS.find(x => x.id === s.modo) || ZT_MODOS[0];
  // se o alarme estava tocando antes de recarregar a página, só volta com um clique (o navegador exige)
  setTimeout(() => ztAtualizarTela(true), 0);
  const t = G.tours.find(x => x.status === 'rounds' || x.status === 'topcut');

  return `
<div class="fx sb2 mb12" style="flex-wrap:wrap;gap:10px;align-items:center">
  <div>
    <h1 class="mb4">Timer</h1>
    <div class="muted small">Tempos padrão do Play! Pokémon. Quando zera, vale +3 turnos.</div>
  </div>
  <div class="fx gap6 zt-modos" style="flex-wrap:wrap">
    ${ZT_MODOS.map(x => `<div class="chip ${s.modo === x.id ? 'on' : ''}" onclick="ztModo('${x.id}')" title="${x.nome}">${x.rotulo} <span style="opacity:.7;font-size:11px">${x.id === 'cus' ? (s.livreMin || x.min) : x.min}min</span></div>`).join('')}
  </div>
</div>
${typeof ztoBlocoTimer === 'function' ? ztoBlocoTimer() : ''}
<div id="zt-palco" class="zt-palco ${s.acabou ? 'zt-acabou' : ''}">
  <div class="zt-tvbar">
    <div class="fx gap6" style="flex-wrap:wrap">
      ${ZT_MODOS.map(x => `<div class="chip zt-chip ${s.modo === x.id ? 'on' : ''}" onclick="ztModo('${x.id}');ztTVLigar()">${x.rotulo} <span style="opacity:.7;font-size:11px">${x.id === 'cus' ? (s.livreMin || x.min) : x.min}min</span></div>`).join('')}
    </div>
    <button class="zt-b zt-sair" onclick="ztTVDesligar()" title="Sair do telão (Esc)"><i class="ti ti-x"></i></button>
  </div>
  <div id="zt-dica" class="zt-dica" hidden><i class="ti ti-maximize"></i> Toque ou clique para tela cheia</div>
  <div class="zt-topo">
    <span class="zt-tag" id="zt-tag">${s.acabou ? 'OVERTIME' : m.rotulo}</span>
    <input class="zt-rotulo" placeholder="${t ? esc(t.name) + (t.currentRound ? ' · Rodada ' + t.currentRound : '') : 'Rodada 1'}" value="${esc(s.rotulo || '')}" oninput="ztRotulo(this.value)" title="Texto que aparece no telão">
  </div>
  <div id="zt-dig" class="zt-dig">${ztTextoRelogio()}</div>
  <div class="zt-fim">TEMPO! <span>+3 TURNOS</span></div>
  <div class="zt-barra"><div id="zt-prog" style="width:${s.total ? (1 - r / s.total) * 100 : 0}%"></div></div>
  <div class="zt-ctrl">
    <button class="zt-b zt-b-play" id="zt-bplay" onclick="ztToggle()" title="Iniciar / pausar (espaço)"><i class="ti ${ztRodando() ? 'ti-player-pause' : 'ti-player-play'}"></i></button>
    <button class="zt-b" onclick="ztReset()" title="Zerar (R)"><i class="ti ti-rotate"></i></button>
    <button class="zt-b" onclick="ztAjustar(60)" title="+1 minuto (↑)"><i class="ti ti-chevron-up"></i></button>
    <button class="zt-b" onclick="ztAjustar(-60)" title="−1 minuto (↓)"><i class="ti ti-chevron-down"></i></button>
    <button class="zt-b" id="zt-bsom" onclick="ztSom()" title="Som"><i class="ti ${s.som ? 'ti-volume' : 'ti-volume-off'}"></i></button>
    <button class="zt-b" onclick="ztTelaCheia()" title="Modo TV / tela cheia (F)"><i class="ti ti-device-tv"></i></button>
  </div>
  <div class="zt-marca">ZARD · STORE TIMER</div>
</div>

<div class="fx gap12 mt12 muted small" style="flex-wrap:wrap;align-items:center">
  ${s.modo === 'cus' ? `<label class="fx gap6" style="align-items:center">Tempo livre <input type="number" min="1" max="240" value="${s.livreMin || 20}" style="width:76px" onchange="ztLivre(this.value)"> min</label>` : ''}
  <span><b>Espaço</b> ou <b>OK</b> iniciar/pausar · <b>R</b> zerar · <b>↑ ↓</b> ±1 min · <b>F</b> modo TV · <b>Esc</b> sair</span>
  <span>No zero: alarme contínuo e OVERTIME contando negativo. 1º toque no play silencia, 2º encerra.</span>
</div>`;
}
