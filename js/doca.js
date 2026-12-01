// ═══════════════════════════════════════════════════════════════════
//  DOCA.JS — 🎛 um botão só no canto, no lugar da pilha (02/12/2026)
//  A coluna flutuante continua existindo (cada módulo desenha nela como
//  sempre), mas fica ESCONDIDA. O botão abre uma janela com sub-abas:
//  Iniciativa e Rolagens trazem o próprio painel para dentro dela; as
//  outras clicam no lançador de cada módulo e recebem a mesma fila de abas.
//  📌 fixa Iniciativa, Rolagens ou Relógios na tela, para quem quer.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const ABAS = [
    { k: 'ini', id: 'gaIniciativa', r: '⚔ Iniciativa', dentro: true },
    { k: 'ctl', id: 'gaControlador', r: '🎯 Controlador' },
    { k: 'tes', id: 'gaTesouro', r: '🎁 Disparador' },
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
  const ha = () => ABAS.filter(a => no(a) || (a.k === 'ini' && mandoIni()));
  const rotulo = a => (a.k === 'tes' && !mestre() ? '🎁 Tesouro' : a.r);
  const selo = a => { const s = no(a) && no(a).querySelector('.ga-lanc-selo'); return s ? s.textContent : ''; };
  const aberta = () => !!(janela && janela.isConnected);

  function fila() {
    return '<div class="dc-abas" role="tablist">' + ha().map(a => `<button type="button" role="tab" aria-selected="${a.k === atual}" data-dc="${a.k}">${rotulo(a)}${selo(a) ? ' <b>' + esc(selo(a)) + '</b>' : ''}</button>`).join('') + '</div>';
  }
  const podeFixar = k => k === 'ini' || k === 'rol' || k === 'rel';
  function botaoFixar() {
    return podeFixar(atual) ? `<button type="button" class="ga-btn-sec dc-fixar" data-dc-fixar aria-pressed="${!!pref.fixo[atual]}">${pref.fixo[atual] ? '📌 Desafixar da tela' : '📌 Deixar fixo na tela'}</button>` : '';
  }
  function vestir(m) {
    janela = m;
    const cx = m.querySelector('.ga-modal'); cx.classList.add('dc-modal');
    const t = document.createElement('div'); t.className = 'dc-topo'; t.innerHTML = fila() + botaoFixar();
    const cab = cx.querySelector('.ga-modal-cab');
    if (cab) cab.after(t); else cx.prepend(t);
  }
  function fechar() { if (aberta()) janela._fechar(); devolver(); }
  function devolver() { if (!col.isConnected) document.body.appendChild(col); col.removeAttribute('data-dc-mostra'); vestirFixos(); }
  function abrir(k) {
    const lista = ha();
    if (!lista.length) return;
    const a = lista.find(x => x.k === k) || lista.find(x => x.k === pref.aba) || lista[0];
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
    ['ini', 'rol', 'rel'].forEach(k => col.classList.toggle('dc-fixa-' + k, !!pref.fixo[k]));
    col.classList.toggle('dc-direita', !!pref.direita);
  }
  function pintar() {
    if (!barra) { barra = document.createElement('div'); barra.className = 'dc-barra'; document.body.appendChild(barra); }
    const l = ha();
    document.body.classList.toggle('dc-ativa', !!l.length);
    const ini = no(ABAS[0]), vez = ini && ini.querySelector('.ga-ini-linha--vez .ga-ini-txt'), passa = ini && ini.querySelector('[data-ini="passar"]');
    const n = ['ctl', 'tes'].reduce((s, k) => s + (parseInt(selo(ABAS.find(a => a.k === k)), 10) || 0), 0);
    const fix = Object.keys(pref.fixo).some(k => pref.fixo[k]);
    const h = !l.length ? '' : `<button type="button" class="dc-botao" data-dc-abrir title="Abrir (Alt+M)">${mestre() ? '🎛 Mestre' : '🎲 Mesa'}${n ? ' <b>' + n + '</b>' : ''}</button>` +
      (vez ? `<button type="button" class="dc-vez" data-dc="ini" title="De quem é a vez: abrir a iniciativa">⚔ ${esc(vez.textContent)}</button>` : '') +
      (passa ? '<button type="button" class="dc-passa" data-dc-passar title="Passar o turno" aria-label="Passar o turno">▶</button>' : '') +
      (fix ? `<button type="button" class="dc-passa" data-dc-lado title="Levar os fixos para o outro lado" aria-label="Levar os fixos para o outro lado">⇄</button><button type="button" class="dc-passa" data-dc-solta title="Tirar os fixos da tela" aria-label="Tirar os fixos da tela">✕</button>` : '');
    if (barra._h !== h) { barra._h = h; barra.innerHTML = h; }
    if (aberta()) { const t = janela.querySelector('.dc-abas'), f = fila(); if (t && t.outerHTML !== f && !t.contains(document.activeElement)) t.outerHTML = f; }
  }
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
