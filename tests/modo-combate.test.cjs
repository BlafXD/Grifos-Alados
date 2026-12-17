// ⚔ O MODO COMBATE (17/12/2026). Dois pedidos dele: o aviso para o jogador
// entrar no modo combate quando o mestre monta a iniciativa ("sem colocar emoji
// aqui"), e, ao sair, "a lista de tudo o que ele usou quando estava no modo
// combate". A conta é pura (js/modo-combate.js); a ficha anota nos lugares por
// onde tudo passa: o PM, o dano, a cura e a diferença entre o antes e o agora.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const ler = a => fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
const json = v => JSON.parse(JSON.stringify(v));
const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ═══ 1. A CONTA PURA ══════════════════════════════════════════════
function modulo(extra) {
  const ls = {}, window = Object.assign({ GA_esc: esc, addEventListener() {}, GA_guardar: (k, v) => { ls[k] = v; return true; } }, extra);
  window.window = window;
  const el = () => ({ className: '', innerHTML: '', atr: {}, filhos: [], parentNode: null, setAttribute(k, v) { this.atr[k] = v; }, addEventListener(t, fn) { this['on' + t] = fn; },
    appendChild(c) { this.filhos.push(c); c.parentNode = this; return c; }, removeChild(c) { this.filhos = this.filhos.filter(x => x !== c); c.parentNode = null; },
    querySelector(s) { return s === '[data-mo-sozinho]' ? { checked: !!this.marcou } : null; } });
  const corpo = el();
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, body: corpo, createElement: el },
    localStorage: { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = v; } }, setTimeout: () => 0, clearTimeout() {} });
  vm.runInContext(ler('modo-combate.js'), ctx, { filename: 'modo-combate.js' });
  return { M: window.GA_ModoCombate, w: window, corpo, ls };
}

test('o mesmo uso é uma linha só, com as vezes e o PM somados', () => {
  const { M } = modulo(), l = M.nova(1000, { pv: 40, pm: 22, itens: [] });
  M.anotar(l, { n: 'Bola de Fogo (aprimorada)', k: 'magia', pm: 5 });
  M.anotar(l, { n: 'Bola de Fogo', k: 'magia', x: 0, em: ['Orc', 'Lich'] });
  M.anotar(l, { n: 'Bola de Fogo (aprimorada) + Magia Ampliada', k: 'magia', pm: 7 });
  M.anotar(l, { n: 'Ataque Especial (+2 PM)', k: 'poder', pm: 3 });
  M.anotar(l, { n: 'Sustentar Oração', k: 'sustentar', pm: 1 });
  const b = M._puro.balanco(l, [], { pv: 25, pm: 6 });
  assert.deepEqual(json(b.usou), [
    { n: 'Bola de Fogo', vale: false, det: 'em Orc e Lich · 2 vezes · 12 PM' },
    { n: 'Ataque Especial', vale: false, det: '3 PM' },
    { n: 'Oração', vale: false, det: '1 PM' }]);
  assert.equal(b.numeros[1], 'PM: entrou com 22, está com 6 (gastou 16)');
});

test('o que já estava na ficha ao entrar não conta; o que chega depois, sim, e diz se ainda vale', () => {
  const { M } = modulo();
  const antes = [{ i: 'c:caido', n: 'Caído' }, { i: 'e:velho', n: 'Bênção', de: 'Kira' }];
  const l = M.nova(1000, { pv: 40, pm: 22, itens: antes });
  const agora = antes.concat([{ i: 'c:abalado', n: 'Abalado' }, { i: 'e:nova', n: 'Oração', de: 'Kira', v: '+2 em testes' }, { i: 'm:eaf1', n: 'Armadura Arcana', k: 'magia', meu: true, em: ['você'] }]);
  M.anotar(l, { n: 'Armadura Arcana', k: 'magia', pm: 1 });
  assert.equal(M.olhar(l, agora), true);
  assert.equal(M.olhar(l, agora), false, 'olhar de novo não muda nada');
  const b = M._puro.balanco(l, agora.filter(x => x.i !== 'c:abalado'), { pv: 40, pm: 21 });
  assert.deepEqual(json(b.usou), [{ n: 'Armadura Arcana', vale: true, det: 'em você · 1 PM' }]);
  assert.deepEqual(json(b.veio), [{ n: 'Abalado', vale: false, det: '' }, { n: 'Oração', vale: true, det: 'de Kira · +2 em testes' }]);
});

