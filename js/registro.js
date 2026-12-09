// ═══════════════════════════════════════════════════════════════════
//  REGISTRO.JS — 📜 o diário de tudo o que trocou de mão (01/12/2026)
//  `mesas/<sala>/registro/<id>` { q, de, por, em, tipo, pid }. Só se
//  ACRESCENTA: quem faz a ação escreve, o mestre lê. O id é o da própria
//  ação, então reenviar a mesma linha depois de uma queda não a duplica.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const TIPOS = { mestre: '🎁 Disparos do mestre', pegou: '🖐 Pegaram', entrega: '🤝 Entre jogadores', carta: '🖼️ Cartas', bau: '📦 Baú', relogio: '⏱ Relógios', regra: '⚖ Regras', xp: '⭐ XP' };
  let mapa = {}, ligado = '', ref = null, erro = '', filtro = { tipo: '', txt: '', quem: '' };

  const mesa = () => (window.GA_Mesa && window.GA_Mesa.estado()) || {};
  const sala = () => (window.GA_Sala && window.GA_Sala.id) || '';
  const db = () => (window.GA_Mesa && window.GA_Mesa.db && window.GA_Mesa.db()) || null;
  const nome = u => (u && (u.displayName || String(u.email || '').split('@')[0])) || 'alguém';
  const novoId = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  //  Devolve promessa: true = está no banco (agora ou de antes).
  function anotar(q, tipo, pid, id) {
    const b = db(), m = mesa();
    if (!b || !sala() || !m.usuario || !m.escreve) return Promise.resolve(false);
    const reg = { q: String(q).slice(0, 600), de: m.usuario.uid, por: nome(m.usuario).slice(0, 80), tipo: tipo || 'mestre',
      em: firebase.database.ServerValue.TIMESTAMP };
    if (pid) reg.pid = pid;
    return b.ref('mesas/' + sala() + '/registro/' + (id || novoId())).set(reg).then(() => true, e => {
      //  recusado com id da ação: ou já está lá, ou as regras não foram publicadas
      console.warn('[registro]', e && e.message);
      return false;
    });
  }

  function linhas() {
    const t = window.GA_semAcento(filtro.txt);
    return Object.keys(mapa).map(id => Object.assign({ id: id }, mapa[id]))
      .filter(x => x && x.q && (!filtro.tipo || x.tipo === filtro.tipo) && (!filtro.quem || x.por === filtro.quem) &&
        (!t || window.GA_semAcento(x.q + ' ' + x.por).indexOf(t) >= 0))
      .sort((a, b) => (b.em || 0) - (a.em || 0));
  }
  const dia = t => new Date(t || 0).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  const hora = t => new Date(t || 0).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const raiz = () => document.getElementById('caderno-registro');

  function corpo() {
    const l = linhas();
    if (erro) return `<p class="rg-erro">⚠ ${esc(erro)}</p>`;
    if (!l.length) return '<p class="rg-vazio">' + (Object.keys(mapa).length ? 'Nada com esse filtro.' : 'Nada ainda. Cada disparo, entrega e mudança no baú aparece aqui.') + '</p>';
    let h = '', d = '';
    const vistos = {};
    l.slice(0, 600).forEach(x => {
      if (vistos[x.id]) return;
      //  o que pertence a um pacote fica junto dele, embaixo do disparo
      const grupo = x.pid ? l.filter(y => y.pid === x.pid).sort((a, b) => (a.em || 0) - (b.em || 0)) : [x];
      grupo.forEach(y => { vistos[y.id] = 1; });
      if (dia(x.em) !== d) { if (d) h += '</ul>'; d = dia(x.em); h += `<h3 class="rg-dia">${esc(d)}</h3><ul class="rg-lista">`; }
      h += `<li class="rg-item">${grupo.map((y, i) => `<div class="rg-linha${i ? ' rg-linha--filha' : ''} rg-${esc(y.tipo)}"><time>${hora(y.em)}</time><span>${esc(y.q)}</span><small>${esc(y.por || '')}</small></div>`).join('')}</li>`;
    });
    return h + '</ul>';
  }
  function desenhar() {
    const r = raiz(); if (!r) return;
    if (!sala()) { r.innerHTML = '<p class="rg-vazio">O registro é de uma campanha: abra-a pelo endereço (<code>?mesa=</code>) ou pela aba 🎲 Mesa.</p>'; return; }
    if (!mesa().transmite) { r.innerHTML = '<p class="rg-vazio">Só o mestre e o auxiliar desta campanha leem o registro. Entre com a conta na aba 🎲 Mesa.</p>'; return; }
    if (!r.querySelector('[data-rg-corpo]')) {
      r.innerHTML = `<h2 class="rg-tit">📜 Registro da campanha</h2>
        <div class="rg-barra"><input type="search" data-rg-txt placeholder="Procurar item, pessoa…" aria-label="Procurar no registro">
        <select data-rg-tipo aria-label="Tipo"><option value="">Tudo</option>${Object.keys(TIPOS).map(k => `<option value="${k}">${TIPOS[k]}</option>`).join('')}</select>
        <select data-rg-quem aria-label="Quem"></select>
        <button type="button" class="ga-btn-sec" data-rg-baixar>⬇ Baixar .txt</button>
        <button type="button" class="ga-btn-sec" data-rg-limpar>🧹 Limpar</button></div><div data-rg-corpo></div>`;
      r.querySelector('[data-rg-txt]').addEventListener('input', e => { filtro.txt = e.target.value; pintar(); });
      r.querySelector('[data-rg-tipo]').addEventListener('change', e => { filtro.tipo = e.target.value; pintar(); });
      r.querySelector('[data-rg-quem]').addEventListener('change', e => { filtro.quem = e.target.value; pintar(); });
      r.querySelector('[data-rg-baixar]').addEventListener('click', baixar);
      r.querySelector('[data-rg-limpar]').addEventListener('click', () => {
        if (!window.confirm('Apagar o registro inteiro desta campanha? Baixe o .txt antes, se quiser guardar.')) return;
        db().ref('mesas/' + sala() + '/registro').remove().catch(e => { erro = 'O banco recusou: ' + e.message; pintar(); });
      });
    }
    pintar();
  }
  function pintar() {
    const r = raiz(), c = r && r.querySelector('[data-rg-corpo]'); if (!c) return;
    const s = r.querySelector('[data-rg-quem]'), nomes = [...new Set(Object.values(mapa).map(x => x.por).filter(Boolean))].sort();
    const ops = '<option value="">Todos</option>' + nomes.map(n => `<option${n === filtro.quem ? ' selected' : ''}>${esc(n)}</option>`).join('');
    if (s.innerHTML !== ops && document.activeElement !== s) s.innerHTML = ops;
    c.innerHTML = corpo();
  }
  function baixar() {
    const txt = linhas().reverse().map(x => new Date(x.em || 0).toLocaleString('pt-BR') + '  ' + (x.pid && x.tipo !== 'mestre' ? '   ' : '') + x.q).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/plain;charset=utf-8' }));
    a.download = 'registro_' + (sala() || 'campanha') + '.txt'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function ligar() {
    const m = mesa(), b = db(), chave = raiz() && b && sala() && m.transmite ? sala() + '|' + (m.usuario || {}).uid : '';
    if (chave !== ligado) {
      if (ref) ref.off();
      ref = null; mapa = {}; erro = ''; ligado = chave;
      if (chave) {
        ref = b.ref('mesas/' + sala() + '/registro');
        ref.on('value', s => { mapa = s.val() || {}; erro = ''; pintar(); },
          () => { erro = 'O banco não deixou ler o registro. As regras novas do Firebase já foram coladas no console?'; pintar(); });
      }
    }
    desenhar();
  }
  function init() {
    if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(ligar);
    ligar();
  }
  if (document.readyState === 'complete') init(); else document.addEventListener('DOMContentLoaded', init);
  window.GA_Registro = { anotar: anotar, existe: id => !!mapa[id] };
})();
