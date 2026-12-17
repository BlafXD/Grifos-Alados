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
function painel(comMira) {
  const window = { GA_esc: escHtml, GA_guardar() { return true; } };
  for (const arq of ['vez-criatura.js'].concat(comMira ? ['mira-criatura.js'] : [])) vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js', arq), 'utf8'), {
    window, console, localStorage: { getItem: () => null },
    document: { readyState: 'complete', addEventListener() {} },
  }, { filename: arq });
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
  assert.deepEqual(lista[1].inv, [{ dado: '1d4+1', nome: 'lacaios', mod: 3, hab: 'Chamar Lacaios' }], '🐾 37d: o nome da habilidade vai junto');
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
    { s: 'fortitude', cd: 26, c: 'evita', r: 'evita', co: 'Atordoado', cs: [{ c: 'Atordoado', t: '1' }] }, 'no meio de um parêntese maior; o tempo da condição vem junto (17/12)');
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
  assert.deepEqual(mg('Enfraquecer', 'Os alvos ficam exaustos (Fort reduz para fatigado).', ''), { s: 'fortitude', cd: null, c: '', r: 'reduz para fatigado', co: 'Exausto', cp: 'Fatigado' }, 'sem cabeçalho: a CD fica para o mestre; `cp` é a condição de quem passa (17/12)');
  //  🦉 (12/12/2026) a ÁREA do mapa lê com o mesmo leitor: teste escrito por extenso, CD e condição
  const ar = (l, mag, cab) => j(C._areaDaLinha(l, mag, cab));
  let a = ar('Sopro (Padrão) O dragão sopra um cone de 9m. Criaturas na área sofrem 6d12 pontos de dano de fogo e ficam em chamas (Ref CD 25 reduz à metade e evita a condição).');
  assert.deepEqual([a.a, a.d, a.ti, a.r, a.cd, a.co], ['cone de 9m', '6d12', 'fogo', 'Reflexos reduz à metade e evita a condição', 25, 'Em Chamas']);
  a = ar('Explosão (Padrão) Numa esfera com 6m de raio, todos sofrem 4d6 pontos de dano de fogo (Ref CD 20 reduz à metade). O corcel fica imóvel.');
  assert.deepEqual([a.r, a.co], ['Reflexos reduz à metade', undefined], 'a condição de OUTRO não vai: a frase do teste só fala da metade');
  assert.equal(ar('Onda (Padrão) Cone de 9m, 2d6 pontos de dano de frio.').co, undefined);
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

test('🎯 o «Mirar» do painel da vez: um botão só, em tudo que o leitor entende, com ou sem mesa ao vivo (17/12)', () => {
  const M = painel(true), habs = [
    { n: 'Cauda Farpada', m: 'Padrão', t: '…', te: { s: 'reflexos', cd: 21, c: 'metade', d: '4d6', ti: 'perfuração' } },
    { n: 'Nuvem', m: 'Padrão, 3 PM', t: '…', ar: 'h1', pm: 3 },
    { n: 'Faro', t: 'Sente cheiros de longe.' },
    { n: 'Pele Dura', m: 'Livre, 2 PM', t: 'Endurece.', pm: 2 },
  ];
  const h = M._htmlPainel(opcoes({ cr: cr({ ficha: { defesa: 17, pm: { atual: 9, max: 9 }, ataques: [], habilidades: habs } }) }));
  assert.deepEqual([...h.matchAll(/data-vc="mirar" data-i="(\d+)"/g)].map(x => x[1]), ['0', '1'], 'o teste e a área ganham o botão; o faro e a pele, não');
  assert.match(h, /title="Reflexos CD 21 · quem falha: 4d6 de perfuração\. Escolha quem é pego[^"]*">Mirar · Ref CD 21<\/button>/);
  assert.deepEqual([...h.matchAll(/data-vc="pm" data-i="(\d+)"/g)].map(x => x[1]), ['3'], 'quem mira já gasta o PM: o 🔥 sobra só na que não mira');
  assert.doesNotMatch(h, /📍 área|data-vc="teste"/, 'o selo e o 🎯 de antes viraram o «Mirar»');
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

// ═══ ⟳ 37c: RECARGA E USOS LIMITADOS ═══════════════════════════════
//  Textos escritos aqui, no formato do livro (não copiados dele).
test('⟳ o limite: as formas da Recarga e do "N vez(es) por" da própria criatura', () => {
  const C = combates({ painel: [], sessoes: [] });
  const li = t => j(C._limite({ n: 'X', t }));
  assert.deepEqual(li('Cospe ácido num cone (Ref CD 20 reduz à metade). Recarga (movimento).'), { k: 'recarga', acao: 'movimento' });
  assert.deepEqual(li('Golpe que racha o chão. Recarga (padrão).'), { k: 'recarga', acao: 'padrão' });
  assert.deepEqual(li('Dispara a bombarda. Recarga (movimento, apenas com a fornalha fria).'), { k: 'recarga', acao: 'movimento', obs: 'apenas com a fornalha fria' });
  assert.deepEqual(li('Chama 1d4 guardas. Recarga (1d4 rodadas).'), { k: 'rodadas', dado: '1d4' });
  assert.deepEqual(li('Uiva e os aliados avançam. Recarga (derrubar um inimigo).'), { k: 'cond', txt: 'derrubar um inimigo' });
  assert.deepEqual(li('Uma vez por rodada, o bandido causa +2d6 pontos de dano.'), { k: 'vezes', n: 1, por: 'rodada' });
  assert.deepEqual(li('O mago ganha +2 na Defesa e, duas vezes por rodada, quando sofre um ataque, rebate o golpe.'), { k: 'vezes', n: 2, por: 'rodada' }, 'entre vírgulas');
  assert.deepEqual(li('Abençoa os aliados em alcance curto. Esta habilidade só pode ser usada uma vez por cena.'), { k: 'vezes', n: 1, por: 'cena' }, 'dito do uso');
  assert.deepEqual(li('Lança magias como um clérigo (CD 30, limite 10 PM) e pode lançar Chama Sagrada uma vez por rodada como ação livre.'), { k: 'vezes', n: 1, por: 'rodada' }, 'o parêntese já fechou');
  assert.deepEqual(li('Uma nuvem cobre a área. Além disso, uma vez por turno, ele pode gastar uma ação de movimento para trovejar.'), { k: 'vezes', n: 1, por: 'turno' });
  assert.deepEqual(li('Uma vez por dia, o ente desperta uma árvore.'), { k: 'vezes', n: 1, por: 'dia' });
  //  o que limita o ALVO, ou conta por alvo: não é da criatura
  assert.equal(li('O alvo fica atordoado (Fort CD 20 evita). Uma criatura só pode ser alvo desta habilidade uma vez por cena.'), null);
  assert.equal(li('Uma criatura fica atordoada por 1 rodada (apenas uma vez por cena; Fort CD 19 evita).'), null);
  assert.equal(li('O golem pode usar esta habilidade uma vez por rodada contra cada criatura.'), null);
  assert.equal(li('Passa por cima de todos, causando 10d6 pontos de dano (uma vez por rodada por criatura, Ref CD 30 reduz à metade).'), null);
  assert.equal(li('Recebe +2 em Fortitude e já salvou o dono mais de uma vez.'), null);
});

test('⟳ a linha "Recarga (…)" fecha a habilidade de cima (não vira uma habilidade "Recarga")', () => {
  const golem = criatura('g', 'Golem', ['90', '90'], { ataques: [
    'Corpo a Corpo Pancada +20 (2d10+12).',
    'Sopro Tóxico (Padrão) Uma nuvem de gás em um cubo de 3m: quem está dentro perde 6d12 PV (Fort CD 30 reduz à metade).',
    'Recarga (movimento), veneno.',
    'Imunidade a Magia O golem ignora magias que permitem resistência.',
  ].join('<br>') });
  const C = combates({ painel: ['g'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [golem] }] }] });
  const habs = j(C.daCriatura('g').ficha.habilidades);
  assert.deepEqual(habs.map(h => h.n), ['Sopro Tóxico', 'Imunidade a Magia']);
  assert.match(habs[0].t, /reduz à metade\)\. Recarga \(movimento\), veneno\.$/);
  assert.deepEqual(habs[0].li, { k: 'recarga', acao: 'movimento' });
});

