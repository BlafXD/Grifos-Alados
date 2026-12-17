// 🩹 O PODER QUE PÕE CONDIÇÃO EM VOCÊ (16/12/2026, ideia 56). Pedido dele:
// "eu quero tudo automático e fácil só de aplicar". Dos poderes que dizem que
// você fica com uma condição, 4 dependem só de usar: o Rolamento Defensivo
// (caído: Tormenta20 p. 74), a Explosão Óssea (fraco, que cresce a cada uso:
// Heróis de Arton p. 87) e os dois do Mago da Ordem do Vazio (fatigado do 2º
// uso na cena em diante: Heróis de Arton p. 177). O 🔥 põe a condição e o ↩ do
// mini-log tira; o Exercitar os Músculos Arcanos, que não custa PM, ganha o
// 💪 Usar, que guarda −1 PM para a próxima magia da cena. E a mordida da
// Transformação em Dragão: quem já tem uma ganha +2 passos nela, e não outra
// linha (Ameaças de Arton p. 405).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const ler = a => fs.readFileSync(path.join(raiz, 'js', a), 'utf8');
const json = v => JSON.parse(JSON.stringify(v));
const semAcento = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const PODERES = {
  rolamento: { pid: 'ladino--rolamento-defensivo', nome: 'Rolamento Defensivo', pm: 2 },
  ossea: { pid: 'explosao-ossea', nome: 'Explosão Óssea', pm: 2 },
  obscuro: { pid: 'dist-vazio-conhecimento-obscuro', nome: 'Conhecimento Obscuro', pm: 2 },
  musculos: { pid: 'dist-vazio-exercitar-os-musculos-arcanos', nome: 'Exercitar os Músculos Arcanos', pm: 0 },
};

function ficha(o) {
  o = o || {};
  const window = { GA_esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: { rolar: () => 1 },
    GA_FichaMesa: { publicar() {}, guardarNaConta() {}, estado: () => ({}), porEnviar: () => null },
    GA_Rolagens: { publicar: () => 'ok', emSegredo: () => false, rolarEPublicar: expr => ({ total: 7, detalhe: expr, dados: [] }) } };
  window.window = window;
  const el = () => ({ id: '', innerHTML: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, dataset: {},
    setAttribute() {}, removeAttribute() {}, getAttribute: () => null, appendChild() {}, insertAdjacentHTML() {}, querySelector: () => null, querySelectorAll: () => [] });
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null, createElement: el, body: el(), querySelector: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, confirm: () => true });
  for (const a of ['condicoes-data.js', 'ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'magias-efeitos-data.js', 'ficha-tormenta.js', 'ficha.js']) {
    let s = ler(a);
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { condQueCresce, correnteDe, limpaEmVoce, pmDaMagia, normalizar, aoClicar, faixaEmVoce, seloEmVoce, linhasEmVoce, fimDaCena, ' +
      'sincronizarDeArea, passosAutoAtq, danoDoAtaque, fontesPassosAuto, blocoReducaoDaMagia }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  window.GA_Ficha.criarEabrir({ id: 'x', nome: 'Vasco', classes: [{ classe: 'arcanista', nivel: 10 }],
    atributos: { for: 1, des: 1, con: 1, int: 4, sab: 2, car: 1 }, auto: { ver: 4 },
    poderes: Object.keys(PODERES).map(k => ({ id: k, pid: PODERES[k].pid, nome: PODERES[k].nome, grupo: 'classe', texto: [] })),
    magias: [{ id: 'm1', nome: 'Bola de Fogo', pm: 6, circulo: 2, escola: 'Evocação', tipo: 'Arcana' },
      { id: 'm3', nome: 'Seta Infalível', pm: 1, circulo: 1, escola: 'Evocação', tipo: 'Arcana' }],
    ataques: o.ataques || [] });
  const t = window.__t, f = window.GA_Ficha.minhasFichas()[0];
  f.pm.outros = 40;
  const btn = d => ({ dataset: d, classList: { contains: () => false }, closest: () => null, getAttribute: () => null });
  const clicar = (acao, d) => t.aoClicar({ target: { closest: () => btn(Object.assign({ acao }, d)) } });
  const fogo = k => clicar('gastar-pm', { pmchave: 'poder:' + k, pmlivro: String(PODERES[k].pm), pmnome: PODERES[k].nome, pmtipo: 'poder' });
  const st = k => f.auto.f['poder:' + k] || {};
  const pm = id => t.pmDaMagia(f, f.magias.find(m => m.id === id)).total;
  return { t, f, w: window, clicar, fogo, st, pm, conds: () => json(f.condicoes) };
}

