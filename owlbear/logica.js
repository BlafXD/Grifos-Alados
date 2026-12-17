// ═══════════════════════════════════════════════════════════════════
//  OWLBEAR/LOGICA.JS — a parte da extensão que não fala com ninguém.
//  Sem Owlbear, sem rede, sem DOM: só contas. É o que os testes do Node
//  exercitam (tests/owlbear.test.cjs), e o resto da extensão só junta isto
//  com o Owlbear (fundo.js, painel.js, menu.js) e com o banco (banco.js).
//
//  AS TRÊS REGRAS QUE MANDAM AQUI (pedido dele, 01/12/2026):
//  1. Token só mostra ficha LIGADA À MÃO. O nome do token vira, no máximo,
//     uma SUGESTÃO que o mestre confirma — nome escrito com pressa erra.
//  2. Número de PV nunca vai para a tela de jogador nenhum: nem de criatura
//     (inimiga ou aliada), nem do personagem dos outros. PV e condições são
//     desenhos LOCAIS do mestre (OBR.scene.local), que nem saem do aparelho.
//  3. O que o jogador vê (a auréola de quem joga, o alcance de deslocamento
//     de um PERSONAGEM, e — se o mestre ligar — as condições aparentes)
//     segue a visibilidade do próprio token: token escondido, desenho
//     escondido.
// ═══════════════════════════════════════════════════════════════════

export const ID = 'com.grifosalados';
export const K = {
  LIGA: ID + '/liga',      // no token: { t: 'f' | 'c', id, n } — a ligação feita pelo mestre
  ITEM: ID + '/item',      // nos desenhos da extensão: { chave, v, sig }
  OPC: ID + '/opcoes',     // na sala: o que os jogadores veem
  VEZ: ID + '/vez',        // na sala: de quem é a vez (só nomes), para o painel dos jogadores
  EXT: ID + '/ext',        // no jogador: a extensão carregou aqui
  AREA: ID + '/area',      // na área desenhada: { nome, forma, m, efeito, lado, cor } — o mestre move e gira
  AREATXT: ID + '/areaTxt', // no rótulo preso à área
  PARTE: ID + '/parte',    // nas peças a mais de uma área de várias (a 2ª linha da Katana, os cubos), presas à 1ª
  ROL: ID + '/rolagens',   // na sala: as últimas rolagens do Grifos (o mestre publica, todos avisam)
  CAT: ID + '/magias',     // no token do personagem: as magias de área da ficha (o mestre grava; a lista da vez lê)
};
export const VERSAO = '1.0.0';
export const DESENHO = 5;   // muda quando o jeito de desenhar muda: os desenhos antigos são refeitos

export const OPCOES_PADRAO = Object.freeze({
  aureola: true,      // jogadores veem a auréola amarela de quem está na vez
  alcance: true,      // desenhar o alcance de deslocamento de quem está na vez
  alcanceJog: true,   // ...e os jogadores veem o alcance quando é a vez de um PERSONAGEM
  alcance2: true,     // ...e o dobro, mais apagado (andar duas vezes)
  condJog: false,     // jogadores veem as condições aparentes (sem número nenhum)
  pm: false,          // o rótulo do mestre mostra o PM dos personagens
  resultado: true,    // quem pôs a área vê o resultado quando o mestre aplica (sem PV nenhum)
  log: true,          // o resultado da área aplicada vai também para o log de rolagens do Grifos
  duracao: true,      // a área com duração (rodadas, cena, sustentada) sai do mapa quando acaba
});
export function opcoes(o) {
  const r = { ...OPCOES_PADRAO };
  if (o && typeof o === 'object') for (const k of Object.keys(OPCOES_PADRAO)) if (typeof o[k] === 'boolean') r[k] = o[k];
  return r;
}

// ── NOMES ──────────────────────────────────────────────────────────
export function norm(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
//  "Goblin 3" → "goblin"; "Kobold Arqueiro 12" → "kobold arqueiro"
export function base(s) { return norm(s).replace(/ ?[0-9]+$/, '').trim(); }
export function numeroDe(s) { const m = norm(s).match(/([0-9]+)$/); return m ? parseInt(m[1], 10) : null; }

export function jaroWinkler(a, b) {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const janela = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const ma = new Array(a.length).fill(false), mb = new Array(b.length).fill(false);
  let iguais = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = Math.max(0, i - janela); j < Math.min(b.length, i + janela + 1); j++) {
      if (mb[j] || a[i] !== b[j]) continue;
      ma[i] = mb[j] = true; iguais++; break;
    }
  }
  if (!iguais) return 0;
  let k = 0, trocas = 0;
  for (let i = 0; i < a.length; i++) {
    if (!ma[i]) continue;
    while (!mb[k]) k++;
    if (a[i] !== b[k]) trocas++;
    k++;
  }
  const jaro = (iguais / a.length + iguais / b.length + (iguais - trocas / 2) / iguais) / 3;
  let prefixo = 0;
  while (prefixo < 4 && prefixo < a.length && prefixo < b.length && a[prefixo] === b[prefixo]) prefixo++;
  return jaro + prefixo * 0.1 * (1 - jaro);
}
//  0 a 1. Pega o erro de digitação ("Bardo" × "Bhardo") e o nome curto do
//  token contra o nome inteiro da ficha ("Bhardo" × "Bhardo Pedra-Negra").
export function parecido(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const px = x.split(' ')[0], py = y.split(' ')[0];
  const primeiro = px.length >= 3 && px === py ? 0.9 : 0;
  //  o erro de digitação no PRIMEIRO nome, com o resto omitido
  //  ("Bardo" × "Bhardo Pedra-Negra") — vale um pouco menos que o nome todo
  const primeiroParecido = px.length >= 4 && py.length >= 4 ? jaroWinkler(px, py) * 0.96 : 0;
  return Math.max(jaroWinkler(x, y), jaroWinkler(x.replace(/ /g, ''), y.replace(/ /g, '')), primeiro, primeiroParecido);
}

// ── O CÓDIGO DA MESA ───────────────────────────────────────────────
//  O mestre copia do Grifos (🎛 Mestre → 🦉 Owlbear) e cola uma vez no
//  painel da extensão: "<sala>.<chave>". A chave abre só o resumo da mesa.
export function lerCodigo(txt) {
  const m = String(txt == null ? '' : txt).trim().match(/^([A-Za-z0-9_-]{1,64})[.]([A-Za-z0-9]{20,40})$/);
  return m ? { sala: m[1], chave: m[2] } : null;
}

// ── O QUE O GRIFOS PUBLICA ─────────────────────────────────────────
//  mesa = { fichas: { id: {n, j, pv:{a,m,t}, pm:{a,m}, c:[...], d, x} },
//           criaturas: { id: {n, pv:{a,m}, c:[...], d, x, r:{f,r,v}} },   r = Fortitude, Reflexos, Vontade
//           ini: { r, vez:{t,id,n}, prox:{t,id,n}, ordem:[{n,t,id,vez,morto}], esp:[nomes] },
//           rol: [{ id, a, c, p, t, nat }] }   esp = montada, esperando quem ainda não rolou
export function entidades(mesa) {
  const l = [];
  const m = mesa || {};
  for (const [id, e] of Object.entries(m.fichas || {})) if (e && typeof e === 'object') l.push({ t: 'f', id, ...e });
  for (const [id, e] of Object.entries(m.criaturas || {})) if (e && typeof e === 'object') l.push({ t: 'c', id, ...e });
  return l;
}
export function ligacao(token) {
  const v = token && token.metadata && token.metadata[K.LIGA];
  return v && (v.t === 'f' || v.t === 'c') && typeof v.id === 'string' && v.id ? v : null;
}
export function dadoDe(lig, mesa) {
  if (!lig || !mesa) return null;
  const grupo = lig.t === 'f' ? mesa.fichas : mesa.criaturas;
  const e = grupo && Object.prototype.hasOwnProperty.call(grupo, lig.id) ? grupo[lig.id] : null;
  return e && typeof e === 'object' ? { t: lig.t, id: lig.id, ...e } : null;
}
export const mesmaRef = (a, b) => !!(a && b && a.t === b.t && a.id === b.id);
export function nomeDoToken(t) { return String((t && t.text && t.text.plainText) || (t && t.name) || '').trim(); }

// ── SUGESTÕES (o nome AJUDA, nunca liga sozinho) ───────────────────
//  Um a um: o token sem ligação parecido o bastante com UMA ficha/criatura
//  livre, sem concorrente perto. Em grupo: três tokens "Goblin" e as
//  criaturas "Goblin 1, 2, 3" — da esquerda para a direita, num clique.
export function sugestoes(tokens, ents, minimo = 0.86) {
  const ligados = new Set(tokens.map(ligacao).filter(Boolean).map(l => l.t + ':' + l.id));
  const livresT = tokens.filter(t => !ligacao(t) && nomeDoToken(t));
  const livresE = ents.filter(e => !ligados.has(e.t + ':' + e.id) && e.n);
  const grupos = [], usadosT = new Set(), usadosE = new Set();
  //  em grupo primeiro: é o caso em que o um-a-um empata
  const porBaseT = new Map(), porBaseE = new Map();
  for (const t of livresT) { const b = base(nomeDoToken(t)); if (b) porBaseT.set(b, (porBaseT.get(b) || []).concat(t)); }
  for (const e of livresE) { if (e.t !== 'c' || numeroDe(e.n) == null) continue; const b = base(e.n); porBaseE.set(b, (porBaseE.get(b) || []).concat(e)); }
  for (const [b, ts] of porBaseT) {
    const es = porBaseE.get(b);
    if (!es || ts.length < 2 || es.length < 2) continue;
    if (ts.some(t => numeroDe(nomeDoToken(t)) != null)) continue;   // "Goblin 2" no token: vai no um a um
    const tOrd = ts.slice().sort((p, q) => ((p.position || {}).x - (q.position || {}).x) || ((p.position || {}).y - (q.position || {}).y));
    const eOrd = es.slice().sort((p, q) => numeroDe(p.n) - numeroDe(q.n));
    const n = Math.min(tOrd.length, eOrd.length);
    const pares = [];
    for (let i = 0; i < n; i++) { pares.push({ token: tOrd[i].id, ent: { t: eOrd[i].t, id: eOrd[i].id, n: eOrd[i].n } }); usadosT.add(tOrd[i].id); usadosE.add(eOrd[i].t + ':' + eOrd[i].id); }
    grupos.push({ base: b, rotulo: eOrd[0].n.replace(/ ?[0-9]+$/, ''), pares, sobra: tOrd.length - n });
  }
  const um = [];
  for (const t of livresT) {
    if (usadosT.has(t.id)) continue;
    const notas = livresE.filter(e => !usadosE.has(e.t + ':' + e.id)).map(e => ({ e, nota: parecido(nomeDoToken(t), e.n) })).sort((p, q) => q.nota - p.nota);
    if (!notas.length || notas[0].nota < minimo) continue;
    if (notas[1] && notas[0].nota - notas[1].nota < 0.04) continue;   // empate: não adivinha
    um.push({ token: t.id, tokenNome: nomeDoToken(t), ent: { t: notas[0].e.t, id: notas[0].e.id, n: notas[0].e.n }, nota: notas[0].nota, exato: notas[0].nota === 1 });
  }
  //  duas sugestões para a mesma ficha: nenhuma das duas vale
  const conta = new Map();
  for (const s of um) { const k = s.ent.t + ':' + s.ent.id; conta.set(k, (conta.get(k) || 0) + 1); }
  return { um: um.filter(s => conta.get(s.ent.t + ':' + s.ent.id) === 1), grupos };
}

// ── DESLOCAMENTO NA GRADE DO PRÓPRIO MAPA ──────────────────────────
//  A métrica é a que o mestre escolheu no Owlbear (a mesma da régua dele):
//  quantos quadrados cabem no deslocamento, pela ESCALA da grade da cena.
const UN_METRO = new Set(['m', 'metro', 'metros', 'mt', 'mts']);
const UN_PE = new Set(['ft', 'pe', 'pes', 'feet', 'foot']);
const UN_QUADRADO = new Set(['q', 'sq', 'quadrado', 'quadrados', 'square', 'squares', 'casa', 'casas', 'cell', 'cells']);
//  Quantos quadrados (com fração) cabem em tantos metros, pela escala da grade.
export function celulasFrac(metros, escala) {
  const m = Number(metros);
  if (!Number.isFinite(m) || m < 0 || !escala) return null;
  const mult = Number(escala.multiplier), u = norm(escala.unit || '');
  if (!(mult > 0)) return null;
  let emUnidade;
  if (!u || UN_METRO.has(u)) emUnidade = m;
  else if (UN_PE.has(u)) emUnidade = m / 0.3048;
  else if (UN_QUADRADO.has(u)) emUnidade = m / 1.5;       // T20: um quadrado = 1,5 m
  else return null;                                        // unidade que não sei converter: não desenho errado
  return emUnidade / mult;
}
export function celulas(metros, escala) {
  const c = celulasFrac(metros, escala);
  return c == null ? null : Math.floor(c + 1e-9);
}

