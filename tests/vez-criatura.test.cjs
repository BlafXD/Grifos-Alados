// 🐉 O painel da vez da criatura (ideia 37a, 11/12/2026): a vez chega numa
// criatura e o mestre tem o turno dela numa caixa — cura acelerada num clique,
// ataques com o alvo da Iniciativa, habilidades com o 🔥 do PM, 🐾 invocar.
// Aqui: as peças puras do js/vez-criatura.js, o que o GA_Combates passou a
// dar (js/monstros.js) e a porta do golpe no jogador (js/disparos.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const j = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const escHtml = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ═══ O PAINEL (js/vez-criatura.js) ═════════════════════════════════
function painel() {
  const window = { GA_esc: escHtml, GA_guardar() { return true; } };
  vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/vez-criatura.js'), 'utf8'), {
    window, console, localStorage: { getItem: () => null },
    document: { readyState: 'complete', addEventListener() {} },
  }, { filename: 'vez-criatura.js' });
  return window.GA_VezCriatura;
}
const V = painel();
const cr = (extra = {}) => Object.assign({
  id: 'c1', nome: 'Troll', pv: { atual: 40, max: 60 }, condicoes: [], desloc: 9, deslocAgora: { m: 9, notas: [], duasAcoes: true }, morto: false, defesaAlvo: 17,
  ficha: { defesa: 17, pm: null, cab: '', ataques: [], habilidades: [] },
}, extra);
const opcoes = (extra = {}) => Object.assign({ cr: cr(), cena: null, vez: true, rodada: 2, alvos: [], alvoK: '', abertos: new Set(), saidas: [], curou: false, ligado: true, podePassar: true }, extra);

test('✚ a cura acelerada: um botão com o que falta (nunca além do máximo) e a nota do tipo que não volta', () => {
  let h = V._htmlPainel(opcoes({ cr: cr({ ca: { v: 10, exceto: 'ácido ou fogo' } }) }));
  assert.match(h, /data-vc="cura"/);
  assert.match(h, /✚ Curar 10 PV/);
  assert.match(h, /não volta o dano de ácido ou fogo nem a perda de PV/);
  assert.match(h, /Ameaças de Arton p\. 14/, 'a página do livro no title');
  h = V._htmlPainel(opcoes({ cr: cr({ pv: { atual: 55, max: 60 }, ca: { v: 10, exceto: '' } }) }));
  assert.match(h, /✚ Curar 5 PV/, 'faltam 5: o botão diz 5');
  assert.match(h, /não volta a perda de PV/);
  h = V._htmlPainel(opcoes({ cr: cr({ pv: { atual: 60, max: 60 }, ca: { v: 10, exceto: '' } }) }));
  assert.match(h, /data-vc="cura" disabled/, 'PV cheio: o botão apaga');
  h = V._htmlPainel(opcoes({ cr: cr({ ca: { v: 10, exceto: '' } }), curou: true }));
  assert.doesNotMatch(h, /data-vc="cura"/, 'já curou neste turno: sem botão');
  assert.match(h, /✓ curou neste turno/);
  h = V._htmlPainel(opcoes());
  assert.doesNotMatch(h, /Começo do turno/, 'sem cura acelerada nem lembrete, o bloco não aparece');
});

test('⏱ os lembretes do começo/fim do turno saem do texto das habilidades', () => {
  const habs = [
    { n: 'Regeneração Sombria', t: 'No início de seu turno, o vampiro recupera 5 PV.' },
    { n: 'Aura de Medo', t: 'Criaturas que começarem o turno a até 9m ficam abaladas.' },
    { n: 'Chamas Eternas', t: 'No fim de cada um de seus turnos, a criatura sofre 1d6 de fogo.' },
    { n: 'Mordida Rápida', t: 'Uma vez por rodada, ataque extra.' },
    { n: '', t: 'No começo de cada turno algo acontece.' },
    { n: 'Comando', t: 'No início do seu próximo turno, o alvo cai.', mg: true },
  ];
  assert.deepEqual(j(V._lembretes(habs).map(x => x.h.n)), ['Regeneração Sombria', 'Chamas Eternas'], 'sem nome não vira link; "começarem o turno" não é "o início do turno dela"; magia fala do alvo');
  const h = V._htmlPainel(opcoes({ cr: cr({ ficha: { defesa: 17, habilidades: habs, ataques: [] } }) }));
  assert.match(h, /data-vc="ver-hab" data-i="0">Regeneração Sombria/);
});

