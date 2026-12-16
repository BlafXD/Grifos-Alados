// 🐾 As mini-fichas dos capangas (ideia 59, 16/12/2026) e as invocações que a
// revisão de todas as fichas achou: cada capanga de um grupo é uma criatura
// pequena, com id próprio, que o Owlbear liga a um token, a listinha 🗡 do
// jogador oferece e a fila aplica o dano. Os textos daqui são inventados no
// molde dos livros (nada copiado); o molde emprestado lê a ficha de verdade
// do Acólito de Kally nos dados do site.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const j = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

//  o js/monstros.js num contexto sem página; `dadosDoSite` carrega também os
//  livros (para o molde emprestado e o reforço pelo nome)
function combates(dados, extra, dadosDoSite) {
  const window = Object.assign({ GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Sala: { id: 's1' }, GA_Dados: { rolar: () => 11 } }, extra || {});
  const htmlParaTexto = h => String(h ?? '').replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/\s*(div|p|li)\s*>/gi, '\n').replace(/<[^>]*>/g, '').trim();
  const ctx = vm.createContext({ window, console, setTimeout, clearTimeout, htmlParaTexto,
    document: { readyState: 'loading', addEventListener() {}, getElementById: () => null, querySelectorAll: () => [], createElement: () => ({ style: {} }) },
    localStorage: { getItem: () => null, setItem() {} } });
  (dadosDoSite || []).forEach(a => vm.runInContext(fs.readFileSync(path.join(raiz, a), 'utf8'), ctx, { filename: a }));
  const fonte = fs.readFileSync(path.join(raiz, 'js/monstros.js'), 'utf8');
  vm.runInContext(fonte.replace('window.GA_Monstros = {', 'window.__por = d => { dados = d; }; window.GA_Monstros = {'), ctx, { filename: 'monstros.js' });
  window.__por(dados);
  return window.GA_Combates;
}
const criatura = (id, nome, extra = {}) => Object.assign({ id, nome, nd: '5', situacao: {}, distincoes: [], distincoesAtivos: [], condicoesAtivas: [], statusMorte: null,
  stats: { pv: { padrao: '40', atual: '40' }, deslocamento: { padrao: '9m', atual: '' } } }, extra);
const inv = (C, t) => j(C._invocacoesDe(criatura('x', 'Conjurador', { ataques: 'Cajado +5 (1d6).<br>' + t })));

//  uma mesa com Iniciativa: as linhas guardam o elo (o id da mini-ficha) como a de verdade
function mesa(criaturas, extra) {
  const cena = { nome: 'Cripta', criaturas: criaturas };
  const ini = { linhas: [], mortos: new Set(), rodada: 3,
    quantas: () => 5, rodadaAtual: () => ini.rodada, mando: () => true,
    invocar(nome, n, mod, elos) {
      const ids = [];
      for (let k = 0; k < n; k++) {
        const e = (elos || [])[k] || {}, id = 'L' + (ini.linhas.length + 1);
        ids.push(id);
        ini.linhas.push({ id, nome: e.nome || nome + ' ' + (k + 1), criaturaId: e.criaturaId || '' });
      }
      return ids;
    },
    combatentes: () => ini.linhas.map(l => ({ id: l.id, nome: l.nome, tipo: 'criatura', fichaId: '', uid: '', criaturaId: l.criaturaId, morto: ini.mortos.has(l.id) })),
    marcarMorto(id, sim) { if (!ini.linhas.some(l => l.id === id)) return false; if (sim) ini.mortos.add(id); else ini.mortos.delete(id); return true; },
    tirar(ids) { ini.linhas = ini.linhas.filter(l => ids.indexOf(l.id) < 0); return ids.length; },
  };
  const publicadas = [];
  const C = combates({ painel: criaturas.map(c => c.id), sessoes: [{ mesa: '', cenas: [cena] }] }, Object.assign({
    GA_Iniciativa: ini,
    GA_Rolagens: { rolarEPublicar: () => ({ total: 4 }), publicar: p => publicadas.push(p) },
    GA_Dados: { rolar: () => 11, avaliar: e => ({ total: 5, detalhe: e + ' = 5' }) },
  }, extra || {}));
  return { C, cena, ini, publicadas };
}

