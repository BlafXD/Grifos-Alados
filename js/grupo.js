// ═══════════════════════════════════════════════════════════════════
//  GRUPO.JS — 👥 o grupo inteiro numa tela, e 🙈 a rolagem secreta
//  (01/12/2026). Sub-aba do 🎛 Mestre (js/doca.js); só mestre e auxiliar.
//
//  Não grava nada em ficha nenhuma: lê o que o banco já entrega ao mestre
//  (GA_Ficha.grupo) e rola com o bônus da ficha. A rolagem NÃO vai para o
//  banco: fica entre as escondidas deste aparelho (js/rolagens.js), de onde
//  pode ser revelada depois, uma a uma.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const COLUNAS = [['fortitude', 'Fort'], ['reflexos', 'Ref'], ['vontade', 'Von'], ['percepcao', 'Perc'], ['intuicao', 'Intui'], ['iniciativa', 'Inic']];
  const CH = 'grifosAlados.grupo';
  let pref = {}; try { pref = JSON.parse(localStorage.getItem(CH)) || {}; } catch (e) {}
  const guardar = () => window.GA_guardar(CH, JSON.stringify(pref));
  let mesa = {}, modal = null, modo = 'visao', botao = null, mini = null;
  let lotes = [];                       // as rolagens secretas desta sessão, a mais nova primeiro
  const abertos = new Set(), fora = new Set();
  let form = { teste: 'pericia:percepcao', cd: '', extra: '' };

  const sinal = n => (n < 0 ? '−' : '+') + Math.abs(n);
  const mando = () => !!(mesa.souMembro && mesa.transmite && window.GA_Sala && window.GA_Sala.id);
  const grupo = () => { try { return (window.GA_Ficha && window.GA_Ficha.grupo ? window.GA_Ficha.grupo() : []).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); } catch (e) { console.warn('[grupo]', e); return []; } };
  const per = (p, k) => p.pericias.find(x => x.k === k) || { v: 0, n: k, t: false };
  const catalogo = () => { const D = window.GA_FichaData || {};
    return { pericias: (D.PERICIAS || []).filter(p => !p.multipla), atributos: D.ATRIBUTOS || [] }; };
  const nomeTeste = v => { const [t, k] = String(v).split(':'), c = catalogo(), x = (t === 'atributo' ? c.atributos : c.pericias).find(y => y.chave === k); return x ? x.nome : k; };
  function quandoFoi(t) {
    if (!t || typeof t !== 'number') return '';
    const m = Math.round((Date.now() - t) / 60000);
    return m < 2 ? 'agora' : m < 60 ? 'há ' + m + ' min' : m < 1440 ? 'há ' + Math.round(m / 60) + ' h' : 'há ' + Math.round(m / 1440) + ' dia' + (m >= 2880 ? 's' : '');
  }

  // ═══ A CONTA DO QUE ROLA (pura: tests/grupo.test.cjs) ══════════════
  //  passou? null quando não há CD. 20 e 1 naturais não decidem perícia:
  //  no Tormenta20 só o ataque acerta ou erra sozinho (p. 222).
  const veredito = (total, cd) => (cd == null ? null : total >= cd);
  function resumo(lote) {
    const l = lote.itens.slice().sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'));
    return { itens: l, passaram: l.filter(x => veredito(x.total, lote.cd) === true).map(x => x.nome), falharam: l.filter(x => veredito(x.total, lote.cd) === false).map(x => x.nome) };
  }
  const numero = v => { const n = parseInt(String(v).trim(), 10); return String(v).trim() === '' || isNaN(n) ? null : n; };
  function faixaVida(p) {
    if (p.morto) return 'morto';
    if (p.pv.atual <= 0) return 'caido';
    const r = p.pv.max ? p.pv.atual / p.pv.max : 1;
    return r <= 0.25 ? 'mal' : r <= 0.5 ? 'meio' : '';
  }

  // ── ROLAR EM SEGREDO ──────────────────────────────────────────────
  function rolar(quem, teste, cd, extra) {
    const R = window.GA_Rolagens, F = window.GA_Ficha, [tipo, chave] = teste.split(':');
    if (!R || !R.rolarOculta) return;
    const itens = [];
    quem.forEach(p => {
      const b = F.bonusDe(p.id, { tipo: tipo, chave: chave });
      if (!b) return;
      const tot = b.bonus + (extra || 0);
      const r = R.rolarOculta('1d20' + (tot ? (tot < 0 ? tot : '+' + tot) : ''), '🎯 ' + p.nome, b.rotulo + (extra ? ' (' + sinal(extra) + ' do mestre)' : ''));
      if (r) itens.push({ id: r.id, fichaId: p.id, nome: p.nome, total: r.total, detalhe: r.detalhe, natural: r.natural });
    });
    if (!itens.length) return avisar('Não deu para rolar: só mestre e auxiliar rolam em segredo.');
    lotes.unshift({ teste: nomeTeste(teste), cd: cd, em: Date.now(), itens: itens });
    lotes = lotes.slice(0, 12);
    pintar();
  }
  function avisar(t) { const p = modal && modal.querySelector('[data-gr-aviso]'); if (p) { p.hidden = !t; p.textContent = t || ''; } }
  function revelar(id) {
    const R = window.GA_Rolagens;
    return R.revelar(id).then(ok => {
      lotes.forEach(l => l.itens.forEach(x => { if (x.id === id && ok) x.revelada = true; }));
      if (!ok) avisar('Não deu para revelar: ela já foi apagada, ou foi rolada com outra conta.');
      pintar(); return ok;
    });
  }
  //  some da lista só o que ainda é segredo; a revelada já é da mesa
  const viva = id => !!(window.GA_Rolagens.ocultas && window.GA_Rolagens.ocultas().some(o => o.id === id));

  function htmlLotes() {
    if (!lotes.length) return '<p class="gr-vazio">Nada rolado ainda. Os jogadores não veem, não ouvem e não recebem nada.</p>';
    return lotes.map((l, i) => {
      const s = resumo(l), abertas = l.itens.filter(x => !x.revelada && viva(x.id));
      return `<div class="gr-lote"><p class="gr-lote-cab"><b>${esc(l.teste)}</b>${l.cd == null ? '' : ' · CD ' + l.cd} <small>${esc(new Date(l.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))}</small>
        ${abertas.length > 1 ? `<button type="button" class="gd-link" data-gr-revelar-todas="${i}">👁 revelar as ${abertas.length}</button>` : ''}
        <button type="button" class="gd-link" data-gr-tira="${i}">tirar daqui</button></p>
        <ul class="gr-res">${s.itens.map(x => { const v = veredito(x.total, l.cd);
          return `<li${v === true ? ' class="gr-ok"' : v === false ? ' class="gr-nao"' : ''}><span>${esc(x.nome)}</span><b>${x.total}</b><small>${x.detalhe}</small>
          <em>${v === true ? '✔ passou' : v === false ? '✖ falhou' : ''}${x.natural === 20 ? ' ⭐' : x.natural === 1 ? ' 💀' : ''}</em>
          ${x.revelada ? '<i>👁 revelada</i>' : viva(x.id) ? `<button type="button" class="gd-link" data-gr-revelar="${esc(x.id)}">👁 revelar</button>` : ''}</li>`; }).join('')}</ul>
        ${l.cd != null && l.itens.length > 1 ? `<p class="gr-soma">${s.passaram.length ? '✔ ' + esc(s.passaram.join(', ')) : 'ninguém passou'}${s.falharam.length && s.passaram.length ? ' · ✖ ' + esc(s.falharam.join(', ')) : ''}</p>` : ''}</div>`;
    }).join('');
  }

  // ── A VISÃO DO GRUPO ──────────────────────────────────────────────
  const barra = (tipo, p) => { const t = Math.max(1, p.max + (p.temp || 0)), w = v => Math.max(0, Math.min(100, Math.round(v / t * 100)));
    return `<span class="gr-barra gr-barra--${tipo}" aria-hidden="true"><i style="width:${w(p.atual)}%"></i>${p.temp ? `<i class="gr-barra-temp" style="width:${w(p.temp)}%"></i>` : ''}</span>`; };
  const ponto = (tipo, p) => `<b>${p.atual}</b><span>/${p.max}</span>${p.temp ? `<em title="temporários">+${p.temp}</em>` : ''}${p.manchado ? `<em class="gr-mancha" title="PV manchado: não volta com cura">🩸${p.manchado}</em>` : ''}${barra(tipo, p)}`;
  const condicoes = p => (p.morto ? ['💀 morto'] : p.vital ? ['🩸 caído'] : []).concat(p.lesoes ? ['🩹 ' + p.lesoes + (p.lesoes > 1 ? ' lesões' : ' lesão')] : [], p.condicoes);
  const chips = l => (l.length ? `<span class="gr-conds">${l.map(c => `<span>${esc(c)}</span>`).join('')}</span>` : '');
  function botaoPer(p, k) {
    const x = per(p, k);
    return `<button type="button" class="gr-n${x.t ? ' gr-n--t' : ''}" data-gr-rolar="${esc(k)}" data-id="${esc(p.id)}" title="🙈 Rolar ${esc(x.n)} de ${esc(p.nome)} em segredo${x.t ? ' (treinada)' : ''}">${sinal(x.v)}</button>`;
  }
  function detalhe(p) {
    const l = [['RD', [p.rd ? 'total ' + p.rd : '', p.reducoes].filter(Boolean).join(' · ')], ['Resistências', p.resistencias], ['Imunidades', p.imunidades], ['Em jogo', p.efeitos.join(', ')],
      ['Outras condições', p.livres.join(', ')], ['Carga', p.carga + ' de ' + p.limite + (p.carga > p.limite ? ' ⚠' : '')], ['T$', p.tibares.toLocaleString('pt-BR')], ['Tamanho', p.tamanho], ['Salva', quandoFoi(p.atualizadoEm)]]
      .filter(x => x[1]);
    return `<dl class="gr-det">${l.map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>
      <div class="gr-pers">${p.pericias.map(x => `<button type="button" class="gr-per${x.t ? ' gr-n--t' : ''}" data-gr-rolar="${esc(x.k)}" data-id="${esc(p.id)}" title="🙈 Rolar em segredo">${esc(x.n)} <b>${sinal(x.v)}</b></button>`).join('')}${p.oficios.map(o => `<span class="gr-per">${esc(o.n)} <b>${sinal(o.v)}</b></span>`).join('')}</div>`;
  }
  function htmlVisao(g) {
    const c = catalogo().pericias, extra = c.some(p => p.chave === pref.extra) ? pref.extra : 'furtividade', cols = COLUNAS.concat([[extra, '']]);
    const maior = k => Math.max(...g.map(p => per(p, k).v)), n = cols.length + 5;
    const tot = g.reduce((s, p) => ({ a: s.a + Math.max(0, p.pv.atual), m: s.m + p.pv.max, x: s.x + p.pm.atual, y: s.y + p.pm.max }), { a: 0, m: 0, x: 0, y: 0 });
    return `<p class="gr-soma">${g.length} ${g.length === 1 ? 'personagem' : 'personagens'} · nível médio ${Math.round(g.reduce((s, p) => s + p.nivel, 0) / g.length * 10) / 10} · PV ${tot.a}/${tot.m} · PM ${tot.x}/${tot.y} <small>· clique num número para rolar em segredo${g.length > 1 ? ' · o traço embaixo marca o melhor do grupo' : ''}</small></p>
      <div class="gr-caixa"><table class="gr-tab"><thead><tr><th>Personagem</th><th>PV</th><th>PM</th><th title="Defesa">Def</th><th title="Deslocamento">Desl</th>
      ${COLUNAS.map(x => `<th title="${esc(nomeTeste('pericia:' + x[0]))}">${x[1]}</th>`).join('')}<th><select data-gr-extra aria-label="Outra perícia na última coluna">${c.map(p => `<option value="${p.chave}"${p.chave === extra ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></th></tr></thead>
      <tbody>${g.map(p => `<tr class="gr-linha gr-vida--${faixaVida(p)}" data-gr-id="${esc(p.id)}">
        <th scope="row"><span class="gr-nome"><button type="button" class="gr-mais" data-gr-mais="${esc(p.id)}" aria-expanded="${abertos.has(p.id)}" aria-label="Mais sobre ${esc(p.nome)}">${abertos.has(p.id) ? '▾' : '▸'}</button>
          <button type="button" class="gr-abrir" data-gr-abrir="${esc(p.id)}" title="Abrir a ficha">${esc(p.nome)}</button></span>
          <small>${esc([p.classes || 'nível ' + p.nivel, p.jogador].filter(Boolean).join(' · '))}</small>${chips(condicoes(p))}</th>
        <td data-l="PV">${ponto('pv', p.pv)}</td><td data-l="PM">${ponto('pm', p.pm)}</td><td data-l="Def"><b>${p.defesa}</b></td><td data-l="Desl">${p.desloc}m</td>
        ${cols.map(x => `<td data-l="${esc(x[1] || nomeTeste('pericia:' + x[0]))}"${g.length > 1 && per(p, x[0]).v === maior(x[0]) ? ' class="gr-maior" title="O melhor do grupo"' : ''}>${botaoPer(p, x[0])}</td>`).join('')}</tr>
        ${abertos.has(p.id) ? `<tr class="gr-linha-det"><td colspan="${n}">${detalhe(p)}</td></tr>` : ''}`).join('')}</tbody></table></div>
      ${lotes.length ? '<h3 class="gr-tit">🙈 Rolagens secretas</h3>' + htmlLotes() : ''}`;
  }
  function htmlSecreta(g) {
    const c = catalogo(), op = (t, x) => `<option value="${t}:${x.chave}"${form.teste === t + ':' + x.chave ? ' selected' : ''}>${esc(x.nome)}</option>`;
    const [tipo, chave] = form.teste.split(':');
    const val = p => { const b = window.GA_Ficha.bonusDe(p.id, { tipo: tipo, chave: chave }); return b ? b.bonus : 0; };
    return `<form class="gr-form" data-gr-form><label>Teste <select data-gr-f="teste"><optgroup label="Perícias">${c.pericias.map(p => op('pericia', p)).join('')}</optgroup><optgroup label="Atributos">${c.atributos.map(a => op('atributo', a)).join('')}</optgroup></select></label>
      <label>CD <input type="number" data-gr-f="cd" value="${esc(form.cd)}" placeholder="sem CD" inputmode="numeric"></label>
      <label title="Uma ajuda, uma penalidade do lugar…">Bônus para todos <input type="number" data-gr-f="extra" value="${esc(form.extra)}" placeholder="0" inputmode="numeric"></label>
      <div class="ts-chips gr-quem">${g.map(p => `<label class="ts-chip"><input type="checkbox" data-gr-quem="${esc(p.id)}"${fora.has(p.id) ? '' : ' checked'}><span>${esc(p.nome)} <small>${sinal(val(p))}</small></span></label>`).join('')}</div>
      <p class="gr-aviso" data-gr-aviso role="alert" hidden></p>
      <button type="submit" class="ga-btn-principal gr-fogo">🙈 Rolar em segredo</button></form>
      <div data-gr-lotes>${htmlLotes()}</div>`;
  }
  function corpo() {
    const g = grupo();
    const n = window.GA_FichasAtivas ? window.GA_FichasAtivas.quantas() : 0;
    const nota = n ? `<p class="gr-vazio">⏸ ${n} ${n === 1 ? 'ficha não ativa fica' : 'fichas não ativas ficam'} de fora. Troque em 📖 Ficha, no bloco “Da mesa, ao vivo”.</p>` : '';
    if (!g.length) return nota || '<p class="gr-vazio">Nenhuma ficha vinculada a esta campanha ainda. O jogador vincula a dele no cartão 🎲 Campanha da ficha.</p>';
    return (modo === 'secreta' ? htmlSecreta(g) : htmlVisao(g)) + nota;
  }
  function pintar() {
    pintarMini();
    if (!modal || !modal.isConnected) return;
    const el = modal.querySelector('[data-gr-corpo]'), f = document.activeElement;
    //  quem está escrevendo no formulário não perde o campo: só os resultados mudam
    if (el.contains(f) && /^(INPUT|SELECT)$/.test(f.tagName) && f.type !== 'checkbox') {
      const l = el.querySelector('[data-gr-lotes]'); if (l) l.innerHTML = htmlLotes();
      return;
    }
    const h = corpo();
    if (el._h === h) return;
    const foco = el.contains(f) ? ['grRolar', 'grMais', 'grAbrir', 'grQuem', 'grRevelar'].map(k => f.dataset[k] !== undefined ? [k, f.dataset[k], f.dataset.id] : null).find(Boolean) : null;
    const rola = (el.querySelector('.gr-caixa') || {}).scrollLeft || 0;
    el._h = h; el.innerHTML = h;
    const cx = el.querySelector('.gr-caixa'); if (cx) cx.scrollLeft = rola;
    if (foco) { const b = [...el.querySelectorAll('button,input')].find(x => x.dataset[foco[0]] === foco[1] && x.dataset.id === foco[2]); if (b) b.focus({ preventScroll: true }); }
  }
  function abrir() {
    if (!mando()) return;
    modal = window.GA_abrirModal(`<div class="ga-modal-cab"><span>👥 Grupo</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <div class="gr-modos" role="tablist"><button type="button" role="tab" data-gr-modo="visao">👁 Visão do grupo</button><button type="button" role="tab" data-gr-modo="secreta">🙈 Rolagem secreta</button></div><div data-gr-corpo></div>`);
    modal.querySelector('.ga-modal').classList.add('gr-modal');
    modal.addEventListener('click', clicar);
    modal.addEventListener('change', mudar);
    modal.addEventListener('input', e => { const k = e.target.dataset.grF; if (k && k !== 'teste') form[k] = e.target.value; });
    modal.addEventListener('submit', e => { e.preventDefault(); disparar(); });
    marcar(); pintar();
  }
  function marcar() { modal.querySelectorAll('[data-gr-modo]').forEach(b => b.setAttribute('aria-selected', b.dataset.grModo === modo)); }
  function disparar() {
    const quem = grupo().filter(p => !fora.has(p.id)), cd = numero(form.cd);
    avisar('');
    if (!quem.length) return avisar('Marque quem rola.');
    rolar(quem, form.teste, cd, numero(form.extra) || 0);
  }
  function mudar(e) {
    const t = e.target;
    if (t.dataset.grExtra !== undefined) { pref.extra = t.value; guardar(); t.blur(); return pintar(); }
    if (t.dataset.grF === 'teste') { form.teste = t.value; t.blur(); return pintar(); }
    if (t.dataset.grQuem) { if (t.checked) fora.delete(t.dataset.grQuem); else fora.add(t.dataset.grQuem); }
  }
  function clicar(e) {
    const c = s => e.target.closest(s);
    let b;
    if ((b = c('[data-gr-modo]'))) { modo = b.dataset.grModo; marcar(); modal.querySelector('[data-gr-corpo]')._h = ''; return pintar(); }
    if ((b = c('[data-gr-mais]'))) { const id = b.dataset.grMais; if (abertos.has(id)) abertos.delete(id); else abertos.add(id); return pintar(); }
    if ((b = c('[data-gr-rolar]'))) { const p = grupo().find(x => x.id === b.dataset.id); if (p) rolar([p], 'pericia:' + b.dataset.grRolar, null, 0); return; }
    if ((b = c('[data-gr-revelar]'))) { b.disabled = true; return void revelar(b.dataset.grRevelar); }
    if ((b = c('[data-gr-revelar-todas]'))) { b.disabled = true; const l = lotes[+b.dataset.grRevelarTodas]; return void l.itens.filter(x => !x.revelada && viva(x.id)).reduce((p, x) => p.then(() => revelar(x.id)), Promise.resolve()); }
    if ((b = c('[data-gr-tira]'))) { lotes.splice(+b.dataset.grTira, 1); return pintar(); }
    if ((b = c('[data-gr-abrir]'))) { const id = b.dataset.grAbrir; if (window.GA_Doca) window.GA_Doca.fechar(); if (modal && modal.isConnected) modal._fechar(); return void window.GA_Ficha.abrirNaTela(id); }
  }

  // ── A COLUNA: o lançador da doca e a versão que se fixa na tela ────
  function pintarMini() {
    const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : null;
    if (!col) return;
    if (!mando()) { if (botao) botao.remove(); if (mini) mini.remove(); return; }
    if (!botao) { botao = document.createElement('button'); botao.type = 'button'; botao.id = 'gaGrupo'; botao.className = 'ga-lanc'; botao.textContent = '👥 Grupo'; botao.addEventListener('click', abrir); }
    if (!botao.parentNode) col.appendChild(botao);
    if (!mini) { mini = document.createElement('div'); mini.className = 'gr-mini'; mini.addEventListener('click', e => { const b = e.target.closest('[data-gr-mini]'); if (b) window.GA_Ficha.abrirNaTela(b.dataset.grMini); }); }
    const h = grupo().map(p => `<button type="button" class="gr-mini-item gr-vida--${faixaVida(p)}" data-gr-mini="${esc(p.id)}" title="Abrir a ficha de ${esc(p.nome)}"><span class="gr-mini-nome">${esc(p.nome)} <small>🛡 ${p.defesa}</small></span>
      <span class="gr-mini-n">❤ ${p.pv.atual}/${p.pv.max}${p.pv.temp ? ' +' + p.pv.temp : ''}</span><span class="gr-mini-n">✦ ${p.pm.atual}/${p.pm.max}</span>${barra('pv', p.pv)}${chips(condicoes(p))}</button>`).join('') || '<p class="gr-vazio">Nenhuma ficha nesta campanha.</p>';
    if (mini._h !== h) { mini._h = h; mini.innerHTML = h; }
    if (!mini.parentNode) col.appendChild(mini);
  }
  function init() {
    if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(m => { mesa = m; pintar(); });
    let t = 0;
    if (window.GA_Ficha && window.GA_Ficha.aoMudar) window.GA_Ficha.aoMudar(() => { if (!t) t = setTimeout(() => { t = 0; if (mando()) pintar(); }, 120); });
    if (window.GA_RegrasMesa) window.GA_RegrasMesa.aoMudar(() => { if (mando()) pintar(); });
  }
  if (document.readyState === 'complete') init(); else document.addEventListener('DOMContentLoaded', init);
  window.GA_Grupo = { abrir: abrir, puro: { veredito: veredito, resumo: resumo, numero: numero, faixaVida: faixaVida } };
})();
