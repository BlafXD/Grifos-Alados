// ═══════════════════════════════════════════════════════════════════
//  DISPAROS.JS — 🎯 o controlador do mestre e o ✨ disparo para aliados
//  (25/11/2026, pedido dele). Carregado nas DUAS páginas.
//
//  O QUE ISTO FAZ. O mestre escolhe quem, qual teste (perícia ou atributo)
//  e a CD — secreta ou revelada — e na tela de cada jogador aparece um
//  pop-up com o dado e o bônus DA FICHA dele, um campo para somar ajuda
//  (uma magia, um aliado) e o 🎲. O resultado volta para o mestre, que
//  dispara, num clique, o dano (total ou metade, com o tipo) ou a condição
//  em quem falhou. O jogador também dispara para um aliado: cura ou bônus,
//  que o aliado ACEITA antes de entrar na ficha dele.
//
//  ONDE MORA. `mesas/<sala>/disparos/<uid>/<id>` — uma caixa por pessoa: o
//  jogador lê só a dele; o mestre e o auxiliar leem todas. A CD secreta NÃO
//  vai junto: mora em `mesas/<sala>/disparosCd/<id>`, que só o mestre lê
//  (no banco, quem lê um nó lê tudo o que está embaixo dele).
//
//  QUEM ESCREVE A FICHA. Sempre o dono, na página dele: o dano e a
//  condição que o mestre dispara chegam à caixa do jogador e a ficha
//  daquele aparelho aplica sozinha (GA_Ficha.aplicarDeFora); o que um
//  aliado manda espera o "Aceitar". Ninguém escreve a ficha de outro.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const VALIDADE_MS = 6 * 60 * 60 * 1000;   // pedido de mais de 6 h atrás não abre pop-up
  const TIPOS_DANO = ['ácido', 'corte', 'eletricidade', 'essência', 'fogo', 'frio', 'impacto',
                      'luz', 'perfuração', 'psíquico', 'trevas'];

  let mesa = null;
  let refMinha = null, cbMinha = null, ligadaMinha = '';
  let refTodas = null, cbTodas = null, refCds = null, cbCds = null, ligadaTodas = '';
  let caixa = {};      // id → disparo   (a MINHA caixa)
  let todas = {};      // uid → { id → disparo }   (só mestre/auxiliar)
  let cds = {};        // id → { cd }   (só mestre/auxiliar)
  const tratados = new Set();   // ids que esta página já mostrou/aplicou
  const ouvintes = [];

  function db() { return window.GA_Mesa ? window.GA_Mesa.db() : null; }
  function sala() { return (mesa && mesa.mesaId) || ''; }
  function meuUid() { return (mesa && mesa.usuario && mesa.usuario.uid) || ''; }
  function meuNome() { const u = mesa && mesa.usuario; return (u && (u.displayName || String(u.email || '').split('@')[0])) || 'alguém'; }
  function naMesa() { return !!(mesa && mesa.souMembro && sala() && db()); }
  function mando() { return naMesa() && !!mesa.transmite; }
  function escreve() { return naMesa() && !!mesa.escreve; }
  function base() { return 'mesas/' + sala() + '/disparos'; }
  function carimbo() {
    return (typeof firebase !== 'undefined' && firebase.database && firebase.database.ServerValue)
      ? firebase.database.ServerValue.TIMESTAMP : Date.now();
  }
  function novoId() { return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function avisar() { ouvintes.forEach(fn => { try { fn(); } catch (e) {} }); }
  function rolarD20() { return window.GA_Dados ? window.GA_Dados.rolar(20) : 1 + Math.floor(Math.random() * 20); }
  function d20Html(v) { return window.GA_Dados && window.GA_Dados.formatarD20 ? window.GA_Dados.formatarD20(v) : String(v); }
  function sinal(n) { return (n < 0 ? '−' : '+') + Math.abs(n); }

  // ── O CATÁLOGO DE TESTES (perícias e atributos da ficha) ───────────
  function catalogo() {
    const D = window.GA_FichaData || {};
    return {
      pericias: (D.PERICIAS || []).map(p => ({ tipo: 'pericia', chave: p.chave, rotulo: p.nome })),
      atributos: (D.ATRIBUTOS || []).map(a => ({ tipo: 'atributo', chave: a.chave, rotulo: a.nome })),
    };
  }
  function acharTeste(valor) {
    const c = catalogo();
    return c.pericias.concat(c.atributos).find(t => t.tipo + ':' + t.chave === valor) || null;
  }

  // ═══ ESCUTAS ══════════════════════════════════════════════════════
  function desligar() {
    if (refMinha && cbMinha) { try { refMinha.off('value', cbMinha); } catch (e) {} }
    if (refTodas && cbTodas) { try { refTodas.off('value', cbTodas); } catch (e) {} }
    if (refCds && cbCds) { try { refCds.off('value', cbCds); } catch (e) {} }
    refMinha = cbMinha = refTodas = cbTodas = refCds = cbCds = null;
    ligadaMinha = ligadaTodas = '';
    caixa = {}; todas = {}; cds = {};
  }
  function ligar() {
    const b = db();
    if (!naMesa() || !b || !meuUid()) { if (ligadaMinha || ligadaTodas) desligar(); return; }
    const assinatura = sala() + '|' + meuUid();
    if (ligadaMinha !== assinatura) {
      if (refMinha && cbMinha) { try { refMinha.off('value', cbMinha); } catch (e) {} }
      ligadaMinha = assinatura;
      const ref = refMinha = b.ref(base() + '/' + meuUid());
      cbMinha = ref.on('value', snap => {
        if (refMinha !== ref) return;
        caixa = snap.val() || {};
        tratarMinhaCaixa();
        avisar();
      }, err => console.warn('[disparos] minha caixa:', err && err.message));
    }
    const assinaturaM = mando() ? assinatura : '';
    if (ligadaTodas !== assinaturaM) {
      if (refTodas && cbTodas) { try { refTodas.off('value', cbTodas); } catch (e) {} }
      if (refCds && cbCds) { try { refCds.off('value', cbCds); } catch (e) {} }
      refTodas = cbTodas = refCds = cbCds = null; todas = {}; cds = {};
      ligadaTodas = assinaturaM;
      if (assinaturaM) {
        const r1 = refTodas = b.ref(base());
        cbTodas = r1.on('value', snap => { if (refTodas !== r1) return; todas = snap.val() || {}; aplicarClima(); avisar(); },
          err => console.warn('[disparos] caixas da mesa:', err && err.message));
        const r2 = refCds = b.ref('mesas/' + sala() + '/disparosCd');
        cbCds = r2.on('value', snap => { if (refCds !== r2) return; cds = snap.val() || {}; avisar(); },
          err => console.warn('[disparos] CDs:', err && err.message));
      }
    }
  }

  // ═══ O LADO DO JOGADOR: a caixa que chega ═════════════════════════
  const abertos = {};   // id → cartão na tela (para sumir se outra aba responder)
  function recente(d) { return !d.em || typeof d.em !== 'number' || (Date.now() - d.em) < VALIDADE_MS; }
  //  ⭐ (08/12/2026, ideia 6) o XP do mestre é um "aplicar" com `acao.xp`.
  //  Diferente do dano, NÃO vence: espera o jogador abrir o site, nem que seja
  //  dias depois — e o 🧹 limpar tudo do controlador não o apaga antes disso.
  const temXp = d => !!(d && d.tipo === 'aplicar' && d.acao && Number(d.acao.xp) > 0);
  const xpPendente = d => temXp(d) && !d.aplicado;
  function tratarMinhaCaixa() {
    aplicarClima();
    Object.keys(caixa).forEach(id => {
      const d = caixa[id];
      if (!d || typeof d !== 'object' || tratados.has(id)) return;
      if (d.tipo === 'rolagem' && !d.resposta && recente(d)) { tratados.add(id); popupRolagem(id, d); }
      else if (d.tipo === 'aplicar' && !d.aplicado && (recente(d) || temXp(d))) { tratados.add(id); aplicarDoMestre(id, d); }
      else if (d.tipo === 'efeito' && d.acao && (d.acao.reacao || d.acao.reacaoUsada || d.acao.reacaoVolta)) {
        if (d.resposta) return;
        if (d.acao.reacao) { tratados.add(id); if (avisoRecente(d)) comRegras(() => popupAvisoReacao(id, d)); }
        else if (d.acao.reacaoUsada) { tratados.add(id); if (recente(d)) receberReacao(id, d); }
        else voltaDaReacao(id, d);
      }
      else if (d.tipo === 'efeito' && !d.resposta && recente(d)) { tratados.add(id); popupEfeito(id, d); }
    });
    //  ⚡ o teste aberto mostra a reação que um aliado acabou de mandar
    Object.keys(abertos).forEach(id => { const c = abertos[id]; if (c && c._pintarAliados && caixa[id]) c._pintarAliados(caixa[id]); });
    //  🎯 O TESTE COM CONSEQUÊNCIA (o ⚡ resolver do 🦉 Owlbear, 02/12/2026): o
    //  pedido traz o que acontece se passar (`sePassar`) e se falhar
    //  (`seFalhar`). Rolou, a própria ficha aplica, como um "aplicar" do mestre:
    //  a condição entra, o dano chega como SUGESTÃO (o cartão de sempre, com a
    //  RD). A transação do `aplicado` deixa uma aba só fazer isso.
    Object.keys(caixa).forEach(id => {
      const d = caixa[id];
      if (!d || d.tipo !== 'rolagem' || !(d.seFalhar || d.sePassar) || d.aplicado || tratados.has('cons:' + id)) return;
      if (!d.resposta || typeof d.resposta.total !== 'number' || !recente(d)) return;
      const acao = acaoDoTeste(d);
      if (!(window.GA_Ficha && window.GA_Ficha.ehDaqui && window.GA_Ficha.ehDaqui(d.fichaId))) { avisarLonge(id, d, acao); return; }
      tratados.add('cons:' + id);
      if (!acao.dano && !acao.condicao && !acao.gastaPm) {
        reivindicar(id, 'aplicado', { em: Date.now(), msg: 'passou: nada acontece', danoPendente: false });
        return;
      }
      aplicarDoMestre(id, Object.assign({}, d, { acao: acao }));
    });
    //  dano sugerido que ficou sem decisão (F5, aba fechada): volta a aparecer
    Object.keys(caixa).forEach(id => {
      const d = caixa[id];
      if (!d || (d.tipo !== 'aplicar' && d.tipo !== 'rolagem') || !d.aplicado || !d.aplicado.danoPendente || d.danoDecidido || tratados.has('sug:' + id)) return;
      if (!(window.GA_Ficha && window.GA_Ficha.ehDaqui && window.GA_Ficha.ehDaqui(d.fichaId)) || !recente(d)) return;
      tratados.add('sug:' + id); tratados.add(id);
      mostrarAplicado(id, d, d.tipo === 'rolagem' ? acaoDoTeste(d) : (d.acao || {}), '');
    });
    //  Respondido em OUTRA aba (ou apagado pelo mestre): o cartão daqui some.
    Object.keys(abertos).forEach(id => {
      const c = abertos[id], d = caixa[id];
      if (id.indexOf('longe:') === 0) { const dl = caixa[id.slice(6)]; if (!dl || dl.aplicado) { fecharCartao(c); delete abertos[id]; } return; }
      if (c._respondiAqui) return;
      const idReal = id.indexOf('sug:') === 0 ? id.slice(4) : id, dr = caixa[idReal];
      if (id !== idReal) {
        if (!dr || (dr.danoDecidido && dr.danoDecidido.cancelado)) cancelado(id, c, 'O mestre retirou este dano: nada saiu da ficha.');
        else if (dr.danoDecidido) { fecharCartao(c); delete abertos[id]; }
        return;
      }
      if (!d && c.classList && c.classList.contains('gd-pop--rolagem')) cancelado(id, c, 'O mestre cancelou este pedido.');
      else if (!d || d.resposta || d.aplicado) { fecharCartao(c); delete abertos[id]; }
    });
    pintarEspera();
  }

  //  ✕ (17/12/2026) o mestre voltou atrás: o cartão diz isso e sai sozinho, em
  //  vez de sumir da mão de quem ia clicar
  function cancelado(id, c, txt) {
    delete abertos[id];
    c._respondiAqui = true;                          // o ✕ não pergunta "fechar sem rolar?"
    c.innerHTML = '<p class="gd-pop-quem" role="status">' + esc(txt) + '</p>';
    setTimeout(() => fecharCartao(c), 4000);
  }
  // ── 💥 O QUE FICOU SEM DECISÃO (12/12/2026, ideia 50) ──────────────
  //  Da mesa dele: "o pop-up do dano só apareceu uma vez". O ✕ fechava o cartão
  //  sem decidir, e o dano só voltava no F5. Agora o que falta (o dano a aplicar,
  //  o teste a rolar) fica num botão no alto da tela, que reabre o cartão.
  function esperandoAqui() {
    const F = window.GA_Ficha, aqui = d => !!(F && F.ehDaqui && F.ehDaqui(d.fichaId)), out = [];
    Object.keys(caixa).forEach(id => {
      const d = caixa[id];
      if (!d || typeof d !== 'object' || !recente(d)) return;
      if (d.tipo !== 'aplicar' && d.tipo !== 'rolagem') return;
      if (d.aplicado && d.aplicado.danoPendente && !d.danoDecidido) {
        if (!abertos['sug:' + id] && aqui(d)) out.push({ id: id, d: d, acao: acaoDe(d) });
      } else if (d.tipo === 'rolagem' && !d.resposta && tratados.has(id) && !abertos[id]) out.push({ id: id, d: d, acao: null });
    });
    return out;
  }
  const acaoDe = d => (d.tipo === 'rolagem' ? acaoDoTeste(d) : (d.acao || {}));
  function textoDaEspera(lista) {
    if (lista.length > 1) return '💥 ' + lista.length + ' pedidos do mestre esperando você';
    const x = lista[0], quem = String(x.d.fichaNome || 'sua ficha').slice(0, 30);
    return x.acao ? '💥 ' + x.acao.dano + ' de dano' + (x.acao.tipoDano ? ' de ' + x.acao.tipoDano : '') + ' esperando em ' + quem
      : '🎲 Teste de ' + ((x.d.alvo && x.d.alvo.rotulo) || 'resistência') + ' esperando ' + quem;
  }
  function reabrirEspera() {
    esperandoAqui().forEach(x => { if (x.acao) mostrarAplicado(x.id, x.d, x.acao, ''); else popupRolagem(x.id, x.d); });
    pintarEspera();
  }
  function pintarEspera() {
    const p = document.getElementById('gdPilha'), lista = p && p.querySelector('.gd-pop') ? [] : esperandoAqui();
    let el = document.getElementById('gdEspera');
    if (!lista.length) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('button');
      el.type = 'button'; el.id = 'gdEspera'; el.className = 'gd-espera';
      el.title = 'Abrir de novo';
      el.addEventListener('click', reabrirEspera);
      document.body.appendChild(el);
    }
    const t = textoDaEspera(lista);
    if (el.textContent !== t) el.textContent = t;
  }
  //  A ficha não está NESTE aparelho: quem aplica é o outro (o celular, a outra
  //  aba). Se em alguns segundos ninguém aplicou, o jogador fica sabendo — antes
  //  o dano sumia sem dizer nada.
  const ESPERA_LONGE = 5000;
  const longe = {};
  function oQueVem(acao) {
    return [acao.dano ? acao.dano + ' de dano' + (acao.tipoDano ? ' de ' + acao.tipoDano : '') : '', acao.condicao || '', acao.cura ? acao.cura + ' PV de cura' : ''].filter(Boolean).join(' e ');
  }
  function avisarLonge(id, d, acao) {
    const txt = oQueVem(acao || {});
    if (longe[id] || !txt) return;
    longe[id] = setTimeout(() => {
      const a = caixa[id], F = window.GA_Ficha;
      if (!a || a.aplicado || !recente(a)) return;
      if (F && F.ehDaqui && F.ehDaqui(a.fichaId)) { tratarMinhaCaixa(); return; }
      const pode = F && F.podeTrazer && F.podeTrazer(a.fichaId);
      const c = cartao(`
        <p class="gd-pop-de">💥 ${esc(a.deNome || 'O mestre')}${(acao && acao.porQue) ? ' — ' + esc(acao.porQue) : ''}</p>
        <h3 class="gd-pop-tit">${esc(a.fichaNome || 'Sua ficha')}</h3>
        <p class="gd-pop-quem">${esc(txt)}</p>
        <p class="gd-pop-motivo">Esta ficha não está neste aparelho, então nada entrou nela ainda.${pode ? '' : ' Abra o site no aparelho onde ela está, ou traga-a em 🗂 Minhas fichas.'}</p>
        <div class="gd-pop-acoes">${pode ? '<button type="button" class="gd-btn gd-btn--forte" data-gd-trazer data-gd-foco>⬇ Trazer a ficha e aplicar</button>' : ''}
          <button type="button" class="gd-btn" data-gd-ok>Entendi</button></div>`, 'gd-pop--aplicado', 'longe:' + id);
      c.querySelector('[data-gd-ok]').addEventListener('click', () => fecharCartao(c));
      const tz = c.querySelector('[data-gd-trazer]');
      if (tz) tz.addEventListener('click', () => { F.trazer(a.fichaId); fecharCartao(c); tratarMinhaCaixa(); });
    }, ESPERA_LONGE);
  }
  //  O que o teste respondido manda fazer: passou → `sePassar`, falhou → `seFalhar`
  //  20 natural sempre passa e 1 natural sempre falha, em qualquer teste
  //  (Tormenta20 p. 221) — `d20` é o dado que saiu, quando a resposta o traz
  function passa(total, d20, cd) { return d20 === 20 ? true : d20 === 1 ? false : total >= cd; }
  function passouNoTeste(d) { return !!(d.resposta && typeof d.resposta.total === 'number' && typeof d.cd === 'number' && passa(d.resposta.total, d.resposta.d20, d.cd)); }
  function acaoDoTeste(d) {
    const passou = passouNoTeste(d), c = (passou ? d.sePassar : d.seFalhar) || {};
    const n = v => Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
    const acao = { porQue: (String(d.porQue || (d.alvo && d.alvo.rotulo) || 'Teste').slice(0, 60) + (passou ? ' — passou' : ' — falhou')).slice(0, 80) };
    if (n(c.dano)) { acao.dano = n(c.dano); if (c.tipoDano) acao.tipoDano = String(c.tipoDano).slice(0, 30); }
    if (c.condicao) acao.condicao = String(c.condicao).slice(0, 40);
    //  (17/12/2026) e o PM que a habilidade tira (a Insanidade da Tormenta)
    if (n(c.pm)) acao.gastaPm = n(c.pm);
    //  quem passou já recebe a metade pronta: o cartão diz de quanto, e não oferece
    //  o ½ de novo (12/12: "precisa do sopro pela metade do dano")
    const todo = n((d.seFalhar || {}).dano);
    if (passou && acao.dano && todo > acao.dano && acao.dano === Math.floor(todo / 2)) acao.meiaDe = todo;
    return acao;
  }
  //  REIVINDICAR, não só escrever: com a página aberta em duas abas (ou no
  //  celular e no computador), as duas recebem o mesmo pedido. A transação
  //  deixa só a PRIMEIRA gravar — e só quem gravou rola/aplica. Sem isto, o
  //  dano do mestre entraria duas vezes na ficha.
  function reivindicar(id, campo, valor, aoErro) {
    const b = db(); if (!b) return Promise.resolve(false);
    return b.ref(base() + '/' + meuUid() + '/' + id + '/' + campo)
      .transaction(atual => (atual ? undefined : valor))
      .then(r => !!(r && r.committed))
      .catch(e => { console.warn('[disparos] reivindicar:', e && e.message); if (aoErro) aoErro(e); return false; });
  }
  function completar(id, campo, extra) {
    const b = db(); if (!b) return;
    b.ref(base() + '/' + meuUid() + '/' + id + '/' + campo).update(extra)
      .catch(e => console.warn('[disparos] completar:', e && e.message));
  }

  //  A pilha de pop-ups: no alto da tela, de tamanho que não passa batido,
  //  sem travar a página (o jogador pode olhar a ficha antes de rolar).
  function pilha() {
    let p = document.getElementById('gdPilha');
    if (!p) {
      p = document.createElement('div');
      p.id = 'gdPilha';
      p.className = 'gd-pilha';
      p.setAttribute('aria-live', 'polite');
      document.body.appendChild(p);
    }
    return p;
  }
  function cartao(html, classe, id) {
    //  <div>, não <section>: o site esconde toda <section> fora da aba aberta, e
    //  a trava da página dos jogadores (modo-jogador.js) barra clique dentro de
    //  <section> que não seja livre — o 🎲 do pop-up ficava mudo.
    const c = document.createElement('div');
    //  o teste JÁ respondido sai da frente: no celular o dano nascia embaixo dele
    pilha().querySelectorAll('.gd-pop--rolagem').forEach(v => {
      if (!v._respondiAqui || !v._respondidoEm) return;
      const falta = 2500 - (Date.now() - v._respondidoEm);
      if (falta <= 0) fecharCartao(v); else setTimeout(() => { if (v.isConnected) fecharCartao(v); }, falta);
    });
    if (id) abertos[id] = c;
    c.className = 'gd-pop' + (classe ? ' ' + classe : '');
    c.setAttribute('role', 'dialog');
    //  ✕ clássico no canto (27/11/2026, pedido dele). Fechar um pedido de
    //  teste SEM rolar pergunta antes: o mestre ficaria sem a resposta.
    c.innerHTML = '<button type="button" class="gd-pop-x" aria-label="Fechar" title="Fechar">✕</button>' +
      '<span class="gd-pop-num" aria-hidden="true"></span>' + html;
    c.querySelector('.gd-pop-x').addEventListener('click', () => {
      if (c.classList.contains('gd-pop--rolagem') && !c._respondiAqui &&
          !window.confirm('Fechar sem rolar? O mestre fica sem a sua resposta.')) return;
      fecharCartao(c);
    });
    pilha().appendChild(c);
    contarPilha(); pintarEspera();
    //  o foco fica no PRIMEIRO pedido: focar o segundo rolava a pilha e
    //  escondia o topo do primeiro
    const foco = c.querySelector('[data-gd-foco]');
    const primeiro = pilha().querySelector('.gd-pop') === c;
    if (foco && primeiro) setTimeout(() => { try { foco.focus({ preventScroll: true }); } catch (e) {} }, 30);
    return c;
  }
  //  Dois ou mais pedidos ao mesmo tempo: cada cartão diz "1 de 2", e a
  //  pilha ganha uma faixa no topo — o segundo não fica escondido.
  function contarPilha() {
    const p = document.getElementById('gdPilha'); if (!p) return;
    const cards = p.querySelectorAll('.gd-pop'), n = cards.length;
    cards.forEach((c, i) => { const s = c.querySelector('.gd-pop-num'); if (s) s.textContent = n > 1 ? (i + 1) + ' de ' + n : ''; });
    let cab = p.querySelector('.gd-pilha-cab');
    if (n > 1) {
      if (!cab) { cab = document.createElement('div'); cab.className = 'gd-pilha-cab'; p.insertBefore(cab, p.firstChild); }
      //  (17/12/2026) a cura e o bônus dos amigos caem na mesma pilha: não são pedidos do mestre
      const dos = [...cards].filter(c => c.classList.contains('gd-pop--efeito')).length;
      cab.textContent = dos === n ? '✨ ' + n + ' ajudas dos amigos — role para ver todas' : '📨 ' + n + (dos ? ' avisos' : ' pedidos do mestre') + ' — role para ver todos';
    } else if (cab) cab.remove();
  }
  function fecharCartao(c) {
    if (c && c.parentNode) c.parentNode.removeChild(c);
    contarPilha();
    Object.keys(abertos).forEach(k => { if (abertos[k] === c) delete abertos[k]; });
    pintarEspera();
  }
  //  🔆 (17/12/2026) o recado que não pergunta nada: o bônus do amigo que já entrou
  //  na ficha. Na mesma pilha, mas fora da conta dos pedidos, e some sozinho.
  function avisoBreve(a) {
    const c = document.createElement('div');
    c.className = 'gd-breve' + (a.ruim ? ' gd-breve--ruim' : '');
    c.innerHTML = '<p class="gd-breve-txt"><strong>' + esc(a.nome || 'Efeito') + '</strong> em ' + esc(a.em || 'você') + (a.de ? ' <small>por ' + esc(a.de) + '</small>' : '') + '<br>' + esc(a.texto || '') + '</p>' +
      '<button type="button" class="gd-breve-x" aria-label="Fechar o aviso">✕</button>';
    const tira = () => { if (c.parentNode) c.parentNode.removeChild(c); };
    c.querySelector('button').addEventListener('click', tira);
    pilha().appendChild(c);
    setTimeout(tira, 9000);
    return c;
  }
  //  📳 o aviso para quem está em outra aba (o mesmo do "é a sua vez")
  function chamar(titulo, corpo) { const A = window.GA_AvisoVez; if (A && A.chegou) { try { A.chegou(titulo, corpo); } catch (e) {} } }

  //  ⚡ (15/12/2026, ideia 36) AS REAÇÕES ANTES DE ROLAR: a magia ou o poder de
  //  reação da ficha que soma neste teste de resistência (Proteção Divina,
  //  Escapatória de Hyninn…; a lista em GA_REACOES). Um clique gasta o PM na
  //  ficha e põe o bônus no «＋ bônus de fora»; o log da mesa diz qual foi.
  //  Na demonstração não aparece (nada se gasta de mentira).
  //  as magias moram no pacote `regras`, que chega no primeiro respiro da
  //  página: o pedido que chega antes espera por ele (sem isso, a reação que
  //  vem de uma magia não aparecia)
  function comRegras(fn) {
    const P = window.GA_Pacotes;
    if (!P || !P.pronto || !P.carregar || P.pronto('regras')) return fn();
    P.carregar('regras').then(fn, fn);
  }
  function reacoesDoPedido(id, d) {
    const F = window.GA_Ficha;
    return id === 'demo' || !F || !F.reacoesDoTeste || !d.fichaId ? [] : F.reacoesDoTeste(d.fichaId, d.alvo || {});
  }
  function htmlReacoes(id, d) {
    const l = reacoesDoPedido(id, d);
    return l.length ? `<div class="gd-pop-reacoes" role="group" aria-label="Reações antes de rolar">
        <p class="gd-pop-reac-tit">⚡ Reação antes de rolar</p>
        ${l.map(x => `<button type="button" class="gd-btn gd-pop-reac" data-gd-reac="${esc(x.k)}"${x.falta ? ' disabled' : ''} title="${esc(x.falta ? 'faltam PM' : x.nota || '')}">${esc(x.nome)} <small>${esc(sinal(x.v))} · ${esc(String(x.pm))} PM</small></button>`).join('')}
        <p class="gd-pop-reac-msg" data-gd-reac-msg role="status"></p>
      </div>` : '';
  }
  function ligarReacoes(c, id, d) {
    c._reacoes = [];
    c.querySelectorAll('[data-gd-reac]').forEach(b => b.addEventListener('click', () => {
      const F = window.GA_Ficha, msg = c.querySelector('[data-gd-reac-msg]'), ex = c.querySelector('[data-gd-extra]');
      if (!F || !F.usarReacao || b.disabled) return;
      const r = F.usarReacao(d.fichaId, b.dataset.gdReac, d.alvo || {});
      if (r.erro) { if (msg) msg.textContent = '⚠ ' + r.erro; return; }
      ex.value = String((parseInt(ex.value, 10) || 0) + r.v);
      b.disabled = true; b.setAttribute('aria-pressed', 'true');
      b.textContent = '✓ ' + r.nome + ' ' + sinal(r.v);
      c._reacoes.push(r.nome + ' ' + sinal(r.v));
      if (msg) msg.textContent = r.nome + ': ' + sinal(r.v) + ' no teste' + (r.pm ? ', −' + r.pm + ' PM' : '') + '.';
    }));
  }
  // ═══ ⚡ A REAÇÃO DO ALIADO (15/12/2026, ideia 36) ═════════════════════
  //  O mestre pede um teste de resistência (o 🎯 daqui ou a área do 🦉
  //  Owlbear): cada OUTRA ficha da campanha recebe um aviso (`acao.reacao`:
  //  quem vai rolar o quê). O aparelho que tem a ficha E uma reação que alcança
  //  o aliado (GA_REACOES com em: 'aliado') mostra o cartão; os outros ficam
  //  quietos. Usar manda o bônus ao aliado (`acao.reacaoUsada`); a ficha dele,
  //  se ainda não rolou, guarda o bônus no próprio pedido (`reacoes`), e o
  //  cartão do teste soma sozinho. A resposta (`acao.reacaoVolta`) volta a
  //  quem lançou, e só então o PM sai: chegou depois de rolar, não vale, e
  //  nada se gasta. De jogador para jogador tudo vai como 'efeito' (o único
  //  tipo que a regra do banco deixa um jogador pôr na caixa de outro):
  //  nenhuma regra nova.
  const RESIST = { fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' };
  const AVISO_MS = 10 * 60 * 1000;     // o aviso vale 10 min: depois disso o teste já foi
  const avisoRecente = d => typeof d.em !== 'number' || (Date.now() - d.em) < AVISO_MS;
  const avisosPorLote = {}, esperas = {};
  function avisarTeste(x) {
    if (!x || x.tipo === 'atributo' || !RESIST[x.chave] || !naMesa()) return;
    //  o Owlbear manda um pedido por vez: junta os do mesmo lote num aviso só
    const k = String(x.lote || 'x'), l = avisosPorLote[k] || (avisosPorLote[k] = { itens: [], t: 0 });
    l.itens.push(x);
    clearTimeout(l.t);
    l.t = setTimeout(() => { delete avisosPorLote[k]; mandarAvisos(l.itens); }, 400);
  }
  function mandarAvisos(itens) {
    const b = db(), x0 = itens && itens[0];
    if (!b || !x0) return null;
    const patch = {};
    alvosDaMesa().forEach(f => {
      const outros = itens.filter(i => i.fichaId !== f.id).slice(0, 12);
      if (!outros.length) return;
      patch['disparos/' + f.dono + '/' + novoId()] = {
        tipo: 'efeito', de: meuUid(), deNome: meuNome(), em: carimbo(),
        fichaId: f.id, fichaNome: String(f.nome || '').slice(0, 80),
        acao: { reacao: { t: x0.chave, cd: typeof x0.cd === 'number' ? x0.cd : null,
          alvos: outros.map(i => ({ u: i.uid, f: i.fichaId, n: String(i.fichaNome || '').slice(0, 80), p: i.id })) } },
      };
    });
    if (!Object.keys(patch).length) return null;
    b.ref('mesas/' + sala()).update(patch).catch(e => console.warn('[disparos] aviso de reação:', e && e.message));
    return patch;
  }
  //  quem lançou guarda o que mandou (para saber, na volta, o que gastar e de
  //  quem a volta pode vir): no aparelho, para servir a todas as abas
  const PEND = 'grifosAlados.reacoesPendentes';
  let pendMem = {};
  function lerPendentes() {
    let o = pendMem;
    try { const t = window.localStorage && window.localStorage.getItem(PEND); if (t) o = JSON.parse(t) || {}; } catch (e) {}
    Object.keys(o).forEach(k => { if (!o[k] || Date.now() - (o[k].em || 0) > VALIDADE_MS) delete o[k]; });
    return o;
  }
  function gravarPendentes(o) {
    pendMem = o;
    try { if (window.localStorage) window.localStorage.setItem(PEND, JSON.stringify(o)); } catch (e) {}
  }
  function reacoesDosAliados(d) {
    const r = (d && d.reacoes) || {};
    return Object.keys(r).map(k => r[k]).filter(x => x && Number(x.v) > 0)
      .map(x => ({ nome: String(x.nome || 'reação'), por: String(x.por || ''), v: Math.min(20, Math.round(Number(x.v))) }));
  }
  function popupAvisoReacao(id, d) {
    const F = window.GA_Ficha, r = (d.acao && d.acao.reacao) || {};
    const alvos = Object.keys(r.alvos || {}).map(k => r.alvos[k]).filter(a => a && a.u && a.f && a.p);
    const l = (alvos.length && RESIST[r.t] && F && F.reacoesDoTeste && F.ehDaqui && F.ehDaqui(d.fichaId))
      ? F.reacoesDoTeste(d.fichaId, { tipo: 'pericia', chave: r.t }, true) : [];
    if (!l.length) return null;          // sem reação que sirva ao aliado: nada aparece
    const c = cartao(`
      <p class="gd-pop-de">⚡ Reação de ${esc(d.fichaNome || 'seu personagem')}</p>
      <h3 class="gd-pop-tit">Teste de ${esc(RESIST[r.t])}${typeof r.cd === 'number' ? ` <span class="gd-pop-cd">CD ${esc(String(r.cd))}</span>` : ''}</h3>
      <p class="gd-pop-motivo">Vale se chegar antes de o aliado rolar; depois, não vale e nada se gasta.</p>
      <div class="gd-pop-reacoes">
        ${alvos.map((a, i) => `<div class="gd-pop-reac-linha" role="group" aria-label="${esc('Reação em ' + (a.n || 'aliado'))}">
          <span class="gd-pop-reac-quem">${esc(a.n || 'aliado')}</span>
          ${l.map(x => `<button type="button" class="gd-btn gd-pop-reac" data-gd-reac-em="${i}" data-gd-reac="${esc(x.k)}"${x.falta ? ' disabled' : ''}
            title="${esc(x.falta ? 'faltam PM' : x.nota || '')}" aria-label="${esc(x.nome + ' em ' + (a.n || 'aliado') + ': ' + sinal(x.v) + ', ' + x.pm + ' PM')}">${esc(x.nome)} <small>${esc(sinal(x.v))} · ${esc(String(x.pm))} PM</small></button>`).join('')}
        </div>`).join('')}
        <p class="gd-pop-reac-msg" data-gd-reac-msg role="status"></p>
      </div>
      <div class="gd-pop-acoes"><button type="button" class="gd-btn" data-gd-nao data-gd-foco>Não usar</button></div>`, 'gd-pop--reacao', id);
    chamar('⚡ Reação', 'Teste de ' + RESIST[r.t] + ' de ' + alvos.map(a => a.n).join(', '));
    c.addEventListener('click', e => {
      const bt = e.target.closest('[data-gd-reac-em]');
      if (bt && !bt.disabled) usarNoAliado(c, id, d, l.find(x => x.k === bt.dataset.gdReac), alvos[+bt.dataset.gdReacEm], r.t);
      else if (e.target.closest('[data-gd-nao]')) { c._respondiAqui = true; reivindicar(id, 'resposta', { usou: '', em: Date.now() }); fecharCartao(c); }
    });
    return c;
  }
  //  um uso por aviso: o cartão vira a espera da volta
  function usarNoAliado(c, id, d, x, a, t) {
    const b = db(), msg = c.querySelector('[data-gd-reac-msg]');
    if (!b || !x || !a) return Promise.resolve(false);
    const botoes = Array.from(c.querySelectorAll('[data-gd-reac-em], [data-gd-nao]'));
    botoes.forEach(e => { e.disabled = true; });
    c._respondiAqui = true;
    const ref = novoId(), pend = lerPendentes();
    pend[ref] = { u: a.u, f: d.fichaId, k: x.k, t: t, nome: x.nome, quem: a.n || 'o aliado', v: x.v, em: Date.now() };
    gravarPendentes(pend);
    esperas[ref] = c;
    reivindicar(id, 'resposta', { usou: String(x.nome).slice(0, 60), em: Date.now() });
    if (msg) msg.textContent = '⏳ ' + x.nome + ' a caminho de ' + (a.n || 'o aliado') + '…';
    return b.ref(base() + '/' + a.u + '/' + ref).set({ tipo: 'efeito', de: meuUid(), deNome: meuNome(), em: carimbo(),
      fichaId: a.f, fichaNome: String(a.n || '').slice(0, 80),
      acao: { reacaoUsada: { p: a.p, nome: String(x.nome).slice(0, 60), v: x.v, por: String(d.fichaNome || '').slice(0, 80) } } })
      .then(() => true, err => {
        const o = lerPendentes(); delete o[ref]; gravarPendentes(o); delete esperas[ref];
        if (msg) msg.textContent = '⚠ Não deu para mandar (' + ((err && err.message) || 'sem conexão') + '). Nada foi gasto.';
        botoes.forEach(e => { e.disabled = false; });
        return false;
      });
  }
  //  quem vai rolar: ainda não rolou → o bônus entra no pedido; já rolou → não vale
  function receberReacao(id, d) {
    const u = (d.acao && d.acao.reacaoUsada) || {}, p = String(u.p || ''), b = db();
    const v = Math.max(0, Math.min(20, Math.round(Number(u.v) || 0)));
    if (!b) return Promise.resolve(false);
    return reivindicar(id, 'resposta', { em: Date.now() }).then(ok => {
      if (!ok) return false;
      const t = caixa[p];
      const vale = !!(v && t && t.tipo === 'rolagem' && !t.resposta && RESIST[(t.alvo || {}).chave]);
      const feito = vale ? b.ref(base() + '/' + meuUid() + '/' + p + '/reacoes/' + id)
        .set({ nome: String(u.nome || 'reação').slice(0, 60), v: v, por: String(u.por || d.deNome || '').slice(0, 80) }).then(() => true, () => false)
        : Promise.resolve(false);
      return feito.then(entrou => {
        completar(id, 'resposta', { vale: entrou });
        if (d.de) b.ref(base() + '/' + d.de + '/' + novoId()).set({ tipo: 'efeito', de: meuUid(), deNome: meuNome(), em: carimbo(),
          acao: { reacaoVolta: { ref: id, ok: entrou } } }).catch(e => console.warn('[disparos] volta da reação:', e && e.message));
        return entrou;
      });
    });
  }
  //  quem lançou: a volta só vale vinda de quem recebeu, e o PM sai uma vez
  //  (a aba que pega a volta). Volta sem o pedido guardado (outro aparelho)
  //  fica para o aparelho que o guardou.
  function voltaDaReacao(id, d) {
    const v = (d.acao && d.acao.reacaoVolta) || {}, ref = String(v.ref || ''), pend = lerPendentes()[ref];
    tratados.add(id);
    if (!pend || pend.u !== d.de) return Promise.resolve(false);
    return reivindicar(id, 'resposta', { em: Date.now() }).then(ok => {
      let txt = v.ok ? '✓ ' + pend.nome + ' em ' + pend.quem + ': ' + sinal(pend.v) + ' no teste.'
        : pend.quem + ' já tinha rolado: ' + pend.nome + ' não valeu, e nada foi gasto.';
      if (ok) {
        const o = lerPendentes(); delete o[ref]; gravarPendentes(o);
        const F = window.GA_Ficha;
        if (v.ok && F && F.usarReacao) {
          const r = F.usarReacao(pend.f, pend.k, { tipo: 'pericia', chave: pend.t }, true);
          txt = r.erro ? '⚠ ' + pend.nome + ' chegou a ' + pend.quem + ', mas: ' + r.erro + ' (desconte à mão)'
            : '✓ ' + r.nome + ' em ' + pend.quem + ': ' + sinal(r.v) + ' no teste' + (r.pm ? ', −' + r.pm + ' PM' : '') + '.';
        }
      }
      const c = esperas[ref];
      if (c && c.isConnected !== false) {
        const msg = c.querySelector('[data-gd-reac-msg]'); if (msg) msg.textContent = txt;
        const ac = c.querySelector('.gd-pop-acoes');
        if (ac) { ac.innerHTML = '<button type="button" class="gd-btn" data-gd-ok>Fechar</button>'; ac.querySelector('[data-gd-ok]').addEventListener('click', () => fecharCartao(c)); }
      } else if (ok) {
        const c2 = cartao(`<p class="gd-pop-de">⚡ Reação</p><p class="gd-pop-res" role="status">${esc(txt)}</p>
          <div class="gd-pop-acoes"><button type="button" class="gd-btn" data-gd-ok data-gd-foco>Fechar</button></div>`, 'gd-pop--reacao', 'volta:' + id);
        c2._respondiAqui = true;
        c2.querySelector('[data-gd-ok]').addEventListener('click', () => fecharCartao(c2));
      }
      delete esperas[ref];
      return txt;
    });
  }
  function popupRolagem(id, d) {
    const alvo = d.alvo || {};
    const info = (window.GA_Ficha && window.GA_Ficha.bonusTeste) ? window.GA_Ficha.bonusTeste(d.fichaId, alvo) : null;
    const bonus = info ? info.bonus : 0;
    const cdTxt = (typeof d.cd === 'number') ? 'CD ' + d.cd : 'CD secreta';
    const c = cartao(`
      <p class="gd-pop-de">🎲 ${esc(d.deNome || 'O mestre')} pede um teste</p>
      <h3 class="gd-pop-tit">${esc(alvo.rotulo || 'Teste')} <span class="gd-pop-cd">${esc(cdTxt)}</span></h3>
      ${d.motivo ? `<p class="gd-pop-motivo">${esc(d.motivo)}</p>` : ''}
      <p class="gd-pop-quem">${esc(d.fichaNome || (info && info.ficha) || 'Seu personagem')}</p>
      <p class="gd-pop-conta">1d20 ${esc(sinal(bonus))}${info ? ' <small>(o bônus da sua ficha)</small>'
        : ' <small>(a ficha não está neste aparelho — some à mão no campo abaixo)</small>'}</p>
      <label class="gd-pop-extra">＋ bônus de fora <small>(magia, ajuda de aliado…)</small>
        <input type="number" step="1" value="0" inputmode="numeric" data-gd-extra></label>
      <div data-gd-reac-lugar></div>
      <p class="gd-pop-aliados" data-gd-aliados role="status" hidden></p>
      <div class="gd-pop-acoes">
        <button type="button" class="gd-btn gd-btn--forte" data-gd-rolar data-gd-foco>🎲 Rolar</button>
      </div>
      <div class="gd-pop-dado" data-gd-dado hidden></div>
      <p class="gd-pop-res" data-gd-res hidden></p>`, 'gd-pop--rolagem', id);
    c._pintarAliados = dd => {
      const l = reacoesDosAliados(dd), p = c.querySelector('[data-gd-aliados]');
      if (!p) return;
      p.hidden = !l.length;
      p.textContent = l.length ? '⚡ ' + l.map(x => x.nome + (x.por ? ' (de ' + x.por + ')' : '') + ' ' + sinal(x.v)).join(' · ') + ' — já somado ao teste' : '';
    };
    c._pintarAliados(caixa[id] || d);
    if (id !== 'demo') chamar('🎲 O mestre pede um teste', (alvo.rotulo || 'Teste') + (d.fichaNome ? ' — ' + d.fichaNome : ''));
    comRegras(() => {
      const lugar = c.querySelector('[data-gd-reac-lugar]');
      if (!lugar || c._respondiAqui) return;
      lugar.innerHTML = htmlReacoes(id, d);
      ligarReacoes(c, id, d);
    });
    c.querySelector('[data-gd-rolar]').addEventListener('click', async function () {
      const extra = parseInt(c.querySelector('[data-gd-extra]').value, 10) || 0;
      //  rolou: a reação era antes (quem não usou, não usa mais)
      c.querySelectorAll('[data-gd-reac]').forEach(b => { b.disabled = true; });
      const d20 = rolarD20();
      //  ⚡ o que os aliados mandaram de reação (já guardado no pedido)
      const daqui = reacoesDosAliados(caixa[id] || d), aliados = daqui.reduce((s, x) => s + x.v, 0);
      const total = d20 + bonus + extra + aliados;
      const res = c.querySelector('[data-gd-res]');
      //  🎲 o dado rola na tela antes do resultado (26/11/2026). O número já
      //  saiu acima — a animação só mostra; trava o botão para não rolar duas vezes.
      this.disabled = true;
      c.querySelector('[data-gd-extra]').disabled = true;
      const palco = c.querySelector('[data-gd-dado]');
      if (palco && window.GA_DadoAnimado) {
        palco.hidden = false;
        try { await window.GA_DadoAnimado.rolar(palco, d20, 20); } catch (e) {}
      }
      let veredito = '';
      if (typeof d.cd === 'number') veredito = passa(total, d20, d.cd) ? ' — ✔ passou!' + (d20 === 20 && total < d.cd ? ' (20 natural)' : '') : ' — ✖ não passou' + (d20 === 1 && total >= d.cd ? ' (1 natural)' : '');
      //  🎯 com consequência (área do 🦉 mapa): diz já o que vem
      if (typeof d.cd === 'number' && (d.seFalhar || d.sePassar)) {
        const cc = (passa(total, d20, d.cd) ? d.sePassar : d.seFalhar) || {};
        const partes = [cc.dano ? cc.dano + ' de dano' + (cc.tipoDano ? ' de ' + cc.tipoDano : '') + ' (sugestão)' : '', cc.condicao ? cc.condicao : '', cc.pm ? '−' + cc.pm + ' PM' : ''].filter(Boolean);
        veredito += partes.length ? ' → ' + partes.join(' e ') : ' → nada acontece';
      }
      res.hidden = false;
      res.innerHTML = 'Resultado: <strong>' + total + '</strong> <small>(1d20 ' + d20Html(d20) + ' ' + esc(sinal(bonus)) +
        (extra ? ' ' + esc(sinal(extra)) : '') + (aliados ? ' ' + esc(sinal(aliados)) + ' dos aliados' : '') + ')</small>' + esc(veredito) + '<br><small>enviado ao mestre</small>';
      this.disabled = true;
      c.querySelector('[data-gd-extra]').disabled = true;
      const acoes = c.querySelector('.gd-pop-acoes');
      acoes.innerHTML = '<button type="button" class="gd-btn" data-gd-ok>Fechar</button>';
      acoes.querySelector('[data-gd-ok]').addEventListener('click', () => fecharCartao(c));
      c._respondiAqui = true; c._respondidoEm = Date.now();
      if (id === 'demo') { res.innerHTML = res.innerHTML.replace('enviado ao mestre', 'demonstração — nada foi enviado'); return; }
      reivindicar(id, 'resposta', { d20: d20, bonus: bonus, extra: extra + aliados, total: total, em: Date.now() }).then(ok => {
        if (!ok) { res.innerHTML = 'Este pedido já foi respondido em outra aba ou aparelho.'; return; }
      //  também no log de rolagens da mesa (sem a CD, que pode ser secreta)
      try {
        if (window.GA_Rolagens && window.GA_Rolagens.publicar) {
          window.GA_Rolagens.publicar({ criatura: '🎯 ' + (d.fichaNome || 'Teste'), pericia: alvo.rotulo || '',
            formula: '1d20 (' + d20Html(d20) + ') ' + sinal(bonus) + (extra + aliados ? ' ' + sinal(extra + aliados) : '') + ' = <strong>' + total + '</strong>' +
              ((c._reacoes || []).concat(daqui.map(x => x.nome + (x.por ? ' de ' + x.por : '') + ' ' + sinal(x.v))).length
                ? ' <small>(' + esc((c._reacoes || []).concat(daqui.map(x => x.nome + (x.por ? ' de ' + x.por : '') + ' ' + sinal(x.v))).join(', ')) + ')</small>' : ''),
            tipo: 'disparo' });
        }
      } catch (e) {}
      });
    });
  }

  //  O QUE O MESTRE MANDA APLICAR (26/11/2026, pedido dele): a CONDIÇÃO entra
  //  direto na ficha; o DANO chega como SUGESTÃO — o jogador confere RD,
  //  magias, poderes e a ajuda dos outros antes, ajusta o número e só então
  //  aplica (ou diz que já resolveu). Nada de PV sumindo sem ele ver a conta.
  function aplicarDoMestre(id, d) {
    const acao = d.acao || {};
    //  a ficha precisa estar AQUI: sem ela, outra aba/aparelho do jogador aplica
    if (!(window.GA_Ficha && window.GA_Ficha.ehDaqui && window.GA_Ficha.ehDaqui(d.fichaId))) { tratados.delete(id); avisarLonge(id, d, acao); return; }
    tratados.add('sug:' + id);   // o cartão de sugestão é este — o laço do "pendente" não abre outro
    let erro = false;
    reivindicar(id, 'aplicado', { em: Date.now(), msg: '', danoPendente: !!acao.dano }, () => { erro = true; }).then(ok => {
      if (!ok) {
        tratados.delete('sug:' + id);
        //  o banco não respondeu: tenta de novo (3 vezes) em vez de o dano sumir até o F5
        if (erro && (tentativas[id] = (tentativas[id] || 0) + 1) <= 3) setTimeout(() => { tratados.delete(id); tratados.delete('cons:' + id); tratarMinhaCaixa(); }, 4000);
        return;
      }
      const semDano = Object.assign({}, acao); delete semDano.dano; delete semDano.tipoDano;
      const msg = window.GA_Ficha.aplicarDeFora(d.fichaId, semDano) || '';
      completar(id, 'aplicado', { msg: msg });
      mostrarAplicado(id, d, acao, msg);
    });
  }
  const tentativas = {};
  //  em quanto o PV fica com este dano (os temporários saem primeiro, p. 105)
  function textoDaPrevia(vida, valor) {
    if (!vida) return '';
    const t = Math.min(vida.temp, valor), depois = vida.atual - (valor - t);
    return 'PV ' + vida.atual + ' → ' + depois + (t ? ' (' + t + ' saem dos temporários)' : '') + (depois <= 0 && vida.atual > 0 ? ' · cai' : '');
  }
  //  o teste que o jogador acabou de rolar, no próprio cartão do dano
  function textoDoTeste(d) {
    const r = d.tipo === 'rolagem' ? d.resposta : null;
    return !r || typeof r.total !== 'number' ? '' : ((d.alvo && d.alvo.rotulo) || 'Teste') + ': ' + r.total + (typeof d.cd === 'number' ? ' contra CD ' + d.cd + (passouNoTeste(d) ? ' — ✔ passou' : ' — ✖ falhou') : '');
  }
  function mostrarAplicado(id, d, acao, msg) {
    const temDano = !!acao.dano;
    //  ⭐ o XP que chegou já dá o próximo nível: o assistente abre daqui (ideia 7)
    const F = window.GA_Ficha;
    const sobe = acao.xp && F && F.podeSubir && F.subirDeNivel ? F.podeSubir(d.fichaId) : 0;
    const c = cartao(`
      <p class="gd-pop-de">${acao.xp ? '⭐' : '⚔'} ${esc(d.deNome || 'O mestre')}${acao.porQue ? ' — ' + esc(acao.porQue) : ''}</p>
      <h3 class="gd-pop-tit">${esc(d.fichaNome || 'Seu personagem')}</h3>
      ${msg ? '<p class="gd-pop-quem" data-gd-cond-msg>' + (acao.xp ? '⭐' : '🌀') + ' Entrou na ficha: ' + esc(msg) + '</p>' : ''}
      ${acao.condicao && !(d.aplicado && d.aplicado.condRecusada) ? `<div class="gd-pop-acoes gd-pop-cond">
          <button type="button" class="gd-btn" data-gd-sem-cond title="Passou na resistência, é imune, ou uma habilidade evita: a condição sai da ficha e o mestre é avisado">🛡 Não sofrer a condição</button>
        </div>` : ''}
      ${temDano ? `${textoDoTeste(d) ? '<p class="gd-pop-quem">🎲 ' + esc(textoDoTeste(d)) + '</p>' : ''}
        <p class="gd-pop-conta">💥 ${acao.dano} de dano${acao.tipoDano ? ' de ' + esc(acao.tipoDano) : ''}</p>
        ${acao.meiaDe ? '<p class="gd-pop-meia">½ Já é a metade de ' + esc(acao.meiaDe) + '.</p>' : ''}
        <p class="gd-pop-motivo">Ainda <strong>não saiu</strong> do seu PV, e a sua RD não foi descontada. Tire o que reduz e aplique.</p>
        <div class="gd-pop-reduz">
          <label class="gd-pop-extra">🛡 Reduzir em <small>(RD, resistência, magia…)</small>
            <input type="number" min="0" step="1" value="0" inputmode="numeric" data-gd-reduz></label>
          <label class="gd-pop-extra">Dano a aplicar
            <input type="number" min="0" step="1" inputmode="numeric" value="${acao.dano}" data-gd-valor></label>
          ${acao.meiaDe ? '' : '<button type="button" class="gd-btn" data-gd-metade title="Passou no teste de resistência e o efeito diz &quot;metade do dano&quot;">½ Metade</button>'}
        </div>
        <p class="gd-pop-previa" data-gd-previa aria-live="polite"></p>
        <p class="gd-pop-erro" data-gd-erro role="alert" hidden></p>
        <div class="gd-pop-acoes">
          <button type="button" class="gd-btn gd-btn--forte" data-gd-aplicar-dano data-gd-foco>Aplicar na ficha</button>
          <button type="button" class="gd-btn" data-gd-ignorar>Não aplicar (já resolvi)</button>
          <button type="button" class="gd-btn" data-gd-depois title="Fecha o cartão; um botão no alto guarda o dano até você decidir">Depois</button>
        </div>` : '<div class="gd-pop-acoes">' + (sobe ? '<button type="button" class="gd-btn gd-btn--forte" data-gd-subir data-gd-foco>⬆ Subir para o nível ' + sobe + '</button>' : '') +
          '<button type="button" class="gd-btn" data-gd-ok' + (sobe ? '' : ' data-gd-foco') + '>Entendi</button></div>'}`, 'gd-pop--aplicado', temDano ? 'sug:' + id : null);
    //  🛡 não sofrer a condição: tira da ficha e avisa o mestre (no próprio registro)
    const semCond = c.querySelector('[data-gd-sem-cond]');
    if (semCond) semCond.addEventListener('click', () => {
      const nome = window.GA_Ficha && window.GA_Ficha.desfazerCondicao ? window.GA_Ficha.desfazerCondicao(d.fichaId, acao) : '';
      completar(id, 'aplicado', { condRecusada: true, msg: '🛡 não sofreu ' + (nome || 'a condição') });
      semCond.parentNode.innerHTML = '<p class="gd-pop-quem">🛡 Você não sofreu <strong>' + esc(nome || 'a condição') + '</strong> — saiu da ficha e o mestre foi avisado.</p>';
      const m = c.querySelector('[data-gd-cond-msg]'); if (m) m.remove();
    });
    if (!temDano) {
      c.querySelector('[data-gd-ok]').addEventListener('click', () => fecharCartao(c));
      const sb = c.querySelector('[data-gd-subir]');
      if (sb) sb.addEventListener('click', () => { fecharCartao(c); F.subirDeNivel(d.fichaId); });
      //  🔥 (03/12/2026) só o PM da magia que o próprio jogador lançou no 🦉 mapa
      //  (e a ✋ da sustentada): é recibo, não pergunta — some sozinho
      const soGasto = (acao.gastaPm || acao.sustenta || acao.larga) && !acao.condicao && !acao.cura && !acao.efeito && !acao.pvTemp && !acao.tirarCondicao;
      if (soGasto) setTimeout(() => { if (c.isConnected) fecharCartao(c); }, 8000);
      return;
    }
    //  🛡 reduzir: o "Dano a aplicar" acompanha (sugestão − redução, nunca < 0)
    const base = Math.max(0, parseInt(acao.dano, 10) || 0);
    const inReduz = c.querySelector('[data-gd-reduz]'), inValor = c.querySelector('[data-gd-valor]');
    const pre = c.querySelector('[data-gd-previa]'), erro = c.querySelector('[data-gd-erro]');
    const previa = () => { pre.textContent = textoDaPrevia(F && F.vidaDe ? F.vidaDe(d.fichaId) : null, Math.max(0, parseInt(inValor.value, 10) || 0)); };
    const recalcular = () => { inValor.value = String(Math.max(0, base - (Math.max(0, parseInt(inReduz.value, 10) || 0)))); previa(); };
    previa();
    inReduz.addEventListener('input', recalcular);
    inValor.addEventListener('input', previa);
    const meia = c.querySelector('[data-gd-metade]');
    if (meia) meia.addEventListener('click', () => { inReduz.value = String(base - Math.floor(base / 2)); recalcular(); });
    c.querySelector('[data-gd-depois]').addEventListener('click', () => fecharCartao(c));
    if (id !== 'demo') chamar('💥 ' + acao.dano + ' de dano' + (acao.tipoDano ? ' de ' + acao.tipoDano : ''), (d.fichaNome || 'Sua ficha') + ': confira e aplique');
    c._respondiAqui = true;
    const decidir = (valor) => {
      const bts = Array.from(c.querySelectorAll('[data-gd-aplicar-dano], [data-gd-ignorar]'));
      let falhou = false;
      bts.forEach(b => { b.disabled = true; });
      erro.hidden = true;
      reivindicar(id, 'danoDecidido', { valor: valor, em: Date.now() }, () => { falhou = true; }).then(ok => {
        //  o banco não gravou: o cartão FICA, com o número que o jogador escreveu
        if (falhou) {
          bts.forEach(b => { b.disabled = false; });
          erro.hidden = false;
          erro.textContent = '⚠ Não deu para gravar agora, e nada saiu do PV. Confira a internet e toque de novo.';
          return;
        }
        if (ok && valor > 0) {
          const m = window.GA_Ficha.aplicarDeFora(d.fichaId, { dano: valor, tipoDano: acao.tipoDano || '', porQue: acao.porQue || '' });
          completar(id, 'danoDecidido', { msg: m || '' });
        }
        fecharCartao(c);
      });
    };
    c.querySelector('[data-gd-aplicar-dano]').addEventListener('click', () =>
      decidir(Math.max(0, parseInt(c.querySelector('[data-gd-valor]').value, 10) || 0)));
    c.querySelector('[data-gd-ignorar]').addEventListener('click', () => decidir(0));
  }

  function textoDaAcao(acao) {
    if (!acao) return '';
    const l = [];
    if (acao.cura) l.push('+' + acao.cura + ' PV de cura' + (acao.curaExpr ? ' (' + acao.curaExpr + ')' : ''));
    if (acao.pvTemp) l.push(acao.pvTemp + ' PV temporários');
    if (acao.efeito) {
      const e = acao.efeito;
      const alc = { tudo: 'perícias, ataque e dano', pericias: 'perícias', ataquedano: 'ataque e dano', defesa: 'Defesa' }[e.alcance] || e.alcance;
      const dur = { cena: 'cena', dia: '1 dia', rodadas: 'rodadas', permanente: 'permanente', outro: 'outro' }[e.duracao] || e.duracao;
      l.push(sinal(parseInt(e.valor, 10) || 0) + ' em ' + alc + ' (' + dur + ')');
    }
    return l.join(' e ');
  }
  function popupEfeito(id, d) {
    //  De jogador para jogador só passa o que AJUDA: cura e bônus. Dano e
    //  condição são do mestre (a regra do banco também barra; aqui, de novo).
    const bruto = d.acao || {};
    const acao = { porQue: bruto.porQue || '' };
    if (bruto.cura) { acao.cura = bruto.cura; acao.curaExpr = bruto.curaExpr || ''; }
    if (bruto.efeito) acao.efeito = bruto.efeito;
    //  ❤ (17/12/2026) os PV temporários da magia do amigo (o Heroísmo). Magias não
    //  se acumulam (p. 228): na ficha fica o maior, como no 🔥 em você
    const pt = Math.round(Number(bruto.pvTemp) || 0);
    if (pt > 0) { acao.pvTemp = Math.min(999, pt); acao.maior = 1; }
    const nota = String(bruto.nota || '').slice(0, 160);
    const fonte = (acao.efeito && acao.efeito.fonte) || acao.porQue || '';
    const c = cartao(`
      <p class="gd-pop-de">✨ ${esc(d.deNome || 'Um aliado')} ${fonte ? 'usou <strong>' + esc(fonte) + '</strong> em você' : 'mandou para você'}</p>
      <h3 class="gd-pop-tit">${esc(textoDaAcao(acao))}</h3>
      <p class="gd-pop-quem">${esc(d.fichaNome || 'Seu personagem')}</p>
      ${nota ? '<p class="gd-pop-motivo">' + esc(nota) + '</p>' : ''}
      <div class="gd-pop-acoes">
        <button type="button" class="gd-btn gd-btn--forte" data-gd-sim data-gd-foco>✔ Aceitar</button>
        <button type="button" class="gd-btn" data-gd-nao>Recusar</button>
      </div>`, 'gd-pop--efeito', id);
    c.querySelector('[data-gd-sim]').addEventListener('click', () => {
      c._respondiAqui = true;
      reivindicar(id, 'resposta', { aceito: true, em: Date.now() }).then(ok => {
        if (ok) {
          const msg = (window.GA_Ficha && window.GA_Ficha.aplicarDeFora) ? window.GA_Ficha.aplicarDeFora(d.fichaId, acao) : '';
          completar(id, 'resposta', { msg: msg || 'a ficha não está neste aparelho' });
        }
        fecharCartao(c);
      });
    });
    c.querySelector('[data-gd-nao]').addEventListener('click', () => {
      c._respondiAqui = true;
      reivindicar(id, 'resposta', { aceito: false, em: Date.now() }).then(() => fecharCartao(c));
    });
  }

  // ═══ O LADO DO MESTRE: o 🎯 controlador ═══════════════════════════
  function alvosDaMesa() {
    const lista = (window.GA_Ficha && window.GA_Ficha.visiveis) ? window.GA_Ficha.visiveis() : [];
    //  SÓ AS FICHAS VINCULADAS A ESTA CAMPANHA: as dos jogadores já vêm do
    //  nó dela no banco, mas as fichas do próprio mestre, sem campanha, também
    //  passavam pelo visiveis() — e iam parar na lista de quem rola.
    //  e, dessas, só as ATIVAS (o ⏸ da aba Ficha tira as de teste daqui)
    return lista.filter(f => f && f.dono && f.id && f.mesa === sala() && !f.inativa);
  }
  function opcoesTeste(sel) {
    const c = catalogo();
    const op = t => `<option value="${esc(t.tipo + ':' + t.chave)}"${sel === t.tipo + ':' + t.chave ? ' selected' : ''}>${esc(t.rotulo)}</option>`;
    return '<option value="">— escolha —</option>' +
      '<optgroup label="Perícias">' + c.pericias.map(op).join('') + '</optgroup>' +
      '<optgroup label="Atributos (1d20 + atributo)">' + c.atributos.map(op).join('') + '</optgroup>';
  }
  function opcoesCondicao(sel) {
    const L = (window.GA_CONDICOES && window.GA_CONDICOES.LISTA) || [];
    const T = {}; ((window.GA_CONDICOES && window.GA_CONDICOES.TIPOS) || []).forEach(t => { T[t.chave] = t.nome; });
    //  "Cego e Em Chamas" (duas de uma vez): vem pronto da magia, não está na lista
    const D = window.GA_FichaData, nomes = L.map(x => x.nome), ds = sel && nomes.indexOf(sel) < 0 && D && D.separarCondicoes ? D.separarCondicoes(sel) : [];
    const varias = ds.length > 1 && ds.every(n => nomes.indexOf(n) >= 0) ? `<option value="${esc(sel)}" selected>${esc(sel)}</option>` : '';
    return '<option value="">— nenhuma —</option>' + varias + L.map(x => `<option value="${esc(x.nome)}"${x.nome === sel ? ' selected' : ''}>${esc(x.nome)}${T[x.tipo] ? ' — ' + esc(T[x.tipo]) : ''}</option>`).join('');
  }
  //  as opções de um <select> pequeno, com a escolhida marcada
  function opcoes(lista, sel) { return lista.map(o => `<option value="${esc(o[0])}"${o[0] === sel ? ' selected' : ''}>${esc(o[1])}</option>`).join(''); }

  //  🐉 O PEDIDO QUE VEM PRONTO (37b, 11/12/2026): o painel da vez da criatura
  //  abre o controlador com o teste da habilidade (quem, o teste, a CD, o
  //  motivo) e a SUGESTÃO do passo 3 (o dano, o tipo, o que passar faz, a
  //  condição). A sugestão fica com o lote que o 🎲 Pedir criar, e os campos do
  //  "Aplicar" nascem preenchidos — o mestre confere e muda o que quiser.
  //  O que ele digitar ali também fica guardado aqui: o passo 3 se redesenha
  //  quando chega uma resposta, e antes disso o que estava escrito sumia.
  //  Só na memória desta aba (um F5 volta aos campos vazios, como antes).
  const sugestoes = {};   // lote → { dano, tipo, falhou, passou, cond, condQuem, turnoDado, turnos }
  function guardarRascunho(loteEl) {
    const id = loteEl && loteEl.getAttribute('data-gd-lote');
    if (!id) return;
    const v = sel => { const x = loteEl.querySelector(sel); return x ? String(x.value) : ''; };
    sugestoes[id] = { de: (sugestoes[id] || {}).de || '', dano: v('[data-gd-dano]'), tipo: v('[data-gd-tipo]'), falhou: v('[data-gd-falhou]'), passou: v('[data-gd-passou]'),
      cond: v('[data-gd-cond]'), condQuem: v('[data-gd-cond-quem]'), turnoDado: v('[data-gd-turno-dado]'), turnos: v('[data-gd-turnos]') };
  }

  //  Os pedidos agrupados por LOTE (um "🎲 Pedir" = um lote), do mais novo.
  function lotes() {
    const porLote = {};
    Object.keys(todas).forEach(uid => {
      const caixaDele = todas[uid] || {};
      Object.keys(caixaDele).forEach(id => {
        const d = caixaDele[id];
        if (!d || d.tipo !== 'rolagem' || !d.lote) return;
        const l = porLote[d.lote] || (porLote[d.lote] = { id: d.lote, em: 0, itens: [], aplicados: [] });
        l.em = Math.max(l.em, typeof d.em === 'number' ? d.em : 0);
        l.itens.push(Object.assign({ id: id, uid: uid }, d));
      });
      Object.keys(caixaDele).forEach(id => {
        const d = caixaDele[id];
        if (d && d.tipo === 'aplicar' && d.lote && porLote[d.lote]) porLote[d.lote].aplicados.push(Object.assign({ id: id, uid: uid }, d));
      });
    });
    return Object.keys(porLote).map(k => porLote[k]).sort((a, b) => b.em - a.em);
  }
  // ── ✕ CANCELAR O PEDIDO (17/12/2026, pedido dele) ─────────────────
  //  "Seria bom ter algo para o mestre cancelar o pedido do pop up aos jogadores."
  //  Três coisas esperam o jogador: o teste a rolar e o "aplicar" que ainda não
  //  chegou (saem da caixa dele) e o dano sugerido sem decisão (fica marcado como
  //  retirado, e o resultado do teste continua na lista). O que já foi respondido
  //  não se cancela: a transação confere na hora.
  function oQueCancelar(d) {
    if (!d || typeof d !== 'object') return '';
    if (d.tipo === 'rolagem' && !(d.resposta && typeof d.resposta.total === 'number')) return 'pedido';
    if (d.tipo !== 'rolagem' && d.tipo !== 'aplicar') return '';
    if (d.aplicado) return d.aplicado.danoPendente && !d.danoDecidido ? 'dano' : '';
    return d.tipo === 'aplicar' && !temXp(d) ? 'pedido' : '';      // o ⭐ XP tem o ↩ dele, no Grupo
  }
  const cancelados = new Set();
  function cancelarPedido(uid, id) {
    const b = db(), q = oQueCancelar((todas[uid] || {})[id]);
    if (!b || !mando() || !q) return Promise.resolve(false);
    const erro = e => { console.warn('[disparos] cancelar:', e && e.message); return false; }, caminho = base() + '/' + uid + '/' + id;
    if (q === 'dano') return b.ref(caminho + '/danoDecidido').transaction(a => (a ? undefined : { valor: 0, cancelado: true, em: Date.now() })).then(r => !!(r && r.committed), erro);
    return b.ref(caminho).transaction(d => (oQueCancelar(d) === 'pedido' ? null : undefined)).then(r => {
      if (!r || !r.committed) return false;
      cancelados.add(id);
      b.ref('mesas/' + sala() + '/disparosCd/' + id).remove().catch(erro);
      tirarAvisosDeReacao(b);
      return true;
    }, erro);
  }
  //  ⚡ o aviso que os aliados com reação receberam desses testes sai junto
  function tirarAvisosDeReacao(b) {
    const patch = {};
    Object.keys(todas).forEach(u => Object.keys(todas[u] || {}).forEach(i => {
      const d = todas[u][i], r = d && d.tipo === 'efeito' && !d.resposta && d.acao && d.acao.reacao, al = (r && r.alvos) || {};
      const ps = Object.keys(al).map(k => al[k] && al[k].p).filter(Boolean);
      if (ps.length && ps.every(p => cancelados.has(p))) patch[u + '/' + i] = null;
    }));
    if (Object.keys(patch).length) b.ref(base()).update(patch).catch(e => console.warn('[disparos] aviso de reação:', e && e.message));
  }
  function abertosDoLote(lote) {
    const out = [];
    Object.keys(todas).forEach(u => Object.keys(todas[u] || {}).forEach(i => { const d = todas[u][i]; if (d && d.lote === lote && oQueCancelar(d)) out.push([u, i]); }));
    return out;
  }
  //  tudo o que ainda espera alguém de um pedido; devolve quantos saíram
  function cancelarLote(lote) { return Promise.all(abertosDoLote(String(lote || '')).map(x => cancelarPedido(x[0], x[1]))).then(l => l.filter(Boolean).length); }
  const btCancelar = (d, rot) => ' <button type="button" class="gd-cancelar" data-gd-cancelar="' + esc(d.uid + '/' + d.id) + '" aria-label="' + esc(rot + ' de ' + (d.fichaNome || 'ficha')) + '">' + esc(rot.split(' ')[0].toLowerCase()) + '</button>';

  function cdDe(d) {
    if (typeof d.cd === 'number') return d.cd;
    const s = cds[d.id];
    return s && typeof s.cd === 'number' ? s.cd : null;
  }

  function htmlRespostas() {
    const ls = lotes().slice(0, 5);
    if (!ls.length) return '<p class="gd-vazio">Nenhum pedido ainda. Escolha quem, o teste e a CD, e peça.</p>';
    return ls.map(l => {
      const primeiro = l.itens[0] || {};
      const cd = cdDe(primeiro);
      const sg = sugestoes[l.id] || {};
      //  ⚡ o teste que já traz a consequência (área do 🦉 mapa): a ficha aplica
      //  sozinha ao rolar — o "Aplicar" daqui daria o dano duas vezes
      const auto = l.itens.some(d => d.seFalhar || d.sePassar);
      const linhas = l.itens.map(d => {
        const r = d.resposta;
        const ap = l.aplicados.filter(a => a.fichaId === d.fichaId).concat(auto && d.aplicado ? [Object.assign({}, d, { acao: acaoDoTeste(d) })] : []).map(a => {
          const partes = [];
          if (a.aplicado && a.aplicado.msg) partes.push('🌀 ' + a.aplicado.msg);
          if (a.acao && a.acao.dano) partes.push(a.danoDecidido ? (a.danoDecidido.cancelado ? '💥 retirado por você' : a.danoDecidido.valor ? '💥 aplicou ' + a.danoDecidido.valor + ' de ' + a.acao.dano + ' sugeridos' : '💥 não aplicou os ' + a.acao.dano + ' sugeridos') : '💥 ' + a.acao.dano + ' sugeridos — esperando o jogador');
          return partes.join(' · ') || (a.aplicado ? '✔ recebido' : '⏳ a caminho');
        }).join(' · ');
        let estado = '<span class="gd-esperando">⏳ esperando o jogador rolar</span>' + btCancelar(d, 'Cancelar o pedido');
        if (r && typeof r.total === 'number') {
          const passou = cd == null ? null : passa(r.total, r.d20, cd);
          estado = '<strong>' + r.total + '</strong> <small>(' + r.d20 + ' ' + sinal(r.bonus || 0) + (r.extra ? ' ' + sinal(r.extra) : '') + ')</small> ' +
            (passou === null ? '' : passou ? '<span class="gd-ok">✔ passou</span>' : '<span class="gd-falhou">✖ falhou</span>');
        }
        return `<li class="gd-linha"><span class="gd-linha-nome">🧑 ${esc(d.fichaNome || 'ficha')}</span> ${estado}${ap ? ' <span class="gd-aplicado">' + esc(ap) + '</span>' : ''}${l.aplicados.filter(a => a.fichaId === d.fichaId).concat(auto ? [d] : []).filter(a => a.resposta || a.tipo === 'aplicar').filter(oQueCancelar).map(a => btCancelar(a, 'Retirar o dano')).join('')}</li>`;
      }).join('');
      const resp = l.itens.filter(d => d.resposta && typeof d.resposta.total === 'number').length, faltaRolar = l.itens.length - resp;
      const rolou = l.itens.filter(d => d.resposta && typeof d.resposta.total === 'number');
      const passaram = cd == null ? [] : rolou.filter(d => passa(d.resposta.total, d.resposta.d20, cd)).map(d => d.fichaNome);
      const falharam = cd == null ? [] : rolou.filter(d => !passa(d.resposta.total, d.resposta.d20, cd)).map(d => d.fichaNome);
      const resumo = cd == null ? '' : '<p class="gd-resumo">' +
        (passaram.length ? '<span class="gd-ok">✔ passaram:</span> ' + esc(passaram.join(', ')) : '') +
        (passaram.length && falharam.length ? ' · ' : '') +
        (falharam.length ? '<span class="gd-falhou">✖ falharam:</span> ' + esc(falharam.join(', ')) : '') + '</p>';
      return `
        <div class="gd-lote" data-gd-lote="${esc(l.id)}">
          <p class="gd-lote-cab"><strong>${esc((primeiro.alvo && primeiro.alvo.rotulo) || 'Teste')}</strong> · CD ${cd == null ? '?' : cd}${typeof primeiro.cd === 'number' ? ' (revelada)' : ' (secreta)'}
            ${primeiro.motivo ? ' · ' + esc(primeiro.motivo) : ''} <small>${resp}/${l.itens.length} rolaram</small>${faltaRolar > 1 ? ' <button type="button" class="gd-cancelar" data-gd-cancelar-lote="' + esc(l.id) + '">cancelar para quem falta (' + faltaRolar + ')</button>' : ''}</p>
          <ul class="gd-linhas">${linhas}</ul>
          ${resumo}
          ${auto ? `<p class="gd-mini">⚡ Este teste já leva a consequência: a ficha de cada um aplica sozinha ao rolar (o dano chega como sugestão).</p>` : `
          <div class="gd-aplicar">
            ${sg.de ? `<p class="gd-mini gd-sugestao">🐉 Sugerido por ${esc(sg.de)}: confira antes de aplicar.</p>` : ''}
            <span class="gd-aplicar-tit">💥 Dano</span>
            <input type="text" class="gd-in-curto" data-gd-dano placeholder="ex.: 6d6 ou 21" aria-label="Dano (número ou dado)" value="${esc(sg.dano || '')}">
            <select data-gd-tipo aria-label="Tipo de dano"><option value="">sem tipo</option>${TIPOS_DANO.map(t => `<option${t === sg.tipo ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>
            <label>quem falhou <select data-gd-falhou aria-label="Quem falhou recebe">${opcoes([['1', 'total'], ['0.5', 'metade'], ['0', 'nada']], sg.falhou || '1')}</select></label>
            <label>quem passou <select data-gd-passou aria-label="Quem passou recebe">${opcoes([['0.5', 'metade'], ['0', 'nada'], ['1', 'total']], sg.passou || '0.5')}</select></label>
            <span class="gd-aplicar-tit">🌀 Condição</span>
            <select data-gd-cond aria-label="Condição">${opcoesCondicao(sg.cond || '')}</select>
            <label>para <select data-gd-cond-quem aria-label="Quem recebe a condição">${opcoes([['falhou', 'quem falhou'], ['todos', 'todos que rolaram']], sg.condQuem || 'falhou')}</select></label>
            <label>dano por turno <input type="text" class="gd-in-curto" data-gd-turno-dado placeholder="ex.: 1d12" aria-label="Dano por turno da condição" value="${esc(sg.turnoDado || '')}"></label>
            <label>por <input type="number" min="0" step="1" class="gd-in-mini" data-gd-turnos placeholder="turnos" aria-label="Quantos turnos" value="${esc(sg.turnos || '')}"> turnos</label>
            <span class="gd-mini">O dano vai como sugestão: o jogador confere RD e magias antes de aplicar.</span>
            ${botoesAplicar(l)}
          </div>`}
        </div>`;
    }).join('');
  }

  // ═══ 🎯 A ABINHA DO CONTROLADOR (27/11/2026, pedido dele) ═════════
  //  Um botão na coluna flutuante (entre a ⚔ Iniciativa e as 🎲 Rolagens),
  //  só para mestre/auxiliar; o controlador abre no meio da tela.
  let painelCtl = null, ouveFicha = false;

  //  🌡 INTENSIDADE DO CLIMA: o mestre escolhe, por jogador ou para todos,
  //  o quanto as condições pesam na tela dele (0 desliga, 1 é o normal, 4 é
  //  o extremo: o inconsciente quase fecha os olhos, o fogo sobe pela tela).
  //  POR PERSONAGEM (28/11/2026): a mesma conta pode ter várias fichas na
  //  campanha, e cada uma tem o seu nível. Vai na caixa da CONTA dona, no id
  //  `clima-<fichaId>` (tipo 'clima'). PRECISA da regra do Firebase que aceita
  //  o tipo 'clima' (Inútil/firebase-rules.json, 28/11) — sem ela o banco
  //  recusava calado e o painel só "piscava".
  const NIVEIS = [['0', '0 · desligado'], ['1', '1 · leve (normal)'], ['2', '2 · forte'], ['3', '3 · intenso'], ['4', '4 · extremo']];
  const PREVIAS = [['', '— só a condição real —'], ['apagado', 'Inconsciente (olhos fechando)'], ['fogo', 'Em Chamas (fogo)'],
    ['sangue', 'Sangrando'], ['cego', 'Cego'], ['veneno', 'Envenenado'], ['pavor', 'Apavorado'], ['confuso', 'Confuso'],
    ['atordoado', 'Atordoado'], ['lento', 'Lento'], ['pedra', 'Petrificado'], ['encanto', 'Enfeitiçado']];
  function idClima(fichaId) { return 'clima-' + String(fichaId || '').replace(/[.#$\[\]\/]/g, '_'); }
  //  o nível de CADA ficha, para a ficha aberta usar o seu. No aparelho do
  //  jogador vem da caixa dele; no do MESTRE vem também das caixas de todos
  //  (28/11: o mestre abria a ficha do Heliantor na própria tela e não via o
  //  nível que tinha mandado — o aparelho dele só lia a caixa dele).
  function aplicarClima() {
    if (!window.GA_Ficha || !window.GA_Ficha.climaIntensidade) return;
    const mapa = {};
    const juntar = cx => Object.keys(cx || {}).forEach(id => {
      const c = cx[id];
      if (c && c.tipo === 'clima' && c.fichaId && typeof c.nivel === 'number') mapa[c.fichaId] = { nivel: c.nivel, previa: c.previa || '', niveis: c.niveis || null };
    });
    Object.keys(todas).forEach(uid => juntar(todas[uid]));
    juntar(caixa);
    window.GA_Ficha.climaIntensidade(mapa);
  }
  //  no aparelho do mestre: o nível de uma ficha (null = nunca mexeu, vale 1)
  function climaDe(uid, fichaId) {
    const c = todas[uid] && todas[uid][idClima(fichaId)];
    return (c && typeof c.nivel === 'number') ? c : null;
  }
  function registroClima(uid, fichaId, fichaNome, nivel, previa, niveis) {
    return { tipo: 'clima', de: meuUid(), deNome: meuNome().slice(0, 80), em: carimbo(), fichaId: fichaId,
      fichaNome: String(fichaNome || 'ficha').slice(0, 80), nivel: nivel, previa: previa || null,
      niveis: (niveis && Object.keys(niveis).length) ? niveis : null };
  }

  //  🌡 AO VIVO (28/11/2026, pedido dele): a coluna da esquerda do
  //  controlador mostra cada jogador da campanha, as condições que estão na
  //  ficha dele AGORA, qual delas está na tela e o nível — e muda o nível na
  //  hora, com um clique, sem precisar marcar ninguém.
  const ROTULO_CLIMA = { apagado: '😴 olhos fechando', fogo: '🔥 fogo', sangue: '🩸 sangue', cego: '🌫 névoa', ofuscado: '☀ clarão',
    veneno: '🧪 veneno', pavor: '😱 pavor', medo: '😨 medo', confuso: '😵 confusão', atordoado: '💫 estrelas', encanto: '💗 encanto',
    fascinio: '🌀 fascínio', lento: '❄ gelo', pedra: '🪨 pedra', preso: '🌿 cipós', fraqueza: '🥱 fraqueza', mente: '🌧 chuva',
    surdo: '🔇 surdez', guarda: '⚠ guarda baixa', chao: '🟫 chão' };
  function htmlAoVivo() {
    const alvos = alvosDaMesa();
    const F = window.GA_Ficha || {};
    if (!alvos.length) return '<p class="gd-vazio">Nenhuma ficha de jogador nesta campanha ainda.</p>';
    const botoes = (uid, fichaId, cond, atual, rotulo) => `<div class="gd-vivo-nvs" role="group" aria-label="${esc(rotulo)}">` +
      NIVEIS.map(n => `<button type="button" class="gd-vivo-nv gd-nivel-op--${n[0]}${String(atual) === n[0] ? ' gd-on' : ''}"
        data-gd-vivo="${esc(uid)}" data-ficha="${esc(fichaId || '')}" data-cond="${esc(cond || '')}" data-nivel="${n[0]}"
        title="${esc(n[1])}" aria-pressed="${String(atual) === n[0]}">${n[0]}</button>`).join('') + '</div>';
    const todos = `<div class="gd-vivo-todos"><span>Tudo de todos</span>${botoes('*', '', '', -1, 'Nível de tudo, para todos')}</div>`;
    return todos + alvos.map(f => {
      const c = climaDe(f.dono, f.id) || {};
      const lista = F.climasDaFicha ? F.climasDaFicha(f) : [];
      const naTela = F.climaEscolhido ? F.climaEscolhido(f, c) : { clima: '', chave: '' };
      //  o que o jogador escreveu à mão e não casa com nenhuma condição do livro: só aparece
      const chaves = {}; lista.forEach(x => { chaves[x.chave] = 1; });
      const soTexto = (f.condicoesLivres || []).map(l => l && l.texto).filter(t => t && !(F.condDoTexto && F.condDoTexto(t)));
      const semEfeito = (Array.isArray(f.condicoes) ? f.condicoes : []).filter(k => !chaves[k]);
      const linhas = lista.map(x => {
        const nv = (c.niveis && typeof c.niveis[x.chave] === 'number') ? c.niveis[x.chave] : (typeof c.nivel === 'number' ? c.nivel : 1);
        const tela = !c.previa && naTela.chave === x.chave;
        return `<div class="gd-vivo-linha${tela ? ' gd-vivo-linha--tela' : ''}">
          <span class="gd-vivo-cond${x.amao ? ' gd-vivo-cond--mao' : ''}" title="${x.amao ? 'Escrita à mão pelo jogador' : ''}">${x.amao ? '✎ ' : ''}${esc(x.nome)}
            <small>${esc(ROTULO_CLIMA[x.clima] || x.clima)}${tela ? ' · <b>na tela</b>' : ''}</small></span>
          ${botoes(f.dono, f.id, x.chave, nv, 'Intensidade de ' + x.nome + ' em ' + (f.nome || 'ficha'))}
        </div>`;
      }).join('');
      const extras = semEfeito.map(k => `<span class="gd-vivo-cond gd-vivo-cond--sem" title="Sem desenho na tela">${esc(F.nomeCond ? F.nomeCond(k) : k)}</span>`).join('') +
        (soTexto.map(t => `<span class="gd-vivo-cond gd-vivo-cond--mao gd-vivo-cond--sem" title="Escrita à mão; não casa com nenhuma condição do livro">✎ ${esc(t)}</span>`).join(''));
      return `<div class="gd-vivo-card${naTela.clima ? ' gd-vivo-card--ativo' : ''}">
        <p class="gd-vivo-nome">🧑 ${esc(f.nome || 'ficha')}${f.jogador ? ' <small>' + esc(f.jogador) + '</small>' : ''}</p>
        ${linhas || (extras ? '' : '<span class="gd-vivo-sem">sem condição</span>')}
        ${extras ? `<div class="gd-vivo-conds">${extras}</div>` : ''}
        ${c.previa ? `<p class="gd-vivo-tela">Na tela: <strong>${esc(ROTULO_CLIMA[c.previa] || c.previa)}</strong> <em>(prévia, nível ${c.nivel})</em>
          <button type="button" class="gd-link" data-gd-vivo-sem-previa="${esc(f.dono)}" data-ficha="${esc(f.id)}">tirar prévia</button></p>` : ''}
      </div>`;
    }).join('');
  }
  //  manda o nível na hora. Com `cond`, mexe só naquela condição daquela
  //  ficha; sem `cond` ("Tudo de todos"), vira o nível geral e apaga os de
  //  cada condição. A prévia de quem tinha uma continua (a não ser que peça
  //  para tirar). `fichas` = [{ uid, id, nome }]. Se o banco recusar, diz na tela.
  function nivelAoVivo(fichas, nivel, tirarPrevia, cond) {
    const b = db(); if (!b || !fichas.length) return;
    const recado = document.getElementById('gdVivoRecado');
    const dizer = t => { if (recado) { recado.hidden = !t; recado.textContent = t || ''; } };
    const patch = {};
    fichas.forEach(f => {
      const c = climaDe(f.uid, f.id) || {};
      let geral = typeof c.nivel === 'number' ? c.nivel : 1, niveis = Object.assign({}, c.niveis || {});
      if (nivel != null && cond) niveis[cond] = nivel;
      else if (nivel != null) { geral = nivel; niveis = {}; }
      patch[f.uid + '/' + idClima(f.id)] = registroClima(f.uid, f.id, f.nome, geral,
        tirarPrevia ? null : (c.previa || null), niveis);
    });
    b.ref(base()).update(patch)
      .then(() => dizer(''))
      .catch(err => {
        console.warn('[disparos] nível ao vivo:', err && err.message);
        dizer('⚠ O banco recusou o nível (' + ((err && err.message) || 'erro') + '). As regras novas do Firebase já foram coladas no console?');
      });
  }
  function fichaDoAlvo(id) { const f = alvosDaMesa().find(x => x.id === id); return f ? { uid: f.dono, id: f.id, nome: f.nome } : null; }

  function htmlControlador() {
    const alvos = alvosDaMesa();
    const nivelTxt = (uid, fichaId) => { const c = climaDe(uid, fichaId); return c ? '🌡 ' + c.nivel + (c.niveis ? ' · por condição' : '') + (c.previa ? ' · prévia' : '') : '🌡 1'; };
    return `
     <div class="gd-ctl-grade">
      <aside class="gd-vivo" aria-label="Intensidade dos efeitos atuais">
        <p class="gd-bloco-tit">🌡 Intensidade dos efeitos atuais</p>
        <p class="gd-mini">Cada jogador, as condições na ficha dele agora e o nível na tela. Um clique muda na hora.</p>
        <div id="gdAoVivo">${htmlAoVivo()}</div>
        <p class="gd-recado" id="gdVivoRecado" hidden></p>
      </aside>
      <div class="gd-ctl">
        <div class="gd-bloco" data-gd-bloco-alvos>
          <p class="gd-bloco-tit">1 · Quem</p>
          ${alvos.length ? `<div class="gd-alvos">${alvos.map(f => `
            <label class="gd-alvo"><input type="checkbox" data-gd-alvo value="${esc(f.id)}" data-uid="${esc(f.dono)}" data-nome="${esc(f.nome || 'ficha')}">
              🧑 ${esc(f.nome || 'ficha')}${f.jogador ? ' <small>(' + esc(f.jogador) + ')</small>' : ''} <small class="gd-nivel" data-gd-nivel-de="${esc(f.dono)}" data-ficha="${esc(f.id)}">${nivelTxt(f.dono, f.id)}</small></label>`).join('')}</div>
            <p class="gd-mini"><button type="button" class="gd-link" data-gd-todos="1">marcar todos</button> · <button type="button" class="gd-link" data-gd-todos="">ninguém</button></p>`
          : '<p class="gd-vazio">Nenhuma ficha de jogador nesta campanha ainda — o jogador precisa vincular a ficha dele à mesa.</p>'}
        </div>
        <div class="gd-bloco gd-bloco--clima">
          <p class="gd-bloco-tit">🌡 Intensidade das condições</p>
          <p class="gd-mini">O quanto a condição pesa na tela de quem está marcado acima (as bordas, o fogo, os olhos fechando…).
            Não muda nenhuma conta da ficha — e o jogador que desligou o clima no ⚙ não vê.</p>
          <div class="gd-niveis" role="radiogroup" aria-label="Nível">${NIVEIS.map((n, i) => `
            <label class="gd-nivel-op gd-nivel-op--${i}"><input type="radio" name="gdNivel" value="${n[0]}"${i === 2 ? ' checked' : ''}>
              <b>${n[0]}</b><span>${esc(n[1].split('· ')[1])}</span></label>`).join('')}</div>
          <label class="gd-motivo">Prévia <small>(mostra um clima mesmo sem a condição — para testar)</small>
            <select id="gdPrevia">${PREVIAS.map(p => `<option value="${esc(p[0])}">${esc(p[1])}</option>`).join('')}</select></label>
          <p class="gd-recado" id="gdRecadoClima" hidden></p>
          <div class="ga-modal-acoes">
            <button type="button" class="gd-btn" data-gd-clima="normal" title="Volta os marcados ao nível 1, sem prévia">↺ Normal</button>
            <button type="button" class="ga-btn-principal" data-gd-clima="enviar">🌡 Enviar</button>
          </div>
        </div>
        <div class="gd-bloco">
          <p class="gd-bloco-tit">2 · O teste</p>
          <div class="gd-teste">
            <label>Perícia ou atributo <select id="gdTeste">${opcoesTeste('pericia:vontade')}</select></label>
            <label>CD <input type="number" id="gdCd" min="0" step="1" inputmode="numeric" placeholder="ex.: 15"></label>
            <label class="gd-check"><input type="checkbox" id="gdRevelar"> mostrar a CD ao jogador</label>
          </div>
          <label class="gd-motivo">Motivo <small>(opcional — o jogador vê)</small>
            <input type="text" id="gdMotivo" placeholder="ex.: o sopro do dragão" autocomplete="off"></label>
          <p class="gd-recado" id="gdRecado" hidden></p>
          <div class="ga-modal-acoes"><button type="button" class="ga-btn-principal" id="gdPedir">🎲 Pedir o teste</button></div>
        </div>
        <div class="gd-bloco">
          <p class="gd-bloco-tit">3 · Respostas <button type="button" class="gd-link gd-limpar" data-gd-limpar>🧹 limpar tudo</button></p>
          <div id="gdRespostas">${htmlRespostas()}</div>
        </div>
      </div>
     </div>`;
  }

  function enviarClima(el, normal) {
    const recado = el.querySelector('#gdRecadoClima');
    const dizer = t => { recado.hidden = !t; recado.textContent = t || ''; };
    const marcados = Array.from(el.querySelectorAll('[data-gd-alvo]:checked'));
    if (!marcados.length) return dizer('Marque, no bloco 1, quem recebe.');
    const marcado = el.querySelector('input[name="gdNivel"]:checked');
    const nivel = normal ? 1 : (marcado ? parseInt(marcado.value, 10) || 0 : 1);
    const previa = normal ? '' : el.querySelector('#gdPrevia').value;
    const b = db(); if (!b) return dizer('Sem conexão com a mesa.');
    const patch = {};
    //  o bloco da direita é o "geral" dos marcados: tudo nesse nível (apaga o de cada condição)
    marcados.forEach(cb => {
      patch[cb.dataset.uid + '/' + idClima(cb.value)] = registroClima(cb.dataset.uid, cb.value, cb.dataset.nome, nivel, previa, null);
    });
    b.ref(base()).update(patch)
      .then(() => dizer(normal ? 'De volta ao normal.' : 'Enviado: nível ' + nivel + (previa ? ' com prévia' : '') + '.'))
      .catch(err => dizer('O banco recusou: ' + (err && err.message)));
  }

  //  🐉 o pedido pronto do painel da vez (37b): o passo 2 preenchido; o foco
  //  vai para o que falta (a CD que o livro não deu, ou quem rola)
  function preencher(overlay, pre) {
    const sel = overlay.querySelector('#gdTeste'), cd = overlay.querySelector('#gdCd'), mo = overlay.querySelector('#gdMotivo');
    if (sel && pre.teste && Array.from(sel.options).some(o => o.value === pre.teste)) sel.value = pre.teste;
    if (cd && typeof pre.cd === 'number' && pre.cd >= 0) cd.value = String(pre.cd);
    if (mo && pre.motivo) mo.value = String(pre.motivo).slice(0, 120);
    const ids = (pre.alvos || []).map(String);
    overlay.querySelectorAll('[data-gd-alvo]').forEach(cb => { if (ids.indexOf(cb.value) >= 0) cb.checked = true; });
    overlay._sugestao = pre.sugestao ? { motivo: mo ? mo.value.trim().slice(0, 120) : '', campos: pre.sugestao, de: String(pre.de || pre.motivo || '').slice(0, 80),
      aoPedir: typeof pre.aoPedir === 'function' ? pre.aoPedir : null } : null;
    const rec = overlay.querySelector('#gdRecado');
    if (rec && pre.nota) { rec.hidden = false; rec.textContent = String(pre.nota).slice(0, 300); }
    const alvo = (cd && !cd.value && cd) || (!overlay.querySelector('[data-gd-alvo]:checked') && overlay.querySelector('[data-gd-alvo]')) || overlay.querySelector('#gdPedir');
    if (alvo) { alvo.focus(); if (alvo.scrollIntoView) alvo.scrollIntoView({ block: 'nearest' }); }
  }

  //  Os cliques do controlador, onde quer que ele esteja desenhado (hoje: o modal).
  function ligarControlador(el) {
    const rascunho = e => { const l = e.target.closest && e.target.closest('.gd-lote'); if (l && e.target.matches('.gd-aplicar input, .gd-aplicar select')) guardarRascunho(l); };
    el.addEventListener('input', rascunho);
    el.addEventListener('change', rascunho);
    el.addEventListener('click', e => {
      const todos = e.target.closest('[data-gd-todos]');
      if (todos) { el.querySelectorAll('[data-gd-alvo]').forEach(cb => { cb.checked = !!todos.dataset.gdTodos; }); return; }
      if (e.target.closest('#gdPedir')) return pedir(el);
      const vv = e.target.closest('[data-gd-vivo]');
      if (vv) {
        const fichas = vv.dataset.gdVivo === '*' ? alvosDaMesa().map(f => ({ uid: f.dono, id: f.id, nome: f.nome })) : [fichaDoAlvo(vv.dataset.ficha)].filter(Boolean);
        return nivelAoVivo(fichas, parseInt(vv.dataset.nivel, 10) || 0, false, vv.dataset.cond || '');
      }
      const sp = e.target.closest('[data-gd-vivo-sem-previa]');
      if (sp) return nivelAoVivo([fichaDoAlvo(sp.dataset.ficha)].filter(Boolean), null, true);
      const cl = e.target.closest('[data-gd-clima]');
      if (cl) return enviarClima(el, cl.dataset.gdClima === 'normal');
      const cn = e.target.closest('[data-gd-cancelar]'), cl1 = e.target.closest('[data-gd-cancelar-lote]');
      if (cn) { cn.disabled = true; const p = cn.dataset.gdCancelar.split('/'); return void cancelarPedido(p[0], p[1]).then(avisar); }
      if (cl1) { cl1.disabled = true; return void cancelarLote(cl1.dataset.gdCancelarLote).then(avisar); }
      const ap = e.target.closest('[data-gd-aplicar]');
      if (ap) {
        const deNovo = ap.dataset.gdTodosDeNovo === '1';
        if (deNovo && !window.confirm('Mandar o dano e a condição de novo a TODOS que rolaram, até a quem já recebeu?')) return;
        return aplicarLote(ap.closest('.gd-lote'), ap.dataset.gdAplicar, deNovo);
      }
      if (e.target.closest('[data-gd-limpar]')) {
        const lp = patchDeLimpar(todas);
        if (!window.confirm('Apagar todos os pedidos e respostas desta mesa? (As fichas não mudam; a intensidade volta ao normal.)' +
          (lp.xps ? '\n\nO ⭐ XP que ainda não chegou à ficha (' + lp.xps + ') fica: entra quando o jogador abrir o site.' : ''))) return;
        const b = db();
        if (b) b.ref('mesas/' + sala()).update(lp.patch)
          .catch(err => console.warn('[disparos] limpar:', err && err.message));
      }
    });
  }

  //  O botão do passo 3: aplicar · aplicar só a quem faltou · mandar de novo a todos
  function botoesAplicar(l) {
    const ja = l.aplicados.length || Object.keys(feitos[l.id] || {}).length, faltam = quemFalta(l);
    const bt = (rot, forte, deNovo) => '<button type="button" class="gd-btn' + (forte ? ' gd-btn--forte' : '') + '" data-gd-aplicar="' + esc(l.id) + '"' + (deNovo ? ' data-gd-todos-de-novo="1"' : '') + '>' + rot + '</button>';
    if (!ja) return bt('Aplicar', true);
    return (faltam.length ? bt('Aplicar a quem faltou (' + esc(faltam.map(d => d.fichaNome || 'ficha').join(', ').slice(0, 60)) + ')', true)
      : '<span class="gd-mini">✔ Todos que rolaram já receberam.</span>') + bt('↻ De novo a todos', false, true);
  }

  //  A ABINHA da coluna é só o botão que chama: o controlador em si abre
  //  no MEIO da tela (27/11/2026, pedido dele — o formulário não cabia na
  //  coluna). O selinho conta quantos pedidos ainda esperam o jogador rolar.
  function esperando() {
    let n = 0;
    lotes().forEach(l => l.itens.forEach(d => { if (!(d.resposta && typeof d.resposta.total === 'number') && recente(d)) n++; }));
    return n;
  }
  function pintarPainel() {
    if (!mando()) { if (painelCtl && painelCtl.parentNode) painelCtl.remove(); return; }
    if (!painelCtl) {
      painelCtl = document.createElement('button');
      painelCtl.type = 'button';
      painelCtl.id = 'gaControlador';
      painelCtl.className = 'ga-lanc ga-lanc--ctl';
      painelCtl.title = 'Pedir testes aos jogadores, aplicar dano/condição e mexer na intensidade das condições';
      painelCtl.addEventListener('click', abrirControlador);
    }
    if (!painelCtl.parentNode) {
      const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : document.body;
      const depois = document.getElementById('gaEfeitosLanc') || document.getElementById('gaRolagens');
      if (depois && depois.parentNode === col) col.insertBefore(painelCtl, depois); else col.appendChild(painelCtl);
    }
    const n = esperando();
    const html = '<span class="ga-lanc-ico" aria-hidden="true">🎯</span><span class="ga-lanc-tit">Controlador</span>' +
      (n ? '<span class="ga-lanc-selo" title="Pedidos esperando o jogador rolar">' + n + '</span>' : '') +
      '<span class="ga-lanc-abre" aria-hidden="true">⤢</span>';
    if (painelCtl.innerHTML !== html) painelCtl.innerHTML = html;
  }
  ouvintes.push(pintarPainel);

  //  `pre` (37b): { teste: 'pericia:reflexos', cd, motivo, alvos: [fichaId], nota,
  //  de: 'Mantícora — Espinhos', sugestao: { dano, tipo, falhou, passou, cond, condQuem } }.
  //  O clique da abinha da coluna também chega aqui (com o evento): esse não conta.
  function abrirControlador(pre) {
    if (!window.GA_abrirModal) return;
    if (pre && (pre.target || pre.type || typeof pre !== 'object')) pre = null;
    if (!mando()) {
      window.GA_abrirModal(`<div class="ga-modal-cab"><span>🎯 Controlador do mestre</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
        <p class="gd-vazio">O controlador manda pedidos para a tela dos jogadores, então ele precisa de uma campanha
        aberta (o endereço com <code>?mesa=</code>) e de você entrar na conta como mestre ou auxiliar dela.</p>`);
      return;
    }
    //  a ficha de um jogador mudou (pôs ou tirou condição): o painel 🌡 ao vivo
    //  redesenha na hora — liga uma vez só
    if (!ouveFicha && window.GA_Ficha && window.GA_Ficha.aoMudar) { ouveFicha = true; window.GA_Ficha.aoMudar(avisar); }
    const overlay = window.GA_abrirModal(`
      <div class="ga-modal-cab"><span>🎯 Controlador do mestre</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      ${htmlControlador()}`);
    const caixaModal = overlay.querySelector('.ga-modal');
    if (caixaModal) caixaModal.classList.add('gd-modal');
    ligarControlador(overlay);
    if (pre) preencher(overlay, pre);

    //  as respostas e os 🌡 chegam sozinhos (o modal fica aberto enquanto os
    //  jogadores rolam); a lista de quem rola, se uma ficha nova chegar,
    //  redesenha mantendo o que estava marcado
    let assin = alvosDaMesa().map(f => f.id + ':' + (f.nome || '')).join(',');
    const repintar = () => {
      if (!overlay.isConnected) {
        const i = ouvintes.indexOf(repintar); if (i >= 0) ouvintes.splice(i, 1);
        clearInterval(relogio); return;
      }
      const alvos = alvosDaMesa(), nova = alvos.map(f => f.id + ':' + (f.nome || '')).join(',');
      const bloco = overlay.querySelector('[data-gd-bloco-alvos]');
      if (nova !== assin && bloco && !bloco.contains(document.activeElement)) {
        assin = nova;
        const marcados = new Set(Array.from(overlay.querySelectorAll('[data-gd-alvo]:checked')).map(cb => cb.value));
        const tmp = document.createElement('div'); tmp.innerHTML = htmlControlador();
        const novoBloco = tmp.querySelector('[data-gd-bloco-alvos]');
        if (novoBloco) { bloco.replaceWith(novoBloco); novoBloco.querySelectorAll('[data-gd-alvo]').forEach(cb => { if (marcados.has(cb.value)) cb.checked = true; }); }
      }
      const resp = overlay.querySelector('#gdRespostas');
      if (resp && !resp.contains(document.activeElement)) resp.innerHTML = htmlRespostas();
      const vivo = overlay.querySelector('#gdAoVivo');
      //  aqui só há botões (nada sendo digitado): redesenha sempre, e devolve o foco ao mesmo botão
      if (vivo) {
        const h = htmlAoVivo();
        if (vivo.innerHTML !== h) {
          const fo = vivo.contains(document.activeElement) ? document.activeElement : null;
          const chave = fo && fo.dataset ? [fo.dataset.gdVivo, fo.dataset.nivel, fo.dataset.gdVivoSemPrevia, fo.dataset.ficha, fo.dataset.cond] : null;
          vivo.innerHTML = h;
          if (chave) {
            const igual = Array.from(vivo.querySelectorAll('button')).find(b => b.dataset.gdVivo === chave[0] && b.dataset.nivel === chave[1] && b.dataset.gdVivoSemPrevia === chave[2] && b.dataset.ficha === chave[3] && b.dataset.cond === chave[4]);
            if (igual) igual.focus({ preventScroll: true });
          }
        }
      }
      overlay.querySelectorAll('[data-gd-nivel-de]').forEach(s => {
        const c = climaDe(s.dataset.gdNivelDe, s.dataset.ficha);
        s.textContent = c ? '🌡 ' + c.nivel + (c.niveis ? ' · por condição' : '') + (c.previa ? ' · prévia' : '') : '🌡 1';
      });
    };
    ouvintes.push(repintar);
    const relogio = setInterval(repintar, 3000);
  }

  function pedir(overlay) {
    const recado = overlay.querySelector('#gdRecado');
    const dizer = t => { recado.hidden = !t; recado.textContent = t || ''; };
    const marcados = Array.from(overlay.querySelectorAll('[data-gd-alvo]:checked'));
    const teste = acharTeste(overlay.querySelector('#gdTeste').value);
    const cdTxt = overlay.querySelector('#gdCd').value.trim();
    const cd = cdTxt === '' ? null : parseInt(cdTxt, 10);
    if (!marcados.length) return dizer('Marque quem vai rolar.');
    if (!teste) return dizer('Escolha a perícia ou o atributo.');
    if (cdTxt !== '' && (isNaN(cd) || cd < 0)) return dizer('A CD precisa ser um número.');
    const revelar = overlay.querySelector('#gdRevelar').checked;
    const motivo = overlay.querySelector('#gdMotivo').value.trim().slice(0, 120);
    const b = db(); if (!b) return dizer('Sem conexão com a mesa.');
    const lote = novoId();
    const sg = overlay._sugestao;
    if (sg && motivo === sg.motivo) {
      sugestoes[lote] = Object.assign({}, sg.campos, { de: sg.de });
      //  ⟳ (37c) o painel da vez marca o uso da habilidade quando o teste sai —
      //  uma vez só: o segundo pedido (outro grupo no mesmo sopro) é o mesmo uso
      const ao = sg.aoPedir; sg.aoPedir = null;
      if (typeof ao === 'function') { try { ao(); } catch (e) {} }
    }
    const patch = {}, avisos = [];
    marcados.forEach(cb => {
      const id = novoId();
      avisos.push({ uid: cb.dataset.uid, fichaId: cb.value, fichaNome: cb.dataset.nome, id: id, tipo: teste.tipo, chave: teste.chave, cd: (revelar && cd != null) ? cd : null, lote: lote });
      patch['disparos/' + cb.dataset.uid + '/' + id] = {
        tipo: 'rolagem', de: meuUid(), deNome: meuNome(), em: carimbo(), lote: lote,
        fichaId: cb.value, fichaNome: cb.dataset.nome,
        alvo: { tipo: teste.tipo, chave: teste.chave, rotulo: teste.rotulo },
        motivo: motivo, cd: (revelar && cd != null) ? cd : null,
      };
      if (cd != null) patch['disparosCd/' + id] = { cd: cd };
    });
    dizer('');
    b.ref('mesas/' + sala()).update(patch)
      .then(() => { dizer('Pedido enviado — as respostas aparecem abaixo conforme cada um rola.'); avisos.forEach(avisarTeste); })
      .catch(err => dizer('Não deu para enviar: ' + (err && err.message)));
  }

  //  O dano é rolado UMA vez para o grupo (é assim que o efeito em área
  //  funciona na mesa) e repartido: total, metade (para baixo) ou nada,
  //  conforme quem passou ou falhou. A condição vai só para quem falhou.
  //  (12/12/2026, ideia 50) quem rolou DEPOIS do "Aplicar" ficava de fora, e
  //  aplicar de novo mandava o dano outra vez a todos. Agora o segundo clique vai
  //  só para quem faltou, com o MESMO dano já rolado (é um efeito só).
  const feitos = {}, rolados = {};       // lote → fichas já tratadas · lote → o dano rolado
  const quemRolou = l => l.itens.filter(d => d.resposta && typeof d.resposta.total === 'number');
  const quemFalta = l => quemRolou(l).filter(d => !(feitos[l.id] && feitos[l.id][d.fichaId]) && !l.aplicados.some(a => a.fichaId === d.fichaId));
  function aplicarLote(el, loteId, todos) {
    if (!el) return;
    const l = lotes().find(x => x.id === loteId);
    if (!l) return;
    const alvos = todos ? quemRolou(l) : quemFalta(l);
    const danoTxt = (el.querySelector('[data-gd-dano]').value || '').trim();
    const tipo = el.querySelector('[data-gd-tipo]').value;
    const fFalhou = parseFloat(el.querySelector('[data-gd-falhou]').value);
    const fPassou = parseFloat(el.querySelector('[data-gd-passou]').value);
    const condicao = el.querySelector('[data-gd-cond]').value;
    const condTodos = el.querySelector('[data-gd-cond-quem]').value === 'todos';
    const turnoDado = (el.querySelector('[data-gd-turno-dado]').value || '').trim();
    const turnos = Math.max(0, parseInt(el.querySelector('[data-gd-turnos]').value, 10) || 0);
    if (turnoDado && window.GA_Dados) { try { window.GA_Dados.avaliar(turnoDado); } catch (e) { window.alert('Dano por turno inválido: ' + (e && e.message)); return; } }
    let dano = 0, danoRot = '';
    if (danoTxt) {
      const ja = !todos && rolados[l.id];
      if (/^\d+$/.test(danoTxt)) dano = parseInt(danoTxt, 10);
      else if (ja && ja.txt === danoTxt) dano = ja.total;
      else if (window.GA_Dados) {
        try { const r = window.GA_Dados.avaliar(danoTxt); dano = Math.max(0, Math.round(r.total)); danoRot = danoTxt + ' = ' + dano; rolados[l.id] = { txt: danoTxt, total: dano }; }
        catch (e) { window.alert('Dano inválido: ' + (e && e.message)); return; }
      }
    }
    if (!dano && !condicao) return;
    const motivo = (l.itens[0] && l.itens[0].motivo) || ((l.itens[0] && l.itens[0].alvo && l.itens[0].alvo.rotulo) || '');
    const cd = cdDe(l.itens[0] || {});
    const patch = {};
    alvos.forEach(d => {                                        // quem não rolou fica de fora
      const r = d.resposta;
      const passou = cd != null && passa(r.total, r.d20, cd);
      const fator = passou ? fPassou : fFalhou;
      const acao = { porQue: motivo };
      if (dano && fator > 0) { acao.dano = Math.floor(dano * fator); if (tipo) acao.tipoDano = tipo; if (fator === 0.5) acao.meiaDe = dano; }
      if (condicao && (condTodos || !passou)) {
        acao.condicao = condicao;
        if (turnoDado) acao.condTurno = { dado: turnoDado, turnos: turnos };
      }
      if (!acao.dano && !acao.condicao) return;
      const id = novoId();
      patch[d.uid + '/' + id] = { tipo: 'aplicar', de: meuUid(), deNome: meuNome(), em: carimbo(), lote: l.id,
        fichaId: d.fichaId, fichaNome: d.fichaNome, acao: acao };
    });
    if (!Object.keys(patch).length) { window.alert('Ninguém para aplicar: espere os jogadores rolarem.'); return; }
    const b = db(); if (!b) return;
    const foi = feitos[l.id] = feitos[l.id] || {};
    alvos.forEach(d => { foi[d.fichaId] = true; });
    b.ref(base()).update(patch)
      .then(() => { if (danoRot) { try { window.GA_Rolagens && window.GA_Rolagens.publicar({ criatura: '💥 ' + (motivo || 'Dano'), pericia: tipo || '', formula: esc(danoRot), tipo: 'disparo' }); } catch (e) {} } })
      .catch(err => { alvos.forEach(d => { delete foi[d.fichaId]; }); console.warn('[disparos] aplicar:', err && err.message); avisar(); });
  }

  // ═══ 🐉 O GOLPE DE UMA CRIATURA NUM JOGADOR (37a, 11/12/2026) ══════
  //  O ⚔ "e aplicar" do painel da vez da criatura acertou um jogador: a
  //  ficha deste aparelho aplica na hora (o mestre que joga com a própria);
  //  a de outro jogador recebe na caixa dele e confere a RD — o mesmo
  //  caminho do ⚔ Atacar e aplicar do Owlbear. `f` é uma linha do
  //  GA_Ficha.grupo(). Devolve o recado ('' se não deu para mandar).
  function mandarAplicar(f, acao, lote) {
    if (!f || !f.id || !acao) return '';
    const F = window.GA_Ficha;
    if (f.minha && F && F.ehDaqui && F.ehDaqui(f.id) && F.aplicarDeFora) {
      const m = F.aplicarDeFora(f.id, acao);
      return m ? (f.nome || 'a ficha') + ': ' + m : '';
    }
    const b = db();
    if (!b || !mando() || !f.dono) return '';
    b.ref(base() + '/' + f.dono + '/' + novoId()).set({
      tipo: 'aplicar', de: meuUid(), deNome: meuNome().slice(0, 80), em: carimbo(), lote: String(lote || 'vez').slice(0, 40),
      fichaId: String(f.id), fichaNome: String(f.nome || '').slice(0, 80), acao: acao,
    }).catch(e => console.warn('[disparos] golpe da criatura:', e && e.message));
    return (f.nome || 'a ficha') + ': enviado' + (acao.dano ? ' (o jogador confere o dano' + (acao.tipoDano ? ' de ' + acao.tipoDano : '') + ' e a RD)' : '');
  }

  // ═══ 🎯 O TESTE COM CONSEQUÊNCIA, PEDIDO PRONTO (17/12/2026) ═══════
  //  Nasceu no ⚡ resolver do Owlbear (02/12) e agora serve também o «Mirar» do
  //  card da criatura: o jogador recebe o pop-up de sempre, com a CD à vista,
  //  rola com o bônus da ficha dele, e a própria ficha aplica o que vier.
  //  `x`: { teste, cd, porQue, lote, falha, passa }, e `falha`/`passa` dizem o
  //  que cada resultado traz: { dano, tipoDano, condicao, pm }. O dano chega
  //  como SUGESTÃO (ele confere a RD). Devolve { id, txt } ou null.
  function consequencia(c) {
    const n = v => Math.max(0, Math.min(9999, Math.round(Number(v) || 0))), o = {};
    if (c && n(c.dano)) { o.dano = n(c.dano); if (c.tipoDano) o.tipoDano = String(c.tipoDano).slice(0, 30); }
    if (c && c.condicao) o.condicao = String(c.condicao).slice(0, 40);
    if (c && n(c.pm)) o.pm = n(c.pm);
    return Object.keys(o).length ? o : null;
  }
  const textoDaConsequencia = c => !c ? 'nada' : [c.dano ? c.dano + ' de dano' + (c.tipoDano ? ' de ' + c.tipoDano : '') : '', c.condicao || '', c.pm ? '−' + c.pm + ' PM' : ''].filter(Boolean).join(' e ');
  function pedirTeste(f, x) {
    const b = db(), t = x && Object.prototype.hasOwnProperty.call(RESIST, x.teste) ? x.teste : '';
    if (!b || !mando() || !f || !f.id || !f.dono || !t) return null;
    const cd = Math.max(1, Math.min(99, Math.round(Number(x.cd) || 0))), sf = consequencia(x.falha), sp = consequencia(x.passa), porQue = String(x.porQue || 'Teste').slice(0, 60);
    const passou = sp ? (sf && sp.dano && !sp.condicao && !sp.pm ? String(sp.dano) : textoDaConsequencia(sp)) : sf && !sf.dano && sf.condicao ? 'sem ' + sf.condicao : 'nada';
    const id = novoId(), d = {
      tipo: 'rolagem', de: meuUid(), deNome: meuNome().slice(0, 80), em: carimbo(),
      lote: String(x.lote || novoId()).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40),
      fichaId: String(f.id), fichaNome: String(f.nome || '').slice(0, 80),
      alvo: { tipo: 'pericia', chave: t, rotulo: RESIST[t] }, cd: cd,
      motivo: (porQue + ' — falhou: ' + (sf ? textoDaConsequencia(sf) : 'o efeito') + ' · passou: ' + passou).slice(0, 160), porQue: porQue,
    };
    if (sf) d.seFalhar = sf;
    if (sp) d.sePassar = sp;
    b.ref(base() + '/' + f.dono + '/' + id).set(d)
      //  ⚡ (15/12/2026, ideia 36) os aliados com reação ficam sabendo do teste
      .then(() => avisarTeste({ uid: f.dono, fichaId: f.id, fichaNome: f.nome, id: id, tipo: 'pericia', chave: t, cd: cd, lote: d.lote }))
      .catch(e => console.warn('[disparos] teste:', e && e.message));
    return { id: id, txt: RESIST[t] + ' CD ' + cd };
  }

  // ═══ ⭐ O XP DO MESTRE (08/12/2026, ideia 6) ══════════════════════
  //  Quem dá é o 👥 Grupo (js/grupo.js); a conta (ND × 1.000, dividido…) é
  //  dele. Aqui só o caminho: uma linha por ficha na caixa do dono, com o
  //  XP já dividido; a ficha soma no caderno do XP quando abrir (aplicarDeFora).
  function darXp(lista, porQue) {
    const b = db();
    if (!b || !mando()) return Promise.resolve(false);
    const patch = {};
    (lista || []).forEach(x => {
      const xp = Math.min(200000, Math.round(Number(x && x.xp) || 0));
      if (!x || !x.uid || !x.fichaId || xp < 1) return;
      patch[x.uid + '/' + novoId()] = { tipo: 'aplicar', de: meuUid(), deNome: meuNome(), em: carimbo(),
        fichaId: String(x.fichaId), fichaNome: String(x.fichaNome || '').slice(0, 80),
        acao: { xp: xp, porQue: String(porQue || '').slice(0, 60) } };
    });
    if (!Object.keys(patch).length) return Promise.resolve(false);
    return b.ref(base()).update(patch).then(() => true, e => { console.warn('[disparos] xp:', e && e.message); return false; });
  }
  //  o que o mestre já deu: entrou na ficha, ou espera o jogador abrir o site
  function xpDados() {
    const out = [];
    Object.keys(todas).forEach(uid => Object.keys(todas[uid] || {}).forEach(id => {
      const d = todas[uid][id];
      if (temXp(d)) out.push({ id: id, uid: uid, fichaId: d.fichaId || '', fichaNome: d.fichaNome || '', xp: Number(d.acao.xp), porQue: d.acao.porQue || '',
        em: typeof d.em === 'number' ? d.em : 0, aplicado: !!d.aplicado, msg: (d.aplicado && d.aplicado.msg) || '' });
    }));
    return out.sort((a, b) => b.em - a.em);
  }
  //  🧹 o que o "limpar tudo" do controlador apaga: tudo, menos o ⭐ XP que
  //  ainda não entrou na ficha (o caminho de cada um, para não levar a caixa inteira)
  function patchDeLimpar(t) {
    const fica = [], patch = { disparosCd: null };
    Object.keys(t || {}).forEach(u => Object.keys(t[u] || {}).forEach(i => { if (xpPendente(t[u][i])) fica.push(u + '/' + i); }));
    if (!fica.length) patch.disparos = null;
    else Object.keys(t).forEach(u => Object.keys(t[u] || {}).forEach(i => { if (fica.indexOf(u + '/' + i) < 0) patch['disparos/' + u + '/' + i] = null; }));
    return { patch: patch, xps: fica.length };
  }
  //  ↩ desistir do XP que ainda não entrou (o que entrou, o jogador desfaz no caderno)
  function cancelarXp(uid, id) {
    const b = db();
    if (!b || !mando()) return Promise.resolve(false);
    return b.ref(base() + '/' + uid + '/' + id).transaction(d => (d && xpPendente(d) ? null : undefined))
      .then(r => !!(r && r.committed), e => { console.warn('[disparos] cancelar xp:', e && e.message); return false; });
  }

  // ═══ ✨ AJUDAR UM ALIADO (o disparo do jogador) ═══════════════════
  //  Os alvos saem da lista de iniciativa (que todo membro lê): quem é
  //  jogador e tem a ficha amarrada. A ficha dos outros o jogador não lê —
  //  e nem precisa: manda para a caixa do aliado, que aceita lá.
  //  (17/12/2026) E do elenco da campanha (js/tesouro.js): fora do combate não
  //  havia ninguém na lista, e a cura depois da luta não tinha para onde ir.
  function aliados() {
    const F = window.GA_Ficha, T = window.GA_Tesouro, daqui = id => !!(F && F.ehDaqui && F.ehDaqui(id)), tem = {};
    const luta = (window.GA_Iniciativa && window.GA_Iniciativa.combatentes) ? window.GA_Iniciativa.combatentes() : [];
    const lista = luta.filter(c => c.tipo === 'jogador' && c.fichaId && (c.uid || daqui(c.fichaId)));
    lista.forEach(c => { tem[c.fichaId] = 1; });
    return lista.concat((T && T.elenco ? T.elenco() : []).filter(c => !tem[c.fichaId]));
  }
  //  🤝 (17/12/2026) manda a ajuda para a caixa do amigo: { cura, curaExpr, pvTemp,
  //  efeito, porQue, nota }. `deNome` é o personagem que ajudou. Devolve uma
  //  promessa com o erro ('' se foi)
  function ajudar(a, acao, deNome) {
    const b = db();
    if (!b || !escreve()) return Promise.resolve('entre na mesa (podendo escrever) para mandar a ajuda');
    if (!a || !a.uid || !a.fichaId) return Promise.resolve('não achei o dono dessa ficha na mesa');
    return b.ref(base() + '/' + a.uid + '/' + novoId()).set({ tipo: 'efeito', de: meuUid(), deNome: String(deNome || meuNome()).slice(0, 80), em: carimbo(),
      fichaId: a.fichaId, fichaNome: String(a.nome || '').slice(0, 80), acao: acao })
      .then(() => '', e => 'o banco recusou: ' + ((e && e.message) || 'erro'));
  }
  function abrirAjuda() {
    if (!window.GA_abrirModal) return;
    const lista = aliados();
    const podeAgora = escreve();
    const overlay = window.GA_abrirModal(`
      <div class="ga-modal-cab"><span>✨ Ajudar um aliado</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <div class="gd-ctl">
        ${!podeAgora ? '<p class="gd-vazio">Entre na conta e na mesa (como jogador) para mandar ajuda.</p>' : !lista.length
          ? '<p class="gd-vazio">Os aliados são as fichas desta campanha: ninguém mais tem uma ficha ativa nela.</p>' : `
        <div class="gd-bloco">
          <p class="gd-bloco-tit">Para quem</p>
          <select id="gdAliado">${lista.map(c => `<option value="${esc(c.uid + '|' + c.fichaId)}" data-nome="${esc(c.nome)}">${esc(c.nome)}</option>`).join('')}</select>
        </div>
        <div class="gd-bloco">
          <p class="gd-bloco-tit">O quê</p>
          <label>De onde vem <small>(a magia, o poder…)</small>
            <input type="text" id="gdFonte" list="gdMagiasLista" placeholder="digite ou escolha da lista" autocomplete="off"></label>
          <datalist id="gdMagiasLista">${(window.GA_MAGIAS || []).map(m => `<option value="${esc(m.nome)}">`).join('')}</datalist>
          <div class="gd-teste">
            <label class="gd-check"><input type="radio" name="gdQue" value="cura" checked> 💚 cura</label>
            <label class="gd-check"><input type="radio" name="gdQue" value="temp"> ❤ PV temporários</label>
            <label class="gd-check"><input type="radio" name="gdQue" value="bonus"> ✨ bônus</label>
          </div>
          <div class="gd-teste" data-gd-se="cura">
            <label>Quanto cura <input type="text" id="gdCura" placeholder="ex.: 2d8+2" autocomplete="off"></label>
          </div>
          <div class="gd-teste" data-gd-se="temp" hidden>
            <label>Quantos <input type="text" id="gdTemp" placeholder="ex.: 10 ou 2d10" autocomplete="off"></label>
          </div>
          <div class="gd-teste" data-gd-se="bonus" hidden>
            <label>Valor <input type="number" id="gdValor" value="1" step="1" inputmode="numeric"></label>
            <label>Em <select id="gdAlcance"><option value="tudo">perícias, ataque e dano</option><option value="pericias">perícias</option><option value="ataquedano">ataque e dano</option><option value="defesa">Defesa</option></select></label>
            <label>Por <select id="gdDuracao"><option value="cena">cena</option><option value="rodadas">rodadas</option><option value="dia">1 dia</option><option value="outro">outro</option></select></label>
          </div>
          <p class="gd-recado" id="gdRecado" hidden></p>
          <div class="ga-modal-acoes"><button type="button" class="ga-btn-principal" id="gdMandar">✨ Mandar</button></div>
        </div>`}
      </div>`);
    //  📦 as sugestões de magia vêm da base, que chega depois da página (pacote
    //  "regras", 09/12/2026): aberto antes, a lista se enche quando ela chega
    const dl = overlay.querySelector('#gdMagiasLista');
    if (dl && !dl.children.length && window.GA_Pacotes && !window.GA_Pacotes.pronto('regras')) {
      window.GA_Pacotes.depois('regras', () => {
        if (dl.isConnected) dl.innerHTML = (window.GA_MAGIAS || []).map(m => `<option value="${esc(m.nome)}">`).join('');
      });
    }
    overlay.addEventListener('change', e => {
      if (e.target.name !== 'gdQue') return;
      overlay.querySelectorAll('[data-gd-se]').forEach(x => { x.hidden = x.dataset.gdSe !== e.target.value; });
    });
    overlay.addEventListener('click', e => {
      if (!e.target.closest('#gdMandar')) return;
      const recado = overlay.querySelector('#gdRecado');
      const dizer = t => { recado.hidden = !t; recado.textContent = t || ''; };
      const sel = overlay.querySelector('#gdAliado');
      const [uid, fichaId] = String(sel.value || '').split('|');
      const nomeAliado = sel.selectedOptions[0] ? sel.selectedOptions[0].dataset.nome : '';
      const fonte = overlay.querySelector('#gdFonte').value.trim().slice(0, 80);
      const que = (overlay.querySelector('input[name="gdQue"]:checked') || {}).value;
      const acao = { porQue: fonte };
      if (que === 'cura' || que === 'temp') {
        const expr = overlay.querySelector(que === 'cura' ? '#gdCura' : '#gdTemp').value.trim();
        if (!expr) return dizer((que === 'cura' ? 'Quanto cura?' : 'Quantos PV temporários?') + ' (um número ou um dado, ex.: 2d8+2)');
        let total = 0;
        if (/^\d+$/.test(expr)) total = parseInt(expr, 10);
        else {
          try { total = Math.max(0, Math.round(window.GA_Dados.avaliar(expr).total)); }
          catch (err) { return dizer('Não entendi o dado: ' + (err && err.message)); }
        }
        if (!total) return dizer(que === 'cura' ? 'A cura saiu 0.' : 'Saiu 0.');
        if (que === 'cura') { acao.cura = total; acao.curaExpr = expr; } else acao.pvTemp = total;
      } else {
        const valor = parseInt(overlay.querySelector('#gdValor').value, 10) || 0;
        if (!valor) return dizer('O bônus precisa de um valor.');
        acao.efeito = { fonte: fonte || 'ajuda', valor: valor,
          alcance: overlay.querySelector('#gdAlcance').value, duracao: overlay.querySelector('#gdDuracao').value };
      }
      ajudar({ uid: uid, fichaId: fichaId, nome: nomeAliado }, acao).then(err => {
        if (err) return dizer(err.charAt(0).toUpperCase() + err.slice(1) + '.');
        dizer('Mandado para ' + nomeAliado + ' — ' + textoDaAcao(acao) + '. Entra na ficha quando aceitarem.');
        try { if (acao.cura && window.GA_Rolagens) window.GA_Rolagens.publicar({ criatura: '💚 ' + (fonte || 'Cura'), pericia: nomeAliado, formula: esc(acao.curaExpr) + ' = <strong>' + acao.cura + '</strong>', tipo: 'disparo' }); } catch (e) {}
      });
    });
  }

  // ═══ INÍCIO ═══════════════════════════════════════════════════════
  window.GA_Disparos = {
    abrirControlador: abrirControlador,
    mandarAplicar: mandarAplicar, pedirTeste: pedirTeste, cancelarLote: cancelarLote,
    _cancelar: { oQue: oQueCancelar, um: cancelarPedido, por: t => { todas = t || {}; }, html: () => htmlRespostas() },
    darXp: darXp, xpDados: xpDados, cancelarXp: cancelarXp,
    _xp: { temXp: temXp, xpPendente: xpPendente, patchDeLimpar: patchDeLimpar },
    _dano: { acaoDoTeste: acaoDoTeste, textoDaPrevia: textoDaPrevia, textoDoTeste: textoDoTeste, textoDaEspera: textoDaEspera, oQueVem: oQueVem,
      quemFalta: quemFalta, aplicarLote: aplicarLote, por: c => { caixa = c || {}; }, esperando: esperandoAqui, tratar: tratarMinhaCaixa },
    _teste: { passa: passa, passouNoTeste: passouNoTeste },   // para os testes: o 20/1 natural (p. 221)
    _climaDaCaixa: () => Object.keys(caixa).filter(k => k.indexOf('clima-') === 0).map(k => caixa[k]),
    abrirAjuda: abrirAjuda, aliados: aliados, ajudar: ajudar,      // 🤝 a magia que ajuda (js/ficha.js)
    _efeito: { popup: popupEfeito, texto: textoDaAcao },
    avisarTeste: avisarTeste,
    pilha: pilha,              // o convite do modo combate entra na mesma pilha (js/modo-combate.js)
    avisoBreve: avisoBreve,    // 🔆 o bônus que um amigo lançou na sua ficha (js/ficha.js)
    _reacao: { mandarAvisos: mandarAvisos, usarNoAliado: usarNoAliado, receberReacao: receberReacao, voltaDaReacao: voltaDaReacao,
      pendentes: lerPendentes, somar: reacoesDosAliados, popupAviso: popupAvisoReacao },
    podeControlar: mando,
    podeAjudar: escreve,
    aoMudar: fn => { if (typeof fn === 'function') ouvintes.push(fn); },
    //  para testes: o que o mestre vê agora
    _lotes: lotes,
    _sugestoes: sugestoes, _htmlRespostas: () => htmlRespostas(), _preencher: preencher, _pedir: pedir,
    //  🎲 para ver o pop-up de teste sem mesa (26/11/2026): GA_Disparos.demo() no console.
    //  Não grava nada no banco nem no log — só desenha o cartão e rola o dado.
    //  o quadro de dano + condição, só para ver (não grava nada; o 🛡 da
    //  condição só mexe se `fichaId` for uma ficha deste aparelho)
    demoAplicar: (fichaId) => mostrarAplicado('demo', { deNome: 'O mestre (demonstração)', fichaNome: 'Seu personagem', fichaId: fichaId || '' },
      { dano: 14, tipoDano: 'fogo', porQue: 'Bola de Fogo', condicao: 'Em Chamas' }, 'condição Em Chamas'),
    demo: (rotulo, cd) => popupRolagem('demo', { deNome: 'O mestre (demonstração)', alvo: { rotulo: rotulo || 'Percepção' },
      cd: typeof cd === 'number' ? cd : 15, motivo: 'Um barulho na caverna…', fichaNome: 'Seu personagem' }),
  };

  //  O GA_Mesa vem antes deste arquivo nas duas páginas, mas a segunda
  //  chance no DOMContentLoaded fica (ver [[defer-readystate-interactive]]).
  //  ⭐ a ficha chegou DEPOIS da caixa (a gaveta da conta baixou agora, outro
  //  aparelho): o XP que esperava por ela entra assim que ela aparece
  let fichaLigada = false, tXp = 0;
  function ligarFicha() {
    if (fichaLigada || !(window.GA_Ficha && window.GA_Ficha.aoMudar)) return;
    fichaLigada = true;
    window.GA_Ficha.aoMudar(() => {
      if (tXp) return;
      tXp = setTimeout(() => {
        tXp = 0;
        //  (12/12/2026) e o dano ou a condição que esperava a ficha chegar a este aparelho
        if (Object.keys(caixa).some(id => caixa[id] && caixa[id].tipo !== 'efeito' && !caixa[id].aplicado && !tratados.has(id) && !tratados.has('cons:' + id)
          && (xpPendente(caixa[id]) || caixa[id].tipo === 'aplicar'))) tratarMinhaCaixa();
        else pintarEspera();
      }, 400);
    });
  }
  function init(segunda) {
    if (window.GA_Mesa && window.GA_Mesa.aoMudar) {
      window.GA_Mesa.aoMudar(e => { mesa = e; ligar(); avisar(); pintarPainel(); ligarFicha(); });
      return;
    }
    if (!segunda && document.readyState !== 'complete') {
      document.addEventListener('DOMContentLoaded', () => init(true), { once: true });
    }
  }
  init();
})();