const OSSOS = 'Erguer Ossos (Completa, 6 PM) A necromante conjura seis esqueletos em espaços desocupados em alcance curto. '
  + 'Eles agem a partir da próxima rodada dela, têm deslocamento 9m e podem gastar uma ação padrão para causar 1d8 pontos de dano de trevas '
  + 'em uma criatura adjacente. Os esqueletos têm For 1, Des 2, Defesa 15 e 1 PV, falham automaticamente em qualquer teste oposto ou de resistência '
  + 'e desaparecem quando mortos ou ao fim da cena.';
const COLOSSO = 'Conjurar Colosso (Completa, 9 PM) A bruxa conjura um colosso Enorme em um espaço desocupado em alcance curto. Ele tem Defesa 28, '
  + 'For 8, Des 0, 60 PV, deslocamento 9m e pode se mover uma vez por rodada. A bruxa pode gastar uma ação padrão para que ele cause 3d6+8 pontos '
  + 'de dano de impacto em uma criatura a até 3m.';

test('🐾 o nome de cada um: singular, com o número (ou com o tipo de cada um)', () => {
  const C = combates({ painel: [], sessoes: [] });
  const s = C._singular;
  assert.equal(s('mortos-vivos'), 'morto-vivo');
  assert.equal(s('elementais do veneno médios'), 'elemental do veneno médio');
  assert.equal(s('ninhadas de kobolds'), 'ninhada de kobolds', 'a palavra depois do "de" fica');
  assert.equal(s('dragões campeões'), 'dragão campeão');
  assert.equal(s('sombras Médias'), 'sombra Média');
  assert.equal(s('voracis'), 'voracis', '"-is" não é plural');
  assert.equal(s('kobolds'), 'kobold');
  assert.equal(C._nomeDeMembro('mortos-vivos', null, 2, 6), 'Morto-vivo 3');
  assert.equal(C._nomeDeMembro('monstro Grande', null, 0, 1), 'Monstro Grande', 'sozinho, sem número');
  assert.equal(C._nomeDeMembro('dragões campeões', ['ácido', 'fogo'], 1, 2), 'Dragão campeão (fogo)');
  assert.equal(C._nomeDeMembro('dragões campeões', ['ácido', 'fogo'], 2, 3), 'Dragão campeão 3 (ácido)', 'mais gente que tipos: o número volta');
});

