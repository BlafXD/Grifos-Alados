// ⚡ Ideia 27 (10/12/2026): a etapa de publicação da Vercel
// (ferramentas/publicar.cjs) e o carregador de pacotes com a versão no
// endereço (js/script.js, GA_Pacotes). O que se confere: toda página
// publicada cita js/ e css/ com a impressão digital CERTA do arquivo, o site
// no disco não muda, o carregador não roda de novo o que o HTML já trouxe
// carimbado, e o cache longo do vercel.json só vale com `?v=`.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), vm = require('node:vm');

const RAIZ = path.resolve(__dirname, '..');
const { publicar, carimbar, carimbarCss, comVersoes, digital, padroesFora, FORA_DA_RAIZ } = require('../ferramentas/publicar.cjs');

test('carimbar: só o endereço de js/ e css/ do próprio site ganha ?v=', () => {
  const v = { 'js/a.js': '1111111111', 'css/b.css': '2222222222', 'js/sub/c.js': '3333333333' };
  const html = '<link rel="stylesheet" href="css/b.css">\n<script src="js/a.js" defer></script>\n' +
    '<script src="https://www.gstatic.com/firebasejs/x.js"></script>\n<script src="js/a.js?v=velho"></script>\n' +
    '<link rel="icon" href="favicon.png"><a href="jogadores.html">x</a><script src="js/sub/c.js"></script>' +
    "<script src='js/a.js'></script><script src=\"js/falta.js\"></script>";
  const r = carimbar(html, '', k => v[k]);
  assert.match(r.html, /href="css\/b\.css\?v=2222222222"/);
  assert.match(r.html, /src="js\/a\.js\?v=1111111111" defer/);
  assert.match(r.html, /src="js\/sub\/c\.js\?v=3333333333"/);
  assert.match(r.html, /src='js\/a\.js\?v=1111111111'/, 'aspas simples também');
  assert.match(r.html, /firebasejs\/x\.js"/, 'endereço de fora fica como está');
  assert.match(r.html, /src="js\/a\.js\?v=velho"/, 'o que já tem ? fica como está');
  assert.match(r.html, /href="favicon\.png">/);
  assert.equal(r.carimbos, 4);
  assert.deepEqual(r.semArquivo, ['js/falta.js']);
});

test('carimbar: a página do Owlbear cita ../js/ e o resto da pasta dela fica sem carimbo', () => {
  const v = { 'js/firebase-config.js': 'aaaaaaaaaa' };
  const html = '<link rel="stylesheet" href="estilo.css"><script src="../js/firebase-config.js"></script><script src="painel.js"></script>';
  const r = carimbar(html, 'owlbear', k => v[k]);
  assert.match(r.html, /src="\.\.\/js\/firebase-config\.js\?v=aaaaaaaaaa"/);
  assert.match(r.html, /href="estilo\.css">/);
  assert.match(r.html, /src="painel\.js">/);
  assert.deepEqual(r.semArquivo, []);
});

test('carimbarCss: a fonte que o css/ cita ganha ?v=; o resto do url() fica como está', () => {
  const v = { 'fonts/Cinzel.woff2': 'cccccccccc' };
  const css = "@font-face{src:url('../fonts/Cinzel.woff2') format('woff2')}\n" +
    '.a{background:url("data:image/svg+xml;utf8,<svg/>")}.b{background:url(../img/x.png)}' +
    "@font-face{src:url(../fonts/Cinzel.woff2)}@font-face{src:url('../fonts/Falta.woff2')}";
  const r = carimbarCss(css, 'css', k => v[k]);
  assert.match(r.css, /url\('\.\.\/fonts\/Cinzel\.woff2\?v=cccccccccc'\) format/);
  assert.match(r.css, /url\(\.\.\/fonts\/Cinzel\.woff2\?v=cccccccccc\)/);
  assert.match(r.css, /url\("data:image/, 'data: fica como está');
  assert.match(r.css, /url\(\.\.\/img\/x\.png\)/, 'só fonts/');
  assert.match(r.css, /url\('\.\.\/fonts\/Falta\.woff2'\)/, 'arquivo que não existe fica como está');
  assert.equal(r.carimbos, 2);
});

test('comVersoes: o js/versoes.js entra logo antes do js/script.js; sem script.js, nada', () => {
  const html = '<head>\n<script src="js/a.js?v=1"></script>\n<script src="js/script.js?v=abc123" defer></script>\n</head>';
  const com = comVersoes(html, 'fff');
  assert.ok(com.indexOf('<script src="js/versoes.js?v=fff" defer></script>\n<script src="js/script.js?v=abc123"') > 0);
  assert.equal(comVersoes('<script src="js/a.js?v=1"></script>', 'fff'), '<script src="js/a.js?v=1"></script>');
});

test('digital: 10 letras que mudam com o conteúdo', () => {
  assert.match(digital('a'), /^[0-9a-f]{10}$/);
  assert.equal(digital('a'), digital(Buffer.from('a')));
  assert.notEqual(digital('a'), digital('b'));
});

test('padroesFora: o .gitignore e o .vercelignore do site tiram o privado e os testes', () => {
  const fora = padroesFora(RAIZ);
  const sai = n => fora.some(re => re.test(n));
  for (const n of ['tests', 'backend', 'CLAUDE.md', 'Inútil', 'docs', 'laboratorio', 'publicar',
    'Grifos Alados.zip', 'planilha.xlsx']) assert.ok(sai(n), n + ' devia ficar fora');
  for (const n of ['index.html', 'js', 'css', 'fonts', 'img', 'owlbear', 'data', 'sw-aviso.js', 'novidade.json', 'favicon.png'])
    assert.ok(!sai(n), n + ' devia ir para o ar');
  // o que só fica fora NA RAIZ não vira padrão de qualquer pasta
  for (const n of FORA_DA_RAIZ.filter(x => x !== 'publicar')) assert.ok(!sai(n), n + ' não é padrão de qualquer pasta');
});

test('a cópia: o que é da raiz (api/, vercel.json…) sai só da raiz; ponto e lista de ignorar saem de toda pasta', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ga-publicar-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const raiz = path.join(tmp, 'site');
  const poe = (rel, txt) => { fs.mkdirSync(path.dirname(path.join(raiz, rel)), { recursive: true }); fs.writeFileSync(path.join(raiz, rel), txt); };
  poe('index.html', '<script src="js/api/a.js"></script>\n<script src="js/script.js" defer></script>\n');
  poe('js/script.js', 'x');
  poe('js/api/a.js', 'a');            // pasta "api" fora da raiz: vai
  poe('js/vercel.json', '{}');        // idem
  poe('api/versao.js', 'f');          // a da raiz: não vai
  poe('vercel.json', '{}');
  poe('ferramentas/publicar.cjs', 'f');
  poe('.gitignore', 'segredo/\n*.zip\n');
  poe('.vercelignore', 'tests/\n');
  poe('js/segredo/s.js', 's');        // lista de ignorar: sai de qualquer pasta
  poe('css/x.zip', 'z');
  poe('owlbear/tests/t.js', 't');
  poe('owlbear/.oculto', 'o');        // ponto: sai de qualquer pasta
  const saida = path.join(tmp, 'saida');
  const r = publicar(saida, raiz);
  const tem = rel => fs.existsSync(path.join(saida, rel));
  for (const rel of ['index.html', 'js/script.js', 'js/api/a.js', 'js/vercel.json', 'js/versoes.js']) assert.ok(tem(rel), rel + ' devia ir');
  for (const rel of ['api', 'vercel.json', 'ferramentas', '.gitignore', 'js/segredo', 'css/x.zip', 'owlbear/tests', 'owlbear/.oculto'])
    assert.ok(!tem(rel), rel + ' não devia ir');
  assert.match(fs.readFileSync(path.join(saida, 'index.html'), 'utf8'), new RegExp('src="js/api/a\\.js\\?v=' + digital('a') + '"'));
  assert.deepEqual([...r.paginas[0].semArquivo], []);
});

//  o mesmo caminho que o navegador faria: a página em `pasta` cita `end`
function resolve(pasta, end) {
  return end.startsWith('/') ? end.replace(/^\/+/, '') : path.posix.normalize(path.posix.join(pasta, end));
}

test('publicar o site de verdade: cada página cita js/ e css/ com a impressão digital do arquivo', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ga-publicar-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const saida = path.join(tmp, 'publicar');
  const indexAntes = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const r = publicar(saida);

  // o que vai e o que não vai para o ar
  for (const n of ['index.html', 'jogadores.html', 'owlbear/painel.html', 'js/versoes.js', 'js/ficha.js', 'css/style.css', 'sw-aviso.js', 'novidade.json'])
    assert.ok(fs.existsSync(path.join(saida, n)), n + ' devia estar na cópia');
  for (const n of ['api', 'ferramentas', 'tests', 'backend', 'CLAUDE.md', 'vercel.json', '.gitignore', '.vercelignore', '.git', 'Inútil', 'docs', 'laboratorio'])
    assert.ok(!fs.existsSync(path.join(saida, n)), n + ' não devia estar na cópia');

  // nenhuma página cita arquivo que não existe
  r.paginas.forEach(p => assert.deepEqual([...p.semArquivo], [], p.pagina + ' cita arquivo que não existe'));

  // conferência independente: todo endereço local de js/ e css/ leva o ?v= certo
  let vistos = 0;
  r.paginas.forEach(p => {
    const pasta = path.posix.dirname(p.pagina) === '.' ? '' : path.posix.dirname(p.pagina);
    const html = fs.readFileSync(path.join(saida, p.pagina), 'utf8');
    for (const m of html.matchAll(/\s(?:src|href)=(["'])([^"'#\s]+)\1/g)) {
      const [end, q] = m[2].split('?');
      if (/^[a-z]+:|^\/\//i.test(end) || !/\.(js|css)$/.test(end)) continue;
      const rel = resolve(pasta, end);
      if (!/^(js|css)\//.test(rel)) continue;
      vistos++;
      const esperado = digital(fs.readFileSync(path.join(saida, rel)));
      assert.equal(q, 'v=' + esperado, p.pagina + ': ' + m[2]);
    }
  });
  assert.ok(vistos > 250, 'conferiu ' + vistos + ' endereços');

  // as fontes do css/fonts.css com a impressão digital da fonte, e o
  // css/fonts.css com a SUA, já carimbado (fonte nova muda o endereço do CSS)
  const fontsCss = fs.readFileSync(path.join(saida, 'css', 'fonts.css'), 'utf8');
  const fontes = [...fontsCss.matchAll(/url\('\.\.\/(fonts\/[^'?]+)\?v=([0-9a-f]{10})'\)/g)];
  assert.ok(fontes.length >= 15, 'carimbei ' + fontes.length + ' fontes');
  fontes.forEach(m => assert.equal(m[2], digital(fs.readFileSync(path.join(saida, m[1]))), m[1]));
  assert.ok(!/url\('\.\.\/fonts\/[^'?]+'\)/.test(fontsCss), 'nenhuma fonte sem carimbo');
  assert.equal(r.versoes['css/fonts.css'], digital(fontsCss));

  // o js/versoes.js vem antes do js/script.js nas duas páginas que têm o GA_Pacotes
  ['index.html', 'jogadores.html'].forEach(pg => {
    const html = fs.readFileSync(path.join(saida, pg), 'utf8');
    const iv = html.indexOf('src="js/versoes.js?v='), is = html.indexOf('src="js/script.js?v=');
    assert.ok(iv > 0 && is > iv, pg + ': versoes.js antes do script.js');
  });

  // o GA_VERSOES cobre cada arquivo dos pacotes, com a impressão digital certa
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(saida, 'js', 'versoes.js'), 'utf8'), ctx);
  const V = ctx.window.GA_VERSOES;
  const script = fs.readFileSync(path.join(RAIZ, 'js', 'script.js'), 'utf8');
  const bloco = script.slice(script.indexOf('const PACOTES = {'), script.indexOf('};', script.indexOf('const PACOTES = {')));
  const dosPacotes = [...bloco.matchAll(/'(js\/[^']+\.js)'/g)].map(m => m[1]);
  assert.ok(dosPacotes.length >= 13, 'achei ' + dosPacotes.length + ' arquivos nos pacotes');
  dosPacotes.forEach(k => assert.equal(V[k], digital(fs.readFileSync(path.join(saida, k))), k));

  // o site no disco não muda, e o versoes.js só existe na cópia
  assert.equal(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8'), indexAntes);
  assert.ok(!fs.existsSync(path.join(RAIZ, 'js', 'versoes.js')), 'js/versoes.js é gerado, não mora no site');

  // de novo na mesma pasta: apaga a saída anterior e dá o mesmo resultado
  const r2 = publicar(saida);
  assert.deepEqual({ ...r2.versoes }, { ...r.versoes });
});

test('publicar não apaga pasta que não é saída dele, nem a raiz do site', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ga-publicar-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const estranha = path.join(tmp, 'estranha');
  fs.mkdirSync(estranha);
  fs.writeFileSync(path.join(estranha, 'meu.txt'), 'não apague');
  assert.throws(() => publicar(estranha), /não é uma saída do publicar/);
  assert.equal(fs.readFileSync(path.join(estranha, 'meu.txt'), 'utf8'), 'não apague');
  assert.throws(() => publicar(RAIZ), /não pode ser a raiz/);
  assert.throws(() => publicar(path.dirname(RAIZ)), /não pode ser a raiz/);
  assert.throws(() => publicar(path.parse(RAIZ).root), /não pode ser a raiz/, 'o C:\\ também é uma pasta acima');
  if (process.platform === 'win32') assert.throws(() => publicar(RAIZ.toUpperCase()), /não pode ser a raiz/, 'no Windows, maiúscula não muda a pasta');
});

//  O GA_Pacotes num DOM de mentira: só o que ele usa
function pacotes(doHtml, versoes) {
  const src = fs.readFileSync(path.join(RAIZ, 'js', 'script.js'), 'utf8');
  const ini = src.indexOf('window.GA_Pacotes = (function () {');
  const fim = src.indexOf('\n})();', ini) + '\n})();'.length;
  assert.ok(ini > 0 && fim > ini, 'achei o GA_Pacotes no script.js');
  const el = a => ({
    a: Object.assign({}, a),
    getAttribute(k) { return k in this.a ? this.a[k] : null; },
    setAttribute(k, v) { this.a[k] = String(v); },
    set src(v) { this.a.src = v; }, get src() { return this.a.src; },
  });
  const pagina = doHtml.map(s => el({ src: s })), postos = [];
  const document = {
    readyState: 'loading',
    querySelectorAll(sel) {
      assert.equal(sel, 'script[src]:not([data-pacote])');
      return pagina.concat(postos).filter(s => s.getAttribute('src') && s.getAttribute('data-pacote') == null);
    },
    createElement: () => el({}),
    head: { appendChild(s) { postos.push(s); setImmediate(() => s.onload && s.onload()); } },
    getElementById: () => null,
    dispatchEvent() {},
  };
  const window = { addEventListener() {}, GA_VERSOES: versoes };
  vm.runInNewContext(src.slice(ini, fim), { window, document, CustomEvent: function () {}, setTimeout, console });
  return { P: window.GA_Pacotes, postos };
}

test('GA_Pacotes: o que veio carimbado no HTML não roda de novo; o que busca leva o ?v= do GA_VERSOES', async () => {
  const { P, postos } = pacotes(['js/recompensas.js?v=abc'], { 'js/itens-especiais-data.js': 'h1', 'js/itens-especiais.js': 'h2' });
  await P.carregar('oficina');
  assert.deepEqual(postos.map(s => s.getAttribute('src')), ['js/itens-especiais-data.js?v=h1', 'js/itens-especiais.js?v=h2']);
  assert.ok(postos.every(s => s.getAttribute('data-pacote') === 'oficina'));
  assert.equal(P.pronto('oficina'), true);
});

test('GA_Pacotes no disco (sem GA_VERSOES): busca pelo endereço de sempre', async () => {
  const { P, postos } = pacotes(['js/recompensas.js'], undefined);
  await P.carregar('oficina');
  assert.deepEqual(postos.map(s => s.getAttribute('src')), ['js/itens-especiais-data.js', 'js/itens-especiais.js']);
});

test('vercel.json: a publicação roda a ferramenta, e cache longo só com ?v= em js/, css/ e fonts/', () => {
  const v = JSON.parse(fs.readFileSync(path.join(RAIZ, 'vercel.json'), 'utf8'));
  assert.equal(v.buildCommand, 'node ferramentas/publicar.cjs');
  assert.equal(v.outputDirectory, 'publicar', 'a pasta padrão da ferramenta');
  const idade = x => { const m = /max-age=(\d+)/.exec(x.value); return m ? +m[1] : 0; };
  const longas = v.headers.filter(h => h.headers.some(x => x.key.toLowerCase() === 'cache-control' && (/immutable/.test(x.value) || idade(x) > 3600)));
  assert.deepEqual(longas.map(h => h.source).sort(), ['/css/(.*)', '/fonts/(.*)', '/js/(.*)']);
  longas.forEach(h => {
    assert.deepEqual(h.has, [{ type: 'query', key: 'v' }], h.source + ' sem ?v= não pode ficar guardado');
    assert.match(h.headers[0].value, /max-age=31536000, immutable/);
  });
  // a Vercel precisa da ferramenta para montar o site; a saída não entra no git
  const vi = fs.readFileSync(path.join(RAIZ, '.vercelignore'), 'utf8');
  assert.ok(!/^\/?ferramentas\/?\s*$/m.test(vi), 'o .vercelignore não pode tirar a ferramenta');
  assert.match(fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8'), /^publicar\/\s*$/m);
});
