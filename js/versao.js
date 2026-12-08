// ══ ✨ "O SITE ATUALIZOU" (08/12/2026, pedido dele) ═══════════════════════
// Quando ele dá push, a Vercel publica a versão nova, mas quem já estava com
// o site aberto continua com a velha até recarregar. Aqui o navegador pergunta
// de tempos em tempos qual versão está no ar (api/versao.js devolve o commit
// que a Vercel montou) e, se mudou desde que a página abriu, mostra no topo
// "O site atualizou" com o botão de recarregar. Ninguém recarrega à força, e
// os módulos salvam o que falta no beforeunload. Fora da Vercel (localhost,
// file://) o endereço não existe e ele se cala.
// 📰 (ideia 18) A frase do que mudou (novidade.json, escrita por ele) vem
// junto, embaixo do título — só se for diferente da que valia quando a página
// abriu: quem esquece de trocar o arquivo não repete a novidade velha.
(function () {
  'use strict';
  const A_CADA = 2 * 60 * 1000, NA_VOLTA = 30 * 1000;
  const http = /^https?:$/.test(location.protocol);
  let inicial = null, textoInicial = '', ultima = 0, parado = false, dispensada = '', pendente = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function conferir() {
    if (parado || !http) return Promise.resolve(null);
    if (pendente) return pendente;
    ultima = Date.now();
    pendente = fetch('api/versao', { cache: 'no-store' })
      .then(r => {
        if (r.status === 404 || r.status === 405) { parado = true; return null; }
        return r.ok ? r.json().catch(() => { parado = true; return null; }) : null;
      })
      .then(j => {
        if (!j) return null;
        const v = typeof j.v === 'string' ? j.v.trim().slice(0, 80) : '';
        if (!v) { parado = true; return null; }
        const n = typeof j.n === 'string' ? j.n.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
        if (inicial === null) { inicial = v; textoInicial = n; }
        else if (v !== inicial && v !== dispensada) mostrar(v, n && n !== textoInicial ? n : '');
        return v;
      })
      .catch(() => null)
      .then(v => { pendente = null; return v; });
    return pendente;
  }
  function mostrar(v, n) {
    let el = document.getElementById('ga-versao');
    if (!el) {
      document.body.insertAdjacentHTML('beforeend', '<div id="ga-versao" class="ga-versao" role="status" aria-live="polite"></div>');
      el = document.getElementById('ga-versao');
      el.addEventListener('click', e => {
        const b = e.target && e.target.closest ? e.target.closest('[data-versao]') : null;
        if (!b) return;
        if (b.getAttribute('data-versao') === 'recarregar') location.reload();
        else { dispensada = el.getAttribute('data-v') || ''; el.hidden = true; }
      });
    }
    el.className = 'ga-versao' + (n ? ' ga-versao--nov' : '');
    el.innerHTML = '<span class="ga-versao-txt"><span class="ga-versao-tit">✨ O site atualizou</span>' +
      (n ? '<span class="ga-versao-nov">' + esc(n) + '</span>' : '') + '</span>' +
      '<button type="button" class="ga-versao-btn" data-versao="recarregar" title="Recarrega a página já na versão nova">🔄 Atualizar</button>' +
      '<button type="button" class="ga-versao-x" data-versao="fechar" aria-label="Fechar o aviso" title="Fechar (volta se sair outra versão)">✕</button>';
    el.setAttribute('data-v', v);
    el.hidden = false;
  }
  function talvez() { if (!document.hidden && Date.now() - ultima > NA_VOLTA) conferir(); }
  if (http) {
    conferir();
    setInterval(() => { if (!document.hidden) conferir(); }, A_CADA);
    document.addEventListener('visibilitychange', talvez);
    window.addEventListener('online', talvez);
    window.addEventListener('pageshow', e => { if (e.persisted) talvez(); });
  }
  window.GA_Versao = { conferir: conferir, _estado: () => ({ inicial: inicial, textoInicial: textoInicial, parado: parado, dispensada: dispensada }) };
})();