test('🐾 as frases que a revisão achou: "cospe", Defesa nula, o séquito, a ordem solta e o tipo de cada um', () => {
  const C = combates({ painel: [], sessoes: [] });
  //  o verbo "cospe" e a Defesa nula (o lagash)
  assert.deepEqual(inv(C, 'Cuspir Vermes (Movimento) A larva cospe 1d4+1 vermes em espaços desocupados em alcance curto. Eles agem a partir da próxima rodada dela, '
    + 'têm deslocamento 6m e podem gastar uma ação padrão para causar 1d4 pontos de dano de ácido em uma criatura adjacente. Os vermes têm For -3, Des 1, '
    + 'Defesa nula (todo ataque os acerta) e 1 PV, falham automaticamente em qualquer teste oposto e desaparecem quando mortos ou ao fim da cena.'),
  [{ dado: '1d4+1', nome: 'vermes', mod: 1, for: -3, defesa: 0, nula: true, pv: 1, dano: '1d4', tipo: 'ácido', desloc: 6, falham: true, somem: true, hab: 'Cuspir Vermes' }]);
  //  o séquito que já vem junto: sem linha, age na vez de quem chama, testes com −5
  assert.deepEqual(inv(C, 'Guarda de Ossos O barão anda sempre acompanhado de oito ossudos. Eles agem na mesma iniciativa do barão, têm deslocamento 9m e podem gastar '
    + 'uma ação padrão para causar 1d8+2 pontos de dano de corte em uma criatura adjacente. Os ossudos têm For 2, Des 1, Defesa 20 e 1 PV e usam os valores do barão '
    + 'com -5 para qualquer teste oposto ou de resistência.'),
  [{ dado: '8', nome: 'ossudos', mod: 1, fixo: true, for: 2, defesa: 20, pv: 1, dano: '1d8+2', tipo: 'corte', desloc: 9, menos: 5, semVez: true, naVez: true, hab: 'Guarda de Ossos' }]);
  //  a ordem solta ("For, Des, PV, Defesa"), o sopro em cone e um tipo para cada um
  assert.deepEqual(inv(C, 'Chamar Wyrms (Completa) A rainha invoca 3 wyrms (um de cada tipo entre fogo, frio e luz) que surgem em espaços desocupados em alcance médio. '
    + 'Eles agem a partir da próxima rodada dela, têm deslocamento de voo 12m e podem gastar uma ação padrão para soprar em um cone de 6m, que causa 4d6 pontos de dano '
    + 'de seu tipo de energia. Os wyrms são Médios, têm For 3, Des 2, 40 PV, Defesa 22 e desaparecem quando mortos ou ao fim da cena.'),
  [{ dado: '3', nome: 'wyrms', mod: 2, fixo: true, defesa: 22, pv: 40, for: 3, dano: '4d6', tipos: ['fogo', 'frio', 'luz'], area: 'cone de 6 m', desloc: 12, somem: true, hab: 'Chamar Wyrms' }]);
  //  quem só age quando a dona gasta a ação dela: sem vez
  assert.deepEqual(inv(C, COLOSSO), [{ dado: '1', nome: 'colosso Enorme', mod: 0, fixo: true, defesa: 28, pv: 60, for: 8, dano: '3d6+8', tipo: 'impacto', desloc: 9, semVez: true, hab: 'Conjurar Colosso' }]);
  //  "6 capangas dragões": o nome é o que vem depois; "capangas da irmandade" fica
  assert.equal(inv(C, 'Servos (Completa) A deusa invoca 6 capangas dragões que surgem em espaços desocupados em alcance longo. Eles têm For 5, Des 1, 90 PV, Defesa 30.')[0].nome, 'dragões');
  assert.equal(inv(C, 'Bando (Completa) O chefe invoca 1d4 capangas da irmandade em espaços desocupados. Eles têm Des 2, Defesa 14 e 1 PV.')[0].nome, 'capangas da irmandade');
});

test('🐾 a ficha própria pelo nome e o "surgem" (sem achar duas vezes a mesma frase)', () => {
  const ficha = nome => ({ livro: { chave: 'npcs' }, cat: {}, def: { nome, chave: nome.toLowerCase().replace(/\s+/g, '-'), texto: '' } });
  const C = combates({ painel: [], sessoes: [] }, { GA_FichasProntas: { todas: () => [ficha('Sentinela de Elite'), ficha('Larva Gigante')] } });
  //  a quantidade antes do verbo; o nome no singular acha a ficha; "agem assim que surgem": na vez dele
  assert.deepEqual(inv(C, 'Guarda Real No começo de cada turno dele, 3 sentinelas de elite surgem em espaços desocupados em alcance médio. As sentinelas agem assim que surgem.'),
    [{ dado: '3', nome: 'sentinelas de elite', fixo: true, ficha: 'Sentinela de Elite', noTurno: true, hab: 'Guarda Real' }]);
  //  o verbo com o nome de uma ficha, sem "veja": reforço; sem ficha com esse nome, nada
  assert.deepEqual(inv(C, 'Ninhada (Completa) A rainha invoca 1d4 larvas gigantes. Elas surgem em espaços vazios e agem a partir da próxima rodada, em suas iniciativas.'),
    [{ dado: '1d4', nome: 'larvas gigantes', ficha: 'Larva Gigante', proxima: true, hab: 'Ninhada' }]);
  assert.deepEqual(inv(C, 'Ninhada (Completa) A rainha invoca 1d4 besouros. Eles surgem em espaços vazios.'), []);
  //  "(veja guerreiro de chifres, em Tormenta20, p. 287)": a ficha do livro básico, com o nome do parêntese
  assert.deepEqual(inv(C, 'Chamar Chifrudos (Completa) O demônio invoca 1d3+1 carvarel (veja guerreiro de chifres, em Tormenta20, p. 287). Eles surgem em alcance curto.'),
    [{ dado: '1d3+1', nome: 'carvarel', ficha: 'guerreiro de chifres', livro: 't20', hab: 'Chamar Chifrudos' }]);
  //  a mesma frase casa no verbo e no "surgem": um botão só
  assert.equal(inv(C, 'Ovos (Completa) A mãe invoca 1d6 larvas gigantes que surgem em espaços desocupados.').length, 1);
});

