// ══ PUBLICAR: a etapa de publicação da Vercel (ideia 27, 10/12/2026) ═══════
// A Vercel roda isto a cada push (vercel.json: buildCommand) e põe no ar a
// pasta que ele monta (outputDirectory: publicar). É uma cópia do site em que
// cada endereço de js/ e css/ das páginas leva a impressão digital do arquivo:
// `js/ficha.js?v=3f2a9c01be`. O vercel.json manda o navegador guardar por um
// ano o que chega COM `?v=`. Quem volta ao site não pergunta de novo, arquivo
// por arquivo, se algo mudou (eram 179 perguntas a cada visita ao index.html),
// e o arquivo que muda numa publicação ganha endereço novo sozinho. O que não
// mudou segue guardado.
// O que chega SEM `?v=` (pedido por um caminho que este carimbo não viu)
// segue o padrão da Vercel, que confere a cada visita: nada fica preso.
// Os pacotes que o GA_Pacotes (js/script.js) busca depois leem a impressão
// digital no js/versoes.js, que só existe na cópia (gerado aqui). As fontes
// que o css/ cita (`url('../fonts/x.woff2')`) também levam a sua: sem ela, o
// navegador conferia as 6 fontes a cada visita, e o texto esperava.
// O site no disco não muda: no servidor local tudo segue sem carimbo.
//
// À mão: node ferramentas/publicar.cjs [pasta]   (sem pasta: ./publicar)
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const RAIZ = path.resolve(__dirname, '..');

//  Não vão para o ar, NA RAIZ: as funções (a Vercel monta o api/ por conta
//  própria), esta ferramenta, a saída e a configuração da Vercel. Só na raiz:
//  uma `js/api/` futura vai para o ar como qualquer pasta.
const FORA_DA_RAIZ = ['api', 'ferramentas', 'publicar', 'node_modules', 'vercel.json'];