test('o efeito lançado antes de entrar, que a mesa só mostrou depois, não conta', () => {
  const { M } = modulo(), l = M.nova(10e6, { pv: 1, pm: 1, itens: [] });
  assert.equal(M.olhar(l, [{ i: 'e:antiga', n: 'Bênção', de: 'Kira', t: 10e6 - 600e3 }]), false);
  assert.equal(M.olhar(l, [{ i: 'e:nova', n: 'Oração', de: 'Kira', t: 10e6 + 5e3 }]), true);
  assert.deepEqual(json(l.veio.map(e => e.n)), ['Oração']);
});

test('a linha escrita à mão entra com o nome final, e a em branco não entra', () => {
  const { M } = modulo(), l = M.nova(1000, { pv: 1, pm: 1, itens: [] });
  assert.equal(M.olhar(l, [{ i: 'j:1', n: '' }]), false);
  M.olhar(l, [{ i: 'j:1', n: 'Esc', v: '+1 na Defesa' }]);
  M.olhar(l, [{ i: 'j:1', n: 'Escudo da fé', v: '+2 na Defesa' }]);
  assert.deepEqual(json(l.veio), [{ n: 'Escudo da fé', de: '', v: '+2 na Defesa', i: ['j:1'] }]);
});

test('o ↩ tira o uso; o uso sem PM conta pelo id dele', () => {
  const { M } = modulo(), l = M.nova(1000, { pv: 1, pm: 9, itens: [] });
  M.anotar(l, { n: 'Fúria', k: 'habilidade', pm: 2 });
  M.olhar(l, [{ i: 'u:10', n: 'Fúria', k: 'poder', meu: true }]);
  assert.equal(M.desanotar(l, { n: 'Fúria', pm: 2, i: 'u:10' }), true);
  assert.equal(l.usou.length, 0);
  M.olhar(l, [{ i: 'u:11', n: 'Ataque Poderoso', k: 'poder', meu: true }]);
  M.olhar(l, [{ i: 'u:12', n: 'Ataque Poderoso', k: 'poder', meu: true }]);
  assert.equal(M._puro.balanco(l, [{ i: 'u:12', n: 'Ataque Poderoso', acabou: true }]).usou[0].det, '2 vezes');
  assert.equal(M._puro.balanco(l, [{ i: 'u:12', n: 'Ataque Poderoso', acabou: true }]).usou[0].vale, false, 'o que já serviu não vale mais');
});

test('limpar aceita o que o Firebase devolve (listas vazias somem) e recusa o resto', () => {
  const { M } = modulo(), l = M.nova(1000, { pv: -3, pm: 4, itens: [{ i: 'c:caido', n: 'Caído' }] });
  M.anotar(l, { n: 'Fúria', pm: 2, k: 'habilidade' });
  const doBanco = json(l);
  delete doBanco.veio; delete doBanco.usou[0].em; delete doBanco.usou[0].i;
  assert.deepEqual(json(M.limpar(doBanco)), json(l), 'a volta do banco é igual à ida: nada de «esta ficha está diferente»');
  assert.equal(M.limpar(null), null);
  assert.equal(M.limpar({ usou: [] }), null);
});

// ═══ 2. O CONVITE ═════════════════════════════════════════════════
test('chama só a ficha deste aparelho, de pé, fora do modo, uma vez por combate', () => {
  const { M } = modulo(), q = M._puro.quemChamar;
  const fichas = { a: { nome: 'Lucas', ativo: false }, b: { nome: 'Kira', ativo: true }, c: { nome: 'Bhardo', ativo: false } };
  const base = { montagem: 5e6, jogador: true, vistos: {}, ficha: id => fichas[id] || null,
    linhas: [{ fichaId: 'a' }, { fichaId: 'b' }, { fichaId: 'c', morto: true }, { fichaId: 'doOutro' }, { criaturaId: 'orc' }] };
  assert.deepEqual(json(q(base)), [{ id: 'a', nome: 'Lucas' }]);
  assert.deepEqual(json(q({ ...base, vistos: { a: 5e6 + 900 } })), [], 'o carimbo estimado e o do servidor são o mesmo combate');
  assert.equal(q({ ...base, vistos: { a: 5e6 - 3600e3 } }).length, 1, 'outro combate chama de novo');
  assert.deepEqual(json(q({ ...base, jogador: false })), [], 'o mestre não recebe convite');
  assert.deepEqual(json(q({ ...base, montagem: 0 })), []);
});