test('🐾 o molde que mora em outra ficha: "(veja Acólito de Kally)" lê a invocação de lá', () => {
  const C = combates({ painel: [], sessoes: [] }, {}, ['js/fichas-ameacas-arton-data.js', 'js/fichas-prontas.js']);
  const a = inv(C, 'Servos do Dragão (Completa) O sacerdote invoca 2d6+2 kobolds (veja Acólito de Kally).');
  assert.equal(a.length, 1);
  assert.deepEqual([a[0].dado, a[0].nome, a[0].emprestado, a[0].defesa, a[0].pv, a[0].dano, a[0].tipo, a[0].falham, a[0].somem],
    ['2d6+2', 'kobolds', 'Acólito de Kally', 12, 1, '1d6-1', 'corte', true, true], 'a quantidade é a daqui; o resto, de lá');
  assert.deepEqual(inv(C, 'Servos (Completa) O sacerdote invoca 2d6 lobos (veja Acólito de Kally).'), [], 'lá não há lobos: nada');
});

test('🐾 as mini-fichas: cada linha leva o id dela; o Owlbear e a fila acham a Defesa, o PV e o 💀', () => {
  const nec = criatura('n', 'Necromante', { ataques: 'Cajado +5 (1d6).<br>' + OSSOS });
  const { C, cena, ini, publicadas } = mesa([nec]);
  assert.match(C.invocar('n', 0).msg, /esqueletos: 6 entraram na Iniciativa/);
  const g = cena.capangas[0];
  assert.deepEqual(ini.linhas.map(l => l.nome), ['Esqueleto 1', 'Esqueleto 2', 'Esqueleto 3', 'Esqueleto 4', 'Esqueleto 5', 'Esqueleto 6']);
  assert.deepEqual(ini.linhas.map(l => l.criaturaId), [0, 1, 2, 3, 4, 5].map(k => g.id + '-k' + k), 'a linha leva o id da mini-ficha');
  //  o emCombate: a necromante e os 6, no formato do card
  const luta = j(C.emCombate());
  assert.equal(luta.length, 7);
  const e3 = luta.find(x => x.id === g.id + '-k2');
  assert.deepEqual([e3.nome, e3.pv, e3.defesaAlvo, e3.ficha.defesa, e3.morto, e3.desloc, e3.capanga.linha], ['Esqueleto 3', { atual: 1, max: 1 }, 15, 15, false, 9, 'L3']);
  assert.deepEqual([e3.ficha.ataques[0].dado, e3.ficha.ataques[0].tipo, e3.ficha.ataques[0].semAtaque], ['1d8', 'trevas', true]);
  assert.deepEqual(e3.resist, {}, '"falham em todo teste": sem número');
  assert.deepEqual(j(C.daCriatura(g.id + '-k2')), e3, 'o 🐉 e o Owlbear leem igual');
  assert.deepEqual(j(C.membro(g.id + '-k2')), { g: g.id, k: 2, linha: 'L3' });
  assert.equal(C.ehCapanga(g.id + '-k2'), true);
  assert.equal(C.ehCapanga(g.id + '-k6'), false, 'não há o sétimo');
  assert.equal(C.ehCapanga('n'), false);
  //  o dano da fila ou do Owlbear: 1 PV, cai; o 💀 vai na linha dele
  assert.equal(C.aplicar(g.id + '-k2', { dano: 5, tipoDano: 'corte' }), '−5 PV de corte · 💀 caiu');
  assert.deepEqual([...ini.mortos], ['L3']);
  const caido = j(C.emCombate()).find(x => x.id === g.id + '-k2');
  assert.deepEqual([caido.morto, caido.pv.atual], [true, 0]);
  assert.equal(C.aplicar(g.id + '-k2', { cura: 4 }), 'sumiu ao cair: a cura não o traz de volta', '"desaparecem quando mortos"');
  assert.equal(ini.mortos.has('L3'), true);
  //  a condição fica na mini-ficha dele
  assert.equal(C.aplicar(g.id + '-k0', { condicao: 'Abalado' }), 'Abalado');
  assert.deepEqual(j(C.emCombate()).find(x => x.id === g.id + '-k0').condicoes, ['Abalado']);
  assert.equal(C.aplicar(g.id + '-k0', { condicao: 'Abalado', tirar: true }), 'sem Abalado');
  assert.equal(g.cond, undefined, 'sem condição, o campo sai');
  //  o 💥 dele pelo Owlbear: sem ataque, com o nome dele e o alvo
  const r = j(C.rolarDoMapa(g.id + '-k0', { k: 'dano', i: 0, contra: { nome: 'Aria', defesa: 18 } }));
  assert.deepEqual([r.danos, r.semAtaque], [[{ valor: 5, tipo: 'trevas' }], true]);
  assert.deepEqual([publicadas.at(-1).criatura, publicadas.at(-1).pericia], ['💥 Esqueleto 1 (dano)', '1d8 de trevas · em Aria']);
  //  o card do grupo: uma mini-ficha por linha, com o 💀 e o 💥 de cada um
  const h = C._blocoCapangas(cena, 0, 0);
  assert.equal((h.match(/class="mz-cap-m[ "]/g) || []).length, 6);
  assert.match(h, /mz-cap-m mz-cap-m--caido">\s*<span class="mz-cap-m-nome">💀 Esqueleto 3<\/span>/);
  assert.match(h, /data-acao="cap-caiu"[^>]*data-k="2" aria-pressed="true"/);
  assert.match(h, /data-acao="cap-dano-um"[^>]*data-k="0"/);
  assert.doesNotMatch(h, /data-acao="cap-dano-um"[^>]*data-k="2"/, 'quem caiu não rola dano');
  assert.doesNotMatch(h, /data-acao="cap-pv"/, '1 PV: sem campo');
  //  a linha saiu da Iniciativa: a mini-ficha sai da luta
  ini.tirar(['L6']);
  assert.equal(j(C.emCombate()).length, 6);
});

