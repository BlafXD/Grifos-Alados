// Limites de tamanho nas regras do banco (09/12/2026, decisão 2 da auditoria).
// Regra do Firebase não mede o tamanho de um objeto, só o de cada texto, e não
// conta filhos. Então o limite é de FORMA: cada nó aceita só os campos que o
// site grava, e cada texto tem teto. Quantos itens alguém grava continua sem
// limite (nenhuma regra conta filhos), e a ficha e o baú ficaram de fora
// porque não têm forma fixa.
//
// Cada caso "passa" abaixo é o que o código grava hoje (o arquivo e a linha
// estão no comentário): se um dia o site gravar campo novo nesses nós, este
// teste é o lembrete de mexer na regra junto.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const json = v => JSON.parse(JSON.stringify(v));

const regras = (() => { try { return JSON.parse(fs.readFileSync(path.join(raiz, 'Inútil/firebase-rules.json'), 'utf8')).rules; } catch (e) { return null; } })();
const SEM = regras ? false : 'Inútil/firebase-rules.json não encontrado';

// ═══ O AVALIADOR ═══════════════════════════════════════════════════
//  .write em cascata até o caminho; .validate no caminho, em cada pai e em
//  TODO nó do valor escrito (com os $curingas), como o Realtime Database faz.
const pegar = (o, ps) => ps.reduce((v, k) => (v == null ? undefined : v[k]), o);
function foto(o, ps) {
  const v = pegar(o, ps);
  return {
    val: () => (v === undefined ? null : v), exists: () => v !== undefined && v !== null,
    child: p => foto(o, ps.concat(String(p).split('/'))), parent: () => foto(o, ps.slice(0, -1)),
    hasChild: k => !!v && typeof v === 'object' && v[k] != null,
    hasChildren: ks => !!v && typeof v === 'object' && (ks === undefined ? Object.keys(v).length > 0 : ks.every(k => v[k] != null)),
    isString: () => typeof v === 'string', isNumber: () => typeof v === 'number', isBoolean: () => typeof v === 'boolean',
  };
}
const TEXTO = 'String.prototype.beginsWith = String.prototype.startsWith; String.prototype.endsWith = String.prototype.endsWith; ' +
  'String.prototype.contains = String.prototype.includes; String.prototype.matches = function (r) { return r.test(String(this)); };';
const avaliar = (e, c) => (typeof e === 'string' ? vm.runInNewContext(TEXTO + e, c) : e);
const bom = (r, c) => !Object.hasOwn(r, '.validate') || !!avaliar(r['.validate'], c);
const AUTH = u => (u ? { uid: u, token: { email_verified: true } } : null);
function descer(regra, k, caps) {
  const c = Object.hasOwn(regra, k) ? k : Object.keys(regra).find(x => x.startsWith('$'));
  if (!c) return null;
  if (c.startsWith('$')) caps[c] = k;
  return regra[c];
}
function escrever(caminho, valor, u, banco) {
  const ps = caminho.split('/'), depois = json(banco);
  let o = depois; ps.slice(0, -1).forEach(k => { o = o[k] = o[k] || {}; });
  if (valor === null) delete o[ps.at(-1)]; else o[ps.at(-1)] = json(valor);
  const caps = {}; let regra = regras, ok = false;
  const ctx = aqui => ({ auth: AUTH(u), root: foto(banco, []), data: foto(banco, aqui), newData: foto(depois, aqui), now: Date.now(), ...caps });
  for (let i = 0; i <= ps.length; i++) {
    const aqui = ps.slice(0, i);
    if (!ok && regra['.write'] && avaliar(regra['.write'], ctx(aqui))) ok = true;
    if (pegar(depois, aqui) != null && !bom(regra, ctx(aqui))) return false;
    if (i === ps.length) break;
    regra = descer(regra, ps[i], caps); if (!regra) return ok;
  }
  const filhos = (r, aqui, c) => {
    const v = pegar(depois, aqui); if (!v || typeof v !== 'object') return true;
    return Object.keys(v).every(k => {
      if (v[k] == null) return true;                     // .validate não roda para o que é apagado
      const cp = { ...c }, rr = descer(r, k, cp); if (!rr) return true;
      const p = aqui.concat(k);
      return bom(rr, { auth: AUTH(u), root: foto(banco, []), data: foto(banco, p), newData: foto(depois, p), now: Date.now(), ...cp }) && filhos(rr, p, cp);
    });
  };
  return ok && filhos(regra, ps, caps);
}

