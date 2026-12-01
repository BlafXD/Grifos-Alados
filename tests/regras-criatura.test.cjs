// ⚖ As regras opcionais da mesa valendo nas criaturas (Heróis de Arton,
// p. 296–304), em js/monstros.js.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

function ambiente(ligadas = {}) {
  const pedidos = [];
  const window = { GA_esc: s => String(s ?? ''), addEventListener() {}, GA_guardar() { return true; }, GA_Sala: { id: 'aberta' }, GA_Dados: { rolar: () => 11 },
    GA_RegrasMesa: { vale: (f, k) => { pedidos.push([f.mesa, k]); return !!(ligadas[f.mesa] || []).includes(k); }, aoMudar() {} } };
  const ctx = vm.createContext({ window, console, setTimeout, clearTimeout, document: { readyState: 'loading', addEventListener() {}, getElementById: () => null }, localStorage: { getItem: () => null } });
  const fonte = fs.readFileSync(path.join(__dirname, '../js/monstros.js'), 'utf8');
  vm.runInContext(fonte.replace('window.GA_Monstros = {', 'window.__m = { regraCr, oportunidadesDoND, epicaCr, defesaComEpica, situacaoCr, testeDaCriatura, condsAte, penLesaoCr, por: d => { dados = d; } }; window.GA_Monstros = {'), ctx, { filename: 'monstros.js' });
  return { m: window.__m, pedidos };
}
const cr = o => Object.assign({ nome: 'Ogro', nd: '3', tipoTamanho: 'Humanoide Grande', situacao: {}, distincoes: [], distincoesAtivos: [], stats: { defesa: { padrao: '18', atual: '' }, reflexos: { padrao: '4', atual: '' } } }, o);
function com(ligadas, sessao = { mesa: 'camp' }) { const h = ambiente({ camp: ligadas, aberta: ligadas }); h.m.por({ sessoes: [sessao] }); return h; }

test('vale a regra da campanha da SESSÃO; sessão sem campanha usa a mesa aberta', () => {
  const h = ambiente({ camp: ['falhas'], aberta: ['mirados'] });
  h.m.por({ sessoes: [{ mesa: 'camp' }, { mesa: '' }] });
  assert.equal(h.m.regraCr(0, 'falhas'), true); assert.equal(h.m.regraCr(0, 'mirados'), false, 'a regra da outra mesa não vaza');
  assert.equal(h.m.regraCr(1, 'falhas'), false); assert.equal(h.m.regraCr(1, 'mirados'), true);
  assert.equal(h.m.regraCr(9, 'falhas'), false, 'sessão que não existe não quebra');
});
test('p. 297: ataques de oportunidade pelo patamar do ND', () => {
  const { m } = com([]), o = m.oportunidadesDoND;
  assert.deepEqual(['1/4', '1', '4', '5', '10', '11', '16', '17', '20'].map(o), [1, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.equal(o('S'), Infinity); assert.equal(o('S+'), Infinity); assert.equal(o(''), null); assert.equal(o('—'), null);
});
test('p. 297: Defesa Épica só entra na criatura se o mestre marcar o extra', () => {
  const so = com(['defesaEpica']), os2 = com(['defesaEpica', 'defesaEpicaCr']), soExtra = com(['defesaEpicaCr']);
  assert.equal(so.m.epicaCr(cr({ nd: '8' }), 0), 0); assert.equal(soExtra.m.epicaCr(cr({ nd: '8' }), 0), 0);
  assert.equal(os2.m.epicaCr(cr({ nd: '8' }), 0), 4); assert.equal(os2.m.epicaCr(cr({ nd: '7' }), 0), 3); assert.equal(os2.m.epicaCr(cr({ nd: '1/2' }), 0), 0); assert.equal(os2.m.epicaCr(cr({ nd: 'S' }), 0), 10); assert.equal(os2.m.epicaCr(cr({ nd: '' }), 0), 0);
  const d = os2.m.defesaComEpica(cr({ nd: '8' }), 0); assert.deepEqual([d.ep, d.base, d.total], [4, 18, 22]);
  const atual = os2.m.defesaComEpica(cr({ nd: '8', stats: { defesa: { padrao: '18', atual: '13' } } }), 0); assert.equal(atual.total, 17, 'o valor atual manda');
  const vazia = os2.m.defesaComEpica(cr({ nd: '8', stats: { defesa: { padrao: '', atual: '' } } }), 0); assert.equal(vazia.total, null);
});
test('p. 297: mirar e retaguarda só contam com a regra ligada', () => {
  const marcada = cr({ situacao: { miraMembro: true, costas: true } });
  assert.equal(com([]).m.situacaoCr(marcada, true, 0).soma, 0);
  assert.equal(com(['mirados']).m.situacaoCr(marcada, true, 0).soma, -5); assert.equal(com(['mirados', 'posicionamento']).m.situacaoCr(marcada, true, 0).soma, -3);
  assert.equal(com(['mirados']).m.situacaoCr(cr({ situacao: { miraCabeca: true } }), false, 0).soma, -10);
});
test('p. 304: lesões dão −2 cada, só no NPC importante e com a regra ligada', () => {
  const npc = cr({ npcImportante: true, lesoes: 2 });
  assert.equal(com(['lesoes']).m.penLesaoCr(npc, 0), 4); assert.equal(com(['morteAlternativa']).m.penLesaoCr(npc, 0), 4);
  assert.equal(com([]).m.penLesaoCr(npc, 0), 0); assert.equal(com(['lesoes']).m.penLesaoCr(cr({ lesoes: 2 }), 0), 0);
  assert.equal(com(['lesoes']).m.situacaoCr(npc, true, 0).soma, -4);
});
test('p. 297: cobertura leve soma +5 no Reflexos, e só nele', () => {
  const c = cr({ situacao: { cobReflexos: true }, stats: { reflexos: { padrao: '4', atual: '' }, fortitude: { padrao: '9', atual: '' } } });
  assert.equal(com(['coberturaLeve']).m.testeDaCriatura(c, 0, 'reflexos').mod, 9); assert.equal(com(['coberturaLeve']).m.testeDaCriatura(c, 0, 'fortitude').mod, 9, '9 é a própria Fortitude');
  assert.equal(com([]).m.testeDaCriatura(c, 0, 'reflexos').mod, 4);
  const t = com(['coberturaLeve', 'lesoes']).m.testeDaCriatura(Object.assign(c, { npcImportante: true, lesoes: 1 }), 0, 'reflexos');
  assert.equal(t.mod, 7); assert.equal(t.total, t.dado + 7); assert.match(t.nota, /cobertura leve/); assert.match(t.nota, /lesões/);
});
test('p. 300: efeitos críticos somam os das severidades menores, com a condição mais severa', () => {
  const { m } = com(['efeitosCriticos']), linha = [{ cond: 'fraco' }, { cond: 'sangrando' }, { cond: 'debilitado' }, {}], json = v => JSON.parse(JSON.stringify(v));
  assert.deepEqual(json(m.condsAte(linha, 0)), ['fraco']); assert.deepEqual(json(m.condsAte(linha, 1)), ['fraco', 'sangrando']);
  assert.deepEqual(json(m.condsAte(linha, 2)), ['sangrando', 'debilitado'], 'debilitado engole fraco'); assert.deepEqual(json(m.condsAte(linha, 3)), ['sangrando', 'debilitado']);
  assert.deepEqual(json(m.condsAte([{ cond: ['caido', 'lento'] }, { cond: 'caido' }], 1)), ['caido', 'lento'], 'sem repetir');
});
