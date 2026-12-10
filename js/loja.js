// ═══════════════════════════════════════════════════════════════════
//  LOJA.JS — Renderiza as lojas geradas por js/loja_completa.js
//  Localização: /grifos-alados/js/loja.js
//  A loja é gerada inteiramente no navegador (sem servidor).
//  Requer que loja_completa.js seja carregado ANTES deste arquivo.
// ═══════════════════════════════════════════════════════════════════

(function () {
  'use strict';

  // ── CONFIGURAÇÃO ────────────────────────────────────────────────
  const TIPO_ICONES = {
    weapon:    '⚔',
    armor:     '🛡',
    misc:      '🎒',
    arma:      '⚔',
    armadura:  '🛡',
    esoterico: '🔮',
    acessorio: '💍',
  };

  const TIPO_LABELS = {
    weapon:    'Armas',
    armor:     'Armaduras & Escudos',
    misc:      'Equipamentos & Itens',
    arma:      'Armas',
    armadura:  'Armaduras & Escudos',
    esoterico: 'Esotéricos',
    acessorio: 'Acessórios',
  };

  const ORDEM_TIPOS_NORMAL   = ['weapon', 'armor', 'misc'];
  const ORDEM_TIPOS_ESPECIAL = ['arma', 'armadura', 'esoterico', 'acessorio'];

  // ── INICIALIZAÇÃO ────────────────────────────────────────────────
  // Carrega a loja quando a aba é clicada (lazy) ou se já estiver ativa.
  let _carregado = false;

  // Chave do localStorage onde os ajustes de geração ficam guardados.
  const CONFIG_STORAGE_KEY = 'grifosAlados.lojaConfig';
  // Chave separada para os ajustes da aba de Magias (pergaminhos).
  const MAGIAS_CONFIG_KEY  = 'grifosAlados.magiasConfig';
  // Classificação da comunidade (Livre/Aldeia/Vila/Cidade/Metrópole).
  const COMUN_STORAGE_KEY  = GA_Sala.chave('grifosAlados.lojaComunidade');

  // Histórico das últimas lojas geradas — os DADOS completos ficam
  // salvos no navegador, então a loja exibida sobrevive a F5 e a
  // fechar a página. Máximo de 5 lojas; clicar numa entrada reabre-a.
  const LOG_STORAGE_KEY = GA_Sala.chave('grifosAlados.lojaLog');
  const LOG_SEL_KEY     = GA_Sala.chave('grifosAlados.lojaLogSel');
  const LOG_MAX         = 5;
  let _log    = [];     // [{ id, quando, normal, especial }] — mais nova primeiro
  let _logSel = null;   // id da loja exibida no momento

  // Estado (aberto/fechado) dos painéis de ajuste — sobrevive às
  // re-renderizações da loja dentro da mesma sessão.
  const _ajustesAbertos = { normal: false, especial: false, especificos: false, magias: false };

  // ── HISTÓRICO (localStorage) ─────────────────────────────────────
  function carregarLog() {
    try {
      const txt = localStorage.getItem(LOG_STORAGE_KEY);
      if (txt) _log = JSON.parse(txt);
    } catch (e) {
      console.warn('[loja] Não foi possível carregar o histórico:', e.message);
    }
    if (!Array.isArray(_log)) _log = [];
    _log = _log.filter(en => en && en.id && en.normal && en.especial);
    try { _logSel = localStorage.getItem(LOG_SEL_KEY) || null; } catch (e) {}
  }

  function salvarLog() {
    window.GA_guardar(LOG_STORAGE_KEY, JSON.stringify(_log));
  }

  function salvarLogSel() {
    window.GA_guardar(LOG_SEL_KEY, _logSel || '');
  }

  function entradaSelecionada() {
    for (let i = 0; i < _log.length; i++) if (_log[i].id === _logSel) return _log[i];
    return _log[0] || null;
  }

  // Gera uma loja nova e registra no histórico (vira a exibida).
  // A classificação da comunidade selecionada é fotografada na entrada:
  // caixa rolada na hora, estoques já rolados dentro de gerarLojaNormal.
  function novaEntradaLog() {
    const com   = LojaCompleta.obterComunidade();
    const caixa = LojaCompleta.rolarCaixa(com.classe);
    const ent = {
      id: 'l_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      quando: Date.now(),
      normal:      LojaCompleta.gerarLojaNormal(),
      especial:    LojaCompleta.gerarLojaEspecial(),
      especificos: LojaCompleta.gerarLojaEspecificos(),
      magias:      (typeof Magias !== 'undefined') ? Magias.gerar() : null,
      comunidade: {
        classe:       com.classe,
        semArmasFogo: com.semArmasFogo,
        caixa: caixa ? { formula: caixa.formula, max: caixa.valor, atual: caixa.valor } : null,
        permitir: { encantos: false, pergaminhos: false, especificos: false },
      },
    };
    _log.unshift(ent);
    while (_log.length > LOG_MAX) _log.pop();
    _logSel = ent.id;
    salvarLog(); salvarLogSel();
    return ent;
  }

  function formatarDataLog(ts) {
    const d = new Date(ts);
    const p = n => String(n).padStart(2, '0');
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const secaoLoja = document.getElementById('loja');
    if (!secaoLoja) return;

    // Aplica os ajustes salvos ANTES da primeira geração.
    carregarConfigSalva();
    carregarConfigMagias();
    carregarComunidade();
    carregarLog();

    // Ouvintes delegados — ficam no #loja-content (que nunca é recriado),
    // então não se acumulam a cada re-renderização.
    const lojaContent = document.getElementById('loja-content');
    if (lojaContent) {
      lojaContent.addEventListener('input', aoMudarAjuste);
      lojaContent.addEventListener('input', aoBuscar);
      lojaContent.addEventListener('click', aoClicarAjuste);
      lojaContent.addEventListener('click', aoClicarLog);
      lojaContent.addEventListener('click', aoClicarComunidade);
      lojaContent.addEventListener('click', aoClicarLevar);
      lojaContent.addEventListener('click', aoClicarIndice);
      // o <details> não borbulha o "toggle": escuta na captura
      lojaContent.addEventListener('toggle', aoAbrirSecao, true);
    }

    if (secaoLoja.classList.contains('active')) {
      carregarLoja();
    }

    document.querySelectorAll('.nav-link').forEach(link => {
      if (link.dataset.section === 'loja') {
        link.addEventListener('click', () => carregarLoja());
      }
    });
  });

  // Estamos na "edição dos jogadores" (jogadores.html)? Lá a loja é só
  // espelho do que o mestre transmite — nunca inventamos uma nem gravamos.
  function ehJogador() {
    return document.documentElement.classList.contains('ga-jogador');
  }

  function carregarLoja() {
    if (_carregado) return;
    _carregado = true;

    const container = document.getElementById('loja-content');
    if (!container) return;

    // Restaura a última loja salva; só gera uma nova se não houver nenhuma.
    try {
      let ent = entradaSelecionada();
      if (!ent) {
        // Jogador sem loja transmitida ainda: espera o mestre, não inventa.
        if (ehJogador()) { renderizarAguardando(container); return; }
        ent = novaEntradaLog();
      }
      _logSel = ent.id;
      if (!ehJogador()) salvarLogSel();
      renderizarLoja(container, ent);
    } catch (err) {
      renderizarErro(container, err);
    }
  }

  // Tela de espera da edição dos jogadores (enquanto o mestre não transmitiu).
  //  O 📖 Catálogo não depende da loja do mestre (10/12/2026): enquanto ela
  //  não chega, o jogador já pode folhear tudo o que os livros vendem.
  function renderizarAguardando(container) {
    container.innerHTML = `
      <div class="loja-cabecalho">
        <div class="loja-titulo-principal">Mercado &amp; Encantamentos</div>
        <p class="loja-subtitulo">Aguardando o mestre transmitir a loja…</p>
      </div>
      <p class="loja-vazia">📡 Assim que o mestre rolar (ou abrir) a loja, ela aparece aqui sozinha.</p>
      <div class="loja-cat-solto">
        <div class="loja-divisor-tipo"><hr/><h3>📖 Catálogo</h3><hr/></div>
        <div class="loja-painel ativo" data-catalogo></div>
      </div>`;
    montarCatalogo(container.querySelector('[data-catalogo]'));
  }

  // ── TELA DE ERRO ─────────────────────────────────────────────────
  function renderizarErro(container, err) {
    container.innerHTML = `
      <div class="loja-error">
        <div class="loja-error-titulo">⚠ Não foi possível montar o mercado</div>
        <p class="loja-error-msg">
          A loja é gerada por <code>js/loja_completa.js</code>. Verifique se esse
          arquivo está na pasta <code>js/</code> e se ele é carregado <strong>antes</strong>
          de <code>loja.js</code> no <code>index.html</code>.
        </p>
        <p class="loja-error-detalhe">Detalhe técnico: ${err.message}</p>
      </div>`;
  }

  // ══════════════════════════════════════════════════════════════════
  //  AJUSTES DE GERAÇÃO (por tipo)
  // ══════════════════════════════════════════════════════════════════
  const AJUSTE_ITENS_LABELS = {
    weapon: { icone: '⚔', nome: 'Armas' },
    armor:  { icone: '🛡', nome: 'Armaduras & Escudos' },
    misc:   { icone: '🎒', nome: 'Equipamentos & Itens' },
  };

  const AJUSTE_ENC_LABELS = {
    arma:      { icone: '⚔', nome: 'Armas' },
    armadura:  { icone: '🛡', nome: 'Armaduras' },
    escudo:    { icone: '🔰', nome: 'Escudos' },
    esoterico: { icone: '🔮', nome: 'Esotéricos' },
    acessorio: { icone: '💍', nome: 'Acessórios' },
  };

  // Itens mágicos NOMEADOS. Os rótulos são os das tabelas dos livros —
  // "Armaduras & Escudos" é uma categoria só porque é assim que a Tabela
  // 8-11 do T20 e a 3-10 do Heróis imprimem, e separar aqui inventaria
  // uma divisão que o livro não faz.
  const AJUSTE_ESPEC_LABELS = {
    arma:           { icone: '⚔', nome: 'Armas específicas' },
    armadura:       { icone: '🛡', nome: 'Armaduras & Escudos específicos' },
    esoterico:      { icone: '🔮', nome: 'Esotéricos específicos' },
    acessorioMenor: { icone: '💍', nome: 'Acessórios menores' },
    acessorioMedio: { icone: '📿', nome: 'Acessórios médios' },
    acessorioMaior: { icone: '👑', nome: 'Acessórios maiores' },
  };

  // ── PERSISTÊNCIA (localStorage) ──────────────────────────────────
  function carregarConfigSalva() {
    try {
      const txt = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (txt) LojaCompleta.definirConfig(JSON.parse(txt));
    } catch (e) {
      console.warn('[loja] Não foi possível ler os ajustes salvos:', e.message);
    }
  }

  function salvarConfig() {
    window.GA_guardar(CONFIG_STORAGE_KEY, JSON.stringify(LojaCompleta.obterConfig()));
  }

  // ── PERSISTÊNCIA DOS AJUSTES DE MAGIAS ───────────────────────────
  function carregarConfigMagias() {
    if (typeof Magias === 'undefined') return;
    try {
      const txt = localStorage.getItem(MAGIAS_CONFIG_KEY);
      if (txt) Magias.definirConfig(JSON.parse(txt));
    } catch (e) {
      console.warn('[loja] Não foi possível ler os ajustes de magias:', e.message);
    }
  }

  function salvarConfigMagias() {
    if (typeof Magias === 'undefined') return;
    window.GA_guardar(MAGIAS_CONFIG_KEY, JSON.stringify(Magias.obterConfig()));
  }

  // ── PERSISTÊNCIA DA CLASSIFICAÇÃO DA COMUNIDADE ──────────────────
  function carregarComunidade() {
    try {
      const txt = localStorage.getItem(COMUN_STORAGE_KEY);
      if (txt) LojaCompleta.definirComunidade(JSON.parse(txt));
    } catch (e) {
      console.warn('[loja] Não foi possível ler a classificação salva:', e.message);
    }
  }

  function salvarComunidade() {
    window.GA_guardar(COMUN_STORAGE_KEY, JSON.stringify(LojaCompleta.obterComunidade()));
  }

  // ══════════════════════════════════════════════════════════════════
  //  CLASSIFICAÇÃO DA COMUNIDADE — helpers de exibição
  //  (Ambientes Urbanos, T20 — teto de preço, estoque, caixa e mágicos)
  // ══════════════════════════════════════════════════════════════════
  function _classifDe(ent) {
    const c = ent && ent.comunidade;
    if (!c || !LojaCompleta.CLASSIFICACOES[c.classe]) return 'livre';
    return c.classe;
  }

  // Encantamentos/pergaminhos liberados nesta loja? Pelo livro, itens
  // mágicos à venda são coisa de metrópole; o mestre pode liberar na mão.
  function magicosPermitidos(ent) {
    const cl = LojaCompleta.CLASSIFICACOES[_classifDe(ent)];
    if (!cl || cl.magicos) return { encantos: true, pergaminhos: true, especificos: true };
    const p = (ent.comunidade && ent.comunidade.permitir) || {};
    return { encantos: !!p.encantos, pergaminhos: !!p.pergaminhos, especificos: !!p.especificos };
  }

  // Pergaminhos que realmente ficam à venda: respeitam a permissão e o
  // teto de preço da comunidade (ex.: Vila T$ 1.000 → só 1º e 2º círculos).
  function pergaminhosEfetivos(ent) {
    const lista = (ent.magias && ent.magias.pergaminhos) || [];
    if (!magicosPermitidos(ent).pergaminhos) {
      return { lista: [], cortados: 0, bloqueado: true, teto: null };
    }
    const teto = LojaCompleta.CLASSIFICACOES[_classifDe(ent)].teto;
    if (teto == null) return { lista: lista, cortados: 0, bloqueado: false, teto: null };
    const ok = lista.filter(p => p.precoPergaminho <= teto);
    return { lista: ok, cortados: lista.length - ok.length, bloqueado: false, teto: teto };
  }

  function _fmtT(n) { return Number(n).toLocaleString('pt-BR'); }

  function textoResumoClasse(classe) {
    const cl = LojaCompleta.CLASSIFICACOES[classe] || LojaCompleta.CLASSIFICACOES.livre;
    const partes = [cl.resumo];
    if (cl.caixa) partes.push(`Caixa da comunidade: <strong>${cl.caixa.formula}</strong>.`);
    if (classe === 'metropole') partes.push('Caixa ilimitada.');
    if (!cl.magicos && classe !== 'livre') {
      partes.push('Sem mercado de encantamentos/pergaminhos — liberável nas abas da loja gerada.');
    }
    const pop = cl.pop ? ` <em>(${cl.pop})</em>` : '';
    return `${cl.icone} <strong>${cl.rotulo}</strong>${pop} — ${partes.join(' ')}`;
  }

  // Painel exibido acima das abas: seletor (vale para a PRÓXIMA geração),
  // lei de armas de fogo e a caixa da comunidade da loja EXIBIDA.
  function construirPainelComunidade(ent) {
    const sel = LojaCompleta.obterComunidade();
    const CLS = LojaCompleta.CLASSIFICACOES;
    const opts = LojaCompleta.ORDEM_CLASSIFICACOES.map(k => {
      const cl = CLS[k];
      const pop = cl.pop ? ` — ${cl.pop}` : '';
      return `<option value="${k}" ${sel.classe === k ? 'selected' : ''}>${cl.icone} ${cl.rotulo}${pop}</option>`;
    }).join('');

    const classeExibida = _classifDe(ent);
    const exib  = CLS[classeExibida];
    const igual = sel.classe === classeExibida;

    return `
      <div class="comun-painel">
        <div class="comun-topo">
          <label class="comun-titulo" for="comunClasse">🏛 Qual a classificação da comunidade?</label>
          <select id="comunClasse" class="aj-sel comun-sel" data-comun-classe
                  title="Limites de economia (Ambientes Urbanos, T20) — valem para a próxima loja gerada">
            ${opts}
          </select>
          <label class="mag-switch comun-fogo"
                 title="Lei &amp; Ordem: armas de fogo são proibidas em todo o Reinado">
            <input type="checkbox" data-comun-fogo ${sel.semArmasFogo ? 'checked' : ''}
                   ${sel.classe === 'livre' ? 'disabled' : ''}>
            <span>🚫 Sem armas de fogo (lei do Reinado)</span>
          </label>
        </div>
        <p class="comun-resumo">${textoResumoClasse(sel.classe)}</p>
        <p class="comun-aplicar" ${igual ? 'hidden' : ''}>⚠ A loja exibida foi gerada como
          <strong>${exib.icone} ${exib.rotulo}</strong> — clique em
          <strong>🎲 Gerar Nova Loja</strong> para aplicar a nova classificação.</p>
        ${construirCaixaHTML(ent)}
      </div>`;
  }

  // Bloco da caixa da comunidade (dinheiro p/ comprar itens DOS jogadores).
  function construirCaixaHTML(ent) {
    const classe = _classifDe(ent);
    if (classe === 'livre') return '';
    const cl = LojaCompleta.CLASSIFICACOES[classe];
    const c  = ent.comunidade;
    const rot = `💰 Caixa da comunidade <em>(${cl.icone} ${cl.rotulo} — loja exibida)</em>`;

    if (!c.caixa) {
      return `
        <div class="comun-caixa">
          <div class="comun-caixa-info">
            <span class="comun-caixa-rot">${rot}</span>
            <span class="comun-caixa-valor">T$ ∞ <em>— virtualmente ilimitada</em></span>
          </div>
        </div>`;
    }

    return `
      <div class="comun-caixa">
        <div class="comun-caixa-info">
          <span class="comun-caixa-rot">${rot}</span>
          <span class="comun-caixa-valor" data-caixa-valor>T$ ${_fmtT(c.caixa.atual)}
            <em>de T$ ${_fmtT(c.caixa.max)} (${c.caixa.formula})</em></span>
        </div>
        <div class="comun-caixa-acoes">
          <input type="number" class="aj-num comun-caixa-input" placeholder="T$"
                 title="Quanto a comunidade pagou aos jogadores (negativo devolve à caixa)">
          <button type="button" class="comun-caixa-btn" data-caixa-descontar>− Descontar</button>
          <button type="button" class="comun-caixa-btn" data-caixa-rolar
                  title="Rola a caixa de novo (nova semana, chegada de caravana…)">🎲 Re-rolar</button>
        </div>
        <p class="comun-caixa-dica">É quanto a comunidade tem para <strong>comprar itens dos
          jogadores</strong> ou pagá-los (regra padrão: um item usado vende por metade do preço
          de lista; <strong>equipamento purista vende por um quarto</strong>, porque quase
          ninguém quer lidar com ele). Registre cada venda descontando daqui.</p>
      </div>`;
  }

  // Aviso exibido nas abas Especial/Magias quando a comunidade não tem
  // mercado mágico (com a caixinha de liberar mesmo assim).
  function avisoMagicosHTML(ent, chave, rotulo) {
    const classe = _classifDe(ent);
    const cl = LojaCompleta.CLASSIFICACOES[classe];
    if (!cl || cl.magicos) return '';
    const marcado = !!(ent.comunidade.permitir && ent.comunidade.permitir[chave]);
    return `
      <div class="comun-aviso">
        <p class="comun-aviso-txt"><strong>${cl.icone} ${cl.rotulo}:</strong> pelo livro, itens
          mágicos à venda são coisa de metrópoles (em leilões exclusivos) — nesta comunidade
          não há mercado de ${rotulo}.</p>
        <label class="mag-switch">
          <input type="checkbox" data-permitir="${chave}" ${marcado ? 'checked' : ''}>
          <span>Permitir mesmo assim nesta loja</span>
        </label>
      </div>`;
  }

  // Atualiza resumo/hint/toggle após mudar o seletor (sem re-renderizar).
  function atualizarResumoComunidadeDOM() {
    const cont = document.getElementById('loja-content');
    if (!cont) return;
    const sel    = cont.querySelector('[data-comun-classe]');
    const resumo = cont.querySelector('.comun-resumo');
    if (sel && resumo) resumo.innerHTML = textoResumoClasse(sel.value);
    const fogo = cont.querySelector('[data-comun-fogo]');
    if (fogo && sel) fogo.disabled = (sel.value === 'livre');
    const hint = cont.querySelector('.comun-aplicar');
    if (hint && sel) hint.hidden = (sel.value === _classifDe(entradaSelecionada()));
  }

  // ── EVENTO: cliques da comunidade (caixa e estoque) ───────────────
  function aoClicarComunidade(e) {
    // baixa/devolução de estoque no card
    const est = e.target.closest('[data-est-idx]');
    if (est) {
      const ent = entradaSelecionada();
      if (!ent) return;
      const linha = (ent.normal.itens || [])[Number(est.dataset.estIdx)];
      if (!linha || linha.estoque == null) return;
      const max = linha.estoqueMax != null ? linha.estoqueMax : linha.estoque;
      linha.estoque = e.shiftKey
        ? Math.min(max, linha.estoque + 1)
        : Math.max(0, linha.estoque - 1);
      salvarLog();
      est.innerHTML = linha.estoque > 0
        ? `📦 Estoque: <strong>${linha.estoque}</strong>`
        : '📦 Esgotado';
      est.classList.toggle('item-estoque--zero', linha.estoque === 0);
      const card = est.closest('.item-card');
      if (card) card.classList.toggle('item-card--esgotado', linha.estoque === 0);
      return;
    }

    // caixa da comunidade: descontar venda / re-rolar
    if (e.target.closest('[data-caixa-descontar]')) {
      const ent = entradaSelecionada();
      const cx  = ent && ent.comunidade && ent.comunidade.caixa;
      if (!cx) return;
      const inp = document.querySelector('#loja-content .comun-caixa-input');
      const v   = inp ? Number(inp.value) : NaN;
      if (!v || isNaN(v)) return;
      cx.atual = Math.max(0, Math.min(cx.max, cx.atual - v));
      salvarLog();
      if (inp) inp.value = '';
      atualizarCaixaDOM(cx);
      return;
    }
    if (e.target.closest('[data-caixa-rolar]')) {
      const ent = entradaSelecionada();
      if (!ent || !ent.comunidade) return;
      const rolado = LojaCompleta.rolarCaixa(ent.comunidade.classe);
      if (!rolado) return;
      ent.comunidade.caixa = { formula: rolado.formula, max: rolado.valor, atual: rolado.valor };
      salvarLog();
      atualizarCaixaDOM(ent.comunidade.caixa);
    }
  }

  function atualizarCaixaDOM(cx) {
    const span = document.querySelector('#loja-content [data-caixa-valor]');
    if (span) {
      span.innerHTML = `T$ ${_fmtT(cx.atual)} <em>de T$ ${_fmtT(cx.max)} (${cx.formula})</em>`;
    }
  }

  // ── CONTROLADOR GENÉRICO (modo / quantidade / chance / repetir) ──
  //  Monta uma linha de ajuste com seletor de MODO e os controles que
  //  cada modo usa. O CSS escurece os controles fora do modo atual.
  //    grupo: 'itens' | 'encantos'  ·  tipo: chave do tipo/categoria
  //    total: quantos itens daquele tipo existem no catálogo
  //    cfg:   { modo, qtd, prob, repetir, [descMin, descMax] }
  //  ♿ (09/12/2026) o controle que o modo escolhido não usa já fica esmaecido
  //  e sem clique (CSS, `.aj-linha[data-modo]`); faltava o teclado e o leitor
  //  de tela: o `disabled` tira o controle do Tab e o anuncia como indisponível.
  const AJ_FORA = { quantidade: ['prob'], porcentagem: ['qtd', 'repetir'] };
  const ajFora = (modo, bloco) => ((AJ_FORA[modo] || []).indexOf(bloco) >= 0 ? ' disabled' : '');
  function marcarForaDoModo(linha) {
    ['qtd', 'prob', 'repetir'].forEach(b => linha.querySelectorAll('.aj-c-' + b + ' input').forEach(i => { i.disabled = !!ajFora(linha.dataset.modo, b); }));
  }

  function construirControladorLinha(grupo, tipo, lb, total, cfg, comDesconto) {
    const modo = cfg.modo || 'quantidade';
    const opt  = (v, txt) => `<option value="${v}" ${modo === v ? 'selected' : ''}>${txt}</option>`;

    const desconto = comDesconto ? `
          <div class="aj-controle aj-c-desc">
            <label class="aj-label">Desconto aplicável</label>
            <div class="aj-desconto">
              <span>de</span>
              <input type="number" class="aj-num" min="0" max="99" value="${cfg.descMin}"
                     data-grupo="${grupo}" data-tipo="${tipo}" data-campo="descMin"
                     aria-label="Desconto mínimo em ${lb.nome} (%)">
              <span>% até</span>
              <input type="number" class="aj-num" min="0" max="99" value="${cfg.descMax}"
                     data-grupo="${grupo}" data-tipo="${tipo}" data-campo="descMax"
                     aria-label="Desconto máximo em ${lb.nome} (%)">
              <span>%</span>
            </div>
          </div>` : '';

    return `
        <div class="aj-linha" data-modo="${modo}">
          <div class="aj-tipo">${lb.icone} ${lb.nome}
            <span class="aj-total">${total} no catálogo</span>
          </div>
          <div class="aj-controle aj-c-modo">
            <label class="aj-label">Modo</label>
            <select class="aj-sel" data-grupo="${grupo}" data-tipo="${tipo}" data-campo="modo"
                    aria-label="Modo de sorteio de ${lb.nome}">
              ${opt('quantidade', 'Quantidade')}
              ${opt('porcentagem', 'Porcentagem')}
              ${opt('ambos', 'Ambos')}
            </select>
          </div>
          <div class="aj-controle aj-c-qtd">
            <label class="aj-label">Quantidade (0–${total})</label>
            <input type="number" class="aj-num aj-num--qtd" min="0" max="999" value="${cfg.qtd}"
                   data-grupo="${grupo}" data-tipo="${tipo}" data-campo="qtd"
                   aria-label="Quantidade de ${lb.nome} na loja"${ajFora(modo, 'qtd')}>
          </div>
          <div class="aj-controle aj-c-prob">
            <label class="aj-label">Chance de cada item</label>
            <div class="aj-slider-wrap">
              <input type="range" class="aj-slider" min="0" max="100" value="${cfg.prob}"
                     data-grupo="${grupo}" data-tipo="${tipo}" data-campo="prob"
                     aria-label="Chance de cada item de ${lb.nome} aparecer (%)"${ajFora(modo, 'prob')}>
              <span class="aj-valor">${cfg.prob}%</span>
            </div>
          </div>
          <div class="aj-controle aj-c-repetir">
            <label class="aj-label">Permitir repetidos</label>
            <label class="mag-switch">
              <input type="checkbox" data-grupo="${grupo}" data-tipo="${tipo}" data-campo="repetir"
                     ${cfg.repetir ? 'checked' : ''}${ajFora(modo, 'repetir')}>
              <span>Sim, pode repetir</span>
            </label>
          </div>
          ${desconto}
        </div>`;
  }

  // ── PAINEL: ITENS MUNDANOS ───────────────────────────────────────
  function construirAjustesItens() {
    const cfg    = LojaCompleta.obterConfig();
    const totais = LojaCompleta.totaisItens();
    const aberto = _ajustesAbertos.normal;
    let linhas = '';

    ['weapon', 'armor', 'misc'].forEach(tipo => {
      linhas += construirControladorLinha(
        'itens', tipo, AJUSTE_ITENS_LABELS[tipo], totais[tipo] || 0, cfg.itens[tipo], true);
    });

    return `
      <div class="aj-painel ${aberto ? 'aj-painel--aberto' : ''}">
        <button type="button" class="aj-cabecalho" data-aj-toggle="normal">
          <span>⚙ Ajustar geração dos itens</span>
          <span class="aj-seta">${aberto ? '▲' : '▼'}</span>
        </button>
        <div class="aj-corpo">
          ${linhas}
          <p class="aj-dica">
            <strong>Quantidade</strong>: vêm exatamente N itens sorteados. ·
            <strong>Porcentagem</strong>: cada item do catálogo tem a chance de aparecer. ·
            <strong>Ambos</strong>: sorteia N candidatos e cada um ainda passa pela chance (ex.: 100 a 60%).
            Os ajustes são salvos automaticamente. Clique em
            <strong>🎲 Gerar Nova Loja</strong> para ver o resultado.
          </p>
        </div>
      </div>`;
  }

  // ── PAINEL: ENCANTAMENTOS ────────────────────────────────────────
  function construirAjustesEncantos() {
    const cfg    = LojaCompleta.obterConfig();
    const totais = LojaCompleta.totaisEncantos();
    const aberto = _ajustesAbertos.especial;
    let linhas = '';

    ['arma', 'armadura', 'escudo', 'esoterico', 'acessorio'].forEach(tipo => {
      linhas += construirControladorLinha(
        'encantos', tipo, AJUSTE_ENC_LABELS[tipo], totais[tipo] || 0, cfg.encantos[tipo], false);
    });

    return `
      <div class="aj-painel ${aberto ? 'aj-painel--aberto' : ''}">
        <button type="button" class="aj-cabecalho" data-aj-toggle="especial">
          <span>⚙ Ajustar geração dos encantamentos</span>
          <span class="aj-seta">${aberto ? '▲' : '▼'}</span>
        </button>
        <div class="aj-corpo">
          ${linhas}
          <p class="aj-dica">
            <strong>Quantidade</strong>: N encantamentos sorteados. ·
            <strong>Porcentagem</strong>: cada encantamento tem a chance de aparecer. ·
            <strong>Ambos</strong>: N candidatos, cada um passando pela chance.
            Os ajustes são salvos automaticamente. Clique em
            <strong>🎲 Gerar Nova Loja</strong> para ver o resultado.
          </p>
        </div>
      </div>`;
  }

  // ── PAINEL: ITENS MÁGICOS ESPECÍFICOS ────────────────────────────
  //  Itens NOMEADOS dos quatro livros — o pool vem do recompensas.js.
  //  Sem ele carregado (jogadores.html) o painel nem aparece: não há o
  //  que ajustar numa página que não gera loja.
  function construirAjustesEspecificos() {
    const totais = LojaCompleta.totaisEspecificos();
    const soma   = Object.keys(totais).reduce((a, k) => a + (totais[k] || 0), 0);
    if (!soma) return '';
    const cfg    = LojaCompleta.obterConfig();
    const aberto = _ajustesAbertos.especificos;
    let linhas = '';

    LojaCompleta.ORDEM_ESPECIFICOS.forEach(tipo => {
      linhas += construirControladorLinha(
        'especificos', tipo, AJUSTE_ESPEC_LABELS[tipo], totais[tipo] || 0,
        cfg.especificos[tipo], false);
    });

    return `
      <div class="aj-painel ${aberto ? 'aj-painel--aberto' : ''}">
        <button type="button" class="aj-cabecalho" data-aj-toggle="especificos">
          <span>⚙ Ajustar geração dos itens específicos</span>
          <span class="aj-seta">${aberto ? '▲' : '▼'}</span>
        </button>
        <div class="aj-corpo">
          ${linhas}
          <p class="aj-dica">
            <strong>Quantidade</strong>: vêm exatamente N itens nomeados. ·
            <strong>Porcentagem</strong>: cada item da tabela tem a chance de aparecer. ·
            <strong>Ambos</strong>: sorteia N candidatos e cada um ainda passa pela chance.
            São os <strong>${soma} itens mágicos nomeados</strong> dos quatro livros, com o
            <strong>preço de tabela</strong> — item específico não tem pechincha de mercado.
            Os ajustes são salvos automaticamente. Clique em
            <strong>🎲 Gerar Nova Loja</strong> para ver o resultado.
          </p>
        </div>
      </div>`;
  }

  // ── LÊ TODOS OS CONTROLES DO DOM E MONTA UM OBJETO DE CONFIG ──────
  function lerAjustesDoDOM() {
    const cfg = LojaCompleta.obterConfig();
    document
      .querySelectorAll('#loja-content [data-grupo][data-campo]')
      .forEach(el => {
        const { grupo, tipo, campo } = el.dataset;
        const dest = grupo === 'itens' ? cfg.itens
                   : grupo === 'encantos' ? cfg.encantos
                   : grupo === 'especificos' ? cfg.especificos : null;
        if (!dest) return;
        const alvo = dest[tipo] || (dest[tipo] = {});
        if (campo === 'repetir')      alvo.repetir = el.checked;
        else if (campo === 'modo')    alvo.modo = el.value;
        else                          alvo[campo] = Number(el.value);
      });
    return cfg;
  }

  // ── EVENTO: mudança em qualquer controle de ajuste ───────────────
  function aoMudarAjuste(e) {
    const el = e.target;
    if (!el.matches) return;

    // ── Classificação da comunidade (vale p/ a próxima geração) ──
    if (el.matches('[data-comun-classe], [data-comun-fogo]')) {
      const cont = document.getElementById('loja-content');
      const sel  = cont.querySelector('[data-comun-classe]');
      const fogo = cont.querySelector('[data-comun-fogo]');
      LojaCompleta.definirComunidade({
        classe:       sel  ? sel.value    : undefined,
        semArmasFogo: fogo ? fogo.checked : undefined,
      });
      salvarComunidade();
      atualizarResumoComunidadeDOM();
      return;
    }

    // ── Liberar mágicos "mesmo assim" na loja exibida ─────────────
    if (el.matches('[data-permitir]')) {
      const ent = entradaSelecionada();
      if (!ent || !ent.comunidade) return;
      ent.comunidade.permitir = ent.comunidade.permitir || {};
      ent.comunidade.permitir[el.dataset.permitir] = el.checked;
      salvarLog();
      rerenderAtual();
      return;
    }

    // ── Controles da aba Magias ──────────────────────────────────
    if (el.matches('.mag-ctrl')) {
      // troca de modo → atualiza o dim dos controles da linha
      if (el.dataset.campo === 'modo') {
        const linha = el.closest('.aj-linha');
        if (linha) { linha.dataset.modo = el.value; marcarForaDoModo(linha); }
      }
      LojaCompleta_aplicarMagias();
      return;
    }

    if (!el.matches('[data-grupo][data-campo]')) return;

    // troca de modo → atualiza o atributo que controla o dim via CSS
    if (el.dataset.campo === 'modo') {
      const linha = el.closest('.aj-linha');
      if (linha) { linha.dataset.modo = el.value; marcarForaDoModo(linha); }
    }

    // atualiza o número exibido ao lado do slider
    if (el.classList.contains('aj-slider')) {
      const valor = el.parentElement.querySelector('.aj-valor');
      if (valor) valor.textContent = el.value + '%';
    }

    LojaCompleta.definirConfig(lerAjustesDoDOM());
    salvarConfig();
  }

  // Lê os controles da aba Magias do DOM e grava na config de Magias.
  function LojaCompleta_aplicarMagias() {
    if (typeof Magias === 'undefined') return;
    const modoEl = document.getElementById('mag-modo');
    const qtdEl  = document.getElementById('mag-qtd');
    const probEl = document.getElementById('mag-prob');
    const repEl  = document.getElementById('mag-repeticao');
    const probVal = document.getElementById('mag-prob-val');
    if (probEl && probVal) probVal.textContent = probEl.value + '%';
    const circs  = [];
    document.querySelectorAll('#loja-content .mag-circulo').forEach(cb => {
      // cada checkbox marca um círculo INCLUÍDO; os desmarcados são excluídos
      if (!cb.checked) circs.push(Number(cb.dataset.circulo));
    });
    Magias.definirConfig({
      modo:              modoEl ? modoEl.value : undefined,
      quantidade:        qtdEl ? Number(qtdEl.value) : undefined,
      prob:              probEl ? Number(probEl.value) : undefined,
      permitirRepeticao: repEl ? repEl.checked : undefined,
      circulosExcluidos: circs,
    });
    salvarConfigMagias();
  }

  // ── EVENTO: clique no cabeçalho de um painel (abrir/fechar) ───────
  function aoClicarAjuste(e) {
    const toggle = e.target.closest('[data-aj-toggle]');
    if (!toggle) return;

    const qual = toggle.dataset.ajToggle;          // 'normal' | 'especial' | 'especificos' | 'magias'
    _ajustesAbertos[qual] = !_ajustesAbertos[qual];

    const painel = toggle.closest('.aj-painel');
    painel.classList.toggle('aj-painel--aberto', _ajustesAbertos[qual]);
    const seta = painel.querySelector('.aj-seta');
    if (seta) seta.textContent = _ajustesAbertos[qual] ? '▲' : '▼';
  }

  // ══════════════════════════════════════════════════════════════════
  //  BUSCA NAS LOJAS (Normal / Especial / Magias)
  //  Filtra os cards já renderizados (esconde os que não batem) e recolhe
  //  as seções que ficarem vazias. Some/reaparece conforme se digita.
  // ══════════════════════════════════════════════════════════════════
  function _normBusca(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  }
  function buscaHTML(alvo, ph) {
    return `<input type="text" class="loja-busca" data-busca-alvo="${alvo}" placeholder="${ph}" aria-label="${String(ph).replace('🔍 ', '')}" autocomplete="off">`;
  }
  function aoBuscar(e) {
    const inp = e.target;
    if (!inp.matches || !inp.matches('.loja-busca')) return;
    const painel = inp.closest('.loja-painel');
    if (!painel) return;
    const termo = _normBusca(inp.value.trim());

    // Especial e Específicos compartilham o desenho (card por categoria,
    // linhas dentro), então compartilham o filtro.
    if (inp.dataset.buscaAlvo === 'especial' || inp.dataset.buscaAlvo === 'especificos') {
      painel.querySelectorAll('.especial-encantamento').forEach(el => {
        el.style.display = (!termo || _normBusca(el.textContent).indexOf(termo) >= 0) ? '' : 'none';
      });
      painel.querySelectorAll('.especial-card').forEach(card => {
        const algum = Array.from(card.querySelectorAll('.especial-encantamento')).some(el => el.style.display !== 'none');
        card.style.display = algum ? '' : 'none';
      });
      return;
    }

    // 📖 Catálogo (10/12/2026): os grupos só têm cartões depois de abertos.
    // A busca desenha todos na primeira letra, abre os grupos que acharam
    // algo e, ao apagar a busca, devolve cada grupo como estava antes.
    const secoes = Array.from(painel.querySelectorAll('.loja-cat-secao'));
    if (inp.dataset.buscaAlvo === 'catalogo') {
      if (termo && !painel.dataset.buscando) {
        painel.dataset.buscando = '1';
        secoes.forEach(s => { s.dataset.antes = s.open ? '1' : ''; encherSecao(s); });
      } else if (!termo && painel.dataset.buscando) {
        delete painel.dataset.buscando;
        secoes.forEach(s => { s.open = !!s.dataset.antes; delete s.dataset.antes; });
      }
    }

    // Normal e Magias: cada item é um .item-card dentro de .loja-grid-itens / .loja-bloco-tipo
    painel.querySelectorAll('.item-card').forEach(el => {
      el.style.display = (!termo || _normBusca(el.textContent).indexOf(termo) >= 0) ? '' : 'none';
    });
    painel.querySelectorAll('.loja-grid-itens').forEach(grid => {
      const algum = Array.from(grid.querySelectorAll('.item-card')).some(el => el.style.display !== 'none');
      grid.style.display = algum ? '' : 'none';
      const cab = grid.previousElementSibling;            // .loja-divisor-cat
      if (cab && cab.classList.contains('loja-divisor-cat')) cab.style.display = algum ? '' : 'none';
    });
    // Serviços: a seção inteira some junto — o cabeçalho dela e o texto
    // de abertura ficam FORA do .loja-grid-itens, então não bastaria
    // esconder o grid (é o caso da Hospedagem e dos Mercenários).
    painel.querySelectorAll('.serv-secao').forEach(sec => {
      const algum = Array.from(sec.querySelectorAll('.item-card')).some(el => el.style.display !== 'none');
      sec.style.display = algum ? '' : 'none';
    });
    // as armas agrupadas pela proficiência: o título do grupo some junto
    painel.querySelectorAll('.loja-grupo-prof').forEach(g => {
      const algum = Array.from(g.querySelectorAll('.item-card')).some(el => el.style.display !== 'none');
      g.style.display = algum ? '' : 'none';
    });
    if (inp.dataset.buscaAlvo === 'catalogo') {
      secoes.forEach(s => {
        const algum = Array.from(s.querySelectorAll('.item-card')).some(el => el.style.display !== 'none');
        s.style.display = (!termo || algum) ? '' : 'none';
        if (termo) s.open = algum;
      });
    }
    painel.querySelectorAll('.loja-bloco-tipo').forEach(bloco => {
      const algum = Array.from(bloco.querySelectorAll('.item-card')).some(el => el.style.display !== 'none');
      bloco.style.display = algum ? '' : 'none';
    });
  }

  // ── RENDERIZAÇÃO PRINCIPAL ───────────────────────────────────────
  function renderizarLoja(container, ent) {
    // Magias podem faltar em lojas antigas do histórico → gera na hora.
    if (!ent.magias && typeof Magias !== 'undefined') ent.magias = Magias.gerar();

    const totalItens  = ent.normal.total_itens || 0;
    // As abas contam o que está À VENDA de fato (classificação aplicada).
    const perm        = magicosPermitidos(ent);
    const totalEncs   = perm.encantos ? contarEncantamentos(ent.especial) : 0;
    const totalEspec  = perm.especificos ? contarEspecificos(ent.especificos) : 0;
    const totalMagias = pergaminhosEfetivos(ent).lista.length;
    // Serviços não são sorteados: a lista é a mesma dos livros, sempre.
    const totalServ   = totalServicos();

    container.innerHTML = `
      <div class="loja-cabecalho">
        <div class="loja-titulo-principal">Mercado & Encantamentos</div>
        <p class="loja-subtitulo">Inventário gerado para as Cidades do Reinado de Arton</p>
      </div>

      ${construirPainelComunidade(ent)}

      <div class="loja-abas">
        <button class="loja-aba ativa" data-painel="painel-normal">
          ⚔ Loja Normal
          <span class="loja-aba-count">${totalItens} iten${totalItens !== 1 ? 's' : ''}</span>
        </button>
        <button class="loja-aba" data-painel="painel-especial">
          ✨ Loja Especial
          <span class="loja-aba-count">${totalEncs} encantamento${totalEncs !== 1 ? 's' : ''}</span>
        </button>
        <button class="loja-aba" data-painel="painel-especificos">
          🌟 Específicos
          <span class="loja-aba-count">${totalEspec} iten${totalEspec !== 1 ? 's' : ''}</span>
        </button>
        <button class="loja-aba" data-painel="painel-magias">
          📜 Magias
          <span class="loja-aba-count">${totalMagias} pergaminho${totalMagias !== 1 ? 's' : ''}</span>
        </button>
        <button class="loja-aba" data-painel="painel-servicos">
          🛎 Serviços
          <span class="loja-aba-count">${totalServ} serviço${totalServ !== 1 ? 's' : ''}</span>
        </button>
        <button class="loja-aba" data-painel="painel-catalogo">
          📖 Catálogo
          <span class="loja-aba-count">${totalCatalogo()} itens</span>
        </button>
      </div>

      <div class="loja-gerar-wrapper">
        <button type="button" class="loja-btn-gerar" id="btnGerarLoja">
          🎲 Gerar Nova Loja
        </button>
        <button class="loja-btn-exportar" id="btnExportarLoja" title="Exportar a loja em .txt para enviar aos jogadores">
          ⬇ Exportar loja
        </button>
        <span class="loja-btn-status" id="lojaStatus"></span>
      </div>

      ${construirLogLojas()}

      <div id="painel-normal" class="loja-painel ativo">
        ${construirAjustesItens()}
        ${construirLojaNormal(ent.normal)}
      </div>
      <div id="painel-especial" class="loja-painel">
        ${construirAjustesEncantos()}
        ${construirLojaEspecial(ent)}
      </div>
      <div id="painel-especificos" class="loja-painel">
        ${construirAjustesEspecificos()}
        ${construirLojaEspecificos(ent)}
      </div>
      <div id="painel-magias" class="loja-painel">
        ${construirAjustesMagias()}
        ${construirLojaMagias(ent)}
      </div>
      <div id="painel-servicos" class="loja-painel">
        ${construirServicos()}
      </div>
      <div id="painel-catalogo" class="loja-painel" data-catalogo></div>
    `;

    // Troca de abas
    container.querySelectorAll('.loja-aba').forEach(aba => {
      aba.addEventListener('click', () => {
        container.querySelectorAll('.loja-aba').forEach(a => a.classList.remove('ativa'));
        container.querySelectorAll('.loja-painel').forEach(p => p.classList.remove('ativo'));
        aba.classList.add('ativa');
        const painel = document.getElementById(aba.dataset.painel);
        if (painel.hasAttribute('data-catalogo')) montarCatalogo(painel);
        painel.classList.add('ativo');
      });
    });

    // Exportar a loja exibida em .txt (Discord)
    const btnExp = document.getElementById('btnExportarLoja');
    if (btnExp) btnExp.onclick = abrirModalExportarLoja;
    //  🔒 (09/12/2026) o clique do 🎲 Gerar mora aqui, não num onclick do HTML (CSP)
    const btnGer = document.getElementById('btnGerarLoja');
    if (btnGer) btnGer.onclick = () => window.gerarNovaLoja();
  }

  // ── PAINEL DO HISTÓRICO (últimas 5 lojas) ────────────────────────
  function construirLogLojas() {
    if (!_log.length) return '';

    let linhas = '';
    _log.forEach(ent => {
      const ativa  = ent.id === _logSel;
      const tItens = ent.normal.total_itens || 0;
      const tEncs  = contarEncantamentos(ent.especial);
      const tEsp   = contarEspecificos(ent.especificos);
      linhas += `
        <button type="button" class="log-loja-item ${ativa ? 'log-loja-item--ativa' : ''}"
                data-log-ver="${ent.id}" title="${ativa ? 'Loja exibida no momento' : 'Reabrir esta loja'}">
          <span class="log-loja-quando">${formatarDataLog(ent.quando)}</span>
          <span class="log-loja-resumo">${tItens} iten${tItens !== 1 ? 's' : ''} · ${tEncs} encantamento${tEncs !== 1 ? 's' : ''}${tEsp ? ' · ' + tEsp + ' específico' + (tEsp !== 1 ? 's' : '') : ''}</span>
          ${ativa ? '<span class="log-loja-atual">exibida</span>' : ''}
        </button>`;
    });

    return `
      <div class="log-loja">
        <div class="log-loja-cab">
          <span>📜 Últimas lojas (${_log.length}/${LOG_MAX}) — clique para reabrir</span>
          <button type="button" class="log-loja-limpar" data-log-limpar
                  title="Apagar o histórico (mantém a loja exibida)">✕ Limpar</button>
        </div>
        <div class="log-loja-lista">${linhas}</div>
      </div>`;
  }

  // Re-renderiza a loja selecionada preservando a aba (normal/especial) aberta.
  function rerenderAtual() {
    const container = document.getElementById('loja-content');
    const ent = entradaSelecionada();
    if (!container || !ent) return;
    const painelAtivo =
      (container.querySelector('.loja-painel.ativo') || {}).id || 'painel-normal';
    renderizarLoja(container, ent);
    restaurarPainel(container, painelAtivo);
  }

  function restaurarPainel(container, painelAtivo) {
    const alvo = document.getElementById(painelAtivo);
    if (!alvo) return;
    if (alvo.hasAttribute('data-catalogo')) montarCatalogo(alvo);
    container.querySelectorAll('.loja-aba').forEach(a => a.classList.remove('ativa'));
    container.querySelectorAll('.loja-painel').forEach(p => p.classList.remove('ativo'));
    alvo.classList.add('ativo');
    const abaAlvo = container.querySelector(`.loja-aba[data-painel="${painelAtivo}"]`);
    if (abaAlvo) abaAlvo.classList.add('ativa');
  }

  // ── API pública (edição dos jogadores) ──────────────────────────────
  //  O sync-jogador chama isto quando o mestre transmite uma loja nova, em
  //  vez de recarregar a página — assim NÃO pisca e a sub-aba aberta
  //  (Normal/Especial/Magias) é preservada.
  window.GA_Loja = {
    recarregar: function () {
      carregarLog();          // relê o histórico (o sync já escreveu no localStorage)
      carregarComunidade();
      if (!_carregado) return;   // aba ainda não aberta — abrirá já com o novo
      const container = document.getElementById('loja-content');
      if (!container) return;
      const ent = entradaSelecionada();
      if (!ent) { if (ehJogador()) renderizarAguardando(container); return; }
      rerenderAtual();        // preserva a sub-aba ativa
    }
  };

  // ── EVENTO: cliques no histórico (reabrir / limpar) ──────────────
  function aoClicarLog(e) {
    const ver = e.target.closest('[data-log-ver]');
    if (ver) {
      if (ver.dataset.logVer === _logSel) return;   // já é a exibida
      _logSel = ver.dataset.logVer;
      salvarLogSel();
      rerenderAtual();
      return;
    }
    if (e.target.closest('[data-log-limpar]')) {
      if (!confirm('Apagar o histórico de lojas anteriores? A loja exibida no momento é mantida.')) return;
      const atual = entradaSelecionada();
      _log = atual ? [atual] : [];
      _logSel = atual ? atual.id : null;
      salvarLog(); salvarLogSel();
      rerenderAtual();
    }
  }

  // ══════════════════════════════════════════════════════════════════
  //  LOJA NORMAL
  // ══════════════════════════════════════════════════════════════════
  // ── GRUPOS DA VITRINE (10/12/2026) ───────────────────────────────
  //  Pedido dele: separar as armas em simples, marciais e exóticas, como
  //  a Tabela 3-3 do livro, e um sumário no topo. A proficiência vem do
  //  catálogo (LojaCompleta.proficienciaDe), lida pelo NOME na hora de
  //  desenhar — assim a loja que o mestre transmitiu antes disto também
  //  se separa na página dos jogadores.
  //  Armadura e item geral seguem a categoria do livro, como já era.
  function profDoItem(item) {
    if (item.prof) return item.prof;
    return (typeof LojaCompleta !== 'undefined' && LojaCompleta.proficienciaDe &&
      LojaCompleta.proficienciaDe(item.nome)) || 'outras';
  }
  function gruposDeArma() {
    const L = (typeof LojaCompleta !== 'undefined' && LojaCompleta.PROFICIENCIAS) || [];
    return L.concat([{ id: 'outras', rotulo: 'Outras armas' }]);
  }
  //  O nome curto de cada grupo no sumário: o bloco já diz "Armas" ou
  //  "Armaduras", então "Armas marciais" vira "Marciais".
  const ROTULO_CURTO = {
    simples: 'Simples', marcial: 'Marciais', exotica: 'Exóticas', fogo: 'De fogo', municao: 'Munições',
    outras: 'Outras', 'Armaduras Leves': 'Leves', 'Armaduras Pesadas': 'Pesadas',
  };
  function slugGrupo(s) {
    return _normBusca(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'grupo';
  }
  //  tipo → grupo → categoria → itens, na ordem do livro: as armas pela
  //  proficiência (e dentro dela pela empunhadura), o resto pela categoria
  function agruparVitrine(itens) {
    const blocos = [];
    ORDEM_TIPOS_NORMAL.forEach(tipo => {
      const doTipo = itens.filter(it => (it.tipo_item || 'misc') === tipo);
      if (!doTipo.length) return;
      const grupos = [];
      const achar = (id, rotulo) => {
        let g = grupos.find(x => x.id === id);
        if (!g) { g = { id, rotulo, curto: ROTULO_CURTO[id] || rotulo, cats: [], qtd: 0 }; grupos.push(g); }
        return g;
      };
      if (tipo === 'weapon') gruposDeArma().forEach(p => achar(p.id, p.rotulo));
      doTipo.forEach(item => {
        const cat = item.categoria || 'Outros';
        const g = tipo === 'weapon' ? achar(profDoItem(item), '') : achar(cat, cat);
        let c = g.cats.find(x => x.cat === cat);
        if (!c) { c = { cat, itens: [] }; g.cats.push(c); }
        c.itens.push(item);
        g.qtd++;
      });
      blocos.push({ tipo, qtd: doTipo.length, grupos: grupos.filter(g => g.qtd) });
    });
    return blocos;
  }
  //  O sumário: cada grupo com a contagem, e o clique leva até ele.
  //  `data-jog-livre`: na página dos jogadores a Loja é só-leitura, e
  //  andar pela vitrine não escreve nada.
  function indiceHTML(blocos, prefixo, total) {
    const linhas = blocos.map(b => `
      <div class="loja-indice-linha">
        <span class="loja-indice-tipo">${TIPO_ICONES[b.tipo] || '•'} ${TIPO_LABELS[b.tipo] || b.tipo}</span>
        ${b.grupos.map(g => `<button type="button" class="loja-indice-ir" data-jog-livre
            data-loja-ir="loja-g-${prefixo}-${slugGrupo(g.id)}">${window.GA_esc(g.curto)} <strong>${g.qtd}</strong></button>`).join('')}
      </div>`).join('');
    return `
      <nav class="loja-indice" aria-label="Sumário">
        <div class="loja-indice-cab">Sumário <span>· ${total} ${total === 1 ? 'item' : 'itens'}</span></div>
        ${linhas}
      </nav>`;
  }
  function aoClicarIndice(e) {
    const b = e.target.closest('[data-loja-ir]');
    if (!b) return;
    const alvo = document.getElementById(b.dataset.lojaIr);
    if (!alvo) return;
    // no 📖 Catálogo o grupo é um <details> fechado: abre antes de ir
    if (alvo.tagName === 'DETAILS' && !alvo.open) alvo.open = true;
    const calmo = document.documentElement.classList.contains('ga-sem-movimento') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    alvo.scrollIntoView({ block: 'start', behavior: calmo ? 'auto' : 'smooth' });
    const foco = alvo.querySelector('summary') || alvo;
    foco.focus({ preventScroll: true });
  }

  function construirLojaNormal(dados) {
    const itens = dados.itens || [];
    if (!itens.length) {
      return '<p class="loja-vazia">Nenhum item disponível nesta geração. Execute novamente o script Python.</p>';
    }

    // Índice de cada linha no array da entrada — usado pelo badge de
    // estoque para dar baixa no item certo (persistido no histórico).
    itens.forEach((item, i) => { item._idx = i; });

    const blocos = agruparVitrine(itens);

    // Busca + sumário (o sumário substituiu o resumo de totais, 10/12/2026)
    let html = buscaHTML('normal', '🔍 Buscar item — nome, dano, tipo…');
    html += indiceHTML(blocos, 'normal', itens.length);

    // Itens por tipo, grupo e categoria
    blocos.forEach(b => {
      html += `
        <div class="loja-bloco-tipo">
          <div class="loja-divisor-tipo">
            <hr/>
            <h3>${TIPO_ICONES[b.tipo] || '•'} ${TIPO_LABELS[b.tipo] || b.tipo}</h3>
            <hr/>
          </div>`;
      b.grupos.forEach(g => {
        const id = `loja-g-normal-${slugGrupo(g.id)}`;
        // arma: o grupo é a proficiência, e a empunhadura vem embaixo
        if (b.tipo === 'weapon') {
          html += `<div class="loja-grupo-prof">
            <h4 class="loja-divisor-prof" id="${id}" tabindex="-1">${window.GA_esc(g.rotulo)}</h4>`;
        }
        g.cats.forEach((c, j) => {
          html += `
          <div class="loja-divisor-cat"${b.tipo !== 'weapon' && j === 0 ? ` id="${id}" tabindex="-1"` : ''}>
            <hr/>
            <h4>${window.GA_esc(c.cat)}</h4>
            <hr/>
          </div>
          <div class="loja-grid-itens">
            ${c.itens.map(item => construirCardItem(item)).join('')}
          </div>`;
        });
        if (b.tipo === 'weapon') html += `</div>`;
      });
      html += `</div>`;
    });

    return html;
  }

  // ══════════════════════════════════════════════════════════════════
  //  📖 CATÁLOGO (10/12/2026)
  //  Pedido dele: um sumário de TODOS os itens, não só do que a loja do
  //  dia sorteou. São os 458 itens-base dos livros com o preço de tabela,
  //  a ficha e a descrição de cada um, e o 🎒 Levar. Cada grupo é um
  //  <details> que só desenha os cartões quando abre: os 458 de uma vez
  //  (com as descrições) pesariam no celular sem ninguém ter pedido.
  // ══════════════════════════════════════════════════════════════════
  let _catalogo = null;    // [{tipo, grupos:[{id, cats:[{cat, itens}]}]}], montado uma vez
  function blocosDoCatalogo() {
    if (!_catalogo && typeof LojaCompleta !== 'undefined' && LojaCompleta.catalogoCompleto) {
      _catalogo = agruparVitrine(LojaCompleta.catalogoCompleto());
    }
    return _catalogo || [];
  }
  function construirCatalogo() {
    const blocos = blocosDoCatalogo();
    if (!blocos.length) {
      return '<p class="loja-vazia">O catálogo dos livros (js/loja_completa.js) não carregou nesta página.</p>';
    }
    const total = blocos.reduce((s, b) => s + b.qtd, 0);
    let html = `
      <p class="loja-cat-intro">Tudo o que os livros vendem: os ${total} itens com o preço de tabela, a ficha e a
        descrição de cada um. A Loja do dia é o que está à venda agora; aqui está tudo o que existe.</p>`;
    html += indiceHTML(blocos, 'cat', total);
    html += buscaHTML('catalogo', '🔍 Buscar no catálogo — nome, dano, tipo…');
    blocos.forEach(b => {
      html += `
        <div class="loja-bloco-tipo">
          <div class="loja-divisor-tipo">
            <hr/>
            <h3>${TIPO_ICONES[b.tipo] || '•'} ${TIPO_LABELS[b.tipo] || b.tipo}</h3>
            <hr/>
          </div>`;
      b.grupos.forEach(g => {
        html += `
          <details class="loja-cat-secao" id="loja-g-cat-${slugGrupo(g.id)}" data-cat-tipo="${b.tipo}" data-cat-grupo="${window.GA_esc(g.id)}">
            <summary><span class="loja-cat-secao-nome">${window.GA_esc(g.rotulo)}</span>
              <span class="loja-cat-secao-qtd">${g.qtd} ${g.qtd === 1 ? 'item' : 'itens'}</span></summary>
            <div class="loja-cat-corpo"></div>
          </details>`;
      });
      html += `</div>`;
    });
    return html;
  }
  //  Desenha os cartões de um grupo (uma vez só)
  function encherSecao(sec) {
    const corpo = sec.querySelector('.loja-cat-corpo');
    if (!corpo || corpo.dataset.cheio) return;
    const b = blocosDoCatalogo().find(x => x.tipo === sec.dataset.catTipo);
    const g = b && b.grupos.find(x => x.id === sec.dataset.catGrupo);
    if (!g) return;
    corpo.dataset.cheio = '1';
    corpo.innerHTML = g.cats.map(c => `
      ${b.tipo === 'weapon' || g.cats.length > 1 ? `<div class="loja-divisor-cat"><hr/><h4>${window.GA_esc(c.cat)}</h4><hr/></div>` : ''}
      <div class="loja-grid-itens">${c.itens.map(item => construirCardItem(item)).join('')}</div>`).join('');
  }
  function aoAbrirSecao(e) {
    const sec = e.target;
    if (sec && sec.classList && sec.classList.contains('loja-cat-secao') && sec.open) encherSecao(sec);
  }
  function totalCatalogo() {
    if (typeof LojaCompleta === 'undefined' || !LojaCompleta.totaisItens) return 0;
    const t = LojaCompleta.totaisItens();
    return (t.weapon || 0) + (t.armor || 0) + (t.misc || 0);
  }
  //  O painel do catálogo se monta na primeira vez que alguém o abre
  function montarCatalogo(painel) {
    if (!painel || painel.dataset.montado) return;
    painel.dataset.montado = '1';
    painel.innerHTML = construirCatalogo();
  }

  function construirCardItem(item) {
    const precoOrig  = formatarPreco(item.preco_original);
    const precoFinal = formatarPreco(item.preco_final);
    const desconto   = item.desconto_pct;

    // Stats relevantes por tipo — a mesma lista alimenta o card e o texto
    // que o botão "⧉ Copiar" da descrição joga na área de transferência.
    const stats = [];
    if (item.tipo_item === 'weapon') {
      if (item.dano)      stats.push(['Dano', item.dano]);
      if (item.critico)   stats.push(['Crítico', item.critico]);
      if (item.alcance)   stats.push(['Alcance', item.alcance]);
      if (item.tipo_arma) stats.push(['Tipo', item.tipo_arma]);
      if (item.peso != null) stats.push(['Peso', item.peso]);
    } else if (item.tipo_item === 'armor') {
      if (item.bonus_armadura != null)   stats.push(['Bônus', `+${item.bonus_armadura}`]);
      if (item.penalidade_armadura)      stats.push(['Penalidade', item.penalidade_armadura]);
      if (item.peso_armadura != null)    stats.push(['Peso', item.peso_armadura]);
    } else {
      if (item.peso != null) stats.push(['Peso', item.peso]);
    }
    const statsHtml = stats.map(([rot, val]) => statSpan(rot, val)).join('');

    // Sem desconto real (0% ou preço inalterado): mostra um único valor,
    // evitando o redundante "T$ 5 → T$ 5".
    const semDesconto = desconto === 0 || precoOrig === precoFinal;

    // Descrição do item em aba recolhível (+ tooltips de regra), se houver.
    // O texto copiável leva nome, preço praticado e os atributos do item.
    const linhaPreco = semDesconto
      ? `Preço: T$ ${precoFinal}`
      : `Preço: T$ ${precoFinal} (de T$ ${precoOrig}${desconto != null ? `, ${desconto > 0 ? '-' : ''}${desconto}%` : ''})`;
    const descHtml = window.ItensDescricoes
      ? ItensDescricoes.bloco(item.nome, null, {
          linhas: [linhaPreco].concat(stats.map(([rot, val]) => `${rot}: ${val}`)),
        })
      : '';
    const badge = desconto != null
      ? `<span class="item-badge-desconto">${desconto > 0 ? '-' : ''}${desconto}%</span>`
      : '';
    const precosHtml = semDesconto
      ? `<span class="item-preco-final">T$ ${precoFinal}</span>`
      : `<span class="item-preco-orig">T$ ${precoOrig}</span>
         <span class="item-seta">→</span>
         <span class="item-preco-final">T$ ${precoFinal}</span>`;

    // Estoque limitado pela classificação da comunidade (Aldeia 1d6 em
    // tudo; Vila 2d6 nos raros). Clique dá baixa; Shift+clique devolve.
    const esgotado   = item.estoque === 0;
    const estoqueHtml = item.estoque == null ? '' : (esgotado
      ? `<button type="button" class="item-estoque item-estoque--zero" data-est-idx="${item._idx}"
                 title="Esgotado — Shift+clique devolve 1 ao estoque">📦 Esgotado</button>`
      : `<button type="button" class="item-estoque" data-est-idx="${item._idx}"
                 title="Clique: dar baixa de 1 (vendido) · Shift+clique: devolver 1">📦 Estoque: <strong>${item.estoque}</strong></button>`);

    return `
      <div class="item-card${esgotado ? ' item-card--esgotado' : ''}">
        <div class="item-topo">
          <span class="item-nome">${window.GA_esc(item.nome || '—')}</span>
          ${badge}
        </div>
        <div class="item-precos">
          ${precosHtml}
        </div>
        ${estoqueHtml}
        ${botaoLevar({
          nome: item.nome || '',
          espacos: espacosDoItem(item),
          preco: parseFloat(item.preco_final),
          obs: obsDoItem(stats, precoFinal),
          cat: item.nome || '',
        })}
        ${statsHtml ? `<hr class="item-linha"/><div class="item-stats">${statsHtml}</div>` : ''}
        ${descHtml}
      </div>`;
  }

  function statSpan(label, valor) {
    return `<span class="item-stat"><strong>${label}:</strong> ${valor}</span>`;
  }

  // ── 🎒 LEVAR PARA A FICHA ────────────────────────────────────────
  //  O item comprado cai no inventário da ficha ABERTA: a do jogador, na
  //  página dele; a que estiver na tela do mestre, na dele (inclusive a
  //  de um jogador — é assim que ele entrega o que a mesa achou).
  //
  //  A Loja não conhece a ficha por dentro. Manda o que qualquer item
  //  tem — nome, espaços, preço e uma anotação — e quem aplica a regra
  //  da p. 141 (e desconta o T$) é o ficha.js. O caminho de volta não
  //  existe: quem vende de novo tira do inventário lá.
  //
  //  SÃO DOIS BOTÕES, e é de propósito: "🎒 Levar — T$ 12" desconta o
  //  dinheiro, e o "sem pagar" ao lado põe na mochila sem mexer no T$
  //  (o que o mestre deu, o que já era seu, o que a mesa achou). Nasceu
  //  escondido no Shift+clique, e Shift **não existe em celular** — a
  //  metade da mesa que joga no telefone ficaria sem a metade da função.
  //  O Shift continua valendo como atalho de quem está no teclado.
  //
  //  O estoque da prateleira NÃO se mexe sozinho: dar baixa continua
  //  sendo o 📦 do mestre, que é quem sabe se aquilo saiu mesmo da loja.
  //
  //  `data-jog-livre` é o que deixa o botão vivo no jogadores.html: lá
  //  a Loja inteira é só-leitura, e este é o único controle dela que
  //  escreve na ficha de quem clicou — nunca na loja do mestre.
  function espacosDoItem(item) {
    const n = item.tipo_item === 'armor' ? item.peso_armadura : item.peso;
    const v = parseFloat(n);
    return isNaN(v) ? 1 : v;                 // sem número em tabela, 1 espaço (o padrão do livro)
  }
  // A anotação que viaja com o item: o que o livro diz dele (dano,
  // crítico, bônus de armadura…) e o preço de tabela, para quem for
  // revender saber por quanto comprou. O "Peso" fica de fora — na ficha
  // ele já é a coluna de espaços.
  function obsDoItem(stats, preco) {
    const p = [];
    stats.forEach(([rot, val]) => {
      // o traço da tabela ("Dano —") é buraco de coluna, não informação:
      // no card ele até cabe, na anotação da ficha é só sujeira
      const v = String(val == null ? '' : val).trim();
      if (rot === 'Peso' || !v || v === '-' || v === '—') return;
      p.push(`${rot} ${v}`);
    });
    if (preco && preco !== '—' && preco !== '**') p.push(`T$ ${preco}`);
    return p.join(' · ');
  }
  function botaoLevar(o) {
    const esc = window.GA_esc;
    const p = (typeof o.preco === 'number' && isFinite(o.preco) && o.preco > 0) ? o.preco : null;
    const rotulo = p != null ? `🎒 Levar — T$ ${formatarPreco(p)}` : '🎒 Levar para a ficha';
    const dica = p != null
      ? `Põe na mochila da ficha aberta e desconta T$ ${formatarPreco(p)} do dinheiro dela`
      : 'Põe na mochila da ficha aberta (este item não tem preço em tabela: acerte o T$ à mão)';
    return `
      <div class="item-levar-linha"
           data-levar-nome="${esc(o.nome)}"
           data-levar-esp="${o.espacos}"
           data-levar-preco="${p == null ? '' : p}"
           data-levar-obs="${esc(o.obs || '')}"
           data-levar-cat="${esc(o.cat || '')}">
        <button type="button" class="item-levar" data-jog-livre data-levar-acao="pagar"
                title="${esc(dica)}">${rotulo}</button>
        ${p != null ? `<button type="button" class="item-levar item-levar--gratis" data-jog-livre
                data-levar-acao="sem"
                title="Põe na mochila SEM mexer no dinheiro — o que o mestre deu, o que a mesa achou, o que já era seu (no teclado: Shift+clique no botão ao lado)"
          >sem pagar</button>` : ''}
        <span class="item-levar-res" hidden></span>
      </div>`;
  }

  function aoClicarLevar(e) {
    const btn = e.target.closest('[data-levar-acao]');
    if (!btn) return;
    const caixa = btn.closest('[data-levar-nome]');
    if (!caixa) return;
    const semPagar = btn.dataset.levarAcao === 'sem' || e.shiftKey;
    const res = caixa.querySelector('.item-levar-res');
    function dizer(txt, ruim) {
      if (!res) return;
      res.hidden = false;
      res.textContent = txt;
      res.classList.toggle('item-levar-res--ruim', !!ruim);
    }
    if (!window.GA_Ficha || !window.GA_Ficha.receberItem) {
      return dizer('A ficha de personagem não está nesta página.', true);
    }
    const preco = parseFloat(caixa.dataset.levarPreco);
    const r = window.GA_Ficha.receberItem({
      nome:    caixa.dataset.levarNome,
      espacos: parseFloat(caixa.dataset.levarEsp),
      obs:     caixa.dataset.levarObs || '',
      // o nome do catálogo: a ficha acha a descrição por ele (10/12/2026)
      cat:     caixa.dataset.levarCat || '',
      preco:   isNaN(preco) ? null : preco,
      pagar:   !semPagar,
    });
    if (!r || !r.ok) {
      return dizer(r && r.motivo === 'sem-nome'
        ? 'Este item não tem nome para guardar.'
        : 'Nenhuma ficha aberta — abra ou crie a sua na aba 📖 Fichas e clique de novo.', true);
    }
    const partes = ['✔ na mochila de ' + r.personagem + (r.de ? ' (' + r.de + ')' : '')];
    if (r.pagou) {
      partes.push(`T$ ${formatarPreco(r.pagou)} pagos, restam T$ ${formatarPreco(r.tibares)}`);
    } else if (r.faltou) {
      partes.push(`⚠ T$ ${formatarPreco(r.faltou)} não cabem nos T$ ${formatarPreco(r.tibares)} de ` +
                  `${r.personagem} — levou assim mesmo, e o dinheiro ficou como estava`);
    } else if (semPagar) {
      partes.push('sem pagar — o T$ ficou como estava');
    } else if (isNaN(preco)) {
      partes.push('sem preço em tabela — acerte o T$ à mão');
    }
    if (r.estadoCarga && r.estadoCarga !== 'ok') {
      // o aviso da p. 141, com o preço já escrito — a ficha avisa e não impede
      partes.push(r.estadoCarga === 'demais'
        ? `⚠ a mochila passou do DOBRO do limite: ${r.carga} de ${r.limite} espaços — o livro diz que não dá para carregar`
        : `⚠ a mochila passou do limite: ${r.carga} de ${r.limite} espaços — sobrecarregado é −5 de armadura e −3m`);
    }
    dizer(partes.join(' · '), !!r.faltou || (r.estadoCarga && r.estadoCarga !== 'ok'));
  }

  // ══════════════════════════════════════════════════════════════════
  //  LOJA ESPECIAL
  // ══════════════════════════════════════════════════════════════════
  function construirLojaEspecial(ent) {
    const aviso = avisoMagicosHTML(ent, 'encantos', 'encantamentos');
    if (!magicosPermitidos(ent).encantos) return aviso;

    const dados = ent.especial;
    const cats = dados.categorias || {};
    let html = aviso + buscaHTML('especial', '🔍 Buscar encantamento — nome ou efeito…');
    html += `<div class="especial-grid">`;

    ORDEM_TIPOS_ESPECIAL.forEach(cat => {
      let info = cats[cat] || { total: 0, encantamentos: [] };

      // Armadura e escudo compartilham o mesmo pool — une os dois sem duplicatas
      if (cat === 'armadura') {
        const infoEscudo  = cats['escudo'] || { total: 0, encantamentos: [] };
        const vistos      = new Set((info.encantamentos || []).map(e => e.name));
        const exclusivos  = (infoEscudo.encantamentos || []).filter(e => !vistos.has(e.name));
        info = {
          total:         (info.total || 0) + exclusivos.length,
          encantamentos: [...(info.encantamentos || []), ...exclusivos],
        };
      }

      const encants    = info.encantamentos || [];
      const icone      = TIPO_ICONES[cat] || '✦';
      const label      = TIPO_LABELS[cat] || cat;
      const totalLabel = `${info.total} encantamento${info.total !== 1 ? 's' : ''}`;

      html += `
        <div class="especial-card">
          <div class="especial-card-cabecalho">
            <span class="especial-icone">${icone}</span>
            <span class="especial-label">${label}</span>
            <span class="especial-contagem">${totalLabel}</span>
          </div>
          <div class="especial-lista">`;

      if (!encants.length) {
        html += `<div class="especial-vazio">Nenhum encantamento sorteado nesta geração.</div>`;
      } else {
        encants.forEach(e => {
          const encDesc = window.ItensDescricoes
            ? ItensDescricoes.bloco(e.name, null, { linhas: [e.effect ? `Efeito: ${e.effect}` : ''] })
            : '';
          html += `
            <div class="especial-encantamento">
              <span class="enc-nome">${e.name}</span>
              <span class="enc-sep">·</span>
              <span class="enc-efeito">${e.effect}</span>
            </div>
            ${encDesc}`;
        });
      }

      html += `</div></div>`;
    });

    html += `</div>`;
    return html;
  }

  // ══════════════════════════════════════════════════════════════════
  //  LOJA — ITENS ESPECÍFICOS (itens mágicos nomeados)
  // ══════════════════════════════════════════════════════════════════
  //  Os 232 itens prontos dos quatro livros. Cada card traz nome, preço
  //  de tabela e a referência (livro + página) — a referência é o que
  //  permite ao mestre ler o verbete, porque o poder do item não cabe
  //  numa linha de loja.
  //
  //  As lojas do histórico geradas ANTES deste bloco não têm o campo:
  //  nesse caso diz-se isso, em vez de desenhar "0 itens" e deixar
  //  parecer que o sorteio não trouxe nada.
  function contarEspecificos(dados) {
    return Object.values((dados && dados.categorias) || {})
      .reduce((acc, cat) => acc + (cat.total || 0), 0);
  }

  function construirLojaEspecificos(ent) {
    const aviso = avisoMagicosHTML(ent, 'especificos', 'itens mágicos específicos');
    if (!magicosPermitidos(ent).especificos) return aviso;

    if (!ent.especificos) {
      return aviso + `
        <div class="especial-vazio especial-vazio--solta">Esta loja foi gerada antes do bloco de
          itens específicos existir. Clique em <strong>🎲 Gerar Nova Loja</strong> para que ela
          passe a sortear itens nomeados também.</div>`;
    }

    const cats = ent.especificos.categorias || {};
    let html = aviso + buscaHTML('especificos', '🔍 Buscar item específico — nome ou livro…');
    html += `<div class="especial-grid">`;

    LojaCompleta.ORDEM_ESPECIFICOS.forEach(cat => {
      const info  = cats[cat] || { total: 0, itens: [] };
      const itens = info.itens || [];
      const lb    = AJUSTE_ESPEC_LABELS[cat] || { icone: '🌟', nome: cat };

      html += `
        <div class="especial-card">
          <div class="especial-card-cabecalho">
            <span class="especial-icone">${lb.icone}</span>
            <span class="especial-label">${lb.nome}</span>
            <span class="especial-contagem">${info.total} iten${info.total !== 1 ? 's' : ''}</span>
          </div>
          <div class="especial-lista">`;

      if (!itens.length) {
        html += `<div class="especial-vazio">Nenhum item sorteado nesta geração.</div>`;
      } else {
        itens.forEach(it => {
          const desc = window.ItensDescricoes ? ItensDescricoes.bloco(it.nome, null, {}) : '';
          html += `
            <div class="especial-encantamento esp-item">
              <span class="esp-nome">${GA_esc(it.nome)}</span>
              <span class="esp-preco">T$ ${GA_esc(it.preco)}</span>
              <span class="esp-ref">${GA_esc(it.livro)}${it.pag ? ', p. ' + it.pag : ''}</span>
            </div>
            ${desc}`;
        });
      }

      html += `</div></div>`;
    });

    html += `</div>`;
    return html;
  }

  // ══════════════════════════════════════════════════════════════════
  //  LOJA — MAGIAS (pergaminhos)
  // ══════════════════════════════════════════════════════════════════
  const CIRCULO_ROMANO = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V' };

  // ── PAINEL DE AJUSTES DA ABA MAGIAS ──────────────────────────────
  function construirAjustesMagias() {
    if (typeof Magias === 'undefined') return '';
    const cfg    = Magias.obterConfig();
    const aberto = _ajustesAbertos.magias;
    const excl   = new Set(cfg.circulosExcluidos || []);

    let circulos = '';
    [1, 2, 3, 4, 5].forEach(c => {
      const pm = Magias.PM_POR_CIRCULO[c];
      circulos += `
        <label class="mag-circulo-item">
          <input type="checkbox" class="mag-ctrl mag-circulo" data-circulo="${c}"
                 ${excl.has(c) ? '' : 'checked'}>
          <span>${c}º círculo <em>(${pm} PM · T$ ${Magias.precoPergaminho(c).toLocaleString('pt-BR')})</em></span>
        </label>`;
    });

    const modo = cfg.modo || 'quantidade';
    const total = (Magias.TODAS || []).length;
    const optModo = (v, txt) => `<option value="${v}" ${modo === v ? 'selected' : ''}>${txt}</option>`;

    return `
      <div class="aj-painel ${aberto ? 'aj-painel--aberto' : ''}">
        <button type="button" class="aj-cabecalho" data-aj-toggle="magias">
          <span>⚙ Ajustar geração dos pergaminhos</span>
          <span class="aj-seta">${aberto ? '▲' : '▼'}</span>
        </button>
        <div class="aj-corpo">
          <div class="aj-linha" data-modo="${modo}">
            <div class="aj-tipo">📜 Pergaminhos
              <span class="aj-total">${total} no catálogo</span>
            </div>
            <div class="aj-controle aj-c-modo">
              <label class="aj-label" for="mag-modo">Modo</label>
              <!-- data-campo="modo" é o que faz aoMudarAjuste atualizar o
                   data-modo da .aj-linha, que escurece os controles que o
                   modo escolhido não usa. Sem ele o painel congela no modo
                   anterior e o controle certo fica com pointer-events: none. -->
              <select id="mag-modo" class="aj-sel mag-ctrl" data-campo="modo">
                ${optModo('quantidade', 'Quantidade')}
                ${optModo('porcentagem', 'Porcentagem')}
                ${optModo('ambos', 'Ambos')}
              </select>
            </div>
            <div class="aj-controle aj-c-qtd">
              <label class="aj-label" for="mag-qtd">Quantos devem aparecer</label>
              <input type="number" id="mag-qtd" class="aj-num aj-num--qtd mag-ctrl" min="0" max="999"
                     value="${cfg.quantidade}"${ajFora(modo, 'qtd')}>
            </div>
            <div class="aj-controle aj-c-prob">
              <label class="aj-label">Chance de cada magia</label>
              <div class="aj-slider-wrap">
                <input type="range" id="mag-prob" class="aj-slider mag-ctrl" min="0" max="100"
                       aria-label="Chance de cada magia aparecer (%)" value="${cfg.prob}"${ajFora(modo, 'prob')}>
                <span class="aj-valor" id="mag-prob-val">${cfg.prob}%</span>
              </div>
            </div>
            <div class="aj-controle aj-c-repetir">
              <label class="aj-label">Permitir magias repetidas</label>
              <label class="mag-switch">
                <input type="checkbox" id="mag-repeticao" class="mag-ctrl"
                       ${cfg.permitirRepeticao ? 'checked' : ''}${ajFora(modo, 'repetir')}>
                <span>Sim, pode repetir</span>
              </label>
            </div>
          </div>
          <div class="aj-linha aj-linha--enc">
            <div class="aj-tipo">✶ Círculos disponíveis</div>
            <div class="mag-circulos">${circulos}</div>
          </div>
          <p class="aj-dica">
            <strong>Quantidade</strong>: N pergaminhos sorteados. ·
            <strong>Porcentagem</strong>: cada magia tem a chance de aparecer. ·
            <strong>Ambos</strong>: N candidatas, cada uma passando pela chance (ex.: 100 a 60%).
            Os ajustes são salvos automaticamente. Clique em
            <strong>🎲 Gerar Nova Loja</strong> para ver o resultado.
            Desmarque um círculo para que ele <strong>não</strong> apareça na loja.
          </p>
        </div>
      </div>`;
  }

  // ── LISTA DE PERGAMINHOS ─────────────────────────────────────────
  function construirLojaMagias(ent) {
    if (typeof Magias === 'undefined') {
      return '<p class="loja-vazia">Módulo de magias não carregado (js/magias.js).</p>';
    }
    const aviso  = avisoMagicosHTML(ent, 'pergaminhos', 'pergaminhos');
    const pergEf = pergaminhosEfetivos(ent);
    if (pergEf.bloqueado) return aviso;

    const pergaminhos = pergEf.lista;
    const notaTeto = pergEf.cortados > 0
      ? `<p class="comun-teto-nota">✂ ${pergEf.cortados === 1
            ? '1 pergaminho sorteado ficou fora'
            : pergEf.cortados + ' pergaminhos sorteados ficaram fora'}
           por passar do teto de preço da comunidade (T$ ${_fmtT(pergEf.teto)}).</p>`
      : '';

    if (!pergaminhos.length) {
      return `${aviso}${notaTeto}<p class="loja-vazia">Nenhum pergaminho à venda nesta geração. Ajuste a
        quantidade ou os círculos disponíveis e gere a loja novamente.</p>`;
    }

    // agrupa por círculo
    const porCirculo = {};
    pergaminhos.forEach(p => {
      (porCirculo[p.circulo] = porCirculo[p.circulo] || []).push(p);
    });

    // busca + resumo
    let html = aviso + notaTeto + buscaHTML('magias', '🔍 Buscar pergaminho — magia, escola, tipo…');
    html += `<div class="loja-resumo">`;
    html += `<span class="loja-resumo-item">Total: <strong>${pergaminhos.length} pergaminhos</strong></span>`;
    [1, 2, 3, 4, 5].forEach(c => {
      if (!porCirculo[c]) return;
      html += `<span class="loja-resumo-item">${c}º círculo: <strong>${porCirculo[c].length}</strong></span>`;
    });
    html += `</div>`;

    // explicação da regra
    html += `
      <div class="mag-nota">
        <strong>📖 Pergaminhos.</strong> O preço em destaque é o custo para
        <em>comprar</em> o pergaminho: <strong>T$ 30 × (PM da magia)²</strong>. Um
        arcanista com o poder <em>Escriba Arcano</em> pode <em>aprender</em> a magia
        pagando à parte T$ 250 por PM e gastando 1 dia de trabalho por PM.
        Cada pergaminho ocupa ½ espaço de inventário.
      </div>`;

    // cards por círculo
    [1, 2, 3, 4, 5].forEach(c => {
      if (!porCirculo[c]) return;
      const pm = Magias.PM_POR_CIRCULO[c];
      html += `
        <div class="loja-bloco-tipo">
          <div class="loja-divisor-tipo">
            <hr/>
            <h3>📜 ${c}º Círculo — ${pm} PM</h3>
            <hr/>
          </div>
          <div class="loja-grid-itens">
            ${porCirculo[c].map(construirCardMagia).join('')}
          </div>
        </div>`;
    });

    return html;
  }

  // ── Texto integral da magia ────────────────────────────────────────
  //  O corpo (estatísticas, descrição, truque, aprimoramentos) é montado
  //  por magias.js, que a sub-aba "✨ Magias" das Consultas também usa.
  //  Aqui só entram a casca da Loja e as linhas de preço do pergaminho.
  //
  //  O texto é buscado pelo NOME (o pergaminho salvo guarda só o nome), o
  //  que também dá descrição às lojas geradas antes de magias-data.js
  //  existir. Sem o arquivo carregado, cai no resumo de uma linha.
  function _linhasPrecoMagia(p) {
    const fmt = n => n.toLocaleString('pt-BR');
    const dias = `${p.diasAprender} dia${p.diasAprender !== 1 ? 's' : ''}`;
    return [
      `Pergaminho: T$ ${fmt(p.precoPergaminho)} · Peso: ½ espaço`,
      `Aprender: +T$ ${fmt(p.precoAprender)} (total T$ ${fmt(p.precoTotal)}) · ${dias} de trabalho`,
    ];
  }

  function blocoTextoMagia(p) {
    const temTexto = typeof Magias !== 'undefined' && Magias.textoDe && Magias.textoDe(p.nome);
    if (!temTexto) return p.descricao ? `<p class="mag-desc">${p.descricao}</p>` : '';

    // O texto COPIADO sai no arranjo de pergaminho: preços colados no
    // custo em PM e um respiro entre os aprimoramentos. Fora daqui ele
    // perde o card em volta (vai para o Discord, para a ficha do
    // jogador), e é a primeira linha que tem de dizer o que é e quanto
    // custa. O mesmo arranjo da nuvem de descrição (GA_Tip).
    const puro = Magias.textoPuro(p.nome, _linhasPrecoMagia(p),
      { extrasNoCabecalho: true, aprimoramentosSoltos: true });
    return `<p class="mag-desc">${p.descricao || ''}</p>`
         + `<details class="ga-desc mag-texto"><summary>Descrição completa</summary>`
         + `<div class="ga-desc-corpo">${Magias.htmlCorpo(p.nome)}`
         + `<button type="button" class="ga-desc-copiar" data-ga-copiar="${_escAttr(puro)}"`
         + ` title="Copiar o texto completo da magia">⧉ Copiar</button>`
         + `</div></details>`;
  }

  function _escAttr(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function construirCardMagia(p) {
    const fmt = n => n.toLocaleString('pt-BR');
    const tipoClasse = p.tipo === 'divina' ? 'mag-tipo-divina' : 'mag-tipo-arcana';
    const tipoLabel  = p.tipoLabel || (p.tipo === 'divina' ? 'Divina' : 'Arcana');
    return `
      <div class="item-card mag-card ${tipoClasse}">
        <div class="item-topo">
          <span class="item-nome">${p.nome}</span>
          <span class="mag-circulo-badge">${CIRCULO_ROMANO[p.circulo]} · ${p.pm} PM</span>
        </div>
        ${(p.tipo || p.escola) ? `
        <div class="mag-classificacao">
          <span class="mag-tipo-badge ${tipoClasse}">${tipoLabel}</span>
          ${p.escola ? `<span class="mag-escola">${p.escola}</span>` : ''}
        </div>` : ''}
        ${blocoTextoMagia(p)}
        <div class="item-precos">
          <span class="mag-preco-label">Pergaminho</span>
          <span class="item-preco-final">T$ ${fmt(p.precoPergaminho)}</span>
        </div>
        ${botaoLevar({
          nome: 'Pergaminho de ' + p.nome,
          espacos: 0.5,                       // "cada pergaminho ocupa ½ espaço"
          preco: p.precoPergaminho,
          obs: `${p.circulo}º círculo · ${p.pm} PM · ${tipoLabel} · T$ ${fmt(p.precoPergaminho)}`,
        })}
        <hr class="item-linha"/>
        <div class="item-stats">
          <span class="item-stat"><strong>Aprender:</strong> +T$ ${fmt(p.precoAprender)} (total T$ ${fmt(p.precoTotal)})</span>
          <span class="item-stat"><strong>Trabalho:</strong> ${p.diasAprender} dia${p.diasAprender !== 1 ? 's' : ''}</span>
          <span class="item-stat"><strong>Peso:</strong> ½ espaço</span>
        </div>
      </div>`;
  }

  // ── UTILITÁRIOS ──────────────────────────────────────────────────
  function formatarPreco(val) {
    if (val === null || val === undefined) return '—';
    if (val === '**' || val === '*')       return '**';
    const n = parseFloat(val);
    if (isNaN(n)) return String(val);
    return n % 1 === 0 ? n.toFixed(0) : n.toFixed(2);
  }

  function contarEncantamentos(dados) {
    return Object.values(dados.categorias || {})
      .reduce((acc, cat) => acc + (cat.total || 0), 0);
  }

  // ══════════════════════════════════════════════════════════════════
  //  LOJA — SERVIÇOS (js/servicos-data.js)
  //  O que a cidade oferece e a loja não vende como item: cama, condução,
  //  cura, magia paga, mercenário, casamento. São 24 linhas com preço,
  //  das tabelas de Itens Gerais de três livros.
  //
  //  Serviço NÃO é sorteado, não tem desconto e não tem estoque: a lista
  //  é sempre a mesma, igual à do livro. Também não obedece ao teto de
  //  preço da comunidade — o teto vale para o que está na prateleira, e
  //  os livros não dizem que aldeia nenhuma deixa de ter estalagem. Onde
  //  o livro FALA de disponibilidade (estadia luxuosa, ópera, templo), a
  //  frase dele vai escrita no próprio card, em "Onde".
  // ══════════════════════════════════════════════════════════════════
  const ICONE_SECAO_SERVICO = {
    'Hospedagem':          '🛏',
    'Outros Serviços':     '🧾',
    'Mercenários':         '⚔',
    'Serviços religiosos': '⛪',
  };

  // Quantas LINHAS DE PREÇO os livros têm (é o que a aba conta): as com
  // faixas — Condução, Magia, Mercenário — valem uma linha por faixa.
  function totalServicos() {
    return (window.GA_SERVICOS || []).reduce((tot, livro) =>
      tot + livro.secoes.reduce((t, sec) =>
        t + sec.itens.reduce((n, it) => n + (it.faixas ? it.faixas.length : 1), 0), 0), 0);
  }

  function _precoServicoTexto(preco, unidade) {
    return `T$ ${formatarPreco(preco)}${unidade ? ' ' + unidade : ''}`;
  }

  // O benefício do tipo de parceiro que o livro dá ao mercenário
  // (Tormenta20, p. 260) vira nuvem de mouse — é o que ele compra.
  function _tipTipoParceiro(m) {
    if (m.capanga) {
      return m.stats ? `${m.tipo} ${m.nivel} (capangas, Heróis de Arton p. 241): ${m.stats}` : '';
    }
    const tipos = window.PARCEIRO_TIPOS || [];
    const t = tipos.find(p => p.nome === m.tipo);
    if (!t) return '';
    // O benefício de veterano é escrito como "como acima…" — depende do
    // de iniciante, então os dois vão juntos na nuvem.
    const beneficio = /^veteran/.test(m.nivel)
      ? `Iniciante: ${t.ini} Veterano: ${t.vet}`
      : `Iniciante: ${t.ini}`;
    const pericias  = m.pericias ? ` Perícias: ${m.pericias}.` : '';
    const obs       = t.obs ? ` ${t.obs}` : '';
    return `${t.nome} ${m.nivel} — ${t.desc} ${beneficio}${pericias}${obs}`;
  }

  function construirListaMercenarios(item) {
    const merc = item.mercenarios || [];
    if (!merc.length) return '';

    const linhas = merc.map(m => {
      const tip  = _tipTipoParceiro(m);
      const alvo = m.pericias ? `${m.tipo} (${m.pericias}) ${m.nivel}` : `${m.tipo} ${m.nivel}`;
      const tipoHtml = tip
        ? `<span class="ga-tip" tabindex="0" data-tip="${GA_esc(tip)}">${alvo}</span>`
        : alvo;
      return `
        <div class="serv-merc">
          <div class="serv-merc-topo">
            <span class="serv-merc-nome">${m.nome}</span>
            <span class="item-preco-final">T$ ${formatarPreco(m.preco)}</span>
          </div>
          <div class="serv-merc-tipo">${tipoHtml}${m.capanga ? ' · capangas' : ''}</div>
          <div class="serv-merc-desc">${m.desc}</div>
        </div>`;
    }).join('');

    return `
      <details class="ga-desc serv-merc-lista">
        <summary>Os ${merc.length} mercenários de contrato</summary>
        <div class="ga-desc-corpo">
          <p class="serv-merc-nota">O livro não põe preço no verbete de cada um: quem paga é a
             faixa da tabela, achada pelo tipo e nível que a última frase do verbete indica.
             Passe o mouse no tipo para ver o que o parceiro faz.</p>
          <div class="serv-merc-grade">${linhas}</div>
        </div>
      </details>`;
  }

  function construirCardServico(item) {
    // Linhas de preço: uma só, ou uma por faixa da tabela do livro.
    let precosHtml, linhasCopia;
    if (item.faixas) {
      precosHtml = `<div class="serv-faixas">` + item.faixas.map(f => `
        <div class="serv-faixa">
          <span class="serv-faixa-nome">${f.nome}</span>
          <span class="item-preco-final">T$ ${formatarPreco(f.preco)}</span>
        </div>`).join('') + `</div>`;
      linhasCopia = item.faixas.map(f => `${f.nome}: ${_precoServicoTexto(f.preco, item.unidade)}`);
    } else {
      precosHtml = `
        <div class="item-precos">
          <span class="item-preco-final">T$ ${formatarPreco(item.preco)}</span>
          ${item.unidade ? `<span class="serv-unidade">${item.unidade}</span>` : ''}
        </div>`;
      linhasCopia = [`Preço: ${_precoServicoTexto(item.preco, item.unidade)}`];
    }

    const onde = item.onde
      ? `<div class="item-stats"><span class="item-stat"><strong>Onde:</strong> ${item.onde}</span></div>`
      : '';
    const desc = window.ItensDescricoes
      ? ItensDescricoes.bloco(item.nome, null, { linhas: linhasCopia })
      : '';

    // Quem carrega os 16 mercenários ocupa a linha inteira do grid —
    // a lista não cabe numa coluna de card.
    const largo = item.mercenarios ? ' item-card--largo' : '';

    return `
      <div class="item-card${largo}">
        <div class="item-topo">
          <span class="item-nome">${item.nome}</span>
          ${item.faixas && item.unidade ? `<span class="serv-unidade">${item.unidade}</span>` : ''}
        </div>
        ${precosHtml}
        ${onde ? `<hr class="item-linha"/>${onde}` : ''}
        ${desc}
        ${construirListaMercenarios(item)}
      </div>`;
  }

  function construirServicos() {
    const livros = window.GA_SERVICOS || [];
    if (!livros.length) {
      return `<p class="loja-vazia">Os serviços vivem em <code>js/servicos-data.js</code> —
              verifique se o arquivo é carregado antes de <code>loja.js</code>.</p>`;
    }

    let html = `
      <div class="loja-resumo">
        <span class="loja-resumo-item">🛎 <strong>${totalServicos()}</strong> serviços</span>
        <span class="loja-resumo-item">Preço fixo do livro — sem sorteio, sem desconto</span>
      </div>`;
    html += buscaHTML('servicos', '🔍 Buscar serviço — nome, preço ou efeito…');

    livros.forEach(livro => {
      const fonte = `${livro.tabela} (p. ${livro.pagTabela})`;
      html += `
        <div class="loja-bloco-tipo">
          <div class="loja-divisor-tipo">
            <hr/>
            <h3>📖 ${livro.livro}</h3>
            <hr/>
          </div>
          <p class="serv-fonte">${fonte} · descrições na p. ${livro.pagTexto}</p>`;

      livro.secoes.forEach(sec => {
        const icone = ICONE_SECAO_SERVICO[sec.titulo] || '•';
        html += `
          <div class="serv-secao">
            <div class="loja-divisor-cat">
              <hr/>
              <h4>${icone} ${sec.titulo}</h4>
              <hr/>
            </div>
            ${sec.intro ? `<p class="serv-intro">${sec.intro}</p>` : ''}
            <div class="loja-grid-itens">
              ${sec.itens.map(construirCardServico).join('')}
            </div>
          </div>`;
      });

      html += `</div>`;
    });

    return html;
  }

  // ══════════════════════════════════════════════════════════════════
  //  EXPORTAÇÃO — .txt para os jogadores (Discord)
  //  O mestre escolhe quais seções entram (Normal / Especial / Magias /
  //  Serviços).
  // ══════════════════════════════════════════════════════════════════
  function _expPreco(item) {
    const desc = item.desconto_pct;
    const orig = formatarPreco(item.preco_original);
    const fin  = formatarPreco(item.preco_final);
    if (desc != null && Number(desc) > 0) {
      return `T$ ${orig} → T$ ${fin}  (-${desc}%)`;
    }
    return `T$ ${fin}  (SEM DESCONTO)`;
  }

  function _expItemStats(item) {
    const p = [];
    if (item.tipo_item === 'weapon') {
      if (item.dano)      p.push(`Dano ${item.dano}`);
      if (item.critico)   p.push(`Crítico ${item.critico}`);
      if (item.alcance)   p.push(`Alcance ${item.alcance}`);
      if (item.tipo_arma) p.push(`Tipo ${item.tipo_arma}`);
      if (item.peso != null) p.push(`Peso ${item.peso}`);
    } else if (item.tipo_item === 'armor') {
      if (item.bonus_armadura != null) p.push(`Bônus +${item.bonus_armadura}`);
      if (item.penalidade_armadura)    p.push(`Penalidade ${item.penalidade_armadura}`);
      if (item.peso_armadura != null)  p.push(`Peso ${item.peso_armadura}`);
    } else if (item.peso != null) {
      p.push(`Peso ${item.peso}`);
    }
    return p.join(' · ');
  }

  // Quebra um texto longo em linhas indentadas, para o .txt dos jogadores.
  //  Serviços: lista fixa dos livros. Não depende da loja gerada — é a
  //  tabela de preços que a cidade cobra, com a descrição de cada um.
  function _expSecaoServicos() {
    const livros = window.GA_SERVICOS || [];
    if (!livros.length) return '';

    const total = totalServicos();
    let out = `\n🛎 SERVIÇOS — ${total} preço${total !== 1 ? 's' : ''}\n${'═'.repeat(46)}\n`;

    livros.forEach(livro => {
      out += `\n${livro.livro} — ${livro.tabela}, p. ${livro.pagTabela}\n${'─'.repeat(30)}\n`;
      livro.secoes.forEach(sec => {
        out += `  ${sec.titulo}:\n`;
        sec.itens.forEach(item => {
          if (item.faixas) {
            out += `    • ${item.nome}${item.unidade ? ` (${item.unidade})` : ''}\n`;
            item.faixas.forEach(f => {
              out += `        ${f.nome} — T$ ${formatarPreco(f.preco)}\n`;
            });
          } else {
            out += `    • ${item.nome} — ${_precoServicoTexto(item.preco, item.unidade)}\n`;
          }
          if (item.onde) out += _expWrap('Onde: ' + item.onde, 74, '        ');
          out += _expDesc(item.nome);
          (item.mercenarios || []).forEach(m => {
            const alvo = m.pericias ? `${m.tipo} (${m.pericias}) ${m.nivel}` : `${m.tipo} ${m.nivel}`;
            out += `        · ${m.nome} — T$ ${formatarPreco(m.preco)} · ${alvo}\n`;
          });
        });
      });
    });
    return out;
  }

  function _expWrap(texto, largura, indent) {
    const linhas = [];
    let atual = '';
    String(texto).split(/\s+/).forEach(p => {
      if (atual && (atual + ' ' + p).length > largura) { linhas.push(indent + atual); atual = p; }
      else { atual = atual ? atual + ' ' + p : p; }
    });
    if (atual) linhas.push(indent + atual);
    return linhas.length ? linhas.join('\n') + '\n' : '';
  }

  // Descrição em texto puro (sem HTML/tooltips) para o export.
  function _expDesc(nome) {
    if (!window.ItensDescricoes) return '';
    const d = ItensDescricoes.get(nome);
    return d ? _expWrap(d, 74, '        ') : '';
  }

  function _expSecaoNormal(dados) {
    const itens = (dados && dados.itens) || [];
    if (!itens.length) return '';
    const porTipo = {};
    itens.forEach(item => {
      const tipo = item.tipo_item || 'misc';
      const cat  = item.categoria || 'Outros';
      (porTipo[tipo] = porTipo[tipo] || {});
      (porTipo[tipo][cat] = porTipo[tipo][cat] || []).push(item);
    });

    let out = `\n⚔ LOJA NORMAL — ${itens.length} iten${itens.length !== 1 ? 's' : ''}\n${'═'.repeat(46)}\n`;
    ORDEM_TIPOS_NORMAL.forEach(tipo => {
      if (!porTipo[tipo]) return;
      out += `\n${TIPO_LABELS[tipo] || tipo}\n${'─'.repeat(30)}\n`;
      Object.entries(porTipo[tipo]).forEach(([cat, lista]) => {
        out += `  ${cat}:\n`;
        lista.forEach(item => {
          const stats = _expItemStats(item);
          const est = item.estoque == null ? ''
            : (item.estoque > 0 ? ` · Estoque: ${item.estoque}` : ' · ESGOTADO');
          out += `    • ${item.nome || '—'} — ${_expPreco(item)}${est}\n`;
          if (stats) out += `        ${stats}\n`;
          out += _expDesc(item.nome);
        });
      });
    });
    return out;
  }

  function _expSecaoEspecial(ent) {
    if (!magicosPermitidos(ent).encantos) {
      const cl = LojaCompleta.CLASSIFICACOES[_classifDe(ent)];
      return `\n✨ LOJA ESPECIAL\n${'═'.repeat(46)}\n` +
             `  Sem mercado de encantamentos nesta comunidade (${cl.rotulo}) —\n` +
             `  itens mágicos à venda são coisa de metrópoles.\n`;
    }
    const dados = ent.especial;
    const cats = (dados && dados.categorias) || {};
    let linhas = '';
    ORDEM_TIPOS_ESPECIAL.forEach(cat => {
      let info = cats[cat] || { total: 0, encantamentos: [] };
      if (cat === 'armadura') {
        const infoEscudo = cats['escudo'] || { total: 0, encantamentos: [] };
        const vistos     = new Set((info.encantamentos || []).map(e => e.name));
        const extras     = (infoEscudo.encantamentos || []).filter(e => !vistos.has(e.name));
        info = { encantamentos: [...(info.encantamentos || []), ...extras] };
      }
      const encs = info.encantamentos || [];
      if (!encs.length) return;
      linhas += `\n${TIPO_LABELS[cat] || cat}\n${'─'.repeat(30)}\n`;
      encs.forEach(e => {
        linhas += `    • ${e.name} — ${e.effect}\n`;
        linhas += _expDesc(e.name);
      });
    });
    if (!linhas) return '';
    const total = contarEncantamentos(dados);
    return `\n✨ LOJA ESPECIAL — ${total} encantamento${total !== 1 ? 's' : ''}\n${'═'.repeat(46)}\n${linhas}`;
  }

  function _expSecaoEspecificos(ent) {
    if (!magicosPermitidos(ent).especificos) {
      const cl = LojaCompleta.CLASSIFICACOES[_classifDe(ent)];
      return `\n🌟 ITENS ESPECÍFICOS\n${'═'.repeat(46)}\n` +
             `  Sem mercado de itens mágicos nesta comunidade (${cl.rotulo}) —\n` +
             `  itens mágicos à venda são coisa de metrópoles.\n`;
    }
    if (!ent.especificos) return '';
    const cats = ent.especificos.categorias || {};
    let linhas = '';
    LojaCompleta.ORDEM_ESPECIFICOS.forEach(cat => {
      const itens = (cats[cat] || {}).itens || [];
      if (!itens.length) return;
      const lb = AJUSTE_ESPEC_LABELS[cat] || { nome: cat };
      linhas += `\n${lb.nome}\n${'─'.repeat(30)}\n`;
      itens.forEach(it => {
        linhas += `    • ${it.nome} — T$ ${it.preco} (${it.livro}${it.pag ? ', p. ' + it.pag : ''})\n`;
        linhas += _expDesc(it.nome);
      });
    });
    if (!linhas) return '';
    const total = contarEspecificos(ent.especificos);
    return `\n🌟 ITENS ESPECÍFICOS — ${total} iten${total !== 1 ? 's' : ''}\n${'═'.repeat(46)}\n${linhas}`;
  }

  function _expSecaoMagias(ent) {
    const pergEf = pergaminhosEfetivos(ent);
    if (pergEf.bloqueado) {
      const cl = LojaCompleta.CLASSIFICACOES[_classifDe(ent)];
      return `\n📜 MAGIAS (Pergaminhos)\n${'═'.repeat(46)}\n` +
             `  Sem mercado de pergaminhos nesta comunidade (${cl.rotulo}) —\n` +
             `  itens mágicos à venda são coisa de metrópoles.\n`;
    }
    const perg = pergEf.lista;
    if (!perg.length) return '';
    const porC = {};
    perg.forEach(p => { (porC[p.circulo] = porC[p.circulo] || []).push(p); });

    let out = `\n📜 MAGIAS (Pergaminhos) — ${perg.length} pergaminho${perg.length !== 1 ? 's' : ''}\n${'═'.repeat(46)}\n`;
    if (pergEf.cortados > 0) {
      out += `  (${pergEf.cortados} acima do teto de T$ ${_fmtT(pergEf.teto)} da comunidade ficaram fora)\n`;
    }
    [1, 2, 3, 4, 5].forEach(c => {
      if (!porC[c]) return;
      const pm = Magias.PM_POR_CIRCULO[c];
      out += `\n${c}º Círculo — ${pm} PM\n${'─'.repeat(30)}\n`;
      porC[c].forEach(p => {
        const tipoLbl = p.tipoLabel || (p.tipo === 'divina' ? 'Divina' : 'Arcana');
        out += `    • ${p.nome} (${tipoLbl} · ${p.escola}) — Pergaminho T$ ${p.precoPergaminho.toLocaleString('pt-BR')}\n`;
        if (p.descricao) out += `        ${p.descricao}\n`;
        const temTexto = typeof Magias !== 'undefined' && Magias.textoDe && Magias.textoDe(p.nome);
        if (temTexto) {
          // mesmo corpo do botão "⧉ Copiar", indentado. Sem as linhas de
          // preço: o custo do pergaminho já está no cabeçalho acima e o de
          // aprender fecha o bloco logo abaixo.
          Magias.textoPuro(p.nome)
            .split('\n').slice(1)              // o nome já está na linha acima
            .filter(Boolean)                   // lista compacta: sem linhas vazias
            .forEach(l => { out += `        ${l}\n`; });
        }
        out += `        Aprender: +T$ ${p.precoAprender.toLocaleString('pt-BR')} (total T$ ${p.precoTotal.toLocaleString('pt-BR')}) · ${p.diasAprender} dia${p.diasAprender !== 1 ? 's' : ''} · Peso ½ espaço\n`;
      });
    });
    return out;
  }

  // Bloco de comunidade do cabeçalho do .txt (classificação + caixa).
  function _expComunidade(ent) {
    const classe = _classifDe(ent);
    if (classe === 'livre') return '';
    const cl = LojaCompleta.CLASSIFICACOES[classe];
    const c  = ent.comunidade;
    let out = `\n🏛 Comunidade: ${cl.rotulo}${cl.pop ? ' (' + cl.pop + ')' : ''}\n`;
    out += c.caixa
      ? `💰 Caixa da comunidade: T$ ${_fmtT(c.caixa.atual)} de T$ ${_fmtT(c.caixa.max)} (${c.caixa.formula})\n`
      : '💰 Caixa da comunidade: virtualmente ilimitada\n';
    if (c.semArmasFogo) out += '🚫 Armas de fogo: proibidas (lei do Reinado)\n';
    return out;
  }

  function exportarLoja(secoes) {
    const ent = entradaSelecionada();
    if (!ent) return;
    let txt = [
      '══════════════════════════════════════════════',
      '   GRIFOS ALADOS · MERCADO & ENCANTAMENTOS',
      `   Gerada em ${formatarDataLog(ent.quando)}`,
      '══════════════════════════════════════════════',
      '',
    ].join('\n');

    txt += _expComunidade(ent);

    if (secoes.normal)      txt += _expSecaoNormal(ent.normal);
    if (secoes.especial)    txt += _expSecaoEspecial(ent);
    if (secoes.especificos) txt += _expSecaoEspecificos(ent);
    if (secoes.magias)      txt += _expSecaoMagias(ent);
    if (secoes.servicos)    txt += _expSecaoServicos();

    baixarTxt(`loja_${carimboArquivo()}.txt`, txt + '\n');
  }

  function abrirModalExportarLoja() {
    const overlay = GA_abrirModal(`
      <div class="ga-modal-cab">
        <span>⬇ Exportar loja</span>
        <button class="ga-modal-x" data-ga-fechar title="Fechar">✕</button>
      </div>
      <p class="ga-modal-dica">Escolha quais seções da loja exibida entram no arquivo.</p>
      <div class="ga-modal-lista">
        <label class="ga-check"><input type="checkbox" data-ga-sec="normal" checked>
          <span><strong>⚔ Loja Normal</strong> — itens com preço e desconto</span></label>
        <label class="ga-check"><input type="checkbox" data-ga-sec="especial" checked>
          <span><strong>✨ Loja Especial</strong> — encantamentos</span></label>
        <label class="ga-check"><input type="checkbox" data-ga-sec="especificos" checked>
          <span><strong>🌟 Específicos</strong> — itens mágicos nomeados, com preço e livro</span></label>
        <label class="ga-check"><input type="checkbox" data-ga-sec="magias" checked>
          <span><strong>📜 Magias</strong> — pergaminhos</span></label>
        <label class="ga-check"><input type="checkbox" data-ga-sec="servicos" checked>
          <span><strong>🛎 Serviços</strong> — estadia, condução, mercenários…</span></label>
      </div>
      <div class="ga-modal-acoes">
        <button class="ga-btn-principal" data-ga-baixar>⬇ Baixar .txt</button>
      </div>`);

    overlay.addEventListener('click', e => {
      if (e.target.closest('[data-ga-baixar]')) {
        const sec = {};
        overlay.querySelectorAll('input[data-ga-sec]').forEach(c => { sec[c.dataset.gaSec] = c.checked; });
        if (!Object.keys(sec).some(k => sec[k])) {
          alert('Selecione ao menos uma seção.'); return;
        }
        exportarLoja(sec);
        overlay._fechar();
      }
    });
  }

  // ── BOTÃO: GERAR NOVA LOJA ──────────────────────────────────────
  // Gera uma nova loja na hora, no navegador — sem servidor.
  window.gerarNovaLoja = function () {
    const btn    = document.getElementById('btnGerarLoja');
    const status = document.getElementById('lojaStatus');
    if (!btn) return;

    const container = document.getElementById('loja-content');
    if (!container) return;

    // Salva qual painel está ativo antes de re-renderizar
    const painelAtivo =
      (container.querySelector('.loja-painel.ativo') || {}).id || 'painel-normal';

    btn.disabled       = true;
    btn.textContent    = '⏳ Gerando...';
    status.textContent = '';

    // pequeno atraso só para dar o feedback visual do botão
    setTimeout(() => {
      try {
        // gera, registra no histórico (vira a loja exibida) e re-renderiza
        const ent = novaEntradaLog();

        // renderizarLoja recria todo o conteúdo do container — inclusive
        // o #lojaStatus e o #btnGerarLoja. Por isso o status é definido
        // DEPOIS, no elemento recém-criado.
        renderizarLoja(container, ent);

        const totalEnc    = contarEncantamentos(ent.especial);
        const totalEsp    = contarEspecificos(ent.especificos);
        const totalMag    = (ent.magias && ent.magias.total) || 0;
        const statusNovo  = document.getElementById('lojaStatus');
        if (statusNovo) {
          statusNovo.textContent =
            `✔ ${ent.normal.total_itens} itens · ${totalEnc} encantamentos · ` +
            `${totalEsp} específicos · ${totalMag} pergaminhos`;
        }

        // Restaura a aba que estava aberta (renderizarLoja é síncrono)
        restaurarPainel(container, painelAtivo);
      } catch (err) {
        status.textContent = '⚠ Erro: ' + err.message;
        btn.disabled    = false;
        btn.textContent = '🎲 Gerar Nova Loja';
      }
    }, 200);
  };

})();