// ── ✨ ÁREAS NO MAPA (02/12/2026) ────────────────────────────────────
//  A área de uma magia, desenhada pela extensão em METROS e na escala da
//  grade da cena — com o nome escrito (no lugar do círculo de cabeça). Ela
//  sabe quem está dentro: o token cujo CENTRO cai na área. Ligada a um 🔆
//  efeito em área do Grifos, a lista de dentro vira os alvos dele.
export const FORMAS_AREA = Object.freeze({
  circulo: 'Círculo (raio)', quadrado: 'Quadrado (lado)', cone: 'Cone (comprimento)', linha: 'Linha (comprimento)',
  //  as de VÁRIAS PEÇAS: cada clique da mira põe uma (Controlar Terra, Katana Celestial)
  cubos: 'Cubos soltos (lado de cada)', linhas: 'Linhas (comprimento de cada)',
});
//  a peça de cada uma: o cubo é um quadrado de uma casa; cada linha é uma linha
const PECA_DA_FORMA = Object.freeze({ cubos: 'quadrado', linhas: 'linha' });
export const ehDeVarias = forma => temChave(PECA_DA_FORMA, forma);
//  quantas peças cabem: os cubos do Controlar Terra crescem de 2 em 2 (no nível 20,
//  com 20 PM por magia, passam de 40); as linhas são 2 (em V) ou 4 (em X)
export const MAX_PECAS = Object.freeze({ cubos: 60, linhas: 4 });
export function quantasPecas(forma, n) {
  if (!ehDeVarias(forma)) return 0;
  const q = inteiro(n, 1, MAX_PECAS[forma]);
  return q == null ? (forma === 'linhas' ? 2 : 9) : q;
}
//  Quem conta como aliado e quem como inimigo dentro da área (o 🔆 dá o
//  "bônus" ao aliado e o "contrário" ao inimigo):
export const LADOS_AREA = Object.freeze({
  pj: 'Personagens aliados · criaturas inimigas',
  cr: 'Criaturas aliadas · personagens inimigos',
  aliados: 'Todos como aliados',
  inimigos: 'Todos como inimigos',
});
export const CORES_AREA = Object.freeze({ ouro: '#ffd23f', vermelho: '#e5533d', azul: '#4aa3ff', verde: '#5cc46a', roxo: '#b07cff' });

// ── O QUE A ÁREA FAZ (02/12/2026, pedido dele) ─────────────────────
//  "Muitas das coisas já existem": em vez de escrever o efeito à mão, a
//  área escolhe do que a ficha já entende —
//   · ENQUANTO ESTIVER DENTRO: ± em perícias, ataque e dano, Defesa ou
//     deslocamento, para os aliados e/ou para os inimigos (vira o 🔆 do
//     Grifos e o ⚡ do painel da ficha já com o número certo);
//   · NA HORA (uma vez, quando a área é posta): dano (com o tipo), cura, PV
//     temporários e condição — com ou sem teste de resistência (Fortitude,
//     Reflexos, Vontade) e a CD de quem lançou. Quem passa sofre metade (ou
//     nada). O dano é SUGESTÃO: o mestre confere resistências antes.
export const TESTES_AREA = Object.freeze({ fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' });
//  os alcances do ⚡ da ficha (js/ficha.js, EFEITO_ALCANCES), menos "uma perícia"
export const ALCANCES_MOD = Object.freeze({ tudo: 'perícias, ataque e dano', pericias: 'perícias', ataquedano: 'ataque e dano', defesa: 'Defesa', deslocamento: 'deslocamento' });
//  `escolhe` (17/12/2026): a habilidade de um alvo, ou de até N. A forma é o
//  ALCANCE dela, e quem é pego o mestre marca no ⚡
export const QUEM_AREA = Object.freeze({ todos: 'Todos dentro', inimigos: 'Só os inimigos', aliados: 'Só os aliados', escolhe: 'Só quem o mestre marcar' });
//  os mesmos tipos do 🎯 controlador do Grifos (js/disparos.js)
export const TIPOS_DANO = Object.freeze(['ácido', 'corte', 'eletricidade', 'essência', 'fogo', 'frio', 'impacto', 'luz', 'perfuração', 'psíquico', 'trevas']);
const temChave = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
function inteiro(v, min, max) {
  if (v === '' || v == null) return null;
  const n = Math.round(Number(String(v).replace('−', '-').replace(',', '.')));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : null;
}
//  ± enquanto estiver dentro: { v: −99…99 (0 = nada), alc }
export function limparMod(o) {
  if (!o || typeof o !== 'object') return null;
  const v = inteiro(o.v, -99, 99);
  return v ? { v, alc: temChave(ALCANCES_MOD, o.alc) ? o.alc : 'tudo' } : null;
}
//  "+2 em perícias, ataque e dano"; "−1,5 m de deslocamento"… o texto que o
//  🔆 mostra na ficha (o jogador pode trocar por outro no formulário)
export function textoDoMod(mod) {
  const m = limparMod(mod);
  if (!m) return '';
  const s = (m.v < 0 ? '−' : '+') + Math.abs(m.v);
  return m.alc === 'deslocamento' ? s + ' m de deslocamento' : m.alc === 'defesa' ? s + ' na Defesa' : s + ' em ' + ALCANCES_MOD[m.alc];
}
//  O que acontece NA HORA, conferido. Sem nada (nem dano, nem cura, nem PV
//  temporário, nem condição): null. Teste sem CD não é teste.
export function limparHora(h) {
  if (!h || typeof h !== 'object') return null;
  const dano = exprDado(h.dano), cura = exprDado(h.cura), temp = inteiro(h.temp, 0, 999) || 0;
  const cond = String(h.cond == null ? '' : h.cond).trim().slice(0, 40);
  if (!dano && !cura && !temp && !cond) return null;
  const cd = inteiro(h.cd, 1, 99);
  const teste = temChave(TESTES_AREA, h.teste) && cd && (dano || cond) ? h.teste : '';
  return {
    dano, tipo: dano && TIPOS_DANO.includes(h.tipo) ? h.tipo : '', cura, temp, cond,
    teste, cd: teste ? cd : 0, passou: teste && h.passou === 'nada' ? 'nada' : 'metade',
    quem: temChave(QUEM_AREA, h.quem) ? h.quem : 'todos',
  };
}
//  Os dados já rolados quando a área foi posta: { dano: { t, d }, cura: { t, d } }
export function limparRolado(r) {
  if (!r || typeof r !== 'object') return null;
  const um = x => (x && typeof x === 'object' && Number.isFinite(Number(x.t)) ? { t: Math.max(0, Math.min(9999, Math.round(Number(x.t)))), d: String(x.d == null ? '' : x.d).slice(0, 160) } : null);
  const o = {}, dano = um(r.dano), cura = um(r.cura);
  if (dano) o.dano = dano;
  if (cura) o.cura = cura;
  return dano || cura ? o : null;
}
//  O que a área guarda no metadado, já conferido (ele vem da cena: qualquer
//  extensão ou cópia pode ter mexido)
export function limparArea(m) {
  const o = m && typeof m === 'object' ? m : {};
  const txt = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const metros = Number(o.m);
  return {
    nome: txt(o.nome, 60) || 'Área',
    forma: Object.prototype.hasOwnProperty.call(FORMAS_AREA, o.forma) ? o.forma : 'circulo',
    m: Number.isFinite(metros) && metros > 0 ? Math.min(300, metros) : 1.5,
    efeito: /^[A-Za-z0-9_-]{1,60}$/.test(String(o.efeito || '')) ? String(o.efeito) : '',
    nasce: !!o.nasce, criado: !!o.criado,
    //  ✨ (ideia 49) a magia de alvo: a lista de quem foi pego é a do instante em que caiu
    fx: !!o.fx,
    lado: Object.prototype.hasOwnProperty.call(LADOS_AREA, o.lado) ? o.lado : 'pj',
    cor: Object.prototype.hasOwnProperty.call(CORES_AREA, o.cor) ? o.cor : 'ouro',
    bonus: txt(o.bonus, 240), contra: txt(o.contra, 240),
    //  quem pôs (o nome do personagem do token de onde ela saiu, ou o do jogador)
    de: txt(o.de, 40),
    //  o token de onde o cone ou a linha SAI: quem lança não é atingido pelo próprio sopro
    origem: /^[A-Za-z0-9_-]{1,64}$/.test(String(o.origem || '')) ? String(o.origem) : '',
    //  📏 o alcance da magia (curto, médio, longo, pessoal) e o token de quem
    //  lançou: o 🎯 de mirar de novo não deixa a área passar do alcance
    al: temChave(ALCANCES_AREA, o.al) ? o.al : '',
    lt: /^[A-Za-z0-9_-]{1,64}$/.test(String(o.lt || '')) ? String(o.lt) : '',
    //  🎯 o pedido da ficha que virou esta área (o painel tira o botão dele)
    rq: /^[A-Za-z0-9_-]{1,40}$/.test(String(o.rq || '')) ? String(o.rq) : '',
    ma: limparMod(o.ma), mi: limparMod(o.mi),
    hora: limparHora(o.hora), rolado: limparRolado(o.rolado),
    resolvido: !!o.resolvido,
    //  🧩 a área de várias peças: quantas e o desenho de cada uma (no giro e no
    //  lugar da 1ª) — é por elas que se conta quem está dentro
    n: quantasPecas(o.forma, o.n), partes: ehDeVarias(o.forma) ? limparPartes(o.partes) : [],
    //  ⏳ a duração (p. 226) e, na de rodadas, a rodada e a vez em que começou
    du: limparDuracao(o.du), r0: inteiro(o.r0, 0, 9999) || 0, n0: txt(o.n0, 60),
    //  🔥 a magia da ficha: quanto custa, de qual ficha sai (`fp`) e se o mestre
    //  já pediu o gasto (`pago`) — o PM sai quando a área cai, uma vez só
    pm: inteiro(o.pm, 0, 99) || 0, fp: /^[A-Za-z0-9_-]{1,80}$/.test(String(o.fp || '')) ? String(o.fp) : '', ft: o.ft === 'c' ? 'c' : 'f', pago: !!o.pago,
  };
}
//  as peças: até 40, cada uma um polígono de 3 a 8 pontos [x, y]
function limparPartes(v) {
  const ok = q => Array.isArray(q) && q.length === 2 && q.every(n => Number.isFinite(n) && Math.abs(n) < 1e7);
  return (Array.isArray(v) ? v : []).slice(0, MAX_PECAS.cubos)
    .filter(p => Array.isArray(p) && p.length >= 3 && p.length <= 8 && p.every(ok))
    .map(p => p.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]));
}

// ── OS DADOS DA EXTENSÃO ─────────────────────────────────────────────
//  "6d12", "2d8+4", "21": só somas de dados e números (é o que dano e cura
//  pedem). Devolve a expressão arrumada, ou '' se não é uma.
export function exprDado(txt) {
  const s = String(txt == null ? '' : txt).toLowerCase().replace(/\s+/g, '').replace(/[−–]/g, '-');
  if (!s || s.length > 40 || !/^[+-]?(\d{0,3}d\d{1,4}|\d{1,4})([+-](\d{0,3}d\d{1,4}|\d{1,4}))*$/.test(s)) return '';
  for (const t of s.match(/\d*d\d+/g) || []) {
    const [q, l] = t.split('d');
    if ((q !== '' && (+q < 1 || +q > 100)) || +l < 2 || +l > 1000) return '';
  }
  return s.replace(/^\+/, '');
}
//  Rola a expressão: { t: total (nunca abaixo de 0), d: '6d12 (8, 7, 6, 5, 4, 4) + 3' }
export function rolarExpr(txt, rnd = Math.random) {
  const s = exprDado(txt);
  if (!s) return null;
  let t = 0;
  const partes = [];
  for (const [, sinal, termo] of s.matchAll(/([+-]?)(\d*d\d+|\d+)/g)) {
    const neg = sinal === '-';
    let v, d;
    if (termo.includes('d')) {
      const [q, l] = termo.split('d');
      const rs = Array.from({ length: q === '' ? 1 : +q }, () => 1 + Math.floor(rnd() * +l));
      v = rs.reduce((a, b) => a + b, 0);
      d = (q === '' ? 1 : +q) + 'd' + l + ' (' + rs.join(', ') + ')';
    } else { v = +termo; d = termo; }
    t += neg ? -v : v;
    partes.push((partes.length ? (neg ? ' − ' : ' + ') : neg ? '−' : '') + d);
  }
  return { t: Math.max(0, t), d: partes.join('') };
}
export const d20 = (rnd = Math.random) => 1 + Math.floor(rnd() * 20);

// ── ⚡ RESOLVER A ÁREA NA HORA ────────────────────────────────────────
//  Quem a área pega de saída, pelo "em quem" (todos, só inimigos, só aliados)
//  Na de escolher, só vem marcado quando não há escolha: um adversário só no
//  alcance (ou, na cura, um aliado só).
export function pegaNaHora(rel, quem, hora, dentro) {
  if (quem === 'escolhe') {
    const lado = hora && hora.cura && !hora.dano && !hora.cond ? 'aliado' : 'inimigo';
    return rel === lado && (dentro || []).filter(x => x && x.rel === lado).length === 1;
  }
  return quem === 'inimigos' ? rel === 'inimigo' : quem === 'aliados' ? rel === 'aliado' : true;
}
//  T20 arredonda para baixo. Sem teste (ou não rolou ainda: null): o dano todo.
export function danoSugerido(total, passou, regra) {
  const t = Math.max(0, Math.round(Number(total) || 0));
  if (passou !== true) return t;
  return regra === 'nada' ? 0 : Math.floor(t / 2);
}
//  "💥 34 de fogo · Reflexos CD 18 reduz à metade" — para o aviso e o cartão
export function resumoDaHora(h, rolado) {
  const hora = limparHora(h);
  if (!hora) return '';
  const r = limparRolado(rolado) || {}, p = [];
  if (hora.dano) p.push('💥 ' + (r.dano ? r.dano.t : hora.dano) + (hora.tipo ? ' de ' + hora.tipo : ''));
  if (hora.cura) p.push('✚ ' + (r.cura ? r.cura.t : hora.cura) + ' PV');
  if (hora.temp) p.push('🛡 ' + hora.temp + ' PV temporários');
  if (hora.cond) p.push('🌀 ' + hora.cond);
  if (hora.teste) p.push(TESTES_AREA[hora.teste] + ' CD ' + hora.cd + (!hora.dano || hora.passou === 'nada' ? ' evita' : hora.cond ? ' reduz à metade e evita a condição' : ' reduz à metade'));
  return p.join(' · ');
}

