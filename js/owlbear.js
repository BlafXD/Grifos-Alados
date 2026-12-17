// ═══════════════════════════════════════════════════════════════════
//  OWLBEAR.JS — 🦉 a ponte do Grifos com o Owlbear Rodeo (01/12/2026).
//  Carregado só na página do mestre (index.html); vira a aba 🦉 Owlbear da
//  doca (🎛 Mestre).
//
//  O QUE ISTO FAZ. Enquanto o mestre joga no Owlbear, este arquivo publica
//  um RESUMO da mesa — o PV, o PM e as condições de cada ficha ativa e de
//  cada criatura da luta, o deslocamento, e a vez da iniciativa — e executa
//  o que a extensão do Owlbear pede (dano, cura, condição, passar a vez).
//
//  A CHAVE DA MESA. O resumo mora em `mesas/<sala>/owlbear/<chave>/mesa`,
//  e o banco só deixa ler quem sabe a chave (a mesma que está guardada em
//  `mesas/<sala>/owlbearChave`, que só o mestre e o auxiliar leem). O mestre
//  copia o "código da mesa" (`<sala>.<chave>`) e cola UMA vez na extensão,
//  no navegador dele. Ninguém faz login dentro do Owlbear; os jogadores
//  nunca recebem a chave — e por isso nunca recebem número de PV nenhum.
//  Trocar o código derruba na hora quem estava lendo com o velho.
//
//  QUEM ESCREVE A FICHA continua sendo o dono: o dano que o mestre dá pelo
//  token de um jogador chega como o disparo de sempre (js/disparos.js, a
//  sugestão que o jogador confere); a condição e a cura entram direto. A
//  criatura é do mestre: muda aqui mesmo (GA_Combates.aplicar).
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const MANIFEST = () => location.origin + '/owlbear/manifest.json';
  let mesa = null;
  let chave = '', refChave = null, cbChave = null, salaChave = '';
  let marcadaEm = '';   // 🎯 a sala onde o meta/owlbear já foi marcado nesta sessão
  let refVisto = null, cbVisto = null, visto = null;
  let refPedidos = null, cbPedidos = null;
  let ultimo = '', timer = 0, erro = '', publicadoEm = 0;
  const tratados = new Set();
  let botao = null, modal = null, mostrarCodigo = false;
  const log = [];     // o que veio do Owlbear nesta sessão (para a aba)

  function db() { return window.GA_Mesa ? window.GA_Mesa.db() : null; }
  function sala() { return (mesa && mesa.mesaId) || ''; }
  function mando() { return !!(mesa && mesa.souMembro && mesa.transmite && sala() && db()); }
  function meuUid() { return (mesa && mesa.usuario && mesa.usuario.uid) || ''; }
  function meuNome() { const u = mesa && mesa.usuario; return (u && (u.displayName || String(u.email || '').split('@')[0])) || 'O mestre'; }
  function base() { return 'mesas/' + sala() + '/owlbear/' + chave; }
  function ativo() { return mando() && !!chave; }
  function carimbo() {
    return (typeof firebase !== 'undefined' && firebase.database && firebase.database.ServerValue)
      ? firebase.database.ServerValue.TIMESTAMP : Date.now();
  }
  function gerarChave() {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', a = new Uint8Array(32);
    crypto.getRandomValues(a);
    return Array.from(a, b => abc[b % 62]).join('');
  }
  const codigo = () => (sala() && chave ? sala() + '.' + chave : '');
  const chaveNome = s => String(s || '').trim().toLowerCase();

  // ═══ O RESUMO ═════════════════════════════════════════════════════
  //  Pequeno de propósito: só o que a extensão desenha. Objetos em vez de
  //  listas com buraco (o banco transforma lista com null em objeto).
  function num(v) { return typeof v === 'number' && Number.isFinite(v) ? v : undefined; }
  //  🐉 A FICHA DA CRIATURA, curta, para o cartão do mestre no Owlbear. Chaves
  //  de uma letra (o resumo vai inteiro a cada mudança) e tetos em tudo: um
  //  dragão com 14 magias não pode pesar mais que a mesa inteira.
  //  (O resumo é lido com a chave da mesa, como o PV das criaturas já era: o
  //  painel só MOSTRA a ficha ao mestre.)
  //  ⟳ (12/12/2026, ideia 51) o limite de cada habilidade e se ela está pronta
  function usosCurtos(C, c) {
    const us = C && C.usosDe ? C.usosDe(c.id) : [], hs = (c.ficha && c.ficha.habilidades) || [];
    return hs.map((h, i) => (C && C.usoCurto ? C.usoCurto(h, us.find(u => u.i === i)) : null));
  }
  function fichaDaCriatura(x, usos) {
    if (!x) return undefined;
    const s = (v, n) => String(v == null ? '' : v).slice(0, n);
    const ts = x.testes || {};
    return limpo({
      nd: s(x.nd, 8) || undefined, tp: s(x.tipo, 60) || undefined,
      d: num(x.defesa),
      pm: x.pm ? limpo({ a: num(x.pm.atual), m: num(x.pm.max) }) : undefined,
      ts: vazioVira(limpo({ f: num(ts.fortitude), r: num(ts.reflexos), v: num(ts.vontade), i: num(ts.iniciativa), p: num(ts.percepcao) })),
      se: s(x.sentidos, 160) || undefined, df: s(x.defesas, 200) || undefined, pe: s(x.pericias, 200) || undefined,
      cb: s(x.cab, 120) || undefined,
      //  🐾 (59) `sa`: o capanga não rola ataque (a ação padrão causa o dano); `ae`: o dano cai numa área
      at: (x.ataques || []).slice(0, 10).map(a => limpo({ n: s(a.nome, 40), c: a.corpo ? 1 : undefined, b: s(a.bonus, 8), d: s(a.dado, 30), x: s(a.dentro, 30) || undefined, o: s(a.nota, 80) || undefined,
        sa: a.semAtaque ? 1 : undefined, ae: s(a.area, 30) || undefined })),
      h: (x.habilidades || []).slice(0, 16).map((h, i) => limpo({ lm: (usos && usos[i] && usos[i].lm) || undefined, u: (usos && usos[i] && usos[i].u) || undefined, rc: (usos && usos[i] && usos[i].u && usos[i].rc) || undefined, n: s(h.n, 50) || undefined, m: s(h.m, 40) || undefined, t: s(h.t, 320), g: h.mg ? 1 : undefined, pm: h.pm || undefined, ar: s(h.ar, 40) || undefined })),
    });
  }
  function resumo() {
    const F = window.GA_Ficha, C = window.GA_Combates, I = window.GA_Iniciativa;
    const fichas = {}, criaturas = {};
    (F && F.grupo ? F.grupo() : []).forEach(f => {
      fichas[f.id] = limpo({
        n: String(f.nome || 'Personagem').slice(0, 60), j: String(f.jogador || '').slice(0, 60),
        pv: limpo({ a: num(f.pv && f.pv.atual), m: num(f.pv && f.pv.max), t: num(f.pv && f.pv.temp) || undefined }),
        pm: limpo({ a: num(f.pm && f.pm.atual), m: num(f.pm && f.pm.max) }),
        //  🛡 (08/12/2026) a Defesa: o 🎯 da criatura no Owlbear diz se acerta
        df: num(f.defesa),
        c: (f.condicoes || []).concat((f.livres || []).filter(x => x.indexOf('✋') !== 0).map(x => x.replace(/^✎ /, ''))).slice(0, 12).map(x => String(x).slice(0, 40)),
        ...desloc(f.deslocAgora, f.desloc), x: f.morto ? 'morto' : undefined,
        //  🎯 (03/12/2026, ideia 3) as magias de área, já com os aprimoramentos
        //  ligados e o custo: o painel do jogador mostra na vez dele
        ar: F.areasDaFicha ? F.areasDaFicha(f.id).map(a => { const x = areaParaMapa(a); return x ? Object.assign({ i: String(a.i || '').slice(0, 40) }, x, a.sem ? { s: 1 } : {}) : null; }).filter(x => x && x.i) : undefined,
      });
    });
    const ini = I && I.paraFora ? I.paraFora() : null;
    const nomeNaIni = {};
    (ini ? ini.ordem : []).forEach(l => { if (l.criaturaId) nomeNaIni[l.criaturaId] = l.nome; });
    const lista = C && C.emCombate ? C.emCombate() : [];
    //  três goblins viram "Goblin 1, 2, 3", como na iniciativa — e o nome da
    //  linha manda quando a linha existe
    const rep = {}, cont = {};
    lista.forEach(c => { const k = chaveNome(c.nome); rep[k] = (rep[k] || 0) + 1; });
    lista.forEach(c => {
      const k = chaveNome(c.nome);
      let n = c.nome;
      if (rep[k] > 1) { cont[k] = (cont[k] || 0) + 1; n = c.nome + ' ' + cont[k]; }
      const rs = c.resist || {}, usos = usosCurtos(C, c), hs = (c.ficha && c.ficha.habilidades) || [];
      const usoDaArea = i => usos[hs.findIndex(h => h.ar === i)] || null;
      criaturas[c.id] = limpo({
        n: String(nomeNaIni[c.id] || n).slice(0, 60),
        pv: limpo({ a: num(c.pv && c.pv.atual), m: num(c.pv && c.pv.max) }),
        c: (c.condicoes || []).slice(0, 12), ...desloc(c.deslocAgora, c.desloc), x: c.morto ? 'morto' : undefined,
        //  🛡 Fortitude, Reflexos e Vontade: o ⚡ resolver da área rola com eles
        r: vazioVira(limpo({ f: num(rs.fortitude), r: num(rs.reflexos), v: num(rs.vontade) })),
        //  ✨ (04/12/2026) as áreas do bloco dela (sopro, magias…): a lista da vez do mestre
        ar: (c.areas || []).map(a => { const x = areaParaMapa(a), u = usoDaArea(a.i); return x ? Object.assign({ i: String(a.i || '').slice(0, 40) }, x, u ? limpo({ lm: u.lm, u: u.u || undefined, rc: u.u ? u.rc : undefined }) : {}) : null; }).filter(x => x && x.i),
        //  🐉 (08/12/2026) a ficha dela: o cartão 🐉 do mestre, com 🎯/💥/🎲
        fx: fichaDaCriatura(c.ficha, usos),
      });
    });
    const ref = l => !l ? null : limpo({ t: l.fichaId ? 'f' : l.criaturaId ? 'c' : '', id: l.fichaId || l.criaturaId || '', n: String(l.nome || '').slice(0, 60) });
    return limpo({
      v: 2,
      nome: String((mesa && mesa.mesa && mesa.mesa.nome) || '').slice(0, 80),
      fichas: vazioVira(fichas), criaturas: vazioVira(criaturas),
      //  🩸 (ideia 2) o mestre mostra o estado das criaturas: o token ganha a palavra
      est: I && I.estadoVisivel && I.estadoVisivel() ? 1 : undefined,
      ini: ini ? limpo({ r: ini.rodada || 1, vez: ref(ini.vez), prox: ref(ini.prox),
        //  🩸 (ideia 2) a palavra do estado da criatura, se o mestre a mostra
        ordem: ini.ordem.slice(0, 40).map(l => Object.assign(ref(l), { vez: !!l.vez, morto: !!l.morto }, l.estado ? { e: String(l.estado).slice(0, 20) } : {})),
        //  ⏳ montada, esperando a iniciativa destes (a vez ainda não é de ninguém)
        esp: (ini.esperando || []).slice(0, 40).map(x => String(x).slice(0, 60)) }) : undefined,
      //  🎲 as últimas rolagens da mesa: o Owlbear avisa todo mundo (só as públicas)
      rol: rolagensParaMapa(),
      conds: (C && C.condicoes ? C.condicoes() : []).map(c => c.nome),
      //  ✨ os 🔆 efeitos em área da mesa, para a área do mapa se ligar a um deles.
      //  `ef: 1` = a lista JÁ CHEGOU do banco desta mesa: só aí "sumiu da lista"
      //  quer dizer "foi encerrado" (no meio da carga, a lista vazia não diz nada)
      efeitos: vazioVira(efeitosParaMapa()),
      ef: window.GA_EfeitosArea && window.GA_EfeitosArea.lidoDe && window.GA_EfeitosArea.lidoDe() === sala() ? 1 : undefined,
      //  ⚠ o pedido do mapa que não deu certo: o fundo do mestre mostra lá
      av: recadoMapa && Date.now() - recadoMapa.em < 120000 ? recadoMapa : undefined,
    });
  }
  let recadoMapa = null;
  function avisarMapa(txt) { recadoMapa = { i: Date.now().toString(36), t: String(txt).slice(0, 180), em: Date.now() }; return '⚠ ' + txt; }
  //  (17/12/2026, defeito dele: "eu tinha 22 PM, mirei, apliquei e ainda ficou 22")
  //  A ficha que mirou pode estar FORA desta mesa: ela nasce sem campanha, e o 🎯
  //  do cartão funciona assim mesmo. A que está neste navegador paga aqui; a de um
  //  jogador, na caixa de quem mandou mirar (a rolagem do pedido diz quem foi).
  function fichaDoGasto(alvo, rq) {
    const F = window.GA_Ficha, R = window.GA_Rolagens, id = String(alvo.id || ''), nome = String(alvo.n || 'a ficha').slice(0, 60);
    if (alvo.t !== 'f' || !id || !F) return null;
    const g = (F.grupo ? F.grupo() : []).find(x => x.id === id);
    if (g) return g;
    if (F.ehDaqui && F.ehDaqui(id)) return { id: id, nome: nome, minha: true };
    const r = rq && R && R.lista ? R.lista().find(x => x && String(x.id).slice(0, 40) === rq && x.fichaId === id && x.uid) : null;
    return r ? { id: id, nome: nome, dono: r.uid, minha: false } : null;
  }
  //  🎲 As rolagens do log da mesa (js/rolagens.js) que o Owlbear mostra: as 6
  //  últimas, com quem rolou, o quê e o total (o último <strong> da conta). As
  //  escondidas (🙈) nunca foram para o banco — e não vêm para cá.
  function rolagensParaMapa() {
    const R = window.GA_Rolagens;
    if (!R || !R.lista) return undefined;
    //  📜 a linha que o próprio mapa mandou (o resultado da área) não volta para ele
    const l = R.lista().filter(r => r && r.id && typeof r.quando === 'number' && !r.doMapa).slice(-6).map(r => {
      const f = String(r.formula || ''), tots = [...f.matchAll(/<strong>\s*([−-]?[0-9]+(?:[.,][0-9]+)?)\s*<\/strong>/g)];
      const t = tots.length ? Number(tots[tots.length - 1][1].replace('−', '-').replace(',', '.')) : undefined;
      const ar = areaParaMapa(r.area);
      return limpo({
        id: String(r.id).slice(0, 40), a: String(r.autor || '').slice(0, 40),
        c: String(r.criatura || '').replace(/^[🎲🎯]\s*/u, '').slice(0, 80), p: String(r.pericia || '').slice(0, 60),
        t: ar ? undefined : Number.isFinite(t) ? t : undefined,
        nat: /mz-d20-max/.test(f) ? 20 : /mz-d20-min/.test(f) ? 1 : undefined,
        //  a hora da rolagem: o Owlbear só avisa as recentes (abrir a sala não
        //  despeja as velhas na tela de todo mundo)
        q: r.quando,
        //  🎯 a magia que a ficha mandou mirar: a área, a ficha de quem lança (o
        //  Owlbear dele começa a mira sozinho) e se foi este aparelho (o mestre)
        ar: ar || undefined,
        f: ar && r.fichaId ? String(r.fichaId).slice(0, 80) : undefined,
        m: ar && r.uid && r.uid === meuUid() ? 1 : undefined,
        //  ✋ a sustentada largada na ficha: a área daquele pedido sai do mapa
        af: /^[A-Za-z0-9_-]{1,40}$/.test(String(r.fimArea || '')) ? String(r.fimArea) : undefined,
      });
    });
    return l.length ? l : undefined;
  }
  function areaParaMapa(a) {
    if (!a || typeof a !== 'object' || !a.n || !a.a) return null;
    const t = (v, n) => (v == null || v === '' ? undefined : String(v).slice(0, n));
    const cd = Math.round(Number(a.cd)), pm = Math.round(Number(a.pm));
    return limpo({ n: t(a.n, 60), q: t(a.q, 40), a: t(a.a, 80), al: t(a.al, 30), r: t(a.r, 60), d: t(a.d, 40), ti: t(a.ti, 20), cu: t(a.cu, 40), du: t(a.du, 40), co: t(a.co, 40),
      //  `g` (17/12/2026): é magia (a lista do mapa a separa da habilidade e do poder)
      g: a.g ? 1 : undefined,
      cd: cd >= 1 && cd <= 99 ? cd : undefined, pm: pm >= 1 && pm <= 99 ? pm : undefined,
      //  ✨ (12/12/2026, ideia 49) o que a magia soma, e para quem (ver js/rolagens.js)
      ba: t(a.ba, 80), ba2: t(a.ba2, 80), bi: t(a.bi, 80), bi2: t(a.bi2, 80), lq: a.lq === 'inimigos' || a.lq === 'aliados' ? a.lq : undefined,
      fx: a.fx ? 1 : undefined, au: a.au ? 1 : undefined, fo: a.fo ? 1 : undefined });
  }
  function efeitosParaMapa() {
    const E = window.GA_EfeitosArea, saida = {};
    if (!E || !E.ativos) return saida;
    const todos = E.ativos();
    Object.keys(todos).slice(0, 100).forEach(id => {
      const ef = todos[id];
      if (ef && typeof ef === 'object') saida[id] = limpo({ n: String(ef.nome || 'efeito').slice(0, 60), m: ef.magia ? String(ef.magia).slice(0, 60) : undefined });
    });
    return saida;
  }
  //  🦶 o deslocamento que o mapa desenha: o de AGORA (⚡ + condições), com a
  //  base e o porquê quando mudou, e se dá para andar duas vezes (n2 = não)
  function desloc(agora, base) {
    if (!agora || typeof agora.m !== 'number') return { d: num(base) };
    const o = { d: agora.m };
    if (num(base) !== undefined && base !== agora.m) o.db = base;
    if (agora.notas && agora.notas.length) o.dn = agora.notas.join(' · ').slice(0, 90);
    if (!agora.duasAcoes) o.n2 = true;
    return o;
  }
  function limpo(o) { Object.keys(o).forEach(k => { if (o[k] === undefined || o[k] === null || (Array.isArray(o[k]) && !o[k].length)) delete o[k]; }); return o; }
  function vazioVira(o) { return Object.keys(o).length ? o : undefined; }

  function agendar() { clearTimeout(timer); timer = setTimeout(publicar, 200); }
  function publicar() {
    if (!ativo()) return;
    let r;
    try { r = resumo(); } catch (e) { console.warn('[owlbear] resumo:', e && e.message); return; }
    const j = JSON.stringify(r);
    if (j === ultimo) return;
    ultimo = j;
    r.em = carimbo();
    db().ref(base() + '/mesa').set(r)
      .then(() => { erro = ''; publicadoEm = Date.now(); pintarModal(); })
      .catch(e => { ultimo = ''; erro = recusa(e); pintarModal(); });
  }
  //  sem mudança nenhuma, a extensão ainda precisa saber que o Grifos está aberto
  function batimento() { if (ativo() && ultimo) db().ref(base() + '/mesa/em').set(carimbo()).catch(() => {}); }
  function recusa(e) {
    return /permission/i.test(String(e && (e.code || e.message)))
      ? 'O banco recusou: cole as regras novas do Firebase (Inútil/firebase-rules.json).'
      : 'Não deu para gravar: ' + String((e && e.message) || e).slice(0, 120);
  }

  // ═══ OS PEDIDOS QUE VÊM DO OWLBEAR ════════════════════════════════
  //  Cada pedido é reivindicado numa transação (duas abas do mestre não
  //  aplicam o mesmo dano duas vezes) e some depois de executado.
  function tratar(id, p) {
    if (tratados.has(id) || !p || p.feito) return;
    tratados.add(id);
    const r = db().ref(base() + '/pedidos/' + id);
    r.transaction(cur => (cur && !cur.feito ? Object.assign({}, cur, { feito: meuUid() || 'mestre' }) : undefined))
      .then(res => {
        if (!res || !res.committed) return;
        let msg = '';
        try { msg = executar(p); } catch (e) { msg = '⚠ ' + ((e && e.message) || e); }
        log.unshift({ em: Date.now(), msg: msg || 'nada mudou' });
        log.length = Math.min(log.length, 8);
        r.remove().catch(() => {});
        agendar(); pintarModal();
      })
      .catch(e => { tratados.delete(id); console.warn('[owlbear] pedido:', e && e.message); });
  }
  function executar(p) {
    const tipo = String(p.tipo || ''), alvo = p.alvo || {}, I = window.GA_Iniciativa;
    //  ✨ A ÁREA DO MAPA diz quem está dentro dela: vira a lista de alvos do 🔆
    //  efeito em área ligado a ela — a ficha de quem entrou mostra o efeito (e o
    //  ⚡ puxado dele liga sozinho); quem saiu, perde. O mapa manda na lista.
    if (tipo === 'area' || tipo === 'area-fim') {
      const E = window.GA_EfeitosArea, id = String(p.efeito || '');
      if (!E || !E.trocarAlvos) return '';
      const ef = E.ativos()[id];
      //  🗑 a área que NASCEU no mapa leva o 🔆 junto quando sai dele (é a mesma magia)
      if (tipo === 'area-fim') {
        if (!ef) return '';
        if (!ef.doMapa) return '✨ ' + (ef.nome || 'área') + ': a área saiu do mapa (o 🔆 continua no Grifos)';
        E.remover(id); return '✨ ' + (ef.nome || 'área') + ': encerrada';
      }
      const F = window.GA_Ficha, grupo = F && F.grupo ? F.grupo() : [], alvos = {};
      const chave = x => String(x).replace(/[.#$\[\]\/]/g, '_').slice(0, 90);   // o que o Firebase não aceita numa chave
      Object.keys(p.alvos || {}).slice(0, 40).forEach(k => {
        const a = p.alvos[k] || {}, rel = a.rel === 'inimigo' ? 'inimigo' : 'aliado';
        if (!a.id) return;
        if (a.t === 'f') {
          const f = grupo.find(x => x.id === a.id);
          alvos['ow_f_' + chave(a.id)] = { rel: rel, nome: String((f && f.nome) || a.n || '').slice(0, 60), fichaId: String(a.id), uid: (f && f.dono) || '' };
        } else if (a.t === 'c') {
          alvos['ow_c_' + chave(a.id)] = { rel: rel, nome: String(a.n || '').slice(0, 60), criaturaId: String(a.id) };
        }
      });
      const nomes = Object.values(alvos).map(a => a.nome).join(', ') || 'ninguém dentro';
      const falhou = e => { if (e) console.warn('[owlbear] área:', e); };
      if (!ef) {
        //  ✨ área nova com nome: o 🔆 nasce agora, com o id que a área já carrega.
        //  O ± de cada lado vai junto (o ⚡ da ficha nasce com o número certo),
        //  e quem lançou (o personagem do token de onde ela saiu).
        if (!p.nome) return 'o efeito em área desta área não existe mais';
        const mod = x => (x && typeof x === 'object' && Number(x.v) ? { v: Math.max(-99, Math.min(99, Math.round(Number(x.v)))), alc: String(x.alc || 'tudo').slice(0, 20) } : null);
        const novo = { nome: p.nome, bonus: p.bonus, contra: p.contra, alvos: alvos };
        //  ⏳ (ideia 49) a duração da magia ("cena", "sustentada", "3 rodadas"): o fim do combate encerra a de cena
        if (p.texto) novo.duracao = String(p.texto).slice(0, 40);
        if (mod(p.ma) || mod(p.mi)) novo.mod = { aliado: mod(p.ma), inimigo: mod(p.mi) };
        if (p.autor) novo.autor = String(p.autor).slice(0, 40);
        E.criarDoMapa(id, novo, falhou);
        return '✨ ' + String(p.nome).slice(0, 60) + (p.autor ? ' (de ' + String(p.autor).slice(0, 40) + ')' : '') + ' no mapa: ' + nomes;
      }
      E.trocarAlvos(id, alvos, falhou);
      return '✨ ' + (ef.nome || 'área') + ': ' + nomes;
    }
    //  🗡 (08/12/2026, ideia 1) o jogador selecionou o token de uma criatura no
    //  mapa: a ficha dele (`fi`) passa a mirar a linha dela na iniciativa. Vai
    //  para `mesas/<sala>/alvos/<ficha>`, que o js/ataques-alvo.js do jogador ouve.
    if (tipo === 'alvo') {
      const fi = String(p.fi || '');
      if (alvo.t !== 'c' || !alvo.id || !/^[A-Za-z0-9_-]{1,80}$/.test(fi) || !I || !I.combatentes || !db()) return '';
      const l = I.combatentes().find(x => x.criaturaId === String(alvo.id) && !x.morto);
      if (!l) return '🗡 ' + String(alvo.n || 'a criatura').slice(0, 60) + ' não está na iniciativa (ou caiu): o alvo não mudou';
      //  🧱 (09/12/2026, ideia 21) a cobertura do alvo pelo mapa (p. 239): 'l' leve, 't' total
      const cob = p.cob === 'l' || p.cob === 't' ? p.cob : '';
      const reg = { l: String(l.id).slice(0, 60), c: String(alvo.id).slice(0, 80), n: String(l.nome || '').slice(0, 60), em: carimbo() };
      if (cob) reg.cob = cob;
      const ref = db().ref('mesas/' + sala() + '/alvos/' + fi);
      //  a MESMA criatura de novo é alguém que andou (só a cobertura mudou): o
      //  `em` fica — a escolha que o jogador fez à mão depois continua valendo
      ref.once('value').then(snap => {
        const v = snap.val();
        if (v && v.l === reg.l && typeof v.em === 'number') reg.em = v.em;
        //  as regras do banco ainda sem o `cob`: grava sem ele
        return ref.set(reg).catch(e => { if (!reg.cob) throw e; delete reg.cob; return ref.set(reg); });
      }).catch(e => console.warn('[owlbear] alvo:', e && e.message));
      const F = window.GA_Ficha, fx = F && F.grupo ? F.grupo().find(x => x.id === fi) : null;
      return '🗡 ' + String((fx && fx.nome) || 'a ficha do jogador').slice(0, 60) + ' mira ' + l.nome
        + (cob === 'l' ? ' · 🧱 cobertura leve (+5 na Defesa)' : cob === 't' ? ' · 🧱 cobertura total' : '');
    }
    //  📜 (03/12/2026) o resultado da área aplicada no Owlbear vira uma linha no
    //  log de rolagens da mesa (com o 🙈 do mestre ligado, fica só com ele)
    if (tipo === 'log') {
      const R = window.GA_Rolagens, texto = String(p.texto || '').slice(0, 500);
      if (!R || !R.publicar || !texto) return '';
      const TESTES = { fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' };
      const nome = String(p.nome || 'Área').slice(0, 60), autor = String(p.autor || '').slice(0, 40);
      const teste = Object.prototype.hasOwnProperty.call(TESTES, p.teste) ? TESTES[p.teste] : '';
      const r = R.publicar({ criatura: '✨ ' + nome + (autor ? ' (de ' + autor + ')' : ''), pericia: 'área no mapa' + (teste ? ' · ' + teste : ''),
        formula: esc(texto), tipo: 'chat', doMapa: true });
      return r === 'ok' ? '📜 ' + nome + ': resultado no log da mesa' : r === 'escondida' ? '📜 ' + nome + ': no log escondido (🙈)' : '';
    }
    //  🔥 A MAGIA DA FICHA CAIU NO MAPA (03/12/2026, ideia 3): o PM sai agora
    //  (mirar e desistir não custa nada) e a sustentada vira a linha ✋ ligada à
    //  área (`rq`), para o Largar tirá-la. Quem pede é o fundo do mestre, uma vez
    //  por área. A ficha do mestre aplica aqui; a do jogador, pelo disparo.
    //  🐉 (08/12/2026) o 🎯/💥/🎲 do cartão da criatura: quem rola é o card dela
    //  (com a situação e a distinção somadas), e a rolagem vai ao log da mesa.
    //  `ct`: o alvo selecionado no mapa — com a Defesa dele, o ataque já diz se acertou.
    if (tipo === 'rolar') {
      const C = window.GA_Combates;
      if (alvo.t !== 'c' || !C || !C.rolarDoMapa) return '';
      const k = ['atq', 'dano', 'teste'].indexOf(p.rk) >= 0 ? p.rk : '';
      if (!k) return '';
      let contra = null, fAlvo = null, crAlvo = null;
      const ct = String(p.ct || ''), F = window.GA_Ficha;
      //  🐾 (16/12/2026, ideia 59) o capanga não rola ataque: o 💥 dele com alvo já vai ao alvo
      const semAtaque = k === 'dano' && p.ap === true && !!(C.ehCapanga && C.ehCapanga(String(alvo.id || '')));
      if (ct && (k === 'atq' || semAtaque)) {
        fAlvo = (F && F.grupo ? F.grupo() : []).find(x => x.id === ct) || null;
        if (fAlvo && typeof fAlvo.defesa === 'number') contra = { nome: String(fAlvo.nome || 'o alvo').slice(0, 60), defesa: fAlvo.defesa };
        else {
          fAlvo = null;
          crAlvo = (C.emCombate ? C.emCombate() : []).find(x => x.id === ct) || null;
          if (crAlvo && crAlvo.ficha && typeof crAlvo.ficha.defesa === 'number') contra = { nome: crAlvo.nome, defesa: crAlvo.ficha.defesa };
          else crAlvo = null;
        }
      }
      //  🧱 (09/12/2026, ideia 21) a cobertura do alvo pelo mapa (p. 239): a
      //  leve soma +5 na Defesa; a total vai como aviso (o mestre decide)
      const cob = k === 'atq' && (p.cob === 'l' || p.cob === 't') ? p.cob : '';
      if (contra && cob === 'l') contra = { nome: contra.nome, defesa: contra.defesa + 5, nota: '+5 de cobertura leve' };
      else if (contra && cob === 't') contra = { nome: contra.nome, defesa: contra.defesa, nota: '🧱 cobertura total: pelo livro, não podia ser atacado' };
      //  💥 (08/12/2026) "atacar e aplicar": acertou, o dano vai ao alvo — na
      //  ficha do jogador como sugestão (ele confere a RD), no card da criatura direto
      const ap = p.ap === true && !!contra && (k === 'atq' || semAtaque);
      const r = C.rolarDoMapa(String(alvo.id || ''), { k: k, i: Math.max(0, Math.min(30, Math.round(Number(p.ri) || 0))), s: String(p.rs || '').slice(0, 12), contra: contra, aplicar: ap });
      if (!r) return String(alvo.n || 'Criatura').slice(0, 60) + ': não deu para rolar (a ficha mudou?)';
      if (p.ap === true && (k === 'atq' || semAtaque) && !contra) return r.msg + ' — 💥 sem a Defesa do alvo no Grifos: o dano fica à mão';
      if (!ap || !r.danos) return r.msg;
      const porQueAtq = (String(alvo.n || 'Criatura').slice(0, 30) + ' · ' + String(r.ataque || 'ataque').slice(0, 28)).slice(0, 60);
      const feitos = r.danos.filter(d => d.valor > 0).map(d => {
        const acao = { porQue: porQueAtq, dano: d.valor };
        if (d.tipo) acao.tipoDano = String(d.tipo).slice(0, 30);
        if (fAlvo) return mandarParaFicha(F, fAlvo, acao);
        const m = C.aplicar ? C.aplicar(ct, acao) : '';
        return m ? crAlvo.nome + ': ' + m : '';
      }).filter(Boolean);
      return r.msg + (feitos.length ? ' · ' + feitos.join(' · ') : '');
    }
    if (tipo === 'gasto') {
      //  🔥 (04/12/2026) a área da CRIATURA caiu: o PM sai do card dela
      if (alvo.t === 'c') {
        const C = window.GA_Combates, pmC = Math.max(0, Math.min(999, Math.round(Number(p.valor) || 0)));
        const cid = String(alvo.id || ''), hab = String(p.nome || 'área').slice(0, 60);
        if (!C || !C.aplicar) return '';
        //  ⟳ (12/12/2026, ideia 51) `tirar`: o mestre recarregou a habilidade pelo
        //  mapa; sem ele, a área que caiu (ou o ✓ do cartão 🐉) marca o uso dela
        const m = p.tirar === true ? (C.recarregarPeloNome ? C.recarregarPeloNome(cid, hab) : '')
          : [pmC ? C.aplicar(cid, { gastaPm: pmC, porQue: hab }) : '', C.usarPeloNome ? C.usarPeloNome(cid, hab) : ''].filter(Boolean).join(' · ');
        if (!m && pmC) return avisarMapa(hab + ': não deu para tirar ' + pmC + ' PM de ' + String(alvo.n || 'a criatura').slice(0, 60) + ' (ela não está no Painel de combate)');
        return m ? String(alvo.n || 'Criatura').slice(0, 60) + ': ' + m : '';
      }
      const F = window.GA_Ficha;
      const pm = Math.max(0, Math.min(999, Math.round(Number(p.valor) || 0)));
      const nome = String(p.nome || 'Magia').slice(0, 60);
      const rq = /^[A-Za-z0-9_-]{1,40}$/.test(String(p.rq || '')) ? String(p.rq) : '';
      const f = fichaDoGasto(alvo, rq);
      if (!f) return alvo.t !== 'f' ? '' : pm ? avisarMapa(nome + ': não deu para tirar ' + pm + ' PM de ' + String(alvo.n || 'a ficha').slice(0, 60) + ' (a ficha não está ativa nesta mesa). Desconte à mão')
        : String(alvo.n || 'a ficha').slice(0, 60) + ': a ficha não está ativa nesta mesa';
      const acao = { porQue: (nome + ' (mapa)').slice(0, 60), magia: nome };
      if (pm) acao.gastaPm = pm;
      if (p.sust === true && rq) acao.sustenta = { n: nome, ow: rq };
      //  ✋ a área da sustentada saiu do mapa: a linha sai da ficha (o PM não volta)
      if (p.tirar === true && rq) { delete acao.gastaPm; delete acao.sustenta; acao.larga = { ow: rq }; }
      if (!acao.gastaPm && !acao.sustenta && !acao.larga) return '';
      if (f.minha && F.ehDaqui && F.ehDaqui(f.id)) { const m = F.aplicarDeFora(f.id, acao); return m ? f.nome + ': ' + m : ''; }
      const id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      db().ref('mesas/' + sala() + '/disparos/' + f.dono + '/' + id).set({
        tipo: 'aplicar', de: meuUid(), deNome: meuNome().slice(0, 80), em: carimbo(), lote: 'owlbear',
        fichaId: f.id, fichaNome: String(f.nome || '').slice(0, 80), acao: acao,
      }).catch(e => console.warn('[owlbear] gasto:', e && e.message));
      return f.nome + ': ' + (acao.larga ? '✋ ' + nome + ' saiu do mapa — largada na ficha' : pm ? '−' + pm + ' PM (' + nome + ')' : '✋ ' + nome) + (acao.larga ? '' : ' — a ficha dele desconta');
    }
    //  ⚔ montar a iniciativa do Owlbear: a mesma montagem do botão do Grifos
    if (tipo === 'montar') {
      if (!(I && I.podePassar && I.podePassar())) return 'a iniciativa não está com você';
      if (I.quantas && I.quantas()) return 'já há combate na iniciativa';
      I.abrir(); return '⚔ montou a iniciativa';
    }
    if (tipo === 'passar') {
      if (!(I && I.podePassar && I.podePassar())) return 'a iniciativa não está com você';
      I.passar(); return '▶ passou a vez';
    }
    const n = v => Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
    const porQue = String(p.porQue || '').slice(0, 60);
    const nomeAlvo = String(alvo.n || '').slice(0, 60);
    if (alvo.t === 'c') {
      const C = window.GA_Combates;
      if (!C || !C.aplicar) return '';
      //  a criatura do card não guarda PV temporário: o mestre anota à mão
      if (tipo === 'temp') return nomeAlvo + ': +' + n(p.valor) + ' PV temporários — a criatura não guarda PV temporário no card; anote à mão';
      if (tipo === 'teste') return '';      // a criatura o mestre rola no próprio Owlbear
      const acao = { porQue };
      if (tipo === 'dano') { acao.dano = n(p.valor); if (p.tipoDano) acao.tipoDano = String(p.tipoDano).slice(0, 30); }
      else if (tipo === 'cura') acao.cura = n(p.valor);
      else if (tipo === 'cond') { acao.condicao = String(p.cond || '').slice(0, 40); acao.tirar = !!p.tirar; }
      else if (tipo === 'desloc') acao.desloc = n(p.valor);
      const m = C.aplicar(String(alvo.id || ''), acao);
      return m ? nomeAlvo + ': ' + m : '';
    }
    if (alvo.t === 'f') {
      const F = window.GA_Ficha;
      const f = (F && F.grupo ? F.grupo() : []).find(x => x.id === alvo.id);
      if (!f) return nomeAlvo + ': a ficha não está ativa nesta mesa';
      //  🎯 O TESTE DE RESISTÊNCIA DA ÁREA (⚡ resolver do Owlbear, 02/12/2026):
      //  o jogador recebe o pop-up de sempre (js/disparos.js) com a CD de quem
      //  lançou, à vista; rola com o bônus da ficha dele, e a própria ficha
      //  aplica o que vier — falhou: tudo (e a condição); passou: metade do
      //  dano (ou nada). O dano chega como SUGESTÃO: ele confere RD antes.
      if (tipo === 'teste') {
        const TESTES = { fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' };
        const chaveT = Object.prototype.hasOwnProperty.call(TESTES, p.teste) ? p.teste : '';
        if (!chaveT) return '';
        const cd = Math.max(1, Math.min(99, Math.round(Number(p.cd) || 0)));
        const dano = n(p.valor), metade = p.passou === 'nada' ? 0 : Math.floor(dano / 2);
        const tipoDano = String(p.tipoDano || '').slice(0, 30), cond = String(p.cond || '').slice(0, 40);
        const deTxt = (dano ? dano + ' de dano' + (tipoDano ? ' de ' + tipoDano : '') : '') + (cond ? (dano ? ' e ' : '') + cond : '');
        const passaTxt = dano ? (metade ? 'passou: ' + metade : 'passou: nada') : 'passou: sem ' + cond;
        const se = (d, c) => { const o = {}; if (d) { o.dano = d; if (tipoDano) o.tipoDano = tipoDano; } if (c) o.condicao = c; return Object.keys(o).length ? o : null; };
        const disp = {
          tipo: 'rolagem', de: meuUid(), deNome: meuNome().slice(0, 80), em: carimbo(),
          lote: 'ow' + String(p.lote || Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40),
          fichaId: f.id, fichaNome: String(f.nome || '').slice(0, 80),
          alvo: { tipo: 'pericia', chave: chaveT, rotulo: TESTES[chaveT] }, cd: cd,
          motivo: ((porQue || 'Área do mapa') + ' — falhou: ' + (deTxt || 'o efeito') + ' · ' + passaTxt).slice(0, 160),
          porQue: (porQue || 'pelo Owlbear').slice(0, 60),
        };
        const sf = se(dano, cond), sp = se(metade, '');
        if (sf) disp.seFalhar = sf;
        if (sp) disp.sePassar = sp;
        const idT = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
        db().ref('mesas/' + sala() + '/disparos/' + f.dono + '/' + idT).set(disp)
          //  ⚡ (15/12/2026, ideia 36) os aliados com reação ficam sabendo do teste
          .then(() => { const G = window.GA_Disparos; if (G && G.avisarTeste) G.avisarTeste({ uid: f.dono, fichaId: f.id, fichaNome: f.nome, id: idT, tipo: 'pericia', chave: chaveT, cd: cd, lote: disp.lote }); })
          .catch(e => console.warn('[owlbear] teste:', e && e.message));
        return f.nome + ': 🎯 ' + TESTES[chaveT] + ' CD ' + cd + ' — o jogador rola na ficha';
      }
      const acao = { porQue: porQue || 'pelo Owlbear' };
      if (tipo === 'dano') { acao.dano = n(p.valor); if (p.tipoDano) acao.tipoDano = String(p.tipoDano).slice(0, 30); }
      else if (tipo === 'cura') acao.cura = n(p.valor);
      else if (tipo === 'cond') { if (p.tirar) acao.tirarCondicao = String(p.cond || '').slice(0, 40); else acao.condicao = String(p.cond || '').slice(0, 40); }
      //  🦶 +X m nesta cena: vira um ⚡ efeito de deslocamento na ficha (o jogador vê e desliga)
      else if (tipo === 'desloc') acao.efeito = { fonte: 'Deslocamento (mesa)', valor: n(p.valor), alcance: 'deslocamento', duracao: 'cena' };
      //  🛡 PV temporários da área: somam aos atuais e são os primeiros a sair (p. 105)
      else if (tipo === 'temp') acao.pvTemp = n(p.valor);
      else return '';
      return mandarParaFicha(F, f, acao);
    }
    return '';
  }
  //  a ficha do próprio mestre, aberta aqui: aplica direto. A do jogador: o
  //  disparo de sempre — a condição e a cura entram sozinhas; o dano chega
  //  como sugestão, e o jogador confere (RD, resistência) e aplica.
  function mandarParaFicha(F, f, acao) {
    if (f.minha && F.ehDaqui && F.ehDaqui(f.id)) { const m = F.aplicarDeFora(f.id, acao); return m ? f.nome + ': ' + m : ''; }
    const id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    db().ref('mesas/' + sala() + '/disparos/' + f.dono + '/' + id).set({
      tipo: 'aplicar', de: meuUid(), deNome: meuNome().slice(0, 80), em: carimbo(), lote: 'owlbear',
      fichaId: f.id, fichaNome: String(f.nome || '').slice(0, 80), acao: acao,
    }).catch(e => console.warn('[owlbear] disparo:', e && e.message));
    return f.nome + ': enviado ' + (acao.dano ? '(o jogador confere o dano' + (acao.tipoDano ? ' de ' + acao.tipoDano : '') + ')' : '');
  }

  // ═══ AS ESCUTAS ═══════════════════════════════════════════════════
  function desligarDeChave() {
    if (refVisto && cbVisto) try { refVisto.off('value', cbVisto); } catch (e) {}
    if (refPedidos && cbPedidos) try { refPedidos.off('value', cbPedidos); } catch (e) {}
    refVisto = cbVisto = refPedidos = cbPedidos = null; visto = null;
  }
  function ligarDaChave() {
    desligarDeChave();
    if (!ativo()) return;
    const b = db();
    refVisto = b.ref(base() + '/visto');
    cbVisto = refVisto.on('value', s => { visto = s.val(); pintarModal(); pintar(); }, () => {});
    refPedidos = b.ref(base() + '/pedidos');
    cbPedidos = refPedidos.on('value', s => { const v = s.val() || {}; Object.keys(v).forEach(id => tratar(id, v[id])); }, () => {});
  }
  function religar() {
    if (!mando()) {
      if (refChave && cbChave) try { refChave.off('value', cbChave); } catch (e) {}
      refChave = cbChave = null; salaChave = ''; chave = ''; desligarDeChave(); return;
    }
    if (salaChave === sala() && refChave) return;
    if (refChave && cbChave) try { refChave.off('value', cbChave); } catch (e) {}
    salaChave = sala();
    refChave = db().ref('mesas/' + sala() + '/owlbearChave');
    cbChave = refChave.on('value', s => {
      const v = s.val(), nova = typeof v === 'string' && /^[A-Za-z0-9]{20,40}$/.test(v) ? v : '';
      if (nova === chave) return;
      chave = nova; ultimo = ''; tratados.clear();
      marcarNaMesa();
      ligarDaChave(); agendar(); pintar(); pintarModal();
    }, e => { erro = recusa(e); pintarModal(); });
  }
  //  🎯 (02/12/2026) A mesa conta que joga no Owlbear (`meta/owlbear`, que todos
  //  leem): o cartão da magia das fichas ganha o 🎯 de mirar a área no mapa.
  //  Uma escrita por sala e por sessão, só com a ponte ligada.
  function marcarNaMesa() {
    if (!ativo() || marcadaEm === sala()) return;
    marcadaEm = sala();
    db().ref('mesas/' + sala() + '/meta/owlbear').set(true).catch(e => { marcadaEm = ''; console.warn('[owlbear] meta:', e && e.message); });
  }

  // ═══ LIGAR, TROCAR, DESLIGAR ═════════════════════════════════════
  function ativar() {
    if (!mando()) return;
    const nova = gerarChave();
    db().ref('mesas/' + sala() + '/owlbearChave').set(nova).catch(e => { erro = recusa(e); pintarModal(); });
  }
  function trocar() {
    if (!mando() || !chave) return;
    if (!window.confirm('Trocar o código da mesa?\n\nO Owlbear que usa o código de agora para de receber na hora; é preciso colar o novo na extensão.')) return;
    const patch = { owlbearChave: gerarChave() };
    patch['owlbear/' + chave] = null;
    db().ref('mesas/' + sala()).update(patch).catch(e => { erro = recusa(e); pintarModal(); });
  }
  function desligar() {
    if (!mando() || !chave) return;
    if (!window.confirm('Desligar o Owlbear desta mesa?\n\nO resumo some do banco e a extensão deixa de receber. Dá para ligar de novo depois (com um código novo).')) return;
    const patch = { owlbearChave: null };
    patch['owlbear/' + chave] = null;
    patch['meta/owlbear'] = null;   // o 🎯 some dos cartões de magia
    marcadaEm = '';
    db().ref('mesas/' + sala()).update(patch).catch(e => { erro = recusa(e); pintarModal(); });
  }
  function copiar(txt, botaoEl) {
    const ok = () => { if (botaoEl) { const t = botaoEl.textContent; botaoEl.textContent = '✓ Copiado'; setTimeout(() => { botaoEl.textContent = t; }, 1600); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, () => window.prompt('Copie:', txt));
    else window.prompt('Copie:', txt);
  }

  // ═══ A ABA 🦉 OWLBEAR ════════════════════════════════════════════
  function estadoVisto() {
    if (!visto || typeof visto.em !== 'number') return { ok: false, txt: 'O Owlbear ainda não se ligou com este código.' };
    const s = Math.max(0, Math.round((Date.now() - visto.em) / 1000));
    const quando = s < 60 ? 'agora' : s < 3600 ? 'há ' + Math.round(s / 60) + ' min' : 'há ' + Math.round(s / 3600) + ' h';
    return { ok: s < 90, txt: (s < 90 ? 'Conectado ' : 'Visto ') + quando + (visto.quem ? ' — ' + String(visto.quem).slice(0, 40) : '') };
  }
  function contagem() {
    let r = null; try { r = ultimo ? JSON.parse(ultimo) : null; } catch (e) {}
    if (!r) return '';
    const nf = Object.keys(r.fichas || {}).length, nc = Object.keys(r.criaturas || {}).length;
    const vez = r.ini && r.ini.vez ? ' · vez de <strong>' + esc(r.ini.vez.n) + '</strong>' : '';
    return nf + (nf === 1 ? ' personagem' : ' personagens') + ', ' + nc + (nc === 1 ? ' criatura' : ' criaturas') + vez;
  }
  function htmlModal() {
    if (!mando()) return '<p class="ow-p">Entre na mesa como mestre (ou auxiliar) para ligar o Owlbear.</p>';
    const v = estadoVisto();
    const passo = (n, t) => '<li class="ow-passo"><span class="ow-n">' + n + '</span><div>' + t + '</div></li>';
    if (!chave) {
      return `<div class="ow-intro">
        <p class="ow-p"><strong>Leve a mesa do Grifos para o mapa do Owlbear.</strong> Você liga cada token à ficha (ou à criatura) e o Owlbear passa a mostrar, <strong>só para você</strong>, o PV e as condições em cima de cada um — e para todos, a <strong>auréola amarela</strong> em quem está na vez, com o alcance de deslocamento na grade do próprio mapa.</p>
        <p class="ow-p ow-sutil">Os jogadores não veem número de PV de ninguém: nem das criaturas, nem dos outros personagens.</p>
        <button type="button" class="ga-btn-principal" data-ow="ativar">🦉 Ligar ao Owlbear</button>
        ${erro ? '<p class="ow-erro" role="alert">' + esc(erro) + '</p>' : ''}
      </div>`;
    }
    const cod = codigo(), oculto = cod.replace(/[.].*$/, '.') + '•'.repeat(12);
    return `<div class="ow-estado ${v.ok ? 'ow-estado--ok' : ''}" role="status"><span class="ow-luz" aria-hidden="true"></span>
        <div><strong>${esc(v.txt)}</strong><br><span class="ow-sutil">Publicando: ${contagem() || 'aguardando a mesa…'}</span></div></div>
      ${erro ? '<p class="ow-erro" role="alert">' + esc(erro) + '</p>' : ''}
      <ol class="ow-passos">
        ${passo(1, `<strong>Instale a extensão</strong> (uma vez só): no Owlbear, Perfil → Extensions → <em>Manage</em> → <strong>+</strong> e cole:
          <div class="ow-linha"><code class="ow-cod">${esc(MANIFEST())}</code><button type="button" class="ga-btn-sec" data-ow="copiar-link">Copiar</button></div>`)}
        ${passo(2, `<strong>Ligue na sala</strong>: Perfil → o lápis da sala → Extensões → ligue <em>Grifos Alados</em>. Os jogadores recebem sozinhos, sem instalar nada.`)}
        ${passo(3, `<strong>Cole o código da mesa</strong> no botão <em>Grifos Alados</em> do Owlbear (o escudo dourado, no alto à esquerda):
          <div class="ow-linha"><code class="ow-cod">${esc(mostrarCodigo ? cod : oculto)}</code>
          <button type="button" class="ga-btn-sec" data-ow="ver">${mostrarCodigo ? '🙈 Esconder' : '👁 Mostrar'}</button>
          <button type="button" class="ga-btn-principal" data-ow="copiar-cod">Copiar o código</button></div>
          <p class="ow-sutil">O código abre o PV de todo mundo: <strong>é só seu</strong>, não mande para os jogadores.</p>`)}
      </ol>
      <details class="ow-mais"><summary>O que acontece lá</summary>
        <ul class="ow-lista">
          <li>Nada liga sozinho pelo nome: no Owlbear você <strong>liga cada token</strong> (botão direito → Grifos Alados). O nome parecido só vira sugestão, e você confirma.</li>
          <li>Na vez de cada um: <strong>auréola amarela</strong>, a sua câmera vai até o token, e o alcance de deslocamento aparece pela grade e pela régua do mapa — o de <strong>agora</strong>, com as condições (Lento, Caído, Agarrado…) e os ⚡ de deslocamento da ficha, e o dobro mais apagado.</li>
          <li>Dano, cura e condição pelo token: a criatura muda aqui; o personagem recebe o disparo de sempre (o dano chega como sugestão e o jogador confere).</li>
          <li><strong>🦶 + metros nesta cena</strong> pelo token (Velocidade, uma bênção): no personagem vira um ⚡ de deslocamento de Cena, que o jogador vê e o 🧹 limpa no fim; na criatura, muda o deslocamento atual do card.</li>
          <li><strong>✨ Áreas de magia</strong> (escudo dourado → Pôr uma área): o círculo, quadrado, cone ou linha sai em metros, com o nome escrito. Ligada a um 🔆 efeito em área, quem está dentro vira o alvo dele — e o ⚡ que o jogador puxou liga e desliga sozinho quando ele entra e sai.</li>
          <li><strong>🎯 Magia de área pela ficha</strong>: com o Owlbear ligado, o cartão de cada magia de área ganha um 🎯. O clique manda a área do livro (o raio, o alcance, o teste), o dano com os aprimoramentos ligados e a CD da ficha; no Owlbear de quem lançou a mira começa sozinha, saindo do token dele, e o círculo não passa do <strong>📏 alcance</strong> (curto 9 m, médio 30 m, longo 90 m). Cada jogador diz uma vez, no painel de lá, qual personagem é o dele (🙋).</li>
          <li>Ao aplicar uma área (⚡ resolver), o teste das criaturas já chega rolado, e quem pôs a área recebe o resultado: quem passou ou falhou, o dano e a condição — nunca o PV.</li>
          <li><strong>🧱 Paredes da névoa</strong>: com o <em>Dynamic Fog</em> do Owlbear (ou outra névoa que use as paredes dele) ligado na sala, a área para na parede — quem está atrás fica de fora e o pedaço tapado aparece escurecido — e o ataque pelo mapa vê a <strong>cobertura</strong>: a leve soma +5 na Defesa do alvo; a total avisa que ele nem podia ser atacado. Desenhe as paredes uma vez, na névoa: as duas extensões usam.</li>
          <li>Deixe esta aba do Grifos aberta enquanto joga (pode ficar em segundo plano): é ela que manda os números.</li>
          <li>Antes de desligar a extensão numa sala, marque <em>⏸ Pausar os desenhos</em> nas opções do Owlbear: o que ela desenhou fica travado no mapa, e sem ela ninguém apaga.</li>
        </ul>
      </details>
      ${log.length ? '<div class="ow-log"><strong>Do Owlbear agora há pouco</strong><ul>' + log.map(l => '<li>' + esc(l.msg) + '</li>').join('') + '</ul></div>' : ''}
      <div class="ow-fim"><button type="button" class="ga-btn-sec" data-ow="trocar">🔁 Trocar o código</button>
        <button type="button" class="ga-btn-sec ow-desligar" data-ow="desligar">Desligar o Owlbear</button></div>`;
  }
  function pintarModal() {
    if (!modal || !modal.isConnected) return;
    const c = modal.querySelector('[data-ow-corpo]');
    if (!c) return;
    const h = htmlModal(), a = document.activeElement;
    //  quem está digitando num campo daqui não perde o que escreveu; botão com foco não segura nada
    if (c._h === h || (c.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    c._h = h; c.innerHTML = h;
  }
  function abrir() {
    modal = window.GA_abrirModal('<div class="ga-modal-cab"><span>🦉 Owlbear</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div><div class="ow-corpo" data-ow-corpo></div>');
    modal.querySelector('.ga-modal').classList.add('ow-aba');
    modal.addEventListener('click', e => {
      const b = e.target.closest('[data-ow]'); if (!b) return;
      const a = b.dataset.ow;
      if (a === 'ativar') ativar();
      else if (a === 'copiar-link') copiar(MANIFEST(), b);
      else if (a === 'copiar-cod') copiar(codigo(), b);
      else if (a === 'ver') { mostrarCodigo = !mostrarCodigo; const c = modal.querySelector('[data-ow-corpo]'); c._h = ''; pintarModal(); }
      else if (a === 'trocar') trocar();
      else if (a === 'desligar') desligar();
    });
    pintarModal();
  }
  //  o lançador mora na coluna da mesa; a doca o veste de aba
  function pintar() {
    const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : null;
    if (!col) return;
    if (!mando()) { if (botao) botao.remove(); return; }
    if (!botao) { botao = document.createElement('button'); botao.type = 'button'; botao.id = 'gaOwlbear'; botao.className = 'ga-lanc'; botao.addEventListener('click', abrir); }
    const on = chave && estadoVisto().ok;
    const h = '<span class="ga-lanc-ico" aria-hidden="true">🦉</span><span class="ga-lanc-tit">Owlbear</span>' + (on ? '<span class="ga-lanc-selo" title="Conectado">●</span>' : '');
    if (botao._h !== h) { botao._h = h; botao.innerHTML = h; }
    if (!botao.parentNode) col.appendChild(botao);
  }

  function init() {
    if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(m => { mesa = m || {}; religar(); pintar(); agendar(); });
    //  (03/12/2026) a ficha avisa por `aoMudar` — `escutar` não existe lá: até aqui
    //  quem levava a mudança ao Owlbear era só a rede de segurança de 5 s
    const F0 = window.GA_Ficha, ouvirFicha = F0 && (F0.aoMudar || F0.escutar);
    if (ouvirFicha) ouvirFicha(agendar);
    if (window.GA_Iniciativa && window.GA_Iniciativa.aoMudar) window.GA_Iniciativa.aoMudar(agendar);
    if (window.GA_Combates && window.GA_Combates.aoMudar) window.GA_Combates.aoMudar(agendar);
    if (window.GA_FichasAtivas && window.GA_FichasAtivas.aoMudar) window.GA_FichasAtivas.aoMudar(agendar);
    if (window.GA_EfeitosArea && window.GA_EfeitosArea.aoMudar) window.GA_EfeitosArea.aoMudar(agendar);
    if (window.GA_Rolagens && window.GA_Rolagens.aoMudar) window.GA_Rolagens.aoMudar(agendar);   // 🎲 rolou: o Owlbear avisa
    setInterval(agendar, 5000);                     // rede de segurança: só grava se mudou
    setInterval(batimento, 60000);
    setInterval(() => { pintar(); pintarModal(); }, 15000);   // o "visto há…" envelhece
  }
  window.GA_Owlbear = { abrir: abrir, _resumo: resumo, _executar: executar, codigo: codigo };
  if (document.readyState === 'complete') init(); else document.addEventListener('DOMContentLoaded', init);
})();
