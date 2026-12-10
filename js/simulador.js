// ═══ Simulador de abertura: mão inicial, mulligans, 6 prêmios e 1ª compra (Player A × Player B) ═══
// Estágio de evolução por espécie (ausente = Básico). Gerado da PokéAPI; fósseis contam como Estágio 1.
const SIM_ESTAGIOS = {"ivysaur":1,"venusaur":2,"charmeleon":1,"charizard":2,"wartortle":1,"blastoise":2,"metapod":1,"butterfree":2,"kakuna":1,"beedrill":2,"pidgeotto":1,"pidgeot":2,"raticate":1,"fearow":1,"arbok":1,"pikachu":1,"raichu":2,"sandslash":1,"nidorina":1,"nidoqueen":2,"nidorino":1,"nidoking":2,"clefairy":1,"clefable":2,"ninetales":1,"jigglypuff":1,"wigglytuff":2,"golbat":1,"gloom":1,"vileplume":2,"parasect":1,"venomoth":1,"dugtrio":1,"persian":1,"golduck":1,"primeape":1,"arcanine":1,"poliwhirl":1,"poliwrath":2,"kadabra":1,"alakazam":2,"machoke":1,"machamp":2,"weepinbell":1,"victreebel":2,"tentacruel":1,"graveler":1,"golem":2,"rapidash":1,"slowbro":1,"magneton":1,"dodrio":1,"dewgong":1,"muk":1,"cloyster":1,"haunter":1,"gengar":2,"hypno":1,"kingler":1,"electrode":1,"exeggutor":1,"marowak":1,"hitmonlee":1,"hitmonchan":1,"weezing":1,"rhydon":1,"chansey":1,"seadra":1,"seaking":1,"starmie":1,"mrmime":1,"jynx":1,"electabuzz":1,"magmar":1,"gyarados":1,"vaporeon":1,"jolteon":1,"flareon":1,"omanyte":1,"omastar":2,"kabuto":1,"kabutops":2,"aerodactyl":1,"snorlax":1,"dragonair":1,"dragonite":2,"bayleef":1,"meganium":2,"quilava":1,"typhlosion":2,"croconaw":1,"feraligatr":2,"furret":1,"noctowl":1,"ledian":1,"ariados":1,"crobat":2,"lanturn":1,"togetic":1,"xatu":1,"flaaffy":1,"ampharos":2,"bellossom":2,"marill":1,"azumarill":2,"sudowoodo":1,"politoed":2,"skiploom":1,"jumpluff":2,"sunflora":1,"quagsire":1,"espeon":1,"umbreon":1,"slowking":1,"wobbuffet":1,"forretress":1,"steelix":1,"granbull":1,"scizor":1,"ursaring":1,"magcargo":1,"piloswine":1,"octillery":1,"mantine":1,"houndoom":1,"kingdra":2,"donphan":1,"porygon2":1,"hitmontop":1,"blissey":2,"pupitar":1,"tyranitar":2,"grovyle":1,"sceptile":2,"combusken":1,"blaziken":2,"marshtomp":1,"swampert":2,"mightyena":1,"linoone":1,"silcoon":1,"beautifly":2,"cascoon":1,"dustox":2,"lombre":1,"ludicolo":2,"nuzleaf":1,"shiftry":2,"swellow":1,"pelipper":1,"kirlia":1,"gardevoir":2,"masquerain":1,"breloom":1,"vigoroth":1,"slaking":2,"ninjask":1,"shedinja":1,"loudred":1,"exploud":2,"hariyama":1,"delcatty":1,"lairon":1,"aggron":2,"medicham":1,"manectric":1,"roselia":1,"swalot":1,"sharpedo":1,"wailord":1,"camerupt":1,"grumpig":1,"vibrava":1,"flygon":2,"cacturne":1,"altaria":1,"whiscash":1,"crawdaunt":1,"claydol":1,"lileep":1,"cradily":2,"anorith":1,"armaldo":2,"milotic":1,"banette":1,"dusclops":1,"chimecho":1,"glalie":1,"sealeo":1,"walrein":2,"huntail":1,"gorebyss":1,"shelgon":1,"salamence":2,"metang":1,"metagross":2,"grotle":1,"torterra":2,"monferno":1,"infernape":2,"prinplup":1,"empoleon":2,"staravia":1,"staraptor":2,"bibarel":1,"kricketune":1,"luxio":1,"luxray":2,"roserade":2,"cranidos":1,"rampardos":2,"shieldon":1,"bastiodon":2,"wormadam":1,"mothim":1,"vespiquen":1,"floatzel":1,"cherrim":1,"gastrodon":1,"ambipom":1,"drifblim":1,"lopunny":1,"mismagius":1,"honchkrow":1,"purugly":1,"skuntank":1,"bronzong":1,"gabite":1,"garchomp":2,"lucario":1,"hippowdon":1,"drapion":1,"toxicroak":1,"lumineon":1,"abomasnow":1,"weavile":1,"magnezone":2,"lickilicky":1,"rhyperior":2,"tangrowth":1,"electivire":2,"magmortar":2,"togekiss":2,"yanmega":1,"leafeon":1,"glaceon":1,"gliscor":1,"mamoswine":2,"porygonz":2,"gallade":2,"probopass":1,"dusknoir":2,"froslass":1,"servine":1,"serperior":2,"pignite":1,"emboar":2,"dewott":1,"samurott":2,"watchog":1,"herdier":1,"stoutland":2,"liepard":1,"simisage":1,"simisear":1,"simipour":1,"musharna":1,"tranquill":1,"unfezant":2,"zebstrika":1,"boldore":1,"gigalith":2,"swoobat":1,"excadrill":1,"gurdurr":1,"conkeldurr":2,"palpitoad":1,"seismitoad":2,"swadloon":1,"leavanny":2,"whirlipede":1,"scolipede":2,"whimsicott":1,"lilligant":1,"krokorok":1,"krookodile":2,"darmanitan":1,"crustle":1,"scrafty":1,"cofagrigus":1,"tirtouga":1,"carracosta":2,"archen":1,"archeops":2,"garbodor":1,"zoroark":1,"cinccino":1,"gothorita":1,"gothitelle":2,"duosion":1,"reuniclus":2,"swanna":1,"vanillish":1,"vanilluxe":2,"sawsbuck":1,"escavalier":1,"amoonguss":1,"jellicent":1,"galvantula":1,"ferrothorn":1,"klang":1,"klinklang":2,"eelektrik":1,"eelektross":2,"beheeyem":1,"lampent":1,"chandelure":2,"fraxure":1,"haxorus":2,"beartic":1,"accelgor":1,"mienshao":1,"golurk":1,"bisharp":1,"braviary":1,"mandibuzz":1,"zweilous":1,"hydreigon":2,"volcarona":1,"quilladin":1,"chesnaught":2,"braixen":1,"delphox":2,"frogadier":1,"greninja":2,"diggersby":1,"fletchinder":1,"talonflame":2,"spewpa":1,"vivillon":2,"pyroar":1,"floette":1,"florges":2,"gogoat":1,"pangoro":1,"meowstic":1,"doublade":1,"aegislash":2,"aromatisse":1,"slurpuff":1,"malamar":1,"barbaracle":1,"dragalge":1,"clawitzer":1,"heliolisk":1,"tyrunt":1,"tyrantrum":2,"amaura":1,"aurorus":2,"sylveon":1,"sliggoo":1,"goodra":2,"trevenant":1,"gourgeist":1,"avalugg":1,"noivern":1,"dartrix":1,"decidueye":2,"torracat":1,"incineroar":2,"brionne":1,"primarina":2,"trumbeak":1,"toucannon":2,"gumshoos":1,"charjabug":1,"vikavolt":2,"crabominable":1,"ribombee":1,"lycanroc":1,"toxapex":1,"mudsdale":1,"araquanid":1,"lurantis":1,"shiinotic":1,"salazzle":1,"bewear":1,"steenee":1,"tsareena":2,"golisopod":1,"palossand":1,"silvally":1,"hakamoo":1,"kommoo":2,"cosmoem":1,"solgaleo":2,"lunala":2,"naganadel":1,"melmetal":1,"thwackey":1,"rillaboom":2,"raboot":1,"cinderace":2,"drizzile":1,"inteleon":2,"greedent":1,"corvisquire":1,"corviknight":2,"dottler":1,"orbeetle":2,"thievul":1,"eldegoss":1,"dubwool":1,"drednaw":1,"boltund":1,"carkol":1,"coalossal":2,"flapple":1,"appletun":1,"sandaconda":1,"barraskewda":1,"toxtricity":1,"centiskorch":1,"grapploct":1,"polteageist":1,"hattrem":1,"hatterene":2,"morgrem":1,"grimmsnarl":2,"obstagoon":2,"perrserker":1,"cursola":1,"sirfetchd":1,"mrrime":2,"runerigus":1,"alcremie":1,"frosmoth":1,"copperajah":1,"dracozolt":1,"arctozolt":1,"dracovish":1,"arctovish":1,"drakloak":1,"dragapult":2,"urshifu":1,"wyrdeer":1,"kleavor":1,"ursaluna":2,"basculegion":1,"sneasler":1,"overqwil":1,"floragato":1,"meowscarada":2,"crocalor":1,"skeledirge":2,"quaxwell":1,"quaquaval":2,"oinkologne":1,"spidops":1,"lokix":1,"pawmo":1,"pawmot":2,"maushold":1,"dachsbun":1,"dolliv":1,"arboliva":2,"naclstack":1,"garganacl":2,"armarouge":1,"ceruledge":1,"bellibolt":1,"kilowattrel":1,"mabosstiff":1,"grafaiai":1,"brambleghast":1,"toedscruel":1,"scovillain":1,"rabsca":1,"espathra":1,"tinkatuff":1,"tinkaton":2,"wugtrio":1,"palafin":1,"revavroom":1,"glimmora":1,"houndstone":1,"cetitan":1,"annihilape":2,"clodsire":1,"farigiraf":1,"dudunsparce":1,"kingambit":2,"arctibax":1,"baxcalibur":2,"gholdengo":1,"dipplin":1,"sinistcha":1,"archaludon":1,"hydrapple":2};

