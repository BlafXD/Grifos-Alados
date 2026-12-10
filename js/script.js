// ═══════════════════════════════════════════════════════════════════
//  UTILITÁRIOS DE EXPORTAÇÃO (compartilhados por todos os módulos)
//  Servem para gerar os arquivos .txt que o mestre envia no Discord.
// ═══════════════════════════════════════════════════════════════════

// ── Texto: escape de HTML e normalização de busca (compartilhados) ──
// Antes cada módulo mantinha a própria cópia destas; agora todos usam estas.
window.GA_esc = function (s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
};
window.GA_nl2br = function (s) { return window.GA_esc(s).replace(/\n/g, '<br>'); };
// Remove acentos para busca, SEM regex (descarta os combining marks U+0300–U+036F).
// Também unifica os apóstrofos: o teclado digita o reto (') mas o livro (e as
// fichas copiadas dele) usam o tipográfico ('). Sem isso, buscar "Vuul'rak",
// "Aquin'ne", "T'Peel" etc. não achava nada — os nomes guardam o curvo.
window.GA_semAcento = function (s) {
  const nfd = String(s || '').normalize('NFD');
  let out = '';
  for (let i = 0; i < nfd.length; i++) {
    const c = nfd.charCodeAt(i);
    if (c >= 768 && c <= 879) continue;   // 0x300–0x36F = acentos combinantes
    // apóstrofos e variantes → reto; aspas tipográficas → reta
    if (c === 0x2019 || c === 0x2018 || c === 0x02bc || c === 0x0060 || c === 0x00b4) { out += "'"; continue; }
    if (c === 0x201c || c === 0x201d) { out += '"'; continue; }
    out += nfd[i];
  }
  return out.toLowerCase();
};

