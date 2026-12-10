// Dados de uma carta (HP, tipo, habilidade, ataques) direto da página da Limitless.
// A Limitless tem todas as coleções, inclusive as que acabaram de sair; a pokemontcg.io demora a cadastrar.
//
// Uso:  /api/card?set=ASC&num=16        (pelo código da lista)
//       /api/card?nome=Budew            (pelo nome, pega a impressão mais recente)
//       /api/card?nome=Kit Caça-inseto  (nome em português também vale: vira "Bug Catching Set")
//       /api/card?set=TEF&num=143&so=tipo  → { cat: 'ferramenta' | 'item' | 'apoiador' | 'estadio' | ... }
// Diagnóstico: acrescente &debug=1 para ver um trecho do HTML que a Limitless devolveu.
const https = require('https');

const CABECALHOS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml',
  'Accept-Language': 'en-US,en;q=0.8',
};
const TIPOS = { Grass: 'G', Fire: 'R', Water: 'W', Lightning: 'L', Psychic: 'P', Fighting: 'F', Darkness: 'D', Metal: 'M', Dragon: 'N', Colorless: 'C', Fairy: 'P' };

function baixar(url, saltos = 3) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: CABECALHOS, timeout: 8000 }, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && saltos > 0) {
        r.resume();
        return resolve(baixar(new URL(r.headers.location, url).toString(), saltos - 1));
      }
      const partes = [];
      r.on('data', c => partes.push(c));
      r.on('end', () => resolve({ status: r.statusCode, url, html: Buffer.concat(partes).toString('utf8') }));
    }).on('timeout', function () { this.destroy(new Error('tempo esgotado')); })
      .on('error', reject);
  });
}

function baixarJson(url) {
  return baixar(url, 2).then(r => { if (r.status !== 200) return null; try { return JSON.parse(r.html); } catch (e) { return null; } });
}
const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Nome em português (ou inglês) → nome oficial em inglês e, se der, o código da coleção.
// Usa a TCGdex, que tem as cartas com o nome oficial em PT-BR e em EN.
async function traduzirNome(nome) {
  const alvo = semAcento(nome);
  for (const lang of ['pt-br', 'pt']) {
    let lista = await baixarJson(`https://api.tcgdex.net/v2/${lang}/cards?name=${encodeURIComponent(nome)}`).catch(() => null);
    if (!Array.isArray(lista) || !lista.length) continue;
    // nome igual primeiro (o último da lista costuma ser a impressão mais nova); senão, o nome mais curto que contém o digitado
    const iguais = lista.filter(c => semAcento(c.name) === alvo);
    const parecidos = lista.filter(c => semAcento(c.name).includes(alvo)).sort((a, b) => a.name.length - b.name.length);
    const escolhida = iguais.length ? iguais[iguais.length - 1] : parecidos[0];
    if (!escolhida) continue;
    const en = await baixarJson(`https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(escolhida.id)}`).catch(() => null);
    if (!en?.name) continue;
    let set = '';
    if (en.set?.id) {
      const info = await baixarJson(`https://api.tcgdex.net/v2/en/sets/${encodeURIComponent(en.set.id)}`).catch(() => null);
      set = String(info?.abbreviation?.official || info?.tcgOnline || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
    }
    return { nomeEn: en.name, set, num: set ? String(en.localId || '').replace(/^0+(?=\d)/, '') : '' };
  }
  return null;
}

const entidades = s => s.replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
const semTags = s => entidades(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// Lê a página da carta. Primeiro pelas classes da Limitless; se mudarem, cai para a leitura pelo texto.
function lerCarta(html) {
  const out = { nome: '', hp: 0, tipos: [], hab: '', atq: [], tera: false };
  const tipoLinha = (html.match(/class="card-text-type"[^>]*>([\s\S]*?)<\/p>/) || [])[1];
  if (tipoLinha && /\bTera\b/i.test(semTags(tipoLinha))) out.tera = true;
  const titulo = (html.match(/class="card-text-title"[^>]*>([\s\S]*?)<\/p>/) || [])[1];
  const linhaTitulo = titulo ? semTags(titulo) : '';
  const lerTitulo = t => {
    const m = t.match(/^(.+?)\s+-\s+([A-Za-z]+)\s+-\s+(\d+)\s*HP/);
    if (m) { out.nome = m[1].trim(); out.tipos = TIPOS[m[2]] ? [TIPOS[m[2]]] : []; out.hp = +m[3]; return true; }
    return false;
  };
  if (!lerTitulo(linhaTitulo)) {
    // leitura pelo texto da página
    const texto = entidades(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')
      .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, ' '));
    const linhas = texto.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const i = linhas.findIndex(lerTitulo);
    if (i < 0) return null;
    if (linhas.slice(i + 1, i + 3).some(l => /^Pok[ée]mon\b.*\bTera\b/i.test(l))) out.tera = true;
    const fim = linhas.findIndex((l, k) => k > i && /^Weakness:/i.test(l));
    for (const l of linhas.slice(i + 1, fim > 0 ? fim : i + 14)) {
      if (/^Tera\b/i.test(l)) { out.tera = true; continue; }
      const ab = l.match(/^Ability:\s*(.+)$/i);
      if (ab) { if (/^Tera\b/i.test(ab[1])) out.tera = true; else if (!out.hab) out.hab = ab[1].trim(); continue; }
      const at = l.match(/^([GRWLPFDMNC]+|0)\s+([A-Z][^0-9]*?)(?:\s+(\d+[+×x-]?))?$/);
      if (at && out.atq.length < 3) out.atq.push({ n: at[2].trim(), c: at[1] === '0' ? '' : at[1], d: at[3] || '' });
    }
    return out;
  }
  // a regra "Tera" aparece no mesmo lugar das habilidades, mas não é habilidade
  for (const m of html.matchAll(/class="card-text-ability-info"[^>]*>([\s\S]*?)<\/p>/g)) {
    const nome = semTags(m[1]).replace(/^Ability:\s*/i, '');
    if (/^Tera\b/i.test(nome)) { out.tera = true; continue; }
    if (!out.hab) out.hab = nome;
  }
  const re = /class="card-text-attack-info"[^>]*>([\s\S]*?)<\/p>/g;
  let m;
  while ((m = re.exec(html)) && out.atq.length < 3) {
    const custo = [...m[1].matchAll(/class="ptcg-symbol"[^>]*>([^<]*)</g)].map(x => x[1].trim()).join('').replace(/[^GRWLPFDMNC]/g, '');
    const resto = semTags(m[1].replace(/<span[^>]*class="ptcg-symbol"[^>]*>[^<]*<\/span>/g, ''));
    const d = resto.match(/\s(\d+[+×x-]?)$/);
    out.atq.push({ n: (d ? resto.slice(0, d.index) : resto).replace(/^0\s+/, '').trim(), c: custo, d: d ? d[1] : '' });
  }
  return out;
}

// Categoria de qualquer carta (serve para Treinadores, que não têm HP): ferramenta, item, apoiador, estadio, energia, pokemon
function lerCategoria(html) {
  let linha = semTags((html.match(/class="card-text-type"[^>]*>([\s\S]*?)<\/p>/) || [])[1] || '');
  if (!linha) linha = (semTags(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')).match(/\b(Trainer|Pok[ée]mon|Energy)\s+-\s+[A-Za-zé' ]{2,40}/) || [])[0] || '';
  if (/Pok[ée]mon Tool|\bTool\b/i.test(linha)) return 'ferramenta';
  if (/Supporter/i.test(linha)) return 'apoiador';
  if (/Stadium/i.test(linha)) return 'estadio';
  if (/^Trainer/i.test(linha) && /Item/i.test(linha)) return 'item';
  if (/^Energy|Energy$/i.test(linha)) return 'energia';
  if (/^Pok[ée]mon/i.test(linha)) return 'pokemon';
  return '';
}

