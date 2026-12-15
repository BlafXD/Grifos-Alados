// 🦶 O deslocamento de AGORA e ✨ as áreas que ligam o ⚡ sozinhas (02/12/2026).
//
// O que estes testes seguram (pedido dele):
//   1. o +9 m da cena (que a mesa dava de cabeça) entra como um ⚡ efeito de
//      deslocamento, e as condições do livro mexem no número (metade, 0, 1,5 m);
//   2. o ⚡ que o jogador puxou de uma 🔆 área LIGA quando ele está dentro e
//      DESLIGA quando sai — só depois que a lista da mesa chegou, e só nas
//      fichas daquela mesa;
//   3. o alvo marcado pelo mapa acha o card CERTO: a criatura pelo id (três
//      goblins com o mesmo nome), a ficha nunca por engano.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const json = v => JSON.parse(JSON.stringify(v));

// ═══ A FICHA (js/ficha.js) ════════════════════════════════════════
function ficha() {
  const window = { GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Dados: {} };
  const ctx = vm.createContext({ window, console, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, activeElement: null },
    localStorage: { getItem: () => null, setItem() {} }, setTimeout: () => 0, clearTimeout() {} });
  for (const a of ['condicoes-data.js', 'ficha-data.js', 'ficha.js']) {
    let s = fs.readFileSync(path.join(__dirname, '../js', a), 'utf8');
    if (a === 'ficha.js') s = s.replace('window.GA_Ficha = {', 'window.__t = { deslocComCondicoes, deslocamentoAgora, deslocamento, sincronizarDeArea, marcaDaArea, aoClicar }; window.GA_Ficha = {');
    vm.runInContext(s, ctx, { filename: a });
  }
  return { api: window.GA_Ficha, t: window.__t, window };
}
const efeito = (o) => Object.assign({ id: 'e' + Math.random().toString(36).slice(2, 7), fonte: 'x', valor: 0, alcance: 'tudo', pericia: '', duracao: 'cena', somar: true, ativo: true, deArea: '' }, o);