function mesa(o) {
  const fichas = { a: { nome: 'Lucas', ativo: false } }, chamadas = [], pilha = { filhos: [], appendChild(c) { this.filhos.push(c); c.parentNode = this; }, removeChild(c) { this.filhos = this.filhos.filter(x => x !== c); c.parentNode = null; } };
  const st = { montagem: 0, linhas: [], mestre: !!(o && o.mestre) };
  const h = modulo({
    GA_Iniciativa: { montagem: () => st.montagem, combatentes: () => st.linhas },
    GA_Mesa: { estado: () => ({ souMembro: true, escreve: true, souMestre: st.mestre }), mesaId: () => 'teste' },
    GA_Disparos: { pilha: () => pilha }, GA_AvisoVez: { chegou: t => chamadas.push(['aviso', t]) },
    GA_Ficha: { modoCombate: id => fichas[id] || null, entrarEmCombate: id => { if (!fichas[id] || fichas[id].ativo) return false; fichas[id].ativo = true; chamadas.push(['entrou', id]); return true; },
      sairDoCombate: id => chamadas.push(['sair', id]), abrirNaTela: id => chamadas.push(['abrir', id]) },
  });
  const clicar = k => { const c = pilha.filhos[0]; c.onclick({ target: { closest: () => ({ dataset: { mo: k } }) } }); };
  return { ...h, st, fichas, chamadas, pilha, clicar };
}

test('o combate começou: o cartão pergunta, sem emoji; o «Agora não» não volta neste combate', () => {
  const m = mesa();
  m.M._conferir();
  assert.equal(m.pilha.filhos.length, 0, 'sem lista, nada');
  m.st.montagem = 5e6; m.st.linhas = [{ fichaId: 'a' }];
  m.M._conferir();
  const html = m.pilha.filhos[0].innerHTML;
  assert.match(html, /Entrar no modo combate com <strong>Lucas<\/strong>\?/);
  assert.match(html, /Entrar sozinho da próxima vez/);
  assert.doesNotMatch(html, /\p{Extended_Pictographic}/u, 'sem emoji');
  assert.deepEqual(m.chamadas, [['aviso', 'O combate começou']]);
  m.clicar('depois');
  m.M._conferir();
  assert.equal(m.pilha.filhos.length, 0);
  assert.equal(m.fichas.a.ativo, false);
});

test('entrar com «sozinho» marcado: o combate seguinte entra sem perguntar, e o fim lembra de sair', () => {
  const m = mesa();
  m.st.montagem = 5e6; m.st.linhas = [{ fichaId: 'a' }];
  m.M._conferir();
  m.pilha.filhos[0].marcou = true;
  m.clicar('entrar');
  assert.equal(m.fichas.a.ativo, true);
  assert.equal(m.M.sozinho(), true);
  assert.match(m.pilha.filhos[0].innerHTML, /<strong>Lucas<\/strong> está no modo combate/);
  //  acabou: a lista ficou vazia
  m.st.montagem = 0; m.st.linhas = [];
  m.M._conferir();
  assert.match(m.pilha.filhos[0].innerHTML, /O combate acabou/);
  assert.match(m.pilha.filhos[0].innerHTML, /Sair e ver o que foi usado/);
  assert.doesNotMatch(m.pilha.filhos[0].innerHTML, /\p{Extended_Pictographic}/u);
  m.clicar('sair');
  assert.deepEqual(m.chamadas.at(-1), ['sair', 'a']);
  //  outro combate, com a ficha já fora do modo
  m.fichas.a.ativo = false;
  m.st.montagem = 9e6; m.st.linhas = [{ fichaId: 'a' }];
  m.M._conferir();
  assert.equal(m.fichas.a.ativo, true, 'entrou sozinho');
  assert.match(m.pilha.filhos[0].innerHTML, /voltar a perguntar antes/);
});

test('no aparelho do mestre nada aparece; entrar pelo botão da ficha fecha o convite', () => {
  const m = mesa({ mestre: true });
  m.st.montagem = 5e6; m.st.linhas = [{ fichaId: 'a' }];
  m.M._conferir();
  assert.equal(m.pilha.filhos.length, 0);
  const j = mesa();
  j.st.montagem = 5e6; j.st.linhas = [{ fichaId: 'a' }];
  j.M._conferir();
  assert.equal(j.pilha.filhos.length, 1);
  j.fichas.a.ativo = true;
  j.M._conferir();
  assert.equal(j.pilha.filhos.length, 0);
});

