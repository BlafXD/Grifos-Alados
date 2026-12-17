// ═══════════════════════════════════════════════════════════════════
//  EFEITOS-AREA.JS — o "lembrete guiado" dos efeitos em área na mesa
//  Carregado nas DUAS páginas, depois de iniciativa.js e ficha.js.
//
//  O QUE RESOLVE (pedido dele, 30/09/2026). Quando alguém lança uma magia
//  ou poder de ÁREA (Oração, Consagrar, Bênção…), marca quem está na área
//  e o efeito aparece na FICHA de cada afetado: "🔆 você está sob «Oração»
//  (de Aria): +1 em ataque, testes e resistência". Aliados recebem o bônus;
//  inimigos na área recebem o efeito CONTRÁRIO (Oração dá +1 aos aliados e
//  −2 aos inimigos). O jogador pode marcar até os NPCs que o mestre controla.
//
//  Nasceu como "LEMBRETE GUIADO": o efeito é mostrado com todas as letras na
//  ficha de quem recebe, e as partes "por turno" entram no aviso de início de
//  turno que já existe. Desde 12/12/2026 (ideia 49, pedido dele: "já contar os
//  benefícios automáticos") o número escrito no texto ("+2 na Defesa") também
//  ENTRA na conta: quem o lê é D.lerEfeito (js/ficha-data.js), a ficha de cada
//  um soma no aparelho do dono e o card da criatura no do mestre. O que o
//  leitor não entende por inteiro continua só lembrete.
//
//  ONDE MORA. Dentro de uma mesa → `mesas/<sala>/efeitosArea` no Firebase,
//  que TODO membro lê (o nó da mesa é de leitura pública). Fora de mesa (o
//  mestre jogando offline) → no localStorage deste navegador.
//
//  QUEM ESCREVE. O mestre escreve pela regra que já existe (`.write` do nó
//  da mesa é dele). O JOGADOR precisa de uma regra nova, pequena, no
//  console — está escrita em docs/efeitos-em-area.md. Sem ela, criar como
//  jogador dá "permission denied", que o módulo traduz num recado na tela.
//
//  QUEM CONSOME. A ficha (js/ficha.js) pergunta `paraFicha(f)` os efeitos
//  que miram AQUELA ficha e desenha o aviso; e registra `aoMudar` para
//  redesenhar quando a mesa muda. A lista de ALVOS do seletor vem do
//  GA_Iniciativa.combatentes() (a lista de combate).
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  const esc = window.GA_esc || (s => String(s == null ? '' : s));
  const semAcento = window.GA_semAcento || (s => String(s || '').toLowerCase());

  let mesa = null;                 // último estado do GA_Mesa
  let efeitos = {};                // id → efeito
  let ref = null, cb = null, salaLigada = '';
  let ouvintes = [];               // quem redesenha quando isto muda
  let ultimoErro = '';
  //  DE ONDE a lista de agora já foi lida ('' = ainda não chegou; '@local' =
  //  deste navegador; ou o id da mesa). Quem liga/desliga coisas pela lista
  //  (o ⚡ da ficha) espera ela chegar — senão "ninguém na área" no meio da
  //  carga desligaria tudo e ligaria de novo a cada F5.
  let lidoDe = '';

  const LOCAL_KEY = 'grifosAlados.efeitosAreaLocal';

  // ── CONDIÇÃO PRONTA — o disparador do mestre (12/11/2026) ────────
  //  Preenche o formulário num clique com a Lista de Condições do T20
  //  (GA_CONDICOES, texto integral) e marca os JOGADORES como ⚔ inimigo
  //  (quem sofre); o mestre ajusta os alvos depois.
  //  REFORMA DE 25/11/2026 (pedido dele): saíram os três efeitos fixos
  //  (Oração, Bênção, Perdição — eram só exemplo e prendiam o painel a eles);
  //  no lugar, o campo "✨ Magia?" com as 254 magias do livro ou o que ele
  //  escrever. E a condição pronta NÃO preenche mais a duração ("cena"):
  //  quem decide quanto dura é o mestre.
  function catalogoCondicoes() {
    const C = window.GA_CONDICOES;
    if (!C || !Array.isArray(C.LISTA)) return [];
    return C.LISTA.map(c => ({ nome: c.nome, lado: 'contra', contra: c.texto, tipo: c.tipo || '' }));
  }
  //  O que o livro diz da magia escolhida, numa linha (só para consulta).
  function resumoMagia(m) {
    return [m.tipo && m.circulo ? m.tipo + ' ' + m.circulo + 'º círculo' : '',
            m.execucao ? 'execução: ' + m.execucao : '',
            m.alcance ? 'alcance: ' + m.alcance : '',
            m.duracao ? 'duração no livro: ' + m.duracao : ''].filter(Boolean).join(' · ');
  }

  function db() { return window.GA_Mesa ? window.GA_Mesa.db() : null; }
  function est() { return (window.GA_Mesa && window.GA_Mesa.estado) ? window.GA_Mesa.estado() : null; }
  function naMesa() { const e = est(); return !!(e && e.souMembro && e.mesaId); }
  function podeEscrever() { const e = est(); return !!(e && e.escreve); }
  function meuUid() { const e = est(); return (e && e.usuario) ? e.usuario.uid : ''; }
  //  🔒 (09/12/2026, LGPD) sem nome na conta Google, vai só o que vem antes do @: o e-mail inteiro não sai deste aparelho
  function meuNome() {
    const e = est();
    return (e && e.usuario && (e.usuario.displayName || String(e.usuario.email || '').split('@')[0])) || '';
  }
  //  ± o número no texto (js/ficha-data.js). Sem ele, o efeito é só lembrete.
  const FD = () => window.GA_FichaData || {};
  const lerMods = (texto, quem) => (FD().lerEfeito ? FD().lerEfeito(texto, quem) : []);
  const textoDosMods = mods => (FD().textoDoEfeito ? FD().textoDoEfeito(mods) : '');
  //  ✨ é efeito de MAGIA? Magias não se acumulam entre si (Tormenta20 p. 228);
  //  `soma`: a que o livro diz que se acumula. Pelo campo "✨ Magia?" ou pelo nome.
  function daMagia(ef) {
    const n = semAcento(String((ef && (ef.magia || ef.nome)) || '')).trim().toLowerCase();
    if (!n) return null;
    const T = window.GA_MAGIAS_EFEITO || {}, k = Object.keys(T).find(id => semAcento(T[id].n).toLowerCase() === n);
    if (k) return { soma: !!T[k].soma, arm: !!T[k].arm };
    return ef.magia || (Array.isArray(window.GA_MAGIAS) && window.GA_MAGIAS.some(m => semAcento(m.nome).toLowerCase() === n)) ? { soma: false } : null;
  }
  //  o por turno escrito no texto do lado dele ("3d8+3 PV por turno"), quando o
  //  efeito não trouxe os campos próprios (a área que veio do mapa)
  function porTurnoDe(ef, texto) {
    if (ef.porTurno) return { porTurno: ef.porTurno, porTurnoTipo: ef.porTurnoTipo || '' };
    const t = FD().porTurnoDoTexto ? FD().porTurnoDoTexto(texto) : null;
    return { porTurno: t ? t.dado : '', porTurnoTipo: t ? t.tipo : '' };
  }
  function novoId() { return 'ea' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function avisar() { ouvintes.forEach(fn => { try { fn(); } catch (e) {} }); }

  // ── ONDE OS EFEITOS MORAM ────────────────────────────────────────
  function base() { const e = est(); return 'mesas/' + e.mesaId + '/efeitosArea'; }
  function salvarLocal() {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(efeitos)); } catch (e) {}
  }
  function carregarLocal() {
    try { efeitos = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}') || {}; }
    catch (e) { efeitos = {}; }
  }

  // ── ASSINATURA ───────────────────────────────────────────────────
  function desligar() {
    if (ref && cb) { try { ref.off('value', cb); } catch (e) {} }
    ref = null; cb = null; salaLigada = '';
  }
  function assinar() {
    const b = db();
    if (!naMesa() || !b) {
      // fora de mesa: a lista é a deste navegador (o mestre offline)
      desligar();
      if (salaLigada !== '@local') { salaLigada = '@local'; carregarLocal(); lidoDe = '@local'; avisar(); }
      return;
    }
    const e = est();
    if (salaLigada === e.mesaId) return;
    desligar();
    salaLigada = e.mesaId;
    lidoDe = '';      // até o banco responder, a lista é de ninguém
    ref = b.ref(base());
    cb = ref.on('value', snap => {
      efeitos = snap.val() || {};
      lidoDe = e.mesaId;
      avisar();
    }, err => {
      ultimoErro = (err && err.message) || '';
      console.warn('[efeitos-area] leitura:', ultimoErro);
    });
  }

  // ── ESCRITA ──────────────────────────────────────────────────────
  //  No banco quando numa mesa; no localStorage quando o mestre joga
  //  offline. O "permission denied" (jogador sem a regra nova) vira recado.
  function gravar(id, efeito, aoTerminar) {
    if (naMesa()) {
      const b = db();
      if (!b) { if (aoTerminar) aoTerminar('sem conexão'); return; }
      b.ref(base() + '/' + id).set(efeito)
        .then(() => { if (aoTerminar) aoTerminar(null); })
        .catch(e => {
          ultimoErro = e && e.message;
          console.warn('[efeitos-area] gravar:', ultimoErro);
          if (aoTerminar) aoTerminar(traduzErro(ultimoErro));
        });
      return;
    }
    efeitos[id] = efeito; salvarLocal(); avisar();
    if (aoTerminar) aoTerminar(null);
  }
  function remover(id) {
    if (naMesa()) {
      const b = db();
      if (b) b.ref(base() + '/' + id).remove()
        .catch(e => console.warn('[efeitos-area] remover:', e && e.message));
      return;
    }
    delete efeitos[id]; salvarLocal(); avisar();
  }
  function traduzErro(msg) {
    if (/permission|denied/i.test(msg || '')) {
      return 'O banco recusou: como jogador, criar efeito em área precisa de uma regra ' +
             'nova no Firebase — peça ao mestre. O mestre já consegue criar.';
    }
    return 'Não deu para salvar o efeito: ' + (msg || 'erro desconhecido') + '.';
  }

  // ── CASAR EFEITO ↔ FICHA ─────────────────────────────────────────
  //  Um alvo guarda fichaId, uid e nome. A ficha bate por qualquer um —
  //  o mesmo espírito frouxo do fichaDaLinha da iniciativa.
  function alvoBate(alvo, f) {
    if (!alvo || !f) return false;
    if (alvo.criaturaId) return false;          // alvo que é criatura nunca é ficha, nem com o mesmo nome
    if (alvo.fichaId && alvo.fichaId === f.id) return true;
    const nf = semAcento(f.nome), nj = semAcento(f.jogador);
    const na = semAcento(alvo.nome);
    if (na && (na === nf || (nj && na === nj))) return true;
    if (alvo.uid && alvo.uid === meuUid() && na && na === nf) return true;
    return false;
  }
  //  Os efeitos que miram ESTA ficha, já resolvidos para o lado dela
  //  (aliado → o bônus; inimigo → o contrário).
  //  `soPeloId` (17/12/2026): a ficha é de OUTRA campanha (ou de nenhuma). Aí o
  //  nome igual não basta: só conta o efeito que mirou nela pelo id.
  function paraFicha(f, soPeloId) {
    if (!f) return [];
    const saida = [];
    Object.keys(efeitos).forEach(id => {
      const ef = efeitos[id];
      if (!ef || !ef.alvos) return;
      let rel = '';
      Object.keys(ef.alvos).forEach(k => {
        const a = ef.alvos[k];
        if (a && a.rel && (soPeloId ? !a.criaturaId && !!a.fichaId && a.fichaId === f.id : alvoBate(a, f))) rel = a.rel;
      });
      if (!rel) return;
      const texto = rel === 'inimigo' ? (ef.contrario || '') : (ef.bonus || '');
      const mg = daMagia(ef);
      saida.push({
        id: id, nome: ef.nome || 'efeito', de: ef.de || '', rel: rel,
        texto: texto, duracao: ef.duracao || '', magia: !!mg, soma: !!(mg && mg.soma), arm: !!(mg && mg.arm),
        // cura/dano por turno vale para qualquer um marcado (aliado ou
        // inimigo) — é uma zona que afeta quem está nela, não um bônus
        // de lado. Quem aplica é a PRÓPRIA ficha, no aviso do seu turno
        // (nunca escreve na ficha de outro — ver avisoDeTurno em ficha.js).
        ...porTurnoDe(ef, texto),
        souAutor: !!(ef.autorUid && ef.autorUid === meuUid()),
        criadoEm: ef.criadoEm || 0,
      });
    });
    return saida.sort((a, b) => (a.criadoEm || 0) - (b.criadoEm || 0));
  }

  //  Como o paraFicha, mas casando por NOME — para a CRIATURA, que não tem
  //  ficha para ler. As criaturas de uma cena têm nome único, e a iniciativa
  //  usa o mesmo nome, então o alvo marcado bate com o nome do card.
  //  🦉 O alvo marcado pelo MAPA (a área no Owlbear, 02/12/2026) leva o id da
  //  criatura: três goblins viram "Goblin 1, 2, 3" na iniciativa, mas o card
  //  de cada um se chama só "Goblin" — com o id, cada card acha o seu.
  function paraNome(nome, criaturaId) {
    if (!nome && !criaturaId) return [];
    const alvo = semAcento(String(nome || ''));
    const saida = [];
    Object.keys(efeitos).forEach(id => {
      const ef = efeitos[id];
      if (!ef || !ef.alvos) return;
      let rel = '';
      Object.keys(ef.alvos).forEach(k => {
        const a = ef.alvos[k];
        if (!a || !a.rel || a.fichaId) return;     // alvo que é ficha não é criatura
        const bate = a.criaturaId ? !!criaturaId && a.criaturaId === criaturaId : !!(a.nome && alvo && semAcento(String(a.nome)) === alvo);
        if (bate) rel = a.rel;
      });
      if (!rel) return;
      const texto = rel === 'inimigo' ? (ef.contrario || '') : (ef.bonus || ''), mg = daMagia(ef);
      saida.push({
        id: id, nome: ef.nome || 'efeito', de: ef.de || '', rel: rel,
        texto: texto, magia: !!mg, soma: !!(mg && mg.soma),
        duracao: ef.duracao || '', ...porTurnoDe(ef, texto),
        criadoEm: ef.criadoEm || 0,
      });
    });
    return saida.sort((a, b) => (a.criadoEm || 0) - (b.criadoEm || 0));
  }

  // ── O SELETOR / A OFICINA (o modal de criar) ─────────────────────
  //  (17/12/2026) sem combate, as fichas da campanha: dava para lançar, mas não
  //  para dizer em quem
  function combatentes() {
    try {
      const l = (window.GA_Iniciativa && window.GA_Iniciativa.combatentes) ? window.GA_Iniciativa.combatentes() : [];
      if (l.length) return l;
      const G = window.GA_Disparos;
      return (G && G.aliados ? G.aliados() : []).map(a => ({ id: 'f_' + a.fichaId, nome: a.nome, tipo: 'jogador', fichaId: a.fichaId, uid: a.uid || '', criaturaId: '', morto: false }));
    } catch (e) { return []; }
  }
  //  Casa um alvo SALVO de um efeito ao combatente de AGORA (por ficha,
  //  uid ou nome) — os ids da iniciativa mudam quando o combate é remontado.
  function relDoAlvoSalvo(c, orig) {
    const alvos = (orig && orig.alvos) || {};
    if (alvos[c.id] && alvos[c.id].rel) return alvos[c.id].rel;
    for (const k in alvos) {
      const a = alvos[k];
      if (!a || !a.rel) continue;
      if (c.fichaId && a.fichaId && c.fichaId === a.fichaId) return a.rel;
      if (c.criaturaId && a.criaturaId && c.criaturaId === a.criaturaId) return a.rel;
      if (c.uid && a.uid && c.uid === a.uid) return a.rel;
      if (c.nome && semAcento(c.nome) === semAcento(a.nome || '')) return a.rel;
    }
    return 'fora';
  }
  //  A faixa "ativos agora" no alto da janela (sem o que está sendo editado).
  function htmlAtivos(exceto) {
    const ids = Object.keys(efeitos).filter(id => id !== exceto && efeitos[id])
      .sort((a, b) => (efeitos[b].criadoEm || 0) - (efeitos[a].criadoEm || 0));
    if (!ids.length) return '';
    return '<p class="ea-ativos-tit">Ativos agora</p><div class="ea-ativos-lista">' + ids.map(id => {
      const e = efeitos[id], alvos = Object.values(e.alvos || {});
      const al = alvos.filter(a => a && a.rel === 'aliado').length, ini = alvos.filter(a => a && a.rel === 'inimigo').length;
      return '<span class="ea-ativo"><span class="ea-ativo-nome">🔆 ' + esc(e.nome || 'efeito') + '</span>' +
        '<small>' + (e.de ? 'de ' + esc(e.de) + ' · ' : '') + (al ? '🛡 ' + al + ' ' : '') + (ini ? '⚔ ' + ini : '') +
        (e.duracao ? ' · ' + esc(e.duracao) : '') + '</small>' +
        '<button type="button" class="ea-ativo-bt" data-ea-editar="' + esc(id) + '" title="Editar — remarcar quem entrou ou saiu">✎</button>' +
        '<button type="button" class="ea-ativo-bt ea-ativo-bt--x" data-ea-tirar="' + esc(id) + '" title="Encerrar para todos">✕</button></span>';
    }).join('') + '</div>';
  }

  //  🔆 A FAIXA DA COLUNA (27/11/2026, pedido dele): como a do 🎯
  //  Controlador — na coluna flutuante, abre a janela no meio da tela. Só
  //  aparece para quem manda na iniciativa (o botão saiu de dentro dela).
  let lanc = null;
  function pintarLancador() {
    const pode = !!(window.GA_Iniciativa && window.GA_Iniciativa.mando && window.GA_Iniciativa.mando());
    if (!pode) { if (lanc && lanc.parentNode) lanc.remove(); return; }
    if (!lanc) {
      lanc = document.createElement('button');
      lanc.type = 'button'; lanc.id = 'gaEfeitosLanc'; lanc.className = 'ga-lanc ga-lanc--efeito';
      lanc.title = 'Disparar um efeito em área (magia, poder ou condição) e marcar quem está sob ele';
      lanc.addEventListener('click', () => abrirCriar());
    }
    if (!lanc.parentNode) {
      const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : document.body;
      const rol = document.getElementById('gaRolagens');
      if (rol && rol.parentNode === col) col.insertBefore(lanc, rol); else col.appendChild(lanc);
    }
    const n = Object.keys(efeitos).length;
    const html = '<span class="ga-lanc-ico" aria-hidden="true">🔆</span><span class="ga-lanc-tit">Efeito / condição</span>' +
      (n ? '<span class="ga-lanc-selo" title="Efeitos ativos agora">' + n + '</span>' : '') +
      '<span class="ga-lanc-abre" aria-hidden="true">⤢</span>';
    if (lanc.innerHTML !== html) lanc.innerHTML = html;
  }
  ouvintes.push(pintarLancador);
  setInterval(pintarLancador, 2000);

  //  `f` = ficha de quem lança (opcional). `efeitoId` REABRE um efeito já
  //  ativo para editar — inclusive remarcar quem entrou/saiu da área (#2).
  //  ✨ `pronto` (12/12/2026, ideia 49): a magia do cartão da ficha chega já
  //  preenchida — nome, o que os aliados ganham e os inimigos sofrem (com os
  //  aprimoramentos ligados), a duração e quem costuma receber. Quem lança
  //  marca ou desmarca quem quiser; o 🔥 gasta o PM junto, e `aoCriar` avisa a
  //  ficha (a ✋ da sustentada nasce ligada a este efeito).
  function abrirCriar(f, efeitoId, jaEsperou, pronto) {
    if (!window.GA_abrirModal) return;
    //  📦 o "✨ Magia?" lista a base de magias, que chega depois da página
    //  (pacote "regras", 09/12/2026): espera UMA vez e abre
    if (!jaEsperou && window.GA_Pacotes && !window.GA_Pacotes.pronto('regras')) {
      return window.GA_Pacotes.depois('regras', () => abrirCriar(f, efeitoId, true, pronto));
    }
    const orig = (efeitoId && efeitos[efeitoId]) ? efeitos[efeitoId] : null;
    const editando = !!orig;
    const lista = combatentes();
    const deInicial = (orig && orig.de) || (f && f.nome) || meuNome() || 'alguém';
    const onIf = (c) => c ? ' ea-on' : '';

    const P = pronto && typeof pronto === 'object' ? pronto : null, marcar = (P && P.marcar) || {};
    const linhasAlvos = lista.length ? lista.map(c => {
      const ehQuemLanca = !!(f && ((c.fichaId && c.fichaId === f.id) || (semAcento(c.nome) === semAcento(f.nome))));
      //  a magia pronta: quem lança entra se ela o pega (o livro: «você e seus
      //  aliados»); os outros, pelo lado de costume (jogador aliado, criatura inimiga)
      const rel0 = editando ? relDoAlvoSalvo(c, orig)
        : P ? (ehQuemLanca ? (P.fora || !P.bonus ? 'fora' : 'aliado') : (c.tipo === 'jogador' ? marcar.jog : marcar.cri) || 'fora')
        : ehQuemLanca ? 'aliado' : 'fora';
      return `
        <div class="ea-alvo" data-id="${esc(c.id)}" data-nome="${esc(c.nome)}"
             data-ficha="${esc(c.fichaId)}" data-uid="${esc(c.uid)}" data-criatura="${esc(c.criaturaId || '')}" data-tipo="${esc(c.tipo)}">
          <span class="ea-alvo-nome">${c.tipo === 'jogador' ? '🧑 ' : '👹 '}${esc(c.nome)}</span>
          <span class="ea-alvo-rel">
            <button type="button" class="ea-rel ea-rel--fora${onIf(rel0 === 'fora')}" data-rel="fora">— fora</button>
            <button type="button" class="ea-rel ea-rel--aliado${onIf(rel0 === 'aliado')}" data-rel="aliado">🛡 aliado</button>
            <button type="button" class="ea-rel ea-rel--inimigo${onIf(rel0 === 'inimigo')}" data-rel="inimigo">⚔ inimigo</button>
          </span>
        </div>`;
    }).join('') : `<p class="ea-vazio">Nenhum combatente na lista de agora. Monte a iniciativa no
        Painel de combate (⚔) para escolher os alvos — ou crie o efeito assim mesmo e marque os
        alvos quando o combate começar.</p>`;

    //  As condições prontas (o índice no array é o `value` da opção, que o
    //  handler usa de volta) e a lista das magias do livro para o "✨ Magia?".
    const conds = catalogoCondicoes();
    const prontos = conds;
    const magias = Array.isArray(window.GA_MAGIAS) ? window.GA_MAGIAS : [];
    const magiaInicial = editando ? (orig.magia || '') : P ? String(P.magia || '') : '';

    const overlay = window.GA_abrirModal(`
      <div class="ga-modal-cab">
        <span>${editando ? '✎ Editar efeito' : '🔆 Efeitos e condições'}</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button>
      </div>
      <p class="ea-sub">${editando ? 'Mude o que quiser — inclusive quem entrou ou saiu da área.'
        : 'Uma magia, um poder ou uma condição: escolha o que é, o que faz e quem está sob ele. Aparece sozinho na ficha de cada afetado.'}</p>
      <div class="ea-ativos" id="eaAtivos">${htmlAtivos(efeitoId)}</div>
      <div class="ea-form">
       <div class="ea-grade">
        <div class="ea-col">
        <div class="ea-bloco">
          <p class="ea-bloco-tit"><span class="ea-num">1</span> O que é</p>
        <label class="ea-campo"><span>✨ Magia? <em>(opcional — escolha da lista ou escreva; vira o nome do efeito)</em></span>
          <input type="text" id="eaMagia" list="eaMagiasLista" value="${esc(magiaInicial)}" placeholder="digite ou escolha da lista" autocomplete="off">
          <datalist id="eaMagiasLista">${magias.map(m => `<option value="${esc(m.nome)}">`).join('')}</datalist>
          <small class="ea-magia-dica" id="eaMagiaDica" hidden></small></label>
        <div class="ea-campo">
          <span>🌀 Condição pronta <em>(opcional — um clique preenche o efeito e marca os jogadores)</em></span>
          <input type="search" id="eaCondBusca" class="ea-cond-busca" placeholder="🔍 procurar condição (ex.: chamas, medo, cego)" autocomplete="off">
          <div class="ea-conds" id="eaConds">${conds.map((p, i) => {
            const T = ((window.GA_CONDICOES && window.GA_CONDICOES.TIPOS) || []).find(x => x.chave === p.tipo);
            return `<button type="button" class="ea-cond" data-pronto="${i}" data-busca="${esc(semAcento(p.nome + ' ' + (T ? T.nome : '')))}"
              title="${esc(p.contra || '')}" style="--tipo:${T ? T.cor : 'var(--ink-faded)'}">${esc(p.nome)}${T ? '<small>' + esc(T.nome) + '</small>' : ''}</button>`;
          }).join('')}</div>
        </div>
        <label class="ea-campo"><span>Nome do efeito</span>
          <input type="text" id="eaNome" value="${esc(editando ? orig.nome : P ? String(P.nome || '') : (f && f._efeitoNome || ''))}" placeholder="o nome da magia ou do poder" autocomplete="off"></label>
        </div>
        <div class="ea-bloco">
          <p class="ea-bloco-tit"><span class="ea-num">2</span> O que faz</p>
        <div class="ea-campo ea-montar">
          <span>🔧 Montar o efeito <em>(opcional — escolha o quanto e o que afeta; preenche os campos abaixo)</em></span>
          <div class="ea-montar-linha">
            <span class="ea-montar-val">
              <button type="button" class="ea-mstep" data-mstep="-1" title="Diminuir">−</button>
              <input type="number" id="eaMval" value="0" step="1" inputmode="numeric" aria-label="Valor do efeito">
              <button type="button" class="ea-mstep" data-mstep="1" title="Aumentar">+</button>
            </span>
            <span class="ea-montar-chips">
              <button type="button" class="ea-chip" data-alc="pericias">Perícias</button>
              <button type="button" class="ea-chip" data-alc="ataquedano">Ataque e dano</button>
              <button type="button" class="ea-chip" data-alc="defesa">Defesa</button>
              <button type="button" class="ea-chip" data-alc="resist">Resistências</button>
            </span>
          </div>
        </div>
        <label class="ea-campo"><span>O que os aliados ganham</span>
          <input type="text" id="eaBonus" value="${esc(editando ? (orig.bonus || '') : P ? String(P.bonus || '') : (f && f._efeitoBonus || ''))}" placeholder="ex.: +1 em ataque e dano" autocomplete="off"></label>
        <label class="ea-campo"><span>O que os inimigos sofrem <em>(opcional — o efeito contrário)</em></span>
          <input type="text" id="eaContra" value="${esc(editando ? (orig.contrario || '') : P ? String(P.contra || '') : '')}" placeholder="ex.: −1 em ataque e dano" autocomplete="off"></label>
          <div class="ea-lado">
        <label class="ea-campo ea-campo--curto"><span>Duração <em>(opcional)</em></span>
          <input type="text" id="eaDur" value="${esc(editando ? (orig.duracao || '') : P ? String(P.duracao || '') : '')}" placeholder="ex.: 3 rodadas" autocomplete="off"></label>
        <div class="ea-campo">
          <span>Cura ou dano por turno <em>(opcional — vira um 🎲 no aviso de início de turno de quem recebe)</em></span>
          <div class="ea-turno-linha">
            <input type="text" id="eaPorTurno" value="${esc(editando ? (orig.porTurno || '') : '')}" placeholder="1d6" inputmode="text" autocomplete="off">
            <button type="button" class="ea-rel ea-rel--cura${onIf(editando && orig.porTurnoTipo === 'cura')}" data-turno-tipo="cura" title="Cura por turno">💚 cura</button>
            <button type="button" class="ea-rel ea-rel--dano${onIf(editando && orig.porTurnoTipo === 'dano')}" data-turno-tipo="dano" title="Dano por turno">💥 dano</button>
          </div>
        </div>
          </div>
        </div>
        </div>
        <div class="ea-col">
        <div class="ea-bloco ea-bloco--alvos">
          <p class="ea-bloco-tit"><span class="ea-num">3</span> Quem está na área</p>
        <p class="ea-de">De <strong>${esc(deInicial)}</strong></p>
        <div class="ea-alvos-cab">
          <span></span>
          ${lista.length ? `
            <span class="ea-marcar-todos">
              <button type="button" class="ea-rel-todos" data-marcar="aliado" title="Marca todo mundo da lista como aliado de uma vez">🛡 todos aliados</button>
              <button type="button" class="ea-rel-todos" data-marcar="inimigo" title="Marca todo mundo da lista como inimigo de uma vez">⚔ todos inimigos</button>
              <button type="button" class="ea-rel-todos" data-marcar="fora" title="Desmarca todo mundo">— todos fora</button>
            </span>` : ''}
        </div>
        <div class="ea-alvos" id="eaAlvos">${linhasAlvos}</div>
        </div>
        </div>
       </div>
        ${P && P.pm ? `<label class="ea-pagar"><input type="checkbox" id="eaPagar" checked>
          🔥 Gastar os ${Number(P.pm)} PM da magia na ficha de ${esc((f && f.nome) || 'quem lança')} ao criar
          <em>(desmarque se já gastou no 🔥 do cartão)</em></label>` : ''}
        <p class="ea-recado" id="eaRecado" hidden></p>
        <div class="ga-modal-acoes ea-pe">
          <button type="button" class="ga-btn-sec" data-ga-fechar>Cancelar</button>
          <button type="button" class="ga-btn-principal" id="eaCriar">${editando ? '💾 Salvar alterações' : '🔆 Criar efeito'}</button>
        </div>
      </div>`);

    const caixaEa = overlay.querySelector('.ga-modal');
    if (caixaEa) caixaEa.classList.add('ea-modal');

    // os três botões de relação por combatente (um aceso por vez)
    overlay.querySelectorAll('.ea-alvo').forEach(row => {
      row.querySelectorAll('.ea-rel').forEach(btn => {
        btn.addEventListener('click', () => {
          row.querySelectorAll('.ea-rel').forEach(b => b.classList.remove('ea-on'));
          btn.classList.add('ea-on');
        });
      });
    });
    // "marcar todos": o mesmo clique que ele daria em cada linha, só que
    // em todas de uma vez — pensado pra Oração em 9 combatentes sem
    // precisar clicar linha por linha. Não distingue jogador de criatura:
    // as duas entram igual, porque um NPC também pode ser aliado.
    overlay.querySelectorAll('.ea-rel-todos').forEach(btn => {
      btn.addEventListener('click', () => {
        const rel = btn.dataset.marcar;
        overlay.querySelectorAll('.ea-alvo').forEach(row => {
          row.querySelectorAll('.ea-rel').forEach(b => {
            b.classList.toggle('ea-on', b.dataset.rel === rel);
          });
        });
      });
    });
    // cura OU dano por turno — nunca os dois; clicar no já aceso desliga
    // (volta a ser "sem efeito por turno", o padrão)
    const turnoBtns = overlay.querySelectorAll('[data-turno-tipo]');
    turnoBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const jaOn = btn.classList.contains('ea-on');
        turnoBtns.forEach(b => b.classList.remove('ea-on'));
        if (!jaOn) btn.classList.add('ea-on');
      });
    });

    // o cardápio pronto: preenche nome/efeito/duração e já marca os
    // JOGADORES no lado padrão (buff → aliado; penalidade/condição →
    // inimigo). As criaturas ficam como estão — o mestre as marca à mão.
    //  ✨ MAGIA? — escolhida da lista (as 254 do livro) ou escrita à mão.
    //  Vira o nome do efeito enquanto o mestre não escrever outro nome, e a
    //  linha de baixo mostra o que o livro diz dela. A duração NÃO é
    //  preenchida: fica só citada ("duração no livro"), quem decide é ele.
    const campoMagia = overlay.querySelector('#eaMagia');
    const campoNome = overlay.querySelector('#eaNome');
    let nomeDaMagia = !!(magiaInicial && campoNome.value === magiaInicial);
    function aoEscolherMagia() {
      const txt = (campoMagia.value || '').trim();
      if (!campoNome.value.trim() || nomeDaMagia) { campoNome.value = txt; nomeDaMagia = !!txt; }
      const m = magias.find(x => semAcento(x.nome) === semAcento(txt));
      const dica = overlay.querySelector('#eaMagiaDica');
      dica.hidden = !m;
      dica.textContent = m ? '📖 ' + resumoMagia(m) : '';
    }
    if (campoMagia) {
      campoMagia.addEventListener('input', aoEscolherMagia);
      campoNome.addEventListener('input', () => { nomeDaMagia = false; });
      if (magiaInicial) aoEscolherMagia();
    }

    const busca = overlay.querySelector('#eaCondBusca');
    if (busca) busca.addEventListener('input', () => {
      const q = semAcento(busca.value.trim());
      overlay.querySelectorAll('.ea-cond').forEach(b => { b.hidden = !!q && b.dataset.busca.indexOf(q) < 0; });
    });
    overlay.querySelectorAll('.ea-cond').forEach(btn => btn.addEventListener('click', () => {
      const p = prontos[parseInt(btn.dataset.pronto, 10)];
      if (!p) return;
      overlay.querySelectorAll('.ea-cond').forEach(b => b.classList.toggle('ea-on', b === btn));
      overlay.querySelector('#eaNome').value = p.nome || '';
      nomeDaMagia = false;              // o nome agora é o da condição
      overlay.querySelector('#eaBonus').value = p.bonus || '';
      overlay.querySelector('#eaContra').value = p.contra || '';
      const relPad = p.lado === 'bonus' ? 'aliado' : 'inimigo';
      overlay.querySelectorAll('.ea-alvo').forEach(row => {
        if (row.dataset.tipo !== 'jogador') return;
        row.querySelectorAll('.ea-rel').forEach(b => b.classList.toggle('ea-on', b.dataset.rel === relPad));
      });
    }));

    //  os efeitos ATIVOS no alto: ✎ reabre aquele, ✕ encerra para todos;
    //  a faixa se redesenha sozinha quando a mesa muda
    overlay.querySelector('#eaAtivos').addEventListener('click', e => {
      const ed = e.target.closest('[data-ea-editar]');
      if (ed) { overlay._fechar(); abrirCriar(null, ed.dataset.eaEditar); return; }
      const x = e.target.closest('[data-ea-tirar]');
      if (x) {
        const ef = efeitos[x.dataset.eaTirar];
        if (!window.confirm('Encerrar «' + ((ef && ef.nome) || 'efeito') + '» para todos?')) return;
        remover(x.dataset.eaTirar);
      }
    });
    const repintarAtivos = () => {
      if (!overlay.isConnected) { ouvintes = ouvintes.filter(fn => fn !== repintarAtivos); return; }
      const el = overlay.querySelector('#eaAtivos'); if (el) el.innerHTML = htmlAtivos(efeitoId);
    };
    ouvintes.push(repintarAtivos);

    // o COMPOSITOR 🔧: o valor (±) e os alcances montam os dois campos de
    // texto (como o painel ⚡ "O que está me afetando agora" da ficha).
    //  (12/12/2026, ideia 49) no jeito que a ficha entende e soma sozinha
    function recomporEfeito() {
      const ons = Array.from(overlay.querySelectorAll('.ea-chip.ea-on')).map(c => c.dataset.alc);
      if (!ons.length) return;
      const v = parseInt(overlay.querySelector('#eaMval').value, 10) || 0;
      const mods = s => textoDosMods(ons.map(k => ({ alc: k === 'resist' ? 'resistencia' : k, v: s * v })));
      overlay.querySelector('#eaBonus').value = mods(1);
      overlay.querySelector('#eaContra').value = mods(-1);
    }
    overlay.querySelectorAll('.ea-chip').forEach(ch => ch.addEventListener('click', () => {
      ch.classList.toggle('ea-on'); recomporEfeito();
    }));
    overlay.querySelectorAll('.ea-mstep').forEach(b => b.addEventListener('click', () => {
      const inp = overlay.querySelector('#eaMval');
      inp.value = (parseInt(inp.value, 10) || 0) + (parseInt(b.dataset.mstep, 10) || 0);
      recomporEfeito();
    }));
    const mval = overlay.querySelector('#eaMval');
    if (mval) mval.addEventListener('input', recomporEfeito);

    overlay.querySelector('#eaCriar').addEventListener('click', () => {
      const nome = (overlay.querySelector('#eaNome').value || '').trim();
      const bonus = (overlay.querySelector('#eaBonus').value || '').trim();
      const contra = (overlay.querySelector('#eaContra').value || '').trim();
      const dur = (overlay.querySelector('#eaDur').value || '').trim();
      const turnoOn = overlay.querySelector('[data-turno-tipo].ea-on');
      const porTurnoTxt = (overlay.querySelector('#eaPorTurno').value || '').trim();
      const recado = overlay.querySelector('#eaRecado');
      if (!nome) { recado.hidden = false; recado.textContent = 'Dê um nome ao efeito.'; return; }
      // cura/dano por turno é tudo ou nada: dado sem tipo (ou tipo sem
      // dado) não quer dizer nada — e um dado digitado errado ("1d") só
      // seria descoberto no MEIO do combate, quando alguém tentasse rolar
      if (porTurnoTxt && !turnoOn) {
        recado.hidden = false; recado.textContent = 'Escolheu o dado de cura/dano por turno — falta marcar "💚 cura" ou "💥 dano".';
        return;
      }
      if (turnoOn && !porTurnoTxt) {
        recado.hidden = false; recado.textContent = 'Marcou cura/dano por turno — falta o dado (ex.: 1d6).';
        return;
      }
      if (porTurnoTxt && window.GA_Dados) {
        try { window.GA_Dados.avaliar(porTurnoTxt); }
        catch (e) { recado.hidden = false; recado.textContent = 'Dado de cura/dano por turno inválido: ' + (e && e.message || porTurnoTxt); return; }
      }
      let alvos = {};
      let algum = false;
      overlay.querySelectorAll('.ea-alvo').forEach(row => {
        const on = row.querySelector('.ea-rel.ea-on');
        const rel = on ? on.dataset.rel : 'fora';
        if (rel === 'fora') return;
        algum = true;
        alvos[row.dataset.id] = {
          rel: rel, nome: row.dataset.nome || '',
          fichaId: row.dataset.ficha || '', uid: row.dataset.uid || '',
          //  a criatura leva o id do card: "Goblin 2" da iniciativa acha o SEU card "Goblin"
          criaturaId: row.dataset.criatura || '',
        };
      });
      // editando SEM combatentes na lista de agora: não há como remarcar, e
      // reconstruir do vazio apagaria quem já estava na área — então preserva.
      if (editando && !lista.length) { alvos = orig.alvos || {}; algum = Object.keys(alvos).length > 0; }
      if (!algum && lista.length) {
        recado.hidden = false; recado.textContent = 'Marque quem está na área (pelo menos um aliado ou inimigo).';
        return;
      }
      //  `eaf`: nasceu de uma magia do cartão — a de «cena» sai no fim do combate
      const id = editando ? efeitoId : P ? 'eaf' + novoId().slice(2) : novoId();
      const pagar = !!(P && P.pm && (overlay.querySelector('#eaPagar') || {}).checked);
      const efeito = {
        nome: nome, bonus: bonus, contrario: contra, duracao: dur,
        magia: ((overlay.querySelector('#eaMagia') || {}).value || '').trim(),
        porTurno: porTurnoTxt, porTurnoTipo: turnoOn ? turnoOn.dataset.turnoTipo : '',
        de: editando ? (orig.de || deInicial) : deInicial,
        autorUid: editando ? (orig.autorUid || meuUid()) : meuUid(),
        alvos: alvos, criadoEm: editando ? (orig.criadoEm || Date.now()) : Date.now(),
      };
      gravar(id, efeito, err => {
        if (err) { recado.hidden = false; recado.textContent = err; return; }
        overlay._fechar();
        if (P && typeof P.aoCriar === 'function') { try { P.aoCriar(id, pagar); } catch (e) { console.warn('[efeitos-area] aoCriar:', e && e.message); } }
      });
    });
  }

  //  ⚡ A MAGIA EM QUEM LANÇA (12/12/2026, ideia 49): a Armadura Arcana, a Pele
  //  de Pedra — o 🔆 nasce só com a ficha de quem lança, sem janela. É o mesmo
  //  🔆 de sempre: o número entra sozinho na conta e o ✕ (ou o fim) encerra.
  function lancarEm(d, aoTerminar) {
    const a = (d && d.alvo) || {}, fid = String(a.fichaId || '');
    if (!fid) { if (aoTerminar) aoTerminar('sem ficha'); return ''; }
    return lancarEmVarios(d, [{ rel: 'aliado', nome: a.nome, fichaId: fid, uid: a.uid || meuUid() }], aoTerminar);
  }
  //  🎯 (17/12/2026) em vários de uma vez, cada um do seu lado: o «Mirar» do card
  //  da criatura (a Oração, as Ordens) e quem lança uma magia nos amigos. Cada
  //  alvo: { rel: 'aliado'|'inimigo', nome, fichaId, uid, criaturaId }
  //  Lançada de novo por quem já a tinha nas mesmas criaturas, a magia RENOVA: a
  //  antiga sai (magia não se acumula com ela mesma, p. 228). `d.troca`: os ids
  //  que esta substitui de qualquer jeito (o poder de grupo com a lista mudada).
  function lancarEmVarios(d, lista, aoTerminar) {
    const alvos = {};
    (lista || []).forEach(a => {
      const fid = String((a && a.fichaId) || ''), cid = String((a && a.criaturaId) || ''), nome = String((a && a.nome) || '').slice(0, 60);
      if ((!fid && !cid && !nome) || (a.rel !== 'aliado' && a.rel !== 'inimigo')) return;
      const x = { rel: a.rel, nome: nome, fichaId: fid, uid: String(a.uid || '') };
      if (cid) x.criaturaId = cid;
      //  a linha escrita à mão na iniciativa não tem ficha nem card: vale o nome
      alvos[(fid ? 'f_' + fid : cid ? 'c_' + cid : 'n_' + semAcento(nome)).replace(/[.#$\[\]\/\s]/g, '_').slice(0, 92)] = x;
    });
    if (!Object.keys(alvos).length) { if (aoTerminar) aoTerminar('sem alvo'); return ''; }
    const id = 'eaf' + novoId().slice(2), de = String(d.de || meuNome() || 'alguém').slice(0, 60), nomeMg = String(d.nome || 'Magia').trim();
    const saem = Object.keys(efeitos).filter(x => {
      const ef = efeitos[x];
      if ((d.troca || []).indexOf(x) >= 0) return true;
      return /^eaf/.test(x) && !!ef && !!d.magia && String(ef.magia || '') === String(d.magia) && mesmoDe(ef, de.trim()) && String(ef.nome || '').trim() === nomeMg &&
        Object.keys(ef.alvos || {}).every(k => Object.keys(alvos).some(n => mesmoAlvo(alvos[n], ef.alvos[k])));
    });
    gravar(id, {
      nome: String(d.nome || 'Magia').slice(0, 60), bonus: String(d.bonus || '').slice(0, 240), contrario: String(d.contra || '').slice(0, 240),
      duracao: String(d.duracao || '').slice(0, 40), magia: String(d.magia || '').slice(0, 60), porTurno: '', porTurnoTipo: '',
      de: de, autorUid: meuUid(), alvos: alvos, criadoEm: Date.now(),
    }, err => {
      //  a antiga só sai depois que a nova entrou
      if (!err) saem.filter(x => x !== id).forEach(remover);
      if (aoTerminar) aoTerminar(err);
    });
    return id;
  }
  function mesmoAlvo(a, b) {
    if (!a || !b) return false;
    if (a.fichaId || b.fichaId) return !!a.fichaId && a.fichaId === b.fichaId;
    if (a.criaturaId || b.criaturaId) return !!a.criaturaId && a.criaturaId === b.criaturaId;
    return semAcento(a.nome || '') === semAcento(b.nome || '');
  }
  //  🧹 o fim da cena de quem lançou: os 🔆 de magia dele que duram a cena
  //  `de` é o nome do personagem que lançou (o do mapa também: o mestre grava
  //  com o nome do token de onde a área saiu, cortado em 40 letras)
  const mesmoDe = (ef, n) => String((ef && ef.de) || '').trim().slice(0, 40) === n.slice(0, 40);
  function encerrarCenaDe(de) {
    const n = String(de || '').trim();
    if (!n) return 0;
    const ids = Object.keys(efeitos).filter(id => duraCena(id) && mesmoDe(efeitos[id], n));
    ids.forEach(remover);
    return ids.length;
  }
  //  👥 (ideia 47) o uso de grupo acabou na ficha de quem usou: os 🔆 que ele levou
  //  (pela janela, `eaf`, ou pelo mapa: `owx`, ou `ow` a aura) saem — pelo nome
  //  do poder e de quem usou
  function encerrarPoderDe(de, nome) {
    const d = String(de || '').trim(), n = String(nome || '').trim();
    if (!d || !n) return 0;
    const ids = Object.keys(efeitos).filter(id => /^(?:eaf|ow)/.test(id) && mesmoDe(efeitos[id], d) && String(efeitos[id].nome || '').trim() === n);
    ids.forEach(remover);
    return ids.length;
  }
  const duraCena = id => /^(?:eaf|owx)/.test(id) && !!efeitos[id] && /^\s*(?:1\s+)?cena\b/i.test(String(efeitos[id].duracao || ''));
  //  ⏳ O FIM DO COMBATE ENCERRA A CENA (12/12/2026, ideia 49): os 🔆 que nasceram
  //  de uma magia (o 🔆/⚡ do cartão, `eaf…`, e a magia de alvo do mapa, `owx…`)
  //  e duram «cena» saem quando a iniciativa fica vazia — só no aparelho de quem
  //  manda nela (um só apaga). Os feitos à mão (`ea…`) ficam até o ✕, como sempre.
  let combateAntes = null;
  function olharCombate() {
    const I = window.GA_Iniciativa;
    let ini = null;
    try { ini = I && I.paraFora ? I.paraFora() : null; } catch (e) { ini = null; }
    const agora = !!ini, acabou = combateAntes === true && !agora;
    combateAntes = agora;
    if (!lidoDe || !(I && I.mando && I.mando())) return;
    if (!acabou) { olharRodadas(ini); return; }
    //  (17/12/2026, ideia 63a) a de rodadas também: é menor que a cena
    Object.keys(efeitos).filter(id => duraCena(id) || duraRodadas(id)).forEach(remover);
    esquecerRodadas();
  }
  //  ⏱ (17/12/2026, ideia 63a) O 🔆 QUE DURA RODADAS vence sozinho. A regra
  //  (Tormenta20 p. 233): o efeito de N rodadas acaba logo antes da mesma
  //  Iniciativa em que começou, N rodadas depois; «até o fim da rodada», quando
  //  a rodada vira. O 🔆 não guarda a rodada em que nasceu (campo novo pediria
  //  regra nova no banco): o aparelho de quem manda na lista anota a rodada e a
  //  vez em que o VIU (chega em menos de um segundo) e o tira quando a vez volta
  //  àquela linha N rodadas depois. Os mesmos da cena: os que nasceram de uma
  //  magia (`eaf…`, `owx…`); a área do mapa sai com a área, e o feito à mão, no ✕.
  const RODADAS_KEY = 'grifosAlados.eaRodadas';
  function rodadasDe(txt) {
    const s = semAcento(String(txt || '')).trim();
    if (/^ate o fim da rodada\b/.test(s)) return { fim: true };
    const m = /^(\d{1,2}) rodadas?\b/.exec(s);
    return m && Number(m[1]) > 0 ? { n: Number(m[1]) } : null;
  }
  const duraRodadas = id => /^(?:eaf|owx)/.test(id) && !!efeitos[id] && !!rodadasDe(efeitos[id].duracao);
  //  os que venceram: `vistos` { id: { r: rodada, v: a linha da vez } }
  function venceram(efs, vistos, rodada, vez) {
    return Object.keys(efs || {}).filter(id => {
      const d = rodadasDe(efs[id] && efs[id].duracao), v = vistos[id];
      if (!d || !v) return false;
      if (d.fim) return rodada > v.r;
      return rodada > v.r + d.n || (rodada === v.r + d.n && vez === v.v);
    });
  }
  let vistos = null;
  function lerVistos() {
    if (vistos) return vistos;
    try { vistos = JSON.parse(localStorage.getItem(RODADAS_KEY) || '{}') || {}; } catch (e) { vistos = {}; }
    return vistos;
  }
  function guardarVistos() { try { localStorage.setItem(RODADAS_KEY, JSON.stringify(vistos || {})); } catch (e) {} }
  function esquecerRodadas() { const V = lerVistos(); if (V[lidoDe]) { delete V[lidoDe]; guardarVistos(); } }
  function olharRodadas(ini) {
    if (!ini || !ini.vez || !lidoDe) return;          // sem combate, ou esperando quem não rolou
    const V = lerVistos(), M = V[lidoDe] || (V[lidoDe] = {});
    let mudou = false;
    Object.keys(M).forEach(id => { if (!efeitos[id]) { delete M[id]; mudou = true; } });
    Object.keys(efeitos).forEach(id => { if (!M[id] && duraRodadas(id)) { M[id] = { r: Number(ini.rodada) || 1, v: String(ini.vez.id || '') }; mudou = true; } });
    venceram(efeitos, M, Number(ini.rodada) || 1, String(ini.vez.id || '')).filter(duraRodadas).forEach(id => { delete M[id]; remover(id); mudou = true; });
    if (mudou) guardarVistos();
  }

  // ── 🦉 O MAPA DO OWLBEAR (02/12/2026) ───────────────────────────
  //  A área desenhada no mapa cria o 🔆 com o id que ela já carrega (assim os
  //  dois se acham sem esperar resposta), e quem está dentro dela vira a
  //  lista de alvos — o mapa manda na lista enquanto a área existir.
  function idValido(id) { return /^[A-Za-z0-9_-]{4,60}$/.test(String(id || '')); }
  function criarDoMapa(id, d, aoTerminar) {
    if (!idValido(id)) { if (aoTerminar) aoTerminar('id inválido'); return; }
    if (efeitos[id]) { trocarAlvos(id, (d && d.alvos) || {}, aoTerminar); return; }
    const mod = (d && d.mod) || {};
    const novo = {
      nome: String(d.nome || 'Área').trim().slice(0, 60) || 'Área',
      //  ± o número de cada lado vai NO TEXTO (12/12/2026): o campo à parte que ele
      //  usava era recusado pela regra do banco — e a área inteira não nascia
      bonus: comNumero(d.bonus, mod.aliado).slice(0, 240), contrario: comNumero(d.contra, mod.inimigo).slice(0, 240),
      duracao: String(d.duracao || '').trim().slice(0, 40), magia: String(d.magia || '').trim().slice(0, 60), porTurno: '', porTurnoTipo: '',
      //  "de o mestre": o nome da conta do mestre (às vezes o e-mail) não vai para a
      //  ficha de ninguém. A área que um JOGADOR pôs leva o nome do personagem dele.
      de: String(d.autor || '').trim().slice(0, 40) || 'o mestre', autorUid: meuUid(), alvos: d.alvos || {}, criadoEm: Date.now(), doMapa: true,
    };
    gravar(id, novo, aoTerminar);
  }
  //  o ± escolhido no formulário do mapa, na frente do texto — se o texto já o
  //  diz (o painel do Owlbear escreve "+2 na Defesa" sozinho), não repete
  const ALCANCES_DO_MAPA = ['tudo', 'pericias', 'ataquedano', 'defesa', 'deslocamento'];
  function comNumero(texto, x) {
    const t = String(texto == null ? '' : texto).trim(), v = x && Math.round(Number(x.v));
    if (!v || !isFinite(v)) return t;
    const alc = ALCANCES_DO_MAPA.indexOf(x.alc) >= 0 ? x.alc : 'tudo', n = textoDosMods([{ alc: alc, v: Math.max(-99, Math.min(99, v)) }]);
    return !n || lerMods(t).some(m => m.alc === alc) ? t : n + (t ? ' · ' + t : '');
  }
  function trocarAlvos(id, alvos, aoTerminar) {
    if (!efeitos[id]) { if (aoTerminar) aoTerminar('o efeito não existe mais'); return; }
    const novo = alvos && Object.keys(alvos).length ? alvos : null;
    if (naMesa()) {
      const b = db();
      if (!b) { if (aoTerminar) aoTerminar('sem conexão'); return; }
      b.ref(base() + '/' + id + '/alvos').set(novo)
        .then(() => { if (aoTerminar) aoTerminar(null); })
        .catch(e => {
          ultimoErro = e && e.message;
          console.warn('[efeitos-area] alvos:', ultimoErro);
          if (aoTerminar) aoTerminar(traduzErro(ultimoErro));
        });
      return;
    }
    efeitos[id] = Object.assign({}, efeitos[id], { alvos: novo || {} }); salvarLocal(); avisar();
    if (aoTerminar) aoTerminar(null);
  }

  // ── API ──────────────────────────────────────────────────────────
  window.GA_EfeitosArea = {
    abrirCriar: abrirCriar,
    remover: remover,
    lancarEm: lancarEm,
    lancarEmVarios: lancarEmVarios,
    encerrarCenaDe: encerrarCenaDe,
    encerrarPoderDe: encerrarPoderDe,
    criarDoMapa: criarDoMapa,
    trocarAlvos: trocarAlvos,
    lerMods: lerMods,
    _venceram: venceram, _rodadasDe: rodadasDe,
    paraFicha: paraFicha,
    paraNome: paraNome,
    ativos: function () { return Object.assign({}, efeitos); },
    lidoDe: function () { return lidoDe; },
    aoMudar: function (fn) { if (typeof fn === 'function') ouvintes.push(fn); },
  };

  // ── INÍCIO (a mesma dança dos `defer` dos vizinhos) ──────────────
  function init(segundaChance) {
    if (window.GA_Iniciativa && window.GA_Iniciativa.aoMudar && !init.ini) { init.ini = true; window.GA_Iniciativa.aoMudar(olharCombate); }
    //  ⏱ (ideia 63a) o 🔆 novo de rodadas: anota a rodada em que nasceu (no banco e na lista local)
    if (!init.rod) { init.rod = true; ouvintes.push(olharCombate); }
    if (window.GA_Mesa) {
      window.GA_Mesa.aoMudar(function (e) { mesa = e; assinar(); });
      return;
    }
    if (!segundaChance && document.readyState !== 'complete') {
      document.addEventListener('DOMContentLoaded', function () { init(true); }, { once: true });
      return;
    }
    // sem mesa neste site: só a lista local (o mestre offline)
    carregarLocal(); lidoDe = '@local'; avisar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init(false));
  else init(false);
})();
