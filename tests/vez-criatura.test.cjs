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
function banco() {
  const dados = {}, escritas = [];
  return { dados, escritas, ref(p) { return {
    on(ev, cb) { cb({ val: () => null }); return cb; }, off() {},
    set(v) { escritas.push([p, j(v)]); return Promise.resolve(); },
    update(v) { escritas.push([p, j(v)]); return Promise.resolve(); },
  }; } };
}
function disparos({ mestre, aqui = [] }) {
  let aoMesa = null;
  const db = banco(), aplicadas = [];
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {},
    appendChild() {}, insertBefore() {}, querySelector: () => null, querySelectorAll: () => [], remove() {}, innerHTML: '' });
  const window = {
    GA_esc: s => String(s ?? ''),
    GA_Mesa: { aoMudar: cb => { aoMesa = cb; }, db: () => db },
    GA_Ficha: { ehDaqui: id => aqui.includes(id), aplicarDeFora: (id, acao) => { aplicadas.push([id, j(acao)]); return '−' + acao.dano + ' PV'; }, aoMudar() {} },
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