test('🎯 os alvos: quem está na Iniciativa, vivo e com Defesa; ela mesma não; ninguém duas vezes', () => {
  const comb = [
    { id: 'l1', nome: 'Aria', fichaId: 'f-a' },
    { id: 'l2', nome: 'Borin', fichaId: 'f-b', morto: true },
    { id: 'l3', nome: 'Troll', criaturaId: 'c1' },
    { id: 'l4', nome: 'Goblin', criaturaId: 'c2' },
    { id: 'l5', nome: 'Ogro', criaturaId: 'c3' },
    { id: 'l6', nome: 'Aria (de novo)', fichaId: 'f-a' },
    { id: 'l7', nome: 'Capanga 1' },
    { id: 'l8', nome: 'Sem Defesa', fichaId: 'f-x' },
  ];
  const fichas = [{ id: 'f-a', nome: 'Aria', defesa: 18 }, { id: 'f-b', nome: 'Borin', defesa: 20 }, { id: 'f-x', nome: 'X', defesa: null }];
  const cria = { c1: { id: 'c1', nome: 'Troll', defesaAlvo: 17 }, c2: { id: 'c2', nome: 'Goblin', defesaAlvo: null, ficha: { defesa: 14 } }, c3: { id: 'c3', nome: 'Ogro', morto: true, defesaAlvo: 15 } };
  assert.deepEqual(j(V._alvosDaLuta(comb, fichas, id => cria[id] || null, 'c1')), [
    { k: 'f:f-a', t: 'f', id: 'f-a', nome: 'Aria', defesa: 18 },
    { k: 'c:c2', t: 'c', id: 'c2', nome: 'Goblin', defesa: 14 },
  ], 'a Defesa com a Épica (defesaAlvo) vem antes; sem ela, a do card');
});

test('⚔ o "e aplicar" só aparece com um alvo; o ▶ só na vez dela; o 🔕 alterna', () => {
  const atq = { nome: 'Garra', bonus: '+12', dado: '1d8+7', tipo: 'corte', margem: 20, mult: 2, nota: '' };
  const base = cr({ ficha: { defesa: 17, ataques: [atq, Object.assign({}, atq, { nome: 'Mordida', dado: '1d10+7', margem: 19, mult: 3 })], habilidades: [] } });
  const alvos = [{ k: 'f:f-a', t: 'f', id: 'f-a', nome: 'Aria', defesa: 18 }];
  let h = V._htmlPainel(opcoes({ cr: base, alvos }));
  assert.match(h, /data-vc="atq" data-i="1"/);
  assert.match(h, /19–20\/×3/, 'a margem de ameaça e o multiplicador');
  assert.doesNotMatch(h, /data-vc="aplicar"/, 'sem alvo escolhido, só rolar');
  h = V._htmlPainel(opcoes({ cr: base, alvos, alvoK: 'f:f-a' }));
  assert.match(h, /data-vc="aplicar" data-i="0"/);
  assert.match(h, /<option value="f:f-a" selected>🧑 Aria · Defesa 18<\/option>/);
  assert.match(h, /data-vc="passar"/);
  assert.doesNotMatch(V._htmlPainel(opcoes({ podePassar: false })), /data-vc="passar"/);
  assert.match(V._htmlPainel(opcoes({ ligado: false })), /aria-pressed="true"[^>]*>🔔 voltar a abrir sozinho/);
  assert.match(V._htmlPainel(opcoes()), /aria-pressed="false"[^>]*>🔕 não abrir sozinho/);
  assert.match(V._htmlPainel(opcoes({ cr: base })), /Sem alvos com Defesa/);
});

