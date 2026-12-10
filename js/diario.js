"use strict";
// ─── Meu diário ──────────────────────────────────────────────
// Registro pessoal de torneios, rodada a rodada (estilo TrainingCourt).
// Fica salvo neste aparelho (localStorage); dá para exportar/importar o arquivo.

const DI_POKES = 'bulbasaur ivysaur venusaur charmander charmeleon charizard squirtle wartortle blastoise caterpie metapod butterfree weedle kakuna beedrill pidgey pidgeotto pidgeot rattata raticate spearow fearow ekans arbok pikachu raichu sandshrew sandslash nidoran-f nidorina nidoqueen nidoran-m nidorino nidoking clefairy clefable vulpix ninetales jigglypuff wigglytuff zubat golbat oddish gloom vileplume paras parasect venonat venomoth diglett dugtrio meowth persian psyduck golduck mankey primeape growlithe arcanine poliwag poliwhirl poliwrath abra kadabra alakazam machop machoke machamp bellsprout weepinbell victreebel tentacool tentacruel geodude graveler golem ponyta rapidash slowpoke slowbro magnemite magneton farfetchd doduo dodrio seel dewgong grimer muk shellder cloyster gastly haunter gengar onix drowzee hypno krabby kingler voltorb electrode exeggcute exeggutor cubone marowak hitmonlee hitmonchan lickitung koffing weezing rhyhorn rhydon chansey tangela kangaskhan horsea seadra goldeen seaking staryu starmie mr-mime scyther jynx electabuzz magmar pinsir tauros magikarp gyarados lapras ditto eevee vaporeon jolteon flareon porygon omanyte omastar kabuto kabutops aerodactyl snorlax articuno zapdos moltres dratini dragonair dragonite mewtwo mew chikorita bayleef meganium cyndaquil quilava typhlosion totodile croconaw feraligatr sentret furret hoothoot noctowl ledyba ledian spinarak ariados crobat chinchou lanturn pichu cleffa igglybuff togepi togetic natu xatu mareep flaaffy ampharos bellossom marill azumarill sudowoodo politoed hoppip skiploom jumpluff aipom sunkern sunflora yanma wooper quagsire espeon umbreon murkrow slowking misdreavus unown wobbuffet girafarig pineco forretress dunsparce gligar steelix snubbull granbull qwilfish scizor shuckle heracross sneasel teddiursa ursaring slugma magcargo swinub piloswine corsola remoraid octillery delibird mantine skarmory houndour houndoom kingdra phanpy donphan porygon2 stantler smeargle tyrogue hitmontop smoochum elekid magby miltank blissey raikou entei suicune larvitar pupitar tyranitar lugia ho-oh celebi treecko grovyle sceptile torchic combusken blaziken mudkip marshtomp swampert poochyena mightyena zigzagoon linoone wurmple silcoon beautifly cascoon dustox lotad lombre ludicolo seedot nuzleaf shiftry taillow swellow wingull pelipper ralts kirlia gardevoir surskit masquerain shroomish breloom slakoth vigoroth slaking nincada ninjask shedinja whismur loudred exploud makuhita hariyama azurill nosepass skitty delcatty sableye mawile aron lairon aggron meditite medicham electrike manectric plusle minun volbeat illumise roselia gulpin swalot carvanha sharpedo wailmer wailord numel camerupt torkoal spoink grumpig spinda trapinch vibrava flygon cacnea cacturne swablu altaria zangoose seviper lunatone solrock barboach whiscash corphish crawdaunt baltoy claydol lileep cradily anorith armaldo feebas milotic castform kecleon shuppet banette duskull dusclops tropius chimecho absol wynaut snorunt glalie spheal sealeo walrein clamperl huntail gorebyss relicanth luvdisc bagon shelgon salamence beldum metang metagross regirock regice registeel latias latios kyogre groudon rayquaza jirachi deoxys turtwig grotle torterra chimchar monferno infernape piplup prinplup empoleon starly staravia staraptor bidoof bibarel kricketot kricketune shinx luxio luxray budew roserade cranidos rampardos shieldon bastiodon burmy wormadam mothim combee vespiquen pachirisu buizel floatzel cherubi cherrim shellos gastrodon ambipom drifloon drifblim buneary lopunny mismagius honchkrow glameow purugly chingling stunky skuntank bronzor bronzong bonsly mime-jr happiny chatot spiritomb gible gabite garchomp munchlax riolu lucario hippopotas hippowdon skorupi drapion croagunk toxicroak carnivine finneon lumineon mantyke snover abomasnow weavile magnezone lickilicky rhyperior tangrowth electivire magmortar togekiss yanmega leafeon glaceon gliscor mamoswine porygon-z gallade probopass dusknoir froslass rotom uxie mesprit azelf dialga palkia heatran regigigas giratina cresselia phione manaphy darkrai shaymin arceus victini snivy servine serperior tepig pignite emboar oshawott dewott samurott patrat watchog lillipup herdier stoutland purrloin liepard pansage simisage pansear simisear panpour simipour munna musharna pidove tranquill unfezant blitzle zebstrika roggenrola boldore gigalith woobat swoobat drilbur excadrill audino timburr gurdurr conkeldurr tympole palpitoad seismitoad throh sawk sewaddle swadloon leavanny venipede whirlipede scolipede cottonee whimsicott petilil lilligant basculin sandile krokorok krookodile darumaka darmanitan maractus dwebble crustle scraggy scrafty sigilyph yamask cofagrigus tirtouga carracosta archen archeops trubbish garbodor zorua zoroark minccino cinccino gothita gothorita gothitelle solosis duosion reuniclus ducklett swanna vanillite vanillish vanilluxe deerling sawsbuck emolga karrablast escavalier foongus amoonguss frillish jellicent alomomola joltik galvantula ferroseed ferrothorn klink klang klinklang tynamo eelektrik eelektross elgyem beheeyem litwick lampent chandelure axew fraxure haxorus cubchoo beartic cryogonal shelmet accelgor stunfisk mienfoo mienshao druddigon golett golurk pawniard bisharp bouffalant rufflet braviary vullaby mandibuzz heatmor durant deino zweilous hydreigon larvesta volcarona cobalion terrakion virizion tornadus thundurus reshiram zekrom landorus kyurem keldeo meloetta genesect chespin quilladin chesnaught fennekin braixen delphox froakie frogadier greninja bunnelby diggersby fletchling fletchinder talonflame scatterbug spewpa vivillon litleo pyroar flabebe floette florges skiddo gogoat pancham pangoro furfrou espurr meowstic honedge doublade aegislash spritzee aromatisse swirlix slurpuff inkay malamar binacle barbaracle skrelp dragalge clauncher clawitzer helioptile heliolisk tyrunt tyrantrum amaura aurorus sylveon hawlucha dedenne carbink goomy sliggoo goodra klefki phantump trevenant pumpkaboo gourgeist bergmite avalugg noibat noivern xerneas yveltal zygarde diancie hoopa volcanion rowlet dartrix decidueye litten torracat incineroar popplio brionne primarina pikipek trumbeak toucannon yungoos gumshoos grubbin charjabug vikavolt crabrawler crabominable oricorio cutiefly ribombee rockruff lycanroc wishiwashi mareanie toxapex mudbray mudsdale dewpider araquanid fomantis lurantis morelull shiinotic salandit salazzle stufful bewear bounsweet steenee tsareena comfey oranguru passimian wimpod golisopod sandygast palossand pyukumuku type-null silvally minior komala turtonator togedemaru mimikyu bruxish drampa dhelmise jangmo-o hakamo-o kommo-o tapu-koko tapu-lele tapu-bulu tapu-fini cosmog cosmoem solgaleo lunala nihilego buzzwole pheromosa xurkitree celesteela kartana guzzlord necrozma magearna marshadow poipole naganadel stakataka blacephalon zeraora meltan melmetal grookey thwackey rillaboom scorbunny raboot cinderace sobble drizzile inteleon skwovet greedent rookidee corvisquire corviknight blipbug dottler orbeetle nickit thievul gossifleur eldegoss wooloo dubwool chewtle drednaw yamper boltund rolycoly carkol coalossal applin flapple appletun silicobra sandaconda cramorant arrokuda barraskewda toxel toxtricity sizzlipede centiskorch clobbopus grapploct sinistea polteageist hatenna hattrem hatterene impidimp morgrem grimmsnarl obstagoon perrserker cursola sirfetchd mr-rime runerigus milcery alcremie falinks pincurchin snom frosmoth stonjourner eiscue indeedee morpeko cufant copperajah dracozolt arctozolt dracovish arctovish duraludon dreepy drakloak dragapult zacian zamazenta eternatus kubfu urshifu zarude regieleki regidrago glastrier spectrier calyrex wyrdeer kleavor ursaluna basculegion sneasler overqwil enamorus sprigatito floragato meowscarada fuecoco crocalor skeledirge quaxly quaxwell quaquaval lechonk oinkologne tarountula spidops nymble lokix pawmi pawmo pawmot tandemaus maushold fidough dachsbun smoliv dolliv arboliva squawkabilly nacli naclstack garganacl charcadet armarouge ceruledge tadbulb bellibolt wattrel kilowattrel maschiff mabosstiff shroodle grafaiai bramblin brambleghast toedscool toedscruel klawf capsakid scovillain rellor rabsca flittle espathra tinkatink tinkatuff tinkaton wiglett wugtrio bombirdier finizen palafin varoom revavroom cyclizar orthworm glimmet glimmora greavard houndstone flamigo cetoddle cetitan veluza dondozo tatsugiri annihilape clodsire farigiraf dudunsparce kingambit great-tusk scream-tail brute-bonnet flutter-mane slither-wing sandy-shocks iron-treads iron-bundle iron-hands iron-jugulis iron-moth iron-thorns frigibax arctibax baxcalibur gimmighoul gholdengo wo-chien chien-pao ting-lu chi-yu roaring-moon iron-valiant koraidon miraidon walking-wake iron-leaves dipplin poltchageist sinistcha okidogi munkidori fezandipiti ogerpon archaludon hydrapple gouging-fire raging-bolt iron-boulder iron-crown terapagos pecharunt venusaur-mega charizard-mega-x charizard-mega-y blastoise-mega alakazam-mega gengar-mega kangaskhan-mega pinsir-mega gyarados-mega aerodactyl-mega mewtwo-mega-x mewtwo-mega-y ampharos-mega scizor-mega heracross-mega houndoom-mega tyranitar-mega blaziken-mega gardevoir-mega mawile-mega aggron-mega medicham-mega manectric-mega banette-mega absol-mega garchomp-mega lucario-mega abomasnow-mega latias-mega latios-mega swampert-mega sceptile-mega sableye-mega altaria-mega gallade-mega audino-mega sharpedo-mega slowbro-mega steelix-mega pidgeot-mega glalie-mega diancie-mega metagross-mega rayquaza-mega camerupt-mega lopunny-mega salamence-mega beedrill-mega rattata-alola raticate-alola raichu-alola sandshrew-alola sandslash-alola vulpix-alola ninetales-alola diglett-alola dugtrio-alola meowth-alola persian-alola geodude-alola graveler-alola golem-alola grimer-alola muk-alola exeggutor-alola marowak-alola meowth-galar ponyta-galar rapidash-galar slowpoke-galar slowbro-galar farfetchd-galar weezing-galar mr-mime-galar articuno-galar zapdos-galar moltres-galar slowking-galar corsola-galar zigzagoon-galar linoone-galar darumaka-galar darmanitan-galar-standard yamask-galar stunfisk-galar growlithe-hisui arcanine-hisui voltorb-hisui electrode-hisui typhlosion-hisui qwilfish-hisui sneasel-hisui samurott-hisui lilligant-hisui zorua-hisui zoroark-hisui braviary-hisui sliggoo-hisui goodra-hisui avalugg-hisui decidueye-hisui tauros-paldea-combat-breed tauros-paldea-blaze-breed tauros-paldea-aqua-breed wooper-paldea clefable-mega victreebel-mega starmie-mega dragonite-mega meganium-mega feraligatr-mega skarmory-mega froslass-mega emboar-mega excadrill-mega scolipede-mega scrafty-mega eelektross-mega chandelure-mega chesnaught-mega delphox-mega greninja-mega pyroar-mega floette-mega malamar-mega barbaracle-mega dragalge-mega hawlucha-mega zygarde-mega drampa-mega falinks-mega raichu-mega-x raichu-mega-y chimecho-mega absol-mega-z staraptor-mega garchomp-mega-z lucario-mega-z heatran-mega darkrai-mega golurk-mega meowstic-male-mega crabominable-mega golisopod-mega magearna-mega magearna-original-mega zeraora-mega scovillain-mega glimmora-mega tatsugiri-curly-mega tatsugiri-droopy-mega tatsugiri-stretchy-mega baxcalibur-mega meowstic-female-mega'.split(' ');
const DI_TIPOS = [
  { id: 'online',  nome: 'Online',        icone: 'ti-device-laptop' },
  { id: 'local',   nome: 'Local',         icone: 'ti-map-pin' },
  { id: 'challenge', nome: 'Challenge',   icone: 'ti-swords' },
  { id: 'cup',     nome: 'Cup',           icone: 'ti-trophy' },
  { id: 'regional', nome: 'Regional',     icone: 'ti-map' },
  { id: 'internacional', nome: 'Internacional', icone: 'ti-plane' },
  { id: 'mundial', nome: 'Mundial',       icone: 'ti-world' },
];
const DI_COLOCACOES = [
  ['', 'Sem colocação'], ['drop', 'Drop'], ['top1024', 'Top 1024'], ['top512', 'Top 512'], ['top256', 'Top 256'],
  ['top128', 'Top 128'], ['top64', 'Top 64'], ['top32', 'Top 32'], ['top16', 'Top 16'], ['top8', 'Top 8'],
  ['top4', 'Top 4'], ['2', 'Finalista'], ['1', 'Campeão'],
];
const DI_OUTROS = { ID: 'ID', WO: 'W.O.', BYE: 'BYE' };

