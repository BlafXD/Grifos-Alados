// ⚒ As melhorias, os materiais e os encantos que somam sozinhos (ideia 32,
// 10/12/2026): js/ficha.js + js/itens-auto-data.js. Confere a CONTA, em
// funções puras da ficha: o ataque e o dano feitos com o item, a Defesa e a
// penalidade da peça em uso, a regra de não acumular (Tormenta20 p. 226 e
// 334), o dado extra que não dobra no crítico e a ficha de antes.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const INTERNAS = 'defesa, valorPericia, valorAtaque, penalidadeArmadura, danoComExtras, danoCriticoExpr, partesDoDano, ' +
  'margemAtq, multAtq, fontesAuto, autoLigado, gravaAuto, avisoAuto, faixaItemAuto, autoAntesDeGanhar, partesBreakdown, ' +
  'cdMagias, limiteDaMagia, extrasAtivos, rdTotal, fontesNovasAuto, normalizar';
function ambiente() {
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const window = { GA_esc: esc, GA_semAcento: semAcento, addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  window.window = window;
  for (const a of ['ficha-data.js', 'habilidades-classe-data.js', 'poderes-auto-data.js', 'itens-auto-data.js', 'materiais-data.js',
                   'ficha-tormenta.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { ' + INTERNAS + ' }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, window };
}
//  `ver`: 2 é a ficha de agora (poderes e itens), 1 a que só sabia dos
//  poderes, 0 a de antes de 10/12/2026.
function ficha(extra, ver) {
  const h = ambiente();
  const base = { id: 'f1', nome: 'Teste', classes: [{ classe: 'guerreiro', nivel: 5 }], atributos: { for: 2, des: 3, con: 2 } };
  if (ver) base.auto = { ver: ver };
  h.api.criarEabrir(Object.assign(base, extra || {}));
  return { ...h, f: h.api.minhasFichas()[0] };
}
//  um item da mochila com o grupo do ⚒ escolhido (sem o catálogo da Loja)
const item = (id, nome, grupo, ob) => ({ id, nome, qtd: 1, espacos: 1, obj: Object.assign({ grupo }, ob) });
const ESPADA = { id: 'a1', nome: 'Espada longa', pericia: 'luta', dano: '1d8', critico: '19', tipo: 'corte' };
const ARCO = { id: 'a2', nome: 'Arco curto', pericia: 'pontaria', dano: '1d6', critico: 'x3', tipo: 'perfuração' };
const COTA = (mais) => ({ armadura: Object.assign({ nome: 'Cota de malha', defesa: 6, penalidade: 2, ativo: true, pesada: true }, mais || {}) });
const liga = (t, f, chaveParte) => {               // liga todos os efeitos da fonte cuja chave contém o pedaço
  const fo = t.fontesAuto(f).find(x => x.chave.indexOf(chaveParte) >= 0);
  const st = t.gravaAuto(f, fo);
  st.l = st.l.replace(/0/g, '1');
  return fo;
};

test('arma certeira e cruel: +1 no ataque e +1 no dano, só no ataque feito com ela', () => {
  const sem = ficha({ ataques: [ESPADA, ARCO] }, 2);
  const com = ficha({ ataques: [ESPADA, ARCO], inventario: [item('i1', 'Espada longa', 'arma', { melh: ['Certeira', 'Cruel'] })] }, 2);
  const [esp, arco] = com.f.ataques;
  assert.equal(com.t.valorAtaque(com.f, esp), sem.t.valorAtaque(sem.f, sem.f.ataques[0]) + 1);
  assert.equal(com.t.danoComExtras(esp, com.f).expr, '1d8+1');
  assert.equal(com.t.danoCriticoExpr(esp, 2, com.f), '2d8+1', 'o +1 do Cruel entra uma vez no crítico');
  assert.equal(com.t.valorAtaque(com.f, arco), sem.t.valorAtaque(sem.f, sem.f.ataques[1]), 'o arco não é a espada');
  assert.equal(com.t.danoComExtras(arco, com.f).expr, '1d6');
  const L = com.t.partesBreakdown(com.f, 'ataque', 0).linhas.map(x => x.rot).join(' | ');
  assert.match(L, /⚒ Certeira/, 'o ⓘ mostra de onde veio');
});

test('Flamejante: +1d6 de fogo como dano extra, que NÃO dobra no crítico (p. 231)', () => {
  const { t, f } = ficha({ ataques: [ESPADA], inventario: [item('i1', 'Espada longa', 'arma', { enc: ['Flamejante'], mag: 'menor' })] }, 2);
  const esp = f.ataques[0];
  assert.equal(t.danoComExtras(esp, f).expr, '1d8+1d6');
  assert.equal(t.danoCriticoExpr(esp, 2, f), '2d8+1d6');
  const ex = t.extrasAtivos(esp, f);
  assert.equal(ex.length, 1);
  assert.equal(ex[0].tipo, 'fogo');
  assert.equal(ex[0].fonte, 'Flamejante');
  const pd = t.partesDoDano(f, esp, 0);
  assert.deepEqual([...pd.partes.map(p => p.td)], ['corte', 'fogo'], 'com alvo, o fogo vai como parte própria');
});

test('no mesmo item: melhoria soma com encanto; entre encantos vale o maior (p. 334)', () => {
  const um = (ob) => ficha({ ataques: [ESPADA], inventario: [item('i1', 'Espada longa', 'arma', ob)] }, 2);
  const base = ficha({ ataques: [ESPADA] }, 2);
  const v0 = base.t.valorAtaque(base.f, base.f.ataques[0]);
  let h = um({ melh: ['Certeira'], enc: ['Formidável'], mag: 'menor' });
  assert.equal(h.t.valorAtaque(h.f, h.f.ataques[0]), v0 + 3, 'Certeira +1 e Formidável +2');
  assert.equal(h.t.danoComExtras(h.f.ataques[0], h.f).expr, '1d8+2');
  h = um({ enc: ['Formidável', 'Magnífica'], mag: 'maior' });
  assert.equal(h.t.valorAtaque(h.f, h.f.ataques[0]), v0 + 4, 'Formidável e Magnífica: vale o +4');
  assert.equal(h.t.danoComExtras(h.f.ataques[0], h.f).expr, '1d8+4');
  assert.match(h.t.faixaItemAuto(h.f, h.f.inventario[0]), /Não acumula com Magnífica/, 'a faixa diz por que o Formidável não conta');
  h = um({ melh: ['Certeira', 'Pungente'] });
  assert.equal(h.t.valorAtaque(h.f, h.f.ataques[0]), v0 + 3, 'Pungente pede Certeira; as melhorias somam');
});

test('margem e multiplicador: Ameaçadora dobra antes do Precisa; Maciça sobe o ×', () => {
  const { t, f } = ficha({ ataques: [ESPADA], inventario: [item('i1', 'Espada longa', 'arma', { melh: ['Precisa', 'Maciça'], enc: ['Ameaçadora'], mag: 'menor' })] }, 2);
  const esp = f.ataques[0];
  assert.equal(t.margemAtq(f, esp), 16, '19 dobra para 17 e o Precisa leva a 16');
  assert.equal(t.multAtq(f, esp), 3, '×2 + 1');
  assert.equal(t.danoCriticoExpr(esp, t.multAtq(f, esp), f), '3d8');
});

test('adamante na arma anda um passo; Pena de kraken, dois só no crítico; Dilacerante +10 no crítico', () => {
  let h = ficha({ ataques: [ESPADA], inventario: [item('i1', 'Espada longa', 'arma', { melh: ['Material especial'], mat: 'Adamante' })] }, 2);
  assert.equal(h.t.danoComExtras(h.f.ataques[0], h.f).expr, '1d10');
  h = ficha({ ataques: [ESPADA], inventario: [item('i1', 'Espada longa', 'arma', { melh: ['Material especial'], mat: 'Pena de kraken', enc: ['Dilacerante'], mag: 'menor' })] }, 2);
  assert.equal(h.t.danoComExtras(h.f.ataques[0], h.f).expr, '1d8', 'fora do crítico, nada');
  assert.equal(h.t.danoCriticoExpr(h.f.ataques[0], 2, h.f), '2d12+10', '1d8 sobe dois passos (1d12, Tabela 3-2) e multiplica; o +10 entra uma vez');
});

test('armadura reforçada e ajustada: Defesa +1 e a penalidade da PEÇA, só vestida', () => {
  const inv = [item('i2', 'Cota de malha', 'armadura-pesada', { melh: ['Reforçada', 'Ajustada'] })];
  const sem = ficha({ equipDefesa: COTA() }, 2);
  const com = ficha({ equipDefesa: COTA(), inventario: inv }, 2);
  assert.equal(com.t.defesa(com.f), sem.t.defesa(sem.f) + 1);
  assert.equal(com.t.penalidadeArmadura(com.f), 2, '2 + 1 (Reforçada) − 1 (Ajustada)');
  com.f.equipDefesa.armadura.ativo = false;
  assert.equal(com.t.defesa(com.f), sem.t.defesa(sem.f) - 6, 'tirada, nem o +1 nem a peça');
  assert.equal(com.t.penalidadeArmadura(com.f), 0);
  const leve = ficha({ equipDefesa: COTA({ penalidade: 0 }), inventario: [item('i2', 'Cota de malha', 'armadura', { melh: ['Ajustada'], mat: 'Mitral' })] }, 2);
  assert.equal(leve.t.penalidadeArmadura(leve.f), 0, 'nunca abaixo de zero');
});

test('Acrobático: +5 em Acrobacia e a penalidade da peça não cai nela', () => {
  const sem = ficha({ equipDefesa: COTA() }, 2);
  const com = ficha({ equipDefesa: COTA(), inventario: [item('i2', 'Cota de malha', 'armadura-pesada', { enc: ['Acrobático'], mag: 'menor' })] }, 2);
  assert.equal(com.t.valorPericia(com.f, 'acrobacia'), sem.t.valorPericia(sem.f, 'acrobacia') + 5 + 2);
  assert.equal(com.t.valorPericia(com.f, 'furtividade'), sem.t.valorPericia(sem.f, 'furtividade'), 'só na Acrobacia');
});

test('itens diferentes não acumulam: vale o maior; a Defesa soma armadura, escudo e UM outro', () => {
  const ESC = { escudo: { nome: 'Escudo pesado', defesa: 2, penalidade: 2, ativo: true } };
  const inv = [item('i2', 'Cota de malha', 'armadura-pesada', { melh: ['Selada'] }),
               item('i3', 'Escudo pesado', 'escudo', { enc: ['Protetor', 'Defensor'], mag: 'medio' }),
               item('i4', 'Varinha', 'esoterico', { melh: ['Vigilante'] }),
               item('i5', 'Cajado', 'esoterico', { melh: ['Vigilante'] })];
  const sem = ficha({ equipDefesa: Object.assign(COTA(), ESC) }, 2);
  const com = ficha({ equipDefesa: Object.assign(COTA(), ESC), inventario: inv }, 2);
  assert.equal(com.t.valorPericia(com.f, 'fortitude'), sem.t.valorPericia(sem.f, 'fortitude') + 2, 'Selada +1 e Protetor +2: o +2');
  assert.equal(com.t.defesa(com.f), sem.t.defesa(sem.f) + 2 + 2, 'Defensor do escudo +2 e UM Vigilante +2');
});

test('o que a ARMA dá a quem a empunha nasce desligado (Defensora); ligado, soma', () => {
  const sem = ficha({ ataques: [ESPADA] }, 2);
  const { t, f } = ficha({ ataques: [ESPADA], inventario: [item('i1', 'Espada longa', 'arma', { enc: ['Defensora'], mag: 'menor' })] }, 2);
  assert.equal(t.defesa(f), sem.t.defesa(sem.f), 'desligado');
  liga(t, f, ':e:defensora');
  assert.equal(t.defesa(f), sem.t.defesa(sem.f) + 2);
});

test('esotérico: Poderoso +1 na CD das magias; Canalizador +1 no limite de PM', () => {
  const sem = ficha({}, 2);
  const { t, f } = ficha({ inventario: [item('i4', 'Varinha', 'esoterico', { melh: ['Poderoso', 'Canalizador'] })] }, 2);
  assert.equal(t.cdMagias(f), sem.t.cdMagias(sem.f) + 1);
  const m = { id: 'm1', nome: 'Seta Infalível' };
  assert.equal(t.limiteDaMagia(f, m), sem.t.limiteDaMagia(sem.f, m) + 1);
});

test('RD: a do adamante é da peça (armadura pesada RD 5)', () => {
  const { t, f } = ficha({ equipDefesa: COTA(), inventario: [item('i2', 'Cota de malha', 'armadura-pesada', { melh: ['Material especial'], mat: 'Adamante' })] }, 2);
  assert.equal(t.rdTotal(f).v, 5);
  f.equipDefesa.armadura.ativo = false;
  assert.equal(t.rdTotal(f).v, 0, 'tirada, sem RD');
});

test('Delicada: 1 de Destreza na Defesa com a pesada, se a Defesa está «— nenhum»', () => {
  const inv = [item('i2', 'Cota de malha', 'armadura-pesada', { melh: ['Delicada'] })];
  const sem = ficha({ equipDefesa: COTA(), defesa: { atributo: 'nenhum' } }, 2);
  const com = ficha({ equipDefesa: COTA(), defesa: { atributo: 'nenhum' }, inventario: inv }, 2);
  assert.equal(com.t.defesa(com.f), sem.t.defesa(sem.f) + 1);
  const comDes = ficha({ equipDefesa: COTA(), inventario: inv }, 2);
  const semDes = ficha({ equipDefesa: COTA() }, 2);
  assert.equal(comDes.t.defesa(comDes.f), semDes.t.defesa(semDes.f), 'quem já soma a Destreza não ganha de novo');
});

test('item que a ficha não sabe o que é não soma (nem a Reforçada de uma "coisa" guardada)', () => {
  const sem = ficha({}, 2);
  const { t, f } = ficha({ inventario: [{ id: 'i9', nome: 'Coisa do avô', qtd: 1, espacos: 1, obj: { melh: ['Reforçada'] } }] }, 2);
  assert.equal(t.fontesAuto(f).filter(x => x.item).length, 0);
  assert.equal(t.defesa(f), sem.t.defesa(sem.f));
  f.inventario[0].obj.grupo = 'armadura';           // marcado à mão no ⚒: agora sabe (e não está vestida)
  assert.equal(t.fontesAuto(f).filter(x => x.item).length, 1);
  assert.equal(t.defesa(f), sem.t.defesa(sem.f), 'armadura que não é a vestida não soma');
});

test('item destruído não dá nada (Ameaças de Arton p. 375)', () => {
  const { t, f } = ficha({ ataques: [ESPADA], inventario: [item('i1', 'Espada longa', 'arma', { melh: ['Cruel'], tipo: 'arma-1mao-metal', estado: 'destruido' })] }, 2);
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d8');
});

test('ficha de ANTES: o item começa desligado e a faixa da 🎒 pergunta; «Ligar» soma', () => {
  const inv = [item('i1', 'Espada longa', 'arma', { melh: ['Cruel'] })];
  const { t, f } = ficha({ ataques: [ESPADA], inventario: inv });
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d8');
  assert.match(t.avisoAuto(f, 'itens'), /Cruel \(Espada longa\)/);
  assert.equal(t.avisoAuto(f, 'poderes'), '', 'sem poder a decidir, nada nos ✨ Poderes');
  f.auto.ver = 2;                                    // o que o «Ligar» faz
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d8+1');
  assert.equal(t.avisoAuto(f, 'itens'), '');
});

test('ficha que só sabia dos poderes (ver 1): o poder segue ligado, o item pergunta; «Deixar» grava desligado', () => {
  const inv = [item('i1', 'Espada longa', 'arma', { melh: ['Cruel'] })];
  const { t, f } = ficha({ ataques: [ESPADA], inventario: inv, poderes: [{ id: 'p-esq', pid: 'esquiva', nome: 'Esquiva', grupo: 'combate' }] }, 1);
  const so = ficha({ ataques: [ESPADA] }, 1);
  assert.equal(t.defesa(f), so.t.defesa(so.f) + 2, 'a Esquiva já soma');
  const novas = t.fontesNovasAuto(f);
  assert.deepEqual([...novas.map(x => x.nome)], ['Cruel'], 'só o item é novo');
  novas.forEach(fo => t.gravaAuto(f, fo));          // o que o «Deixar desligados» faz
  f.auto.ver = 2;
  assert.equal(t.danoComExtras(f.ataques[0], f).expr, '1d8', 'ficou desligado');
  assert.equal(t.defesa(f), so.t.defesa(so.f) + 2, 'e o poder não mudou');
});

test('melhoria nova numa ficha de antes sem nada a decidir passa a ser "de agora"', () => {
  const { api, t, f } = ficha({ ataques: [ESPADA] });
  t.autoAntesDeGanhar(f);
  assert.equal(f.auto.ver, api.VER_AUTO, 'a versão de agora (3 desde a ideia 45)');
});

test('o normalizar varre a linha do item que saiu e da melhoria tirada', () => {
  const { t, f } = ficha({ inventario: [item('i1', 'Espada longa', 'arma', { melh: ['Cruel'] })] }, 2);
  f.auto.f = { 'item:i1:m:cruel': { l: '0', e: {} }, 'item:i1:m:certeira': { l: '1', e: {} }, 'item:zz:m:cruel': { l: '1', e: {} } };
  const n = t.normalizar(f);
  assert.deepEqual([...Object.keys(n.auto.f)], ['item:i1:m:cruel']);
  assert.equal(n.auto.ver, 2);
});

test('com alvo e dano extra, a parte da arma leva o ⚡ do poder (o +5 do Ataque Poderoso)', () => {
  const atq = Object.assign({}, ESPADA, { danoExtra: [{ dado: '1d6', fonte: 'veneno', ativo: true, critico: false, tipo: 'veneno' }] });
  const { t, f } = ficha({ ataques: [atq], poderes: [{ id: 'p-ap', pid: 'ataque-poderoso', nome: 'Ataque Poderoso', grupo: 'combate' }] }, 2);
  liga(t, f, 'poder:p-ap');
  const pd = t.partesDoDano(f, f.ataques[0], 0);
  assert.equal(pd.partes[0].e, '1d8+5');
  assert.equal(pd.expr.replace(/\s/g, ''), '1d8+5+1d6');
});

test('a tabela: alvos conhecidos, e todo nome existe nas tabelas do livro', () => {
  const { window } = ambiente();
  const T = window.GA_ITENS_AUTO;
  const ALVOS = ['ataque', 'dano', 'margem', 'mult', 'margemX2', 'passo', 'passoCrit', 'danoDado', 'danoCrit',
    'defesa', 'resist', 'pericia', 'rd', 'penArm', 'desDef', 'cd', 'limPm'];
  const rec = fs.readFileSync(path.join(__dirname, '../js/recompensas.js'), 'utf8');
  const nomesMat = window.GA_MATERIAIS.MATERIAIS.map(m => m.nome);
  const pericias = new Set(window.GA_FichaData.PERICIAS.map(p => p.chave));
  const confere = (efs, onde) => efs.forEach(ef => {
    assert.ok(ALVOS.includes(ef.a), onde + ': alvo ' + ef.a);
    if (ef.a === 'danoDado') assert.match(ef.d, /^\d+(d\d+)?$/, onde + ': dado');
    else assert.equal(typeof ef.v, 'number', onde + ': número');
    if (ef.a === 'pericia' && !ef.e) assert.ok(pericias.has(ef.k), onde + ': perícia ' + ef.k);
  });
  for (const [tab, lista] of Object.entries(T)) for (const [nome, l] of Object.entries(lista)) {
    if (tab === 'mat') assert.ok(nomesMat.includes(nome), 'material ' + nome);
    else assert.ok(rec.includes('item:"' + nome + '"'), tab + ' ' + nome + ' não está nas tabelas do 🎁');
    (Array.isArray(l) ? [l] : Object.values(l)).forEach(efs => confere(efs, nome));
  }
});