test('🦶 as condições do livro no deslocamento: metade, 1,5 m, parado, e o "andar duas vezes"', () => {
  const { t } = ficha();
  const d = (m, ks) => json(t.deslocComCondicoes(m, ks));
  assert.deepEqual(d(9, []), { m: 9, notas: [], duasAcoes: true });
  assert.deepEqual(d(9, ['lento']), { m: 4.5, notas: ['Lento: metade'], duasAcoes: true });
  assert.equal(d(7.5, ['lento']).m, 3, 'metade, para baixo, em quadrados de 1,5 m');
  assert.equal(d(9, ['caido']).m, 1.5);
  assert.deepEqual([d(9, ['agarrado']).m, d(9, ['agarrado']).duasAcoes], [0, false]);
  assert.equal(d(9, ['sobrecarregado', 'lento']).m, 3, '9 − 3 = 6, e a metade');
  assert.deepEqual([d(9, ['enjoado']).m, d(9, ['enjoado']).duasAcoes], [9, false], 'enjoado anda, mas não duas vezes');
  assert.equal(d(9, ['abalado']).m, 9, 'condição que não mexe no deslocamento');
});
test('🦶 o ⚡ de deslocamento soma no "agora"; o de "tudo" não vira metro', () => {
  const { api, t } = ficha();
  api.criarEabrir({ id: 'a', nome: 'Aria', deslocamento: 9, classes: [{ classe: 'bardo', nivel: 1 }],
    efeitosEmJogo: [efeito({ fonte: 'Deslocamento (mesa)', valor: 9, alcance: 'deslocamento' }), efeito({ fonte: 'Oração', valor: 2, alcance: 'tudo' })] });
  const f = api.minhasFichas()[0];
  const base = t.deslocamento(f);
  assert.equal(t.deslocamentoAgora(f).m, base + 9);
  assert.deepEqual(json(t.deslocamentoAgora(f).notas), ['+9 m Deslocamento (mesa)']);
  f.efeitosEmJogo[0].ativo = false;
  assert.equal(t.deslocamentoAgora(f).m, base, 'desligado: não soma');
  f.efeitosEmJogo[0].ativo = true; f.efeitosEmJogo[0].somar = false;
  assert.equal(t.deslocamentoAgora(f).m, base, 'só lembrete: não soma');
  f.efeitosEmJogo[0].somar = true; f.condicoes = ['lento'];
  assert.equal(t.deslocamentoAgora(f).m, Math.floor((base + 9) / 2 / 1.5) * 1.5, 'o ⚡ entra antes da metade');
});
test('🦶 o "+ metros nesta cena" do mestre chega como ⚡ de deslocamento, de Cena', () => {
  const { api, t } = ficha();
  api.criarEabrir({ id: 'a', nome: 'Aria', deslocamento: 9, classes: [{ classe: 'bardo', nivel: 1 }] });
  const msg = api.aplicarDeFora('a', { porQue: 'pelo Owlbear', efeito: { fonte: 'Deslocamento (mesa)', valor: 9, alcance: 'deslocamento', duracao: 'cena' } });
  const f = api.minhasFichas()[0], ef = f.efeitosEmJogo.at(-1);
  assert.deepEqual([ef.alcance, ef.duracao, ef.valor, ef.somar, ef.ativo], ['deslocamento', 'cena', 9, true, true]);
  assert.match(msg, /\+9/);
  assert.equal(t.deslocamentoAgora(f).m, t.deslocamento(f) + 9);
});
test('⚡ o efeito puxado de uma 🔆 área liga e desliga com ela — e espera a lista chegar', () => {
  const { api, t, window } = ficha();
  let dentro = new Set(['a']), lido = '@local', existe = true;
  window.GA_EfeitosArea = {
    lidoDe: () => lido,
    ativos: () => (existe ? { ea1: { nome: 'Oração' } } : {}),
    paraFicha: f => (existe && dentro.has(f.id) ? [{ id: 'ea1', nome: 'Oração', rel: 'aliado', texto: '+2' }] : []),
  };
  api.criarEabrir({ id: 'a', nome: 'Aria', classes: [{ classe: 'bardo', nivel: 1 }], efeitosEmJogo: [efeito({ fonte: 'Oração', valor: 2, deArea: 'ea1' }), efeito({ fonte: 'Heroísmo', valor: 1 })] });
  const f = api.minhasFichas()[0];
  assert.equal(t.sincronizarDeArea(), false, 'dentro e ligado: nada muda');
  assert.match(t.marcaDaArea(f, f.efeitosEmJogo[0]), /na área/);
  dentro = new Set();
  assert.equal(t.sincronizarDeArea(), true);
  assert.deepEqual([f.efeitosEmJogo[0].ativo, f.efeitosEmJogo[1].ativo], [false, true], 'saiu: o da área desliga; o feito à mão fica');
  assert.match(t.marcaDaArea(f, f.efeitosEmJogo[0]), /fora da área/);
  dentro = new Set(['a']);
  assert.equal(t.sincronizarDeArea(), true); assert.equal(f.efeitosEmJogo[0].ativo, true, 'voltou: liga de novo');
  //  no meio da carga (a lista ainda não chegou), nada se mexe
  lido = ''; dentro = new Set();
  assert.equal(t.sincronizarDeArea(), false); assert.equal(f.efeitosEmJogo[0].ativo, true);
  //  a lista é de OUTRA mesa: a ficha sem mesa não é dela
  lido = 'outraMesa';
  assert.equal(t.sincronizarDeArea(), false);
  //  a área acabou
  lido = '@local'; existe = false;
  t.sincronizarDeArea();
  assert.equal(f.efeitosEmJogo[0].ativo, false);
  assert.match(t.marcaDaArea(f, f.efeitosEmJogo[0]), /acabou/);
  assert.equal(t.marcaDaArea(f, f.efeitosEmJogo[1]), '', 'o efeito feito à mão não leva marca');
});