// ═══ 1. AS CONTAS PURAS ═══════════════════════════════════════════
test('🩹 a mesma condição de novo vira a seguinte, e ter a maior conta como ter a menor (Tormenta20 p. 394–395)', () => {
  const { t, w } = ficha();
  const c = (conds, nome, cresce) => json(t.condQueCresce(conds, nome, cresce));
  assert.deepEqual(c([], 'Fraco', 1), { p: 'fraco', t: '', ja: '' });
  assert.deepEqual(c(['fraco'], 'Fraco', 1), { p: 'debilitado', t: 'fraco', ja: '' }, 'a seguinte toma o lugar');
  assert.deepEqual(c(['debilitado'], 'Fraco', 1), { p: 'inconsciente', t: '', ja: '' }, 'a inconsciente entra junto');
  assert.deepEqual(c(['debilitado', 'inconsciente'], 'Fraco', 1), { p: '', t: '', ja: 'inconsciente' }, 'no fim da corrente, nada');
  assert.deepEqual(c(['caido', 'fatigado'], 'Fatigado', 1), { p: 'exausto', t: 'fatigado', ja: '' });
  assert.deepEqual(c(['exausto'], 'Fatigado', 1), { p: 'inconsciente', t: '', ja: '' });
  assert.deepEqual(c(['caido'], 'Caído', 0), { p: '', t: '', ja: 'caido' }, 'a que não cresce: já tem, nada muda');
  assert.deepEqual(c(['fraco'], 'Caído', 0), { p: 'caido', t: '', ja: '' });
  assert.deepEqual(c(['fraco'], 'Fraco', 0), { p: '', t: '', ja: 'fraco' }, 'sem «cresce», a mesma não vira outra');
  //  a corrente é a do texto das condições: «se ficar X novamente, em vez disso fica Y»
  const L = w.GA_CONDICOES.LISTA, chave = n => semAcento(n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const doLivro = {};
  L.forEach(x => { const m = /novamente, em vez disso fica ([a-zà-ú]+)/i.exec(x.texto); if (m) doLivro[chave(x.nome)] = chave(m[1]); });
  const daFicha = {};
  L.forEach(x => { const l = t.correnteDe(x.nome); if (l.length > 1) daFicha[l[0]] = l[1]; });
  assert.deepEqual(daFicha, doLivro);
  assert.deepEqual(Object.keys(doLivro).sort(), ['abalado', 'debilitado', 'exausto', 'fatigado', 'fraco', 'frustrado']);
});

test('🩹 o registro do uso só guarda o que serve: a chave do poder e chaves de condição', () => {
  const { t } = ficha();
  assert.deepEqual(json(t.limpaEmVoce({ k: 'poder:x', p: 'fraco', t: 'debilitado', c: 1, r: 1, lixo: 3 })), { k: 'poder:x', p: 'fraco', t: 'debilitado', c: 1, r: 1 });
  assert.equal(t.limpaEmVoce({ k: 'poder:x' }), null, 'só a chave: nada a desfazer');
  assert.equal(t.limpaEmVoce({ k: 'poder:x', ja: 'caido' }), null, 'o «já estava» é só do recado');
  assert.equal(t.limpaEmVoce({ k: 'magia:x', p: 'fraco' }), null);
  assert.deepEqual(json(t.limpaEmVoce({ k: 'poder:x', p: '<b>', t: 'Fraco', c: 2 })), null, 'condição em maiúscula, HTML e contagem que não é 1 não passam');
  assert.equal(t.limpaEmVoce('fraco'), null);
});

// ═══ 2. A TABELA BATE COM O LIVRO ══════════════════════════════════
test('🩹 os 4 poderes da tabela: existem, na página conferida, e o texto diz a condição', () => {
  const { w } = ficha();
  const T = w.GA_PODERES_EM_VOCE, todos = [];
  for (const a of ['poderes-data.js', 'poderes-classe-data.js', 'poderes-raca-origem-data.js']) {
    const ww = {}; vm.runInNewContext(ler(a), { window: ww });
    Object.values(ww).forEach(v => { if (Array.isArray(v)) todos.push(...v); });
  }
  const pagina = { 'ladino--rolamento-defensivo': 't20 74', 'explosao-ossea': 'herois 87', 'dist-vazio-conhecimento-obscuro': 'herois 177', 'dist-vazio-exercitar-os-musculos-arcanos': 'herois 177' };
  assert.deepEqual(Object.keys(T).sort(), Object.keys(pagina).sort());
  const nomes = w.GA_CONDICOES.LISTA.map(c => c.nome);
  for (const pid of Object.keys(T)) {
    const p = todos.find(x => x && x.id === pid);
    assert.ok(p, pid);
    assert.equal(p.livro + ' ' + p.pagina, pagina[pid], pid);
    const texto = semAcento((p.texto || []).join(' '));
    assert.ok(nomes.includes(T[pid].cond), pid + ': ' + T[pid].cond);
    assert.match(texto, new RegExp('(fica|deixa) ' + semAcento(T[pid].cond)), pid + ' diz que você fica ' + T[pid].cond);
    if (T[pid].desde) assert.match(texto, /novamente na mesma cena/, pid);
    if (T[pid].cresce) assert.match(texto, /cumulativa/, pid);
    if (T[pid].menosPm) assert.match(texto, /diminui em –1 pm/, pid);
  }
});

// ═══ 3. O 🔥 PÕE, O ↩ TIRA ═════════════════════════════════════════
test('🩹 Explosão Óssea: fraco, debilitado, inconsciente; o ↩ do mini-log volta um passo de cada vez', () => {
  const h = ficha();
  h.fogo('ossea');
  assert.deepEqual(h.conds(), ['fraco']);
  assert.deepEqual(json(h.f.pmLog[0]), Object.assign({}, h.f.pmLog[0], { quanto: 2, de: 'Explosão Óssea', ev: { k: 'poder:ossea', p: 'fraco' } }));
  h.fogo('ossea');
  assert.deepEqual(h.conds(), ['debilitado'], 'o segundo uso: debilitado no lugar do fraco');
  h.fogo('ossea');
  assert.deepEqual(h.conds(), ['debilitado', 'inconsciente']);
  h.fogo('ossea');
  assert.deepEqual(h.conds(), ['debilitado', 'inconsciente'], 'já inconsciente: nada mais');
  assert.equal(h.f.pmLog[0].ev, undefined, 'a linha que não mudou nada não tem o que desfazer');
  const pm = h.f.pm.outros;
  h.clicar('pm-desfaz', { i: '1' });
  assert.deepEqual(h.conds(), ['debilitado'], 'o ↩ do terceiro tira o inconsciente');
  h.clicar('pm-desfaz', { i: '1' });
  assert.deepEqual(h.conds(), ['fraco'], 'o do segundo devolve o fraco');
  h.clicar('pm-desfaz', { i: '1' });
  assert.deepEqual(h.conds(), []);
  assert.equal(h.f.pmLog.length, 1, 'sobrou a linha do quarto uso');
  assert.equal(h.f.pm.outros, pm, 'o ↩ devolve os PM pela cura');
});

test('🩹 Rolamento Defensivo: caído; quem já está caído só gasta o PM', () => {
  const h = ficha();
  h.fogo('rolamento');
  assert.deepEqual(h.conds(), ['caido']);
  h.fogo('rolamento');
  assert.deepEqual(h.conds(), ['caido']);
  assert.equal(h.f.pmLog[0].ev, undefined);
  h.clicar('pm-desfaz', { i: '1' });
  assert.deepEqual(h.conds(), [], 'o ↩ do primeiro tira o caído');
});

test('🩹 Conhecimento Obscuro: o 1º uso na cena não cansa; os seguintes, fatigado e exausto; o 🧹 zera a conta e deixa a condição', () => {
  const h = ficha();
  h.fogo('obscuro');
  assert.deepEqual(h.conds(), []);
  assert.equal(h.st('obscuro').c, 1);
  assert.deepEqual(json(h.f.pmLog[0].ev), { k: 'poder:obscuro', c: 1 });
  h.fogo('obscuro');
  assert.deepEqual(h.conds(), ['fatigado']);
  h.fogo('obscuro');
  assert.deepEqual(h.conds(), ['exausto']);
  assert.equal(h.st('obscuro').c, 3);
  h.clicar('pm-desfaz', { i: '0' });
  assert.deepEqual(h.conds(), ['fatigado'], 'o ↩ tira o exausto e devolve o fatigado');
  assert.equal(h.st('obscuro').c, 2, 'e a conta desce');
  //  o cartão e o «afetando agora» contam a cena
  assert.match(h.t.faixaEmVoce(h.f, h.f.poderes.find(p => p.id === 'obscuro')),
    /Do 2º uso na cena em diante, o 🔥 põe <strong>fatigado<\/strong> em você \(de novo: exausto, depois inconsciente\)\. Usado 2× nesta cena\./);
  assert.match(h.t.linhasEmVoce(h.f).join(''), /Conhecimento Obscuro<\/strong> usado 2× nesta cena <em>o próximo uso deixa você exausto<\/em>/);
  h.clicar('limpar-cena', {});
  assert.equal(h.st('obscuro').c, undefined, 'a cena acabou: a conta também');
  assert.deepEqual(h.conds(), ['fatigado'], 'a condição fica (o ✕ das condições tira)');
  h.fogo('obscuro');
  assert.deepEqual(h.conds(), ['fatigado'], 'cena nova: o 1º uso não cansa de novo');
});

// ═══ 4. O 💪 USAR: −1 PM NA PRÓXIMA MAGIA ═══════════════════════════
test('🩹 Exercitar os Músculos Arcanos: o 💪 guarda −1 PM, a magia paga gasta, o ↩ dela devolve; o 2º uso cansa', () => {
  const h = ficha(), k = 'poder:musculos', pod = h.f.poderes.find(p => p.id === 'musculos');
  assert.match(h.t.seloEmVoce(h.f, pod), /data-acao="em-voce-usar"[^>]*aria-pressed="false"[\s\S]*💪 Usar/);
  assert.equal(h.pm('m1'), 6);
  h.clicar('em-voce-usar', { k });
  assert.equal(h.st('musculos').r, 1);
  assert.deepEqual(h.conds(), [], 'o 1º uso não cansa');
  assert.equal(h.pm('m1'), 5, '6 − 1 do Exercitar');
  assert.equal(h.pm('m3'), 1, 'a magia ainda custa 1 PM (Tormenta20 p. 226)');
  assert.match(h.t.blocoReducaoDaMagia(h.f, h.f.magias[0], 0), /💪 Exercitar os Músculos Arcanos −1 <em>\(acumula\)<\/em>/);
  assert.match(h.t.seloEmVoce(h.f, pod), /data-acao="em-voce-tira"[^>]*aria-pressed="true"[\s\S]*💪 ✓ −1 PM/);
  h.clicar('em-voce-usar', { k });
  assert.equal(h.st('musculos').c, 1, 'dois usos antes da magia não somam: o efeito é da mesma habilidade (p. 226)');
  h.clicar('gastar-magia', { i: '0' });
  assert.equal(h.f.pmLog[0].quanto, 5);
  assert.deepEqual(json(h.f.pmLog[0].ev), { k, r: 1 });
  assert.equal(h.st('musculos').r, undefined, 'a magia gastou o desconto');
  assert.equal(h.pm('m1'), 6);
  h.clicar('em-voce-usar', { k });
  assert.deepEqual(h.conds(), ['fatigado'], 'o 2º uso na cena cansa');
  assert.equal(h.st('musculos').c, 2);
  h.clicar('em-voce-tira', { k });
  assert.deepEqual(h.conds(), [], 'o ✓ desfaz: o fatigado sai');
  assert.equal(h.st('musculos').c, 1);
  assert.equal(h.st('musculos').r, undefined);
  h.clicar('pm-desfaz', { i: '0' });
  assert.equal(h.st('musculos').r, 1, 'o ↩ da magia devolve o −1 PM para a próxima');
  assert.equal(h.pm('m1'), 5);
  //  a magia que cai do Owlbear: o custo já vinha com o desconto
  h.w.GA_Ficha.aplicarDeFora(h.f.id, { gastaPm: 5, magia: 'Bola de Fogo', porQue: 'Bola de Fogo' });
  assert.equal(h.st('musculos').r, undefined);
  h.clicar('em-voce-usar', { k });
  h.t.fimDaCena(h.f);
  assert.deepEqual(json(h.st('musculos')), { l: '', e: {}, u: [] }, 'o 🧹: a conta, o −1 PM e o último uso saem');
});

// ═══ 5. O QUE SE GUARDA ════════════════════════════════════════════
test('🩹 o normalizador guarda a conta, o desconto, o último uso e o registro da linha do mini-log', () => {
  const h = ficha();
  const f = json(h.f);
  f.auto.f['poder:obscuro'] = { l: '', e: {}, c: 3, r: 1, v: { k: 'poder:obscuro', p: 'exausto', t: 'fatigado', c: 1 } };
  f.auto.f['poder:ossea'] = { l: '', e: {}, c: -2, r: 'sim', v: { k: 'poder:ossea', p: 'X' } };
  f.pmLog = [{ quando: 1, quanto: 2, de: 'Explosão Óssea', tipo: 'poder', restou: 9, ev: { k: 'poder:ossea', p: 'fraco', lixo: 1 } },
    { quando: 2, quanto: 2, de: 'x', tipo: 'poder', restou: 7, ev: { k: 'poder:ossea' } }];
  const n = h.t.normalizar(f);
  assert.deepEqual(json(n.auto.f['poder:obscuro']), { l: '', e: {}, c: 3, r: 1, v: { k: 'poder:obscuro', p: 'exausto', t: 'fatigado', c: 1 } });
  assert.deepEqual(json(n.auto.f['poder:ossea']), { l: '', e: {} }, 'o que não serve sai');
  assert.deepEqual(json(n.pmLog.map(x => x.ev || null)), [{ k: 'poder:ossea', p: 'fraco' }, null]);
});

// ═══ 6. A MORDIDA DO DRAGÃO EM QUEM JÁ TEM UMA ═════════════════════
function naArea(h, nome, texto) {
  const a = { existe: true };
  h.w.GA_EfeitosArea = { lidoDe: () => '@local', ativos: () => (a.existe ? { eaf1: { nome } } : {}),
    paraFicha: () => (a.existe ? [{ id: 'eaf1', nome, rel: 'aliado', texto, magia: true }] : []), lerMods: s => h.w.GA_FichaData.lerEfeito(s) };
  return a;
}
test('🐉 quem já tem mordida: a Transformação em Dragão sobe o dano dela dois passos, sem linha nova (Ameaças de Arton p. 405)', () => {
  const h = ficha({ ataques: [{ id: 'mo', nome: 'Mordida', pericia: 'luta', dano: '1d6+1', tipo: 'perfuração' }, { id: 'ca', nome: 'Cajado', pericia: 'luta', dano: '1d6' }] });
  const texto = h.w.GA_FichaData.efeitoDaMagia(h.w.GA_MAGIAS_EFEITO['transformacao-em-dragao'], { apr: [3], esc: 'fogo' }).a;
  assert.match(texto, /arma natural de mordida \(1d6, crítico ×2, corte; se já tiver, \+2 passos\)$/);
  const area = naArea(h, 'Transformação em Dragão', texto);
  assert.equal(h.t.sincronizarDeArea(), true);
  const mo = h.f.ataques.find(a => a.id === 'mo');
  assert.deepEqual(json(h.f.ataques.map(a => a.nome)), ['Mordida', 'Cajado'], 'nenhuma mordida a mais');
  assert.deepEqual(json(mo.eap), { i: 'eaf1', n: 'Transformação em Dragão', v: 2, s: '@local' }, 's: a mesa de onde veio');
  assert.equal(h.t.passosAutoAtq(h.f, mo), 2);
  assert.equal(h.t.danoDoAtaque(mo, 2).dado, '1d10', '1d6 → 1d8 → 1d10 (Tabela 3-2)');
  assert.equal(h.t.fontesPassosAuto(h.f, mo), '🔆 Transformação em Dragão +2');
  assert.equal(h.t.passosAutoAtq(h.f, h.f.ataques.find(a => a.id === 'ca')), 0, 'o cajado não');
  assert.equal(h.t.sincronizarDeArea(), false, 'já está: nada muda');
  assert.deepEqual(json(h.t.normalizar(json(h.f)).ataques.find(a => a.id === 'mo').eap), { i: 'eaf1', n: 'Transformação em Dragão', v: 2, s: '@local' });
  area.existe = false;
  assert.equal(h.t.sincronizarDeArea(), true);
  assert.equal(mo.eap, undefined, 'a magia acabou: o dano volta');
  assert.equal(h.t.passosAutoAtq(h.f, mo), 0);
});

test('🐉 o Toque de Megalokk não tem a regra: quem já tem mordida ganha a outra linha; sem mordida, a do dragão entra como antes', () => {
  const h = ficha({ ataques: [{ id: 'mo', nome: 'Mordida', pericia: 'luta', dano: '1d6' }] });
  naArea(h, 'Toque de Megalokk', h.w.GA_FichaData.efeitoDaMagia(h.w.GA_MAGIAS_EFEITO['toque-de-megalokk'], { esc: 'mordida' }).a);
  h.t.sincronizarDeArea();
  assert.deepEqual(json(h.f.ataques.map(a => [a.nome, !!a.ea, !!a.eap])), [['Mordida', false, false], ['Mordida (Toque de Megalokk)', true, false]]);
  const g = ficha({ ataques: [{ id: 'ga', nome: 'Garra', pericia: 'luta', dano: '1d4' }] });
  naArea(g, 'Transformação em Dragão', g.w.GA_FichaData.efeitoDaMagia(g.w.GA_MAGIAS_EFEITO['transformacao-em-dragao'], { apr: [3], esc: 'fogo' }).a);
  g.t.sincronizarDeArea();
  assert.deepEqual(json(g.f.ataques.map(a => [a.nome, !!a.ea, !!a.eap])), [['Garra', false, false], ['Mordida (Transformação em Dragão)', true, false]], 'a garra não é mordida');
});
