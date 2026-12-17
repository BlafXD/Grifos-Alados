// ═══════════════════════════════════════════════════════════════════
//  MODO-COMBATE.JS — entrar e sair do modo combate da ficha (17/12/2026)
//  Dois pedidos dele: "quando o mestre entrar em 'Iniciativa' (…) aparecer
//  um pop up avisando os jogadores para entrar no modo combate. Sem colocar
//  emoji aqui" e "um pop up final mostrando do que foi colocado desde que o
//  jogador entrou (…) a lista de tudo o que ele usou".
//
//  ① O CONVITE. A ⚔ Iniciativa montou a lista e há uma ficha deste aparelho
//     nela: um cartão no alto pergunta se ela entra no modo combate, uma vez
//     por combate. Quem marcar «entrar sozinho» não é mais perguntado. No fim
//     do combate, outro cartão lembra de sair: o modo combate esquecido ligado
//     desfaz, ao sair, o que se mexeu na ficha dias depois.
//  ② O BALANÇO. Com o modo ligado, a ficha anota em `f.luta` o que saiu dela
//     (o PM passa por um lugar só) e o que caiu nela (a diferença entre o que
//     havia ao entrar e o que há agora). A janela de saída mostra tudo.
//
//  Vem ANTES do ficha.js nas duas páginas: o normalizar da ficha usa a conta
//  pura daqui. A tela só entra depois que o resto da página carregou.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;

  // ═══ A CONTA (pura: sem tela, testada em tests/modo-combate.test.cjs) ═══
  //  f.luta = {
  //    de, ate       quando entrou e quando saiu (0 = ainda nela)
  //    pv, pm        os números ao entrar · pvF, pmF os da saída
  //    dano, cura    o total de PV que saiu e que voltou
  //    usou: [{ n, k, x, pm, em: [nomes], i: [ids] }]   um por nome
  //    veio: [{ n, de, v, i: [ids] }]                   o que caiu nela
  //    tinha: [ids]  o que já estava nela ao entrar, e por isso não conta }
  const MAX = 60, MAX_EM = 12, MAX_ID = 12, MAX_TINHA = 160;
  const corta = (s, n) => String(s == null ? '' : s).trim().slice(0, n || 60);
  const inteiro = v => Math.max(0, Math.min(99999, Math.round(Number(v) || 0)));
  const pontos = v => Math.max(-9999, Math.min(99999, Math.round(Number(v) || 0)));      // o PV passa de zero para baixo
  const mesmo = (a, b) => corta(a).toLowerCase() === corta(b).toLowerCase();
  const textos = (l, max, n) => (Array.isArray(l) ? l : []).map(x => corta(x, n)).filter(Boolean).slice(0, max);

  //  "Bola de Fogo (aprimorada) + Magia Ampliada" é a Bola de Fogo, "Ataque
  //  Especial (+2 PM)" é o Ataque Especial, e "Sustentar Oração" é a Oração de
  //  novo: um item só na lista, com o PM de todas as vezes
  function nomeDoUso(de) {
    const t = corta(de, 120), sust = /^sustentar\s+\S/i.test(t);
    const n = t.replace(/^sustentar\s+(?=\S)/i, '').replace(/\s\+\s[^+]+$/, '').replace(/\s*\((?:aprimorada|reação|\+\d+ PM)\)/gi, '');
    return { n: corta(n), sust: sust };
  }
  //  junta nomes sem repetir; devolve se mudou
  function juntar(em, nomes) {
    let mudou = false;
    (nomes || []).forEach(x => {
      const n = corta(x, 40);
      if (n && em.length < MAX_EM && !em.some(y => mesmo(y, n))) { em.push(n); mudou = true; }
    });
    return mudou;
  }
  function nova(agora, o) {
    return { de: agora, ate: 0, pv: pontos(o && o.pv), pm: pontos(o && o.pm), pvF: 0, pmF: 0, dano: 0, cura: 0, usou: [], veio: [],
      tinha: ((o && o.itens) || []).map(x => x.i).filter(Boolean).slice(0, MAX_TINHA) };
  }
  //  o que vem do banco ou de outra versão: só os campos conhecidos, no tamanho
  function limpar(l) {
    if (!l || typeof l !== 'object' || !l.de) return null;
    const usos = Array.isArray(l.usou) ? l.usou : [], vindos = Array.isArray(l.veio) ? l.veio : [];
    return {
      de: Number(l.de) || 0, ate: Number(l.ate) || 0, pv: pontos(l.pv), pm: pontos(l.pm), pvF: pontos(l.pvF), pmF: pontos(l.pmF),
      dano: inteiro(l.dano), cura: inteiro(l.cura),
      usou: usos.filter(e => e && corta(e.n)).slice(0, MAX).map(e => ({ n: corta(e.n), k: corta(e.k, 12) || 'outro', x: inteiro(e.x), pm: inteiro(e.pm), em: textos(e.em, MAX_EM, 40), i: textos(e.i, MAX_ID, 60) })),
      veio: vindos.filter(e => e && corta(e.n)).slice(0, MAX).map(e => ({ n: corta(e.n), de: corta(e.de, 40), v: corta(e.v, 80), i: textos(e.i, MAX_ID, 60) })),
      tinha: textos(l.tinha, MAX_TINHA, 60),
    };
  }
  //  Saiu alguma coisa da ficha: { n: nome, k, pm, em: [nomes], x: vezes }. O x
  //  zero só acrescenta (os alvos da magia que o 🔥 já contou)
  function anotar(l, x) {
    if (!l || !x) return false;
    const d = nomeDoUso(x.n), n = d.n || 'Gasto escrito à mão';
    let e = l.usou.find(y => mesmo(y.n, n));
    if (!e) {
      if (l.usou.length >= MAX) return false;
      e = { n: n, k: corta(x.k, 12) || 'outro', x: 0, pm: 0, em: [], i: [] };
      l.usou.push(e);
    }
    if (!d.sust) e.x += x.x == null ? 1 : inteiro(x.x);
    e.pm += inteiro(x.pm);
    juntar(e.em, x.em);
    return true;
  }
  //  O ↩: o uso não aconteceu (`i`: o id dele, quando o olhar já o viu)
  function desanotar(l, x) {
    if (!l || !x) return false;
    const d = nomeDoUso(x.n), n = d.n || 'Gasto escrito à mão', k = l.usou.findIndex(y => mesmo(y.n, n));
    if (k < 0) return false;
    const e = l.usou[k];
    if (!d.sust) e.x = Math.max(0, e.x - 1);
    e.pm = Math.max(0, e.pm - inteiro(x.pm));
    if (x.i) e.i = e.i.filter(i => i !== x.i);
    if (!e.x && !e.pm && !e.i.length) l.usou.splice(k, 1);
    return true;
  }
  //  Compara com o que a ficha tem agora. Cada coisa traz um id que não muda
  //  ({ i, n, de, v, em, meu }): a que não estava ao entrar e ainda não foi
  //  vista vira uma linha. O `meu` é o que esta ficha pôs (nela ou nos outros)
  function olhar(l, itens) {
    if (!l) return false;
    let mudou = false;
    (itens || []).forEach(it => {
      if (!it || !it.i || l.tinha.indexOf(it.i) >= 0) return;
      //  `t`: quando nasceu. A página aberta no meio da luta lê os efeitos da mesa
      //  depois de entrar: os de antes não contam (a folga é o relógio de cada um)
      if (it.t && it.t < l.de - 120000) return;
      const lista = it.meu ? l.usou : l.veio, v = corta(it.v, 80);
      let e = lista.find(y => y.i.indexOf(it.i) >= 0);
      if (e) {
        //  a linha escrita à mão muda de nome enquanto se digita
        if (it.n && !it.meu && e.i.length === 1 && !mesmo(e.n, it.n)) { e.n = corta(it.n); mudou = true; }
        if (!it.meu && e.v !== v) { e.v = v; mudou = true; }
      } else {
        if (!corta(it.n)) return;                 // a linha em branco, acabada de abrir
        const de = corta(it.de, 40);
        e = lista.find(y => mesmo(y.n, it.n) && (it.meu || mesmo(y.de, de)));
        if (!e) {
          if (lista.length >= MAX) return;
          e = it.meu ? { n: corta(it.n), k: corta(it.k, 12) || 'outro', x: 0, pm: 0, em: [], i: [] } : { n: corta(it.n), de: de, v: v, i: [] };
          lista.push(e);
        }
        e.i.push(it.i);
        if (e.i.length > MAX_ID) e.i.shift();
        mudou = true;
      }
      if (it.meu && juntar(e.em, it.em)) mudou = true;
    });
    return mudou;
  }
  const lista = l => (l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);
  //  O que a janela mostra. `itens` é o estado de agora (diz o que ainda vale);
  //  `agora` são o PV e o PM de agora (depois de sair, os da saída)
  function balanco(l, itens, agora) {
    const ids = {};
    (itens || []).forEach(x => { if (!x.acabou) ids[x.i] = 1; });
    const vale = e => e.i.some(i => ids[i]);
    //  cada lançamento de efeito (m:) e cada uso de poder (u:) tem o seu id: o
    //  que não gastou PM conta por ele. O poder de grupo tem os dois, e mudar
    //  quem recebe refaz o m: sem ser outro uso
    const com = (e, p) => e.i.filter(i => i.indexOf(p) === 0).length;
    const vezes = e => Math.max(1, e.x, com(e, 'u:') || com(e, 'm:'));
    const usou = l.usou.filter(e => e.k !== 'item').map(e => ({ n: e.n, vale: vale(e),
      det: [e.em.length ? 'em ' + lista(e.em) : '', vezes(e) > 1 ? vezes(e) + ' vezes' : '', e.pm ? e.pm + ' PM' : ''].filter(Boolean).join(' · ') }));
    const veio = l.veio.map(e => ({ n: e.n, vale: vale(e), det: [e.de ? 'de ' + e.de : '', e.v].filter(Boolean).join(' · ') }));
    const gastos = l.usou.filter(e => e.k === 'item').map(e => e.n + (e.x > 1 ? ' (' + e.x + ')' : ''));
    const gasto = l.usou.reduce((s, e) => s + e.pm, 0), a = agora || { pv: l.pvF, pm: l.pmF }, est = l.ate ? 'saiu com ' : 'está com ';
    const conta = (rot, x, y, p) => rot + ': entrou com ' + x + ', ' + est + y + (p.length ? ' (' + lista(p) + ')' : '');
    return { usou: usou, veio: veio, gastos: gastos, vazio: !usou.length && !veio.length && !gastos.length && !l.dano && !l.cura,
      numeros: [conta('PV', l.pv, a.pv, [l.dano ? 'sofreu ' + l.dano + ' de dano' : '', l.cura ? 'recuperou ' + l.cura : ''].filter(Boolean)),
        conta('PM', l.pm, a.pm, gasto ? ['gastou ' + gasto] : [])] };
  }

  //  O mesmo combate? O carimbo chega primeiro estimado e depois o do servidor,
  //  e o mestre que esqueceu alguém monta a lista de novo logo em seguida
  const mesmoCombate = (a, b) => typeof a === 'number' && Math.abs(a - b) < 60000;
  //  Quem é chamado: as fichas deste aparelho na lista, de pé, fora do modo
  //  combate e ainda não chamadas para ESTE combate
  function quemChamar(e) {
    if (!e || !e.montagem || !e.jogador) return [];
    const out = [];
    (e.linhas || []).forEach(l => {
      const id = l && l.fichaId;
      if (!id || l.morto || out.some(x => x.id === id)) return;
      const f = e.ficha(id);
      if (!f || f.ativo || mesmoCombate((e.vistos || {})[id], e.montagem)) return;
      out.push({ id: id, nome: f.nome });
    });
    return out;
  }

  // ═══ ① O CONVITE ════════════════════════════════════════════════
  const CH = 'grifosAlados.modoCombate';        // { sozinho, vistos: { fichaId: carimbo } }, só deste aparelho
  let pref = { sozinho: false, vistos: {} };
  try { pref = Object.assign(pref, JSON.parse(localStorage.getItem(CH) || '{}')); } catch (e) {}
  if (!pref.vistos || typeof pref.vistos !== 'object') pref.vistos = {};
  function guardar() { try { window.GA_guardar(CH, JSON.stringify(pref)); } catch (e) {} }
  function marcarVistos(ids, montagem) {
    ids.forEach(id => { pref.vistos[id] = montagem; });
    const l = Object.keys(pref.vistos).sort((a, b) => pref.vistos[b] - pref.vistos[a]).slice(0, 12), m = {};
    l.forEach(id => { m[id] = pref.vistos[id]; });
    pref.vistos = m; guardar();
  }
  //  o convite é do jogador (e do auxiliar, que também joga): o mestre monta a
  //  lista e tem o botão na ficha
  function souJogador() {
    const M = window.GA_Mesa, e = M && M.estado ? M.estado() : null;
    return !!(e && e.souMembro && e.escreve && !e.souMestre);
  }

  let cartao = null, tipoCartao = '', idsCartao = [], sumir = 0;
  function tirarCartao() {
    clearTimeout(sumir);
    if (cartao && cartao.parentNode) cartao.parentNode.removeChild(cartao);
    cartao = null; tipoCartao = ''; idsCartao = [];
  }
  function porCartao(tipo, ids, html, ms) {
    tirarCartao();
    const D = window.GA_Disparos, onde = D && D.pilha ? D.pilha() : document.body;
    cartao = document.createElement('div');
    cartao.className = 'mo-cartao' + (D && D.pilha ? '' : ' mo-cartao--solto');
    cartao.setAttribute('role', 'group');
    cartao.setAttribute('aria-label', 'Modo combate');
    cartao.innerHTML = html;
    cartao.addEventListener('click', aoClicar);
    onde.appendChild(cartao);
    tipoCartao = tipo; idsCartao = ids.slice();
    if (ms) sumir = setTimeout(tirarCartao, ms);
  }
  const nomes = l => lista(l.map(x => '<strong>' + esc(x.nome) + '</strong>'));
  function convidar(quais) {
    porCartao('convite', quais.map(x => x.id), `
      <p class="mo-tit">O combate começou</p>
      <p class="mo-txt">Entrar no modo combate com ${nomes(quais)}? O que você mexer em atributos, perícias e Defesa volta ao normal quando a luta acabar.</p>
      <label class="mo-opc"><input type="checkbox" data-mo-sozinho> Entrar sozinho da próxima vez</label>
      <div class="mo-acoes"><button type="button" class="ga-btn-principal" data-mo="entrar">Entrar no modo combate</button>
        <button type="button" class="ga-btn-sec" data-mo="depois">Agora não</button></div>`);
    const A = window.GA_AvisoVez;
    if (A && A.chegou) { try { A.chegou('O combate começou', 'Entrar no modo combate?'); } catch (e) {} }
  }
  function entrou(quais, sozinho) {
    porCartao('entrou', quais.map(x => x.id), `
      <p class="mo-txt">${nomes(quais)} ${quais.length > 1 ? 'estão' : 'está'} no modo combate.</p>
      <div class="mo-acoes"><button type="button" class="gd-link" data-mo="abrir">abrir a ficha</button>${
        sozinho ? '<button type="button" class="gd-link" data-mo="perguntar">voltar a perguntar antes</button>' : ''}</div>`, 7000);
  }
  function lembrarDeSair(quais) {
    porCartao('fim', quais.map(x => x.id), `
      <p class="mo-tit">O combate acabou</p>
      <p class="mo-txt">${nomes(quais)} ${quais.length > 1 ? 'continuam' : 'continua'} no modo combate.</p>
      <div class="mo-acoes">${quais.map(x => `<button type="button" class="ga-btn-principal" data-mo="sair" data-id="${esc(x.id)}">${
        quais.length > 1 ? 'Sair com ' + esc(x.nome) : 'Sair e ver o que foi usado'}</button>`).join('')}
        <button type="button" class="ga-btn-sec" data-mo="ficar">Continuar nele</button></div>`);
  }
  function entrarCom(ids, sozinho) {
    const F = window.GA_Ficha;
    const foram = ids.filter(id => F && F.entrarEmCombate && F.entrarEmCombate(id)).map(id => ({ id: id, nome: F.modoCombate(id).nome }));
    if (foram.length) entrou(foram, sozinho); else tirarCartao();
  }
  function aoClicar(ev) {
    const b = ev.target.closest && ev.target.closest('[data-mo]');
    if (!b) return;
    const k = b.dataset.mo, ids = idsCartao.slice(), F = window.GA_Ficha;
    if (k === 'entrar') {
      const c = cartao && cartao.querySelector('[data-mo-sozinho]');
      if (c && c.checked) { pref.sozinho = true; guardar(); }
      return entrarCom(ids, false);
    }
    if (k === 'perguntar') { pref.sozinho = false; guardar(); }
    tirarCartao();
    if (k === 'abrir' && F && F.abrirNaTela) F.abrirNaTela(ids[0]);
    if (k === 'sair' && F && F.sairDoCombate) F.sairDoCombate(b.dataset.id || ids[0]);
  }

  //  A iniciativa, a mesa ou a ficha mudou: alguém para chamar? O combate acabou?
  let eramDaLista = [], mesaDaLista = '';
  function conferir() {
    const I = window.GA_Iniciativa, F = window.GA_Ficha, M = window.GA_Mesa;
    if (!I || !I.montagem || !F || !F.modoCombate) return;
    const montagem = I.montagem(), linhas = montagem ? I.combatentes() : [], mesa = M && M.mesaId ? String(M.mesaId() || '') : '';
    if (!montagem) {
      const eram = eramDaLista, daqui = mesaDaLista === mesa;
      eramDaLista = [];
      //  a lista sem carimbo (somada linha a linha) só se reconhece enquanto existe
      if (Object.keys(pref.vistos).some(id => pref.vistos[id] === 1)) { Object.keys(pref.vistos).forEach(id => { if (pref.vistos[id] === 1) delete pref.vistos[id]; }); guardar(); }
      if (tipoCartao === 'convite' || tipoCartao === 'entrou') tirarCartao();
      const ficaram = daqui ? eram.map(id => ({ id: id, f: F.modoCombate(id) })).filter(x => x.f && x.f.ativo) : [];
      if (ficaram.length && souJogador()) lembrarDeSair(ficaram.map(x => ({ id: x.id, nome: x.f.nome })));
      else if (tipoCartao === 'fim' && !idsCartao.some(id => (F.modoCombate(id) || {}).ativo)) tirarCartao();
      return;
    }
    mesaDaLista = mesa;
    eramDaLista = linhas.map(l => l.fichaId).filter(id => id && F.modoCombate(id));
    if (tipoCartao === 'fim') tirarCartao();
    const quais = quemChamar({ montagem: montagem, jogador: souJogador(), linhas: linhas, ficha: F.modoCombate, vistos: pref.vistos });
    if (tipoCartao === 'convite' && idsCartao.every(id => { const f = F.modoCombate(id); return !f || f.ativo || !linhas.some(l => l.fichaId === id); })) tirarCartao();
    if (!quais.length) return;
    const ids = quais.map(x => x.id);
    marcarVistos(ids, montagem);
    if (pref.sozinho) return entrarCom(ids, true);
    //  um convite já na tela (o mestre acrescentou a segunda ficha): junta os dois
    const antes = tipoCartao === 'convite' ? idsCartao.filter(id => ids.indexOf(id) < 0 && F.modoCombate(id)).map(id => ({ id: id, nome: F.modoCombate(id).nome })) : [];
    convidar(antes.concat(quais));
  }

  // ═══ ② A JANELA DE SAÍDA ════════════════════════════════════════
  //  o: { nome, luta, itens, agora, volta: [textos], cena: texto, soVer,
  //       aoSair({ ficar, cena }) }
  const hora = t => { try { return new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  function htmlLista(tit, l) {
    return l.length ? `<h4 class="mo-sub">${tit}</h4><ul class="mo-lista">${l.map(x => `<li><span class="mo-nome">${esc(x.n)}</span>${
      x.det ? ' <span class="mo-det">' + esc(x.det) + '</span>' : ''}${x.vale ? ' <span class="mo-vale">ainda vale</span>' : ''}</li>`).join('')}</ul>` : '';
  }
  function htmlBalanco(l, itens, agora) {
    const b = balanco(l, itens, agora);
    return (b.vazio ? '<p class="mo-txt">Nada foi usado nem caiu em você desde que entrou.</p>' : '') +
      htmlLista('O que você usou', b.usou) + htmlLista('O que caiu em você', b.veio) +
      (b.gastos.length ? '<h4 class="mo-sub">Itens gastos</h4><p class="mo-txt">' + esc(lista(b.gastos)) + '</p>' : '') +
      '<h4 class="mo-sub">PV e PM</h4><ul class="mo-lista">' + b.numeros.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>';
  }
  function htmlSaida(o) {
    const l = o.luta, quando = l ? (l.ate ? 'das ' + hora(l.de) + ' às ' + hora(l.ate) : 'desde as ' + hora(l.de)) : '';
    return `<div class="ga-modal-cab" id="mo-cab"><span>${o.soVer ? 'O último combate' : 'Sair do modo combate'}</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <p class="ga-modal-dica">${esc([o.nome, quando].filter(Boolean).join(' · '))}</p>
      <div class="mo-corpo">
        <h3 class="mo-h">O que foi colocado desde que entrou no modo combate</h3>
        ${l ? htmlBalanco(l, o.itens, o.agora) : '<p class="mo-txt">Esta ficha entrou no modo combate antes de a lista existir. A próxima luta já aparece aqui.</p>'}
        ${o.soVer ? '' : `<h4 class="mo-sub">O que volta ao que era</h4>
        <p class="mo-txt">${o.volta.length ? esc(o.volta.join(' · ')) : 'Atributos, perícias, ofícios, Defesa e deslocamento não mudaram.'}</p>
        ${o.volta.length ? '<label class="ga-check"><input type="checkbox" data-mo-ficar> <span>Ficar com os valores de agora, sem voltar</span></label>' : ''}
        ${o.cena ? '<label class="ga-check"><input type="checkbox" data-mo-cena> <span>A cena também acabou: tirar ' + esc(o.cena) + '</span></label>' : ''}`}
      </div>
      <div class="ga-modal-acoes">${o.soVer ? '<button type="button" class="ga-btn-principal" data-ga-fechar>Fechar</button>'
        : `<button type="button" class="ga-btn-sec" data-ga-fechar>Continuar no combate</button>
        <button type="button" class="ga-btn-principal" data-mo-sair>Sair do modo combate</button>`}</div>`;
  }
  function abrirSaida(o) {
    const overlay = window.GA_abrirModal(htmlSaida(o));
    const modal = overlay && overlay.querySelector('.ga-modal');
    if (modal) modal.setAttribute('aria-labelledby', 'mo-cab');
    const b = overlay && overlay.querySelector('[data-mo-sair]');
    if (b) b.addEventListener('click', () => {
      const liga = s => !!(overlay.querySelector(s) || {}).checked, op = { ficar: liga('[data-mo-ficar]'), cena: liga('[data-mo-cena]') };
      overlay._fechar();
      o.aoSair(op);
    });
    return overlay;
  }

  window.GA_ModoCombate = {
    nova: nova, limpar: limpar, anotar: anotar, desanotar: desanotar, olhar: olhar,
    abrirSaida: abrirSaida,
    //  a caixa «entrar sozinho» do cartão ⚔ da ficha
    cabeConvite: souJogador,
    sozinho: () => !!pref.sozinho,
    definirSozinho: v => { pref.sozinho = !!v; guardar(); },
    _puro: { nomeDoUso: nomeDoUso, balanco: balanco, quemChamar: quemChamar, mesmoCombate: mesmoCombate, htmlSaida: htmlSaida },
    _conferir: conferir,
  };

  function ligar() {
    if (ligar.foi) return;
    ligar.foi = true;
    [window.GA_Iniciativa, window.GA_Ficha, window.GA_Mesa].forEach(m => { if (m && m.aoMudar) m.aoMudar(conferir); });
  }
  if (document.readyState === 'complete') ligar();
  else window.addEventListener('DOMContentLoaded', ligar);
})();
