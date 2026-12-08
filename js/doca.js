// ═══════════════════════════════════════════════════════════════════
//  DOCA.JS — 🎛 um botão só no canto, no lugar da pilha (01/12/2026)
//  A coluna flutuante continua existindo (cada módulo desenha nela como
//  sempre), mas fica ESCONDIDA. O botão abre uma janela com sub-abas:
//  Iniciativa e Rolagens trazem o próprio painel para dentro dela; as
//  outras clicam no lançador de cada módulo e recebem a mesma fila de abas.
//  📌 fixa Iniciativa, Grupo, Rolagens ou Relógios na tela, para quem quer.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const ABAS = [
    { k: 'ini', id: 'gaIniciativa', r: '⚔ Iniciativa', dentro: true },
    { k: 'gru', id: 'gaGrupo', r: '👥 Grupo' },
    { k: 'ctl', id: 'gaControlador', r: '🎯 Controlador' },
    { k: 'atq', id: 'gaAtaquesAlvo', r: '🗡 Ataques' },
    { k: 'tes', id: 'gaTesouro', r: '🎁 Disparador' },
    { k: 'car', id: 'gaCartas', r: '🖼️ Cartas' },
    { k: 'owl', id: 'gaOwlbear', r: '🦉 Owlbear' },
    { k: 'efe', id: 'gaEfeitosLanc', r: '🔆 Efeito / condição' },
    { k: 'rel', id: 'gaRelogios', r: '⏱ Relógios' },
    { k: 'rol', id: 'gaRolagens', r: '🎲 Rolagens', dentro: true },
  ];
  const CH = 'grifosAlados.doca';
  let pref = {}; try { pref = JSON.parse(localStorage.getItem(CH)) || {}; } catch (e) {}
  pref.fixo = pref.fixo || {};
  const guardar = () => window.GA_guardar(CH, JSON.stringify(pref));
  const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : null;
  if (!col) return;
  let barra = null, janela = null, atual = '';

  const mestre = () => { const m = (window.GA_Mesa && window.GA_Mesa.estado()) || {}; return m.souMembro ? !!m.transmite : !!(window.GA_Iniciativa && window.GA_Iniciativa.mando && window.GA_Iniciativa.mando()); };
  const no = a => col.querySelector('#' + a.id);
  //  no jogador, os relógios não têm janela: moram na própria coluna
  const ehDentro = a => a.dentro || (a.k === 'rel' && !mestre());
  //  a iniciativa fechada no ✕ continua sendo uma aba: abrir traz de volta
  const mandoIni = () => !!(window.GA_Iniciativa && window.GA_Iniciativa.mando && window.GA_Iniciativa.mando());
  const ha = () => ordenadas().filter(a => no(a) || (a.k === 'ini' && mandoIni()));
  //  a ordem que a pessoa arrastou; aba nova, que ela não conhece, vai no fim
  function ordenadas() {
    const o = Array.isArray(pref.ordem) ? pref.ordem : [], p = a => { const i = o.indexOf(a.k); return i < 0 ? 100 + ABAS.indexOf(a) : i; };
    return ABAS.slice().sort((a, b) => p(a) - p(b));
  }
  //  Só as abas à vista trocam de lugar entre si: a escondida (relógio sem
  //  nenhum, iniciativa sem combate) continua na posição que tinha.
  function guardarOrdem(vistas) {
    const fila = vistas.slice();
    pref.ordem = ordenadas().map(a => (vistas.indexOf(a.k) >= 0 ? fila.shift() : a.k));
    guardar();
  }
  const rotulo = a => (a.k === 'tes' && !mestre() ? '🎁 Tesouro' : a.r);
  const selo = a => { const s = no(a) && no(a).querySelector('.ga-lanc-selo'); return s ? s.textContent : ''; };
  const aberta = () => !!(janela && janela.isConnected);

  function fila() {
    return '<div class="dc-abas" role="tablist">' + ha().map(a => `<button type="button" role="tab" aria-selected="${a.k === atual}" data-dc="${a.k}" title="Arraste para mudar a ordem (ou Alt + ← →)">${rotulo(a)}${selo(a) ? ' <b>' + esc(selo(a)) + '</b>' : ''}</button>`).join('') + '</div>';
  }
  const podeFixar = k => k === 'ini' || k === 'rol' || k === 'rel' || k === 'gru';
  function botaoFixar() {
    return podeFixar(atual) ? `<button type="button" class="ga-btn-sec dc-fixar" data-dc-fixar aria-pressed="${!!pref.fixo[atual]}">${pref.fixo[atual] ? '📌 Desafixar da tela' : '📌 Deixar fixo na tela'}</button>` : '';
  }
  //  Toda aba abre na MESMA janela: mesmo tamanho, mesmo lugar, e o título com
  //  a fila de abas parado no alto enquanto o conteúdo rola (01/12/2026). Na
  //  troca de aba a janela nova não "surge": aparece já no lugar da outra.
  let trocando = false;
  function vestir(m) {
    janela = m;
    const cx = m.querySelector('.ga-modal'); cx.classList.add('dc-modal');
    const alto = document.createElement('div'), cab = cx.querySelector('.ga-modal-cab');
    alto.className = 'dc-cabeca';
    cx.prepend(alto);
    if (cab) { alto.appendChild(cab); const x = cab.querySelector('[data-ga-fechar]'); if (x) x.insertAdjacentHTML('beforebegin', botaoFixar()); }
    alto.insertAdjacentHTML('beforeend', '<div class="dc-topo">' + fila() + '</div>');
    if (trocando) m.classList.add('dc-troca');
    verAba();
  }
  //  no celular a fila de abas não cabe: a escolhida fica à vista
  function verAba() {
    const t = aberta() && janela.querySelector('.dc-abas'), b = t && t.querySelector('[aria-selected=true]');
    if (b && (b.offsetLeft < t.scrollLeft + t.offsetLeft || b.offsetLeft + b.offsetWidth > t.offsetLeft + t.scrollLeft + t.clientWidth)) t.scrollLeft = b.offsetLeft - t.offsetLeft - (t.clientWidth - b.offsetWidth) / 2;
  }
  function fechar() { if (aberta()) janela._fechar(); devolver(); }
  function devolver() { if (!col.isConnected) document.body.appendChild(col); col.removeAttribute('data-dc-mostra'); vestirFixos(); }
  function abrir(k) {
    const lista = ha();
    if (!lista.length) return;
    const a = lista.find(x => x.k === k) || lista.find(x => x.k === pref.aba) || lista[0];
    trocando = aberta();
    fechar();
    if (a.k === 'ini' && !no(a)) { window.GA_Iniciativa.mostrar(); if (!no(a)) return; }
    atual = a.k; pref.aba = a.k; guardar();
    if (!ehDentro(a)) {
      const antes = new Set(document.querySelectorAll('.ga-modal-overlay'));
      no(a).click();
      const m = [...document.querySelectorAll('.ga-modal-overlay')].find(x => !antes.has(x));
      if (m) vestir(m);          // o Tesouro do jogador abre o pop-up, não uma janela
      return pintar();
    }
    const m = window.GA_abrirModal('<div class="ga-modal-cab"><span>' + rotulo(a) + '</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div><div class="dc-corpo"></div>');
    vestir(m);
    m.querySelector('.ga-modal').classList.add('dc-dentro');     // só a lista rola; os botões ficam à mão
    //  painel recolhido (▴) chega aberto
    const f = no(a), tog = f.querySelector('[data-ini="toggle"],[data-rol-toggle]');
    if (/--fechado/.test(f.className) && tog) tog.click();
    col.setAttribute('data-dc-mostra', a.k);
    m.querySelector('.dc-corpo').appendChild(col);
    if (a.k === 'rel' && !col.querySelector('.rl-mini')) no(a).click();
    const l = col.querySelector('#gaRolLista'); if (l) l.scrollTop = l.scrollHeight;
    pintar();
  }
  function vestirFixos() {
    ['ini', 'rol', 'rel', 'gru'].forEach(k => col.classList.toggle('dc-fixa-' + k, !!pref.fixo[k]));
    col.classList.toggle('dc-direita', !!pref.direita);
  }
  function pintar() {
    if (!barra) { barra = document.createElement('div'); barra.className = 'dc-barra'; document.body.appendChild(barra); }
    const l = ha();
    document.body.classList.toggle('dc-ativa', !!l.length);
    const ini = no(ABAS[0]), vez = ini && ini.querySelector('.ga-ini-linha--vez .ga-ini-txt'), passa = ini && ini.querySelector('[data-ini="passar"]');
    const n = ['ctl', 'tes', 'atq'].reduce((s, k) => s + (parseInt(selo(ABAS.find(a => a.k === k)), 10) || 0), 0);
    const fix = Object.keys(pref.fixo).some(k => pref.fixo[k]);
    const h = !l.length ? '' : `<button type="button" class="dc-botao" data-dc-abrir title="Abrir (Alt+M)">${mestre() ? '🎛 Mestre' : '🎲 Mesa'}${n ? ' <b>' + n + '</b>' : ''}</button>` +
      (vez ? `<button type="button" class="dc-vez" data-dc="ini" title="De quem é a vez: abrir a iniciativa">⚔ ${esc(vez.textContent)}</button>` : '') +
      (passa ? '<button type="button" class="dc-passa" data-dc-passar title="Passar o turno" aria-label="Passar o turno">▶</button>' : '') +
      (fix ? `<button type="button" class="dc-passa" data-dc-lado title="Levar os fixos para o outro lado" aria-label="Levar os fixos para o outro lado">⇄</button><button type="button" class="dc-passa" data-dc-solta title="Tirar os fixos da tela" aria-label="Tirar os fixos da tela">✕</button>` : '');
    if (barra._h !== h) { barra._h = h; barra.innerHTML = h; }
    if (aberta()) { const t = janela.querySelector('.dc-abas'), f = fila(); if (t && !arrasto && t.outerHTML !== f && !t.contains(document.activeElement)) { const x = t.scrollLeft; t.outerHTML = f; janela.querySelector('.dc-abas').scrollLeft = x; } }
  }
  // ── ⇆ ARRASTAR AS ABAS (01/12/2026) ─────────────────────────────
  //  Só com mouse ou caneta: no toque, o dedo continua rolando a fila.
  let arrasto = null, pularClique = false;
  const chaves = t => [...t.querySelectorAll('[data-dc]')].map(b => b.dataset.dc);
  document.addEventListener('pointerdown', e => {
    pularClique = false;
    const b = e.target.closest && e.target.closest('.dc-abas [data-dc]');
    if (b && e.button === 0 && e.pointerType !== 'touch') arrasto = { b: b, x: e.clientX, id: e.pointerId, foi: false };
  });
  document.addEventListener('pointermove', e => {
    const a = arrasto; if (!a || e.pointerId !== a.id) return;
    if (!a.foi) {
      if (Math.abs(e.clientX - a.x) < 6) return;      // tremida de mão é clique
      a.foi = true; a.b.classList.add('dc-arrastando');
      try { a.b.setPointerCapture(a.id); } catch (er) {}
    }
    e.preventDefault();
    //  passou do meio da vizinha, trocam de lugar
    const meio = n => { const q = n.getBoundingClientRect(); return q.left + q.width / 2; };
    let n;
    while ((n = a.b.previousElementSibling) && e.clientX < meio(n)) a.b.parentNode.insertBefore(a.b, n);
    while ((n = a.b.nextElementSibling) && e.clientX > meio(n)) a.b.parentNode.insertBefore(n, a.b);
  });
  function soltar(e) {
    const a = arrasto; if (!a || e.pointerId !== a.id) return;
    arrasto = null;
    if (!a.foi) return;
    pularClique = true; setTimeout(() => { pularClique = false; }, 0);      // soltar não abre a aba
    a.b.classList.remove('dc-arrastando');
    if (a.b.isConnected) guardarOrdem(chaves(a.b.parentNode));
    pintar();
  }
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', soltar);
  document.addEventListener('click', e => {
    if (pularClique && e.target.closest && e.target.closest('.dc-abas')) { pularClique = false; e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener('keydown', e => {
    const b = e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.closest && e.target.closest('.dc-abas [data-dc]');
    if (!b) return;
    e.preventDefault();      // senão o navegador volta a página
    const n = e.key === 'ArrowLeft' ? b.previousElementSibling : b.nextElementSibling;
    if (!n) return;
    if (e.key === 'ArrowLeft') n.before(b); else n.after(b);
    b.focus(); guardarOrdem(chaves(b.parentNode));
  });
  document.addEventListener('click', e => {
    const c = s => e.target.closest && e.target.closest(s);
    if (c('[data-dc-abrir]')) return abrir();
    const b = c('[data-dc]'); if (b) return abrir(b.dataset.dc);
    if (c('[data-dc-passar]')) { const p = col.querySelector('[data-ini="passar"]'); if (p) p.click(); return; }
    if (c('[data-dc-lado]')) { pref.direita = !pref.direita; guardar(); return vestirFixos(); }
    if (c('[data-dc-solta]')) { pref.fixo = {}; guardar(); vestirFixos(); return pintar(); }
    if (c('[data-dc-fixar]')) {
      pref.fixo[atual] = !pref.fixo[atual]; guardar(); vestirFixos();
      if (pref.fixo[atual]) fechar(); else c('[data-dc-fixar]').outerHTML = botaoFixar();
      return pintar();
    }
    //  foi abrir uma ficha de dentro da iniciativa: a janela sai da frente
    if (c('.dc-modal [data-ini="ficha"]')) fechar();
  });
  document.addEventListener('keydown', e => {
    if (e.altKey && !e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'm') { e.preventDefault(); if (aberta()) fechar(); else if (!document.querySelector('.ga-modal-overlay')) abrir(); }
  });
  //  fechou a janela (✕, Esc, fundo): a coluna volta para o lugar dela
  new MutationObserver(() => { if (!col.isConnected || (col.dataset.dcMostra && !col.closest('.dc-modal'))) devolver(); }).observe(document.body, { childList: true });
  //  o botão ⚔ do Painel de combate (ou um 🐾 Invocar) chama a iniciativa
  let chamou = false;
  function notar() {
    const ini = no(ABAS[0]), agora = !!(ini && ini.classList.contains('ga-ini--chamou'));
    if (agora && !chamou && !pref.fixo.ini && !aberta() && !document.querySelector('.ga-modal-overlay')) { chamou = agora; return abrir('ini'); }
    chamou = agora; pintar();
  }
  let t = 0;
  new MutationObserver(() => { if (!t) t = setTimeout(() => { t = 0; notar(); }, 30); }).observe(col, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(() => pintar());
  vestirFixos(); pintar();
  window.GA_Doca = { abrir: abrir, fechar: fechar };
})();