test('🐾 a mini-ficha de PV cheio: o dano desce, o 💀 vem no 0, a cura levanta; sem linha, `mortos`', () => {
  const bruxa = criatura('b', 'Bruxa', { ataques: 'Garras +8 (1d6).<br>' + COLOSSO });
  const { C, cena, ini } = mesa([bruxa]);
  assert.match(C.invocar('b', 0).msg, /colosso Enorme: 1 chegou \(sem vez na Iniciativa: agem quando Bruxa manda\)/);
  assert.equal(ini.linhas.length, 0, 'sem vez: nenhuma linha');
  const g = cena.capangas[0], id = g.id + '-k0';
  let m = j(C.emCombate()).find(x => x.id === id);
  assert.deepEqual([m.nome, m.pv, m.defesaAlvo, m.capanga.linha], ['Colosso Enorme', { atual: 60, max: 60 }, 28, '']);
  assert.equal(C.aplicar(id, { dano: 25 }), '−25 PV');
  assert.deepEqual(j(g.pva), [35]);
  assert.equal(C.aplicar(id, { dano: 40 }), '−40 PV · 💀 caiu');
  assert.deepEqual(j([g.pva, g.mortos]), [[-5], [0]]);
  m = j(C.emCombate()).find(x => x.id === id);
  assert.deepEqual([m.morto, m.pv.atual], [true, -5]);
  assert.equal(C.aplicar(id, { cura: 10 }), '+15 PV · de pé', 'do −5 a 10 (a cura começa no 0)');
  assert.deepEqual(j([g.pva, g.mortos]), [[10], []]);
  //  o 💀/↺ da mini-ficha: cair à mão não mexe no PV; quem caiu pelo dano volta com 1
  assert.equal(C._alternarMembro(g.id, 0), true);
  assert.deepEqual(j([g.pva, g.mortos]), [[10], [0]]);
  assert.equal(C._alternarMembro(g.id, 0), true);
  assert.deepEqual(j([g.pva, g.mortos]), [[10], []], 'voltou com os 10 de antes');
  C.aplicar(id, { dano: 30 });
  assert.deepEqual(j([g.pva, g.mortos]), [[-20], [0]]);
  C._alternarMembro(g.id, 0);
  assert.deepEqual(j([g.pva, g.mortos]), [[1], []], 'de pé com −20 não existe: volta com 1');
  assert.equal(C._alternarMembro(g.id, 7), false, 'não há o oitavo');
  C.aplicar(id, { cura: 9 });
  //  o campo de PV na mini-ficha (rótulo com o nome dele)
  assert.match(C._blocoCapangas(cena, 0, 0), /data-acao="cap-pv"[^>]*data-k="0" value="10" min="-999" max="60" step="1" aria-label="PV de Colosso Enorme"/);
  //  o 💀 −1 do grupo sem linha vai no último de pé (e o `caidos` antigo ainda lê)
  assert.equal(C.menosUmCapanga(g.id), '💀 Um de colosso Enorme caiu (0 de pé)');
  assert.deepEqual(j(g.mortos), [0]);
  delete g.mortos; g.caidos = 1;
  assert.equal(j(C.emCombate()).find(x => x.id === id).morto, true, 'o grupo antigo, só com a conta');
});