test('🔥 habilidades e magias em blocos separados; o PM que falta avisa sem impedir; tudo escapado', () => {
  const h = V._htmlPainel(opcoes({ cr: cr({ nome: 'Lich <b>', ficha: { defesa: 20, pm: { atual: 3, max: 40 }, cab: 'Magias (CD 25)', ataques: [], habilidades: [
    { n: 'Toque <img src=x>', m: 'Padrão', t: 'Paralisa "alvo".', mg: false, pm: 0, ar: '' },
    { n: 'Bola de Fogo', m: 'Padrão, 6 PM', t: 'Esfera de 6m.', mg: true, pm: 6, ar: 'h3' },
    { n: '', m: '', t: 'Um texto solto sem nome que é bem comprido e passa de sessenta letras com folga.', mg: false, pm: 0, ar: '' },
  ] } }), abertos: new Set(['h0']) }));
  assert.match(h, /🐉 Vez de Lich &lt;b&gt; · rodada 2/);
  assert.match(h, /Toque &lt;img src=x&gt;/);
  assert.doesNotMatch(h, /<img/);
  assert.match(h, /<details data-vc-k="h0" open>/, 'o que estava aberto continua aberto');
  assert.match(h, /✦ Magias[\s\S]*Magias \(CD 25\)[\s\S]*Bola de Fogo/);
  assert.match(h, /vc-hab vc-hab--cara[\s\S]*data-vc="pm" data-i="1"[^>]*title="Ela não tem PM bastante \(tem 3\)/);
  assert.match(h, /📍 área/);
  assert.match(h, /<summary>Um texto solto sem nome que é bem comprido e passa de sess…<\/summary>/, 'sem nome: o começo do texto, sem negrito');
});

test('a ordem do combate e a barra: posição, quem vem depois, a rodada que vira', () => {
  const cena = { agora: { nome: 'Troll' }, posicao: 3, quantos: 4, proximo: { nome: 'Aria' }, viraRodada: true,
    ordem: [{ nome: 'Aria', tipo: 'jogador', vez: false, pos: 1 }, { nome: 'Troll', tipo: 'criatura', vez: true, pos: 3 }] };
  const h = V._htmlPainel(opcoes({ cena }));
  assert.match(h, /<strong>3º<\/strong> de 4 na ordem · a seguir <strong>Aria<\/strong> <em>\(e a rodada vira\)<\/em>/);
  assert.match(h, /vc-fila-item vc-fila-item--vez[^>]*>👹 Troll/);
  assert.match(h, /style="width:67%"/, '40 de 60 PV');
  assert.equal(V._fatia(-5, 60), 0); assert.equal(V._fatia(90, 60), 100); assert.equal(V._fatia(5, null), 0);
  assert.match(V._htmlPainel(opcoes({ vez: false })), /🐉 Troll<\/span>/, 'aberta fora da vez: sem "Vez de" nem rodada');
});

test('🦶 o deslocamento de agora, com o porquê quando as condições mexem', () => {
  assert.match(V._htmlPainel(opcoes()), /🦶 9 m<\/p>/, 'sem mudança, só o número');
  const lento = V._htmlPainel(opcoes({ cr: cr({ condicoes: ['Lento', 'Enjoado'], deslocAgora: { m: 4.5, notas: ['Lento: metade'], duasAcoes: false } }) }));
  assert.match(lento, /🦶 4,5 m <em>\(de 9 m: Lento: metade\)<\/em> <em>sem andar duas vezes<\/em>/);
  assert.match(lento, /<span class="vc-cond">Lento<\/span> <span class="vc-cond">Enjoado<\/span>/);
  const preso = V._htmlPainel(opcoes({ cr: cr({ deslocAgora: { m: 0, notas: ['Agarrado: não se move'], duasAcoes: false } }) }));
  assert.match(preso, /🦶 0 m <em>\(de 9 m: Agarrado: não se move\)<\/em><\/p>/, 'parado: o "duas vezes" sobra');
  assert.match(V._htmlPainel(opcoes({ cr: cr({ morto: true }) })), /💀 <strong>morta<\/strong>/);
});

// ═══ O QUE O GA_Combates DÁ (js/monstros.js) ═══════════════════════
function combates(dados, extra) {
  const window = Object.assign({ GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Sala: { id: 's1' }, GA_Dados: { rolar: () => 11 } }, extra || {});
  //  o htmlParaTexto do script.js, no caminho sem documento (o 🐾 lê por ele)
  const htmlParaTexto = h => String(h ?? '').replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/\s*(div|p|li)\s*>/gi, '\n').replace(/<[^>]*>/g, '').trim();
  const ctx = vm.createContext({ window, console, setTimeout, clearTimeout, htmlParaTexto, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null }, localStorage: { getItem: () => null } });
  const fonte = fs.readFileSync(path.join(raiz, 'js/monstros.js'), 'utf8');
  vm.runInContext(fonte.replace('window.GA_Monstros = {', 'window.__por = d => { dados = d; }; window.GA_Monstros = {'), ctx, { filename: 'monstros.js' });
  window.__por(dados);
  //  o leitor de fichas (GA_Monstros.lerFicha), para os testes do cabeçalho das magias
  Object.defineProperty(window.GA_Combates, '__monstros', { value: window.GA_Monstros });
  return window.GA_Combates;
}
const criatura = (id, nome, pv, extra = {}) => Object.assign({ id, nome, nd: '1', situacao: {}, distincoes: [], distincoesAtivos: [], condicoesAtivas: [], statusMorte: null,
  stats: { pv: { padrao: pv[1], atual: pv[0] }, deslocamento: { padrao: '9m', atual: '' } } }, extra);

test('✚ a cura acelerada sai da linha das defesas, com o tipo depois da barra', () => {
  const C = combates({ painel: [], sessoes: [] });
  const ca = s => j(C._curaAcelerada({ condicoes: s }));
  assert.deepEqual(ca('Cura acelerada 20, imunidade a veneno'), { v: 20, exceto: '' });
  assert.deepEqual(ca('RD 10/mágico, cura acelerada 15/ácido ou fogo, resistência a frio 10'), { v: 15, exceto: 'ácido ou fogo' });
  assert.deepEqual(ca('cura acelerada 10 / trevas; visão no escuro'), { v: 10, exceto: 'trevas' });
  assert.deepEqual(ca('cura acelerada 50/kaiju.'), { v: 50, exceto: 'kaiju' });
  assert.deepEqual(ca('Cura<br>acelerada 5'), { v: 5, exceto: '' }, 'a quebra de linha do PDF no meio');
  assert.equal(ca('imunidade a cura acelerada'), null, 'sem número, nada');
  assert.equal(ca(''), null);
  assert.equal(ca('cura acelerada 0'), null);
});

