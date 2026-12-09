// ═══════════════════════════════════════════════════════════════════
//  CARTAS.JS — 🖼️ o mestre mostra uma imagem, ou um recado, aos jogadores
//  (01/12/2026, pedido dele: "some ao fechar, com botão guardar").
//
//  ONDE MORA
//   mesas/<sala>/cartas/<uid>/<id>  a carta de cada um: título, texto, o
//      endereço (se a imagem for por endereço) e `estado` {visto, fechou,
//      guardou}. O jogador lê só as dele e só escreve no `estado`.
//   mesas/<sala>/cartasImg/<id>     a imagem vinda do PC, uma vez para todos.
//      Só lê quem tem a carta e ainda não a fechou.
//   usuarios/<uid>/cartas/…         o que cada um guardou, e as prontas do
//      mestre: na conta da pessoa, com cópia no IndexedDB do navegador.
//
//  NÃO PESA O SITE: a imagem encolhe no navegador de quem manda (8 MB viram
//  uns 140 KB), passa pelo banco enquanto alguém a tem aberta, e sai dele
//  quando todos fecham. Fechar pelo fundo ou pelo Esc só MINIMIZA: quem
//  apaga a carta é o botão Fechar, para ninguém perdê-la sem querer.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const MAX = { titulo: 120, texto: 4000, url: 600, img: 900000 }, DIA = 86400000, VALE = 30 * DIA, SOBRA = 10 * 60000, MAX_GUARDADAS = 120;

  // ═══ A CONTA (pura: tests/cartas.test.cjs) ═════════════════════════
  //  um endereço de imagem que se possa pôr num <img>, ou '' se não serve
  function limparUrl(s) {
    let t = String(s || '').trim();
    if (!t || t.length > MAX.url) return '';
    if (/^[a-z0-9-]+([.][a-z0-9-]+)+[/]/i.test(t)) t = 'https://' + t;
    try { const u = new URL(t); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : ''; } catch (e) { return ''; }
  }
  const imagemBoa = s => typeof s === 'string' && s.length <= MAX.img && /^data:image[/](webp|jpeg|png|gif);base64,[A-Za-z0-9+/=]+$/.test(s);
  const peso = b => (b >= 1048576 ? (Math.round(b / 104857.6) / 10).toString().replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
  const estado = c => (c && c.estado && typeof c.estado === 'object' ? c.estado : {});
  const valida = (c, agora) => !!(c && typeof c === 'object' && c.de && (c.tipo === 'img' || c.tipo === 'url' || c.tipo === 'texto') && !(c.em && agora - c.em > VALE));
  //  as que esperam na tela de quem recebeu: a mais antiga primeiro
  function abertasDe(minhas, agora) {
    return Object.keys(minhas || {}).filter(id => valida(minhas[id], agora) && !estado(minhas[id]).fechou).sort((a, b) => (minhas[a].em || 0) - (minhas[b].em || 0));
  }
  //  o que o mestre vê: uma linha por carta, com a situação de cada pessoa
  function doMestre(todas) {
    const l = {};
    Object.keys(todas || {}).forEach(u => Object.keys(todas[u] || {}).forEach(id => {
      const c = todas[u][id]; if (!c || !c.de) return;
      const x = l[id] || (l[id] = { id: id, titulo: c.titulo || '', tipo: c.tipo, url: c.url || '', em: 0, quem: [], acabou: true, fim: 0 }), e = estado(c);
      x.em = Math.max(x.em, +c.em || 0); x.fim = Math.max(x.fim, +e.fechou || 0);
      if (!e.fechou) x.acabou = false;
      x.quem.push({ uid: u, nome: c.paraNome || '', s: e.guardou ? 'guardou' : e.fechou ? 'fechou' : e.visto ? 'vendo' : 'espera' });
    }));
    return Object.values(l).sort((a, b) => b.em - a.em);
  }
  //  o que já pode sair do banco. A imagem sai assim que o último fecha; a
  //  linha fica mais dez minutos, para o mestre ver quem guardou.
  function faxina(todas, agora) {
    const p = {};
    doMestre(todas).forEach(c => {
      const velha = c.em && agora - c.em > VALE;
      if (!velha && !c.acabou) return;
      if (c.tipo === 'img') p['cartasImg/' + c.id] = null;
      if (velha || agora - c.fim > SOBRA) c.quem.forEach(q => { p['cartas/' + q.uid + '/' + c.id] = null; });
    });
    return p;
  }
  //  o pacote que vai para o banco, de uma vez só (ou vai tudo, ou nada)
  function montar(id, c, alvos, eu, agora) {
    const p = {}, tipo = c.img ? 'img' : c.url ? 'url' : 'texto';
    if (tipo === 'img') p['cartasImg/' + id] = c.img;
    Object.keys(alvos).forEach(u => {
      p['cartas/' + u + '/' + id] = { de: eu.uid, deNome: String(eu.nome || '').slice(0, 80), em: agora, tipo: tipo, titulo: String(c.titulo || '').slice(0, MAX.titulo) || null,
        texto: String(c.texto || '').slice(0, MAX.texto) || null, url: tipo === 'url' ? c.url : null, paraNome: String(alvos[u] || '').slice(0, 80) || null };
    });
    return p;
  }
  //  Conta × navegador: o que está na conta manda; o que nasceu aqui e ainda
  //  não subiu, sobe; o que já tinha subido e sumiu de lá foi apagado em outro
  //  aparelho, e sai daqui também.
  function comparar(aqui, conta) {
    const r = { baixar: [], subir: [], apagar: [] };
    Object.keys(conta).forEach(id => { if (!aqui[id]) r.baixar.push(id); });
    Object.keys(aqui).forEach(id => { if (conta[id]) return; (aqui[id].naConta ? r.apagar : r.subir).push(id); });
    return r;
  }
  const puro = { limparUrl, imagemBoa, peso, abertasDe, doMestre, faxina, montar, comparar, MAX };

  // ═══ A MESA ════════════════════════════════════════════════════════
  let mesa = {}, minhas = {}, todas = {}, refM = null, refT = null, ligada = '', erroBanco = '';
  const db = () => (window.GA_Mesa && window.GA_Mesa.db && window.GA_Mesa.db()) || null;
  const sala = () => mesa.mesaId || '';
  const uid = () => (mesa.usuario && mesa.usuario.uid) || '';
  const meuNome = () => (mesa.usuario && (mesa.usuario.displayName || String(mesa.usuario.email || '').split('@')[0])) || 'alguém';
  const naMesa = () => !!(mesa.souMembro && sala() && db() && uid());
  const mando = () => naMesa() && !!mesa.transmite;
  const ref = c => db().ref('mesas/' + sala() + (c ? '/' + c : ''));
  const carimbo = () => firebase.database.ServerValue.TIMESTAMP;
  const novoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const explicar = e => (/permission/i.test((e && (e.code || e.message)) || '') ? 'O banco recusou. As regras novas do Firebase já foram coladas no console?' : (e && e.message) || 'Não deu certo.');
  const marcar = (id, k, v) => ref('cartas/' + uid() + '/' + id + '/estado/' + k).set(v).catch(e => console.warn('[cartas]', e && e.message));

  function ligar() {
    const k = naMesa() ? sala() + '|' + uid() + '|' + (mando() ? 'm' : 'j') : '';
    if (k === ligada) return;
    if (refM) refM.off(); if (refT) refT.off();
    refM = refT = null; minhas = {}; todas = {}; erroBanco = ''; ligada = k;
    [...telas.keys()].forEach(sumir); minimizadas.clear(); lista = null;
    if (!k) return pintar();
    const falha = e => { erroBanco = explicar(e); pintar(); };
    if (mando()) {
      const r = refT = ref('cartas');
      r.on('value', s => { if (refT !== r) return; todas = s.val() || {}; minhas = todas[uid()] || {}; erroBanco = ''; limparBanco(); chegou(); }, falha);
    } else {
      const r = refM = ref('cartas/' + uid());
      r.on('value', s => { if (refM !== r) return; minhas = s.val() || {}; erroBanco = ''; chegou(); }, falha);
    }
    pintar();
  }
  //  o banco recusou uma vez: não insiste nesta visita (a recusa volta como
  //  aviso, e o aviso chamaria a faxina de novo, sem fim)
  let semFaxina = '';
  function limparBanco() { if (semFaxina === ligada) return; const p = faxina(todas, Date.now()); if (Object.keys(p).length) ref('').update(p).catch(() => { semFaxina = ligada; }); }
  setInterval(() => { if (mando()) limparBanco(); }, 120000);

  // ═══ QUEM RECEBE: a carta na tela ══════════════════════════════════
  const telas = new Map(), minimizadas = new Set(), carregando = new Set(), imagens = {};
  function chegou() {
    const l = abertasDe(minhas, Date.now());
    [...telas.keys()].forEach(id => { if (id !== 'previa' && l.indexOf(id) < 0) sumir(id); });      // o mestre recolheu, ou fechei em outra aba
    [...minimizadas].forEach(id => { if (l.indexOf(id) < 0) minimizadas.delete(id); });
    Object.keys(imagens).forEach(id => { if (l.indexOf(id) < 0) delete imagens[id]; });
    l.forEach(id => { if (!telas.has(id) && !minimizadas.has(id)) trazer(id); });
    pintar();
  }
  async function trazer(id) {
    if (carregando.has(id) || telas.has(id)) return;
    carregando.add(id);
    const c = minhas[id], s = ligada;
    try {
      if (c.tipo === 'img' && !imagens[id]) {
        const v = (await ref('cartasImg/' + id).once('value')).val();
        if (!imagemBoa(v)) throw new Error('a imagem não está mais no banco');
        imagens[id] = v;
      }
      if (s === ligada && minhas[id] && !estado(minhas[id]).fechou && !telas.has(id)) {
        if (!estado(c).visto) { marcar(id, 'visto', carimbo()); try { window.GA_DadoAnimado.sino(); } catch (e) {} }
        minimizadas.delete(id);
        desenharCarta(id, c, c.tipo === 'img' ? imagens[id] : c.tipo === 'url' ? limparUrl(c.url) : '');
      }
    } catch (e) { console.warn('[cartas]', e && e.message); minimizadas.add(id); }
    carregando.delete(id);
    pintar();
  }
  function desenharCarta(id, c, img) {
    //  'previa' é só daqui: a prévia do mestre, ou uma carta do armário (c.k)
    const previa = id === 'previa', oQue = c.k === 'guardada' ? 'guardada na sua conta' + (c.deNome ? ' · de ' + c.deNome : '') : c.k === 'pronta' ? 'pronta, na sua conta: só você está vendo' : 'prévia: só você está vendo';
    const m = window.GA_abrirModal(`<div class="ga-modal-cab"><span>${img ? '🖼️' : '✉️'} ${esc(c.titulo || (img ? 'Veja isto' : 'Um recado'))}</span>
        <button type="button" class="ga-modal-x" data-ct-min aria-label="${previa ? 'Fechar' : 'Minimizar a carta'}" title="${previa ? 'Fechar' : 'Minimizar: ela espera no pé da tela'}">${previa ? '✕' : '▁'}</button></div>
      ${img ? `<div class="ct-palco" data-ct-palco title="Clique para ampliar"><img src="${esc(img)}" alt="${esc(c.titulo || 'Imagem mandada pelo mestre')}" referrerpolicy="no-referrer" draggable="false"></div>
        <p class="ct-falhou" data-ct-falhou hidden>Não consegui carregar a imagem deste endereço. <a href="${esc(img)}" target="_blank" rel="noopener noreferrer">Abrir numa aba</a></p>` : ''}
      ${c.texto ? `<div class="ct-texto${img ? '' : ' ct-texto--so'}">${esc(c.texto).replace(/\n/g, '<br>')}</div>` : ''}
      <p class="ts-erro" data-ct-erro role="alert" hidden></p>
      <div class="ga-modal-acoes ct-acoes"><small>${previa ? esc(oQue) : 'de ' + esc(c.deNome || 'mestre') + ' · some ao fechar'}</small>
        ${img ? '<button type="button" class="ga-btn-sec" data-ct-zoom aria-pressed="false">🔍 Ampliar</button>' : ''}
        ${previa ? '<button type="button" class="ga-btn-principal" data-ct-min>Fechar</button>'
          : `<button type="button" class="ga-btn-sec" data-ct-guardar${estado(c).guardou ? ' disabled' : ''}>${estado(c).guardou ? '✔ Guardada' : '💾 Guardar'}</button><button type="button" class="ga-btn-principal" data-ct-fechar>Fechar</button>`}</div>`);
    const cx = m.querySelector('.ga-modal'); cx.classList.add('ct-modal'); if (!img) cx.classList.add('ct-modal--recado');
    telas.set(id, m);
    const im = m.querySelector('img'), palco = m.querySelector('[data-ct-palco]');
    if (im) im.addEventListener('error', () => { palco.hidden = true; m.querySelector('[data-ct-falhou]').hidden = false; const z = m.querySelector('[data-ct-zoom]'); if (z) z.hidden = true; });
    const zoom = e => {
      const z = m.querySelector('[data-ct-zoom]'), liga = !palco.classList.contains('ct-palco--real');
      const r = palco.getBoundingClientRect(), fx = e && e.clientX ? (e.clientX - r.left + palco.scrollLeft) / palco.scrollWidth : 0.5, fy = e && e.clientY ? (e.clientY - r.top + palco.scrollTop) / palco.scrollHeight : 0.5;
      palco.classList.toggle('ct-palco--real', liga);
      z.setAttribute('aria-pressed', liga); z.textContent = liga ? '🔍 Reduzir' : '🔍 Ampliar';
      if (liga) { palco.scrollLeft = fx * palco.scrollWidth - palco.clientWidth / 2; palco.scrollTop = fy * palco.scrollHeight - palco.clientHeight / 2; }
    };
    m.addEventListener('click', e => {
      const c2 = s => e.target.closest && e.target.closest(s);
      if (c2('[data-ct-min]')) return m._fechar();
      if (c2('[data-ct-zoom]')) return zoom();
      if (c2('[data-ct-palco]')) return zoom(e);
      if (c2('[data-ct-fechar]')) { marcar(id, 'fechou', carimbo()); delete imagens[id]; sumir(id); if (minhas[id]) minhas[id] = Object.assign({}, minhas[id], { estado: Object.assign({}, estado(minhas[id]), { fechou: Date.now() }) }); return chegou(); }
      const g = c2('[data-ct-guardar]');
      if (g) { g.disabled = true; g.textContent = 'Guardando…';
        guardar({ k: 'guardada', titulo: c.titulo || '', texto: c.texto || '', url: c.tipo === 'url' ? limparUrl(c.url) : '', deNome: c.deNome || '' }, c.tipo === 'img' ? img : '')
          .then(() => { g.textContent = '✔ Guardada'; marcar(id, 'guardou', true); avisar('💾 Guardada em 🖼️ Cartas, no botão ' + (mando() ? '🎛 Mestre' : '🎲 Mesa') + '.'); })
          .catch(er => { g.disabled = false; g.textContent = '💾 Guardar'; const p = m.querySelector('[data-ct-erro]'); p.hidden = false; p.textContent = (er && er.message) || 'Não deu para guardar.'; });
      }
    });
    return m;
  }
  function sumir(id) { const m = telas.get(id); telas.delete(id); if (m && m.isConnected) m._fechar(); }
  //  saiu da tela sem ser pelo botão Fechar (✕, Esc, fundo): minimizou
  new MutationObserver(() => {
    let mexeu = false;
    telas.forEach((m, id) => { if (m.isConnected) return; telas.delete(id); mexeu = true; if (id !== 'previa') minimizadas.add(id); });
    if (mexeu) pintar();
  }).observe(document.body || document.documentElement, { childList: true });

  // ═══ O ARMÁRIO: as guardadas e as prontas ══════════════════════════
  let lista = null, sincronizou = '';
  function banco(modo, fn) {
    return new Promise((ok, no) => {
      const r = indexedDB.open('grifosAlados-cartas', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('indice'); r.result.createObjectStore('img'); };
      r.onerror = () => no(new Error('Este navegador não deixou guardar.'));
      r.onsuccess = () => { const b = r.result, t = b.transaction(['indice', 'img'], modo), q = fn(t.objectStore('indice'), t.objectStore('img'));
        t.oncomplete = () => { b.close(); ok(q && q.result); }; t.onerror = t.onabort = () => { b.close(); no(new Error('Este navegador não deixou guardar (sem espaço?).')); }; };
    });
  }
  const conta = c => db().ref('usuarios/' + uid() + '/cartas' + (c ? '/' + c : ''));
  async function ler() {
    let l = [];
    try { l = (await banco('readonly', i => i.getAll())) || []; } catch (e) {}
    lista = l.filter(x => x && x.dono === uid()).sort((a, b) => b.em - a.em);
    pintar();
    return lista;
  }
  const paraConta = r => { const o = Object.assign({}, r); delete o.naConta; delete o.dono; Object.keys(o).forEach(k => { if (o[k] === '' || o[k] == null) delete o[k]; }); return o; };
  async function subir(r, img) {
    if (!db() || !uid()) return;
    await conta('').update(Object.assign({ ['indice/' + r.id]: paraConta(r) }, img ? { ['img/' + r.id]: img } : {}));
    await banco('readwrite', i => i.put(Object.assign({}, r, { naConta: true }), r.id));
  }
  async function guardar(o, img, id) {
    const l = await ler();
    if (!id && l.filter(x => x.k === o.k).length >= MAX_GUARDADAS) throw new Error('Já são ' + MAX_GUARDADAS + ' cartas. Apague alguma em 🖼️ Cartas para guardar outra.');
    const r = Object.assign({ id: id || novoId('c'), dono: uid(), em: Date.now(), mesa: sala(), mesaNome: (mesa.mesa && mesa.mesa.nome) || sala(), tipo: img ? 'img' : o.url ? 'url' : 'texto', mini: img ? await miniatura(img) : '' }, o);
    await banco('readwrite', (i, f) => { if (img) f.put(img, r.id); return i.put(r, r.id); });
    subir(r, img).then(ler).catch(e => console.warn('[cartas] conta:', e && e.message));      // sem rede, sobe na próxima
    await ler();
    return r;
  }
  async function imagemDe(r) {
    if (r.tipo !== 'img') return r.url || '';
    let v = null;
    try { v = await banco('readonly', (i, f) => f.get(r.id)); } catch (e) {}
    if (!imagemBoa(v) && db() && uid()) { v = (await conta('img/' + r.id).once('value')).val(); if (imagemBoa(v)) banco('readwrite', (i, f) => f.put(v, r.id)).catch(() => {}); }
    if (!imagemBoa(v)) throw new Error('A imagem desta carta não está neste aparelho nem na sua conta.');
    return v;
  }
  async function tirar(id) {
    await banco('readwrite', (i, f) => { f.delete(id); return i.delete(id); });
    if (db() && uid()) await conta('').update({ ['indice/' + id]: null, ['img/' + id]: null }).catch(() => {});
    await ler();
  }
  //  uma vez por visita, quando a aba abre: o que a conta tem e este navegador não
  async function sincronizar() {
    if (!db() || !uid() || sincronizou === uid()) return;
    const eu = uid(); sincronizou = eu;
    try {
      const naConta = (await conta('indice').once('value')).val() || {}, l = await ler(), aqui = {};
      l.forEach(x => { aqui[x.id] = x; });
      if (eu !== uid()) return;
      const c = comparar(aqui, naConta);
      for (const id of c.baixar) { const o = naConta[id]; if (o && typeof o === 'object') await banco('readwrite', i => i.put(Object.assign({ titulo: '', texto: '', url: '', mini: '' }, o, { id: id, dono: eu, naConta: true }), id)); }
      for (const id of c.apagar) await banco('readwrite', (i, f) => { f.delete(id); return i.delete(id); });
      for (const id of c.subir) await subir(aqui[id], aqui[id].tipo === 'img' ? await imagemDe(aqui[id]) : '');
      await ler();
    } catch (e) { sincronizou = ''; console.warn('[cartas] conta:', e && e.message); }
  }

  // ═══ ENCOLHER A IMAGEM DO PC ═══════════════════════════════════════
  const comoTexto = b => new Promise((ok, no) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = () => no(new Error('Não consegui ler o arquivo.')); l.readAsDataURL(b); });
  function abrirImagem(src) {
    return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Não consegui abrir essa imagem. Use PNG, JPG, WebP ou GIF.')); i.src = src; });
  }
  async function desenhar(im, lado, q) {
    const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, lado / Math.max(w, h)), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, cv.width, cv.height);
    let t = cv.toDataURL('image/webp', q);
    if (t.indexOf('data:image/webp') !== 0) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); t = cv.toDataURL('image/jpeg', q); }
    return t;
  }
  const bytes = t => Math.round((t.length - t.indexOf(',') - 1) * 0.75);
  async function encolher(arq, grande) {
    if (!/^image[/]/.test(arq.type || '')) throw new Error('Esse arquivo não é uma imagem.');
    //  o GIF pequeno vai inteiro, para não perder a animação
    if (arq.type === 'image/gif' && arq.size <= 500 * 1024) { const t = await comoTexto(arq); if (imagemBoa(t)) return t; }
    const u = URL.createObjectURL(arq);
    try {
      const im = await abrirImagem(u), teto = (grande ? 480 : 260) * 1024;
      let t = '';
      for (const [lado, q] of grande ? [[2000, 0.82], [1800, 0.76], [1600, 0.7], [1300, 0.65]] : [[1280, 0.8], [1280, 0.7], [1100, 0.66], [900, 0.62]]) { t = await desenhar(im, lado, q); if (bytes(t) <= teto) break; }
      if (!imagemBoa(t)) throw new Error('Essa imagem ficou grande demais, mesmo encolhida. Tente recortá-la.');
      return t;
    } finally { URL.revokeObjectURL(u); }
  }
  async function miniatura(img) { try { return await desenhar(await abrirImagem(img), 220, 0.6); } catch (e) { return ''; } }

  // ═══ O MESTRE: a aba 🖼️ Cartas ═════════════════════════════════════
  const vazio = () => ({ titulo: '', texto: '', url: '', img: '', arq: null, kb0: 0, grande: false, de: '' });
  let ras = vazio(), para = null, modal = null, botao = null, chips = null, ocupado = false;
  const gente = () => (window.GA_Tesouro && window.GA_Tesouro.pessoas ? window.GA_Tesouro.pessoas(true) : []);
  //  Enquanto o mestre não mexe, vale quem tem ficha ativa (e acompanha o que
  //  muda na mesa). Depois do primeiro clique, vale só o que ele escolheu.
  function marcados() {
    const g = gente();
    if (para) return g.filter(p => para.has(p.uid));
    const j = g.filter(p => p.papel === 'jogador'), c = j.filter(p => p.fichas.length);
    return c.length ? c : j;
  }
  const nomes = l => l.map(p => p.rotulo).join(', ');
  const SIT = { espera: ['⏳', 'ainda não viu'], vendo: ['👁', 'está vendo'], fechou: ['✖', 'fechou'], guardou: ['💾', 'guardou'] };
  const fig = r => (r.mini ? `<img src="${esc(r.mini)}" alt="">` : r.tipo === 'url' && limparUrl(r.url) ? `<img src="${esc(limparUrl(r.url))}" alt="" referrerpolicy="no-referrer" loading="lazy">` : '<span aria-hidden="true">✉</span>');

  function htmlImagem() {
    if (ras.img) return `<img src="${esc(ras.img)}" alt="A imagem escolhida"><p>${ras.kb0 ? esc(peso(ras.kb0)) + ' no PC, ' : ''}<b>${peso(bytes(ras.img))}</b> para mandar.</p>
      <div class="ct-lin"><button type="button" class="ga-btn-sec" data-ct="escolher">Trocar</button><button type="button" class="ga-btn-sec" data-ct="sem">Tirar</button></div>`;
    const u = limparUrl(ras.url);
    if (u) return `<img src="${esc(u)}" alt="A imagem do endereço" referrerpolicy="no-referrer" data-ct-teste><p data-ct-testep>Vem do endereço: não ocupa nada no banco.</p>`;
    return `<p><button type="button" class="ga-btn-sec" data-ct="escolher">🖼️ Escolher do PC</button></p><p>ou solte a imagem aqui, ou cole com Ctrl+V</p>`;
  }
  function htmlPara() {
    const g = gente(), m = new Set(marcados().map(p => p.uid));
    if (!g.length) return '<p class="ts-vazio">Ainda não há mais ninguém nesta mesa.</p>';
    return g.map(p => `<label class="ts-chip"><input type="checkbox" data-ct-para value="${esc(p.uid)}"${m.has(p.uid) ? ' checked' : ''}><span>${esc(p.rotulo)}${p.fichas.length ? ' <small>' + esc(p.conta) + '</small>' : ''}</span></label>`).join('');
  }
  function htmlNova() {
    return `<div class="ct-nova" data-ct-solta>
      <h3 class="ct-tit">Nova carta</h3>
      <div class="ct-img" data-ct-img>${htmlImagem()}</div>
      <label class="ts-check"><input type="checkbox" data-ct-grande${ras.grande ? ' checked' : ''}> tem letra miúda (mapa, página escrita): vai maior, com o dobro do peso</label>
      <label class="bau-campo">Ou o endereço de uma imagem <input type="url" data-ct-c="url" maxlength="${MAX.url}" value="${esc(ras.url)}" placeholder="https://…" inputmode="url" autocomplete="off"></label>
      <label class="bau-campo">Título (opcional) <input type="text" data-ct-c="titulo" maxlength="${MAX.titulo}" value="${esc(ras.titulo)}" placeholder="O mapa no verso do retrato" autocomplete="off"></label>
      <label class="bau-campo">Texto (opcional) <textarea data-ct-c="texto" maxlength="${MAX.texto}" rows="3" placeholder="O que está escrito, ou o que eles percebem">${esc(ras.texto)}</textarea></label>
      <p class="ts-passo">Para quem <button type="button" class="gd-link" data-ct="todos">todos</button> · <button type="button" class="gd-link" data-ct="ninguem">ninguém</button></p>
      <div class="ts-chips" data-ct-chips>${htmlPara()}</div>
      <p class="ts-erro" data-ct-erro role="alert" hidden></p>
      <div class="ga-modal-acoes ct-fim"><button type="button" class="ga-btn-sec" data-ct="limpar">Limpar</button><button type="button" class="ga-btn-sec" data-ct="previa">👁 Prévia</button>
        <button type="button" class="ga-btn-sec" data-ct="pronta">📥 Deixar pronta</button><button type="button" class="ga-btn-principal" data-ct="mostrar">🖼️ Mostrar agora</button></div></div>`;
  }
  function htmlNaTela() {
    const l = doMestre(todas);
    if (erroBanco) return `<p class="ts-erro">${esc(erroBanco)}</p>`;
    if (!l.length) return '<p class="ts-vazio">Nenhuma carta aberta. A que você mostrar aparece aqui, com quem viu, fechou e guardou.</p>';
    return l.map(c => `<div class="ct-linha${c.acabou ? ' ct-linha--fim' : ''}"><div class="ct-dados"><b>${esc(c.titulo || (c.tipo === 'texto' ? 'Recado' : 'Imagem'))}</b>
      <ul class="ct-quem">${c.quem.map(q => `<li class="ct-${q.s}" title="${esc(SIT[q.s][1])}">${SIT[q.s][0]} ${esc(q.nome || 'jogador')} <small>${SIT[q.s][1]}</small></li>`).join('')}</ul></div>
      <button type="button" class="ga-btn-sec" data-ct="recolher" data-id="${esc(c.id)}">${c.acabou ? 'Tirar da lista' : '↩ Recolher'}</button></div>`).join('');
  }
  function htmlLista(k, vazia) {
    const l = (lista || []).filter(r => r.k === k);
    if (!lista) return '<p class="ts-vazio">Carregando…</p>';
    if (!l.length) return vazia ? '<p class="ts-vazio">' + vazia + '</p>' : '';
    return '<div class="ct-cartas">' + l.map(r => `<div class="ct-carta"><button type="button" class="ct-capa" data-ct="ver" data-id="${esc(r.id)}" aria-label="Ver ${esc(r.titulo || 'a carta')}">${fig(r)}</button>
      <b title="${esc(r.titulo)}">${esc(r.titulo || (r.tipo === 'texto' ? r.texto.slice(0, 40) : 'Sem título'))}</b><small>${k === 'guardada' ? esc([r.deNome ? 'de ' + r.deNome : '', r.mesaNome].filter(Boolean).join(' · ')) : new Date(r.em).toLocaleDateString('pt-BR')}</small>
      <div class="ct-lin">${k === 'pronta' && mando() ? `<button type="button" class="ga-btn-principal" data-ct="disparar" data-id="${esc(r.id)}" title="Mostrar agora a quem está marcado ao lado">🖼️ Mostrar</button><button type="button" class="ga-btn-sec" data-ct="editar" data-id="${esc(r.id)}" aria-label="Editar ${esc(r.titulo || 'a carta')}" title="Editar">✎</button>` : ''}
        <button type="button" class="ga-btn-sec ct-x" data-ct="apagar" data-id="${esc(r.id)}" aria-label="Apagar ${esc(r.titulo || 'a carta')}" title="Apagar">✕${k === 'guardada' ? ' Apagar' : ''}</button></div></div>`).join('') + '</div>';
  }
  function htmlEsperando() {
    const l = abertasDe(minhas, Date.now()).filter(id => !telas.has(id));
    return l.length ? '<h3 class="ct-tit">Abertas para você</h3>' + l.map(id => `<button type="button" class="ga-btn-principal ct-espera" data-ct="reabrir" data-id="${esc(id)}">${minhas[id].tipo === 'texto' ? '✉️' : '🖼️'} ${esc(minhas[id].titulo || 'Ver a carta')}</button>`).join('') : '';
  }
  function htmlLado() {
    const g = htmlLista('guardada', mando() ? '' : 'Nenhuma ainda. Quando o mestre mostrar uma carta, o 💾 Guardar põe ela aqui, na sua conta.');
    return (mando() ? '<h3 class="ct-tit">Na tela deles</h3>' + htmlNaTela() : '') + htmlEsperando() +
      (mando() ? '<h3 class="ct-tit">Prontas</h3>' + htmlLista('pronta', 'O 📥 Deixar pronta guarda aqui, na sua conta, a carta que você quer mostrar na hora certa.') : '') +
      (g ? '<h3 class="ct-tit">Guardadas</h3>' + g : '');
  }
  function pintarModal() {
    if (!modal || !modal.isConnected) return;
    const lado = modal.querySelector('[data-ct-lado]'), h = htmlLado();
    if (lado && lado._h !== h) {
      const f = document.activeElement, foco = lado.contains(f) ? [f.dataset.ct, f.dataset.id] : null;
      lado._h = h; lado.innerHTML = h;
      if (foco) { const b = [...lado.querySelectorAll('[data-ct]')].find(x => x.dataset.ct === foco[0] && x.dataset.id === foco[1]); if (b) b.focus({ preventScroll: true }); }
    }
    const ch = modal.querySelector('[data-ct-chips]'), hp = ch ? htmlPara() : '';
    if (ch && ch._h !== hp && !ch.contains(document.activeElement)) { ch._h = hp; ch.innerHTML = hp; }
  }
  function pintarImagem() {
    const el = modal && modal.isConnected && modal.querySelector('[data-ct-img]'); if (!el) return;
    el.innerHTML = htmlImagem();
    const t = el.querySelector('[data-ct-teste]');
    if (t) t.addEventListener('error', () => { t.hidden = true; el.querySelector('[data-ct-testep]').textContent = 'Este endereço não abriu como imagem. Os jogadores também não vão ver: confira o link.'; });
  }
  const dizer = t => { const p = modal && modal.isConnected && modal.querySelector('[data-ct-erro]'); if (p) { p.hidden = !t; p.textContent = t || ''; } };
  let tAviso = 0;
  function avisar(txt) {
    let p = document.getElementById('ctAviso');
    if (!p) { p = document.createElement('div'); p.id = 'ctAviso'; p.className = 'bau-aviso'; p.setAttribute('role', 'status'); document.body.appendChild(p); }
    p.textContent = txt; p.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { p.hidden = true; }, 5000);
  }
  async function porArquivo(arq) {
    if (!arq || ocupado) return;
    ocupado = true; dizer('');
    const el = modal && modal.querySelector('[data-ct-img]'); if (el) el.innerHTML = '<p>Encolhendo a imagem…</p>';
    try { const t = await encolher(arq, ras.grande); ras.img = t; ras.arq = arq; ras.kb0 = arq.size; ras.url = ''; const u = modal && modal.querySelector('[data-ct-c="url"]'); if (u) u.value = ''; }
    catch (e) { dizer(e.message); }
    ocupado = false; pintarImagem();
  }
  const temAlgo = () => ras.img || limparUrl(ras.url) || ras.texto.trim();
  function conferir() {
    if (ocupado) return 'Espere a imagem terminar de encolher.';
    if (ras.url.trim() && !limparUrl(ras.url) && !ras.img) return 'Esse endereço não parece o de uma imagem (precisa começar com https://).';
    if (!temAlgo()) return 'Ponha uma imagem, um endereço ou um texto.';
    return '';
  }
  const carta = () => ({ titulo: ras.titulo.trim(), texto: ras.texto.trim(), img: ras.img, url: ras.img ? '' : limparUrl(ras.url) });
  async function mostrar(c) {
    const l = marcados();
    if (!l.length) throw new Error('Marque para quem mostrar.');
    const alvos = {}; l.forEach(p => { alvos[p.uid] = p.rotulo; });
    try { await ref('').update(montar(novoId('c'), c, alvos, { uid: uid(), nome: meuNome() }, carimbo())); } catch (e) { throw new Error(explicar(e)); }
    if (window.GA_Registro) window.GA_Registro.anotar('🖼️ Mostrou ' + (c.titulo ? '“' + c.titulo + '”' : c.img || c.url ? 'uma imagem' : 'um recado') + ' a ' + nomes(l), 'carta');
    avisar('🖼️ Na tela de ' + nomes(l) + '.');
  }
  async function clicar(e) {
    const b = e.target.closest && e.target.closest('[data-ct]'); if (!b || b.disabled) return;
    const a = b.dataset.ct, r = (lista || []).find(x => x.id === b.dataset.id);
    try {
      if (a === 'escolher') { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => porArquivo(i.files && i.files[0]); i.click(); return; }
      if (a === 'sem') { ras.img = ''; ras.arq = null; ras.kb0 = 0; return pintarImagem(); }
      if (a === 'limpar') { ras = vazio(); return redesenhar(); }
      if (a === 'todos' || a === 'ninguem') { para = new Set(a === 'todos' ? gente().map(p => p.uid) : []); const ch = modal.querySelector('[data-ct-chips]'); ch._h = htmlPara(); ch.innerHTML = ch._h; return; }
      if (a === 'reabrir') { minimizadas.delete(b.dataset.id); return void trazer(b.dataset.id); }
      if (a === 'ver') { b.disabled = true; const img = await imagemDe(r); b.disabled = false; return void desenharCarta('previa', r, img); }
      if (a === 'apagar') { if (!window.confirm('Apagar “' + (r.titulo || 'esta carta') + '”? Sai da sua conta também.')) return; return void await tirar(r.id); }
      if (a === 'recolher') {
        const x = doMestre(todas).find(y => y.id === b.dataset.id), p = { ['cartasImg/' + b.dataset.id]: null };
        if (x) x.quem.forEach(q => { p['cartas/' + q.uid + '/' + x.id] = null; });
        return void await ref('').update(p).catch(er => { throw new Error(explicar(er)); });
      }
      if (a === 'editar') { const img = await imagemDe(r); ras = Object.assign(vazio(), { titulo: r.titulo, texto: r.texto, url: r.tipo === 'url' ? r.url : '', img: r.tipo === 'img' ? img : '', de: r.id }); return redesenhar(); }
      if (a === 'disparar') { b.disabled = true; const img = await imagemDe(r); await mostrar({ titulo: r.titulo, texto: r.texto, img: r.tipo === 'img' ? img : '', url: r.tipo === 'url' ? img : '' }); b.disabled = false; return dizer(''); }
      const m = conferir(); if (m) return dizer(m);
      dizer('');
      if (a === 'previa') return void desenharCarta('previa', Object.assign({ deNome: meuNome() }, carta()), ras.img || limparUrl(ras.url));
      b.disabled = true;
      if (a === 'pronta') { const c = carta(); await guardar({ k: 'pronta', titulo: c.titulo, texto: c.texto, url: c.url, deNome: '' }, c.img, ras.de || ''); avisar(ras.de ? '📥 Carta pronta atualizada.' : '📥 Está nas prontas.'); ras = vazio(); redesenhar(); }
      else if (a === 'mostrar') { await mostrar(carta()); ras = vazio(); redesenhar(); }
    } catch (er) { dizer((er && er.message) || 'Não deu certo.'); }
    if (b.isConnected) b.disabled = false;
  }
  function redesenhar() {
    const n = modal && modal.isConnected && modal.querySelector('.ct-nova');
    if (n) { const t = document.createElement('div'); t.innerHTML = htmlNova(); n.replaceWith(t.firstElementChild); pintarImagem(); }
    pintarModal();
  }
  function abrir() {
    modal = window.GA_abrirModal(`<div class="ga-modal-cab"><span>🖼️ Cartas</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <div class="ct-grade${mando() ? '' : ' ct-grade--so'}">${mando() ? htmlNova() : ''}<div class="ct-lado" data-ct-lado></div></div>`);
    modal.querySelector('.ga-modal').classList.add('ct-aba');
    modal.addEventListener('click', clicar);
    modal.addEventListener('input', e => { const k = e.target.dataset.ctC; if (!k) return; ras[k] = e.target.value; if (k === 'url') { if (ras.url.trim()) { ras.img = ''; ras.arq = null; ras.kb0 = 0; } clearTimeout(modal._t); modal._t = setTimeout(pintarImagem, 350); } });
    modal.addEventListener('change', e => {
      if (e.target.matches('[data-ct-para]')) { if (!para) para = new Set(marcados().map(p => p.uid)); if (e.target.checked) para.add(e.target.value); else para.delete(e.target.value); }
      if (e.target.matches('[data-ct-grande]')) { ras.grande = e.target.checked; if (ras.arq) porArquivo(ras.arq); }
    });
    const solta = e => { const s = e.target.closest && e.target.closest('[data-ct-solta]'); if (!s || !e.dataTransfer || [...e.dataTransfer.types].indexOf('Files') < 0) return; e.preventDefault(); const sobre = e.type === 'dragover'; s.classList.toggle('ct-nova--solta', sobre); if (e.type === 'drop') porArquivo([...e.dataTransfer.files].find(f => /^image[/]/.test(f.type)) || e.dataTransfer.files[0]); };
    ['dragover', 'dragleave', 'drop'].forEach(t => modal.addEventListener(t, solta));
    pintarImagem(); pintarModal(); ler(); sincronizar();
  }
  //  Ctrl+V com a aba aberta: a imagem copiada entra (colar texto num campo continua normal)
  document.addEventListener('paste', e => {
    if (!modal || !modal.isConnected || !mando() || telas.size) return;
    const f = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => /^image[/]/.test(x.type));
    //  texto copiado do Word traz uma figura junto: num campo, quem manda é o texto
    if (f && /^(INPUT|TEXTAREA)$/.test(e.target.tagName || '') && e.clipboardData.getData('text/plain')) return;
    if (f) { e.preventDefault(); porArquivo(f); }
  });
  //  soltar a imagem fora do lugar não troca a página por ela
  ['dragover', 'drop'].forEach(t => document.addEventListener(t, e => { if (modal && modal.isConnected && e.dataTransfer && [...e.dataTransfer.types].indexOf('Files') >= 0) e.preventDefault(); }));

  // ── O LANÇADOR, o aviso das minimizadas ────────────────────────────
  function pintar() {
    const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : null;
    const l = naMesa() ? abertasDe(minhas, Date.now()).filter(id => minimizadas.has(id)) : [];
    if (col) {
      if (!naMesa()) { if (botao) botao.remove(); }
      else {
        if (!botao) { botao = document.createElement('button'); botao.type = 'button'; botao.id = 'gaCartas'; botao.className = 'ga-lanc'; botao.addEventListener('click', abrir); }
        const h = '<span class="ga-lanc-ico" aria-hidden="true">🖼️</span><span class="ga-lanc-tit">Cartas</span>' + (l.length ? '<span class="ga-lanc-selo">' + l.length + '</span>' : '');
        if (botao._h !== h) { botao._h = h; botao.innerHTML = h; }
        if (!botao.parentNode) col.appendChild(botao);
      }
    }
    if (!chips) { chips = document.createElement('div'); chips.className = 'ct-chips'; chips.addEventListener('click', e => { const b = e.target.closest('[data-ct-chip]'); if (b) { minimizadas.delete(b.dataset.ctChip); trazer(b.dataset.ctChip); } }); }
    const hc = l.map(id => `<button type="button" data-ct-chip="${esc(id)}" title="Abrir a carta de novo">${minhas[id].tipo === 'texto' ? '✉️' : '🖼️'} ${esc(minhas[id].titulo || (minhas[id].tipo === 'texto' ? 'Recado' : 'Carta'))}</button>`).join('');
    if (chips._h !== hc) { chips._h = hc; chips.innerHTML = hc; }
    if (hc && !chips.isConnected) document.body.appendChild(chips); else if (!hc && chips.isConnected) chips.remove();
    pintarModal();
  }
  function init() {
    if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(m => { mesa = m || {}; ligar(); pintar(); });
    if (window.GA_FichasAtivas) window.GA_FichasAtivas.aoMudar(pintar);
  }
  //  🗑 Apagar meus dados da nuvem (09/12/2026, js/apagar-conta.js): as cartas
  //  deste aparelho deixam de contar como "estão na conta". Sem isto, a próxima
  //  visita com a mesma conta acharia a conta vazia e APAGARIA as daqui. É a
  //  regra do comparar(): marcada naConta e ausente lá = apagada noutro aparelho.
  //  Assim elas voltam a subir, como as fichas e a gaveta.
  async function esquecerConta(dono) {
    const l = (await banco('readonly', i => i.getAll())) || [];
    for (const x of l) {
      if (x && x.dono === dono && x.naConta) await banco('readwrite', i => i.put(Object.assign({}, x, { naConta: false }), x.id));
    }
    sincronizou = '';
  }
  window.GA_Cartas = { abrir: abrir, puro: puro, _encolher: encolher, esquecerConta: esquecerConta };
  if (document.readyState === 'complete') init(); else document.addEventListener('DOMContentLoaded', init);
})();