// ── 🎲 AS ROLAGENS DO GRIFOS NA SALA ─────────────────────────────────
//  O resumo traz as últimas (`rol`); o mestre as põe no metadado da sala e
//  cada um avisa as que ainda não viu. Conferidas: vêm do banco e da sala.
export function limparRolagens(l) {
  const txt = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  return (Array.isArray(l) ? l : []).filter(r => r && typeof r === 'object' && /^[A-Za-z0-9_-]{1,40}$/.test(String(r.id || ''))).slice(-8).map(r => {
    const o = { id: String(r.id), a: txt(r.a, 40), c: txt(r.c, 80), p: txt(r.p, 60) };
    if (Number.isFinite(Number(r.t)) && r.t !== '' && r.t != null) o.t = Math.round(Number(r.t) * 100) / 100;
    if (r.nat === 20 || r.nat === 1) o.nat = r.nat;
    if (Number.isFinite(Number(r.q)) && Number(r.q) > 0) o.q = Math.round(Number(r.q));
    //  🎯 a magia que a ficha mandou mirar: a área, a ficha de quem lançou
    //  (`f`) e se foi o próprio mestre (`m`), que mira no aparelho dele
    const ar = limparPedidoArea(r.ar);
    if (ar) {
      o.ar = ar;
      if (/^[A-Za-z0-9_-]{1,80}$/.test(String(r.f || ''))) o.f = String(r.f);
      if (r.m === 1) o.m = 1;
    }
    //  ✋ quem lançou largou a magia sustentada na ficha: a área daquele pedido sai do mapa
    if (/^[A-Za-z0-9_-]{1,40}$/.test(String(r.af || ''))) o.af = String(r.af);
    return o;
  });
}
//  🎯 Os pedidos da ficha que JÁ viraram área (03/12/2026, achado no teste ao
//  vivo): a área sai do mapa (aplicada, largada, fim da duração) e o pedido
//  voltava a ser botão, e a mesma magia caía de novo sem gastar PM. O mestre
//  anota cada `rq` que vê na cena e publica com as rolagens da sala (`fe`).
export function limparFeitos(l) {
  return [...new Set((Array.isArray(l) ? l : []).filter(x => typeof x === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(x)))].slice(-8);
}
export function textoDaRolagem(r) {
  const quem = r.c || r.a || 'alguém';
  if (r.ar) {
    const f = lerAreaTexto(r.ar.a);
    return '🎯 ' + (r.ar.q || quem) + ': ' + r.ar.n + (f ? ' (' + textoDaForma(f.forma, f.m, f.n) + ')' : '') + ' — mira no mapa';
  }
  //  a linha que já começa com o seu sinal (✋ largou a magia) não ganha o 🎲
  const ic = /^\p{Extended_Pictographic}/u.test(quem) ? '' : '🎲 ';
  return ic + quem + (r.p ? ' · ' + r.p : '') + (r.t != null ? ': ' + String(r.t).replace('.', ',') : '') + (r.nat === 20 ? ' ✨ 20 natural!' : r.nat === 1 ? ' 💀 1 natural' : '');
}