test('🐉 daCriatura e o emCombate: `ca` e `inv` só quando a ficha tem (o Owlbear não muda de forma)', () => {
  const troll = criatura('t', 'Troll', ['30', '60'], { condicoes: 'Cura acelerada 10/ácido ou fogo', stats: { pv: { padrao: '60', atual: '30' }, deslocamento: { padrao: '9m', atual: '' }, defesa: { padrao: '17', atual: '' } } });
  const xama = criatura('x', 'Xamã', ['20', '20'], { ataques: 'Lança +8 (1d8+2).<br>Chamar Lacaios (Padrão) O xamã invoca 1d4+1 lacaios em espaços desocupados em alcance curto. Os lacaios têm Des 3 e 1 PV.' });
  const gob = criatura('g', 'Goblin', ['5', '5']);
  const C = combates({ painel: ['t', 'x', 'g'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [troll, xama, gob] }] }] });
  const lista = j(C.emCombate());
  assert.deepEqual(lista[0].ca, { v: 10, exceto: 'ácido ou fogo' });
  assert.equal('inv' in lista[0], false);
  assert.deepEqual(lista[1].inv, [{ dado: '1d4+1', nome: 'lacaios', mod: 3 }]);
  assert.equal('ca' in lista[2], false); assert.equal('inv' in lista[2], false);
  assert.deepEqual(j(C.daCriatura('t')), lista[0], 'o 🐉 do card lê igual ao Owlbear');
  assert.equal(C.daCriatura('nenhuma'), null);
});

test('✚ curar pelo painel: o PV sobe até o máximo, e o histórico diz de onde veio', () => {
  const hist = [];
  const troll = criatura('t', 'Troll', ['55', '60'], { condicoes: 'cura acelerada 10' });
  const C = combates({ painel: ['t'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [troll] }] }] },
    { GA_HistoricoJogo: { foto: () => ({}), registrar: (k, msg) => hist.push(msg) } });
  assert.equal(C.aplicar('t', { cura: 10, porQue: 'cura acelerada', via: 'painel da vez' }), '+5 PV', 'faltavam 5: o recado diz 5');
  assert.equal(troll.stats.pv.atual, '60', 'nunca além do máximo');
  assert.deepEqual(hist, ['Troll: +5 PV (cura acelerada) — painel da vez']);
  assert.equal(C.aplicar('t', { cura: 10, porQue: 'cura acelerada', via: 'painel da vez' }), 'PV já no máximo');
  assert.equal(hist.length, 1, 'nada mudou: o histórico não ganha linha');
  troll.stats.pm = { padrao: '8', atual: '' };
  C.aplicar('t', { gastaPm: 3, porQue: 'Rugido', via: 'painel da vez' });
  assert.equal(hist[1], 'Troll: −3 PM (Rugido) — painel da vez', 'o PM gasto também diz o porquê e de onde');
});

test('🐾 invocar pelo painel: rola, põe na Iniciativa e devolve o recado (sem alert)', () => {
  const xama = criatura('x', 'Xamã', ['20', '20'], { ataques: 'Chamar Lacaios (Padrão) O xamã invoca 1d4+1 lacaios em espaços desocupados em alcance curto. Os lacaios têm Des 3 e 1 PV.' });
  const pedidos = [];
  let lista = 0;
  const C = combates({ painel: ['x'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [xama] }] }] }, {
    GA_Rolagens: { rolarEPublicar: (d, rot) => { pedidos.push(['rolar', d, rot]); return { total: 4 }; } },
    GA_Iniciativa: { quantas: () => lista, invocar: (n, q, m) => pedidos.push(['invocar', n, q, m]) },
  });
  assert.match(C.invocar('x', 0).erro, /Abra a Iniciativa/, 'sem combate montado, não invoca numa lista nova');
  assert.equal(pedidos.length, 0);
  lista = 3;
  assert.deepEqual(j(C.invocar('x', 0)), { n: 4, msg: '🐾 lacaios: 4 entraram na Iniciativa' });
  assert.deepEqual(pedidos, [['rolar', '1d4+1', 'lacaios'], ['invocar', 'lacaios', 4, 3]]);
  assert.match(C.invocar('x', 5).erro, /não está mais na ficha/);
});

// ═══ O GOLPE NUM JOGADOR (js/disparos.js) ══════════════════════════
function banco(inicial = {}) {
  const dados = inicial, escritas = [];
  return { dados, escritas, ref(p) { return {
    on(ev, cb) { cb({ val: () => (dados[p] === undefined ? null : j(dados[p])) }); return cb; }, off() {},
    set(v) { escritas.push([p, j(v)]); return Promise.resolve(); },
    update(v) { escritas.push([p, j(v)]); return Promise.resolve(); },
  }; } };
}
function disparos({ mestre, aqui = [], dados = {} }) {
  let aoMesa = null;
  const db = banco(dados), aplicadas = [];
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {},
    appendChild() {}, insertBefore() {}, querySelector: () => null, querySelectorAll: () => [], remove() {}, innerHTML: '' });
  const window = {
    GA_esc: s => String(s ?? ''),
    GA_Mesa: { aoMudar: cb => { aoMesa = cb; }, db: () => db },
    GA_Ficha: { ehDaqui: id => aqui.includes(id), aplicarDeFora: (id, acao) => { aplicadas.push([id, j(acao)]); return '−' + acao.dano + ' PV'; }, aoMudar() {} },
    GA_FichaData: { PERICIAS: [{ chave: 'reflexos', nome: 'Reflexos' }, { chave: 'vontade', nome: 'Vontade' }], ATRIBUTOS: [] },
    GA_CONDICOES: { LISTA: [{ nome: 'Abalado' }, { nome: 'Em Chamas' }], TIPOS: [] },
  };
  vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/disparos.js'), 'utf8'), {
    window, console, Promise, Date, Math, JSON, Object, Number, String, Set,
    document: { readyState: 'complete', addEventListener() {}, createElement: el, getElementById: () => null, body: el() },
    setTimeout: () => 0, clearTimeout() {},
  }, { filename: 'disparos.js' });
  aoMesa({ mesaId: 'm', souMembro: true, transmite: !!mestre, escreve: true, usuario: { uid: 'mestre', displayName: 'Mestre' } });
  return { D: window.GA_Disparos, db, aplicadas };
}

