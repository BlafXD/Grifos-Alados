// ═══════════════════════════════════════════════════════════════════
//  BASES.JS — Bases do grupo (Tormenta 20)
//  Visão geral e controle das bases dos jogadores, com regras e cálculos.
//  Várias bases salvas no localStorage. Cada base tem:
//    • Identidade — nome, tipo (com benefício) e porte (com estatísticas).
//    • Sítio Sagrado — toggle que reduz à metade o custo de porte e cômodos.
//    • Cálculos — custo investido, manutenção, cômodos usados/máx, segurança.
//    • Cômodos & Mobílias — escolhidos dos catálogos, com efeitos e avisos.
//    • Residentes e Inventário da base — caixas de texto livres.
// ═══════════════════════════════════════════════════════════════════

(function () {
  'use strict';

  const STORAGE_KEY = GA_Sala.chave('grifosAlados.bases');

  let dados = { bases: [] };

  // ── PERSISTÊNCIA ─────────────────────────────────────────────────
  //  Leitura pela GA_GuardaLocal (26/11/2026): JSON estragado vira uma
  //  cópia guardada à parte, em vez de ser sobrescrito pelo próximo salvar.
  function carregar() {
    const lido = window.GA_GuardaLocal ? window.GA_GuardaLocal.ler(STORAGE_KEY) : { dados: null };
    dados = lido.dados;
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) dados = {};
    if (!Array.isArray(dados.bases)) dados.bases = [];
    dados.bases = dados.bases.filter(b => b && typeof b === 'object' && !Array.isArray(b));
    dados.bases.forEach(normalizarBase);
  }

  let _t = null;
  let _sujo = false;   // esta aba tem edição ainda não gravada? (ver GA_SyncAbas)
  function _gravar() {
    if (window.GA_guardar(STORAGE_KEY, JSON.stringify(dados))) _sujo = false;
  }
  function salvar()      { _sujo = true; clearTimeout(_t); _t = setTimeout(_gravar, 250); }
  // grava sempre (o guard de "não atropelar" fica no fechar/esconder a aba)
  function salvarAgora() { clearTimeout(_t); _gravar(); }

  // ── AUXILIARES ───────────────────────────────────────────────────
  function uid(p) { return p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  const esc = window.GA_esc;
  const nl2br = window.GA_nl2br;

  const PORTES   = window.BASE_PORTES   || [];
  const TIPOS    = window.BASE_TIPOS    || [];
  const COMODOS  = window.BASE_COMODOS  || [];
  const MOBILIAS = window.BASE_MOBILIAS || [];
  const CUSTO_COMODO = window.BASE_CUSTO_COMODO || 1000;

  const porteIdx   = ch => Math.max(0, PORTES.findIndex(p => p.chave === ch));
  const porteDef   = ch => PORTES.find(p => p.chave === ch) || PORTES[0];
  const tipoDef    = ch => TIPOS.find(t => t.chave === ch) || null;
  const comodoDef  = ch => COMODOS.find(c => c.chave === ch) || null;
  const mobiliaDef = ch => MOBILIAS.find(m => m.chave === ch) || null;

  function moeda(n) { return 'T$ ' + Number(n || 0).toLocaleString('pt-BR'); }

  // Estamos na visão dos jogadores (jogadores.html)? Lá alguns campos são
  // EDITÁVEIS (a exceção que eles podem escrever) — ver CAMPOS_JOGADOR.
  const ehJogador = window.GA_ehJogador;

  // Campos da base que os JOGADORES também escrevem (além da caixa só
  // deles). São campos normais de dados.bases: o mestre continua sendo o
  // dono do arquivo; o que muda é que a edição deles chega até ele pelo
  // "caixa de entrada" abaixo.
  const CAMPOS_JOGADOR = ['residentes', 'inventario'];

  // ── CAIXA DE ENTRADA COMPARTILHADA ───────────────────────────────
  //  Espelho à parte de dados.bases, no único caminho do banco em que os
  //  jogadores têm permissão de escrita. A mecânica é compartilhada com a
  //  aba Viagem — mora no GA_Inbox (script.js); aqui ficam só os nomes que
  //  as entradas de uma base usam: { [baseId]: { jogadores, residentes,
  //  inventario } }:
  //    • jogadores  → a caixa "📝 Inventário dos jogadores", que é só deles
  //                   e mora AQUI (não existe em dados.bases);
  //    • residentes/inventario → edições PENDENTES feitas por eles nos
  //                   campos do mestre. Ele absorve para dados.bases e
  //                   limpa a entrada — daí em diante a fonte é o arquivo
  //                   dele, transmitido normalmente para todos.
  const inboxDe     = window.GA_Inbox.de;
  const gravarInbox = window.GA_Inbox.gravar;
  const limparInbox = window.GA_Inbox.limpar;
  window.GA_basesInboxDe     = inboxDe;
  window.GA_invJogadoresHtml = window.GA_Inbox.html;

  function invJogadoresHtmlDe(baseId) {
    return window.GA_Inbox.html(inboxDe(baseId).jogadores || '');
  }

  // Absorve as edições pendentes dos jogadores para dados.bases. Rodada nos
  // DOIS lados: no mestre (que é o dono do arquivo e por isso também LIMPA a
  // entrada depois) e nos jogadores (para que a edição de um apareça para os
  // outros mesmo com o mestre fora do ar). Devolve true se algo mudou.
  window.GA_basesAbsorverInbox = function (mapa, souODono) {
    let mudou = false;
    (dados.bases || []).forEach(b => {
      const entrada = inboxDe(b.id, mapa);
      CAMPOS_JOGADOR.forEach(campo => {
        const html = entrada[campo];
        if (typeof html !== 'string') return;
        const limpo = window.GA_limparHtml(html);
        if (b[campo + 'Html'] !== limpo) {
          b[campo + 'Html'] = limpo;
          b[campo] = window.htmlParaTexto(limpo);
          mudou = true;
        }
        if (souODono) limparInbox(b.id, campo);   // já está no arquivo dele
      });
    });
    if (mudou) salvarAgora();
    return mudou;
  };

  function novaBase(n) {
    return {
      id: uid('base'), aberta: true, nome: 'Base ' + n,
      tipo: '', porte: 'minima', sitio: false, segAjuste: 0,
      visivelJogadores: true,
      residentes: '', residentesHtml: '', inventario: '', inventarioHtml: '',
      comodos: [], mobilias: [],
    };
  }

  function normalizarBase(b) {
    if (!b.id) b.id = uid('base');
    if (typeof b.nome !== 'string') b.nome = 'Base';
    if (typeof b.aberta !== 'boolean') b.aberta = true;
    if (typeof b.visivelJogadores !== 'boolean') b.visivelJogadores = true;
    if (typeof b.tipo !== 'string' || (b.tipo && !tipoDef(b.tipo))) b.tipo = '';
    if (!PORTES.some(p => p.chave === b.porte)) b.porte = 'minima';
    if (typeof b.sitio !== 'boolean') b.sitio = false;
    if (typeof b.segAjuste !== 'number') b.segAjuste = parseInt(b.segAjuste, 10) || 0;
    if (typeof b.residentes !== 'string') b.residentes = '';
    if (typeof b.inventario !== 'string') b.inventario = '';
    // residentes/inventário: texto rico (grifos e 📖) com espelho PURO nos
    // campos antigos (o export .txt lê o puro). Migração idempotente.
    b.residentesHtml = (typeof b.residentesHtml === 'string')
      ? window.GA_limparHtml(b.residentesHtml) : window.GA_nl2br(b.residentes);
    b.inventarioHtml = (typeof b.inventarioHtml === 'string')
      ? window.GA_limparHtml(b.inventarioHtml) : window.GA_nl2br(b.inventario);
    if (!Array.isArray(b.comodos)) b.comodos = [];
    if (!Array.isArray(b.mobilias)) b.mobilias = [];
    //  Cômodo ou mobília que o catálogo não conhece NÃO some mais (antes o
    //  filtro apagava calado e o próximo salvar perdia de vez): fica, com
    //  aviso na tela e um ✕ para quem quiser tirar.
    b.comodos = b.comodos.filter(c => c && typeof c === 'object' && typeof c.chave === 'string');
    b.comodos.forEach(c => {
      if (!c.id) c.id = uid('cm');
      //  manutenção não paga: "um dos cômodos da base é danificado e deixa de
      //  fornecer seus bônus até ser reparado" (Heróis de Arton, p. 246)
      c.danificado = c.danificado === true;
    });
    b.mobilias = b.mobilias.filter(m => m && typeof m === 'object' && typeof m.chave === 'string');
    const idsComodo = new Set(b.comodos.map(c => c.id));
    b.mobilias.forEach(m => {
      if (!m.id) m.id = uid('mb');
      if (typeof m.comodoId !== 'string' || (m.comodoId && !idsComodo.has(m.comodoId))) m.comodoId = '';
    });
  }

  //  Pelo ID, não pela posição: se outra aba, a mesa ou a conta trocarem a
  //  lista enquanto a tela está aberta, a edição não cai na base vizinha.
  function pegarBase(el) {
    const id = el && el.dataset && el.dataset.bid;
    if (id) return dados.bases.find(b => b.id === id) || null;
    return dados.bases[+el.dataset.b] || null;
  }
  function idxBase(el) { const b = pegarBase(el); return b ? dados.bases.indexOf(b) : -1; }

  // ── CÁLCULOS ─────────────────────────────────────────────────────
  function fatorSitio(b) { return b.sitio ? 0.5 : 1; }

  // Custo de construção do porte atual (acumulado a partir do mínimo).
  // Sítio Sagrado: já conta como base básica (grátis até básica) e paga
  // metade da diferença para cada porte acima de básica.
  function custoPorte(b) {
    const idx = porteIdx(b.porte);
    if (b.sitio) {
      const iBas = porteIdx('basica');
      if (idx <= iBas) return 0;
      return (porteDef(b.porte).custo - porteDef('basica').custo) / 2;
    }
    return porteDef(b.porte).custo;
  }

  function calc(b) {
    const pd = porteDef(b.porte);
    const cPorte = custoPorte(b);
    const cComodos = b.comodos.length * CUSTO_COMODO * fatorSitio(b);
    const cMobilias = b.mobilias.reduce((s, m) => s + (mobiliaDef(m.chave) ? mobiliaDef(m.chave).preco : 0), 0);

    let seg = (b.tipo && tipoDef(b.tipo) ? (tipoDef(b.tipo).seg || 0) : 0) + (b.segAjuste || 0);
    const danificados = new Set(b.comodos.filter(c => c.danificado).map(c => c.id));
    b.comodos.forEach(c => { const d = comodoDef(c.chave); if (d && d.seg && !c.danificado) seg += d.seg; });
    //  a mobília de um cômodo danificado também para (ela "complementa" o cômodo)
    b.mobilias.forEach(m => { const d = mobiliaDef(m.chave); if (d && d.seg && !danificados.has(m.comodoId)) seg += d.seg; });
    //  "Um número de 0 a 20 que representa as defesas da base" (Heróis p. 246)
    const segBruta = Math.max(0, seg);
    seg = Math.min(20, segBruta);

    return {
      maxComodos: pd.comodos, usados: b.comodos.length, manut: pd.manut,
      custoPorte: cPorte, custoComodos: cComodos, custoMobilias: cMobilias,
      total: cPorte + cComodos + cMobilias, seg: seg, segBruta: segBruta,
      danificados: danificados.size,
    };
  }

  // Pré-requisitos não atendidos por um cômodo já presente na base.
  function prereqFaltando(b, chave) {
    const d = comodoDef(chave);
    if (!d) return [];
    const faltam = [];
    if (d.prereqPorte && porteIdx(b.porte) < porteIdx(d.prereqPorte)) {
      faltam.push('base ' + porteDef(d.prereqPorte).nome.toLowerCase() + ' ou melhor');
    }
    (d.prereqComodo || []).forEach(req => {
      if (!b.comodos.some(c => c.chave === req)) {
        const rd = comodoDef(req);
        faltam.push('cômodo ' + (rd ? rd.nome : req));
      }
    });
    return faltam;
  }

  // ═══════════════════════════════════════════════════════════════
  //  RENDERIZAÇÃO
  // ═══════════════════════════════════════════════════════════════
  // ── CATÁLOGO DE CÔMODOS & MOBÍLIAS (consulta — funciona para jogadores) ──
  //  Painel único (não repetido por base) para consultar o benefício de
  //  qualquer cômodo ou mobília, sem precisar adicioná-lo a uma base para
  //  ver o que ele faz. É um <details>/<summary> de propósito: essa
  //  interação já é liberada para jogadores.html por modo-jogador.js, sem
  //  precisar de nenhuma trava nova — só a busca (.bs-catalogo-busca)
  //  precisou entrar na lista de campos sempre permitidos.
  function htmlCatalogo() {
    const linhaComodo = c => `
      <div class="bs-cat-item" data-busca="${esc(window.GA_semAcento(c.nome + ' ' + c.efeito))}">
        <div class="bs-cat-item-cab">
          <span class="bs-cat-item-nome">🚪 ${esc(c.nome)}</span>
          ${c.seg ? `<span class="bs-tag-seg">🛡 +${c.seg}</span>` : ''}
        </div>
        <div class="bs-item-efeito">${esc(c.efeito)}</div>
        ${(c.prereqComodo && c.prereqComodo.length) ? `<div class="bs-item-prereq">⚠ requer ${c.prereqComodo.map(ch => { const d = comodoDef(ch); return esc(d ? d.nome : ch); }).join(', ')}</div>` : ''}
      </div>`;
    const linhaMobilia = m => `
      <div class="bs-cat-item" data-busca="${esc(window.GA_semAcento(m.nome + ' ' + m.efeito))}">
        <div class="bs-cat-item-cab">
          <span class="bs-cat-item-nome">🪑 ${esc(m.nome)}</span>
          ${m.seg ? `<span class="bs-tag-seg">🛡 +${m.seg}</span>` : ''}
          <span class="bs-item-custo">${moeda(m.preco)}</span>
        </div>
        <div class="bs-item-efeito">${esc(m.efeito)}</div>
        <div class="bs-item-onde">Instalação: ${esc(m.onde)}</div>
      </div>`;
    return `
      <details class="bs-catalogo">
        <summary>📖 Ver todos os cômodos e mobílias (benefícios)</summary>
        <div class="bs-catalogo-corpo">
          <input type="text" class="bs-catalogo-busca" placeholder="Buscar cômodo ou mobília…" autocomplete="off">
          <div class="bs-catalogo-colunas">
            <div class="bs-catalogo-col">
              <h3 class="bs-bloco-tit">🚪 Cômodos <span class="bs-bloco-cont">${COMODOS.length}</span></h3>
              ${COMODOS.map(linhaComodo).join('')}
            </div>
            <div class="bs-catalogo-col">
              <h3 class="bs-bloco-tit">🪑 Mobílias <span class="bs-bloco-cont">${MOBILIAS.length}</span></h3>
              ${MOBILIAS.map(linhaMobilia).join('')}
            </div>
          </div>
          <p class="bs-catalogo-vazio" hidden>Nada encontrado.</p>
        </div>
      </details>`;
  }

  function render() {
    const cont = document.getElementById('bases-content');
    if (!cont) return;

    let html = `
      <div class="bs-cabecalho">
        <h1>Bases do Grupo</h1>
        <p class="bs-subtitulo">Tipo, porte, cômodos e mobílias — com custos, manutenção e segurança calculados</p>
        <div class="bs-backup">
          <button class="bs-backup-btn" data-acao="exportar-json" title="Salvar um .json com todas as bases">⬇ Backup (.json)</button>
          <button class="bs-backup-btn" data-acao="exportar-txt" title="Exportar um .txt legível">⬇ Texto (.txt)</button>
          <button class="bs-backup-btn bs-backup-btn--imp" data-acao="importar-backup" title="Carregar um backup .json">⬆ Importar</button>
          <input type="file" id="bsImportFile" accept=".json,application/json" aria-label="Arquivo .json de bases para importar" hidden>
        </div>
      </div>
      ${window.GA_GuardaLocal ? window.GA_GuardaLocal.avisoEstragado(STORAGE_KEY, 'Bases') : ''}
      ${window.GA_Bau ? window.GA_Bau.painel(dados.bases) : ''}
      ${htmlCatalogo()}`;

    if (dados.bases.length === 0) {
      html += `<p class="bs-vazio">Nenhuma base ainda. Crie a primeira para o grupo ter um lugar para chamar de seu.</p>`;
    } else {
      dados.bases.forEach((b, bi) => { html += construirBase(b, bi); });
    }
    html += `<button class="bs-add bs-add--base" data-acao="add-base">＋ Nova base</button>`;

    cont.innerHTML = html;

    const buscaCat = cont.querySelector('.bs-catalogo-busca');
    if (buscaCat) buscaCat.addEventListener('input', () => {
      const termo = window.GA_semAcento(buscaCat.value.trim());
      let algum = false;
      cont.querySelectorAll('.bs-cat-item').forEach(it => {
        const bate = !termo || it.dataset.busca.indexOf(termo) >= 0;
        it.style.display = bate ? '' : 'none';
        if (bate) algum = true;
      });
      const vazio = cont.querySelector('.bs-catalogo-vazio');
      if (vazio) vazio.hidden = algum || !termo;
    });
  }

  function construirBase(b, bi) {
    const ds = `data-b="${bi}" data-bid="${esc(b.id)}"`;
    const c = calc(b);
    const pd = porteDef(b.porte);
    const td = b.tipo ? tipoDef(b.tipo) : null;
    const semSubir  = (bi === 0) ? 'disabled' : '';
    const semDescer = (bi === dados.bases.length - 1) ? 'disabled' : '';

    if (!b.aberta) {
      return `
        <div class="bs-base bs-base--fechada${b.visivelJogadores ? '' : ' bs-base--oculta'}">
          <div class="bs-base-cab">
            <button class="bs-toggle" data-acao="toggle-base" ${ds} title="Expandir">▸</button>
            <span class="bs-base-nome-ro">${esc(b.nome || '(base sem nome)')}</span>
            <span class="bs-base-tag">${esc(pd.nome)}</span>
            ${td ? `<span class="bs-base-tag bs-base-tag--tipo">${esc(td.nome)}</span>` : ''}
            <span class="bs-base-tag">🚪 ${c.usados}/${c.maxComodos}</span>
            <span class="bs-base-tag">🛡 ${c.seg}</span>
            ${!b.visivelJogadores ? `<span class="bs-base-tag bs-base-tag--oculta" title="Não é enviada para jogadores.html">🙈 Só o mestre vê</span>` : ''}
            <span class="bs-flex"></span>
            <button class="bs-mini" data-acao="toggle-visivel" ${ds}
                    title="${b.visivelJogadores ? 'Visível para os jogadores — clique para esconder (rascunho/futuro)' : 'Escondida dos jogadores — clique para mostrar'}">${b.visivelJogadores ? '👁' : '🙈'}</button>
            <button class="bs-mini" data-acao="subir-base" ${ds} ${semSubir} title="Mover para cima">↑</button>
            <button class="bs-mini" data-acao="descer-base" ${ds} ${semDescer} title="Mover para baixo">↓</button>
            <button class="bs-mini bs-mini--del" data-acao="del-base" ${ds} title="Remover base">✕</button>
          </div>
        </div>`;
    }

    // ── Identidade ──
    const tipoOpts = `<option value="">— escolha um tipo —</option>` + TIPOS.map(t =>
      `<option value="${t.chave}" ${t.chave === b.tipo ? 'selected' : ''}>${esc(t.nome)}</option>`).join('');
    const porteOpts = PORTES.map(p =>
      `<option value="${p.chave}" ${p.chave === b.porte ? 'selected' : ''}>${esc(p.nome)} — ${esc(p.comodos)} cômodos</option>`).join('');

    const identidade = `
      <div class="bs-bloco">
        <h3 class="bs-bloco-tit">🏰 Identidade</h3>
        <div class="bs-linha">
          <label class="bs-campo">Tipo
            <select class="bs-select" data-campo="tipo" ${ds}>${tipoOpts}</select>
          </label>
          <label class="bs-campo">Porte
            <select class="bs-select" data-campo="porte" ${ds}>${porteOpts}</select>
          </label>
        </div>
        ${td ? `<div class="bs-tipo-efeito"><span class="bs-tag-seg">${td.seg ? '🛡 +' + td.seg + ' seg.' : 'Benefício'}</span> ${esc(td.efeito)}</div>` : ''}
        <div class="bs-porte-info">Exemplos: ${esc(pd.exemplos)} · manutenção ${moeda(pd.manut)}/aventura · até ${pd.comodos} cômodos</div>
        <label class="bs-chk bs-chk--sitio">
          <input type="checkbox" data-campo="sitio" ${ds} ${b.sitio ? 'checked' : ''}>
          <span>⛩ <strong>Sítio Sagrado</strong> — conta como base básica e paga só metade do custo para aumentar o porte e construir cômodos</span>
        </label>
      </div>`;

    // ── Painel de cálculos ──
    const acima = c.usados > c.maxComodos;
    const calculos = `
      <div class="bs-bloco">
        <h3 class="bs-bloco-tit">🧮 Cálculos</h3>
        <div class="bs-stats">
          <div class="bs-stat">
            <span class="bs-stat-rot">Custo investido${b.sitio ? ' (½ Sítio)' : ''}</span>
            <span class="bs-stat-val">${moeda(c.total)}</span>
            <span class="bs-stat-sub">porte ${moeda(c.custoPorte)} · cômodos ${moeda(c.custoComodos)} · mobílias ${moeda(c.custoMobilias)}</span>
          </div>
          <div class="bs-stat">
            <span class="bs-stat-rot">Manutenção</span>
            <span class="bs-stat-val">${moeda(c.manut)}</span>
            <span class="bs-stat-sub">paga no início de cada aventura</span>
          </div>
          <div class="bs-stat ${acima ? 'bs-stat--alerta' : ''}">
            <span class="bs-stat-rot">Cômodos</span>
            <span class="bs-stat-val">${c.usados} / ${c.maxComodos}</span>
            <span class="bs-stat-sub">${acima ? '⚠ acima do limite do porte' : 'usados / máximo do porte'}</span>
          </div>
          <div class="bs-stat">
            <span class="bs-stat-rot">Segurança</span>
            <span class="bs-stat-val">🛡 ${c.seg}</span>
            <span class="bs-stat-sub">
              ajuste
              <button class="bs-seg-btn" data-acao="seg-menos" ${ds}>−</button>
              <input class="bs-seg-input" type="number" data-campo="segAjuste" ${ds} aria-label="Ajuste manual da segurança da base" value="${esc(b.segAjuste)}">
              <button class="bs-seg-btn" data-acao="seg-mais" ${ds}>＋</button>
            </span>
          </div>
        </div>
        ${c.segBruta > 20 ? `<div class="bs-nota">A soma dá ${c.segBruta}, mas a segurança vai de 0 a 20 (Heróis de Arton, p. 246).</div>` : ''}
        ${c.danificados ? `<div class="bs-nota bs-nota--alerta">🔧 ${c.danificados} cômodo${c.danificados === 1 ? '' : 's'} danificado${c.danificados === 1 ? '' : 's'} (manutenção não paga): sem bônus até o reparo — uma ação entre aventuras e metade do custo do cômodo (p. 246).</div>` : ''}
      </div>`;

    // ── Cômodos ──
    const comodoAdd = `<select class="bs-select bs-add-sel" data-campo="add-comodo" ${ds} aria-label="Adicionar cômodo à base">
        <option value="">＋ Adicionar cômodo…</option>
        ${COMODOS.map(cm => `<option value="${cm.chave}">${esc(cm.nome)}</option>`).join('')}
      </select>`;
    let comodosLista = '';
    if (b.comodos.length === 0) {
      comodosLista = `<p class="bs-vazio-mini">Nenhum cômodo. Cada cômodo custa ${moeda(CUSTO_COMODO * fatorSitio(b))} para construir.</p>`;
    } else {
      comodosLista = b.comodos.map((c2, ci) => {
        const d = comodoDef(c2.chave);
        if (!d) return `
          <div class="bs-item bs-item--desconhecido">
            <div class="bs-item-cab">
              <span class="bs-item-nome">⚠ Cômodo que o catálogo não conhece: <code>${esc(c2.chave)}</code></span>
              <button class="bs-mini bs-mini--del" data-acao="del-comodo" ${ds} data-i="${ci}" title="Remover cômodo">✕</button>
            </div>
            <div class="bs-item-efeito">Ficou guardado para não se perder. Se ele foi renomeado, adicione o novo e remova este.</div>
          </div>`;
        const faltam = prereqFaltando(b, c2.chave);
        return `
          <div class="bs-item">
            <div class="bs-item-cab">
              <span class="bs-item-nome">🚪 ${esc(d.nome)}</span>
              ${d.seg ? `<span class="bs-tag-seg${c2.danificado ? ' bs-tag-seg--off' : ''}">🛡 +${d.seg}</span>` : ''}
              ${c2.danificado ? `<span class="bs-tag-dano" title="Sem bônus até o reparo (Heróis p. 246)">🔧 danificado · reparo ${moeda(CUSTO_COMODO * fatorSitio(b) / 2)}</span>` : ''}
              <span class="bs-item-custo">${moeda(CUSTO_COMODO * fatorSitio(b))}</span>
              <button class="bs-mini${c2.danificado ? ' bs-mini--on' : ''}" data-acao="dano-comodo" ${ds} data-i="${ci}" aria-pressed="${c2.danificado}"
                      title="${c2.danificado ? 'Reparado — o cômodo volta a dar seus bônus' : 'Marcar como danificado (manutenção não paga, p. 246): perde os bônus até o reparo'}">🔧</button>
              <button class="bs-mini bs-mini--del" data-acao="del-comodo" ${ds} data-i="${ci}" title="Remover cômodo">✕</button>
            </div>
            <div class="bs-item-efeito">${esc(d.efeito)}</div>
            ${faltam.length ? `<div class="bs-item-prereq">⚠ requer ${faltam.map(esc).join(', ')}</div>` : ''}
          </div>`;
      }).join('');
    }
    const blocoComodos = `
      <div class="bs-bloco">
        <h3 class="bs-bloco-tit">🚪 Cômodos <span class="bs-bloco-cont">${b.comodos.length}/${c.maxComodos}</span></h3>
        ${comodosLista}
        <div class="bs-add-linha">${comodoAdd}</div>
      </div>`;

    // ── Mobílias ──
    const mobAdd = `<select class="bs-select bs-add-sel" data-campo="add-mobilia" ${ds} aria-label="Adicionar mobília à base">
        <option value="">＋ Adicionar mobília…</option>
        ${MOBILIAS.map(mb => `<option value="${mb.chave}">${esc(mb.nome)} — ${moeda(mb.preco)}</option>`).join('')}
      </select>`;
    let mobLista = '';
    if (b.mobilias.length === 0) {
      mobLista = `<p class="bs-vazio-mini">Nenhuma mobília. Cada cômodo pode conter uma mobília.</p>`;
    } else {
      // opções de cômodo para vincular a mobília
      const comodoVinc = b.comodos.map(c2 => {
        const d = comodoDef(c2.chave);
        return { id: c2.id, nome: d ? d.nome : c2.chave };
      });
      //  "Cada cômodo pode conter uma mobília" (Heróis de Arton, p. 250)
      const porComodo = {};
      b.mobilias.forEach(m => { if (m.comodoId) porComodo[m.comodoId] = (porComodo[m.comodoId] || 0) + 1; });
      mobLista = b.mobilias.map((m, mi) => {
        const d = mobiliaDef(m.chave);
        if (!d) return `
          <div class="bs-item bs-item--desconhecido">
            <div class="bs-item-cab">
              <span class="bs-item-nome">⚠ Mobília que o catálogo não conhece: <code>${esc(m.chave)}</code></span>
              <button class="bs-mini bs-mini--del" data-acao="del-mobilia" ${ds} data-i="${mi}" title="Remover mobília">✕</button>
            </div>
          </div>`;
        const vincOpts = `<option value="">Exterior / avulsa</option>` + comodoVinc.map(cv =>
          `<option value="${cv.id}" ${cv.id === m.comodoId ? 'selected' : ''}>${esc(cv.nome)}</option>`).join('');
        return `
          <div class="bs-item">
            <div class="bs-item-cab">
              <span class="bs-item-nome">🪑 ${esc(d.nome)}</span>
              ${d.seg ? `<span class="bs-tag-seg">🛡 +${d.seg}</span>` : ''}
              <span class="bs-item-custo">${moeda(d.preco)}</span>
              <button class="bs-mini bs-mini--del" data-acao="del-mobilia" ${ds} data-i="${mi}" title="Remover mobília">✕</button>
            </div>
            <div class="bs-item-efeito">${esc(d.efeito)}</div>
            <div class="bs-item-onde">Instalação: ${esc(d.onde)}</div>
            <label class="bs-item-vinc">Instalada em
              <select class="bs-select bs-select--mini" data-campo="mobilia-comodo" ${ds} data-i="${mi}">${vincOpts}</select>
            </label>
            ${m.comodoId && porComodo[m.comodoId] > 1 ? '<div class="bs-item-prereq">⚠ outra mobília já está neste cômodo — cada cômodo comporta uma (Heróis de Arton, p. 250)</div>' : ''}
          </div>`;
      }).join('');
    }
    const blocoMobilias = `
      <div class="bs-bloco">
        <h3 class="bs-bloco-tit">🪑 Mobílias <span class="bs-bloco-cont">${b.mobilias.length}</span></h3>
        ${mobLista}
        <div class="bs-add-linha">${mobAdd}</div>
      </div>`;

    // ── Residentes & Inventário ──
    // Caixas ricas: barra de formatação (grifos, ▣ caixa, 📖 descrição) +
    // Ctrl+B / Ctrl+I — a mesma da aba Combates, via window.GA_barraRica().
    // Residentes e Inventário da base são editáveis dos DOIS lados: o
    // data-jog-edita marca a caixa como "os jogadores também escrevem
    // aqui" (é o que o modo-jogador.js consulta para não travá-la).
    const barra = window.GA_barraRica();
    const caixaRica = (campo, valorHtml, dica) => `
          <div class="ga-rich-wrap ga-rich-wrap--barra" data-jog-edita>
            ${barra}
            <div class="bs-textarea ga-rich" contenteditable="true" spellcheck="true"
                 data-campo="${campo}" ${ds} data-ph="${esc(dica)}">${valorHtml}</div>
          </div>`;
    const blocoTextos = `
      <div class="bs-bloco bs-bloco--duplo">
        <div class="bs-meio">
          <h3 class="bs-bloco-tit">🧑‍🤝‍🧑 Residentes</h3>
          ${caixaRica('residentes', b.residentesHtml, 'Quem mora ou se beneficia da base — um por linha…')}
        </div>
        <div class="bs-meio">
          <h3 class="bs-bloco-tit">🎒 Inventário da base</h3>
          ${caixaRica('inventario', b.inventarioHtml, 'Itens deixados na base pelos jogadores, suprimentos, tesouros guardados…')}
        </div>
      </div>
      <div class="bs-bloco bs-bloco--compartilhado">
        <h3 class="bs-bloco-tit">📝 Inventário dos jogadores <span class="bs-tag-compart">compartilhado · mesa ao vivo</span></h3>
        <p class="bs-compart-dica">${ehJogador()
          ? 'Esta caixa é de vocês — escrevam o que o grupo deixa aqui. Aparece para todos na mesa ao vivo.'
          : 'Caixa que os jogadores podem escrever em jogadores.html (todos editam juntos). Você vê aqui, mas quem edita são eles.'}</p>
        <div class="ga-rich-wrap ga-rich-wrap--barra" ${ehJogador() ? 'data-jog-edita' : ''}>
          ${ehJogador() ? barra : ''}
          <div class="bs-textarea bs-compart-area ga-rich" spellcheck="true"
               contenteditable="${ehJogador() ? 'true' : 'false'}"
               data-campo-compart="invjogadores" data-base-id="${esc(b.id)}"
               data-ph="${ehJogador() ? 'Ex.: 3 poções de cura, corda élfica, o mapa que achamos…' : '(vazio — os jogadores ainda não escreveram nada)'}">${invJogadoresHtmlDe(b.id)}</div>
        </div>
        ${ehJogador() ? '' : `<button type="button" class="bs-compart-limpar" data-acao="limpar-invjogadores" ${ds} title="Apagar o que os jogadores escreveram nesta base">🗑 Limpar</button>`}
      </div>`;

    return `
      <div class="bs-base${b.visivelJogadores ? '' : ' bs-base--oculta'}">
        <div class="bs-base-cab">
          <button class="bs-toggle" data-acao="toggle-base" ${ds} title="Recolher">▾</button>
          <input class="bs-base-nome" type="text" value="${esc(b.nome)}" data-campo="nome" ${ds} placeholder="Nome da base…">
          <span class="bs-base-tag">${esc(pd.nome)}</span>
          ${b.sitio ? `<span class="bs-base-tag bs-base-tag--sitio">⛩ Sítio</span>` : ''}
          ${!b.visivelJogadores ? `<span class="bs-base-tag bs-base-tag--oculta" title="Não é enviada para jogadores.html">🙈 Só o mestre vê</span>` : ''}
          <span class="bs-flex"></span>
          <button class="bs-mini" data-acao="toggle-visivel" ${ds}
                  title="${b.visivelJogadores ? 'Visível para os jogadores — clique para esconder (rascunho/futuro)' : 'Escondida dos jogadores — clique para mostrar'}">${b.visivelJogadores ? '👁' : '🙈'}</button>
          <button class="bs-mini" data-acao="subir-base" ${ds} ${semSubir} title="Mover para cima">↑</button>
          <button class="bs-mini" data-acao="descer-base" ${ds} ${semDescer} title="Mover para baixo">↓</button>
          <button class="bs-mini bs-mini--del" data-acao="del-base" ${ds} title="Remover base">✕</button>
        </div>
        <div class="bs-base-corpo">
          ${identidade}
          ${calculos}
          ${blocoComodos}
          ${blocoMobilias}
          ${window.GA_Bau ? window.GA_Bau.html(b.id) : ''}
          ${blocoTextos}
        </div>
      </div>`;
  }

  // ═══════════════════════════════════════════════════════════════
  //  EVENTOS
  // ═══════════════════════════════════════════════════════════════
  function aoClicar(e) {
    const alvo = e.target.closest('[data-acao]');
    if (!alvo) return;
    const acao = alvo.dataset.acao;

    if (acao === 'add-base') {
      dados.bases.push(novaBase(dados.bases.length + 1));
      salvar(); render(); return;
    }
    if (acao === 'del-base') {
      const b = pegarBase(alvo);
      if (!b) return;
      const noBau = window.GA_Bau ? window.GA_Bau.resumo(b.id) : '';
      if ((b.comodos.length || b.mobilias.length || b.residentes || b.inventario || noBau)
          && !confirm('Remover a base «' + (b.nome || 'sem nome') + '» e tudo dela?' +
            (noBau ? '\n\nO baú dela guarda ' + noBau + '. Ele NÃO é apagado: outra base poderá recolher o conteúdo.' : ''))) return;
      const i = dados.bases.indexOf(b);
      dados.bases.splice(i, 1);
      salvarAgora(); render();
      //  a caixa dos jogadores no banco só é limpa quando o "desfazer" expira
      desfazerOu('Base «' + (b.nome || 'sem nome') + '» removida',
        () => { dados.bases.splice(Math.min(i, dados.bases.length), 0, b); salvarAgora(); render(); },
        () => { ['residentes', 'inventario', 'jogadores'].forEach(c => limparInbox(b.id, c)); });
      return;
    }
    if (acao === 'toggle-base') {
      const b = pegarBase(alvo); if (!b) return; b.aberta = !b.aberta;
      salvar(); render(); return;
    }
    if (acao === 'toggle-visivel') {
      const b = pegarBase(alvo); if (!b) return; b.visivelJogadores = !b.visivelJogadores;
      salvar(); render(); return;
    }
    if (acao === 'subir-base' || acao === 'descer-base') {
      const i = idxBase(alvo);
      const j = (acao === 'subir-base') ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= dados.bases.length) return;
      const tmp = dados.bases[i]; dados.bases[i] = dados.bases[j]; dados.bases[j] = tmp;
      salvar(); render(); return;
    }
    if (acao === 'del-comodo') {
      const b = pegarBase(alvo); if (!b) return;
      const i = +alvo.dataset.i, c = b.comodos[i]; if (!c) return;
      b.comodos.splice(i, 1);
      //  a mobília que estava nele fica solta (não aponta para o nada)
      const soltas = b.mobilias.filter(m => m.comodoId === c.id);
      soltas.forEach(m => { m.comodoId = ''; });
      salvarAgora(); render();
      const d = comodoDef(c.chave);
      desfazerOu('Cômodo ' + (d ? d.nome : c.chave) + ' removido', () => {
        b.comodos.splice(Math.min(i, b.comodos.length), 0, c);
        soltas.forEach(m => { m.comodoId = c.id; });
        salvarAgora(); render();
      });
      return;
    }
    if (acao === 'del-mobilia') {
      const b = pegarBase(alvo); if (!b) return;
      const i = +alvo.dataset.i, m = b.mobilias[i]; if (!m) return;
      b.mobilias.splice(i, 1);
      salvarAgora(); render();
      const d = mobiliaDef(m.chave);
      desfazerOu('Mobília ' + (d ? d.nome : m.chave) + ' removida', () => {
        b.mobilias.splice(Math.min(i, b.mobilias.length), 0, m); salvarAgora(); render();
      });
      return;
    }
    if (acao === 'dano-comodo') {
      const b = pegarBase(alvo); if (!b) return;
      const c = b.comodos[+alvo.dataset.i]; if (!c) return;
      c.danificado = !c.danificado;
      salvar(); render(); return;
    }
    if (acao === 'seg-menos' || acao === 'seg-mais') {
      const b = pegarBase(alvo); if (!b) return;
      b.segAjuste = (parseInt(b.segAjuste, 10) || 0) + (acao === 'seg-mais' ? 1 : -1);
      salvar(); render(); return;
    }
    if (acao === 'exportar-json') { exportarJSON(); return; }
    if (acao === 'exportar-txt')  { exportarTXT();  return; }
    if (acao === 'limpar-invjogadores') {
      const b = pegarBase(alvo);
      if (!b) return;
      if (!confirm('Apagar o que os jogadores escreveram no inventário desta base?')) return;
      limparInbox(b.id, 'jogadores');   // só a caixa deles; não mexe no resto
      render(); return;
    }
    if (acao === 'importar-backup') {
      const inp = document.getElementById('bsImportFile');
      if (inp) inp.click();
      return;
    }
  }

  function desfazerOu(texto, aoDesfazer, depois) {
    if (window.GA_GuardaLocal) window.GA_GuardaLocal.desfazer(texto, aoDesfazer, depois);
    else if (depois) depois();
  }

  // input — caixas de texto/número (não re-renderiza, mantém o foco)
  function aoEntrada(e) {
    const el = e.target;

    // "Inventário dos jogadores" (só editável na visão dos jogadores):
    // mora só na caixa de entrada compartilhada — NÃO toca em dados.bases
    // nem chama salvar(). É um canal à parte, do começo ao fim.
    if (el.dataset && el.dataset.campoCompart === 'invjogadores') {
      gravarInbox(el.dataset.baseId, 'jogadores', el.innerHTML);
      return;
    }

    const campo = el.dataset && el.dataset.campo;
    if (!campo || el.dataset.b == null) return;
    const b = pegarBase(el);
    if (!b) return;

    if (campo === 'nome')       { b.nome = el.value; salvar(); return; }
    // Residentes e Inventário da base: campos normais do arquivo do mestre,
    // que os jogadores TAMBÉM editam. Os dois lados gravam em dados.bases
    // (para a caixa mostrar na hora e o export .txt continuar certo). A
    // diferença é o que fazem com a caixa de entrada: o jogador põe a
    // edição lá, para chegar ao mestre; o mestre tira o que houver lá, para
    // uma edição antiga dos jogadores não voltar por cima da dele depois.
    if (CAMPOS_JOGADOR.indexOf(campo) >= 0) {
      const html = el.innerHTML;
      b[campo + 'Html'] = html;
      b[campo] = window.htmlParaTexto(html);   // espelho puro (export .txt)
      salvar();
      if (ehJogador()) gravarInbox(b.id, campo, html);
      else             limparInbox(b.id, campo);
      return;
    }
    if (campo === 'segAjuste')  { b.segAjuste = parseInt(el.value, 10) || 0; salvar(); atualizarSeg(el, b); return; }
  }

  // Atualiza só o número de segurança ao digitar o ajuste (sem re-render).
  function atualizarSeg(el, b) {
    const card = el.closest('.bs-base');
    if (!card) return;
    const c = calc(b);
    const val = card.querySelector('.bs-stat .bs-stat-val');
    // o valor de segurança é o 4º stat; busca pelo rótulo para garantir
    card.querySelectorAll('.bs-stat').forEach(st => {
      const rot = st.querySelector('.bs-stat-rot');
      if (rot && rot.textContent.trim() === 'Segurança') {
        const v = st.querySelector('.bs-stat-val');
        if (v) v.textContent = '🛡 ' + c.seg;
      }
    });
  }

  // change — selects e checkboxes (re-renderiza p/ recalcular)
  function aoMudar(e) {
    const el = e.target;
    const campo = el.dataset && el.dataset.campo;
    if (el.id === 'bsImportFile') { aoEscolherBackup(e); return; }
    if (!campo || el.dataset.b == null) return;
    const b = pegarBase(el);
    if (!b) return;

    if (campo === 'tipo')  { b.tipo = el.value; salvar(); render(); return; }
    if (campo === 'porte') { b.porte = el.value; salvar(); render(); return; }
    if (campo === 'sitio') { b.sitio = el.checked; salvar(); render(); return; }
    if (campo === 'add-comodo') {
      if (el.value) { b.comodos.push({ id: uid('cm'), chave: el.value }); salvar(); render(); }
      return;
    }
    if (campo === 'add-mobilia') {
      if (el.value) { b.mobilias.push({ id: uid('mb'), chave: el.value, comodoId: '' }); salvar(); render(); }
      return;
    }
    if (campo === 'mobilia-comodo') {
      const m = b.mobilias[+el.dataset.i];
      if (m) { m.comodoId = el.value; salvar(); }
      return;
    }
  }

  // ── BACKUP / EXPORTAÇÃO ──────────────────────────────────────────
  function exportarJSON() {
    if (!dados.bases.length) { alert('Não há bases para exportar.'); return; }
    const pacote = { app: 'Grifos Alados', tipo: 'bases', versao: 1, exportadoEm: new Date().toISOString(), bases: dados.bases };
    baixarTxt(`bases_${carimboArquivo()}.json`, JSON.stringify(pacote, null, 2));
  }

  function exportarTXT() {
    if (!dados.bases.length) { alert('Não há bases para exportar.'); return; }
    let txt = ['══════════════════════════════════════════════',
               '   GRIFOS ALADOS · BASES DO GRUPO',
               `   Exportado em ${new Date().toLocaleString('pt-BR')}`,
               '══════════════════════════════════════════════'].join('\n') + '\n';
    dados.bases.forEach(b => {
      const c = calc(b); const pd = porteDef(b.porte); const td = b.tipo ? tipoDef(b.tipo) : null;
      txt += `\n\n■ ${b.nome || '(base sem nome)'}\n${'═'.repeat(46)}`;
      txt += `\n  Porte: ${pd.nome} (até ${pd.comodos} cômodos)`;
      txt += `\n  Tipo: ${td ? td.nome : '—'}${b.sitio ? '  [Sítio Sagrado: custos pela metade]' : ''}`;
      txt += `\n  Custo investido: ${moeda(c.total)} (porte ${moeda(c.custoPorte)} · cômodos ${moeda(c.custoComodos)} · mobílias ${moeda(c.custoMobilias)})`;
      txt += `\n  Manutenção: ${moeda(c.manut)}/aventura`;
      txt += `\n  Segurança: ${c.seg}`;
      txt += `\n  Cômodos (${c.usados}/${c.maxComodos}):`;
      if (b.comodos.length) b.comodos.forEach(cm => { const d = comodoDef(cm.chave); if (d) txt += `\n    • ${d.nome}`; });
      else txt += `\n    (nenhum)`;
      txt += `\n  Mobílias:`;
      if (b.mobilias.length) b.mobilias.forEach(mb => { const d = mobiliaDef(mb.chave); if (d) txt += `\n    • ${d.nome} (${moeda(d.preco)})`; });
      else txt += `\n    (nenhuma)`;
      if ((b.residentes || '').trim()) txt += `\n  Residentes:\n${b.residentes.trim().split('\n').map(l => '    ' + l).join('\n')}`;
      if ((b.inventario || '').trim()) txt += `\n  Inventário:\n${b.inventario.trim().split('\n').map(l => '    ' + l).join('\n')}`;
    });
    baixarTxt(`bases_${carimboArquivo()}.txt`, txt + '\n');
  }

  function aoEscolherBackup(e) {
    const input = e.target;
    if (!input || input.id !== 'bsImportFile' || !input.files || !input.files.length) return;
    const arq = input.files[0];
    input.value = '';
    const leitor = new FileReader();
    leitor.onload = () => {
      let parsed;
      try { parsed = JSON.parse(leitor.result); }
      catch (err) { alert('Arquivo inválido — não é um backup .json do Grifos Alados.'); return; }
      if (parsed && parsed.tipo && parsed.tipo !== 'bases') {
        alert('Este arquivo é um backup de "' + parsed.tipo + '", não das Bases.'); return;
      }
      const bruto = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.bases) ? parsed.bases : null);
      const bases = bruto && bruto.filter(b => b && typeof b === 'object' && !Array.isArray(b));
      if (!bases || !bases.length) { alert('Backup sem bases válidas — verifique o arquivo.'); return; }
      bases.forEach(b => { b.id = uid('base'); normalizarBase(b); });
      const totalAtual = dados.bases.length;
      const overlay = GA_abrirModal(`
        <div class="ga-modal-cab"><span>⬆ Importar bases</span><button class="ga-modal-x" data-ga-fechar title="Fechar">✕</button></div>
        <p class="ga-modal-dica">O arquivo traz <strong>${bases.length} base${bases.length !== 1 ? 's' : ''}</strong>. Você tem ${totalAtual} no momento.</p>
        <div class="ga-modal-acoes">
          <button class="ga-btn-sec" data-ga-fechar>Cancelar</button>
          <button class="ga-btn-sec" data-imp-modo="adicionar">➕ Adicionar</button>
          <button class="ga-btn-principal" data-imp-modo="substituir">♻ Substituir tudo</button>
        </div>`);
      overlay.addEventListener('click', ev => {
        const btn = ev.target.closest('[data-imp-modo]');
        if (!btn) return;
        if (btn.dataset.impModo === 'substituir') {
          if (totalAtual && !confirm('Isto APAGA as ' + totalAtual + ' bases atuais. Continuar?')) return;
          dados.bases = bases;
        } else {
          dados.bases = dados.bases.concat(bases);
        }
        salvarAgora(); overlay._fechar(); render();
      });
    };
    leitor.onerror = () => alert('Não foi possível ler o arquivo.');
    leitor.readAsText(arq);
  }

  // ── API pública (edição dos jogadores) ──────────────────────────────
  //  O sync-jogador chama isto ao receber as bases do mestre: relê o
  //  localStorage (já escrito pelo sync) e redesenha — sem recarregar a
  //  página. Resolve a corrida do 1º carregamento (init lê antes do sync
  //  escrever) e não pisca a tela.
  window.GA_Bases = {
    recarregar: function () { carregar(); redesenharDeFora(); },
    //  para o 🦴 Extrair recursos do ⚔ Combates (26/11/2026): a lista das
    //  bases desta campanha e uma linha a mais no inventário de uma delas.
    //  expande (se estiver recolhida) e leva até o baú dela
    abrir: function (id) {
      const b = (dados.bases || []).find(x => x.id === id); if (!b) return;
      if (!b.aberta) { b.aberta = true; salvar(); render(); }
      setTimeout(() => {
        const el = [...document.querySelectorAll('[data-bau-base]')].find(x => x.dataset.bauBase === id);
        if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }, 60);
    },
    lista: function () { return (dados.bases || []).map(b => ({ id: b.id, nome: b.nome || 'Base sem nome' })); },
    guardar: function (id, linha) {
      const b = (dados.bases || []).find(x => x.id === id);
      if (!b) return '';
      const txt = String(linha || '').trim();
      b.inventario = (b.inventario ? b.inventario.replace(/\s+$/, '') + '\n' : '') + txt;
      b.inventarioHtml = (b.inventarioHtml ? b.inventarioHtml + '<br>' : '') + window.GA_esc(txt);
      salvar(); redesenharDeFora();
      return b.nome || 'sem nome';
    },
    // Chegou algo na caixa de entrada compartilhada. `souODono` = estamos no
    // index.html do mestre (aí a edição é absorvida para o arquivo dele e a
    // entrada é esvaziada). Devolve true se a tela precisa ser redesenhada.
    receberInbox: function (mapa, souODono) {
      const mudou = window.GA_basesAbsorverInbox(mapa, souODono);
      if (mudou) redesenharDeFora();
      return mudou;
    },
  };
  //  o que chega de FORA (outra aba, a mesa, a conta) não redesenha debaixo
  //  do cursor de quem está escrevendo: espera ele sair do campo
  function redesenharDeFora() {
    const cont = document.getElementById('bases-content');
    if (window.GA_GuardaLocal && cont) window.GA_GuardaLocal.redesenhar(cont, render);
    else render();
  }

  // ── INICIALIZAÇÃO ────────────────────────────────────────────────
  function init() {
    const secao = document.getElementById('bases');
    if (!secao) return;
    carregar();
    try { render(); }
    catch (err) {
      console.error('[bases] falha ao renderizar:', err);
      const cont = document.getElementById('bases-content');
      if (cont) cont.innerHTML = `<div class="bs-erro"><strong>Erro ao montar a aba:</strong><br>${esc(err && err.message ? err.message : String(err))}</div>`;
    }
    secao.addEventListener('click', aoClicar);
    secao.addEventListener('input', aoEntrada);
    secao.addEventListener('change', aoMudar);
    // campos ricos: 📖 descrição pendurada + colar limpo (handlers globais)
    secao.addEventListener('mousedown', window.GA_richDescMousedown);
    secao.addEventListener('paste', window.GA_richPaste);
    // Ao fechar/esconder, só grava se ESTA aba tem edição pendente. Ver GA_SyncAbas.
    window.addEventListener('beforeunload', () => { if (_sujo) salvarAgora(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && _sujo) salvarAgora(); });

    // conversa entre abas: outra aba mexeu nas bases → esta relê, a menos
    // que tenha edição própria pendente. Ver GA_SyncAbas.
    window.GA_SyncAbas({ chave: STORAGE_KEY, sujo: () => _sujo, recarregar: () => { carregar(); redesenharDeFora(); } });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // ── A GAVETA DA CONTA (05/10/2026) ──────────────────────────────
  //  POR QUE ISTO EXISTIA DE MENOS. Desde 18/09/2026 o bestiário, o mapa,
  //  as anotações e as preferências seguem a CONTA (docs/gaveta-da-conta.md).
  //  As Bases e as Viagens ficaram de fora — e eram as duas únicas áreas
  //  grandes do mestre ainda presas ao localStorage, que é por ENDEREÇO.
  //  Resultado: trocar github.io por vercel.app, abrir o index.html do
  //  disco, usar outro computador ou limpar os dados do site fazia as
  //  bases e as viagens "sumirem" — enquanto tudo o mais reaparecia. Era
  //  exatamente o que o Caique via: "eu coloco mas eles somem".
  //
  //  Política 'perguntar': isto é CONTEÚDO, e conteúdo não se resolve por
  //  relógio. Se mudou dos dois lados, quem escolhe é quem escreveu.
  //
  //  SÓ NO index.html. No jogadores.html esta mesma chave é um ESPELHO
  //  escrito pelo sync-jogador (e já podado pelo 🙈 do mestre). Subir esse
  //  espelho para a gaveta de alguém faria a cópia podada descer, um dia,
  //  por cima do arquivo inteiro. Por isso a inscrição não acontece lá.
  //
  //  `aberta` é estado de TELA (o cartão expandido ou recolhido) e sai da
  //  cópia guardada: sem isso, abrir um cartão num aparelho já bastaria
  //  para a gaveta achar que o conteúdo divergiu.
  //
  //  ARMADILHA DE ORDEM. Quem acende a trava de jogador é o modo-jogador.js,
  //  que no jogadores.html carrega DEPOIS deste arquivo — perguntar agora
  //  pelo GA_ehJogador() responderia "não" nas duas páginas. Por isso a
  //  inscrição espera o DOMContentLoaded, que por definição só dispara
  //  depois de TODOS os scripts `defer` terem rodado. (E não serve o
  //  `readyState === 'loading'` de sempre: com `defer` ele já é
  //  'interactive' quando este trecho roda — ver a nota do
  //  defer-readystate-interactive.)
  (function () {
    function semEstadoDeTela(texto) {
      try {
        const d = JSON.parse(texto);
        (d.bases || []).forEach(b => { delete b.aberta; });
        return JSON.stringify(d);
      } catch (e) { return texto; }
    }
    function inscrever() {
      if (window.GA_ehJogador && window.GA_ehJogador()) return;
      //  UMA VAGA POR CAMPANHA (02/11/2026) — era uma só para todas.
      //
      //  A chave LOCAL sempre foi por campanha (`GA_Sala.chave` →
      //  `grifosAlados.bases@nuevosol`), mas o nome da área era
      //  `'bases'` seco, e é ele que vira `usuarios/<uid>/gaveta/<nome>`.
      //  Resultado, provado passo a passo: abrir a Penitência
      //  SUBSTITUÍA na conta as bases do Nuevo Sol, sem tarja nenhuma —
      //  a conta guardava sempre a última campanha aberta. E num
      //  aparelho novo, abrir a Penitência trazia a base do Nuevo Sol.
      //  Nada se perdia para sempre (o `mesas/<id>/dados` tem a cópia
      //  certa de cada campanha, e o 📡 a devolve a quem chega vazio),
      //  mas a conta entregava a campanha errada.
      //
      //  SEM MIGRAÇÃO, DE PROPÓSITO. O nó antigo `gaveta/bases` tem o
      //  conteúdo de UMA campanha e não diz de qual — ler dele seria
      //  chutar. Ele fica onde está, intacto, e passa a ser a vaga do
      //  HUB (fora de campanha, `GA_Sala.id` é vazio e o nome volta a
      //  ser `'bases'`). As vagas novas se enchem sozinhas: na primeira
      //  abertura de cada campanha o banco não conhece a área, e a
      //  gaveta sobe a cópia daqui — que é a certa daquela campanha.
      const inscricao = {
        nome: 'bases' + (GA_Sala.id ? '@' + GA_Sala.id : ''),
        rotulo: 'Bases do grupo' + (GA_Sala.id ? ' — campanha «' + GA_Sala.id + '»' : ''),
        chave: STORAGE_KEY,
        politica: 'perguntar',
        paraGuardar: semEstadoDeTela,
        aoReceber: function () { carregar(); redesenharDeFora(); },
      };
      if (window.GA_Gaveta) window.GA_Gaveta.registrar(inscricao);
      else (window.GA_GavetaFila = window.GA_GavetaFila || []).push(inscricao);
    }
    if (document.readyState === 'complete') inscrever();
    else document.addEventListener('DOMContentLoaded', inscrever);
  })();

})();