module.exports = async function handler(req, res) {
  const q = req.query || {};
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  try {
    let set = String(q.set || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
    let num = String(q.num || '').replace(/[^0-9a-zA-Z]/g, '').replace(/^0+(?=\d)/, '');
    let nomeEn = '';
    if ((!set || !num) && q.nome) {
      // aceita o nome em português ou em inglês: traduz pela TCGdex e busca na Limitless pelo nome em inglês
      const tr = await traduzirNome(String(q.nome)).catch(() => null);
      if (tr) { nomeEn = tr.nomeEn; if (tr.set && tr.num) { set = tr.set; num = tr.num; } }
      if (!set || !num) {
        // busca pelo nome: pega o primeiro resultado (impressão mais recente)
        const busca = await baixar('https://limitlesstcg.com/cards?q=' + encodeURIComponent(nomeEn || String(q.nome)));
        // quando só existe uma carta, a Limitless já abre a página dela
        const direto = busca.url.match(/\/cards\/(?:en\/)?([A-Z0-9-]{2,8})\/(\d+[a-z]?)(?:[?#]|$)/);
        const achou = direto || busca.html.match(/href="\/cards\/(?:en\/)?([A-Z0-9-]{2,8})\/(\d+[a-z]?)"/);
        if (!achou) { res.statusCode = 404; return res.end(JSON.stringify({ erro: 'carta não encontrada', nomeEn })); }
        [, set, num] = achou;
      }
    }
    if (!set || !num) { res.statusCode = 400; return res.end(JSON.stringify({ erro: 'informe set e num, ou nome' })); }
    // só o código da carta (serve para Treinadores e Energias, que não têm HP)
    if (q.so === 'id') { res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800'); return res.end(JSON.stringify({ set, num, nome: String(q.nome || ''), nomeEn })); }
    const pg = await baixar(`https://limitlesstcg.com/cards/${set}/${num}`);
    // só a categoria (ferramenta, item, apoiador…), usada para filtrar as Ferramentas no Live
    if (q.so === 'tipo') {
      const cat = pg.status === 200 ? lerCategoria(pg.html) : '';
      if (cat) res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000');
      return res.end(JSON.stringify({ set, num, cat, nomeEn }));
    }
    if (q.debug) {
      const i = pg.html.indexOf('card-text');
      return res.end(JSON.stringify({ url: pg.url, status: pg.status, trecho: pg.html.slice(Math.max(0, i - 200), i + 3000) }, null, 2));
    }
    const carta = pg.status === 200 ? lerCarta(pg.html) : null;
    if (!carta || !carta.hp) { res.statusCode = 404; return res.end(JSON.stringify({ erro: 'não consegui ler a carta', status: pg.status })); }
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000');
    res.end(JSON.stringify({ ...carta, set, num, nomeEn: nomeEn || carta.nome }));
  } catch (e) {
    res.statusCode = 502;
    res.end(JSON.stringify({ erro: e.message }));
  }
};
module.exports.lerCarta = lerCarta;
module.exports.lerCategoria = lerCategoria;
module.exports.traduzirNome = traduzirNome;