const SIM = (() => {
  const base = { a: { nome: 'Player A', lista: '', basicOverride: {} }, b: { nome: 'Player B', lista: '', basicOverride: {} }, inicio: 'moeda', extras: true };
  try { const s = JSON.parse(localStorage.getItem('zardSimAbertura') || 'null'); if (s) return { ...base, ...s, a: { ...base.a, ...s.a }, b: { ...base.b, ...s.b } }; } catch (e) {}
  return base;
})();
let SIM_ULTIMO = null, SIM_STATS = '';
function simSalvar() { try { localStorage.setItem('zardSimAbertura', JSON.stringify(SIM)); } catch (e) {} }

function simLerLista(texto) {
  const cartas = []; let secao = '';
  String(texto || '').split(/\r?\n/).forEach(raw => {
    const l = raw.trim(); if (!l) return;
    const cab = l.match(/^(pok[eé]mon|trainer|treinador|energy|energia)\s*:?/i);
    if (cab && !/^\d/.test(l)) { const c = cab[1].toLowerCase(); secao = c.startsWith('pok') ? 'pokemon' : c.startsWith('tr') ? 'trainer' : 'energy'; return; }
    let m = l.match(/^(\d+)\s+(.+?)\s+([A-Za-z0-9-]{2,7})\s+([0-9]+[a-zA-Z]?)$/), c;
    if (m) c = { qtd: +m[1], nome: m[2].trim(), set: m[3].toUpperCase(), num: m[4] };
    else if ((m = l.match(/^(\d+)\s+(.+)$/))) c = { qtd: +m[1], nome: m[2].trim(), set: '', num: '' };
    else return;
    c.tipo = secao || (/\b(energy|energia)\b/i.test(c.nome) ? 'energy' : 'trainer');
    c.id = `${c.nome}|${c.set}|${c.num}`;
    cartas.push(c);
  });
  return cartas;
}