test('⟳ usar, recarregar e o estado ao longo das rodadas; o 🧹 Fim da cena tira tudo menos o "por dia"', () => {
  const luta = { rodada: 2, turno: '9:2:a' };
  const ser = criatura('s', 'Serpe', ['80', '80'], { ataques: [
    'Sopro (Padrão) Um cone de fogo (Ref CD 25 reduz à metade). Recarga (movimento).',
    'Chamar Ninhada (Padrão) Chama 1d4 filhotes. Recarga (1d4 rodadas).',
    'Bote Uma vez por rodada, a serpe morde de novo quem errou o ataque nela.',
    'Escamas Ágeis O couro desvia golpes e, duas vezes por rodada, quando sofre um ataque, ela rola de novo a Defesa.',
    'Rugido Ancestral (Padrão) Os aliados recebem +2 nos ataques. Esta habilidade só pode ser usada uma vez por cena.',
    'Despertar (Completa) O vulcão acorda. Uma vez por dia, a serpe abre uma fenda de lava.',
    'Fúria Faminta (Livre) A serpe ataca duas vezes. Recarga (matar uma criatura).',
  ].join('<br>') });
  const cena = { nome: 'c', criaturas: [ser] };
  const C = combates({ painel: ['s'], sessoes: [{ mesa: '', cenas: [cena] }] },
    { GA_Iniciativa: { rodadaAtual: () => luta.rodada, turnoChave: () => luta.turno }, GA_Dados: { avaliar: () => ({ total: 3 }) } });
  const est = () => Object.fromEntries(j(C.usosDe('s')).map(u => [u.i, u]));
  assert.deepEqual(j(C.usosDe('s')).map(u => [u.i, u.livre]), [[0, true], [1, true], [2, true], [3, true], [4, true], [5, true], [6, true]]);
  //  Recarga (ação): descarrega e só volta no ⟳
  assert.equal(C.usar('s', 0), '⟳ Sopro: descarregada — recarregar gasta uma ação de movimento');
  assert.equal(est()[0].livre, false);
  assert.equal(C.usar('s', 0), '⟳ Sopro já estava descarregada');
  assert.equal(C.recarregar('s', 0), '⟳ Sopro: recarregada (a ação de movimento)');
  assert.equal(est()[0].livre, true);
  //  Recarga (1d4 rodadas): rola e volta sozinha na rodada certa
  assert.equal(C.usar('s', 1), '⟳ Chamar Ninhada: volta em 1d4 = 3 rodadas (na rodada 5)');
  assert.deepEqual(est()[1], { i: 1, livre: false, ate: 5 });
  luta.rodada = 4; assert.equal(est()[1].livre, false);
  luta.rodada = 5; assert.equal(est()[1].livre, true);
  //  uma vez por rodada: volta sozinha na rodada seguinte
  assert.equal(C.usar('s', 2), '✓ Bote: usada nesta rodada');
  assert.deepEqual(est()[2], { i: 2, livre: false, usadas: 1 });
  luta.rodada = 6; assert.deepEqual(est()[2], { i: 2, livre: true, usadas: 0 });
  //  duas vezes por rodada: conta
  assert.equal(C.usar('s', 3), '✓ Escamas Ágeis: 1 de 2 nesta rodada');
  assert.deepEqual(est()[3], { i: 3, livre: true, usadas: 1 });
  assert.equal(C.usar('s', 3), '✓ Escamas Ágeis: 2 de 2 nesta rodada');
  assert.equal(est()[3].livre, false);
  //  por cena e por dia: ficam
  assert.equal(C.usar('s', 4), '✓ Rugido Ancestral: usada nesta cena');
  assert.equal(C.usar('s', 5), '✓ Despertar: usada hoje');
  assert.equal(C.usar('s', 6), '⟳ Fúria Faminta: descarregada — recarrega quando: matar uma criatura');
  luta.rodada = 9;
  assert.deepEqual([4, 5, 6].map(i => est()[i].livre), [false, false, false]);
  //  🧹 o fim da cena
  C._fimDaCena(cena);
  assert.deepEqual(Object.keys(ser.usos), ['n:despertar'], 'só o "por dia" fica');
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(i => est()[i].livre), [true, true, true, true, true, false, true]);
  assert.equal(C.recarregar('s', 5), '↺ Despertar: a marca saiu');
  assert.equal(ser.usos, undefined, 'sem marca, o campo some');
  assert.equal(C.recarregar('s', 5), null);
});

//  ⟳ (12/12/2026, ideia 51) o uso pelo NOME: é o que o mapa do Owlbear sabe da área
test('⟳ o mapa marca e recarrega pelo nome — o da área ou o da habilidade; o card lista o que não está pronto', () => {
  const luta = { rodada: 2, turno: '9:2:a' };
  const drag = criatura('d', 'Dragão', ['80', '80'], { ataques: [
    'Sopro Gélido (Padrão) Todas as criaturas em um cone de 9m sofrem 6d12 pontos de dano de frio (Ref CD 25 reduz à metade). Recarga (movimento).',
    'Rugido (Padrão) Os aliados recebem +2 nos ataques. Esta habilidade só pode ser usada uma vez por cena.',
    'Chamar Ninhada (Padrão) Chama 1d4 filhotes. Recarga (1d4 rodadas).',
    'Couro Duro O dragão ignora o primeiro golpe.',
  ].join('<br>') });
  const C = combates({ painel: ['d'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [drag] }] }] },
    { GA_Iniciativa: { rodadaAtual: () => luta.rodada, turnoChave: () => luta.turno }, GA_Dados: { avaliar: () => ({ total: 3 }) } });
  const areas = j(C.emCombate()[0].areas);
  assert.deepEqual(areas.map(a => a.n), ['Sopro Gélido']);
  assert.equal(C._blocoNaoProntas(drag, ''), '', 'tudo pronto: nada no card');
  assert.equal(C.usarPeloNome('d', 'Sopro Gélido'), '⟳ Sopro Gélido: descarregada — recarregar gasta uma ação de movimento');
  assert.equal(C.usarPeloNome('d', 'rugido'), '✓ Rugido: usada nesta cena', 'sem maiúscula nem acento');
  C.usarPeloNome('d', 'Chamar Ninhada');
  assert.equal(C.usarPeloNome('d', 'Couro Duro'), null, 'sem limite: nada a marcar');
  assert.equal(C.usarPeloNome('d', 'Mordida'), null); assert.equal(C.usarPeloNome('d', ''), null); assert.equal(C.usarPeloNome('zz', 'Rugido'), null);
  //  o resumo curto que vai ao mapa: o limite, o porquê e o rótulo do ⟳
  const hs = C.daCriatura('d').ficha.habilidades, us = () => j(C.usosDe('d'));
  const curto = i => j(C.usoCurto(hs[i], us().find(u => u.i === i)));
  assert.deepEqual([0, 1, 2, 3].map(curto), [
    { lm: 'recarga: movimento', u: 'descarregada', rc: '⟳ Recarregar (movimento)' },
    { lm: '1×/cena', u: 'já usada nesta cena', rc: '↺ Tirar a marca' },
    { lm: 'recarga: 1d4 rodadas', u: 'volta na rodada 5', rc: '⟳ Recarregar' }, null]);
  const h = C._blocoNaoProntas(drag, 'data-c="d"');
  assert.equal([...h.matchAll(/data-acao="recarregar-hab" data-c="d" data-i="(\d)"/g)].map(m => m[1]).join(), '0,1,2');
  assert.match(h, /<strong>Sopro Gélido<\/strong> descarregada[\s\S]*?>⟳ Recarregar \(movimento\)<\/button>/);
  //  ⟳ volta
  assert.equal(C.recarregarPeloNome('d', 'Sopro Gélido'), '⟳ Sopro Gélido: recarregada (a ação de movimento)');
  assert.equal(C.recarregarPeloNome('d', 'Sopro Gélido'), null, 'já estava pronta');
  assert.deepEqual(curto(0), { lm: 'recarga: movimento', u: '', rc: '⟳ Recarregar (movimento)' });
  luta.rodada = 5;
  assert.equal(curto(2).u, '', 'a de rodadas volta sozinha');
});

//  (15/12/2026) achado no navegador: o uso marcado pelo painel 🐉 ou pelo mapa
//  só gravava — a linha ⟳ do card ficava de fora até outra coisa redesenhar, e o
//  Owlbear esperava a rede de segurança de 5 s. Marcar e recarregar avisam já.
test('⟳ usar e recarregar avisam quem ouve o Combates (o card e o Owlbear), pelo índice e pelo nome', () => {
  const drag = criatura('d', 'Dragão', ['80', '80'], { ataques: [
    'Sopro Gélido (Padrão) Um cone de frio (Ref CD 25 reduz à metade). Recarga (movimento).',
    'Couro Duro O dragão ignora o primeiro golpe.',
  ].join('<br>') });
  const C = combates({ painel: ['d'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [drag] }] }] },
    { GA_Iniciativa: { rodadaAtual: () => 2, turnoChave: () => '9:2:a' } });
  let avisos = 0;
  C.aoMudar(() => { avisos++; });
  C.usar('d', 0);
  assert.equal(avisos, 1, 'usar pelo painel 🐉 avisa');
  C.usar('d', 0);
  assert.equal(avisos, 1, 'já estava descarregada: nada mudou, nada a avisar');
  C.recarregar('d', 0);
  assert.equal(avisos, 2, 'recarregar avisa');
  C.usarPeloNome('d', 'Sopro Gélido'); C.recarregarPeloNome('d', 'Sopro Gélido');
  assert.equal(avisos, 4, 'o mapa (pelo nome) também');
  C.usarPeloNome('d', 'Couro Duro'); C.recarregar('d', 0);
  assert.equal(avisos, 4, 'sem limite, ou já pronta: nada');
});

