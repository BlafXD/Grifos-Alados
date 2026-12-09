// ═══════════════════════════════════════════════════════════════════
//  BUSCA-GERAL.JS — 🔎 a busca de tudo, de qualquer tela (30/11/2026)
//  Ctrl+K (ou o 🔎 da faixa) abre. Junta o índice do GA_BuscaRegras (os
//  livros) com o que é do site (as abas) e o que é DA MESA: fichas, bases,
//  baús, notícias e, só para o mestre, as anotações dele.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc, sem = s => window.GA_semAcento(String(s || '')).toLowerCase();
  const jog = () => !!(window.GA_ehJogador && window.GA_ehJogador());
  const MAX = 60;
  //  tipo → [ícone, seção, sub-aba de Consultas, sub-aba de Regras]
  const ONDE = {
    'Poder': ['✦'], 'Magia': ['✨', 'perigos', 'magias'], 'Condição': ['🌀', 'perigos', 'condicoes'],
    'Ação': ['🎬', 'perigos', 'regras', 'acoes'], 'Regra de magia': ['📖', 'perigos', 'regras', 'magia'],
    'Regra de item': ['📖', 'perigos', 'regras', 'arsenal'], 'Regra de ameaça': ['📖', 'perigos', 'regras', 'ameacas'],
    'Vida urbana': ['🏙', 'perigos', 'urbano'], 'Item ou melhoria': ['🎒'], 'Criatura': ['🐉', 'fichas-prontas'],
    'Perigo': ['🌪', 'perigos', 'perigos'], 'Deus menor': ['⛩', 'perigos', 'deuses'], 'Deus maior': ['⛩', 'perigos', 'deuses'],
    'Veículo': ['🚗', 'perigos', 'veiculos'], 'Montaria': ['🐎', 'perigos', 'animais'], 'Familiar': ['🦉', 'perigos', 'familiares'],
    'Culinária': ['🍳', 'perigos', 'culinaria'], 'Cômodo': ['🚪', 'bases'], 'Mobília': ['🪑', 'bases'],
    'Poder de classe': ['⚔'], 'Habilidade de classe': ['⚔'], 'Origem': ['🎭'], 'Complicação': ['💢'], 'Parceiro': ['🤝'],
    'Serviço': ['🛎'], 'Dádiva': ['🔱'], 'Aba': ['🧭'], 'Ficha': ['📖'], 'Base': ['🏰'], 'Baú': ['📦'], 'Notícia': ['📰'], 'Anotação': ['📜'],
  };
  const limpar = h => String(h || '').replace(/<br\s*\/?>|<\/(p|div|li)>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

  function clicar(sel) { const b = document.querySelector(sel); if (b) b.click(); return !!b; }
  function irPara(sec) { return clicar('#main-nav .nav-link[data-section="' + sec + '"]'); }
  const centro = el => { if (el) setTimeout(() => el.scrollIntoView({ block: 'center' }), 80); };

  // ── O QUE É DO SITE E DA MESA (refeito a cada abertura: muda o tempo todo) ──
  function locais() {
    const out = [];
    const add = (tipo, nome, fonte, conteudo, ir) => {
      if (!nome) return;
      conteudo = String(conteudo || '');
      out.push({ tipo, nome, fonte, conteudo, ir, n: sem(nome), busca: sem(nome + ' ' + conteudo) });
    };
    document.querySelectorAll('#main-nav .nav-link[data-section]').forEach(a =>
      add('Aba', a.textContent.trim(), 'Abrir esta parte do site', '', () => irPara(a.dataset.section)));
    document.querySelectorAll('[data-cr-tab],[data-regras-tab],[data-cad-tab],[data-an-tab],[data-fi-tab]').forEach(b => {
      const sec = b.closest('section'), link = sec && document.querySelector('.nav-link[data-section="' + sec.id + '"]');
      if (b.hidden || !link) return;
      add('Aba', b.textContent.trim(), 'Em ' + link.textContent.trim(), '', () => {
        irPara(sec.id);
        if (b.dataset.regrasTab) clicar('[data-cr-tab="regras"]');
        b.click();
      });
    });
    try {
      const F = window.GA_Ficha, p = F && F.bau;
      if (p) p.fichas().forEach(f => add('Ficha', f.nome, f.inativa ? 'Personagem (não ativo na mesa)' : 'Personagem',
        f.inventario.map(i => i.nome + (i.qtd > 1 ? ' ×' + i.qtd : '')).join('\n'), () => F.abrirNaTela(f.id)));
    } catch (e) { console.warn('[busca]', e); }
    try {
      (window.GA_Bases ? window.GA_Bases.lista() : []).forEach(b => {
        const vai = () => { irPara('bases'); setTimeout(() => window.GA_Bases.abrir(b.id), 80); };
        add('Base', b.nome, 'Base do grupo', '', vai);
        if (window.GA_Bau) window.GA_Bau.ler(b.id).itens.forEach(i =>
          add('Baú', i.nome + (i.qtd > 1 ? ' ×' + i.qtd : ''), 'No baú de ' + b.nome, limpar(i.notas) || i.obs || i.nome, vai));
      });
    } catch (e) { console.warn('[busca]', e); }
    //  As notícias pela tela: só o que esta edição já está mostrando.
    document.querySelectorAll('#noticias article').forEach(el => {
      const t = el.querySelector('h1,h2,h3,h4');
      if (t) add('Notícia', t.textContent.trim(), 'Gazeta', el.textContent.trim().replace(/\s*\n\s*/g, '\n'), () => { irPara('noticias'); centro(el); });
    });
    //  As anotações são do MESTRE: na edição dos jogadores nem se olha para
    //  elas (o mesmo navegador pode ter as duas abertas).
    if (!jog()) try {
      const d = JSON.parse(localStorage.getItem('grifosAlados.anotacoes') || '{}');
      (function desce(l) {
        (l || []).forEach(r => {
          if (!r) return;
          add('Anotação', r.titulo || (r.texto || '').slice(0, 50), 'Anotações do mestre', r.texto, () => irPara('anotacoes'));
          desce(r.filhos);
        });
      })(d.ramos);
    } catch (e) {}
    return out;
  }
  //  Leva até a aba do resultado e escreve o nome na busca de lá.
  function abrirNoLugar(r) {
    if (r.ir) return r.ir();
    const o = ONDE[r.tipo];
    irPara(o[1]);
    if (o[2]) clicar('[data-cr-tab="' + o[2] + '"]');
    if (o[3]) clicar('[data-regras-tab="' + o[3] + '"]');
    const onde = o[3] ? document.querySelector('[data-regras-panel="' + o[3] + '"]')
      : o[2] ? document.querySelector('[data-cr-panel="' + o[2] + '"]') : document.getElementById(o[1]);
    setTimeout(() => {
      const c = onde && onde.querySelector(o[1] === 'bases' ? '.bs-catalogo-busca' : '.cr-busca:not(.bau-busca), .pa-busca');
      if (!c) return;
      const det = c.closest('details'); if (det) det.open = true;
      c.value = r.nome; c.dispatchEvent(new Event('input', { bubbles: true }));
      c.scrollIntoView({ block: 'center' });
    }, 60);
  }
  function temLugar(r) {
    if (r.ir) return true;
    const o = ONDE[r.tipo];
    return !!(o && o[1] && document.querySelector('#main-nav .nav-link[data-section="' + o[1] + '"]') &&
      (!o[2] || document.querySelector('[data-cr-tab="' + o[2] + '"]')));
  }

  // ── PROCURAR: o nome vale mais que o texto ───────────────────────
  function procurar(q, tipo, deCasa) {
    const t = sem(q).trim(), termos = t.split(/\s+/).filter(Boolean);
    if (!termos.length) return [];
    const B = window.GA_BuscaRegras, saida = [];
    deCasa.concat(B ? B.indice() : []).forEach(r => {
      if (!termos.every(x => r.busca.indexOf(x) >= 0)) return;
      if (tipo && r.tipo !== tipo) { saida.push({ r, p: -1 }); return; }   // só para a contagem dos filtros
      const n = r.n || (r.n = sem(r.nome)), limpo = n.replace(/^[^a-z0-9]+/, '');
      const p = limpo === t ? 100 : limpo.indexOf(t) === 0 ? 80 : n.split(/[^a-z0-9]+/).some(w => w.indexOf(t) === 0) ? 65
        : n.indexOf(t) >= 0 ? 55 : termos.every(x => n.indexOf(x) >= 0) ? 45 : termos.some(x => n.indexOf(x) >= 0) ? 20 : 10;
      //  ⭐ (09/12/2026, ideia 17) o favorito passa na frente de um igual a ele
      const fav = window.GA_Favoritos && window.GA_Favoritos.tem(r.tipo, r.nome) ? 12 : 0;
      saida.push({ r, p: p + fav + (r.ir ? 4 : 0) - Math.min(8, n.length / 20) });
    });
    return saida.sort((a, b) => b.p - a.p);
  }
  //  Marca os termos. Procura no texto dobrado letra a letra, para a posição
  //  bater mesmo com acento; o escape vem por fatia, nunca depois de marcar.
  function marcar(txt, q) {
    const termos = sem(q).split(/\s+/).filter(x => x.length > 2);
    const car = [...String(txt)], de = [];
    let s = '';
    car.forEach((c, i) => { const d = sem(c); s += d; for (let k = 0; k < d.length; k++) de.push(i); });
    const lig = new Array(car.length).fill(false);
    termos.forEach(t => { for (let i = s.indexOf(t); i >= 0; i = s.indexOf(t, i + t.length)) for (let k = i; k < i + t.length; k++) lig[de[k]] = true; });
    let h = '', i = 0;
    while (i < car.length) {
      let j = i; while (j < car.length && lig[j] === lig[i]) j++;
      const p = esc(car.slice(i, j).join(''));
      h += lig[i] ? '<mark>' + p + '</mark>' : p; i = j;
    }
    return h;
  }
  function trecho(r, q) {
    const c = r.conteudo.replace(/\s+/g, ' ').trim(), t = sem(q).split(/\s+/).filter(Boolean)[0] || '';
    const i = sem(c).indexOf(t), ini = i > 50 ? i - 40 : 0;
    return (ini ? '…' : '') + c.slice(ini, ini + 130);
  }

  //  ⭐ OS FAVORITOS (09/12/2026, ideia 17; a lista mora em js/favoritos.js).
  //  A estrela fica fora do botão do resultado (botão dentro de botão não
  //  vale) e, com a busca vazia, a lista aparece no lugar do "comece a digitar".
  function estrela(r) {
    const F = window.GA_Favoritos;
    if (!F) return '';
    const on = F.tem(r.tipo, r.nome);
    return `<button type="button" class="bg-fav" data-bg-fav aria-pressed="${on}" title="${on ? 'Favorito. Clique para tirar' : 'Marcar como favorito'}"
      aria-label="${on ? 'Tirar dos favoritos' : 'Marcar como favorito'}: ${esc(r.nome)}">${on ? '⭐' : '☆'}</button>`;
  }
  function favoritos(deCasa) {
    const F = window.GA_Favoritos, B = window.GA_BuscaRegras;
    if (!F) return [];
    const mapa = new Map();
    deCasa.concat(B ? B.indice() : []).forEach(r => { const k = r.tipo + '|' + r.nome; if (!mapa.has(k)) mapa.set(k, r); });
    //  o que sumiu (uma ficha apagada, uma base vendida) continua na lista, para a ⭐ poder tirar
    return F.lista().map(f => mapa.get(f.t + '|' + f.n) ||
      { tipo: f.t, nome: f.n, fonte: 'não está mais aqui', conteudo: '', n: sem(f.n), busca: '' });
  }

  let modal = null;
  function abrir() {
    if (modal && modal.isConnected) { modal.querySelector('[data-bg-q]').focus(); return; }
    if (!window.GA_abrirModal) return;
    const deCasa = locais();
    let tipo = '', lista = [], sel = 0, aberto = null, t;
    modal = window.GA_abrirModal(`
      <div class="ga-modal-cab"><span>🔎 Procurar em tudo</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <input type="text" class="bg-campo" data-bg-q placeholder="magia, poder, item, regra, criatura, ficha, aba…" aria-label="Procurar em tudo" autocomplete="off">
      <div class="bg-chips" data-bg-chips></div><div class="bg-lista" data-bg-l></div>
      <p class="bg-dica">↑ ↓ escolhem · Enter abre · Esc fecha · <strong>Ctrl+K</strong> chama de qualquer lugar</p>`);
    modal.classList.add('bg-overlay');
    const eu = modal, q = eu.querySelector('[data-bg-q]'), l = eu.querySelector('[data-bg-l]'), ch = eu.querySelector('[data-bg-chips]');
    function desenhar() {
      const vazia = !q.value.trim();
      const todos = procurar(q.value, tipo, deCasa), conta = {};
      todos.forEach(x => { conta[x.r.tipo] = (conta[x.r.tipo] || 0) + 1; });
      if (tipo && !conta[tipo]) { tipo = ''; return desenhar(); }
      const certos = tipo ? todos.filter(x => x.r.tipo === tipo) : todos;
      lista = vazia ? favoritos(deCasa) : certos.slice(0, MAX).map(x => x.r);
      sel = Math.max(0, Math.min(sel, lista.length - 1));
      ch.innerHTML = Object.keys(conta).length > 1 ? [['', 'Tudo', todos.length]].concat(Object.keys(conta).sort((a, b) => conta[b] - conta[a]).map(k => [k, k, conta[k]]))
        .map(([k, rot, n]) => `<button type="button" class="bg-chip${k === tipo ? ' bg-chip--on' : ''}" data-bg-tipo="${esc(k)}" aria-pressed="${k === tipo}">${esc(rot)} ${n}</button>`).join('') : '';
      l.innerHTML = (vazia ? '<p class="bg-vazio">Comece a digitar. Não precisa de acento.</p>' +
          (lista.length ? '<p class="bg-fav-tit">⭐ Seus favoritos</p>'
            : (window.GA_Favoritos ? '<p class="bg-vazio">Marque a ☆ de um resultado e ele passa a aparecer aqui.</p>' : '')) : '') +
        (!vazia && !lista.length ? '<p class="bg-vazio">Nada encontrado.</p>'
        : lista.map((r, i) => `<div class="bg-item${i === sel ? ' bg-item--sel' : ''}" data-bg-i="${i}">${estrela(r)}
            <button type="button" class="bg-cab" aria-expanded="${aberto === r}"><span aria-hidden="true">${(ONDE[r.tipo] || ['•'])[0]}</span>
              <span class="bg-nome">${marcar(r.nome, q.value)}<small>${esc(r.tipo)}${r.fonte ? ' · ' + esc(String(r.fonte).slice(0, 80)) : ''}</small>
              ${aberto === r || r.tipo === 'Aba' ? '' : '<em>' + marcar(trecho(r, q.value), q.value) + '</em>'}</span></button>
            ${aberto === r ? `<div class="bg-corpo"><div class="ga-texto">${marcar(r.conteudo, q.value)}</div>
              <div class="bg-acoes">${temLugar(r) ? '<button type="button" class="ga-btn-principal" data-bg-ir>➜ Ir até lá</button>' : ''}
              ${r.conteudo ? '<button type="button" class="ga-btn-sec" data-bg-copiar>⧉ Copiar</button>' : ''}</div></div>` : ''}</div>`).join('') +
          (!vazia && certos.length > MAX ? `<p class="bg-vazio">+${certos.length - MAX} resultados. Escreva mais uma palavra ou escolha um tipo.</p>` : ''));
    }
    function aVista() { const el = l.querySelector('.bg-item--sel'); if (el) el.scrollIntoView({ block: 'nearest' }); }
    function usar(r) {
      if (r.ir && !r.conteudo) { eu._fechar(); abrirNoLugar(r); return; }
      aberto = aberto === r ? null : r; desenhar(); aVista();
    }
    q.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { t = 0; sel = 0; aberto = null; desenhar(); l.scrollTop = 0; }, 120);
    });
    q.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!lista.length) return;
        sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + lista.length) % lista.length;
        l.querySelectorAll('.bg-item').forEach((el, i) => el.classList.toggle('bg-item--sel', i === sel)); aVista();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (t) { clearTimeout(t); t = 0; sel = 0; aberto = null; desenhar(); }   // ainda não tinha desenhado o que foi digitado
        if (lista[sel]) usar(lista[sel]);
      }
    });
    eu.addEventListener('click', e => {
      const c = e.target.closest('[data-bg-tipo]');
      if (c) { tipo = c.dataset.bgTipo; sel = 0; desenhar(); q.focus(); return; }
      const it = e.target.closest('[data-bg-i]'); if (!it) return;
      const r = lista[+it.dataset.bgI];
      if (e.target.closest('[data-bg-fav]')) {
        window.GA_Favoritos.alternar(r.tipo, r.nome);
        const i = it.dataset.bgI;
        desenhar();
        //  o foco volta para a mesma estrela (quem chegou pelo Tab não se perde)
        const de = l.querySelector('[data-bg-i="' + i + '"] [data-bg-fav]');
        if (de) de.focus({ preventScroll: true });
        return;
      }
      if (e.target.closest('[data-bg-ir]')) { eu._fechar(); return abrirNoLugar(r); }
      const cp = e.target.closest('[data-bg-copiar]');
      if (cp) { if (navigator.clipboard) navigator.clipboard.writeText(r.nome + '\n' + r.fonte + '\n\n' + r.conteudo).then(() => { cp.textContent = '✓ Copiado'; }, () => {}); return; }
      if (e.target.closest('.bg-cab')) { sel = +it.dataset.bgI; usar(r); q.focus({ preventScroll: true }); }
    });
    //  o bestiário pode chegar com a busca aberta
    document.addEventListener('ga-pacote', function refaz() {
      if (eu.isConnected) desenhar(); else document.removeEventListener('ga-pacote', refaz);
    });
    desenhar(); q.focus();
  }

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); abrir(); }
  });
  function init() {
    const nav = document.querySelector('#main-nav .nav-inner');
    if (!nav) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'nav-link bg-botao'; b.textContent = '🔎 Procurar'; b.title = 'Procurar em tudo (Ctrl+K)';
    b.addEventListener('click', () => setTimeout(abrir, 0));
    nav.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.GA_BuscaGeral = { abrir: abrir, procurar: q => procurar(q, '', locais()).map(x => x.r), marcar: marcar };
})();
