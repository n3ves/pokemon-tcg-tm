'use strict';
// ─── Ícones dos decks ────────────────────────────────────────
// Cada arquétipo pode ter 1–2 sprites de Pokémon (como no Limitless).
// De onde vêm, em ordem de prioridade:
//   1. definidos à mão no "Editar deck" (G.settings.archetypeIcons)
//   2. importados do Limitless (tp.deckIcons, salvo junto com o torneio)
// Se nenhum existir ou a imagem não carregar, aparece o quadradinho colorido de sempre.

const DECK_SPRITE_BASE = 'https://r2.limitlesstcg.net/pokemon/gen9';

// "dragapult" → URL do sprite; URL completa passa direto
function deckSpriteUrl(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  const slug = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return slug ? `${DECK_SPRITE_BASE}/${slug}.png` : '';
}

// Ícones dos arquétipos como estão no Limitless (página Decks → Metagame).
// Dá para ampliar colando o HTML dessa página em "Importar ícones" (fica em G.settings.deckIconTable).
const DECK_ICONES_LIMITLESS = {
  "Dragapult": ["dragapult"],
  "N's Zoroark": ["zoroark"],
  "Basic Box": ["ogerpon", "clefairy"],
  "Slowking": ["slowking"],
  "Festival Lead": ["dipplin", "thwackey"],
  "Alakazam": ["alakazam"],
  "Mega Lopunny": ["lopunny-mega"],
  "Hydrapple": ["hydrapple"],
  "Mega Excadrill": ["excadrill-mega"],
  "Crustle": ["crustle"],
  "Mega Lucario": ["lucario-mega"],
  "Rocket's Honchkrow": ["honchkrow", "porygon2"],
  "Dhelmise": ["dhelmise", "banette"],
  "Cynthia's Garchomp": ["garchomp"],
  "Ogerpon Meganium": ["ogerpon", "meganium"],
  "Mega Sharpedo": ["sharpedo-mega"],
  "Raging Bolt": ["raging-bolt"],
  "Hop's Trevenant": ["trevenant"],
  "Mew Box": ["mew", "clefairy"],
  "Lillie's Clefairy": ["clefairy"],
  "Marnie's Grimmsnarl": ["grimmsnarl"],
  "Rocket's Mewtwo": ["mewtwo", "spidops"],
  "Ethan's Typhlosion": ["typhlosion"],
  "Toxtricity": ["toxtricity"],
  "Greninja": ["greninja"],
};

function _dkNorm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }

function _dkTabela(nome) {
  const n = _dkNorm(nome);
  const busca = tab => { for (const [k, v] of Object.entries(tab || {})) if (_dkNorm(k) === n) return v; return null; };
  return busca(G.settings?.deckIconTable) || busca(DECK_ICONES_LIMITLESS);
}

