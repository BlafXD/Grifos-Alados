// ═══════════════════════════════════════════════════════════════════
//  BRILHO.JS — o brilho que descansa (30/11/2026)
//  A ficha pinta de .ga-brilho-bom/-ruim todo número mexido por efeito. Aqui
//  se decide QUANDO ele se mexe: só por alguns segundos depois que o número
//  muda; no resto do tempo fica a cor parada. Como a ficha se redesenha
//  inteira, a memória é por ficha + lugar do número, e não pelo elemento.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const DURA = 4500;
  const visto = {};                      // ficha → { chave: { txt, ate } }
  let agendado = false, cont = null;

  function passar() {
    agendado = false;
    const id = (window.GA_Ficha && window.GA_Ficha.abertaId && window.GA_Ficha.abertaId()) || '';
    const primeira = !visto[id];         // acabou de abrir: ninguém "mudou"
    const mapa = visto[id] || (visto[id] = {});
    const conta = {}, agora = Date.now();
    //  um número que está na tela sem brilho volta a brilhar se ganhar de novo
    cont.querySelectorAll('[data-der]:not(.ga-brilho-bom):not(.ga-brilho-ruim)').forEach(el => { delete mapa['d:' + el.dataset.der]; });
    cont.querySelectorAll('.ga-brilho-bom, .ga-brilho-ruim').forEach(el => {
      const t = el.textContent.trim();
      let chave;
      if (el.dataset.der) chave = 'd:' + el.dataset.der;
      else {
        const base = [...el.classList].filter(c => c.indexOf('ga-brilho') !== 0).join('.') || el.parentNode.className || el.tagName;
        conta[base] = (conta[base] || 0) + 1;
        //  condição e efeito se reconhecem pelo NOME; ataque, pela posição
        chave = /^[+−–-]?\d/.test(t) ? base + '#' + conta[base] : base + ':' + t;
      }
      const txt = t + (el.classList.contains('ga-brilho-bom') ? '+' : '-');
      const m = mapa[chave];
      if (!m || m.txt !== txt) mapa[chave] = { txt: txt, ate: primeira ? 0 : agora + DURA };
      const resta = mapa[chave].ate - agora;
      if (el.classList.contains('ga-brilho-novo') !== resta > 0) el.classList.toggle('ga-brilho-novo', resta > 0);
      if (resta > 0 && !mapa[chave].timer) mapa[chave].timer = setTimeout(agendar, resta + 30);
    });
  }
  function agendar() {
    if (agendado || !cont) return;
    agendado = true;
    setTimeout(passar, 0);
  }
  function init() {
    cont = document.getElementById('ficha-content');
    if (!cont) return;
    new MutationObserver(agendar).observe(cont, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    agendar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
