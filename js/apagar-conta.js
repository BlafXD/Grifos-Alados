// ═══════════════════════════════════════════════════════════════════
//  APAGAR-CONTA.JS — 🗑 "Apagar meus dados da nuvem" (09/12/2026, ideia 25;
//  LGPD art. 18). O botão mora no cartão 🔑 Sua conta (js/mesa.js).
//
//  O que sai:
//    • o nó inteiro da conta, `usuarios/<uid>`: a gaveta, as fichas da
//      conta, as cartas guardadas e as listas de mesas e de campanhas;
//    • em cada mesa da lista, o que é só da pessoa: as fichas publicadas
//      (`mesas/<s>/fichas/<uid>`), o nome delas no elenco e um pedido de
//      entrada que ainda espere resposta.
//  As regras do banco já deixavam a própria conta apagar tudo isso.
//
//  O que NÃO sai (o modal diz): ser membro da mesa (quem tira é o mestre),
//  as rolagens do log, a gazeta, as campanhas de que a pessoa é mestre e
//  tudo o que está NO APARELHO.
//
//  A ordem importa:
//    1. a gaveta é DESLIGADA antes de tudo. Ao ver a nuvem vazia, ela
//       subiria de novo, no mesmo instante, o que este aparelho tem;
//    2. as mesas, porque a lista delas mora na conta;
//    3. a conta;
//    4. sai da conta, para nada mais subir sozinho.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  const esc = s => (window.GA_esc ? window.GA_esc(s) : String(s == null ? '' : s));
  const CONFIRMA = 'APAGAR';

  // ═══ A CONTA (pura: tests/apagar-conta.test.cjs) ═══════════════════
  //  o que, numa mesa, é só desta conta
  function caminhosDaMesa(sala, uid) {
    return [
      { caminho: 'mesas/' + sala + '/fichas/' + uid, rotulo: 'fichas' },
      { caminho: 'mesas/' + sala + '/elenco/' + uid, rotulo: 'elenco' },
      { caminho: 'mesas/' + sala + '/pedidos/' + uid, rotulo: 'pedido de entrada' },
    ];
  }
  //  as mesas a varrer: as da lista da conta, as campanhas do índice e a aberta agora
  function salasDe(mesas, campanhas, aberta) {
    const ids = new Set(Object.keys(mesas || {}).concat(Object.keys(campanhas || {})));
    if (aberta) ids.add(aberta);
    return [...ids].filter(id => /^[^.#$[\]/]+$/.test(id)).sort();
  }
  const negado = e => /permission|denied/i.test(String((e && (e.code || e.message)) || ''));

  //  Apaga e devolve o relatório. `b` é o firebase.database() (um dublê nos
  //  testes). Caminho a caminho, em série: um update() com tudo seria
  //  recusado INTEIRO se um pedaço só fosse negado (o mesmo motivo do
  //  Encerrar campanha, em js/mesa.js).
  async function apagarTudo(b, uid, aberta) {
    const r = { mesas: [], semAcesso: [], falhas: [], conta: false };
    const ler = c => b.ref(c).once('value').then(s => s.val());
    const [mesas, campanhas] = await Promise.all([
      ler('usuarios/' + uid + '/mesas').catch(() => null),
      ler('usuarios/' + uid + '/campanhas').catch(() => null),
    ]);
    for (const sala of salasDe(mesas, campanhas, aberta)) {
      const saiu = [];
      for (const p of caminhosDaMesa(sala, uid)) {
        let tem;
        //  só olha se existe (um filho basta): a ficha inteira não precisa descer
        try { tem = (await b.ref(p.caminho).limitToFirst(1).once('value')).exists(); }
        catch (e) {
          if (negado(e)) { if (!r.semAcesso.includes(sala)) r.semAcesso.push(sala); }
          else r.falhas.push(sala + ' (' + p.rotulo + ')');
          continue;
        }
        if (!tem) continue;
        try { await b.ref(p.caminho).remove(); saiu.push(p.rotulo); }
        catch (e) { r.falhas.push(sala + ' (' + p.rotulo + (negado(e) ? ': só o mestre' : '') + ')'); }
      }
      if (saiu.length) r.mesas.push({ sala: sala, nome: String((mesas && mesas[sala]) || (campanhas && campanhas[sala]) || sala), saiu: saiu });
    }
    await b.ref('usuarios/' + uid).remove();     // se falhar, quem chamou mostra o erro
    r.conta = true;
    return r;
  }

  // ═══ O MODAL ═══════════════════════════════════════════════════════
  function abrir() {
    const M = window.GA_Mesa, e = M && M.estado && M.estado();
    const u = e && e.usuario, b = M && M.db && M.db();
    if (!u || !b || !window.GA_abrirModal) return;
    const lista = (M.minhasMesas && M.minhasMesas()) || {};
    const n = salasDe(lista, null, M.mesaId && M.mesaId()).length;
    const overlay = window.GA_abrirModal(
      '<div class="ga-modal-cab">' +
        '<span>🗑 Apagar meus dados da nuvem</span>' +
        '<button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button>' +
      '</div>' +
      '<p class="ga-modal-dica">Leia as duas listas. <strong>Nada acontece até você escrever ' + CONFIRMA +
        ' e clicar no botão</strong>, e depois disso não há volta.</p>' +
      '<div class="me-enc">' +
        '<div class="me-enc-col me-enc-col--sai">' +
          '<h3>Será apagado</h3>' +
          '<ul>' +
            '<li><strong>Tudo o que a sua conta guarda na nuvem</strong>: as fichas guardadas na conta, a gaveta ' +
              '(as preferências do ⚙, as anotações, os favoritos, o mapa, o bestiário, as bases e as viagens), as cartas ' +
              'guardadas e a lista das suas campanhas.</li>' +
            '<li><strong>Em cada campanha da sua lista</strong>' + (n ? ' (' + n + ')' : '') + ': as suas fichas ' +
              'publicadas na mesa, o nome delas no elenco e um pedido de entrada que ainda espere resposta.</li>' +
            '<li>No fim, você <strong>sai da conta</strong> neste aparelho.</li>' +
          '</ul>' +
        '</div>' +
        '<div class="me-enc-col me-enc-col--fica">' +
          '<h3>NÃO será apagado</h3>' +
          '<ul>' +
            '<li><strong>O que está neste aparelho</strong>: fichas, anotações e o resto continuam aqui. Se você ' +
              'entrar de novo com esta conta, eles voltam a subir. Para levar uma cópia, use a página ' +
              '<a href="backup.html">Backup</a>; para tirar daqui, apague os dados do site no navegador.</li>' +
            '<li><strong>Outros aparelhos</strong> com esta conta aberta mandam de novo o que têm: saia da conta ' +
              'neles antes.</li>' +
            '<li><strong>Ser membro das mesas</strong>: quem tira alguém da mesa é o mestre.</li>' +
            '<li><strong>As rolagens</strong> no log das mesas e <strong>as notícias</strong> da gazeta.</li>' +
            '<li><strong>As campanhas em que você é mestre</strong>: para apagar uma, use o 🗑 Encerrar da ' +
              'própria campanha.</li>' +
          '</ul>' +
        '</div>' +
      '</div>' +
      '<div class="me-form me-enc-confirma">' +
        '<label class="me-campo">Escreva <code>' + CONFIRMA + '</code>' +
          '<input type="text" id="acConfirma" autocomplete="off" placeholder="' + CONFIRMA + '"></label>' +
        '<button type="button" class="me-btn me-btn--perigo" id="acFazer" disabled>🗑 Apagar da nuvem</button>' +
      '</div>' +
      '<p class="me-enc-estado" id="acEstado" role="status"></p>' +
      '<div class="ga-modal-acoes"><button type="button" class="me-btn" data-ga-fechar>Fechar</button></div>');
    if (!overlay) return;
    const campo = overlay.querySelector('#acConfirma');
    const fazer = overlay.querySelector('#acFazer');
    const estado = overlay.querySelector('#acEstado');
    campo.addEventListener('input', () => { fazer.disabled = campo.value.trim().toUpperCase() !== CONFIRMA; });
    campo.focus();
    fazer.addEventListener('click', async () => {
      if (campo.value.trim().toUpperCase() !== CONFIRMA) return;
      fazer.disabled = true; campo.disabled = true;
      estado.textContent = 'apagando…';
      if (window.GA_Gaveta && window.GA_Gaveta.pausar) window.GA_Gaveta.pausar();
      let r;
      try {
        r = await apagarTudo(b, u.uid, M.mesaId && M.mesaId());
      } catch (err) {
        //  a conta não saiu: a gaveta volta a funcionar e dá para tentar de novo
        if (window.GA_Gaveta && window.GA_Gaveta.retomar) window.GA_Gaveta.retomar();
        estado.innerHTML = '<span class="me-enc-falhas">⚠ O banco recusou apagar a conta (' +
          esc((err && (err.code || err.message)) || 'erro') + '). Nada mais foi feito nela; tente de novo.</span>';
        fazer.disabled = false; campo.disabled = false;
        return;
      }
      try { if (window.GA_Cartas && window.GA_Cartas.esquecerConta) await window.GA_Cartas.esquecerConta(u.uid); } catch (e2) {}
      if (M.sair) M.sair();
      estado.innerHTML = '✓ Apagado da nuvem: a sua conta' +
        (r.mesas.length ? ' e o que era seu em ' + r.mesas.map(m => '«' + esc(m.nome) + '» (' + esc(m.saiu.join(', ')) + ')').join(', ') : '') +
        '. Você saiu da conta.' +
        (r.semAcesso.length ? '<br>Sem acesso (você não é membro): ' + esc(r.semAcesso.join(', ')) +
          '. Se ficou algo seu lá, peça ao mestre.' : '') +
        (r.falhas.length ? '<br><span class="me-enc-falhas">⚠ O banco recusou: ' + esc(r.falhas.join('; ')) +
          '. Peça ao mestre de cada uma.</span>' : '');
    });
  }

  window.GA_ApagarConta = { abrir: abrir, puro: { caminhosDaMesa: caminhosDaMesa, salasDe: salasDe, apagarTudo: apagarTudo } };
})();
