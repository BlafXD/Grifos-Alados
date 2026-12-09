// A mala da mudança (mudanca.html): exporta e importa os dados deste navegador.
// Era um <script> dentro da página; virou arquivo em 09/12/2026 para a CSP não
// precisar de 'unsafe-inline'. Roda no fim do <body>, como antes.
(function () {
  'use strict';

  var DB_NOME = 'grifosAladosFichas', STORE = 'pdfs';
  var PREFIXO = 'grifosAlados.';
  var q = function (id) { return document.getElementById(id); };

  // ── AS DIGITAIS NÃO VIAJAM (18/09/2026) ─────────────────────────
  //  Estas duas chaves não são conteúdo: são a memória de "o que ESTE
  //  navegador já combinou com o banco", chave a chave. O 📡 usa uma
  //  (`syncConhecido`) e a conferência da ficha usa a outra
  //  (`fichaSincronia`).
  //
  //  Levá-las na mala faz o navegador novo MENTIR: ele chega dizendo
  //  "eu já conversei com o banco e combinamos isto", sem nunca ter
  //  conversado. E aí a conferência conclui "aqui não mudou nada, lá
  //  mudou" — e deixa a cópia do banco descer por cima, calada.
  //
  //  Foi o laço de 18/09: a ficha boa (9 poderes, 14 itens) entrava
  //  pela mala e, no primeiro F5, a cópia pobre do banco (0 poderes,
  //  0 itens) descia por cima dela. Restaurar de novo não adiantava,
  //  porque a mala trazia a digital junto e a mentira se repetia.
  //
  //  Sem elas, o navegador novo chega dizendo a verdade — "nunca
  //  conversei com você" — e aí o site PERGUNTA em vez de sobrescrever:
  //  a ficha fica retida com "qual delas fica?", e o 📡 pausa em âmbar.
  //  É exatamente o que essas travas foram feitas para fazer.
  var DIGITAIS = {
    'grifosAlados.fichaSincronia': 'a conferência da ficha',
    'grifosAlados.syncConhecido':  'a trava do 📡',
    'grifosAlados.gavetaSinc':     'a conferência da gaveta da conta'
  };

  // ── Nomes de gente para as chaves técnicas ──────────────────────
  var NOMES = {
    'monstros':                'Bestiário e combates',
    'anotacoes':               'Anotações (ramos)',
    'anotacoesMapa':           'Mapa / linha do tempo',
    'bases':                   'Bases e refúgios',
    'viagens':                 'Viagens',
    'tempo':                   'Tempo livre',
    'lojaLog':                 'Lojas roladas (histórico)',
    'lojaConfig':              'Ajustes da Loja',
    'lojaComunidade':          'Classificação da comunidade',
    'magiasConfig':            'Ajustes dos pergaminhos',
    'recompensasLog':          'Recompensas sorteadas',
    'recompensasFiltros':      'Filtros de recompensa',
    'recompensasModo':         'Modo das recompensas',
    'criacaoItensTabela':      'Criação de itens',
    'criarAmeaca':             'Oficina de criar ameaça',
    'fichasPersonagem':        'Fichas de personagem',
    'fichaRolagens':           'Histórico de rolagens da ficha',
    'fichaGuardadas':          'Fichas guardadas (o "↩ voltar")',
    'fichaSincronia':          'Sincronia das fichas',
    'iniciativaLocal':         'Iniciativa (fora da mesa)',
    'iniciativaGrupo':         'Grupo da iniciativa',
    'noticiasCampanha':        'Campanha da gazeta',
    'acessibilidade':          'Preferências de acessibilidade',
    'syncSala':                'Sala do 📡',
    'syncConhecido':           'Digital do 📡 (a trava)',
    'basesJogadoresInventario':'Caixa de entrada dos jogadores'
  };
  // Desde 13/10/2026 as coisas de uma campanha moram numa chave com o
  // nome dela no fim: `grifosAlados.bases@nuevosol`. Sem separar esse
  // sufixo, a loja e as bases de CADA campanha sumiriam desta tabela
  // (viriam na mala do mesmo jeito, mas quem confere não as veria) —
  // e conferir antes de mudar de endereço é todo o ponto desta página.
  function partes(chave) {
    var curto = chave.indexOf(PREFIXO) === 0 ? chave.slice(PREFIXO.length) : chave;
    var at = curto.indexOf('@');
    return at > 0 ? { base: curto.slice(0, at), mesa: curto.slice(at + 1) }
                  : { base: curto, mesa: '' };
  }
  function bonito(chave) {
    var p = partes(chave);
    var nome = NOMES[p.base] || p.base;
    return p.mesa ? nome + ' — campanha «' + p.mesa + '»' : nome;
  }
  // O que é pequeno demais para merecer uma linha na tabela.
  function miudeza(chave) {
    var p = partes(chave);
    return !NOMES[p.base] || /Abert|Visivel|Subaba|Selecionada|Fechad|Sel$|Forma|Segredo|Ocultas|Recolhido/.test(p.base);
  }
  function kb(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }

  // ── A ARMADILHA DO "JÁ EXISTE" (consertada em 18/09/2026) ───────
  //  O caso real: ele abriu o site novo ANTES de trazer a mala. Só de
  //  abrir, cada aba grava a sua caixa vazia — `{"sessoes":[]}`,
  //  `{"bases":[]}`. Aí "trazer só o que falta" olhou, viu que a chave
  //  existia e PULOU justamente o bestiário, o mapa, as anotações e as
  //  bases: 379 KB de criaturas paradas do lado de fora porque 173 bytes
  //  de nada estavam na frente. A tela não mudava e não havia por quê.
  //
  //  Agora "existe" não basta: tem de ter ALGUMA COISA dentro. A conta é
  //  o total de itens em todas as listas — é a forma de todo arquivo
  //  deste site (sessões, ramos, nós, bases, viagens, fichas). E o
  //  desempate só vale quando a mala TEM conteúdo e o daqui não: assim
  //  uma chave sem lista nenhuma (as preferências, por exemplo) continua
  //  sendo "diferente", e ninguém a sobrescreve sem pedir.
  function itensDentro(texto) {
    var j;
    try { j = JSON.parse(texto); } catch (e) { return -1; }   // -1 = não é JSON: não opino
    var n = 0;
    (function anda(v) {
      if (!v || typeof v !== 'object') return;
      if (Array.isArray(v)) { n += v.length; v.forEach(anda); return; }
      Object.keys(v).forEach(function (k) { anda(v[k]); });
    })(j);
    return n;
  }
  function vazioPertoDeCheio(aqui, naMala) {
    var a = itensDentro(aqui), m = itensDentro(naMala);
    return a === 0 && m > 0;
  }

  // ── A gaveta deste navegador ────────────────────────────────────
  function lerLocalStorage() {
    var tudo = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k.indexOf(PREFIXO) === 0 && !DIGITAIS[k]) tudo[k] = localStorage.getItem(k);
      }
    } catch (e) { /* navegador com armazenamento bloqueado */ }
    return tudo;
  }

  // ── As fichas em PDF (IndexedDB) ────────────────────────────────
  function abrirBanco() {
    return new Promise(function (res) {
      if (!window.indexedDB) return res(null);
      var r;
      try { r = indexedDB.open(DB_NOME, 1); } catch (e) { return res(null); }
      r.onupgradeneeded = function () {
        try {
          if (!r.result.objectStoreNames.contains(STORE))
            r.result.createObjectStore(STORE, { keyPath: 'id' });
        } catch (e) {}
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { res(null); };
      r.onblocked = function () { res(null); };
      setTimeout(function () { res(null); }, 3000);
    });
  }
  function lerPdfs() {
    return abrirBanco().then(function (db) {
      if (!db) return [];
      return new Promise(function (res) {
        try {
          var p = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
          p.onsuccess = function () { res(p.result || []); };
          p.onerror = function () { res([]); };
        } catch (e) { res([]); }
      });
    });
  }
  function gravarPdfs(lista) {
    return abrirBanco().then(function (db) {
      if (!db || !lista.length) return 0;
      return new Promise(function (res) {
        var t = db.transaction(STORE, 'readwrite'), o = t.objectStore(STORE), n = 0;
        lista.forEach(function (f) { try { o.put(f); n++; } catch (e) {} });
        t.oncomplete = function () { res(n); };
        t.onerror = function () { res(n); };
      });
    });
  }
  // ArrayBuffer ↔ base64, em pedaços: um PDF inteiro de uma vez
  // estoura a pilha do apply().
  function paraBase64(buffer) {
    var b = new Uint8Array(buffer), s = '', passo = 8192;
    for (var i = 0; i < b.length; i += passo)
      s += String.fromCharCode.apply(null, b.subarray(i, i + passo));
    return btoa(s);
  }
  function deBase64(txt) {
    var s = atob(txt), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b.buffer;
  }

  // ── 1 · O inventário desta gaveta ───────────────────────────────
  function mostrarInventario() {
    q('origem').textContent = location.origin + location.pathname.replace(/[^/]*$/, '');
    var ls = lerLocalStorage();
    lerPdfs().then(function (pdfs) {
      var chaves = Object.keys(ls);
      if (!chaves.length && !pdfs.length) {
        q('inventario').innerHTML = '<p class="aviso"><strong>Esta gaveta está vazia.</strong> ' +
          'Ou este navegador nunca abriu o site neste endereço, ou você já está no endereço novo — ' +
          'nesse caso, vá direto ao passo 3.</p>';
        return;
      }
      var linhas = chaves.filter(function (k) { return !miudeza(k); })
        .sort(function (a, b) { return (ls[b] || '').length - (ls[a] || '').length; })
        .map(function (k) {
          return '<tr><td>' + bonito(k) + '</td><td class="n">' + kb((ls[k] || '').length) + '</td></tr>';
        });
      pdfs.forEach(function (f) {
        linhas.push('<tr><td>📄 ' + (f.nome || 'ficha em PDF') + '</td><td class="n">' +
                    kb(f.dados ? f.dados.byteLength : 0) + '</td></tr>');
      });
      var total = chaves.reduce(function (s, k) { return s + (ls[k] || '').length; }, 0);
      q('inventario').innerHTML =
        '<table><thead><tr><th>O quê</th><th class="n">Tamanho</th></tr></thead><tbody>' +
        linhas.join('') + '</tbody></table>' +
        '<p class="nota">' + chaves.length + ' itens guardados (' + kb(total) + ')' +
        (pdfs.length ? ' e ' + pdfs.length + ' ficha(s) em PDF' : '') +
        '. Os ajustes miúdos (aba aberta, painel recolhido) vão na mala junto, sem aparecer aqui.</p>';
    });
  }

  // ── 2 · Fazer a mala ────────────────────────────────────────────
  q('btBaixar').addEventListener('click', function () {
    var bt = this, recado = q('recadoBaixar');
    bt.disabled = true; recado.textContent = 'Juntando…';
    var ls = lerLocalStorage();
    lerPdfs().then(function (pdfs) {
      var pacote = {
        formato: 'grifos-alados/mala',
        versao: 1,
        origem: location.origin + location.pathname,
        quando: new Date().toISOString(),
        localStorage: ls,
        pdfs: pdfs.map(function (f) {
          return { id: f.id, nome: f.nome, tamanho: f.tamanho,
                   dados64: f.dados ? paraBase64(f.dados) : '' };
        })
      };
      var texto = JSON.stringify(pacote);
      var data = new Date().toISOString().slice(0, 10);
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
      a.download = 'grifos-alados-mala-' + data + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
      recado.innerHTML = '<span class="ok">✓ Mala feita</span> — ' + kb(texto.length) +
        ', com ' + Object.keys(ls).length + ' itens' +
        (pdfs.length ? ' e ' + pdfs.length + ' PDF(s)' : '') +
        '. Guarde o arquivo em um lugar seguro antes de fechar esta página.';
      bt.disabled = false;
    })['catch'](function (e) {
      recado.innerHTML = '<span class="erro">Não deu para fazer a mala:</span> ' + e.message;
      bt.disabled = false;
    });
  });

  // ── 3 · Abrir a mala ────────────────────────────────────────────
  var pacoteLido = null;

  q('arquivo').addEventListener('change', function () {
    var f = this.files && this.files[0];
    q('previa').innerHTML = ''; q('recadoTrazer').innerHTML = ''; pacoteLido = null;
    if (!f) return;
    var leitor = new FileReader();
    leitor.onload = function () {
      try { pacoteLido = JSON.parse(leitor.result); }
      catch (e) {
        q('recadoTrazer').innerHTML = '<span class="erro">Este arquivo não é uma mala do Grifos Alados.</span>';
        return;
      }
      if (!pacoteLido || !pacoteLido.localStorage) {
        q('recadoTrazer').innerHTML = '<span class="erro">Falta o conteúdo: este arquivo não é uma mala ' +
          '(os backups .json de UMA aba do site se importam pela própria aba, não aqui).</span>';
        pacoteLido = null; return;
      }
      previsao();
    };
    leitor.readAsText(f);
  });

  // chave → 'novo' | 'vazio' | 'conflito' | 'igual'; decidido uma vez só,
  // na prévia, e é o MESMO mapa que o trazer() usa. Assim o que a tela
  // promete e o que o botão faz não podem divergir.
  var plano = {};

  function previsao() {
    var daMala = pacoteLido.localStorage, aqui = lerLocalStorage();
    var novos = [], vazios = [], porCima = [], iguais = 0;
    plano = {};
    Object.keys(daMala).forEach(function (k) {
      if (!(k in aqui))                            { plano[k] = 'novo';     if (!miudeza(k)) novos.push(k); }
      else if (aqui[k] === daMala[k])              { plano[k] = 'igual';    iguais++; }
      else if (vazioPertoDeCheio(aqui[k], daMala[k])) { plano[k] = 'vazio'; if (!miudeza(k)) vazios.push(k); }
      else                                         { plano[k] = 'conflito'; if (!miudeza(k)) porCima.push(k); }
    });
    var pdfs = (pacoteLido.pdfs || []).length;
    var quando = pacoteLido.quando ? new Date(pacoteLido.quando).toLocaleString('pt-BR') : '?';
    var deFora = String(pacoteLido.origem || '');
    var html = '<div class="caixa"><p><strong>Mala de ' + deFora + '</strong><br>' +
      '<span class="nota">feita em ' + quando + '</span></p>';

    // Uma mala feita do arquivo no disco é a cópia velha, e foi assim que
    // a primeira mudança quase perdeu o bestiário. Avisar aqui é barato.
    if (deFora.indexOf('file:///') === 0) {
      html += '<p class="aviso"><strong>⚠ Esta mala foi feita do arquivo no disco</strong> ' +
        '(<code>file:///…</code>), não do site publicado. Essa costuma ser uma cópia ' +
        '<strong>mais velha</strong>. Se você tem outra, feita com o site aberto em ' +
        '<code>https://…</code>, prefira aquela.</p>';
    }

    html += '<p>' + novos.length + ' item(ns) que <strong>não existem</strong> aqui' +
            (pdfs ? ', ' + pdfs + ' ficha(s) em PDF' : '') + '.</p>';
    if (vazios.length) {
      html += '<p><strong>' + vazios.length + ' item(ns) existem aqui mas estão VAZIOS</strong> — ' +
        'é a caixa que o site cria sozinho só de você abrir a aba:<br>' +
        vazios.map(bonito).join(' · ') + '<br>' +
        '<span class="nota">Estes entram junto com "o que falta": um vazio não é conteúdo.</span></p>';
    }
    if (iguais) html += '<p class="nota">' + iguais + ' já estão idênticos.</p>';
    if (porCima.length) {
      html += '<p class="aviso"><strong>' + porCima.length + ' item(ns) têm conteúdo aqui E na mala, e são diferentes:</strong><br>' +
        porCima.map(bonito).join(' · ') + '<br>' +
        '<span class="nota">Só estes ficam de fora. ' +
        '"Trazer tudo por cima" troca o daqui pelo da mala — inclusive estes.</span></p>';
    }
    html += '<button id="btFalta">📦 Trazer o que falta' + (vazios.length ? ' e o que está vazio' : '') + '</button>' +
            '<button id="btTudo" class="leve">⚠ Trazer tudo por cima</button></div>';
    q('previa').innerHTML = html;
    q('btFalta').addEventListener('click', function () { trazer(false); });
    q('btTudo').addEventListener('click', function () { trazer(true); });
  }

  function trazer(porCima) {
    if (!pacoteLido) return;
    var daMala = pacoteLido.localStorage, n = 0, pulados = 0, falhou = 0, digitais = 0;
    Object.keys(daMala).forEach(function (k) {
      // Uma mala antiga pode trazer as digitais; elas ficam de fora, e
      // as que houver AQUI são apagadas — este navegador não combinou
      // nada com o banco ainda, e tem de chegar dizendo isso.
      if (DIGITAIS[k]) { try { localStorage.removeItem(k); } catch (e) {} digitais++; return; }
      // Sem "tudo por cima", só entra o que não existe, o que está vazio
      // e o que já é idêntico (esse não muda nada, mas não custa).
      if (!porCima && plano[k] === 'conflito') { pulados++; return; }
      try { localStorage.setItem(k, daMala[k]); n++; }
      catch (e) { falhou++; }
    });
    // e mesmo que a mala não as trouxesse, o destino não pode ficar com
    // uma digital velha de uma conversa que não foi deste navegador
    Object.keys(DIGITAIS).forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    var pdfs = (pacoteLido.pdfs || []).map(function (f) {
      return { id: f.id, nome: f.nome, tamanho: f.tamanho,
               dados: f.dados64 ? deBase64(f.dados64) : new ArrayBuffer(0) };
    });
    gravarPdfs(pdfs).then(function (quantos) {
      var msg = '<span class="ok">✓ ' + n + ' item(ns) trazido(s)</span>';
      if (quantos) msg += ' e ' + quantos + ' ficha(s) em PDF';
      if (pulados) msg += ' · ' + pulados + ' pulado(s) por já terem conteúdo diferente aqui';
      if (falhou) msg += ' · <span class="erro">' + falhou + ' não couberam</span> ' +
        '(a gaveta do navegador tem limite; apague o que não usa e tente de novo)';
      msg += '.<br><strong>Agora abra o site</strong> — está tudo no lugar.';
      msg += '<br><span class="nota">Se você já tinha entrado com o Google, o site pode ' +
        'perguntar <em>“esta ficha mudou aqui e na mesa — qual fica?”</em>. É esperado: ' +
        'este navegador é novo para o banco. Escolha <strong>a daqui</strong> se a mala ' +
        'for a sua cópia boa — a outra fica guardada, com um “↩ voltar”.</span>';
      q('recadoTrazer').innerHTML = msg;
      mostrarInventario();
    });
  }

  mostrarInventario();
})();
