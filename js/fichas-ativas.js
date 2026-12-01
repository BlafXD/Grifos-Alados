// ═══════════════════════════════════════════════════════════════════
//  FICHAS-ATIVAS.JS — quem está em jogo nesta mesa (01/12/2026, pedido
//  dele: as fichas que os jogadores fazem para testar enchiam o
//  Controlador, o Grupo e as outras ferramentas).
//  `mesas/<sala>/fichasInativas/<fichaId>` = true. A ficha NÃO é tocada:
//  continua na mesa, salva, e o dono joga com ela como sempre. Só sai das
//  listas das ferramentas. Quem marca é o mestre ou o auxiliar; todo
//  membro lê (para o "Entregar" dos jogadores também não a mostrar).
//  Sem a regra no banco, a marca vale só neste navegador e fica na fila:
//  no dia em que a regra chegar, ela sobe sozinha.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  let mesa = {}, ref = null, ligada = '', recusa = '';
  let est = { banco: {}, fila: {} };          // fila: id → true/false ainda não gravado no banco
  const ouvintes = [];
  const db = () => (window.GA_Mesa && window.GA_Mesa.db && window.GA_Mesa.db()) || null;
  const sala = () => mesa.mesaId || '';
  const uid = () => (mesa.usuario && mesa.usuario.uid) || '';
  const naMesa = () => !!(mesa.souMembro && sala() && db() && uid());
  const mando = () => naMesa() && !!mesa.transmite;
  const CH = s => 'grifosAlados.fichasInativas@' + s;
  const bom = id => !!id && !/[.#$\[\]\/]/.test(String(id));
  const avisar = () => ouvintes.forEach(f => { try { f(); } catch (e) { console.warn('[ativas]', e); } });
  const limpo = o => { const s = {}; Object.keys(o && typeof o === 'object' ? o : {}).forEach(k => { if (o[k] === true) s[k] = true; }); return s; };

  function ler(s) {
    try { const o = JSON.parse(localStorage.getItem(CH(s))) || {}; const f = {}; Object.keys(o.fila || {}).forEach(k => { if (typeof o.fila[k] === 'boolean') f[k] = o.fila[k]; }); return { banco: limpo(o.banco), fila: f }; }
    catch (e) { return { banco: {}, fila: {} }; }
  }
  const guardar = () => { if (sala()) window.GA_guardar(CH(sala()), JSON.stringify(est)); };
  const tem = (o, id) => Object.prototype.hasOwnProperty.call(o, id);
  const inativa = id => (tem(est.fila, id) ? est.fila[id] : tem(est.banco, id));
  const explicar = e => (/permission/i.test((e && (e.code || e.message)) || '')
    ? 'O banco recusou, então a marca vale só neste navegador. Cole as regras novas do Firebase no console e ela sobe sozinha.'
    : 'Sem conexão: a marca sobe quando ela voltar.');

  //  Marca uma ficha. Vale na hora aqui; o banco confirma depois.
  function marcar(id, fora) {
    if (!mando() || !bom(id)) return Promise.resolve(false);
    const s = sala();
    est.fila[id] = !!fora; guardar(); avisar();
    return gravar(s, { [id]: !!fora });
  }
  function gravar(s, quais) {
    const patch = {};
    Object.keys(quais).forEach(id => { patch[id] = quais[id] ? true : null; });
    return db().ref('mesas/' + s + '/fichasInativas').update(patch).then(() => {
      if (s !== sala()) return true;
      //  mudou de novo enquanto gravava? então essa ainda está na fila
      Object.keys(quais).forEach(id => {
        if (est.fila[id] === quais[id]) delete est.fila[id];
        if (quais[id]) est.banco[id] = true; else delete est.banco[id];
      });
      recusa = ''; guardar(); avisar();
      return true;
    }, e => { if (s === sala()) { recusa = explicar(e); avisar(); } return false; });
  }
  function ligar() {
    const k = naMesa() ? sala() + '|' + uid() : '';
    if (k === ligada) return;
    if (ref) ref.off();
    ref = null; ligada = k; recusa = ''; est = k ? ler(sala()) : { banco: {}, fila: {} };
    avisar();
    if (!k) return;
    const s = sala(), r = ref = db().ref('mesas/' + s + '/fichasInativas');
    let primeira = true;
    r.on('value', x => {
      if (ref !== r) return;
      est.banco = limpo(x.val()); guardar(); avisar();
      //  a fila sobe UMA vez, ao conectar: o próprio gravar dispara este aviso, e
      //  a recusa do banco também; sem a trava, um chamaria o outro para sempre
      if (primeira && mando() && Object.keys(est.fila).length) { primeira = false; gravar(s, Object.assign({}, est.fila)); }
      primeira = false;
    }, e => { if (ref === r && mando() && Object.keys(est.fila).length) { recusa = explicar(e); avisar(); } });
  }
  // ── ⇆ ARRASTAR DE UM LADO PARA O OUTRO (mouse; no toque há o botão) ──
  let levando = '';
  const perto = (e, s) => (e.target && e.target.closest ? e.target.closest(s) : null);
  const acender = l => document.querySelectorAll('[data-ativa-lado]').forEach(x => x.classList.toggle('fi-mesa-lado--alvo', x === l));
  document.addEventListener('dragstart', e => {
    const w = perto(e, '[data-ativa-arrasta]'); if (!w) return;
    levando = w.dataset.ativaArrasta;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', w.textContent.trim()); } catch (x) {}
  });
  document.addEventListener('dragover', e => { const l = levando && perto(e, '[data-ativa-lado]'); acender(l); if (l) e.preventDefault(); });
  document.addEventListener('drop', e => { const l = levando && perto(e, '[data-ativa-lado]'); if (!l) return; e.preventDefault(); const fora = l.dataset.ativaLado === 'fora'; if (inativa(levando) !== fora) marcar(levando, fora); });
  document.addEventListener('dragend', () => { levando = ''; acender(null); });

  function init() { if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(m => { mesa = m || {}; ligar(); }); }
  if (document.readyState === 'complete') init(); else document.addEventListener('DOMContentLoaded', init);
  window.GA_FichasAtivas = {
    inativa: inativa, marcar: marcar, pode: mando, recusa: () => recusa,
    aoMudar: f => { if (typeof f === 'function') ouvintes.push(f); },
    //  quantas fichas à vista ficaram de fora (para as ferramentas dizerem)
    quantas: () => { try { return window.GA_Ficha.visiveis().filter(f => f.inativa && f.mesa === sala()).length; } catch (e) { return 0; } },
  };
})();
