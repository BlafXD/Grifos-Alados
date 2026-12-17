// ═══════════════════════════════════════════════════════════════════
//  ROLAGENS.JS — os dados da casa, e o log que a mesa inteira vê
//  Carregado nas DUAS páginas. Faz duas coisas:
//
//  1. GA_Dados — o rolador. Estava dentro do monstros.js e servia só ao
//     mestre; virou módulo porque a página dos jogadores precisa do
//     MESMO rolador, e duas cópias divergiriam no primeiro conserto.
//     Entende dados (XdY), números e + − × ÷ com parênteses.
//
//  2. GA_Rolagens — o log ao vivo. Cada rolagem vai para
//     `mesas/<sala>/rolagens` e aparece na tela de todo mundo em
//     segundos. É só de ACRESCENTAR: a regra do banco não deixa editar
//     nem apagar uma rolagem já feita, então ninguém "conserta" um 1
//     natural. Só o mestre limpa o log inteiro.
//
//     Desde 15/09/2026 o mestre e o auxiliar podem rolar ESCONDIDO (o
//     🙈 do painel): a rolagem não vai para o banco, fica só neste
//     aparelho, e o "👁 revelar" de cada uma a manda para a mesa quando
//     ele quiser. Ver "AS ROLAGENS ESCONDIDAS", mais abaixo.
//
//  Quem rola é o navegador de quem clicou — sem servidor, um jogador
//  PODE forjar um resultado. Numa mesa de amigos isso é aceitável, e o
//  histórico visível para todos é o que mantém a coisa honesta.
//  Decidido em 08/09/2026; ver docs/mesa-de-verdade.md §1.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  const esc = window.GA_esc;

  // ═══ 1. O ROLADOR ═════════════════════════════════════════════════
  const MAX_QTD_DADOS  = 100;    // máximo de dados numa única rolagem
  const MAX_LADOS_DADO = 1000;   // máximo de lados de um dado

  function rolar(lados) { return 1 + Math.floor(Math.random() * lados); }

  // 20 natural fica verde, 1 natural fica vermelho.
  function formatarD20(v) {
    if (v === 20) return '<span class="mz-d20-max">20</span>';
    if (v === 1)  return '<span class="mz-d20-min">1</span>';
    return String(v);
  }

  function tokenizar(txt) {
    const s = String(txt || '').replace(/\s+/g, '').toLowerCase();
    if (s === '') throw new Error('Digite uma expressão.');

    //  (15/12/2026, ideia 38) XdYk: rola X e fica com o maior (o Preciso do
    //  Golpe Pessoal: dois d20, vale o melhor); XdYkN, com os N maiores
    const re = /(\d*d\d+(?:k\d*)?)|(\d+)|([+\-*/()])/y;
    const tokens = [];
    let m, pos = 0;
    while ((m = re.exec(s)) !== null) {
      pos = re.lastIndex;
      if (m[1]) {                                   // dado XdY (XdYk: fica com o maior)
        const kk = m[1].split('k'), partes = kk[0].split('d');
        const qtd   = partes[0] === '' ? 1 : parseInt(partes[0], 10);
        const lados = parseInt(partes[1], 10);
        if (qtd < 1 || qtd > MAX_QTD_DADOS)
          throw new Error('Quantidade de dados deve ser de 1 a ' + MAX_QTD_DADOS + '.');
        if (lados < 2 || lados > MAX_LADOS_DADO)
          throw new Error('Tipo de dado inválido (use d2 até d' + MAX_LADOS_DADO + ').');
        const rolls = [];
        for (let i = 0; i < qtd; i++) rolls.push(rolar(lados));
        rolls.sort((a, b) => b - a);                // ordem decrescente
        //  os que ficam são os primeiros (os maiores): o d20 "natural" de quem
        //  lê rolls[0] continua sendo o que vale
        const fica = kk.length > 1 ? Math.max(1, Math.min(qtd, parseInt(kk[1], 10) || 1)) : qtd;
        tokens.push({ tipo: 'dado', qtd: qtd, lados: lados, rolls: rolls, fica: fica,
                      total: rolls.slice(0, fica).reduce((a, b) => a + b, 0) });
      } else if (m[2]) {
        tokens.push({ tipo: 'num', valor: parseInt(m[2], 10) });
      } else if (m[3] === '(') {
        tokens.push({ tipo: 'abre' });
      } else if (m[3] === ')') {
        tokens.push({ tipo: 'fecha' });
      } else {
        tokens.push({ tipo: 'op', op: m[3] });
      }
    }
    if (pos !== s.length)
      throw new Error('Não entendi "' + s.slice(pos, pos + 8) + '"…');
    if (tokens.length === 0) throw new Error('Digite uma expressão.');
    return tokens;
  }

  // Respeita a ordem matemática (× e ÷ antes de + e −).
  function calcular(tokens) {
    let i = 0;
    function expr() {
      let v = termo();
      while (tokens[i] && tokens[i].tipo === 'op' &&
             (tokens[i].op === '+' || tokens[i].op === '-')) {
        const op = tokens[i++].op;
        const r = termo();
        v = (op === '+') ? v + r : v - r;
      }
      return v;
    }
    function termo() {
      let v = fator();
      while (tokens[i] && tokens[i].tipo === 'op' &&
             (tokens[i].op === '*' || tokens[i].op === '/')) {
        const op = tokens[i++].op;
        const r = fator();
        if (op === '/') {
          if (r === 0) throw new Error('Divisão por zero.');
          v = v / r;
        } else { v = v * r; }
      }
      return v;
    }
    function fator() {
      const t = tokens[i];
      if (!t) throw new Error('Expressão incompleta.');
      if (t.tipo === 'num')  { i++; return t.valor; }
      if (t.tipo === 'dado') { i++; return t.total; }
      if (t.tipo === 'op' && t.op === '-') { i++; return -fator(); }
      if (t.tipo === 'op' && t.op === '+') { i++; return  fator(); }
      if (t.tipo === 'abre') {
        i++;
        const v = expr();
        if (!tokens[i] || tokens[i].tipo !== 'fecha')
          throw new Error('Parêntese não fechado.');
        i++;
        return v;
      }
      throw new Error('Expressão malformada.');
    }
    const resultado = expr();
    if (i !== tokens.length) throw new Error('Expressão malformada.');
    return resultado;
  }

  // A string de detalhamento, com os dados à vista.
  function detalhar(tokens) {
    const simbolo = { '+': '+', '-': '−', '*': '×', '/': '÷' };
    return tokens.map(t => {
      if (t.tipo === 'num')   return String(t.valor);
      if (t.tipo === 'op')    return simbolo[t.op] || t.op;
      if (t.tipo === 'abre')  return '(';
      if (t.tipo === 'fecha') return ')';
      if (t.tipo === 'dado') {
        const vals = t.rolls.map(r => t.lados === 20 ? formatarD20(r) : r).join(', ');
        return (t.fica < t.qtd ? (t.fica === 1 ? 'melhor de ' : 'os ' + t.fica + ' maiores de ') : '') + t.qtd + 'd' + t.lados + ' (' + vals + ')';
      }
      return '';
    }).join(' ');
  }

  // Rola uma expressão inteira. Estoura com mensagem em português se o
  // que foi digitado não fizer sentido — quem chama mostra o recado.
  function avaliar(txt) {
    const tokens = tokenizar(txt);
    const total  = calcular(tokens);
    const totalFmt = Number.isInteger(total) ? total : Math.round(total * 100) / 100;
    return {
      total: totalFmt,
      detalhe: detalhar(tokens) + ' = <strong>' + totalFmt + '</strong>',
      //  os dados que saíram, um a um — é o que o 🎲 animado mostra (26/11/2026)
      dados: tokens.filter(t => t.tipo === 'dado').map(t => ({ lados: t.lados, rolls: t.rolls.slice() })),
    };
  }
  //  🗡 (08/12/2026, ideia 24) O dano em PARTES — a arma e cada dano extra com
  //  o seu tipo: cada pedaço rola à parte e o total é a soma (a mesma conta da
  //  expressão inteira, que só soma os pedaços). `partes`: [{ e: '1d8+3' }, { e: '+1d6' }].
  function avaliarPartes(partes) {
    const rs = partes.map(p => {
      const tokens = tokenizar(p.e), t = calcular(tokens);
      return { t: Number.isInteger(t) ? t : Math.round(t * 100) / 100, det: detalhar(tokens), tokens: tokens };
    });
    const total = rs.reduce((s, r) => s + r.t, 0);
    const totalFmt = Number.isInteger(total) ? total : Math.round(total * 100) / 100;
    //  o pedaço que já começa com sinal ("+ 1d6 (4)") cola com espaço; o resto, com " + "
    const det = rs.map((r, k) => (k ? (/^[+−-]/.test(r.det) ? ' ' : ' + ') : '') + r.det).join('');
    return {
      total: totalFmt,
      detalhe: det + ' = <strong>' + totalFmt + '</strong>',
      dados: [].concat.apply([], rs.map(r => r.tokens.filter(t => t.tipo === 'dado').map(t => ({ lados: t.lados, rolls: t.rolls.slice() })))),
      partes: rs.map(r => r.t),
    };
  }

  window.GA_Dados = {
    rolar: rolar, formatarD20: formatarD20, avaliar: avaliar,
    MAX_QTD_DADOS: MAX_QTD_DADOS, MAX_LADOS_DADO: MAX_LADOS_DADO,
  };

  // ═══ 2. O LOG DA MESA ═════════════════════════════════════════════
  const LIMITE = 40;          // quantas rolagens o painel guarda à vista
  let ref = null, cb = null, salaLigada = '';
  let refOw = null, cbOw = null, comOwlbear = false;   // 🦉 a mesa joga no Owlbear (meta/owlbear)
  let lista = [];             // as últimas rolagens, mais antiga primeiro
  let mesa = null;            // último estado do GA_Mesa
  //  quem quer saber quando chega rolagem nova: a iniciativa (o valor que o
  //  jogador rolou na ficha entra sozinho) e o 🦉 Owlbear (02/12/2026)
  const ouvintes = [];
  function avisar() { ouvintes.forEach(fn => { try { fn(); } catch (e) {} }); }

  function db() { return window.GA_Mesa ? window.GA_Mesa.db() : null; }

  function ligar() {
    const b = db();
    if (!b || !mesa || !mesa.souMembro) return desligar();
    const sala = mesa.mesaId;
    if (sala === salaLigada) return;
    desligar();
    salaLigada = sala;
    ref = b.ref('mesas/' + sala + '/rolagens').limitToLast(LIMITE);
    cb = ref.on('value', snap => {
      const v = snap.val() || {};
      lista = Object.keys(v).map(k => Object.assign({ id: k }, v[k]))
        .sort((a, b2) => (a.quando || 0) - (b2.quando || 0));
      render();
      avisar();
    }, err => console.warn('[rolagens]', err && err.message));
    //  🦉 a mesa joga no Owlbear? (o mestre marca em `meta/owlbear` quando liga
    //  a ponte): o 🎯 do cartão da magia só aparece nas mesas que usam
    refOw = b.ref('mesas/' + sala + '/meta/owlbear');
    cbOw = refOw.on('value', snap => marcarOwlbear(!!snap.val()), () => marcarOwlbear(false));
  }
  function desligar() {
    if (ref && cb) { try { ref.off('value', cb); } catch (e) {} }
    if (refOw && cbOw) { try { refOw.off('value', cbOw); } catch (e) {} }
    const tinha = lista.length;
    ref = null; cb = null; refOw = null; cbOw = null; salaLigada = ''; lista = [];
    marcarOwlbear(false);
    if (tinha) avisar();
  }
  function marcarOwlbear(sim) {
    comOwlbear = !!sim;
    try { document.documentElement.classList.toggle('ga-com-owlbear', comOwlbear); } catch (e) {}
  }

  // ── AS ROLAGENS ESCONDIDAS (15/09/2026) ──────────────────────────
  //  O pedido: "eles conseguem ver as minhas rolagens e eu gostaria de
  //  uma opção para esconder e o mesmo botão para revelar caso eu
  //  queira". O 👁 no cabeçalho do painel vira 🙈 e liga o modo; o mesmo
  //  botão o desliga. Ligado, o que o mestre ou o auxiliar rola — no
  //  painel, no ⚔ Combates ou numa ficha — NÃO vai para o banco.
  //
  //  Não é esconder na tela: é não mandar. O jogador não tem como ler o
  //  que nunca chegou ao banco — a mesma ideia do 🙈 das Bases e das
  //  Viagens. Por isso a escondida mora SÓ no aparelho que rolou (escolha
  //  dele, que dispensou regra nova no Firebase), e o preço está dito:
  //  o auxiliar não vê a do mestre, e o celular não vê a do computador.
  //
  //  Cada escondida tem o seu "👁 revelar": ela vai para a mesa naquela
  //  hora, levando o horário em que foi rolada (`roladaEm`), e dali em
  //  diante é uma rolagem como qualquer outra — só de acrescentar.
  const SEGREDO_KEY = 'grifosAlados.rolagensSegredo';
  const OCULTAS_KEY = 'grifosAlados.rolagensOcultas';
  let segredo = false;
  let ocultas = {};           // sala → [{ id, uid, autor, criatura, pericia, formula, tipo, quando }]
  try { segredo = localStorage.getItem(SEGREDO_KEY) === '1'; } catch (e) {}
  try { ocultas = JSON.parse(localStorage.getItem(OCULTAS_KEY) || '{}') || {}; } catch (e) { ocultas = {}; }
  const revelando = {};       // id → a escrita ainda não voltou
  let recado = '';            // o que deu errado ao revelar, para o painel dizer

  // Só quem transmite a mesa (mestre e auxiliar) esconde: é o dado de
  // quem narra que o jogador não pode ver.
  function podeEsconder() { return !!(mesa && mesa.souMembro && mesa.transmite); }
  function emSegredo() { return segredo && podeEsconder(); }
  function ocultasDaSala() {
    const s = mesa && mesa.mesaId;
    return (s && Array.isArray(ocultas[s])) ? ocultas[s] : [];
  }
  function guardarOcultas() {
    // sala sem nada escondido não ocupa lugar no localStorage
    Object.keys(ocultas).forEach(s => {
      if (!Array.isArray(ocultas[s]) || !ocultas[s].length) delete ocultas[s];
    });
    window.GA_guardar(OCULTAS_KEY, JSON.stringify(ocultas));
  }
  function ligarSegredo(sim) {
    segredo = !!sim;
    window.GA_guardar(SEGREDO_KEY, segredo ? '1' : '0');
    render();
  }

  // Manda uma rolagem para a mesa. `entrada` é o mesmo formato do log do
  // Combates ({criatura, pericia, formula, tipo}) — assim o painel e a
  // aba ⚔ mostram a mesma coisa do mesmo jeito.
  //  🎯 O PEDIDO DE ÁREA (02/12/2026): o cartão da magia na ficha manda a área
  //  do livro para o Owlbear mirar ("esfera com 6m de raio", "médio",
  //  "Reflexos reduz à metade", o dano já com os aprimoramentos e a CD). Vai
  //  no log, como qualquer rolagem: a aba 🦉 do mestre leva ao Owlbear. Só
  //  texto curto e número — o Owlbear confere de novo do lado de lá.
  function pedidoDeArea(a) {
    if (!a || typeof a !== 'object') return null;
    const t = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    const o = { n: t(a.n, 60), q: t(a.q, 40), a: t(a.a, 80), al: t(a.al, 30), r: t(a.r, 60), d: t(a.d, 40), ti: t(a.ti, 20), cu: t(a.cu, 40), du: t(a.du, 40) };
    Object.keys(o).forEach(k => { if (!o[k]) delete o[k]; });
    const cd = Math.round(Number(a.cd));
    if (cd >= 1 && cd <= 99) o.cd = cd;
    //  🔥 o custo em PM (com os aprimoramentos ligados): sai da ficha quando a área cai no mapa
    const pm = Math.round(Number(a.pm));
    if (pm >= 1 && pm <= 99) o.pm = pm;
    //  ✨ (12/12/2026, ideia 49) o que a magia soma e para quem: o que os aliados
    //  ganham (`ba`) e os inimigos sofrem (`bi`) — a ficha já partiu cada um em
    //  dois pedaços de 80 (a regra do banco) —, a condição (`co`) e quem ela
    //  pega (`lq`); `fx` magia de alvo, `au` aura, `fo` quem lança fica de fora
    ['ba', 'ba2', 'bi', 'bi2'].forEach(k => { const v = t(a[k], 80); if (v) o[k] = v; });
    const co = t(a.co, 40);
    if (co) o.co = co;
    if (a.lq === 'inimigos' || a.lq === 'aliados') o.lq = a.lq;
    ['fx', 'au', 'fo'].forEach(k => { if (a[k]) o[k] = 1; });
    return o.n && o.a ? o : null;
  }
  //  Devolve 'ok' (foi para a mesa), 'escondida' (🙈: ficou só neste aparelho)
  //  ou '' (sem mesa para mandar). Quem chamava sem olhar continua igual.
  function publicar(entrada) {
    const b = db();
    if (!b || !mesa || !mesa.escreve || !entrada) return '';
    const u = mesa.usuario;
    const linha = {
      uid:      u.uid,
      //  O log é lido por TODOS da mesa: sem nome na conta, vai só a parte
      //  antes do @, nunca o e-mail inteiro.
      autor:    u.displayName || String(u.email || '').split('@')[0] || 'alguém',
      criatura: String(entrada.criatura || ''),
      pericia:  String(entrada.pericia || ''),
      formula:  String(entrada.formula || ''),
      tipo:     String(entrada.tipo || 'chat'),
    };
    //  ⚔ a Iniciativa rolada NA FICHA leva o total e a ficha: a iniciativa do
    //  mestre põe o número sozinha na linha daquele personagem (02/12/2026)
    if (typeof entrada.ini === 'number' && isFinite(entrada.ini)) linha.ini = entrada.ini;
    if (entrada.fichaId) linha.fichaId = String(entrada.fichaId).slice(0, 80);
    const area = pedidoDeArea(entrada.area);
    if (area) linha.area = area;
    //  ✋ a sustentada largada na ficha: o Owlbear tira a área daquele pedido (03/12/2026)
    if (/^[A-Za-z0-9_-]{1,40}$/.test(String(entrada.fimArea || ''))) linha.fimArea = String(entrada.fimArea);
    //  📜 o resultado de uma área aplicada no Owlbear: não volta para o mapa
    if (entrada.doMapa) linha.doMapa = true;
    //  🗡 (08/12/2026, ideia 1) o ataque da ficha com ALVO: a fila 🗡 Ataques do
    //  mestre (js/ataques-alvo.js) compara com a Defesa e aplica o dano
    const alvo = limparAlvo(entrada.alvo), atq = alvo ? limparAtq(entrada.atq) : null;
    if (alvo && atq) { linha.alvo = alvo; linha.atq = atq; }
    //  o "largou" não se esconde: a área que ele tira já estava à vista no mapa
    if (emSegredo() && !linha.fimArea) { esconder(linha); return 'escondida'; }
    linha.quando = firebase.database.ServerValue.TIMESTAMP;
    //  a chave da linha volta em `entrada.id`: a ✋ sustentada da ficha guarda a
    //  do 🎯 que pôs a área, para tirar a área quando largar
    const ref = b.ref('mesas/' + mesa.mesaId + '/rolagens').push();
    entrada.id = ref.key;
    ref.set(linha)
      .catch(e => console.warn('[rolagens] não deu para publicar:', e && e.message));
    return 'ok';
  }

  //  🗡 o alvo: a linha da iniciativa, a criatura do Painel de combate e o nome
  function limparAlvo(a) {
    if (!a || typeof a !== 'object') return null;
    const l = String(a.l || ''), c = String(a.c || '');
    if (!/^[A-Za-z0-9_-]{1,60}$/.test(l)) return null;
    const o = { l: l, n: String(a.n || '').slice(0, 60) };
    if (c && c.length <= 80) o.c = c;
    //  🧱 (09/12/2026, ideia 21) a cobertura que o mapa mediu: 'l' leve, 't' total
    if (a.cob === 'l' || a.cob === 't') o.cob = a.cob;
    //  🎯 (15/12/2026, ideia 53) a magia de área ou de várias criaturas: os
    //  outros alvos vão em l2…l12 (com c e n). Cada um é um campo curto, que a
    //  regra `alvo/$k` do banco já aceita — nenhuma regra nova
    for (let j = 2; j <= 12; j++) {
      const lj = String(a['l' + j] || ''), cj = String(a['c' + j] || '');
      if (!/^[A-Za-z0-9_-]{1,60}$/.test(lj)) break;
      o['l' + j] = lj; o['n' + j] = String(a['n' + j] || '').slice(0, 60);
      if (cj && cj.length <= 80) o['c' + j] = cj;
    }
    return o;
  }
  //  🗡 o que a fila do mestre precisa do ataque: k = atq | dano | crit; a = o
  //  nome; i = o índice na ficha; f = a ficha; t = o total; nat = o d20; m = a
  //  margem de ameaça; x = o multiplicador; td = o tipo de dano; ex = os extras
  //  (ideias 22–24) q = QUEM ataca ('' o personagem; 'am0'… o parceiro ou o
  //  melhor amigo da ficha); p = o dano em partes [{t, td}]; k 'mag' = o dano
  //  de uma magia de alvo único, com rs = a resistência (fort/ref/von),
  //  ef = o que ela faz no sucesso (metade/anula/parcial) e cd = a CD da ficha
  function limparAtq(a) {
    if (!a || typeof a !== 'object' || ['atq', 'dano', 'crit', 'mag'].indexOf(a.k) < 0) return null;
    const n = (v, min, max) => (typeof v === 'number' && isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : undefined);
    const o = { k: a.k, a: String(a.a || 'ataque').slice(0, 60), f: String(a.f || '').slice(0, 80), fn: String(a.fn || '').slice(0, 60) };
    const i = n(a.i, 0, 99), t = n(a.t, -999, 9999), nat = n(a.nat, 1, 20), m = n(a.m, 2, 20), x = n(a.x, 2, 10), cd = n(a.cd, 0, 99);
    if (i !== undefined) o.i = i;
    if (t !== undefined) o.t = t;
    if (nat !== undefined) o.nat = nat;
    if (m !== undefined) o.m = m;
    if (x !== undefined) o.x = x;
    if (a.td) o.td = String(a.td).slice(0, 30);
    if (a.ex) o.ex = String(a.ex).slice(0, 120);
    if (typeof a.q === 'string' && /^[a-z0-9]{1,8}$/.test(a.q)) o.q = a.q;
    if (Array.isArray(a.p) && a.p.length > 1) {
      const ps = a.p.slice(0, 8).map(x2 => ({ t: n(x2 && x2.t, -999, 9999), td: String((x2 && x2.td) || '').slice(0, 30) })).filter(x2 => x2.t !== undefined);
      if (ps.length > 1) o.p = ps;
    }
    //  (ideia 38) o golpe montado: ir, os pontos da RD do alvo que o dano
    //  ignora (o Penetrante); nt, o que o golpe deixa com a mesa
    const ir = n(a.ir, 1, 99);
    if (ir !== undefined && (a.k === 'dano' || a.k === 'crit')) o.ir = ir;
    if (a.nt) o.nt = String(a.nt).slice(0, 120);
    if (a.k === 'mag') {
      if (['fort', 'ref', 'von'].indexOf(a.rs) >= 0) o.rs = a.rs;
      if (['metade', 'anula', 'parcial'].indexOf(a.ef) >= 0) o.ef = a.ef;
      if (cd !== undefined) o.cd = cd;
      //  (ideia 53) sd: a magia SEM dano, que vai à fila ao ser lançada só pelo
      //  teste; co: a condição de quem falha (o mestre aplica com um clique)
      if (a.sd) o.sd = 1;
      if (a.co) o.co = String(a.co).slice(0, 40);
      //  (17/12/2026) o que sofre quem PASSA, quando o texto diz: tp, o dano
      //  ("reduz para 3d12"); cp, a condição ("reduz para abalado")
      const tp = n(a.tp, 1, 9999);
      if (tp !== undefined) o.tp = tp;
      if (a.cp) o.cp = String(a.cp).slice(0, 40);
    }
    return o;
  }
  function esconder(linha) {
    const s = mesa.mesaId;
    const l = Array.isArray(ocultas[s]) ? ocultas[s] : (ocultas[s] = []);
    const id = 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    l.push(Object.assign({
      id: id,
      quando: Date.now(),
    }, linha));
    if (l.length > LIMITE) l.splice(0, l.length - LIMITE);
    guardarOcultas();
    render();
    avisar();
    return id;
  }

  // Revelar é publicar DEPOIS, com o horário de quando foi rolada. A
  // regra do banco só aceita rolagem com o uid de quem escreve: a
  // escondida feita com outra conta neste navegador não passa — e o
  // painel diz isso, em vez de falhar calado.
  function revelar(id) {
    const b = db();
    const s = mesa && mesa.mesaId;
    const o = ocultasDaSala().find(x => x.id === id);
    if (!b || !o || revelando[id] || !mesa.escreve) return Promise.resolve(false);
    if (!mesa.usuario || o.uid !== mesa.usuario.uid) {
      recado = 'essa foi rolada com outra conta — entre com ela para revelar';
      render();
      return Promise.resolve(false);
    }
    revelando[id] = true;
    render();
    const lin = {
      uid: o.uid, autor: o.autor, criatura: o.criatura, pericia: o.pericia,
      formula: o.formula, tipo: o.tipo,
      quando: firebase.database.ServerValue.TIMESTAMP,
      roladaEm: o.quando,
    };
    if (typeof o.ini === 'number') lin.ini = o.ini;
    if (o.fichaId) lin.fichaId = o.fichaId;
    if (o.area) lin.area = o.area;
    if (o.fimArea) lin.fimArea = o.fimArea;
    if (o.doMapa) lin.doMapa = true;
    //  🗡 (17/12/2026) o golpe escondido já entrou na fila do mestre: o que ele
    //  resolveu não volta para lá só porque a rolagem foi revelada
    const A = window.GA_AtaquesAlvo;
    if (o.alvo && o.atq && !(A && A.resolvido && A.resolvido(id))) { lin.alvo = o.alvo; lin.atq = o.atq; }
    return b.ref('mesas/' + s + '/rolagens').push(lin).then(() => {
      delete revelando[id];
      if (Array.isArray(ocultas[s])) ocultas[s] = ocultas[s].filter(x => x.id !== id);
      guardarOcultas();
      render();
      return true;
    }, e => {
      delete revelando[id];
      recado = 'não deu para revelar: ' + ((e && e.message) || 'erro');
      render();
      return false;
    });
  }

  // Uma de cada vez, na ordem em que foram roladas: elas chegam à mesa na
  // mesma ordem em que aconteceram.
  function revelarTodas() {
    return ocultasDaSala().map(o => o.id)
      .reduce((p, id) => p.then(() => revelar(id)), Promise.resolve());
  }

  // Rola e publica em um passo — é o que o painel e os botões usam.
  //  Sem `rotulo` não se põe "criatura" nenhuma: a linha do autor já diz
  //  quem rolou, e repetir o nome logo abaixo era só eco.
  //  `extra` (opcional): { ini: true, fichaId } — a rolagem é a Iniciativa de
  //  uma ficha; o total vai junto para a lista do mestre se preencher sozinha.
  //  🗡 { alvo, atq } — o ataque com alvo: o total e o d20 vão junto (ideia 1).
  //  🗡 `partes` (ideia 24): o dano da arma e de cada extra, cada um com o seu
  //  tipo — rola pedaço a pedaço e o total de cada um vai junto (`atq.p`).
  function rolarEPublicar(expr, rotulo, extra) {
    const porPartes = extra && extra.alvo && extra.atq && Array.isArray(extra.partes) && extra.partes.length > 1 && extra.partes.length <= 8;
    const r = porPartes ? avaliarPartes(extra.partes) : avaliar(expr);   // estoura se a expressão não presta
    let atq;
    if (extra && extra.alvo && extra.atq) {
      const d20 = (r.dados || []).find(d => d.lados === 20);
      atq = Object.assign({}, extra.atq, { t: r.total }, extra.atq.k === 'atq' && d20 ? { nat: d20.rolls[0] } : {},
        porPartes ? { p: r.partes.map((t, k) => ({ t: t, td: String(extra.partes[k].td || '') })) } : {});
    }
    publicar({ criatura: rotulo ? '🎲 ' + rotulo : '', pericia: expr, formula: r.detalhe, tipo: 'chat',
      ini: extra && extra.ini ? r.total : undefined, fichaId: extra && extra.ini ? extra.fichaId : undefined,
      alvo: atq ? extra.alvo : undefined, atq: atq });
    //  🎲 o dado rola na tela, com som (26/11/2026) — ficha, Combates, todo
    //  🎯/💥 passa por aqui. Só mostra: o número já saiu acima.
    try { if (window.GA_DadoAnimado && window.GA_DadoAnimado.mostrar) window.GA_DadoAnimado.mostrar(r, rotulo, expr); } catch (e) {}
    return r;
  }

  //  🙈 A ROLAGEM SECRETA DO MESTRE (01/12/2026): rola e guarda como
  //  escondida, esteja o modo 🙈 ligado ou não. Nada vai para o banco, e o
  //  "👁 revelar" de cada uma continua valendo no painel das rolagens.
  //  Devolve null se esta conta não pode esconder (só mestre e auxiliar).
  function rolarOculta(expr, criatura, pericia) {
    if (!podeEsconder() || !mesa.usuario) return null;
    const r = avaliar(expr), u = mesa.usuario;
    const id = esconder({ uid: u.uid, autor: u.displayName || String(u.email || '').split('@')[0] || 'alguém',
      criatura: String(criatura || ''), pericia: String(pericia || expr), formula: r.detalhe, tipo: 'chat' });
    const d20 = r.dados.find(d => d.lados === 20);
    return { id: id, total: r.total, detalhe: r.detalhe, natural: d20 ? d20.rolls[0] : null };
  }

  // O 🗑 do mestre esvazia o log da mesa inteira — e, junto, as que ELE
  // escondeu neste aparelho (as da sala aberta).
  function limpar() {
    const b = db();
    if (!b || !mesa || !mesa.souMestre) return;
    if (ocultas[mesa.mesaId]) { delete ocultas[mesa.mesaId]; guardarOcultas(); render(); }
    b.ref('mesas/' + mesa.mesaId + '/rolagens').remove()
      .catch(e => console.warn('[rolagens] não deu para limpar:', e && e.message));
  }
  // O auxiliar não limpa a mesa, mas as escondidas dele são dele.
  function limparOcultas() {
    if (!mesa || !ocultas[mesa.mesaId]) return;
    delete ocultas[mesa.mesaId];
    guardarOcultas();
    render();
  }

  // O que o painel mostra: o log da mesa e as escondidas deste aparelho,
  // tudo na ordem em que aconteceu.
  function listaDaTela() {
    const minhas = (mesa && mesa.souMembro)
      ? ocultasDaSala().map(o => Object.assign({ oculta: true }, o)) : [];
    return lista.concat(minhas).sort((a, b2) => (a.quando || 0) - (b2.quando || 0));
  }

  window.GA_Rolagens = {
    publicar: publicar, rolarEPublicar: rolarEPublicar, rolarOculta: rolarOculta, limpar: limpar,
    lista: () => lista.slice(),
    ocultas: () => ocultasDaSala().slice(),
    emSegredo: emSegredo,
    esconder: ligarSegredo,             // esconder(true) liga, esconder(false) desliga
    revelar: revelar, revelarTodas: revelarTodas,
    aoMudar: fn => { if (typeof fn === 'function') ouvintes.push(fn); },
    //  🦉 a mesa aberta joga no Owlbear (o 🎯 do cartão da magia aparece)
    comOwlbear: () => comOwlbear,
  };

  // ═══ 3. O PAINEL FLUTUANTE ════════════════════════════════════════
  //  Fica no canto de baixo à ESQUERDA, longe do 📡 (canto direito) e do
  //  selinho da página dos jogadores (embaixo, no meio). Aparece só para
  //  quem é da mesa — visitante não tem o que ver aqui.
  // A coluna do canto de baixo à esquerda, dividida com a Iniciativa:
  //  dois painéis fixos no mesmo canto se cobririam, então eles moram
  //  numa pilha só. Quem chegar primeiro cria; a iniciativa entra por
  //  cima (é o que se olha durante o combate).
  function coluna() {
    let col = document.getElementById('gaColunaMesa');
    if (!col) {
      col = document.createElement('div');
      col.id = 'gaColunaMesa';
      col.className = 'ga-coluna-mesa';
      document.body.appendChild(col);
    }
    return col;
  }
  window.GA_ColunaMesa = coluna;

  let painel = null, aberto = true;
  const ABERTO_KEY = 'grifosAlados.rolagensAberto';
  try { aberto = localStorage.getItem(ABERTO_KEY) !== '0'; } catch (e) {}

  function montarPainel() {
    if (painel) return painel;
    painel = document.createElement('div');
    painel.id = 'gaRolagens';
    painel.className = 'ga-rol';
    coluna().appendChild(painel);
    painel.addEventListener('click', e => {
      if (e.target.closest('[data-rol-toggle]')) {
        aberto = !aberto;
        try { localStorage.setItem(ABERTO_KEY, aberto ? '1' : '0'); } catch (err) {}
        return render();
      }
      if (e.target.closest('[data-rol-segredo]')) return ligarSegredo(!segredo);
      const rev = e.target.closest('[data-rol-revelar]');
      if (rev) return revelar(rev.dataset.rolRevelar);
      if (e.target.closest('[data-rol-revelar-todas]')) return revelarTodas();
      if (e.target.closest('[data-rol-limpar-ocultas]')) return limparOcultas();
      if (e.target.closest('[data-rol-limpar]')) return limpar();
      if (e.target.closest('[data-rol-rolar]')) return rolarDoPainel();
    });
    painel.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.id === 'gaRolExpr') { e.preventDefault(); rolarDoPainel(); }
    });
    return painel;
  }

  function rolarDoPainel() {
    const campo = document.getElementById('gaRolExpr');
    if (!campo) return;
    const txt = (campo.value || '').trim();
    if (!txt) return;
    try {
      campo.value = '';
      rolarEPublicar(txt);
      const aviso = document.getElementById('gaRolAviso');
      if (aviso) aviso.textContent = '';
    } catch (err) {
      const c = document.getElementById('gaRolExpr');
      if (c) c.value = txt;
      const aviso = document.getElementById('gaRolAviso');
      if (aviso) aviso.textContent = '⚠ ' + err.message;
    }
  }

  function hora(t) {
    try { return new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }

  const CLASSES_DA_FORMULA = ['mz-d20-max', 'mz-d20-min'];
  function limparFormula(html) {
    return window.GA_limparHtml
      ? window.GA_limparHtml(html || '', { classes: CLASSES_DA_FORMULA })
      : esc(html || '');
  }

  function linha(r) {
    let pe = '';
    if (r.oculta) {
      pe = '<div class="ga-rol-pe">' +
        '<span class="ga-rol-tag" title="Não foi para a mesa: está só neste aparelho">🙈 só você vê · ' +
          esc(hora(r.quando)) + '</span>' +
        '<button type="button" class="ga-rol-revelar" data-rol-revelar="' + esc(r.id) + '"' +
          (revelando[r.id] ? ' disabled' : '') +
          ' title="Mandar esta rolagem para a mesa — todo mundo passa a ver">' +
          (revelando[r.id] ? 'revelando…' : '👁 revelar') + '</button>' +
      '</div>';
    } else if (r.roladaEm) {
      pe = '<div class="ga-rol-revelada" title="Foi rolada escondida e revelada depois">👁 revelada · rolada às ' +
        esc(hora(r.roladaEm)) + '</div>';
    }
    return '<div class="ga-rol-item' + (r.oculta ? ' ga-rol-item--oculta' : '') + '">' +
      '<div class="ga-rol-quem">' + esc(r.autor || '') +
        (r.criatura ? ' <span class="ga-rol-alvo">' + esc(r.criatura) + '</span>' : '') + '</div>' +
      (r.pericia ? '<div class="ga-rol-pericia">' + esc(r.pericia) + '</div>' : '') +
      //  A fórmula é HTML (o <strong> do total e o 20/1 natural pintados),
      //  e chega do BANCO — escrita por qualquer membro da mesa. Passa pelo
      //  limpador, que só deixa a formatação e essas duas classes.
      '<div class="ga-rol-formula">' + limparFormula(r.formula) + '</div>' +
      pe +
    '</div>';
  }

  // A faixa diz o estado com todas as letras: rolar achando que a mesa
  // está vendo (ou que não está) é o engano que este modo pode causar.
  function faixa(nOcultas) {
    if (!emSegredo() && !nOcultas) return '';
    return '<div class="ga-rol-faixa">' +
      (emSegredo()
        ? '<span>🙈 <strong>Rolando escondido.</strong> O que você rolar fica só neste aparelho.</span>'
        : '<span>👁 Suas rolagens voltaram a aparecer para a mesa.</span>') +
      (nOcultas
        ? '<span class="ga-rol-faixa-acoes">' +
            '<button type="button" class="ga-rol-revelar" data-rol-revelar-todas' +
              ' title="Mandar para a mesa, na ordem em que foram roladas">👁 revelar ' +
              (nOcultas === 1 ? 'a escondida' : 'as ' + nOcultas) + '</button>' +
            (mesa.souMestre ? '' :
              '<button type="button" class="ga-rol-revelar ga-rol-revelar--sec" data-rol-limpar-ocultas' +
              ' title="Apagar as escondidas deste aparelho, sem revelar">✕ apagar</button>') +
          '</span>'
        : '') +
    '</div>';
  }

  function render() {
    // sem mesa, sem painel: quem não é da mesa não tem log para ver
    if (!mesa || !mesa.souMembro) {
      if (painel) { painel.remove(); painel = null; }
      return;
    }
    const el = montarPainel();
    const itens = listaDaTela();
    const nOcultas = itens.filter(r => r.oculta).length;
    // redesenhar não pode engolir a expressão que está sendo digitada
    const campoAntes = document.getElementById('gaRolExpr');
    const digitado = campoAntes ? campoAntes.value : '';
    const tinhaFoco = !!campoAntes && document.activeElement === campoAntes;

    el.className = 'ga-rol' + (aberto ? '' : ' ga-rol--fechado') + (emSegredo() ? ' ga-rol--segredo' : '');
    const corpo = aberto ? '' +
      faixa(nOcultas) +
      '<div class="ga-rol-lista" id="gaRolLista">' +
        (itens.length ? itens.map(linha).join('')
                      : '<p class="ga-rol-vazio">Nenhuma rolagem ainda nesta mesa.</p>') +
      '</div>' +
      (mesa.escreve ? '' +
        '<div class="ga-rol-chat">' +
          '<input type="text" id="gaRolExpr" placeholder="' + (emSegredo() ? '1d20+5 · escondido' : '1d20+5') +
            '" autocomplete="off">' +
          '<button type="button" class="ga-rol-btn" data-rol-rolar>rolar</button>' +
        '</div><p class="ga-rol-aviso" id="gaRolAviso">' + (recado ? '⚠ ' + esc(recado) : '') + '</p>'
        : '<p class="ga-rol-aviso">Você está como espectador — vê as rolagens, não rola.</p>')
      : '';
    recado = '';
    el.innerHTML =
      '<div class="ga-rol-cab">' +
        '<button type="button" class="ga-rol-tit" data-rol-toggle>🎲 Rolagens' +
          (itens.length ? ' <span class="ga-rol-cont">' + itens.length + '</span>' : '') + '</button>' +
        (podeEsconder()
          ? '<button type="button" class="ga-rol-x ga-rol-olho' + (segredo ? ' ga-rol-olho--on' : '') + '" data-rol-segredo' +
            ' aria-pressed="' + (segredo ? 'true' : 'false') + '" title="' + (segredo
              ? 'Rolando ESCONDIDO: o que você rola fica só neste aparelho. Clique para voltar a mostrar à mesa.'
              : 'Suas rolagens aparecem para a mesa. Clique para rolar escondido.') + '">' +
            (segredo ? '🙈' : '👁') + '</button>'
          : '') +
        (aberto && mesa.souMestre ? '<button type="button" class="ga-rol-x" data-rol-limpar title="Limpar o log da mesa (e as suas escondidas)">🗑</button>' : '') +
        '<button type="button" class="ga-rol-x" data-rol-toggle title="' + (aberto ? 'Recolher' : 'Abrir') + '">' + (aberto ? '▾' : '▴') + '</button>' +
      '</div>' + corpo;
    const campo = document.getElementById('gaRolExpr');
    if (campo && digitado) campo.value = digitado;
    if (campo && tinhaFoco) campo.focus();
    const cx = document.getElementById('gaRolLista');
    if (cx) cx.scrollTop = cx.scrollHeight;
  }

  // ⚠ Mesma armadilha da iniciativa.js: o mesa.js é carregado DEPOIS
  //  deste arquivo, e um script `defer` roda com readyState já em
  //  "interactive" — não em "loading". O init() acontecia antes de o
  //  GA_Mesa existir, dava o `return` mudo, e o painel de rolagens da
  //  mesa não aparecia para ninguém, nunca.
  function init(segundaChance) {
    if (!window.GA_Mesa) {
      // o mesa.js ainda pode estar na fila dos `defer`; o
      // DOMContentLoaded só dispara depois que todos rodaram
      if (!segundaChance && document.readyState !== 'complete') {
        document.addEventListener('DOMContentLoaded', () => init(true), { once: true });
      }
      return;
    }
    window.GA_Mesa.aoMudar(e => {
      mesa = e;
      ligar();
      render();
    });
  }
  init();
})();
