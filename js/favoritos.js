// ═══════════════════════════════════════════════════════════════════
//  FAVORITOS.JS — ⭐ os favoritos FORA da ficha (09/12/2026, ideia 17).
//  Na ficha, a ⭐ de cada magia, poder e ataque mora NA FICHA. Aqui mora a
//  lista da pessoa: o que ela marca no compêndio de magias (js/monstros.js)
//  e na 🔎 busca (js/busca-geral.js). Fica no aparelho e sobe com a gaveta
//  da conta, como as anotações.
//  Cada favorito é { t: tipo, n: nome }, com o tipo e o nome que a busca usa
//  (`Magia`, `Poder`, `Condição`…). Assim a magia marcada no compêndio
//  aparece marcada na busca, e vice-versa.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const CHAVE = 'grifosAlados.favoritos';
  const MAX = 300;                 // uma lista de favoritos, não um segundo índice
  const ouvintes = [];
  let itens = ler();

  function ler() {
    try {
      const d = JSON.parse(localStorage.getItem(CHAVE) || '{}');
      return (Array.isArray(d.itens) ? d.itens : [])
        .filter(x => x && typeof x.t === 'string' && typeof x.n === 'string' && x.t && x.n)
        .map(x => ({ t: x.t.slice(0, 40), n: x.n.slice(0, 200) }))
        .slice(0, MAX);
    } catch (e) { return []; }
  }
  function avisar() { ouvintes.slice().forEach(fn => { try { fn(); } catch (e) { console.warn('[favoritos]', e); } }); }
  function gravar() {
    const texto = JSON.stringify({ v: 1, itens: itens });
    if (window.GA_guardar) window.GA_guardar(CHAVE, texto);
    else try { localStorage.setItem(CHAVE, texto); } catch (e) {}
    avisar();
  }

  const tem = (t, n) => itens.some(x => x.t === t && x.n === n);
  //  devolve como ficou: true = agora é favorito
  function alternar(t, n) {
    t = String(t || ''); n = String(n || '');
    if (!t || !n) return false;
    const agora = !tem(t, n);
    itens = agora ? [{ t: t, n: n }].concat(itens).slice(0, MAX) : itens.filter(x => !(x.t === t && x.n === n));
    gravar();
    return agora;
  }

  //  outra aba deste navegador mudou a lista
  window.addEventListener('storage', e => { if (e.key === CHAVE) { itens = ler(); avisar(); } });

  //  a gaveta da conta: a lista vai junto para o outro aparelho. Este arquivo
  //  carrega antes do js/gaveta.js, por isso a fila (ver js/anotacoes.js).
  (function () {
    const inscricao = {
      nome: 'favoritos',
      rotulo: 'Favoritos',
      chave: CHAVE,
      politica: 'maisNovo',
      aoReceber: function () { itens = ler(); avisar(); },
    };
    if (window.GA_Gaveta) window.GA_Gaveta.registrar(inscricao);
    else (window.GA_GavetaFila = window.GA_GavetaFila || []).push(inscricao);
  })();

  window.GA_Favoritos = {
    tem: tem,
    alternar: alternar,
    lista: () => itens.map(x => ({ t: x.t, n: x.n })),
    aoMudar: fn => { if (typeof fn === 'function') ouvintes.push(fn); },
    tirarOuvinte: fn => { const i = ouvintes.indexOf(fn); if (i >= 0) ouvintes.splice(i, 1); },
  };
})();