test('⚔ o golpe da criatura no jogador: a caixa do dono, como o ⚔ do Owlbear; a ficha daqui aplica na hora', () => {
  const M = disparos({ mestre: true, aqui: ['f-meu'] });
  const acao = { porQue: 'Troll · Garra', dano: 12, tipoDano: 'corte' };
  assert.equal(M.D.mandarAplicar({ id: 'f-a', dono: 'ana', nome: 'Aria', minha: false }, acao, 'vez'), 'Aria: enviado (o jogador confere o dano de corte e a RD)');
  assert.equal(M.db.escritas.length, 1);
  const [p, d] = M.db.escritas[0];
  assert.match(p, /^mesas\/m\/disparos\/ana\/d[a-z0-9]+$/);
  assert.deepEqual({ ...d, em: 0 }, { tipo: 'aplicar', de: 'mestre', deNome: 'Mestre', em: 0, lote: 'vez', fichaId: 'f-a', fichaNome: 'Aria', acao });
  //  a ficha do próprio mestre, aberta neste aparelho: aplica direto, sem caixa
  assert.equal(M.D.mandarAplicar({ id: 'f-meu', dono: 'mestre', nome: 'Rex', minha: true }, acao, 'vez'), 'Rex: −12 PV');
  assert.deepEqual(M.aplicadas, [['f-meu', acao]]);
  assert.equal(M.db.escritas.length, 1);
  //  quem não manda na mesa não escreve na caixa dos outros
  const J = disparos({ mestre: false });
  assert.equal(J.D.mandarAplicar({ id: 'f-a', dono: 'ana', nome: 'Aria' }, acao, 'vez'), '');
  assert.equal(J.db.escritas.length, 0);
  assert.equal(M.D.mandarAplicar({ id: 'f-a', dono: '', nome: 'Aria' }, acao), '', 'sem dono, sem caixa');
});

// ═══ 🎯 37b: O TESTE QUE A HABILIDADE PEDE ═════════════════════════
//  Textos de teste escritos aqui (no formato do livro, não copiados dele).
test('🎯 a leitura do teste: as quatro formas do livro, as abreviações e a CD do cabeçalho das magias', () => {
  const C = combates({ painel: [], sessoes: [] });
  const te = (t, extra = {}, cab) => j(C._testeDaHabilidade(Object.assign({ n: 'Golpe', t }, extra), cab));
  assert.deepEqual(te('Cospe fogo num cone: 6d6 pontos de dano de fogo e o alvo fica em chamas (Ref CD 19 reduz à metade).'),
    { s: 'reflexos', cd: 19, c: 'metade', r: 'reduz à metade', d: '6d6', ti: 'fogo', co: 'Em Chamas' });
  assert.deepEqual(te('O alvo fica abalado (Von 21 evita).'), { s: 'vontade', cd: 21, c: 'evita', r: 'evita', co: 'Abalado' }, '"Von 21" sem a palavra CD');
  assert.equal(te('Distrai um inimigo, que fica pasmo (Vont CD 16 evita e não pode ser alvo de novo).').cd, 16, '"Vont"');
  assert.deepEqual(te('A vítima é lançada e fica caída (Reflexo CD 24 reduz à metade e evita a condição caído). Sofre 2d6 pontos de dano de impacto.'),
    { s: 'reflexos', cd: 24, c: 'metade', r: 'reduz à metade e evita a condição caído', d: '2d6', ti: 'impacto', co: 'Caído' }, '"Reflexo" no singular');
  assert.deepEqual(te('Uma criatura fica atordoada por uma rodada (só uma vez por cena; Fort CD 26 evita).'),
    { s: 'fortitude', cd: 26, c: 'evita', r: 'evita', co: 'Atordoado' }, 'no meio de um parêntese maior');
  assert.deepEqual(te('Quem a vê precisa de um teste de Vontade (CD 29) ou fica fascinado.'), { s: 'vontade', cd: 29, c: '', r: 'ou fica fascinado', co: 'Fascinado' }, '"teste de X (CD n)"');
  assert.deepEqual(te('Seres a até 9m ficam apavorados, Vontade CD 31 evita.'), { s: 'vontade', cd: 31, c: 'evita', r: 'evita', co: 'Apavorado' });
  assert.equal(te('Recebe +2 em Reflexos, Fortitude e Vontade.'), null, 'bônus em resistência não é teste');
  assert.equal(te('Quando sofre um efeito que permite um teste de Reflexos para reduzir o dano à metade, não sofre nada.'), null, 'a Evasão só descreve');
  assert.equal(te('Ganha (Fortitude +5) contra venenos.'), null);
  assert.equal(te('Causa 3d6 pontos de dano de veneno ácido (Fort CD 15 evita).').ti, undefined, 'tipo fora da lista não entra');
});