test('⟳ o painel: o selo de uso em cada estado, o tom de gasta e as descarregadas no começo do turno', () => {
  const habs = [
    { n: 'Sopro', m: 'Padrão', t: '…', li: { k: 'recarga', acao: 'movimento' } },
    { n: 'Chamar', m: 'Padrão', t: '…', li: { k: 'rodadas', dado: '1d4' } },
    { n: 'Bote', m: '', t: '…', li: { k: 'vezes', n: 1, por: 'rodada' } },
    { n: 'Escamas', m: '', t: '…', li: { k: 'vezes', n: 2, por: 'rodada' } },
    { n: 'Rugido', m: '', t: '…', li: { k: 'vezes', n: 1, por: 'cena' } },
    { n: 'Fúria', m: '', t: '…', li: { k: 'cond', txt: 'matar uma criatura' } },
  ];
  const base = cr({ ficha: { defesa: 17, ataques: [], habilidades: habs } });
  let h = V._htmlPainel(opcoes({ cr: base, usos: [] }));
  assert.match(h, /data-vc="usar" data-i="0"[\s\S]*?>⟳ recarga: movimento<\/button>/);
  assert.match(h, /data-vc="usar" data-i="1"[\s\S]*?>⟳ recarga: 1d4 rodadas<\/button>/);
  assert.match(h, /data-vc="usar" data-i="2" aria-pressed="false"[\s\S]*?>○ 1×\/rodada<\/button>/);
  assert.match(h, /data-vc="usar" data-i="5"[\s\S]*?Recarga: matar uma criatura\.[\s\S]*?>⟳ recarga<\/button>/);
  assert.doesNotMatch(h, /Descarregadas/);
  h = V._htmlPainel(opcoes({ cr: base, usos: [
    { i: 0, livre: false }, { i: 1, livre: false, ate: 5 }, { i: 2, livre: false, usadas: 1 },
    { i: 3, livre: true, usadas: 1 }, { i: 4, livre: false, usadas: 1 }, { i: 5, livre: false } ] }));
  assert.match(h, /<li class="vc-hab vc-hab--gasta">[\s\S]*?Sopro/);
  assert.match(h, /data-vc="recarregar" data-i="0"[\s\S]*?>⟳ Recarregar \(movimento\)<\/button>/);
  assert.match(h, /data-vc="recarregar" data-i="1"[\s\S]*?Clique para recarregar agora\.[\s\S]*?>⟳ volta na rodada 5<\/button>/);
  assert.match(h, /data-vc="recarregar" data-i="2" aria-pressed="true"[\s\S]*?Na próxima rodada ela volta sozinha\.[\s\S]*?>✓ 1×\/rodada<\/button>/);
  assert.match(h, /data-vc="usar" data-i="3" aria-pressed="false"[\s\S]*?já foram 1 de 2[\s\S]*?>◐ 1\/2 rodada<\/button>/);
  assert.match(h, /data-vc="recarregar" data-i="4" aria-pressed="true"[\s\S]*?O 🧹 Fim da cena \(no pé da cena, no Combates\) libera\./);
  //  o começo do turno lembra só as de Recarga (o "por rodada/cena" não pede nada)
  const comeco = h.slice(h.indexOf('Começo do turno'), h.indexOf('<h3 class="vc-tit">Habilidades'));
  assert.match(comeco, /⟳ <strong>Descarregadas<\/strong>/);
  assert.deepEqual([...comeco.matchAll(/data-vc="ver-hab" data-i="(\d)"/g)].map(m => m[1]), ['0', '1', '5']);
});

test('⟳ o mesmo nome, uma linha no Descarregadas: o quadro comum do grupo repete o «Sopro» da ficha (as duas dividem a marca)', () => {
  const habs = [
    { n: 'Sopro', m: 'Padrão', t: 'o da ficha', li: { k: 'recarga', acao: 'movimento' } },
    { n: 'Aura', m: '', t: '…' },
    { n: 'Sopro', m: 'Padrão', t: 'o do quadro comum', li: { k: 'recarga', acao: 'movimento' } },
  ];
  const h = V._htmlPainel(opcoes({ cr: cr({ ficha: { defesa: 17, ataques: [], habilidades: habs } }), usos: [{ i: 0, livre: false }, { i: 2, livre: false }] }));
  const comeco = h.slice(h.indexOf('Começo do turno'), h.indexOf('<h3 class="vc-tit">Habilidades'));
  assert.deepEqual([...comeco.matchAll(/data-vc="ver-hab" data-i="(\d)"/g)].map(m => m[1]), ['0'], 'fica a da própria ficha (a primeira)');
  assert.equal([...comeco.matchAll(/data-vc="recarregar"/g)].length, 1);
  //  na lista, cada uma continua com o seu botão (a marca é a mesma)
  const lista = h.slice(h.indexOf('<h3 class="vc-tit">Habilidades'));
  assert.deepEqual([...lista.matchAll(/data-vc="recarregar" data-i="(\d)"/g)].map(m => m[1]), ['0', '2']);
});

test('⟳ o 🎯 marca o uso quando o teste SAI (uma vez por Controlador aberto), não ao abrir', () => {
  const agora = Date.now();
  const M = disparos({ mestre: true, dados: { 'mesas/m/disparos': { ana: { d1: { tipo: 'rolagem', lote: 'L1', em: agora, fichaId: 'f-a', fichaNome: 'Aria', alvo: { rotulo: 'Reflexos' }, motivo: 'x' } } } } });
  const campo = (id, v) => ({ id, value: v, hidden: true, textContent: '', checked: false, focus() {} });
  const f = { '#gdTeste': Object.assign(campo('gdTeste', ''), { options: [{ value: 'pericia:reflexos' }] }), '#gdCd': campo('gdCd', ''),
    '#gdMotivo': campo('gdMotivo', ''), '#gdRecado': campo('gdRecado', ''), '#gdRevelar': campo('gdRevelar', ''), '#gdPedir': campo('gdPedir', '') };
  const cbs = [Object.assign(campo('cb-a', 'f-a'), { dataset: { uid: 'ana', nome: 'Aria' } })];
  const ov = { querySelector: s => s === '[data-gd-alvo]:checked' ? cbs.find(c => c.checked) || null : s === '[data-gd-alvo]' ? cbs[0] : f[s] || null,
    querySelectorAll: s => s === '[data-gd-alvo]:checked' ? cbs.filter(c => c.checked) : s === '[data-gd-alvo]' ? cbs : [] };
  let marcou = 0;
  M.D._preencher(ov, { teste: 'pericia:reflexos', cd: 20, motivo: 'Serpe — Sopro', de: 'Serpe — Sopro', alvos: ['f-a'], sugestao: { dano: '6d6' }, aoPedir: () => { marcou++; } });
  assert.equal(marcou, 0, 'abrir não conta');
  M.D._pedir(ov); M.D._pedir(ov);
  assert.equal(marcou, 1, 'o segundo grupo no mesmo sopro é o mesmo uso');
});