test('🐾 o séquito com os testes de quem chama, −5', () => {
  const barao = criatura('br', 'Barão', {
    ataques: 'Espada +12 (2d6+5).<br>Guarda de Ossos O barão anda sempre acompanhado de dois ossudos. Eles agem na mesma iniciativa do barão, têm deslocamento 9m e podem gastar '
      + 'uma ação padrão para causar 1d8+2 pontos de dano de corte em uma criatura adjacente. Os ossudos têm For 2, Des 1, Defesa 20 e 1 PV e usam os valores do barão '
      + 'com -5 para qualquer teste oposto ou de resistência.',
    stats: { pv: { padrao: '80', atual: '80' }, deslocamento: { padrao: '9m', atual: '' }, fortitude: { padrao: '12', atual: '' }, reflexos: { padrao: '6', atual: '' }, vontade: { padrao: '9', atual: '' } } });
  const { C, cena } = mesa([barao]);
  assert.match(C.invocar('br', 0).msg, /ossudos: 2 chegaram \(sem linha na Iniciativa: agem na vez de Barão\)/);
  const m = j(C.emCombate()).find(x => x.capanga && x.capanga.k === 1);
  assert.deepEqual([m.nome, m.resist], ['Ossudo 2', { fortitude: 7, reflexos: 1, vontade: 4 }]);
  assert.match(C._blocoCapangas(cena, 0, 0), /nos testes, os valores de Barão −5/);
});
