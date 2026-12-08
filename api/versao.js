// A versão que está no ar (js/versao.js pergunta a cada 2 min). A Vercel põe
// em cada publicação o commit que ela montou; sem isso devolve vazio, e o
// aviso "O site atualizou" fica calado (08/12/2026).
module.exports = (req, res) => {
  const v = process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || '';
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
  res.end(JSON.stringify({ v: String(v).slice(0, 40) }));
};