test('🎯 a CD das magias: o cabeçalho, a segunda CD das marcadas com * e o "+2 na CD de"', () => {
  const C = combates({ painel: [], sessoes: [] });
  //  no bloco das magias (o quarto argumento): sem linha própria, vale o cabeçalho
  const mg = (n, t, cab) => j(C._testeDaHabilidade({ n, t, mg: true }, cab, '', true));
  assert.equal(mg('Raio', 'Causa 4d8 pontos de dano de frio (Fortitude reduz à metade).', 'Lança magias como um mago de 7º nível (CD 26, 28 para necromancia*)').cd, 26);
  assert.equal(mg('Toque Sombrio*', 'Causa 5d6 pontos de dano de trevas (Fortitude reduz à metade).', 'Lança magias como um mago de 7º nível (CD 26, 28 para necromancia*)').cd, 28);
  assert.equal(mg('Medo*', 'Ficam apavorados (Von reduz para abalado).', 'Como uma bruxa de 9º nível (CD 24). Foco: +2 na CD de encantamento* e necromancia*').cd, 26);
  assert.equal(mg('Medo', 'Ficam apavorados (Von reduz para abalado).', 'Como uma bruxa de 9º nível (CD 24). Foco: +2 na CD de encantamento*').cd, 24, 'sem *, a CD de base');
  assert.deepEqual(mg('Fantoche*', 'Controla o corpo de um alvo; ele faz um teste de Fortitude no início dos turnos dele.', 'CD 20'), { s: 'fortitude', cd: 20, c: '' }, 'a magia que diz "teste de X" sem CD');
  assert.deepEqual(mg('Enfraquecer', 'Os alvos ficam exaustos (Fort reduz para fatigado).', ''), { s: 'fortitude', cd: null, c: '', r: 'reduz para fatigado', co: 'Exausto' }, 'sem cabeçalho: a CD fica para o mestre');
  assert.equal(j(C._testeDaHabilidade({ n: 'Teia', t: 'Ficam enredados (Ref evita).' }, 'CD 30')).cd, null, 'habilidade comum não pega a CD das magias');
});

test('🎯 habilidadesDaCriatura leva o teste junto (o Owlbear escolhe os campos e não o recebe)', () => {
  const cr = criatura('m', 'Mantícora', ['40', '40'], { ataques: 'Corpo a Corpo Garras +14 (2d6+6).<br>Cauda Farpada (Padrão) Dispara espinhos: 4d6 pontos de dano de perfuração em uma criatura em alcance curto (Ref CD 21 reduz à metade).<br>Faro Apurado O bicho sente o cheiro de presas a até trinta metros.' });
  const C = combates({ painel: ['m'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [cr] }] }] });
  const habs = j(C.daCriatura('m').ficha.habilidades);
  assert.deepEqual(habs.map(h => [h.n, h.te || null]), [
    ['Cauda Farpada', { s: 'reflexos', cd: 21, c: 'metade', r: 'reduz à metade', d: '4d6', ti: 'perfuração' }],
    ['Faro Apurado', null],
  ]);
});

test('🐉 o pedido do teste: quem rola, o que o passo 3 traz e a nota', () => {
  const cr = { nome: 'Mantícora' };
  const h = { n: 'Cauda Farpada', te: { s: 'reflexos', cd: 21, c: 'metade', r: 'reduz à metade', d: '4d6', ti: 'perfuração' } };
  const jogador = { k: 'f:f-a', t: 'f', id: 'f-a', nome: 'Aria', defesa: 18 };
  let p = j(V._pedidoDoTeste(cr, h, jogador));
  assert.deepEqual([p.teste, p.cd, p.motivo, p.alvos], ['pericia:reflexos', 21, 'Mantícora — Cauda Farpada', ['f-a']]);
  assert.deepEqual(p.sugestao, { dano: '4d6', tipo: 'perfuração', falhou: '1', passou: '0.5', cond: '', condQuem: 'falhou' });
  assert.match(p.nota, /Reflexos CD 21 \(reduz à metade\)\. Quando rolarem, o passo 3 já vem com 4d6 de perfuração, e quem passa sofre metade/);
  const area = j(V._pedidoDoTeste(cr, Object.assign({}, h, { ar: 'h1' }), jogador));
  assert.deepEqual(area.alvos, [], 'na área, o mestre marca quem está dentro');
  assert.match(area.nota, /\. Tem área: marque quem está dentro \(o 🦉 Owlbear mostra\)\. Quando rolarem/);
  assert.doesNotMatch(p.nota, /Tem área/);
  assert.deepEqual(j(V._pedidoDoTeste(cr, h, { k: 'c:x', t: 'c', id: 'x' })).alvos, [], 'criatura não rola pelo Controlador');
  p = j(V._pedidoDoTeste(cr, { n: 'Olhar', te: { s: 'vontade', cd: null, c: 'evita', co: 'Abalado' } }, null));
  assert.equal(p.sugestao.passou, '0'); assert.equal(p.sugestao.cond, 'Abalado');
  assert.match(p.nota, /Vontade — o livro não dá a CD, escreva/);
  assert.equal(j(V._pedidoDoTeste(cr, { n: 'Grito', te: { s: 'vontade', cd: 15, c: '', r: 'reduz para abalado', co: 'Apavorado' } }, null)).sugestao.passou, '0', 'sem dano, quem passa não sofre nada');
});

