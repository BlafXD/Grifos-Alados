// ═══════════════════════════════════════════════════════════════════
//  ATAQUES-ALVO.JS — 🗡 o ataque do jogador direto no alvo (08/12/2026)
//  A ficha escolhe o ALVO (uma criatura da iniciativa) no cartão de
//  Ataques; o 🎯 e o dano vão ao log da mesa com o alvo junto (campos
//  `alvo` e `atq` da rolagem, js/rolagens.js). Aqui moram:
//   • a escolha de cada ficha — à mão, no cartão, ou pelo token que o
//     jogador selecionou no 🦉 Owlbear (`mesas/<sala>/alvos/<ficha>`, que
//     a ponte do mestre grava);
//   • a aba 🗡 Ataques da doca do mestre: cada golpe com o 🎯 contra a
//     Defesa da criatura (que só ele vê), o dano depois da RD, da
//     imunidade e da vulnerabilidade dela, e um clique para aplicar.
//  O número sugerido é só sugestão: a caixa deixa o mestre corrigir antes.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  // ── AS CONTAS (sem tela; tests/ataques-alvo.test.cjs) ─────────────
  const TIPOS = ['acido', 'corte', 'eletricidade', 'essencia', 'fogo', 'frio', 'impacto', 'luz', 'perfuracao', 'psiquico', 'trevas'];
  const NOMES = { acido: 'ácido', corte: 'corte', eletricidade: 'eletricidade', essencia: 'essência', fogo: 'fogo', frio: 'frio',
    impacto: 'impacto', luz: 'luz', perfuracao: 'perfuração', psiquico: 'psíquico', trevas: 'trevas' };
  const nomeTipo = k => NOMES[k] || k;
  const sem = s => String(s == null ? '' : s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  //  Os tipos de dano citados num texto, na ordem em que aparecem.
  function tiposDe(txt) {
    const t = ' ' + sem(txt).replace(/[^a-z]+/g, ' ') + ' ';
    return TIPOS.map(k => ({ k: k, i: t.indexOf(' ' + k + ' ') })).filter(x => x.i >= 0)
      .sort((a, b) => a.i - b.i).map(x => x.k);
  }
  //  A linha de defesas da criatura ("Condições especiais" do card): cada
  //  palavra-chave abre um trecho que vai até a próxima. A RD com barra não
  //  vale contra o que vem depois dela (RD 10/mágico: o dano mágico passa);
  //  "redução de fogo 10" só vale contra fogo (Tormenta20, habilidades das
  //  criaturas). O morto-vivo é imune a trevas pelo TIPO, que o statblock
  //  não repete.
  const CHAVES = /(imunidades? a|imune a|reducao de|\brd\b|vulnerabilidades? a|vulneravel a|resistencias? a|cura acelerada|fortificacao|percepcao as cegas|visao|faro|deslocamento|incorporeo)/g;
  function lerDefesas(texto, rdDist, tipoCriatura) {
    const t = sem(texto).replace(/\s+/g, ' ');
    const d = { rd: [], imune: [], vuln: [], criticos: false, mortoVivo: /morto-vivo|morto vivo/.test(sem(tipoCriatura)) };
    const por = (lista, ks) => ks.forEach(k => { if (lista.indexOf(k) < 0) lista.push(k); });
    const marcas = [];
    let m;
    CHAVES.lastIndex = 0;
    while ((m = CHAVES.exec(t))) marcas.push({ k: m[1], i: m.index });
    marcas.forEach((mk, j) => {
      const seg = t.slice(mk.i, j + 1 < marcas.length ? marcas[j + 1].i : t.length).split(/[;.()]/)[0];
      if (/^imun/.test(mk.k)) {
        por(d.imune, tiposDe(seg.slice(mk.k.length)));
        if (/acertos? criticos?/.test(seg)) d.criticos = true;
      } else if (/^vulnera/.test(mk.k)) por(d.vuln, tiposDe(seg.slice(mk.k.length)));
      else if (mk.k === 'reducao de' || mk.k === 'rd') {
        const r = seg.match(/^(?:reducao de|rd)\s*([a-z ,]*?)\s*(\d+)\s*(?:\/\s*([a-z]+(?:\s*(?:,|\be\b)\s*[a-z]+)*))?/);
        const v = r ? parseInt(r[2], 10) : 0;
        if (!v) return;
        const geral = !r[1].trim() || /\bdano\b/.test(r[1]), so = geral ? null : tiposDe(r[1]);
        if (so && !so.length) return;
        const exc = (r[3] || '').trim();
        d.rd.push({ v: v, so: so, exceto: tiposDe(exc).concat(/magic/.test(exc) ? ['magico'] : []),
          txt: (so ? 'redução de ' + so.map(nomeTipo).join(', ') : 'RD') + ' ' + v + (exc ? '/' + exc : '') });
      }
    });
    if (d.mortoVivo) por(d.imune, ['trevas']);
    (rdDist || []).forEach(x => {
      const v = Math.round(Number(x && x.v) || 0);
      if (v <= 0) return;
      const so = x.t ? tiposDe(x.t) : [];
      d.rd.push({ v: v, so: so.length ? so : null, exceto: [],
        txt: (so.length ? 'redução de ' + so.map(nomeTipo).join(', ') : 'RD') + ' ' + v + (x.de ? ' (' + String(x.de).slice(0, 40) + ')' : '') });
    });
    return d;
  }
  //  O dano que a criatura sofre de fato. O tipo do ataque é o PRIMEIRO que o
  //  campo "Tipo" da arma cita; a vulnerabilidade (+50%, para baixo) vem antes
  //  da RD; as RDs que valem se somam (cada uma é uma habilidade da criatura).
  function danoFinal(valor, tipoTxt, defs, op) {
    op = op || {};
    const v0 = Math.max(0, Math.round(Number(valor) || 0)), tipos = tiposDe(tipoTxt), tp = tipos[0] || '', passos = [];
    if (tipos.length > 1) passos.push('contei como ' + nomeTipo(tp) + ' (a arma cita ' + tipos.map(nomeTipo).join(' e ') + ')');
    if (!defs) return { v: v0, passos: passos, tipo: tp };
    if (tp && defs.imune.indexOf(tp) >= 0) {
      passos.push('imune a ' + nomeTipo(tp) + (tp === 'trevas' && defs.mortoVivo ? ' (morto-vivo: dano de trevas até cura)' : ''));
      return { v: 0, passos: passos, tipo: tp, imune: true };
    }
    let v = v0;
    if (tp && defs.vuln.indexOf(tp) >= 0) { v = Math.floor(v * 1.5); passos.push('vulnerável a ' + nomeTipo(tp) + ': +50% = ' + v); }
    let rd = 0;
    const fontes = [];
    defs.rd.forEach(r => {
      if (r.so && r.so.indexOf(tp) < 0) return;
      if (r.exceto.length && ((tp && r.exceto.indexOf(tp) >= 0) || (op.magico && r.exceto.indexOf('magico') >= 0))) return;
      rd += r.v; fontes.push(r.txt);
    });
    if (rd) { v = Math.max(0, v - rd); passos.push('− ' + fontes.join(' − ') + ' = ' + v); }
    return { v: v, passos: passos, tipo: tp, rd: rd };
  }
  //  O 🎯 contra a Defesa: igual ou maior acerta; 20 natural sempre acerta, 1
  //  natural sempre erra (testes, p. 223); acertou com o d20 na margem de
  //  ameaça, é crítico.
  function veredito(total, nat, margem, defesa) {
    if (typeof total !== 'number') return null;
    const temDef = typeof defesa === 'number' && isFinite(defesa);
    if (nat === 1) return { k: 'erro', txt: '1 natural: erra sempre' };
    if (!temDef && nat !== 20) return { k: 'sem', txt: total + ' — a criatura não tem Defesa no card' };
    const acerta = nat === 20 || total >= defesa;
    if (!acerta) return { k: 'erro', txt: total + ' contra Defesa ' + defesa };
    const crit = typeof nat === 'number' && nat >= (margem || 20);
    const base = temDef ? (total >= defesa ? total + ' contra Defesa ' + defesa : '20 natural acerta sempre (' + total + ' contra Defesa ' + defesa + ')') : '20 natural';
    return { k: crit ? 'crit' : 'acerto', txt: base + (crit ? ' · d20 = ' + nat + (margem && margem < 20 ? ' (margem ' + margem + ')' : '') : '') };
  }
  //  Junta o 🎯 com o dano que veio depois: mesma pessoa, mesma ficha, mesmo
  //  ataque, mesmo alvo, em até 5 min. Dano sem 🎯 antes vira golpe sozinho
  //  (a magia que não pede ataque, o dano rolado de novo).
  const JANELA = 5 * 60 * 1000;
  function golpes(lista) {
    const out = [], abertos = {};
    (lista || []).filter(r => r && r.id && r.alvo && r.alvo.l && r.atq && r.atq.k)
      .map(r => Object.assign({ _q: Number(r.roladaEm || r.quando) || 0 }, r))
      .sort((a, b) => a._q - b._q)
      .forEach(r => {
        const a = r.atq, chave = [r.uid || '', a.f || '', a.i == null ? '' : a.i, r.alvo.l].join('|');
        if (a.k === 'atq') {
          const g = { id: r.id, chave: chave, alvo: r.alvo, atq: r, dano: null, em: r._q, autor: r.autor || '' };
          out.push(g); abertos[chave] = g; return;
        }
        const g = abertos[chave];
        if (g && !g.dano && r._q - g.em <= JANELA) { g.dano = r; return; }
        out.push({ id: r.id, chave: chave, alvo: r.alvo, atq: null, dano: r, em: r._q, autor: r.autor || '' });
      });
    return out;
  }
  const PURO = { tiposDe: tiposDe, lerDefesas: lerDefesas, danoFinal: danoFinal, veredito: veredito, golpes: golpes };
  window.GA_AtaquesAlvo = { _puro: PURO, opcoes: () => [], alvoDe: () => null, escolher: () => {} };
  if (typeof document === 'undefined') return;

  // ── A ESCOLHA DE CADA FICHA ───────────────────────────────────────
  const esc = window.GA_esc;
  const CH_ALVO = 'grifosAlados.alvos', CH_FEITO = 'grifosAlados.ataquesFeitos', CH_AVISAR = 'grifosAlados.ataquesAvisar';
  const guardar = (k, v) => { try { if (window.GA_guardar) window.GA_guardar(k, v); else localStorage.setItem(k, v); } catch (e) {} };
  let mem = {};
  try { mem = JSON.parse(localStorage.getItem(CH_ALVO)) || {}; } catch (e) {}
  const escolhas = (mem && typeof mem.e === 'object' && mem.e) || {}, vistosOw = (mem && typeof mem.v === 'object' && mem.v) || {};
  function guardarEscolhas() {
    const velho = Date.now() - 12 * 3600 * 1000;
    Object.keys(escolhas).forEach(k => { if (!escolhas[k] || (escolhas[k].em || 0) < velho) delete escolhas[k]; });
    guardar(CH_ALVO, JSON.stringify({ e: escolhas, v: vistosOw }));
  }
  //  As criaturas que dá para atacar: as linhas da iniciativa que não são
  //  personagem e não estão 💀 fora de combate.
  function opcoes() {
    const I = window.GA_Iniciativa;
    return I && I.combatentes ? I.combatentes().filter(l => l.tipo !== 'jogador' && !l.morto) : [];
  }
  function alvoDe(fichaId) {
    const e = fichaId && escolhas[fichaId];
    if (!e) return null;
    const l = opcoes().find(x => x.id === e.l);
    return l ? { l: l.id, c: l.criaturaId || '', n: l.nome, ow: !!e.ow } : null;
  }
  function avisarFicha() { try { document.dispatchEvent(new CustomEvent('ga-alvo')); } catch (e) {} }
  function escolher(fichaId, linhaId) {
    if (!fichaId) return;
    if (linhaId) escolhas[fichaId] = { l: String(linhaId), em: Date.now(), ow: false };
    else delete escolhas[fichaId];
    guardarEscolhas(); avisarFicha();
  }
  //  🦉 o jogador selecionou o token de uma criatura no Owlbear: a ponte do
  //  mestre grava a linha dela aqui. Só o que é NOVO troca a escolha — a
  //  escolha feita à mão depois continua valendo até o próximo clique no mapa.
  function chegouDoMapa(v) {
    let mudou = false;
    Object.keys(v || {}).forEach(fid => {
      const a = v[fid];
      if (!a || typeof a.l !== 'string') return;
      const k = a.l + '@' + (a.em || 0);
      if (vistosOw[fid] === k) return;
      vistosOw[fid] = k;
      escolhas[fid] = { l: a.l, em: Date.now(), ow: true };
      mudou = true;
    });
    if (mudou) { guardarEscolhas(); avisarFicha(); }
  }
  Object.assign(window.GA_AtaquesAlvo, { opcoes: opcoes, alvoDe: alvoDe, escolher: escolher });

  // ── A MESA ────────────────────────────────────────────────────────
  let mesa = {}, salaOuvida = '', refAlvos = null, cbAlvos = null;
  const db = () => (window.GA_Mesa && window.GA_Mesa.db && window.GA_Mesa.db()) || null;
  const sala = () => mesa.mesaId || '';
  const naMesa = () => !!(mesa.souMembro && sala() && db());
  const mando = () => naMesa() && !!mesa.transmite;
  function ouvirAlvos() {
    const s = naMesa() ? sala() : '';
    if (s === salaOuvida) return;
    if (refAlvos && cbAlvos) { try { refAlvos.off('value', cbAlvos); } catch (e) {} }
    refAlvos = null; cbAlvos = null; salaOuvida = s;
    if (!s) return;
    refAlvos = db().ref('mesas/' + s + '/alvos');
    cbAlvos = refAlvos.on('value', snap => chegouDoMapa(snap.val()), () => {});
  }

  // ── 🗡 A FILA DO MESTRE ───────────────────────────────────────────
  let feitos = {};
  try { feitos = JSON.parse(localStorage.getItem(CH_FEITO)) || {}; } catch (e) {}
  let avisarMesa = false;
  try { avisarMesa = localStorage.getItem(CH_AVISAR) === '1'; } catch (e) {}
  const editados = {}, magicos = {};
  let botao = null, modal = null, adiado = false;
  const PRAZO = 3 * 3600 * 1000;      // golpe mais velho que isso não é mais da luta de agora
  const feitosDaSala = () => feitos[sala()] || (feitos[sala()] = {});
  function guardarFeitos() {
    const velho = Date.now() - 24 * 3600 * 1000;
    Object.keys(feitos).forEach(s => {
      Object.keys(feitos[s] || {}).forEach(id => { if ((feitos[s][id].em || 0) < velho) delete feitos[s][id]; });
      if (!Object.keys(feitos[s] || {}).length) delete feitos[s];
    });
    guardar(CH_FEITO, JSON.stringify(feitos));
  }
  function todos() {
    const R = window.GA_Rolagens;
    if (!R || !R.lista || !naMesa()) return [];
    const agora = Date.now();
    return golpes(R.lista()).filter(g => agora - g.em < PRAZO || feitosDaSala()[g.id]);
  }
  const pendentes = () => todos().filter(g => !feitosDaSala()[g.id]);
  const criaturas = () => { const C = window.GA_Combates; try { return C && C.emCombate ? C.emCombate() : []; } catch (e) { return []; } };
  function info(g, crs) {
    const cr = g.alvo.c ? (crs || criaturas()).find(x => x.id === g.alvo.c) || null : null;
    const a = g.atq && g.atq.atq, d = g.dano && g.dano.atq;
    const def = cr ? (typeof cr.defesaAlvo === 'number' ? cr.defesaAlvo : (cr.ficha && typeof cr.ficha.defesa === 'number' ? cr.ficha.defesa : null)) : null;
    const ver = a ? veredito(a.t, a.nat, a.m, def) : null;
    const defs = cr ? lerDefesas(cr.ficha && cr.ficha.defesas, cr.rdDist, cr.ficha && cr.ficha.tipo) : null;
    const fim = d ? danoFinal(d.t, d.td || (a && a.td) || '', defs, { magico: !!magicos[g.id] }) : null;
    return { cr: cr, def: def, ver: ver, defs: defs, fim: fim, a: a, d: d };
  }
  const hora = q => { try { return new Date(q).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  function htmlGolpe(g, crs) {
    const x = info(g, crs), a = x.a, d = x.d, base = a || d, fn = base.fn || g.autor || 'alguém';
    const linhas = [];
    if (!g.alvo.c) linhas.push('<p class="aa-aviso">⚠ Esta linha da iniciativa não tem ficha de criatura: confira e aplique à mão no card.</p>');
    else if (!x.cr) linhas.push('<p class="aa-aviso">⚠ ' + esc(g.alvo.n) + ' não está na luta do Painel de combate deste aparelho — aplique à mão.</p>');
    if (a) {
      const v = x.ver, rot = !v ? '' : v.k === 'erro' ? '<b class="aa-erro">✖ errou</b>' : v.k === 'crit' ? '<b class="aa-crit">💥 crítico</b>' : v.k === 'acerto' ? '<b class="aa-ok">✔ acertou</b>' : '<b>?</b>';
      linhas.push('<p class="aa-linha">🎯 ' + rot + ' <span class="aa-det">' + esc(v ? v.txt : String(a.t)) + '</span></p>');
    }
    if (d) {
      const avisos = [];
      if (x.ver && x.ver.k === 'crit' && d.k === 'dano') avisos.push('o ataque foi crítico, mas o dano rolado foi o normal');
      if (d.k === 'crit' && x.ver && (x.ver.k === 'acerto' || x.ver.k === 'erro')) avisos.push('dano de crítico, mas o d20 não ficou na margem');
      if (d.k === 'crit' && x.defs && x.defs.criticos) avisos.push('imune a acertos críticos: valeria o dano normal');
      if (d.ex) avisos.push('inclui dano extra (' + d.ex + '): se for de outro tipo, acerte o número');
      linhas.push('<p class="aa-linha">🎲 ' + (d.k === 'crit' ? '💥 ' : '') + '<b>' + esc(String(d.t)) + '</b>' + (d.td ? ' de ' + esc(d.td) : '') +
        (x.fim && x.fim.passos.length ? ' <span class="aa-det">' + esc(x.fim.passos.join(' · ')) + '</span>' : '') + '</p>' +
        avisos.map(t => '<p class="aa-aviso">⚠ ' + esc(t) + '</p>').join(''));
    } else linhas.push('<p class="aa-espera">esperando o 🎲 dano…</p>');
    const temMagico = x.defs && x.defs.rd.some(r => r.exceto.indexOf('magico') >= 0);
    const val = editados[g.id] != null && editados[g.id] !== '' ? editados[g.id] : (x.fim ? x.fim.v : '');
    const erro = x.ver && x.ver.k === 'erro';
    const acoes = [];
    if (d && x.cr) {
      acoes.push(`<label class="aa-num-rot">−<input type="number" min="0" max="9999" class="aa-num" data-aa-num="${esc(g.id)}" value="${esc(String(val))}" aria-label="PV que ${esc(g.alvo.n)} perde"> PV</label>`);
      acoes.push(`<button type="button" class="${erro ? 'ga-btn-sec' : 'ga-btn-principal'} aa-aplicar" data-aa="aplicar" data-id="${esc(g.id)}">${erro ? 'Aplicar mesmo assim' : 'Aplicar'}</button>`);
      if (temMagico) acoes.push(`<label class="aa-mag" title="A RD com /mágico não vale contra arma ou habilidade mágica"><input type="checkbox" data-aa-magico="${esc(g.id)}"${magicos[g.id] ? ' checked' : ''}> ✨ arma mágica</label>`);
    }
    acoes.push(`<button type="button" class="ga-btn-sec" data-aa="${erro ? 'errou' : 'fora'}" data-id="${esc(g.id)}">${erro ? '✖ Errou' : 'Dispensar'}</button>`);
    const cls = x.ver ? ' aa-golpe--' + x.ver.k : '';
    return `<li class="aa-golpe${cls}">
        <p class="aa-cab"><strong>${esc(fn)}</strong> → <strong>${esc(g.alvo.n)}</strong> · ${esc(base.a || 'ataque')} <small>${esc(hora(g.em))}</small></p>
        ${linhas.join('')}
        <div class="aa-acoes">${acoes.join('')}</div>
      </li>`;
  }
  function pintarModal() {
    if (!modal || !modal.isConnected) { modal = null; return; }
    const c = modal.querySelector('[data-aa-corpo]');
    const foco = document.activeElement;
    if (c && foco && c.contains(foco) && foco.matches('input[type=number]')) { adiado = true; return; }
    adiado = false;
    const crs = criaturas(), lista = todos(), f = feitosDaSala();
    const pend = lista.filter(g => !f[g.id]).reverse(), prontos = lista.filter(g => f[g.id]).reverse().slice(0, 6);
    c.innerHTML = `<label class="aa-avisar"><input type="checkbox" data-aa-avisar${avisarMesa ? ' checked' : ''}> 📣 contar à mesa se acertou ou errou <small>(só a palavra, sem números)</small></label>
      ${pend.length ? '<ul class="aa-lista">' + pend.map(g => htmlGolpe(g, crs)).join('') + '</ul>'
        : '<p class="aa-vazio">Nenhum ataque esperando. Quando um jogador escolhe o <strong>🗡 Alvo</strong> no cartão de Ataques da ficha (ou seleciona o token da criatura no 🦉 Owlbear), o 🎯 e o dano chegam aqui.</p>'}
      ${prontos.length ? '<p class="aa-feitos-tit">Resolvidos</p><ul class="aa-feitos">' + prontos.map(g => {
        const r = f[g.id], b = g.atq || g.dano;
        return `<li><span>${esc((b.atq.fn || g.autor || '') + ' → ' + g.alvo.n)}: ${esc(r.t || '')}</span>${r.s !== 'ap' ? ` <button type="button" class="ga-btn-sec aa-volta" data-aa="voltar" data-id="${esc(g.id)}" title="Voltar para a fila">↺</button>` : ''}</li>`;
      }).join('') + '</ul>' : ''}`;
  }
  function marcar(id, s, t) {
    feitosDaSala()[id] = { s: s, t: String(t || '').slice(0, 120), em: Date.now() };
    delete editados[id]; delete magicos[id];
    guardarFeitos(); pintar();
  }
  function contar(g, palavra) {
    const R = window.GA_Rolagens, b = g.atq || g.dano;
    if (!avisarMesa || !R || !R.publicar) return;
    R.publicar({ criatura: '🗡 ' + (b.atq.fn || g.autor || 'alguém') + ' ' + palavra + ' ' + g.alvo.n, pericia: b.atq.a || '', formula: '', tipo: 'chat' });
  }
  function aplicar(id) {
    const g = todos().find(x => x.id === id), C = window.GA_Combates;
    if (!g || !g.dano || !C || !C.aplicar) return;
    const x = info(g);
    if (!x.cr) return;
    const bruto = editados[id] != null && editados[id] !== '' ? editados[id] : x.fim.v;
    const v = Math.max(0, Math.min(9999, Math.round(Number(bruto) || 0))), d = x.d, fn = d.fn || g.autor || 'jogador';
    const txt = v ? C.aplicar(g.alvo.c, { dano: v, tipoDano: d.td || '', porQue: (d.a || 'ataque') + ' de ' + fn, via: 'pelo ataque de ' + fn }) : '';
    marcar(id, 'ap', v ? (txt || '−' + v + ' PV') : 'nenhum dano (' + (x.fim.imune ? 'imune' : 'a RD segurou') + ')');
    contar(g, 'acertou');
  }
  function clicar(e) {
    const b = e.target.closest && e.target.closest('[data-aa]');
    if (!b) return;
    const id = b.dataset.id, k = b.dataset.aa;
    if (k === 'aplicar') return aplicar(id);
    const g = todos().find(x => x.id === id);
    if (!g) return;
    if (k === 'errou') { marcar(id, 'erro', 'errou'); return contar(g, 'errou'); }
    if (k === 'fora') return marcar(id, 'fora', 'dispensado');
    if (k === 'voltar') { delete feitosDaSala()[id]; guardarFeitos(); pintar(); }
  }
  function abrir() {
    modal = window.GA_abrirModal('<div class="ga-modal-cab"><span>🗡 Ataques no alvo</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div><div class="aa-corpo" data-aa-corpo></div>');
    modal.querySelector('.ga-modal').classList.add('aa-modal');
    modal.addEventListener('click', clicar);
    modal.addEventListener('input', e => { const id = e.target.dataset && e.target.dataset.aaNum; if (id) editados[id] = e.target.value; });
    modal.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset && t.dataset.aaMagico) { magicos[t.dataset.aaMagico] = t.checked; delete editados[t.dataset.aaMagico]; pintarModal(); }
      if (t.matches('[data-aa-avisar]')) { avisarMesa = t.checked; guardar(CH_AVISAR, avisarMesa ? '1' : '0'); }
    });
    modal.addEventListener('focusout', () => { if (adiado) setTimeout(pintarModal, 0); });
    modal.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.aaNum) { e.preventDefault(); aplicar(e.target.dataset.aaNum); } });
    pintarModal();
  }
  //  O lançador na coluna da mesa (a doca o veste de aba): só para quem manda
  //  e tem o Painel de combate na página — é lá que a criatura perde o PV.
  function pintar() {
    const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : null;
    if (col) {
      const pode = mando() && !!window.GA_Combates;
      const n = pode ? pendentes().length : 0;
      if (!pode || !(n || opcoes().length)) { if (botao) botao.remove(); }
      else {
        if (!botao) { botao = document.createElement('button'); botao.type = 'button'; botao.id = 'gaAtaquesAlvo'; botao.className = 'ga-lanc'; botao.addEventListener('click', abrir); }
        const h = '<span class="ga-lanc-ico" aria-hidden="true">🗡</span><span class="ga-lanc-tit">Ataques</span>' + (n ? '<span class="ga-lanc-selo">' + n + '</span>' : '');
        if (botao._h !== h) { botao._h = h; botao.innerHTML = h; }
        if (!botao.parentNode) col.appendChild(botao);
      }
    }
    pintarModal();
  }
  let t = 0;
  const depois = () => { if (!t) t = setTimeout(() => { t = 0; pintar(); }, 60); };
  function init() {
    if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(m => { mesa = m || {}; ouvirAlvos(); depois(); });
    if (window.GA_Rolagens && window.GA_Rolagens.aoMudar) window.GA_Rolagens.aoMudar(depois);
    if (window.GA_Iniciativa && window.GA_Iniciativa.aoMudar) window.GA_Iniciativa.aoMudar(() => { depois(); avisarFicha(); });
    if (window.GA_Combates && window.GA_Combates.aoMudar) window.GA_Combates.aoMudar(depois);
    //  outra aba deste navegador resolveu um golpe (ou escolheu um alvo)
    window.addEventListener('storage', e => {
      if (e.key === CH_FEITO) { try { feitos = JSON.parse(e.newValue) || {}; } catch (er) {} depois(); }
      //  a escolha da outra aba vale aqui também — senão a próxima gravação
      //  desta aba punha a escolha velha por cima (last write wins)
      if (e.key === CH_ALVO) {
        let m = {};
        try { m = JSON.parse(e.newValue) || {}; } catch (er) {}
        [[escolhas, m.e], [vistosOw, m.v]].forEach(([dest, novo]) => {
          Object.keys(dest).forEach(k => { delete dest[k]; });
          if (novo && typeof novo === 'object') Object.assign(dest, novo);
        });
        avisarFicha();
      }
    });
    avisarFicha(); pintar();
  }
  Object.assign(window.GA_AtaquesAlvo, { abrir: abrir, pendentes: () => pendentes().length });
  if (document.readyState === 'complete') init(); else document.addEventListener('DOMContentLoaded', init);
})();