const X = n => 'x'.repeat(n);
const sala = (extra = {}) => ({ mesas: { m: Object.assign({ dono: 'mestre', membros: {
  mestre: { nome: 'Mestre', papel: 'mestre', desde: 1 }, ana: { nome: 'Ana', papel: 'jogador', desde: 2 },
  eva: { nome: 'Eva', papel: 'espectador', desde: 3 } } }, extra) } });

// ═══ PEDIDO DE ENTRADA (qualquer conta verificada que saiba o endereço) ═══
test('pedido de entrada: só nome, e-mail e hora, cada um com teto', { skip: SEM }, () => {
  const b = sala();
  // js/mesa.js pedir(): { nome, email, quando }
  const pedido = { nome: 'Bia', email: 'bia@exemplo.com', quando: 1765000000000 };
  assert(escrever('mesas/m/pedidos/bia', pedido, 'bia', b), 'o pedido normal passa');
  assert(!escrever('mesas/m/pedidos/bia', { ...pedido, lixo: X(10) }, 'bia', b), 'campo a mais não passa');
  assert(!escrever('mesas/m/pedidos/bia', { ...pedido, nome: X(121) }, 'bia', b), 'nome com mais de 120 não passa');
  assert(!escrever('mesas/m/pedidos/bia', { ...pedido, email: X(255) }, 'bia', b), 'e-mail com mais de 254 não passa');
  assert(!escrever('mesas/m/pedidos/bia', { email: 'bia@exemplo.com', quando: 1 }, 'bia', b), 'sem nome não passa');
  assert(!escrever('mesas/m/pedidos/bia', { ...pedido, quando: 'ontem' }, 'bia', b), 'hora que não é número não passa');
  assert(!escrever('mesas/m/pedidos/bia', pedido, 'cid', b), 'ninguém pede por outra conta (regra de antes)');
  assert(escrever('mesas/m/pedidos/bia', null, 'mestre', { mesas: { m: { ...sala().mesas.m, pedidos: { bia: pedido } } } }), 'o mestre recusa (apaga)');
});

// ═══ MEMBROS (o mestre aprova; a própria conta entra na porta aberta) ═══
test('membro: nome, papel conhecido e data; nada além', { skip: SEM }, () => {
  const b = sala();
  // js/mesa.js aprovar(): { nome, papel, desde }
  assert(escrever('mesas/m/membros/bia', { nome: 'Bia', papel: 'jogador', desde: 5 }, 'mestre', b), 'o mestre aprova');
  assert(escrever('mesas/m/membros/bia', { nome: 'Bia', papel: 'auxiliar', desde: 5 }, 'mestre', b), 'auxiliar também');
  assert(!escrever('mesas/m/membros/bia', { nome: 'Bia', papel: 'rei', desde: 5 }, 'mestre', b), 'papel inventado não passa');
  assert(!escrever('mesas/m/membros/bia', { nome: X(121), papel: 'jogador', desde: 5 }, 'mestre', b), 'nome gigante não passa');
  assert(!escrever('mesas/m/membros/bia', { nome: 'Bia', papel: 'jogador', desde: 5, x: X(10) }, 'mestre', b), 'campo a mais não passa');
  assert(!escrever('mesas/m/membros/bia', { nome: 'Bia', desde: 5 }, 'mestre', b), 'sem papel não passa');
  // js/mesa.js trocar o papel: só o filho `papel`
  assert(escrever('mesas/m/membros/ana/papel', 'auxiliar', 'mestre', b), 'o mestre troca o papel');
  assert(!escrever('mesas/m/membros/ana/papel', 'xx', 'mestre', b));
  // js/mesa.js entrarNaMesa(): a porta aberta
  const aberta = sala({ entradaLivre: true });
  assert(escrever('mesas/m/membros/bia', { nome: 'Bia', papel: 'jogador', desde: 5 }, 'bia', aberta), 'entra sozinha na porta aberta');
  assert(!escrever('mesas/m/membros/bia', { nome: X(5000), papel: 'jogador', desde: 5 }, 'bia', aberta), 'mas não com nome gigante');
  assert(escrever('mesas/m/membros/ana', null, 'mestre', b), 'o mestre manda embora (apaga)');
  // js/mesa.js criar a sala: o próprio dono vira mestre
  assert(escrever('mesas/nova/membros/eu', { nome: 'Eu', papel: 'mestre', desde: 1 }, 'eu', {}), 'quem cria a sala vira mestre');
});

