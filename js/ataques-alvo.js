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
        if (/\bveneno/.test(seg)) d.imuneVeneno = true;      // (ideia 24) o veneno do dano extra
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
    //  🔨 (ideia 38) o golpe que ignora parte da RD (o Penetrante do Golpe Pessoal)
    const ig = Math.min(rd, Math.max(0, Number(op.ign) || 0));
    if (rd) { rd -= ig; v = Math.max(0, v - rd); passos.push('− ' + fontes.join(' − ') + (ig ? ' (o golpe ignora ' + ig + ')' : '') + ' = ' + v); }
    return { v: v, passos: passos, tipo: tp, rd: rd };
  }
  //  🗡 (08/12/2026, ideia 24) O dano em PARTES, cada uma com o seu tipo (a
  //  arma e cada dano extra). Por parte: a imunidade zera e a vulnerabilidade
  //  dá +50% (para baixo). A "redução de <tipo>" só come do dano daquele tipo e
  //  a RD comum vale contra o golpe, menos os tipos depois da barra (p. 229).
  //  Perda de PV (e veneno) não é dano: RD nenhuma reduz; a imunidade a veneno
  //  anula o veneno.
  const ESPECIAIS = { perda: 'perda de PV', veneno: 'veneno' };
  function danoPartes(partes, defs, op) {
    op = op || {};
    const ps = (partes || []).map(p => {
      const td = String((p && p.td) || ''), esp = !!ESPECIAIS[td], tipos = esp ? [] : tiposDe(td);
      return { v: Math.round(Number(p && p.t) || 0), tipo: esp ? td : (tipos[0] || ''), dois: tipos.length > 1 ? tipos : null };
    });
    const nomeP = x => ESPECIAIS[x.tipo] || (x.tipo ? nomeTipo(x.tipo) : 'sem tipo');
    const passos = [ps.map(x => x.v + ' ' + nomeP(x)).join(' + ')];
    //  (09/12/2026) a parte que saiu NEGATIVA (1d4−3 = −2) desconta das outras,
    //  na ordem: a soma bate com o total do 🎲 em vez de o extra valer inteiro
    let divida = ps.reduce((s, x) => s + (x.v < 0 ? -x.v : 0), 0);
    if (divida) {
      ps.forEach(x => { if (x.v < 0) x.v = 0; });
      ps.forEach(x => { const t = Math.min(x.v, divida); x.v -= t; divida -= t; });
      passos.push('a parte negativa desconta das outras: ' + ps.map(x => x.v + ' ' + nomeP(x)).join(' + '));
    }
    ps.forEach(x => { if (x.dois) passos.push('contei como ' + nomeTipo(x.tipo) + ' (a arma cita ' + x.dois.map(nomeTipo).join(' e ') + ')'); });
    const soma = () => ps.reduce((s, x) => s + x.v, 0);
    if (!defs) return { v: soma(), passos: passos, partes: ps, rd: 0 };
    ps.forEach(x => {
      if (!x.v) return;
      if ((x.tipo && !ESPECIAIS[x.tipo] && defs.imune.indexOf(x.tipo) >= 0) || (x.tipo === 'veneno' && defs.imuneVeneno)) {
        passos.push('imune a ' + nomeP(x) + ' (−' + x.v + ')'); x.v = 0; x.imune = true;
      }
    });
    ps.forEach(x => {
      if (x.v && x.tipo && !ESPECIAIS[x.tipo] && defs.vuln.indexOf(x.tipo) >= 0) {
        const n = Math.floor(x.v * 1.5);
        passos.push('vulnerável a ' + nomeTipo(x.tipo) + ': ' + x.v + ' → ' + n); x.v = n;
      }
    });
    let rd = 0, resta = Math.max(0, Number(op.ign) || 0);
    //  as de tipo primeiro (só valem contra ele), depois as comuns
    defs.rd.filter(r => r.so).concat(defs.rd.filter(r => !r.so)).forEach(r => {
      if (op.magico && r.exceto.indexOf('magico') >= 0) return;
      const pool = ps.filter(x => x.v > 0 && !ESPECIAIS[x.tipo] && (!r.so || r.so.indexOf(x.tipo) >= 0) && r.exceto.indexOf(x.tipo) < 0);
      if (!pool.length) return;
      //  🔨 (ideia 38) o golpe que ignora parte da RD: come das RDs que valem, na ordem
      const ig = Math.min(resta, r.v);
      resta -= ig;
      let falta = r.v - ig, tirou = 0;
      pool.forEach(x => { const t = Math.min(x.v, falta); x.v -= t; falta -= t; tirou += t; });
      if (tirou || ig) { rd += tirou; passos.push('− ' + r.txt + (ig ? ' (o golpe ignora ' + ig + ')' : '') + (tirou < r.v - ig ? ' (só ' + tirou + ')' : '')); }
    });
    const v = soma();
    if (rd || ps.some(x => x.imune)) passos.push('= ' + v);
    return { v: v, passos: passos, partes: ps, rd: rd, imune: ps.length > 0 && ps.every(x => x.imune) };
  }
  //  (09/12/2026) Um dano de um tipo só. Veneno e perda de PV não são dano comum
  //  (nenhuma RD reduz; a imunidade a veneno zera): vão pela conta das partes,
  //  com uma parte só. O resto, a conta de sempre.
  function danoUm(valor, tipoTxt, defs, op) {
    const t = sem(tipoTxt).trim(), esp = t === 'veneno' ? 'veneno' : /^perda( de pv)?$/.test(t) ? 'perda' : '';
    if (!esp) return danoFinal(valor, tipoTxt, defs, op);
    const r = danoPartes([{ t: valor, td: esp }], defs, op);
    r.passos.shift();                    // "12 veneno": a linha do 🎲 já diz
    if (!r.passos.length && defs) r.passos.push(ESPECIAIS[esp] + ': nenhuma RD reduz');
    return r;
  }
  //  o nome dos tipos de um dano em partes, para o histórico ("corte + fogo")
  function tiposDasPartes(p) {
    const ns = [];
    (p || []).forEach(x => { const td = String((x && x.td) || ''), n = ESPECIAIS[td] || (tiposDe(td)[0] ? nomeTipo(tiposDe(td)[0]) : td); if (n && ns.indexOf(n) < 0) ns.push(n); });
    return ns.join(' + ');
  }
  //  O 🎯 contra a Defesa: igual ou maior acerta; 20 natural sempre acerta, 1
  //  natural sempre erra (testes, p. 223); acertou com o d20 na margem de
  //  ameaça, é crítico.
  //  `nota` (ideia 21): de onde veio parte da Defesa (a cobertura leve do mapa)
  function veredito(total, nat, margem, defesa, nota) {
    if (typeof total !== 'number') return null;
    const temDef = typeof defesa === 'number' && isFinite(defesa);
    if (nat === 1) return { k: 'erro', txt: '1 natural: erra sempre' };
    if (!temDef && nat !== 20) return { k: 'sem', txt: total + ' — a criatura não tem Defesa no card' };
    const def = defesa + (nota ? ' (' + nota + ')' : '');
    const acerta = nat === 20 || total >= defesa;
    if (!acerta) return { k: 'erro', txt: total + ' contra Defesa ' + def };
    const crit = typeof nat === 'number' && nat >= (margem || 20);
    const base = temDef ? (total >= defesa ? total + ' contra Defesa ' + def : '20 natural acerta sempre (' + total + ' contra Defesa ' + def + ')') : '20 natural';
    return { k: crit ? 'crit' : 'acerto', txt: base + (crit ? ' · d20 = ' + nat + (margem && margem < 20 ? ' (margem ' + margem + ')' : '') : '') };
  }
  //  Junta o 🎯 com o dano que veio depois: mesma pessoa, mesma ficha, mesmo
  //  ataque, mesmo alvo, em até 5 min. Dano sem 🎯 antes vira golpe sozinho
  //  (a magia que não pede ataque, o dano rolado de novo).
  const JANELA = 5 * 60 * 1000;
  //  🎯 (15/12/2026, ideia 53) os alvos de uma linha: o primeiro em l/c/n e os
  //  outros em l2…l12 (a magia de área ou de várias criaturas)
  function alvosDaLinha(alvo) {
    const out = [];
    if (!alvo || !alvo.l) return out;
    out.push(Object.assign({ l: alvo.l, n: alvo.n || '' }, alvo.c ? { c: alvo.c } : {}, alvo.cob ? { cob: alvo.cob } : {}));
    for (let j = 2; j <= 12 && alvo['l' + j]; j++) out.push(Object.assign({ l: alvo['l' + j], n: alvo['n' + j] || '' }, alvo['c' + j] ? { c: alvo['c' + j] } : {}));
    return out;
  }
  function golpes(lista) {
    const out = [], abertos = {};
    (lista || []).filter(r => r && r.id && r.alvo && r.alvo.l && r.atq && r.atq.k)
      .map(r => Object.assign({ _q: Number(r.roladaEm || r.quando) || 0 }, r))
      .sort((a, b) => a._q - b._q)
      .forEach(r => {
        //  🎯 (ideia 53) a magia em várias criaturas: um golpe por alvo, todos com
        //  o MESMO dano rolado (o livro rola uma vez para a área inteira); cada
        //  um tem a sua resistência e o seu "aplicar"
        const vs = alvosDaLinha(r.alvo);
        if (r.atq.k === 'mag' && vs.length > 1) {
          vs.forEach((al, k) => out.push({ id: k ? r.id + '~' + (k + 1) : r.id, chave: r.id, alvo: al, atq: null, dano: r, em: r._q,
            autor: r.autor || '', grupo: r.id, nGrupo: vs.length }));
          return;
        }
        //  🌋 (16/12/2026) o ATAQUE em área (a Erupção Elemental, o Amplo do Golpe
        //  Pessoal): um teste só, comparado com a Defesa de cada criatura; o dano
        //  que vem depois (com os mesmos alvos) vai a cada golpe aberto
        if (vs.length > 1) {
          const a = r.atq;
          vs.forEach((al, k) => {
            const chave = [r.uid || '', a.f || '', a.q || '', a.i == null ? '' : a.i, al.l].join('|'), id = k ? r.id + '~' + (k + 1) : r.id;
            if (a.k === 'atq') {
              const g = { id: id, chave: chave, alvo: al, atq: r, dano: null, em: r._q, autor: r.autor || '', grupo: r.id, nGrupo: vs.length };
              out.push(g); abertos[chave] = g; return;
            }
            const g = abertos[chave];
            if (g && !g.dano && r._q - g.em <= JANELA) { g.dano = r; return; }
            out.push({ id: id, chave: chave, alvo: al, atq: null, dano: r, em: r._q, autor: r.autor || '', grupo: r.id, nGrupo: vs.length });
          });
          return;
        }
        const a = r.atq, chave = [r.uid || '', a.f || '', a.q || '', a.i == null ? '' : a.i, r.alvo.l].join('|');   // q: o melhor amigo (ideia 22)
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
  //  🧱 (09/12/2026, ideia 21) a cobertura que o mapa mediu (p. 239): a leve
  //  soma +5 na Defesa contra o 🎯; a total não muda o número (o aviso diz
  //  que, pelo livro, o alvo nem podia ser atacado)
  function defesaComCobertura(def, cob) {
    if (typeof def !== 'number' || !isFinite(def)) return { def: def, nota: '' };
    return cob === 'l' ? { def: def + 5, nota: def + ' + 5 de cobertura leve' } : { def: def, nota: '' };
  }
  const PURO = { tiposDe: tiposDe, lerDefesas: lerDefesas, danoFinal: danoFinal, danoUm: danoUm, danoPartes: danoPartes, tiposDasPartes: tiposDasPartes, veredito: veredito, golpes: golpes,
    defesaComCobertura: defesaComCobertura, alvosDaLinha: alvosDaLinha };
  window.GA_AtaquesAlvo = { _puro: PURO, opcoes: () => [], alvoDe: () => null, escolher: () => {}, variosDe: () => [], marcarVarios: () => {}, definirVarios: () => {} };
  if (typeof document === 'undefined') return;

  // ── A ESCOLHA DE CADA FICHA ───────────────────────────────────────
  const esc = window.GA_esc;
  const CH_ALVO = 'grifosAlados.alvos', CH_FEITO = 'grifosAlados.ataquesFeitos', CH_AVISAR = 'grifosAlados.ataquesAvisar';
  //  🔔 (15/12/2026, ideia 53) a janela abre sozinha quando chega um golpe novo; '0' = não
  const CH_ABRIR = 'grifosAlados.ataquesAbrir';
  const guardar = (k, v) => { try { if (window.GA_guardar) window.GA_guardar(k, v); else localStorage.setItem(k, v); } catch (e) {} };
  let mem = {};
  try { mem = JSON.parse(localStorage.getItem(CH_ALVO)) || {}; } catch (e) {}
  const escolhas = (mem && typeof mem.e === 'object' && mem.e) || {}, vistosOw = (mem && typeof mem.v === 'object' && mem.v) || {};
  //  🎯 (15/12/2026, ideia 53) VÁRIAS CRIATURAS de uma vez, para a magia de área
  //  ou de "criaturas escolhidas": as linhas da iniciativa de cada ficha. A do
  //  alvo único continua à parte (o 🗡 do ataque e a magia de um alvo seguem nela)
  const varios = (mem && typeof mem.m === 'object' && mem.m) || {};
  function guardarEscolhas() {
    const velho = Date.now() - 12 * 3600 * 1000;
    Object.keys(escolhas).forEach(k => { if (!escolhas[k] || (escolhas[k].em || 0) < velho) delete escolhas[k]; });
    Object.keys(varios).forEach(k => { if (!varios[k] || (varios[k].em || 0) < velho) delete varios[k]; });
    guardar(CH_ALVO, JSON.stringify({ e: escolhas, v: vistosOw, m: varios }));
  }
  //  As criaturas que dá para atacar: as linhas da iniciativa que não são
  //  personagem e não estão 💀 fora de combate.
  function opcoes() {
    const I = window.GA_Iniciativa;
    return I && I.combatentes ? I.combatentes().filter(l => l.tipo !== 'jogador' && !l.morto) : [];
  }
  //  🧱 (09/12/2026, ideia 21) a cobertura que o mapa mediu para cada ficha:
  //  { l: a linha do alvo de lá, cob: 'l' | 't' } — vale para a escolha de
  //  agora se ela é a MESMA criatura (escolhida no mapa ou à mão)
  const cobMapa = {};
  function alvoDe(fichaId) {
    const e = fichaId && escolhas[fichaId];
    if (!e) return null;
    const l = opcoes().find(x => x.id === e.l);
    if (!l) return null;
    const cm = cobMapa[fichaId], cob = cm && cm.l === l.id ? cm.cob : '';
    return Object.assign({ l: l.id, c: l.criaturaId || '', n: l.nome, ow: !!e.ow }, cob ? { cob: cob } : {});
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
    //  🧱 a cobertura muda sem trocar a escolha (alguém andou)
    Object.keys(cobMapa).forEach(fid => { if (!v || !v[fid]) { delete cobMapa[fid]; mudou = true; } });
    Object.keys(v || {}).forEach(fid => {
      const a = v[fid];
      if (!a || typeof a.l !== 'string') return;
      const cob = a.cob === 'l' || a.cob === 't' ? a.cob : '', ant = cobMapa[fid];
      if (!ant || ant.l !== a.l || ant.cob !== cob) { cobMapa[fid] = { l: a.l, cob: cob }; mudou = true; }
      const k = a.l + '@' + (a.em || 0);
      if (vistosOw[fid] === k) return;
      vistosOw[fid] = k;
      escolhas[fid] = { l: a.l, em: Date.now(), ow: true };
      mudou = true;
    });
    if (mudou) { guardarEscolhas(); avisarFicha(); }
  }
  //  as escolhidas que ainda estão na luta (a que caiu ou saiu da ordem some)
  function variosDe(fichaId) {
    const v = fichaId && varios[fichaId];
    if (!v || !Array.isArray(v.ls)) return [];
    const ops = opcoes();
    return v.ls.map(l => ops.find(x => x.id === l)).filter(Boolean).slice(0, 12)
      .map(l => Object.assign({ l: l.id, n: l.nome }, l.criaturaId ? { c: l.criaturaId } : {}));
  }
  //  liga/desliga uma; sem linha, limpa todas
  function marcarVarios(fichaId, linhaId, on) {
    if (!fichaId) return;
    const v = varios[fichaId] && Array.isArray(varios[fichaId].ls) ? varios[fichaId].ls.slice() : [];
    const l = linhaId == null ? '' : String(linhaId), i = v.indexOf(l);
    if (!l) v.length = 0;
    else if (on && i < 0) v.push(l);
    else if (!on && i >= 0) v.splice(i, 1);
    if (v.length) varios[fichaId] = { ls: v.slice(0, 12), em: Date.now() }; else delete varios[fichaId];
    guardarEscolhas(); avisarFicha();
  }
  //  🗡 (16/12/2026, ideias 57 e 58) a listinha do botão confirma a seleção
  //  inteira de uma vez (um aviso só à ficha, não um por criatura)
  function definirVarios(fichaId, lista) {
    if (!fichaId) return;
    const v = (Array.isArray(lista) ? lista : []).map(String).filter((l, i, a) => l && a.indexOf(l) === i).slice(0, 12);
    if (v.length) varios[fichaId] = { ls: v, em: Date.now() }; else delete varios[fichaId];
    guardarEscolhas(); avisarFicha();
  }
  Object.assign(window.GA_AtaquesAlvo, { opcoes: opcoes, alvoDe: alvoDe, escolher: escolher, variosDe: variosDe, marcarVarios: marcarVarios, definirVarios: definirVarios });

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
  let abrirSozinho = true;
  try { abrirSozinho = localStorage.getItem(CH_ABRIR) !== '0'; } catch (e) {}
  const editados = {}, magicos = {};
  //  🌀 (ideia 53) a condição da magia já posta numa criatura do golpe (o dano vem depois)
  const condPosta = {};
  //  🔮 (ideia 23) a resistência da criatura contra a magia, por golpe: { s: passou|falhou, t, nat }
  const salvas = {};
  const RES = { fort: ['fortitude', 'Fortitude'], ref: ['reflexos', 'Reflexos'], von: ['vontade', 'Vontade'] };
  const EFEITO = { metade: 'reduz à metade', anula: 'anula', parcial: 'parcial' };
  //  a resistência que a magia pede, o bônus da criatura (do Painel) e o que já se decidiu
  function resDaMagia(g, d, cr) {
    if (!d || d.k !== 'mag' || !RES[d.rs]) return null;
    const mod = cr && cr.resist && typeof cr.resist[RES[d.rs][0]] === 'number' ? cr.resist[RES[d.rs][0]] : null;
    return { rs: d.rs, nome: RES[d.rs][1], ef: d.ef || '', cd: typeof d.cd === 'number' ? d.cd : null, mod: mod, salva: salvas[g.id] || null };
  }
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
    const def0 = cr ? (typeof cr.defesaAlvo === 'number' ? cr.defesaAlvo : (cr.ficha && typeof cr.ficha.defesa === 'number' ? cr.ficha.defesa : null)) : null;
    //  🧱 (ideia 21) a cobertura que o mapa mediu na hora do 🎯
    const cob = g.alvo && (g.alvo.cob === 'l' || g.alvo.cob === 't') ? g.alvo.cob : '';
    const dc = defesaComCobertura(def0, cob), def = dc.def;
    const ver = a ? veredito(a.t, a.nat, a.m, def, dc.nota) : null;
    const defs = cr ? lerDefesas(cr.ficha && cr.ficha.defesas, cr.rdDist, cr.ficha && cr.ficha.tipo) : null;
    const op = { magico: !!magicos[g.id], ign: (d && d.ir) || 0 };
    //  🔮 a magia: quem passa na resistência sofre metade (para baixo) ou nada
    const res = resDaMagia(g, d, cr);
    let v0 = d ? d.t : 0, passoRes = '';
    if (res && res.salva && res.salva.s === 'passou') {
      if (res.ef === 'metade') { v0 = Math.floor(v0 / 2); passoRes = 'passou: metade = ' + v0; }
      else if (res.ef === 'anula') { v0 = 0; passoRes = 'passou: anula'; }
    }
    //  (ideia 53) sd: a magia sem dano veio só pelo teste — não há número a aplicar
    const fim = !d || d.sd ? null : Array.isArray(d.p) && d.p.length > 1 ? danoPartes(d.p, defs, op) : danoUm(v0, d.td || (a && a.td) || '', defs, op);
    if (fim && passoRes) fim.passos.unshift(passoRes);
    return { cr: cr, def: def, ver: ver, defs: defs, fim: fim, a: a, d: d, res: res, cob: cob };
  }
  const hora = q => { try { return new Date(q).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  function htmlGolpe(g, crs) {
    const x = info(g, crs), a = x.a, d = x.d, base = a || d, fn = base.fn || g.autor || 'alguém';
    const linhas = [];
    if (!g.alvo.c) linhas.push('<p class="aa-aviso">⚠ Esta linha da iniciativa não tem ficha de criatura: confira e aplique à mão no card.</p>');
    else if (!x.cr) linhas.push('<p class="aa-aviso">⚠ ' + esc(g.alvo.n) + ' não está na luta do Painel de combate deste aparelho — aplique à mão.</p>');
    //  na magia de um alvo é a linha de efeito (p. 225); no golpe, a cobertura total (p. 239)
    if (x.cob === 't') linhas.push('<p class="aa-aviso">🧱 ' + (d && d.k === 'mag' && !a
      ? 'Parede no caminho pelo mapa: nenhuma linha livre até ' + esc(g.alvo.n) + ' — sem linha de efeito, a magia não chegava (p. 225).'
      : 'Cobertura total pelo mapa: nenhuma linha livre de parede até ' + esc(g.alvo.n) + ' — pelo livro (p. 239), não podia ser atacado.') + ' Confira antes de aplicar.</p>');
    if (a) {
      const v = x.ver, rot = !v ? '' : v.k === 'erro' ? '<b class="aa-erro">✖ errou</b>' : v.k === 'crit' ? '<b class="aa-crit">💥 crítico</b>' : v.k === 'acerto' ? '<b class="aa-ok">✔ acertou</b>' : '<b>?</b>';
      linhas.push('<p class="aa-linha">🎯 ' + rot + ' <span class="aa-det">' + esc(v ? v.txt : String(a.t)) + '</span></p>');
    }
    if (d && d.k === 'mag') linhas.push(htmlResistencia(g, x.res, d));
    //  🔨 (ideia 38) o que o Golpe Pessoal deixa com a mesa (Atordoante, Amplo…)
    const nt = (a && a.nt) || (d && d.nt);
    if (nt) linhas.push('<p class="aa-linha">🔨 <span class="aa-det">' + esc(nt) + '</span></p>');
    //  🌀 (ideia 53) a condição de quem falha: a magia sem dano só tem isto
    if (d && d.co) linhas.push('<p class="aa-linha">🌀 ' + (d.sd ? 'quem falha fica' : 'quem falha também fica') + ' <b>' + esc(d.co) + '</b>' +
      (condPosta[g.id] ? ' <span class="aa-ok">✔ posta</span>' : '') + '</p>');
    else if (d && d.sd) linhas.push('<p class="aa-linha">🌀 <span class="aa-det">sem dano: o que a falha faz está no texto da magia</span></p>');
    if (d && d.sd && x.res && x.res.ef === 'parcial' && x.res.salva && x.res.salva.s === 'passou')
      linhas.push('<p class="aa-aviso">⚠ resistência parcial: quem passa ainda sofre parte do efeito — o texto da magia diz qual</p>');
    if (d && !d.sd) {
      const avisos = [];
      if (x.res && x.res.ef === 'parcial' && x.res.salva && x.res.salva.s === 'passou') avisos.push('resistência parcial: o texto da magia diz o que o sucesso muda — acerte o número');
      if (x.ver && x.ver.k === 'crit' && d.k === 'dano') avisos.push('o ataque foi crítico, mas o dano rolado foi o normal');
      if (d.k === 'crit' && x.ver && (x.ver.k === 'acerto' || x.ver.k === 'erro')) avisos.push('dano de crítico, mas o d20 não ficou na margem');
      if (d.k === 'crit' && x.defs && x.defs.criticos) avisos.push('imune a acertos críticos: valeria o dano normal');
      //  sem as partes (ficha antiga ou rolada sem alvo), o extra vem misturado
      if (d.ex && !(Array.isArray(d.p) && d.p.length > 1)) avisos.push('inclui dano extra (' + d.ex + '): se for de outro tipo, acerte o número');
      linhas.push('<p class="aa-linha">' + (d.k === 'mag' ? '🔮' : '🎲') + ' ' + (d.k === 'crit' ? '💥 ' : '') + '<b>' + esc(String(d.t)) + '</b>' + (Array.isArray(d.p) && d.p.length > 1 ? '' : d.td ? ' de ' + esc(d.td) : '') +
        (x.fim && x.fim.passos.length ? ' <span class="aa-det">' + esc(x.fim.passos.join(' · ')) + '</span>' : '') + '</p>' +
        avisos.map(t => '<p class="aa-aviso">⚠ ' + esc(t) + '</p>').join(''));
    } else if (!d) linhas.push('<p class="aa-espera">esperando o 🎲 dano…</p>');
    const temMagico = x.defs && x.defs.rd.some(r => r.exceto.indexOf('magico') >= 0);
    const val = editados[g.id] != null && editados[g.id] !== '' ? editados[g.id] : (x.fim ? x.fim.v : '');
    const erro = x.ver && x.ver.k === 'erro';
    const acoes = [];
    const sv = x.res && x.res.salva;
    if (d && d.co && x.cr && !condPosta[g.id]) acoes.push(`<button type="button" class="${d.sd && sv && sv.s === 'falhou' ? 'ga-btn-principal' : 'ga-btn-sec'} aa-cond" data-aa="cond" data-id="${esc(g.id)}">🌀 Pôr ${esc(d.co)}</button>`);
    if (d && d.sd) acoes.push(`<button type="button" class="ga-btn-sec" data-aa="feito" data-id="${esc(g.id)}">✔ Resolvido</button>`);
    else if (d && x.cr) {
      acoes.push(`<label class="aa-num-rot">−<input type="number" min="0" max="9999" class="aa-num" data-aa-num="${esc(g.id)}" value="${esc(String(val))}" aria-label="PV que ${esc(g.alvo.n)} perde"> PV</label>`);
      acoes.push(`<button type="button" class="${erro ? 'ga-btn-sec' : 'ga-btn-principal'} aa-aplicar" data-aa="aplicar" data-id="${esc(g.id)}">${erro ? 'Aplicar mesmo assim' : 'Aplicar'}</button>`);
      if (temMagico) acoes.push(`<label class="aa-mag" title="A RD com /mágico não vale contra arma ou habilidade mágica"><input type="checkbox" data-aa-magico="${esc(g.id)}"${magicos[g.id] ? ' checked' : ''}> ✨ arma mágica</label>`);
    }
    acoes.push(`<button type="button" class="ga-btn-sec" data-aa="${erro ? 'errou' : 'fora'}" data-id="${esc(g.id)}">${erro ? '✖ Errou' : 'Dispensar'}</button>`);
    const cls = x.ver ? ' aa-golpe--' + x.ver.k : d && d.k === 'mag' ? ' aa-golpe--mag' : '';
    return `<li class="aa-golpe${cls}">
        <p class="aa-cab"><strong>${esc(fn)}</strong> → <strong>${esc(g.alvo.n)}</strong> · ${esc(base.a || 'ataque')} <small>${esc(hora(g.em))}</small></p>
        ${linhas.join('')}
        <div class="aa-acoes">${acoes.join('')}</div>
      </li>`;
  }
  //  🔮 a linha da resistência: o 🎲 do bônus da criatura (escondido, só o
  //  mestre vê), ou passou/falhou à mão (rolou na mesa, ou a criatura não tem o número)
  function htmlResistencia(g, res, d) {
    if (!res) return '<p class="aa-linha">🔮 <span class="aa-det">' + esc(d.rs ? 'resistência que a fila não lê' : 'sem teste de resistência: o dano é inteiro') + '</span></p>';
    const sv = res.salva, id = esc(g.id);
    const cab = '🔮 <b>' + esc(res.nome) + '</b>' + (res.cd != null ? ' CD ' + res.cd : '') + (res.ef ? ' · ' + esc(EFEITO[res.ef]) : '');
    const rolou = sv && sv.t != null ? ' <span class="aa-det">' + sv.t + ' (d20 = ' + sv.nat + ')</span>' : '';
    const veio = sv ? ' → ' + (sv.s === 'passou' ? '<b class="aa-ok">✔ passou</b>' : '<b class="aa-erro">✖ falhou</b>') + rolou : '';
    const btns = (res.mod != null ? '<button type="button" class="ga-btn-sec aa-res" data-aa="res-rolar" data-id="' + id + '" title="Rola escondido (só você vê)">🎲 ' + esc(res.nome) + ' ' + (res.mod >= 0 ? '+' : '') + res.mod + '</button>' : '') +
      '<button type="button" class="ga-btn-sec aa-res" data-aa="res-passou" data-id="' + id + '" aria-pressed="' + !!(sv && sv.s === 'passou') + '">passou</button>' +
      '<button type="button" class="ga-btn-sec aa-res" data-aa="res-falhou" data-id="' + id + '" aria-pressed="' + !!(sv && sv.s === 'falhou') + '">falhou</button>';
    return '<p class="aa-linha">' + cab + veio + '</p><div class="aa-acoes aa-acoes--res">' + btns + '</div>' +
      (!sv && (res.ef === 'metade' || res.ef === 'anula') ? '<p class="aa-espera">sem a resistência decidida, o número abaixo é o dano inteiro</p>' : '');
  }
  //  🎯 (ideia 53) os golpes da mesma magia ficam juntos, na ordem dos alvos
  //  (a lista vem do mais novo para o mais velho; o grupo entra de trás para a frente)
  function blocos(pend) {
    const out = [];
    pend.forEach(g => {
      const b = g.grupo && out.find(x => x.grupo === g.grupo);
      if (b) b.gs.unshift(g); else out.push({ grupo: g.grupo || '', gs: [g] });
    });
    return out;
  }
  //  o cabeçalho da magia em várias criaturas: rolar todas as resistências e
  //  aplicar em todas de uma vez (cada golpe continua com o seu número e o seu botão)
  function htmlGrupo(b, crs) {
    const xs0 = b.gs.map(g => info(g, crs));
    //  🌋 (16/12/2026) o ataque em área: aplicar o dano em quem o 🎯 acertou
    if (xs0.some(x => x.a)) {
      const base = (xs0.find(x => x.a) || {}).a, ok = xs0.filter(x => x.cr && x.d && !(x.ver && x.ver.k === 'erro')).length;
      const errou = xs0.filter(x => x.cr && x.ver && x.ver.k === 'erro').length;
      return `<li class="aa-grupo"><p class="aa-cab">⚔ <strong>${esc(base.fn || b.gs[0].autor || 'alguém')}</strong> · ${esc(base.a || 'ataque')} em <strong>${b.gs.length} criaturas</strong> <span class="aa-det">· um 🎯 só, contra a Defesa de cada uma</span></p>
        ${ok || errou ? '<div class="aa-acoes"><button type="button" class="ga-btn-principal" data-aa="aplicar-todos" data-grupo="' + esc(b.grupo) + '">' + (ok ? 'Aplicar ' + (ok > 1 ? 'nos ' + ok + ' acertados' : 'no acertado') : 'Marcar os erros') + (errou ? ' · ' + errou + (errou > 1 ? ' erraram' : ' errou') : '') + '</button></div>' : ''}</li>`;
    }
    const xs = xs0, d = xs[0].d, n = b.gs.length, gid = esc(b.grupo);
    const rolaveis = xs.filter(x => x.res && x.res.mod != null && !x.res.salva).length;
    const comCr = xs.filter(x => x.cr).length, falhou = xs.filter(x => x.cr && x.res && x.res.salva && x.res.salva.s === 'falhou').length;
    const btns = [];
    if (rolaveis) btns.push(`<button type="button" class="ga-btn-sec" data-aa="res-todos" data-grupo="${gid}" title="Rola escondido (só você vê)">🎲 Rolar ${rolaveis > 1 ? 'as ' + rolaveis + ' resistências' : 'a resistência'}</button>`);
    if (d.sd && d.co && falhou) btns.push(`<button type="button" class="ga-btn-principal" data-aa="cond-todos" data-grupo="${gid}">🌀 Pôr ${esc(d.co)} em quem falhou (${falhou})</button>`);
    if (!d.sd && comCr) btns.push(`<button type="button" class="ga-btn-principal" data-aa="aplicar-todos" data-grupo="${gid}">Aplicar ${comCr > 1 ? 'nos ' + comCr : 'no que está na luta'}</button>`);
    return `<li class="aa-grupo"><p class="aa-cab">🔮 <strong>${esc(d.fn || b.gs[0].autor || 'alguém')}</strong> · ${esc(d.a || 'magia')} em <strong>${n} criaturas</strong></p>
        ${btns.length ? '<div class="aa-acoes">' + btns.join('') + '</div>' : ''}</li>`;
  }
  function rolarResistencia(id, semPintar) {
    const g = todos().find(x => x.id === id);
    if (!g || !g.dano) return;
    const x = info(g), res = x.res;
    if (!res || res.mod == null) return;
    const R = window.GA_Rolagens, expr = '1d20' + (res.mod >= 0 ? '+' : '') + res.mod;
    let total = null, nat = null;
    const o = R && R.rolarOculta ? R.rolarOculta(expr, '🔮 ' + g.alvo.n + ' · ' + res.nome + ' contra ' + (x.d.a || 'a magia') + (res.cd != null ? ' (CD ' + res.cd + ')' : ''), res.nome) : null;
    if (o) { total = o.total; nat = o.natural; }
    else if (window.GA_Dados && window.GA_Dados.avaliar) {
      const r = window.GA_Dados.avaliar(expr), d20 = (r.dados || []).find(dd => dd.lados === 20);
      total = r.total; nat = d20 ? d20.rolls[0] : null;
    } else return;
    //  20 natural passa sempre, 1 natural falha sempre (o mesmo de todo teste)
    const passou = nat === 20 || (nat !== 1 && res.cd != null && total >= res.cd);
    salvas[id] = { s: passou ? 'passou' : 'falhou', t: total, nat: nat };
    delete editados[id];
    if (!semPintar) pintarModal();
  }
  //  🌀 (ideia 53) a condição da magia na criatura do golpe; na magia sem dano,
  //  pôr a condição resolve o golpe
  function porCondicao(id) {
    const g = todos().find(x => x.id === id), C = window.GA_Combates;
    if (!g || !g.dano || !C || !C.aplicar) return;
    const x = info(g), d = x.d;
    if (!x.cr || !d.co) return;
    const fn = d.fn || g.autor || 'jogador';
    const txt = C.aplicar(g.alvo.c, { condicao: d.co, porQue: (d.a || 'magia') + ' de ' + fn, via: 'pela magia de ' + fn });
    if (d.sd) {
      marcar(id, 'ap', txt || d.co);
      contar(g, 'atingiu');
      delete salvas[id];
    } else { condPosta[id] = true; pintarModal(); }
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
      <label class="aa-avisar"><input type="checkbox" data-aa-abrir${abrirSozinho ? ' checked' : ''}> 🔔 abrir sozinha quando chegar um ataque <small>(neste aparelho)</small></label>
      ${pend.length ? '<ul class="aa-lista">' + blocos(pend).map(b => (b.gs.length > 1 ? htmlGrupo(b, crs) : '') + b.gs.map(g => htmlGolpe(g, crs)).join('')).join('') + '</ul>'
        : '<p class="aa-vazio">Nenhum ataque esperando. Quando um jogador escolhe o <strong>🗡 Alvo</strong> na ficha (ou seleciona o token da criatura no 🦉 Owlbear), o 🎯 e o dano chegam aqui — os do melhor amigo também. A magia vem com o teste de resistência de cada criatura: a de um alvo pelo 🗡 Alvo, a de área pelos chips 🎯 Na área (a sem dano chega quando o PM sai).</p>'}
      ${prontos.length ? '<p class="aa-feitos-tit">Resolvidos</p><ul class="aa-feitos">' + prontos.map(g => {
        const r = f[g.id], b = g.atq || g.dano;
        return `<li><span>${esc((b.atq.fn || g.autor || '') + ' → ' + g.alvo.n)}: ${esc(r.t || '')}</span>${r.s !== 'ap' ? ` <button type="button" class="ga-btn-sec aa-volta" data-aa="voltar" data-id="${esc(g.id)}" title="Voltar para a fila">↺</button>` : ''}</li>`;
      }).join('') + '</ul>' : ''}`;
  }
  function marcar(id, s, t) {
    feitosDaSala()[id] = { s: s, t: String(t || '').slice(0, 120), em: Date.now() };
    delete editados[id]; delete magicos[id]; delete condPosta[id];
    guardarFeitos(); pintar();
  }
  function contar(g, palavra, depois) {
    const R = window.GA_Rolagens, b = g.atq || g.dano;
    if (!avisarMesa || !R || !R.publicar) return;
    R.publicar({ criatura: '🗡 ' + (b.atq.fn || g.autor || 'alguém') + ' ' + palavra + ' ' + g.alvo.n + (depois || ''), pericia: b.atq.a || '', formula: '', tipo: 'chat' });
  }
  function aplicar(id) {
    const g = todos().find(x => x.id === id), C = window.GA_Combates;
    if (!g || !g.dano || !C || !C.aplicar) return;
    const x = info(g);
    if (!x.cr || !x.fim) return;      // a magia sem dano (sd) não tem número
    const bruto = editados[id] != null && editados[id] !== '' ? editados[id] : x.fim.v;
    const v = Math.max(0, Math.min(9999, Math.round(Number(bruto) || 0))), d = x.d, fn = d.fn || g.autor || 'jogador';
    const txt = v ? C.aplicar(g.alvo.c, { dano: v, tipoDano: (Array.isArray(d.p) && d.p.length > 1 ? tiposDasPartes(d.p) : d.td) || '', porQue: (d.a || 'ataque') + ' de ' + fn, via: 'pelo ataque de ' + fn }) : '';
    marcar(id, 'ap', v ? (txt || '−' + v + ' PV') : 'nenhum dano (' + (x.fim.imune ? 'imune' : x.res && x.res.salva && x.res.salva.s === 'passou' && x.res.ef === 'anula' ? 'resistiu' : 'a RD segurou') + ')');
    //  (09/12/2026) a magia que a criatura resistiu não "atingiu" sem mais
    const salvou = d.k === 'mag' && x.res && x.res.salva && x.res.salva.s === 'passou';
    if (d.k !== 'mag') contar(g, 'acertou');
    else if (salvou && !v) contar(g, 'não afetou', ' (resistiu)');
    else contar(g, 'atingiu', salvou ? ', que resistiu em parte' : '');
    delete salvas[id];
  }
  function clicar(e) {
    const b = e.target.closest && e.target.closest('[data-aa]');
    if (!b) return;
    const id = b.dataset.id, k = b.dataset.aa;
    if (k === 'aplicar') return aplicar(id);
    //  🎯 (ideia 53) a magia em várias criaturas, de uma vez
    if (k === 'res-todos' || k === 'aplicar-todos' || k === 'cond-todos') {
      const gs = pendentes().filter(x => x.grupo && x.grupo === b.dataset.grupo);
      if (k === 'res-todos') { gs.forEach(x => { const r = info(x).res; if (r && r.mod != null && !r.salva) rolarResistencia(x.id, true); }); return pintarModal(); }
      //  🌋 no ataque em área, quem o 🎯 errou sai como erro (sem dano)
      if (k === 'aplicar-todos') {
        gs.forEach(x => {
          const i = info(x);
          if (!i.cr) return;
          if (i.a && i.ver && i.ver.k === 'erro') { marcar(x.id, 'erro', 'errou'); contar(x, 'errou'); return; }
          if (i.d) aplicar(x.id);
        });
        return;
      }
      gs.forEach(x => {
        const r = info(x).res, s = r && r.salva && r.salva.s;
        if (s === 'falhou') porCondicao(x.id);
        //  na parcial, quem passou ainda sofre parte: fica na fila para o mestre resolver
        else if (s === 'passou' && r.ef !== 'parcial') marcar(x.id, 'ap', 'resistiu');
      });
      return;
    }
    if (k === 'cond') return porCondicao(id);
    const g = todos().find(x => x.id === id);
    if (!g) return;
    if (k === 'errou') { marcar(id, 'erro', 'errou'); return contar(g, 'errou'); }
    if (k === 'fora') return marcar(id, 'fora', 'dispensado');
    if (k === 'feito') {
      const s = salvas[id] && salvas[id].s, parcial = g.dano && g.dano.atq.ef === 'parcial';
      marcar(id, 'ap', s === 'passou' ? (parcial ? 'passou (parcial)' : 'resistiu') : s === 'falhou' ? 'falhou no teste' : 'resolvido');
      if (s === 'passou') contar(g, parcial ? 'atingiu' : 'não afetou', parcial ? ', que resistiu em parte' : ' (resistiu)');
      else if (s === 'falhou') contar(g, 'atingiu');
      delete salvas[id];
      return;
    }
    if (k === 'res-rolar') return rolarResistencia(id);
    if (k === 'res-passou' || k === 'res-falhou') {
      const s2 = k === 'res-passou' ? 'passou' : 'falhou', era = salvas[id];
      if (era && era.s === s2 && era.t == null) delete salvas[id];      // clicar de novo desmarca
      else salvas[id] = { s: s2, t: null, nat: null };
      delete editados[id];
      return pintarModal();
    }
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
      if (t.matches('[data-aa-abrir]')) { abrirSozinho = t.checked; guardar(CH_ABRIR, abrirSozinho ? '1' : '0'); }
    });
    modal.addEventListener('focusout', () => { if (adiado) setTimeout(pintarModal, 0); });
    modal.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.aaNum) { e.preventDefault(); aplicar(e.target.dataset.aaNum); } });
    pintarModal();
  }
  //  O lançador na coluna da mesa (a doca o veste de aba): só para quem manda
  //  e tem o Painel de combate na página — é lá que a criatura perde o PV.
  //  🔔 (15/12/2026, ideia 53) "aparecesse para mim o ataque e a rolagem de dano":
  //  o golpe NOVO (rolado depois que esta página abriu) abre a janela sozinho.
  //  Não abre por cima de outra janela nem no meio de um campo sendo digitado —
  //  fica para o próximo aviso (o selo da aba 🗡 conta enquanto isso).
  const inicio = Date.now(), jaAbriu = {};
  function abrirSeChegou(pend) {
    const novos = pend.filter(g => g.em > inicio && !jaAbriu[g.id]);
    if (!novos.length) return;
    if (modal && modal.isConnected) { novos.forEach(g => { jaAbriu[g.id] = 1; }); return; }
    if (!abrirSozinho) return;
    const foco = document.activeElement;
    if ((document.querySelector && document.querySelector('.ga-modal-overlay')) || (foco && foco.matches && foco.matches('input, textarea, select, [contenteditable="true"]'))) return;
    novos.forEach(g => { jaAbriu[g.id] = 1; });
    abrir();
  }
  function pintar() {
    const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : null;
    if (mando() && window.GA_Combates) abrirSeChegou(pendentes());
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
        [[escolhas, m.e], [vistosOw, m.v], [varios, m.m]].forEach(([dest, novo]) => {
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