test('🧹 o botão do Fim da cena só aparece com marca que vale agora; os botões de uso dizem de qual habilidade são', () => {
  const luta = { rodada: 2, turno: 't2' };
  const ser = criatura('s', 'Serpe', ['80', '80'], { ataques: [
    'Sopro (Padrão) Um cone de fogo (Ref CD 25 reduz à metade). Recarga (movimento).',
    'Bote Uma vez por rodada, a serpe morde de novo quem errou o ataque nela.',
    'Despertar (Completa) O vulcão acorda. Uma vez por dia, a serpe abre uma fenda de lava.',
  ].join('<br>') });
  const cena = { nome: 'c', criaturas: [ser, criatura('k', 'Kobold', ['5', '5'])] };
  const C = combates({ painel: ['s'], sessoes: [{ mesa: '', cenas: [cena] }] }, { GA_Iniciativa: { rodadaAtual: () => luta.rodada, turnoChave: () => luta.turno } });
  const marcadas = () => j(C._marcasDaCena(cena).map(x => x.id));
  assert.deepEqual(marcadas(), []);
  C.usar('s', 1);
  assert.deepEqual(marcadas(), ['s']);
  luta.rodada = 3;
  assert.deepEqual(marcadas(), [], 'o "por rodada" da rodada passada já voltou');
  C.usar('s', 0);
  assert.deepEqual(marcadas(), ['s']);
  C.recarregar('s', 0);
  assert.deepEqual(marcadas(), []);
  C.usar('s', 2);
  assert.deepEqual(marcadas(), [], 'o "por dia" o 🧹 não tira: o botão não aparece por ele');
  assert.ok(ser.usos['n:despertar'], 'mas a marca está lá');
  //  o aria-label leva o nome (o "○ 1×/rodada" sozinho não diz de quem é)
  const h = V._htmlPainel(opcoes({ cr: cr({ ficha: { defesa: 17, ataques: [], habilidades: [
    { n: 'Sopro', m: 'Padrão', t: '…', li: { k: 'recarga', acao: 'movimento' } }, { n: 'Bote', m: '', t: '…', li: { k: 'vezes', n: 1, por: 'rodada' } }] } }),
    usos: [{ i: 0, livre: false }, { i: 1, livre: false, usadas: 1 }] }));
  assert.match(h, /aria-label="Recarregar Sopro \(ação de movimento\)"/);
  assert.match(h, /aria-label="Bote: já usada nesta rodada; tirar a marca"/);
  assert.match(V._htmlPainel(opcoes({ cr: cr({ ficha: { defesa: 17, ataques: [], habilidades: [{ n: 'Bote', m: '', t: '…', li: { k: 'vezes', n: 2, por: 'rodada' } }] } }), usos: [{ i: 0, livre: true, usadas: 1 }] })),
    /aria-label="Marcar uso de Bote \(2 vezes por rodada, já 1\)"/);
});


// ═══ 🐾 37d: O GRUPO DE CAPANGAS ═══════════════════════════════════
//  Fichas inventadas, no molde das que invocam capangas (não copiadas do livro).
const RATAZANAS = 'Chamar Ratazanas (Completa, 2 PM) O feiticeiro invoca 1d4+2 ratazanas em espaços desocupados em alcance curto. '
  + 'Elas agem a partir da próxima rodada dele, têm deslocamento 9m e podem gastar uma ação padrão para causar 1d4+1 pontos de dano de perfuração '
  + 'em uma criatura adjacente. As ratazanas têm For -2, Des 3, Defesa 14 e 1 PV, falham automaticamente em qualquer teste oposto ou de resistência '
  + 'e desaparecem quando mortas ou ao fim da cena.';

test('🐾 o capanga por inteiro: Defesa, dano, deslocamento e as notas do molde', () => {
  const C = combates({ painel: [], sessoes: [] });
  const cap = s => j(C._capangaDoTexto(s));
  assert.deepEqual(cap(RATAZANAS), { for: -2, defesa: 14, pv: 1, dano: '1d4+1', tipo: 'perfuração', desloc: 9, falham: true, somem: true });
  //  o enxame no lugar da ação; deslocamento com vírgula
  assert.deepEqual(cap('A rainha invoca 1d6 nuvens de vespas. Elas têm deslocamento 4,5m e a habilidade enxame (2d6+3, perfuração). '
    + 'As nuvens têm For -3, Des 5, Defesa 20 e 1 PV.'), { for: -3, defesa: 20, pv: 1, dano: '2d6+3', tipo: 'perfuração', enxame: true, desloc: 4.5 });
  //  sem dano por ação (obedecem a comandos) e com imunidade
  assert.deepEqual(cap('O mago invoca 2d4 golens de barro. Os golens têm deslocamento 6m, For 4, Des 1, Defesa 22, 1 PV, são imunes a dano, exceto de fogo, '
    + 'e falham automaticamente em qualquer teste de resistência ou oposto. Eles desaparecem quando morrem.'),
    { for: 4, defesa: 22, pv: 1, desloc: 6, falham: true, somem: true, imune: 'dano, exceto de fogo' });
  //  a linha de atributos de quem invoca ("For, Des, Con") não é a do capanga
  assert.deepEqual(cap('For 3, Des 2, Con 4, Int 1, Sab 2, Car 0'), {});
});

function cenaComFeiticeiro(extra) {
  const fei = criatura('f', 'Feiticeiro', ['30', '30'], { ataques: 'Cajado +5 (1d6).<br>' + RATAZANAS });
  const cena = { nome: 'Esgoto', criaturas: [fei] };
  const ini = { linhas: [], mortos: new Set(), rodada: 2, tirou: null,
    quantas: () => 4, rodadaAtual: () => ini.rodada,
    invocar(nome, n) { const ids = Array.from({ length: n }, (_, k) => 'r' + (k + 1)); ids.forEach((id, k) => ini.linhas.push({ id, nome: nome + ' ' + (k + 1) })); return ids; },
    combatentes: () => ini.linhas.map(l => ({ id: l.id, nome: l.nome, tipo: 'criatura', fichaId: '', uid: '', criaturaId: '', morto: ini.mortos.has(l.id) })),
    marcarMorto(id, sim) { if (!ini.linhas.some(l => l.id === id)) return false; if (sim) ini.mortos.add(id); else ini.mortos.delete(id); return true; },
    tirar(ids) { ini.tirou = ids.slice(); ini.linhas = ini.linhas.filter(l => ids.indexOf(l.id) < 0); return ids.length; },
  };
  const publicadas = [];
  const C = combates({ painel: ['f'], sessoes: [{ mesa: '', cenas: [cena] }] }, Object.assign({
    GA_Iniciativa: ini,
    GA_Rolagens: { rolarEPublicar: () => ({ total: 4 }), publicar: p => publicadas.push(p) },
    GA_Dados: { rolar: () => 11, avaliar: () => ({ total: 3, detalhe: '1d4+1 = 3' }) },
  }, extra || {}));
  return { C, cena, ini, publicadas };
}

test('🐾 invocar pelo painel monta o grupo na cena de quem invocou; o contador sai das linhas', () => {
  const { C, cena, ini } = cenaComFeiticeiro();
  const inv = j(C.daCriatura('f').inv);
  assert.equal(inv[0].hab, 'Chamar Ratazanas');
  assert.equal(inv[0].defesa, 14);
  assert.match(C.invocar('f', 0).msg, /ratazanas: 4 entraram na Iniciativa/);
  assert.equal(cena.capangas.length, 1);
  const g = j(cena.capangas[0]);
  assert.match(g.id, /^cg/);
  delete g.id;
  assert.deepEqual(g, { de: 'f', deNome: 'Feiticeiro', nome: 'ratazanas', n: 4, linhas: ['r1', 'r2', 'r3', 'r4'], rodada: 2, des: 3,
    hab: 'Chamar Ratazanas', for: -2, defesa: 14, pv: 1, desloc: 9, dano: '1d4+1', tipo: 'perfuração', falham: true, somem: true });
  let v = j(C.capangasDe('f'))[0];
  assert.deepEqual([v.vivos, v.naLuta, v.agora.length], [4, true, 4]);
  //  o 💀 da própria Iniciativa conta igual
  ini.mortos.add('r2');
  v = j(C.capangasDe('f'))[0];
  assert.equal(v.vivos, 3);
  //  💀 −1: o último de pé, na ordem da invocação
  assert.equal(C.menosUmCapanga(cena.capangas[0].id), '💀 ratazanas 4 caiu (2 de pé)');
  assert.equal(C.menosUmCapanga(cena.capangas[0].id), '💀 ratazanas 3 caiu (1 de pé)');
  assert.deepEqual([...ini.mortos].sort(), ['r2', 'r3', 'r4']);
  //  sem Iniciativa montada, não invoca nem monta grupo
  ini.quantas = () => 0;
  assert.match(C.invocar('f', 0).erro, /monte o combate/);
  assert.equal(cena.capangas.length, 1);
});

test('🐾 a linha da Iniciativa diz de que grupo é; o 💥 rola e anuncia; o 💀 deste vai e volta', () => {
  const { C, cena, ini, publicadas } = cenaComFeiticeiro();
  C.invocar('f', 0);
  const gl = j(C.grupoDaLinha('r3'));
  assert.equal(gl.g.nome, 'ratazanas');
  assert.deepEqual(gl.linha, { id: 'r3', nome: 'ratazanas 3', morto: false });
  assert.match(gl.texto, /^O feiticeiro invoca 1d4\+2 ratazanas/);
  assert.equal(gl.habM, 'Completa, 2 PM');
  assert.equal(C.grupoDaLinha('outra'), null);
  const r = j(C.danoDoCapanga(cena.capangas[0].id, 'ratazanas 3', 'Aria'));
  assert.deepEqual(r, { msg: '💥 ratazanas 3 (dano): 3 de perfuração', danos: [{ valor: 3, tipo: 'perfuração' }], ataque: 'dano' });
  assert.equal(publicadas.length, 1);
  assert.match(publicadas[0].pericia, /^1d4\+1 de perfuração · em Aria$/);
  assert.equal(C.capangaCaiu('r3', true), true);
  assert.equal(j(C.grupoDaLinha('r3')).linha.morto, true);
  C.capangaCaiu('r3', false);
  assert.equal(j(C.grupoDaLinha('r3')).linha.morto, false);
  //  a linha que saiu da Iniciativa: o grupo ainda é achado, a linha não
  ini.linhas = ini.linhas.filter(l => l.id !== 'r1');
  assert.equal(j(C.grupoDaLinha('r1')).linha, null);
});