// ── 🎯 A MAGIA QUE VEM DA FICHA (02/12/2026, pedido dele) ────────────
//  O 🎯 do cartão da magia (js/ficha.js) manda o texto do livro como ele é —
//  "esfera com 6m de raio", "médio", "Reflexos reduz à metade" — com o dano
//  já somando os aprimoramentos ligados e a CD da ficha. Viaja pelo log de
//  rolagens da mesa e chega aqui pelo resumo; o Owlbear de quem lançou
//  começa a mira sozinho. As contas do texto ficam aqui, testadas.
const semAcento = s => String(s == null ? '' : s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
//  "esfera com 6m de raio" → { forma: 'circulo', m: 6 } (o RAIO: o círculo
//  desenhado tem 12 m de ponta a ponta); "cone de 4,5m"; "cubo de 9m";
//  "quadrado com 18m de lado". O que não é desenho (criaturas escolhidas, 9
//  cubos soltos, 2 km) fica de fora: null.
const NUMEROS = Object.freeze({ um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4 });
const quantos = w => NUMEROS[w] || Number(w) || 0;
export function lerAreaTexto(txt) {
  const s = semAcento(txt).replace(/(\d),(\d)/g, '$1.$2');
  if (!s || /\d\s*km\b/.test(s)) return null;
  //  🧩 "9 cubos com 1,5m de lado" (Controlar Terra): cubos soltos, um por clique
  let x = /^\s*(\d{1,2})\s+cubos\s+(?:com\s+|de\s+)?(\d+(?:\.\d+)?)\s*m\b/.exec(s);
  if (x) { const n = Number(x[1]), m = Number(x[2]); return n >= 1 && n <= MAX_PECAS.cubos && m > 0 && m <= 30 ? { forma: 'cubos', m, n } : null; }
  //  "duas linhas de 30m" sozinha
  x = /^\s*(duas|dois|tres|quatro|\d)\s+linhas\s+(?:com\s+|de\s+)?(\d+(?:\.\d+)?)\s*m\b/.exec(s);
  if (x) { const n = quantos(x[1]), m = Number(x[2]); return n >= 2 && n <= MAX_PECAS.linhas && m > 0 && m <= 300 ? { forma: 'linhas', m, n } : null; }
  let forma = '';
  //  (03/12/2026) + o "domo com 6m de raio" (Refúgio), a "área de 6m de raio"
  //  (Runa de Proteção) e a "aura de 9m" (Perturbação Sombria): todos o raio
  if ((x = /\b(?:esfera|nuvem|cilindro|circulo|explosao|domo|area)\b[^0-9]*?(\d+(?:\.\d+)?)\s*m\s*de\s*raio/.exec(s)) || (x = /\braio\s+de\s+(\d+(?:\.\d+)?)\s*m\b/.exec(s))
    || (x = /\baura\s+(?:com\s+|de\s+)(\d+(?:\.\d+)?)\s*m\b/.exec(s))) forma = 'circulo';
  else if ((x = /\bcone\s+(?:com\s+|de\s+)?(\d+(?:\.\d+)?)\s*m\b/.exec(s))) forma = 'cone';
  else if ((x = /\blinha\s+(?:com\s+|de\s+)?(\d+(?:\.\d+)?)\s*m\b/.exec(s))) forma = 'linha';
  else if ((x = /\b(?:quadrado|cubo)\s+(?:com\s+|de\s+)?(?:ate\s+)?(\d+(?:\.\d+)?)\s*m\b/.exec(s))) forma = 'quadrado';
  const m = x ? Number(x[1]) : 0;
  const r = forma && m > 0 && m <= 300 ? { forma, m } : null;
  //  🧩 "linha de 60m OU duas linhas de 30m" (Katana Celestial; com o
  //  aprimoramento, "uma linha de 120m ou quatro linhas de 30m"): a outra
  //  escolha vai junto — a mira troca com a tecla V
  const y = r && forma === 'linha' ? /\bou\s+(duas|dois|tres|quatro|\d)\s+linhas\s+(?:com\s+|de\s+)?(\d+(?:\.\d+)?)\s*m\b/.exec(s) : null;
  if (y) { const n = quantos(y[1]), m2 = Number(y[2]); if (n >= 2 && n <= MAX_PECAS.linhas && m2 > 0 && m2 <= 300) r.alt = { forma: 'linhas', m: m2, n }; }
  return r;
}
//  "médio" → 'medio'; "pessoal ou toque" → 'pessoal'; o resto (toque, 2km,
//  ilimitado, veja texto) não limita: ''
export function lerAlcanceTexto(txt) {
  const s = semAcento(txt).trim();
  for (const k of ['pessoal', 'toque', 'curto', 'medio', 'longo']) if (s.startsWith(k)) return k;
  return '';
}
//  "Reflexos reduz à metade" → { teste: 'reflexos', passou: 'metade' };
//  "Vontade anula" (e "desacredita", da ilusão) → passou: 'nada'. "Parcial" e
//  "veja texto" ficam com a metade — o mestre acerta no ⚡ resolver, que é
//  sugestão de qualquer jeito.
//  (12/12/2026, da mesa dele) "Reflexos reduz à metade E EVITA a condição": o
//  "evita" é da condição; o dano é a METADE. Lido como "nada", quem passava no
//  sopro de quase todo dragão não recebia nem o dano nem o pop-up.
export function lerResistencia(txt) {
  const s = semAcento(txt);
  const teste = /fortitude/.test(s) ? 'fortitude' : /reflexos/.test(s) ? 'reflexos' : /vontade/.test(s) ? 'vontade' : '';
  return { teste, passou: !/\bmetade\b/.test(s) && /\b(?:anula|evita|desacredita)\b/.test(s) ? 'nada' : 'metade' };
}
//  o pedido como ele viaja (vem do banco e da sala: conferido)
//  { n: nome, q: quem lança, a: área, al: alcance, r: resistência, d: dano, ti: tipo, cu: cura, cd,
//    co: a condição de quem falha ("Em Chamas"; 12/12/2026) }
export function limparPedidoArea(ar) {
  if (!ar || typeof ar !== 'object') return null;
  const txt = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const o = { n: txt(ar.n, 60), q: txt(ar.q, 40), a: txt(ar.a, 80), al: txt(ar.al, 30), r: txt(ar.r, 60), d: exprDado(ar.d), ti: txt(ar.ti, 20), cu: exprDado(ar.cu), du: txt(ar.du, 40), co: txt(ar.co, 40) };
  const cd = inteiro(ar.cd, 1, 99), pmN = Math.round(Number(ar.pm)), pm = pmN >= 1 && pmN <= 99 ? pmN : 0;
  if (!o.n || !lerAreaTexto(o.a)) return null;
  for (const k of Object.keys(o)) if (!o[k]) delete o[k];
  if (cd) o.cd = cd;
  //  🔥 o custo em PM (com os aprimoramentos): sai da ficha quando a área cai
  if (pm) o.pm = pm;
  //  ✨ (12/12/2026, ideia 49) o que a magia soma: o que os aliados ganham (`ba`)
  //  e os inimigos sofrem (`bi`) — no banco, em dois pedaços de 80; na lista da
  //  vez, já juntos —, quem a condição pega (`lq`), e as marcas `fx` (magia de
  //  alvo: quem foi pego fica com o efeito), `au` (aura: anda com quem lança) e
  //  `fo` (quem lança fica de fora)
  const dois = k => [txt(ar[k], 170), txt(ar[k + '2'], 80)].filter(Boolean).join(' · ').slice(0, 240);
  const ba = dois('ba'), bi = dois('bi');
  if (ba) o.ba = ba;
  if (bi) o.bi = bi;
  if (ar.lq === 'inimigos' || ar.lq === 'aliados') o.lq = ar.lq;
  //  `bo` (17/12/2026): o alcance conta da BORDA de quem lança (as da criatura);
  //  `es`: não é área, é escolher até N alvos no alcance
  for (const k of ['fx', 'au', 'fo', 'bo']) if (ar[k] === 1 || ar[k] === true) o[k] = 1;
  const es = inteiro(ar.es, 1, 20);
  if (es) o.es = es;
  return o;
}
//  🎯 A LISTA DA VEZ (03/12/2026, ideia 3): as magias de área da ficha, cada
//  uma com o id dela na ficha (`i`) — a ponte manda, o mestre grava no token
export function limparCatalogo(l) {
  let peso = 0;
  return (Array.isArray(l) ? l : []).map(x => {
    const p = limparPedidoArea(x), i = String((x && x.i) || '');
    //  `s`: a ficha não tem PM para ela agora (o botão fica apagado)
    //  ⟳ (12/12/2026, ideia 51) `lm`: o limite da habilidade da criatura ("recarga:
    //  movimento"); `u`: por que não está pronta agora; `rc`: o rótulo do ⟳
    const uso = {};
    for (const k of ['lm', 'u', 'rc']) if (x && typeof x[k] === 'string' && x[k].trim()) uso[k] = x[k].trim().slice(0, 40);
    //  `g` (17/12/2026): é magia. A lista do painel separa a magia da habilidade
    //  (o sopro do dragão) e do poder (o sacrário do clérigo)
    return p && /^[A-Za-z0-9_-]{1,40}$/.test(i) ? Object.assign({ i }, p, x.s ? { s: 1 } : {}, x.g ? { g: 1 } : {}, uso) : null;
  }).filter(Boolean).slice(0, MAX_CATALOGO).filter(x => (peso += JSON.stringify(x).length) <= 12000);
}
//  o arcanista de nível alto passava de 12, e a magia que sobrava sumia da lista.
//  O token leva a lista inteira: 24 linhas ou 12 mil letras, o que vier antes
export const MAX_CATALOGO = 24;
//  🎯 (17/12/2026) a linha da lista de mira, em texto curto: "círculo 6 m ·
//  alcance médio · 6d6 fogo · Reflexos CD 17 · cena". A conta por extenso
//  (metade, evita…) continua na dica do botão.
export function detalhesDaMira(x) {
  const p = areaDoPedido(x);
  if (!p) return '';
  const h = p.hora || {}, l = [p.es ? textoDosAlvos(p.es) + ' a até ' + fmtMetros(p.m) : textoDaForma(p.forma, p.m, p.n).replace(/ de (?=\d)/, ' ').replace(/ de (?:raio|lado)$/, '')];
  if (p.alcance && !p.es) l.push(p.alcance === 'pessoal' ? 'em quem lança' : 'alcance ' + String(ALCANCES_AREA[p.alcance]).split(' (')[0].toLowerCase());
  if (h.dano) l.push(h.dano + (h.tipo ? ' ' + h.tipo : ''));
  if (h.cura) l.push('cura ' + h.cura);
  if (h.cond) l.push(h.cond);
  if (p.bonus) l.push(p.bonus + (p.contra ? ' (aliados)' : ''));
  if (p.contra) l.push(p.contra + ' (inimigos)');
  if (h.teste) l.push(TESTES_AREA[h.teste] + ' CD ' + h.cd);
  if (p.du) l.push(String(DURACOES_AREA[p.du] || p.du).split(' (')[0].toLowerCase());
  return l.join(' · ');
}
//  quantos a habilidade pega: "1 alvo", "até 3 alvos" (20 = quantos quiser)
export const textoDosAlvos = n => (n === 1 ? '1 alvo' : n >= 20 ? 'alvos à escolha' : 'até ' + n + ' alvos');
//  ⟳ a área que caiu é de uma criatura e a habilidade dela tem limite de uso (a
//  recarga do dragão, "uma vez por cena"): o mestre avisa o Grifos, que marca
export function temLimite(a, mesa) {
  const c = a && a.ft === 'c' && mesa && mesa.criaturas ? mesa.criaturas[a.fp] : null;
  return !!c && limparCatalogo(c.ar).some(x => x.lm && x.n === String(a.nome || '').trim());
}
//  O pedido vira o que a extensão desenha: nome, forma, metros, alcance e o
//  que faz na hora (dano com o tipo, cura, teste e CD). O cone e a linha
//  saem sempre de quem lança: não têm alcance.
export function areaDoPedido(ar) {
  const p = limparPedidoArea(ar);
  if (!p) return null;
  const f = lerAreaTexto(p.a), res = lerResistencia(p.r);
  const alcance = saiDeQuemLanca(f.forma) ? '' : lerAlcanceTexto(p.al);
  const hora = limparHora({ dano: p.d || '', tipo: TIPOS_DANO.includes(p.ti) ? p.ti : '', cura: p.cu || '', cond: p.co || '',
    teste: res.teste, cd: p.cd, passou: res.passou, quem: p.es ? 'escolhe' : p.lq || (p.d || p.co ? 'todos' : p.cu ? 'aliados' : 'todos') });
  const o = { nome: p.n, quem: p.q || '', forma: f.forma, m: f.m, alcance, hora, du: lerDuracaoTexto(p.du) };
  if (f.n) o.n = f.n;
  if (f.alt) o.alt = f.alt;
  if (p.pm) o.pm = p.pm;
  //  ✨ (ideia 49) o 🔆 nasce com a área: o texto de cada lado e as marcas
  if (p.ba) o.bonus = p.ba;
  if (p.bi) o.contra = p.bi;
  for (const k of ['fx', 'au', 'fo', 'bo']) if (p[k]) o[k] = 1;
  if (p.es) o.es = p.es;
  //  a peça posta em cima de quem recebe (Físico Divino em um aliado): quem está
  //  debaixo dela recebe, seja ficha ou criatura — o lado é o do que ela faz
  if (p.fx && /^\s*\d+ cubos? de 1,5\s?m\b/i.test(p.a) && !p.ba !== !p.bi) o.lado = p.ba ? 'aliados' : 'inimigos';
  return o;
}
//  ⇄ a outra forma que o livro dá (só a de várias peças: as linhas da Katana)
export function limparAlt(a) {
  if (!a || typeof a !== 'object' || !ehDeVarias(a.forma)) return null;
  const m = Number(a.m);
  return m > 0 && m <= 300 ? { forma: a.forma, m, n: quantasPecas(a.forma, a.n) } : null;
}
//  o cone, a linha e as linhas saem de quem lança (não têm alcance; giram em volta dele)
export const saiDeQuemLanca = forma => forma === 'cone' || forma === 'linha' || forma === 'linhas';
//  O pedido vira um MODELO do formulário (os nomes dos campos do painel): a
//  magia mirada pela ficha entra nas ⚡ Rápidas, para repetir sem a ficha.
//  `de` (17/12/2026): a ficha de quem é e o custo. Sem ele, repetir pela
//  Rápida lançava a magia de graça ("eu tinha 22 PM, mirei, apliquei e ficou 22")
export function modeloDoPedido(p, de) {
  const h = (p && p.hora) || {};
  return { nome: String((p && p.nome) || '').slice(0, 60), forma: p.forma, m: String(p.m).replace('.', ','), cor: 'ouro', alcance: p.alcance || '',
    n: p.n ? String(p.n) : '', du: limparDuracao(p.du),
    chDano: !!h.dano, chCura: !!h.cura, chTemp: false, chCond: !!h.cond, chMod: false,
    dano: h.dano || '', tipo: h.tipo || '', cura: h.cura || '', temp: '', cond: h.cond || '', teste: h.teste || '', cd: h.cd ? String(h.cd) : '',
    passou: h.passou || 'metade', quem: h.quem || 'todos', ma: '', mi: '', alc: 'tudo', bonus: '', contra: '', lado: 'pj', presa: false, mirar: true,
    pm: de && de.fp && p.pm ? p.pm : 0, fp: de && de.fp && p.pm ? String(de.fp).slice(0, 80) : '', ft: de && de.ft === 'c' ? 'c' : 'f' };
}
//  a Rápida cobra da ficha dela: saindo do token de OUTRO, é só o desenho
export const cobraDaRapida = (mo, lig) => !!mo && Number(mo.pm) > 0 && !!mo.fp && (!lig || (lig.t === (mo.ft === 'c' ? 'c' : 'f') && lig.id === mo.fp));
//  "esfera de 6 m de raio", "cone de 9 m", "quadrado de 6 m de lado"
export function textoDaForma(forma, m, n) {
  const t = fmtMetros(m), q = quantasPecas(forma, n);
  return forma === 'circulo' ? 'círculo de ' + t + ' de raio' : forma === 'quadrado' ? 'quadrado de ' + t + ' de lado' : forma === 'cone' ? 'cone de ' + t : forma === 'linha' ? 'linha de ' + t
    : forma === 'cubos' ? q + (q === 1 ? ' cubo de ' : ' cubos de ') + t : forma === 'linhas' ? q + (q === 1 ? ' linha de ' : ' linhas de ') + t : t;
}

// ── ⏳ A DURAÇÃO DA ÁREA (03/12/2026, pedido dele; p. 226) ────────────
//  "Caso a habilidade afete uma área, seus efeitos permanecem nessa área pela
//  sua duração." A área guarda a duração e sai do mapa quando ela acaba:
//   · N rodadas — conta pela iniciativa, do ponto em que nasceu (a rodada e a
//     vez de quem estava agindo) até o MESMO ponto N rodadas depois;
//   · cena — a cena é o combate: sai quando a iniciativa termina;
//   · sustentada — fica enquanto quem lançou pagar o PM; sai quando ele larga
//     na ficha (o ✋ do painel do turno) ou quando o combate termina.
//  Instantânea, permanente, 1 dia, horas: '' — fica até alguém tirar.
export const DURACOES_AREA = Object.freeze({
  '': 'Fica até tirar', cena: 'Cena (sai no fim do combate)', sust: 'Sustentada (sai quando quem lança larga)',
  r1: '1 rodada', r2: '2 rodadas', r3: '3 rodadas', r4: '4 rodadas', r5: '5 rodadas', r6: '6 rodadas', r10: '10 rodadas',
});
export function limparDuracao(v) {
  const s = String(v == null ? '' : v);
  return s === 'cena' || s === 'sust' || /^r[1-9]\d?$/.test(s) ? s : '';
}
//  o texto do livro: "sustentada", "3 rodadas", "cena, até ser descarregada"
export function lerDuracaoTexto(txt) {
  const s = semAcento(txt).trim();
  if (/^sustentada/.test(s)) return 'sust';
  const r = /^(\d{1,2})\s+rodadas?\b/.exec(s);
  if (r) return limparDuracao('r' + Number(r[1]));
  return /^(?:1\s+)?cena\b/.test(s) ? 'cena' : '';
}
const rodadasDe = du => { const x = /^r(\d+)$/.exec(du || ''); return x ? Number(x[1]) : 0; };
//  Onde a duração está agora. `vez` = { r: a rodada, n: quem está agindo } (sem
//  combate: null). { txt, acabou }; sem duração: null.
export function estadoDaDuracao(a, vez) {
  const du = limparDuracao(a && a.du);
  if (!du) return null;
  if (du === 'cena') return { txt: 'cena', acabou: false };
  if (du === 'sust') return { txt: '✋ sustentada', acabou: false };
  const n = rodadasDe(du), r0 = Number(a.r0) || 0, nome = String(a.n0 || '');
  const rod = k => k + (k === 1 ? ' rodada' : ' rodadas');
  if (!(r0 > 0) || !vez || !(vez.r >= 1)) return { txt: '⏳ ' + rod(n), acabou: false };
  const fim = r0 + n, falta = fim - vez.r;
  if (vez.r > fim || (vez.r === fim && (!nome || vez.n === nome))) return { txt: '⏳ acabou', acabou: true };
  return { txt: falta >= 1 ? '⏳ ' + rod(falta) : '⏳ até a vez de ' + nome, acabou: false };
}
//  o rótulo escrito na área: "✨ Teia · 6 m · Aria · ⏳ 2 rodadas"
export function rotuloDaArea(a, vez) {
  const forma = a.feitio || a.forma, d = estadoDaDuracao(a, vez), q = quantasPecas(forma, a.n);
  const tam = forma === 'cubos' ? q + (q === 1 ? ' cubo' : ' cubos') : forma === 'linhas' ? q + ' × ' + fmtMetros(a.m) : fmtMetros(a.m);
  return '✨ ' + String(a.nome || 'Área') + ' · ' + tam + (a.de ? ' · ' + a.de : '') + (d ? ' · ' + d.txt : '');
}
//  O que o fundo do MESTRE faz a cada mudança da iniciativa:
//   · comecar — a área de rodadas posta fora do combate começa a contar agora;
//   · tirar   — a duração acabou (ou o combate terminou: cena, sustentada e rodadas);
//   · rotulos — o texto de cada uma (o fundo só troca o que mudou).
//  `ligado` = a opção do mestre: desligada, só os rótulos contam.
export function planoDaDuracao(areas, vez, fimDoCombate, ligado) {
  const out = { comecar: [], tirar: [], rotulos: [] };
  for (const a of areas || []) {
    const du = limparDuracao(a && a.du);
    if (!du) continue;
    if (ligado && fimDoCombate) { out.tirar.push(a.id); continue; }
    if (vez && vez.r >= 1 && du.charAt(0) === 'r' && !(Number(a.r0) > 0)) {
      out.comecar.push({ id: a.id, r0: vez.r, n0: String(vez.n || '').slice(0, 60) });
      out.rotulos.push({ id: a.id, txt: rotuloDaArea(Object.assign({}, a, { r0: vez.r, n0: vez.n }), vez) });
      continue;
    }
    const e = estadoDaDuracao(a, vez);
    if (ligado && e && e.acabou) { out.tirar.push(a.id); continue; }
    out.rotulos.push({ id: a.id, txt: rotuloDaArea(a, vez) });
  }
  return out;
}

// ── 📏 O ALCANCE (02/12/2026, pedido dele) ──────────────────────────
//  "Posso colocar a área até alcance curto (9 metros)": o alcance (p. 224) é
//  a distância de quem lança até o PONTO DE ORIGEM da área — a área pode
//  passar dele ("caso alguma parte da área esteja além do alcance, a área é
//  afetada normalmente"). Curto 9 m (6 quadrados), médio 30 m (20), longo
//  90 m (60). Pessoal: a área sai de quem lança e, se faz mal, não o pega
//  (p. 225). Medido pela métrica da cena, como o deslocamento e a régua.
export const ALCANCES_AREA = Object.freeze({ '': 'Sem limite', pessoal: 'Pessoal (em quem lança)', toque: 'Toque (1,5 m)', curto: 'Curto (9 m)', medio: 'Médio (30 m)', longo: 'Longo (90 m)' });
export const METROS_ALCANCE = Object.freeze({ toque: 1.5, curto: 9, medio: 30, longo: 90 });
//  A distância em QUADRADOS pela métrica da cena (a mesma da régua do mestre).
//  ALTERNATING: a 1ª diagonal vale 1, a 2ª vale 2 (meia casa a mais em média).
export function normaNaGrade(dx, dy, metrica, tipoGrade) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if ((tipoGrade && tipoGrade !== 'SQUARE') || metrica === 'EUCLIDEAN') return Math.hypot(ax, ay);
  if (metrica === 'MANHATTAN') return ax + ay;
  if (metrica === 'ALTERNATING') return Math.max(ax, ay) + Math.min(ax, ay) / 2;
  return Math.max(ax, ay);   // CHEBYSHEV, o padrão do Owlbear
}
//  O alcance em quadrados a partir do CENTRO de quem lança: os do livro (9 m
//  = 6) mais a metade do espaço dele (½ casa no Médio; 1 no Grande, 2×2).
//  null: sem limite, ou a escala da cena não converte.
export function alcanceEmQuadrados(alcance, escala, tam) {
  if (!temChave(METROS_ALCANCE, alcance)) return null;
  const c = celulasFrac(METROS_ALCANCE[alcance], escala);
  return c == null ? null : Math.round(c) + Math.max(1, Number(tam) || 1) / 2;
}
//  O ponto `p` da cena trazido para dentro do alcance, na mesma direção:
//  `lim` = { c: centro de quem lança, h: quadrados, dpi, metrica, tipo }.
//  Devolve { x, y, preso } — preso: o mouse estava além do alcance.
export function limitarAoAlcance(p, lim) {
  if (!p) return null;
  if (!lim || !lim.c || !(lim.h > 0) || !(lim.dpi > 0)) return { x: p.x, y: p.y, preso: false };
  const dx = (p.x - lim.c.x) / lim.dpi, dy = (p.y - lim.c.y) / lim.dpi;
  const n = normaNaGrade(dx, dy, lim.metrica, lim.tipo);
  if (n <= lim.h + 1e-9) return { x: p.x, y: p.y, preso: false };
  const k = lim.h / n;
  return { x: lim.c.x + dx * k * lim.dpi, y: lim.c.y + dy * k * lim.dpi, preso: true };
}
//  Onde o Shift encaixa a área que ANDA (p. 225): a esfera surge na
//  INTERSEÇÃO de quatro quadrados (o canto); o quadrado cobre casas inteiras —
//  lado com número par de casas tem o meio num canto; ímpar, no meio de uma casa.
export function encaixeDaArea(forma, metros, escala) {
  //  🧩 o cubo de 1,5 m é uma casa: vai sempre no meio dela (mesmo sem Shift)
  if (forma === 'cubos') return { cantos: false, meio: true, sempre: true };
  if (forma !== 'quadrado') return { cantos: true, meio: false };
  const c = celulasFrac(metros, escala), n = c == null ? 0 : Math.round(c);
  return n % 2 === 1 ? { cantos: false, meio: true } : { cantos: true, meio: false };
}

