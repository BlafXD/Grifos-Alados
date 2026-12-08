// A versão que está no ar (js/versao.js pergunta a cada 2 min). A Vercel põe
// em cada publicação o commit que ela montou; sem isso devolve vazio, e o
// aviso "O site atualizou" fica calado (08/12/2026).
// `n`: a frase do que mudou, escrita à mão no novidade.json da raiz. O
// navegador só a mostra se ela for diferente da que havia quando a página
// abriu — esquecer de trocar não repete a frase velha. Arquivo quebrado não
// derruba a versão: o aviso sai sem frase.
let novidade = '';
try {
  const j = require('../novidade.json');
  if (j && typeof j.texto === 'string') novidade = j.texto.replace(/\s+/g, ' ').trim().slice(0, 160);
} catch (e) { novidade = ''; }

module.exports = (req, res) => {
  const v = process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || '';
  const corpo = { v: String(v).slice(0, 40) };
  if (novidade) corpo.n = novidade;
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
  res.end(JSON.stringify(corpo));
};
