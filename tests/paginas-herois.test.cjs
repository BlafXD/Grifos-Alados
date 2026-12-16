// 📖 As páginas do Heróis de Arton (15/12/2026, ideia 44). Cada poder, distinção
// e origem cita a página IMPRESSA onde o título DELE está — não a do começo da
// lista da classe ou da distinção (eram 447 uma ou duas páginas antes). Os casos
// abaixo são as armadilhas da conferência pelo PDF: a tabela que repete o nome
// antes do poder, o quadro com o mesmo título na página anterior, e o título no
// pé da página com o texto na seguinte.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');

function dados() {
  const window = {};
  const ctx = vm.createContext({ window, console });
  for (const a of ['poderes-data.js', 'poderes-classe-data.js', 'poderes-raca-origem-data.js', 'origens-data.js']) {
    vm.runInContext(fs.readFileSync(path.join(raiz, 'js', a), 'utf8'), ctx, { filename: a });
  }
  return window;
}
const lista = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v).flat() : []);

test('📖 cada poder do Heróis cita a página dele, inclusive nas armadilhas', () => {
  const w = dados();
  const todos = [].concat(lista(w.GA_PODERES), lista(w.GA_PODERES_CLASSE), lista(w.GA_ORIGENS))   // a raça/origem entra no GA_PODERES
    .filter(x => x && x.id && x.livro === 'herois');
  const pag = id => { const x = todos.find(y => y.id === id); assert.ok(x, 'achei ' + id); return x.pagina; };
  assert.ok(todos.length > 600, 'os do Heróis carregaram: ' + todos.length);
  assert.equal(pag('cavaleiro--mestre-das-posturas'), 63, 'era 62: o começo da lista do cavaleiro');
  assert.equal(pag('necromante--ritual-do-lich'), 37, 'a 36 é o quadro do ritual; o poder vem depois');
  assert.equal(pag('dist-batalha-conjurador-encouracado'), 180);
  assert.equal(pag('furia-aterrorizante'), 88, 'na 85 é só a tabela de poderes por raça');
  assert.equal(pag('dist-batalha-conjuracao-magibelica'), 180, 'na 179 é o quadro das técnicas');
  assert.equal(pag('encantar-itens-maiores'), 82, 'na 81 é a tabela dos itens');
  assert.equal(pag('cacador-de-ratos'), 47, 'o título partido em duas linhas');
});