// Palpite pelo nome: "Dragapult Dusknoir" → dragapult + dusknoir; "Mega Lucario" → lucario-mega;
// "Rocket's Mewtwo" → mewtwo. Se o sprite não existir, a imagem falha e some.
function _dkPalpite(nome) {
  const palavras = String(nome || '').replace(/\bex\b/gi, '').split(/\s+/).filter(Boolean);
  const slugs = [];
  for (let i = 0; i < palavras.length && slugs.length < 2; i++) {
    const p = palavras[i];
    if (/['’]s$/i.test(p)) continue;                       // dono: N's, Rocket's, Cynthia's…
    if (/^mega$/i.test(p) && palavras[i + 1]) { slugs.push(deckSpriteUrl(palavras[++i]).replace(/\.png$/, '-mega.png')); continue; }
    if (/^(box|lead|toolbox|control|turbo|festival|basic)$/i.test(p)) continue;
    slugs.push(deckSpriteUrl(p));
  }
  return slugs;
}

function deckIcons(nome) {
  if (!nome) return [];
  const manual = G.settings?.archetypeIcons?.[nome];
  if (manual?.length) return manual.map(deckSpriteUrl).filter(Boolean).slice(0, 2);
  // o torneio mais recente que tenha ícone para esse deck
  let melhor = null, data = '';
  for (const t of G.tours) {
    if ((t.date || '') < data) continue;
    const tp = t.players?.find(p => p.deckArchetype === nome && p.deckIcons?.length);
    if (tp) { melhor = tp.deckIcons; data = t.date || ''; }
  }
  if (melhor) return melhor.map(deckSpriteUrl).filter(Boolean).slice(0, 2);
  const tab = _dkTabela(nome);
  if (tab) return tab.map(deckSpriteUrl).filter(Boolean).slice(0, 2);
  return _dkPalpite(nome);
}

// ── Importar ícones colando o HTML da página "Decks" do Limitless ──
function parseLimitlessDeckIcons(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out = {};
  doc.querySelectorAll('tr').forEach(tr => {
    const imgs = [...tr.querySelectorAll('img.pokemon, img[src*="/pokemon/"]')];
    const a = tr.querySelector('td a');
    if (!imgs.length || !a) return;
    const clone = a.cloneNode(true);
    clone.querySelectorAll('.annotation').forEach(x => x.remove());
    const nome = clone.textContent.replace(/\s+/g, ' ').trim();
    if (nome) out[nome] = imgs.map(i => i.getAttribute('src')).filter(Boolean).slice(0, 2);
  });
  return out;
}

function openDeckIconImport() { G.modal = { type: 'deck-icons' }; render(); }

function confirmDeckIconImport() {
  const html = document.getElementById('dki-html')?.value || '';
  const tab = parseLimitlessDeckIcons(html);
  const nomes = Object.keys(tab);
  if (!nomes.length) return notify('Não achei a tabela de decks. Cole o HTML da página Decks (Metagame) do Limitless.', 'warn');
  G.settings.deckIconTable = { ...(G.settings.deckIconTable || {}), ...tab };
  DB.save(SK.ST, G.settings);
  // grava nos torneios (vai junto na sincronização) para os decks que você já tem
  let decksAtualizados = new Set();
  G.tours.forEach(t => t.players.forEach(p => {
    if (!p.deckArchetype) return;
    const hit = nomes.find(n => _dkNorm(n) === _dkNorm(p.deckArchetype));
    if (hit) { p.deckIcons = tab[hit]; decksAtualizados.add(p.deckArchetype); }
  }));
  if (decksAtualizados.size) saveAll();
  closeM();
  notify(`${nomes.length} ícones lidos · ${decksAtualizados.size} dos seus decks atualizados`, 'ok');
}

function renderDeckIconImportModal() {
  return `
<div class="mtitle"><i class="ti ti-photo"></i> Importar ícones dos decks</div>
<div class="muted small mb12" style="line-height:1.6">
  No Limitless, abra <strong>Decks → Metagame</strong> (de preferência com "Entries per page" em 100), aperte Ctrl+U e copie tudo.
  Os decks com o mesmo nome dos seus ganham os ícones na hora. Os outros ficam guardados para quando aparecerem.
</div>
<textarea id="dki-html" placeholder="Cole aqui o HTML da página de decks..." style="width:100%;height:200px;font-family:var(--font-mono);font-size:11px;resize:vertical"></textarea>
<div class="fx gap6 mt12" style="justify-content:flex-end">
  <button class="btn" onclick="closeM()">Cancelar</button>
  <button class="btn btn-p" onclick="confirmDeckIconImport()"><i class="ti ti-check"></i> Importar</button>
</div>`;
}

// HTML dos ícones; `cor` é o quadradinho usado quando não há ícone
function deckIconsHtml(nome, { size = 26, cor = null } = {}) {
  const urls = deckIcons(nome);
  const fallback = cor ? `<span class="dk-sw" style="background:${cor}"></span>` : '';
  if (!urls.length) return fallback ? `<span class="dk-ic">${fallback}</span>` : '';
  return `<span class="dk-ic" style="--dk:${size}px">${urls.map(u =>
    `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="deckIconErro(this)">`).join('')}${fallback ? `<span class="dk-fb" hidden>${fallback}</span>` : ''}</span>`;
}

// se as imagens falharem, mostra o quadradinho
function deckIconErro(img) {
  const box = img.parentElement;
  img.remove();
  if (box && !box.querySelector('img')) {
    const fb = box.querySelector('.dk-fb');
    if (fb) fb.removeAttribute('hidden'); else box.remove();
  }
}