// ═══ A CONTA (usuarios/<uid>: qualquer conta Google escreve no próprio) ═══
test('a conta: gaveta, índice de mesas, cartas e fichas; nó desconhecido não', { skip: SEM }, () => {
  // js/gaveta.js subir(): { conteudo, em, porQuem }
  const g = { conteudo: X(200000), em: 1765000000000, porQuem: 'celular · Chrome' };
  for (const nome of ['prefs', 'anotacoes', 'mapa', 'bestiario', 'bases', 'viagens', 'bases@penitencia', 'viagens@mesa-2'])
    assert(escrever('usuarios/ana/gaveta/' + nome, g, 'ana', {}), 'a gaveta ' + nome + ' passa');
  assert(escrever('usuarios/ana/gaveta/bestiario', { ...g, conteudo: X(5000000) }, 'ana', {}), '5 milhões de letras ainda passam (o teto do localStorage)');
  assert(!escrever('usuarios/ana/gaveta/bestiario', { ...g, conteudo: X(5000001) }, 'ana', {}), 'acima disso não');
  assert(!escrever('usuarios/ana/gaveta/bestiario', { ...g, extra: 1 }, 'ana', {}), 'campo a mais não passa');
  assert(!escrever('usuarios/ana/gaveta/Outra Coisa', g, 'ana', {}), 'nome de gaveta fora do padrão não passa');
  assert(!escrever('usuarios/ana/gaveta/bestiario', { em: 1 }, 'ana', {}), 'gaveta sem conteúdo não passa');
  assert(!escrever('usuarios/ana/gaveta/bestiario', g, 'bia', {}), 'na gaveta dos outros, nunca (regra de antes)');
  // js/mesa.js: usuarios/<uid>/mesas/<id> = nome da mesa
  assert(escrever('usuarios/ana/mesas/penitencia', 'Penitência', 'ana', {}));
  assert(!escrever('usuarios/ana/mesas/penitencia', X(121), 'ana', {}));
  assert(!escrever('usuarios/ana/mesas/penitencia', { a: 1 }, 'ana', {}));
  // js/noticias-mesa.js: o índice das campanhas (regra de antes)
  assert(escrever('usuarios/ana/campanhas/c1', 'Campanha', 'ana', {}));
  // js/cartas.js guardar()/subir(): indice/<id> = o registro sem dono; img/<id> = a imagem
  const mini = 'data:image/webp;base64,' + 'A'.repeat(30000);
  const carta = { id: 'c1', em: 1765000000000, mesa: 'penitencia', mesaNome: 'Penitência', tipo: 'img', mini, k: 'guardada', titulo: X(120), texto: X(4000), deNome: 'Mestre' };
  assert(escrever('usuarios/ana/cartas/indice/c1', carta, 'ana', {}), 'a carta guardada passa');
  assert(escrever('usuarios/ana/cartas/indice/c2', { id: 'c2', em: 1, tipo: 'url', url: 'https://exemplo.com/a.png', k: 'pronta' }, 'ana', {}), 'a de endereço também');
  assert(!escrever('usuarios/ana/cartas/indice/c1', { ...carta, texto: X(4001) }, 'ana', {}), 'texto acima de 4000 não');
  assert(!escrever('usuarios/ana/cartas/indice/c1', { ...carta, outro: X(1001) }, 'ana', {}), 'campo qualquer acima de 1000 não');
  assert(!escrever('usuarios/ana/cartas/indice/c1', { ...carta, outro: { a: 1 } }, 'ana', {}), 'objeto dentro do registro não');
  assert(!escrever('usuarios/ana/cartas/indice/c1', { ...carta, mini: 'https://x' }, 'ana', {}), 'miniatura que não é imagem não');
  assert(escrever('usuarios/ana/cartas/img/c1', 'data:image/webp;base64,' + 'A'.repeat(800000), 'ana', {}), 'a imagem da carta passa');
  assert(!escrever('usuarios/ana/cartas/img/c1', 'data:image/webp;base64,' + 'A'.repeat(900000), 'ana', {}), 'acima de 900 mil não');
  assert(!escrever('usuarios/ana/cartas/img/c1', 'javascript:alert(1)', 'ana', {}), 'só data:image');
  assert(!escrever('usuarios/ana/cartas/lixo/c1', 'x', 'ana', {}), 'nó desconhecido dentro de cartas não');
  // js/cartas.js apagar: update({ 'indice/<id>': null, 'img/<id>': null }) = dois caminhos apagados
  const comCarta = { usuarios: { ana: { cartas: { indice: { c1: carta }, img: { c1: mini } } } } };
  assert(escrever('usuarios/ana/cartas/indice/c1', null, 'ana', comCarta) && escrever('usuarios/ana/cartas/img/c1', null, 'ana', comCarta), 'apagar a carta passa');
  // js/ficha-mesa.js: a ficha não tem forma fixa (fica livre)
  assert(escrever('usuarios/ana/fichas/f1', { id: 'f1', nome: 'Heliantor', atributos: { for: 2 }, inventario: [{ nome: 'Espada' }], dono: 'ana', atualizadoEm: 1 }, 'ana', {}), 'a ficha passa');
  assert(!escrever('usuarios/ana/fichas/f1', X(100), 'ana', {}), 'ficha que é só um texto não passa');
  // o resto da conta: nada além dos cinco nós
  assert(!escrever('usuarios/ana/qualquer', X(10), 'ana', {}), 'nó desconhecido na conta não passa');
  assert(escrever('usuarios/ana', null, 'ana', { usuarios: { ana: { gaveta: { prefs: g } } } }), 'apagar a conta inteira passa (a ideia 25)');
});