// "Dragapult ex" → dragapult; "Rocket's Mewtwo" → mewtwo; "Mega Lucario ex" → lucario
function simEstagio(nome) {
  const n = nome.replace(/\b(ex|EX|V|VSTAR|VMAX|GX)\b/g, ' ').replace(/^.*?['’]s\s+/, '')
    .replace(/\b(Mega|Alolan|Galarian|Hisuian|Paldean|Radiant|Dark|Light|Shining|Ancient|Future)\b/gi, ' ').trim();
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const pal = n.split(/\s+/).filter(Boolean);
  for (let i = 0; i < pal.length; i++) { const k = norm(pal.slice(i).join('')); if (k in SIM_ESTAGIOS) return SIM_ESTAGIOS[k]; }
  for (const p of pal) { const k = norm(p); if (k in SIM_ESTAGIOS) return SIM_ESTAGIOS[k]; }
  return 0;
}
function simBasico(c, lado) {
  if (c.tipo !== 'pokemon') return false;
  const o = SIM[lado].basicOverride[c.id];
  return o !== undefined ? o : simEstagio(c.nome) === 0;
}
function simDeck(lado) {
  const deck = [];
  simLerLista(SIM[lado].lista).forEach(c => { const b = simBasico(c, lado); for (let i = 0; i < c.qtd; i++) deck.push({ ...c, basico: b }); });
  return deck;
}

function simRnd(n) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; }
function simEmbaralhar(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = simRnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function simAbrirMao(deck) {
  if (!deck.some(c => c.basico)) return null;
  const mulligans = []; let pilha, mao, guarda = 0;
  do { pilha = simEmbaralhar(deck); mao = pilha.splice(0, 7); if (!mao.some(c => c.basico)) mulligans.push(mao); }
  while (!mao.some(c => c.basico) && ++guarda < 200);
  return { pilha, mao, mulligans };
}
function simSetup(deckA, deckB, inicio, comExtras) {
  const A = simAbrirMao(deckA), B = simAbrirMao(deckB);
  if (!A || !B) return null;
  const primeiro = inicio === 'moeda' ? (simRnd(2) ? 'a' : 'b') : inicio;
  const lados = { a: A, b: B };
  for (const [eu, op] of [['a', 'b'], ['b', 'a']]) {
    const s = lados[eu];
    s.nExtras = comExtras ? Math.max(0, lados[op].mulligans.length - s.mulligans.length) : 0;
    s.extras = s.pilha.splice(0, s.nExtras);
    s.premios = s.pilha.splice(0, 6);
    s.compra = s.pilha.shift();
    s.ordem = eu === primeiro ? 1 : 2;
    s.revelados = [];
  }
  return { primeiro, moeda: inicio === 'moeda', A, B };
}

// ── visual ──
function simImgUrls(c) {
  if (!c.set || !c.num) return [];
  const num = /^\d+$/.test(c.num) ? c.num.padStart(3, '0') : c.num;
  const base = `https://limitlesstcg.nyc3.digitaloceanspaces.com/tpci/${c.set}/${c.set}_${num}_R_EN`;
  return [`${base}_SM.png`, `${base}.png`];
}
function simImgErro(img) { const p = img.dataset.alt; if (p) { img.dataset.alt = ''; img.src = p; } else img.remove(); }
function simCarta(c, cls = '') {
  const [u1, u2] = simImgUrls(c);
  return `<div class="sim-c t-${c.tipo} ${c.basico ? 'basic' : ''} ${cls}" title="${esc(c.nome)}${c.set ? ` (${c.set} ${c.num})` : ''}">
    <span class="nm">${esc(c.nome)}</span>${u1 ? `<img src="${u1}" data-alt="${u2}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="simImgErro(this)">` : ''}</div>`;
}

function simStatusHtml(lado) {
  const cartas = simLerLista(SIM[lado].lista);
  if (!cartas.length) return '<div class="sim-status muted">Cole a lista (formato PTCGL / Limitless) ou carregue de um torneio.</div>';
  const soma = t => cartas.filter(c => !t || c.tipo === t).reduce((n, c) => n + c.qtd, 0);
  const total = soma(), poks = cartas.filter(c => c.tipo === 'pokemon');
  const nBas = poks.filter(c => simBasico(c, lado)).reduce((n, c) => n + c.qtd, 0);
  return `<div class="sim-status">
      <span class="${total === 60 ? 'sim-ok' : 'sim-err'}">${total === 60 ? '✓' : '⚠'} ${total} cartas</span>
      <span class="muted">${soma('pokemon')} Pokémon · ${soma('trainer')} Treinadores · ${soma('energy')} Energias</span>
      <span class="${nBas ? '' : 'sim-err'}">${nBas} Básicos</span>
    </div>
    <div class="sim-basics">${poks.map((c, i) => `<span class="sim-chip ${simBasico(c, lado) ? 'on' : ''}" onclick="simAlternarBasico('${lado}',${i})"
      title="Clique para marcar/desmarcar como Básico">${simBasico(c, lado) ? '● ' : '○ '}${c.qtd} ${esc(c.nome)}</span>`).join('')}</div>`;
}
function simAtualizarStatus(lado) { const el = document.getElementById('sim-st-' + lado); if (el) el.innerHTML = simStatusHtml(lado); }
function simAlternarBasico(lado, i) {
  const c = simLerLista(SIM[lado].lista).filter(x => x.tipo === 'pokemon')[i]; if (!c) return;
  SIM[lado].basicOverride[c.id] = !simBasico(c, lado); simSalvar(); simAtualizarStatus(lado);
}
function simSetLista(lado, txt) { SIM[lado].lista = txt; simSalvar(); simAtualizarStatus(lado); }
function simCopiar(de, para) { SIM[para].lista = SIM[de].lista; SIM[para].basicOverride = { ...SIM[de].basicOverride }; simSalvar(); render(); }
function simLimpar(lado) { SIM[lado].lista = ''; SIM[lado].basicOverride = {}; simSalvar(); render(); }
function simSet(k, v) { SIM[k] = v; simSalvar(); render(); }

// listas dos torneios para carregar com um clique
function simListasSalvas() {
  const out = [];
  [...G.tours].sort((a, b) => ((b.date || '') > (a.date || '') ? 1 : -1)).forEach(t => (t.players || []).forEach(p => {
    if (p.deckList && p.deckList.trim() && out.length < 80) out.push({ k: `${t.id}|${p.id}`, nome: p.name, deck: p.deckArchetype || '—', tour: t.name, data: t.date || '' });
  }));
  return out;
}
function simCarregar(lado, chave) {
  if (!chave) return;
  const [tid, pid] = chave.split('|');
  const t = G.tours.find(x => x.id === tid), p = t?.players.find(x => x.id === pid);
  if (!p) return;
  SIM[lado].lista = p.deckList; SIM[lado].basicOverride = {};
  SIM[lado].nome = p.name + (p.deckArchetype ? ` (${p.deckArchetype})` : '');
  simSalvar(); render();
}

function simSimular() {
  const dA = simDeck('a'), dB = simDeck('b'), erro = [];
  [['a', dA], ['b', dB]].forEach(([l, d]) => {
    if (d.length < 14) erro.push(`${SIM[l].nome}: lista com ${d.length} cartas`);
    else if (!d.some(c => c.basico)) erro.push(`${SIM[l].nome}: nenhum Pokémon Básico marcado`);
  });
  if (erro.length) return notify(erro.join(' · '), 'warn');
  SIM_ULTIMO = simSetup(dA, dB, SIM.inicio, SIM.extras);
  render();
}
function simRevelar(lado, i) { const s = lado === 'a' ? SIM_ULTIMO.A : SIM_ULTIMO.B; i < 0 ? s.revelados = [0, 1, 2, 3, 4, 5] : s.revelados.push(i); render(); }

function simResultadoHtml() {
  const r = SIM_ULTIMO; if (!r) return `<div class="card empty" style="padding:28px">Cole as listas e clique em <b>Simular abertura</b>.<div class="muted small mt4">Atalho: barra de espaço simula de novo.</div></div>`;
  const painel = lado => {
    const s = lado === 'a' ? r.A : r.B, P = SIM[lado];
    const bas = [...s.mao, ...s.extras].filter(c => c.basico);
    return `<div class="card sim-pl sim-${lado}">
      <div class="sim-head"><span class="sim-tag">${lado.toUpperCase()}</span><h3 style="flex:1;min-width:0">${esc(P.nome)}</h3>
        <span class="muted small">${s.ordem === 1 ? '▶ Começa jogando' : 'Joga em segundo'}</span></div>
      <div class="sim-facts">
        <span>Mulligans: <b>${s.mulligans.length}</b></span>
        ${s.nExtras ? `<span>Cartas extras: <b>+${s.nExtras}</b></span>` : ''}
        <span>Básicos na mão: <b>${bas.length}</b></span>
        <span>Deck restante: <b>${s.pilha.length}</b></span>
      </div>
      ${s.mulligans.length ? `<details class="sim-mull"><summary>Ver ${s.mulligans.length === 1 ? 'a mão do mulligan' : `as ${s.mulligans.length} mãos de mulligan`} (reveladas ao oponente)</summary>
        ${s.mulligans.map((m, i) => `<div class="muted small mt8">Mulligan ${i + 1}</div><div class="sim-cards">${m.map(c => simCarta(c)).join('')}</div>`).join('')}</details>` : ''}
      <div class="sim-sec"><div class="sim-sec-t">Mão inicial <b>${s.mao.length + s.extras.length}</b></div>
        <div class="sim-cards">${s.mao.map(c => simCarta(c)).join('')}${s.extras.map(c => simCarta(c, 'extra')).join('')}</div>
        <div class="muted small mt4">Opções de Ativo: ${[...new Set(bas.map(c => c.nome))].map(esc).join(', ')}</div></div>
      <div class="sim-sec"><div class="sim-sec-t">Prêmios <b>6</b>
        ${s.revelados.length < 6 ? `<button class="btn btn-xs" style="margin-left:auto" onclick="simRevelar('${lado}',-1)">Revelar</button>` : ''}</div>
        <div class="sim-cards sim-prizes">${s.premios.map((c, i) => s.revelados.includes(i) ? simCarta(c) : `<div class="sim-c back" onclick="simRevelar('${lado}',${i})">?</div>`).join('')}</div></div>
      <div class="sim-sec"><div class="sim-sec-t">1ª compra · turno ${s.ordem}</div>
        <div class="sim-cards">${simCarta(s.compra, 'draw')}</div></div>
    </div>`;
  };
  const nomeP = SIM[r.primeiro].nome;
  return `<div class="card sim-banner">
      <div class="sim-coin sim-${r.primeiro}">${r.primeiro.toUpperCase()}</div>
      <div style="flex:1"><b>${esc(nomeP)}</b> começa jogando${r.moeda ? ' (moeda)' : ''}.
        <span class="muted">No primeiro turno compra, mas não pode atacar nem jogar Apoiador.</span></div>
      <button class="btn btn-sm" onclick="simSimular()"><i class="ti ti-refresh"></i> De novo</button>
    </div>
    <div class="sim-grid">${painel('a')}${painel('b')}</div>`;
}

function simEstatisticas() {
  const N = 10000, out = [];
  for (const lado of ['a', 'b']) {
    const deck = simDeck(lado);
    if (!deck.some(c => c.basico)) { out.push(`<div class="card sim-err">${esc(SIM[lado].nome)}: sem Básicos</div>`); continue; }
    const nomes = [...new Set(deck.map(c => c.nome))];
    const qtd = Object.fromEntries(nomes.map(n => [n, deck.filter(c => c.nome === n).length]));
    const naMao = {}, comCompra = {}, prizado = {}, todos = {};
    let mulls = 0, comMull = 0;
    const conta = arr => arr.reduce((m, c) => (m[c.nome] = (m[c.nome] || 0) + 1, m), {});
    for (let k = 0; k < N; k++) {
      const a = simAbrirMao(deck);
      mulls += a.mulligans.length; if (a.mulligans.length) comMull++;
      const cm = conta(a.mao), cp = conta(a.pilha.slice(0, 6)), compra = a.pilha[6];
      for (const n in cm) naMao[n] = (naMao[n] || 0) + 1;
      const cc = { ...cm }; if (compra) cc[compra.nome] = (cc[compra.nome] || 0) + 1;
      for (const n in cc) comCompra[n] = (comCompra[n] || 0) + 1;
      for (const n in cp) { prizado[n] = (prizado[n] || 0) + 1; if (cp[n] === qtd[n]) todos[n] = (todos[n] || 0) + 1; }
    }
    const pc = v => ((v || 0) / N * 100).toFixed(1).replace('.', ',') + '%';
    out.push(`<div class="card sim-pl sim-${lado}">
      <div class="sim-head"><span class="sim-tag">${lado.toUpperCase()}</span><h3>${esc(SIM[lado].nome)}</h3><span class="muted small" style="margin-left:auto">${N.toLocaleString('pt-BR')} aberturas</span></div>
      <div class="sim-kpis">
        <div><b>${pc(comMull)}</b><span>chance de mulligan</span></div>
        <div><b>${(mulls / N).toFixed(2).replace('.', ',')}</b><span>mulligans por jogo</span></div>
      </div>
      <div style="overflow-x:auto"><table class="sim-tab">
        <thead><tr><th>Carta</th><th title="Na mão inicial (7 cartas)">Mão</th><th title="Na mão ou na 1ª compra">+ Compra</th><th title="Pelo menos 1 cópia nos prêmios">Prizada</th><th title="Todas as cópias nos prêmios">Todas</th></tr></thead>
        <tbody>${nomes.sort((x, y) => (naMao[y] || 0) - (naMao[x] || 0)).map(n => `<tr><td>${qtd[n]}× ${esc(n)}</td>
          <td>${pc(naMao[n])}<span class="sim-bar" style="width:${(naMao[n] || 0) / N * 60}px"></span></td>
          <td>${pc(comCompra[n])}</td><td>${pc(prizado[n])}</td><td>${pc(todos[n])}</td></tr>`).join('')}</tbody></table></div>
    </div>`);
  }
  SIM_STATS = `<h2 class="mb12" style="margin-top:26px">📊 Estatísticas de abertura</h2><div class="sim-grid">${out.join('')}</div>`;
  render();
  setTimeout(() => document.getElementById('sim-stats')?.scrollIntoView({ behavior: 'smooth' }), 50);
}

function renderSimulador() {
  const salvas = simListasSalvas();
  const box = lado => {
    const P = SIM[lado], outro = lado === 'a' ? 'b' : 'a';
    return `<div class="card sim-pl sim-${lado}">
      <div class="sim-head"><span class="sim-tag">${lado.toUpperCase()}</span>
        <input type="text" class="sim-nome" value="${esc(P.nome)}" oninput="SIM.${lado}.nome=this.value;simSalvar()" aria-label="Nome do jogador">
        <button class="btn btn-xs" onclick="simCopiar('${outro}','${lado}')" title="Usar a lista do outro jogador">⇆ Copiar do ${outro.toUpperCase()}</button>
        <button class="btn btn-xs" onclick="simLimpar('${lado}')">Limpar</button>
      </div>
      ${salvas.length ? `<select class="mb8" style="width:100%" onchange="simCarregar('${lado}',this.value)">
        <option value="">Carregar lista de um torneio…</option>
        ${salvas.map(s => `<option value="${esc(s.k)}">${esc(s.nome)} · ${esc(s.deck)} — ${esc(s.tour)}${s.data ? ' (' + s.data.split('-').reverse().join('/') + ')' : ''}</option>`).join('')}
      </select>` : ''}
      <textarea class="sim-lista" placeholder="Pokémon: 19&#10;4 Dreepy TWM 128&#10;…" oninput="simSetLista('${lado}',this.value)">${esc(P.lista)}</textarea>
      <div id="sim-st-${lado}">${simStatusHtml(lado)}</div>
    </div>`;
  };
  return `
<div class="mb16">
  <h1 class="mb4">Simulador de abertura</h1>
  <div class="muted small">Mão inicial, mulligans, 6 prêmios e a primeira compra de cada jogador, seguindo as regras do Pokémon TCG.</div>
</div>
<div class="sim-grid">${box('a')}${box('b')}</div>
<div class="sim-ctrl">
  <div><div class="lbl mb4">Quem começa</div>
    <div class="sim-seg">${[['moeda', '🪙 Moeda'], ['a', 'Player A'], ['b', 'Player B']].map(([v, l]) =>
      `<button class="${SIM.inicio === v ? 'on' : ''}" onclick="simSet('inicio','${v}')">${l}</button>`).join('')}</div></div>
  <label class="sim-chk"><input type="checkbox" ${SIM.extras ? 'checked' : ''} onchange="simSet('extras',this.checked)"> Comprar cartas extras pelos mulligans do oponente</label>
  <div class="sim-acoes">
    <button class="btn" onclick="simEstatisticas()"><i class="ti ti-chart-bar"></i> Estatísticas (10.000×)</button>
    <button class="btn btn-p sim-go" onclick="simSimular()"><i class="ti ti-cards"></i> Simular abertura</button>
  </div>
</div>
${simResultadoHtml()}
<div id="sim-stats">${SIM_STATS}</div>
<div class="muted small mt16" style="line-height:1.7">
  <b>Regras:</b> moeda define quem começa · cada um embaralha e compra 7 · sem Pokémon Básico = mulligan (revela, embaralha e compra 7 de novo) ·
  cada mulligan a mais do oponente vale 1 carta extra · 6 cartas do topo viram prêmios · quem começa compra no turno 1 mas não ataca nem usa Apoiador.
  Os Pokémon em verde são tratados como Básicos — clique para corrigir se o simulador errar.
</div>`;
}

document.addEventListener('keydown', e => {
  if (G.view !== 'simulador' || G.modal) return;
  if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName)) { e.preventDefault(); simSimular(); }
});