test('🐉 o 🎯 da habilidade: botão numa mesa ao vivo, selo fora dela', () => {
  const base = cr({ ficha: { defesa: 17, ataques: [], habilidades: [{ n: 'Cauda Farpada', m: 'Padrão', t: '…', te: { s: 'reflexos', cd: 21, c: 'metade', d: '4d6', ti: 'perfuração' } }] } });
  assert.match(V._htmlPainel(opcoes({ cr: base, podeTeste: true })), /<button[^>]*data-vc="teste" data-i="0"[\s\S]*?title="Pedir o teste pelo 🎯 Controlador: Reflexos CD 21 · quem falha: 4d6 de perfuração">🎯 Ref CD 21<\/button>/);
  const fora = V._htmlPainel(opcoes({ cr: base, podeTeste: false }));
  assert.doesNotMatch(fora, /data-vc="teste"/);
  assert.match(fora, /<span class="vc-selo vc-selo--teste"[^>]*>🎯 Ref CD 21<\/span>/);
});

test('🎯 o Controlador preenchido: o passo 2, e o passo 3 do lote novo com a sugestão (e com o que o mestre digitar)', () => {
  const agora = Date.now();
  const M = disparos({ mestre: true, dados: { 'mesas/m/disparos': { ana: { d1: { tipo: 'rolagem', lote: 'L1', em: agora, fichaId: 'f-a', fichaNome: 'Aria', alvo: { rotulo: 'Reflexos' }, motivo: 'x' } } } } });
  //  um controlador de mentira: só os campos que o preencher e o pedir leem
  const foco = [];
  const campo = (id, v) => ({ id, value: v, hidden: true, textContent: '', checked: false, focus() { foco.push(id); } });
  const f = { '#gdTeste': Object.assign(campo('gdTeste', 'pericia:vontade'), { options: [{ value: 'pericia:reflexos' }, { value: 'pericia:vontade' }] }),
    '#gdCd': campo('gdCd', ''), '#gdMotivo': campo('gdMotivo', ''), '#gdRecado': campo('gdRecado', ''), '#gdRevelar': campo('gdRevelar', ''), '#gdPedir': campo('gdPedir', '') };
  const cbs = [Object.assign(campo('cb-a', 'f-a'), { dataset: { uid: 'ana', nome: 'Aria' } }), Object.assign(campo('cb-b', 'f-b'), { dataset: { uid: 'bia', nome: 'Bia' } })];
  const ov = { querySelector: s => s === '[data-gd-alvo]:checked' ? cbs.find(c => c.checked) || null : s === '[data-gd-alvo]' ? cbs[0] : f[s] || null,
    querySelectorAll: s => s === '[data-gd-alvo]:checked' ? cbs.filter(c => c.checked) : s === '[data-gd-alvo]' ? cbs : [] };
  const pre = { teste: 'pericia:reflexos', cd: 21, motivo: 'Mantícora — Cauda Farpada', de: 'Mantícora — Cauda Farpada', alvos: ['f-b'], nota: '🐉 nota',
    sugestao: { dano: '4d6', tipo: 'perfuração', falhou: '1', passou: '0', cond: 'Em Chamas', condQuem: 'falhou' } };
  M.D._preencher(ov, pre);
  assert.deepEqual([f['#gdTeste'].value, f['#gdCd'].value, f['#gdMotivo'].value, cbs.map(c => c.checked), f['#gdRecado'].textContent, f['#gdRecado'].hidden],
    ['pericia:reflexos', '21', 'Mantícora — Cauda Farpada', [false, true], '🐉 nota', false]);
  assert.deepEqual(foco, ['gdPedir'], 'tudo pronto: o foco no 🎲 Pedir');
  M.D._pedir(ov);
  const [caminho, patch] = M.db.escritas.at(-1);
  assert.equal(caminho, 'mesas/m');
  const lote = Object.values(patch).find(x => x && x.lote).lote;
  assert.deepEqual(j(M.D._sugestoes[lote]), { dano: '4d6', tipo: 'perfuração', falhou: '1', passou: '0', cond: 'Em Chamas', condQuem: 'falhou', de: 'Mantícora — Cauda Farpada' });
  //  o passo 3 do lote que já existe (L1), com uma sugestão guardada
  M.D._sugestoes.L1 = { de: 'Mantícora — Cauda Farpada', dano: '4d6', tipo: 'perfuração', falhou: '1', passou: '0', cond: 'Em Chamas', condQuem: 'todos', turnoDado: '1d6', turnos: '2' };
  const h = M.D._htmlRespostas();
  assert.match(h, /🐉 Sugerido por Mantícora — Cauda Farpada: confira antes de aplicar/);
  assert.match(h, /data-gd-dano[^>]*value="4d6"/);
  assert.match(h, /<option selected>perfuração<\/option>/);
  assert.match(h, /data-gd-passou[^>]*><option value="0.5">metade<\/option><option value="0" selected>nada<\/option>/);
  assert.match(h, /<option value="Em Chamas" selected>Em Chamas<\/option>/);
  assert.match(h, /<option value="todos" selected>todos que rolaram<\/option>/);
  assert.match(h, /data-gd-turno-dado[^>]*value="1d6"/);
  assert.match(h, /data-gd-turnos[^>]*value="2"/);
  //  o mestre trocou o motivo: o pedido novo já não é a habilidade, e vai sem sugestão
  f['#gdMotivo'].value = 'outra coisa'; M.D._pedir(ov);
  const lote2 = Object.values(M.db.escritas.at(-1)[1]).find(x => x && x.lote).lote;
  assert.equal(M.D._sugestoes[lote2], undefined);
});