// ═══ ROLAGENS ═══════════════════════════════════════════════════════
test('rolagem: os campos que o js/rolagens.js monta, e mais nada', { skip: SEM }, () => {
  const b = sala();
  // js/rolagens.js publicar(): linha + pedidoDeArea() + limparAlvo() + limparAtq()
  const linha = {
    uid: 'ana', autor: 'Ana', criatura: 'Heliantor', pericia: 'Bola de Fogo', formula: '6d6 = 21', tipo: 'dano',
    ini: 14, fichaId: 'f_abc', quando: 1765000000000,
    area: { n: 'Bola de Fogo', q: 'esfera', a: 'esfera com 6m de raio', al: 'médio', r: 'Reflexos reduz à metade', d: '6d6', ti: 'fogo', cu: '', du: 'instantânea', cd: 17, pm: 6 },
    alvo: { l: 'lin_1', n: 'Goblin', c: 'card_9', cob: 'l' },
    atq: { k: 'mag', a: 'Bola de Fogo', f: '6d6', fn: 'Heliantor', i: 3, t: 21, nat: 12, m: 20, x: 2, td: 'fogo', ex: '+1d6 de luz', q: 'a1',
      p: [{ t: 15, td: 'fogo' }, { t: 6, td: 'luz' }], rs: 'ref', ef: 'metade', cd: 17 },
  };
  assert(escrever('mesas/m/rolagens/r1', linha, 'ana', b), 'a linha completa passa');
  assert(escrever('mesas/m/rolagens/r2', { uid: 'ana', autor: 'Ana', criatura: '', pericia: '', formula: 'oi, mesa', tipo: 'chat', quando: 1 }, 'ana', b), 'a mensagem simples passa');
  // js/rolagens.js revelar(): roladaEm, fimArea, doMapa
  assert(escrever('mesas/m/rolagens/r3', { uid: 'ana', autor: 'Ana', criatura: 'x', pericia: 'y', formula: '1d20 = 9', tipo: 'pericia', quando: 2, roladaEm: 1, fimArea: 'r1', doMapa: true }, 'ana', b), 'a revelada passa');
  assert(escrever('mesas/m/rolagens/r4', { ...linha, formula: X(8000) }, 'ana', b), '8000 letras na fórmula ainda passam');
  assert(!escrever('mesas/m/rolagens/r4', { ...linha, formula: X(8001) }, 'ana', b), 'acima disso não');
  assert(!escrever('mesas/m/rolagens/r4', { ...linha, lixo: 1 }, 'ana', b), 'campo a mais não passa');
  assert(!escrever('mesas/m/rolagens/r4', { ...linha, area: { ...linha.area, z: { a: 1 } } }, 'ana', b), 'objeto dentro da área não');
  // ✨ (12/12/2026, ideia 49) o que a magia soma vai na área, em pedaços de 80
  const soma = { ba: X(80), ba2: X(80), bi: '−1 em ataque e dano', co: 'Lento', lq: 'inimigos', fx: 1, au: 1, fo: 1 };
  assert(escrever('mesas/m/rolagens/r5', { ...linha, area: { ...linha.area, ...soma } }, 'ana', b), 'o que a magia soma passa');
  assert(!escrever('mesas/m/rolagens/r5', { ...linha, area: { ...linha.area, ...soma, ba: X(81) } }, 'ana', b), 'pedaço acima de 80 não');
  // 🎯 (15/12/2026, ideia 53) a magia em várias criaturas (l2…l12) e a sem dano
  // que vai pelo teste (sd, co): campos curtos que a regra de hoje já aceita
  const varios = { ...linha.alvo };
  for (let k = 2; k <= 12; k++) Object.assign(varios, { ['l' + k]: 'lin_' + k, ['n' + k]: X(60), ['c' + k]: 'card_' + k });
  assert(escrever('mesas/m/rolagens/r6', { ...linha, alvo: varios }, 'ana', b), '12 alvos passam sem regra nova');
  assert(escrever('mesas/m/rolagens/r7', { ...linha, tipo: 'chat', formula: '', atq: { k: 'mag', a: 'Teia', f: 'f_abc', fn: 'Heliantor', i: 2, q: 'mag', cd: 17, rs: 'ref', ef: 'anula', sd: 1, co: 'Enredado e Imóvel' } }, 'ana', b),
    'a magia sem dano (sd) com a condição de quem falha passa');
  // 🔨 (15/12/2026, ideia 38) o Golpe Pessoal montado: ir (a RD que o dano ignora)
  // e nt (o que fica com a mesa, até 120 letras), também sem regra nova
  assert(escrever('mesas/m/rolagens/r8', { ...linha, atq: { ...linha.atq, k: 'dano', ir: 10, nt: X(120) } }, 'ana', b), 'o golpe com o Penetrante e a nota passa');
  assert(!escrever('mesas/m/rolagens/r8', { ...linha, atq: { ...linha.atq, k: 'dano', nt: X(121) } }, 'ana', b), 'nota acima de 120 não');
  assert(!escrever('mesas/m/rolagens/r4', { ...linha, alvo: { ...linha.alvo, n: X(81) } }, 'ana', b), 'nome do alvo gigante não');
  assert(!escrever('mesas/m/rolagens/r4', { ...linha, atq: { ...linha.atq, p: [{ t: 1, td: 'x', z: 1 }] } }, 'ana', b), 'parte de dano com campo a mais não');
  assert(!escrever('mesas/m/rolagens/r4', { ...linha, uid: 'bia' }, 'ana', b), 'em nome de outro, nunca (regra de antes)');
  assert(!escrever('mesas/m/rolagens/r4', linha, 'eva', b), 'espectador não rola (regra de antes)');
});

