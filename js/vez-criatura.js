// ═══════════════════════════════════════════════════════════════════
//  VEZ-CRIATURA.JS — 🐉 o painel da vez de uma criatura (37a, 11/12/2026)
//  O jogador já tinha o 🌀 painel do turno (js/ficha.js). A criatura não
//  tinha nada: na vez dela, o mestre caçava o card no ⚔ Combates, rolava
//  o ataque, lembrava (ou não) da cura acelerada, procurava a habilidade.
//  Aqui o turno dela vem numa caixa só, montada do MESMO card:
//   · a ordem e quem vem depois (a mesma linha do painel do jogador);
//   · PV, PM, Defesa, deslocamento e as condições;
//   · ✚ a cura acelerada do começo do turno, num clique (decisão dele);
//   · os ataques: 🎯 e 💥 de sempre e, com um alvo da ⚔ Iniciativa, o
//     ⚔ "e aplicar" (o jogador recebe na ficha e confere a RD; a criatura
//     sofre direto) — o mesmo caminho do ⚔ Atacar e aplicar do Owlbear;
//   · as habilidades e as magias, com o 🔥 do PM;
//   · 🐾 invocar, quando a ficha invoca, e os grupos que estão em campo.
//  E a vez de um CAPANGA invocado (37d) abre a caixa do grupo dele: a
//  Defesa, o dano automático no alvo e o 💀 deste.
//  Abre sozinho quando a vez chega numa criatura, na tela de quem manda na
//  lista (mestre, auxiliar ou a lista local); o 🔕 é escolha deste
//  aparelho (decisão dele, 11/12/2026). O 🐉 do card abre na mão.
//  Nenhuma conta mora aqui: rolar, aplicar e invocar são do GA_Combates.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const PREF = 'grifosAlados.vezCriatura';   // '0' = não abrir sozinho
  const VIA = 'painel da vez';               // o histórico da criatura diz de onde veio

  //  o painel aberto (um só: a vez da criatura seguinte troca a caixa)
  let atual = null;          // { overlay, id, linha, alvo, abertos:Set, saidas:[], curou:'' } (linha: a vez de um capanga, 37d)
  let ultimaChave = '';      // o turno que já abriu sozinho (repintar não reabre)

  function ligado() { try { return localStorage.getItem(PREF) !== '0'; } catch (e) { return true; } }
  function C() { return window.GA_Combates || null; }
  function I() { return window.GA_Iniciativa || null; }
  const sinal = n => (n < 0 ? '−' : '+') + Math.abs(n);

  // ═══ O QUE A CAIXA MOSTRA (funções puras, testadas) ════════════════
  //  As linhas da ordem, como o painel do jogador: posição, quem vem depois
  function htmlCena(c) {
    if (!c || !c.agora) return '';
    const fila = c.ordem.map(o =>
      `<span class="vc-fila-item${o.vez ? ' vc-fila-item--vez' : ''}" title="${esc(o.pos + 'º na ordem')}">${o.tipo === 'jogador' ? '🧑' : '👹'} ${esc(o.nome)}</span>`).join('');
    return `
      <div class="vc-cena">
        <p class="vc-cena-lin"><strong>${c.posicao}º</strong> de ${c.quantos} na ordem${c.proximo
          ? ' · a seguir <strong>' + esc(c.proximo.nome) + '</strong>' + (c.viraRodada ? ' <em>(e a rodada vira)</em>' : '')
          : ''}</p>
        <div class="vc-fila">${fila}</div>
      </div>`;
  }

  function fatia(parte, max) {
    if (!(max > 0)) return 0;
    return Math.max(0, Math.min(100, Math.round(Math.max(0, parte) / max * 100)));
  }
  function htmlVitais(cr) {
    const f = cr.ficha || {};
    const barra = (qual, rot, a, m) => `
      <div class="vc-vital">
        <span class="vc-vital-rot">${rot}</span>
        <strong class="vc-vital-num">${a == null ? '—' : a}</strong>
        <span class="vc-vital-max">${m == null ? '' : '/ ' + m}</span>
        ${m > 0 ? `<span class="vc-barra vc-barra--${qual}" aria-hidden="true"><span style="width:${fatia(a, m)}%"></span></span>` : ''}
      </div>`;
    const defesa = typeof cr.defesaAlvo === 'number' ? cr.defesaAlvo : f.defesa;
    //  🦶 o de AGORA (as condições mexem: { m, notas, duasAcoes }, a regra da ficha)
    const ag = cr.deslocAgora && typeof cr.deslocAgora === 'object' ? cr.deslocAgora : null;
    const m = ag ? ag.m : cr.deslocAgora, metros = v => esc(String(v).replace('.', ','));
    const mudou = m != null && cr.desloc != null && m !== cr.desloc, notas = ag && ag.notas && ag.notas.length ? ag.notas.join(' · ') : '';
    const extras = [
      typeof defesa === 'number' ? '🛡 Defesa <strong>' + defesa + '</strong>' : '',
      m != null ? '🦶 ' + metros(m) + ' m' + (mudou || notas ? ' <em>(' + (mudou ? 'de ' + metros(cr.desloc) + ' m' : '') + (mudou && notas ? ': ' : '') + esc(notas) + ')</em>' : '')
        + (ag && ag.duasAcoes === false && m > 0 ? ' <em>sem andar duas vezes</em>' : '') : '',
      cr.morto ? '💀 <strong>morta</strong>' : '',
    ].filter(Boolean);
    return `
      <div class="vc-vitais">
        ${barra('pv', 'PV', cr.pv ? cr.pv.atual : null, cr.pv ? cr.pv.max : null)}
        ${f.pm ? barra('pm', 'PM', f.pm.atual, f.pm.max) : ''}
      </div>
      ${extras.length ? `<p class="vc-extras">${extras.join(' <span aria-hidden="true">·</span> ')}</p>` : ''}
      ${(cr.condicoes || []).length ? `<p class="vc-conds">🌀 ${cr.condicoes.map(n => '<span class="vc-cond">' + esc(n) + '</span>').join(' ')}</p>` : ''}`;
  }

  //  ⏱ O que pede atenção no começo (ou no fim) do turno dela, pelo texto
  //  das habilidades. É lembrete, não automação: quem decide é o mestre.
  //  As MAGIAS ficam de fora: o "início do seu próximo turno" de uma magia
  //  (Comando) fala do efeito no alvo, não de algo que acontece sozinho.
  const RE_TURNO = /\b(?:in[ií]cio|come[çc]o|fim|final)\s+(?:de\s+|do\s+)?(?:cada\s+)?(?:um\s+de\s+)?(?:seus?\s+)?turnos?\b/i;
  function lembretesDoTurno(habs) {
    return (habs || []).map((h, i) => ({ h: h, i: i })).filter(x => x.h.n && !x.h.mg && RE_TURNO.test(x.h.t || ''));
  }

  //  🔆 (17/12/2026, D30) AS AURAS QUE AGEM NO COMEÇO DO TURNO de quem está
  //  dentro (GA_AURAS_DO_TURNO: o Manto da Justiça, a Presença de Muralha). O
  //  🔆 do mapa diz quem está dentro, e a CD vem no texto dele (a ficha de quem
  //  usou escreve). `efs`: GA_EfeitosArea.paraNome desta criatura.
  const RS_NOME = { fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' };
  function aurasDoTurno(efs, tab) {
    const porNome = {};
    Object.keys(tab || {}).forEach(pid => { const x = tab[pid]; if (x && x.nome && RS_NOME[x.rs]) porNome[x.nome] = x; });
    return (efs || []).filter(e => e && e.rel === 'inimigo' && porNome[e.nome]).map(e => {
      const x = porNome[e.nome], m = new RegExp(RS_NOME[x.rs] + ' CD (\\d+)', 'i').exec(e.texto || '');
      return { id: String(e.id), nome: e.nome, de: String(e.de || ''), rs: x.rs, cd: m ? Number(m[1]) : null, co: x.co || '', dur: x.dur || '', meio: !!x.meio };
    });
  }
  function htmlAuras(auras) {
    return (auras || []).map(a => {
      const efeito = a.co ? a.co + (a.dur ? ' por ' + a.dur + ' rodadas' : '') : 'o deslocamento à metade enquanto a aura durar';
      const acao = a.feito ? `<span class="vc-feito">✓ ${esc(a.feito)}</span>`
        : a.imune ? `<span class="vc-feito">imune (passou no teste)</span>`
        : a.cd == null ? `<span class="vc-nota">o texto da aura não diz a CD: role à mão</span>`
        : `<button type="button" class="ga-btn-sec vc-b" data-vc="aura" data-ea="${esc(a.id)}"
            title="${esc('Quem começa o turno dentro da aura testa; quem passa fica imune a ela por um dia')}">🎲 ${esc(RS_NOME[a.rs] + ' CD ' + a.cd)}</button>`;
      return `
        <div class="vc-item">
          <div class="vc-item-cab">🔆 <strong>${esc(a.nome)}</strong>${a.de ? ' <em>de ' + esc(a.de) + '</em>' : ''}</div>
          <div class="vc-linha">${acao}${a.feito || a.imune ? '' : '<span class="vc-nota">falha: ' + esc(efeito) + '</span>'}</div>
        </div>`;
    }).join('');
  }

  function htmlComeco(cr, curou, usos, auras) {
    const ca = cr.ca, lembra = lembretesDoTurno((cr.ficha || {}).habilidades), gastas = descarregadas(cr, usos);
    if (!ca && !lembra.length && !gastas.length && !(auras || []).length) return '';
    let cura = '';
    if (ca) {
      const pv = cr.pv || {}, cheio = pv.max != null && pv.atual >= pv.max;
      const falta = pv.max != null ? Math.max(0, pv.max - pv.atual) : ca.v;
      const ganho = Math.min(ca.v, falta);
      const nota = 'Ameaças de Arton p. 14: no início do turno ela recupera ' + ca.v + ' PV'
        + (ca.exceto ? '; o dano de ' + ca.exceto + ' não volta' : '') + '; perda de PV também não.';
      cura = `
        <div class="vc-item">
          <div class="vc-item-cab">✚ <strong>Cura acelerada ${ca.v}</strong>${ca.exceto ? ' <em>/' + esc(ca.exceto) + '</em>' : ''}</div>
          <div class="vc-linha">
            ${curou
              ? `<span class="vc-feito">✓ curou neste turno</span>`
              : `<button type="button" class="ga-btn-sec vc-b" data-vc="cura" ${cheio ? 'disabled' : ''}
                  title="${esc(nota)}">${cheio ? 'PV cheio' : '✚ Curar ' + ganho + ' PV'}</button>`}
            <span class="vc-nota">${ca.exceto ? 'não volta o dano de ' + esc(ca.exceto) + ' nem a perda de PV' : 'não volta a perda de PV'}</span>
          </div>
        </div>`;
    }
    const lista = lembra.length ? `
      <div class="vc-item">
        <div class="vc-item-cab">⏱ <strong>Lembrar no turno</strong></div>
        <ul class="vc-lembra">${lembra.map(x => `<li><button type="button" class="vc-link" data-vc="ver-hab" data-i="${x.i}">${esc(x.h.n)}</button></li>`).join('')}</ul>
      </div>` : '';
    const recargas = gastas.length ? `
      <div class="vc-item">
        <div class="vc-item-cab">⟳ <strong>Descarregadas</strong></div>
        <ul class="vc-lembra vc-gastas">${gastas.map(x => `<li><button type="button" class="vc-link" data-vc="ver-hab" data-i="${x.i}">${esc(x.h.n || 'habilidade')}</button> ${htmlUso(x.h, x.i, x.u)}</li>`).join('')}</ul>
      </div>` : '';
    return `
      <div class="vc-bloco vc-comeco">
        <h3 class="vc-tit">Começo do turno</h3>
        ${cura}${htmlAuras(auras)}${recargas}${lista}
      </div>`;
  }

  //  Os alvos do ⚔: quem está na Iniciativa (sem quem caiu) e tem Defesa.
  //  `fichas`: GA_Ficha.visiveis(); `cria`: id → criatura (GA_Combates.daCriatura).
  function alvosDaLuta(combatentes, fichas, cria, euId) {
    const out = [];
    (combatentes || []).forEach(l => {
      if (!l || l.morto) return;
      if (l.fichaId) {
        const f = (fichas || []).find(x => x && String(x.id) === String(l.fichaId));
        if (f && typeof f.defesa === 'number') out.push({ k: 'f:' + f.id, t: 'f', id: String(f.id), nome: l.nome || f.nome || 'jogador', defesa: f.defesa });
        return;
      }
      if (l.criaturaId && String(l.criaturaId) !== String(euId)) {
        const c = cria(String(l.criaturaId));
        const d = c ? (typeof c.defesaAlvo === 'number' ? c.defesaAlvo : (c.ficha || {}).defesa) : null;
        if (c && !c.morto && typeof d === 'number') out.push({ k: 'c:' + c.id, t: 'c', id: String(c.id), nome: l.nome || c.nome, defesa: d });
      }
    });
    //  o mesmo alvo pode aparecer em duas linhas (a lista o repete): uma vez só
    return out.filter((a, i) => out.findIndex(b => b.k === a.k) === i);
  }

  function htmlAtaques(cr, alvos, alvoK) {
    const atqs = (cr.ficha || {}).ataques || [];
    if (!atqs.length) return '';
    const alvo = alvos.find(a => a.k === alvoK) || null;
    const opc = [`<option value="">— sem alvo (só rolar) —</option>`].concat(alvos.map(a =>
      `<option value="${esc(a.k)}"${a.k === (alvo && alvo.k) ? ' selected' : ''}>${a.t === 'f' ? '🧑' : '👹'} ${esc(a.nome)} · Defesa ${a.defesa}</option>`)).join('');
    const crit = a => (a.margem && a.margem < 20 ? a.margem + '–20' : '20') + '/×' + (a.mult || 2);
    return `
      <div class="vc-bloco">
        <h3 class="vc-tit">Ataques</h3>
        ${alvos.length ? `<label class="vc-alvo">🎯 Alvo
          <select class="vc-sel" data-vc-alvo>${opc}</select></label>` : `<p class="vc-nota">Sem alvos com Defesa na ⚔ Iniciativa: rola sem dizer se acertou.</p>`}
        <ul class="vc-atqs">${atqs.map((a, i) => `
          <li class="vc-atq">
            <span class="vc-atq-nome" title="${esc(a.nome + (a.nota ? ' — ' + a.nota : ''))}"><strong>${esc(a.nome)}</strong>
              <em>${esc(a.bonus)} · ${esc(a.dado)}${a.tipo ? ' ' + esc(a.tipo) : ''} · ${esc(crit(a))}</em></span>
            <button type="button" class="ga-btn-sec vc-b" data-vc="atq" data-i="${i}"
                    title="${esc(alvo ? 'Rolar o ataque contra ' + alvo.nome + ' (Defesa ' + alvo.defesa + ')' : 'Rolar o ataque')}">🎯 ${esc(a.bonus)}</button>
            <button type="button" class="ga-btn-sec vc-b" data-vc="dano" data-i="${i}" title="Rolar só o dano">💥 ${esc(a.dado)}</button>
            ${alvo ? `<button type="button" class="ga-btn-sec vc-b vc-b--aplicar" data-vc="aplicar" data-i="${i}"
                    title="${esc('Rolar o ataque contra ' + alvo.nome + ' e, se acertar, rolar o dano e mandar: ' + (alvo.t === 'f' ? 'a ficha recebe e o jogador confere a RD' : 'sai do PV do card'))}">⚔ e aplicar</button>` : ''}
          </li>`).join('')}</ul>
      </div>`;
  }

  //  🎯 O TESTE DA HABILIDADE (37b, 11/12/2026): o que o monstros.js leu do
  //  texto (`h.te`: o teste, a CD, o que passar faz, o dano e a condição) vira o
  //  pedido pronto do 🎯 Controlador. Quem rola: o alvo escolhido no ⚔, se for
  //  um jogador e a habilidade não tiver área (na área, o mestre marca quem
  //  está dentro). O passo 3 do Controlador nasce com o dano e a condição.
  const TESTE_NOME = { fortitude: 'Fortitude', reflexos: 'Reflexos', vontade: 'Vontade' };
  const TESTE_CURTO = { fortitude: 'Fort', reflexos: 'Ref', vontade: 'Von' };
  function rotuloTeste(te) { return TESTE_CURTO[te.s] + ' CD ' + (te.cd == null ? '?' : te.cd); }
  function pedidoDoTeste(cr, h, alvo) {
    const te = h.te, nome = h.n || 'habilidade', de = (String(cr.nome || 'Criatura') + ' — ' + nome).slice(0, 80);
    //  quem passa: "evita" não sofre nada; "metade", metade; sem dizer, metade do dano (o padrão do Controlador)
    const passou = te.c === 'evita' ? '0' : te.c === 'metade' || te.d ? '0.5' : '0';
    const vem = [te.d ? te.d + (te.ti ? ' de ' + te.ti : '') : '', te.co || ''].filter(Boolean);
    return {
      teste: 'pericia:' + te.s, cd: te.cd, motivo: de, de: de,
      alvos: alvo && alvo.t === 'f' && !h.ar ? [alvo.id] : [],
      sugestao: { dano: te.d || '', tipo: te.ti || '', falhou: '1', passou: passou, cond: te.co || '', condQuem: 'falhou' },
      nota: '🐉 ' + nome + ': ' + TESTE_NOME[te.s] + (te.cd == null ? ' — o livro não dá a CD, escreva' : ' CD ' + te.cd)
        + (te.r ? ' (' + te.r + ')' : '') + '. '
        + (h.ar ? 'Tem área: marque quem está dentro (o 🦉 Owlbear mostra). ' : '')
        + (vem.length ? 'Quando rolarem, o passo 3 já vem com ' + vem.join(' e ') + (te.d ? ', e quem passa sofre ' + (passou === '0' ? 'nada' : 'metade') : '') + '. Confira antes de aplicar.'
          : 'Quando rolarem, o passo 3 aplica o que for.'),
    };
  }
  function tituloTeste(h) {
    const te = h.te, vem = [te.d ? te.d + (te.ti ? ' de ' + te.ti : '') : '', te.co || ''].filter(Boolean);
    return TESTE_NOME[te.s] + (te.cd == null ? ' (o livro não dá a CD)' : ' CD ' + te.cd) + (te.r ? ' — ' + te.r : '') + (vem.length ? ' · quem falha: ' + vem.join(' e ') : '');
  }

  //  ⟳ O USO (37c, 11/12/2026): marca e lembra, nunca impede (decisão dele).
  //  `h.li` é o limite que o monstros.js leu (Recarga, "uma vez por cena"…);
  //  `u` é o estado de agora (GA_Combates.usosDe): { i, livre, usadas?, ate? }.
  const POR_NA = { rodada: 'nesta rodada', turno: 'neste turno', cena: 'nesta cena', dia: 'hoje' };
  const VOLTA = { rodada: 'Na próxima rodada ela volta sozinha.', turno: 'No próximo turno ela volta sozinha.',
    cena: 'O 🧹 Fim da cena (no pé da cena, no Combates) libera.', dia: 'O 🧹 Fim da cena não libera: tire a marca quando o dia virar.' };
  function rotuloLimite(li) {
    if (li.k === 'recarga') return 'recarga: ' + li.acao;
    if (li.k === 'rodadas') return 'recarga: ' + li.dado + ' rodadas';
    if (li.k === 'cond') return 'recarga';
    return (li.n === 1 ? '1×' : li.n + '×') + '/' + li.por;
  }
  function tituloLimite(li) {
    if (li.k === 'recarga') return 'Recarga (' + li.acao + (li.obs ? ', ' + li.obs : '') + '): depois de usar, ela gasta uma ação de ' + li.acao + ' para recarregar antes de usar de novo (Tormenta20 p. 284).';
    if (li.k === 'rodadas') return 'Recarga (' + li.dado + ' rodadas): depois de usar, ela volta em ' + li.dado + ' rodadas (o painel rola).';
    if (li.k === 'cond') return 'Recarga: ' + li.txt + '.';
    return (li.n === 1 ? 'Uma vez' : li.n + ' vezes') + ' por ' + li.por + '.';
  }
  function htmlUso(h, i, u) {
    const li = h.li;
    if (!li) return '';
    u = u || { livre: true, usadas: 0 };
    const nome = h.n || 'a habilidade', LIM = { rodada: 'por rodada', turno: 'por turno', cena: 'por cena', dia: 'por dia' };
    if (li.k === 'vezes') {
      const usadas = u.usadas || 0;
      if (usadas >= li.n) {
        return `<button type="button" class="vc-uso vc-uso--feito" data-vc="recarregar" data-i="${i}" aria-pressed="true"
          aria-label="${esc(nome + ': já usada ' + POR_NA[li.por] + '; tirar a marca')}"
          title="${esc(tituloLimite(li) + ' Já ' + (li.n === 1 ? 'usada' : 'usou as ' + li.n) + ' ' + POR_NA[li.por] + '. ' + VOLTA[li.por] + ' Clique para tirar a marca.')}">✓ ${esc(rotuloLimite(li))}</button>`;
      }
      return `<button type="button" class="vc-uso" data-vc="usar" data-i="${i}" aria-pressed="false"
        aria-label="${esc('Marcar uso de ' + nome + ' (' + (li.n === 1 ? 'uma vez' : li.n + ' vezes') + ' ' + LIM[li.por] + (usadas ? ', já ' + usadas : '') + ')')}"
        title="${esc(tituloLimite(li) + ' Usou? Clique para marcar' + (usadas ? ' (já foram ' + usadas + ' de ' + li.n + ')' : '') + '.')}">${usadas ? '◐ ' + usadas + '/' + li.n + ' ' + esc(li.por) : '○ ' + esc(rotuloLimite(li))}</button>`;
    }
    if (u.livre) {
      return `<button type="button" class="vc-uso" data-vc="usar" data-i="${i}"
        aria-label="${esc('Marcar uso de ' + nome + ' (' + rotuloLimite(li) + ')')}"
        title="${esc(tituloLimite(li) + ' Usou sem o 🎯 ou o 🔥? Clique para marcar.')}">⟳ ${esc(rotuloLimite(li))}</button>`;
    }
    const lab = li.k === 'recarga' ? '⟳ Recarregar (' + li.acao + ')' : li.k === 'rodadas' && u.ate ? '⟳ volta na rodada ' + u.ate : '⟳ Recarregar';
    return `<button type="button" class="ga-btn-sec vc-b vc-b--recarga" data-vc="recarregar" data-i="${i}"
      aria-label="${esc('Recarregar ' + nome + (li.k === 'recarga' ? ' (ação de ' + li.acao + ')' : li.k === 'rodadas' && u.ate ? ' (volta na rodada ' + u.ate + ')' : ''))}"
      title="${esc(tituloLimite(li) + (li.k === 'rodadas' ? ' Clique para recarregar agora.' : ' Clique quando ela recarregar.'))}">${esc(lab)}</button>`;
  }
  //  as descarregadas (Recarga), para o começo do turno. Uma linha por marca
  //  (11/12/2026, visto no navegador): o quadro comum do grupo que o 📕 anexa
  //  (o «Sopro» das Habilidades Dracônicas) repete o nome da habilidade da
  //  ficha, e as duas dividem a marca — a chave é o nome, como no chaveDoUso
  //  do monstros.js. Fica a primeira, a da própria ficha.
  function descarregadas(cr, usos) {
    const habs = (cr.ficha || {}).habilidades || [], vistas = {};
    return (usos || []).filter(u => !u.livre && habs[u.i] && habs[u.i].li && habs[u.i].li.k !== 'vezes').filter(u => {
      const k = String(habs[u.i].n || '').trim().toLowerCase().slice(0, 40) || 'h' + u.i;
      if (vistas[k]) return false;
      vistas[k] = 1;
      return true;
    }).map(u => ({ h: habs[u.i], i: u.i, u: u }));
  }

  //  🛡 (16/12/2026, ideia 53) O BÔNUS AOS ALIADOS. «Os aliados em alcance
  //  médio do capitão-baluarte recebem +4 em testes de ataque e rolagens de
  //  dano até o fim da rodada» ficava com o mestre, de cabeça. Agora o 🔆 abre
  //  já preenchido: o nome, o bônus, a duração e as criaturas da cena marcadas
  //  como aliadas (os jogadores, fora; quem usa, só no «ela e seus aliados»).
  //  O mestre desmarca quem está fora do alcance e confirma: o número entra
  //  sozinho no 🎯, no 💥, nos testes e na Defesa de cada uma (os 🔆 na
  //  criatura, ideia 49). Medido em 16/12: 11 habilidades nas 680 fichas.
  //  «Eles recebem…» olha a frase de antes (as Ordens do centurião).
  //  A duração: «cena» sai no fim do combate; a de rodada, pelo ✕ da iniciativa.
  //  O número tem de ser um que o 🔆 soma (D.lerEfeito): «+5 em testes de perícia
  //  e 40 PM temporários» vira «+5 em testes de perícia · 40 PM temporários» (o
  //  resto segue escrito); «+5 nos testes de uma perícia específica» não tem botão.
  function bonusLido(b) {
    const D = window.GA_FichaData;
    if (!D || !D.lerEfeito) return '';
    if (D.lerEfeito(b).length) return b;
    //  (17/12/2026) "+2 na Defesa, em testes de perícia e em rolagens de dano": o
    //  número vale para cada item da lista, se TODOS forem entendidos
    const v = /^([+−–-]\s?\d+)\s+(.+)$/.exec(b), l = v ? v[2].split(/,\s+|\s+e\s+/).map(x => v[1] + ' ' + (/^(?:em|n[ao]s?)\s/i.test(x) ? x : 'em ' + x)) : [];
    if (l.length > 1 && l.every(x => D.lerEfeito(x).length)) return l.join(' · ');
    const p = b.split(/ e (?!em |n[ao]s? )/).join(' · ');
    return p !== b && D.lerEfeito(p).length ? p : '';
  }
  const frasesDe = t => String(t || '').replace(/\s+/g, ' ').replace(/,?\s+e\s+(?=(?:todos\s+)?(?:os\s+)?(?:seus\s+)?inimigos\b)/gi, '. ').replace(/\be de resist[êe]ncia\b/gi, 'e testes de resistência').split(/(?<=[.;])\s+/);
  const DURA = '(?:\\s+(até o (?:fim|final) da (?:rodada|cena)|por (?:uma|\\d+) rodadas?))?\\s*[.;]?$';
  function duracaoLida(d, m) {
    return !d ? (/sustentad/i.test(m || '') ? 'sustentada' : '') : /cena$/i.test(d) ? 'cena'
      : /rodada$/i.test(d) && /fi(?:m|nal)/i.test(d) ? 'até o fim da rodada' : d.replace(/^por uma rodada$/i, '1 rodada').replace(/^por /i, '');
  }
  const RE_RECEBEM = new RegExp('\\b(?:recebem|ganham|cada aliado(?: [^.;]{0,40}?)? recebe)\\s+((?:\\+|RD |redução de dano )[^.;]*?)' + DURA, 'i');
  function bonusAosAliados(t, m) {
    const fr = frasesDe(t);
    for (let i = 0; i < fr.length; i++) {
      const x = RE_RECEBEM.exec(fr[i]);
      if (!x) continue;
      const quem = fr[i] + (/^\s*Eles\b/.test(fr[i]) && i ? ' ' + fr[i - 1] : '');
      if (!/\baliad|\bparticipantes\b|\bsob (?:o )?comando\b|\bcriaturas (?:escolhidas|[àa] (?:sua )?escolha)\b/i.test(quem)) continue;
      const b = bonusLido(x[1].trim());
      if (!b) return null;
      return { b: b.slice(0, 120), du: duracaoLida(x[2], m), eu: /\be (?:todos )?(?:os )?seus aliados\b|\bparticipantes\b/i.test(quem) };
    }
    return null;
  }
  //  (17/12/2026) e a PENALIDADE de quem está contra, quando não há teste: a
  //  Perdição («criaturas escolhidas sofrem −1…»), a outra metade da Oração, a
  //  aura de Marah. A que depende de um teste fica no texto.
  const RE_SOFREM = new RegExp('\\b(?:criaturas|inimigos)\\b[^.;]*?\\b(?:sofrem|recebem)\\s+(?:uma penalidade de\\s+)?([−–-]\\s?\\d[^.;]*?)' + DURA, 'i');
  function penalNosInimigos(t, m) {
    const fr = frasesDe(t);
    for (let i = 0; i < fr.length; i++) {
      const x = RE_SOFREM.exec(fr[i]), b = x && bonusLido(x[1].replace(/^[–-]/, '−').trim());
      if (b) return { b: b.slice(0, 120), du: duracaoLida(x[2], m) };
    }
    return null;
  }
  //  OS DOIS LADOS de uma habilidade ou magia que só mexe em números: é o que o
  //  «Mirar» põe em jogo, como 🔆, em quem o mestre marcar
  function bonusDaHabilidade(h) {
    if (!h || !h.t || h.te) return null;
    const a = bonusAosAliados(h.t, h.m), c = penalNosInimigos(h.t, h.m);
    return a || c ? { bonus: a ? a.b : '', contra: c ? c.b : '', du: (a && a.du) || (c && c.du) || '', eu: !!(a && a.eu) } : null;
  }
  //  As habilidades (ou as magias): o nome à mostra, o texto ao abrir.
  function htmlHabs(cr, magias, abertos, usos, podeAliados) {
    const f = cr.ficha || {};
    const lista = (f.habilidades || []).map((h, i) => ({ h: h, i: i })).filter(x => !!x.h.mg === magias && (x.h.n || x.h.t));
    if (!lista.length) return '';
    const pmA = f.pm ? f.pm.atual : null;
    const item = x => {
      const h = x.h, cara = h.pm && pmA != null && h.pm > pmA;
      const u = (usos || []).find(y => y.i === x.i), gasta = !!(h.li && u && !u.livre);
      //  linha sem nome (o PDF não deu): o começo do texto faz as vezes
      const t = String(h.t || ''), nome = h.n || (t.length > 60 ? t.slice(0, 58).trim() + '…' : t);
      //  🎯 (17/12/2026) um botão só: o «Mirar» gasta o PM, marca o uso, rola e pede o teste
      const M = window.GA_MiraCriatura, mira = !!(M && M.miravel && M.miravel(h) && !M.repetida(f.habilidades, x.i));
      const al = podeAliados && !magias && (!mira || h.te) ? bonusAosAliados(t, h.m) : null;
      return `
        <li class="vc-hab${cara ? ' vc-hab--cara' : ''}${gasta ? ' vc-hab--gasta' : ''}">
          <details data-vc-k="h${x.i}"${abertos.has('h' + x.i) ? ' open' : ''}>
            <summary>${h.n ? '<strong>' + esc(nome) + '</strong>' : esc(nome)}${h.m ? ' <em>(' + esc(h.m) + ')</em>' : ''}</summary>
            <p class="vc-hab-txt">${esc(t)}</p>
          </details>
          ${mira ? `<button type="button" class="ga-btn-sec vc-b vc-b--mirar" data-vc="mirar" data-i="${x.i}"
                  title="${esc((h.te ? tituloTeste(h) + '. ' : '') + 'Escolha quem é pego: o PM, o uso, o dano e o teste saem daqui.')}">Mirar${h.te ? ' · ' + esc(rotuloTeste(h.te)) : ''}</button>` : ''}
          ${h.pm && !mira ? `<button type="button" class="ga-btn-sec vc-b" data-vc="pm" data-i="${x.i}"
                  title="${esc((cara ? 'Ela não tem PM bastante (tem ' + pmA + '). ' : '') + 'Gastar ' + h.pm + ' PM do card: ' + (h.n || 'habilidade'))}">🔥 ${h.pm} PM</button>` : ''}
          ${podeAliados && al ? `<button type="button" class="ga-btn-sec vc-b vc-b--aliados" data-vc="aliados" data-i="${x.i}"
                  title="${esc('Abre o 🔆 já preenchido: ' + al.b + (al.du ? ' (' + al.du + ')' : '') + '. Confira quem está no alcance e confirme: o número entra sozinho na conta de cada criatura marcada.')}">🛡 Nos aliados</button>` : ''}
          ${htmlUso(h, x.i, u)}
        </li>`;
    };
    return `
      <div class="vc-bloco">
        <h3 class="vc-tit">${magias ? '✦ Magias' : 'Habilidades'}</h3>
        ${magias && f.cab ? `<p class="vc-nota">${esc(f.cab)}</p>` : ''}
        <ul class="vc-habs">${lista.map(item).join('')}</ul>
      </div>`;
  }

  //  `chamados` (37e): os reforços com ficha própria; os que agem no turno
  //  dela (sem vez própria) aparecem aqui, cada um com o seu 🐉
  //  `alvos`/`alvoK` (16/12/2026): o grupo sem vez própria (as sombras do lich)
  //  age na ação de quem invocou, então o 💥 dele mora aqui, com o alvo dos ataques
  function htmlInvocar(cr, grupos, chamados, alvos, alvoK) {
    const inv = cr.inv || [], gs = (grupos || []).filter(g => g.naLuta);
    const alvo = (alvos || []).find(a => a.k === alvoK) || null;
    const ch = (chamados || []).filter(x => x.turno && !x.morto);
    if (!inv.length && !gs.length && !ch.length) return '';
    return `
      <div class="vc-bloco">
        <h3 class="vc-tit">Invocar</h3>
        ${inv.length ? `<div class="vc-linha">${inv.map((a, i) => `<button type="button" class="ga-btn-sec vc-b" data-vc="invocar" data-i="${i}"
          title="${esc(a.ficha ? 'Rolar ' + a.dado + ' e pôr essa quantidade de ' + a.ficha + ' (a ficha inteira) na cena' + (a.noTurno ? ': agem no turno dela, sem vez própria' : ' e na ⚔ Iniciativa')
            : (a.fixo ? 'Pôr ' + a.dado + ' ' + a.nome : 'Rolar ' + a.dado + ' e pôr ' + a.nome) + (a.semVez ? ' na cena, sem vez na ⚔ Iniciativa (agem quando ela manda)' : ' na ⚔ Iniciativa' + (a.defesa != null ? ' (o grupo aparece na cena, no ⚔ Combates)' : '')))}">🐾 ${a.fixo && a.hab ? esc(String(a.hab).replace(/^✦\s*/, '')) + ': ' : ''}${esc(a.dado)} ${esc(a.nome)}${a.ficha ? ' · ficha própria' : ''}</button>`).join('')}</div>` : ''}
        ${gs.length ? `<ul class="vc-lembra vc-grupos">${gs.map(g => `<li>🐾 <strong>${esc(g.nome)}</strong> ×${g.vivos} de pé${g.vivos < g.n ? ' (de ' + g.n + ')' : ''}${g.defesa != null ? ' · Defesa ' + g.defesa : ''}${g.semVez ? ' · agem quando ' + esc(cr.nome) + ' manda' : ''}${g.semVez && g.dano && g.vivos ? `
          <span class="vc-linha"><button type="button" class="ga-btn-sec vc-b" data-vc="grupo-dano" data-g="${esc(g.id)}" title="${esc('Rolar o dano de um ' + g.nome + ' e anunciar no log')}">💥 ${esc(g.dano)}${g.tipo ? ' ' + esc(g.tipo) : ''}</button>${alvo ? `
          <button type="button" class="ga-btn-sec vc-b vc-b--aplicar" data-vc="grupo-aplicar" data-g="${esc(g.id)}"
                  title="${esc('Rolar o dano de um ' + g.nome + ' e mandar para ' + alvo.nome + ': ' + (alvo.t === 'f' ? 'a ficha recebe e o jogador confere a RD' : 'sai do PV do card'))}">💥 e aplicar em ${esc(alvo.nome)}</button>` : ''}</span>` : ''}</li>`).join('')}</ul>` : ''}
        ${ch.length ? `<p class="vc-nota">🐾 Agem neste turno, sem vez própria:</p>
        <div class="vc-linha">${ch.map(x => `<button type="button" class="ga-btn-sec vc-b" data-vc="ver" data-id="${esc(x.id)}" aria-label="${esc('Abrir o painel de ' + x.nome)}">🐉 ${esc(x.nome)}</button>`).join('')}</div>` : ''}
      </div>`;
  }

  //  🐾 A VEZ DE UM CAPANGA (37d, 11/12/2026): a caixa do grupo dele. O livro
  //  não pede ataque: a ação padrão causa o dano numa criatura adjacente — o
  //  💥 rola e, com um alvo, manda (o jogador recebe na ficha e confere a RD;
  //  a criatura sofre direto, como no ⚔ e aplicar). Quem chegou nesta rodada
  //  ganha o lembrete de quando começa a agir (lembra, não pula a vez).
  //  `o`: { gl: { g, linha, texto, habM }, cena, vez, rodada, alvos, alvoK, abertos, saidas, ligado, podePassar }
  function htmlCapanga(o) {
    const g = o.gl.g, l = o.gl.linha || { nome: g.nome, morto: false };
    //  🐾 (59) a mini-ficha desta linha: o PV dela (quem tem mais de 1) e as condições
    const mb = (g.membros || []).find(x => x.linha === (o.gl.linha && o.gl.linha.id)) || null;
    const alvo = (o.alvos || []).find(a => a.k === o.alvoK) || null;
    const chegou = !!(g.rodada && o.rodada && o.rodada === g.rodada);
    const opc = [`<option value="">— sem alvo (só rolar) —</option>`].concat((o.alvos || []).map(a =>
      `<option value="${esc(a.k)}"${a.k === (alvo && alvo.k) ? ' selected' : ''}>${a.t === 'f' ? '🧑' : '👹'} ${esc(a.nome)}</option>`)).join('');
    const fatos = [
      g.defesa != null ? '🛡 Defesa <strong>' + (g.nula ? 'nula' : g.defesa) + '</strong>' : '',
      g.pv > 1 && mb ? '❤ <strong>' + mb.pv + '</strong>/' + g.pv + ' PV' : g.pv ? '<strong>' + g.pv + ' PV</strong>' : '',
      g.desloc ? '🦶 ' + esc(String(g.desloc).replace('.', ',')) + ' m' : '',
    ].filter(Boolean);
    const notas = [mb && mb.cond.length ? 'Condições: ' + esc(mb.cond.join(', ')) + '.' : '',
      g.falham ? 'Falham em todo teste oposto ou de resistência.' : g.menos ? 'Nos testes, os valores de ' + esc(g.deNome || 'quem invocou') + ' −' + g.menos + '.' : '',
      g.imune ? 'Imunes a ' + esc(g.imune) + '.' : '',
      g.somem ? 'Somem quando morrem ou no fim da cena.' : ''].filter(Boolean);
    const tp = (mb && mb.tipo) || g.tipo || '', tipo = tp ? ' de ' + tp : '';
    return `
      <div class="ga-modal-cab vc-cab">
        <span>🐾 ${o.vez ? 'Vez de ' : ''}${esc(l.nome)}${o.vez && o.rodada ? ' · rodada ' + o.rodada : ''}</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button>
      </div>
      ${htmlCena(o.cena)}
      <p class="vc-cap-grupo">🐾 <strong>${esc(g.nome)}</strong> ×${g.vivos} de pé${g.vivos < g.n ? ' (de ' + g.n + ')' : ''} · invocados por ${esc(g.deNome || '?')}${g.rodada ? ' na rodada ' + g.rodada : ''}</p>
      ${fatos.length ? `<p class="vc-extras">${fatos.join(' <span aria-hidden="true">·</span> ')}</p>` : ''}
      ${notas.length ? `<p class="vc-nota">${notas.join(' ')}</p>` : ''}
      ${chegou ? `<p class="vc-cap-aviso">⏳ Chegaram nesta rodada: o texto diz que agem a partir da próxima rodada de ${esc(g.deNome || 'quem invocou')}.</p>` : ''}
      ${l.morto ? `<p class="vc-cap-aviso">💀 ${esc(l.nome)} caiu (marcado na ⚔ Iniciativa).</p>` : ''}
      ${htmlSaidas(o.saidas)}
      ${g.dano ? `
      <div class="vc-bloco">
        <h3 class="vc-tit">${g.enxame ? 'Enxame' : 'Ação padrão'}</h3>
        <p class="vc-nota">${g.enxame ? 'O dano da habilidade enxame: ' + esc(g.dano + tipo) + '.' : 'Causa ' + esc(g.dano + tipo) + ' ' + (g.area ? 'em ' + esc(g.area) : 'numa criatura adjacente') + ', sem rolar ataque.'}</p>
        ${(o.alvos || []).length ? `<label class="vc-alvo">🎯 Alvo
          <select class="vc-sel" data-vc-alvo>${opc}</select></label>` : ''}
        <div class="vc-linha">
          <button type="button" class="ga-btn-sec vc-b" data-vc="cap-dano" title="Rolar o dano e anunciar no log">💥 ${esc(g.dano)}${tp ? ' ' + esc(tp) : ''}</button>
          ${alvo ? `<button type="button" class="ga-btn-sec vc-b vc-b--aplicar" data-vc="cap-aplicar"
                  title="${esc('Rolar o dano e mandar para ' + alvo.nome + ': ' + (alvo.t === 'f' ? 'a ficha recebe e o jogador confere a RD' : 'sai do PV do card'))}">💥 e aplicar em ${esc(alvo.nome)}</button>` : ''}
        </div>
      </div>` : ''}
      ${o.gl.texto ? `
      <div class="vc-bloco">
        <details data-vc-k="hab"${o.abertos && o.abertos.has('hab') ? ' open' : ''}>
          <summary><strong>${esc(g.hab || 'A habilidade')}</strong>${o.gl.habM ? ' <em>(' + esc(o.gl.habM) + ')</em>' : ''} <span class="vc-nota">· o texto de ${esc(g.deNome || 'quem invocou')}</span></summary>
          <p class="vc-hab-txt">${esc(o.gl.texto)}</p>
        </details>
      </div>` : ''}
      <div class="ga-modal-acoes vc-pe">
        ${htmlCalar(o.ligado)}
        <button type="button" class="ga-btn-sec" data-vc="cap-caiu" aria-pressed="${!!l.morto}"
                title="${l.morto ? 'Voltou: tira a marca 💀 da linha dele na ⚔ Iniciativa' : 'Este caiu: marca 💀 na linha dele da ⚔ Iniciativa (o turno passa a pulá-lo)'}">${l.morto ? '↺ Voltou à luta' : '💀 Caiu'}</button>
        ${o.podePassar ? `<button type="button" class="ga-btn-sec" data-vc="passar" title="Passar a vez para quem vem depois">▶ Passar o turno</button>` : ''}
        <button type="button" class="ga-btn-principal" data-ga-fechar>Fechar</button>
      </div>`;
  }
  //  🐾 (37e) chamado por outra criatura (o reforço com ficha própria)
  function htmlReforco(cr, rodada) {
    const r = cr.reforco;
    if (!r || !r.de) return '';
    const chegou = !!(r.proxima && r.rodada && rodada && rodada === r.rodada);
    if (!r.turno && !chegou) return '';
    const volta = r.turno && r.deId ? ` <button type="button" class="ga-btn-sec vc-b" data-vc="ver" data-id="${esc(r.deId)}" aria-label="${esc('Voltar ao painel de ' + r.de)}">↩ ${esc(r.de)}</button>` : '';
    return `<p class="vc-cap-aviso">${r.turno ? '🐾 Chamado por ' + esc(r.de) + ': age no turno de quem chamou, sem vez própria na ⚔ Iniciativa.' : ''}${r.turno && chegou ? ' ' : ''}${chegou ? '⏳ Chegou nesta rodada: o texto diz que age a partir da próxima rodada' + (r.turno ? '' : ' de ' + esc(r.de)) + '.' : ''}${volta}</p>`;
  }
  function htmlCalar(ligadoAgora) {
    return `<button type="button" class="vc-calar" data-vc="calar" aria-pressed="${!ligadoAgora}"
                title="${ligadoAgora
                  ? 'Parar de abrir esta caixa sozinha na vez das criaturas, neste aparelho. O 🐉 do card continua abrindo quando você quiser.'
                  : 'Voltar a abrir sozinha quando a ⚔ Iniciativa chegar numa criatura'}">${ligadoAgora ? '🔕 não abrir sozinho' : '🔔 voltar a abrir sozinho'}</button>`;
  }

  function htmlSaidas(saidas) {
    return `<div class="vc-saida" role="status" aria-live="polite">${(saidas || []).map((s, k) =>
      `<p class="vc-saida-lin${k === 0 ? ' vc-saida-lin--nova' : ''}">${esc(s && s.t != null ? s.t : s)}${s && s.lote ? ` <button type="button" class="ga-btn-sec vc-b" data-vc="cancelar-pedido" data-lote="${esc(s.lote)}">Cancelar o pedido</button>` : ''}</p>`).join('')}</div>`;
  }

  //  A caixa inteira. `o`: { cr, cena, vez, rodada, alvos, alvoK, abertos, saidas, curou, ligado, podePassar, usos, capangas }
  function htmlPainel(o) {
    const cr = o.cr;
    return `
      <div class="ga-modal-cab vc-cab">
        <span>🐉 ${o.vez ? 'Vez de ' : ''}${esc(cr.nome)}${o.vez && o.rodada ? ' · rodada ' + o.rodada : ''}</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button>
      </div>
      ${htmlCena(o.cena)}
      ${htmlVitais(cr)}
      ${htmlReforco(cr, o.rodada)}
      ${htmlSaidas(o.saidas)}
      ${htmlComeco(cr, o.curou, o.usos, o.auras)}
      ${htmlAtaques(cr, o.alvos, o.alvoK)}
      ${htmlHabs(cr, false, o.abertos, o.usos, o.podeAliados)}
      ${htmlHabs(cr, true, o.abertos, o.usos)}
      ${htmlInvocar(cr, o.capangas, o.chamados, o.alvos, o.alvoK)}
      <div class="ga-modal-acoes vc-pe">
        ${htmlCalar(o.ligado)}
        ${o.podePassar ? `<button type="button" class="ga-btn-sec" data-vc="passar" title="Passar a vez para quem vem depois">▶ Passar o turno</button>` : ''}
        <button type="button" class="ga-btn-principal" data-ga-fechar>Fechar</button>
      </div>`;
  }

  // ═══ ABRIR, REPINTAR, FECHAR ═══════════════════════════════════════
  function dados(id) {
    const c = C();
    return c && c.daCriatura ? c.daCriatura(id) : null;
  }
  function alvos(id) {
    const ini = I(), c = C(), F = window.GA_Ficha;
    const comb = ini && ini.combatentes ? ini.combatentes() : [];
    let fichas = [];
    try { fichas = F && F.visiveis ? F.visiveis() : []; } catch (e) {}
    return alvosDaLuta(comb, fichas, x => (c && c.daCriatura ? c.daCriatura(x) : null), id);
  }
  function montar() {
    if (!atual) return '';
    if (atual.linha) return montarCapanga();
    const cr = dados(atual.id);
    if (!cr) return '';
    const ini = I(), c = C();
    const vez = !!(ini && ini.vezDeCriatura && ini.vezDeCriatura(atual.id));
    const lista = alvos(atual.id);
    if (atual.alvo && !lista.some(a => a.k === atual.alvo)) atual.alvo = '';
    return htmlPainel({
      cr: cr, cena: ini && ini.cenaAgora ? ini.cenaAgora() : null, vez: vez,
      rodada: ini && ini.rodadaAtual ? ini.rodadaAtual() : 0,
      alvos: lista, alvoK: atual.alvo, abertos: atual.abertos, saidas: atual.saidas,
      curou: !!atual.curou && atual.curou === chaveDeAgora(), ligado: ligado(),
      auras: aurasDaVez(cr),
      podePassar: vez && !!(ini.podePassar && ini.podePassar()),
      podeAliados: !!(window.GA_EfeitosArea && window.GA_EfeitosArea.abrirCriar),
      usos: c && c.usosDe ? c.usosDe(atual.id) : [],
      capangas: c && c.capangasDe ? c.capangasDe(atual.id) : [],
      chamados: c && c.chamadosDe ? c.chamadosDe(atual.id) : [],
    });
  }
  //  🐾 (37d) a caixa da vez de um capanga
  function montarCapanga() {
    const c = C(), ini = I();
    const gl = c && c.grupoDaLinha ? c.grupoDaLinha(atual.linha) : null;
    if (!gl) return '';
    //  🐾 (59) a mini-ficha desta linha não é alvo dela mesma
    const eu = (gl.g.membros || []).find(x => x.linha === atual.linha);
    const lista = alvos(eu ? eu.id : '');
    if (atual.alvo && !lista.some(a => a.k === atual.alvo)) atual.alvo = '';
    const vez = !!(ini && ini.linhaDaVez && ini.linhaDaVez() === atual.linha);
    return htmlCapanga({
      gl: gl, cena: ini && ini.cenaAgora ? ini.cenaAgora() : null, vez: vez,
      rodada: ini && ini.rodadaAtual ? ini.rodadaAtual() : 0,
      alvos: lista, alvoK: atual.alvo, abertos: atual.abertos, saidas: atual.saidas, ligado: ligado(),
      podePassar: vez && !!(ini.podePassar && ini.podePassar()),
    });
  }
  //  🔆 (D30) as auras desta criatura agora: quem passou fica imune (o livro: um
  //  dia; aqui, 12 horas deste aparelho — a sessão), e o resolvido neste turno diz
  //  o que deu
  const IMUNE = 'grifosAlados.auraImune', DOZE_H = 12 * 3600 * 1000;
  function lerImunes() {
    try { const o = JSON.parse(localStorage.getItem(IMUNE) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
  }
  const chaveImune = (a, crId) => (a.nome + '|' + a.de + '|' + crId).slice(0, 200);
  function guardarImune(a, crId) {
    const o = lerImunes(), agora = Date.now();
    Object.keys(o).forEach(k => { if (!(o[k] > agora - DOZE_H)) delete o[k]; });
    o[chaveImune(a, crId)] = agora;
    window.GA_guardar(IMUNE, JSON.stringify(o));
  }
  function aurasDaVez(cr) {
    const E = window.GA_EfeitosArea;
    let efs = [];
    try { efs = E && E.paraNome ? E.paraNome(cr.nome, cr.id) : []; } catch (e) { efs = []; }
    const im = lerImunes(), agora = Date.now(), k = chaveDeAgora(), feitos = (atual && atual.auras) || {};
    return aurasDoTurno(efs, window.GA_AURAS_DO_TURNO).map(a => Object.assign(a, {
      imune: (im[chaveImune(a, cr.id)] || 0) > agora - DOZE_H,
      feito: feitos[a.id] && feitos[a.id].k === k ? feitos[a.id].txt : '',
    }));
  }
  //  o teste da criatura, escondido como os da fila 🗡 (20 natural passa, 1 falha)
  function rolarAura(cr, a) {
    const mod = cr.resist && typeof cr.resist[a.rs] === 'number' ? cr.resist[a.rs] : null;
    if (mod == null || a.cd == null) return null;
    const expr = '1d20' + (mod >= 0 ? '+' : '') + mod, R = window.GA_Rolagens, D = window.GA_Dados;
    let total = null, nat = null;
    const o = R && R.rolarOculta ? R.rolarOculta(expr, '🔆 ' + cr.nome + ' · ' + RS_NOME[a.rs] + ' contra ' + a.nome + ' (CD ' + a.cd + ')', RS_NOME[a.rs]) : null;
    if (o) { total = o.total; nat = o.natural; }
    else if (D && D.avaliar) {
      const r = D.avaliar(expr), d20 = (r.dados || []).find(dd => dd.lados === 20);
      total = r.total; nat = d20 ? d20.rolls[0] : null;
    } else return null;
    return { total: total, passou: nat === 20 || (nat !== 1 && total >= a.cd) };
  }
  //  o turno em que a cura acelerada já entrou (fora de combate: o painel aberto)
  function chaveDeAgora() {
    const ini = I();
    return (ini && ini.turnoChave ? ini.turnoChave() : '') || 'aberto';
  }

  function fechar() {
    if (atual && atual.overlay && atual.overlay._fechar) atual.overlay._fechar();
    atual = null;
  }

  function abrir(id, sozinho) {
    //  🐾 (59) a mini-ficha de um capanga abre a caixa 🐾 da linha dele
    const c = C(), mb = c && c.membro ? c.membro(String(id)) : null;
    if (mb) return mb.linha ? abrirLinha(mb.linha, sozinho) : false;
    if (!window.GA_abrirModal || !dados(String(id))) return false;
    //  a mesma criatura já aberta: só repinta (o 🐉 de novo não empilha caixas)
    if (atual && atual.overlay && atual.overlay.isConnected && !atual.linha && atual.id === String(id)) { repintar(); return true; }
    return abrirCaixa({ id: String(id), linha: '' }, sozinho);
  }
  //  🐾 (37d) a caixa da vez de um capanga (a linha da Iniciativa)
  function abrirLinha(linha, sozinho) {
    const c = C();
    if (!window.GA_abrirModal || !c || !c.grupoDaLinha || !c.grupoDaLinha(linha)) return false;
    if (atual && atual.overlay && atual.overlay.isConnected && atual.linha === linha) { repintar(); return true; }
    return abrirCaixa({ id: '', linha: linha }, sozinho);
  }
  function abrirCaixa(qual, sozinho) {
    fechar();
    atual = Object.assign({ overlay: null, alvo: '', abertos: new Set(), saidas: [], curou: '' }, qual);
    const html = montar();
    const overlay = window.GA_abrirModal(html);
    if (!overlay) { atual = null; return false; }
    atual.overlay = overlay;
    overlay.querySelector('.ga-modal').classList.add('vc-modal');
    overlay.addEventListener('click', aoClicar);
    overlay.addEventListener('change', aoMudarCampo);
    overlay.addEventListener('toggle', aoAbrirDetalhe, true);
    //  aberto sozinho, o foco vai para o primeiro botão de jogo, não para o 🔕
    if (sozinho) {
      const b = overlay.querySelector('[data-vc="cura"]:not([disabled]), [data-vc="atq"], [data-vc-alvo], [data-vc="cap-dano"]');
      if (b) b.focus();
    }
    return true;
  }

  //  Repinta a caixa no lugar: o mesmo botão fica com o foco e os detalhes
  //  abertos continuam abertos (a criatura mudou, a vez andou).
  function repintar() {
    if (!atual || !atual.overlay) return;
    if (!atual.overlay.isConnected) { atual = null; return; }
    const caixa = atual.overlay.querySelector('.ga-modal');
    const html = montar();
    if (!html) { fechar(); return; }       // a criatura (ou o grupo 🐾) saiu do Combates
    const k = chaveDoFoco(caixa), rolagem = caixa.scrollTop;
    caixa.innerHTML = html;
    caixa.scrollTop = rolagem;
    //  o foco estava aqui dentro: volta ao mesmo lugar; se ele sumiu (o ✚ que
    //  virou ✓), fica na caixa — nunca cai na página de baixo
    if (k !== null) { const v = k && caixa.querySelector(k); (v && !v.disabled ? v : caixa).focus(); }
  }
  //  como achar de novo o elemento com o foco depois de refazer o HTML
  function chaveDoFoco(caixa) {
    const ae = document.activeElement;
    if (!ae || !caixa.contains(ae)) return null;
    if (ae.getAttribute('data-vc')) return '[data-vc="' + ae.getAttribute('data-vc') + '"]' + (ae.hasAttribute('data-i') ? '[data-i="' + ae.getAttribute('data-i') + '"]' : '');
    if (ae.hasAttribute('data-vc-alvo')) return '[data-vc-alvo]';
    const d = ae.closest('[data-vc-k]');
    if (d) return '[data-vc-k="' + d.getAttribute('data-vc-k') + '"] > summary';
    if (ae.classList.contains('ga-modal-x')) return '.ga-modal-x';
    return '';
  }

  //  `lote` (17/12/2026): o pedido que saiu daqui e ainda dá para cancelar
  function dizer(msg, lote) {
    if (!atual || !msg) return;
    const t = String(msg).slice(0, 400);
    atual.saidas.unshift(lote ? { t: t, lote: String(lote) } : t);
    atual.saidas = atual.saidas.slice(0, 3);
  }

  // ═══ OS CLIQUES ════════════════════════════════════════════════════
  function aoAbrirDetalhe(e) {
    const d = e.target;
    if (!atual || !d || !d.matches || !d.matches('details[data-vc-k]')) return;
    const k = d.getAttribute('data-vc-k');
    if (d.open) atual.abertos.add(k); else atual.abertos.delete(k);
  }
  function aoMudarCampo(e) {
    if (!atual || !e.target.matches('[data-vc-alvo]')) return;
    atual.alvo = e.target.value;
    repintar();
  }
  function aoClicar(e) {
    const b = e.target.closest && e.target.closest('[data-vc]');
    if (!b || !atual || b.disabled) return;
    const c = C(), id = atual.id, acao = b.getAttribute('data-vc'), i = parseInt(b.getAttribute('data-i'), 10) || 0;
    if (!c) return;
    if (acao === 'calar') {
      window.GA_guardar(PREF, ligado() ? '0' : '1');
      return repintar();
    }
    //  🐾 (37e) de quem chamou para o chamado e de volta
    if (acao === 'ver') { abrir(String(b.getAttribute('data-id') || ''), false); return; }
    if (atual.linha) return aoClicarCapanga(acao, c);
    const cr = dados(id);
    if (!cr) { fechar(); return; }
    if (acao === 'passar') {
      const ini = I();
      if (ini && ini.podePassar && ini.podePassar() && ini.vezDeCriatura && ini.vezDeCriatura(id)) { fechar(); ini.passar(); }
      return;
    }
    //  🛡 (ideia 53) o bônus aos aliados: o 🔆 por cima, já preenchido
    if (acao === 'aliados') {
      const h = ((cr.ficha || {}).habilidades || [])[i], al = h && bonusAosAliados(h.t, h.m), E = window.GA_EfeitosArea;
      if (!al || !E || !E.abrirCriar) return;
      E.abrirCriar({ nome: cr.nome }, null, false, { nome: String(h.n || 'Habilidade').slice(0, 60), bonus: al.b, duracao: al.du,
        marcar: { cri: 'aliado', jog: 'fora' }, fora: !al.eu });
      return;
    }
    if (acao === 'ver-hab') {
      atual.abertos.add('h' + i);
      repintar();
      const s = atual.overlay.querySelector('[data-vc-k="h' + i + '"] > summary');
      if (s) { s.focus(); if (s.scrollIntoView) s.scrollIntoView({ block: 'nearest' }); }
      return;
    }
    //  🔆 (D30) o teste da aura no começo do turno: passou, imune; falhou, a
    //  condição (com as rodadas roladas) ou o deslocamento à metade
    if (acao === 'aura') {
      const a = aurasDaVez(cr).find(x => x.id === String(b.getAttribute('data-ea') || ''));
      if (!a || a.imune || a.feito) return;
      const r = rolarAura(cr, a), por = (a.nome + (a.de ? ' de ' + a.de : '')).slice(0, 60);
      if (!r) { dizer('⚠ ' + cr.nome + ': a ficha não tem ' + RS_NOME[a.rs] + ' para rolar'); return; }
      let txt = RS_NOME[a.rs] + ' ' + r.total + ' — ';
      if (r.passou) { guardarImune(a, id); txt += 'passou: imune a ' + a.nome + ' por um dia'; }
      else if (a.co) {
        const D = window.GA_Dados, n = a.dur && D && D.avaliar ? D.avaliar(a.dur).total : 0;
        const m = c.aplicar(id, { condicao: a.co, porQue: por, via: VIA });
        txt += 'falhou: ' + a.co + (n ? ' por ' + n + ' rodadas' : '') + (m ? '' : ' (já estava)');
      } else {
        const d = Number(cr.desloc) || 0, menos = d ? d - Math.floor(d / 2 / 1.5) * 1.5 : 0;
        const m = menos ? c.aplicar(id, { desloc: -menos, porQue: por, via: VIA }) : '';
        txt += 'falhou: deslocamento à metade' + (m ? ' (' + m + ')' : '') + ' enquanto a aura durar';
      }
      atual.auras = Object.assign(atual.auras || {}, { [a.id]: { k: chaveDeAgora(), txt: txt } });
      dizer('🔆 ' + cr.nome + ' · ' + a.nome + ': ' + txt);
      return repintar();
    }
    if (acao === 'cura') {
      if (!cr.ca) return;
      const m = c.aplicar(id, { cura: cr.ca.v, porQue: 'cura acelerada', via: VIA });
      atual.curou = chaveDeAgora();
      dizer(m ? '✚ ' + cr.nome + ': ' + m + ' (cura acelerada)' : '✚ ' + cr.nome + ': o PV já estava cheio');
      return repintar();
    }
    if (acao === 'usar' || acao === 'recarregar') {
      const m = acao === 'usar' ? (c.usar ? c.usar(id, i) : null) : (c.recarregar ? c.recarregar(id, i) : null);
      if (m) dizer(cr.nome + ' · ' + m);
      return repintar();
    }
    if (acao === 'pm') {
      const h = ((cr.ficha || {}).habilidades || [])[i];
      if (!h || !h.pm) return;
      const m = c.aplicar(id, { gastaPm: h.pm, porQue: String(h.n || 'habilidade').slice(0, 60), via: VIA });
      const mu = marcarUso(c, id, i, h);
      dizer((m ? '🔥 ' + cr.nome + ': ' + m : '🔥 ' + cr.nome + ': a ficha não tem PM para descontar') + (mu ? ' · ' + mu : ''));
      return repintar();
    }
    //  🎯 (17/12/2026) a janela de mirar, por cima; o que ela fez volta para cá
    if (acao === 'mirar') {
      const M = window.GA_MiraCriatura;
      if (M && M.abrir) M.abrir({ id: id, i: i, alvo: atual.alvo, aoFeito: (m, lote) => { if (atual && atual.id === id) { dizer(m, lote); repintar(); } } });
      return;
    }
    //  ✕ (17/12/2026) o pedido que ainda espera na tela de um jogador volta atrás
    if (acao === 'cancelar-pedido') {
      const D = window.GA_Disparos, lote = b.dataset.lote;
      if (D && D.cancelarLote) D.cancelarLote(lote).then(n => {
        if (!atual) return;
        atual.saidas = atual.saidas.map(s => (s && s.lote === lote ? s.t : s));
        dizer(n ? 'Pedido cancelado para ' + n : 'Ninguém mais esperava: nada foi cancelado'); repintar();
      });
      return;
    }
    if (acao === 'invocar') {
      const r = c.invocar ? c.invocar(id, i) : null;
      dizer(r ? (r.erro || r.msg) : '');
      return repintar();
    }
    //  🐾 (16/12/2026) o grupo sem vez própria age na ação de quem invocou
    if (acao === 'grupo-dano' || acao === 'grupo-aplicar') {
      const gid = String(b.getAttribute('data-g') || ''), g = (c.capangasDe ? c.capangasDe(id) : []).find(x => x.id === gid);
      const alvo = acao === 'grupo-aplicar' ? alvos(id).find(a => a.k === atual.alvo) || null : null;
      const r = g && c.danoDoCapanga ? c.danoDoCapanga(g.id, g.nome, alvo ? String(alvo.nome).slice(0, 60) : '') : null;
      if (!r) { dizer(cr.nome + ': não deu para rolar (o grupo mudou?)'); return repintar(); }
      let msg = r.msg;
      if (alvo) {
        const feitos = entregar(alvo, r, { nome: g.nome });
        if (feitos.length) msg += ' · ' + feitos.join(' · ');
      }
      dizer(msg);
      return repintar();
    }
    if (acao === 'atq' || acao === 'dano' || acao === 'aplicar') {
      const alvo = acao === 'dano' ? null : alvos(id).find(a => a.k === atual.alvo) || null;
      const contra = alvo ? { nome: String(alvo.nome).slice(0, 60), defesa: alvo.defesa } : null;
      const r = c.rolarDoMapa(id, { k: acao === 'dano' ? 'dano' : 'atq', i: i, contra: contra, aplicar: acao === 'aplicar' && !!contra });
      if (!r) { dizer(cr.nome + ': não deu para rolar (a ficha mudou?)'); return repintar(); }
      let msg = r.msg;
      if (acao === 'aplicar' && r.danos && alvo) {
        const feitos = entregar(alvo, r, cr);
        if (feitos.length) msg += ' · ' + feitos.join(' · ');
      }
      dizer(msg);
      return repintar();
    }
  }

  //  🎯 o teste pelo Controlador (37b), para a CD secreta e os ajustes à mão: a
  //  janela de mirar oferece. `alvoK`: o jogador já marcado lá ('f:<ficha>')
  function pedirPeloControlador(id, i, alvoK, aoFeito) {
    const c = C(), cr = dados(id), h = cr && ((cr.ficha || {}).habilidades || [])[i], G = window.GA_Disparos;
    if (!h || !h.te || !G || !G.abrirControlador) return false;
    const pre = pedidoDoTeste(cr, h, String(alvoK || '').indexOf('f:') === 0 ? { t: 'f', id: String(alvoK).slice(2) } : null);
    //  ⟳ o uso conta quando o teste é PEDIDO (o 🎲 Pedir), não ao abrir o Controlador
    if (h.li) pre.aoPedir = () => { const mu = marcarUso(c, id, i, h); if (mu && aoFeito) aoFeito(cr.nome + ' · ' + mu); };
    G.abrirControlador(pre);
    return true;
  }

  //  🐾 (37d) os cliques da caixa do capanga
  function aoClicarCapanga(acao, c) {
    const gl = c.grupoDaLinha ? c.grupoDaLinha(atual.linha) : null;
    if (!gl) { fechar(); return; }
    const g = gl.g, l = gl.linha || { id: atual.linha, nome: g.nome, morto: false };
    if (acao === 'passar') {
      const ini = I();
      if (ini && ini.podePassar && ini.podePassar() && ini.linhaDaVez && ini.linhaDaVez() === atual.linha) { fechar(); ini.passar(); }
      return;
    }
    if (acao === 'cap-caiu') {
      if (!gl.linha) { dizer(l.nome + ' não está mais na ⚔ Iniciativa'); return repintar(); }
      if (c.capangaCaiu && c.capangaCaiu(atual.linha, !l.morto)) dizer(l.morto ? '↺ ' + l.nome + ' voltou à luta' : '💀 ' + l.nome + ' caiu');
      return repintar();
    }
    if (acao === 'cap-dano' || acao === 'cap-aplicar') {
      const eu = (g.membros || []).find(x => x.linha === atual.linha) || null;
      const alvo = acao === 'cap-aplicar' ? alvos(eu ? eu.id : '').find(a => a.k === atual.alvo) || null : null;
      const r = c.danoDoCapanga ? c.danoDoCapanga(g.id, l.nome, alvo ? String(alvo.nome).slice(0, 60) : '', eu ? eu.tipo : '') : null;
      if (!r) { dizer(l.nome + ': não deu para rolar (o grupo mudou?)'); return repintar(); }
      let msg = r.msg;
      if (alvo) {
        const feitos = entregar(alvo, r, { nome: l.nome });
        if (feitos.length) msg += ' · ' + feitos.join(' · ');
      }
      dizer(msg);
      return repintar();
    }
  }

  //  ⟳ o 🔥 e o 🎯 da habilidade contam como uso (37c). Se ela já estava gasta,
  //  avisa e deixa (marca e lembra: quem decide é o mestre)
  function marcarUso(c, id, i, h) {
    if (!h || !h.li || !c.usar) return '';
    const u = (c.usosDe ? c.usosDe(id) : []).find(x => x.i === i);
    if (u && !u.livre) return h.li.k === 'vezes' ? '⚠ ' + (h.n || 'ela') + ' já tinha ' + (h.li.n === 1 ? 'sido usada ' : 'as ' + h.li.n + ' marcas ') + POR_NA[h.li.por] : '⚠ ' + (h.n || 'ela') + ' estava descarregada';
    return c.usar(id, i) || '';
  }

  //  💥 o golpe acertou: um valor por tipo de dano (a RD de cada tipo é
  //  outra conta), cada um ao alvo — a ficha pelo disparo, o card direto.
  function entregar(alvo, r, cr) {
    const c = C(), porQue = (String(cr.nome).slice(0, 30) + ' · ' + String(r.ataque || 'ataque').slice(0, 28)).slice(0, 60);
    return r.danos.filter(d => d.valor > 0).map(d => {
      const acao = { porQue: porQue, dano: d.valor };
      if (d.tipo) acao.tipoDano = String(d.tipo).slice(0, 30);
      if (alvo.t === 'f') {
        const G = window.GA_Disparos, F = window.GA_Ficha;
        const f = ((F && F.visiveis ? F.visiveis() : []) || []).find(x => String(x.id) === alvo.id);
        if (!f) return alvo.nome + ': a ficha não está à vista';
        const linha = { id: f.id, dono: f.dono, nome: f.nome || alvo.nome, minha: !!(F.ehDaqui && F.ehDaqui(f.id)) };
        //  fora da mesa, só a ficha deste aparelho recebe (não há caixa de jogador)
        const m = G && G.mandarAplicar ? G.mandarAplicar(linha, acao, 'vez') : '';
        return m || alvo.nome + ': ' + d.valor + (d.tipo ? ' de ' + d.tipo : '') + ' — aplique à mão (sem mesa ao vivo)';
      }
      const m = c.aplicar(alvo.id, Object.assign({ via: VIA }, acao));
      return m ? alvo.nome + ': ' + m : '';
    }).filter(Boolean);
  }

  // ═══ A VEZ CHEGOU NUMA CRIATURA (js/iniciativa.js) ═════════════════
  function aviso(id, rodada, chave) {
    if (!ligado()) return false;
    //  🐾 (59) a linha do capanga leva o id da mini-ficha dele: a vez é a caixa 🐾
    const c = C(), mb = c && c.membro ? c.membro(String(id)) : null;
    if (mb) return mb.linha ? avisoLinha(mb.linha, rodada, chave) : false;
    const k = String(chave || '') || String(id) + ':' + (rodada || 0);
    if (k === ultimaChave) return false;
    ultimaChave = k;
    //  a caixa de outra criatura (a vez andou): sai, entra a nova. A mesma
    //  criatura de novo (a rodada virou com a caixa aberta): o eco das
    //  rolagens do turno passado sai
    if (atual && atual.id !== String(id)) fechar();
    else if (atual) atual.saidas = [];
    return abrir(String(id), true);
  }

  //  🐾 (37d) a vez chegou numa linha sem card: se for de um grupo de capangas,
  //  abre a caixa dele (a mesma regra do 🔕 e da chave do turno)
  function avisoLinha(linha, rodada, chave) {
    const c = C();
    if (!ligado() || !c || !c.grupoDaLinha || !c.grupoDaLinha(String(linha))) return false;
    const k = String(chave || '') || 'L' + linha + ':' + (rodada || 0);
    if (k === ultimaChave) return false;
    ultimaChave = k;
    if (atual && atual.linha !== String(linha)) fechar();
    else if (atual) atual.saidas = [];
    return abrirLinha(String(linha), true);
  }

  //  a criatura mudou (PV, PM, condição) ou a vez andou: repinta o que está aberto
  function ouvir() {
    const c = C(), ini = I();
    if (c && c.aoMudar) c.aoMudar(() => { if (atual) repintar(); });
    if (ini && ini.aoMudar) ini.aoMudar(() => { if (atual) repintar(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ouvir);
  else ouvir();

  window.GA_VezCriatura = {
    aviso: aviso,
    avisoLinha: avisoLinha,
    abrir: id => abrir(String(id), false),
    abrirLinha: linha => abrirLinha(String(linha), false),
    pedirPeloControlador: pedirPeloControlador, bonusDaHabilidade: bonusDaHabilidade,
    ligado: ligado,
    //  as peças puras (tests/vez-criatura.test.cjs)
    _htmlPainel: htmlPainel, _aurasDoTurno: aurasDoTurno, _bonusAosAliados: bonusAosAliados, _alvosDaLuta: alvosDaLuta, _lembretes: lembretesDoTurno, _fatia: fatia, _pedidoDoTeste: pedidoDoTeste, _htmlUso: htmlUso, _htmlCapanga: htmlCapanga,
  };
})();