// ═══ 3. NA FICHA DE VERDADE ═══════════════════════════════════════
function ficha() {
  const efeitos = {}, janelas = [], perguntas = [];
  const window = { GA_esc: esc, GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 },
    GA_FichaMesa: { publicar() {}, guardarNaConta() {}, estado: () => ({}), porEnviar: () => null },
    GA_Rolagens: { publicar: () => 'ok', emSegredo: () => false, rolarEPublicar: expr => ({ total: 7, detalhe: expr, dados: [] }) },
    GA_EfeitosArea: { ativos: () => efeitos, paraFicha: f => Object.keys(efeitos).filter(id => Object.values(efeitos[id].alvos).some(a => a.fichaId === f.id)).map(id => ({ id, nome: efeitos[id].nome, de: efeitos[id].de, rel: 'aliado', texto: efeitos[id].bonus, duracao: 'cena' })),
      encerrarCenaDe: de => Object.keys(efeitos).filter(id => efeitos[id].de === de).forEach(id => delete efeitos[id]) },
    GA_abrirModal: html => { const o = { html, marcas: {}, _fechar() { o.fechou = true; }, botao: null,
      querySelector: s => (s === '[data-mo-sair]' ? { addEventListener: (t, fn) => { o.sair = fn; } } : s in o.marcas ? { checked: o.marcas[s] } : null) }; janelas.push(o); return o; } };
  window.window = window;
  const el = () => ({ id: '', innerHTML: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {},
    setAttribute() {}, removeAttribute() {}, getAttribute: () => null, appendChild() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [] });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null, createElement: el, body: el(), querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, confirm: t => { perguntas.push(t); return true; } });
  for (const a of ['modo-combate.js', 'condicoes-data.js', 'ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'magias-efeitos-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { aoClicar, normalizar, vigiarLutas, blocoCombateBase, voltaAoQueEra, gravarTudo, aplicarDano, aplicarCura }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.GA_Ficha.criarEabrir({ id: 'x', nome: 'Lucas', classes: [{ classe: 'bardo', nivel: 8 }], atributos: { for: 1, des: 2, con: 2, int: 1, sab: 1, car: 4 },
    inventario: [{ id: 'i1', nome: 'Bálsamo restaurador', qtd: 2, espacos: 0.5, cada: true }], auto: { ver: 4 } });
  const t = window.__t, f = window.GA_Ficha.minhasFichas()[0];
  const btn = d => ({ dataset: d, classList: { contains: () => false }, closest: () => null, getAttribute: () => null, getBoundingClientRect: () => ({ top: 0 }) });
  const clicar = (acao, d) => t.aoClicar({ target: { closest: () => btn(Object.assign({ acao }, d)) } });
  return { t, f, w: window, clicar, efeitos, janelas, perguntas };
}

test('na ficha: PM, dano, cura, efeito, condição e item entram na lista, e a janela mostra', () => {
  const h = ficha(), { f, t } = h;
  f.condicoes = ['caido'];
  h.clicar('combate-entrar');
  assert.equal(f.combate.ativo, true);
  const pm0 = f.luta.pm;
  t.aplicarDano(f, 'pm', 1, 'Armadura Arcana', 'magia');
  h.efeitos.eaf1 = { nome: 'Armadura Arcana', de: 'Lucas', bonus: '+5 na Defesa', duracao: 'cena', alvos: { f_x: { rel: 'aliado', nome: 'Lucas', fichaId: 'x' } } };
  h.efeitos.eaf2 = { nome: 'Oração', de: 'Kira', bonus: '+2 em testes', duracao: 'cena', alvos: { f_x: { rel: 'aliado', nome: 'Lucas', fichaId: 'x' } } };
  h.w.GA_Ficha.aplicarDeFora('x', { dano: 9, tipoDano: 'fogo', condicao: 'Abalado', porQue: 'Sopro' });
  h.w.GA_Ficha.aplicarDeFora('x', { cura: 4 });
  h.clicar('inv-menos', { i: '0' });
  t.gravarTudo();
  h.clicar('combate-sair');
  const html = h.janelas.at(-1).html;
  assert.match(html, /Armadura Arcana<\/span> <span class="mo-det">em você · 1 PM<\/span> <span class="mo-vale">ainda vale/);
  assert.match(html, /Oração<\/span> <span class="mo-det">de Kira/);
  assert.match(html, /Abalado<\/span> <span class="mo-det">de Sopro<\/span>/, 'a condição diz de onde veio');
  assert.doesNotMatch(html, /Caído/, 'a que já estava não conta');
  assert.match(html, /Itens gastos[\s\S]*Bálsamo restaurador/);
  assert.match(html, /sofreu 9 de dano e recuperou 4/);
  assert.match(html, new RegExp('PM: entrou com ' + pm0 + ', está com ' + (pm0 - 1) + ' \\(gastou 1\\)'));
  assert.doesNotMatch(html.replace(/✕/g, ''), /\p{Extended_Pictographic}/u, 'sem emoji');
  assert.equal(h.perguntas.length, 0, 'a janela tomou o lugar da pergunta do navegador');
  assert.equal(f.combate.ativo, true, 'só sai com o botão');
});

test('sair devolve os números e diz antes quais; «ficar com os de agora» não devolve; a lista fica guardada', () => {
  const h = ficha(), { f } = h;
  h.clicar('combate-entrar');
  f.atributos.for = 4; f.pericias.luta.outros = 2;
  h.clicar('combate-sair');
  assert.match(h.janelas.at(-1).html, /Força 4 → 1 · Luta \+2 → \+0/);
  h.janelas.at(-1).sair();
  assert.equal(f.atributos.for, 1); assert.equal(f.pericias.luta.outros, 0);
  assert.equal(f.combate.ativo, false);
  assert.ok(f.luta.ate, 'a lista da luta fica na ficha');
  assert.match(h.t.blocoCombateBase(f), /combate-lista/);
  h.clicar('combate-lista');
  assert.match(h.janelas.at(-1).html, /O último combate/);
  assert.doesNotMatch(h.janelas.at(-1).html, /data-mo-sair/);
  h.clicar('combate-entrar');
  f.atributos.for = 3;
  h.clicar('combate-sair');
  h.janelas.at(-1).marcas['[data-mo-ficar]'] = true;
  h.janelas.at(-1).sair();
  assert.equal(f.atributos.for, 3, 'quem subiu de nível com o modo ligado não perde a mudança');
});

test('«a cena também acabou» tira os efeitos de cena pelo nome', () => {
  const h = ficha(), { f } = h;
  h.clicar('combate-entrar');
  f.efeitosEmJogo.push({ id: 'e1', fonte: 'Heroísmo', valor: 4, alcance: 'ataquedano', pericia: '', duracao: 'cena', somar: true, ativo: true });
  f.efeitosEmJogo.push({ id: 'e2', fonte: 'Poção', valor: 2, alcance: 'pericias', pericia: '', duracao: 'dia', somar: true, ativo: true });
  h.clicar('combate-sair');
  assert.match(h.janelas.at(-1).html, /A cena também acabou: tirar Heroísmo</);
  h.janelas.at(-1).marcas['[data-mo-cena]'] = true;
  h.janelas.at(-1).sair();
  assert.deepEqual(json(f.efeitosEmJogo.map(x => x.fonte)), ['Poção']);
});

test('a condição que já estava, saiu e voltou conta; o 🔆 que o jogador tirou da conta não vale mais', () => {
  const h = ficha(), { f, t } = h;
  f.condicoes = ['caido'];
  h.clicar('combate-entrar');
  f.condicoes = []; t.gravarTudo();
  f.condicoes = ['caido']; t.gravarTudo();
  assert.deepEqual(json(f.luta.veio.map(e => e.n)), ['Caído']);
  h.efeitos.eaf2 = { nome: 'Oração', de: 'Kira', bonus: '+2 em testes', duracao: 'cena', alvos: { f_x: { rel: 'aliado', nome: 'Lucas', fichaId: 'x' } } };
  f.areaNao = ['ea_eaf2_0'];
  h.clicar('combate-sair');
  assert.match(h.janelas.at(-1).html, /Oração<\/span> <span class="mo-det">de Kira · \+2 em testes<\/span><\/li>/);
});

test('o ↩ do mini-log tira da lista, e a ficha sem luta não ganha campo nenhum', () => {
  const h = ficha(), { f, t } = h;
  assert.equal('luta' in f, false);
  t.aplicarDano(f, 'pm', 2, 'Antes da luta', 'magia');
  assert.equal('luta' in f, false, 'fora do modo combate nada se anota');
  h.clicar('combate-entrar');
  t.aplicarDano(f, 'pm', 2, 'Inspiração', 'habilidade');
  assert.equal(f.luta.usou.length, 1);
  h.clicar('pm-desfaz', { i: '0' });
  assert.equal(f.luta.usou.length, 0);
  assert.deepEqual(json(t.normalizar(json(f)).luta), json(f.luta), 'o normalizar não muda a lista');
});