// ── ✔ O RESULTADO PARA QUEM LANÇOU (02/12/2026, pedido dele) ─────────
//  Quando o mestre aplica a área (⚡ resolver), quem a pôs recebe o que
//  aconteceu em cada um: passou ou falhou no teste, o dano, a condição, a
//  cura. Nunca o PV de ninguém, nem o número do teste (o bônus da criatura
//  não vaza) — e quem está escondido nem entra na lista.
export function limparResultado(d) {
  if (!d || typeof d !== 'object') return null;
  const txt = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const itens = (Array.isArray(d.itens) ? d.itens : []).slice(0, 20).map(x => {
    if (!x || typeof x !== 'object' || !txt(x.n, 40)) return null;
    const o = { n: txt(x.n, 40) };
    if (x.ok === true || x.ok === false) o.ok = x.ok;
    const dano = inteiro(x.dano, 0, 9999), cura = inteiro(x.cura, 0, 9999), temp = inteiro(x.temp, 0, 999), cond = txt(x.cond, 40);
    if (dano) o.dano = dano;
    if (cond) o.cond = cond;
    if (cura) o.cura = cura;
    if (temp) o.temp = temp;
    if (x.ficha === true) o.ficha = true;   // personagem com teste: rola na ficha dele
    return o;
  }).filter(Boolean);
  if (!itens.length) return null;
  return { nome: txt(d.nome, 60) || 'Área', teste: temChave(TESTES_AREA, d.teste) ? d.teste : '', tipo: TIPOS_DANO.includes(d.tipo) ? d.tipo : '', itens };
}
//  "Goblin 1: ✖ falhou · 28 de dano de fogo"
export function linhaDoResultado(x, res) {
  const p = [];
  if (x.ok === true) p.push('✔ passou'); else if (x.ok === false) p.push('✖ falhou');
  if (x.dano) p.push(x.dano + ' de dano' + (res && res.tipo ? ' de ' + res.tipo : ''));
  if (x.cond) p.push(x.cond);
  if (x.cura) p.push('+' + x.cura + ' PV');
  if (x.temp) p.push('+' + x.temp + ' PV temporários');
  if (x.ficha) p.push('🎯 rola ' + (res && TESTES_AREA[res.teste] ? TESTES_AREA[res.teste] : 'o teste') + ' na ficha');
  return x.n + ': ' + (p.join(' · ') || 'nada');
}
//  📜 (03/12/2026, pedido dele) o mesmo resultado, numa linha só, para o log
//  de rolagens do Grifos — quem não está olhando o mapa vê o que aconteceu
//  (até 500 letras, que é o que o banco aceita: corta entre um e outro, nunca no meio)
export function textoDoLog(d) {
  const res = limparResultado(d);
  if (!res) return '';
  let s = '';
  for (const x of res.itens) {
    const l = linhaDoResultado(x, res);
    if ((s ? s.length + 2 : 0) + l.length > 498) return s + ' …';
    s += (s ? '; ' : '') + l;
  }
  return s;
}
//  o aviso: "✔ Bola de Fogo: aplicada em 3 — 2 falharam, 1 passou"
export function textoDoResultado(d) {
  const res = limparResultado(d);
  if (!res) return '';
  const f = res.itens.filter(x => x.ok === false).length, p = res.itens.filter(x => x.ok === true).length;
  const conta = [f ? f + (f === 1 ? ' falhou' : ' falharam') : '', p ? p + (p === 1 ? ' passou' : ' passaram') : ''].filter(Boolean).join(', ');
  return '✔ ' + res.nome + ': aplicada em ' + res.itens.length + (conta ? ' — ' + conta : '');
}

