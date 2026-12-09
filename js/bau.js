// ═══════════════════════════════════════════════════════════════════
//  BAU.JS — 📦 o baú do grupo, um por base (30/11/2026)
//  Guardar tira da mochila e põe no baú; puxar faz o contrário. A descrição
//  viaja junto (e, se o item não tinha, vem do catálogo); a arma leva o
//  ataque dela, a armadura e o escudo levam a peça da Defesa.
//
//  ONDE MORA: mesas/<sala>/jogadores/inventario/bau_<idDaBase> — o único
//  caminho em que todo membro já escreve, então nenhuma regra mudou:
//    i/<id>  { nome, qtd, espacos, cada, obs, notas, pecas(JSON), obj(JSON, 🛡), por, em }
//    t       os T$ do baú
//    h/<id>  { q, por, em } — o caderno de quem mexeu
//  Fora de campanha, o baú vive só no espelho local (GA_Inbox).
//
//  NADA SE PERDE NEM DOBRA: guardar grava no banco ANTES de tirar da
//  mochila; puxar tira do banco por TRANSAÇÃO antes de pôr na mochila — se
//  dois puxam a última poção ao mesmo tempo, só um leva.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const PRE = 'bau_', MAX_LOG = 40;
  const ICONE = { weapon: '⚔', armor: '🛡', misc: '🎒' };
  const arred = n => Math.round(n * 100) / 100;
  const num = (v, p) => (typeof v === 'number' && isFinite(v) ? v : p);
  const inteiro = v => Math.max(0, parseInt(v, 10) || 0);
  const moeda = n => 'T$ ' + num(n, 0).toLocaleString('pt-BR');
  const tirarTags = h => String(h || '').replace(/<br\s*\/?>|<\/(p|div)>/gi, '\n').replace(/<[^>]*>/g, '');
  const sala = () => (window.GA_Sala && window.GA_Sala.id) || '';
  const portas = () => (window.GA_Ficha && window.GA_Ficha.bau) || null;
  const novoId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let vivo = null;                    // o mapa do banco, quando ele responde
  const filtros = {}, ocupado = {};   // por base

  // ── LER ──────────────────────────────────────────────────────────
  const mapa = () => vivo || (window.GA_Inbox ? window.GA_Inbox.mapa() : {});
  function lerPecas(p) { try { return (typeof p === 'string' && JSON.parse(p)) || {}; } catch (e) { return {}; } }
  //  🛡 o estado do item como objeto (dano, avaria, tipo — 09/12/2026)
  function lerObj(p) { try { const o = typeof p === 'string' && p ? JSON.parse(p) : null; return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
  function ler(baseId) {
    const b = mapa()[PRE + baseId] || {};
    const itens = Object.keys(b.i || {}).map(id => Object.assign({}, b.i[id], { id: id }))
      .filter(x => typeof x.nome === 'string' && inteiro(x.qtd) > 0)
      .map(x => ({ id: x.id, nome: x.nome, qtd: inteiro(x.qtd), espacos: Math.max(0, num(x.espacos, 1)), cada: x.cada !== false,
        obs: String(x.obs || ''), notas: String(x.notas || ''), pecas: lerPecas(x.pecas), por: String(x.por || ''),
        ...(lerObj(x.obj) ? { obj: lerObj(x.obj) } : {}) }))
      .sort((a, c) => a.nome.localeCompare(c.nome, 'pt-BR'));
    const log = Object.values(b.h || {}).filter(x => x && x.q).sort((a, c) => num(c.em, 0) - num(a.em, 0));
    return { itens: itens, t: Math.max(0, num(b.t, 0)), log: log };
  }
  const esp = it => (it.cada ? it.espacos * it.qtd : it.espacos);
  function resumo(baseId) {
    const d = ler(baseId), n = d.itens.reduce((s, i) => s + i.qtd, 0);
    return [n ? n + (n === 1 ? ' item' : ' itens') : '', d.t ? moeda(d.t) : ''].filter(Boolean).join(' e ');
  }

  // ── ESCREVER ─────────────────────────────────────────────────────
  //  A referência do banco, null (só local), ou lança o porquê de não poder.
  function refBau(baseId) {
    if (!sala()) return null;
    const e = window.GA_Mesa && window.GA_Mesa.estado();
    if (!e || !e.configurado) return null;
    const db = window.GA_Mesa.db && window.GA_Mesa.db();
    if (!db) throw new Error('A mesa ao vivo não carregou. Recarregue a página e tente de novo.');
    if (!e.usuario) throw new Error('Entre com o Google (aba 🎲 Mesa) para mexer no baú.');
    if (!e.escreve) throw new Error('A sua conta não pode mexer no baú desta mesa.');
    return db.ref('mesas/' + sala() + '/jogadores/inventario/' + PRE + baseId);
  }
  //  O mesmo passo no banco (transação) ou no espelho local. `fn` recebe o
  //  valor atual e devolve o novo (null apaga). Devolver null para um null é
  //  de propósito: aquele é o palpite do cache, e o banco corrige.
  async function mexer(baseId, cam, fn) {
    const ref = refBau(baseId);
    if (ref) {
      const r = await ref.child(cam.join('/')).transaction(fn, undefined, false);
      if (!r.committed) throw new Error('O baú mudou enquanto você mexia. Tente de novo.');
      return;
    }
    const m = window.GA_Inbox.mapa();
    let pai = m[PRE + baseId] || (m[PRE + baseId] = {});
    cam.slice(0, -1).forEach(k => { pai = pai[k] || (pai[k] = {}); });
    const ult = cam[cam.length - 1], v = fn(pai[ult] === undefined ? null : pai[ult]);
    if (v === null || v === undefined) delete pai[ult]; else pai[ult] = v;
    if (!window.GA_guardar(window.GA_Inbox.CHAVE(), JSON.stringify(m))) throw new Error('O navegador não conseguiu guardar o baú.');
  }
  //  🔒 (09/12/2026, LGPD) sem nome na conta Google, vai só o que vem antes do @: o e-mail inteiro não sai deste aparelho
  function quem() {
    const u = window.GA_Mesa && window.GA_Mesa.estado().usuario;
    return (u && (u.displayName || String(u.email || '').split('@')[0])) || '';
  }
  function anotar(baseId, texto) {
    const velhos = Object.entries((mapa()[PRE + baseId] || {}).h || {})
      .sort((a, b) => num(b[1].em, 0) - num(a[1].em, 0)).slice(MAX_LOG - 1);
    const reg = { q: texto, por: quem(), em: Date.now() };
    if (window.GA_Registro) window.GA_Registro.anotar('📦 ' + ((bases().find(b => b.id === baseId) || {}).nome || 'Baú') + ': ' + (quem() || 'alguém').split('@')[0] + ' ' + texto, 'bau');
    Promise.all([mexer(baseId, ['h', novoId()], () => reg)]
      .concat(velhos.map(v => mexer(baseId, ['h', v[0]], () => null)))).then(pintar, () => {});
  }
  //  Põe no baú: soma num monte igual, ou abre linha nova.
  async function depositar(baseId, it) {
    const limpo = Object.assign({ nome: String(it.nome).slice(0, 160), qtd: it.qtd, espacos: it.espacos, cada: it.cada !== false, obs: it.obs || '',
      notas: it.notas || '', pecas: JSON.stringify(it.pecas || {}), por: quem(), em: Date.now() },
      it.obj ? { obj: JSON.stringify(it.obj).slice(0, 2000) } : {});
    //  item com estado de objeto (🛡) não se junta a nenhum: a avaria é dele
    const igual = limpo.cada && limpo.pecas === '{}' && !limpo.obj && ler(baseId).itens.find(x => x.cada && x.nome === limpo.nome &&
      x.espacos === limpo.espacos && x.obs === limpo.obs && x.notas === limpo.notas && !Object.keys(x.pecas).length && !x.obj);
    if (igual) await mexer(baseId, ['i', igual.id], cur => (cur ? Object.assign({}, cur, { qtd: inteiro(cur.qtd) + limpo.qtd }) : limpo));
    else await mexer(baseId, ['i', novoId()], () => limpo);
  }
  //  Tira até `qtd`; devolve o que saiu DE VERDADE (null: alguém levou antes).
  async function retirar(baseId, id, qtd) {
    let saiu = null;
    await mexer(baseId, ['i', id], cur => {
      saiu = null;
      if (!cur) return null;
      const tem = inteiro(cur.qtd), n = Math.min(tem, qtd);
      const espacos = Math.max(0, num(cur.espacos, 1)), parte = cur.cada === false ? arred(espacos * n / (tem || 1)) : espacos;
      saiu = { nome: String(cur.nome || ''), qtd: n, espacos: parte, cada: cur.cada !== false, obs: String(cur.obs || ''),
        notas: window.GA_limparHtml(String(cur.notas || '')), pecas: n === tem ? lerPecas(cur.pecas) : {} };
      if (lerObj(cur.obj)) saiu.obj = lerObj(cur.obj);
      if (n >= tem) return null;
      return Object.assign({}, cur, { qtd: tem - n }, cur.cada === false ? { espacos: arred(espacos - parte) } : {});
    });
    return saiu && saiu.qtd > 0 ? saiu : null;
  }
  async function moedas(baseId, delta) {
    let ok = false;
    await mexer(baseId, ['t'], cur => {
      const v = arred(Math.max(0, num(cur, 0)) + delta);
      ok = v >= 0;
      return ok ? v : cur;
    });
    if (!ok) throw new Error('O baú não tem tanto dinheiro.');
  }
  //  A descrição do livro. Nome que não existe inteiro tenta o item-base do
  //  começo ("Espada longa certeira" → "Espada longa").
  function descricao(nome) {
    const I = window.ItensDescricoes;
    if (!I || !nome) return '';
    const cat = portas() ? portas().catalogo() : [];
    const p = String(nome).trim().split(/\s+/);
    for (let n = p.length; n > 0; n--) {
      const t = p.slice(0, n).join(' '), d = I.get(t);
      if (d && (n === p.length || cat.some(c => c.nome.toLowerCase() === t.toLowerCase()))) return window.GA_nl2br(d);
    }
    return '';
  }

  function avisar(txt, ruim) {
    let p = document.getElementById('bauAviso');
    if (!p) { p = document.createElement('div'); p.id = 'bauAviso'; p.setAttribute('role', 'status'); document.body.appendChild(p); }
    p.className = 'bau-aviso' + (ruim ? ' bau-aviso--ruim' : '');
    p.textContent = txt; p.hidden = false;
    clearTimeout(avisar.t); avisar.t = setTimeout(() => { p.hidden = true; }, 5000);
  }
  //  Um movimento por vez em cada baú: dois cliques não guardam duas vezes.
  async function fazer(baseId, fn) {
    if (ocupado[baseId]) return false;
    ocupado[baseId] = true;
    try { await fn(); return true; }
    catch (e) {
      avisar(/permission/i.test((e && (e.code || e.message)) || '') ? 'O banco recusou: confira o seu lugar na mesa.' : ((e && e.message) || 'Não deu certo.'), true);
      return false;
    } finally { delete ocupado[baseId]; pintar(); }
  }
  const carga = r => (r ? ' · carga ' + r.carga + '/' + r.limite + (r.estado === 'ok' ? '' : ' ⚠ sobrecarga') : '');

  // ── A TELA ───────────────────────────────────────────────────────
  function corpo(baseId) {
    const d = ler(baseId), f = window.GA_semAcento(filtros[baseId] || '');
    const tipos = {};
    if (d.itens.length && portas()) portas().catalogo().forEach(c => { tipos[c.nome.toLowerCase()] = c.kind; });
    const lista = d.itens.filter(i => !f || window.GA_semAcento(i.nome + ' ' + i.obs + ' ' + tirarTags(i.notas)).indexOf(f) >= 0);
    const abertos = [...document.querySelectorAll('[data-bau-corpo] details[open]')].map(x => x.dataset.k);
    const ab = k => 'data-k="' + esc(k) + '"' + (abertos.indexOf(k) >= 0 ? ' open' : '');
    const orfaos = (window.GA_ehJogador && window.GA_ehJogador()) ? [] : bausOrfaos();
    return `
      <div class="bau-resumo"><span>📦 <strong>${d.itens.reduce((s, i) => s + i.qtd, 0)}</strong> itens</span>
        <span>⚖ <strong>${arred(d.itens.reduce((s, i) => s + esp(i), 0))}</strong> espaços</span><span>🪙 <strong>${moeda(d.t)}</strong></span></div>
      ${orfaos.map(o => `<p class="bau-orfao">Há um baú de uma base que não existe mais (${esc(resumo(o))}).
        <button type="button" class="ga-btn-sec" data-bau="recolher" data-de="${esc(o)}">↪ Trazer para cá</button></p>`).join('')}
      ${lista.length ? `<ul class="bau-lista">${lista.map(i => `
        <li class="bau-item">
          <span aria-hidden="true">${i.pecas.ataque ? '⚔' : (i.pecas.armadura || i.pecas.escudo) ? '🛡' : ICONE[tipos[i.nome.toLowerCase()]] || '🎒'}</span>
          <span class="bau-nome"><strong>${esc(i.nome)}</strong>${i.qtd > 1 ? ' <b>×' + i.qtd + '</b>' : ''}
            <small>${[i.obs, arred(esp(i)) + (esp(i) === 1 ? ' espaço' : ' espaços'), i.por ? 'guardado por ' + i.por : ''].filter(Boolean).map(esc).join(' · ')}</small></span>
          <span class="bau-acoes"><button type="button" class="ga-btn-principal" data-bau="puxar" data-id="${esc(i.id)}">⬇ Puxar</button>
            <button type="button" class="ga-btn-sec" data-bau="apagar" data-id="${esc(i.id)}" title="Tirar do baú sem pôr em mochila nenhuma" aria-label="Apagar ${esc(i.nome)} do baú">✕</button></span>
          ${i.notas ? `<details class="bau-desc" ${ab(i.id)}><summary>Descrição</summary><div>${window.GA_limparHtml(i.notas)}</div></details>` : ''}
        </li>`).join('')}</ul>`
        : `<p class="bs-vazio-mini">${d.itens.length ? 'Nada no baú com essa busca.' : 'O baú está vazio. Guarde o que o grupo não quer carregar.'}</p>`}
      ${d.log.length ? `<details class="bau-log" ${ab('log' + baseId)}><summary>📜 Quem mexeu no baú</summary><ul>${d.log.slice(0, MAX_LOG).map(l =>
        `<li>${esc(new Date(num(l.em, 0)).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))} — ${l.por ? '<b>' + esc(l.por) + '</b>: ' : ''}${esc(l.q)}</li>`).join('')}</ul></details>` : ''}`;
  }
  //  `data-jog-livre`: o baú é do grupo, escapa da trava da edição dos jogadores.
  function html(baseId) {
    return `<div class="bs-bloco bau" data-bau-base="${esc(baseId)}" data-jog-livre>
        <h3 class="bs-bloco-tit">📦 Baú do grupo ${sala() ? '<span class="bs-tag-compart">mesa ao vivo</span>' : ''}</h3>
        <div class="bau-barra">
          <button type="button" class="ga-btn-principal" data-bau="guardar">⬆ Guardar da mochila</button>
          <button type="button" class="ga-btn-sec" data-bau="novo">＋ Item achado</button>
          <button type="button" class="ga-btn-sec" data-bau="dinheiro">🪙 T$</button>
          ${bases().length > 1 ? '<button type="button" class="ga-btn-sec" data-bau="mover" title="Levar itens e T$ direto para o baú de outra base">🚚 Mover</button>' : ''}
          <input type="text" class="cr-busca bau-busca" data-bau-busca value="${esc(filtros[baseId] || '')}" placeholder="Procurar no baú…" aria-label="Procurar no baú" autocomplete="off">
        </div>
        <div data-bau-corpo="${esc(baseId)}">${corpo(baseId)}</div>
      </div>`;
  }
  const bases = () => (window.GA_Bases ? window.GA_Bases.lista() : []);
  //  🗺 o que há em cada baú, no alto da aba (só vale a pena com 2 ou mais)
  function painelDentro(lista) {
    return lista.length < 2 ? '' : '<strong>📦 Baús</strong>' + lista.map(b =>
      `<button type="button" class="bau-ir" data-bau-ir="${esc(b.id)}">${esc(b.nome || 'Base sem nome')} <small>${esc(resumo(b.id) || 'vazio')}</small></button>`).join('');
  }
  function painel(lista) { return `<div class="bau-painel" data-bau-painel data-jog-livre>${painelDentro(lista || bases())}</div>`; }

  function telaMover(baseId) {
    const d = ler(baseId), outras = bases().filter(b => b.id !== baseId);
    if (!outras.length) return;
    if (!d.itens.length && !d.t) return avisar('Este baú está vazio.', true);
    const nomeDe = id => (bases().find(b => b.id === id) || {}).nome || 'outra base';
    const m = window.GA_abrirModal(cab('🚚 Mover para outra base') +
      `<label class="bau-campo">Para o baú de <select data-para>${outras.map(b => `<option value="${esc(b.id)}">${esc(b.nome)}</option>`).join('')}</select></label>
       ${d.t ? `<label class="bau-campo">T$ (há ${moeda(d.t)}) <input type="number" min="0" max="${d.t}" step="0.01" value="0" data-v></label>` : ''}
       <div class="bau-mochila">${d.itens.map(i => `<div class="bau-linha"><label><input type="checkbox" data-m="${esc(i.id)}" class="bau-caixa"> ${esc(i.nome)} <small>×${i.qtd}</small></label>
         <input type="number" min="1" max="${i.qtd}" value="${i.qtd}" data-n="${esc(i.id)}" aria-label="Quantos de ${esc(i.nome)}"></div>`).join('')}</div>
       <div class="ga-modal-acoes"><button type="button" class="ga-btn-sec" data-tudo>Marcar tudo</button><button type="button" class="ga-btn-principal" data-ok>🚚 Mover</button></div>`);
    const v = m.querySelector('[data-v]');
    m.querySelector('[data-tudo]').addEventListener('click', () => {
      m.querySelectorAll('[data-m]').forEach(c => { c.checked = true; });
      m.querySelectorAll('[data-n]').forEach(n => { n.value = n.max; });
      if (v) v.value = d.t;
    });
    m.querySelector('[data-ok]').addEventListener('click', async () => {
      const para = m.querySelector('[data-para]').value, t = v ? arred(Math.max(0, parseFloat(v.value) || 0)) : 0;
      const ids = [...m.querySelectorAll('[data-m]:checked')].map(c => c.dataset.m);
      const quantos = {}; m.querySelectorAll('[data-n]').forEach(n => { quantos[n.dataset.n] = Math.max(1, inteiro(n.value)); });
      if (!ids.length && !t) return avisar('Marque o que vai, ou diga quantos T$.', true);
      const foi = await fazer(baseId, async () => {
        const foram = []; let faltou = 0;
        //  o que saiu e não coube no outro volta para este: nada fica no meio
        try {
          for (const id of ids) {
            const s = await retirar(baseId, id, quantos[id]);
            if (!s) { faltou++; continue; }
            try { await depositar(para, s); } catch (e) { await depositar(baseId, s); throw e; }
            foram.push(s.nome + (s.qtd > 1 ? ' ×' + s.qtd : ''));
          }
          if (t) {
            await moedas(baseId, -t);
            try { await moedas(para, t); } catch (e) { await moedas(baseId, t); throw e; }
            foram.push(moeda(t));
          }
        } finally {
          if (foram.length) {
            anotar(baseId, 'mandou para ' + nomeDe(para) + ': ' + foram.join(', '));
            anotar(para, 'recebeu de ' + nomeDe(baseId) + ': ' + foram.join(', '));
          }
        }
        avisar(foram.length + (foram.length === 1 ? ' movido' : ' movidos') + ' para ' + nomeDe(para) + (faltou ? ' · ' + faltou + ' já tinham sido levados' : ''));
      });
      if (foi) m._fechar();
    });
  }

  function pintar() {
    document.querySelectorAll('[data-bau-painel]').forEach(el => { el.innerHTML = painelDentro(bases()); });
    document.querySelectorAll('[data-bau-corpo]').forEach(el => { el.innerHTML = corpo(el.dataset.bauCorpo); });
  }
  function bausOrfaos() {
    const ids = window.GA_Bases ? window.GA_Bases.lista().map(b => b.id) : [];
    if (!ids.length) return [];
    return Object.keys(mapa()).filter(k => k.indexOf(PRE) === 0).map(k => k.slice(PRE.length)).filter(id => ids.indexOf(id) < 0 && resumo(id));
  }

  const cab = t => `<div class="ga-modal-cab"><span>${t}</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>`;
  let ultimaFicha = '';
  function campoFicha(fs) {
    const on = fs.filter(f => !f.inativa), off = fs.filter(f => f.inativa), l = on.length ? on : fs;
    const p = (fs.find(f => f.id === ultimaFicha) || l.find(f => f.aberta) || l.find(f => f.minha) || l[0]).id;
    const op = f => `<option value="${esc(f.id)}"${f.id === p ? ' selected' : ''}>${esc(f.nome)} (${f.carga}/${f.limite} espaços)</option>`;
    return `<label class="bau-campo">Ficha <select data-f>${on.map(op).join('')}${off.length ? '<optgroup label="Não ativas">' + off.map(op).join('') + '</optgroup>' : ''}</select></label>`;
  }
  function fichas() {
    const fs = portas() ? portas().fichas() : [];
    if (!fs.length) avisar('Nenhuma ficha desta campanha neste navegador. Abra ou crie a sua na aba 📖 Ficha.', true);
    return fs;
  }

  function telaGuardar(baseId) {
    const fs = fichas(); if (!fs.length) return;
    const m = window.GA_abrirModal(cab('⬆ Guardar no baú') + campoFicha(fs) +
      `<p class="ga-modal-dica">A descrição vai junto; sem descrição, entra a do livro. Guardando o monte inteiro, o ataque, a armadura ou o escudo de mesmo nome também sai da ficha, e volta quando alguém puxar.</p>
       <input type="text" class="bau-filtro" data-q placeholder="Filtrar a mochila…" aria-label="Filtrar a mochila"><div class="bau-mochila" data-l></div>`);
    const sel = m.querySelector('[data-f]'), l = m.querySelector('[data-l]'), q = m.querySelector('[data-q]');
    function listar() {
      const f = portas().fichas().find(x => x.id === sel.value), t = window.GA_semAcento(q.value);
      ultimaFicha = sel.value;
      const its = (f ? f.inventario : []).filter(i => i.nome.trim() && i.qtd > 0 && (!t || window.GA_semAcento(i.nome).indexOf(t) >= 0));
      l.innerHTML = its.length ? its.map(i => `<div class="bau-linha"><span>${esc(i.nome)} <small>×${i.qtd}</small></span>
        <input type="number" min="1" max="${i.qtd}" value="${i.qtd}" data-n="${esc(i.id)}" aria-label="Quantos de ${esc(i.nome)}">
        <button type="button" class="ga-btn-principal" data-g="${esc(i.id)}">Guardar</button></div>`).join('') : '<p>Nada na mochila.</p>';
    }
    sel.addEventListener('change', listar); q.addEventListener('input', listar); listar();
    l.addEventListener('click', async e => {
      const b = e.target.closest('[data-g]'); if (!b) return;
      const id = b.dataset.g, fid = sel.value;
      const c = [...l.querySelectorAll('[data-n]')].find(x => x.dataset.n === id);
      await fazer(baseId, async () => {
        const it = portas().olhar(fid, id); if (!it) throw new Error('Esse item não está mais na mochila.');
        const n = Math.min(it.qtd, Math.max(1, inteiro(c.value)));
        const vai = Object.assign({}, it, { qtd: n, pecas: n >= it.qtd ? it.pecas : {}, notas: tirarTags(it.notas).trim() ? it.notas : descricao(it.nome) });
        if (!it.cada) vai.espacos = arred(it.espacos * n / it.qtd);
        await depositar(baseId, vai);
        const r = portas().tirar(fid, id, n);
        if (!r) avisar('O item entrou no baú, mas sumiu da mochila no meio do caminho: confira os dois.', true);
        else avisar(it.nome + ' ×' + n + ' foi para o baú' + carga(r));
        anotar(baseId, 'guardou ' + it.nome + (n > 1 ? ' ×' + n : '') + (r ? ' (' + r.nome + ')' : ''));
      });
      listar();
    });
  }

  function telaPuxar(baseId, id) {
    const it = ler(baseId).itens.find(x => x.id === id); if (!it) return;
    const fs = fichas(); if (!fs.length) return;
    const m = window.GA_abrirModal(cab('⬇ Puxar ' + esc(it.nome)) + campoFicha(fs) +
      `<label class="bau-campo">Quantos (de ${it.qtd}) <input type="number" min="1" max="${it.qtd}" value="1" data-n></label>
       <div class="ga-modal-acoes"><button type="button" class="ga-btn-sec" data-ga-fechar>Cancelar</button>
       ${it.qtd > 1 ? '<button type="button" class="ga-btn-sec" data-t>Pegar todos</button>' : ''}<button type="button" class="ga-btn-principal" data-ok>Pôr na mochila</button></div>`);
    const ir = async n => {
      const fid = m.querySelector('[data-f]').value; ultimaFicha = fid;
      const foi = await fazer(baseId, async () => {
        const s = await retirar(baseId, id, n);
        if (!s) throw new Error('Alguém já levou esse item.');
        if (!tirarTags(s.notas).trim()) s.notas = descricao(s.nome);
        let r = null;
        try { r = portas().por(fid, s); } catch (e) { console.warn('[bau]', e); }
        if (!r) { await depositar(baseId, s); throw new Error('A ficha não pôde receber; o item voltou para o baú.'); }
        avisar(s.nome + ' ×' + s.qtd + ' → ' + r.nome + carga(r));
        anotar(baseId, 'puxou ' + s.nome + (s.qtd > 1 ? ' ×' + s.qtd : '') + ' → ' + r.nome);
      });
      if (foi) m._fechar();
    };
    m.querySelector('[data-ok]').addEventListener('click', () => ir(Math.max(1, inteiro(m.querySelector('[data-n]').value))));
    const t = m.querySelector('[data-t]'); if (t) t.addEventListener('click', () => ir(it.qtd));
  }

  //  Tudo o que o livro sabe de um item: espaços, descrição, ataque, peça.
  function doLivro(nome, n) {
    const cat = portas() ? portas().catalogo() : [];
    const c = cat.find(x => x.nome.toLowerCase() === String(nome || '').trim().toLowerCase()), s = (c && c.s) || {}, pecas = {};
    //  munição ("Flechas (20)") não traz ataque: quem ataca é o arco
    if (c && c.kind === 'weapon' && n === 1 && !/[(] *[0-9]+ *[)]/.test(c.nome)) {
      const dist = /dist[âa]ncia/i.test(c.categoria || '');
      pecas.ataque = { nome: c.nome, pericia: dist ? 'pontaria' : 'luta', extra: 0, dano: s.dano || '', passos: 0, critico: s.critico || '', tipo: s.tipo || '',
        alcance: s.alcance || (dist ? 'à distância' : 'corpo a corpo'), notas: '', aberto: false };
    } else if (c && c.kind === 'armor' && n === 1) {
      pecas[/escudo/i.test(c.categoria || '') ? 'escudo' : 'armadura'] = { nome: c.nome, defesa: parseInt(s.bonus, 10) || 0,
        penalidade: Math.abs(parseInt(s.penalidade, 10) || 0), ativo: true, notas: '', aberto: false };
    }
    return { espacos: c ? num(s.peso, 1) : null, notas: descricao(nome), pecas: pecas, achou: c };
  }
  const semEntidades = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  function telaNovo(baseId) {
    const cat = portas() ? portas().catalogo() : [];
    const nomes = [...new Set(cat.map(c => c.nome))];
    const m = window.GA_abrirModal(cab('＋ Item achado') + `<p class="ga-modal-dica">Escolha do livro (espaços e descrição entram sozinhos) ou escreva o que quiser.</p>
      <label class="bau-campo">Nome <input type="text" data-nome list="bauNomes" maxlength="160" autocomplete="off"></label>
      <datalist id="bauNomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="bau-dois"><label class="bau-campo">Quantidade <input type="number" min="1" value="1" data-n></label>
      <label class="bau-campo">Espaços (cada) <input type="number" min="0" step="0.5" value="1" data-e></label></div>
      <label class="bau-campo">Anotação curta <input type="text" data-o maxlength="120"></label>
      <label class="bau-campo">Descrição <textarea rows="5" data-d></textarea></label>
      <div class="ga-modal-acoes"><button type="button" class="ga-btn-sec" data-ga-fechar>Cancelar</button><button type="button" class="ga-btn-principal" data-ok>Pôr no baú</button></div>`);
    const $ = s => m.querySelector(s);
    let auto = '', autoObs = '';
    $('[data-nome]').addEventListener('input', () => {
      const v = $('[data-nome]').value.trim().toLowerCase(), c = cat.find(x => x.nome.toLowerCase() === v);
      if (c) $('[data-e]').value = num(c.s && c.s.peso, 1);
      //  só troca o que ELA pôs: texto escrito à mão fica
      if ($('[data-o]').value === autoObs) { autoObs = c ? c.categoria || '' : ''; $('[data-o]').value = autoObs; }
      if ($('[data-d]').value === auto) { $('[data-d]').value = semEntidades(tirarTags(descricao($('[data-nome]').value))); auto = $('[data-d]').value; }
    });
    $('[data-ok]').addEventListener('click', async () => {
      const nome = $('[data-nome]').value.trim(), n = Math.max(1, inteiro($('[data-n]').value));
      if (!nome) { $('[data-nome]').focus(); return; }
      //  do catálogo: a arma já chega com o ataque e a armadura com a peça
      const lv = doLivro(nome, n), c = lv.achou, pecas = lv.pecas;
      const foi = await fazer(baseId, async () => {
        await depositar(baseId, { nome: c ? c.nome : nome, qtd: n, espacos: Math.max(0, parseFloat($('[data-e]').value) || 0), cada: true,
          obs: $('[data-o]').value.trim(), notas: window.GA_nl2br($('[data-d]').value.trim()), pecas: pecas });
        avisar(nome + ' ×' + n + ' entrou no baú'); anotar(baseId, 'pôs ' + nome + (n > 1 ? ' ×' + n : '') + ' (achado)');
      });
      if (foi) m._fechar();
    });
  }

  function telaDinheiro(baseId) {
    const fs = fichas(); if (!fs.length) return;
    const tem = ler(baseId).t;
    const m = window.GA_abrirModal(cab('🪙 Dinheiro do baú') + `<p>No baú: <strong>${moeda(tem)}</strong></p>` + campoFicha(fs) +
      `<div class="bau-dois"><label class="bau-campo">Valor (T$) <input type="number" min="0" step="0.01" data-v></label>
       <label class="bau-campo">Dividir o baú por <input type="number" min="1" data-d placeholder="nº de pessoas"></label></div>
       <p class="ga-modal-dica">Pondo o número de pessoas, o valor vira a parte de UMA. Cada um retira a sua digitando o mesmo valor.</p>
       <div class="ga-modal-acoes"><button type="button" class="ga-btn-sec" data-a="achado" title="Não sai de ficha nenhuma">＋ Tesouro achado</button>
       <button type="button" class="ga-btn-sec" data-a="por">⬆ Guardar da ficha</button><button type="button" class="ga-btn-principal" data-a="tirar">⬇ Retirar</button></div>`);
    const v = m.querySelector('[data-v]'), d = m.querySelector('[data-d]');
    d.addEventListener('input', () => { if (inteiro(d.value)) v.value = Math.floor(tem / inteiro(d.value) * 100) / 100; });
    m.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const n = arred(parseFloat(v.value) || 0), f = portas().fichas().find(x => x.id === m.querySelector('[data-f]').value);
      if (n <= 0) { v.focus(); return; }
      const a = b.dataset.a;
      const foi = await fazer(baseId, async () => {
        if (a === 'achado') { await moedas(baseId, n); anotar(baseId, 'pôs ' + moeda(n) + ' (achado)'); return avisar(moeda(n) + ' no baú'); }
        if (!f) throw new Error('Essa ficha não está mais aqui.');
        if (a === 'por') {
          if (f.tibares < n) throw new Error(f.nome + ' só tem ' + moeda(f.tibares) + '.');
          await moedas(baseId, n);
          if (!portas().tibares(f.id, -n)) { await moedas(baseId, -n); throw new Error('A ficha mudou no meio do caminho; nada foi guardado.'); }
        } else {
          await moedas(baseId, -n);
          if (!portas().tibares(f.id, n)) { await moedas(baseId, n); throw new Error('A ficha não está mais aqui; o dinheiro voltou para o baú.'); }
        }
        avisar(a === 'por' ? moeda(n) + ' no baú' : moeda(n) + ' → ' + f.nome);
        anotar(baseId, (a === 'por' ? 'guardou ' : 'retirou ') + moeda(n) + ' (' + f.nome + ')');
      });
      if (foi) m._fechar();
    });
  }

  document.addEventListener('click', e => {
    const ir = e.target.closest && e.target.closest('[data-bau-ir]');
    if (ir) return window.GA_Bases.abrir(ir.dataset.bauIr);
    const b = e.target.closest && e.target.closest('[data-bau]');
    if (!b) return;
    const baseId = b.closest('[data-bau-base]').dataset.bauBase, a = b.dataset.bau;
    try { refBau(baseId); } catch (err) { return avisar(err.message, true); }
    if (a === 'guardar') telaGuardar(baseId);
    else if (a === 'novo') telaNovo(baseId);
    else if (a === 'mover') telaMover(baseId);
    else if (a === 'dinheiro') telaDinheiro(baseId);
    else if (a === 'puxar') telaPuxar(baseId, b.dataset.id);
    else if (a === 'apagar') fazer(baseId, async () => {
      const it = ler(baseId).itens.find(x => x.id === b.dataset.id); if (!it) return;
      const s = await retirar(baseId, it.id, it.qtd); if (!s) return;
      anotar(baseId, 'apagou ' + s.nome + (s.qtd > 1 ? ' ×' + s.qtd : ''));
      if (window.GA_GuardaLocal) window.GA_GuardaLocal.desfazer(s.nome + ' saiu do baú',
        () => fazer(baseId, async () => { await depositar(baseId, s); anotar(baseId, 'desfez: ' + s.nome + ' voltou'); }));
    });
    else if (a === 'recolher') fazer(baseId, async () => {
      const de = b.dataset.de, d = ler(de);
      for (const it of d.itens) { const s = await retirar(de, it.id, it.qtd); if (s) await depositar(baseId, s); }
      if (d.t) { await moedas(de, -d.t); await moedas(baseId, d.t); }
      anotar(baseId, 'recolheu um baú sem base');
    });
  });
  document.addEventListener('input', e => {
    const q = e.target.closest && e.target.closest('[data-bau-busca]');
    if (!q) return;
    filtros[q.closest('[data-bau-base]').dataset.bauBase] = q.value; pintar();
  });

  //  A escuta própria: o redesenho das Bases espera quem está digitando em
  //  outra caixa, e um baú atrasado mostraria item que já foi levado.
  let escutando = false;
  function ligar() {
    const db = window.GA_Mesa && sala() && window.GA_Mesa.db && window.GA_Mesa.db();
    if (!db || escutando) return;
    escutando = true;
    db.ref('mesas/' + sala() + '/jogadores/inventario').on('value', s => { vivo = s.val() || {}; pintar(); },
      () => { escutando = false; });
  }
  function init() {
    if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(ligar);
    ligar();
    window.addEventListener('storage', e => { if (window.GA_Inbox && e.key === window.GA_Inbox.CHAVE() && !vivo) pintar(); });
  }
  if (document.readyState === 'complete') init();
  else document.addEventListener('DOMContentLoaded', init);

  window.GA_Bau = { doLivro: doLivro, html: html, painel: painel, ler: ler, resumo: resumo, _depositar: depositar, _retirar: retirar, _moedas: moedas };
})();