// ═══ ELENCO ═════════════════════════════════════════════════════════
test('elenco: o nome de cada ficha, com teto', { skip: SEM }, () => {
  const b = sala();
  // js/tesouro.js publicarElenco(): { <id da ficha>: nome (até 80) }
  assert(escrever('mesas/m/elenco/ana', { f_1: 'Heliantor', f_2: X(80) }, 'ana', b));
  assert(!escrever('mesas/m/elenco/ana', { f_1: X(81) }, 'ana', b), 'nome acima de 80 não');
  assert(!escrever('mesas/m/elenco/ana', { f_1: { nome: 'x' } }, 'ana', b), 'objeto no lugar do nome não');
  assert(escrever('mesas/m/elenco/ana', null, 'ana', b), 'sem ficha na mesa, o nó sai');
});

// ═══ EFEITOS EM ÁREA ════════════════════════════════════════════════
test('efeito em área: os campos do modal e do Owlbear, com teto', { skip: SEM }, () => {
  const b = sala();
  // js/efeitos-area.js (o modal) e criarDoMapa() (o Owlbear)
  const ef = { nome: 'Bênção', bonus: '+1 em ataques', contrario: '', duracao: 'cena', magia: 'Bênção', porTurno: '', porTurnoTipo: '',
    de: 'Ana', autorUid: 'ana', criadoEm: 1765000000000,
    alvos: { lin_1: { rel: 'aliado', nome: 'Heliantor', fichaId: 'f_1', uid: 'ana', criaturaId: '' } } };
  assert(escrever('mesas/m/efeitosArea/e1', ef, 'ana', b), 'o efeito do modal passa');
  assert(escrever('mesas/m/efeitosArea/e2', { ...ef, doMapa: true, alvos: { ow_c_x: { rel: 'inimigo', nome: 'Goblin', criaturaId: 'x' } } }, 'ana', b), 'o do Owlbear passa');
  const comE1 = sala({ efeitosArea: { e1: ef } });
  assert(escrever('mesas/m/efeitosArea/e1/alvos', { lin_2: { rel: 'inimigo', nome: 'Orc', fichaId: '', uid: '', criaturaId: 'orc' } }, 'ana', comE1), 'trocar os alvos passa');
  assert(!escrever('mesas/m/efeitosArea/e1', { ...ef, bonus: X(2001) }, 'ana', b), 'bônus gigante não');
  assert(!escrever('mesas/m/efeitosArea/e1', { ...ef, lixo: 1 }, 'ana', b), 'campo a mais não');
  assert(!escrever('mesas/m/efeitosArea/e1', { ...ef, alvos: { a: { rel: 'x', z: 1 } } }, 'ana', b), 'alvo com campo a mais não');
  assert(!escrever('mesas/m/efeitosArea/e1/alvos', { a: { rel: 'x' } }, 'ana', sala()), 'alvos de um efeito que não existe não');
  assert(escrever('mesas/m/efeitosArea/e1', null, 'ana', comE1), 'tirar o efeito passa');
  assert(!escrever('mesas/m/efeitosArea/e1', ef, 'eva', b), 'espectador não (regra de antes)');
});