// ── armazenamento ──
function diDados() {
  if (G._diario) return G._diario;
  let d = null;
  try { d = JSON.parse(localStorage.getItem('zardDiario') || 'null'); } catch (e) {}
  G._diario = Object.assign({ torneios: [], formato: '' }, d || {});
  return G._diario;
}
function diSalvar() { try { localStorage.setItem('zardDiario', JSON.stringify(diDados())); } catch (e) { notify('Não consegui salvar neste aparelho', 'err'); } }
function diUid() { return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function diTorneio(id) { return diDados().torneios.find(t => t.id === id); }

// ── Pokémon e decks ──
function diNomePoke(v) {
  const s = String(v || '');
  if (!s) return '';
  if (/^https?:/.test(s)) { const m = s.match(/\/([^/]+)\.png/); return m ? diNomePoke(m[1]) : '?'; }
  const cap = w => w ? w[0].toUpperCase() + w.slice(1) : '';
  let partes = s.split('-');
  let mega = false, forma = '';
  if (partes[partes.length - 1] === 'mega') { mega = true; partes.pop(); }
  if (['alola', 'galar', 'hisui', 'paldea'].includes(partes[partes.length - 1])) forma = cap(partes.pop());
  const nome = partes.map(cap).join(' ');
  return (mega ? 'Mega ' : '') + nome + (forma ? ` (${forma})` : '');
}
function diSlugDeUrl(u) { const m = String(u).match(/\/gen9\/([^/?#]+)\.png/); return m ? m[1] : u; }
function diSprite(v, size = 40, extra = '') {
  if (!v) return '';
  return `<img class="di-spr" src="${esc(deckSpriteUrl(v))}" alt="${esc(diNomePoke(v))}" title="${esc(diNomePoke(v))}" style="height:${size}px" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" ${extra}>`;
}
function diSprites(arr, size = 40) {
  const a = (arr || []).filter(Boolean);
  return a.length ? `<span class="di-sprs">${a.map(v => diSprite(v, size)).join('')}</span>` : `<span class="muted small">—</span>`;
}
// Decks conhecidos (meta da loja + tabela do Limitless) com os Pokémon do ícone
function diDecksConhecidos() {
  const nomes = new Set();
  try { (getGlobalArchStats() || []).sort((a, b) => b.count - a.count).forEach(a => nomes.add(a.name)); } catch (e) {}
  Object.keys(G.settings?.deckIconTable || {}).forEach(n => nomes.add(n));
  Object.keys(typeof DECK_ICONES_LIMITLESS !== 'undefined' ? DECK_ICONES_LIMITLESS : {}).forEach(n => nomes.add(n));
  const out = [];
  nomes.forEach(n => { const ic = deckIcons(n).map(diSlugDeUrl); if (ic.length) out.push({ nome: n, slugs: ic.slice(0, 2) }); });
  return out;
}
// a ordem dos Pokémon não importa: Ogerpon+Clefairy = Clefairy+Ogerpon
function diChaveDeck(arr) { return (arr || []).filter(Boolean).map(String).sort().join('+'); }
function diNomeDeck(arr, nomeSalvo) {
  if (nomeSalvo) return nomeSalvo;
  const k = diChaveDeck(arr);
  if (!k) return 'Deck não informado';
  const conhecido = diDecksConhecidos().find(d => diChaveDeck(d.slugs) === k);
  return conhecido ? conhecido.nome : arr.filter(Boolean).map(diNomePoke).join(' / ');
}

// ── resultado ──
function diRes(r) {
  if (r.outro === 'ID') return 'E';
  if (r.outro === 'WO' || r.outro === 'BYE') return 'V';
  const j = (r.jogos || []).filter(x => x.res);
  if (!j.length) return null;
  const v = j.filter(x => x.res === 'V').length, d = j.filter(x => x.res === 'D').length;
  return v > d ? 'V' : d > v ? 'D' : 'E';
}
function diResTexto(r) { return r.outro ? DI_OUTROS[r.outro] : (r.jogos || []).filter(x => x.res).map(x => x.res).join(''); }
function diRecord(t) {
  const c = { V: 0, D: 0, E: 0 };
  (t.rodadas || []).forEach(r => { const x = diRes(r); if (x) c[x]++; });
  return c;
}
function diRecordTxt(c) { return `${c.V}-${c.D}${c.E ? '-' + c.E : ''}`; }

// ── navegação ──
function diAbrir(id) { G._di = { sel: id, edit: null }; G._diForm = null; render(); window.scrollTo(0, 0); }
function diVoltar() { G._di = { sel: null }; G._diForm = null; render(); }

// ── torneio (criar/editar) ──
function diNovoTorneio() {
  const d = diDados(), ult = d.torneios[0];
  G._diTForm = { id: null, nome: '', data: new Date().toISOString().slice(0, 10), tipo: ult?.tipo || 'challenge',
    formato: d.formato || '', colocacao: '', meu: ult?.meu ? [...ult.meu] : ['', ''], meuNome: ult?.meuNome || '', lista: '' };
  G.modal = { type: 'diario-torneio' }; render();
  setTimeout(() => document.getElementById('di-t-nome')?.focus(), 30);
}
function diEditarTorneio(id) {
  const t = diTorneio(id); if (!t) return;
  G._diTForm = JSON.parse(JSON.stringify({ ...t, meu: t.meu || ['', ''] }));
  G.modal = { type: 'diario-torneio' }; render();
}
function diTF(campo, valor) { if (G._diTForm) G._diTForm[campo] = valor; }
function diSalvarTorneio() {
  const f = G._diTForm; if (!f) return;
  if (!f.nome.trim()) return notify('Dê um nome ao torneio', 'warn');
  const d = diDados();
  d.formato = f.formato || d.formato;
  if (f.id) {
    const t = diTorneio(f.id); Object.assign(t, { ...f, rodadas: t.rodadas });
  } else {
    const t = { ...f, id: diUid(), rodadas: [], criadoEm: Date.now() };
    d.torneios.unshift(t);
    f.id = t.id;
  }
  d.torneios.sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.criadoEm || 0) - (a.criadoEm || 0));
  diSalvar(); G.modal = null;
  const id = f.id; G._diTForm = null;
  if (!G._di?.sel) { diAbrir(id); diNovaRodada(); } else render();
}
function diExcluirTorneio(id) {
  const t = diTorneio(id); if (!t) return;
  if (!confirm(`Excluir "${t.nome}" e todas as rodadas?`)) return;
  const d = diDados(); d.torneios = d.torneios.filter(x => x.id !== id); diSalvar();
  notify('Torneio excluído', 'ok'); diVoltar();
}

function renderDiTorneioModal() {
  const f = G._diTForm || {};
  const rapidos = diDecksConhecidos().slice(0, 14);
  return `
<div class="mtitle"><i class="ti ti-notebook"></i> ${f.id ? 'Editar torneio' : 'Novo torneio'}</div>
<div class="f"><label>Nome *</label><input id="di-t-nome" value="${esc(f.nome || '')}" placeholder="Challenge ZardPoint" oninput="diTF('nome',this.value)"></div>
<div class="g2">
  <div class="f"><label>Data</label><input type="date" value="${esc(f.data || '')}" onchange="diTF('data',this.value)"></div>
  <div class="f"><label>Formato</label><input value="${esc(f.formato || '')}" placeholder="ex: TEF-30C" oninput="diTF('formato',this.value)" style="font-family:var(--font-mono)"></div>
</div>
<div class="f"><label>Tipo</label>
  <div class="cg">${DI_TIPOS.map(x => `<div class="chip ${f.tipo === x.id ? 'on' : ''}" style="padding:6px 10px;font-size:12px" onclick="diTF('tipo','${x.id}');render()"><i class="ti ${x.icone}"></i> ${x.nome}</div>`).join('')}</div>
</div>
<div class="f"><label>Meu deck</label>
  <div class="fx gap8" style="align-items:center;flex-wrap:wrap">
    ${[0, 1].map(i => diBotaoPoke('meu' + i, f.meu?.[i])).join('')}
  </div>
  ${rapidos.length ? `<div class="di-rapidos mt8">${rapidos.map((d, k) => `<button class="di-rap ${diChaveDeck(f.meu) === diChaveDeck(d.slugs) ? 'on' : ''}" onclick="diDeckRapido('meu',${k})" title="${esc(d.nome)}">${diSprites(d.slugs, 22)}<span>${esc(d.nome)}</span></button>`).join('')}</div>` : ''}
</div>
<div class="f"><label>Colocação</label>
  <select onchange="diTF('colocacao',this.value)">${DI_COLOCACOES.map(([v, n]) => `<option value="${v}" ${f.colocacao === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
</div>
<div class="f"><label>Lista (opcional)</label><textarea rows="3" placeholder="Cole a lista do TCG Live" oninput="diTF('lista',this.value)" style="font-family:var(--font-mono);font-size:12px">${esc(f.lista || '')}</textarea></div>
<div class="fx gap6" style="justify-content:flex-end">
  <button class="btn" onclick="G._diTForm=null;closeM()">Cancelar</button>
  <button class="btn btn-p" onclick="diSalvarTorneio()"><i class="ti ti-check"></i> ${f.id ? 'Salvar' : 'Criar e lançar rodada 1'}</button>
</div>`;
}

// ── rodada (criar/editar) ──
function diNovaRodada() {
  const t = diTorneio(G._di?.sel); if (!t) return;
  G._diForm = { idx: null, adv: ['', ''], jogos: [{ res: null, inicio: null }], outro: null, obs: '' };
  render();
  setTimeout(() => document.getElementById('di-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
}
function diEditarRodada(i) {
  const t = diTorneio(G._di?.sel); if (!t) return;
  const r = t.rodadas[i];
  G._diForm = JSON.parse(JSON.stringify({ idx: i, adv: r.adv || ['', ''], jogos: r.jogos?.length ? r.jogos : [{ res: null, inicio: null }], outro: r.outro || null, obs: r.obs || '' }));
  render();
  setTimeout(() => document.getElementById('di-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
}
function diCancelarRodada() { G._diForm = null; render(); }
function diJogo(i, campo, valor) {
  const f = G._diForm; if (!f) return;
  f.outro = null;
  const j = f.jogos[i];
  j[campo] = j[campo] === valor ? null : valor;
  // decide quantos jogos mostrar: até alguém ter 2 vitórias ou 3 jogos
  const v = f.jogos.filter(x => x.res === 'V').length, d = f.jogos.filter(x => x.res === 'D').length;
  const decidido = v >= 2 || d >= 2;
  const ultimoPreenchido = f.jogos.map(x => !!x.res).lastIndexOf(true);
  if (!j.res && campo === 'res') f.jogos = f.jogos.slice(0, i + 1);
  else if (!decidido && f.jogos.length < 3 && f.jogos.every(x => x.res)) f.jogos.push({ res: null, inicio: null });
  else if (decidido) f.jogos = f.jogos.slice(0, Math.max(ultimoPreenchido + 1, 1));
  render();
}
function diOutro(o) { const f = G._diForm; if (!f) return; f.outro = f.outro === o ? null : o; render(); }
function diSalvarRodada() {
  const t = diTorneio(G._di?.sel), f = G._diForm; if (!t || !f) return;
  const jogos = f.jogos.filter(x => x.res);
  if (!f.outro && !jogos.length) return notify('Marque o resultado de pelo menos um jogo (ou ID / W.O. / BYE)', 'warn');
  const r = { adv: f.outro === 'BYE' ? [] : f.adv.filter(Boolean), jogos: f.outro ? [] : jogos, outro: f.outro, obs: (f.obs || '').trim() };
  if (f.idx === null) t.rodadas.push(r); else t.rodadas[f.idx] = r;
  diSalvar(); G._diForm = null; render();
}
function diExcluirRodada() {
  const t = diTorneio(G._di?.sel), f = G._diForm; if (!t || !f || f.idx === null) return;
  if (!confirm(`Excluir a rodada ${f.idx + 1}?`)) return;
  t.rodadas.splice(f.idx, 1); diSalvar(); G._diForm = null; render();
}

// ── seletor de Pokémon ──
function diBotaoPoke(alvo, valor) {
  return `<button class="di-poke ${valor ? 'on' : ''}" onclick="diAbrirPicker('${alvo}')">
    ${valor ? diSprite(valor, 30) + `<span>${esc(diNomePoke(valor))}</span>` : '<i class="ti ti-plus"></i><span>Pokémon</span>'}
    <i class="ti ti-selector" style="margin-left:auto;opacity:.5"></i></button>`;
}
function diValorAlvo(alvo) {
  const i = +alvo.slice(-1);
  return alvo.startsWith('adv') ? G._diForm?.adv[i] : G._diTForm?.meu?.[i];
}
function diAbrirPicker(alvo) {
  G._diPick = alvo;
  let ov = document.getElementById('di-pick');
  if (!ov) { ov = document.createElement('div'); ov.id = 'di-pick'; document.body.appendChild(ov); }
  ov.innerHTML = `
  <div class="di-pick-bg" onclick="diFecharPicker()"></div>
  <div class="di-pick-box" role="dialog" aria-label="Escolher Pokémon">
    <div class="fx gap8" style="align-items:center">
      <div class="sw" style="flex:1;margin:0"><i class="ti ti-search"></i><input id="di-pick-q" placeholder="Buscar Pokémon (nome em inglês)" autocomplete="off" oninput="diPickFiltrar(this.value)" onkeydown="if(event.key==='Enter'){const b=document.querySelector('#di-pick-lista .di-pick-it');b&&b.click()}"></div>
      <button class="ib" onclick="diFecharPicker()" aria-label="Fechar"><i class="ti ti-x"></i></button>
    </div>
    <div id="di-pick-lista" class="di-pick-lista"></div>
    ${diValorAlvo(alvo) ? `<button class="btn btn-sm mt8" onclick="diEscolher('')"><i class="ti ti-trash"></i> Tirar este Pokémon</button>` : ''}
  </div>`;
  diPickFiltrar('');
  setTimeout(() => document.getElementById('di-pick-q')?.focus(), 30);
}
function diFecharPicker() { document.getElementById('di-pick')?.remove(); G._diPick = null; }
function diPickFiltrar(q) {
  const box = document.getElementById('di-pick-lista'); if (!box) return;
  const n = String(q || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let lista;
  if (!n) {
    // mais usados no diário + Pokémon dos decks do meta
    const cont = {};
    diDados().torneios.forEach(t => { (t.meu || []).forEach(s => s && (cont[s] = (cont[s] || 0) + 3)); (t.rodadas || []).forEach(r => (r.adv || []).forEach(s => s && (cont[s] = (cont[s] || 0) + 1))); });
    diDecksConhecidos().slice(0, 20).forEach((d, i) => d.slugs.forEach(s => cont[s] = (cont[s] || 0) + (20 - i) / 20));
    lista = Object.keys(cont).sort((a, b) => cont[b] - cont[a]).slice(0, 36);
  } else {
    const comeca = DI_POKES.filter(s => s.startsWith(n));
    const contem = DI_POKES.filter(s => !s.startsWith(n) && s.includes(n));
    lista = [...comeca, ...contem].slice(0, 48);
    if (!DI_POKES.includes(n)) lista.push(n);   // nome livre, para Pokémon que não estão na lista
  }
  box.innerHTML = (!n ? '<div class="lbl" style="grid-column:1/-1;margin:4px 0">Mais usados</div>' : '')
    + lista.map(s => `<button class="di-pick-it" onclick="diEscolher('${esc(s)}')">${diSprite(s, 44)}<span>${esc(diNomePoke(s))}${!DI_POKES.includes(s) ? ' <i class="muted" style="font-size:10px">(livre)</i>' : ''}</span></button>`).join('')
    || '<div class="muted small" style="padding:20px;text-align:center">Nada encontrado</div>';
}
function diEscolher(slug) {
  const alvo = G._diPick; if (!alvo) return;
  const i = +alvo.slice(-1);
  if (alvo.startsWith('adv')) { G._diForm.adv[i] = slug; }
  else { G._diTForm.meu[i] = slug; G._diTForm.meuNome = ''; }
  diFecharPicker(); render();
}
function diDeckRapido(qual, k) {
  const d = diDecksConhecidos()[k]; if (!d) return;
  const slugs = [d.slugs[0] || '', d.slugs[1] || ''];
  if (qual === 'adv') G._diForm.adv = slugs;
  else { G._diTForm.meu = slugs; G._diTForm.meuNome = d.nome; }
  render();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('di-pick')) diFecharPicker(); });

// ── exportar / importar / copiar ──
function diExportar() {
  blob(JSON.stringify(diDados(), null, 2), `meu-diario-${new Date().toISOString().slice(0, 10)}.json`);
}
function diImportar(input) {
  const arq = input.files?.[0]; if (!arq) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const novo = JSON.parse(rd.result);
      const lista = Array.isArray(novo) ? novo : novo.torneios;
      if (!Array.isArray(lista)) throw new Error('formato');
      const d = diDados(); let n = 0;
      lista.forEach(t => { if (t?.id && !d.torneios.some(x => x.id === t.id)) { d.torneios.push(t); n++; } });
      d.torneios.sort((a, b) => (b.data || '').localeCompare(a.data || ''));
      diSalvar(); render(); notify(`${n} torneio${n === 1 ? '' : 's'} importado${n === 1 ? '' : 's'}`, 'ok');
    } catch (e) { notify('Arquivo inválido', 'err'); }
  };
  rd.readAsText(arq); input.value = '';
}
function diCopiar(id) {
  const t = diTorneio(id); if (!t) return;
  const c = diRecord(t);
  const tipo = DI_TIPOS.find(x => x.id === t.tipo)?.nome || '';
  const col = DI_COLOCACOES.find(x => x[0] === t.colocacao)?.[1];
  const L = [`${t.nome} — ${diRecordTxt(c)}${t.colocacao ? ' · ' + col : ''}`,
    `${[t.data ? t.data.split('-').reverse().join('/') : '', tipo, t.formato].filter(Boolean).join(' · ')}`,
    `Deck: ${diNomeDeck(t.meu, t.meuNome)}`, ''];
  t.rodadas.forEach((r, i) => L.push(`R${i + 1}: ${r.outro === 'BYE' ? 'BYE' : diNomeDeck(r.adv)} — ${diResTexto(r)}`));
  navigator.clipboard?.writeText(L.join('\n')).then(() => notify('Resumo copiado', 'ok')).catch(() => notify('Não consegui copiar', 'err'));
}

// ── telas ──
function renderDiario() {
  G._di = G._di || { sel: null };
  if (G._di.sel && diTorneio(G._di.sel)) return renderDiarioTorneio(diTorneio(G._di.sel));
  return renderDiarioLista();
}

function diStats(torneios) {
  const rodadas = [];
  torneios.forEach(t => (t.rodadas || []).forEach(r => rodadas.push({ t, r, res: diRes(r) })));
  const val = rodadas.filter(x => x.res);
  const c = { V: 0, D: 0, E: 0 }; val.forEach(x => c[x.res]++);
  const jogos = { 1: { V: 0, D: 0, E: 0 }, 2: { V: 0, D: 0, E: 0 } };
  rodadas.forEach(x => (x.r.jogos || []).forEach(j => { if (j.res && (j.inicio === 1 || j.inicio === 2)) jogos[j.inicio][j.res]++; }));
  return { rodadas: val, c, jogos };
}
function diWr(c) { const n = c.V + c.D + c.E; return n ? Math.round(c.V / n * 100) : null; }

function renderDiarioLista() {
  const d = diDados(), ts = d.torneios;
  const st = diStats(ts);
  const topo = `
<div class="fx sb2 mb16" style="flex-wrap:wrap;gap:10px;align-items:flex-start">
  <div>
    <h1 class="mb4">Meu diário</h1>
    <div class="muted small">Seus torneios, rodada a rodada. Fica salvo neste aparelho.</div>
  </div>
  <div class="fx gap6" style="flex-wrap:wrap">
    <button class="btn btn-sm" onclick="diExportar()" title="Baixar backup"><i class="ti ti-download"></i> Exportar</button>
    <label class="btn btn-sm" title="Restaurar backup ou trazer de outro aparelho"><i class="ti ti-upload"></i> Importar<input type="file" accept=".json,application/json" hidden onchange="diImportar(this)"></label>
    <button class="btn btn-p" onclick="diNovoTorneio()"><i class="ti ti-plus"></i> Novo torneio</button>
  </div>
</div>`;
  if (!ts.length) return topo + `
<div class="card empty"><i class="ti ti-notebook" style="font-size:32px"></i>
  <div class="mt8">Nenhum torneio registrado ainda.</div>
  <div class="muted small mt4">Crie um torneio e vá lançando cada rodada: deck do adversário, jogos e quem começou.</div>
  <button class="btn btn-p mt12" onclick="diNovoTorneio()"><i class="ti ti-plus"></i> Registrar o primeiro</button></div>`;

  const wr = diWr(st.c), wr1 = diWr(st.jogos[1]), wr2 = diWr(st.jogos[2]);
  const n1 = st.jogos[1].V + st.jogos[1].D + st.jogos[1].E, n2 = st.jogos[2].V + st.jogos[2].D + st.jogos[2].E;
  const kpis = `
<div class="sgrid mb16">
  <div class="sc"><div class="sv">${ts.length}</div><div class="sl">Torneios</div></div>
  <div class="sc" style="--kpi:var(--c-info)"><div class="sv">${diRecordTxt(st.c)}</div><div class="sl">V-D-E · ${st.rodadas.length} partidas</div></div>
  <div class="sc" style="--kpi:${wr >= 50 ? 'var(--c-ok)' : 'var(--c-err)'}"><div class="sv">${wr ?? '—'}${wr !== null ? '%' : ''}</div><div class="sl">Win rate</div></div>
  <div class="sc" style="--kpi:var(--c-warn)"><div class="sv" style="font-size:20px">${wr1 ?? '—'}${wr1 !== null ? '%' : ''} <span class="muted" style="font-size:14px">×</span> ${wr2 ?? '—'}${wr2 !== null ? '%' : ''}</div>
    <div class="sl">Jogos indo de 1º × 2º</div><div class="muted" style="font-size:11px;margin-top:3px">${n1} × ${n2} jogos</div></div>
</div>`;

  const lista = `
<h2 class="mb12">Torneios</h2>
<div class="fxc gap8 mb16">
  ${ts.map(t => {
    const c = diRecord(t), tipo = DI_TIPOS.find(x => x.id === t.tipo);
    const col = DI_COLOCACOES.find(x => x[0] === t.colocacao);
    return `<div class="card di-tcard" onclick="diAbrir('${t.id}')">
      <div style="min-width:0;flex:1">
        <div class="di-tnome">${esc(t.nome)}</div>
        <div class="muted small">${t.data ? t.data.split('-').reverse().join('/') : ''}${tipo ? ` · <i class="ti ${tipo.icone}"></i> ${tipo.nome}` : ''}${t.formato ? ' · ' + esc(t.formato) : ''}</div>
        ${t.colocacao ? `<span class="badge ${t.colocacao === '1' ? 'bs' : t.colocacao === 'drop' ? 'bn' : 'bw'} mt4">${col?.[1] || ''}</span>` : ''}
      </div>
      <div style="text-align:right">
        <div class="di-rec">${diRecordTxt(c)}</div>
        ${diSprites(t.meu, 30)}
      </div>
    </div>`;
  }).join('')}
</div>`;

  // matchups
  const meus = {};
  st.rodadas.forEach(x => { const k = diChaveDeck(x.t.meu) || '_'; (meus[k] = meus[k] || { slugs: x.t.meu, nome: diNomeDeck(x.t.meu, x.t.meuNome), c: { V: 0, D: 0, E: 0 }, ts: new Set() }); meus[k].c[x.res]++; meus[k].ts.add(x.t.id); });
  G._diMeu = G._diMeu && meus[G._diMeu] ? G._diMeu : '';
  const advs = {};
  st.rodadas.filter(x => x.r.adv?.length && (!G._diMeu || (diChaveDeck(x.t.meu) || '_') === G._diMeu)).forEach(x => {
    const k = diChaveDeck(x.r.adv);
    (advs[k] = advs[k] || { slugs: x.r.adv, c: { V: 0, D: 0, E: 0 } }).c[x.res]++;
  });
  const linhaWr = (c) => { const n = c.V + c.D + c.E, w = diWr(c); return `
      <td class="mono" style="text-align:center;white-space:nowrap">${c.V}-${c.D}-${c.E}</td>
      <td style="width:34%"><div class="fx gap8" style="align-items:center">
        <div class="pmu-barra"><div style="width:${w}%;background:${w >= 50 ? 'var(--c-ok)' : 'var(--c-err)'}"></div><span class="pmu-meio"></span></div>
        <span class="mono" style="font-weight:600;width:40px;text-align:right;${n < 2 ? 'color:var(--text-muted)' : ''}">${w}%</span></div></td>`; };
  const meusArr = Object.entries(meus).sort((a, b) => (b[1].c.V + b[1].c.D + b[1].c.E) - (a[1].c.V + a[1].c.D + a[1].c.E));
  const advArr = Object.values(advs).sort((a, b) => (b.c.V + b.c.D + b.c.E) - (a.c.V + a.c.D + a.c.E));
  const stats = !st.rodadas.length ? '' : `
<div class="g2 gap16 mb16 di-stats">
  <div>
    <h2 class="mb12">Com meus decks</h2>
    <div class="card p0" style="overflow-x:auto"><table style="width:100%">
      <thead><tr><th>Deck</th><th style="text-align:center">Torn.</th><th style="text-align:center">V-D-E</th><th>Win rate</th></tr></thead>
      <tbody>${meusArr.map(([k, m]) => `<tr><td><div class="fx gap8" style="align-items:center">${diSprites(m.slugs, 26)}<span class="small" style="font-weight:500">${esc(m.nome)}</span></div></td>
        <td class="mono" style="text-align:center">${m.ts.size}</td>${linhaWr(m.c)}</tr>`).join('')}</tbody>
    </table></div>
  </div>
  <div>
    <div class="fx sb2 mb12" style="align-items:center;flex-wrap:wrap;gap:6px">
      <h2>Contra quais decks</h2>
      ${meusArr.length > 1 ? `<select style="width:auto;font-size:12px;padding:5px 8px" onchange="G._diMeu=this.value;render()">
        <option value="">Com todos os meus decks</option>
        ${meusArr.map(([k, m]) => `<option value="${esc(k)}" ${G._diMeu === k ? 'selected' : ''}>Com ${esc(m.nome)}</option>`).join('')}</select>` : ''}
    </div>
    <div class="card p0" style="overflow-x:auto"><table style="width:100%">
      <thead><tr><th>Adversário</th><th style="text-align:center">V-D-E</th><th>Win rate</th></tr></thead>
      <tbody>${advArr.length ? advArr.map(a => `<tr><td><div class="fx gap8" style="align-items:center">${diSprites(a.slugs, 26)}<span class="small" style="font-weight:500">${esc(diNomeDeck(a.slugs))}</span></div></td>${linhaWr(a.c)}</tr>`).join('')
        : '<tr><td colspan="3" class="muted small tc" style="padding:16px">Informe o deck do adversário nas rodadas para ver aqui.</td></tr>'}</tbody>
    </table></div>
  </div>
</div>`;

  return topo + kpis + lista + stats + `<div class="muted small mb16"><i class="ti ti-info-circle"></i> O diário fica guardado neste navegador. Para não perder ou levar para outro aparelho, use Exportar / Importar.</div>`;
}

function renderDiarioTorneio(t) {
  const c = diRecord(t), tipo = DI_TIPOS.find(x => x.id === t.tipo);
  const col = DI_COLOCACOES.find(x => x[0] === t.colocacao);
  const f = G._diForm;

  const linhas = t.rodadas.map((r, i) => {
    const res = diRes(r), editando = f && f.idx === i;
    return `<tr class="di-row di-${res || 'n'} ${editando ? 'di-editando' : ''}" onclick="diEditarRodada(${i})" title="Editar rodada">
      <td class="di-rn">${i + 1}</td>
      <td>${r.outro === 'BYE' ? '<span class="muted small">—</span>' : `<div class="fx gap8" style="align-items:center;min-width:0">${diSprites(r.adv, 38)}<span class="small di-advnome">${r.adv?.length ? esc(diNomeDeck(r.adv)) : '<span class="muted">deck não informado</span>'}</span></div>`}
        ${r.obs ? `<div class="muted" style="font-size:11px;margin-top:2px"><i class="ti ti-note"></i> ${esc(r.obs)}</div>` : ''}</td>
      <td class="di-res">${diResTexto(r) || '—'}</td>
    </tr>`;
  }).join('');

  const form = !f ? `<button class="btn fw jc di-add" onclick="diNovaRodada()"><i class="ti ti-plus"></i> Adicionar rodada</button>` : (() => {
    const n = f.idx === null ? t.rodadas.length + 1 : f.idx + 1;
    const rapidos = diDecksConhecidos().slice(0, 14);
    const jogos = f.outro ? '' : f.jogos.map((j, i) => `
      <div class="di-jogo">
        <div class="lbl" style="margin:0 0 6px">Jogo ${i + 1}</div>
        <div class="fx gap6" style="flex-wrap:wrap;align-items:center">
          ${[['V', 'Vitória'], ['D', 'Derrota'], ['E', 'Empate']].map(([v, nome]) => `<button class="di-btn di-btn-${v} ${j.res === v ? 'on' : ''}" onclick="diJogo(${i},'res','${v}')" title="${nome}">${v}</button>`).join('')}
          <span class="muted small" style="margin-left:8px">Comecei:</span>
          ${[1, 2].map(p => `<button class="di-btn di-btn-ini ${j.inicio === p ? 'on' : ''}" onclick="diJogo(${i},'inicio',${p})">${p}º</button>`).join('')}
        </div>
      </div>`).join('');
    return `
  <div class="card mt12" id="di-form">
    <div class="fx sb2 mb12" style="align-items:center"><h3>Rodada ${n}${f.idx !== null ? ' <span class="muted small" style="font-weight:400">· editando</span>' : ''}</h3>
      ${f.idx !== null ? `<button class="btn btn-xs btn-d" onclick="diExcluirRodada()"><i class="ti ti-trash"></i> Excluir</button>` : ''}</div>
    ${f.outro === 'BYE' ? '' : `
    <div class="lbl" style="margin:0 0 6px">Deck do adversário</div>
    <div class="fx gap8" style="flex-wrap:wrap">${[0, 1].map(i => diBotaoPoke('adv' + i, f.adv[i])).join('')}</div>
    ${rapidos.length ? `<div class="di-rapidos mt8">${rapidos.map((d, k) => `<button class="di-rap ${diChaveDeck(f.adv) === diChaveDeck(d.slugs) ? 'on' : ''}" onclick="diDeckRapido('adv',${k})" title="${esc(d.nome)}">${diSprites(d.slugs, 22)}<span>${esc(d.nome)}</span></button>`).join('')}</div>` : ''}
    <div class="sep"></div>`}
    ${jogos}
    <div class="lbl" style="margin:10px 0 6px">Outro resultado</div>
    <div class="fx gap6" style="flex-wrap:wrap">
      <button class="di-btn di-btn-out ${f.outro === 'ID' ? 'on' : ''}" onclick="diOutro('ID')"><i class="ti ti-heart-handshake"></i> ID</button>
      <button class="di-btn di-btn-out ${f.outro === 'WO' ? 'on' : ''}" onclick="diOutro('WO')" title="Adversário não apareceu"><i class="ti ti-ghost"></i> W.O.</button>
      <button class="di-btn di-btn-out ${f.outro === 'BYE' ? 'on' : ''}" onclick="diOutro('BYE')"><i class="ti ti-hand-stop"></i> BYE</button>
    </div>
    <div class="f mt12" style="margin-bottom:0"><input placeholder="Observação (opcional): ex. adversário com Fezandipiti" value="${esc(f.obs || '')}" oninput="G._diForm.obs=this.value"></div>
    <div class="fx gap6 mt12">
      <button class="btn btn-p" style="flex:1;justify-content:center" onclick="diSalvarRodada()"><i class="ti ti-check"></i> ${f.idx === null ? 'Adicionar rodada' : 'Salvar rodada'}</button>
      <button class="btn" onclick="diCancelarRodada()">Cancelar</button>
    </div>
  </div>`;
  })();

  return `
<div class="fx gap6 mb12" style="align-items:center">
  <button class="ib" onclick="diVoltar()" title="Voltar"><i class="ti ti-arrow-left"></i></button>
  <button class="ib" onclick="diEditarTorneio('${t.id}')" title="Editar torneio"><i class="ti ti-pencil"></i></button>
  <button class="ib" onclick="diCopiar('${t.id}')" title="Copiar resumo"><i class="ti ti-copy"></i></button>
  <button class="ib" onclick="diExcluirTorneio('${t.id}')" title="Excluir torneio"><i class="ti ti-trash"></i></button>
</div>
<div class="di-cab mb16">
  <div style="min-width:0">
    <h1 class="di-titulo">${esc(t.nome)}</h1>
    <div class="muted">${t.data ? new Date(t.data + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}</div>
    <div class="fx gap6 mt8" style="flex-wrap:wrap">
      ${tipo ? `<span class="di-tag"><i class="ti ${tipo.icone}"></i> ${tipo.nome}</span>` : ''}
      ${t.formato ? `<span class="di-tag mono">${esc(t.formato)}</span>` : ''}
      ${t.colocacao ? `<span class="di-tag di-tag-col">${col?.[1] || ''}</span>` : ''}
    </div>
  </div>
  <div style="text-align:right;flex-shrink:0">
    <div class="di-rec-g">${diRecordTxt(c)}</div>
    ${diSprites(t.meu, 44)}
    <div class="muted" style="font-size:11px">${esc(diNomeDeck(t.meu, t.meuNome))}</div>
  </div>
</div>
${t.rodadas.length ? `
<div class="card p0" style="overflow:hidden">
  <table class="di-tab" style="width:100%">
    <thead><tr><th style="width:56px">Rodada</th><th>Deck do adversário</th><th style="text-align:right">Resultado</th></tr></thead>
    <tbody>${linhas}</tbody>
  </table>
</div>` : ''}
${form}
${t.lista ? `<details class="card mt12"><summary class="small" style="cursor:pointer;font-weight:600"><i class="ti ti-file-text"></i> Minha lista</summary><pre class="mono" style="white-space:pre-wrap;font-size:11px;margin-top:8px">${esc(t.lista)}</pre></details>` : ''}`;
}

// Entrar no diário pelo menu sempre abre a lista
if (typeof nav === 'function') {
  const _navAntesDiario = window.nav;
  window.nav = function (v, ...resto) {
    if (v === 'diario' && G.view !== 'diario') { G._di = { sel: null }; G._diForm = null; }
    return _navAntesDiario(v, ...resto);
  };
}
