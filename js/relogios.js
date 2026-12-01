// ═══════════════════════════════════════════════════════════════════
//  RELOGIOS.JS — ⏱ relógios de ameaça (01/12/2026)
//  Contador em fatias. `mesas/<sala>/relogios/<id>` é o que a mesa vê;
//  `relogiosSecretos/<id>` só o mestre lê (no banco, segredo é nó à parte).
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc, FATIAS = [3, 4, 5, 6, 8, 10, 12];
  let mesa = {}, vis = {}, sec = {}, ligada = '', refs = [], modal = null, botao = null, caixa = null, erro = '';
  let recolhido = false; try { recolhido = localStorage.getItem('grifosAlados.relogiosFechado') === '1'; } catch (e) {}
  const db = () => (window.GA_Mesa && window.GA_Mesa.db && window.GA_Mesa.db()) || null;
  const sala = () => (window.GA_Sala && window.GA_Sala.id) || '';
  const naMesa = () => !!(mesa.souMembro && sala() && db());
  const mando = () => naMesa() && !!mesa.transmite;
  const ref = c => db().ref('mesas/' + sala() + '/' + c);
  const todos = () => Object.keys(vis).map(id => Object.assign({ id: id, visivel: true }, vis[id])).concat(Object.keys(sec).map(id => Object.assign({ id: id, visivel: false }, sec[id])))
    .sort((a, b) => (a.em || 0) - (b.em || 0));

  //  O desenho: n fatias, as primeiras `v` cheias.
  function svg(n, v) {
    let h = '';
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * i / n - Math.PI / 2, b = 2 * Math.PI * (i + 1) / n - Math.PI / 2;
      const p = t => (50 + 46 * Math.cos(t)).toFixed(2) + ' ' + (50 + 46 * Math.sin(t)).toFixed(2);
      h += `<path d="M50 50 L${p(a)} A46 46 0 0 1 ${p(b)} Z" class="rl-fatia${i < v ? ' rl-fatia--on' : ''}"/>`;
    }
    return `<svg viewBox="0 0 100 100" class="rl-svg${v >= n ? ' rl-svg--cheio' : ''}" role="img" aria-label="${v} de ${n}">${h}</svg>`;
  }
  const falhou = e => { erro = /permission/i.test((e && (e.code || e.message)) || '') ? 'O banco recusou. As regras novas do Firebase já foram coladas no console?' : ((e && e.message) || 'Não deu certo.'); pintarModal(); };
  const no = r => (r.visivel ? 'relogios/' : 'relogiosSecretos/') + r.id;
  function mudar(id, d) {
    const r = todos().find(x => x.id === id); if (!r) return;
    let novo = null;
    ref(no(r)).transaction(c => { if (!c) return c; novo = Math.max(0, Math.min(c.n, (c.v || 0) + d)); return Object.assign({}, c, { v: novo }); })
      .then(x => { if (x.committed && novo === r.n && r.v < r.n && window.GA_Registro) window.GA_Registro.anotar('⏱ O relógio “' + r.nome + '” completou', 'relogio'); }, falhou);
  }
  function trocarVisao(id) {
    const r = todos().find(x => x.id === id); if (!r) return;
    const d = { nome: r.nome, n: r.n, v: r.v || 0, em: r.em || Date.now(), nota: r.nota || null };
    ref('').update({ ['relogios/' + id]: r.visivel ? null : d, ['relogiosSecretos/' + id]: r.visivel ? d : null }).catch(falhou);
  }
  function pintarModal() {
    if (!modal || !modal.isConnected) return;
    const c = modal.querySelector('[data-rl-lista]');
    const l = todos();
    c.innerHTML = (erro ? `<p class="ts-erro">${esc(erro)}</p>` : '') + (l.length ? l.map(r => `<div class="rl-card">${svg(r.n, r.v || 0)}<div class="rl-dados"><b>${esc(r.nome)}</b>${r.nota ? '<small>' + esc(r.nota) + '</small>' : ''}
      <span>${r.v || 0} de ${r.n}${(r.v || 0) >= r.n ? ' — <b>completou!</b>' : ''}</span>
      <div class="rl-acoes"><button type="button" class="ga-btn-sec" data-rl="-1" data-id="${r.id}" aria-label="Voltar uma fatia">−</button><button type="button" class="ga-btn-principal" data-rl="1" data-id="${r.id}">＋ Avançar</button>
      <button type="button" class="ga-btn-sec" data-rl="ver" data-id="${r.id}">${r.visivel ? '👁 Todos veem' : '🙈 Secreto'}</button><button type="button" class="ga-btn-sec" data-rl="apagar" data-id="${r.id}" aria-label="Apagar ${esc(r.nome)}">✕</button></div></div></div>`).join('')
      : '<p class="ts-vazio">Nenhum relógio. Crie um acima: “O ritual termina”, 6 fatias.</p>');
  }
  function abrir() {
    modal = window.GA_abrirModal(`<div class="ga-modal-cab"><span>⏱ Relógios de ameaça</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <div class="rl-novo"><input type="text" data-nome maxlength="80" placeholder="O que está para acontecer" aria-label="Nome do relógio"><select data-n aria-label="Fatias">${FATIAS.map(f => `<option value="${f}"${f === 6 ? ' selected' : ''}>${f} fatias</option>`).join('')}</select>
      <input type="text" data-nota maxlength="120" placeholder="Anotação (aparece junto)" aria-label="Anotação"><label class="ts-check"><input type="checkbox" data-vis> os jogadores veem</label><button type="button" class="ga-btn-principal" data-rl="criar">＋ Criar</button></div><div data-rl-lista></div>`);
    modal.querySelector('.ga-modal').classList.add('rl-modal');
    const criar = () => {
      const n = modal.querySelector('[data-nome]'), nome = n.value.trim(); if (!nome) return n.focus();
      const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), v = modal.querySelector('[data-vis]').checked;
      erro = '';
      ref((v ? 'relogios/' : 'relogiosSecretos/') + id).set({ nome: nome, n: +modal.querySelector('[data-n]').value, v: 0, em: Date.now(), nota: modal.querySelector('[data-nota]').value.trim() || null }).catch(falhou);
      n.value = ''; modal.querySelector('[data-nota]').value = ''; n.focus();
    };
    modal.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[type=text]')) criar(); });
    modal.addEventListener('click', e => {
      const b = e.target.closest('[data-rl]'); if (!b) return;
      const a = b.dataset.rl, id = b.dataset.id; erro = '';
      if (a === 'criar') criar();
      else if (a === 'ver') trocarVisao(id);
      else if (a === 'apagar') { const r = todos().find(x => x.id === id); if (r && window.confirm('Apagar o relógio “' + r.nome + '”?')) ref(no(r)).remove().catch(falhou); }
      else mudar(id, +a);
    });
    pintarModal();
  }
  function pintar() {
    const l = naMesa() ? (mando() ? todos() : todos().filter(r => r.visivel)) : [];
    const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : document.body;
    if (!mando() && !l.length) { if (botao) botao.remove(); if (caixa) caixa.remove(); return; }
    if (!botao) { botao = document.createElement('button'); botao.type = 'button'; botao.id = 'gaRelogios'; botao.className = 'ga-lanc ga-lanc--relogio';
      botao.addEventListener('click', () => { if (mando()) return abrir(); recolhido = !recolhido; try { localStorage.setItem('grifosAlados.relogiosFechado', recolhido ? '1' : '0'); } catch (e) {} pintar(); }); }
    if (!botao.parentNode) { const d = document.getElementById('gaRolagens'); if (d && d.parentNode === col) col.insertBefore(botao, d); else col.appendChild(botao); }
    botao.innerHTML = '<span class="ga-lanc-ico" aria-hidden="true">⏱</span><span class="ga-lanc-tit">Relógios</span>' + (l.length ? '<span class="ga-lanc-selo">' + l.length + '</span>' : '') + '<span class="ga-lanc-abre" aria-hidden="true">' + (mando() ? '⤢' : recolhido ? '▸' : '▾') + '</span>';
    if (!caixa) { caixa = document.createElement('div'); caixa.className = 'rl-mini'; }
    const m = l.filter(r => r.visivel);
    if (!m.length || (recolhido && !mando())) caixa.remove();
    else {
      const h = m.map(r => `<div class="rl-mini-item" title="${esc(r.nota || '')}">${svg(r.n, r.v || 0)}<span>${esc(r.nome)}<small>${r.v || 0}/${r.n}</small></span></div>`).join('');
      if (caixa._h !== h) { caixa._h = h; caixa.innerHTML = h; }
      if (!caixa.parentNode) botao.after(caixa);
    }
    pintarModal();
  }
  function ligar() {
    const k = naMesa() ? sala() + '|' + (mesa.usuario || {}).uid + '|' + mando() : '';
    if (k !== ligada) {
      refs.forEach(r => r.off()); refs = []; vis = {}; sec = {}; ligada = k; erro = '';
      if (k) {
        const a = ref('relogios'); refs.push(a); a.on('value', s => { vis = s.val() || {}; pintar(); }, () => {});
        if (mando()) { const b = ref('relogiosSecretos'); refs.push(b); b.on('value', s => { sec = s.val() || {}; pintar(); }, falhou); }
      }
    }
    pintar();
  }
  function init() { if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(m => { mesa = m; ligar(); }); }
  if (document.readyState === 'complete') init(); else document.addEventListener('DOMContentLoaded', init);
  window.GA_Relogios = { abrir: abrir, _svg: svg };
})();