test('🧹 o Fim da cena dispensa os capangas (numa escrita só); a cópia da cena nasce sem grupo e sem marcas de uso', () => {
  //  o clonarCena normaliza a criatura com o GA_nl2br do script.js
  const { C, cena, ini } = cenaComFeiticeiro({ GA_nl2br: s => String(s ?? '') });
  C.invocar('f', 0);
  cena.criaturas[0].usos = { 'n:sopro': { d: 1, r: 2 } };
  const copia = j(C._clonarCena(cena));
  assert.equal('capangas' in copia, false, 'o 🧹 da cópia tiraria os da cena de verdade');
  assert.equal('usos' in copia.criaturas[0], false);
  assert.equal(cena.capangas.length, 1, 'a original fica como estava');
  assert.equal(C._fimDaCenaDasCriaturas(cena), 2, 'a marca de uso e o grupo');
  assert.deepEqual(j(ini.tirou), ['r1', 'r2', 'r3', 'r4']);
  assert.equal('capangas' in cena, false);
  assert.equal(C.grupoDaLinha('r1'), null);
});

test('🐾 a caixa da vez do capanga: Defesa, 1 PV, o dano com alvo, o aviso de quem chegou e o 💀', () => {
  const g = { id: 'cg1', nome: 'ratazanas', n: 4, vivos: 3, rodada: 2, deNome: 'Feiticeiro', hab: 'Chamar Ratazanas', defesa: 14, pv: 1, desloc: 9,
    dano: '1d4+1', tipo: 'perfuração', falham: true, somem: true, agora: [], naLuta: true };
  const base = { gl: { g, linha: { id: 'r3', nome: 'ratazanas 3', morto: false }, texto: 'O feiticeiro invoca…', habM: 'Completa, 2 PM' },
    cena: null, vez: true, rodada: 2, alvos: [{ k: 'f:a', t: 'f', id: 'a', nome: 'Aria', defesa: 18 }], alvoK: '', abertos: new Set(), saidas: [], ligado: true, podePassar: true };
  let h = V._htmlCapanga(base);
  assert.match(h, /🐾 Vez de ratazanas 3 · rodada 2/);
  assert.match(h, /<strong>ratazanas<\/strong> ×3 de pé \(de 4\) · invocados por Feiticeiro na rodada 2/);
  assert.match(h, /🛡 Defesa <strong>14<\/strong>.*<strong>1 PV<\/strong>.*🦶 9 m/);
  assert.match(h, /Falham em todo teste oposto ou de resistência\. Somem quando morrem ou no fim da cena\./);
  assert.match(h, /⏳ Chegaram nesta rodada: o texto diz que agem a partir da próxima rodada de Feiticeiro\./);
  assert.match(h, /Causa 1d4\+1 de perfuração numa criatura adjacente, sem rolar ataque\./);
  assert.match(h, /data-vc="cap-dano"[^>]*>💥 1d4\+1 perfuração<\/button>/);
  assert.doesNotMatch(h, /cap-aplicar/, 'sem alvo escolhido, só rolar');
  assert.match(h, /data-vc="cap-caiu" aria-pressed="false"[\s\S]*?>💀 Caiu<\/button>/);
  assert.match(h, /data-vc="passar"/);
  assert.match(h, /<details data-vc-k="hab">\s*<summary><strong>Chamar Ratazanas<\/strong> <em>\(Completa, 2 PM\)<\/em>/);
  h = V._htmlCapanga(Object.assign({}, base, { rodada: 3, alvoK: 'f:a', gl: Object.assign({}, base.gl, { linha: { id: 'r3', nome: 'ratazanas 3', morto: true } }) }));
  assert.doesNotMatch(h, /Chegaram nesta rodada/, 'na rodada seguinte, já agem');
  assert.match(h, /data-vc="cap-aplicar"[\s\S]*?>💥 e aplicar em Aria<\/button>/);
  assert.match(h, /💀 ratazanas 3 caiu \(marcado na ⚔ Iniciativa\)\./);
  assert.match(h, /aria-pressed="true"[\s\S]*?>↺ Voltou à luta<\/button>/);
  //  sem dano no texto (obedecem a comandos): nada de 💥, o texto da habilidade fica
  h = V._htmlCapanga(Object.assign({}, base, { gl: Object.assign({}, base.gl, { g: Object.assign({}, g, { dano: undefined, tipo: undefined, imune: 'dano, exceto de fogo' }) }) }));
  assert.doesNotMatch(h, /cap-dano/);
  assert.match(h, /Imunes a dano, exceto de fogo\./);
  assert.match(h, /data-vc-k="hab"/);
  //  o enxame no lugar da ação padrão
  h = V._htmlCapanga(Object.assign({}, base, { gl: Object.assign({}, base.gl, { g: Object.assign({}, g, { enxame: true }) }) }));
  assert.match(h, /<h3 class="vc-tit">Enxame<\/h3>/);
  //  🐾 (16/12/2026, ideia 59) a mini-ficha da linha: o PV dela, as condições,
  //  o tipo de cada um e o dano em área
  const wyrm = Object.assign({}, g, { nome: 'wyrms', pv: 40, tipo: undefined, tipos: ['fogo', 'frio'], area: 'cone de 6 m', falham: false, menos: 5,
    membros: [{ k: 2, id: 'cg1-k2', linha: 'r3', nome: 'Wyrm 3 (fogo)', pv: 25, max: 40, cond: ['Abalado'], tipo: 'fogo' }] });
  h = V._htmlCapanga(Object.assign({}, base, { gl: Object.assign({}, base.gl, { g: wyrm }) }));
  assert.match(h, /❤ <strong>25<\/strong>\/40 PV/);
  assert.match(h, /Condições: Abalado\./);
  assert.match(h, /Nos testes, os valores de Feiticeiro −5\./);
  assert.match(h, /Causa 1d4\+1 de fogo em cone de 6 m, sem rolar ataque\./);
  assert.match(h, /data-vc="cap-dano"[^>]*>💥 1d4\+1 fogo<\/button>/);
  assert.match(V._htmlCapanga(Object.assign({}, base, { gl: Object.assign({}, base.gl, { g: Object.assign({}, g, { defesa: 0, nula: true }) }) })), /🛡 Defesa <strong>nula<\/strong>/);
});

test('🐾 o painel de quem invocou lista os grupos em campo (só os que estão na Iniciativa)', () => {
  const base = cr({ inv: [{ dado: '1d4+2', nome: 'ratazanas', mod: 3, defesa: 14 }] });
  const h = V._htmlPainel(opcoes({ cr: base, capangas: [
    { nome: 'ratazanas', n: 4, vivos: 3, defesa: 14, naLuta: true }, { nome: 'velhas', n: 2, vivos: 0, naLuta: false }] }));
  assert.match(h, /🐾 <strong>ratazanas<\/strong> ×3 de pé \(de 4\) · Defesa 14/);
  assert.doesNotMatch(h, /velhas/, 'o grupo fora da Iniciativa não aparece aqui');
  assert.match(h, /o grupo aparece na cena, no ⚔ Combates/);
});

test('🐾 o bloco da cena: um card por grupo, com o contador, a Defesa, o dano e o 💀 −1', () => {
  const { C, cena, ini } = cenaComFeiticeiro();
  assert.equal(C._blocoCapangas(cena, 0, 0), '', 'sem grupo, nada');
  C.invocar('f', 0);
  let h = C._blocoCapangas(cena, 0, 0);
  assert.match(h, /<div class="mz-capangas" data-s="0" data-c="0">/);
  assert.match(h, /<strong>ratazanas<\/strong> <span class="mz-cap-n">×4<\/span>\s*<span class="mz-cap-de">invocados por Feiticeiro \(Chamar Ratazanas\) na rodada 2<\/span>/);
  assert.match(h, /🛡 Defesa <strong>14<\/strong> · 1 PV · 🦶 9 m · 💥 1d4\+1 de perfuração \(ação padrão, num adjacente, sem ataque\)/);
  assert.match(h, /falham em todo teste oposto ou de resistência · somem quando morrem/);
  assert.match(h, /data-acao="cap-dano" data-s="0" data-c="0" data-g="cg[^"]+"/);
  assert.match(h, /data-acao="cap-menos"[^>]*\s+aria-label="Um ratazanas caiu: marcar 💀 na Iniciativa"/);
  ini.mortos.add('r4'); ini.mortos.add('r1');
  assert.match(C._blocoCapangas(cena, 0, 0), /×2<\/span>\s*<span class="mz-cap-de">\(de 4\) · invocados/);
  ['r2', 'r3'].forEach(id => ini.mortos.add(id));
  h = C._blocoCapangas(cena, 0, 0);
  assert.match(h, /<div class="mz-cap mz-cap--caidos">/);
  assert.match(h, /data-acao="cap-menos"[^>]* disabled/, 'todos caídos: o −1 apaga');
  ini.linhas = [];
  assert.match(C._blocoCapangas(cena, 0, 0), /×4<\/span>\s*<span class="mz-cap-de">· fora da ⚔ Iniciativa · invocados/);
});

