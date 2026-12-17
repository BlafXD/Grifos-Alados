// ═══════════════════════════════════════════════════════════════════
//  MIRA-CRIATURA.JS — o «Mirar» da habilidade da criatura (17/12/2026)
//  Pedido dele: "quero que em TODAS as fichas do livro tenham o botão de
//  mirar, tanto habilidades ou magias. Nem tudo pode depender do Owlbear: se
//  eu decidir mirar nos Grifos, eu posso só ter a opção de selecionar os
//  jogadores, de incluir ou não incluir".
//  O botão mora no card do ⚔ Combates e no painel 🐉 da vez. A janela mostra
//  quem está na luta, já marcado quando a habilidade tem área; confirmar:
//   • gasta o PM e marca o uso da habilidade;
//   • rola o dano UMA vez (o efeito em área é um só, Tormenta20 p. 225);
//   • manda a cada jogador o teste com o que acontece se passar e se falhar
//     (GA_Disparos.pedirTeste), ou o efeito, quando não há teste;
//   • põe as criaturas atingidas na fila 🗡 (js/ataques-alvo.js), onde o mestre
//     rola a resistência delas.
//  Com o 🦉 Owlbear ligado, o «Mirar no Owlbear» leva a mesma habilidade para a
//  mira do mapa. Sem mesa ao vivo, tudo se resolve neste aparelho.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  // ── AS CONTAS (sem tela; tests/mira-criatura.test.cjs) ────────────
  const TESTE = { fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' };
  const CURTO = { fortitude: 'Fort', reflexos: 'Ref', vontade: 'Von' };
  //  o teste na língua da fila 🗡 (js/rolagens.js, limparAtq)
  const DA_FILA = { fortitude: 'fort', reflexos: 'ref', vontade: 'von' };
  //  a que só mexe em números (a Oração, as Ordens): { bonus, contra, du, eu }
  const bonusDe = h => { const V = window.GA_VezCriatura; return (h && !h.te && V && V.bonusDaHabilidade && V.bonusDaHabilidade(h)) || null; };
  //  dá para mirar: tem área (ou alvos no alcance), teste, ou um efeito lido do texto
  const miravel = h => !!(h && (h.ar || h.te || h.ef || bonusDe(h)));
  //  o quadro comum que o 📕 anexa repete o nome da habilidade da própria ficha (a
  //  Aura Aterradora do dragão, sem CD): só a primeira de cada nome ganha botão
  function repetida(habs, i) {
    const n = x => String((x && x.n) || '').replace(/^✦\s*/, '').trim().toLowerCase(), nome = n(habs[i]);
    return !!nome && habs.findIndex(x => !!x.mg === !!habs[i].mg && n(x) === nome && miravel(x)) < i;
  }
  //  o teste (h.te) e o efeito sem teste (h.ef) num formato só
  function efeitoDe(h) {
    const te = (h && h.te) || null, x = te || (h && h.ef) || {};
    return { teste: te ? te.s : '', cd: te && typeof te.cd === 'number' ? te.cd : null, regra: te ? te.c || '' : '', frase: te ? te.r || '' : '',
      d: x.d || '', partes: Array.isArray(x.p) && x.p.length > 1 ? x.p.map(q => ({ d: q.d, ti: q.ti || '' })) : null, ti: x.ti || '', tx: x.tx || x.ti || '',
      co: x.co || '', ate4: x.ate4 || '', cp: x.cp || '', dp: x.dp || '', cu: x.cu || '', pm: x.pmx || '', oposto: !!x.op, lado: x.lq || '' };
  }
  const medida = a => Number(((/(\d+(?:[.,]\d+)?)\s*m/.exec(a || '') || [])[1] || '0').replace(',', '.'));
  const vazio = e => !e.d && !e.co && !e.cu && !e.pm;
  //  só ajuda (cura): os alvos são os aliados da criatura
  const ajuda = e => e.lado === 'aliados' || (!!e.cu && !e.d && !e.co && !e.pm);
  //  "6d12 de frio", "perda de 2d12 de vida"
  const textoDoDano = (d, ti) => (ti === 'perda de vida' ? 'perda de ' + d + ' de vida' : d + (ti ? ' de ' + ti : ' de dano'));
  function resumo(e, b) {
    const p = [];
    if (b && b.bonus) p.push('aliados: ' + b.bonus);
    if (b && b.contra) p.push((b.bonus ? 'inimigos: ' : '') + b.contra);
    if (b) p.push(!b.du || b.du === 'cena' ? 'até o fim da cena' : b.du === 'sustentada' ? 'sustentada' : /^\d/.test(b.du) ? 'por ' + b.du : b.du);
    if (e.d) p.push(e.partes ? e.partes.map(q => textoDoDano(q.d, q.ti)).join(' + ') : textoDoDano(e.d, e.tx));
    if (e.cu) p.push('cura ' + e.cu + ' PV');
    if (e.pm) p.push('perda de ' + e.pm + ' PM');
    if (e.co) p.push(e.co + (e.ate4 ? ' (' + e.ate4 + ' até o 4º nível)' : ''));
    if (e.teste) p.push(TESTE[e.teste] + ' CD ' + (e.cd == null ? '?' : e.cd) + (e.frase ? ' ' + e.frase : ''));
    return p.join(' · ');
  }
  //  O QUE CADA UM SOFRE. `r`: { dano, pm, dp }, já rolados. "Evita" sem falar
  //  de condição livra de tudo; "reduz à metade" é a metade para baixo e sem a
  //  condição; "evita a condição" deixa o dano inteiro; "reduz para 3d12" é o
  //  outro número; e o teste que só encurta a duração não mexe no dano.
  function repartir(e, r, nivel) {
    const co = e.ate4 && nivel && nivel <= 4 ? e.ate4 : e.co, o = { falha: {}, passa: {} };
    const soCond = e.regra === 'evita' && /\b(?:evita|anula|nega) as? condi/.test(e.frase);
    if (r.dano) { o.falha.dano = r.dano; o.falha.tipoDano = e.ti; }
    if (r.pm) o.falha.pm = r.pm;
    if (co) o.falha.condicao = co;
    if (!e.teste) return { falha: o.falha, passa: null };
    if (r.dano) {
      const d = e.regra === 'metade' ? Math.floor(r.dano / 2) : r.dp ? r.dp : e.regra === 'evita' && !soCond ? 0 : r.dano;
      if (d) { o.passa.dano = d; o.passa.tipoDano = e.ti; }
    }
    if (r.pm && e.regra !== 'evita') o.passa.pm = e.regra === 'metade' ? Math.floor(r.pm / 2) : r.pm;
    if (e.cp) o.passa.condicao = e.cp;
    return o;
  }
  //  o dano vai à fila 🗡 com o tipo que ela entende (perda de vida não tem RD)
  const tipoDaFila = ti => (ti === 'perda de vida' ? 'perda' : ti || '');
  function atqDaFila(nome, cr, e, r, rep) {
    const a = { k: 'mag', a: nome.slice(0, 60), f: String(cr.id).slice(0, 80), fn: String(cr.nome || 'Criatura').slice(0, 60) };
    if (r.dano) {
      a.t = r.dano; a.td = tipoDaFila(e.ti);
      if (r.partes) a.p = r.partes.map(q => ({ t: q.t, td: tipoDaFila(q.ti) }));
    } else { a.sd = 1; a.t = 0; }
    if (e.teste) {
      a.rs = DA_FILA[e.teste];
      if (e.cd != null) a.cd = e.cd;
      a.ef = e.regra === 'metade' ? 'metade' : e.regra === 'evita' && !(rep.passa && rep.passa.dano) ? 'anula' : 'parcial';
      if (a.ef === 'parcial' && rep.passa && rep.passa.dano) a.tp = rep.passa.dano;
      if (rep.passa && rep.passa.condicao) a.cp = rep.passa.condicao;
    }
    if (e.co) a.co = e.co;
    return a;
  }
  //  QUEM PODE SER PEGO: os jogadores e as criaturas da ⚔ Iniciativa; sem ela,
  //  as fichas ativas da campanha e o Painel de combate. A própria criatura fica
  //  de fora, e quem caiu também.
  function alvos(o) {
    const out = [], ja = {}, por = (k, x) => { if (!ja[k]) { ja[k] = 1; out.push(Object.assign({ k: k }, x)); } };
    const ficha = id => (o.fichas || []).find(f => f && String(f.id) === String(id));
    (o.combatentes || []).forEach(l => {
      if (!l || l.morto) return;
      if (l.fichaId) { const f = ficha(l.fichaId); if (f) por('f:' + f.id, { t: 'f', id: String(f.id), nome: l.nome || f.nome || 'jogador', linha: l.id, f: f }); }
      else if (l.criaturaId && String(l.criaturaId) !== String(o.eu)) {
        const c = o.cria(String(l.criaturaId));
        if (c && !c.morto) por('c:' + c.id, { t: 'c', id: String(c.id), nome: l.nome || c.nome, linha: l.id, c: c });
      }
    });
    (o.grupo || []).forEach(f => { if (f && f.id) por('f:' + f.id, { t: 'f', id: String(f.id), nome: f.nome || 'jogador', linha: '', f: f }); });
    (o.painel || []).forEach(c => { if (c && c.id && !c.morto && String(c.id) !== String(o.eu)) por('c:' + c.id, { t: 'c', id: String(c.id), nome: c.nome, linha: '', c: c }); });
    return out.filter(x => x.t === 'f').concat(out.filter(x => x.t === 'c'));
  }
  const ladoDe = (x, pj) => (x.t === (pj ? 'f' : 'c') ? 'aliado' : 'inimigo');
  //  Quem já vem marcado. Na área, todos do outro lado (o mestre tira quem está
  //  fora dela); na de até N alvos, só quando não há escolha; a cura, os aliados.
  //  `b`: o bônus e a penalidade (a Oração pega os dois lados); `pj`: ela luta ao
  //  lado dos jogadores (o capelão que anda com o grupo)
  function marcados(h, e, lista, alvoK, b, pj) {
    const soAjuda = ajuda(e) || (vazio(e) && !!b && !b.contra), dois = !!b && !!b.bonus && (!!b.contra || (!vazio(e) && !ajuda(e)));
    const lado = dois ? lista : lista.filter(x => ladoDe(x, pj) === (soAjuda ? 'aliado' : 'inimigo'));
    if (h.ar && !h.es) return lado.map(x => x.k);
    const n = h.es || 1, alvo = alvoK && lista.find(x => x.k === alvoK);
    if (n === 1 && alvo) return [alvo.k];
    return lado.length && lado.length <= n ? lado.map(x => x.k) : [];
  }
  const PURO = { miravel: miravel, efeitoDe: efeitoDe, resumo: resumo, repartir: repartir, atqDaFila: atqDaFila, alvos: alvos, marcados: marcados, ajuda: ajuda, ladoDe: ladoDe };
  window.GA_MiraCriatura = { _puro: PURO, miravel: miravel, repetida: repetida, abrir: () => false, rotulo: rotulo };
  //  o rótulo do botão: "Mirar · Ref CD 25"
  function rotulo(h) { return h && h.te ? CURTO[h.te.s] + ' CD ' + (h.te.cd == null ? '?' : h.te.cd) : ''; }
  if (typeof document === 'undefined') return;

  // ── A JANELA ──────────────────────────────────────────────────────
  const esc = window.GA_esc, VIA = 'pelo «Mirar»';
  const C = () => window.GA_Combates, F = () => window.GA_Ficha, I = () => window.GA_Iniciativa, G = () => window.GA_Disparos;
  const aoVivo = () => !!(G() && G().podeControlar && G().podeControlar());
  let aberta = null;      // { overlay, id, i, sel:Set, gastar, cd, pj, alvo, aoFeito }
  //  as criaturas que lutam ao lado dos jogadores: fica lembrado neste aparelho
  const CH_PJ = 'grifosAlados.miraAliadas';
  function aliados() { try { const l = JSON.parse(localStorage.getItem(CH_PJ)); return Array.isArray(l) ? l.map(String) : []; } catch (er) { return []; } }
  function guardarAliado(id, sim) {
    const l = aliados().filter(x => x !== id).concat(sim ? [id] : []).slice(-80);
    try { if (window.GA_guardar) window.GA_guardar(CH_PJ, JSON.stringify(l)); else localStorage.setItem(CH_PJ, JSON.stringify(l)); } catch (er) {}
  }

  function dados() {
    const c = C(), cr = aberta && c && c.daCriatura ? c.daCriatura(aberta.id) : null, h = cr && ((cr.ficha || {}).habilidades || [])[aberta.i];
    return h ? { cr: cr, h: h, e: efeitoDe(h), b: bonusDe(h) } : null;
  }
  function lista() {
    const c = C(), f = F(), ini = I();
    let fichas = [], grupo = [], painel = [];
    try { fichas = f && f.visiveis ? f.visiveis() : []; } catch (er) {}
    try { grupo = f && f.grupo ? f.grupo() : []; } catch (er) {}
    try { painel = c && c.emCombate ? c.emCombate() : []; } catch (er) {}
    return alvos({ eu: aberta.id, combatentes: ini && ini.combatentes ? ini.combatentes() : [], fichas: fichas, cria: x => (c.daCriatura ? c.daCriatura(x) : null),
      //  sem mesa nem luta montada: as fichas deste aparelho (as mais novas)
      grupo: grupo.length || aoVivo() ? grupo : fichas.filter(x => !x.inativa).slice(0, 12), painel: painel });
  }
  function htmlLinha(x) {
    return `<li><label class="mc-alvo"><input type="checkbox" data-mc-alvo="${esc(x.k)}"${aberta.sel.has(x.k) ? ' checked' : ''}>
      <span class="mc-nome">${esc(x.nome)}</span></label></li>`;
  }
  function html() {
    const d = dados();
    if (!d) return '';
    const { cr, h, e, b } = d, ls = lista(), fs = ls.filter(x => x.t === 'f'), cs = ls.filter(x => x.t === 'c'), n = ls.filter(x => aberta.sel.has(x.k)).length;
    const pmA = cr.ficha && cr.ficha.pm ? cr.ficha.pm.atual : null, muitos = h.es && h.es < 20 && n > h.es;
    //  sem ninguém marcado ainda dá para só gastar o PM e marcar o uso
    const sozinho = !n && (!!h.li || (!!h.pm && aberta.gastar));
    //  (a de 500 m do Cemitério Vivo não cabe no mapa, que desenha até 300)
    const ow = window.GA_Owlbear, ar = h.ar && (cr.areas || []).find(a => a.i === h.ar), mapa = !!(ar && medida(ar.a) <= 300 && ow && ow.podeMirar && ow.podeMirar());
    const grupo = (tit, l, k) => l.length ? `<div class="mc-grupo"><p class="mc-grupo-tit">${tit}${l.length > 1 ? ` <button type="button" class="mc-tudo" data-mc="tudo" data-g="${k}">${l.every(x => aberta.sel.has(x.k)) ? 'nenhum' : 'todos'}</button>` : ''}</p>
        <ul class="mc-lista">${l.map(htmlLinha).join('')}</ul></div>` : '';
    return `
      <div class="ga-modal-cab mc-cab"><span>Mirar: ${esc(h.n || 'habilidade')}</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <p class="mc-de">${esc(cr.nome)}${h.m ? ' · ' + esc(h.m) : ''}</p>
      ${resumo(e, b) ? `<p class="mc-efeito">${esc(resumo(e, b))}</p>` : '<p class="mc-nota">O efeito dela está no texto: confirmar gasta o PM, marca o uso e conta no log quem foi pego.</p>'}
      <details class="mc-texto"${(vazio(e) && !b) || e.oposto ? ' open' : ''}><summary>Texto da habilidade</summary><p>${esc(h.t)}</p></details>
      ${e.oposto ? '<p class="mc-nota">É um teste oposto (ou uma manobra): role primeiro e marque só quem perdeu.</p>' : ''}
      ${ls.length ? `<div class="mc-quem" role="group" aria-label="Quem é pego">
          ${grupo('Jogadores', fs, 'f')}${grupo('Criaturas', cs, 'c')}
        </div>
        ${fs.length && (b || cs.length) ? `<label class="mc-pm mc-lado"><input type="checkbox" data-mc-pj${aberta.pj ? ' checked' : ''}> esta criatura luta ao lado dos jogadores</label>` : ''}
        ${h.es ? `<p class="mc-nota${muitos ? ' mc-nota--muitos' : ''}" role="status">${h.es >= 20 ? 'Escolha os alvos.' : h.es === 1 ? 'Pega 1 alvo.' : 'Pega até ' + h.es + ' alvos.'}${muitos ? ' Há ' + n + ' marcados.' : ''}</p>`
          : h.ar ? '<p class="mc-nota">Tem área: desmarque quem está fora dela.</p>' : ''}`
        : '<p class="mc-nota">Ninguém na luta ainda: monte a ⚔ Iniciativa ou abra criaturas no Painel de combate.</p>'}
      ${e.teste && e.cd == null ? `<label class="mc-cd">CD <input type="number" min="1" max="99" inputmode="numeric" data-mc-cd value="${esc(aberta.cd || '')}"> <small>o livro não dá o número</small></label>` : ''}
      ${h.pm ? `<label class="mc-pm"><input type="checkbox" data-mc-pm${aberta.gastar ? ' checked' : ''}> gastar ${h.pm} PM${pmA != null ? ' <small>(tem ' + pmA + ')</small>' : ''}</label>` : ''}
      <p class="mc-erro" data-mc-erro role="alert" hidden></p>
      <div class="ga-modal-acoes mc-acoes">
        <button type="button" class="ga-btn-principal" data-mc="ok"${n || sozinho ? '' : ' disabled'}>${n ? (e.teste && !ajuda(e) ? 'Pedir o teste a ' : vazio(e) && !b ? 'Usar em ' : 'Aplicar em ') + n : sozinho ? 'Só marcar o uso' : 'Marque quem é pego'}</button>
        ${mapa ? `<button type="button" class="ga-btn-sec" data-mc="mapa" title="${h.es ? 'Mostra o alcance no mapa, e lá você marca quem é pego' : 'A mira começa no mapa, no token dela'}">Mirar no Owlbear</button>` : ''}
        <button type="button" class="ga-btn-sec" data-ga-fechar>Cancelar</button>
      </div>
      ${e.teste && aoVivo() && window.GA_VezCriatura && window.GA_VezCriatura.pedirPeloControlador ? '<p class="mc-ctl"><button type="button" class="mc-tudo" data-mc="ctl">CD secreta ou outro ajuste: abrir no Controlador</button></p>' : ''}`;
  }
  function pintar() {
    if (!aberta || !aberta.overlay || !aberta.overlay.isConnected) { aberta = null; return; }
    const caixa = aberta.overlay.querySelector('.ga-modal'), h = html();
    if (!h) return fechar();
    const ae = document.activeElement, foco = ae && caixa.contains(ae)
      ? ae.dataset.mcAlvo ? '[data-mc-alvo="' + ae.dataset.mcAlvo + '"]' : ae.dataset.mc ? '[data-mc="' + ae.dataset.mc + '"]' + (ae.dataset.g ? '[data-g="' + ae.dataset.g + '"]' : '') : '' : '';
    const abre = caixa.querySelector('.mc-texto'), aberto = abre && abre.open, rol = caixa.scrollTop;
    caixa.innerHTML = h;
    if (abre) caixa.querySelector('.mc-texto').open = aberto;
    caixa.scrollTop = rol;
    const v = foco && caixa.querySelector(foco);
    if (v && !v.disabled) v.focus();
  }
  function fechar() { if (aberta && aberta.overlay && aberta.overlay._fechar) aberta.overlay._fechar(); aberta = null; }
  //  `o`: { id: a criatura, i: o índice da habilidade, alvo: o alvo do ⚔ ('f:…'|'c:…'), aoFeito(msg, lote do teste pedido) }
  function abrir(o) {
    const c = C();
    if (!window.GA_abrirModal || !c || !c.daCriatura || !o) return false;
    aberta = { overlay: null, id: String(o.id), i: Number(o.i) || 0, sel: new Set(), gastar: true, cd: '', pj: aliados().indexOf(String(o.id)) >= 0, alvo: o.alvo, aoFeito: o.aoFeito };
    const d = dados();
    if (!d || !miravel(d.h)) { aberta = null; return false; }
    aberta.sel = new Set(marcados(d.h, d.e, lista(), o.alvo, d.b, aberta.pj));
    const pmA = d.cr.ficha && d.cr.ficha.pm ? d.cr.ficha.pm.atual : null;
    aberta.gastar = !!d.h.pm && pmA != null;
    const ov = window.GA_abrirModal(html());
    if (!ov) { aberta = null; return false; }
    aberta.overlay = ov;
    ov.querySelector('.ga-modal').classList.add('mc-modal');
    ov.addEventListener('click', clicar);
    ov.addEventListener('change', mudar);
    const b = ov.querySelector('[data-mc="ok"]:not([disabled]), [data-mc-alvo]');
    if (b) b.focus();
    return true;
  }
  function mudar(ev) {
    const t = ev.target;
    if (!aberta || !t.dataset) return;
    if (t.dataset.mcAlvo) { if (t.checked) aberta.sel.add(t.dataset.mcAlvo); else aberta.sel.delete(t.dataset.mcAlvo); return pintar(); }
    if (t.matches('[data-mc-pm]')) { aberta.gastar = t.checked; return pintar(); }
    if (t.matches('[data-mc-pj]')) {
      aberta.pj = t.checked; guardarAliado(aberta.id, t.checked);
      const d = dados();
      aberta.sel = new Set(marcados(d.h, d.e, lista(), aberta.alvo, d.b, aberta.pj));
      return pintar();
    }
    if (t.matches('[data-mc-cd]')) aberta.cd = t.value;
  }
  function clicar(ev) {
    const b = ev.target.closest && ev.target.closest('[data-mc]');
    if (!b || !aberta || b.disabled) return;
    if (b.dataset.mc === 'tudo') {
      const l = lista().filter(x => x.t === b.dataset.g), tira = l.every(x => aberta.sel.has(x.k));
      l.forEach(x => { if (tira) aberta.sel.delete(x.k); else aberta.sel.add(x.k); });
      return pintar();
    }
    if (b.dataset.mc === 'mapa') {
      const d = dados(), ok = d && window.GA_Owlbear.mirarNoMapa(aberta.id, d.h.ar);
      return ok ? feito((d.h.n || 'A habilidade') + ': a mira está no Owlbear (o PM sai quando ela cair)') : erro('O Owlbear não respondeu: confira se a sala está aberta.');
    }
    if (b.dataset.mc === 'ctl') {
      const id = aberta.id, i = aberta.i, um = [...aberta.sel].find(k => k.charAt(0) === 'f') || '', ao = aberta.aoFeito;
      fechar();
      return window.GA_VezCriatura.pedirPeloControlador(id, i, um, ao);
    }
    if (b.dataset.mc === 'ok') confirmar();
  }
  function erro(t) { const p = aberta && aberta.overlay.querySelector('[data-mc-erro]'); if (p) { p.hidden = false; p.textContent = t; } }
  function feito(msg, lote) { const ao = aberta && aberta.aoFeito; fechar(); if (ao) { try { ao(msg, lote || ''); } catch (er) { console.warn('[mirar]', er); } } }

  // ── CONFIRMAR ─────────────────────────────────────────────────────
  function rolar(expr) {
    const r = window.GA_Dados.avaliar(expr);
    try { if (window.GA_DadoAnimado && window.GA_DadoAnimado.mostrar) window.GA_DadoAnimado.mostrar(r, '', expr); } catch (er) {}
    return r;
  }
  //  todos os dados rolam de uma vez: o dano (inteiro ou por tipo), a cura, o PM
  //  que se perde e o dano de quem passa ("reduz para 3d12")
  function rolarTudo(e) {
    const r = { dano: 0, cura: 0, pm: 0, dp: 0, partes: null, txt: [] }, forte = (x, oque) => r.txt.push(x.detalhe + oque);
    if (e.partes) {
      r.partes = e.partes.map(q => { const x = rolar(q.d); forte(x, q.ti ? ' de ' + esc(q.ti) : ''); return { t: x.total, ti: q.ti }; });
      r.dano = r.partes.reduce((s, q) => s + q.t, 0);
    } else if (e.d) { const x = rolar(e.d); r.dano = x.total; forte(x, e.tx ? ' de ' + esc(e.tx) : ' de dano'); }
    if (e.cu) { const x = rolar(e.cu); r.cura = x.total; forte(x, ' PV de cura'); }
    if (e.pm) { const x = rolar(e.pm); r.pm = x.total; forte(x, ' PM perdidos'); }
    if (e.dp) { const x = rolar(e.dp); r.dp = x.total; forte(x, ' para quem passar'); }
    r.dano = Math.max(0, r.dano);
    return r;
  }
  function confirmar() {
    const d = dados(), c = C();
    if (!d) return fechar();
    const { cr, h, b } = d, e = d.e, pj = aberta.pj, ao = aberta.aoFeito, nome = String(h.n || 'Habilidade').replace(/^✦\s*/, '');
    if (e.teste && e.cd == null) { const n = Math.round(Number(aberta.cd)); if (!(n >= 1 && n <= 99)) return erro('Escreva a CD do teste.'); e.cd = n; }
    const pegos = lista().filter(x => aberta.sel.has(x.k)), porQue = (nome + ' (' + cr.nome + ')').slice(0, 60), msg = [];
    let r;
    try { r = rolarTudo(e); } catch (er) { return erro('Não deu para rolar: ' + (er && er.message)); }
    if (h.pm && aberta.gastar) { const m = c.aplicar(cr.id, { gastaPm: h.pm, porQue: nome.slice(0, 60), via: VIA }); if (m) msg.push(m); }
    if (h.li && c.usar) { const u = (c.usosDe ? c.usosDe(cr.id) : []).find(y => y.i === aberta.i); if (!u || u.livre) c.usar(cr.id, aberta.i); }
    //  o bônus e a penalidade viram 🔆: cada um do seu lado, e ela entra quando o
    //  texto a inclui («ele e seus aliados»). Quem só ganha não sofre o resto.
    const de2 = !!b && !!b.bonus && !!b.contra, relDe = x => (!b ? 'inimigo' : de2 || (b.bonus && !vazio(e) && !ajuda(e)) ? ladoDe(x, pj) : b.bonus ? 'aliado' : 'inimigo');
    const ganham = b ? pegos.filter(x => (relDe(x) === 'aliado' ? b.bonus : b.contra)) : [];
    const sofrem = b && b.bonus && !ajuda(e) ? pegos.filter(x => relDe(x) !== 'aliado') : pegos;
    const rep = repartir(e, r), fs = sofrem.filter(x => x.t === 'f'), cs = sofrem.filter(x => x.t === 'c');
    const lote = 'mc' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    //  as criaturas com dano ou teste vão para a fila 🗡 (lá estão a RD e a
    //  resistência de cada uma); a cura e a condição sem teste entram direto
    const naFila = aoVivo() && (r.dano || e.teste) ? cs.filter(x => c.daCriatura(x.id)) : [];
    contarNoLog(cr, nome, e, r, rep, pegos, naFila);
    if (r.txt.length) msg.push(r.txt.join(', ').replace(/<[^>]+>/g, ''));
    const pediu = [], foi = [], indo = [];      // indo: o dano sem teste que foi para a tela do jogador
    fs.forEach(x => {
      const rf = repartir(e, r, x.f && x.f.nivel);
      if (e.teste) {
        const p = aoVivo() && x.f.dono ? G().pedirTeste(Object.assign({}, x.f, { nome: x.nome }), { teste: e.teste, cd: e.cd, porQue: porQue, lote: lote, falha: rf.falha, passa: rf.passa }) : null;
        if (p) pediu.push(x.nome); else foi.push(resolverAqui(x, e, rf, porQue));
        return;
      }
      const ac = acaoDe(rf.falha, porQue); if (r.cura) ac.cura = r.cura;
      if (Object.keys(ac).length > 1) { foi.push(entregar(x, ac, lote)); if (ac.dano && aoVivo()) indo.push(x.nome); }
    });
    cs.forEach(x => {
      if (naFila.indexOf(x) >= 0) return;
      if (e.teste) return foi.push(resolverAqui(x, e, rep, porQue));
      const ac = acaoDe(rep.falha, porQue); if (r.cura) ac.cura = r.cura;
      if (Object.keys(ac).length > 1) foi.push(entregar(x, ac));
    });
    if (pediu.length) msg.push(pediu.join(', ') + ': ' + TESTE[e.teste] + ' CD ' + e.cd + ' na ficha');
    if (naFila.length) msg.push(naFila.map(x => x.nome).join(', ') + ': na fila de Ataques');
    foi.filter(Boolean).forEach(t => msg.push(t));
    const E = window.GA_EfeitosArea;
    if (ganham.length && E && E.lancarEmVarios) {
      const quem = ganham.map(x => ({ rel: relDe(x), nome: x.nome, fichaId: x.t === 'f' ? x.id : '', uid: x.t === 'f' ? x.f.dono || '' : '', criaturaId: x.t === 'c' ? x.id : '' }));
      if (b.eu && b.bonus) quem.push({ rel: 'aliado', nome: cr.nome, criaturaId: cr.id });
      //  sem prazo no texto, ele sai no fim do combate, como o de «cena»
      E.lancarEmVarios({ nome: nome, bonus: b.bonus, contra: b.contra, duracao: b.du || 'cena', magia: h.mg ? nome : '', de: cr.nome }, quem, er => { if (er && ao) ao(nome + ': o efeito não entrou (' + er + ')'); });
      msg.push((b.bonus && b.contra ? b.bonus + ' / ' + b.contra : b.bonus || b.contra) + ' em ' + ganham.map(x => x.nome).join(', '));
    } else if (vazio(e) && !e.teste && pegos.length) msg.push('em ' + pegos.map(x => x.nome).join(', '));
    //  o lote vai junto enquanto houver o que cancelar (17/12/2026, item 9)
    feito(nome + ': ' + (msg.join(' · ') || 'usada'), pediu.length || indo.length ? lote : '');
  }
  //  o `falha`/`passa` vira o "aplicar" da ficha e do card
  function acaoDe(x, porQue) {
    const o = { porQue: porQue };
    if (x && x.dano) { o.dano = x.dano; if (x.tipoDano) o.tipoDano = x.tipoDano; }
    if (x && x.condicao) o.condicao = x.condicao;
    if (x && x.pm) o.gastaPm = x.pm;
    return o;
  }
  function entregar(x, acao, lote) {
    if (x.t === 'c') { const m = C().aplicar(x.id, Object.assign({ via: VIA }, acao)); return m ? x.nome + ': ' + m : ''; }
    const f = F(), daqui = !!(f && f.ehDaqui && f.ehDaqui(x.id));
    const m = G() && G().mandarAplicar ? G().mandarAplicar({ id: x.id, dono: x.f.dono, nome: x.nome, minha: daqui }, acao, lote || 'mirar') : daqui ? x.nome + ': ' + f.aplicarDeFora(x.id, acao) : '';
    return m || x.nome + ': aplique à mão (a ficha não está ao alcance)';
  }
  //  Sem mesa ao vivo: rola aqui e aplica (a criatura com a RD do card dela)
  function resolverAqui(x, e, rep, porQue) {
    const b = x.t === 'c' ? (x.c.resist || {})[e.teste] : (F().bonusTeste ? (F().bonusTeste(x.id, { tipo: 'pericia', chave: e.teste }) || {}).bonus : null);
    const bonus = typeof b === 'number' ? b : 0, t = window.GA_Dados.avaliar('1d20' + (bonus < 0 ? '-' : '+') + Math.abs(bonus)), nat = ((t.dados || [])[0] || { rolls: [0] }).rolls[0];
    //  20 natural sempre passa e 1 natural sempre falha (Tormenta20 p. 221)
    const passou = nat === 20 || (nat !== 1 && t.total >= e.cd), ac = acaoDe(passou ? rep.passa : rep.falha, porQue), P = window.GA_AtaquesAlvo && window.GA_AtaquesAlvo._puro;
    if (x.t === 'c' && ac.dano && P) ac.dano = P.danoUm(ac.dano, tipoDaFila(ac.tipoDano), P.lerDefesas(x.c.ficha && x.c.ficha.defesas, x.c.rdDist, x.c.ficha && x.c.ficha.tipo), {}).v;
    const cab = x.nome + ': ' + CURTO[e.teste] + ' ' + t.total + (passou ? ' passou' : ' falhou');
    if (!ac.dano && !ac.condicao && !ac.gastaPm) return cab;
    const m = entregar(x, ac);
    return cab + (m ? ' · ' + m.replace(x.nome + ': ', '') : '');
  }
  //  📜 uma linha no log da mesa; com criaturas na fila, ela leva os alvos (12
  //  por linha, todas com o MESMO dano: é um efeito só)
  function contarNoLog(cr, nome, e, r, rep, pegos, naFila) {
    const R = window.GA_Rolagens;
    if (!R || !R.publicar) return;
    const atq = naFila.length ? atqDaFila(nome, cr, e, r, rep) : null, voltas = Math.max(1, Math.ceil(naFila.length / 12));
    const oque = r.txt.join(', ') || esc(pegos.length ? 'em ' + pegos.map(x => x.nome).join(', ') : 'usada');
    for (let v = 0; v < voltas; v++) {
      const parte = naFila.slice(v * 12, v * 12 + 12), alvo = {};
      parte.forEach((x, j) => {
        const s = j ? String(j + 1) : '';
        alvo['l' + s] = (x.linha || 'c_' + x.id).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 60); alvo['c' + s] = x.id; alvo['n' + s] = x.nome;
      });
      R.publicar(Object.assign({ criatura: '🐉 ' + cr.nome + ' · ' + nome, pericia: v ? 'os outros alvos' : e.teste ? TESTE[e.teste] + ' CD ' + e.cd : '', formula: v ? '' : oque, tipo: 'chat' },
        parte.length ? { alvo: alvo, atq: atq } : {}));
    }
  }
  Object.assign(window.GA_MiraCriatura, { abrir: abrir, aberta: () => !!(aberta && aberta.overlay && aberta.overlay.isConnected) });
})();