//  Em QUALQUER pasta: o que começa com ponto (.git, .claude, .gitignore…) e
//  o que o .gitignore e o .vercelignore tiram. No ar, isso nem chega à
//  Vercel; aqui, a cópia feita na máquina dele sai igual à de lá. Os nomes
//  das listas viram padrões de NOME (como no git, padrão sem barra no meio
//  vale em qualquer pasta); `*` é qualquer trecho do nome.
function padroesFora(raiz) {
  const linhas = [];
  ['.gitignore', '.vercelignore'].forEach(arq => {
    try { linhas.push(...fs.readFileSync(path.join(raiz, arq), 'utf8').split(/\r?\n/)); } catch (e) { /* sem a lista, sem padrões */ }
  });
  return linhas
    .map(l => l.trim()).filter(l => l && !l.startsWith('#'))
    .map(l => l.replace(/^\/+|\/+$/g, '').split('/').pop())
    .filter(Boolean)
    .map(l => new RegExp('^' + l.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'));
}

//  A impressão digital: 10 letras do sha256 do conteúdo. Muda quando o
//  arquivo muda, e só então.
function digital(conteudo) {
  return crypto.createHash('sha256').update(conteudo).digest('hex').slice(0, 10);
}

//  `src="js/a.js"`, `href="css/b.css"` e o `src="../js/c.js"` do Owlbear: só
//  endereço do próprio site (sem `:`, então nada de https://), sem `?` nem `#`.
const REF = /(\s(?:src|href)=)(["'])([^"'?#:\s]+\.(?:js|css))\2/g;

//  Carimba um HTML. `pasta`: onde a página mora, relativa à raiz ('' ou
//  'owlbear'); `versaoDe(caminho)` devolve a impressão digital de
//  'js/x.js' (ou nada, se o arquivo não existe — aí o endereço fica como
//  está e entra em `semArquivo`).
function carimbar(html, pasta, versaoDe) {
  const semArquivo = [];
  let n = 0;
  const saida = html.replace(REF, (tudo, ini, aspa, end) => {
    const rel = end.startsWith('/') ? end.replace(/^\/+/, '') : path.posix.normalize(path.posix.join(pasta || '', end));
    if (!/^(js|css)\//.test(rel)) return tudo;
    const v = versaoDe(rel);
    if (!v) { semArquivo.push(rel); return tudo; }
    n++;
    return ini + aspa + end + '?v=' + v + aspa;
  });
  return { html: saida, carimbos: n, semArquivo };
}

//  Carimba um CSS: só o `url(...)` que aponta para fonts/. Roda ANTES da
//  impressão digital do próprio CSS: fonte nova muda o CSS, que muda o
//  endereço dele nas páginas.
const URL_CSS = /url\(\s*(['"]?)([^'"()?#:\s]+)\1\s*\)/g;
function carimbarCss(css, pasta, versaoDe) {
  let n = 0;
  const saida = css.replace(URL_CSS, (tudo, aspa, end) => {
    const rel = path.posix.normalize(path.posix.join(pasta || '', end));
    if (!/^fonts\//.test(rel)) return tudo;
    const v = versaoDe(rel);
    if (!v) return tudo;
    n++;
    return 'url(' + aspa + end + '?v=' + v + aspa + ')';
  });
  return { css: saida, carimbos: n };
}

//  O js/versoes.js entra logo antes do js/script.js (o dono do GA_Pacotes):
//  os dois são `defer`, e o navegador roda os `defer` na ordem da página.
function comVersoes(html, versaoDoVersoes) {
  const tag = '<script src="js/versoes.js?v=' + versaoDoVersoes + '" defer></script>';
  const m = html.match(/<script\s+src="js\/script\.js\?v=[0-9a-f]+"/);
  if (!m) return html;
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  return html.slice(0, m.index) + tag + eol + html.slice(m.index);
}

function arquivos(pasta, filtro, base) {
  base = base || pasta;
  const out = [];
  if (!fs.existsSync(pasta)) return out;
  fs.readdirSync(pasta, { withFileTypes: true }).forEach(d => {
    const p = path.join(pasta, d.name);
    if (d.isDirectory()) out.push(...arquivos(p, filtro, base));
    else if (filtro(d.name)) out.push(path.relative(base, p).split(path.sep).join('/'));
  });
  return out;
}

//  `a` é `b`, ou uma pasta acima de `b`? No Windows, sem olhar maiúscula
//  (C:\Site e c:\site são a mesma pasta), e o `C:\` já termina na barra.
function mesmaOuAcima(a, b) {
  const n = s => { s = path.resolve(s); return process.platform === 'win32' ? s.toLowerCase() : s; };
  a = n(a); b = n(b);
  return a === b || b.startsWith(a.endsWith(path.sep) ? a : a + path.sep);
}

//  Apaga a saída anterior, mas só se for MESMO uma saída deste publicar (com
//  o index.html e o js/versoes.js que ele gera). Pasta estranha: erro, nada sai.
function limparSaida(saida, raiz) {
  if (mesmaOuAcima(saida, raiz)) throw new Error('publicar: a saída não pode ser a raiz do site nem uma pasta acima dela: ' + saida);
  if (!fs.existsSync(saida)) return;
  const nossa = fs.existsSync(path.join(saida, 'index.html')) && fs.existsSync(path.join(saida, 'js', 'versoes.js'));
  if (!nossa && fs.readdirSync(saida).length) {
    throw new Error('publicar: a pasta ' + saida + ' já existe e não é uma saída do publicar (falta o js/versoes.js); nada foi apagado.');
  }
  fs.rmSync(saida, { recursive: true, force: true });
}

function publicar(pastaSaida, raiz) {
  const t0 = Date.now();
  raiz = path.resolve(raiz || RAIZ);
  const saida = path.resolve(pastaSaida || path.join(raiz, 'publicar'));
  limparSaida(saida, raiz);
  const fora = padroesFora(raiz);
  const ignorado = nome => nome.startsWith('.') || fora.some(re => re.test(nome));
  //  a saída dentro do site (a padrão é ./publicar) não entra na cópia
  const dentro = path.relative(raiz, saida);
  const topoDaSaida = !dentro.startsWith('..') && !path.isAbsolute(dentro) ? dentro.split(path.sep)[0] : '';
  const daRaizVai = nome => !ignorado(nome) && !FORA_DA_RAIZ.includes(nome) && nome !== topoDaSaida;

  // 1. a cópia
  fs.mkdirSync(saida, { recursive: true });
  fs.readdirSync(raiz).filter(daRaizVai).forEach(nome => {
    const topo = path.join(raiz, nome);
    fs.cpSync(topo, path.join(saida, nome), {
      recursive: true,
      filter: origem => origem === topo || !ignorado(path.basename(origem)),
    });
  });

  // 2. as fontes, e o carimbo delas no css/
  const versoes = {};
  arquivos(path.join(saida, 'fonts'), () => true).forEach(rel => {
    versoes['fonts/' + rel] = digital(fs.readFileSync(path.join(saida, 'fonts', rel)));
  });
  arquivos(path.join(saida, 'css'), n => /\.css$/.test(n)).forEach(rel => {
    const arq = path.join(saida, 'css', rel), pasta = path.posix.dirname('css/' + rel);
    const r = carimbarCss(fs.readFileSync(arq, 'utf8'), pasta, k => versoes[k]);
    if (r.carimbos) fs.writeFileSync(arq, r.css);
  });

  // 3. a impressão digital de cada arquivo de js/ e css/ (o css já carimbado)
  ['js', 'css'].forEach(p => arquivos(path.join(saida, p), n => /\.(js|css)$/.test(n)).forEach(rel => {
    versoes[p + '/' + rel] = digital(fs.readFileSync(path.join(saida, p, rel)));
  }));

  // 4. o js/versoes.js, para o que o GA_Pacotes busca depois
  const soJs = {};
  Object.keys(versoes).sort().forEach(k => { if (k.startsWith('js/')) soJs[k] = versoes[k]; });
  const corpoVersoes = '// Gerado na publicação (ferramentas/publicar.cjs, ideia 27): a impressão\n' +
    '// digital de cada arquivo de js/, para o GA_Pacotes pôr o `?v=` no que busca depois.\n' +
    'window.GA_VERSOES = ' + JSON.stringify(soJs) + ';\n';
  fs.mkdirSync(path.join(saida, 'js'), { recursive: true });
  fs.writeFileSync(path.join(saida, 'js', 'versoes.js'), corpoVersoes);
  versoes['js/versoes.js'] = digital(corpoVersoes);

  // 5. as páginas
  const paginas = arquivos(saida, n => /\.html$/i.test(n)).map(rel => {
    const arq = path.join(saida, rel);
    const r = carimbar(fs.readFileSync(arq, 'utf8'), path.posix.dirname(rel) === '.' ? '' : path.posix.dirname(rel), k => versoes[k]);
    const html = comVersoes(r.html, versoes['js/versoes.js']);
    fs.writeFileSync(arq, html);
    return { pagina: rel, carimbos: r.carimbos, semArquivo: r.semArquivo, versoesJs: html !== r.html };
  });
  return { saida, versoes, paginas, ms: Date.now() - t0 };
}

if (require.main === module) {
  try {
    const r = publicar(process.argv[2]);
    const carimbos = r.paginas.reduce((s, p) => s + p.carimbos, 0);
    console.log('publicar: ' + Object.keys(r.versoes).length + ' arquivos com impressão digital, ' + carimbos +
      ' endereços carimbados em ' + r.paginas.length + ' páginas (' + r.ms + ' ms) → ' + r.saida);
    r.paginas.forEach(p => {
      if (p.semArquivo.length) console.warn('publicar: ⚠ ' + p.pagina + ' cita arquivo que não existe: ' + p.semArquivo.join(', '));
    });
  } catch (e) {
    //  erro aqui derruba a publicação, e o site no ar segue o anterior
    console.error(e && e.stack || e);
    process.exit(1);
  }
}

module.exports = { publicar, carimbar, carimbarCss, comVersoes, digital, padroesFora, FORA_DA_RAIZ };