//  Uma ficha inventada, no formato do livro (texto nosso, não do livro).
const FICHA_MAGO = [
  'Mago de Batalha de Teste ND 6',
  'Humanoide (humano) Médio',
  'Iniciativa +5, Percepção +3',
  'Defesa 20, Fort +5, Ref +7, Von +10',
  'Pontos de Vida 60',
  'Deslocamento 9m (6q)',
  'Pontos de Mana 40',
  'Corpo a Corpo Cajado +9 (1d6+2).',
  'Magias Ampliadas As magias do mago que causam dano rolam um dado a mais (já contado).',
  'Magias Como um mago de 9º nível (CD 24).',
  '• Bola de Fogo (Padrão, 6 PM) Uma explosão numa esfera de 6m causa 7d6 pontos de dano de fogo (Ref reduz à metade).',
  '• Escudo Arcano (Reação, 1 PM) O mago recebe +5 na Defesa contra um ataque.',
  'For 0, Des 2, Con 1, Int 5, Sab 1, Car 0',
  'Perícias Misticismo +14.',
  'Tesouro Padrão.',
].join('\n');

test('📜 o cabeçalho das magias é o último "Magias" antes da lista (a habilidade "Magias Ampliadas" não é cabeçalho)', () => {
  const C = combates({ painel: [], sessoes: [] });
  const cr = C.__monstros.lerFicha(FICHA_MAGO).cr;
  assert.equal(cr.magiasCab, 'Como um mago de 9º nível (CD 24)');
  assert.match(String(cr.ataques), /Magias Ampliadas As magias do mago/, 'a habilidade fica com as habilidades');
  assert.doesNotMatch(String(cr.magias), /Magias Ampliadas|Como um mago/);
  assert.match(String(cr.magias), /^• Bola de Fogo/);
});

test('🎯 o item com marcador herda a CD da linha que abre a lista (e a lista de armas não pega a CD das magias)', () => {
  const lista = criatura('k', 'Colosso', ['900', '900'], { magiasCab: 'Como um clérigo de 10º nível (CD 30)', ataques: [
    'Truques Ninjas O colosso pode lançar as magias simuladas a seguir como um conjurador de 12º nível (CD 37).',
    '• Teia (Padrão, 4 PM) Um cubo de 6m de terreno difícil em alcance curto; quem está dentro fica enredado (Ref evita).',
    'Arsenal A cada rodada, o colosso escolhe uma das armas a seguir.',
    '• Canhão (mosquete, 4d12+20). Quem está perto da explosão sofre 6d6 pontos de dano de fogo (Ref reduz à metade).',
    'Recarga (movimento).',
    '• Martelo (martelo de guerra, 6d6+30). Quem é atingido fica caído (Fort evita).',
  ].join('<br>') });
  const C = combates({ painel: ['k'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [lista] }] }] });
  const te = Object.fromEntries(j(C.daCriatura('k').ficha.habilidades).filter(h => h.te).map(h => [h.n, h.te.cd]));
  assert.deepEqual(te, { Teia: 37, Canhão: null, Martelo: null }, 'a "Recarga" solta não troca a mãe; o Arsenal não fala de magia');
  //  o mesmo, no bloco das magias: sem linha própria, vale o cabeçalho
  const mago = criatura('m', 'Mago', ['60', '60'], { magiasCab: 'Como um mago de 9º nível (CD 24, 26 para evocação*)', magiasAtivo: true,
    magias: '• Bola de Fogo* (Padrão, 6 PM) Causa 7d6 pontos de dano de fogo numa esfera (Ref reduz à metade).<br>• Raio (Padrão, 3 PM) Causa 4d6 pontos de dano de eletricidade numa linha (Ref reduz à metade).' });
  const C2 = combates({ painel: ['m'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [mago] }] }] });
  assert.deepEqual(j(C2.daCriatura('m').ficha.habilidades).map(h => [h.n, h.te.cd]), [['Bola de Fogo*', 26], ['Raio', 24]]);
});