// ═══ 🐾 37e: O REFORÇO COM FICHA PRÓPRIA ("veja a ficha X") ═══════════
test('🐾 o reforço: "(veja a ficha X)" e a página do Tormenta20; "no turno dele" sem vez própria', () => {
  const C = combates({ painel: [], sessoes: [] });
  const ref = (b, n, l) => j(C._reforcoDoTexto(b, n, l));
  assert.deepEqual(ref('aprendizes (veja a ficha Mago de Batalha de Teste)', 'aprendizes', ''), { ficha: 'Mago de Batalha de Teste' });
  assert.deepEqual(ref('ogros (veja Tormenta20, p', 'ogros', 'O chefe convoca 1d2 ogros (veja Tormenta20, p. 300). Os ogros agem no turno dele.'),
    { ficha: 'ogros', livro: 't20', noTurno: true });
  assert.deepEqual(ref('ogros (veja Tormenta20, p', 'ogros', 'O chefe convoca 1d2 ogros (veja Tormenta20, p. 300). Os ogros agem no turno dele a partir da rodada seguinte.'),
    { ficha: 'ogros', livro: 't20', noTurno: true, proxima: true }, 'o ⏳ só quando o texto diz quando começam');
  assert.equal(ref('guardas (veja a ficha deles na página ao lado)', 'guardas', ''), null, 'o nome da ficha começa em maiúscula');
  assert.equal(ref('lacaios', 'lacaios', ''), null);
  //  o invocacoesDe põe o reforço na mesma lista do 🐾 (sem o Des de capanga)
  const chefe = criatura('h', 'Chefe da Guarda', ['40', '40'], { ataques: 'Espada +9 (1d8+5).<br>Chamar Ajuda (Padrão) O chefe invoca 1d3 aprendizes (veja a ficha Mago de Batalha de Teste) que surgem em espaços desocupados em alcance curto. Eles agem a partir da próxima rodada do chefe.' });
  assert.deepEqual(j(C._invocacoesDe(chefe)), [{ dado: '1d3', nome: 'aprendizes', ficha: 'Mago de Batalha de Teste', proxima: true, hab: 'Chamar Ajuda' }]);
});

function cenaComChefe(texto, extra) {
  const chefe = criatura('h', 'Chefe da Guarda', ['40', '40'], { ataques: 'Espada +9 (1d8+5).<br>' + texto });
  const cena = { nome: 'Portão', criaturas: [chefe] };
  const chamadas = [];
  const ini = { rodada: 3, quantas: () => 2, rodadaAtual: () => ini.rodada, combatentes: () => [],
    invocar(nome, n, mod, elos) { chamadas.push({ nome, n, mod, elos: j(elos) }); return elos.map((e, k) => 'x' + k); } };
  const livro = { chave: 'ameacasArton', nome: 'Livro de teste' }, cat = { nome: 'Magos', fichas: [{ chave: 'magoTeste', nome: 'Mago de Batalha de Teste', texto: FICHA_MAGO }] };
  const carregou = [];
  const C = combates({ painel: ['h'], sessoes: [{ mesa: '', cenas: [cena] }] }, Object.assign({
    //  o caminho do 📕 Fichas prontas usa estes dois do script.js
    GA_nl2br: s => String(s ?? ''), GA_limparHtml: s => String(s ?? ''),
    GA_Iniciativa: ini,
    GA_Rolagens: { rolarEPublicar: () => ({ total: 2 }), publicar() {} },
    GA_FichasProntas: { todas: () => [{ livro, cat, def: cat.fichas[0] }], ficha: (l, k) => (l === 'ameacasArton' && k === 'magoTeste' ? { livro, cat, def: cat.fichas[0] } : null), comunsDe: () => null },
    GA_Pacotes: { pronto: () => true, carregar: n => { carregou.push(n); return Promise.resolve(); } },
  }, extra || {}));
  return { C, cena, chamadas, ini, carregou };
}

test('🐾 chamar o reforço: as cópias da ficha entram na cena e na Iniciativa, cada linha com o elo da sua criatura', () => {
  const { C, cena, chamadas } = cenaComChefe('Chamar Ajuda (Padrão) O chefe invoca 1d3 aprendizes (veja a ficha Mago de Batalha de Teste) que surgem em espaços desocupados em alcance curto.');
  const r = j(C.invocar('h', 0));
  assert.deepEqual(r, { n: 2, msg: '🐾 2 aprendizes na cena e na Iniciativa (ficha própria)' });
  const novos = cena.criaturas.slice(1);
  assert.deepEqual(novos.map(x => x.nome), ['Mago de Batalha de Teste', 'Mago de Batalha de Teste 2']);
  assert.deepEqual(j(novos[0].reforco), { de: 'Chefe da Guarda', deId: 'h', rodada: 3 });
  assert.equal(chamadas.length, 1);
  assert.deepEqual(chamadas[0], { nome: 'Mago de Batalha de Teste', n: 2, mod: 5, elos: novos.map(x => ({ criaturaId: x.id, nome: x.nome })) });
  assert.deepEqual(j(C.daCriatura(novos[0].id).reforco), { de: 'Chefe da Guarda', deId: 'h', rodada: 3, turno: false, proxima: false });
  assert.equal('capangas' in cena, false, 'reforço não é grupo de capanga: não some no 🧹');
  assert.deepEqual(j(C.chamadosDe('h')), novos.map(x => ({ id: x.id, nome: x.nome, turno: false, morto: false })));
  //  quem chamou saiu da cena: o elo do 🐉 se desfaz (o "↩" não fica morto)
  cena.criaturas.shift();
  assert.deepEqual(j(C.daCriatura(novos[0].id).reforco), { de: 'Chefe da Guarda', deId: '', rodada: 3, turno: false, proxima: false });
});

test('🐾 quem não comanda a ⚔ Iniciativa ouve ANTES do dado (antes rolava, a Iniciativa recusava calada e o recado dizia "entraram")', () => {
  const rolou = [];
  const x = cenaComChefe('Chamar Ajuda (Padrão) O chefe invoca 1d3 aprendizes (veja a ficha Mago de Batalha de Teste) que surgem em espaços desocupados.',
    { GA_Rolagens: { rolarEPublicar: e => { rolou.push(e); return { total: 2 }; }, publicar() {} } });
  x.ini.mando = () => false;
  assert.match(x.C.invocar('h', 0).erro, /Só quem comanda a ⚔ Iniciativa/);
  assert.deepEqual(rolou, []);
  assert.equal(x.cena.criaturas.length, 1);
  //  o capanga também (o caminho do 37d)
  const C = combates({ painel: ['x'], sessoes: [{ mesa: '', cenas: [{ nome: 'c', criaturas: [criatura('x', 'Xamã', ['20', '20'], { ataques: 'Chamar Lacaios (Padrão) O xamã invoca 1d4+1 lacaios em espaços desocupados em alcance curto. Os lacaios têm Des 3 e 1 PV.' })] }] }] },
    { GA_Iniciativa: { quantas: () => 2, mando: () => false, invocar: () => { throw new Error('não devia chamar'); } }, GA_Rolagens: { rolarEPublicar: e => { rolou.push(e); return { total: 2 }; } } });
  assert.match(C.invocar('x', 0).erro, /Só quem comanda/);
  assert.deepEqual(rolou, []);
});