// ── 💥 O AVISO DE QUEM LEVOU (12/12/2026, ideia 50) ───────────────────
//  O dano e o teste vão para a ficha do jogador, no site — que pode estar em
//  outra aba enquanto ele olha o mapa. Quem disse "🙋 sou eu" naquela ficha vê o
//  recado aqui também. Devolve { f: a ficha, x: o texto } ou null.
const NOME_TESTE = { fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' };
export function avisoDoPedido(p) {
  const a = p && p.alvo;
  if (!a || a.t !== 'f' || !a.id) return null;
  const s = (v, n) => String(v == null ? '' : v).trim().slice(0, n), de = s(p.porQue, 60), n = Math.max(0, Math.round(Number(p.valor) || 0));
  let x = '';
  if (p.tipo === 'dano' && n) x = '💥 ' + n + ' de dano' + (p.tipoDano ? ' de ' + s(p.tipoDano, 30) : '') + (de ? ' (' + de + ')' : '') + ': confira na sua ficha do Grifos';
  else if (p.tipo === 'teste' && NOME_TESTE[p.teste]) x = '🎯 ' + NOME_TESTE[p.teste] + ' CD ' + Math.round(Number(p.cd) || 0) + (de ? ' (' + de + ')' : '') + ': role na sua ficha do Grifos';
  else if (p.tipo === 'cond' && !p.tirar && p.cond) x = '🌀 ' + s(p.cond, 40) + ' entrou na sua ficha' + (de ? ' (' + de + ')' : '');
  return x ? { f: s(a.id, 80), x } : null;
}

// ── 🙋 VOCÊ (02/12/2026): o personagem de quem joga neste aparelho ──────
//  O jogador diz uma vez qual ficha é a dele (ou aprende sozinho no 1º 🎯 da
//  ficha): a área sai do token dele sem selecionar, a magia mandada pela
//  ficha mira aqui sozinha, e a vez dele avisa diferente.
//  🗡 (08/12/2026, ideia 1) o jogador selecionou UM token de criatura e o fundo
//  dele contou a ficha que joga ali (🙋 você, nos dados de jogador): vira o
//  pedido `alvo` — a ponte do mestre grava a linha da criatura para a ficha.
export function pedidoDeAlvo(jogador, item) {
  const ext = jogador && jogador.metadata && jogador.metadata[K.EXT];
  const f = ext && typeof ext.f === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(ext.f) ? ext.f : '';
  const sel = jogador && Array.isArray(jogador.selection) ? jogador.selection : [];
  if (!f || sel.length !== 1 || !item || item.id !== sel[0]) return null;
  const lig = ligacao(item);
  if (!lig || lig.t !== 'c') return null;
  return { tipo: 'alvo', alvo: { t: 'c', id: String(lig.id).slice(0, 80), n: String(lig.n == null ? '' : lig.n).slice(0, 60) }, fi: f };
}
export function limparVoce(v) {
  return v && typeof v === 'object' && v.t === 'f' && /^[A-Za-z0-9_-]{1,80}$/.test(String(v.id || ''))
    ? { t: 'f', id: String(v.id), n: String(v.n == null ? '' : v.n).trim().slice(0, 60) } : null;
}
export function ehMinhaVez(v, voce) {
  const eu = limparVoce(voce);
  return !!(v && v.n && eu && v.f === eu.id);
}
export function unidadesPorMetro(grade) {
  const c = celulasFrac(1, grade && grade.escala);
  return c == null ? null : c * ((grade && grade.dpi) || 150);
}
//  Em unidades da cena, a partir do ponto da área (o centro do círculo e do
//  quadrado; o CENTRO de quem lança, no cone e na linha, que miram para a
//  direita até girar). O cone abre até ficar tão largo quanto é comprido
//  (como os da p. 225); a linha tem 1,5 m de largura. O círculo recebe o
//  RAIO: 6 m de raio dá 12 m de ponta a ponta.
//  `atras` (02/12/2026): o cone e a linha "surgem ADJACENTES a você" (p. 225)
//  — começam na borda do espaço de quem lança (meio token à frente do centro),
//  e não no meio dele: o cone de 9 m chega aos 6 quadrados inteiros.
export function formaDaArea(formaPedida, metros, upm, atras) {
  //  🧩 a área de várias peças desenha UMA peça por vez (o cubo, a linha)
  const forma = PECA_DA_FORMA[formaPedida] || formaPedida;
  const L = Number(metros) * upm;
  if (!(L > 0)) return null;
  const w = 1.5 * upm, a = Math.max(0, Number(atras) || 0);
  if (forma === 'quadrado') { const h = L / 2; return { forma: 'poligono', pontos: [[-h, -h], [h, -h], [h, h], [-h, h]] }; }
  if (forma === 'cone') return { forma: 'poligono', pontos: [[a, 0], [a + L, -L / 2], [a + L, L / 2]] };
  if (forma === 'linha') return { forma: 'poligono', pontos: [[a, -w / 2], [a + L, -w / 2], [a + L, w / 2], [a, w / 2]] };
  return { forma: 'circulo', r: L };
}
//  🎯 (02/12/2026, pedido dele: "o cone nascia com a ponta à esquerda e a
//  abertura à direita") A área com o mouse em `p`: o cone e a linha GIRAM em
//  volta da ponta — com Shift, de 45 em 45° (as 8 direções da grade); o
//  círculo e o quadrado ANDAM até o mouse. Em cima da própria ponta, nada.
export function miraPara(gira, centro, p, passo) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  if (!gira) return { position: { x: p.x, y: p.y } };
  const dx = p.x - centro.x, dy = p.y - centro.y;
  if (Math.hypot(dx, dy) <= 1) return null;
  let g = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (passo) g = Math.round(g / 45) * 45;
  return { rotation: Math.round(g * 100) / 100 };
}
//  Para onde o cone e a linha NASCEM apontando, antes do mouse chegar ao mapa
//  (e quando ninguém mira): para o adversário mais perto — personagem mira a
//  criatura, criatura mira o personagem; sem nenhum, o token SEM ligação mais
//  perto (o do mesmo lado nunca). Quem lança sem ligação: o token mais perto.
//  `outros` = [{ x, y, t, visivel }]; o escondido não conta (entregaria onde
//  está). Ninguém: null (fica para a direita).
export function rumoInicial(origem, t, outros) {
  if (!origem) return null;
  const alvo = t === 'f' ? 'c' : t === 'c' ? 'f' : '';
  const vale = (outros || []).filter(o => o && o.visivel !== false && Number.isFinite(o.x) && Number.isFinite(o.y) && Math.hypot(o.x - origem.x, o.y - origem.y) > 1);
  const deLado = alvo ? vale.filter(o => o.t === alvo) : [];
  const pool = !alvo ? vale : deLado.length ? deLado : vale.filter(o => !o.t);
  let melhor = null, dist = Infinity;
  for (const o of pool) { const d = Math.hypot(o.x - origem.x, o.y - origem.y); if (d < dist) { dist = d; melhor = o; } }
  return melhor ? Math.round((Math.atan2(melhor.y - origem.y, melhor.x - origem.x) * 18000) / Math.PI) / 100 : null;
}
//  O ponto da cena está dentro da área? `area` = { x, y, rot (graus), escala:{x,y}, forma, r | pontos }
export function dentroDaArea(pt, area) {
  if (!pt || !area) return false;
  const [lx, ly] = localDaArea(pt, area);
  if (area.forma === 'circulo') return Math.hypot(lx, ly) <= (area.r || 0) + 1e-6;
  //  🧩 várias peças: dentro de QUALQUER uma (quem está em duas conta uma vez só)
  if (area.forma === 'multi') return (area.partes || []).some(p => dentroDoPoligono(lx, ly, p));
  return dentroDoPoligono(lx, ly, area.pontos || []);
}
//  o ponto da cena no desenho da área (sem o giro, o lugar e a escala dela) — e a volta
function localDaArea(pt, area) {
  const rad = -((area.rot || 0) * Math.PI) / 180, sx = (area.escala && area.escala.x) || 1, sy = (area.escala && area.escala.y) || 1;
  const dx = pt.x - area.x, dy = pt.y - area.y;
  return [(dx * Math.cos(rad) - dy * Math.sin(rad)) / sx, (dx * Math.sin(rad) + dy * Math.cos(rad)) / sy];
}
function mundoDaArea(lx, ly, area) {
  const rad = ((area.rot || 0) * Math.PI) / 180, sx = (area.escala && area.escala.x) || 1, sy = (area.escala && area.escala.y) || 1;
  const x = lx * sx, y = ly * sy;
  return [area.x + x * Math.cos(rad) - y * Math.sin(rad), area.y + x * Math.sin(rad) + y * Math.cos(rad)];
}
//  🏷 (15/12/2026, a guardada do rótulo) onde o nome fica: no MEIO do cone e da
//  linha (o centro dos cantos: no cone, a 2/3 da ponta, onde ele já é largo) e
//  não na ponta. `area` = a geometria (geometriaDaArea, ou o molde na hora de
//  nascer, com `feitio` = cone | linha). O círculo, o quadrado e a de várias
//  peças: null (o rótulo fica onde nasceu, na borda de cima).
export function lugarDoRotulo(area) {
  if (!area || area.forma !== 'poligono' || (area.feitio !== 'cone' && area.feitio !== 'linha')) return null;
  const p = (area.pontos || []).filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]));
  if (p.length < 3 || !Number.isFinite(area.x) || !Number.isFinite(area.y)) return null;
  const [x, y] = mundoDaArea(p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length, area);
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}
function dentroDoPoligono(lx, ly, p) {
  let dentro = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > ly) !== (yj > ly) && lx < ((xj - xi) * (ly - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}
//  🧩 Sem mira (o "✨ Pôr no mapa" direto): os cubos num bloco, linha por
//  linha a partir do ponto, e as linhas abertas — duas em V (60° entre elas),
//  quatro em X. `passo` = o lado do cubo nas unidades da cena.
export function pecasPadrao(forma, n, pos, rot, passo) {
  const q = quantasPecas(forma, n), r = Number(rot) || 0;
  if (forma === 'linhas') {
    const rots = q === 2 ? [r - 30, r + 30] : Array.from({ length: q }, (_, i) => r + (q === 4 ? 45 : 0) + (i * 360) / q);
    return rots.map(g => ({ x: pos.x, y: pos.y, rot: Math.round(g * 100) / 100 }));
  }
  if (forma !== 'cubos') return [];
  const col = Math.ceil(Math.sqrt(q)), s = Number(passo) || 0;
  return Array.from({ length: q }, (_, i) => ({ x: pos.x + (i % col) * s, y: pos.y + Math.floor(i / col) * s, rot: 0 }));
}
//  🧩 As peças de uma área de várias, no giro e no lugar da 1ª (`ref` =
//  { x, y, rot }): cada peça é o polígono `pontos` posto em { x, y, rot }. É o
//  que a área guarda para contar quem está dentro.
export function partesDaArea(pontos, pecas, ref) {
  const r0 = ((Number(ref && ref.rot) || 0) * Math.PI) / 180, c0 = Math.cos(-r0), s0 = Math.sin(-r0);
  return (pecas || []).map(pc => {
    const r = ((Number(pc.rot) || 0) * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    return (pontos || []).map(([x, y]) => {
      const wx = pc.x + x * c - y * s - ref.x, wy = pc.y + x * s + y * c - ref.y;
      return [Math.round((wx * c0 - wy * s0) * 10) / 10, Math.round((wx * s0 + wy * c0) * 10) / 10];
    });
  });
}
//  Quem está dentro, já com o lado: 'pj' (padrão) = personagens aliados e
//  criaturas inimigas; 'aliados' = todos aliados; 'inimigos' = todos inimigos.
//  🧱 (09/12/2026, ideia 21) `paredes` (as da névoa, paredesDosItens): quem
//  está na forma mas atrás de uma parede, visto da origem, fica FORA — e vai
//  para `atras` (se veio a lista), para o painel dizer por quê.
export function quemEstaDentro(area, tokens, mesa, lado, paredes, atras) {
  const saida = [];
  for (const t of tokens || []) {
    //  o cone e a linha saem DO token de quem lança: ele não está "dentro"
    if (area && area.origem && t.id === area.origem) continue;
    const lig = ligacao(t), e = dadoDe(lig, mesa);
    if (!e) continue;
    const c = (t.b && t.b.center) || t.position;
    if (!dentroDaArea(c, area)) continue;
    const rel = lado === 'aliados' ? 'aliado' : lado === 'inimigos' ? 'inimigo'
      : lado === 'cr' ? (e.t === 'c' ? 'aliado' : 'inimigo') : e.t === 'f' ? 'aliado' : 'inimigo';
    const x = { t: e.t, id: e.id, n: e.n, rel, token: t.id };
    if (!alcancaNaArea(area, c, paredes)) {
      if (Array.isArray(atras) && !atras.some(y => y.t === e.t && y.id === e.id)) atras.push(x);
      continue;
    }
    if (!saida.some(y => y.t === e.t && y.id === e.id)) saida.push(x);
  }
  //  o que está atrás da parede numa peça e livre em outra (cubos) conta dentro
  if (Array.isArray(atras)) for (let i = atras.length - 1; i >= 0; i--) if (saida.some(y => y.t === atras[i].t && y.id === atras[i].id)) atras.splice(i, 1);
  return saida;
}

// ═══ 🧱 AS PAREDES DA NÉVOA (09/12/2026, ideia 21) ══════════════════
//  O Dynamic Fog (o do próprio Owlbear) e o Smoke & Spectre põem as paredes
//  como itens WALL na cena LOCAL de cada aparelho (o SDK só deixa parede
//  ali). O Grifos não desenha parede nenhuma: lê as que a névoa já pôs — o
//  mestre desenha uma vez e as duas extensões usam. Porta aberta não tem
//  parede; fechada, tem.
//  A regra (Tormenta20, p. 225 e 239), com as nossas palavras:
//   · a habilidade precisa de um caminho reto e livre (a "linha de efeito");
//     barreira sólida corta esse caminho, e a área avança até o limite dela
//     OU até bater numa barreira;
//   · no ataque, cada um escolhe um canto do próprio espaço: a linha entre os
//     cantos cortada por parede ou criatura dá COBERTURA LEVE (+5 na Defesa)
//     — correr rente à parede ou só encostar na ponta dela não conta; sem
//     linha nenhuma livre de parede, COBERTURA TOTAL (não pode ser atacado).
//  Toda parede vale dos dois lados (a "de um lado só" também: ela é da
//  visão; para a linha de efeito, parede é parede).
//  Uma parede: { pts: [[x, y]…] (na cena), fechada, x0, y0, x1, y1 (a caixa) }.
export function paredeDoItem(it) {
  //  `blocking: false` é a parede que não tapa (porta aberta, janela): não corta nada
  if (!it || it.type !== 'WALL' || it.blocking === false || !Array.isArray(it.points)) return null;
  const p0 = it.position || {}, ox = Number(p0.x) || 0, oy = Number(p0.y) || 0;
  const r = ((Number(it.rotation) || 0) * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const esc = k => (it.scale && Number.isFinite(Number(it.scale[k])) ? Number(it.scale[k]) : 1);
  const sx = esc('x'), sy = esc('y');
  let pts = [];
  for (const q of it.points) {
    if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) continue;
    const x = q.x * sx, y = q.y * sy, w = [ox + x * c - y * s, oy + x * s + y * c];
    const u = pts[pts.length - 1];
    if (u && Math.abs(u[0] - w[0]) < 1e-6 && Math.abs(u[1] - w[1]) < 1e-6) continue;   // ponto repetido
    pts.push(w);
  }
  if (pts.length < 2) return null;
  //  o último repetindo o primeiro: o contorno fecha (um quarto, um pilar)
  const a = pts[0], z = pts[pts.length - 1];
  const fechada = pts.length >= 4 && Math.abs(a[0] - z[0]) < 1e-6 && Math.abs(a[1] - z[1]) < 1e-6;
  if (fechada) pts = pts.slice(0, -1);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { pts, fechada, x0, y0, x1, y1 };
}
export function paredesDosItens(itens) { return (itens || []).map(paredeDoItem).filter(Boolean); }
//  um resumo curto de um texto (FNV-1a), para comparar sem guardar o texto todo
export function assinatura(s) {
  let h = 2166136261;
  const t = String(s == null ? '' : s);
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return t.length.toString(36) + '.' + (h >>> 0).toString(36);
}
//  a assinatura das paredes (mudou → conta de novo)
export function sigParedes(paredes) {
  const s = (paredes || []).map(w => (w.fechada ? 'f' : 'a') + w.pts.map(([x, y]) => Math.round(x * 10) + ',' + Math.round(y * 10)).join(';')).join('|');
  return (paredes || []).length + ':' + assinatura(s);
}
//  em unidades da cena (o quadrado tem uns 150): mais perto que isso da reta é "em cima dela"
const EPS_LINHA = 1e-3;
//  de que lado da reta a→b fica p: 1, −1 ou 0 (em cima)
function ladoDaReta(a, b, p) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
  if (!(L > 0)) return 0;
  const v = (dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / L;
  return v > EPS_LINHA ? 1 : v < -EPS_LINHA ? -1 : 0;
}
const ponto = p => (Array.isArray(p) ? p : [Number(p && p.x), Number(p && p.y)]);
//  A linha P→Q CORTA a parede w? Atravessar um trecho conta; passar por um
//  canto dela (ou correr rente a um pedaço) conta só se entra de um lado e
//  sai do outro; encostar na ponta, ou começar/terminar em cima dela, não.
function cortaParede(P, Q, w) {
  if (Math.max(P[0], Q[0]) < w.x0 - 1 || Math.min(P[0], Q[0]) > w.x1 + 1 || Math.max(P[1], Q[1]) < w.y0 - 1 || Math.min(P[1], Q[1]) > w.y1 + 1) return false;
  const pts = w.pts, n = pts.length, arestas = w.fechada ? n : n - 1;
  const ld = pts.map(v => ladoDaReta(P, Q, v));
  for (let i = 0; i < arestas; i++) {
    const j = (i + 1) % n;
    if (ld[i] * ld[j] < 0 && ladoDaReta(pts[i], pts[j], P) * ladoDaReta(pts[i], pts[j], Q) < 0) return true;
  }
  const dx = Q[0] - P[0], dy = Q[1] - P[1], len = Math.hypot(dx, dy);
  if (!(len > 0)) return false;
  //  o vértice em cima da linha e longe das duas pontas dela
  const noMeio = v => { const t = ((v[0] - P[0]) * dx + (v[1] - P[1]) * dy) / len; return t > EPS_LINHA && t < len - EPS_LINHA; };
  //  a ordem dos vértices; na fechada, começa num que está FORA da linha
  const ordem = [];
  if (w.fechada) { const s0 = ld.findIndex(v => v !== 0); if (s0 < 0) return false; for (let k = 0; k < n; k++) ordem.push((s0 + k) % n); }
  else for (let k = 0; k < n; k++) ordem.push(k);
  for (let k = 0; k < n; k++) {
    if (ld[ordem[k]] !== 0) continue;
    let fim = k;
    while (fim + 1 < n && ld[ordem[fim + 1]] === 0) fim++;
    const antes = k > 0 ? ordem[k - 1] : -1, depois = fim + 1 < n ? ordem[fim + 1] : (w.fechada ? ordem[0] : -1);
    let todos = true;
    for (let m = k; m <= fim; m++) if (!noMeio(pts[ordem[m]])) { todos = false; break; }
    if (todos && antes >= 0 && depois >= 0 && ld[antes] * ld[depois] < 0) return true;
    k = fim;
  }
  return false;
}
//  Alguma parede corta a linha de p a q? (p, q: { x, y } ou [x, y])
export function cruzaParede(p, q, paredes) {
  if (!paredes || !paredes.length) return false;
  const P = ponto(p), Q = ponto(q);
  if (!P.every(Number.isFinite) || !Q.every(Number.isFinite)) return false;
  return paredes.some(w => w && cortaParede(P, Q, w));
}
//  🧱 a área chega ao ponto? A linha de efeito sai da ORIGEM dela: o meio da
//  esfera e do quadrado, quem lança no cone e na linha (o ponto da área é o
//  centro dele), o meio de cada cubo na área de várias peças.
export function alcancaNaArea(area, pt, paredes) {
  if (!paredes || !paredes.length || !area || !pt) return true;
  const P = ponto(pt);
  if (area.forma === 'multi' && !saiDeQuemLanca(area.feitio)) {
    const [lx, ly] = localDaArea({ x: P[0], y: P[1] }, area);
    return (area.partes || []).some(p => dentroDoPoligono(lx, ly, p) && !cruzaParede(mundoDaArea(...centroDe(p), area), P, paredes));
  }
  return !cruzaParede([area.x, area.y], P, paredes);
}
function centroDe(p) {
  let x = 0, y = 0;
  for (const v of p) { x += v[0]; y += v[1]; }
  return p.length ? [x / p.length, y / p.length] : [0, 0];
}

// ── 🧱 COBERTURA (p. 239) ───────────────────────────────────────────
//  O espaço de quem está no token, em casas inteiras: Minúsculo a Médio
//  ocupam uma casa; o Grande, 2×2… (b = getItemBounds, dpi = a casa)
export function ladoDoEspaco(b, dpi) {
  const d = Number(dpi) > 0 ? Number(dpi) : 150;
  const w = b ? Math.min(Number(b.width) || d, Number(b.height) || d) : d;
  return Math.max(1, Math.round(w / d)) * d;
}
export function cantosDoEspaco(c, lado) {
  const h = (Number(lado) || 0) / 2;
  return [[c.x - h, c.y - h], [c.x + h, c.y - h], [c.x + h, c.y + h], [c.x - h, c.y + h]];
}
//  a linha P→Q passa POR DENTRO da caixa (correr pela borda ou tocar a
//  quina não conta: a caixa já vem encolhida)
function cortaCaixa(P, Q, x0, y0, x1, y1) {
  let t0 = 0, t1 = 1;
  const dx = Q[0] - P[0], dy = Q[1] - P[1];
  const p = [-dx, dx, -dy, dy], q = [P[0] - x0, x1 - P[0], P[1] - y0, y1 - P[1]];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] <= 0) return false; continue; }
    const r = q[i] / p[i];
    if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return t1 - t0 > 1e-9;
}
//  at, alvo, outros: { c: { x, y }, lado } (o espaço de cada um). O atacante
//  escolhe o canto que mais o ajuda; o alvo, o que mais o protege: há
//  cobertura se, de TODO canto do atacante, alguma linha até um canto do
//  alvo é cortada. Criatura no meio dá só a leve; a total é só de parede.
//  → '' | 'leve' | 'total'
export function cobertura(at, alvo, paredes, outros) {
  if (!at || !alvo || !at.c || !alvo.c || !(at.lado > 0) || !(alvo.lado > 0)) return '';
  if (Math.abs(at.c.x - alvo.c.x) < 1e-6 && Math.abs(at.c.y - alvo.c.y) < 1e-6) return '';
  const temParede = !!(paredes && paredes.length);
  //  quem divide o espaço com um dos dois (a montaria, o cavaleiro) não fica "no meio"
  const noEspaco = (o, e) => Math.abs(o.c.x - e.c.x) < e.lado / 2 && Math.abs(o.c.y - e.c.y) < e.lado / 2;
  const caixas = (outros || []).filter(o => o && o.c && o.lado > 0 && !noEspaco(o, at) && !noEspaco(o, alvo)).map(o => {
    const h = o.lado / 2 - 1;
    return h > 0 ? [o.c.x - h, o.c.y - h, o.c.x + h, o.c.y + h] : null;
  }).filter(Boolean);
  if (!temParede && !caixas.length) return '';
  const A = cantosDoEspaco(at.c, at.lado), T = cantosDoEspaco(alvo.c, alvo.lado);
  let livre = false, leve = true;
  for (const a of A) {
    let cortada = false;
    for (const b of T) {
      const par = temParede && cruzaParede(a, b, paredes);
      if (!par) livre = true;
      if (par || caixas.some(cx => cortaCaixa(a, b, cx[0], cx[1], cx[2], cx[3]))) cortada = true;
    }
    if (!cortada) leve = false;
  }
  if (!livre) return 'total';
  return leve ? 'leve' : '';
}
export const COBERTURA_TXT = Object.freeze({ leve: '🧱 cobertura leve (+5 na Defesa)', total: '🧱 cobertura total (não pode ser atacado)' });
//  o que vai no pedido: 'l' | 't' | ''
export const letraDaCobertura = c => (c === 'leve' ? 'l' : c === 'total' ? 't' : '');

