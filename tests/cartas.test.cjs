// 🖼 Cartas (js/cartas.js): a conta do que aparece, do que sai do banco e do
// que sobe para a conta; e as regras do banco, avaliadas de verdade.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const raiz = path.resolve(__dirname, '..');
const window = { GA_esc: s => String(s ?? '') };
vm.runInContext(fs.readFileSync(path.join(raiz, 'js/cartas.js'), 'utf8'), vm.createContext({ window, console, URL, setInterval() {}, setTimeout() {}, clearTimeout() {},
  MutationObserver: class { observe() {} }, document: { readyState: 'loading', addEventListener() {}, body: {}, documentElement: {} } }), { filename: 'cartas.js' });
const C = window.GA_Cartas.puro, json = v => JSON.parse(JSON.stringify(v)), DIA = 86400000, AGORA = 1000 * DIA;
const carta = o => Object.assign({ de: 'm', tipo: 'img', em: AGORA - 1000, titulo: 'Mapa' }, o);
const IMG = 'data:image/webp;base64,UklGRg==';

test('endereço: só http e https; sem protocolo ganha https; o resto não passa', () => {
  assert.equal(C.limparUrl('https://a.com/x.png'), 'https://a.com/x.png'); assert.equal(C.limparUrl(' i.imgur.com/abc.jpg '), 'https://i.imgur.com/abc.jpg');
  for (const ruim of ['', '   ', 'javascript:alert(1)', 'data:text/html,<b>', 'file:///c:/x.png', 'mapa do tesouro', 'a.com', 'https://' + 'x'.repeat(700)]) assert.equal(C.limparUrl(ruim), '', ruim.slice(0, 30));
});
test('imagem: só imagem em base64, e dentro do limite', () => {
  assert(C.imagemBoa(IMG)); assert(C.imagemBoa('data:image/gif;base64,R0lGOD==')); assert(C.imagemBoa('data:image/jpeg;base64,/9j/4A+='));
  for (const ruim of [null, '', 'https://a.com/x.png', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', 'data:image/png;base64,abc" onerror="x', IMG + '\n']) assert(!C.imagemBoa(ruim), String(ruim));
  assert(!C.imagemBoa('data:image/png;base64,' + 'A'.repeat(C.MAX.img)));
});
test('peso em palavras', () => { assert.equal(C.peso(142 * 1024), '142 KB'); assert.equal(C.peso(8.5 * 1048576), '8,5 MB'); assert.equal(C.peso(3), '1 KB'); });
test('na tela de quem recebe: as não fechadas, da mais antiga para a mais nova', () => {
  const m = { b: carta({ em: AGORA - 10 }), a: carta({ em: AGORA - 20 }), fechada: carta({ estado: { visto: 1, fechou: 2 } }), velha: carta({ em: AGORA - 31 * DIA }), torta: { titulo: 'x' }, tipo: carta({ tipo: 'html' }), nula: null };
  assert.deepEqual(json(C.abertasDe(m, AGORA)), ['a', 'b']);
  assert.deepEqual(json(C.abertasDe({ a: carta({ estado: { visto: 5, guardou: true } }) }, AGORA)), ['a'], 'guardar não fecha');
  assert.deepEqual(json(C.abertasDe(null, AGORA)), []);
});
test('o mestre vê a situação de cada um', () => {
  const t = { ana: { c1: carta({ paraNome: 'Aelin', estado: { visto: 1, guardou: true, fechou: 9 } }) }, bia: { c1: carta({ paraNome: 'Bia', estado: { visto: 1 } }), c2: carta({ em: AGORA, titulo: 'Outra', paraNome: 'Bia' }) }, leo: { c1: carta({ paraNome: 'Léo', estado: { visto: 2, fechou: 5 } }) }, zoe: { c1: carta({ paraNome: 'Zoe' }) } };
  const l = json(C.doMestre(t));
  assert.deepEqual(l.map(x => x.id), ['c2', 'c1'], 'a mais nova primeiro');
  assert.deepEqual(l[1].quem.map(q => [q.nome, q.s]), [['Aelin', 'guardou'], ['Bia', 'vendo'], ['Léo', 'fechou'], ['Zoe', 'espera']]);
  assert.equal(l[1].acabou, false);
});
test('a imagem sai do banco quando o ÚLTIMO fecha; a linha, dez minutos depois', () => {
  const t = (ana, bia) => ({ ana: { c: carta({ estado: ana }) }, bia: { c: carta({ estado: bia }) } });
  assert.deepEqual(json(C.faxina(t({ fechou: AGORA }, { visto: 1 }), AGORA)), {}, 'a Bia ainda está vendo');
  assert.deepEqual(json(C.faxina(t({ fechou: AGORA - 60000 }, { fechou: AGORA - 1000 }), AGORA)), { 'cartasImg/c': null });
  assert.deepEqual(json(C.faxina(t({ fechou: AGORA - 900000 }, { fechou: AGORA - 700000 }), AGORA)), { 'cartasImg/c': null, 'cartas/ana/c': null, 'cartas/bia/c': null });
  assert.deepEqual(json(C.faxina({ ana: { c: carta({ em: AGORA - 31 * DIA }) } }, AGORA)), { 'cartasImg/c': null, 'cartas/ana/c': null }, 'a que ninguém abriu em 30 dias também sai');
  assert.deepEqual(json(C.faxina({ ana: { c: carta({ tipo: 'texto', estado: { fechou: AGORA } }) } }, AGORA)), {}, 'recado não tem imagem para tirar');
});
test('o pacote: a imagem vai uma vez só, e cada um recebe a sua carta', () => {
  const p = json(C.montar('c1', { titulo: 'Mapa', texto: '', img: IMG, url: '' }, { ana: 'Aelin', bia: 'Bia' }, { uid: 'm', nome: 'Mestre' }, 7));
  assert.deepEqual(Object.keys(p).sort(), ['cartas/ana/c1', 'cartas/bia/c1', 'cartasImg/c1']);
  assert.deepEqual(p['cartas/ana/c1'], { de: 'm', deNome: 'Mestre', em: 7, tipo: 'img', titulo: 'Mapa', texto: null, url: null, paraNome: 'Aelin' });
  const u = json(C.montar('c2', { titulo: '', texto: 'oi', img: '', url: 'https://a.com/x.png' }, { ana: 'A' }, { uid: 'm' }, 7));
  assert.equal(u['cartas/ana/c2'].tipo, 'url'); assert.equal(u['cartas/ana/c2'].url, 'https://a.com/x.png'); assert.equal('cartasImg/c2' in u, false);
  const t = json(C.montar('c3', { titulo: 'T'.repeat(500), texto: 'x'.repeat(9000), img: '', url: '' }, { ana: 'A' }, { uid: 'm' }, 7))['cartas/ana/c3'];
  assert.equal(t.tipo, 'texto'); assert.equal(t.titulo.length, 120); assert.equal(t.texto.length, 4000);
});
test('conta × navegador: sobe o que nasceu aqui, baixa o que falta, e o apagado em outro aparelho não ressuscita', () => {
  const r = json(C.comparar({ nova: {}, junta: { naConta: true }, apagada: { naConta: true } }, { junta: {}, deFora: {} }));
  assert.deepEqual(r, { baixar: ['deFora'], subir: ['nova'], apagar: ['apagada'] });
});

// ═══ AS REGRAS DO BANCO ════════════════════════════════════════════
const regras = (() => { try { return JSON.parse(fs.readFileSync(path.join(raiz, 'Inútil/firebase-rules.json'), 'utf8')).rules; } catch (e) { return null; } })();
const SEM = regras ? false : 'Inútil/firebase-rules.json não encontrado';
const pegar = (o, ps) => ps.reduce((v, k) => (v == null ? undefined : v[k]), o);
function foto(o, ps) {
  const v = pegar(o, ps);
  return { val: () => (v === undefined ? null : v), exists: () => v !== undefined && v !== null, child: p => foto(o, ps.concat(String(p).split('/'))), parent: () => foto(o, ps.slice(0, -1)),
    hasChildren: ks => !!v && typeof v === 'object' && (ks === undefined ? Object.keys(v).length > 0 : ks.every(k => v[k] != null)), isString: () => typeof v === 'string', isNumber: () => typeof v === 'number', isBoolean: () => typeof v === 'boolean' };
}
//  os métodos de texto das regras do Firebase (beginsWith, contains, matches), que o JavaScript não tem
const TEXTO = "String.prototype.beginsWith = String.prototype.startsWith; String.prototype.contains = String.prototype.includes; String.prototype.matches = function (r) { return r.test(String(this)); };";
const avaliar = (e, c) => (typeof e === 'string' ? vm.runInNewContext(TEXTO + e, c) : e);
const bom = (r, c) => !Object.hasOwn(r, '.validate') || !!avaliar(r['.validate'], c);
const AUTH = u => (u ? { uid: u, token: { email_verified: true } } : null);
function descer(regra, k, caps) { const c = Object.hasOwn(regra, k) ? k : Object.keys(regra).find(x => x.startsWith('$')); if (!c) return null; if (c.startsWith('$')) caps[c] = k; return regra[c]; }
function escrever(caminho, valor, u, banco) {
  const ps = caminho.split('/'), depois = json(banco);
  let o = depois; ps.slice(0, -1).forEach(k => { o = o[k] = o[k] || {}; });
  if (valor === null) delete o[ps.at(-1)]; else o[ps.at(-1)] = valor;
  const caps = {}; let regra = regras, ok = false;
  const ctx = aqui => ({ auth: AUTH(u), root: foto(banco, []), data: foto(banco, aqui), newData: foto(depois, aqui), ...caps });
  for (let i = 0; i <= ps.length; i++) {
    const aqui = ps.slice(0, i);
    if (!ok && regra['.write'] && avaliar(regra['.write'], ctx(aqui))) ok = true;
    if (pegar(depois, aqui) != null && !bom(regra, ctx(aqui))) return false;
    if (i === ps.length) break;
    regra = descer(regra, ps[i], caps); if (!regra) return ok;
  }
  const filhos = (r, aqui, c) => { const v = pegar(depois, aqui); if (!v || typeof v !== 'object') return true;
    return Object.keys(v).every(k => { const cp = { ...c }, rr = descer(r, k, cp); if (!rr) return true; const p = aqui.concat(k);
      return bom(rr, { auth: AUTH(u), root: foto(banco, []), data: foto(banco, p), newData: foto(depois, p), ...cp }) && filhos(rr, p, cp); }); };
  return ok && filhos(regra, ps, caps);
}
function ler(caminho, u, banco) {
  const ps = caminho.split('/'), caps = {}; let regra = regras;
  for (let i = 0; i <= ps.length; i++) {
    if (typeof regra['.read'] === 'string' ? avaliar(regra['.read'], { auth: AUTH(u), root: foto(banco, []), data: foto(banco, ps.slice(0, i)), ...caps }) : regra['.read'] === true) return true;
    if (i === ps.length || !(regra = descer(regra, ps[i], caps))) return false;
  }
}
const M = 'mesas/s1/';
const banco = (cartas, img) => ({ mesas: { s1: { dono: 'm', membros: { m: { papel: 'mestre' }, aux: { papel: 'auxiliar' }, ana: { papel: 'jogador' }, bia: { papel: 'jogador' }, esp: { papel: 'espectador' } },
  cartas: cartas || { ana: { c1: carta({}) } }, cartasImg: img || { c1: IMG } } } });

test('regras: mestre e auxiliar mandam a carta; jogador não manda nem para si', { skip: SEM }, () => {
  const nova = carta({ deNome: 'Mestre', paraNome: 'Bia' });
  assert(escrever(M + 'cartas/bia/c9', nova, 'm', banco())); assert(escrever(M + 'cartas/bia/c9', nova, 'aux', banco()));
  assert(!escrever(M + 'cartas/bia/c9', nova, 'ana', banco())); assert(!escrever(M + 'cartas/ana/c9', nova, 'ana', banco())); assert(!escrever(M + 'cartas/bia/c9', nova, null, banco())); assert(!escrever(M + 'cartas/bia/c9', nova, 'fora', banco()));
  assert(escrever(M + 'cartasImg/c9', IMG, 'm', banco())); assert(!escrever(M + 'cartasImg/c9', IMG, 'ana', banco()));
});
test('regras: cada um lê só a própria carta, e a imagem só enquanto não fechou', { skip: SEM }, () => {
  const b = banco();
  assert(ler(M + 'cartas/ana', 'ana', b)); assert(!ler(M + 'cartas/ana', 'bia', b)); assert(!ler(M + 'cartas', 'ana', b)); assert(ler(M + 'cartas', 'm', b)); assert(ler(M + 'cartas', 'aux', b));
  assert(ler(M + 'cartasImg/c1', 'ana', b)); assert(!ler(M + 'cartasImg/c1', 'bia', b), 'quem não recebeu não vê'); assert(!ler(M + 'cartasImg', 'ana', b)); assert(!ler(M + 'cartasImg/c1', null, b)); assert(ler(M + 'cartasImg/c1', 'm', b));
  assert(!ler(M + 'cartasImg/c1', 'ana', banco({ ana: { c1: carta({ estado: { visto: 1, fechou: 2 } }) } })), 'fechou, sumiu');
});
test('regras: o jogador só mexe no estado da carta dele, e não inventa carta nem campo', { skip: SEM }, () => {
  const b = banco();
  for (const [k, v] of [['visto', 5], ['fechou', 5], ['guardou', true]]) assert(escrever(M + 'cartas/ana/c1/estado/' + k, v, 'ana', b), k);
  assert(escrever(M + 'cartas/esp/c1/estado/visto', 5, 'esp', banco({ esp: { c1: carta({}) } })), 'espectador que recebeu também fecha a dele');
  assert(!escrever(M + 'cartas/ana/c1/estado/fechou', 5, 'bia', b)); assert(!escrever(M + 'cartas/ana/c1/titulo', 'x', 'ana', b)); assert(!escrever(M + 'cartas/ana/c1', null, 'ana', b));
  assert(!escrever(M + 'cartas/ana/naoexiste/estado/visto', 5, 'ana', b), 'não nasce carta fantasma'); assert(!escrever(M + 'cartas/ana/c1/estado/visto', 'x'.repeat(50), 'ana', b)); assert(!escrever(M + 'cartas/ana/c1/estado/lixo', 1, 'ana', b));
});
test('regras: tamanho e feitio', { skip: SEM }, () => {
  const b = banco();
  assert(!escrever(M + 'cartas/bia/c9', carta({ titulo: 'x'.repeat(121) }), 'm', b)); assert(!escrever(M + 'cartas/bia/c9', carta({ texto: 'x'.repeat(4001) }), 'm', b)); assert(!escrever(M + 'cartas/bia/c9', carta({ tipo: 'html' }), 'm', b)); assert(!escrever(M + 'cartas/bia/c9', { titulo: 'x' }, 'm', b));
  assert(!escrever(M + 'cartasImg/c9', 'x'.repeat(900001), 'm', b)); assert(escrever(M + 'cartasImg/c1', null, 'm', b)); assert(escrever(M + 'cartas/ana/c1', null, 'm', b));
  for (const [k, v] of Object.entries(json(C.montar('c9', { titulo: 'T', texto: 'x', img: IMG, url: '' }, { bia: 'Bia' }, { uid: 'm', nome: 'Mestre' }, 7)))) { const semNulo = v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null)) : v; assert(escrever(M + k, semNulo, 'm', b), k); }
});
test('regras: fichas não ativas — mestre e auxiliar marcam, todo membro lê', { skip: SEM }, () => {
  const b = banco(), F = M + 'fichasInativas/';
  assert(escrever(F + 'f1', true, 'm', b)); assert(escrever(F + 'f1', true, 'aux', b)); assert(escrever(F + 'f1', null, 'm', b));
  assert(!escrever(F + 'f1', true, 'ana', b)); assert(!escrever(F + 'f1', 'lixo', 'm', b)); assert(!escrever(F + 'f1', true, null, b));
  for (const u of ['m', 'aux', 'ana', 'esp']) assert(ler(M + 'fichasInativas', u, b), u); assert(!ler(M + 'fichasInativas', 'fora', b)); assert(!ler(M + 'fichasInativas', null, b));
});
test('regras: o que cada um guarda fica na própria conta', { skip: SEM }, () => {
  assert(escrever('usuarios/ana/cartas/indice/c1', { titulo: 'x' }, 'ana', {})); assert(ler('usuarios/ana/cartas/img/c1', 'ana', {}));
  assert(!ler('usuarios/ana/cartas/indice', 'bia', {})); assert(!escrever('usuarios/ana/cartas/img/c1', IMG, 'm', {}));
});