// ═══ 🗑 APAGAR MEUS DADOS DA NUVEM (ideia 25, js/apagar-conta.js) ═══
test('a própria conta apaga o que o botão apaga; o que é do mestre, não', { skip: SEM }, () => {
  const b = sala({
    fichas: { ana: { f1: { nome: 'Heliantor' } } }, elenco: { ana: { f1: 'Heliantor' } },
    pedidos: { bia: { nome: 'Bia', email: 'bia@exemplo.com', quando: 1 } },
  });
  b.usuarios = { ana: { gaveta: { prefs: { conteudo: '{}', em: 1, porQuem: 'x' } }, mesas: { m: 'Mesa' } } };
  assert(escrever('mesas/m/fichas/ana', null, 'ana', b), 'as fichas na mesa');
  assert(escrever('mesas/m/elenco/ana', null, 'ana', b), 'o nome no elenco');
  assert(escrever('mesas/m/pedidos/bia', null, 'bia', b), 'o pedido de entrada (de quem ainda não é membro)');
  assert(escrever('usuarios/ana', null, 'ana', b), 'a conta inteira');
  assert(!escrever('mesas/m/membros/ana', null, 'ana', b), 'sair da mesa continua com o mestre');
  assert(!escrever('mesas/m/fichas/ana', null, 'eva', b), 'ninguém apaga a ficha de outro');
});