test('🐾 a cópia da cena: o reforço passa a ser chamado pela CÓPIA de quem chamou, e a chegada fica para trás', () => {
  const { C, cena } = cenaComChefe('Abrir a Jaula (Completa) O chefe convoca 1d3 aprendizes (veja a ficha Mago de Batalha de Teste). Os aprendizes agem no turno dele a partir da rodada seguinte.');
  C.invocar('h', 0);
  const copia = C._clonarCena(cena);
  const chefe = copia.criaturas[0], ap = copia.criaturas[1];
  assert.notEqual(chefe.id, 'h');
  assert.deepEqual(j(ap.reforco), { de: 'Chefe da Guarda', deId: chefe.id, rodada: 0, turno: 1, proxima: 1 });
  assert.deepEqual(j(cena.criaturas[1].reforco).deId, 'h', 'a original não muda');
  //  o 🧹: o reforço fica na cena, a chegada fica para trás
  assert.equal(C._fimDaCena(cena), 0, 'sozinha, a chegada não conta como marca');
  assert.equal(cena.criaturas.length, 3);
  assert.deepEqual(j(cena.criaturas[1].reforco), { de: 'Chefe da Guarda', deId: 'h', rodada: 0, turno: 1, proxima: 1 });
});

test('🐾 o reforço que age no turno de quem chamou não ganha linha; ficha que falta e bestiário que não chegou avisam', () => {
  let x = cenaComChefe('Abrir a Jaula (Completa) O chefe convoca 1d3 aprendizes (veja a ficha Mago de Batalha de Teste), que surgem em espaços desocupados. Os aprendizes agem no turno dele a partir da rodada seguinte.');
  assert.deepEqual(j(x.C.invocar('h', 0)), { n: 2, msg: '🐾 2 aprendizes na cena: agem no turno de Chefe da Guarda, sem vez própria' });
  assert.equal(x.chamadas.length, 0);
  assert.deepEqual(j(x.cena.criaturas[1].reforco), { de: 'Chefe da Guarda', deId: 'h', rodada: 3, turno: 1, proxima: 1 });
  assert.deepEqual(j(x.C.chamadosDe('h')).map(c => [c.nome, c.turno]), [['Mago de Batalha de Teste', true], ['Mago de Batalha de Teste 2', true]]);
  x = cenaComChefe('Chamar Ajuda (Padrão) O chefe invoca 1d3 aprendizes (veja a ficha Ninguém Conhecido) que surgem em espaços desocupados.');
  assert.match(x.C.invocar('h', 0).erro, /A ficha «Ninguém Conhecido» não está nos livros do site/);
  assert.equal(x.cena.criaturas.length, 1);
  x = cenaComChefe('Abrir os Canis (Completa) O chefe convoca 1d3 cães (veja Tormenta20, p. 300), que surgem em espaços desocupados.', { GA_Pacotes: { pronto: () => false, carregar: () => Promise.resolve() } });
  assert.match(x.C.invocar('h', 0).erro, /O bestiário ainda está chegando/);
});

test('🐾 o 🐉 do reforço: o aviso de quem chegou nesta rodada e o "age no turno de"', () => {
  let h = V._htmlPainel(opcoes({ rodada: 3, cr: cr({ reforco: { de: 'Chefe da Guarda', deId: 'h', rodada: 3, turno: false, proxima: true } }) }));
  assert.match(h, /⏳ Chegou nesta rodada: o texto diz que age a partir da próxima rodada de Chefe da Guarda\./);
  assert.doesNotMatch(h, /data-vc="ver"/, 'com vez própria, sem o ↩');
  h = V._htmlPainel(opcoes({ rodada: 3, cr: cr({ reforco: { de: 'Chefe da Guarda', deId: 'h', rodada: 3, turno: false, proxima: false } }) }));
  assert.doesNotMatch(h, /Chegou nesta rodada/, 'o texto não diz quando começam: sem o ⏳');
  h = V._htmlPainel(opcoes({ rodada: 4, cr: cr({ reforco: { de: 'Chefe da Guarda', deId: 'h', rodada: 3, turno: false, proxima: true } }) }));
  assert.doesNotMatch(h, /Chegou nesta rodada|Chamado por/);
  h = V._htmlPainel(opcoes({ rodada: 5, cr: cr({ reforco: { de: 'Finntroll', deId: 'f1', rodada: 3, turno: true, proxima: true } }) }));
  assert.match(h, /🐾 Chamado por Finntroll: age no turno de quem chamou, sem vez própria na ⚔ Iniciativa\./);
  assert.match(h, /<button type="button" class="ga-btn-sec vc-b" data-vc="ver" data-id="f1" aria-label="Voltar ao painel de Finntroll">↩ Finntroll<\/button>/);
  assert.doesNotMatch(V._htmlPainel(opcoes({ rodada: 5, cr: cr({ reforco: { de: 'Finntroll', deId: '', rodada: 3, turno: true } }) })), /data-vc="ver"/, 'quem chamou saiu: sem o ↩');
  //  o 🐉 de quem chamou: os que agem no turno dele, cada um com o seu 🐉 (o caído e o de vez própria não)
  h = V._htmlPainel(opcoes({ cr: cr({ inv: [{ dado: '1d3+1', nome: 'trolls', ficha: 'trolls', livro: 't20', noTurno: true }] }),
    chamados: [{ id: 't1', nome: 'Troll', turno: true, morto: false }, { id: 't2', nome: 'Troll 2', turno: true, morto: true }, { id: 'g1', nome: 'Guarda', turno: false, morto: false }] }));
  assert.match(h, /🐾 Agem neste turno, sem vez própria:/);
  assert.match(h, /data-vc="ver" data-id="t1" aria-label="Abrir o painel de Troll">🐉 Troll<\/button>/);
  assert.doesNotMatch(h, /data-id="t2"|data-id="g1"/);
  assert.match(V._htmlPainel(opcoes({ cr: cr({ inv: [{ dado: '1d4', nome: 'guardas', ficha: 'Guarda de Teste' }] }) })), /🐾 1d4 guardas · ficha própria<\/button>/);
});

// ═══ 🐾 16/12: "CONJURA SEIS" — A QUANTIDADE ESCRITA E O GRUPO SEM VEZ ═══
//  A pergunta dele: o Necromante (Tormenta20) não tinha botão para o Ergam-se!,
//  porque o verbo é "conjura" e a quantidade vem por extenso. Textos inventados
//  no mesmo molde (não copiados do livro).
const OSSADAS = 'Erguer Ossadas (Completa, 5 PM) O feiticeiro conjura quatro esqueletos em espaços desocupados em alcance curto. '
  + 'Eles agem a partir da próxima rodada dele, têm deslocamento 9m e podem gastar uma ação padrão para causar 1d6 pontos de dano de corte '
  + 'em uma criatura adjacente. Os esqueletos têm For 1, Des 2, Defesa 15, 1 PV, falham automaticamente em qualquer teste oposto '
  + 'e desaparecem quando mortos ou ao fim da cena.';
const VULTOS = '• Servos de Fumaça (Completa, 6 PM, sustentada) O feiticeiro conjura três vultos em espaços desocupados em alcance curto. '
  + 'Ele pode gastar uma ação padrão para fazer cada um causar 1d8 pontos de dano de trevas a uma criatura adjacente. Os vultos têm Des 3, '
  + 'Defesa 18 e os outros atributos nulos; têm 1 PV, falham automaticamente em qualquer teste de resistência ou oposto, têm imunidade a frio e veneno, '
  + 'desaparecem quando são reduzidos a 0 PV ou no fim da cena e não agem sem receber uma ordem.';

test('🐾 "conjura quatro": a quantidade escrita vira botão, só com o molde inteiro do capanga', () => {
  const C = combates({ painel: [], sessoes: [] });
  const inv = t => j(C._invocacoesDe(criatura('x', 'Feiticeiro', ['30', '30'], { ataques: 'Cajado +5 (1d6).<br>' + t })));
  assert.deepEqual(inv(OSSADAS), [{ dado: '4', nome: 'esqueletos', mod: 2, fixo: true, for: 1, defesa: 15, pv: 1, dano: '1d6', tipo: 'corte', desloc: 9,
    falham: true, somem: true, hab: 'Erguer Ossadas' }]);
  //  o número em algarismo também
  assert.equal(inv(OSSADAS.replace('quatro', '4'))[0].dado, '4');
  //  🐾 (16/12/2026, ideia 59) com a mini-ficha, o capanga de ficha cheia entra
  //  (cada um com o seu PV); sem Defesa e PV no texto, não há botão
  assert.deepEqual(inv('Golem (Completa) O feiticeiro conjura um golem Enorme em um espaço desocupado em alcance curto. Ele tem For 9, Des 1, 90 PV, Defesa 30.'),
    [{ dado: '1', nome: 'golem Enorme', mod: 1, fixo: true, for: 9, defesa: 30, pv: 90, hab: 'Golem' }]);
  assert.deepEqual(inv('Golem (Completa) O feiticeiro conjura um golem Enorme em um espaço desocupado em alcance curto. Ele tem For 9, Des 1.'), []);
  assert.deepEqual(inv('Tempestade (Padrão) O feiticeiro invoca uma tempestade que cobre a área. Quem estiver nela tem Des 2, Defesa 10 e 1 PV.'), [], 'sem espaço nem alcance depois do nome: não é capanga');
  //  o dado continua como era (e quem tem vez própria fica com ela, mesmo esperando ordem)
  const tr = inv(RATAZANAS.replace('e desaparecem', 'não agem sem receber uma ordem e desaparecem'))[0];
  assert.equal(tr.dado, '1d4+2');
  assert.equal(tr.fixo, undefined);
  assert.equal(tr.semVez, undefined, '"agem a partir da próxima rodada": vez própria');
});