// ── 🧱 A SOMBRA DA ÁREA ─────────────────────────────────────────────
//  O pedaço da área que a parede tapa, visto da origem: cada trecho de
//  parede projeta uma "sombra" (o trecho e os raios que saem da origem
//  pelas pontas dele) e ela é recortada pela forma da área. O desenho junta
//  todas com a regra "nonzero" — todas no mesmo sentido —, e o que se
//  sobrepõe não escurece duas vezes. → [[[x, y]…]…] na cena.
const LADOS_DO_CIRCULO = 64;
//  as peças da área na cena, cada uma com a origem de onde ela se espalha
export function pecasDaArea(area) {
  if (!area || !Number.isFinite(area.x) || !Number.isFinite(area.y)) return [];
  const mundo = p => p.map(([x, y]) => mundoDaArea(x, y, area));
  const o = [area.x, area.y];
  if (area.forma === 'circulo') {
    const r = Number(area.r) || 0;
    if (!(r > 0)) return [];
    const pts = Array.from({ length: LADOS_DO_CIRCULO }, (_, i) => { const g = (i * 2 * Math.PI) / LADOS_DO_CIRCULO; return [r * Math.cos(g), r * Math.sin(g)]; });
    return [{ pts: mundo(pts), o }];
  }
  if (area.forma === 'multi') {
    const doCentro = saiDeQuemLanca(area.feitio);
    return (area.partes || []).filter(p => p && p.length >= 3).map(p => ({ pts: mundo(p), o: doCentro ? o : mundoDaArea(...centroDe(p), area) }));
  }
  return area.pontos && area.pontos.length >= 3 ? [{ pts: mundo(area.pontos), o }] : [];
}
const areaAssinada = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const noSentido = p => (areaAssinada(p) < 0 ? p.slice().reverse() : p);
//  Sutherland–Hodgman: o polígono `suj` recortado pelo CONVEXO `rec` (sentido positivo)
function recortar(suj, rec) {
  let saida = suj;
  for (let i = 0; i < rec.length && saida.length; i++) {
    const A = rec[i], B = rec[(i + 1) % rec.length], ex = B[0] - A[0], ey = B[1] - A[1];
    const dentro = p => ex * (p[1] - A[1]) - ey * (p[0] - A[0]) >= 0;
    const corte = (P, Q) => {
      const qx = Q[0] - P[0], qy = Q[1] - P[1], t = (ex * (A[1] - P[1]) - ey * (A[0] - P[0])) / (ex * qy - ey * qx);
      return [P[0] + t * qx, P[1] + t * qy];
    };
    const ent = saida;
    saida = [];
    for (let j = 0; j < ent.length; j++) {
      const P = ent[j], Q = ent[(j + 1) % ent.length], dP = dentro(P), dQ = dentro(Q);
      if (dP) saida.push(P);
      if (dP !== dQ) saida.push(corte(P, Q));
    }
  }
  return saida;
}
//  a sombra de um trecho a→b vista de O: o trecho e os raios pelas pontas, até
//  `longe` além dele. Mais de 60° de abertura, parte ao meio (o lado de longe
//  continua além da área).
function sombraDoTrecho(O, a, b, longe, saida, prof) {
  const ax = a[0] - O[0], ay = a[1] - O[1], bx = b[0] - O[0], by = b[1] - O[1];
  const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by), lab = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (la < EPS_LINHA || lb < EPS_LINHA || !(lab > EPS_LINHA)) return;
  //  a origem na reta do trecho: ele não tapa nada
  if (Math.abs(ax * by - ay * bx) / lab < EPS_LINHA) return;
  const ang = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb))));
  if (ang > Math.PI / 3 && prof < 8) {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    sombraDoTrecho(O, a, m, longe, saida, prof + 1);
    sombraDoTrecho(O, m, b, longe, saida, prof + 1);
    return;
  }
  const fa = (la + longe) / la, fb = (lb + longe) / lb;
  saida.push([a, b, [O[0] + bx * fb, O[1] + by * fb], [O[0] + ax * fa, O[1] + ay * fa]]);
}
export function sombrasDaArea(area, paredes) {
  if (!paredes || !paredes.length) return [];
  const out = [];
  for (const pc of pecasDaArea(area)) {
    const O = pc.o, poli = noSentido(pc.pts);
    let x0 = O[0], y0 = O[1], x1 = O[0], y1 = O[1], R = 0;
    for (const [x, y] of poli) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      R = Math.max(R, Math.hypot(x - O[0], y - O[1]));
    }
    if (!(R > 0)) continue;
    const longe = 2 * R + 10, quads = [];
    for (const w of paredes) {
      if (!w || w.x1 < x0 || w.x0 > x1 || w.y1 < y0 || w.y0 > y1) continue;
      const n = w.pts.length, arestas = w.fechada ? n : n - 1;
      for (let i = 0; i < arestas; i++) {
        const a = w.pts[i], b = w.pts[(i + 1) % n];
        if (Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x1 || Math.max(a[1], b[1]) < y0 || Math.min(a[1], b[1]) > y1) continue;
        sombraDoTrecho(O, a, b, longe, quads, 0);
      }
    }
    for (const q of quads) {
      const c = recortar(noSentido(q), poli);
      if (c.length >= 3 && Math.abs(areaAssinada(c)) > 1) out.push(noSentido(c).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]));
    }
  }
  return out;
}
//  os comandos do desenho (Path do Owlbear: MOVE = 0, LINE = 1, CLOSE = 5),
//  relativos a `ref` (a posição do item)
export function comandosDaSombra(polis, ref) {
  const rx = (ref && ref.x) || 0, ry = (ref && ref.y) || 0, cmds = [];
  for (const p of polis || []) {
    p.forEach(([x, y], i) => cmds.push([i ? 1 : 0, Math.round((x - rx) * 10) / 10, Math.round((y - ry) * 10) / 10]));
    cmds.push([5]);
  }
  return cmds;
}
//  Os alvos de cada 🔆 efeito pela soma das áreas ligadas a ele: { efeitoId: { k: {t,id,n,rel} } }
export function alvosPorEfeito(areas) {
  const saida = {};
  for (const a of areas || []) {
    if (!a.efeito) continue;
    const m = saida[a.efeito] || (saida[a.efeito] = {});
    //  ✨ (12/12/2026, ideia 49) a magia da ficha que só dá (Bênção) ou só tira
    //  (Perdição): quem está do outro lado não entra na lista
    const so = a.rq && a.nasce ? (a.bonus && !a.contra ? 'aliado' : a.contra && !a.bonus ? 'inimigo' : '') : '';
    for (const x of a.dentro || []) if (!so || x.rel === so) m[(x.t + '_' + x.id).replace(/[.#$\[\]\/]/g, '_').slice(0, 100)] = { t: x.t, id: x.id, n: String(x.n || '').slice(0, 60), rel: x.rel };
  }
  return saida;
}
//  O que fazer com as áreas diante da lista de 🔆 que o Grifos publicou:
//   · marcarCriado — a área que nasce com o 🔆 já o vê lá (se ele sumir depois, foi encerrado);
//   · tirar        — encerrado no Grifos: a área que nasceu com ele sai do mapa;
//   · soltar       — encerrado no Grifos: a área que só estava ligada a ele fica, sem ligação;
//   · pedidos      — a lista de quem está dentro, só do 🔆 cuja lista MUDOU desde o último
//                    envio (`enviadas`: efeito → texto da lista); a área que ainda vai criar o
//                    🔆 manda também nome e textos. Área que saiu do mapa → lista vazia, uma vez.
//  `confiavel`: a lista do Grifos já chegou do banco (senão "sumiu" não quer dizer nada).
//  ✨ (12/12/2026, ideia 49) A MAGIA DE ALVO (`fx`: Bênção, Físico Divino, o
//  grupo no alcance): quem foi pego quando ela caiu fica com o efeito até o fim
//  (p. 226) — depois de criado, a lista não muda mais, nem quando a área anda
//  ou sai do mapa. O id `owx…` é o da que sai do mapa sozinha: o 🔆 continua.
//  `texto`: a duração, para o 🔆 (o fim do combate encerra a de cena).
export const textoDaDuracao = du => (du === 'cena' ? 'cena' : du === 'sust' ? 'sustentada' : /^r\d+$/.test(du || '') ? (du === 'r1' ? '1 rodada' : du.slice(1) + ' rodadas') : '');
export function planoDasAreas(areas, efeitos, confiavel, enviadas) {
  const lista = efeitos || {}, env = enviadas || {};
  const out = { marcarCriado: [], tirar: [], soltar: [], pedidos: [], enviadas: {} };
  const vivas = [], criar = {}, fixas = new Set();
  for (const a of areas || []) {
    if (!a.efeito) continue;
    const existe = !!lista[a.efeito], aCriar = a.nasce && !a.criado;
    if (aCriar && existe) out.marcarCriado.push(a.id);
    if (!existe) {
      if (!aCriar) { if (confiavel) (a.nasce ? out.tirar : out.soltar).push(a.id); continue; }
      criar[a.efeito] = { nome: a.nome || 'Área', bonus: a.bonus || '', contra: a.contra || '' };
      //  o ± de cada lado (vira o ⚡ da ficha já com o número) e quem lançou
      if (a.ma) criar[a.efeito].ma = a.ma;
      if (a.mi) criar[a.efeito].mi = a.mi;
      if (a.de) criar[a.efeito].autor = a.de;
      if (textoDaDuracao(a.du)) criar[a.efeito].texto = textoDaDuracao(a.du);
    }
    if (a.fx && (a.criado || (aCriar && existe))) { fixas.add(a.efeito); if (env[a.efeito]) out.enviadas[a.efeito] = env[a.efeito]; continue; }
    vivas.push(a);
  }
  const agora = alvosPorEfeito(vivas);
  for (const e of Object.keys(agora)) {
    const j = JSON.stringify(agora[e]);
    out.enviadas[e] = j;
    if (env[e] === j) continue;
    out.pedidos.push(Object.assign({ efeito: e, alvos: agora[e] }, criar[e] || {}));
  }
  //  o 🔆 que tinha área e não tem mais (a área foi apagada): esvazia uma vez
  for (const e of Object.keys(env)) {
    if (!agora[e] && lista[e] && env[e] !== '{}' && !fixas.has(e) && !/^owx/.test(e)) out.pedidos.push({ efeito: e, alvos: {} });
  }
  return out;
}
//  O contorno, em QUADRADOS, a partir do centro do token. O "+ ½" é a casa
//  onde o token já está. ALTERNATING = 1ª diagonal 1, 2ª diagonal 2…
export function contorno(n, metrica, tipoGrade) { return contornoH(n + 0.5, metrica, tipoGrade); }
//  o mesmo contorno com a meia-largura `h` dada (o 📏 alcance da magia usa o
//  tamanho de quem lança: meia casa no Médio, uma no Grande)
export function contornoH(h, metrica, tipoGrade) {
  if (tipoGrade && tipoGrade !== 'SQUARE') return { forma: 'circulo', r: h };
  switch (metrica) {
    case 'EUCLIDEAN': return { forma: 'circulo', r: h };
    case 'MANHATTAN': return { forma: 'poligono', pontos: [[h, 0], [0, h], [-h, 0], [0, -h]] };
    case 'ALTERNATING': {
      const k = (2 * h) / 3;
      return { forma: 'poligono', pontos: [[h, 0], [k, k], [0, h], [-k, k], [-h, 0], [-k, -k], [0, -h], [k, -k]] };
    }
    default: return { forma: 'poligono', pontos: [[h, h], [-h, h], [-h, -h], [h, -h]] };   // CHEBYSHEV
  }
}

// ── O QUE CADA RÓTULO DIZ ──────────────────────────────────────────
export function corDoPv(a, m) {
  if (a == null) return '#4a4f63';      // sem número (criatura sem PV anotado)
  if (!(a > 0)) return '#3d3d3d';
  const p = m > 0 ? a / m : 1;
  return p > 0.5 ? '#2e6b34' : p > 0.25 ? '#9a6a12' : '#9c2a1f';
}
//  pv = { a, m, t }, pm = { a, m } — objeto, porque o banco transforma
//  lista com buraco (um null) em objeto
const pvA = e => (e && e.pv && typeof e.pv.a === 'number' ? e.pv.a : null);
const pvM = e => (e && e.pv && typeof e.pv.m === 'number' ? e.pv.m : null);
function estado(e) {
  const a = pvA(e);
  return e.x === 'morto' ? '💀 Morto' : (a != null && a <= 0) ? 'Caído' : '';
}
export function pvTexto(e) { const a = pvA(e), m = pvM(e); return (a == null ? '?' : a) + '/' + (m == null ? '?' : m); }
export function corDe(e) { return corDoPv(pvA(e), pvM(e)); }
//  só o MESTRE vê este
export function textoMestre(e, o) {
  const t = e.pv && e.pv.t;
  let l1 = '❤ ' + pvTexto(e) + (t ? ' +' + t : '');
  if (o && o.pm && e.pm && typeof e.pm.a === 'number') l1 += '   ✦ ' + e.pm.a + '/' + (e.pm.m == null ? '?' : e.pm.m);
  const c = [estado(e)].concat(e.c || []).filter(Boolean);
  return c.length ? l1 + '\n' + c.slice(0, 3).join(' · ') + (c.length > 3 ? ' +' + (c.length - 3) : '') : l1;
}
//  🩸 (08/12/2026, ideia 2) o estado aparente de uma criatura, sem número: as
//  MESMAS faixas da iniciativa do Grifos (js/iniciativa.js, estimativa)
export const ESTIMATIVAS = ['Ileso', 'Arranhado', 'Ferido', 'Muito ferido', 'Quase caindo', 'Caído'];
export function estimativa(e) {
  const a = pvA(e), m = pvM(e);
  if (a == null || !(m > 0)) return '';
  if (a <= 0) return 'Caído';
  if (a >= m) return 'Ileso';
  const p = a / m;
  return p > 0.75 ? 'Arranhado' : p > 0.5 ? 'Ferido' : p > 0.25 ? 'Muito ferido' : 'Quase caindo';
}
export function classeDaEstimativa(t) { return ['ileso', 'arranhado', 'ferido', 'muito', 'quase', 'caido'][ESTIMATIVAS.indexOf(t)] || 'ferido'; }
//  o que o jogador pode ver: o que o personagem dele ENXERGA — nada de número.
//  `o.cond`: as condições (a opção do mestre); `o.est`: a palavra do estado da
//  CRIATURA (o 🩸 do Grifos). Sem `o`, como sempre foi: só as condições.
export function textoAparente(e, o) {
  const op = o || { cond: true }, st = estado(e);
  const est = op.est && e.t === 'c' && !st ? estimativa(e) : '';
  const c = [est, st].concat(op.cond ? e.c || [] : []).filter(Boolean);
  return c.length ? c.slice(0, 3).join(' · ') + (c.length > 3 ? ' +' + (c.length - 3) : '') : '';
}

// ── O PLANO DE DESENHO ─────────────────────────────────────────────
//  ctx = { tokens: [{id, visible, b: bounds, ...}], mesa, opc, grade: {dpi, escala, metrica, tipo},
//          vez: token|null, prox: token|null, inicioVez: {x, y}|null }
//  Devolve a lista do que DEVERIA estar desenhado. Cada item diz em que
//  camada mora: 'local' (só no aparelho do mestre) ou 'cena' (todo mundo,
//  respeitando o visível). Número de PV só sai em 'local'.
export function plano(ctx) {
  const o = opcoes(ctx.opc), dpi = (ctx.grade && ctx.grade.dpi) || 150, saida = [];
  const r = v => Math.round(v * 10) / 10;
  for (const t of ctx.tokens || []) {
    const e = dadoDe(ligacao(t), ctx.mesa);
    if (!e || !t.b) continue;
    saida.push({ chave: t.id + ':pv', camada: 'local', tipo: 'rotulo', token: t.id, visivel: true,
      texto: textoMestre(e, o), cor: corDe(e),
      x: r(t.b.center.x), y: r(t.b.max.y + dpi * 0.02), fonte: 15 });
    const est = !!(ctx.mesa && ctx.mesa.est);
    const ap = o.condJog || est ? textoAparente(e, { cond: o.condJog, est }) : '';
    if (ap) saida.push({ chave: t.id + ':aparente', camada: 'cena', tipo: 'aparente', token: t.id, visivel: !!t.visible,
      texto: ap, x: r(t.b.center.x), y: r(t.b.min.y - dpi * 0.02), fonte: 13 });
  }
  const vez = ctx.vez, prox = ctx.prox;
  if (vez && vez.b) {
    const d = Math.min(vez.b.width, vez.b.height);
    const camada = o.aureola ? 'cena' : 'local', vis = o.aureola ? !!vez.visible : true;
    saida.push({ chave: vez.id + ':brilho', camada, tipo: 'anel', token: vez.id, visivel: vis, x: r(vez.b.center.x), y: r(vez.b.center.y),
      d: r(d * 1.32), cor: '#ffd23f', traco: r(Math.max(10, dpi * 0.14)), opac: 0.35 });
    saida.push({ chave: vez.id + ':aureola', camada, tipo: 'anel', token: vez.id, visivel: vis, x: r(vez.b.center.x), y: r(vez.b.center.y),
      d: r(d * 1.14), cor: '#ffd23f', traco: r(Math.max(5, dpi * 0.05)), opac: 1 });
    const e = dadoDe(ligacao(vez), ctx.mesa);
    const n = o.alcance && e && ctx.grade ? celulas(e.d, ctx.grade.escala) : null;
    if (n != null) {
      const centro = ctx.inicioVez || vez.b.center;
      //  o alcance de um PERSONAGEM o jogador vê; o de criatura, só o mestre
      const doJog = e.t === 'f' && o.alcanceJog, camadaA = doJog ? 'cena' : 'local', visA = doJog ? !!vez.visible : true;
      const extensao = c => (c.r != null ? c.r : Math.max(...c.pontos.map(p => Math.abs(p[1]))));
      let alto = Math.min(vez.b.width, vez.b.height) / 2 / dpi, dobro = null;
      const desenho = (chave, c, fraco) => saida.push({ chave: vez.id + chave, camada: camadaA, tipo: 'alcance', token: vez.id, visivel: visA, fraco: !!fraco,
        x: r(centro.x), y: r(centro.y), forma: c.forma, raio: c.r != null ? r(c.r * dpi) : undefined,
        pontos: c.pontos ? c.pontos.map(([px, py]) => [r(px * dpi), r(py * dpi)]) : undefined });
      if (n > 0) {
        const c = contorno(n, ctx.grade.metrica, ctx.grade.tipo);
        desenho(':alcance', c, false); alto = extensao(c);
        //  andar DUAS vezes (a ação padrão trocada por movimento): o dobro, mais apagado
        const n2 = !e.n2 && o.alcance2 ? celulas(e.d * 2, ctx.grade.escala) : null;
        if (n2 && n2 > n) { const c2 = contorno(n2, ctx.grade.metrica, ctx.grade.tipo); desenho(':alcance2', c2, true); alto = extensao(c2); dobro = n2; }
      }
      const l1 = n > 0 ? '🦶 ' + fmtMetros(e.d) + ' = ' + n + (n === 1 ? ' quadrado' : ' quadrados') + (dobro ? ' · ×2: ' + dobro : '') : '🦶 0 m';
      saida.push({ chave: vez.id + ':alcanceTxt', camada: camadaA, tipo: 'nota', token: vez.id, visivel: visA,
        texto: e.dn ? l1 + '\n' + e.dn : l1,
        x: r(centro.x), y: r(centro.y - alto * dpi - dpi * 0.05), fonte: 14 });
    }
  }
  if (prox && prox.b && (!vez || prox.id !== vez.id)) {
    const d = Math.min(prox.b.width, prox.b.height);
    saida.push({ chave: prox.id + ':prox', camada: 'local', tipo: 'anel', token: prox.id, visivel: true, x: r(prox.b.center.x), y: r(prox.b.center.y),
      d: r(d * 1.12), cor: '#cfe8ff', traco: r(Math.max(3, dpi * 0.025)), opac: 0.9, tracejado: true });
  }
  return saida;
}
export function fmtMetros(m) { const n = Number(m); return Number.isFinite(n) ? String(n).replace('.', ',') + ' m' : '?'; }
//  a "assinatura" do desenho: mudou, refaz; igual, deixa quieto
export function sig(item) {
  const c = { ...item }; delete c.chave; delete c.camada;
  return JSON.stringify(c);
}
//  existentes: [{ id, attachedTo, metadata: { [K.ITEM]: { chave, v, sig } } }]
export function diferenca(desejados, existentes) {
  const porChave = new Map(desejados.map(d => [d.chave, d]));
  const apagar = [], manter = new Set();
  for (const it of existentes) {
    const m = it.metadata && it.metadata[K.ITEM];
    const d = m && porChave.get(m.chave);
    if (!d || manter.has(m.chave) || m.v !== DESENHO || m.sig !== sig(d)) { apagar.push(it.id); continue; }
    manter.add(m.chave);
  }
  return { apagar, criar: desejados.filter(d => !manter.has(d.chave)) };
}

// ── A VEZ ──────────────────────────────────────────────────────────
//  Só token LIGADO ganha auréola. Sem ligação, o painel avisa o mestre.
export function tokenDe(ref, tokens) {
  if (!ref || !ref.id) return null;
  return (tokens || []).find(t => mesmaRef(ligacao(t), ref)) || null;
}

// ── O BANCO (eventos do REST do Firebase) ──────────────────────────
//  "put" troca o que está no caminho; "patch" mistura os filhos.
export function aplicarEvento(raiz, caminho, dado, mistura) {
  const ps = String(caminho || '/').split('/').filter(Boolean);
  const copia = v => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
  if (!ps.length) {
    if (!mistura) return copia(dado);
    const r = raiz && typeof raiz === 'object' ? copia(raiz) : {};
    for (const [k, v] of Object.entries(dado || {})) { if (v === null) delete r[k]; else r[k] = copia(v); }
    return r;
  }
  const r = raiz && typeof raiz === 'object' ? copia(raiz) : {};
  let o = r;
  for (const k of ps.slice(0, -1)) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }
  const ult = ps[ps.length - 1];
  if (mistura) {
    const alvo = o[ult] && typeof o[ult] === 'object' ? o[ult] : (o[ult] = {});
    for (const [k, v] of Object.entries(dado || {})) { if (v === null) delete alvo[k]; else alvo[k] = copia(v); }
  } else if (dado === null) delete o[ult];
  else o[ult] = copia(dado);
  return r;
}

export function idade(ms) {
  if (!(ms >= 0)) return '';
  const s = Math.round(ms / 1000);
  return s < 60 ? 'há ' + s + ' s' : s < 3600 ? 'há ' + Math.round(s / 60) + ' min' : 'há ' + Math.round(s / 3600) + ' h';
}