// Baixa um conteúdo de texto como arquivo .txt.
window.baixarTxt = function (nomeArquivo, conteudo) {
  const blob = new Blob([conteudo], { type: 'text/plain;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Carimbo de data para nomes de arquivo: 2026-06-17_14-30
window.carimboArquivo = function () {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}`;
};

// Junta linhas quebradas (ex.: texto colado de um PDF) em parágrafos
// corridos, mantendo como parágrafos separados só as linhas em branco
// ou que comecem um novo item (marcador de lista/numeração).
window.GA_limparQuebras = function (texto) {
  const linhas = String(texto == null ? '' : texto)
    .replace(/\r\n?/g, '\n')
    .split('\n');

  function iniciaItem(linha) {
    return /^\s*([•‣▪●◦*–—-]\s|\d+[.)]\s)/.test(linha);
  }

  const blocos = [];
  let atual = '';

  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i].trim();

    if (linha === '') {                       // linha em branco = novo parágrafo
      if (atual) { blocos.push(atual); atual = ''; }
      continue;
    }
    if (atual === '') { atual = linha; continue; }

    const novoItem        = iniciaItem(linha);
    const fechouFrase     = /[.!?]$/.test(atual);          // bloco anterior terminou em pontuação
    const comecaMaiuscula = /^[A-ZÀ-Ý]/.test(linha);

    if (novoItem || (fechouFrase && comecaMaiuscula)) {
      blocos.push(atual);                     // nova linha
      atual = linha;
    } else {
      atual += ' ' + linha;                   // continuação da mesma frase
    }
  }
  if (atual) blocos.push(atual);

  return blocos.join('\n');
};

// ── DOCUMENTO INERTE para desmontar HTML de fora ─────────────────────
// Um innerHTML numa <div> criada pelo `document` da página CARREGA as
// imagens na hora — e o `onerror` de um <img src=x> roda, mesmo com a div
// solta e mesmo que o limpador a apague logo depois (provado na revisão de
// 25/11/2026: o veneno disparava antes da limpeza). Num documento criado
// pelo `implementation`, sem janela, nada carrega e nenhum script roda —
// é ali que todo HTML vindo de jogador, do banco ou de backup é aberto.
window.GA_docInerte = (function () {
  let doc = null;
  return function () {
    if (!doc) {
      doc = (document.implementation && document.implementation.createHTMLDocument)
        ? document.implementation.createHTMLDocument('')
        : null;
    }
    return doc;
  };
})();

// Converte um trecho de HTML (ex.: caixa de ataques das fichas) em texto
// plano, preservando as quebras de linha de <br>, <div> e <p>.
window.htmlParaTexto = function (html) {
  if (html == null) return '';
  const inerte = window.GA_docInerte();
  if (!inerte) {   // sem documento inerte (fora de navegador): só tira as tags, sem montar nada
    return String(html).replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/\s*(div|p|li)\s*>/gi, '\n')
      .replace(/<[^>]*>/g, '').replace(/[ \t]+\n/g, '\n').trim();
  }
  const div = inerte.createElement('div');
  div.innerHTML = String(html)
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(div|p|li)\s*>/gi, '\n');
  const txt = div.textContent || div.innerText || '';
  return txt.replace(/ /g, ' ').replace(/[ \t]+\n/g, '\n').trim();
};

// ── GRAVAR NO NAVEGADOR (compartilhado) ──────────────────────────────
//  Todo save do site passa por aqui. O localStorage tem teto (~5 MB por
//  origem, somando as 22 chaves do app) e, cheio, o setItem LEVANTA. Cada
//  chamada já vivia num try/catch, então o site nunca quebrava — o
//  problema era o silêncio depois: o mestre seguia a sessão inteira
//  achando que estava salvando. As chaves que crescem sem teto com o uso
//  são monstros, bases, anotacoes, anotacoesMapa, criarAmeaca e viagens.
//
//  Devolve true se gravou. Cheio, mostra uma tarja que FICA (não é um
//  toast que some) até o mestre fechá-la ou recarregar a página — perda
//  de dados não pode passar despercebida.
window.GA_guardar = (function () {
  // O nome do erro varia entre navegadores; o código 22/1014 é o legado.
  function semEspaco(e) {
    if (!e) return false;
    return e.name === 'QuotaExceededError'
        || e.name === 'NS_ERROR_DOM_QUOTA_REACHED'   // Firefox
        || e.code === 22 || e.code === 1014;
  }

  // A tarja que já está na tela é o próprio controle de "já avisei" — não
  // há variável para dessincronizar com o DOM. Fechada (pelo ✕ ou por um
  // re-render que a leve junto), a próxima falha avisa de novo.
  function avisar(chave) {
    if (document.querySelector('.ga-tarja')) return;
    const tarja = document.createElement('div');
    tarja.className = 'ga-tarja';
    tarja.setAttribute('role', 'alert');
    tarja.innerHTML =
      '<strong>O armazenamento do navegador está cheio.</strong> ' +
      'A partir de agora <em>nada mais está sendo salvo</em>' +
      (chave ? ' (falhou em <code>' + window.GA_esc(chave) + '</code>)' : '') + '. ' +
      'Faça o backup das abas que importam (cada uma tem o seu botão) e ' +
      'apague o que não usa mais — fichas antigas do Combate e anotações ' +
      'velhas são o que mais ocupa.' +
      '<button type="button" class="ga-tarja-x" title="Fechar">✕</button>';
    tarja.querySelector('.ga-tarja-x').addEventListener('click', () => tarja.remove());
    document.body.appendChild(tarja);
  }

  return function (chave, valor) {
    try {
      localStorage.setItem(chave, valor);
      return true;
    } catch (e) {
      if (semEspaco(e)) avisar(chave);
      else console.warn('[' + chave + '] não foi possível salvar:', e.message);
      return false;
    }
  };
})();

// ── PACOTES DE DADOS SOB DEMANDA (faxina de 25/11/2026) ──────────────
// O bestiário dos quatro livros (~2 MB: as fichas do básico, de Ameaças e
// de Deuses de Arton, os servos dos deuses, as lendas do Guia de NPCs e o
// que só o card das fichas lê) entrava INTEIRO antes de a página ficar
// pronta — inclusive para quem só ia abrir a Loja. Agora ele chega DEPOIS:
// no primeiro respiro do navegador após o carregamento, ou na hora, se
// alguém abrir antes uma tela que precise dele (quem chama `carregar` recebe
// a mesma promessa). Os arquivos de um pacote rodam na ORDEM da lista — o
// deuses-servos completa o deuses-arton — e cada um roda uma vez só.
// Quando um pacote termina, o documento recebe o evento `ga-pacote`
// ({detail:{nome}}), e quem desenhou sem ele se redesenha.
// O pacote `regras` (09/12/2026, ideia 26): os poderes e as magias (~1,2 MB
// cru, ~290 kB pela rede) saíram do HTML pelo mesmo caminho. Chegam no
// primeiro respiro das DUAS páginas, ou na hora para quem abre antes uma
// tela que precise deles. A ordem importa: o poderes-raca-origem-data só
// ACRESCENTA à lista do poderes-data, e o origens-data (que continua no
// HTML) junta as origens especiais quando o pacote chega.
// O pacote `oficina` (09/12/2026, ideia 30): as tabelas de melhorias e de
// encantos do 🎁 gerador de recompensas, com as regras de vaga do 🔮, para
// o ⚒ Melhorar da ficha. A página do mestre já os tem no HTML; a dos
// jogadores os busca só quando a aba ⚒ abre (~240 kB cru), nunca no
// respiro. Arquivo que a página já tem num <script> não entra de novo:
// rodado duas vezes, ele redeclara as `const` e estoura.
window.GA_Pacotes = (function () {
  const PACOTES = {
    regras: [
      'js/poderes-data.js', 'js/poderes-classe-data.js',
      'js/poderes-raca-origem-data.js', 'js/magias-data.js',
    ],
    bestiario: [
      'js/fichas-t20-data.js', 'js/fichas-ameacas-arton-data.js',
      'js/deuses-arton-data.js', 'js/deuses-servos-data.js',
      'js/deuses-visual-data.js',
      'js/npcs-lendas-data.js',
    ],
    oficina: [
      'js/recompensas.js', 'js/itens-especiais-data.js', 'js/itens-especiais.js',
    ],
  };
  //  (ideia 27, 10/12/2026) No ar, cada arquivo leva a impressão digital no
  //  endereço (`js/x.js?v=…`, posta pela ferramentas/publicar.cjs): o do HTML
  //  já vem carimbado, e o que este carregador busca pega a sua no
  //  js/versoes.js (GA_VERSOES). No disco não há carimbo, e o endereço sai
  //  como está.
  function comVersao(src) {
    const v = window.GA_VERSOES && window.GA_VERSOES[src];
    return v ? src + '?v=' + v : src;
  }
  //  o <script> que veio no HTML (o que este carregador pôs leva data-pacote),
  //  comparado SEM o `?v=`: com ele, o carimbado não seria achado e rodaria
  //  de novo
  function naPagina(src) {
    return [].some.call(document.querySelectorAll('script[src]:not([data-pacote])'), function (s) {
      return (s.getAttribute('src') || '').split('?')[0] === src;
    });
  }
  const promessas = {}, prontos = {}, carregados = {};
  function carregar(nome) {
    if (promessas[nome]) return promessas[nome];
    const arquivos = PACOTES[nome];
    if (!arquivos) return Promise.reject(new Error('pacote desconhecido: ' + nome));
    promessas[nome] = new Promise(function (resolve, reject) {
      const faltam = arquivos.filter(function (src) { return !carregados[src] && !naPagina(src); });
      let resta = faltam.length;
      const fim = function () {
        prontos[nome] = true;
        resolve();
        try { document.dispatchEvent(new CustomEvent('ga-pacote', { detail: { nome: nome } })); } catch (e) {}
      };
      if (!resta) return fim();
      faltam.forEach(function (src) {
        const s = document.createElement('script');
        s.src = comVersao(src);
        s.async = false;                       // inserido pelo JS, mas roda na ordem da lista
        s.setAttribute('data-pacote', nome);
        s.onload = function () { carregados[src] = true; if (--resta === 0) fim(); };
        s.onerror = function () {
          delete promessas[nome];              // um próximo pedido tenta de novo (só o que faltou)
          reject(new Error('não deu para carregar ' + src));
        };
        document.head.appendChild(s);
      });
    });
    return promessas[nome];
  }
  // As regras vêm em toda página que tem a ficha; o bestiário, só na do
  // mestre (a dos jogadores nem tem a aba). Os dois são buscados sozinhos,
  // no primeiro respiro depois do carregamento.
  function buscarNoRespiro() {
    const quais = [];
    if (document.getElementById('ficha-content')) quais.push('regras');
    if (document.getElementById('fichas-prontas')) quais.push('bestiario');
    if (!quais.length) return;
    const vai = function () {
      quais.forEach(function (n) {
        carregar(n).catch(function (e) { console.warn('[pacotes]', e && e.message); });
      });
    };
    if (window.requestIdleCallback) window.requestIdleCallback(vai, { timeout: 3000 });
    else setTimeout(vai, 800);
  }
  if (document.readyState === 'complete') buscarNoRespiro();
  else window.addEventListener('load', buscarNoRespiro, { once: true });
  return {
    carregar: carregar,
    pronto: function (nome) { return !!prontos[nome]; },
    // garante o pacote e então faz `fn` (na hora, se ele já chegou)
    depois: function (nome, fn) {
      if (prontos[nome]) return fn();
      carregar(nome).then(fn, function (e) { console.warn('[pacotes]', e && e.message); fn(); });
    },
  };
})();

// ── CONVERSA ENTRE ABAS DO MESMO NAVEGADOR ───────────────────────────
// Duas abas do site abertas no mesmo navegador têm, cada uma, sua CÓPIA
// dos dados na memória, carregada uma vez no início. Sem conversa, uma
// aba parada guarda um retrato velho e, ao fechar, grava esse retrato por
// cima do trabalho recente da outra — o clássico "last write wins", que
// já engoliu fichas de criatura aqui. Este ajudante faz as abas irmãs se
// avisarem: quando uma grava a chave, as outras RELEEM na hora — a menos
// que a aba tenha edição própria ainda não gravada (aí não se mexe nela,
// para não atropelar o que a pessoa está digitando). O evento `storage`
// do navegador só dispara nas OUTRAS abas, nunca na que gravou, então não
// há eco. O par com isto são os handlers de fechar/esconder a aba de cada
// módulo, que só gravam se a aba tem edição pendente (`_sujo`) — assim uma
// aba em dia (ou que nunca mexeu em nada) não sobrescreve nada ao ser
// fechada; `salvarAgora` em si continua gravando sempre, para quem precisa
// persistir uma mudança na hora.
//
//   GA_SyncAbas({
//     chave:      'grifosAlados.algo'  ou  () => chaveDinamica,
//     sujo:       () => boolean,   // esta aba tem edição não gravada?
//     recarregar: () => void       // relê do localStorage + redesenha
//   })
window.GA_SyncAbas = function (opts) {
  const chaveDe = (typeof opts.chave === 'function') ? opts.chave : function () { return opts.chave; };
  window.addEventListener('storage', function (e) {
    if (e.key !== chaveDe()) return;        // outra chave: não é comigo
    if (e.newValue === null) return;        // remoção/limpeza: não apago a memória
    if (typeof opts.sujo === 'function' && opts.sujo()) return;  // tenho edição minha: não atropelo
    try { opts.recarregar(); }
    catch (err) { console.warn('[sync-abas] releitura falhou (' + chaveDe() + '):', err && err.message); }
  });
};

// ── CAIXA DE ENTRADA DOS JOGADORES (compartilhada) ───────────────────
// Estamos na visão dos jogadores (jogadores.html)? Lá quase tudo é só
// leitura, mas alguns campos são editáveis de propósito.
window.GA_ehJogador = function () {
  return document.documentElement.classList.contains('ga-jogador');
};

// O ÚNICO caminho do banco em que os jogadores têm permissão de escrita é
// `mesas/<sala>/jogadores/inventario` (ver MODO-JOGADOR.md). Tudo o que
// eles escrevem passa por aqui: um objeto { [id]: { campo: html } }, com
// `id` sendo o id da base, da entrada do diário ou da parada — ids são
// únicos no app inteiro, então as abas convivem no mesmo mapa sem colidir.
// Quem consome: bases.js e viagem.js (gravar/limpar) e os dois syncs.
window.GA_Inbox = (function () {
  // A caixa é de UMA mesa, então a chave é a da gaveta daquela mesa (ver
  // js/mesa-endereco.js). É função, e não constante, porque este arquivo
  // carrega ANTES do mesa-endereco.js de propósito — é ele quem define o
  // GA_esc e o GA_guardar que todos usam, inclusive aquele. Sem o GA_Sala
  // (nenhuma mesa, ou uma página que não o carrega), cai na chave de
  // sempre e nada muda.
  function CHAVE() {
    return window.GA_Sala
      ? window.GA_Sala.chave('grifosAlados.basesJogadoresInventario')
      : 'grifosAlados.basesJogadoresInventario';
  }

  function mapa() {
    try { return JSON.parse(localStorage.getItem(CHAVE()) || '{}') || {}; }
    catch (e) { return {}; }
  }
  // Uma entrada pode ser a string antiga (a caixa "Inventário dos
  // jogadores", de quando só ela existia) ou o objeto novo.
  function de(id, m) {
    const v = (m || mapa())[id];
    if (typeof v === 'string') return { jogadores: v };
    return (v && typeof v === 'object') ? v : {};
  }
  // Grava um campo na caixa de entrada (espelho local + banco).
  function gravar(id, campo, html) {
    const m = mapa();
    const entrada = de(id, m);
    entrada[campo] = html;
    m[id] = entrada;
    window.GA_guardar(CHAVE(), JSON.stringify(m));
    try {
      if (window.GA_SyncJogador && window.GA_SyncJogador.escreverInbox) {
        window.GA_SyncJogador.escreverInbox(id, campo, html);
      }
    } catch (e) {}
  }
  // Tira um campo da caixa de entrada (só o mestre chega aqui: acabou de
  // absorver a edição para o arquivo dele, ou está limpando a caixa deles).
  function limpar(id, campo) {
    const m = mapa();
    const entrada = de(id, m);
    if (!(campo in entrada)) return false;
    delete entrada[campo];
    if (Object.keys(entrada).length) m[id] = entrada;
    else delete m[id];
    window.GA_guardar(CHAVE(), JSON.stringify(m));
    try { window.GA_SyncMestre && window.GA_SyncMestre.limparInbox &&
          window.GA_SyncMestre.limparInbox(id, campo); } catch (e) {}
    return true;
  }
  // As caixas viraram texto rico: a entrada passou a guardar HTML. O que foi
  // escrito ANTES disso é texto puro — reconhece pela ausência de tags e
  // converte na hora (as quebras de linha viram <br>).
  function html(bruto) {
    if (!bruto) return '';
    return /<[a-z][a-z0-9]*[\s/>]/i.test(bruto)
      ? window.GA_limparHtml(bruto)
      : window.GA_nl2br(bruto);
  }

  return { CHAVE: CHAVE, mapa: mapa, de: de, gravar: gravar, limpar: limpar, html: html };
})();

// ── GRIFOS (cores + caixa de leitura) — vocabulário compartilhado ────
// Nasceram na aba Combates (por isso as classes ainda se chamam mz-*) e
// hoje valem em qualquer campo rico do app. Os nomes de classe NÃO mudam:
// tudo o que já foi grifado e salvo continua valendo.
window.GA_GRIFOS = [
  { cls: 'mz-azul',     cor: '#bcdcee', nome: 'Azul — lore / falas' },
  { cls: 'mz-amarelo',  cor: '#f3e3a3', nome: 'Amarelo — ler em voz alta' },
  { cls: 'mz-vermelho', cor: '#f0c3bb', nome: 'Vermelho — segredo / perigo (só mestre)' },
  { cls: 'mz-verde',    cor: '#c4e3bd', nome: 'Verde — revelar aos jogadores' },
];
// classe da "caixa de leitura" (boxed) + seletor de tudo que "✦ Remover" desembrulha
window.GA_GRIFO_CAIXA   = 'mz-leitura';
window.GA_GRIFO_SELETOR = window.GA_GRIFOS.map(g => '.' + g.cls).join(', ') + ', .' + window.GA_GRIFO_CAIXA;

// ── TEXTO RICO (contenteditable) — sanitização compartilhada ─────────
// Mantém só formatação inline segura e preserva as descrições penduradas
// (※: span.ga-tip[data-tip]) e os grifos (span.mz-*). Vital ao renderizar
// conteúdo vindo de um backup .json (evita HTML malicioso) ou da caixa que
// os jogadores escrevem. Usado pelo Mapa, Ramos, Viagem, Bases e Combates.
window.GA_limparHtml = (function () {
  const TAGS_OK = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, BR: 1, DIV: 1, P: 1, SPAN: 1 };
  // únicas classes que sobrevivem à limpeza: as do grifo e a da descrição
  const CLASSES_OK = { 'ga-tip': 1 };
  CLASSES_OK[window.GA_GRIFO_CAIXA] = 1;
  window.GA_GRIFOS.forEach(g => { CLASSES_OK[g.cls] = 1; });
  function filtrarEstilo(s) {
    const ok = [];
    String(s || '').split(';').forEach(par => {
      const i = par.indexOf(':');
      if (i < 0) return;
      const prop = par.slice(0, i).trim().toLowerCase();
      const val = par.slice(i + 1).trim();
      if (/^(font-size|font-weight|font-style|text-decoration|color)$/.test(prop) &&
          !/url\(|expression|javascript:/i.test(val)) ok.push(prop + ':' + val);
    });
    return ok.join(';');
  }
  //  `extras.classes`: classes a mais que podem sobreviver NESTA chamada
  //  (o log de rolagens guarda o 20/1 natural em span.mz-d20-max/min).
  return function (html, extras) {
    const permitidas = (extras && Array.isArray(extras.classes) && extras.classes.length)
      ? Object.assign({}, CLASSES_OK, extras.classes.reduce((o, c) => { o[c] = 1; return o; }, {}))
      : CLASSES_OK;
    // Desmontado num documento INERTE (ver GA_docInerte): um <img onerror>
    // aqui não carrega nem roda — só vira nó para ser jogado fora.
    const inerte = window.GA_docInerte();
    if (!inerte) return window.GA_esc(html);   // sem como desmontar com segurança: vira texto
    const cont = inerte.createElement('div');
    cont.innerHTML = String(html == null ? '' : html);
    (function processar(pai) {
      let n = pai.firstChild;
      while (n) {
        const prox = n.nextSibling;
        if (n.nodeType === 1) {
          if (!TAGS_OK[n.tagName]) {                 // tag não permitida → desembrulha
            while (n.firstChild) pai.insertBefore(n.firstChild, n);
            pai.removeChild(n);
            processar(pai);
            return;
          }
          const estilo = filtrarEstilo(n.getAttribute('style') || '');
          // preserva as descrições penduradas (※): span.ga-tip[data-tip]
          // — a nuvem é desenhada pelo itens-descricoes.js (texto puro) —
          // e os grifos/caixas de leitura aplicados pela barra (span.mz-*)
          const classes = String(n.getAttribute('class') || '')
            .split(/\s+/).filter(c => permitidas[c]);
          const ehTip = classes.indexOf('ga-tip') >= 0;
          const tip = ehTip ? n.getAttribute('data-tip') : null;
          while (n.attributes.length) n.removeAttribute(n.attributes[0].name);
          if (estilo) n.setAttribute('style', estilo);
          if (classes.length) n.setAttribute('class', classes.join(' '));
          if (ehTip && tip) {
            n.setAttribute('data-tip', tip);
            n.setAttribute('tabindex', '0');
          }
          processar(n);
        } else if (n.nodeType !== 3) {
          pai.removeChild(n);                          // comentários etc.
        }
        n = prox;
      }
    })(cont);
    return cont.innerHTML;
  };
})();

// ── CAMPOS RICOS COM ※ DESCRIÇÃO (Ramos, Viagem, Bases) ─────────────
// Handlers compartilhados: cada aba os registra nos listeners da própria
// seção. Ao concluir qualquer mudança, disparam 'input' no campo — o
// handler de input da aba salva, como numa digitação normal.

// Envolve a seleção num <span class="…"> ('grifar') ou desembrulha todos
// os grifos tocados pela seleção ('desgrifar'). Só mexe dentro de `editor`.
// Retorna true se mudou alguma coisa. Mesma mecânica do Combate.
window.GA_aplicarGrifo = function (editor, acao, cor) {
  const sel = window.getSelection();
  if (!sel.rangeCount || sel.isCollapsed) return false;
  const range = sel.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return false;

  if (acao === 'grifar') {
    const span = document.createElement('span');
    span.className = cor || window.GA_GRIFOS[0].cls;
    try {
      range.surroundContents(span);
    } catch (err) {
      // a seleção atravessa mais de um elemento → extrai e reinsere
      span.appendChild(range.extractContents());
      range.insertNode(span);
    }
  } else {
    editor.querySelectorAll(window.GA_GRIFO_SELETOR).forEach(span => {
      if (sel.containsNode(span, true)) {
        while (span.firstChild) span.parentNode.insertBefore(span.firstChild, span);
        span.parentNode.removeChild(span);
      }
    });
    editor.normalize();
  }
  return true;
};

// HTML da barra de formatação de um campo rico (cores + caixa de leitura +
// ※ descrição + remover). Vai DENTRO do .ga-rich-wrap, antes do editor —
// é assim que o handler de mousedown acha o campo a que ela pertence.
window.GA_barraRica = function () {
  const esc = window.GA_esc;
  const sw = window.GA_GRIFOS.map(g =>
    `<button type="button" class="ga-barra-btn ga-barra-btn--sw" data-rich-acao="grifar"
             data-cor="${g.cls}" style="--sw:${g.cor}"
             title="Grifar: ${esc(g.nome)}"><span class="ga-barra-sw"></span></button>`).join('');
  return `
      <div class="ga-barra">
        <span class="ga-barra-rot">Grifar</span>${sw}
        <button type="button" class="ga-barra-btn ga-barra-btn--box" data-rich-acao="grifar" data-cor="${window.GA_GRIFO_CAIXA}"
                title="Marcar o trecho como caixa de leitura (boxed, estilo livro de aventura)">▣ Caixa</button>
        <button type="button" class="ga-barra-btn ga-barra-btn--base" data-rich-acao="colar-base"
                title="Busca na base do site (itens, magias, condições, pratos, poderes…) e COLA a descrição dentro desta caixa, onde estiver o cursor — não precisa selecionar nada">🔎 Esse item já existe?</button>
        <button type="button" class="ga-barra-btn ga-barra-btn--desc" data-rich-acao="descrever"
                title="Pendurar uma descrição no trecho selecionado — escreva a sua ou busque na base (itens, magias, condições…). A nuvem aparece ao passar o mouse; CLIQUE no trecho para fixá-la e copiar">※ Descrição</button>
        <button type="button" class="ga-barra-btn ga-barra-btn--limpa" data-rich-acao="desgrifar"
                title="Tirar o grifo / a caixa do trecho selecionado">✦ Remover</button>
        <span class="ga-barra-dica">selecione · grife ou Ctrl+B / Ctrl+I</span>
      </div>`;
};

// Clique no ※ flutuante (.ga-rich-btn) ou em qualquer botão da barra rica:
// mousedown + preventDefault para NÃO perder a seleção (o truque do
// aoMousedownToolbar do Combate).
window.GA_richDescMousedown = function (e) {
  const btn = e.target.closest('[data-rich-desc], [data-rich-acao]');
  if (!btn) return;
  e.preventDefault();
  const wrap = btn.closest('.ga-rich-wrap');
  const editor = wrap && wrap.querySelector('.ga-rich');
  if (!editor || !editor.isContentEditable) return;   // campo em modo vitrine
  const avisar = () => editor.dispatchEvent(new Event('input', { bubbles: true }));

  const acao = btn.dataset.richAcao;
  if (acao === 'grifar' || acao === 'desgrifar') {
    if (window.GA_aplicarGrifo(editor, acao, btn.dataset.cor)) avisar();
    return;
  }
  // 🔎 Esse item já existe? — a mesma busca do ※, mas o texto escolhido
  // entra DENTRO da caixa, e não pendurado num trecho
  if (acao === 'colar-base') {
    if (window.GA_Tip && window.GA_Tip.colarDaBase) window.GA_Tip.colarDaBase(editor, avisar);
    return;
  }
  // ※ Descrição (botão flutuante ou o da barra)
  if (!window.GA_Tip) return;
  const abriu = window.GA_Tip.editarSelecao(editor, avisar);
  if (!abriu) editor.focus();   // sem trecho selecionado: devolve o cursor
};

// Ctrl+B / Ctrl+I. Usa execCommand — depreciado, mas é o jeito universal e
// estável de formatar um contenteditable. Retorna true se formatou.
window.GA_richAtalho = function (e) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return false;
  const k = (e.key || '').toLowerCase();
  if (k !== 'b' && k !== 'i') return false;
  e.preventDefault();
  document.execCommand(k === 'b' ? 'bold' : 'italic', false, null);
  return true;
};

// Atalhos valem em TODO campo .ga-rich do app, sem cada aba registrar nada.
// (o Combate tem os seus próprios, nas caixas .mz-ataques)
document.addEventListener('keydown', function (e) {
  const alvo = e.target;
  if (!alvo || !alvo.closest) return;
  const editor = alvo.closest('.ga-rich');
  if (!editor || !editor.isContentEditable) return;
  if (window.GA_richAtalho(e)) editor.dispatchEvent(new Event('input', { bubbles: true }));
});

// Colar limpo nos campos ricos: junta as quebras "duras" de PDF e insere
// como texto puro (sem arrastar HTML de fora).
window.GA_richPaste = function (e) {
  const editor = e.target.closest('.ga-rich');
  if (!editor) return;
  e.preventDefault();
  const limpo = window.GA_limparQuebras((e.clipboardData || window.clipboardData).getData('text/plain'));
  const sel = window.getSelection();
  if (!sel.rangeCount) return;
  sel.deleteFromDocument();
  // Cada linha com um <br> de verdade (28/11/2026): como texto puro, a quebra
  // não aparecia (o campo é white-space normal) e uma ficha de item colada
  // virava um bloco só.
  const frag = document.createDocumentFragment();
  limpo.split('\n').forEach((linha, i) => {
    if (i) frag.appendChild(document.createElement('br'));
    frag.appendChild(document.createTextNode(linha));
  });
  sel.getRangeAt(0).insertNode(frag);
  sel.collapseToEnd();
  editor.dispatchEvent(new Event('input', { bubbles: true }));
};

// Abre um modal genérico com o HTML informado. Fecha ao clicar fora,
// no botão [data-ga-fechar] ou com Esc. Retorna o elemento do overlay.
//
// O `aria-modal` sozinho é promessa vazia: ele DIZ que a página atrás
// está fora do ar, mas quem cumpre a promessa é o foco. Sem isso, o
// Tab passeava pelas abas por baixo do modal e o leitor de tela lia a
// página inteira como se nada estivesse aberto. Aqui:
//   · o foco entra no modal (primeiro campo, ou a própria caixa);
//   · não sai dele enquanto estiver aberto;
//   · volta EXATAMENTE para o botão que abriu, ao fechar;
//   · a página atrás para de rolar (no celular era o pior sintoma:
//     arrastar a folha escorregava o site inteiro por baixo).
const SEL_FOCAVEL = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), ' +
                    'select:not([disabled]), textarea:not([disabled]), summary, ' +
                    '[contenteditable="true"], [tabindex]:not([tabindex="-1"])';

window.GA_abrirModal = function (htmlInterno) {
  const focoAnterior = document.activeElement;

  const overlay = document.createElement('div');
  overlay.className = 'ga-modal-overlay';
  overlay.innerHTML = `<div class="ga-modal" role="dialog" aria-modal="true" tabindex="-1">${htmlInterno}</div>`;
  document.body.appendChild(overlay);
  document.body.classList.add('ga-modal-aberto');

  const caixa = overlay.querySelector('.ga-modal');

  // Sem nome, o leitor anuncia só "diálogo". O cabeçalho do modal
  // (.ga-modal-cab) é o título em todos os que existem hoje.
  if (!caixa.getAttribute('aria-label') && !caixa.getAttribute('aria-labelledby')) {
    const cab = caixa.querySelector('.ga-modal-cab');
    if (cab) {
      if (!cab.id) cab.id = 'ga-modal-tit-' + Math.random().toString(36).slice(2, 8);
      caixa.setAttribute('aria-labelledby', cab.id);
    }
  }

  function focaveis() {
    return Array.prototype.filter.call(
      caixa.querySelectorAll(SEL_FOCAVEL),
      el => el.offsetWidth || el.offsetHeight || el.getClientRects().length);
  }

  function estaNoTopo() {
    const abertos = document.querySelectorAll('.ga-modal-overlay');
    return abertos.length > 0 && abertos[abertos.length - 1] === overlay;
  }

  function fechar() {
    if (!overlay.isConnected) return;
    const eraTopo = estaNoTopo();
    overlay.remove();
    if (!document.querySelector('.ga-modal-overlay')) document.body.classList.remove('ga-modal-aberto');
    document.removeEventListener('keydown', aoTeclar, true);
    // O botão que abriu pode ter sumido no meio do caminho (um
    // re-render da aba por baixo) — aí não há para onde voltar.
    if (eraTopo && focoAnterior && document.contains(focoAnterior)) focoAnterior.focus();
  }

  function aoTeclar(e) {
    if (!estaNoTopo()) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); fechar(); return; }
    if (e.key !== 'Tab') return;
    const lista = focaveis();
    if (!lista.length) { e.preventDefault(); caixa.focus(); return; }
    const primeiro = lista[0], ultimo = lista[lista.length - 1];
    // o foco escapou para a página de baixo (clique no fundo, por ex.)
    if (!caixa.contains(document.activeElement)) {
      e.preventDefault();
      (e.shiftKey ? ultimo : primeiro).focus();
    } else if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault(); ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault(); primeiro.focus();
    }
  }

  overlay.addEventListener('click', e => {
    if (e.target === overlay || e.target.closest('[data-ga-fechar]')) fechar();
  });
  document.addEventListener('keydown', aoTeclar, true);

  // Entra no primeiro campo de verdade; não havendo nenhum, na caixa.
  // O ✕ é pulado de propósito: ninguém abre um modal para fechá-lo.
  const alvo = focaveis().filter(el => !el.hasAttribute('data-ga-fechar'))[0];
  (alvo || caixa).focus();

  overlay._fechar = fechar;
  return overlay;
};

//  Só os links COM `data-section` trocam de aba aqui dentro — um
//  `.nav-link` sem isso (o atalho entre index.html e jogadores.html,
//  ver mesa-endereco.js) é link de verdade, e precisa navegar normal.
const links    = document.querySelectorAll('.nav-link[data-section]');
const sections = document.querySelectorAll('section');

// ── MEMÓRIA DE ROLAGEM POR ABA ───────────────────────────────────────
// Cada aba lembra onde a câmera estava quando o usuário a deixou. Assim,
// rolar recompensas e voltar para Combate não "teleporta" mais para o topo.
// Fica em window porque o estado-navegacao.js repovoa este mapa depois de
// um F5 — senão a memória valeria só para a aba restaurada.
const scrollPorSecao = window.GA_scrollPorSecao = {};

function secaoAtivaId() {
  const s = document.querySelector('section.active');
  return s ? s.id : null;
}

links.forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const target = link.dataset.section;

    // Guarda a rolagem da aba que estamos deixando, antes de trocar.
    const atual = secaoAtivaId();
    if (atual) scrollPorSecao[atual] = window.scrollY;
    if (atual === target) return;   // já estamos nela — nada a fazer

    links.forEach(l => l.classList.remove('active'));
    sections.forEach(s => s.classList.remove('active'));

    link.classList.add('active');
    document.getElementById(target).classList.add('active');

    // Restaura a câmera onde o usuário deixou esta aba (ou topo, na 1ª vez).
    // Instantâneo (sem 'smooth') para não animar uma descida longa.
    window.scrollTo({ top: scrollPorSecao[target] || 0, behavior: 'auto' });
  });
});

// ── MASTHEAD DINÂMICO ────────────────────────────────────────────────
// Ano corrente de Arton (lore) e fundação do periódico ficam num só lugar
// — mude ANO_ARTON e tudo (cabeçalho + rodapé) acompanha.
const ANO_ARTON = 1424;
const ANO_FUNDACAO = ANO_ARTON - 7;          // VOL. VII → fundado há 7 anos

function preencherMasthead() {
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const fund = document.getElementById('mh-fundacao');
  if (fund) fund.textContent = ANO_FUNDACAO;

  const pub = document.getElementById('mh-publicado');
  if (pub) {
    const data = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    pub.textContent = `⚜ Publicado em ${cap(data)} de ${ANO_ARTON} ⚜`;
  }
  const anoRodape = document.getElementById('mh-ano-rodape');
  if (anoRodape) anoRodape.textContent = ANO_ARTON;
}
preencherMasthead();
// A gazeta põe por cima o "📅 hoje em Arton" da campanha aberta, e é
// esta a linha que volta quando a campanha não tem data (noticias.js).
window.GA_preencherMasthead = preencherMasthead;

// ── ALTURA DO MENU ───────────────────────────────────────────────────
// Publica a altura real do nav em --nav-h para as sub-abas (Consultas,
// Anotações) grudarem logo abaixo dele — mesmo quando o menu quebra linha.
//
// No celular quem gruda no topo não é mais o menu (que virou gaveta de
// tela cheia, ~800px de altura) e sim a barra ☰. Medir o nav ali
// empurraria as sub-abas para fora da tela.
function ajustarAlturaNav() {
  const nav = document.getElementById('main-nav');
  if (!nav) return;
  const barra = document.querySelector('.ga-barra-movel');
  const emGaveta = getComputedStyle(nav).position === 'fixed';
  const alto = (emGaveta && barra) ? barra.offsetHeight : nav.offsetHeight;
  document.documentElement.style.setProperty('--nav-h', alto + 'px');
}
ajustarAlturaNav();
window.addEventListener('load', ajustarAlturaNav);
window.addEventListener('resize', ajustarAlturaNav);
if (window.ResizeObserver) {
  const navEl = document.getElementById('main-nav');
  if (navEl) new ResizeObserver(ajustarAlturaNav).observe(navEl);
}