// ═══ OS EFEITOS EM ÁREA (js/efeitos-area.js) ══════════════════════
function efeitosArea() {
  const guardado = new Map();
  const window = { GA_semAcento: s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/ficha-data.js'), 'utf8'), { window }, { filename: 'ficha-data.js' });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/efeitos-area.js'), 'utf8'), {
    window, console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0,
    localStorage: { getItem: k => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v) },
    document: { readyState: 'complete', addEventListener() {}, getElementById: () => null, querySelector: () => null },
  }, { filename: 'efeitos-area.js' });
  return window.GA_EfeitosArea;
}
test('✨ a área do mapa cria o 🔆 (de "o mestre"), e a criatura é achada pelo id', () => {
  const E = efeitosArea();
  assert.equal(E.lidoDe(), '@local', 'sem mesa: a lista deste navegador, já lida');
  let erro = null;
  E.criarDoMapa('ow1abc', { nome: 'Oração', bonus: '+2 em perícias e dano', contra: '−2 em perícias e dano', alvos: {
    ow_f_bh: { rel: 'aliado', nome: 'Bhardo', fichaId: 'bh', uid: 'ana' },
    ow_c_c1: { rel: 'inimigo', nome: 'Goblin', criaturaId: 'c1' },
    velho: { rel: 'inimigo', nome: 'Ogro' },
  } }, e => { erro = e; });
  assert.equal(erro, null);
  const ef = E.ativos().ow1abc;
  assert.deepEqual([ef.nome, ef.de, ef.doMapa, ef.bonus], ['Oração', 'o mestre', true, '+2 em perícias e dano'], 'o nome da conta do mestre não vai para a ficha de ninguém');
  assert.deepEqual(json(E.paraFicha({ id: 'bh', nome: 'Bhardo' }).map(e => [e.id, e.rel, e.texto])), [['ow1abc', 'aliado', '+2 em perícias e dano']]);
  assert.equal(E.paraFicha({ id: 'zz', nome: 'Goblin' }).length, 0, 'o alvo que é criatura nunca é uma ficha de mesmo nome');
  assert.deepEqual(json(E.paraNome('Goblin', 'c1').map(e => [e.rel, e.texto])), [['inimigo', '−2 em perícias e dano']]);
  assert.equal(E.paraNome('Goblin', 'c2').length, 0, 'o outro goblin (mesmo nome, outro card) está fora');
  assert.equal(E.paraNome('Bhardo', 'cX').length, 0, 'o alvo que é ficha não é criatura');
  assert.equal(E.paraNome('Ogro', 'qualquer').length, 1, 'o alvo antigo (marcado à mão, sem id) continua pelo nome');
  E.trocarAlvos('ow1abc', {}, () => {});
  assert.equal(E.paraFicha({ id: 'bh', nome: 'Bhardo' }).length, 0, 'saiu da área');
  E.criarDoMapa('ow1abc', { nome: 'Outro', alvos: { ow_f_bh: { rel: 'aliado', nome: 'Bhardo', fichaId: 'bh' } } }, () => {});
  assert.deepEqual([E.ativos().ow1abc.nome, E.paraFicha({ id: 'bh', nome: 'Bhardo' }).length], ['Oração', 1], 'já existe: só troca os alvos');
  E.criarDoMapa('a/b', { nome: 'x' }, e => { erro = e; });
  assert.equal(erro, 'id inválido');
  E.trocarAlvos('naoexiste', {}, e => { erro = e; });
  assert.match(erro, /não existe/);
});