test('🐾 o grupo sem vez própria (mora nas magias): entra só na cena, conta os 💀 e o 💥 fica no painel de quem invocou', () => {
  const { C, cena, ini, publicadas } = cenaComFeiticeiro();
  cena.criaturas[0].ataques = 'Cajado +5 (1d6).<br>' + OSSADAS;
  cena.criaturas[0].magias = VULTOS;
  const inv = j(C.daCriatura('f').inv);
  assert.deepEqual(inv.map(a => [a.hab, a.dado, a.nome, !!a.semVez]), [['Erguer Ossadas', '4', 'esqueletos', false], ['Servos de Fumaça', '3', 'vultos', true]]);
  assert.deepEqual([inv[1].defesa, inv[1].pv, inv[1].dano, inv[1].tipo, inv[1].imune, inv[1].somem, inv[1].falham], [18, 1, '1d8', 'trevas', 'frio e veneno', true, true]);
  //  a quantidade escrita não rola: o log diz quantos vieram
  let chamou = 0;
  const invocarAntes = ini.invocar;
  ini.invocar = (nome, n, mod) => { chamou++; assert.deepEqual([nome, n, mod], ['esqueletos', 4, 2]); return invocarAntes(nome, n); };
  assert.match(C.invocar('f', 0).msg, /esqueletos: 4 entraram na Iniciativa/);
  assert.equal(chamou, 1);
  assert.deepEqual([publicadas[0].criatura, publicadas[0].pericia], ['🐾 Feiticeiro · Erguer Ossadas', '4 esqueletos']);
  //  sem vez: nenhuma linha nova na Iniciativa, e nem precisa comandá-la
  ini.mando = () => false;
  const r = C.invocar('f', 1);
  assert.match(r.msg, /vultos: 3 chegaram \(sem vez na Iniciativa: agem quando Feiticeiro manda\)/);
  assert.equal(chamou, 1);
  const g = cena.capangas.find(x => x.semVez);
  assert.deepEqual([g.n, j(g.linhas), g.semVez, g.defesa], [3, [], true, 18]);
  let v = j(C.capangasDe('f')).find(x => x.semVez);
  assert.deepEqual([v.vivos, v.naLuta], [3, true]);
  assert.equal(C.menosUmCapanga(g.id), '💀 Um de vultos caiu (2 de pé)');
  assert.equal(C.menosUmCapanga(g.id), '💀 Um de vultos caiu (1 de pé)');
  assert.equal(C.menosUmCapanga(g.id), '💀 Um de vultos caiu (0 de pé)');
  assert.equal(C.menosUmCapanga(g.id), '💀 vultos: já caíram todos');
  const h = C._blocoCapangas(cena, 0, 0);
  assert.match(h, /sem vez na Iniciativa: agem quando Feiticeiro manda/);
  assert.match(h, /data-acao="cap-menos"[^>]*data-g="[^"]+" disabled/, 'todos caídos: o −1 apaga');
  //  o 🧹 leva os dois grupos (o sem vez não tem linha a tirar)
  assert.equal(C._fimDaCenaDasCriaturas(cena), 2);
  assert.deepEqual(j(ini.tirou), ['r1', 'r2', 'r3', 'r4']);
});

test('🐾 o painel de quem invocou: o botão diz "pôr", e o grupo sem vez tem o 💥 com o alvo', () => {
  const a = { dado: '3', nome: 'vultos', fixo: true, semVez: true, mod: 3 };
  const g = { id: 'cg9', nome: 'vultos', n: 3, vivos: 2, naLuta: true, semVez: true, defesa: 18, dano: '1d8', tipo: 'trevas' };
  const alvos = [{ k: 'f:a', t: 'f', id: 'a', nome: 'Aria', defesa: 18 }];
  let h = V._htmlPainel(opcoes({ cr: cr({ inv: [a] }), capangas: [g], alvos }));
  assert.match(h, /title="Pôr 3 vultos na cena, sem vez na ⚔ Iniciativa \(agem quando ela manda\)">🐾 3 vultos<\/button>/, "sem o nome da habilidade, só a conta");
  assert.match(h, /🐾 <strong>vultos<\/strong> ×2 de pé \(de 3\) · Defesa 18 · agem quando Troll manda/);
  assert.match(h, /data-vc="grupo-dano" data-g="cg9"[^>]*>💥 1d8 trevas<\/button>/);
  assert.doesNotMatch(h, /grupo-aplicar/, 'sem alvo escolhido, só rolar');
  h = V._htmlPainel(opcoes({ cr: cr({ inv: [a] }), capangas: [g], alvos, alvoK: 'f:a' }));
  assert.match(h, /data-vc="grupo-aplicar" data-g="cg9"[\s\S]*?>💥 e aplicar em Aria<\/button>/);
  //  quem tem vez própria continua só com a contagem (o 💥 está na vez de cada um)
  h = V._htmlPainel(opcoes({ cr: cr({ inv: [] }), capangas: [Object.assign({}, g, { semVez: undefined })], alvos, alvoK: 'f:a' }));
  assert.doesNotMatch(h, /grupo-dano|grupo-aplicar/);
  assert.match(V._htmlPainel(opcoes({ cr: cr({ inv: [{ dado: '6', nome: 'mortos-vivos', fixo: true, mod: 3, defesa: 25, hab: '✦ Ergam-se!' }] }) })),
    /title="Pôr 6 mortos-vivos na ⚔ Iniciativa \(o grupo aparece na cena, no ⚔ Combates\)">🐾 Ergam-se!: 6 mortos-vivos<\/button>/);
});

test('🔆 D30: a aura do começo do turno — o teste com a CD do 🔆, imune quem passou, o resolvido neste turno', () => {
  const tab = { 'dist-cav-khalmyr-manto-da-justica': { nome: 'Manto da Justiça', rs: 'vontade', co: 'Enjoado', dur: '1d6' },
    'cavaleiro--presenca-de-muralha': { nome: 'Presença de Muralha', rs: 'vontade', meio: 1 } };
  const efs = [
    { id: 'ow1', nome: 'Manto da Justiça', de: 'Sir Bhardo', rel: 'inimigo', texto: 'no começo do turno: Vontade CD 16 evita Enjoado (1d6 rodadas); quem passa fica imune por um dia' },
    { id: 'ow2', nome: 'Manto da Justiça', de: 'Outro', rel: 'aliado', texto: 'RD 3' },
    { id: 'ow3', nome: 'Bênção', de: 'Aria', rel: 'inimigo', texto: '−1 em ataque' },
    { id: 'ow4', nome: 'Presença de Muralha', de: 'Sir Bhardo', rel: 'inimigo', texto: 'sem número' },
  ];
  const a = j(V._aurasDoTurno(efs, tab));
  assert.deepEqual(a.map(x => x.id), ['ow1', 'ow4'], 'só as auras da tabela, e só do lado inimigo');
  assert.equal(a[0].cd, 16);
  assert.equal(a[0].co, 'Enjoado');
  assert.equal(a[1].cd, null, 'sem a CD no texto');
  let h = V._htmlPainel(opcoes({ auras: a }));
  assert.match(h, /Começo do turno/);
  assert.match(h, /🔆 <strong>Manto da Justiça<\/strong> <em>de Sir Bhardo<\/em>/);
  assert.match(h, /data-vc="aura" data-ea="ow1"[^>]*>🎲 Vontade CD 16</);
  assert.match(h, /falha: Enjoado por 1d6 rodadas/);
  assert.match(h, /o texto da aura não diz a CD: role à mão/);
  assert.match(h, /falha: o deslocamento à metade enquanto a aura durar/);
  h = V._htmlPainel(opcoes({ auras: [Object.assign({}, a[0], { imune: true })] }));
  assert.doesNotMatch(h, /data-vc="aura"/);
  assert.match(h, /imune \(passou no teste\)/);
  h = V._htmlPainel(opcoes({ auras: [Object.assign({}, a[0], { feito: 'Vontade 9 — falhou: Enjoado por 4 rodadas' })] }));
  assert.match(h, /✓ Vontade 9 — falhou: Enjoado por 4 rodadas/);
  assert.doesNotMatch(V._htmlPainel(opcoes()), /Começo do turno/, 'sem aura, sem cura, sem lembrete: o bloco não aparece');
});
