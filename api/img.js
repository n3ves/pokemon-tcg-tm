// Proxy de imagens para o "Resumo para postar".
// O navegador só deixa desenhar imagens de outro site num <canvas> exportável se esse site liberar (CORS).
// Servindo pelo próprio domínio do app, o problema some. Só aceita os servidores de imagem do Limitless.
//
// Teste no navegador:  https://SEU-SITE/api/img?u=https://r2.limitlesstcg.net/pokemon/gen9/dragapult.png
// Diagnóstico:         acrescente &debug=1 para ver o que o servidor de imagens respondeu.
const https = require('https');

const PERMITIDOS = ['r2.limitlesstcg.net', 'limitlesstcg.nyc3.digitaloceanspaces.com', 'limitlesstcg.nyc3.cdn.digitaloceanspaces.com'];
const CABECALHOS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  'Accept': 'image/avif,image/webp,image/png,image/*;q=0.8,*/*;q=0.5',
  'Referer': 'https://limitlesstcg.com/',
};

function baixar(url, saltos = 3) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: CABECALHOS, timeout: 8000 }, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && saltos > 0) {
        r.resume();
        return resolve(baixar(new URL(r.headers.location, url).toString(), saltos - 1));
      }
      const partes = [];
      r.on('data', c => partes.push(c));
      r.on('end', () => resolve({ status: r.statusCode, tipo: r.headers['content-type'] || '', corpo: Buffer.concat(partes) }));
    }).on('timeout', function () { this.destroy(new Error('tempo esgotado')); })
      .on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  const debug = req.query && req.query.debug;
  let alvo;
  try { alvo = new URL(String((req.query && req.query.u) || '')); }
  catch (e) { res.statusCode = 400; return res.end('Parâmetro u inválido'); }
  if (alvo.protocol !== 'https:' || !PERMITIDOS.includes(alvo.hostname)) {
    res.statusCode = 400; return res.end('URL não permitida');
  }
  try {
    const r = await baixar(alvo.toString());
    if (debug) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.end(JSON.stringify({ url: alvo.toString(), status: r.status, tipo: r.tipo, bytes: r.corpo.length }, null, 2));
    }
    if (r.status !== 200 || !r.tipo.startsWith('image/')) {
      res.statusCode = r.status === 200 ? 415 : r.status;
      return res.end(`Servidor de imagens respondeu ${r.status} (${r.tipo || 'sem tipo'})`);
    }
    res.setHeader('Content-Type', r.tipo);
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=2592000, immutable');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.statusCode = 200;
    res.end(r.corpo);
  } catch (e) {
    res.statusCode = 502;
    res.end('Erro ao buscar imagem: ' + e.message);
  }
};