// ═══ 02/12/2026: a área do mapa com o NÚMERO, o autor e o PV temporário ═══
//  (12/12/2026, ideia 49) o número vai NO TEXTO: o campo `mod` era recusado pela
//  regra do banco (`$outro: false`), e a área com ± nem nascia
test('✨ a área do mapa diz o ± de cada lado no texto (conferido) e quem a lançou', () => {
  const E = efeitosArea();
  E.criarDoMapa('owSopro', { nome: 'Canção', bonus: '+1 em perícias', contra: '', autor: 'Lucas',
    mod: { aliado: { v: '1.4', alc: 'pericias' }, inimigo: { v: -300, alc: 'inventado' } },
    alvos: { ow_f_bh: { rel: 'aliado', nome: 'Bhardo', fichaId: 'bh' }, ow_c_c1: { rel: 'inimigo', nome: 'Goblin', criaturaId: 'c1' } } }, () => {});
  const ef = E.ativos().owSopro;
  assert.equal(ef.de, 'Lucas', 'a área do jogador leva o nome do personagem');
  assert.equal(ef.mod, undefined, 'nada fora dos campos que o banco aceita');
  assert.deepEqual([ef.bonus, ef.contrario], ['+1 em perícias', '−99 em perícias, ataque e dano'], 'o texto que já diz o número não repete; arredondado, no teto, alcance inventado vira "tudo"');
  assert.equal(E.paraFicha({ id: 'bh', nome: 'Bhardo' })[0].texto, '+1 em perícias', 'o aliado recebe o do lado dele');
  assert.equal(E.paraNome('Goblin', 'c1')[0].texto, '−99 em perícias, ataque e dano', 'e o inimigo, o dele');
  E.criarDoMapa('owPrece', { nome: 'Prece', bonus: 'e a água vira vinho', mod: { aliado: { v: 2, alc: 'defesa' } }, alvos: {} }, () => {});
  assert.equal(E.ativos().owPrece.bonus, '+2 na Defesa · e a água vira vinho', 'o número na frente do que ele escreveu');
  E.criarDoMapa('owNevoa', { nome: 'Névoa', mod: { aliado: { v: 0 }, inimigo: { v: 'x' } }, alvos: { ow_f_bh: { rel: 'aliado', nome: 'Bhardo', fichaId: 'bh' } } }, () => {});
  assert.deepEqual([E.ativos().owNevoa.bonus, E.ativos().owNevoa.contrario], ['', ''], 'sem número que valha: nada de ±');
});
test('⚡ puxar a área à mão: o texto que a ficha não entende vira lembrete com um palpite, uma vez só', () => {
  const { api, t, window } = ficha();
  const efs = [{ id: 'owS', nome: 'Canção', de: 'Lucas', rel: 'aliado', texto: '+1 nas canções da taverna' },
    { id: 'ea9', nome: 'Oração', de: 'o mestre', rel: 'aliado', texto: '+2 em tudo' }];
  window.GA_EfeitosArea = { lidoDe: () => '@local', ativos: () => ({ owS: {}, ea9: {} }), paraFicha: () => efs };
  api.criarEabrir({ id: 'a', nome: 'Aria', classes: [{ classe: 'bardo', nivel: 1 }] });
  const clicar = id => t.aoClicar({ target: { closest: () => ({ dataset: { acao: 'efeito-puxar', id } }) } });
  clicar('owS'); clicar('ea9'); clicar('owS');
  const f = api.minhasFichas()[0];
  assert.deepEqual(json(f.efeitosEmJogo.map(e => [e.fonte, e.valor, e.alcance, e.somar, e.deArea])),
    [['Canção (Lucas)', 1, 'tudo', false, 'owS'], ['Oração (o mestre)', 2, 'tudo', false, 'ea9']], 'o segundo clique na mesma área não duplica');
});
test('🛡 PV temporários de fora: somam, mesmo acima do máximo (p. 105)', () => {
  const { api } = ficha();
  api.criarEabrir({ id: 'a', nome: 'Aria', classes: [{ classe: 'bardo', nivel: 1 }] });
  const msg = api.aplicarDeFora('a', { porQue: 'Escudo da Fé', pvTemp: 10 });
  api.aplicarDeFora('a', { porQue: 'de novo', pvTemp: 5 });
  const f = api.minhasFichas()[0];
  assert.equal(f.pv.temp, 15);
  assert.ok(msg.includes('+10 PV temporários (agora 10)'), msg);
});
