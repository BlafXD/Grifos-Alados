// ════════════════════════════════════════════════════════════════════
//  FICHA.JS — a ficha de personagem, feita dentro do site
//  Localização: /grifos-alados/js/ficha.js
//
//  Carregada nas DUAS páginas: sub-aba "✍ Ficha" da 📖 Fichas no
//  index.html, e a aba 📖 Ficha inteira no jogadores.html. Cada um monta
//  as fichas no navegador dele — nada de login por enquanto (decidido em
//  08/09/2026: "local agora, mesa depois"). A forma do dado já está
//  pronta para subir para a mesa sem ser refeita.
//
//  O QUE ELA CALCULA, e o que não:
//   • calcula — PV e PM máximos, Defesa, carga, CD, e o valor de cada
//     uma das 29 perícias (Tormenta 20 JdA; fórmulas em ficha-data.js);
//   • não calcula — raça, origem, poder, magia, item. Nada disso vira
//     tabela: são caixas de texto ricas, iguais às do bestiário. Foi o
//     combinado com ele: "o que importa é a matemática das perícias,
//     vida, pm e etc... O restante é só blocos enormes para escrever".
//
//  O site NÃO POLICIA: não confere quantas perícias você treinou nem
//  pré-requisito de poder. Conta e mostra; a escolha é do jogador.
//
//  ⚠ NADA AQUI CONHECE CRIATURA. A ficha do jogador não fala com o
//  bestiário, com a aba ⚗ Criar Ameaça nem com o statblock — pedido
//  dele, em 08/09/2026. Ver docs/ficha-do-jogador.md.
// ════════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  const esc = window.GA_esc;
  //  TEXTO RICO VINDO DE FORA (revisão de 25/11/2026). As notas da ficha
  //  são HTML (grifos, negrito), e a ficha também chega do BANCO — a do
  //  jogador sobe para a mesa e o mestre a abre; a gaveta da conta e os
  //  backups trazem outras. O normalizar só garante que é texto; quem
  //  garante que é HTML INOFENSIVO é isto, na hora de desenhar.
  const rico = html => window.GA_limparHtml ? window.GA_limparHtml(html || '') : esc(html || '');
  const D = window.GA_FichaData;
  const STORAGE_KEY = 'grifosAlados.fichasPersonagem';
  //  🗡 (ideia 24) os tipos que um dano extra pode ter: os 11 do livro (p. 229),
  //  a perda de PV (não é dano: RD não reduz) e o veneno (perda de PV que a
  //  imunidade a veneno anula). 'arma' = o tipo da própria arma.
  const TIPOS_EXTRA = [['arma', '= o tipo da arma'], ['acido', 'ácido'], ['corte', 'corte'], ['eletricidade', 'eletricidade'],
    ['essencia', 'essência'], ['fogo', 'fogo'], ['frio', 'frio'], ['impacto', 'impacto'], ['luz', 'luz'], ['perfuracao', 'perfuração'],
    ['psiquico', 'psíquico'], ['trevas', 'trevas'], ['perda', 'perda de PV (sem RD)'], ['veneno', 'veneno (perda de PV)']];

  let dados = { fichas: [], aberta: null };
  let ultimoDano = '';          // "−7 PV: 5 dos temporários e 2 do PV"
  //  SUBIR DE NÍVEL DEVOLVE OS PONTOS: ao FOCAR o campo de nível de uma
  //  classe, fotografamos o PV/PM máximos de agora; quando o nível é
  //  comitado, o atual sobe pelo mesmo tanto que o máximo subiu.
  let maxAoFocarNivel = null;   // { id, pv, pm } tirado no foco do campo de nível
  let focarEfeitoNovo = false;  // o ＋ de uma perícia criou um efeito: focar a fonte no próximo render
  let secao = null;             // a <section> que hospeda a aba

  //  ── AVISO DE OUTRA ABA (25/10/2026) ───────────────────────────────
  //  Um canal só entre abas DESTE navegador — nada de banco, nada de
  //  regra nova do Firebase. Cada aba avisa qual ficha está com ela
  //  aberta; se outra aba aparece com a MESMA, mostra um aviso. Não
  //  bloqueia nada (duas abas do MESMO dono podem ser de propósito —
  //  celular e computador, por exemplo) e não enxerga outro aparelho:
  //  é só o caso que já aconteceu aqui, uma ficha "ressuscitando"
  //  porque uma aba esquecida continuava publicando sozinha.
  let canalAbas = null;
  try { if ('BroadcastChannel' in window) canalAbas = new BroadcastChannel('grifosAlados.fichaAbas'); }
  catch (e) { canalAbas = null; }
  const sessaoAba = Math.random().toString(36).slice(2) + '.' + Date.now().toString(36);
  let outrasAbas = {};            // fichaId → quando (a última vez que outra aba avisou)
  const ABA_TTL = 25000;          // 25s sem bater: considera que a outra fechou ou travou
  function avisarAba(tipo, id) {
    if (!canalAbas || !id) return;
    try { canalAbas.postMessage({ tipo: tipo, id: id, sessao: sessaoAba }); } catch (e) {}
  }
  if (canalAbas) {
    canalAbas.onmessage = function (e) {
      const m = e.data || {};
      if (!m.id || m.sessao === sessaoAba) return;
      if (m.tipo === 'fechei') delete outrasAbas[m.id];
      else outrasAbas[m.id] = Date.now();
      if (m.id === dados.aberta) render();
    };
    setInterval(function () {
      if (dados.aberta) avisarAba('aqui', dados.aberta);
      let mudou = false;
      Object.keys(outrasAbas).forEach(id => {
        if (Date.now() - outrasAbas[id] > ABA_TTL) { delete outrasAbas[id]; mudou = true; }
      });
      if (mudou) render();
    }, 10000);
  }

  // ── AS FICHAS QUE VÊM DA MESA ────────────────────────────────────
  //  `remotas` é uid → { fichaId: ficha }. Para o jogador vem só a
  //  própria pasta (as fichas dele, de qualquer aparelho); para o
  //  mestre vem a mesa inteira. Quem enche isto é o ficha-mesa.js —
  //  aqui só se desenha e se escreve de volta. As MINHAS continuam
  //  morando em dados.fichas: o localStorage é a verdade do que é meu,
  //  e a mesa é o espelho.
  let remotas = {};
  let meuUid = '';
  //  ── A GAVETA DA CONTA ──────────────────────────────────────────
  //  `usuarios/<uid>/fichas`: as MINHAS fichas, presas à conta e não ao
  //  aparelho. É o que faz a ficha aparecer no celular novo, e o que a
  //  mantém viva depois que a campanha acabar. Não entra sozinha na
  //  tela: uma ficha que só existe na gaveta espera o botão "trazer" —
  //  senão o que eu apaguei aqui ressuscitaria no próximo login.
  let gaveta = {};
  // O que mudou desde o último envio, por ficha: 'pv', 'pericias',
  // 'inventario'… Publicar só os grupos sujos é o que deixa o mestre
  // baixar o PV enquanto o jogador escreve no inventário sem um apagar
  // o outro (ver o cabeçalho do ficha-mesa.js).
  const sujos = {};
  function sujar(id, grupo) {
    (sujos[id] || (sujos[id] = new Set())).add(grupo);
    // a hora da última mudança FEITA NESTE navegador: a conferência a
    // mostra quando precisa perguntar qual versão fica
    const minha = dados.fichas.find(x => x.id === id);
    if (minha) minha.editadoEm = Date.now();
  }

  // ── A CONFERÊNCIA (15/09/2026) ───────────────────────────────────
  //  O caso: a mesma conta aberta em dois navegadores — o site publicado
  //  e o index.html do computador, cada um com o seu localStorage. Ao
  //  entrar, o que tinha a cópia VELHA mandava a ficha inteira por cima
  //  da nova, e o outro navegador, recebendo, trocava a dele pela velha.
  //  Agora cada navegador guarda a impressão digital da versão que
  //  combinou com o banco por último (`sinc`) e, ao entrar, só depois de
  //  o banco responder, compara as três: a daqui, as de lá e a combinada.
  //    • só a daqui mudou   → sobe;
  //    • só a de lá mudou   → desce (é o mestre que baixou o PV);
  //    • as duas mudaram, ou este navegador nunca combinou nada e elas
  //      diferem → a ficha fica RETIDA: nada sobe nem desce até o jogador
  //      escolher, e a que perder fica guardada, com um "↩ voltar".
  //  Ver conferir(), mais abaixo, e o ficha-mesa.js, que a chama.
  const SINC_KEY = 'grifosAlados.fichaSincronia';
  const GUARDADAS_KEY = 'grifosAlados.fichaGuardadas';
  let sinc = lerGuardado(SINC_KEY);           // id → digital da versão combinada com o banco
  let guardadas = lerGuardado(GUARDADAS_KEY); // id → { quando, motivo, ficha } — a que perdeu
  let aguardando = false;   // entrou e o banco ainda não respondeu: nada das minhas entra nem sai
  let retidas = {};         // id → { remota, de, em } — mudou aqui E lá; espera o jogador escolher
  function lerGuardado(chave) {
    try { return JSON.parse(localStorage.getItem(chave) || '{}') || {}; } catch (e) { return {}; }
  }

  // ── PERSISTÊNCIA ─────────────────────────────────────────────────
  let _timer = null;
  let _sujo = false;   // esta aba tem edição ainda não gravada? (ver GA_SyncAbas)
  function salvar() { _sujo = true; clearTimeout(_timer); _timer = setTimeout(() => { _timer = null; gravarTudo(); }, 250); }
  // gravação imediata — usada ao trocar de ficha e por quem precisa
  // persistir na hora. Grava sempre; o guard de "não atropelar o que
  // outra aba salvou" fica no fechar/esconder a aba. Ver GA_SyncAbas.
  function salvarAgora() { clearTimeout(_timer); _timer = null; gravarTudo(); }
  // `avisar` é o que faz o PV da lista de iniciativa acompanhar o da
  // ficha. Fica no salvamento, e não em cada tecla, porque o salvamento
  // já é a rede que segura a digitação (250 ms).
  function gravarTudo() { gravar(); subir(); avisar(); }
  function gravar() {
    try { window.GA_guardar(STORAGE_KEY, JSON.stringify(dados)); _sujo = false; }
    catch (e) { console.warn('[ficha] não deu para salvar:', e && e.message); }
  }
  // Manda para a mesa a ficha que está aberta. Se for de outra pessoa
  // (o mestre mexendo na ficha de um jogador), vai para a pasta DELA.
  function subir() {
    if (!window.GA_FichaMesa) return;
    const f = fichaAberta();
    // Antes da conferência, e na ficha retida, nada meu sobe: o que mudou
    // continua em `sujos` e vai depois (ver A CONFERÊNCIA).
    if (f && (donoDe(f.id) || !(aguardando || retidas[f.id]))) {
      const g = sujos[f.id];
      delete sujos[f.id];
      window.GA_FichaMesa.publicar(f, donoDe(f.id), g);
    }
    //  E as que mudaram SEM estar abertas na tela (01/12/2026): o dano que o
    //  mestre disparou enquanto o jogador olhava a Loja ficava só neste
    //  navegador, e a próxima coisa que chegasse do banco o apagava.
    Object.keys(sujos).forEach(id => {
      if (f && id === f.id) return;
      const minha = dados.fichas.find(x => x.id === id), dono = minha ? null : donoDe(id);
      const x = minha || (dono && (remotas[dono] || {})[id]);
      if (!x || (!dono && (aguardando || retidas[id]))) return;
      const g = sujos[id];
      delete sujos[id];
      window.GA_FichaMesa.publicar(x, dono, g);
    });
  }
  //  ── A MUDANÇA A MEIO CAMINHO (01/12/2026) ────────────────────────
  //  Entre o clique e o envio passa até um segundo (250 ms do salvar mais
  //  700 ms que o ficha-mesa.js junta). Se nesse meio-tempo chegava QUALQUER
  //  coisa do banco — o mestre mexeu no PV, ou era só o eco do envio
  //  anterior —, a cópia de lá entrava inteira por cima e o clique sumia
  //  calado. Os grupos que ainda não saíram ficam com o valor DAQUI: é ele
  //  que o envio vai gravar de qualquer jeito. O resto vem de lá.
  function misturar(vinda, local, dono) {
    const p = window.GA_FichaMesa && window.GA_FichaMesa.porEnviar ? window.GA_FichaMesa.porEnviar(local.id, dono) : null;
    if (p === 'tudo') return local;
    const grupos = new Set(sujos[local.id] || []);
    (p || []).forEach(g => grupos.add(g));
    if (!grupos.size) return vinda;
    const junta = Object.assign({}, vinda);
    grupos.forEach(g => { junta[g] = local[g]; });
    return junta;
  }
  function carregar() {
    try {
      const txt = localStorage.getItem(STORAGE_KEY);
      if (txt) dados = JSON.parse(txt);
    } catch (e) { console.warn('[ficha] não deu para carregar:', e && e.message); }
    if (!dados || typeof dados !== 'object') dados = {};
    if (!Array.isArray(dados.fichas)) dados.fichas = [];
    dados.fichas = dados.fichas.map(normalizar);
    //  Começa SEM nenhuma ficha aberta (10/11/2026, pedido dele): abrir a
    //  aba Ficha não joga mais uma ficha na tela de imediato — fica só o
    //  seletor (a barra em cima e o 🗂 lobby embaixo) até você escolher.
    //  Antes caía na `dados.fichas[0]`. `dados.aberta` só passa a valer
    //  quando VOCÊ clica numa ficha (abrirFicha); nada o restaura no load.
    dados.aberta = null;
  }

  // Toda ficha salva ganha os campos do modelo de agora — fichas velhas
  // não podem quebrar a tela por falta de um bloco novo.
  // ── EFEITOS EM JOGO: os alcances e as durações ───────────────────────
  //  A lista fechada do «⚡ O que está me afetando agora». `tudo` é o que se
  //  ROLA (perícias + ataque e dano), não a Defesa — que é um alcance à parte.
  const EFEITO_ALCANCES = [
    { v: 'tudo',       r: 'Tudo (perícias, ataque e dano)' },
    { v: 'pericias',   r: 'Perícias' },
    { v: 'ataquedano', r: 'Ataque e dano' },
    { v: 'defesa',     r: 'Defesa' },
    { v: 'pericia',    r: 'Uma perícia' },
    //  🦶 metros a mais (ou a menos) de deslocamento — Velocidade, Asas, o +9 m
    //  da cena que a mesa dava de cabeça (02/12/2026). Soma no "agora".
    { v: 'deslocamento', r: 'Deslocamento (m)' },
  ];
  const EFEITO_DURACOES = [
    { v: 'cena',       r: 'Cena' },
    { v: 'dia',        r: '1 dia' },
    { v: 'rodadas',    r: 'Rodadas' },
    { v: 'permanente', r: 'Permanente' },
    { v: 'outro',      r: 'Outro' },
  ];

  function normalizar(f) {
    f = f || {};
    f.id = f.id || novoId();
    ['nome', 'jogador', 'raca', 'origem', 'divindade'].forEach(k => {
      if (typeof f[k] !== 'string') f[k] = '';
    });
    // ⛓ Fundamentalista (Deuses de Arton, p. 11). A ficha que o gerador fez
    //  antes deste campo já dizia isso nas anotações: vale como marcada.
    if (typeof f.fundamentalista !== 'boolean') {
      f.fundamentalista = /Fundamentalista de .{1,40}tradição:/.test(String(f.anotacoes || '') + String((f.blocos && f.blocos.anotacoes) || ''));
    }
    if (['sacerdote', 'druida', 'paladino'].indexOf(f.dogma) < 0) f.dogma = '';   // '' = o da classe
    if (typeof f.tamanho !== 'string') f.tamanho = 'Médio';
    // ── DESLOCAMENTO: a base e o que mexe nela (17/09/2026) ────────
    //  `deslocamento` é a BASE, a que a raça dá (9m para quase todo
    //  mundo, p. 95). O que soma ou tira dela vira LINHA: "−3 m armadura
    //  pesada", "+3 m Ímpeto", "+6 m Fúria da Savana". Pedido dele:
    //  "eu me desloco 12 metros mas eu tenho −3m por causa da armadura"
    //  — antes só cabia o número final, e a conta ficava na cabeça.
    //  A linha guarda o valor em METROS; o quadrado é conta, como manda
    //  a política do site (q = m ÷ 1,5).
    if (typeof f.deslocamento !== 'number') f.deslocamento = 9;
    if (!Array.isArray(f.deslocMods)) f.deslocMods = [];
    f.deslocMods = f.deslocMods.map(x => ({
      id: (x && x.id) || novoId(),
      valor: (x && typeof x.valor === 'number') ? x.valor : 0,   // pode ser negativo
      de: String((x && x.de) || ''),                             // "armadura pesada", "Ímpeto"…
    }));
    if (!Array.isArray(f.classes)) f.classes = [{ classe: '', nivel: 1 }];
    f.classes = f.classes.map(c => ({
      classe: String((c && c.classe) || ''),
      nivel: Math.max(0, parseInt((c && c.nivel), 10) || 0),
      //  O CAMINHO DO ARCANISTA (p. 37) e, no feiticeiro, a LINHAGEM
      //  SOBRENATURAL (p. 39) — 01/11/2026, pedido dele. Moram na LINHA
      //  da classe, e não na ficha, porque com duas classes conjuradoras
      //  cada uma tem o SEU atributo-chave e a ficha guarda um só no
      //  campo "Atributo das duas CDs".
      //  Vazio = ainda não escolhido, e aí nenhum número muda: ver
      //  atrChaveDaClasse(), que é quem cai no atributo das CDs nesse
      //  caso — é assim que ficha velha de arcanista continua igual.
      //  A linhagem fica como TEXTO porque pode ser uma que os livros
      //  desta casa não imprimem (a "linhagem celestial" da Apoteose
      //  Celestial é citada em Heróis de Arton, p. 54, e nunca descrita).
      caminho: D.caminho((c && c.caminho) || '') ? String(c.caminho) : '',
      linhagem: String((c && c.linhagem) || ''),
      //  O ATRIBUTO-CHAVE DO PM, TROCADO À MÃO (11/11/2026, pedido dele).
      //  Vazio = o automático (o da classe/Caminho). Preenchido = um
      //  atributo que entra NO LUGAR dele na SOMA do PM — é o caso do
      //  eiradaan (Magia Instintiva: "usar Sabedoria no lugar de seu
      //  atributo-chave de magias arcanas", Heróis de Arton, p. 12) e da
      //  Tradição Perdida (Heróis, p. 91). NÃO muda a base do PM (nível ×
      //  PM por nível), que é fixa — só qual atributo é SOMADO. `pmAtrDe`
      //  é o nome da fonte, só para o log dizer de onde veio.
      //  Só vale para classe que já soma atributo no PM; ver atrChaveDaClasse.
      pmAtr: (c && D.ATRIBUTOS.some(a => a.chave === c.pmAtr)) ? String(c.pmAtr) : '',
      pmAtrDe: String((c && c.pmAtrDe) || ''),
    }));
    if (!f.classes.length) f.classes = [{ classe: '', nivel: 1 }];

    f.atributos = f.atributos || {};
    D.ATRIBUTOS.forEach(a => {
      if (typeof f.atributos[a.chave] !== 'number') f.atributos[a.chave] = 0;
    });
    // ── ATRIBUTOS TEMPORÁRIOS (30/09/2026, pedido dele) ────────────
    //  Um bônus (ou penalidade) de combate no atributo — de uma magia,
    //  poção, poder ou condição. Ele soma em TUDO que o atributo faz:
    //  perícias, Defesa, testes, CD, ataque. Mas NÃO no PV nem no PM
    //  máximos: "muita magia dá Constituição mas diz que você NÃO ganha
    //  PV/PM temporários" — e a regra vale para qualquer atributo. Por
    //  isso o valor mora separado do atributo-base: `atr()` soma os dois
    //  (o efetivo, que quase tudo usa), e `atrBase()` fica com o cru, que
    //  só o pvMax/pmMax e a conta do PV enxergam.
    f.atributosTemp = f.atributosTemp || {};
    D.ATRIBUTOS.forEach(a => {
      if (typeof f.atributosTemp[a.chave] !== 'number') f.atributosTemp[a.chave] = 0;
    });
    // ── EFEITOS EM JOGO (04/11/2026, pedido dele) ──────────────────────
    //  "O que está me afetando agora": UM painel para o que a cena joga em
    //  cima do personagem — a Oração da criatura (−3 em perícias e dano), a
    //  estátua que dá −2 em alcance curto, o Heroísmo (+6 em Luta). Cada
    //  efeito diz a FONTE, por QUANTO, em QUÊ (o alcance) e por quanto TEMPO,
    //  com um liga/desliga. Por padrão é só LEMBRETE (mostra, não aplica —
    //  ver [[nada-sintetico-na-ficha]]); marcando "somar", a ficha faz a
    //  conta e o número passa a dizer de onde veio. Assim o jogador escreve
    //  UMA vez, em vez de entrar em 29 perícias para pôr "−3".
    if (!Array.isArray(f.efeitosEmJogo)) f.efeitosEmJogo = [];
    f.efeitosEmJogo = f.efeitosEmJogo.map(x => ({
      id: (x && x.id) || novoId(),
      fonte: String((x && x.fonte) || ''),
      valor: (x && typeof x.valor === 'number') ? x.valor : 0,          // pode ser negativo
      alcance: EFEITO_ALCANCES.some(a => a.v === (x && x.alcance)) ? x.alcance : 'tudo',
      pericia: String((x && x.pericia) || ''),                          // quando alcance === 'pericia'
      duracao: EFEITO_DURACOES.some(d => d.v === (x && x.duracao)) ? x.duracao : 'cena',
      somar: (x && x.somar) === true,                                   // padrão: só lembrete
      ativo: (x && x.ativo) !== false,                                  // padrão: ligado
      // quando este efeito foi PUXADO de um efeito em área do mestre
      // (🔆), guarda o id dele — para não duplicar o "⚡ Somar no painel".
      deArea: String((x && x.deArea) || ''),
    }));
    // PV e PM: `atual` null quer dizer "cheio" (a ficha nova não precisa
    // saber o máximo antes de ter classe). `temp` é a regra da p. 105 —
    // ver gastarPontos(), que é onde ela de fato acontece.
    f.pv = f.pv || {}; f.pm = f.pm || {};
    if (typeof f.pv.atual  !== 'number') f.pv.atual  = null;   // null = cheio
    if (typeof f.pv.temp   !== 'number') f.pv.temp   = 0;
    if (typeof f.pv.outros !== 'number') f.pv.outros = 0;
    if (typeof f.pm.atual  !== 'number') f.pm.atual  = null;
    if (typeof f.pm.temp   !== 'number') f.pm.temp   = 0;
    if (typeof f.pm.outros !== 'number') f.pm.outros = 0;
    // ── PV MANCHADOS (22/09/2026) ──────────────────────────────────
    //  Há dano que não volta com cura nenhuma até uma condição ser
    //  cumprida. O livro escreve isso com todas as letras na
    //  complicação de idade Gota (Heróis de Arton, p. 290): "você perde
    //  1d6 pontos de vida. Você SÓ PODE RECUPERAR ESSES PV COM
    //  DESCANSO". Antes, esses pontos sumiam na conta — o jogador
    //  curava até o máximo e ninguém lembrava que quatro deles estavam
    //  presos. Agora cada mancha é uma linha, com quantos pontos e o
    //  que os solta, e ela baixa o TETO da cura: curar para ali, e a
    //  parte manchada aparece riscada no fim da barra.
    if (!Array.isArray(f.pv.manchas)) f.pv.manchas = [];
    f.pv.manchas = f.pv.manchas.map(m => ({
      id: (m && m.id) || novoId(),
      pontos: Math.max(0, parseInt((m && m.pontos), 10) || 0),
      motivo: String((m && m.motivo) || ''),     // "descanso", "magia de restauração"…
    }));

    // ── O ATRIBUTO DO PV (11/11/2026, pedido dele) ─────────────────
    //  Pelo livro o PV é Base + CONSTITUIÇÃO por nível (p. 40), e é com
    //  Constituição que toda ficha nasce. Mas há quem jogue com uma
    //  classe, um poder ou um acordo de mesa que mande usar OUTRO atributo
    //  no lugar — Sabedoria, por exemplo. Agora se DIZ qual é, e a conta
    //  por extenso passa a dizer qual foi. É SEMPRE o CRU (atrBase): o
    //  atributo temporário não dá PV, exatamente como a Constituição nunca
    //  deu (ver pvMax e a memória atributos-temporarios). O que não for um
    //  atributo de verdade volta para 'con'.
    f.pvAtr = ehAtributo(f.pvAtr) ? f.pvAtr : 'con';

    f.defesa = f.defesa || {};
    ['armadura', 'escudo', 'outros', 'penalidade'].forEach(k => {
      if (typeof f.defesa[k] !== 'number') f.defesa[k] = 0;
    });
    // ── A ARMADURA E O ESCUDO, COMO PEÇAS (03/11/2026) ─────────────
    //  Antes eram três números soltos — «Armadura», «Escudo» e «Penal.
    //  armadura» — e mais nada: não cabia o NOME da peça, não cabia a
    //  descrição onde moram as melhorias e os encantos, e o escudo
    //  somava na Defesa estivesse ele na mão ou largado no chão.
    //  Agora cada uma é uma peça com nome, bônus, penalidade, texto e
    //  um interruptor: a armadura está VESTIDA, o escudo está EMPUNHADO
    //  (a ✋). Desligado, o bônus sai da Defesa e a penalidade sai das
    //  perícias — as duas coisas juntas, que é o que o livro manda
    //  (p. 152: a penalidade vem de usar o equipamento).
    f.equipDefesa = f.equipDefesa || {};
    ['armadura', 'escudo'].forEach(k => {
      const p = f.equipDefesa[k] || {};
      f.equipDefesa[k] = {
        nome: String(p.nome || ''),
        defesa: parseInt(p.defesa, 10) || 0,
        penalidade: Math.abs(parseInt(p.penalidade, 10) || 0),
        ativo: p.ativo === undefined ? true : !!p.ativo,
        notas: String(p.notas || ''),
        aberto: !!p.aberto,
      };
      //  ⚖ armadura PESADA (08/12/2026): sim/não à mão; sem a chave, vale o
      //  nome (o catálogo do livro sabe quais são) — ver armaduraPesada()
      if (k === 'armadura' && (p.pesada === true || p.pesada === false)) f.equipDefesa[k].pesada = p.pesada;
      //  🎒 o item da mochila que É esta peça (09/12/2026, ideia 29): o id
      //  escolhido à mão, "-" para nenhum; sem a chave, vale o nome
      if (p.itemId) f.equipDefesa[k].itemId = String(p.itemId).slice(0, 60);
    });
    //  Migração: os três números antigos viram a peça. A penalidade
    //  inteira vai para a armadura (é de lá que ela quase sempre vem);
    //  quem usa escudo separa as duas na tela em dois segundos, e a soma
    //  continua a mesma enquanto não separar.
    //  SEM a trava `!equipDefesaMigrado` (10/11/2026): era uma vez só, e
    //  por isso uma ficha que ficou com a bandeira ligada mas o número
    //  velho ainda em `f.defesa.armadura` (editada numa versão antiga em
    //  cache, por exemplo) carregava um "+5 à mão" preso que não havia
    //  mais campo na tela para apagar — e ainda somava por cima da peça.
    //  Como NENHUM input escreve nesses campos legados, dobrá-los na peça
    //  e zerar é idempotente: na próxima normalização já estão em zero e
    //  os `if` abaixo nem entram. Assim toda ficha se conserta sozinha.
    f.equipDefesaMigrado = true;
    if (f.defesa.armadura)   { f.equipDefesa.armadura.defesa     += f.defesa.armadura;             f.defesa.armadura = 0; }
    if (f.defesa.escudo)     { f.equipDefesa.escudo.defesa       += f.defesa.escudo;               f.defesa.escudo = 0; }
    if (f.defesa.penalidade) { f.equipDefesa.armadura.penalidade += Math.abs(f.defesa.penalidade); f.defesa.penalidade = 0; }
    // ── O ATRIBUTO DA DEFESA (12/09/2026) ──────────────────────────
    //  Pelo livro a Defesa é 10 + DESTREZA + armadura + escudo (p. 106),
    //  e é com Destreza que toda ficha nasce. Mas há quem troque: um
    //  poder, um item, uma classe que manda usar Sabedoria no lugar.
    //  O jeito antigo era somar a diferença na mão em "outros" — o que
    //  apagava a Destreza da conta por extenso e deixava um número solto
    //  que ninguém sabia explicar dali a uma semana. Agora se DIZ qual
    //  atributo entra, e a conta continua contando a história inteira.
    //  Um só: quem tiver DOIS atributos na Defesa soma o segundo em
    //  "outros", como já fazia.
    //  E pode ser NENHUM (15/09/2026, pedido dele): com armadura pesada
    //  "você não aplica sua Destreza na Defesa" (p. 152), e há poderes,
    //  condições e efeitos que dizem o mesmo.
    f.defesa.atributo = atributoDaDefesa(f.defesa.atributo);
    // ── FONTES DE DEFESA (30/09/2026, pedido dele) ─────────────────
    //  Além de Armadura/Escudo/Outros, uma LISTA de fontes com nome —
    //  como a Redução de Dano: cada linha tem o valor e de onde vem
    //  ("magia", um item, um poder). Assim o +2 da Bênção não some dentro
    //  de "Outros"; fica escrito o que é. Some tudo na Defesa (defesa()).
    if (!Array.isArray(f.defesa.fontes)) f.defesa.fontes = [];
    //  (08/12/2026, pedido dele) ◉ LIGADO/DESLIGADO em cada fonte: em vez de
    //  apagar e escrever de novo a Bênção toda cena, desliga e liga.
    //  E a fonte AUTOMÁTICA (`auto`): soma um ATRIBUTO, com as amarras do
    //  livro — limitado pelo nível, só sem armadura pesada, a escada de +1
    //  da classe (Casca Grossa, Insolência, Defesa Estratégica…). O valor
    //  é conta (valorFonteDefesa); o `valor` guardado fica parado.
    f.defesa.fontes = f.defesa.fontes.map(x => {
      const o = {
        id: (x && x.id) || novoId(),
        valor: (x && typeof x.valor === 'number') ? x.valor : 0,   // pode ser negativo
        de: String((x && x.de) || ''),                             // "magia (Bênção)", "item"…
        ativo: !(x && x.ativo === false),
      };
      const a = x && x.auto;
      if (a && typeof a === 'object' && ehAtributo(a.atr)) {
        const e = a.escada && typeof a.escada === 'object' ? a.escada : null;
        const classes = e && Array.isArray(e.classes) ? e.classes.map(String).filter(Boolean).slice(0, 4) : [];
        o.auto = {
          atr: a.atr,
          hab: String(a.hab || ''),
          lim: a.lim === 'nivel' ? 'nivel' : '',
          temp: a.temp !== false,                       // soma o atributo temporário (o padrão)
          arm: ['sem-pesada', 'sem-armadura', 'so-pesada'].indexOf(a.arm) >= 0 ? a.arm : '',
          armTudo: !!a.armTudo,                         // a armadura corta também a escada de +1
          min: a.min ? 1 : 0,                           // "(mínimo +1)" do Explorador
          escada: classes.length ? { classes: classes, ini: Math.max(1, parseInt(e.ini, 10) || 1), cada: Math.max(1, parseInt(e.cada, 10) || 4) } : null,
        };
      }
      return o;
    });
    // ── LIMITE DE PM POR MAGIA + FONTES (11/11/2026, pedido dele) ──
    //  O livro põe um teto no PM que se gasta POR USO de uma habilidade:
    //  "o máximo de PM que pode ser gasto é igual ao seu nível" (p. 224).
    //  A ficha já avisava quando o total de uma magia (base + os
    //  aprimoramentos ligados) passava desse teto — mas o teto era fixo no
    //  nível. Só que poderes (Magia Ilimitada, que sobe conforme o
    //  atributo-chave), itens e acordos AUMENTAM esse máximo. Então agora
    //  há uma LISTA de fontes com nome — igual às Fontes de Defesa e à RD:
    //  cada linha diz quanto a mais e de onde vem. O teto = o seu nível
    //  (a base, p. 224) + a soma destas fontes. Continua só AVISANDO, não
    //  impede: quem decide é a mesa (ver limiteDaMagia e contaApr). O teto
    //  é POR MAGIA, segundo a classe que a deu (p. 224); as fontes têm
    //  escopo (todas, ou uma classe). Ver o bloco grande em limiteDaMagia.
    f.pmLimite = (f.pmLimite && typeof f.pmLimite === 'object' && !Array.isArray(f.pmLimite)) ? f.pmLimite : {};
    if (!Array.isArray(f.pmLimite.fontes)) f.pmLimite.fontes = [];
    f.pmLimite.fontes = f.pmLimite.fontes.map(x => ({
      id: (x && x.id) || novoId(),
      valor: (x && typeof x.valor === 'number') ? x.valor : 0,   // normalmente positivo; aceita negativo (uma penalidade)
      escopo: String((x && x.escopo) || 'todas'),                // 'todas' ou o chave de uma classe (fonte antiga, sem escopo, vale para todas)
      de: String((x && x.de) || ''),                             // "Magia Ilimitada (+Int)", "item", "acordo da mesa"…
      //  🔑 em vez de um número fixo, soma o ATRIBUTO-CHAVE de cada magia —
      //  é a Magia Ilimitada (p. 131): "Você soma seu atributo-chave no limite
      //  de PM". Com magias de atributos diferentes, cada uma soma o seu.
      atrChave: !!(x && x.atrChave),
    }));
    // ── REDUÇÃO DE CUSTO DE PM, POR ESCOLA (11/11/2026, pedido dele) ─
    //  Poderes e itens que baixam o custo de magia — e quase sempre de UMA
    //  escola ("suas magias de Abjuração custam 1 PM a menos"). Uma lista
    //  de fontes, cada linha com quanto reduz, de QUAL escola (ou «todas»)
    //  e de onde vem. A redução pega a BASE + os aprimoramentos ligados, e
    //  NUNCA zera: toda magia custa no mínimo 1 PM (regra dele). É só ≥ 0 —
    //  "reduzir −2" não vira "aumentar"; para encarecer, use o campo
    //  ⚡ Custo em PM da própria magia. Ver reducaoDaMagia e pmDaMagia.
    f.pmReducao = (f.pmReducao && typeof f.pmReducao === 'object' && !Array.isArray(f.pmReducao)) ? f.pmReducao : {};
    if (!Array.isArray(f.pmReducao.fontes)) f.pmReducao.fontes = [];
    f.pmReducao.fontes = f.pmReducao.fontes.map(x => ({
      id: (x && x.id) || novoId(),
      valor: Math.max(0, parseInt(x && x.valor, 10) || 0),       // quanto reduz (sempre ≥ 0)
      escola: escolaReducaoValida(x && x.escola),                // 'todas' ou uma das 8 escolas
      de: String((x && x.de) || ''),                             // "Foco em Abjuração", um item, um acordo…
    }));
    // ── REGRAS OPCIONAIS DE COMBATE (Heróis de Arton, p.296–304) ────
    //  Opcionais de verdade: nascem DESLIGADAS e ligam por ficha, porque
    //  quem decide é a mesa. Por ora duas, "o mais básico" (06/11/2026):
    //    · Defesa Épica (p.297) — +1 na Defesa para cada nível PAR (a
    //      mesma progressão das perícias). "Para ação exagerada."
    //    · Lesões (p.304) — ao cair a 0 PV você ganha uma lesão, e cada
    //      lesão é −2 CUMULATIVO em TODO teste de perícia (ataque e
    //      manobra inclusos — são testes de perícia). Curam no descanso.
    //  O resto do catálogo fica anotado para depois (ver a memória
    //  regras-opcionais-t20): Morte Alternativa, RD Combinada, etc.
    //  os recibos do 🎁 tesouro (js/tesouro.js): entram e saem JUNTO com o item
    f.recibos = (Array.isArray(f.recibos) ? f.recibos : []).map(String).slice(-300);
    f.regras = (f.regras && typeof f.regras === 'object') ? f.regras : {};
    f.regras.morte = (f.regras.morte && typeof f.regras.morte === 'object') ? f.regras.morte : {};
    ['vezes', 'testes'].forEach(k => { f.regras.morte[k] = Math.max(0, parseInt(f.regras.morte[k], 10) || 0); });
    f.regras.desafiando = !!f.regras.desafiando;
    f.regras.escalada = Math.max(0, parseInt(f.regras.escalada, 10) || 0);
    f.regras.escaladaAlvo = [1, 2, 4].indexOf(+f.regras.escaladaAlvo) >= 0 ? +f.regras.escaladaAlvo : 2;
    f.regras.defesaEpica = !!f.regras.defesaEpica;
    f.regras.lesoes = Math.max(0, parseInt(f.regras.lesoes, 10) || 0);
    f.regras.condAuto = !!f.regras.condAuto;   // ⚙ condições na conta (26/11/2026)
    //  As situações especiais ligadas no cartão de Ataques (Tabela 5-3, p. 239).
    const sit = (f.situacao && typeof f.situacao === 'object') ? f.situacao : {};
    f.situacao = {};
    TODAS_SIT.forEach(x => { if (sit[x.k] === true) f.situacao[x.k] = true; });
    f.carga = f.carga || {};
    ['usada', 'outros'].forEach(k => { if (typeof f.carga[k] !== 'number') f.carga[k] = 0; });
    if (typeof f.cdAtributo !== 'string') f.cdAtributo = 'int';
    //  🪄 (04/12/2026) o poder ARMADO para a próxima magia (Magia Ampliada…):
    //  nada gasto ainda; o PM sai junto com a magia que ele ampliar
    if (!f.armado || typeof f.armado !== 'object' || !String(f.armado.nome || '').trim()) f.armado = null;
    else f.armado = { nome: String(f.armado.nome).slice(0, 60), modo: f.armado.modo === 'area' ? 'area' : 'alcance', pm: Math.max(0, Math.min(20, Math.round(Number(f.armado.pm) || 0))) };
    //  DUAS CDs (28/09/2026): a base é a mesma (10 + ½ nível + atributo),
    //  mas os bônus AVULSOS podem cair só numa. Vários efeitos aumentam a
    //  CD de MAGIA sem tocar na de HABILIDADE, e vice-versa (a p. 106 fala
    //  da CD das habilidades; cada magia herda a sua). Então cada uma tem
    //  o seu "Outros" — o campo por onde entra esse bônus de fora.
    if (typeof f.cdMagiaOutros !== 'number') f.cdMagiaOutros = 0;
    if (typeof f.cdHabOutros !== 'number') f.cdHabOutros = 0;
    //  Habilidades de classe tiradas e acrescentadas à mão (28/09/2026).
    if (!Array.isArray(f.fixasRemovidas)) f.fixasRemovidas = [];
    if (!Array.isArray(f.fixasExtras)) f.fixasExtras = [];
    f.fixasExtras = f.fixasExtras.filter(x => x && x.classe && x.nome);
    //  ESTADO DE COMBATE (28/09/2026): um rascunho temporário sobre a
    //  própria ficha. `ativo` diz se está ligado; `snap` guarda o "antes"
    //  dos números que a luta bagunça, para o "sair" devolver o valor REAL
    //  (a perícia +5 volta a +5, não a 0). PV e PM NÃO entram no snap: o
    //  que foi gasto na luta fica gasto.
    if (!f.combate || typeof f.combate !== 'object') f.combate = { ativo: false, snap: null };
    if (typeof f.combate.ativo !== 'boolean') f.combate.ativo = false;
    //  ORIGEM ESCOLHIDA (28/09/2026): a origem do seletor e os benefícios
    //  marcados (perícias/poderes; pela regra, 2). O campo `origem` de texto
    //  livre continua existindo — é o rótulo; este é a escolha estruturada.
    if (!f.origemEscolha || typeof f.origemEscolha !== 'object') f.origemEscolha = { origem: '', itens: [] };
    if (typeof f.origemEscolha.origem !== 'string') f.origemEscolha.origem = '';
    if (!Array.isArray(f.origemEscolha.itens)) f.origemEscolha.itens = [];
    if (typeof f.xp !== 'number') f.xp = 0;
    // ── O CADERNO DO XP (22/09/2026) ───────────────────────────────
    //  "para saber se já coloquei XP ou não": o campo do XP guarda o
    //  total e mais nada, então depois da sessão ninguém lembra se os
    //  400 da noite já entraram. Cada soma feita pelo botão vira uma
    //  linha — quanto, quando, por quê, e em quanto ficou —, e a linha
    //  tem volta (o ↩ desfaz a soma e acerta o total).
    //  Mora DENTRO da ficha, como o recibo da Loja: sobe para a mesa e
    //  acompanha o jogador de aparelho.
    if (!Array.isArray(f.xpLog)) f.xpLog = [];
    f.xpLog = f.xpLog.slice(0, XPLOG_MAX).map(x => ({
      quando: (x && typeof x.quando === 'number') ? x.quando : 0,
      quanto: (x && typeof x.quanto === 'number') ? x.quanto : 0,   // pode ser negativo
      nota:   String((x && x.nota) || ''),
      total:  (x && typeof x.total === 'number') ? x.total : 0,     // o XP logo depois desta linha
    }));

    // ── RESISTÊNCIAS, RD E IMUNIDADES (Tormenta 20, p. 229) ────────
    //  Três coisas diferentes, que a mesa confunde o tempo todo — e por
    //  isso ficam em campos separados, com o nome que o livro usa:
    //   • RESISTÊNCIA a um efeito ("resistência a magia +2"): BÔNUS nos
    //     testes de Fortitude, Reflexos ou Vontade contra aquele efeito.
    //     Entra no TESTE, não tira dano nenhum;
    //   • REDUÇÃO DE DANO ("RD 5"): ignora aquele tanto de TODO dano que
    //     se sofre — corte, fogo, psíquico, o que for. Só vale para um
    //     tipo quando diz qual ("redução de fogo 10"), e "RD 10/mágico"
    //     vale para tudo MENOS o mágico. Dá para ter várias;
    //   • IMUNIDADE: nenhuma consequência direta daquilo.
    //  (Em 10/09/2026 a primeira versão disse que resistência "tirava o
    //  dano daquele tipo" e que a RD era "de dano físico" — as duas
    //  erradas, e ele pegou.)
    //  As três são LISTAS porque um personagem acumula várias — de
    //  raça, de item, de poder — e escrever tudo num campo só vira uma
    //  frase que ninguém lê no meio do combate.
    ['resistencias', 'reducoes', 'imunidades'].forEach(k => {
      if (!Array.isArray(f[k])) f[k] = [];
      f[k] = f[k].map(x => ({
        id: (x && x.id) || novoId(),
        valor: String((x && x.valor) || ''),      // "+2", "5", "" (imunidade não tem número)
        do_: String((x && (x.do_ || x.tipo)) || ''),   // "magia", "fogo", "veneno", "Geral"…
        obs: String((x && x.obs) || ''),          // "só com a armadura", "3×/dia"…
        ...(k === 'reducoes' ? { peca: x && (x.peca === 'armadura' || x.peca === 'escudo') ? x.peca : '' } : {}),
      }));
    });
    if (typeof f.proficiencias !== 'string') f.proficiencias = '';

    // ── CONDIÇÕES ATIVAS (17/09/2026) ──────────────────────────────
    //  "Poder colocar condições (semelhante aos dos monstros)": a mesma
    //  fileira de etiquetas, com o texto do livro na nuvem de mouse.
    //  Guardamos só a CHAVE de cada uma (o slug do nome); o texto vem
    //  de window.GA_CONDICOES — a mesma tabela de regra que a sub-aba
    //  🌀 Condições das Consultas lê, e que não é de criatura nenhuma
    //  (igual às magias e aos poderes, que a ficha já lê de lá).
    //  A ficha MOSTRA a condição; ela não mexe nos números sozinha —
    //  a mesma linha do resto: conta e mostra, não policia.
    if (!Array.isArray(f.condicoes)) f.condicoes = [];
    f.condicoes = f.condicoes.map(c => String(c || '')).filter(Boolean)
      .filter((c, i, todas) => todas.indexOf(c) === i);

    // ── AS CONDIÇÕES QUE NÃO ESTÃO NA LISTA (22/09/2026) ───────────
    //  Duas caixas, pedido dele. A primeira é SUSTENTADA, que não é
    //  condição do capítulo 9 — é duração de habilidade (p. 227) —, mas
    //  é o que mais se esquece na mesa: 1 PM de ação livre no começo de
    //  cada turno seu, ou o efeito cai. Ela vem com o texto do livro e
    //  guarda O QUE está sendo sustentado. A segunda é OUTROS: linha em
    //  branco para o que o mestre inventou na hora.
    if (!Array.isArray(f.condicoesLivres)) f.condicoesLivres = [];
    f.condicoesLivres = f.condicoesLivres.map(c => ({
      id: (c && c.id) || novoId(),
      tipo: (c && c.tipo) === 'sustentada' ? 'sustentada' : 'outros',
      texto: String((c && c.texto) || ''),
      // só na sustentada: é MAGIA? "apenas uma magia sustentada por vez"
      magia: !!(c && c.magia),
      //  só em OUTROS: um efeito POR TURNO (dado/valor de dano ou cura) e uma
      //  DURAÇÃO em turnos que conta pra baixo no aviso de início de turno.
      porTurno: String((c && c.porTurno) || ''),
      porTurnoTipo: (c && c.porTurnoTipo) === 'cura' ? 'cura' : 'dano',
      turnos: Math.max(0, parseInt((c && c.turnos), 10) || 0),
      //  ✋ a área do Owlbear desta sustentada (o pedido do 🎯): largar tira ela do mapa
      ...(c && /^[A-Za-z0-9_-]{1,40}$/.test(String(c.ow || '')) ? { ow: String(c.ow) } : {}),
    }));
    //  O dado por turno das condições do livro que sangram/queimam. O livro
    //  dá 1d6, mas há efeitos que ACUMULAM (2d6, 3d6…) ou sobem o PASSO
    //  (1d8, 1d10…) — por isso o valor é editável no aviso.
    if (!f.condTurno || typeof f.condTurno !== 'object') f.condTurno = {};
    if (!f.condTurno.sangrando) f.condTurno.sangrando = '1d6';
    if (!f.condTurno['em-chamas']) f.condTurno['em-chamas'] = '1d6';
    //  A CAMPANHA (mesa) dona da ficha — a isolação entre mesas. Vazio = sem
    //  campanha. A ficha só aparece na lista da mesa dona; a etiqueta no topo
    //  deixa isso explícito. Vincular é ato deliberado, feito na mesa certa.
    f.mesa = String(f.mesa || '');
    f.mesaNome = String(f.mesaNome || '');
    //  `contaSo` é o "Salvar forçado": a ficha não segue mais NENHUMA mesa,
    //  nem a que estiver aberta na hora de salvar — só a conta do Google
    //  (usuarios/<uid>/fichas). Sem isto, uma ficha "sem campanha" cai de
    //  volta na sala conectada a cada salvamento (era o jeito de uma ficha
    //  "pegar" a campanha errada sozinha).
    f.contaSo = f.contaSo === true;
    //  `morto` = fora de combate (12/11/2026, pedido dele): marcado NA
    //  ficha, o personagem NÃO entra em novas montagens de iniciativa (ver
    //  o montar() do iniciativa.js). É deliberado e reversível — tirar a
    //  marca o traz de volta. Não mexe em PV nem em nada mais da ficha.
    f.morto = f.morto === true;

    //  `atr` é a MESMA ideia da Defesa, perícia por perícia: a Tabela
    //  2-1 (p. 115) diz o atributo-chave de cada uma, e é esse que vale
    //  — a não ser que ESTA ficha diga outro. Um poder que manda testar
    //  Misticismo com Sabedoria no lugar de Inteligência muda a linha
    //  inteira, e não só a rolagem de hoje. Vazio quer dizer "o do
    //  livro": a ficha velha chega sem o campo e continua certa.
    f.pericias = f.pericias || {};
    D.PERICIAS.forEach(p => {
      const e = f.pericias[p.chave] || {};
      f.pericias[p.chave] = {
        treinada: e.treinada === true,
        outros: typeof e.outros === 'number' ? e.outros : 0,
        atr: ehAtributo(e.atr) ? e.atr : '',
      };
    });

    // ── OFÍCIOS ────────────────────────────────────────────────────
    //  "Ofício na verdade são várias perícias diferentes" (p. 121): um
    //  alquimista e um engenhoqueiro são DUAS perícias, com treino e
    //  bônus separados. Por isso Ofício saiu do mapa de perícias (onde
    //  só cabia um) e virou lista.
    //  A ficha que já existia tinha um Ofício só, em pericias.oficio —
    //  ele vira o primeiro da lista, com o treino e o bônus que tinha.
    if (!Array.isArray(f.oficios)) {
      const velho = f.pericias.oficio || {};
      f.oficios = [{ id: novoId(), esp: '', treinada: !!velho.treinada, outros: velho.outros || 0, atr: '' }];
    }
    f.oficios = f.oficios.map(o => ({
      id: (o && o.id) || novoId(),
      esp: String((o && o.esp) || ''),            // "alquimista", "engenhoqueiro"…
      treinada: (o && o.treinada) === true,
      outros: (o && typeof o.outros === 'number') ? o.outros : 0,
      atr: (o && ehAtributo(o.atr)) ? o.atr : '', // vazio = o do livro (Int)
    }));
    // DOIS ofícios sempre à vista, sem precisar de um ＋ para achar o
    // segundo: ter dois é o caso normal ("um alquimista com um
    // engenhoqueiro"), e uma linha vazia não atrapalha ninguém. O ＋
    // continua ali para o terceiro em diante.
    while (f.oficios.length < 2) {
      f.oficios.push({ id: novoId(), esp: '', treinada: false, outros: 0, atr: '' });
    }

    // ── INVENTÁRIO (p. 141) ────────────────────────────────────────
    //  `cada: true`  → o número de espaços é POR UNIDADE (o normal: duas
    //                  poções de ½ dão 1 espaço);
    //  `cada: false` → é o total do monte, quantas unidades forem — é o
    //                  "duas armaduras que JUNTAS ocupam 5" que o mestre
    //                  pode conceder, e que o próprio livro autoriza:
    //                  "em caso de dúvida, o mestre deve decidir o que
    //                  achar mais coerente".
    if (!Array.isArray(f.inventario)) f.inventario = [];
    f.inventario = f.inventario.map(it => ({
      id: (it && it.id) || novoId(),
      nome: String((it && it.nome) || ''),
      //  zero fica zero: a munição que acabou voltava como 1 no F5
      qtd: isNaN(parseInt(it && it.qtd, 10)) ? 1 : Math.max(0, parseInt(it.qtd, 10)),
      espacos: (it && typeof it.espacos === 'number') ? it.espacos : 1,
      cada: (it && it.cada) !== false,
      obs: String((it && it.obs) || ''),
      // A caixa grande de cada item: o que a espada faz, o encanto que
      // ela tem, a habilidade que custa PM. A `obs` continua sendo a
      // linha curta ("na mochila do Elias"); isto é o texto.
      notas: String((it && it.notas) || ''),
      aberto: (it && it.aberto) === true,       // a caixa está desdobrada?
      //  👕 vestido: conta no limite de itens vestidos (quatro, T20 p. 141)
      vestido: (it && it.vestido) === true,
      //  🏹 pacote de munição já aberto: quantas unidades vinham em cada um e
      //  quanto espaço ele ocupava (os espaços descem conforme se gasta)
      ...(it && it.pacote && it.pacote.n > 1 ? { pacote: { n: Math.round(+it.pacote.n), esp: Math.max(0, +it.pacote.esp || 0) } } : {}),
      //  🛡 o item como OBJETO (09/12/2026, ideia 29): tipo da Tabela 5-4,
      //  dano, avaria. Só existe depois que alguém mexeu — sem a chave, a
      //  ficha adivinha o tipo pelo catálogo e o item está inteiro.
      ...(it && it.obj ? (o => o ? { obj: o } : {})(normObjeto(it.obj)) : {}),
      //  📖 o nome do item no catálogo do livro (10/12/2026): quem veio da
      //  Loja ou do 📖 Do catálogo guarda, e a descrição se acha por ele
      //  mesmo depois que o jogador renomeia ("Espada longa do avô")
      ...(it && typeof it.cat === 'string' && it.cat.trim() ? { cat: it.cat.trim().slice(0, 80) } : {}),
      //  🧥 a armadura ou o escudo que saiu da Defesa guarda os próprios
      //  números e o texto, para voltar igual quando for vestido de novo
      ...(it && it.peca ? (p => p ? { peca: p } : {})(normPecaGuardada(it.peca)) : {}),
    }));
    if (typeof f.tibares !== 'number') f.tibares = 0;

    // ── O QUE ENTROU PELA LOJA ─────────────────────────────────────
    //  As últimas compras desta ficha. Ao contrário do histórico de
    //  rolagens (que é caderninho de navegador), esta lista mora DENTRO
    //  da ficha: ela sobe para a mesa junto, então o jogador vê o que o
    //  mestre comprou para ele, e a lista o acompanha de aparelho.
    if (!Array.isArray(f.compras)) f.compras = [];
    f.compras = f.compras.slice(0, COMPRAS_MAX).map(c => ({
      quando: (c && typeof c.quando === 'number') ? c.quando : 0,
      nome:   String((c && c.nome) || ''),
      qtd:    Math.max(1, parseInt((c && c.qtd), 10) || 1),
      preco:  (c && typeof c.preco === 'number')  ? c.preco  : 0,   // o de tabela
      pago:   (c && typeof c.pago === 'number')   ? c.pago   : 0,   // o que saiu do bolso
      faltou: (c && typeof c.faltou === 'number') ? c.faltou : 0,   // não coube no T$
      por:    String((c && c.por) || ''),                           // quem comprou, se não foi o dono
    }));
    // "Cada mil moedas ocupam 1 espaço" é regra do livro (p. 141), mas é
    // das primeiras que uma mesa dispensa — e a dele dispensa. Então a
    // conta existe, e nasce DESLIGADA: quem quiser o peso da bolsa liga
    // no botão ao lado do T$.
    if (typeof f.moedasPesam !== 'boolean') f.moedasPesam = false;

    // ── MAGIAS ─────────────────────────────────────────────────────
    //  Vêm da mesma base das Consultas (window.GA_MAGIAS): o que fica
    //  guardado na ficha é o `mid` e uma cópia do que se lê na mesa. A
    //  cópia é de propósito — uma ficha exportada num .json continua
    //  legível sem o site do lado.
    if (!Array.isArray(f.magias)) f.magias = [];
    f.magias = f.magias.map(m => ({
      id: (m && m.id) || novoId(),
      mid: String((m && m.mid) || ''),
      nome: String((m && m.nome) || ''),
      circulo: (m && typeof m.circulo === 'number') ? m.circulo : 0,
      pm: (m && typeof m.pm === 'number') ? m.pm : 0,
      tipo: String((m && m.tipo) || ''),
      escola: String((m && m.escola) || ''),
      // de qual CLASSE da ficha veio esta magia (o chave; vazio = raça/
      // origem/poder geral). Decide o teto de PM por uso (p. 224). Ver
      // classeDaMagia/limiteDaMagia e o seletor em cartaoMagia.
      classe: String((m && m.classe) || ''),
      // 🔑 o atributo-chave DESTA magia (28/11/2026): vazio = o da ficha. Um
      // Qareen clérigo lança as da Tatuagem Mística e da Grande Marca de
      // Wynna com CARISMA (Heróis p. 89) — muda a CD dela e o que a Magia
      // Ilimitada soma no teto de PM. Ver atrDaMagia/cdDaMagia.
      atr: (m && D.ATRIBUTOS.some(a => a.chave === m.atr)) ? m.atr : '',
      execucao: String((m && m.execucao) || ''),
      alcance: String((m && m.alcance) || ''),
      alvo: String((m && m.alvo) || ''),
      duracao: String((m && m.duracao) || ''),
      resistencia: String((m && m.resistencia) || ''),
      resumo: String((m && m.resumo) || ''),
      obs: String((m && m.obs) || ''),
      // quais aprimoramentos estão ligados agora (índices na lista da
      // base). Fica guardado porque na mesa se repete a mesma combinação
      // toda vez: "bola de fogo com +2d6" é a mesma magia de sempre.
      apr: Array.isArray(m && m.apr) ? m.apr.map(n => parseInt(n, 10)).filter(n => n >= 0) : [],
      // ⭐ favorita: o jogador fixa as que mais usa no combate — sobe pro
      // topo e entra no filtro "só favoritos". Mora NA FICHA (ele mexe,
      // sincroniza entre aparelhos — ver [[nada-sintetico-na-ficha]]).
      fav: !!(m && m.fav),
    }));

    // ── PODERES ────────────────────────────────────────────────────
    //  Vêm de duas bases: window.GA_PODERES (js/poderes-data.js, os 460
    //  de fora de classe) e window.GA_PODERES_CLASSE (js/poderes-classe-
    //  data.js, os 348 DE classe, que entraram em 17/09/2026). Guardamos
    //  o `pid` e uma CÓPIA do que se lê na mesa — igual às magias, para
    //  uma ficha exportada continuar legível sem o site do lado. Poder
    //  escrito à mão (os caseiros) continua com pid vazio.
    if (!Array.isArray(f.poderes)) f.poderes = [];
    f.poderes = f.poderes.map(p => ({
      id: (p && p.id) || novoId(),
      pid: String((p && p.pid) || ''),
      nome: String((p && p.nome) || ''),
      grupo: String((p && p.grupo) || 'livre'),
      // de qual classe é o poder, quando o grupo é 'classe'
      classe: String((p && p.classe) || ''),
      // de qual distinção é o poder, quando o grupo é 'distincao', e se
      // ele é a MARCA dela (a marca não conta no escalonamento — p. 104)
      distincao: String((p && p.distincao) || ''),
      marca: !!(p && p.marca),
      // o selo ✦ do livro: habilidade mágica, alvo de Dissipar Magia
      magica: !!(p && p.magica),
      //  a marca ✦ à mão (ideia 19, 26/11/2026): 'sim'/'nao' sobrepõe o livro;
      //  vazio = vale o livro. Para poder de ESCOLHA (De Outro Mundo, Golpe
      //  Pessoal…) e para o escrito à mão.
      magicaMao: (p && (p.magicaMao === 'sim' || p.magicaMao === 'nao')) ? p.magicaMao : '',
      livro: String((p && p.livro) || ''),
      pagina: (p && typeof p.pagina === 'number') ? p.pagina : 0,
      tags: String((p && p.tags) || ''),
      deus: String((p && p.deus) || ''),
      preReq: String((p && p.preReq) || ''),
      custo: String((p && p.custo) || ''),
      texto: Array.isArray(p && p.texto) ? p.texto.map(t => String(t))
        : ((p && p.texto) ? [String(p.texto)] : []),
      obs: String((p && p.obs) || ''),
      // marcado como "conta como um poder da Tormenta" sem ser um
      contaTormenta: !!(p && p.contaTormenta),
      // ⭐ favorito: sobe pro topo da gaveta dele e entra no "só favoritos"
      fav: !!(p && p.fav),
      //  🧬 o teste de Constituição da implantação do simbionte (Ameaças p. 61):
      //  '' = não marcado (o simbionte funciona, como o livro supõe), 'ok' =
      //  passou, 'falhou' = a ligação não pegou (o simbionte não faz efeito)
      implante: (p && (p.implante === 'ok' || p.implante === 'falhou')) ? p.implante : '',
    }));
    // o que conta como poder da Tormenta e não é poder nenhum (os bônus
    // da Deformidade do lefou, p. 24)
    f.tormentaConta = Math.max(0, parseInt((f.tormentaConta || 0), 10) || 0);
    // ── A ORDEM DAS GAVETAS DE PODER (22/09/2026) ──────────────────
    //  Pedido dele: "jogar os poderes de Combate para cima, ou os de
    //  magia". A ordem de fábrica é a dos livros (combate, destino,
    //  magia, concedidos, Tormenta, raça, grupo, classe, escritos à
    //  mão); quem mexe nas setas escreve a dele aqui. É uma lista de
    //  CHAVES DE GAVETA — 'combate', 'magia', 'classe:guerreiro' —, e
    //  o que não estiver nela cai depois, na ordem do livro. Guardar
    //  chave, e não posição, é o que faz um poder novo de um grupo
    //  ainda não visto aparecer sem desarrumar o resto.
    if (!Array.isArray(f.poderesOrdem)) f.poderesOrdem = [];
    f.poderesOrdem = f.poderesOrdem.map(k => String(k || '')).filter(Boolean)
      .filter((k, i, todas) => todas.indexOf(k) === i);

    // ── O CUSTO EM PM QUE O JOGADOR ESCREVE (29/10/2026) ───────────
    //  Pedido dele: *"às vezes o padrão é 2 de uma certa habilidade,
    //  mas a raça, poder diferente, equipamento… seja o que for pode
    //  reduzir esse custo para 1 PM"*. O livro continua sendo o livro —
    //  o custo impresso aparece sempre, ao lado —, mas quem paga é o
    //  personagem, e é ele quem diz quanto saiu.
    //
    //  Um MAPA só, e não um campo em cada lugar: a magia é objeto na
    //  ficha, o poder é outro objeto, e a habilidade de classe não é
    //  objeto nenhum (nasce da tabela, por classe e nível — ver
    //  fixasDaClasse). Três donos diferentes para a mesma ideia viram
    //  três campos a normalizar, a sujar e a conferir. Aqui a chave diz
    //  de quem é o custo:
    //    'magia:<id da magia na ficha>'
    //    'poder:<id do poder na ficha>'
    //    'fixa:<classe>:<nome da habilidade>'
    //  AUSENTE quer dizer "o do livro"; 0 é um custo de verdade (há
    //  poder que zera o preço), e por isso o campo em branco APAGA a
    //  chave em vez de gravar zero.
    if (!f.pmCustos || typeof f.pmCustos !== 'object' || Array.isArray(f.pmCustos)) f.pmCustos = {};
    {
      //  Varre as chaves órfãs: magia tirada da ficha não deixa custo
      //  para trás (voltaria sozinho se ela fosse readicionada com o
      //  mesmo id, o que não acontece, mas suja a ficha à toa).
      const vivos = {};
      f.magias.forEach(m => { vivos['magia:' + m.id] = true; });
      f.poderes.forEach(p => { vivos['poder:' + p.id] = true; });
      const limpo = {};
      Object.keys(f.pmCustos).forEach(k => {
        if (k.indexOf('fixa:') !== 0 && !vivos[k]) return;
        const n = parseInt(f.pmCustos[k], 10);
        if (isFinite(n) && n >= 0) limpo[k] = n;
      });
      f.pmCustos = limpo;
    }

    // ── ⚡ OS PODERES QUE SOMAM SOZINHOS (10/12/2026) ─────────────────
    //  O ligado/desligado de cada efeito (ver "OS PODERES QUE SOMAM
    //  SOZINHOS", perto do calcPericia). Aqui só se arruma o formato — o
    //  banco some com o objeto vazio — e se varre a linha do poder que saiu
    //  da ficha (a da habilidade de classe fica: ela volta com o nível).
    {
      const a = (f.auto && typeof f.auto === 'object' && !Array.isArray(f.auto)) ? f.auto : {};
      const m = (a.f && typeof a.f === 'object' && !Array.isArray(a.f)) ? a.f : {};
      const vivos = {};
      f.poderes.forEach(p => { vivos['poder:' + p.id] = true; });
      const limpo = {};
      Object.keys(m).forEach(k => {
        const x = m[k];
        if (!x || typeof x !== 'object' || (k.indexOf('fixa:') !== 0 && !vivos[k])) return;
        const e = {};
        if (x.e && typeof x.e === 'object') Object.keys(x.e).forEach(i => {
          if (/^i\d{1,2}$/.test(i) && typeof x.e[i] === 'string' && x.e[i]) e[i] = x.e[i].slice(0, 80);
        });
        limpo[k] = { l: String(x.l || '').replace(/[^01]/g, '').slice(0, 40), e: e };
      });
      f.auto = a.ver ? { ver: 1, f: limpo } : { f: limpo };
    }

    // ── O MINI-LOG DE PM (29/10/2026) ──────────────────────────────
    //  As PMLOG_MAX últimas coisas que custaram mana: a magia lançada, o
    //  poder usado, a sustentada mantida, o gasto escrito à mão. É o
    //  caderninho que responde "por que eu estou com 4 PM?" no meio do
    //  combate — a mesma ideia do caderno do XP e do recibo da Loja, e
    //  pelo mesmo motivo mora DENTRO da ficha: sobe para a mesa e
    //  acompanha o jogador de aparelho.
    //  `restou` é o que sobrou DEPOIS do gasto (atual + temporários), que
    //  é o número que se confere contra a barra.
    if (!Array.isArray(f.pmLog)) f.pmLog = [];
    f.pmLog = f.pmLog.slice(0, PMLOG_MAX).map(x => ({
      quando: (x && typeof x.quando === 'number') ? x.quando : 0,
      quanto: Math.max(0, parseInt((x && x.quanto), 10) || 0),
      de:     String((x && x.de) || ''),        // "Bola de Fogo", "Fúria", "poção"
      tipo:   String((x && x.tipo) || 'outro'), // magia | poder | habilidade | sustentar | outro
      restou: (x && typeof x.restou === 'number') ? x.restou : 0,
    }));

    if (!Array.isArray(f.ataques)) f.ataques = [];
    f.ataques = f.ataques.map(a => ({
      id: (a && a.id) || novoId(),
      nome: String((a && a.nome) || ''),
      pericia: (a && a.pericia === 'pontaria') ? 'pontaria' : 'luta',
      extra: (a && typeof a.extra === 'number') ? a.extra : 0,
      dano: String((a && a.dano) || ''),
      // Passos de dano (Tabela 3-2, p. 143): o dado da arma anda na
      // tabela sozinho, e o que se rola é o dado já andado.
      passos: passosDe(a && a.passos),
      critico: String((a && a.critico) || ''),
      tipo: String((a && a.tipo) || ''),
      alcance: String((a && a.alcance) || ''),
      // A caixa rica embaixo da arma: o encanto, o que ela faz no
      // crítico, a habilidade que custa PM — o que o jogador sabe que
      // aquela espada é capaz. Nasce ABERTA (é o que ele pediu: a caixa
      // "abaixo da espada"), e o ✎ dobra quem não quiser vê-la.
      notas: String((a && a.notas) || ''),
      aberto: (a && a.aberto) !== false,
      // Dano extra condicional (10/11/2026, pedido dele): um dano
      // adicional de um poder/encanto (ex.: Imolação Sagrada, +1d6 fogo)
      // que fica GUARDADO e o jogador LIGA (ativo) quando está valendo —
      // aí o 🎲 dano e o 💥 crítico passam a somá-lo. Nasce DESLIGADO.
      // Resolve a gambiarra do ataque falso só para lembrar do +1d6.
      danoExtra: Array.isArray(a && a.danoExtra) ? a.danoExtra.map(e => ({
        id: (e && e.id) || novoId(),
        dado: String((e && e.dado) || ''),   // "1d6", "+2", "2d6" — o que SOMA
        fonte: String((e && e.fonte) || ''), // "Imolação Sagrada (fogo)"
        ativo: !!(e && e.ativo),
        // Dano extra NÃO multiplica no crítico, em geral (p. 142) — nasce
        // false. Alguns encantos são exceção e dobram: o 💥 da linha liga.
        critico: !!(e && e.critico),
        //  🗡 (08/12/2026, ideia 24) o TIPO do dano extra: '' = pelo texto da
        //  fonte ("Flamejante" é fogo; sem tipo no texto, o da arma) ou o
        //  escolhido na caixa. A fila 🗡 Ataques do mestre tira RD e
        //  imunidade de cada parte pelo tipo dela.
        tipo: TIPOS_EXTRA.some(t => t[0] === (e && e.tipo)) ? e.tipo : '',
      })) : [],
      // ⭐ favorito: a arma que você mais usa sobe pro topo e entra no
      // filtro "só favoritos" do combate.
      fav: !!(a && a.fav),
      //  🤸 (08/12/2026) Armas Ágeis: true/false = à mão; sem a chave, vale o nome
      ...((a && typeof a.agil === 'boolean') ? { agil: a.agil } : {}),
      //  🎒 (09/12/2026, ideia 29) o item da mochila que É esta arma: o id
      //  escolhido à mão, "-" para nenhum; sem a chave, vale o nome
      ...((a && a.itemId) ? { itemId: String(a.itemId).slice(0, 60) } : {}),
      //  🏹 (01/12/2026) o item da mochila que este ataque gasta, e o
      //  alternador gastar / não gastar. Sem item, nada é gasto.
      municao: { item: String((a && a.municao && a.municao.item) || ''), gasta: !(a && a.municao && a.municao.gasta === false) },
    }));

    // ── MÃOS OCUPADAS (22/10/2026) ───────────────────────────────────
    //  Pedido dele: um personagem de vários braços precisa saber o que
    //  está em CADA mão — muda o que ela pode fazer (segurar um escudo,
    //  empunhar um foco arcano, ficar livre pra gesticular). Cada mão
    //  aponta para um Ataque ou um item do Inventário (por `id` — se a
    //  arma for removida, a mão só mostra "(removido)", não apaga nada
    //  sozinha) ou fica com `nome` de texto livre, pra quando não é nem
    //  um nem outro (uma tocha, uma corda). `notas` é o texto de baixo:
    //  o bônus que aquilo dá — a mesma caixa rica do resto da ficha.
    if (!Array.isArray(f.maos)) f.maos = [];
    f.maos = f.maos.map(m => ({
      id: (m && m.id) || novoId(),
      modo: ['ataque', 'item'].includes(m && m.modo) ? m.modo : 'livre',
      ataqueId: String((m && m.ataqueId) || ''),
      itemId: String((m && m.itemId) || ''),
      nome: String((m && m.nome) || ''),
      tipo: String((m && m.tipo) || 'livre'),
      notas: String((m && m.notas) || ''),
      aberto: (m && m.aberto) === true,
    }));

    // ── O MELHOR AMIGO DO TREINADOR (Heróis de Arton, p. 20) ───────
    //  Só aparece com o Treinador na ficha, mas o dado fica guardado sem
    //  ele: tirar a classe por engano não pode apagar um bicho inteiro.
    //  O PV ATUAL de cada amigo mora à parte, em `amigosPv` (id → PV).
    //  A escrita da mesa é por grupo, e o PV é o que o mestre baixa no
    //  meio do combate: se morasse em `amigos`, o jogador escrevendo a
    //  descrição do bicho mandaria o PV velho junto e desfaria o golpe.
    const cfg = (f.treinador && typeof f.treinador === 'object') ? f.treinador : {};
    f.treinador = {
      treino: (cfg.treino === 'numeros' || cfg.treino === 'intensivo') ? cfg.treino : '',
      ecletico: cfg.ecletico === true,
    };
    f.amigos = lista(f.amigos).map(normalizarAmigo);
    const pvs = (f.amigosPv && typeof f.amigosPv === 'object') ? f.amigosPv : {};
    f.amigosPv = {};
    f.amigos.forEach(a => { if (typeof pvs[a.id] === 'number') f.amigosPv[a.id] = pvs[a.id]; });

    // ── 🤝 PARCEIROS (Tormenta 20, p. 259–262) — 03/11/2026 ────────
    //  Um NPC que não tem turno e não age: ajuda UM personagem, com um
    //  bônus que depende do tipo e do nível de poder. `fora` é o "não
    //  conta em seu limite" que uma pilha de poderes concede.
    f.parceiros = lista(f.parceiros).map(p => ({
      id: (p && p.id) || novoId(),
      tipo: String((p && p.tipo) || ''),
      nivel: ['iniciante', 'veterano', 'mestre'].indexOf((p && p.nivel)) >= 0 ? p.nivel : 'iniciante',
      nome: String((p && p.nome) || ''),
      fora: !!(p && p.fora),
      ferido: !!(p && p.ferido),
      notas: String((p && p.notas) || ''),
      aberto: !!(p && p.aberto),
    }));

    f.blocos = f.blocos || {};
    TODOS_BLOCOS.forEach(b => { if (typeof f.blocos[b.campo] !== 'string') f.blocos[b.campo] = ''; });
    return f;
  }

  function novoId() { return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  // Passos de dano guardados como inteiro: de 1 a 4d12 são 12 passos na
  // Tabela 3-2, e ninguém precisa de mais que isso para um lado ou outro.
  function passosDe(v) {
    const n = parseInt(v, 10);
    return isFinite(n) ? Math.max(-12, Math.min(12, n)) : 0;
  }

  // O Realtime Database devolve a lista como objeto quando falta um
  // índice ({0: …, 2: …}); isto aceita as duas formas.
  function lista(x) {
    if (Array.isArray(x)) return x.filter(v => v != null);
    if (x && typeof x === 'object') {
      return Object.keys(x).sort((p, q) => p - q).map(k => x[k]).filter(v => v != null);
    }
    return [];
  }

  function normalizarAmigo(a) {
    a = (a && typeof a === 'object') ? a : {};
    const A = D.AMIGO;
    const atrs = (a.atributos && typeof a.atributos === 'object') ? a.atributos : {};
    const pers = (a.pericias && typeof a.pericias === 'object') ? a.pericias : {};
    const truq = (a.truques && typeof a.truques === 'object') ? a.truques : {};
    const am = {
      id: a.id || novoId(),
      nome: String(a.nome || ''),
      especie: String(a.especie || ''),                  // "lobo", "golem de ferro"…
      tipo: D.tipoAmigo(a.tipo) ? a.tipo : '',
      tamanho: A.tamanhos.indexOf(a.tamanho) >= 0 ? a.tamanho : 'Médio',
      parceiro: D.parceiro(a.parceiro) ? a.parceiro : '',
      atributos: {},
      pericias: {},
      truques: {},                                       // chave → quantas vezes
      pvOutros: typeof a.pvOutros === 'number' ? a.pvOutros : 0,
      defOutros: typeof a.defOutros === 'number' ? a.defOutros : 0,
      deslocamento: typeof a.deslocamento === 'number' ? a.deslocamento : A.deslocamento,
      ataques: lista(a.ataques).map(x => ({
        id: (x && x.id) || novoId(),
        nome: String((x && x.nome) || ''),
        pericia: (x && x.pericia === 'pontaria') ? 'pontaria' : 'luta',
        extra: (x && typeof x.extra === 'number') ? x.extra : 0,
        dano: String((x && x.dano) || ''),               // só o DADO: a Força entra sozinha
        passos: passosDe(x && x.passos),                 // os de fora dos truques (Tabela 3-2)
        critico: String((x && x.critico) || ''),
        tipo: String((x && x.tipo) || ''),
      })),
      notas: String(a.notas || ''),
    };
    // Os atributos guardados são os FINAIS (o tipo e os truques de número
    // fixo já somados — ver trocarTipo e pacoteTruque), como na ficha do
    // jogador: o que se lê na caixa é o que vale.
    D.ATRIBUTOS.forEach(x => {
      am.atributos[x.chave] = typeof atrs[x.chave] === 'number' ? atrs[x.chave] : A.atributos[x.chave];
    });
    A.pericias.forEach(k => {
      const e = (pers[k] && typeof pers[k] === 'object') ? pers[k] : {};
      am.pericias[k] = { treinada: e.treinada === true, outros: typeof e.outros === 'number' ? e.outros : 0 };
    });
    D.TRUQUES.forEach(T => {
      const n = parseInt(truq[T.chave], 10);
      if (n > 0) am.truques[T.chave] = T.vezes ? Math.min(9, n) : 1;
    });
    return am;
  }
  // O amigo que acabou de chegar: a ficha da p. 20, com a arma natural.
  function novoAmigo() {
    const A = D.AMIGO;
    return normalizarAmigo({
      atributos: Object.assign({}, A.atributos),
      ataques: [{ nome: A.arma.nome, pericia: 'luta', extra: 0, dano: A.arma.dano, critico: A.arma.critico, tipo: '' }],
    });
  }

  // A ficha aberta pode ser minha (localStorage) ou de outra pessoa da
  // mesa (só o mestre e o auxiliar chegam nessas). As duas se editam
  // igual; o que muda é para onde o salvamento vai.
  function fichaAberta() {
    const minha = dados.fichas.find(f => f.id === dados.aberta);
    if (minha) return minha;
    let achada = null;
    Object.keys(remotas).forEach(uid => {
      if (uid === meuUid) return;                    // as minhas já foram
      const m = remotas[uid] || {};
      if (m[dados.aberta]) achada = m[dados.aberta];
    });
    return achada;
  }
  // null = é minha. Senão, o uid de quem é dono dela.
  function donoDe(id) {
    if (dados.fichas.some(f => f.id === id)) return null;
    let dono = null;
    Object.keys(remotas).forEach(uid => {
      if (uid !== meuUid && (remotas[uid] || {})[id]) dono = uid;
    });
    return dono;
  }
  // As fichas de outra gente, agrupadas por dono, para a barra.
  //  A campanha (mesa) a que a ficha pertence, e o estado atual da mesa.
  function salaAtual() {
    const est = window.GA_Mesa ? window.GA_Mesa.estado() : null;
    return {
      id: (est && est.mesaId) || '',
      nome: (est && est.mesa && est.mesa.nome) || (est && est.mesaId) || '',
      souMembro: !!(est && est.souMembro),
    };
  }
  //  A etiqueta EXPLÍCITA de campanha no topo da ficha, mais o vínculo (só
  //  se vincula à mesa em que se está conectado — muda de propósito, no
  //  lugar certo). Se a ficha é de outra campanha, avisa em destaque.
  //  O ESTADO DA CAMPANHA DE UMA FICHA, em quatro palavras — a base do selo
  //  de registro e da cor do seletor, no cartão e no Lobby:
  //    sem   → sem campanha (mora só na conta até você registrar);
  //    nesta → registrada na campanha ABERTA agora (ao vivo);
  //    mesa  → registrada em OUTRA campanha (não a aberta);
  //    conta → selada só na conta (nunca publica em mesa).
  function estadoCampanha(f, salaId) {
    if (f.contaSo) return 'conta';
    if (!f.mesa) return 'sem';
    return (salaId && f.mesa === salaId) ? 'nesta' : 'mesa';
  }
  //  O SELETOR DE CAMPANHA, um só desenho usado no cartão da ficha e em cada
  //  linha do Lobby. É a oficialização do registro: escolher a campanha, ou
  //  "sem campanha", ou "🔒 só na conta". A cor sai do estado (ver o CSS
  //  .fi-selcamp--*). Move pela mesma mão nos dois lugares (moverCampanhaFicha).
  function selectCampanha(f, minhas, salaId, salaNome, souMembro) {
    const est = estadoCampanha(f, salaId);
    let ops = `<option value="__sem__"${est === 'sem' ? ' selected' : ''}>sem campanha</option>`;
    Object.keys(minhas || {}).forEach(cid => {
      ops += `<option value="${esc(cid)}"${f.mesa === cid && !f.contaSo ? ' selected' : ''}>${esc(minhas[cid] || cid)}</option>`;
    });
    //  A mesa em que você está AGORA (conectado e membro) sempre aparece,
    //  mesmo fora do seu índice pessoal. Sem isto, quem entrou por link
    //  direto (`?sala=…`, que conecta mas não grava o índice) não achava a
    //  própria mesa no seletor e não conseguia registrar a ficha nela —
    //  mesmo sendo jogador e podendo escrever ali (era o caso da Liriel).
    if (salaId && souMembro && salaId !== f.mesa && !(minhas || {})[salaId]) {
      ops += `<option value="${esc(salaId)}">${esc(salaNome || salaId)}</option>`;
    }
    //  Campanha que não está na sua lista (você saiu, ou é antiga): aparece
    //  assim mesmo, para a seleção não sumir.
    if (f.mesa && !f.contaSo && !(minhas || {})[f.mesa]) {
      ops += `<option value="${esc(f.mesa)}" selected>${esc(f.mesaNome || f.mesa)}</option>`;
    }
    ops += `<option value="__conta__"${est === 'conta' ? ' selected' : ''}>🔒 só na conta</option>`;
    return `<span class="fi-selcamp-wrap fi-selcamp--${est}">` +
      `<select class="fi-selcamp" data-acao="campanha-sel" data-id="${esc(f.id)}" aria-label="Campanha desta ficha">${ops}</select></span>`;
  }

  //  O CARTÃO DE CAMPANHA no topo da ficha — um SELO DE REGISTRO. O ponto
  //  (o selo de cera) diz o estado numa cor; o seletor oficializa; a legenda
  //  explica em uma linha. Enxuto: os três botões viraram um seletor só.
  function blocoCampanhaFicha(f) {
    const s = salaAtual();
    const est = estadoCampanha(f, s.id);
    const minhas = (window.GA_Mesa && window.GA_Mesa.minhasMesas && window.GA_Mesa.minhasMesas()) || {};
    const legenda = {
      sem:   'sem registro — escolha a campanha ao lado',
      nesta: 'registrada nesta mesa, ao vivo',
      mesa:  'registrada em outra campanha',
      conta: 'selada só na sua conta — nunca publica em mesa',
    }[est];
    const diverge = est === 'mesa' && s.id && s.souMembro;
    return `
      <div class="fi-campanha fi-campanha--${est}">
        <span class="fi-campanha-selo" aria-hidden="true"></span>
        <span class="fi-campanha-rot">Campanha</span>
        ${selectCampanha(f, minhas, s.id, s.nome, s.souMembro)}
        <span class="fi-campanha-leg">${legenda}${est === 'nesta' && foraDaMesa(f) ? ' · <b>⏸ não ativa</b>: o mestre a deixou fora das ferramentas dele, e nada muda para você' : ''}</span>
        ${diverge ? `<span class="fi-campanha-aviso">⚠ você está em «${esc(s.nome)}» — esta ficha não entra na lista dela até ser registrada aqui</span>` : ''}
      </div>`;
  }

  function fichasDaMesa() {
    const s = salaAtual();
    const saida = [];
    Object.keys(remotas).forEach(uid => {
      if (uid === meuUid) return;
      const m = remotas[uid] || {};
      Object.keys(m).forEach(id => {
        const fc = m[id];
        if (!fc || typeof fc !== 'object') return;
        //  Isolação: uma ficha marcada para OUTRA campanha não aparece na
        //  lista desta mesa (a órfã sem marca ainda aparece até ser tratada).
        //  Travada ("só na conta") não deveria nem estar aqui — mas se
        //  sobrou de antes desta trava existir, também não aparece.
        if (fc.contaSo) return;
        if (fc.mesa && s.id && fc.mesa !== s.id) return;
        saida.push({ uid: uid, ficha: fc });
      });
    });
    return saida;
  }
  // O nome de quem é dono, tirado da lista de membros da mesa; se ela
  // ainda não chegou, o `autor` que veio carimbado na própria ficha.
  function nomeDoDono(uid, ficha) {
    const est = window.GA_Mesa ? window.GA_Mesa.estado() : null;
    const m = est && est.membros && est.membros[uid];
    return (m && m.nome) || (ficha && ficha.autor) || 'alguém da mesa';
  }

  // As caixas de texto rico que viram cartão próprio, na ordem em que
  // aparecem. Magias e Inventário SAÍRAM daqui: viraram listas de
  // verdade (com espaços contados e busca na base de magias), e a caixa
  // livre de cada uma passou a morar dentro do cartão novo — o que
  // alguém já tinha escrito continua onde estava.
  const COMPRAS_MAX = 30;      // o mesmo fôlego do histórico de rolagens
  const XPLOG_MAX = 40;        // o caderno do XP: uma campanha inteira cabe
  //  O mini-log de PM (29/10/2026, pedido dele): "um MINI LOG de até 10
  //  habilidades usadas dos gastos em PM". Dez é o pedido, e dez é o
  //  tamanho certo: é o que cabe de olhada no meio de um combate sem
  //  virar um segundo histórico de rolagens.
  const PMLOG_MAX = 10;

  const BLOCOS = [
    { campo: 'racaOrigem',    titulo: '🌿 Habilidades de raça e origem',
      dica: 'O que a raça e a origem lhe deram — copie do livro ou escreva com suas palavras…' },
    { campo: 'classePoderes', titulo: '⚔ Habilidades de classe e poderes',
      dica: 'Habilidades de classe, poderes, capacidades de caminho…' },
    { campo: 'anotacoes',     titulo: '📜 Anotações',
      dica: 'História, aliados, contatos, dívidas, o que ficou pendente…' },
  ];
  // Ficaram no modelo (nada do que foi escrito se perde), mas são
  // desenhadas dentro dos cartões de Magias e Inventário — e, desde
  // 22/09/2026, no cartão ⚠ Complicações, que fica lá em cima.
  const BLOCOS_EMBUTIDOS = [
    { campo: 'magias',
      dica: 'Anotações de magia: o que você preparou hoje, aprimoramentos que costuma usar, truques…' },
    { campo: 'inventario',
      dica: 'Anotações do inventário: o que ficou na base, o que é de outro personagem, dívidas…' },
    { campo: 'complicacoes',
      dica: 'A complicação que você escolheu na criação — o nome e o que ela faz…' },
    { campo: 'complicacoesIdade',
      dica: 'Abatido, Catarata, Dedos Trêmulos, Gota… uma por faixa etária, e os efeitos se acumulam' },
  ];
  const TODOS_BLOCOS = BLOCOS.concat(BLOCOS_EMBUTIDOS);

  // ═══ AS CONTAS ════════════════════════════════════════════════════
  //  Todas saem do livro (Tormenta 20 — Edição Jogo do Ano). Nada disto
  //  é guardado: subir de nível é trocar um número, e a ficha inteira se
  //  acerta sozinha.

  // Nível de personagem é a soma dos níveis de classe (p. 40).
  function nivel(f) {
    const n = f.classes.reduce((s, c) => s + (c.nivel || 0), 0);
    return Math.max(1, n);
  }
  //  O CRU: só o atributo digitado, sem o temporário. É o que alimenta o
  //  PV e o PM máximos — os únicos que o temporário não pode mexer.
  function atrBase(f, chave) { return (f.atributos && f.atributos[chave]) || 0; }
  //  O EFETIVO: base + temporário. É este que quase tudo usa (perícias,
  //  Defesa, CD, ataque, testes), porque o bônus de combate soma em tudo
  //  o que o atributo faz — menos PV/PM. Ver atrBase() e atributosTemp.
  function atrTemp(f, chave) { return (f.atributosTemp && f.atributosTemp[chave]) || 0; }
  function atr(f, chave) { return atrBase(f, chave) + atrTemp(f, chave); }
  function temTemp(f) { return D.ATRIBUTOS.some(a => atrTemp(f, a.chave) !== 0); }
  // ── QUAL ATRIBUTO ENTRA ONDE ───────────────────────────────────
  //  A Defesa e cada perícia têm o atributo que o livro manda — e a
  //  ficha deixa trocar. Tudo passa por aqui, para que um campo em
  //  branco, uma ficha velha ou o lixo de outra versão do site caiam
  //  fora e a conta volte sozinha para o que está impresso.
  function ehAtributo(k) { return D.ATRIBUTOS.some(x => x.chave === k); }
  //  O da Defesa: Destreza (p. 106), salvo escolha desta ficha — que
  //  pode ser 'nenhum' (armadura pesada, p. 152: "você não aplica sua
  //  Destreza na Defesa"). O que não é nem uma coisa nem outra volta
  //  para a Destreza.
  function atributoDaDefesa(k) { return (ehAtributo(k) || k === 'nenhum') ? k : 'des'; }
  function atrDefesa(f) { return atributoDaDefesa(f.defesa && f.defesa.atributo); }
  //  O quanto ele soma: nada, quando é nenhum.
  function somaAtrDefesa(f) {
    const k = atrDefesa(f);
    return k === 'nenhum' ? 0 : atr(f, k);
  }
  //  O atributo do PV: Constituição (p. 40), salvo escolha desta ficha.
  //  Não tem 'nenhum' — o PV sempre soma ALGUM atributo por nível; quem
  //  não quiser nenhum põe 0 no atributo. O que não for atributo de
  //  verdade volta para 'con'. `conPv` é o valor CRU dele (sem o
  //  temporário), que é o que o PV e a conta por extenso usam.
  function atrDoPv(f) { return ehAtributo(f && f.pvAtr) ? f.pvAtr : 'con'; }
  function conPv(f) { return atrBase(f, atrDoPv(f)); }
  //  O de uma perícia: o da Tabela 2-1 (p. 115), salvo escolha desta
  //  linha. `e` é a entrada da perícia ou do ofício ({treinada, outros,
  //  atr}) — Ofício tem uma por especialidade, e cada uma escolhe a sua.
  function atrPericia(P, e) {
    return (e && ehAtributo(e.atr)) ? e.atr : (P ? P.atr : 'des');
  }
  //  Esta linha saiu do que o livro imprime? É o que acende a marca na
  //  tela e o que põe o atributo no nome da rolagem que vai para a mesa.
  function trocouAtr(P, e) { return !!P && atrPericia(P, e) !== P.atr; }

  //  O PV de cada nível depois do 1º: "Some sua Constituição aos PV que ganha
  //  por nível (mas você sempre ganha pelo menos 1 PV ao subir de nível)" —
  //  p. 34. Sem o mínimo, um arcanista (2 por nível) com Con −2 não ganhava nada.
  function pvDoNivel(C, con) { return Math.max(1, C.pvNivel + con); }
  function pvDoNivelTxt(C, con) { return C.pvNivel + con >= 1 ? '(' + C.pvNivel + sinalCon(con) + ')' : '1 (o mínimo)'; }
  // PV: a PRIMEIRA classe dá o PV inicial dela; o primeiro nível de uma
  // classe nova dá PV de nível subsequente, não do 1º (p. 40).
  function pvMax(f) {
    const con = conPv(f);   // o CRU do atributo escolhido (Con por padrão): temporário não dá PV
    let total = 0;
    f.classes.forEach((c, i) => {
      const C = D.classe(c.classe);
      const n = c.nivel || 0;
      if (!C || n <= 0) return;
      total += (i === 0)
        ? C.pvBase + con + (n - 1) * pvDoNivel(C, con)
        : n * pvDoNivel(C, con);
    });
    return total + (f.pv.outros || 0) + somaAuto(autoDe(f, 'pv'));
  }
  function pmMax(f) {
    let total = 0;
    f.classes.forEach(c => {
      const C = D.classe(c.classe);
      if (C) total += Math.max(0, c.nivel || 0) * C.pmNivel;
    });
    atributosDoPm(f).forEach(x => { total += atrBase(f, x.atr); });   // o CRU: temporário não dá PM
    return total + (f.pm.outros || 0) + somaAuto(autoDe(f, 'pm'));
  }
  // ── O ATRIBUTO-CHAVE DE CADA CLASSE ─────────────────────────────
  //  "Seu atributo-chave para lançar magias é definido pelo seu Caminho
  //  (veja acima) e você soma seu atributo-chave no seu total de PM"
  //  (arcanista, p. 37) — e cada classe conjuradora tem uma frase igual a
  //  essa. Qual atributo é esse está na tabela das classes (`pmAtr`),
  //  menos no arcanista, onde ele vem do CAMINHO: Bruxo e Mago,
  //  Inteligência; Feiticeiro, Carisma.
  //  SEM Caminho escolhido a ficha cai no atributo das CDs — que é o que
  //  ela fazia para TODO arcanista até 01/11/2026, e era um defeito
  //  silencioso: num frade/arcanista o total de PM subia ou descia
  //  conforme o campo "Atributo das duas CDs", que não tem nada a ver com
  //  o Caminho. Com Sab ali, o arcanista repetia a Sabedoria do frade e a
  //  ficha somava UM atributo; com Int, somava DOIS. Agora quem decide é
  //  o Caminho, e a queda no campo das CDs só vale para ficha velha.
  function atrChaveDaClasse(f, c) {
    const C = D.classe(c && c.classe);
    if (!C || !C.pmAtr) return '';
    //  A TROCA À MÃO (eiradaan, Tradição Perdida…) só se aplica a classe
    //  que JÁ soma um atributo no PM — ela diz QUAL, nunca liga a soma
    //  numa classe que não conjura. Por isso o atalho fica aqui, depois
    //  do `!C.pmAtr` que já barrou o guerreiro, e antes do automático.
    if (c && D.ATRIBUTOS.some(a => a.chave === c.pmAtr)) return c.pmAtr;
    if (C.pmAtr !== 'chave') return C.pmAtr;
    const cam = D.caminho(c && c.caminho);
    return cam ? cam.atr : f.cdAtributo;
  }
  //  O atributo AUTOMÁTICO da classe (sem a troca à mão): é o que o
  //  seletor de troca mostra entre parênteses, e o que a conta compara
  //  para saber se a linha saiu do padrão.
  function atrChaveAutoDaClasse(f, c) {
    const C = D.classe(c && c.classe);
    if (!C || !C.pmAtr) return '';
    if (C.pmAtr !== 'chave') return C.pmAtr;
    const cam = D.caminho(c && c.caminho);
    return cam ? cam.atr : f.cdAtributo;
  }

  // ── O ATRIBUTO QUE VAI PARA O PM ─────────────────────────────────
  //  Toda classe que lança magia soma o atributo-chave DELA no total de
  //  PM (e o paladino, pelo Abençoado) — ver `pmAtr` no ficha-data.js.
  //  O MESMO atributo entra UMA vez só, por mais classes que o dêem:
  //  "O valor de um mesmo atributo não se acumula em características do
  //  personagem. Ou seja, um clérigo/druida não soma duas vezes sua
  //  Sabedoria nos pontos de mana" (p. 226).
  //  ATRIBUTOS DIFERENTES SOMAM OS DOIS. Ele perguntou isso em
  //  01/11/2026 ("sou frade e arcanista está somando os atributos de PM
  //  total… pode fazer isso? acho que não"): pode. A regra da p. 226 é
  //  sobre o atributo, não sobre a habilidade — se fosse sobre a
  //  habilidade, o exemplo do clérigo/druida não teria o que explicar. E
  //  o quadro "Acumulando Efeitos", na mesma página, deixa habilidades de
  //  classes diferentes acumularem ("o bônus na Defesa da Pele de Ferro
  //  do bárbaro acumula com o bônus na Defesa da Esquiva Sagaz do
  //  bucaneiro"). Uma mesa que leia ao contrário desconta em ＋ PM máximo,
  //  que aceita número negativo — e a conta por extenso do cartão Vida &
  //  Mana diz, atributo por atributo, de qual classe vem cada parcela.
  function atributosDoPm(f) {
    const vistos = {}, saida = [];
    f.classes.forEach(c => {
      const C = D.classe(c.classe);
      if (!C || !(c.nivel > 0)) return;
      const k = atrChaveDaClasse(f, c);
      if (!k || vistos[k]) return;
      vistos[k] = true;
      const auto = atrChaveAutoDaClasse(f, c);
      const trocado = !!(c.pmAtr && c.pmAtr === k && k !== auto);
      saida.push({ atr: k, classe: C, caminho: D.caminho(c.caminho),
        trocado, auto, de: trocado ? String(c.pmAtrDe || '') : '' });
    });
    return saida;
  }
  // Defesa = 10 + Destreza + armadura + escudo (p. 106) — e "Destreza"
  // é o padrão, não uma amarra: quem escolheu outro atributo na ficha
  // soma o dele, quem escolheu nenhum não soma atributo, e a conta por
  // extenso diz qual foi.
  function somaFontesDefesa(f) {
    return ((f.defesa && f.defesa.fontes) || []).reduce((s, x) => s + (x.ativo === false ? 0 : valorFonteDefesa(f, x).v), 0);
  }
  //  ── A FONTE QUE SOMA UM ATRIBUTO (08/12/2026, pedido dele) ──────────
  //  Casca Grossa (p. 77): "soma sua Constituição na Defesa, limitado pelo
  //  seu nível e apenas se não estiver usando armadura pesada. Além disso,
  //  no 7º nível, e a cada quatro níveis, você recebe +1 na Defesa."
  //   · "seu nível" = o de PERSONAGEM (p. 35); o "7º nível" da escada é o da
  //     CLASSE (é a tabela da classe que o dá);
  //   · o "Além disso" deixa a escada FORA da amarra da armadura — quem lê
  //     diferente liga o `armTudo` na linha;
  //   · o temporário soma (é o atributo do momento), salvo o ⏱ desligado.
  //  Devolve a conta inteira, para a linha e o ⓘ explicarem o número.
  function valorFonteDefesa(f, x) {
    const a = x && x.auto;
    if (!a) return { v: (x && x.valor) || 0 };
    const pa = pecaDefesa(f, 'armadura');
    const vestida = !!(pa.ativo && (pa.nome.trim() || pa.defesa));
    const pesada = vestida && armaduraPesada(f);
    let bloq = '';
    if (a.arm === 'sem-pesada' && pesada) bloq = 'armadura pesada vestida' + (pa.nome ? ' (' + pa.nome + ')' : '');
    else if (a.arm === 'sem-armadura' && vestida) bloq = 'armadura vestida' + (pa.nome ? ' (' + pa.nome + ')' : '');
    else if (a.arm === 'so-pesada' && !pesada) bloq = 'sem armadura pesada vestida';
    const cru = a.temp ? atr(f, a.atr) : atrBase(f, a.atr);
    let atrV = a.min ? Math.max(a.min, cru) : cru;
    const lim = a.lim === 'nivel' ? nivel(f) : null;
    const limitou = lim != null && atrV > lim;
    if (limitou) atrV = lim;
    let esc = 0, nc = 0, classeEsc = '';
    if (a.escada) {
      a.escada.classes.forEach(k => { const n = nivelNaClasse(f, k); if (n > nc) { nc = n; classeEsc = k; } });
      if (nc >= a.escada.ini) esc = 1 + Math.floor((nc - a.escada.ini) / a.escada.cada);
    }
    const v = (bloq ? 0 : atrV) + (bloq && a.armTudo ? 0 : esc);
    return { v, atrV, cru, limitou, lim, esc, nc, classeEsc, bloq };
  }
  //  A conta da fonte automática por extenso: "Con +6 → limitado ao nível 5
  //  · +1 (Lutador 7º) · ⛔ armadura pesada: o Con não soma".
  function contaFonteDefesa(f, x) {
    const a = x && x.auto;
    if (!a) return '';
    const r = valorFonteDefesa(f, x), C = r.classeEsc && D.classe(r.classeEsc);
    const p = [atrCurto(a.atr) + ' ' + sinal(r.cru) + (a.temp ? '' : ' (sem o temporário)') +
      (a.min && r.cru < a.min ? ' → mínimo ' + sinal(a.min) : '') +
      (r.limitou ? ' → limitado ao nível (' + r.lim + ')' : a.lim ? ' (limite: nível ' + r.lim + ')' : '')];
    if (a.escada) p.push(r.esc ? sinal(r.esc) + ' (' + (C ? C.nome : 'classe') + ' ' + r.nc + 'º)'
      : 'a escada começa no ' + a.escada.ini + 'º nível de ' + a.escada.classes.map(k => (D.classe(k) || {}).nome || k).join('/'));
    if (r.bloq) p.push('⛔ ' + r.bloq + ': ' + (a.armTudo || !r.esc ? 'não soma' : 'o ' + atrCurto(a.atr) + ' não soma'));
    return p.join(' · ');
  }
  //  ⚖ A ARMADURA PESADA (p. 152). A peça diz à mão (o ⚖ dela); sem isso,
  //  o nome manda: começa com o nome de uma pesada do catálogo do livro
  //  ("Armadura completa espinhosa" é completa) ou é uma pesada que o
  //  catálogo não tem (a Armadura do Devorador, Ameaças de Arton p. 62).
  const PESADAS_FORA = ['armadura do devorador'];
  let _pesadas = null;
  function pesadaPeloNome(nome) {
    const n = window.GA_semAcento ? window.GA_semAcento(String(nome || '').trim()) : String(nome || '').trim().toLowerCase();
    if (!n) return false;
    if (!_pesadas) {
      const cat = catalogoDaLoja();
      if (!cat.length) return PESADAS_FORA.some(p => n.indexOf(p) === 0);
      _pesadas = cat.filter(c => c.kind === 'armor' && /pesad/i.test(c.categoria || ''))
        .map(c => window.GA_semAcento ? window.GA_semAcento(c.nome) : c.nome.toLowerCase()).concat(PESADAS_FORA);
    }
    return _pesadas.some(p => n.indexOf(p) === 0);
  }
  function armaduraPesada(f) {
    const p = pecaDefesa(f, 'armadura');
    return p.pesada === true || p.pesada === false ? p.pesada : pesadaPeloNome(p.nome);
  }
  //  A peça (armadura ou escudo) de uma ficha, sempre com os campos
  //  completos — uma ficha que chegou da mesa pode vir sem ela.
  function pecaDefesa(f, k) {
    return (f.equipDefesa && f.equipDefesa[k]) ||
      { nome: '', defesa: 0, penalidade: 0, ativo: true, notas: '', aberto: false };
  }
  //  Só conta o que está vestido / na mão: é esse o pedido do escudo. A
  //  peça DESTRUÍDA não dá benefício nenhum (Ameaças de Arton p. 375).
  function defesaDasPecas(f) {
    const a = pecaDefesa(f, 'armadura'), e = pecaDefesa(f, 'escudo');
    return (a.ativo && !pecaDestruida(f, 'armadura') ? a.defesa : 0) +
           (e.ativo && !pecaDestruida(f, 'escudo') ? e.defesa : 0);
  }
  //  A penalidade de armadura que vale AGORA: a da armadura vestida,
  //  a do escudo empunhado, e o que o jogador tenha somado à mão.
  //  Cai em Acrobacia, Furtividade e Ladinagem (as três com `armadura`
  //  marcada na tabela de perícias).
  function penalidadeArmadura(f) {
    const a = pecaDefesa(f, 'armadura'), e = pecaDefesa(f, 'escudo');
    return (a.ativo ? a.penalidade : 0) + (e.ativo ? e.penalidade : 0) +
           Math.abs((f.defesa && f.defesa.penalidade) || 0) +
           Math.max(0, somaAuto(autoDe(f, 'penArm')));   // ⚡ as peças do golem, do yidishan
  }

  // ══ 🛡 O ITEM COMO OBJETO: PV, RD E AVARIA (09/12/2026, ideia 29) ═══════
  //  Pedido dele: o jogador precisa saber quantos PV e quanta RD têm a
  //  espada, o escudo e a armadura, porque criatura e magia quebram item.
  //  · Tabela 5-4 (Tormenta20 p. 239): RD e PV pelo tipo do item. O livro
  //    dá um exemplo por linha (a machadinha é o de arma leve de madeira);
  //    o resto a ficha adivinha pelo catálogo da Loja, e o 🛡 troca.
  //  · Item mágico PERMANENTE (p. 334): +10/+20/+40 em PV e RD para menor/
  //    médio/maior (1/2/3 encantos), e testes de resistência próprios de
  //    +5/+10/+20.
  //  · Acerto no item: o dano menos a RD; com 0 PV, destruído (p. 239).
  //  · Avariado e destruído (Ameaças de Arton p. 375): avariado dá −5 nos
  //    testes com a arma ou ferramenta e −5 na Defesa com a armadura ou o
  //    escudo; avariar de novo destrói; destruído não dá benefício nenhum.
  //  · 🏠 regra da casa "metade dos PV" (⚖ Regras da mesa; aprovada por ele
  //    em 09/12, nasce desligada): metade dos PV ou menos = avariado.
  //  Melhoria e material NÃO mexem no PV/RD do item (a RD do adamante é de
  //  quem veste); o que o livro não cobre vai no ± ajuste, com a fonte.
  //  ideia 31 (09/12/2026, "vida em todos os itens"): a MESMA tabela tem, em
  //  cima, os objetos gerais — com tamanho e a Defesa do objeto solto. As
  //  três "peças" (análogas) não são linhas do livro: repetem os números de
  //  uma arma da tabela para o que tem o corpo dela (varinha, cajado, cetro).
  const OBJETOS = {
    'arma-leve-madeira':  { rot: 'Arma leve de madeira',         ex: 'machadinha',   rd: 5,  pv: 2,  cat: 'arma' },
    'arma-1mao-madeira':  { rot: 'Arma de uma mão de madeira',   ex: 'clava',        rd: 5,  pv: 5,  cat: 'arma' },
    'arma-2maos-madeira': { rot: 'Arma de duas mãos de madeira', ex: 'bordão',       rd: 5,  pv: 10, cat: 'arma' },
    'arma-leve-metal':    { rot: 'Arma leve de metal',           ex: 'adaga',        rd: 10, pv: 2,  cat: 'arma' },
    'arma-1mao-metal':    { rot: 'Arma de uma mão de metal',     ex: 'espada longa', rd: 10, pv: 5,  cat: 'arma' },
    'arma-2maos-metal':   { rot: 'Arma de duas mãos de metal',   ex: 'montante',     rd: 10, pv: 10, cat: 'arma' },
    'escudo-leve':        { rot: 'Escudo leve',                  ex: '',             rd: 5,  pv: 10, cat: 'escudo' },
    'escudo-pesado':      { rot: 'Escudo pesado',                ex: '',             rd: 10, pv: 20, cat: 'escudo' },
    'armadura-leve':      { rot: 'Armadura leve',                ex: '',             rd: 5,  pv: 20, cat: 'armadura' },
    'armadura-pesada':    { rot: 'Armadura pesada',              ex: '',             rd: 10, pv: 40, cat: 'armadura' },
    'pergaminho':      { rot: 'Pergaminho',       ex: '', tam: 'Minúsculo', def: 15, rd: 0,  pv: 1,   cat: 'objeto' },
    'corda':           { rot: 'Corda',            ex: '', tam: 'Minúsculo', def: 15, rd: 0,  pv: 2,   cat: 'objeto' },
    'corrente':        { rot: 'Corrente',         ex: '', tam: 'Minúsculo', def: 15, rd: 10, pv: 2,   cat: 'objeto' },
    'cadeira':         { rot: 'Cadeira',          ex: '', tam: 'Pequeno',   def: 12, rd: 5,  pv: 5,   cat: 'objeto' },
    'barril':          { rot: 'Barril',           ex: '', tam: 'Médio',     def: 10, rd: 5,  pv: 10,  cat: 'objeto' },
    'porta-madeira':   { rot: 'Porta de madeira', ex: '', tam: 'Grande',    def: 8,  rd: 5,  pv: 20,  cat: 'objeto' },
    'porta-pedra':     { rot: 'Porta de pedra',   ex: '', tam: 'Grande',    def: 8,  rd: 8,  pv: 100, cat: 'objeto' },
    'porta-ferro':     { rot: 'Porta de ferro',   ex: '', tam: 'Grande',    def: 8,  rd: 10, pv: 100, cat: 'objeto' },
    'carroca':         { rot: 'Carroça',          ex: '', tam: 'Grande',    def: 8,  rd: 5,  pv: 50,  cat: 'objeto' },
    'casebre':         { rot: 'Casebre',          ex: '', tam: 'Enorme',    def: 5,  rd: 5,  pv: 100, cat: 'objeto' },
    'celeiro':         { rot: 'Celeiro',          ex: '', tam: 'Colossal',  def: 0,  rd: 5,  pv: 200, cat: 'objeto' },
    'madeira-pequena': { rot: 'Peça pequena de madeira ou osso', como: 'machadinha',   ex: 'varinha, flauta, tocha', rd: 5,  pv: 2,  cat: 'objeto', analoga: true },
    'madeira-longa':   { rot: 'Peça longa de madeira',           como: 'bordão',       ex: 'cajado, vara, estandarte', rd: 5,  pv: 10, cat: 'objeto', analoga: true },
    'metal-medio':     { rot: 'Peça de metal',                   como: 'espada longa', ex: 'cetro, elmo',           rd: 10, pv: 5,  cat: 'objeto', analoga: true },
  };
  const ehDeCombate = b => !!b && (b.cat === 'arma' || b.cat === 'armadura' || b.cat === 'escudo');
  //  "parecido com …": o exemplo do livro por trás do tipo
  const comoDoTipo = t => { const b = OBJETOS[t]; return !b ? '' : b.como || (ehDeCombate(b) && b.ex) || b.rot.toLowerCase(); };
  //  A nota da Tabela 5-4: os PV de arma, armadura e escudo valem para o
  //  tamanho comum; ÷2 no item reduzido, ×2 no aumentado, ×5 no gigante
  //  (o tamanho das armas: Tormenta20 p. 106). Arredonda para baixo.
  const TAM_ITEM = {
    reduzido:  { rot: 'reduzido (de criatura Minúscula): PV ÷ 2', f: 0.5, conta: '÷ 2', curto: 'reduzido' },
    aumentado: { rot: 'aumentado (de criatura Grande ou Enorme): PV × 2', f: 2, conta: '× 2', curto: 'aumentado' },
    gigante:   { rot: 'gigante (de criatura Colossal): PV × 5', f: 5, conta: '× 5', curto: 'gigante' },
  };
  const OBJ_MAGICO = {
    menor: { rot: 'menor', n: 1, pv: 10, rd: 10, res: 5 },
    medio: { rot: 'médio', n: 2, pv: 20, rd: 20, res: 10 },
    maior: { rot: 'maior', n: 3, pv: 40, rd: 40, res: 20 },
  };
  //  ⚒ (ideia 30) o que o item é, para fabricar: as categorias da 🔨 Criação
  //  de Itens, com a CD base de cada uma (Tormenta20 p. 122), e o escudo à
  //  parte, porque ele tem melhorias e encantos próprios. A família diz a
  //  tabela de melhorias do 🎁, a de encantos e o Ofício que fabrica (p. 121).
  const GRUPO_MEL = {
    'arma-simples':    { rot: 'Arma simples',                     fam: 'arma',       cd: 15 },
    'arma':            { rot: 'Arma marcial, exótica ou de fogo', fam: 'arma',       cd: 20 },
    'municao':         { rot: 'Munição (pacote)',                 fam: 'arma',       cd: 15 },
    'armadura':        { rot: 'Armadura leve',                    fam: 'armadura',   cd: 15 },
    'armadura-pesada': { rot: 'Armadura pesada',                  fam: 'armadura',   cd: 20 },
    'escudo':          { rot: 'Escudo',                           fam: 'escudo',     cd: 15 },
    'esoterico':       { rot: 'Esotérico',                        fam: 'esoterico',  cd: 20 },
    'ferramenta':      { rot: 'Ferramenta ou instrumento',        fam: 'ferramenta', cd: 20 },
    'vestuario':       { rot: 'Vestuário',                        fam: 'vestuario',  cd: 20 },
  };
  const FAMILIA_MEL = {
    arma:       { tab: 'Arma',       enc: 'arma',      oficio: 'armeiro' },
    armadura:   { tab: 'Armadura',   enc: 'armadura',  oficio: 'armeiro' },
    escudo:     { tab: 'Armadura',   enc: 'escudo',    oficio: 'armeiro' },
    esoterico:  { tab: 'Esotérico',  enc: 'esoterico', oficio: 'artesão' },
    ferramenta: { tab: 'Ferramenta', enc: '',          oficio: 'artesão' },
    vestuario:  { tab: 'Ferramenta', enc: '',          oficio: 'alfaiate' },
  };
  const MAX_MELHORIAS = 4, MAX_VAGAS_ENCANTO = 3;
  const MAG_POR_VAGAS = ['', 'menor', 'medio', 'maior'];
  //  As armas do catálogo cujo corpo é de madeira; o resto é metal. A
  //  machadinha está aqui porque é o exemplo do próprio livro.
  const ARMAS_DE_MADEIRA = ['machadinha', 'clava', 'bordao', 'porrete', 'tacape', 'bastao ludico', 'azagaia', 'lanca',
    'lanca montada', 'lanca de justa', 'pique', 'zarabatana', 'arco curto', 'arco longo', 'arco montado', 'arco de guerra'];
  //  O que se grava é só o que alguém mexeu; o resto a ficha calcula.
  function normObjeto(o) {
    if (!o || typeof o !== 'object') return null;
    const n = v => { const x = Math.round(+v || 0); return isFinite(x) ? x : 0; };
    const lim = (v, a, b) => Math.max(a, Math.min(b, n(v)));
    const r = {};
    if (OBJETOS[o.tipo] || o.tipo === 'outro' || o.tipo === 'nao') r.tipo = o.tipo;
    if (o.tipo === 'outro') { r.pv = lim(o.pv, 0, 9999); r.rd = lim(o.rd, 0, 999); }
    if (OBJ_MAGICO[o.mag]) r.mag = o.mag;
    if (TAM_ITEM[o.tam]) r.tam = o.tam;
    if (lim(o.dano, 0, 99999)) r.dano = lim(o.dano, 0, 99999);
    if (o.estado === 'avariado' || o.estado === 'destruido') r.estado = o.estado;
    if (n(o.ajPv)) r.ajPv = lim(o.ajPv, -9999, 9999);
    if (n(o.ajRd)) r.ajRd = lim(o.ajRd, -999, 999);
    if (String(o.ajDe || '').trim()) r.ajDe = String(o.ajDe).trim().slice(0, 80);
    if (o.indestrutivel === true) r.indestrutivel = true;
    if (typeof o.preco === 'number' && isFinite(o.preco) && o.preco >= 0) r.preco = Math.round(o.preco * 100) / 100;
    //  ⚒ (ideia 30): as melhorias (o material conta como uma), o material,
    //  os encantos e o grupo escolhido à mão; os nomes, sem repetir
    const nomes = (v, max) => (Array.isArray(v) ? v : []).map(x => String(x == null ? '' : x).trim().slice(0, 60))
      .filter((x, i, a) => x && a.indexOf(x) === i).slice(0, max);
    const melh = nomes(o.melh, MAX_MELHORIAS), enc = nomes(o.enc, MAX_VAGAS_ENCANTO);
    if (melh.length) r.melh = melh;
    if (String(o.mat || '').trim()) r.mat = String(o.mat).trim().slice(0, 60);
    if (enc.length) r.enc = enc;
    if (GRUPO_MEL[o.grupo] || o.grupo === 'nao') r.grupo = o.grupo;
    return Object.keys(r).length ? r : null;
  }
  //  O tipo da Tabela 5-4 que o NOME diz → { tipo, base, preco, categoria, por }.
  //  · por 'catalogo': arma, armadura ou escudo do catálogo da Loja, pelo
  //    nome de catálogo mais comprido com que o do item começa ("Escudo
  //    pesado de adamante" é escudo pesado).
  //  · 'nao': animal, montaria e serviço da Loja não são objeto (sem PV).
  //  · 'categoria': o resto do catálogo (munição em pacote também), pelas
  //    palavras do nome e, sem elas, pela categoria da Loja.
  //  · 'nome': escrito à mão, pelas palavras do nome. 'padrao': nada bateu,
  //    vale a corda — o que mais há numa mochila — marcado "confira".
  //  O "parecido com" é PALPITE nosso (decisão dele, 09/12/2026, ideia 31):
  //  o livro dá exemplos de objeto, não uma regra para todo item.
  //  As palavras, sem acento. Em português o substantivo vem na frente
  //  ("Bandoleira de poções" é couro, não frasco): vale a palavra que
  //  aparece PRIMEIRO no nome; no empate, a primeira da lista.
  const PALPITE_PALAVRAS = [
    ['porta-ferro',        /\bporta de ferro\b/],
    ['porta-pedra',        /\bporta de pedra\b/],
    ['porta-madeira',      /\bporta\b/],
    ['carroca',            /\b(carroca|carruagem|charrete|barco|bote|canoa|jangada|treno)\b/],
    ['casebre',            /\b(casebre|cabana|choupana|barraco)\b/],
    ['celeiro',            /\bceleiro\b/],
    ['barril',             /\b(barril|barrica|tonel|bau|caixa|caixote|engradado|cesto|arca|mesa|armario)\b/],
    ['cadeira',            /\b(cadeira|banco|banquinho|alaude|violino|viola|lira|citara|harpa|pandeiro|tambor|tamborete|gaita|cornamusa|marionetes?|instrumentos?|estojo|maleta|cavalete)\b/],
    ['madeira-longa',      /\b(cajado|bastao|vara|bengala|baculo|estandarte|bandeira|flamula|remo|vassoura|pa|enxada|ancinho|escada)\b/],
    ['metal-medio',        /\b(cetro|elmo|capacete)\b/],
    ['corrente',           /\b(correntes?|algemas?|gazuas?|pe de cabra|arpeu|cadeado|chaves?|aneis|anel|colar|amuletos?|medalhao|medalhas?|pingente|brincos?|bracelete|pulseira|coroa|tiara|diadema|ankh|sinos?|sineta|espelho|lampiao|lanterna|panela|caldeirao|chaleira|manopla|luneta|bussola|astrolabio|compasso|moedas?|balas?|estrepes|sinete|calice|turibulo|ostensorio|aspersorio|condecoracao|insignia|emblema|broche|pedras?|seixos?|piercing|rondel|estribos|trombeta|clarim|corneta|molas?|mecanismo|engrenagens?|ferradura|pregos|anzol|agulhas?|tesoura|alicate|simbolo)\b/],
    ['madeira-pequena',    /\b(varinha|flauta|apito|cachimbo|dados|totem|idolo|estatueta|flechas?|virotes?|dardos?|costela|dedo|ossos?|dentes?|garras?|chifre|tocha|abaco|prancheta|ferula|colher|caneca|tigela|pente|contas|rosario)\b/],
    ['pergaminho',         /\b(pergaminhos?|papel|papeis|livros?|tomos?|grimorio|diario|caderno|mapas?|cartas?|baralho|panfleto|folheto|diagrama|texto|partitura|pocao|pocoes|frascos?|garrafas?|ampola|orbe|velas?|ampulheta|lupa|lentes?|oculos|monoculo|taca|xicara|bule|aparelho de cha|jarra|jarro|pote)\b/],
    ['pergaminho', /\b(agua|oleo|tinta|acido|elixir|essencia|balsamo|veneno|pecanha|incenso|ervas?|po|sal|mel|racao|racoes|comida|refeicao|sopa|pao|queijo|carne|frutas?|vinho|cerveja|hidromel|licor|sidra|grogue|bebida|perfume|unguento|pomada|cosmetico|bombas?|granada)\b/, 'conteudo'],
    ['corda',              /\b(cordas?|mochila|saco|sacola|bolsas?|algibeira|alforje|aljava|bainha|barraca|tenda|capa|manto|roupas?|vestes?|traje|camisa|calcas?|botas?|sapatos?|sandalias?|luvas?|chapeu|gorro|capuz|bandana|cinto|bandoleira|cobertor|lencol|rede|pano|tecido|andrajos|farrapos|sela|arreios|ornamento|enfeite|pluma|penas|estola|tunica|robe|avental|mascara|peruca|organizador|carteira|cantil|odre|fitas?|faixa|tapete)\b/],
    //  arma e proteção escritas à mão ("Faca de cozinha", "Escudo do avô")
    ['arma-leve-metal',    /\b(faca|facas|punhal|canivete|navalha|estilete|bisturi)\b/],
    ['arma-1mao-metal',    /\b(espada|sabre|machado|martelo|picareta)\b/],
    ['arma-1mao-madeira',  /\b(lanca|clava|porrete)\b/],
    ['arma-2maos-madeira', /\barco\b/],
    ['escudo-leve',        /\b(escudo|broquel)\b/],
    ['armadura-leve',      /\b(armadura|gibao|couraca|colete)\b/],
  ];
  //  O material escrito no nome corrige a família ("Luva de ferro" é metal,
  //  "Garrafa de couro" é macia); o CONTEÚDO não ("Pó de ouro" segue pó).
  //  Na arma, decide só madeira × metal; na armadura e no escudo, nada.
  const PALPITE_MATERIAL = [
    ['metal',   /\b(ferro|aco|metal|metalic[ao]s?|prata|ouro|cobre|bronze|latao|estanho|chumbo|mitral|adamante)\b/],
    ['madeira', /\b(madeira|carvalho|pinho|bambu|vime)\b/],
    ['macio',   /\b(couro|pano|tecido|seda|linho|la|lona|pele|peles|pelica|camurca|algodao|feltro)\b/],
    ['fragil',  /\b(vidro|cristal|cristalin[ao]|porcelana|ceramica|barro|argila|papel)\b/],
  ];
  const DO_MATERIAL = { metal: 'corrente', madeira: 'madeira-pequena', macio: 'corda', fragil: 'pergaminho' };
  const familiaDo = t => /^arma-|^escudo|^armadura/.test(t) ? 'combate' : /metal|corrente|ferro/.test(t) ? 'metal'
    : t === 'corda' ? 'macio' : t === 'pergaminho' ? 'fragil' : t === 'porta-pedra' ? 'pedra' : 'madeira';
  function palpitePalavras(n) {
    let ach = null;
    PALPITE_PALAVRAS.forEach(p => {
      const m = p[1].exec(n);
      if (m && (!ach || m.index < ach.i)) ach = { tipo: p[0], i: m.index, conteudo: p[2] === 'conteudo' };
    });
    const mat = PALPITE_MATERIAL.find(p => p[1].test(n));
    if (!ach) return mat ? DO_MATERIAL[mat[0]] : '';
    if (!mat || ach.conteudo) return ach.tipo;
    const fam = familiaDo(ach.tipo);
    if (fam === 'combate') return /^arma-/.test(ach.tipo) && (mat[0] === 'metal' || mat[0] === 'madeira')
      ? ach.tipo.replace(/-(madeira|metal)$/, '-' + mat[0]) : ach.tipo;
    return fam === mat[0] ? ach.tipo : DO_MATERIAL[mat[0]];
  }
  //  categoria da Loja → palpite quando o nome não diz; `fixo`: a categoria
  //  manda e as palavras nem contam (todo alquímico é frasco ou saquinho)
  const PALPITE_CATEGORIA = [
    [/^alquimicos/, 'pergaminho', true],
    [/^alimentacao/, 'pergaminho', true],
    [/^aparatos/, 'corrente', true],
    [/^instrumentos musicais/, 'cadeira'],
    [/^vestuario/, 'corda'],
    [/^ferramentas/, 'cadeira'],
    [/^esotericos/, 'madeira-pequena'],
    [/^animais/, 'corda'],
    [/^equipamento de aventura/, 'corda'],
  ];
  let _naoObjetos = null;
  function naoObjetos() {
    //  os animais, as montarias e os serviços que a Loja vende
    //  (animais-data.js e servicos-data.js); o "Item de montaria" — alforje,
    //  sela — é objeto. A página sem os dois só perde esse palpite.
    if (_naoObjetos) return _naoObjetos;
    const k = new Set();
    (window.ANIMAIS_COMPRA || []).filter(a => a && /^(animal|montaria|servi)/i.test(a.tipo || '')).forEach(a => k.add(semAcento(a.nome || '').trim()));
    (window.GA_SERVICOS || []).forEach(b => (b.secoes || []).forEach(x => (x.itens || []).forEach(i => k.add(semAcento(i.nome || '').trim()))));
    if (k.size) _naoObjetos = k;
    return k;
  }
  const _tipoPorNome = new Map();
  function tipoObjetoPeloNome(nome) {
    const n = semAcento(String(nome || '')).replace(/\s+/g, ' ').trim();
    if (!n) return null;
    if (_tipoPorNome.has(n)) return _tipoPorNome.get(n);
    const cat = catalogoDaLoja();
    if (!cat.length) return null;         // o catálogo ainda não chegou: não guarda o "nada"
    //  o nome de catálogo mais comprido com que o do item começa — de
    //  qualquer tipo: a "Rede de almas" (esotérico) não é a rede (arma)
    let ach = null;
    cat.forEach(c => {
      const cn = semAcento(c.nome).replace(/\s+/g, ' ').trim();
      if ((n === cn || n.indexOf(cn + ' ') === 0) && (!ach || cn.length > ach.cn.length)) ach = { c, cn };
    });
    const preco = c => (c.s && typeof c.s.preco === 'number' ? c.s.preco : null);
    const pacote = ach && /\(\s*\d+\s*\)/.test(ach.cn);
    let r = null;
    if (ach && (ach.c.kind === 'weapon' || ach.c.kind === 'armor') && !pacote) {
      const c = ach.c, k = c.categoria || '', s = c.s || {};
      const tipo = c.kind === 'armor'
        ? (/escudo/i.test(k) ? ((parseInt(s.bonus, 10) || 0) >= 2 ? 'escudo-pesado' : 'escudo-leve')
                             : /pesad/i.test(k) ? 'armadura-pesada' : 'armadura-leve')
        : 'arma-' + (/leve/i.test(k) ? 'leve' : /duas/i.test(k) ? '2maos' : '1mao') + '-' +
          (ARMAS_DE_MADEIRA.indexOf(ach.cn) >= 0 ? 'madeira' : 'metal');
      r = { tipo, base: c.nome, preco: preco(c), categoria: k, por: 'catalogo' };
    } else if (naoObjetos().has(n)) {
      r = { tipo: 'nao', base: '', preco: null, categoria: '', por: 'nao' };
    } else if (ach) {
      const c = ach.c, kc = semAcento(c.categoria || '');
      const pc = PALPITE_CATEGORIA.find(x => x[0].test(kc));
      //  a armadura do cavalo é armadura (de quem a veste: o animal)
      const montaria = /^armadura de montaria pesada|^caparazao/.test(ach.cn) ? 'armadura-pesada'
        : /^armadura de montaria/.test(ach.cn) ? 'armadura-leve' : '';
      const tipo = montaria || (pc && pc[2] ? pc[1] : (palpitePalavras(n) || (pc ? pc[1] : 'corda')));
      r = { tipo, base: c.nome, preco: preco(c), categoria: c.categoria || '', por: 'categoria' };
    } else {
      const t = palpitePalavras(n);
      r = { tipo: t || 'corda', base: '', preco: null, categoria: '', por: t ? 'nome' : 'padrao' };
    }
    _tipoPorNome.set(n, r);
    return r;
  }
  //  O item como objeto, com as contas feitas. null = não é peça da Tabela
  //  5-4 (poção, corda…) ou o jogador disse "não é objeto".
  function objetoDe(f, it) {
    if (!it) return null;
    const o = it.obj || {};
    if (o.tipo === 'nao') return null;
    const adiv = tipoObjetoPeloNome(it.nome);
    const tipo = o.tipo || (adiv ? adiv.tipo : '');
    if (tipo === 'nao') return null;                   // animal ou serviço da Loja
    const base = tipo === 'outro' ? { rot: 'Outro objeto', ex: '', rd: o.rd || 0, pv: o.pv || 0, cat: 'outro' } : OBJETOS[tipo];
    if (!base) return null;
    const M = OBJ_MAGICO[o.mag] || null, ind = o.indestrutivel === true;
    const T = ehDeCombate(base) ? TAM_ITEM[o.tam] || null : null;
    const pvBase = T ? Math.max(1, Math.floor(base.pv * T.f)) : base.pv;
    const rd = Math.max(0, base.rd + (M ? M.rd : 0) + (o.ajRd || 0));
    const pvMax = Math.max(1, pvBase + (M ? M.pv : 0) + (o.ajPv || 0));
    const dano = ind ? 0 : Math.max(0, o.dano || 0), pv = Math.max(0, pvMax - dano);
    let estado = 'inteiro', por = '';
    if (!ind) {
      if (o.estado === 'destruido') { estado = 'destruido'; por = 'efeito'; }
      else if (pv <= 0) { estado = 'destruido'; por = 'pv'; }
      else if (o.estado === 'avariado') { estado = 'avariado'; por = 'efeito'; }
      else if (dano > 0 && pv * 2 <= pvMax && regra(f, 'metadePvAvaria')) { estado = 'avariado'; por = 'metade'; }
    }
    return { tipo, auto: !o.tipo, base: adiv ? adiv.base : '', precoCat: adiv ? adiv.preco : null,
      categoria: adiv ? adiv.categoria : '', palpite: !o.tipo && adiv && adiv.por !== 'catalogo' ? adiv.por : '',
      rot: base.rot, ex: base.ex || '', como: comoDoTipo(tipo) || base.rot.toLowerCase(),
      cat: base.cat, rdBase: base.rd, pvTab: base.pv, pvBase, T, tam: base.tam || '', def: base.def,
      mag: o.mag || '', M, rd, pvMax, pv, dano, estado, por, ind, res: M ? M.res : 0 };
  }
  //  O que o estado faz, numa frase (o −5 depende de que item é)
  function efeitoDoEstado(o) {
    if (!o || o.estado === 'inteiro') return '';
    if (o.estado === 'destruido') return 'não serve nem dá benefício até o conserto';
    return o.cat === 'armadura' || o.cat === 'escudo' ? '−5 na Defesa' : o.cat === 'arma' ? '−5 nos ataques com ele' : '−5 nos testes em que for usado';
  }
  function rotuloEstado(o) {
    if (!o) return '';
    if (o.estado === 'destruido') return '✖ Destruído';
    if (o.estado === 'avariado') return '⚠ Avariado';
    return o.ind ? '♾ Indestrutível' : '✔ Inteiro';
  }
  //  💥 o golpe no item: o dano menos a RD (p. 239). `ignora`: o que passa
  //  pela RD de objeto — Despedaçar e Flecha Ácida (que também dobram o
  //  dano: quem digita põe o número já dobrado).
  function danoNoObjeto(o, dano, ignora) {
    const bruto = Math.max(0, Math.round(+dano || 0));
    if (!o || o.ind) return { bruto, passou: 0, pvDepois: o ? o.pv : 0, destruiu: false };
    const passou = ignora ? bruto : Math.max(0, bruto - o.rd);
    const pvDepois = Math.max(0, o.pv - passou);
    return { bruto, passou, pvDepois, destruiu: passou > 0 && pvDepois <= 0 };
  }
  //  ⚠ avariar o que já está avariado destrói (Ameaças de Arton p. 375) —
  //  vale também o avariado da metade dos PV
  function avariarObjeto(o) {
    if (!o || o.ind) return '';
    return o.estado === 'inteiro' ? 'avariado' : 'destruido';
  }
  //  🔧 consertar (Tormenta20 p. 121): a CD de fabricar o item e, por
  //  tentativa, uma hora e um décimo do preço; o avariado se conserta do
  //  mesmo jeito (Ameaças p. 375). A CD base vem da 🔨 Criação de Itens
  //  (arma simples 15, marcial 20…), mais a das melhorias e a do encanto:
  //  é a CD de fabricar o item como ele está (ideia 30).
  function consertoDe(f, it) {
    const o = objetoDe(f, it);
    if (!o) return null;
    const C0 = o.base && window.GA_CriacaoItens ? window.GA_CriacaoItens.categoriaDoNome(o.base) : null;
    const C = C0 && C0.cd != null ? C0 : null;           // "personalizado" não tem CD
    const G = grupoMelDe(f, it), Gmao = G && G.id && G.por === 'mao' ? G : null;
    //  o item comum (ideia 31): CD 15 o simples, 20 o complexo — ferramenta,
    //  vestuário, esotérico, veneno (Tormenta20 p. 122); sem categoria, simples
    const complexo = !ehDeCombate(o) && /^(ferramentas|vestuario|esotericos|instrumentos|aparatos)|venenos/.test(semAcento(o.categoria || ''));
    const cdBase = C ? C.cd : Gmao ? Gmao.cd : ehDeCombate(o) ? (o.tipo === 'armadura-pesada' || o.cat === 'arma' ? 20 : 15) : complexo ? 20 : 15;
    const nMel = ((it.obj || {}).melh || []).length;
    const P = precoDoItemObj(it, G);
    return { cd: cdBase + cdTab('MELHORIAS_PADRAO', nMel) + (o.M ? cdTab('ENCANTOS_PADRAO', o.M.n) : 0),
      categoria: C ? C.rotulo : Gmao ? Gmao.rot : ehDeCombate(o) ? '' : complexo ? 'Item complexo' : 'Item simples',
      nMel, preco: P.preco, precoEstimado: P.estimado, custo: arredonda(P.preco / 10), pericia: ehDeCombate(o) ? 'Ofício (armeiro)' : 'Ofício' };
  }

  // ══ ⚒ MELHORAR O ITEM (09/12/2026, ideia 30) ═════════════════════════
  //  Pedido dele: melhorar o item rápido — melhoria, material especial ou
  //  encanto —, pago ao artesão, feito pelo próprio personagem ou de graça,
  //  com o que ele faz escrito no item e o recibo no 🧾.
  //  · Tabela 3-7 (Tormenta20 p. 164): preço e CD sobem pelo NÚMERO de
  //    melhorias (até 4, cada uma uma vez). Acrescentar a um item pronto paga
  //    a diferença pelo número novo; quem fabrica paga um terço e faz Ofício
  //    contra a CD nova, e falhar por 5 ou mais estraga o item. Só fabrica
  //    item superior quem tem Fabricar Item Superior (p. 167).
  //  · Material especial é uma melhoria, e o preço do material vem por cima
  //    (Tabela 3-9, p. 167; Ameaças de Arton, Tabela 3-4, p. 400).
  //    Ferramenta e vestuário não o recebem.
  //  · Tabela 8-7 (p. 334): o mesmo com encantos. 1, 2 e 3 vagas fazem o item
  //    menor, médio e maior — o `obj.mag` da ideia 29, e o PV e a RD sobem
  //    sozinhos. Encanto em item já encantado paga a diferença (decisão
  //    dele, 09/12). Quem encanta sacrifica 1/2/3 PM para sempre (p. 334):
  //    sai do ＋ PM máximo. Item mágico específico não recebe encanto.
  //  · Pacote de munição paga METADE do aumento (p. 151); o material, não.
  //  · O que cabe em cada item é o mapa do 🎁 gerador (melhoriaCabe e os
  //    pré-requisitos) e a regra de vaga do 🔮 (encantoPode): uma regra só
  //    para os três. Moram no recompensas.js e no itens-especiais.js, que a
  //    página dos jogadores busca quando a aba ⚒ abre (GA_Pacotes 'oficina').
  //  · Preço e CD são os do livro, não a tabela ajustada da 🔨: o ⚒ mexe em
  //    T$ de verdade, e o mestre e o jogador precisam ver a mesma conta.
  //  · O efeito numérico fica no texto do item (decisão dele, 09/12): a
  //    ficha não soma sozinha o +1 da certeira.
  //  · Falhar por menos de 5: o livro não diz. Vale o conserto da p. 121 —
  //    o T$ e o tempo se perdem, e o item fica como estava. Item destruído:
  //    artesão e fabricar esperam o 🔧 conserto; o 🎁 continua livre, para
  //    anotar o que ele já tinha (as duas, decisão dele, 10/12).
  const oficinaPronta = () => typeof tabelaMelhoria === 'function' && typeof MAGICO_ARMA !== 'undefined' &&
    !!window.GA_ItensEspeciais && !!window.GA_ITENS_ESPECIAIS;
  function statsDoCatalogo(nome) {
    const LC = typeof LojaCompleta !== 'undefined' ? LojaCompleta : window.LojaCompleta;
    return nome && LC && LC.statsDeItem ? LC.statsDeItem(nome) : null;
  }
  //  Tabelas 3-7 e 8-7, pelo número (0 = nada)
  function linhaTabMel(chave, n) {
    const L = (window.GA_CRIACAO_ITENS || {})[chave] || [];
    return n > 0 ? L.find(x => x.n === n) || null : null;
  }
  const precoTab = (chave, n) => (linhaTabMel(chave, n) || { preco: 0 }).preco;
  const cdTab = (chave, n) => (linhaTabMel(chave, n) || { cd: 0 }).cd;
  //  O grupo do item para o ⚒: { id, fam, rot, cd, por, base, st, municao,
  //  pesada, categoria }. `por`: 'catalogo' (a Loja diz), 'mao' (escolhido
  //  no ⚒), 'tipo' (o tipo de objeto do 🛡 é arma, armadura ou escudo).
  //  id '' = não recebe melhoria, ou a ficha não sabe. null = não é objeto.
  function grupoMelDe(f, it) {
    if (!it) return null;
    const ob = it.obj || {};
    if (ob.tipo === 'nao') return null;
    const adiv = tipoObjetoPeloNome(it.nome) || {};
    if (adiv.por === 'nao' && !GRUPO_MEL[ob.grupo]) return null;      // animal ou serviço da Loja
    const base = adiv.por === 'catalogo' || adiv.por === 'categoria' ? adiv.base || '' : '';
    const k = semAcento(adiv.categoria || '');
    let id = '', por = '';
    if (GRUPO_MEL[ob.grupo]) { id = ob.grupo; por = 'mao'; }
    else if (ob.grupo === 'nao') por = 'mao';
    else if (base) {
      const C = window.GA_CriacaoItens ? window.GA_CriacaoItens.categoriaDoNome(base) : null;
      id = !C ? '' : C.id === 'arma-marcial' ? 'arma' : C.id === 'armadura-leve' ? (k === 'escudos' ? 'escudo' : 'armadura')
        : C.id === 'personalizado' ? (/^instrumentos/.test(k) ? 'ferramenta' : '') : GRUPO_MEL[C.id] ? C.id : '';
      if (id) por = 'catalogo';
    }
    if (!id && !ob.grupo) {
      //  fora das categorias da Loja: o tipo de objeto do 🛡, confirmado ou
      //  o palpite pelo nome ("Espada do avô" é arma)
      const t = ob.tipo || (adiv.por === 'nome' ? adiv.tipo : '');
      const b = OBJETOS[t];
      if (b && ehDeCombate(b)) { id = b.cat === 'arma' ? 'arma' : b.cat === 'escudo' ? 'escudo' : t === 'armadura-pesada' ? 'armadura-pesada' : 'armadura'; por = 'tipo'; }
    }
    const g = GRUPO_MEL[id];
    return { id: g ? id : '', fam: g ? g.fam : '', rot: g ? g.rot : '', cd: g ? g.cd : 0, por, base,
      st: por === 'catalogo' ? statsDoCatalogo(base) : null, municao: id === 'municao', pesada: id === 'armadura-pesada',
      categoria: adiv.categoria || '' };
  }
  //  onde o material entra (as linhas das Tabelas 3-9 e 3-4)
  const slotMaterial = G => !G ? '' : G.fam === 'arma' ? 'arma' : G.fam === 'armadura' ? (G.pesada ? 'armaduraPesada' : 'armaduraLeve')
    : G.fam === 'escudo' ? 'escudo' : G.fam === 'esoterico' ? 'esoterico' : '';
  function materialDoItem(nome, G) {
    const M = window.GA_MATERIAIS, m = M && nome ? M.porNome(nome) : null;
    if (!m) return null;
    const slot = slotMaterial(G), l = slot ? m.slots[slot] : null;
    return { nome: m.nome, livro: m.livro, pag: m.pag, slot, preco: l ? l.preco : null, pecas: l ? l.pecas || 0 : 0, efeito: l ? l.efeito : '' };
  }
  //  As linhas de encanto da família (as tabelas do 🎁, com o "conta como dois")
  function encantosDaFamilia(fam) {
    if (fam === 'arma') return typeof MAGICO_ARMA !== 'undefined' ? MAGICO_ARMA : [];
    if (fam === 'armadura' || fam === 'escudo') return typeof MAGICO_ARMADURA !== 'undefined' ? MAGICO_ARMADURA : [];
    if (fam === 'esoterico') return typeof MAGICO_ESOTER !== 'undefined' ? MAGICO_ESOTER : [];
    return [];
  }
  function vagasDoEncanto(G, nome) {
    const r = encantosDaFamilia(G && G.fam).find(x => x.item === nome);
    return r && r.doisEncantos ? 2 : 1;
  }
  //  Os encantos do item: os com nome (obj.enc) e os que só o mágico marcado
  //  no 🛡 conta (obj.mag maior que a lista) — os dois ocupam vaga.
  function encantosDoItem(ob, G) {
    const nomes = Array.isArray(ob && ob.enc) ? ob.enc : [];
    const listadas = nomes.reduce((s, n) => s + vagasDoEncanto(G, n), 0);
    const mag = ((OBJ_MAGICO[ob && ob.mag] || {}).n) || 0;
    return { nomes, listadas, soltas: Math.max(0, mag - listadas), total: Math.max(listadas, mag) };
  }
  //  O preço do item: o escrito no 🛡 (obj.preco) ou o do catálogo com as
  //  melhorias, o material e os encantos que ele tem.
  function precoDoItemObj(it, G) {
    const ob = (it && it.obj) || {};
    if (typeof ob.preco === 'number') return { preco: ob.preco, estimado: false };
    const adiv = tipoObjetoPeloNome(it && it.nome) || {};
    const meia = G && G.municao ? 0.5 : 1, E = encantosDoItem(ob, G), mat = ob.mat ? materialDoItem(ob.mat, G) : null;
    return { preco: arredonda((adiv.preco || 0) + (precoTab('MELHORIAS_PADRAO', (ob.melh || []).length) +
      precoTab('ENCANTOS_PADRAO', E.total)) * meia + ((mat && mat.preco) || 0)), estimado: true };
  }
  //  O efeito curto, como a 🔨 Criação de Itens escreve. A mesma melhoria
  //  muda de gênero conforme a tabela ("banhada"/"banhado") e a 3-8 põe a
  //  categoria entre parênteses ("Espinhoso (escudo)"); o nome exato vem
  //  antes (Harmonizada e Harmonizado são melhorias diferentes).
  function efeitoMelhoria(nome) {
    const D2 = window.GA_CRIACAO_ITENS || {};
    const L = (D2.MELHORIAS_3_8 || []).map(l => [l[1], l[2]]).concat((D2.MELHORIAS_OUTROS_LIVROS || []).map(l => [l[2], l[3]]));
    const exato = s => semAcento(s).trim(), semPar = s => exato(s).replace(/\s*\(.*\)$/, ''),
      semGenero = s => semPar(s).replace(/[ao](?=\s|$)/g, '');
    for (const fn of [exato, semPar, semGenero]) {
      const k = fn(nome), l = L.find(x => fn(x[0]) === k);
      if (l) return l[1];
    }
    return '';
  }
  function efeitoEncanto(nome, fam) {
    const LC = typeof LojaCompleta !== 'undefined' ? LojaCompleta : window.LojaCompleta;
    const E = (LC && LC.ENCANTAMENTOS) || {};
    const acha = l => (l || []).find(x => x.name === nome);
    const r = acha(E[fam]) || Object.keys(E).map(k => acha(E[k])).find(Boolean);
    return r ? r.effect : '';
  }
  //  Item mágico específico (as tabelas de itens nomeados): sem encanto (p. 334)
  function nomeadoEspecifico(nome) {
    const N = window.GA_ItensNomeados, k = semAcento(String(nome || '')).trim();
    if (!N || !k) return null;
    for (const lista of Object.keys(N)) {
      const r = (N[lista] || []).find(x => semAcento(x.item || '').trim() === k);
      if (r) return r;
    }
    return null;
  }
  //  A restrição do verbete (só munição, só escudo…): no item do catálogo,
  //  o mapa do 🎁 responde; fora dele, o grupo escolhido responde o que
  //  pode, e o resto fica liberado com o aviso de conferir.
  function melhoriaCabeNoItem(r, G) {
    if (!r.so) return { ok: true };
    if (G.por === 'catalogo' && G.st) return { ok: typeof melhoriaCabe === 'function' ? !!melhoriaCabe(r, G.base) : true };
    if (r.so === 'escudo') return { ok: G.fam === 'escudo' };
    if (r.so === 'armadura') return { ok: G.fam === 'armadura' };
    if (r.so === 'armaduraPesada') return { ok: G.fam === 'armadura' && G.pesada };
    if (r.so === 'armaduraOuVestuario') return { ok: G.fam === 'armadura' || G.fam === 'vestuario' };
    if (r.so === 'municao') return { ok: G.municao };
    return { ok: true, confira: typeof RESTRICAO_ROTULO !== 'undefined' ? RESTRICAO_ROTULO[r.so] || '' : '' };
  }
  //  O que ainda pode entrar no item, e o porquê do que não pode. Só com o
  //  pacote 'oficina' carregado (as tabelas do 🎁 e a regra do 🔮).
  function opcoesMelhorar(f, it, G) {
    const ob = it.obj || {}, tem = Array.isArray(ob.melh) ? ob.melh : [], usados = new Set(tem);
    const cheio = tem.length >= MAX_MELHORIAS, F = FAMILIA_MEL[G.fam] || {};
    const linhas = F.tab && typeof tabelaMelhoria === 'function' ? tabelaMelhoria(F.tab).rows : [];
    const naTabela = n => linhas.some(l => l.item === n);
    const melhorias = [];
    linhas.forEach(r => {
      if (r.item === 'Material especial' || usados.has(r.item)) return;
      const c = melhoriaCabeNoItem(r, G);
      if (!c.ok) return;                                       // não é para este item
      let porque = '';
      if (cheio) porque = 'o item já tem 4 melhorias';
      else if (typeof melhoriaExclui === 'function' && melhoriaExclui(r.item, usados)) {
        const par = (typeof MELHORIA_EXCLUI !== 'undefined' ? MELHORIA_EXCLUI : []).find(p => p.indexOf(r.item) >= 0 && usados.has(p[0] === r.item ? p[1] : p[0]));
        porque = 'não combina com ' + (par ? (par[0] === r.item ? par[1] : par[0]) : 'o que o item tem');
      } else if (typeof melhoriaPrereqFalta === 'function' && melhoriaPrereqFalta(r.item, usados)) {
        const req = (typeof MELHORIA_PREREQ !== 'undefined' ? MELHORIA_PREREQ[r.item] : null) || [];
        porque = req.indexOf('*') >= 0 ? 'exige outra melhoria antes' : 'exige ' + req.filter(naTabela).join(' ou ');
      }
      melhorias.push({ nome: r.item, livro: r.livro, pag: r.pag, efeito: efeitoMelhoria(r.item), pode: !porque, porque,
        confira: c.confira || '', soGratis: r.item === 'Usado' });
    });
    const slot = slotMaterial(G), M = window.GA_MATERIAIS, materiais = [];
    if (slot && M) {
      const doCatalogo = G.por === 'catalogo' && G.st, cabem = doCatalogo ? M.queCabem(G.base, G.st) : null;
      const temMat = !!ob.mat || usados.has('Material especial');
      M.MATERIAIS.forEach(m => {
        const l = m.slots[slot];
        if (!l || (cabem && cabem.indexOf(m) < 0)) return;
        const porque = temMat ? 'o item já é de ' + (ob.mat || 'material especial') : cheio ? 'o item já tem 4 melhorias' : '';
        materiais.push({ nome: m.nome, livro: m.livro, pag: m.pag, preco: l.preco, pecas: l.pecas || 0, efeito: l.efeito, pode: !porque, porque,
          confira: !doCatalogo && l.so ? (M.RESTRICAO_ROTULO || {})[l.so] || '' : '' });
      });
    }
    const especifico = nomeadoEspecifico(it.nome), encantos = [];
    if (F.enc && !especifico) {
      const E = encantosDoItem(ob, G), IE = window.GA_ItensEspeciais, D2 = window.GA_ITENS_ESPECIAIS || {};
      const INC = D2.ENCANTO_INCLUI || {}, EXI = D2.ENCANTO_EXIGE || {};
      //  os sem nome também ocupam vaga e contam como "outro encanto"
      const nomes = E.nomes.concat(Array(E.soltas).fill('?'));
      const incluidos = E.nomes.map(n => INC[n]).filter(Boolean);
      encantosDaFamilia(G.fam).forEach(r => {
        if (E.nomes.indexOf(r.item) >= 0 || incluidos.indexOf(r.item) >= 0) return;
        if (r.obs && /Apenas armaduras/i.test(r.obs) && G.fam !== 'armadura') return;
        if (r.obs && /Apenas escudos/i.test(r.obs) && G.fam !== 'escudo') return;
        const v = r.doisEncantos ? 2 : 1, cabe = E.total + v <= MAX_VAGAS_ENCANTO;
        const pode = cabe && (!IE || IE.encantoPode(F.enc, 'maior', nomes, r.item));
        let porque = '';
        if (!cabe) porque = E.total >= MAX_VAGAS_ENCANTO ? 'o item já tem 3 encantos' : 'conta como dois: não cabe';
        else if (!pode) {
          const exige = EXI[r.item], inclui = INC[r.item];
          porque = inclui && (E.nomes.indexOf(inclui) >= 0 || incluidos.indexOf(inclui) >= 0) ? 'já inclui ' + inclui + ', que o item tem'
            : exige === '*' ? 'exige outro encanto antes' : exige ? 'exige ' + exige : 'não cabe neste item';
        }
        encantos.push({ nome: r.item, livro: r.livro, pag: r.pag, efeito: efeitoEncanto(r.item, F.enc), vagas: v, pode, porque });
      });
    }
    return { melhorias, materiais, encantos, especifico, cheio };
  }
  //  A conta de acrescentar `chave` ('m:<melhoria>', 'mat:<material>' ou
  //  'e:<encanto>'). Pura: a janela mostra, o botão aplica.
  function planoMelhorar(f, it, chave) {
    const G = grupoMelDe(f, it);
    if (!G || !G.id || !chave || !oficinaPronta()) return null;
    const i = String(chave).indexOf(':'), tipo = chave.slice(0, i), nome = chave.slice(i + 1);
    const op = opcoesMelhorar(f, it, G);
    const x = (tipo === 'm' ? op.melhorias : tipo === 'mat' ? op.materiais : tipo === 'e' ? op.encantos : []).find(o => o.nome === nome);
    if (!x) return null;
    const ob = it.obj || {}, mel = (ob.melh || []).length, E = encantosDoItem(ob, G), meia = G.municao ? 0.5 : 1;
    const nMel = tipo === 'e' ? mel : mel + 1, vEnc = tipo === 'e' ? E.total + x.vagas : E.total;
    const aumento = arredonda((precoTab('MELHORIAS_PADRAO', nMel) - precoTab('MELHORIAS_PADRAO', mel) +
      precoTab('ENCANTOS_PADRAO', vEnc) - precoTab('ENCANTOS_PADRAO', E.total)) * meia);
    const extra = tipo === 'mat' ? x.preco || 0 : 0, diff = arredonda(aumento + extra), P = precoDoItemObj(it, G);
    const cdMel = cdTab('MELHORIAS_PADRAO', nMel), cdEnc = cdTab('ENCANTOS_PADRAO', vEnc);
    //  destruido: pagar ou fabricar espera o 🔧 conserto (o 🎁 ainda anota o
    //  que ele já tinha). semPreco: item fora do catálogo sem preço escrito
    //  no 🛡 — a ficha não inventa um, só soma a diferença.
    return { G, chave, tipo, nome, x, pode: x.pode, porque: x.porque,
      destruido: ob.estado === 'destruido', semPreco: P.estimado && !G.base,
      antes: { mel, enc: E.total, preco: P.preco, estimado: P.estimado },
      depois: { mel: nMel, enc: vEnc, mag: MAG_POR_VAGAS[vEnc] || '', preco: arredonda(P.preco + diff) },
      aumento, extra, diff, terco: arredonda(diff / 3), meia, cd: G.cd + cdMel + cdEnc, cdMel, cdEnc,
      pm: tipo === 'e' ? x.vagas : 0 };
  }
  //  O teste de quem fabrica (p. 167): 'ok', 'falhou' ou 'estragou' (por 5
  //  ou mais). 20 natural passa e 1 natural falha (p. 221).
  function resultadoFabricar(total, cd, nat) {
    if (nat === 20) return 'ok';
    if (nat !== 1 && total >= cd) return 'ok';
    return cd - total >= 5 ? 'estragou' : 'falhou';
  }
  //  A linha que entra no texto do item: o nome, a fonte e o efeito
  function notaDaMelhoria(p) {
    const x = p.x, fonte = x.livro ? x.livro + (x.pag ? ', p. ' + x.pag : '') : '';
    const ef = String(x.efeito || '').trim();
    return (p.tipo === 'e' ? '✨ ' : '⚒ ') + '<strong>' + esc(p.tipo === 'mat' ? 'Material especial: ' + p.nome : p.nome) + '</strong> (' +
      (p.tipo === 'e' ? 'encanto' : 'melhoria') + (fonte ? ', ' + esc(fonte) : '') + ')' + (ef ? ': ' + esc(ef) + (/[.!?…]$/.test(ef) ? '' : '.') : '.');
  }
  //  Grava o plano: a lista, o material, o encanto (e a categoria mágica),
  //  o preço novo e a linha no texto do item (uma vez só).
  function aplicarPlano(ob, alvo, p) {
    if (p.tipo === 'm') ob.melh = (ob.melh || []).concat(p.nome);
    if (p.tipo === 'mat') { ob.melh = (ob.melh || []).concat('Material especial'); ob.mat = p.nome; }
    if (p.tipo === 'e') { ob.enc = (ob.enc || []).concat(p.nome); ob.mag = p.depois.mag; }
    if (!p.semPreco) ob.preco = p.depois.preco;
    const linha = notaDaMelhoria(p), marca = linha.slice(0, linha.indexOf('</strong>') + 9);
    if (String(alvo.notas || '').indexOf(marca) < 0) alvo.notas = (temConteudo(alvo.notas) ? alvo.notas + '<br>' : '') + linha;
  }
  //  ✕ do "Corrigir à mão": tira da lista sem devolver T$ nem mexer no preço
  function tirarDaLista(ob, G, k) {
    if (k === 'mat') { delete ob.mat; ob.melh = (ob.melh || []).filter(n => n !== 'Material especial'); return; }
    const nome = k.slice(2);
    if (k.indexOf('m:') === 0) ob.melh = (ob.melh || []).filter(n => n !== nome);
    if (k.indexOf('e:') === 0 && (ob.enc || []).indexOf(nome) >= 0) {
      const E = encantosDoItem(ob, G);
      ob.enc = ob.enc.filter(n => n !== nome);
      ob.mag = MAG_POR_VAGAS[Math.max(0, E.total - vagasDoEncanto(G, nome))] || '';
    }
  }
  //  Quem pode fabricar (aviso, não trava: o mestre decide). Item superior:
  //  Fabricar Item Superior, do inventor (p. 167), que faz 1 a 4 melhorias
  //  nos níveis 2, 5, 8 e 11. Encanto: Fabricar Item Mágico, do inventor
  //  (menor no 9, médio no 13, maior no 17), ou Encantar Itens Menores,
  //  Médios e Maiores (Heróis de Arton p. 82), que usam Misticismo ou Religião.
  function quemFabrica(f, p) {
    const inv = (f.classes || []).reduce((m, c) => c && c.classe === 'inventor' ? Math.max(m, c.nivel || 0) : m, 0);
    if (p.tipo !== 'e') {
      if (!fixaNaFicha(f, 'inventor', 'Fabricar Item Superior'))
        return { ok: false, txt: '⚠ Fabricar item superior exige a habilidade Fabricar Item Superior (p. 167), que esta ficha não tem.' };
      const ate = inv >= 11 ? 4 : inv >= 8 ? 3 : inv >= 5 ? 2 : 1;
      return p.depois.mel <= ate ? { ok: true, txt: '✔ Fabricar Item Superior: até ' + ate + (ate > 1 ? ' melhorias.' : ' melhoria.') }
        : { ok: false, txt: '⚠ No seu nível, Fabricar Item Superior faz até ' + ate + (ate > 1 ? ' melhorias' : ' melhoria') + '; com esta, o item fica com ' + p.depois.mel + '.' };
    }
    const pids = (f.poderes || []).map(x => x && x.pid);
    const pod = pids.indexOf('encantar-itens-maiores') >= 0 ? 3 : pids.indexOf('encantar-itens-medios') >= 0 ? 2 : pids.indexOf('encantar-itens-menores') >= 0 ? 1 : 0;
    const fim = fixaNaFicha(f, 'inventor', 'Fabricar Item Mágico') ? (inv >= 17 ? 3 : inv >= 13 ? 2 : 1) : 0;
    const ate = Math.max(pod, fim);
    if (!ate) return { ok: false, txt: '⚠ Encantar exige Fabricar Item Mágico, do inventor, ou um poder Encantar Itens (Heróis de Arton, p. 82); esta ficha não tem.' };
    return p.depois.enc <= ate ? { ok: true, txt: '✔ Pode encantar até item mágico ' + OBJ_MAGICO[MAG_POR_VAGAS[ate]].rot + '.' }
      : { ok: false, txt: '⚠ Esta ficha encanta até item mágico ' + OBJ_MAGICO[MAG_POR_VAGAS[ate]].rot + '; com este, ele fica ' + OBJ_MAGICO[p.depois.mag].rot + '.' };
  }
  //  As perícias de fabricar: os Ofícios da ficha (o do grupo primeiro) e,
  //  para encanto, Misticismo e Religião (Encantar Itens, Heróis p. 82).
  function periciasDeFabricar(f, p) {
    const F = FAMILIA_MEL[p.G.fam] || {}, quer = semAcento(F.oficio || '');
    const ops = (f.oficios || []).map((o, i) => ({ k: 'of:' + i, rot: nomeOficio(o), v: valorOficio(f, i), tr: !!o.treinada,
      bate: !!quer && semAcento(o.esp || '').trim() === quer })).filter(x => x.tr || x.rot !== 'Ofício');
    if (p.tipo === 'e') ['misticismo', 'religiao'].forEach(k => {
      const P = D.pericia(k);
      if (P) ops.push({ k: 'p:' + k, rot: P.nome, v: valorPericia(f, k), tr: !!((f.pericias || {})[k] || {}).treinada, bate: false });
    });
    if (!ops.length && (f.oficios || []).length) ops.push({ k: 'of:0', rot: 'Ofício', v: valorOficio(f, 0), tr: false, bate: false });
    return ops;
  }
  //  🎲 o teste de fabricar, pela rolagem da ficha (vai para o log da mesa,
  //  como qualquer perícia). `k`: 'of:<i>' (um Ofício) ou 'p:<perícia>'.
  function rolarFabricar(f, it, p, k) {
    const tit = ' — ⚒ ' + (p.tipo === 'mat' ? 'material ' : '') + p.nome + ' em ' + (it.nome || 'item') + ' (CD ' + p.cd + ')';
    const of = /^of:(\d+)$/.exec(k || ''), pe = /^p:(\w+)$/.exec(k || '');
    let r = null;
    if (of && f.oficios[+of[1]]) {
      const o = f.oficios[+of[1]];
      r = rolar(d20(valorOficio(f, +of[1])), quem(f) + ' · ' + nomeRolado(D.pericia('oficio'), o, nomeOficio(o)) + tit, 'mel:' + it.id, nomeOficio(o));
    } else if (pe && D.pericia(pe[1])) {
      const P = D.pericia(pe[1]);
      r = rolar(d20(valorPericia(f, P.chave)), quem(f) + ' · ' + nomeRolado(P, (f.pericias || {})[P.chave]) + tit, 'mel:' + it.id, P.nome);
    }
    if (!r) return null;
    const nat = ((r.dados || []).find(d => d.lados === 20) || { rolls: [] }).rolls[0];
    return { total: r.total, nat: nat };
  }
  //  ⚒ aplica o plano: 'artesao' paga a diferença; 'gratis' não paga;
  //  'fabrico' paga um terço e usa o teste { total, nat }. A unidade sai da
  //  pilha, como no dano. Devolve { alvo, res, recado }.
  function executarMelhorar(f, it, p, modo, teste) {
    const nome = it.nome || 'o item', rotAdd = p.tipo === 'mat' ? 'material especial (' + p.nome + ')' : p.nome;
    if (p.destruido && modo !== 'gratis')
      return { alvo: it, res: 'destruido', recado: '✖ ' + nome + ' está destruído: o 🔧 conserto no 🛡 Estado vem antes.' };
    const res = modo === 'fabrico' ? resultadoFabricar(teste.total, p.cd, teste.nat) : 'ok';
    const custo = modo === 'fabrico' ? p.terco : p.diff;
    const pm = modo === 'fabrico' && res === 'ok' ? p.pm : 0;
    let pg = { pago: 0, faltou: 0 };
    const recibo = '⚒ ' + rotAdd + ' em ' + nome + (modo === 'artesao' ? ' (artesão)' : modo === 'gratis' ? ' (de graça)'
      : res === 'ok' ? ' (fabricado)' : res === 'falhou' ? ' (fabricar: falhou)' : ' (fabricar: estragou)');
    const alvo = mexerNoObjeto(f, it, (ob, un) => {
      pg = pagarServico(f, recibo, custo, modo !== 'gratis');
      if (res === 'ok') aplicarPlano(ob, un, p);
      if (res === 'estragou') ob.estado = 'destruido';
      if (pm) {
        f.pm.outros = (f.pm.outros || 0) - pm;
        if (f.pm.atual != null) f.pm.atual = Math.min(f.pm.atual, pmMax(f));
      }
    }, (res === 'ok' ? '⚒ ' + rotAdd + ' em ' : res === 'estragou' ? '✖ Estragou ' : 'Tentou ⚒ ' + rotAdd + ' em ') + nome,
    { grupos: ['compras', 'tibares'].concat(pm ? ['pm'] : []), separar: res !== 'falhou', foto: pm ? ['pm'] : [] });
    const din = modo === 'gratis' ? ' De graça.' : pg.faltou ? ' ⚠ Não pagou: faltou T$ ' + num(arredonda(pg.faltou)) + '.'
      : custo ? ' T$ ' + num(arredonda(pg.pago)) + ' pagos.' : '';
    const dado = modo === 'fabrico' ? '🎲 ' + teste.total + ' contra CD ' + p.cd + (teste.nat === 20 ? ' (20 natural)' : teste.nat === 1 ? ' (1 natural)' : '') + ': ' : '';
    const faltaram = modo === 'fabrico' ? p.cd - teste.total : 0;
    const falhou = faltaram > 0 ? 'falhou por ' + faltaram : 'falhou';
    const recado = res === 'ok'
      ? dado + '⚒ ' + rotAdd + ' entrou' + (p.tipo === 'e' ? '; agora é mágico ' + OBJ_MAGICO[p.depois.mag].rot : '') + '.' + din +
        (pm ? ' Sacrificou ' + pm + ' PM: o ＋ PM máximo desceu.' : '') + ((it.qtd || 0) > 1 ? ' Um dos ' + it.qtd + ' foi para uma linha própria.' : '')
      : res === 'falhou'
        ? dado + falhou + '. Nada entrou; o T$ e o tempo se perderam, como no conserto (p. 121).' + din
        : dado + falhou + ', 5 ou mais: ✖ o item se estragou (p. 167). O 🔧 do 🛡 Estado o conserta.' + din;
    return { alvo, res, recado };
  }
  //  🎒 o item da mochila de um NOME: o de nome igual; senão o nome de item
  //  mais comprido que aparece inteiro ("Espada longa (duas mãos)" é a
  //  espada longa). Dois itens de mesmo nome: vale o primeiro da lista.
  function itemPeloNome(f, nome) {
    const limpo = s => semAcento(String(s || '')).replace(/[^a-z0-9-]+/g, ' ').trim();
    const n = limpo(nome);
    if (!n) return null;
    let melhor = null, tam = 0;
    (f.inventario || []).forEach(it => {
      const k = limpo(it.nome);
      if (!k || tam === Infinity) return;
      if (k === n) { melhor = it; tam = Infinity; return; }
      if (k.length > tam && (' ' + n + ' ').indexOf(' ' + k + ' ') >= 0) { melhor = it; tam = k.length; }
    });
    return melhor;
  }
  //  O item por trás de uma peça ou de um ataque: o escolhido no 🎒
  //  (itemId), "-" = nenhum, vazio = pelo nome. → { it, o } ou null
  function objetoLigado(f, itemId, nome) {
    const it = itemId === '-' ? null : itemId ? (f.inventario || []).find(x => x.id === itemId) || null : itemPeloNome(f, nome);
    const o = it && objetoDe(f, it);
    return o ? { it, o } : null;
  }
  function objetoDaPeca(f, k) { const p = pecaDefesa(f, k); return objetoLigado(f, p.itemId || '', p.nome); }
  function objetoDoAtaque(f, a) { return a ? objetoLigado(f, a.itemId || '', a.nome) : null; }
  function pecaDestruida(f, k) { const x = objetoDaPeca(f, k); return !!(x && x.o.estado === 'destruido'); }
  //  −5 por peça avariada EM USO; −5 no ataque com a arma avariada
  function avariaNaDefesa(f) {
    return ['armadura', 'escudo'].reduce((s, k) => {
      const x = pecaDefesa(f, k).ativo ? objetoDaPeca(f, k) : null;
      return s + (x && x.o.estado === 'avariado' ? 5 : 0);
    }, 0);
  }
  function avariaNoAtaque(f, a) { const x = objetoDoAtaque(f, a); return x && x.o.estado === 'avariado' ? 5 : 0; }
  function armaDestruida(f, a) { const x = objetoDoAtaque(f, a); return !!(x && x.o.estado === 'destruido'); }

  // ══ 🧥 VESTIR PELA MOCHILA (10/12/2026) ════════════════════════════════
  //  A pergunta dele: "e quando o jogador tem 2 armaduras? num dia usa uma,
  //  no outro usa outra". A escolha dele foi o «vestir pela mochila»: cada
  //  armadura e escudo da 🎒 ganha 🧥 / ✋, e a peça da 🛡 Defesa passa a ser
  //  a escolhida. A que sai guarda na própria linha (`it.peca`) os números e
  //  o texto que tinha na Defesa: voltar para ela é um clique, sem reescrever.
  //  A armadura vestida conta nos itens vestidos (T20 p. 141: o que não se
  //  empunha se veste); o escudo é empunhado e não conta.
  function normPecaGuardada(p) {
    if (!p || (p.k !== 'armadura' && p.k !== 'escudo')) return null;
    const g = { k: p.k, defesa: parseInt(p.defesa, 10) || 0, penalidade: Math.abs(parseInt(p.penalidade, 10) || 0),
      notas: String(p.notas || '') };
    if (p.k === 'armadura' && (p.pesada === true || p.pesada === false)) g.pesada = p.pesada;
    return g;
  }
  //  A linha da mochila que É a peça agora: a escolhida no 🎒 (itemId), "-"
  //  = nenhuma, sem escolha = pelo nome (o mesmo critério do objetoLigado)
  function itemDaPeca(f, k) {
    const p = pecaDefesa(f, k);
    if (p.itemId === '-') return null;
    if (p.itemId) return (f.inventario || []).find(x => x.id === p.itemId) || null;
    return String(p.nome || '').trim() ? itemPeloNome(f, p.nome) : null;
  }
  //  O nome do item no catálogo: o que ele guardou ao entrar (`cat`), o de
  //  catálogo com que o dele começa ("Espada longa do avô") ou o próprio nome
  function chaveCatalogo(it) {
    if (!it) return '';
    if (it.cat) return it.cat;
    //  o pacote aberto (o "Flechas (20)" virou "Flechas", ×20) é o do catálogo
    if (it.pacote && it.pacote.n > 1 && statsDoCatalogo(it.nome + ' (' + it.pacote.n + ')')) return it.nome + ' (' + it.pacote.n + ')';
    const adiv = tipoObjetoPeloNome(it.nome);
    return (adiv && adiv.base) || String(it.nome || '').trim();
  }
  //  A ficha do item no catálogo, pelo nome exato (sem acento). Num mapa:
  //  o 📖 e o resumo perguntam por linha a cada redesenho, e o statsDeItem
  //  da Loja percorre os 458 itens a cada pergunta.
  let statsPorNome = null;
  function statsDoCatalogo(nome) {
    if (!nome) return null;
    if (!statsPorNome) {
      const cat = catalogoDaLoja();
      if (!cat.length) return null;          // o catálogo ainda não chegou: não guarda o "nada"
      statsPorNome = new Map(cat.map(c => [semAcento(c.nome).trim(), c.s && c.s.kind ? c.s : null]));
    }
    return statsPorNome.get(semAcento(String(nome)).trim()) || null;
  }
  //  Esta linha é armadura ou escudo de vestir? Pela peça que ela guardou,
  //  pelo tipo de objeto (catálogo ou o 🛡 à mão) ou por ser a peça agora.
  //  A armadura do cavalo é do animal: fica de fora.
  function pecaDoItem(f, it) {
    if (!it || !String(it.nome || '').trim()) return null;
    if (it.peca && it.peca.k) return it.peca.k;
    const o = objetoDe(f, it);
    if (o && (o.cat === 'armadura' || o.cat === 'escudo') && !/animais/.test(semAcento(o.categoria || ''))) return o.cat;
    for (const k of ['armadura', 'escudo']) if (itemDaPeca(f, k) === it) return k;
    return null;
  }
  //  Veste (ou empunha) esta linha como a peça k. A peça que estava lá
  //  guarda os números na linha dela. Escrita só no cartão da Defesa (sem
  //  linha na mochila), ela entra na mochila, para não se perder; ligada a
  //  uma linha que ele APAGOU (ou marcada «não é item da mochila»), ela só
  //  sai da Defesa — não ressuscita o que foi vendido. Clicar na que já é a
  //  peça liga e desliga, como o 🧥/✋ do cartão.
  //  → { feito: 'vestiu'|'tirou'|'voltou', saiu, entrou, perdeu: nomes|'', semNumeros }
  function vestirItem(f, it, k) {
    const p = pecaDefesa(f, k), atual = itemDaPeca(f, k);
    if (!f.equipDefesa) f.equipDefesa = {};
    if (atual === it) {
      f.equipDefesa[k] = Object.assign({}, p, { ativo: !p.ativo });
      if (p.ativo) it.vestido = false;       // tirou: o 👕 antigo da linha cai junto
      return { feito: p.ativo ? 'tirou' : 'voltou', saiu: '', entrou: '', perdeu: '', simb: '', semNumeros: false };
    }
    let saiu = '', entrou = '', perdeu = '', simb = '';
    const temAlgo = !!(String(p.nome || '').trim() || p.defesa || p.penalidade || String(p.notas || '').trim());
    if (temAlgo) {
      const guardada = normPecaGuardada(Object.assign({}, p, { k }));
      const nome = String(p.nome || '').trim() || (k === 'armadura' ? 'Armadura' : 'Escudo');
      if (atual) {
        atual.peca = guardada;
        atual.vestido = false;               // tirou: o 👕 que ele tivesse cai junto
        saiu = atual.nome;
      } else if (pecaEhSimbionte(k, nome)) {
        simb = nome;                         // simbionte não é item de mochila: o ✨ o põe de volta
      } else if (!p.itemId) {
        const s = statsDoCatalogo(nome);
        f.inventario.push({ id: novoId(), nome, qtd: 1, espacos: s && typeof s.peso === 'number' ? s.peso : 1, cada: true,
          obs: '', notas: '', aberto: false, vestido: false, peca: guardada });
        saiu = entrou = nome;
      } else perdeu = nome;
    }
    const g = it.peca && it.peca.k === k ? it.peca : null;
    const s = g ? null : statsDoCatalogo(chaveCatalogo(it));
    const n = s && s.kind === 'armor' ? { defesa: parseInt(s.bonus, 10) || 0, penalidade: Math.abs(parseInt(s.penalidade, 10) || 0) } : null;
    const nova = { nome: it.nome, defesa: g ? g.defesa : n ? n.defesa : 0, penalidade: g ? g.penalidade : n ? n.penalidade : 0,
      ativo: true, notas: g ? g.notas : '', aberto: false, itemId: it.id };
    if (k === 'armadura' && g && typeof g.pesada === 'boolean') nova.pesada = g.pesada;
    f.equipDefesa[k] = nova;
    delete it.peca;
    return { feito: 'vestiu', saiu, entrou, perdeu, simb, semNumeros: !g && !n };
  }
  //  a peça do cartão é a de um simbionte (Armadura/Flagelo do Devorador)?
  function pecaEhSimbionte(k, nome) {
    return Object.keys(SIMB_PECA).some(id => SIMB_PECA[id].k === k && mesmoNome(SIMB_PECA[id].nome, nome));
  }
  //  O recado de uma troca, para a linha de status da mochila
  //  (com verbo na frente: "Couro batido" e "Cota de malha" são armaduras
  //  de gêneros diferentes, e "a Couro batido vestida" saía errado)
  function recadoVestir(f, it, k, r) {
    const arm = k === 'armadura', p = pecaDefesa(f, k), nome = it.nome || (arm ? 'a armadura' : 'o escudo');
    if (r.feito === 'tirou') return (arm ? '🧥 Tirou ' : '✋ Largou ') + nome + ': não soma mais na Defesa.';
    if (r.feito === 'voltou') return (arm ? '🧥 Vestiu de novo ' : '✋ Empunhou de novo ') + nome + '.';
    const t = [(arm ? '🧥 Vestiu ' : '✋ Empunhou ') + nome + ': ' + sinal(p.defesa) + ' na Defesa' +
      (p.penalidade ? ', penalidade −' + p.penalidade : '') + '.'];
    if (r.entrou) t.push(r.entrou + ' não estava na mochila e entrou nela com os números guardados.');
    else if (r.saiu) t.push(r.saiu + ' voltou para a mochila com os números guardados.');
    else if (r.perdeu) t.push(r.perdeu + ' saiu da Defesa sem voltar para a mochila (ela não tem mais essa linha); o «Histórico / desfazer» traz de volta.');
    else if (r.simb) t.push('O simbionte (' + r.simb + ') saiu do cartão da Defesa; o botão dele na aba ✨ Poderes o põe de volta.');
    if (r.semNumeros) t.push('A ficha não conhece os números ' + (arm ? 'desta armadura' : 'deste escudo') + ': escreva o bônus e a penalidade no cartão da 🛡 Defesa (ficam guardados).');
    return t.join(' ');
  }

  // ══ 📖 A DESCRIÇÃO DO ITEM E O RESUMO DA MOCHILA (10/12/2026) ══════════
  //  Pedido dele: o item que chega da Loja ou do catálogo deve vir com a
  //  descrição. O texto sai do catálogo do site (window.ItensDescricoes, nas
  //  duas páginas) pelo nome de catálogo e, desde a segunda leva do mesmo dia,
  //  ENTRA no texto rico do item (✎, it.notas) — ele não queria um painel à
  //  parte. Ver «A DESCRIÇÃO DENTRO DO ✎» logo abaixo.
  const PROF_ROT = { simples: 'Arma simples', marcial: 'Arma marcial', exotica: 'Arma exótica', fogo: 'Arma de fogo', municao: 'Munição' };
  //  A ficha do item numa linha: "Arma marcial · Corpo a Corpo — Uma Mão · 1d8 · 19 · Corte · T$ 15"
  //  `curto`: sem espaços e preço — a linha do item já tem os dois, e o preço
  //  muda com o ⚒ (no texto do item, ficaria velho)
  function metaDoItem(s, curto) {
    if (!s) return '';
    const p = [];
    if (s.kind === 'weapon') {
      if (PROF_ROT[s.prof]) p.push(PROF_ROT[s.prof]);
      p.push(s.categoria, s.dano, s.critico, s.tipo, s.alcance && s.alcance !== '—' ? 'alcance ' + String(s.alcance).toLowerCase() : '');
    } else if (s.kind === 'armor') {
      const pen = Math.abs(parseInt(s.penalidade, 10) || 0);
      p.push(s.categoria, s.bonus ? 'Defesa +' + s.bonus : '', pen ? 'penalidade −' + pen : '');
    } else p.push(s.categoria);
    if (!curto && typeof s.peso === 'number') p.push(num(s.peso) + ' esp.');
    if (!curto && typeof s.preco === 'number') p.push('T$ ' + num(s.preco));
    return p.filter(x => x && x !== '—' && x !== '-').join(' · ');
  }
  function textoDoCatalogo(nome) {
    const D = window.ItensDescricoes;
    return (D && nome && typeof D.html === 'function' && D.html(nome)) || '';
  }
  //  O que entra na nuvem do 📖: o item, as melhorias, o material e os encantos
  function descricaoDoItem(it) {
    const chave = chaveCatalogo(it), s = statsDoCatalogo(chave);
    const texto = textoDoCatalogo(chave) || (chave !== it.nome ? textoDoCatalogo(it.nome) : '');
    const ob = it.obj || {};
    const extras = [].concat(
      (ob.melh || []).filter(n => n !== 'Material especial').map(n => ({ ic: '⚒', n })),
      ob.mat ? [{ ic: '⚒', n: ob.mat }] : [],
      (ob.enc || []).filter(n => n !== '?').map(n => ({ ic: '✨', n })))
      .map(x => Object.assign(x, { h: textoDoCatalogo(x.n) }));
    return { chave, s, meta: metaDoItem(s), texto, extras };
  }
  // ── 📖 A DESCRIÇÃO DENTRO DO ✎ (10/12/2026) ──────────────────────────
  //  Pedido dele: "gostaria que estivesse dentro da caixa de texto rico, não
  //  uma aba de descrição do item". Ela entra no texto do item quando ele
  //  chega (Loja, catálogo, tesouro) com a caixa vazia; no que já estava na
  //  mochila, o «📖 pôr a descrição» escreve no começo do texto o que ainda
  //  não está lá. Daí em diante o texto é do jogador: ele corta, apaga,
  //  escreve por cima — e o botão só volta se o texto do livro sumir.
  function textoPlano(html) {
    return semAcento(String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ')
      .replace(/&[a-z]+;|&#\d+;/gi, ' ')).replace(/\s+/g, ' ').trim().toLowerCase();
  }
  //  Cada pedaço com a sua MARCA (o começo do texto do livro, ou o nome da
  //  melhoria): é por ela que se sabe se o pedaço já está no texto. A
  //  melhoria que o ⚒ gravou já tem a linha dela com o nome — não repete.
  function partesDaDescricao(it) {
    if (!String((it && it.nome) || '').trim()) return [];
    const d = descricaoDoItem(it), p = [];
    if (d.texto || d.s) {
      const meta = metaDoItem(d.s, true);
      p.push({ html: '<b>📖 ' + esc(d.chave) + '</b>' + (meta ? ' — ' + esc(meta) : '') + (d.texto ? '<br>' + d.texto : ''),
               marca: d.texto ? textoPlano(d.texto).slice(0, 60) : textoPlano('📖 ' + d.chave) });
    }
    d.extras.forEach(x => { if (x.h) p.push({ html: x.ic + ' <b>' + esc(x.n) + '.</b> ' + x.h, marca: textoPlano(x.n) }); });
    return p;
  }
  function descricaoQueFalta(it) {
    const tem = textoPlano(it && it.notas);
    return partesDaDescricao(it).filter(x => x.marca && tem.indexOf(x.marca) < 0);
  }
  //  Escreve no COMEÇO do texto do item o que falta; devolve se mexeu.
  function porDescricao(it) {
    const falta = descricaoQueFalta(it);
    if (!falta.length) return false;
    const atual = String(it.notas || '');
    it.notas = falta.map(x => '<div>' + x.html + '</div>').join('') + (temConteudo(atual) ? '<div><br></div>' + atual : '');
    return true;
  }
  //  O resumo da mochila: quantos de cada tipo e quanto valem pelo preço
  //  de tabela (o ⚒ grava o preço novo do item melhorado). A munição se
  //  conta por unidade (2 × "Flechas (20)" são 40), e o pacote aberto vale
  //  a fração que sobrou.
  function resumoMochila(f) {
    const r = { armas: 0, municao: 0, armaduras: 0, escudos: 0, gerais: 0, outros: 0, valor: 0, semPreco: 0 };
    (f.inventario || []).forEach(it => {
      const q = it.qtd || 0;
      if (!String(it.nome || '').trim() || !q) return;
      const chave = chaveCatalogo(it), s = statsDoCatalogo(chave);
      if (!s) r.outros += q;
      else if (s.kind === 'weapon') {
        if (s.prof === 'municao') r.municao += it.pacote ? q : q * ((pacoteDe(chave) || {}).n || 1);
        else r.armas += q;
      }
      else if (s.kind === 'armor') { if (/escudo/i.test(s.categoria || '')) r.escudos += q; else r.armaduras += q; }
      else r.gerais += q;
      const ob = it.obj || {};
      const preco = typeof ob.preco === 'number' ? ob.preco : s && typeof s.preco === 'number' ? s.preco : null;
      if (preco == null) r.semPreco++;
      else r.valor += preco * (it.pacote && it.pacote.n > 1 ? q / it.pacote.n : q);
    });
    r.valor = arredonda(r.valor);
    return r;
  }
  //  (a linha está sempre no HTML, escondida quando vazia, para o
  //  atualizarDerivados a refazer enquanto se digita a quantidade)
  function linhaResumoMochila(f) {
    const t = textoResumoMochila(f);
    return '<p class="fi-inv-resumo" data-der="invresumo"' + (t ? '' : ' hidden') + '>' + t + '</p>';
  }
  function textoResumoMochila(f) {
    const r = resumoMochila(f);
    const pl = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
    const partes = [
      r.armas && '⚔ ' + pl(r.armas, 'arma', 'armas'),
      r.municao && '🏹 ' + pl(r.municao, 'munição', 'munições'),
      r.armaduras && '🧥 ' + pl(r.armaduras, 'armadura', 'armaduras'),
      r.escudos && '✋ ' + pl(r.escudos, 'escudo', 'escudos'),
      r.gerais && '🎒 ' + pl(r.gerais, 'item geral', 'itens gerais'),
      r.outros && '❔ ' + pl(r.outros, 'outro', 'outros'),
    ].filter(Boolean);
    if (!partes.length) return '';
    const valor = r.valor ? ' — valem <strong>T$ ' + num(r.valor) + '</strong> pelo preço de tabela' +
      (r.semPreco ? ' (' + pl(r.semPreco, 'item sem preço', 'itens sem preço') + ')' : '') : '';
    return partes.join(' · ') + valor;
  }
  //  O que aponta para este item: as peças e os ataques
  function ligacoesDoItem(f, it) {
    const l = [];
    ['armadura', 'escudo'].forEach(k => {
      const x = objetoDaPeca(f, k), p = pecaDefesa(f, k);
      if (x && x.it === it) l.push((k === 'armadura' ? '🧥 ' : '✋ ') + (p.nome || k) + (p.ativo ? '' : ' (fora de uso)'));
    });
    (f.ataques || []).forEach(a => { const x = objetoDoAtaque(f, a); if (x && x.it === it) l.push('⚔ ' + (a.nome || 'ataque')); });
    return l;
  }
  //  Item com história (dano, avaria, encanto…) não se junta a outro de
  //  mesmo nome: a espada nova não pode herdar a avaria da velha
  function objetoMexido(it) {
    const o = it && it.obj;
    return !!(o && (o.dano || o.estado || o.mag || o.ajPv || o.ajRd || o.indestrutivel || o.melh || o.mat || o.enc));
  }
  //  Pilha (ideia 31): o golpe acerta UMA das três poções, não as três.
  //  Dano e avaria numa linha com mais de um separam uma unidade numa linha
  //  só dela, logo abaixo; consertada, ela volta para a pilha. A unidade não
  //  sai vestida: a pilha continua ocupando um só item vestido.
  function separarUm(f, it) {
    if (!it || (it.qtd || 0) <= 1) return it;
    const i = f.inventario.indexOf(it);
    if (i < 0) return it;
    const porUm = it.cada === false
      ? arredonda(it.pacote ? it.pacote.esp / it.pacote.n : (it.espacos || 0) / (it.qtd || 1)) : it.espacos;
    const um = { id: novoId(), nome: it.nome, qtd: 1, espacos: porUm, cada: true, obs: it.obs || '', notas: it.notas || '',
      aberto: false, vestido: false };
    if (it.obj) um.obj = JSON.parse(JSON.stringify(it.obj));
    it.qtd -= 1;
    if (it.cada === false) {
      if (it.pacote) espacosDoPacote(it);
      else it.espacos = arredonda(Math.max(0, (it.espacos || 0) - porUm));
    }
    f.inventario.splice(i + 1, 0, um);
    return um;
  }
  //  A unidade inteira de novo volta para uma pilha igual (mesmo nome,
  //  espaço, anotações e objeto); quem apontava para ela passa à pilha.
  function juntarDeVolta(f, it) {
    if (!it || objetoMexido(it) || (it.qtd || 0) !== 1 || it.cada === false) return it;
    const chave = x => String(x.nome || '').trim().toLowerCase();
    const obj = x => JSON.stringify(normObjeto(x.obj) || {});
    const pilha = f.inventario.find(x => x !== it && chave(x) === chave(it) && !objetoMexido(x) && obj(x) === obj(it) &&
      (x.obs || '') === (it.obs || '') && (x.notas || '') === (it.notas || '') &&
      (x.cada === false ? !!x.pacote : x.espacos === it.espacos));
    if (!pilha) return it;
    pilha.qtd = (pilha.qtd || 0) + 1;
    if (pilha.cada === false) espacosDoPacote(pilha);
    ['armadura', 'escudo'].forEach(k => {
      const p = f.equipDefesa && f.equipDefesa[k];
      if (p && p.itemId === it.id) { p.itemId = pilha.id; sujar(f.id, 'equipDefesa'); }
    });
    (f.ataques || []).forEach(a => {
      if (a.itemId === it.id) { a.itemId = pilha.id; sujar(f.id, 'ataques'); }
      if (a.municao && a.municao.item === it.id) { a.municao.item = pilha.id; sujar(f.id, 'ataques'); }
    });
    f.inventario.splice(f.inventario.indexOf(it), 1);
    return pilha;
  }
  // ── REGRAS OPCIONAIS LIGADAS NESTA FICHA (Heróis de Arton) ───────
  //  Defesa Épica: +⌊nível ÷ 2⌋ na Defesa (só quando ligada). Lesões:
  //  quantas lesões a ficha carrega — cada uma vale −2 em todo teste de
  //  perícia (ver calcPericia). Ambas moram em f.regras (normalizar).
  function defesaEpica(f) {
    return (f.regras && f.regras.defesaEpica) || regra(f, 'defesaEpica') ? Math.floor(nivel(f) / 2) : 0;
  }
  //  ⚖ a regra opcional está ligada na campanha desta ficha? (js/regras-mesa.js)
  function regra(f, k) { return !!(window.GA_RegrasMesa && window.GA_RegrasMesa.vale(f, k)); }
  function lesoes(f) { return (f.regras && f.regras.lesoes) || 0; }

  //  ── ⚙ CONDIÇÕES NA CONTA (26/11/2026, pedido dele: um ALTERNADOR) ──
  //  Desligado (o padrão), a ficha só MOSTRA, como sempre foi. Ligado
  //  (f.regras.condAuto), os −X das condições do livro entram nas contas.
  //  A regra da p. 394 manda: condições de MESMO efeito não se somam
  //  ("desprevenido e vulnerável sofre –5 na Defesa, não –7") — então cada
  //  efeito pega só o MAIOR. As que trazem outras dentro (Exausto = debilitado,
  //  lento e vulnerável) são abertas antes. Ficam de fora, de propósito, o que
  //  não é número fixo: Caído na Defesa (depende de quem ataca: use o chip da
  //  Situação no alvo), Indefeso em Reflexos (falha automática), deslocamento.
  const COND_DENTRO = {
    'exausto': ['debilitado', 'lento', 'vulneravel'], 'fatigado': ['fraco', 'vulneravel'],
    'cego': ['desprevenido', 'lento'], 'agarrado': ['desprevenido', 'imovel'],
    'enredado': ['lento', 'vulneravel'], 'indefeso': ['desprevenido'],
    'atordoado': ['desprevenido'], 'surpreendido': ['desprevenido'],
    'inconsciente': ['indefeso', 'desprevenido'], 'paralisado': ['imovel', 'indefeso', 'desprevenido'],
    'petrificado': ['inconsciente', 'indefeso', 'desprevenido'],
  };
  //  efeito → [condição, quanto]
  const COND_PEN = {
    defesa:    [['desprevenido', 5], ['vulneravel', 2], ['indefeso', 10]],
    reflexos:  [['desprevenido', 5]],
    medo:      [['abalado', 2], ['apavorado', 5]],
    fisico:    [['fraco', 2], ['debilitado', 5]],
    mental:    [['frustrado', 2], ['esmorecido', 5]],
    cego:      [['cego', 5]],
    ataque:    [['ofuscado', 2], ['enredado', 2], ['agarrado', 2]],
    corpo:     [['caido', 5]],
    percepcao: [['ofuscado', 2], ['fascinado', 5]],
    iniciativa:[['surdo', 5]],
  };
  const NOME_PEN = { defesa: 'Defesa', reflexos: 'Reflexos', medo: 'perícias', fisico: 'For/Des/Con e perícias delas',
    mental: 'Int/Sab/Car e perícias delas', cego: 'perícias de For/Des', ataque: 'ataque', corpo: 'ataque corpo a corpo',
    percepcao: 'Percepção', iniciativa: 'Iniciativa' };
  function condAutoLigada(f) { return !!(f && f.regras && f.regras.condAuto); }
  function condPen(f) {
    const vazio = {};
    if (!condAutoLigada(f) || !Array.isArray(f.condicoes)) return vazio;
    const tem = {};
    const abrir = k => { if (tem[k]) return; tem[k] = 1; (COND_DENTRO[k] || []).forEach(abrir); };
    f.condicoes.forEach(abrir);
    const out = {};
    Object.keys(COND_PEN).forEach(ef => {
      let melhor = null;
      COND_PEN[ef].forEach(([k, v]) => { if (tem[k] && (!melhor || v > melhor.v)) melhor = { v: v, de: k }; });
      if (melhor) out[ef] = melhor;
    });
    //  o "Você caído" do chip da Situação já tira os −5: não conta duas vezes
    if (out.corpo && f.situacao && f.situacao.caido) delete out.corpo;
    return out;
  }
  function nomeCondK(k) { const c = acharCond(k); return c ? c.nome : k; }
  //  o −X total de uma perícia (sem o ataque, que soma por fora)
  function penCondPericia(f, P, e) {
    const c = condPen(f);
    if (!P || !Object.keys(c).length) return { v: 0, partes: [] };
    const a = atrPericia(P, e), partes = [];
    const add = ef => { if (c[ef]) partes.push({ v: c[ef].v, de: c[ef].de }); };
    add('medo');
    if (a === 'for' || a === 'des' || a === 'con') add('fisico');
    if (a === 'int' || a === 'sab' || a === 'car') add('mental');
    if (a === 'for' || a === 'des') add('cego');
    if (P.chave === 'percepcao') add('percepcao');
    if (P.chave === 'reflexos') add('reflexos');
    if (P.chave === 'iniciativa') add('iniciativa');
    return { v: partes.reduce((s, x) => s + x.v, 0), partes };
  }
  //  ── ✨ O BRILHO DOS NÚMEROS MEXIDOS (26/11/2026, pedido dele) ──
  //  Número que um efeito mexeu (⚡ efeitos em jogo com ∑ — magias, poderes,
  //  efeitos em área puxados para o painel — e as condições com o ⚙ ligado)
  //  ganha cor: o que SOBE fica vivo, com um brilho que passa rápido; o que
  //  DESCE fica apagado, com uma sombra que passa devagar. Saldo zero, nada.
  function brilho(n) { return n > 0 ? ' ga-brilho-bom' : n < 0 ? ' ga-brilho-ruim' : ''; }
  function efPericia(f, P, e) { return P ? bonusEmJogo(f, 'pericia', P.chave) - penCondPericia(f, P, e).v : 0; }
  function efAtaque(f, a) {
    const P = D.pericia(a.pericia);
    return efPericia(f, P, f.pericias[a.pericia]) + bonusEmJogo(f, 'ataque') - penCondAtaque(f, a);
  }
  function efDefesa(f) { return bonusEmJogo(f, 'defesa') - ((condPen(f).defesa || {}).v || 0); }
  function textoPenCond(partes) {
    return partes.length ? 'Condições na conta: ' + partes.map(x => '−' + x.v + ' ' + nomeCondK(x.de)).join(' · ') : '';
  }
  function defesa(f) {
    return 10 + somaAtrDefesa(f) + defesaDasPecas(f) +
           f.defesa.armadura + f.defesa.escudo + f.defesa.outros + somaFontesDefesa(f) +
           defesaEpica(f) +                     // regra opcional Defesa Épica (p.297)
           bonusEmJogo(f, 'defesa') +           // os efeitos em jogo com ✓ somar
           somaAuto(autoDe(f, 'defesa')) -      // ⚡ os poderes que somam sozinhos
           ((condPen(f).defesa || {}).v || 0) - // ⚙ condições na conta (só se ligado)
           avariaNaDefesa(f);                   // 🛡 armadura/escudo avariado em uso (Ameaças p. 375)
  }
  // Carga = 10 espaços + 2 por ponto de Força, ou −1 por ponto negativo (p. 141)
  function cargaMax(f) {
    const F = atr(f, 'for');
    return (F >= 0 ? 10 + 2 * F : 10 + F) + (f.carga.outros || 0) + somaAuto(autoDe(f, 'carga'));
  }
  //  O `carga.outros` já entrava na conta desde sempre, mas não tinha campo
  //  em lugar nenhum da tela — dava para aumentar o limite só editando o
  //  backup .json. Agora ele aparece nos dois lugares em que se lê a carga
  //  (o cartão Defesa & Carga e o topo do 🎒 Inventário), com esta dica.
  const DICA_CARGA_OUTROS =
    'Espaços de carga que vêm de FORA da conta do livro (10 + 2 × Força, p. 141): ' +
    'um poder, uma mochila que carrega por você, a besta de carga do grupo ' +
    '(10/15/20 espaços, Ameaças de Arton p. 416), uma decisão da sua mesa. ' +
    'Pode ser negativo, para quando algo TIRA espaço.';
  // Treino: +2 (1º–6º), +4 (7º–14º), +6 (15º+) — p. 114
  function treino(n, treinada) {
    if (!treinada) return 0;
    return n >= 15 ? 6 : n >= 7 ? 4 : 2;
  }
  // Perícia = ⌊nível ÷ 2⌋ + atributo-chave + treino + outros − armadura
  //  `e` é a entrada da perícia nesta ficha ({treinada, outros}). Vem
  //  separada porque Ofício tem uma entrada por especialidade, e todas
  //  usam esta mesma conta.
  //  O bônus que os EFEITOS EM JOGO ligados e marcados para «somar» jogam num
  //  alvo. `alvo`: 'pericia' (com a chave), 'ataque', 'dano' ou 'defesa'. Só entram os
  //  ATIVOS e com ✓ somar — o resto é lembrete. `tudo` vale para o que se ROLA
  //  (perícia, ataque e dano); a Defesa é alcance à parte. O 'tudo'/'pericias' chega
  //  ao ataque pela própria perícia (o ataque é um teste de Luta/Pontaria), e
  //  por isso o ataque só soma POR AQUI o 'ataquedano' — para não contar duas vezes.
  function bonusEmJogo(f, alvo, chave) {
    const lista = f && f.efeitosEmJogo;
    if (!Array.isArray(lista)) return 0;
    return lista.reduce((s, ef) => {
      if (!ef.ativo || !ef.somar || !ef.valor) return s;
      const a = ef.alcance;
      let bate = false;
      if (alvo === 'pericia')     bate = (a === 'tudo' || a === 'pericias' || (a === 'pericia' && ef.pericia === chave));
      else if (alvo === 'ataque') bate = (a === 'ataquedano');
      else if (alvo === 'dano')   bate = (a === 'tudo' || a === 'ataquedano');
      else if (alvo === 'defesa') bate = (a === 'defesa');
      return bate ? s + ef.valor : s;
    }, 0);
  }
  //  As fontes "em jogo" ATIVAS que tocam este alvo (para o breakdown e a
  //  marca na perícia) — aqui o ataque enxerga 'tudo' também, porque é mostra.
  function efeitosDoAlvo(f, alvo, chave) {
    const lista = f && f.efeitosEmJogo;
    if (!Array.isArray(lista)) return [];
    return lista.filter(ef => {
      if (!ef.ativo) return false;
      const a = ef.alcance;
      if (alvo === 'pericia') return a === 'tudo' || a === 'pericias' || (a === 'pericia' && ef.pericia === chave);
      if (alvo === 'ataque')  return a === 'tudo' || a === 'ataquedano';
      if (alvo === 'dano')    return a === 'tudo' || a === 'ataquedano';
      if (alvo === 'defesa')  return a === 'defesa';
      if (alvo === 'desloc')  return a === 'deslocamento';
      return false;
    });
  }
  //  O "de onde veio" para a dica da perícia/ataque/Defesa afetada: só os
  //  efeitos que SOMAM (os que mexem no número), com a fonte e o sinal.
  function resumoEfj(f, alvo, chave) {
    const efs = efeitosDoAlvo(f, alvo, chave).filter(ef => ef.somar && ef.valor);
    if (!efs.length) return '';
    return 'Com os efeitos em jogo: ' + efs.map(ef => sinal(ef.valor) + ' ' + (ef.fonte || 'sem fonte')).join(' · ');
  }

  // ═══ ⚡ OS PODERES QUE SOMAM SOZINHOS (10/12/2026) ═══════════════════
  //  Pedido dele: "todos os poderes que aumentem algo possam ser
  //  automáticos". O QUE cada poder soma está em js/poderes-auto-data.js
  //  (GA_PODERES_AUTO, pela chave do livro). Aqui moram as FONTES (o que
  //  esta ficha tem e está na tabela), o LIGADO de cada efeito e a soma por
  //  alvo, que as contas de sempre (perícia, ataque, dano, Defesa, PV, PM,
  //  deslocamento, RD, carga) chamam do mesmo jeito que chamam o ⚡ em jogo.
  //
  //  f.auto = { ver: 1, f: { [chave]: { l: '10', e: { i0: '<escolha>' } } } }
  //    chave  a MESMA do custo em PM: 'poder:<id na ficha>' ou
  //           'fixa:<classe>:<nome>' (a habilidade de classe não é objeto)
  //    l      um caractere por efeito, na ordem da tabela: '1' é ligado
  //    e      a escolha do jogador (o id do ataque, a chave da perícia),
  //           por efeito: 'i0', 'i1'… e não 0, 1…, porque o banco devolve
  //           um objeto de chaves numéricas como lista
  //    ver    a ficha de ANTES de 10/12/2026 não tem. Nela nada liga
  //           sozinho: o jogador pode ter escrito o bônus à mão em «outros»
  //           e ele contaria duas vezes — a faixa no topo da aba Poderes
  //           pergunta. Com `ver`, o efeito sem escolha gravada nasce
  //           LIGADO se vale sempre e desligado se é condicional (`c`: a
  //           fúria, a postura, o "quando usar").
  //  Nada aqui se decide no normalizar a partir do conteúdo da ficha: dois
  //  aparelhos com a mesma ficha chegam sempre ao mesmo número.

  //  As habilidades de classe que a ficha TEM agora: as alcançadas pelo
  //  nível e não tiradas, e as acrescentadas à mão (o mesmo que o cartão
  //  🎓 desenha, em fixasDaClasse).
  function fixasAtivas(f) {
    const MAPA = window.GA_HABILIDADES_CLASSE;
    if (!MAPA) return [];
    const out = [];
    (f.classes || []).forEach(c => {
      const k = c && c.classe;
      if (!k || !Array.isArray(MAPA[k])) return;
      const n = f.classes.reduce((m, x) => x.classe === k ? Math.max(m, x.nivel || 0) : m, 0);
      MAPA[k].forEach(a => { if (n >= a.nivel && !fixaRemovida(f, chaveFixa(k, a.nome))) out.push({ classe: k, nome: a.nome }); });
    });
    (f.fixasExtras || []).forEach(x => { if (x && x.classe && x.nome) out.push({ classe: x.classe, nome: x.nome }); });
    return out;
  }
  function fontesAuto(f) {
    const T = window.GA_PODERES_AUTO;
    if (!T || !f) return [];
    const out = [], vistas = {};
    (f.poderes || []).forEach(p => {
      const efs = p && p.pid && T[p.pid];
      //  o simbionte cuja implantação falhou não faz efeito nenhum
      if (!Array.isArray(efs) || p.implante === 'falhou') return;
      out.push({ chave: chavePmPoder(p), nome: p.nome || '', efs: efs, classe: p.classe || '', distincao: p.distincao || '' });
    });
    fixasAtivas(f).forEach(x => {
      const k = chaveFixa(x.classe, x.nome), efs = T[k];
      if (!Array.isArray(efs) || vistas[k]) return;
      vistas[k] = 1;
      out.push({ chave: k, nome: x.nome, efs: efs, classe: x.classe, distincao: '' });
    });
    return out;
  }
  function fonteAuto(f, chave) { return fontesAuto(f).find(x => x.chave === chave) || null; }
  function estadoAuto(f, chave) {
    const m = f && f.auto && f.auto.f;
    return (m && m[chave]) || null;
  }
  function autoLigado(f, fo, i) {
    const st = estadoAuto(f, fo.chave);
    if (st && i < st.l.length) return st.l.charAt(i) === '1';
    return !!(f.auto && f.auto.ver) && !fo.efs[i].c;
  }
  function autoEscolha(f, fo, i) {
    const st = estadoAuto(f, fo.chave);
    return (st && st.e && st.e['i' + i]) || '';
  }
  //  Grava a linha da fonte com o estado de AGORA (o padrão vira escolha
  //  explícita) — é o que o clique e a faixa dos antigos mexem.
  function gravaAuto(f, fo) {
    if (!f.auto || typeof f.auto !== 'object') f.auto = { f: {} };
    if (!f.auto.f) f.auto.f = {};
    const velho = f.auto.f[fo.chave] || {};
    const l = fo.efs.map((ef, i) => autoLigado(f, fo, i) ? '1' : '0').join('');
    return (f.auto.f[fo.chave] = { l: l, e: Object.assign({}, velho.e || {}) });
  }
  //  A condição que a ficha MEDE sozinha: a armadura vestida (o ✓ da peça,
  //  o mesmo da Defesa e da penalidade) e se ela é pesada.
  function armaduraVestida(f) {
    const p = pecaDefesa(f, 'armadura');
    return !!(p.ativo && (String(p.nome || '').trim() || p.defesa));
  }
  function autoCondOk(f, q) {
    if (!q) return true;
    const vestida = armaduraVestida(f), pesada = vestida && armaduraPesada(f);
    return q === 'pesada' ? pesada : q === 'semPesada' ? !pesada
      : q === 'semArmadura' ? !vestida : q === 'armadura' ? vestida : true;
  }
  //  O nível que conta para o poder que cresce "por nível na classe": a
  //  variante (Alquimista, do Inventor) conta como a classe de que veio,
  //  porque ela usa a lista de poderes da básica.
  function nivelDaClasseAuto(f, classe) {
    if (!classe) return nivel(f);
    return (f.classes || []).reduce((s, c) => {
      const C = c && D.classe(c.classe);
      const base = (C && C.de) || (c && c.classe);
      return s + (c && (c.classe === classe || base === classe) ? Math.max(0, c.nivel || 0) : 0);
    }, 0);
  }
  function contadorAuto(f, ef, fo) {
    const n = nivel(f);
    switch (ef.x) {
      case 'nivel':      return n;
      case 'classe':     return nivelDaClasseAuto(f, fo.classe);
      case 'tormenta':   return Math.max(0, totalDaTormenta(f) - 1);   // os OUTROS poderes da Tormenta
      case 'dist':       return nDistincao(f, fo.distincao);
      case 'distOutros': return Math.max(0, nDistincao(f, fo.distincao) - 1);
      case 'patamar':    return Math.max(0, ['iniciante', 'veterano', 'campeão', 'lenda'].indexOf(patamar(n)));
      case 'impar':      return Math.ceil(n / 2);
      //  "para cada outro poder que você possua que tenha Encouraçado como
      //  pré-requisito": o pré-requisito copiado em cada poder da ficha, item a
      //  item ("Conjurador Encouraçado" é outro poder e não conta)
      case 'req': {
        const alvo = semAcento(ef.req || '').trim();
        return (f.poderes || []).filter(q => chavePmPoder(q) !== fo.chave &&
          String(q.preReq || '').split(/[,;]/).some(x => semAcento(x).trim() === alvo)).length;
      }
    }
    return 0;
  }
  //  valor = v + p × ⌊(C − desde) ÷ cada⌋, até max (+ o atributo, se houver)
  function valorAuto(f, ef, fo) {
    let v = Number(ef.v) || 0;
    if (ef.x) v += (Number(ef.p) || 0) * Math.max(0, Math.floor((contadorAuto(f, ef, fo) - (ef.desde || 0)) / (ef.cada || 1)));
    if (ef.max != null) v = Math.min(v, ef.max);
    if (ef.atr) v += atrBase(f, ef.atr);
    return v;
  }
  //  Os efeitos LIGADOS que caem num alvo, cada um com o nome da fonte e o
  //  valor de agora. `bate(ef, escolha)` decide o resto (qual perícia, qual
  //  ataque). O efeito que pede escolha e ainda não tem não soma em nada.
  function efeitosAuto(f, alvos, bate) {
    const out = [];
    fontesAuto(f).forEach(fo => fo.efs.forEach((ef, i) => {
      if (alvos.indexOf(ef.a) < 0 || !autoLigado(f, fo, i) || !autoCondOk(f, ef.q)) return;
      const escolha = ef.e ? autoEscolha(f, fo, i) : '';
      if (ef.e && !escolha) return;
      if (bate && !bate(ef, escolha)) return;
      const v = valorAuto(f, ef, fo);
      if (v) out.push({ nome: fo.nome, v: v, ef: ef });
    }));
    return out;
  }
  function somaAuto(lista) { return lista.reduce((s, x) => s + x.v, 0); }
  function autoDe(f, alvo) { return efeitosAuto(f, [alvo]); }
  //  "Testes de resistência" são as três perícias de resistência (p. 114).
  function autoPericia(f, chave) {
    const resist = chave === 'fortitude' || chave === 'reflexos' || chave === 'vontade';
    return efeitosAuto(f, ['pericia', 'pericias', 'resist'], (ef, esc) =>
      ef.a === 'pericias' || (ef.a === 'resist' && resist) ||
      (ef.a === 'pericia' && (ef.e === 'pericia' ? esc === chave : ef.k === chave)));
  }
  //  O ataque de Pontaria é à distância; o resto, corpo a corpo. A arma de
  //  arremesso (pelo nome, a mesma lista da Acuidade) entra no "corpo a
  //  corpo e de arremesso" mesmo atirada.
  function autoAtq(f, a, alvo) {
    if (!f || !a) return [];
    const dist = a.pericia === 'pontaria';
    return efeitosAuto(f, [alvo], (ef, esc) => {
      if (ef.e === 'ataque') return !!a.id && esc === a.id;
      if (ef.alc === 'cac') return !dist;
      if (ef.alc === 'dist') return dist;
      if (ef.alc === 'cacArr') return !dist || ARMAS_ARREMESSO.indexOf(armaDoNome(a.nome)) >= 0;
      return true;
    });
  }
  //  A margem e o multiplicador de um ataque com o que os poderes somam
  //  (Ataque Preciso: 19 vira 17; ×2 vira ×3).
  function margemAtq(f, a) { return Math.max(2, margemDe(a && a.critico) - somaAuto(autoAtq(f, a, 'margem'))); }
  function multAtq(f, a) { return Math.min(10, multiplicadorCritico(a && a.critico) + somaAuto(autoAtq(f, a, 'mult'))); }
  //  "Ataque Poderoso +5, Fúria +2" — para a pílula da rolagem e as dicas.
  function resumoAuto(lista) { return lista.map(x => x.nome + ' ' + sinal(x.v)).join(', '); }

  //  ── O que se lê no cartão ──
  const AUTO_ALC = { cac: ' corpo a corpo', dist: ' à distância', cacArr: ' corpo a corpo e de arremesso' };
  const AUTO_Q = { pesada: 'com armadura pesada', semPesada: 'sem armadura pesada', semArmadura: 'sem armadura', armadura: 'de armadura' };
  function rotuloAuto(ef, v, escolha) {
    const s = sinal(v), alc = (ef.alc && AUTO_ALC[ef.alc]) || '';
    switch (ef.a) {
      case 'pericia': {
        const P = D.pericia(ef.e === 'pericia' ? escolha : ef.k);
        return s + ' em ' + (P ? P.nome : 'uma perícia');
      }
      case 'pericias': return s + ' em testes de perícia';
      case 'resist':   return s + ' em testes de resistência';
      case 'ataque':   return s + ' no ataque' + alc;
      case 'dano':     return s + ' no dano' + alc;
      case 'margem':   return s + ' na margem de ameaça' + alc;
      case 'mult':     return s + ' no multiplicador de crítico' + alc;
      case 'defesa':   return s + ' na Defesa';
      case 'pv':       return s + ' PV';
      case 'pm':       return s + ' PM';
      case 'desloc':   return s + ' m de deslocamento';
      case 'rd':       return 'RD ' + v;
      case 'carga':    return s + ' espaços de carga';
      case 'penArm':   return 'penalidade de armadura −' + v;
    }
    return s;
  }
  function explicaEscala(ef) {
    if (!ef.x) return '';
    const c = ef.cada > 1 ? ef.cada : 0;
    const por = {
      nivel:      c ? 'a cada ' + c + ' níveis' : 'por nível',
      classe:     c ? 'a cada ' + c + ' níveis na classe' : 'por nível na classe',
      tormenta:   c ? 'a cada ' + c + ' outros poderes da Tormenta' : 'por outro poder da Tormenta',
      dist:       c ? 'a cada ' + c + ' poderes da distinção' : 'por poder da distinção',
      distOutros: c ? 'a cada ' + c + ' outros poderes da distinção' : 'por outro poder da distinção',
      patamar:    'por patamar depois de iniciante',
      impar:      'por nível ímpar',
      req:        'por outro poder seu que tem ' + (ef.req || '') + ' como pré-requisito',
    }[ef.x] || '';
    return sinal(ef.p || 0) + ' ' + por + (ef.desde ? ', a partir do ' + ef.desde + 'º' : '') + (ef.max != null ? ', até ' + ef.max : '');
  }
  function seletorAuto(f, ef, fo, i, escolha) {
    const ops = ef.e === 'ataque'
      ? (f.ataques || []).filter(a => a.id).map(a => [a.id, a.nome || 'ataque sem nome'])
      : D.PERICIAS.map(P => [P.chave, P.nome]);
    const vazio = ef.e === 'ataque' ? (ops.length ? 'em qual ataque?' : 'nenhum ataque na ficha') : 'em qual perícia?';
    return `<select class="fi-sel fi-sel--mini fi-auto-sel" data-auto-k="${esc(fo.chave)}" data-auto-ef="${i}"
              aria-label="${ef.e === 'ataque' ? 'Em qual ataque' : 'Em qual perícia'} vale o ${esc(rotuloAuto(ef, valorAuto(f, ef, fo), ''))} de ${esc(fo.nome)}">
        <option value="">${esc(vazio)}</option>
        ${ops.map(([v, n]) => `<option value="${esc(v)}"${v === escolha ? ' selected' : ''}>${esc(n)}</option>`).join('')}
      </select>`;
  }
  //  A faixa ⚡ do cartão: um interruptor por efeito, com o valor de AGORA.
  //  Tracejado é o condicional (liga na hora em que vale); apagado é o que
  //  está ligado mas não vale agora (a armadura não é a que o poder pede).
  function faixaAuto(f, chave) {
    const fo = fonteAuto(f, chave);
    if (!fo) return '';
    const chips = fo.efs.map((ef, i) => {
      const lig = autoLigado(f, fo, i), vale = autoCondOk(f, ef.q);
      const escolha = ef.e ? autoEscolha(f, fo, i) : '';
      const dica = [
        lig ? 'Ligado: entra na conta.' : 'Desligado: fica fora da conta.',
        ef.c ? 'Depende do que acontece na mesa: ligue enquanto estiver valendo.' : '',
        ef.q ? 'Só vale ' + AUTO_Q[ef.q] + (vale ? ' — e vale agora.' : ' — não vale agora; a ficha confere sozinha.') : '',
        ef.x ? 'Cresce: ' + explicaEscala(ef) + '.' : '',
        ef.atr ? 'Soma também a ' + nomeAtr(ef.atr) + '.' : '',
        ef.e && !escolha ? 'Escolha ao lado onde ele vale.' : '',
        'Clique para ' + (lig ? 'desligar.' : 'ligar.'),
      ].filter(Boolean).join(' ');
      return `<span class="fi-auto-item">
          <button type="button" class="fi-mini fi-auto-chip${lig ? ' fi-mini--on' : ''}${ef.c ? ' fi-auto-chip--cond' : ''}${lig && !vale ? ' fi-auto-chip--parado' : ''}"
                  data-acao="auto-liga" data-k="${esc(chave)}" data-ef="${i}" aria-pressed="${lig}"
                  title="${esc(dica)}">${esc(rotuloAuto(ef, valorAuto(f, ef, fo), escolha))}</button>${ef.e ? seletorAuto(f, ef, fo, i, escolha) : ''}
        </span>`;
    }).join('');
    return `<div class="fi-auto" role="group" aria-label="O que ${esc(fo.nome)} soma na ficha">
        <span class="fi-auto-rot" title="Ligado, o número entra na conta e aparece no ⓘ com o nome do poder. Tracejado: só quando valer — ligue na hora.">⚡ Soma na ficha</span>${chips}
      </div>`;
  }
  //  A linha ⚡ embaixo do ataque: o que os poderes ligados mudam NELE
  //  (o número de ataque e o dano já vêm somados; a margem e o
  //  multiplicador valem no 💥 e na fila do alvo).
  function linhaAutoAtq(f, a) {
    const por = {};
    ['ataque', 'dano', 'margem', 'mult'].forEach(k => autoAtq(f, a, k).forEach(x => {
      (por[x.nome] = por[x.nome] || []).push(rotuloAuto(Object.assign({}, x.ef, { alc: '' }), x.v, ''));
    }));
    const nomes = Object.keys(por);
    if (!nomes.length) return '';
    return `<span class="fi-atq-auto">⚡ ${nomes.map(n => `<strong>${esc(n)}</strong> ${esc(por[n].join(', '))}`).join(' · ')}</span>`;
  }
  //  A etiqueta do cabeçalho do cartão, para ver sem abrir.
  function etiquetaAuto(f, chave) {
    const fo = fonteAuto(f, chave);
    if (!fo) return '';
    const n = fo.efs.filter((ef, i) => autoLigado(f, fo, i) && autoCondOk(f, ef.q)).length;
    return `<span class="fi-pod-tag fi-pod-tag--auto${n ? ' fi-pod-tag--auto-on' : ''}"
      title="${n ? 'Soma sozinho na ficha (' + n + ' de ' + fo.efs.length + ' ligado' + (n > 1 ? 's' : '') + ')' : 'Pode somar sozinho na ficha — está desligado'}">⚡${n ? ' somando' : ''}</span>`;
  }
  //  O que pode estar escrito À MÃO e contaria duas vezes com o poder ligado.
  function maoQuePodeDobrar(f) {
    const p = [];
    if (f.defesa && f.defesa.outros) p.push('Defesa «outros» ' + sinal(f.defesa.outros));
    D.PERICIAS.forEach(P => { const e = f.pericias[P.chave]; if (e && e.outros) p.push(P.nome + ' «outros» ' + sinal(e.outros)); });
    if (f.pv && f.pv.outros) p.push('PV ' + sinal(f.pv.outros) + ' à mão');
    if (f.pm && f.pm.outros) p.push('PM ' + sinal(f.pm.outros) + ' à mão');
    if (f.carga && f.carga.outros) p.push('carga ' + sinal(f.carga.outros) + ' à mão');
    deslocMods(f).forEach(x => { if (x.valor) p.push('deslocamento ' + sinal(x.valor) + ' m' + (x.de ? ' (' + x.de + ')' : '')); });
    (f.reducoes || []).forEach(x => { if (parseInt(x.valor, 10)) p.push('RD ' + x.valor + (x.do_ ? ' (' + x.do_ + ')' : '')); });
    (f.ataques || []).forEach(a => { if (a.extra) p.push((a.nome || 'ataque') + ' extra ' + sinal(a.extra)); });
    return p;
  }
  //  A faixa da ficha de ANTES (sem `ver`): só aparece se há poder com
  //  bônus que vale sempre e que o jogador ainda não decidiu.
  function avisoAuto(f) {
    if (f.auto && f.auto.ver) return '';
    const fontes = fontesAuto(f).filter(fo => fo.efs.some(ef => !ef.c) && !estadoAuto(f, fo.chave));
    if (!fontes.length) return '';
    const maos = maoQuePodeDobrar(f);
    const nomes = fontes.map(x => x.nome);
    return `
      <div class="fi-auto-aviso" role="note">
        <p><strong>⚡ Os poderes agora somam sozinhos.</strong> Esta ficha é de antes, por isso eles
          começaram <strong>desligados</strong>: ${nomes.length === 1 ? 'um poder tem' : nomes.length + ' poderes têm'}
          bônus que vale sempre (${esc(nomes.slice(0, 6).join(', '))}${nomes.length > 6 ? '…' : ''}).</p>
        ${maos.length ? `<p class="fi-auto-aviso-mao">Escrito à mão nesta ficha — se algum destes já é o bônus de um poder, tire daí
          antes de ligar, senão conta duas vezes: ${esc(maos.slice(0, 8).join(' · '))}${maos.length > 8 ? '…' : ''}.</p>` : ''}
        <p class="fi-auto-aviso-acoes">
          <button type="button" class="ga-btn-principal" data-acao="auto-ver-liga">⚡ Ligar os que valem sempre</button>
          <button type="button" class="ga-btn-sec" data-acao="auto-ver-deixa">Deixar desligados</button>
        </p>
        <p class="fi-auto-aviso-nota">Dá para ligar e desligar cada um depois, no ⚡ do cartão do poder.</p>
      </div>`;
  }
  //  Poder novo numa ficha de antes que ainda não tem nada a somar: não há
  //  o que contar duas vezes, então ela passa a ser "de agora" (e o poder
  //  que entra nasce ligado). Chamado ANTES de pôr o poder na ficha.
  function autoAntesDeGanhar(f) {
    if (!f || (f.auto && f.auto.ver)) return;
    if (fontesAuto(f).some(fo => fo.efs.some(ef => !ef.c))) return;
    f.auto = Object.assign({ f: {} }, f.auto, { ver: 1 });
    sujar(f.id, 'auto');
  }

  function calcPericia(f, P, e) {
    if (!P) return 0;
    const n = nivel(f);
    let v = Math.floor(n / 2) + atr(f, atrPericia(P, e)) + treino(n, (e || {}).treinada) + ((e || {}).outros || 0);
    if (P.armadura) v -= penalidadeArmadura(f);
    //  Regra opcional Lesões (p.304): −2 CUMULATIVO em todo teste de
    //  perícia. Cai aqui, no único lugar por onde passam perícia, ofício,
    //  ataque e manobra — que são, todos, testes de perícia.
    v -= 2 * lesoes(f);
    //  O modificador de TAMANHO (Tabela 1-21, p. 107) entra aqui, na
    //  perícia que a tabela nomeia — e em nenhuma outra. Médio é 0, que é
    //  a ficha de quase todo mundo; quem é Pequeno ou Grande vê o número
    //  mudar, e a linha da perícia diz de onde ele vem.
    if (P.chave === D.PERICIA_DO_TAMANHO) v += modFurtividade(f);
    v += bonusEmJogo(f, 'pericia', P.chave);     // os efeitos em jogo com ✓ somar
    v += somaAuto(autoPericia(f, P.chave));      // ⚡ os poderes que somam sozinhos
    v -= penCondPericia(f, P, e).v;               // ⚙ condições na conta (só se ligado)
    return v;
  }

  // ── O QUE O TAMANHO FAZ (Tabela 1-21, p. 107) ────────────────────
  //  Pedido dele em 01/11/2026: "o tamanho deve ter seus benefícios
  //  automáticos". Dos quatro, DOIS entram sozinhos na conta:
  //    · Furtividade — soma na perícia, como o treino soma (calcPericia)
  //    · manobras    — soma no teste de manobra, o ✊ ao lado de Luta
  //  Os outros dois são leitura, e de propósito: o espaço ocupado é mapa,
  //  e o passo de dano das armas depende da ARMA que está na mão —
  //  empunhar uma de outra categoria de tamanho dá −5 no ataque em vez de
  //  passo (p. 107). O número aparece, o jogador decide.
  function tamMod(f) { return D.tamanhoMod(f.tamanho); }
  function modFurtividade(f) { return tamMod(f).furtividade; }
  function modManobra(f) { return tamMod(f).manobras; }
  //  O teste de manobra É um teste de ataque corpo a corpo, feito com
  //  Luta mesmo por quem está de arma à distância (p. 234), mais o
  //  modificador de tamanho.
  function valorManobra(f) { return valorPericia(f, D.PERICIA_DA_MANOBRA) + modManobra(f); }
  function valorPericia(f, chave) {
    return calcPericia(f, D.pericia(chave), f.pericias[chave]);
  }
  function valorOficio(f, i) {
    return calcPericia(f, D.pericia('oficio'), f.oficios[i]);
  }
  // "Ofício (alquimista)" — como o livro escreve, e como o log da mesa
  // precisa mostrar para não sair três "Ofício" iguais.
  function nomeOficio(o) {
    return 'Ofício' + (o && o.esp ? ' (' + o.esp + ')' : '');
  }
  //  "Misticismo (Sab)" — quando a linha sai do atributo do livro, quem
  //  lê a rolagem na mesa precisa ver POR QUE aquele número é aquele.
  //  Quando não sai, o nome vai limpo, como sempre foi.
  function nomeRolado(P, e, nome) {
    return (nome || (P ? P.nome : '')) +
      (trocouAtr(P, e) ? ' (' + atrCurto(atrPericia(P, e)) + ')' : '');
  }
  // CD das suas habilidades = 10 + ⌊nível ÷ 2⌋ + atributo-chave
  function cdBase(f) { return 10 + Math.floor(nivel(f) / 2) + atr(f, f.cdAtributo); }
  //  As duas CDs de verdade: a base mais o "Outros" avulso de cada lado.
  //  A CD de magia e a de habilidade partem do mesmo atributo-chave (o
  //  seletor continua um só), mas somam bônus de fora independentes.
  function cdMagias(f) { return cdBase(f) + (f.cdMagiaOutros || 0); }
  function cdHabilidades(f) { return cdBase(f) + (f.cdHabOutros || 0); }
  //  O 'tudo'/'pericias' já veio pela perícia (o ataque É um teste dela); aqui
  //  só se acrescenta o alcance 'ataque e dano', para não contar duas vezes.
  //  🛡 a arma avariada tira 5 (Ameaças de Arton p. 375, 09/12/2026)
  function valorAtaque(f, a) { return valorPericia(f, a.pericia) + (a.extra || 0) + bonusEmJogo(f, 'ataque') + somaAuto(autoAtq(f, a, 'ataque')) - penCondAtaque(f, a) + agilAtaque(f, a) - avariaNoAtaque(f, a); }
  // ── 🤸 ARMAS LEVES E ÁGEIS (Heróis p. 296; 08/12/2026, ideia 15) ────
  //  Com a regra ligada na campanha (⚖ Regras da mesa), a arma leve, ágil ou
  //  de arremesso usa a Destreza no lugar da Força no ataque corpo a corpo e
  //  no dano — o que o poder Acuidade com Arma faz (JdA p. 124); quem TEM o
  //  poder ganha o mesmo 🤸 sem a regra (aí só a arma leve, ágil ou de arremesso).
  //  A ficha reconhece a arma pelo NOME (as listas do livro, abaixo); o 🤸 da
  //  linha liga ou desliga à mão (a.agil true/false; sem nada, vale o nome).
  //  · no ATAQUE (só Luta): soma o que a Des tem a mais que o atributo da Luta;
  //  · no DANO: o campo de dano já leva a Força escrita (a nota do cartão pede
  //    isso), então soma o que a Des tem a mais que a For — uma vez, sem
  //    multiplicar no crítico (só os dados multiplicam, p. 142).
  //  "Pode usar": Des menor que For não muda nada.
  //  "Mais Armas Ágeis" (p. 304): azagaia (corpo a corpo), bordão e lança.
  const ARMAS_LEVES = ['adaga', 'adaga oposta', 'agulha de ahlen', 'bastao ludico', 'cinquedea', 'dirk', 'espada curta', 'foice', 'kimbata', 'machadinha', 'martelo leve', 'neko-te', 'porrete',
    'ataque desarmado', 'desarmado'];     // o desarmado conta como arma leve (p. 143)
  const ARMAS_AGEIS = ['chicote', 'cimitarra', 'corrente de espinhos', 'florete', 'katana', 'espada canora', 'espada-gadanho', 'rapieira'];
  const MAIS_AGEIS = ['azagaia', 'bordao', 'lanca'];
  const ARMAS_ARREMESSO = ['adaga', 'arpao', 'azagaia', 'boleadeira', 'chakram', 'dardo', 'dardos', 'lanca', 'machadinha', 'martelo leve', 'rede', 'shuriken', 'tridente'];
  //  as de nome mais comprido que NÃO entram (a lança montada não é a lança)
  const ARMAS_OUTRAS = ['lanca montada', 'lanca de justa', 'lanca de fogo', 'lanca de falange', 'besta leve', 'foice longa'];
  const ARMAS_TODAS = [...new Set([].concat(ARMAS_LEVES, ARMAS_AGEIS, MAIS_AGEIS, ARMAS_ARREMESSO, ARMAS_OUTRAS))];
  //  a arma que o nome do ataque diz: o nome conhecido MAIS COMPRIDO que
  //  aparece inteiro ("Adaga +1 (arremesso)" é adaga; "Lança montada" não é lança)
  function armaDoNome(nome) {
    const sa = window.GA_semAcento ? window.GA_semAcento(String(nome || '')) : String(nome || '');
    const n = ' ' + sa.toLowerCase().replace(/[^a-z0-9-]+/g, ' ').trim() + ' ';
    let melhor = '';
    ARMAS_TODAS.forEach(w => { if (w.length > melhor.length && n.indexOf(' ' + w + ' ') >= 0) melhor = w; });
    return melhor;
  }
  //  Quem tem o PODER Acuidade com Arma faz a mesma troca sem a regra opcional
  //  (é a regra básica: arma leve ou de arremesso, e a ágil conta como leve).
  function temAcuidade(f) { return (f.poderes || []).some(p => mesmoNome(p.nome, 'Acuidade com Arma')); }
  function fonteAgil(f) { return regra(f, 'armasAgeis') ? 'Armas Leves e Ágeis (Heróis p. 296)' : temAcuidade(f) ? 'Acuidade com Arma (p. 124)' : ''; }
  //  { liga, por, arma } — null sem a regra e sem o poder
  function agilDe(f, a) {
    if (!f || !a || !fonteAgil(f)) return null;
    const w = armaDoNome(a.nome), luta = a.pericia !== 'pontaria';
    let por = '';
    if (w && luta && ARMAS_LEVES.indexOf(w) >= 0) por = 'arma leve';
    else if (w && luta && (ARMAS_AGEIS.indexOf(w) >= 0 || (regra(f, 'maisAgeis') && MAIS_AGEIS.indexOf(w) >= 0))) por = 'arma ágil';
    else if (w && !luta && ARMAS_ARREMESSO.indexOf(w) >= 0) por = 'arma de arremesso';
    return { liga: a.agil === true || (a.agil !== false && !!por), por: por, arma: w };
  }
  function atrDaLuta(f) { return atrPericia(D.pericia('luta'), (f.pericias || {}).luta); }
  function agilAtaque(f, a) {
    const g = agilDe(f, a);
    if (!g || !g.liga || a.pericia === 'pontaria') return 0;
    return Math.max(0, atr(f, 'des') - atr(f, atrDaLuta(f)));
  }
  function agilDano(f, a) {
    const g = agilDe(f, a);
    return g && g.liga ? Math.max(0, atr(f, 'des') - atr(f, 'for')) : 0;
  }
  function tituloAgil(f, a) {
    const g = agilDe(f, a) || { liga: false, por: '' };
    const atq = agilAtaque(f, a), dn = agilDano(f, a);
    const pq = a.agil === true ? 'marcada à mão' : a.agil === false ? 'desligada à mão' : g.por ? g.por + ', pelo nome' : 'o nome não é de arma leve, ágil ou de arremesso';
    return '🤸 ' + fonteAgil(f) + ': Destreza no lugar da Força' + (a.pericia === 'pontaria' ? ' no dano (arremesso)' : ' no ataque e no dano') +
      ' — ' + (g.liga ? 'LIGADA' : 'desligada') + ' (' + pq + ').' +
      (g.liga ? (atq || dn ? ' Agora: ' + [atq ? 'ataque ' + sinal(atq) : '', dn ? 'dano ' + sinal(dn) : ''].filter(Boolean).join(', ') + '.' : ' A Destreza não é maior: nada muda.') : '') +
      ' O dano escrito leva a Força; a ficha soma só a diferença. Clique para ' + (g.liga ? 'desligar' : 'ligar') + '.';
  }
  function botaoAgil(f, a, i) {
    if (!fonteAgil(f)) return '';
    const g = agilDe(f, a);
    return '<button type="button" class="fi-mini fi-atq-agil' + (g && g.liga ? ' fi-mini--on' : '') + '" data-acao="atq-agil" data-i="' + i + '" aria-pressed="' + !!(g && g.liga) + '" title="' + esc(tituloAgil(f, a)) + '" aria-label="Arma leve ou ágil: Destreza no lugar da Força">🤸</button>';
  }
  //  ⚙ condições na conta: o −2 de ataque (Ofuscado, Enredado, Agarrado) e
  //  o −5 do Caído no corpo a corpo (p. 394)
  function penCondAtaque(f, a) {
    const c = condPen(f);
    return ((c.ataque || {}).v || 0) + (ehCorpoACorpo(a) ? ((c.corpo || {}).v || 0) : 0);
  }
  function pvAtual(f) { return f.pv.atual == null ? pvMax(f) : f.pv.atual; }
  function pmAtual(f) { return f.pm.atual == null ? pmMax(f) : f.pm.atual; }

  // ── PONTOS TEMPORÁRIOS (p. 105) ─────────────────────────────────
  //  A regra, no texto do livro: "Certos efeitos fornecem PV ou PM
  //  temporários. Eles são somados a seus pontos atuais, mesmo que
  //  ultrapassem o máximo. Pontos temporários são SEMPRE OS PRIMEIROS
  //  A SEREM GASTOS. Caso não seja especificado o contrário, pontos
  //  temporários desaparecem no fim do dia."
  //
  //  É a parte que a ficha errava: os temporários ficavam num campo
  //  solto, sem entrar em conta nenhuma, e o dano descia direto do PV
  //  atual — que é exatamente o engano que se comete na mesa também.
  //  Agora todo dano e todo gasto de mana passam por aqui.
  //
  //  Devolve o que foi tirado de cada lado, para a mensagem poder
  //  contar a história ("−7: 5 dos temporários e 2 do PV").
  function gastarPontos(f, qual, quanto) {
    const p = f[qual];                       // f.pv ou f.pm
    const n = Math.max(0, Math.round(quanto || 0));
    const doTemp = Math.min(p.temp || 0, n);
    p.temp = (p.temp || 0) - doTemp;
    const resto = n - doTemp;
    if (resto) {
      const agora = qual === 'pv' ? pvAtual(f) : pmAtual(f);
      // PV negativo existe (a p. 236 trata disso); PM não desce de 0.
      p.atual = qual === 'pv' ? agora - resto : Math.max(0, agora - resto);
    }
    return { temp: doTemp, atual: resto };
  }
  // Curar NÃO devolve temporário: "você nunca pode recuperar mais pontos
  // de vida ou mana do que perdeu" (p. 105), e o temporário não é perda.
  // O teto do PV é o máximo MENOS o que está manchado: aqueles pontos
  // não voltam com cura nenhuma até a condição da mancha ser cumprida.
  function curarPontos(f, qual, quanto) {
    const n = Math.max(0, Math.round(quanto || 0));
    const teto = qual === 'pv' ? tetoPv(f) : pmMax(f);
    const agora = qual === 'pv' ? pvAtual(f) : pmAtual(f);
    // quem já está ACIMA do teto (o dano manchado ainda não foi tirado)
    // não é empurrado para baixo pela cura: fica onde está
    f[qual].atual = agora >= teto ? agora : Math.min(teto, agora + n);
    return f[qual].atual - agora;
  }

  //  ── SUBIR DE NÍVEL DEVOLVE OS PONTOS GANHOS ─────────────────────
  //  O PV/PM MÁXIMO é derivado do nível; o ATUAL é um número guardado.
  //  Sem isto, "subir de nível" deixava o personagem machucado do mesmo
  //  tanto (ou, ao corrigir um nível para baixo, com o atual acima do
  //  novo máximo). Agora o atual acompanha: ganhou máximo, ganha o mesmo
  //  no atual — ninguém acorda ferido por passar de nível (p. 40, cada
  //  nível rende os PV daquele dado); perdeu máximo, o atual é só aparado
  //  para não ultrapassar o novo teto. Quem estava CHEIO (atual == null)
  //  já segue o máximo sozinho e fica de fora da conta.
  //  O "antes" vem de maxAoFocarNivel, tirado no foco do campo de nível
  //  (aoFocarCampo), antes de a primeira tecla mudar coisa alguma.
  function ajustarPontosPorNivel(f) {
    if (!maxAoFocarNivel || maxAoFocarNivel.id !== f.id) return;
    const dPv = pvMax(f) - maxAoFocarNivel.pv;
    const dPm = pmMax(f) - maxAoFocarNivel.pm;
    maxAoFocarNivel = null;
    if (f.pv.atual != null && dPv !== 0) {
      f.pv.atual = dPv > 0 ? f.pv.atual + dPv : Math.min(f.pv.atual, pvMax(f));
      sujar(f.id, 'pv');
    }
    if (f.pm.atual != null && dPm !== 0) {
      f.pm.atual = dPm > 0 ? f.pm.atual + dPm : Math.min(f.pm.atual, pmMax(f));
      sujar(f.id, 'pm');
    }
  }

  // ── PV MANCHADOS (Heróis de Arton, p. 290) ──────────────────────
  //  Quantos pontos do máximo estão presos, e o teto que sobra para a
  //  cura. A ficha MOSTRA e faz a conta; quem cumpre a condição (dormir
  //  a noite, rezar, achar o antídoto) é a mesa — e o ✓ de cada linha é
  //  o que devolve os pontos.
  function manchas(f) { return (f.pv && f.pv.manchas) || []; }
  function manchado(f) {
    return manchas(f).reduce((s, m) => s + Math.max(0, m.pontos || 0), 0);
  }
  function tetoPv(f) { return Math.max(0, pvMax(f) - manchado(f)); }
  // O total à vista: atual + temporários. É este número que aparece
  // grande, porque é o que o jogador tem de fato para gastar.
  function pvTotal(f) { return pvAtual(f) + (f.pv.temp || 0); }
  function pmTotal(f) { return pmAtual(f) + (f.pm.temp || 0); }

  // ── ESTADO DE COMBATE (28/09/2026) ───────────────────────────────
  //  Entrar: guarda o "antes" dos números que a luta bagunça. Sair:
  //  devolve exatamente esses números — a perícia com +5 passivo volta a
  //  +5, não a 0, porque o que se guarda é o VALOR REAL. PV, PM, poderes,
  //  magias, inventário, XP e condições ficam de fora do snap: gasto de
  //  luta não volta, e o que se ganhou na luta não some.
  //  O clone é raso-a-fundo o bastante para o que guardamos (números,
  //  strings e listas simples) — JSON dá conta e não deixa referência viva.
  function clonar(x) { try { return JSON.parse(JSON.stringify(x)); } catch (e) { return x; } }
  function snapshotCombate(f) {
    return {
      atributos: clonar(f.atributos),
      defesa: clonar(f.defesa),
      pericias: clonar(f.pericias),
      oficios: clonar(f.oficios),
      deslocamento: f.deslocamento,
      deslocMods: clonar(f.deslocMods),
      cdMagiaOutros: f.cdMagiaOutros || 0,
      cdHabOutros: f.cdHabOutros || 0,
    };
  }
  //  Devolve campo a campo, sem destruir o que a luta acrescentou de
  //  legítimo: perícia e ofício voltam só no BÔNUS e no treino guardados,
  //  por índice/chave; linhas novas de ofício ficam onde estão.
  function restaurarCombate(f) {
    const s = f.combate && f.combate.snap;
    if (!s) return;
    if (s.atributos) f.atributos = clonar(s.atributos);
    if (s.defesa) Object.keys(s.defesa).forEach(k => { f.defesa[k] = s.defesa[k]; });
    if (typeof s.deslocamento === 'number') f.deslocamento = s.deslocamento;
    if (Array.isArray(s.deslocMods)) f.deslocMods = clonar(s.deslocMods);
    f.cdMagiaOutros = s.cdMagiaOutros || 0;
    f.cdHabOutros = s.cdHabOutros || 0;
    if (s.pericias) Object.keys(s.pericias).forEach(k => {
      if (!f.pericias[k]) return;
      f.pericias[k].outros = s.pericias[k].outros || 0;
      f.pericias[k].treinada = !!s.pericias[k].treinada;
    });
    if (Array.isArray(s.oficios)) s.oficios.forEach((o, i) => {
      if (!f.oficios[i]) return;
      f.oficios[i].outros = o.outros || 0;
      f.oficios[i].treinada = !!o.treinada;
    });
  }

  // ── CARGA (p. 141) ──────────────────────────────────────────────
  //  Sai do inventário, não mais de um número digitado à mão. Cada
  //  linha vale `espacos × qtd` (o normal) ou `espacos` fechado, se o
  //  mestre disse que o monte inteiro ocupa aquilo.
  //  As moedas entram por cima: "cada mil moedas ocupam 1 espaço".
  function cargaItens(f) {
    return f.inventario.reduce((s, it) => {
      const n = it.cada ? (it.espacos || 0) * (it.qtd || 0) : (it.espacos || 0);
      return s + n;
    }, 0);
  }
  function cargaMoedas(f) {
    if (!f.moedasPesam) return 0;
    return Math.floor(Math.max(0, f.tibares || 0) / (D.MOEDAS_POR_ESPACO || 1000));
  }
  function cargaUsada(f) {
    return arredonda(cargaItens(f) + cargaMoedas(f));
  }
  // Meio espaço existe (poções, pergaminhos), então a soma é fracionária
  // — mas 0.30000000000000004 não é número de ficha.
  function arredonda(n) { return Math.round(n * 100) / 100; }
  // Quanto da mochila já foi. Passa de 100% quando está sobrecarregado —
  // e aí a barra fica cheia, com o aviso escrito ao lado dizendo o resto.
  function fatiaCarga(f) {
    const lim = cargaMax(f);
    return lim > 0 ? Math.max(0, Math.min(100, Math.round(cargaUsada(f) / lim * 100))) : 0;
  }

  // Sobrecarregado: passou do limite → −5 de armadura e −3m. Acima do
  // dobro, o livro diz que simplesmente não dá para carregar.
  function estadoCarga(f) {
    const u = cargaUsada(f), lim = cargaMax(f);
    if (u > lim * 2) return 'demais';
    if (u > lim)     return 'sobrecarregado';
    return 'ok';
  }

  function sinal(v) { return (v >= 0 ? '+' : '') + v; }
  // Os quatro patamares, com as faixas do livro (p. 39): iniciante 1–4,
  // veterano 5–10, campeão 11–16, lenda 17–20. Certas habilidades mudam
  // com o patamar, por isso ele aparece ao lado do nível.
  function patamar(n) {
    return n >= 17 ? 'lenda' : n >= 11 ? 'campeão' : n >= 5 ? 'veterano' : 'iniciante';
  }

  // ═══ ROLAR ════════════════════════════════════════════════════════
  //  Passa pelo GA_Rolagens: se ele estiver numa mesa, a rolagem aparece
  //  na tela de todo mundo; se não estiver, o publicar sai fora sozinho.
  //
  //  O RESULTADO APARECE ONDE SE CLICOU. Antes ele ia para uma faixa no
  //  alto da ficha, e no meio de um combate isso quer dizer rolar
  //  Percepção lá embaixo e subir a página inteira para ler o número.
  //  Agora cada botão que rola tem o seu lugar de resposta (o `slot`), e
  //  o que sai fica lá até a próxima rolagem daquele mesmo botão — ou
  //  até o ✕ da própria pílula. Sem ele, uma sessão inteira de
  //  Percepção, Reflexos e Vontade deixava a ficha pontilhada de
  //  resultados velhos (pedido dele, 11/09/2026).
  //
  //  `slot` é 'per:percepcao', 'of:0', 'atq:2', 'dano:2', 'crit:2' ou
  //  'am:0:per:luta' (o melhor amigo) — e é o mesmo texto do [data-res]
  //  no HTML.
  let resultados = {};        // slot → { total, detalhe, erro }
  let historico = [];         // as últimas rolagens desta ficha
  // Do melhor amigo, só desta tela (não sobem para a mesa): o Direcionar
  // armado para o próximo teste, e a lista inteira de truques aberta.
  let direcionar = {};        // id do amigo → true
  let truquesAbertos = {};    // id do amigo → true
  let tabelaPassosAberta = false;   // a Tabela 3-2 do cartão dos Ataques, aberta nesta tela
  //  A aba aberta do cartão de abas da ficha. É deste NAVEGADOR, como
  //  tudo o que dobra e desdobra por aqui: quem joga de ladino quer
  //  abrir sempre em ⚔ Ataques, quem joga de arcanista em ✦ Magias, e
  //  isso não é dado do personagem para subir para a mesa.
  const ABA_KEY = 'ga_ficha_aba';
  let abaAberta = (function () {
    try { return localStorage.getItem(ABA_KEY) || 'ataques'; } catch (e) { return 'ataques'; }
  })();
  let xpLogAberto = false;          // o caderno do XP, aberto nesta tela
  let pmLogAberto = false;          // o mini-log de PM, aberto nesta tela
  let trocaPmAberto = false;        // o painel de troca do atributo-chave do PM
  const HIST_KEY = 'grifosAlados.fichaRolagens';
  const HIST_MAX = 30;

  function carregarHistorico(fichaId) {
    try {
      const t = JSON.parse(localStorage.getItem(HIST_KEY) || '{}');
      historico = Array.isArray(t[fichaId]) ? t[fichaId] : [];
    } catch (e) { historico = []; }
  }
  function salvarHistorico(fichaId) {
    try {
      const t = JSON.parse(localStorage.getItem(HIST_KEY) || '{}');
      t[fichaId] = historico.slice(0, HIST_MAX);
      window.GA_guardar(HIST_KEY, JSON.stringify(t));
    } catch (e) {}
  }

  //  `curto` é o nome do que se rolou, escrito na própria pílula
  //  ("Ataque", "Dano", "💥 Crítico ×2"). Nas perícias não precisa — a
  //  pílula nasce ao lado do nome delas —, mas embaixo de um ataque são
  //  três pílulas empilhadas, e só com números não se sabia qual era qual
  //  (pedido dele, 11/09/2026).
  //  `extra` vai para o log da mesa: { ini: true, fichaId } marca a Iniciativa
  //  (o mestre recebe o número na lista sem digitar — 02/12/2026).
  function rolar(expr, rotulo, slot, curto, extra) {
    if (!window.GA_Rolagens || !window.GA_Dados) return null;
    let r = null;
    try {
      r = window.GA_Rolagens.rolarEPublicar(expr, rotulo, extra);
      resultados[slot] = { total: r.total, detalhe: r.detalhe, curto: curto || '' };
      historico.unshift({
        quando: Date.now(), rotulo: rotulo, expr: expr,
        total: r.total, detalhe: r.detalhe,
      });
      historico = historico.slice(0, HIST_MAX);
      const f = fichaAberta();
      if (f) salvarHistorico(f.id);
    } catch (err) {
      resultados[slot] = { erro: err.message || 'não deu para rolar', curto: curto || '' };
    }
    //  o número na pílula espera o 🎲 animado "tirar" o valor (26/11/2026)
    const espera = (r && window.GA_DadoAnimado && window.GA_DadoAnimado.duracao) ? window.GA_DadoAnimado.duracao() : 0;
    if (espera) setTimeout(() => pintarResultado(slot), espera); else pintarResultado(slot);
    pintarHistorico();
    return r;
  }

  // ── UM CAMINHO SÓ PARA ROLAR (01/12/2026) ────────────────────────
  //  O cartão, o painel do turno e a folha 🎲 do celular rolam por aqui:
  //  situações, regras da mesa e munição valem igual nos três.
  function notaNoResultado(slot, notas) {
    if (!notas.length || !resultados[slot]) return;
    resultados[slot].detalhe += ' · ' + notas.join(' · ');
    //  com o dado animado, a pílula ainda vai ser pintada quando ele parar
    if (!(window.GA_DadoAnimado && window.GA_DadoAnimado.duracao && window.GA_DadoAnimado.duracao())) pintarResultado(slot);
  }
  // ── 🗡 O ALVO DO ATAQUE (08/12/2026, ideia 1) ─────────────────────
  //  Com uma criatura da iniciativa escolhida, o 🎯 e o dano vão ao log da
  //  mesa com o alvo junto: a aba 🗡 Ataques do mestre compara com a Defesa
  //  dela e aplica o dano com um clique. Quem guarda a escolha (à mão ou pelo
  //  token selecionado no 🦉 Owlbear) é o js/ataques-alvo.js.
  const AA = () => window.GA_AtaquesAlvo || null;
  function blocoAlvo(f, onde) {
    const A = AA(), ops = A ? A.opcoes() : [];
    if (!f || !ops.length) return '';
    const a = A.alvoDe(f.id);
    //  (ideia 23) no cartão de Magias: só a magia de UM alvo vai com ele
    const vai = onde === 'mag' ? 'o 🎲 da magia de um alvo só vai ao mestre com o alvo, a resistência e a sua CD' : 'o 🎯 e o dano vão ao mestre com o alvo';
    return '<label class="fi-alvo-rot">🗡 Alvo <select class="fi-sel fi-sel--mini" data-alvo-sel aria-label="Quem este personagem ataca">' +
      '<option value="">— nenhum: o 🎲 só rola —</option>' +
      ops.map(l => '<option value="' + esc(l.id) + '"' + (a && a.l === l.id ? ' selected' : '') + '>' + esc(l.nome) + '</option>').join('') +
      '</select></label><small class="fi-alvo-nota">' + (a
        ? (a.ow ? '🦉 escolhido no mapa · ' : '') + (a.cob === 'l' ? (onde !== 'mag' && (f.situacao || {}).alvoCobertura ? '🧱 cobertura leve pelo mapa (o chip da 🎯 Situação já conta: vale uma vez só) · ' : onde === 'mag' ? '' : '🧱 cobertura leve pelo mapa: +5 na Defesa dele · ')
          : a.cob === 't' ? (onde === 'mag' ? '🧱 parede no caminho pelo mapa: sem linha de efeito, a magia não chega · ' : '🧱 cobertura total pelo mapa: pelo livro, não dá para atacá-lo · ') : '') + vai
        : 'escolha a criatura: o mestre recebe o ataque pronto para aplicar') + '</small>';
  }
  function lugarDoAlvo(f, onde) {
    const h = blocoAlvo(f, onde);
    return '<div class="fi-alvo" data-alvo-lugar="' + (onde || '') + '"' + (h ? '' : ' hidden') + '>' + h + '</div>';
  }
  //  A iniciativa mudou (ou o mapa escolheu): só o pedaço do alvo se refaz
  //  (o seletor mora no cartão de Ataques e em cima das armas do melhor amigo)
  function pintarAlvo() {
    const f = fichaAberta();
    if (!f || !secao) return;
    secao.querySelectorAll('[data-alvo-lugar]').forEach(el => {
      const h = blocoAlvo(f, el.dataset.alvoLugar);
      if (el.contains(document.activeElement) || el.innerHTML === h) return;
      el.innerHTML = h; el.hidden = !h;
    });
  }
  // "19/×3" → 19 · "18-20" → 18 · "×3" ou vazio → 20
  function margemDe(critico) {
    const m = String(critico || '').match(/^\s*(\d{1,2})/), v = m ? parseInt(m[1], 10) : 20;
    return v >= 2 && v <= 20 ? v : 20;
  }
  //  O que vai junto da rolagem quando há alvo: `k` = atq | dano | crit
  function extraAlvo(f, i, k, mult) {
    const A = AA(), a = f && f.ataques[i], alvo = A && a ? A.alvoDe(f.id) : null;
    if (!alvo) return undefined;
    const ex = k === 'atq' ? '' : extrasAtivos(a).map(x => sinalDeExtra(x.dado).replace(/^\+/, '') + (x.fonte ? ' ' + x.fonte : '')).join(', ');
    return { alvo: alvoDaRolagem(alvo),
      atq: { k: k, a: a.nome || 'ataque', i: i, f: f.id, fn: quem(f), m: margemAtq(f, a), x: mult || multAtq(f, a), td: String(a.tipo || ''), ex: ex } };
  }
  const setaAlvo = x => (x ? ' → ' + x.alvo.n : '');
  //  o alvo que vai na rolagem — 🧱 (ideia 21) com a cobertura que o mapa mediu
  function alvoDaRolagem(alvo) {
    return Object.assign({ l: alvo.l, c: alvo.c, n: alvo.n }, alvo.cob === 'l' || alvo.cob === 't' ? { cob: alvo.cob } : {});
  }
  //  🔮 (08/12/2026, ideia 23) A MAGIA DE ALVO ÚNICO: sem área e com 1 alvo
  //  (o que o 🎯 do Owlbear também usa: owDaMagia, com os aprimoramentos
  //  ligados — o que dá mais alvos tira a magia daqui). O 🎲 de dano vai à
  //  fila do mestre com a resistência que o livro pede e a CD desta ficha.
  function magiaDeUmAlvo(m) {
    const b = daBase(m && m.mid);
    if (!b) return null;
    const ow = owDaMagia(m, b);
    return ow.alvos === 1 ? ow : null;
  }
  //  "Fortitude reduz à metade" → { rs: 'fort', ef: 'metade' }
  function resistenciaDaMagia(txt) {
    const r = semAcento(String(txt || '')).toLowerCase();
    const rs = /fortitude/.test(r) ? 'fort' : /reflexos/.test(r) ? 'ref' : /vontade/.test(r) ? 'von' : '';
    const ef = !rs ? '' : /metade/.test(r) ? 'metade' : /anula/.test(r) ? 'anula' : /parcial/.test(r) ? 'parcial' : '';
    return { rs: rs, ef: ef };
  }
  function extraAlvoMagia(f, m, d) {
    const A = AA(), alvo = A && m && d ? A.alvoDe(f.id) : null;
    if (!alvo || /cura|tempor/i.test(d.rotulo || '')) return undefined;
    const ow = magiaDeUmAlvo(m);
    if (!ow) return undefined;
    const r = resistenciaDaMagia(ow.r), i = f.magias.indexOf(m);
    return { alvo: alvoDaRolagem(alvo),
      atq: Object.assign({ k: 'mag', a: m.nome || 'magia', i: i >= 0 && i < 100 ? i : 0, q: 'mag', f: f.id, fn: quem(f),
        td: d.rotulo && d.rotulo !== 'dano' ? d.rotulo : '', cd: cdDaMagia(f, m) }, r.rs ? { rs: r.rs } : {}, r.ef ? { ef: r.ef } : {}) };
  }
  //  🗡 (08/12/2026, ideia 22) o golpe do MELHOR AMIGO mira o alvo da ficha:
  //  q = 'am' + o índice dele (a fila não mistura o 🎯 dele com o do dono)
  function extraAlvoAmigo(f, ai, a, j, x, k, mult) {
    const A = AA(), alvo = A && x ? A.alvoDe(f.id) : null;
    if (!alvo) return undefined;
    //  (ideia 21) a cobertura foi medida do token da FICHA; o amigo ataca de onde ele está — não vai
    return { alvo: { l: alvo.l, c: alvo.c, n: alvo.n },
      atq: { k: k, a: x.nome || 'ataque', i: j, q: 'am' + ai, f: f.id, fn: (nomeAmigo(a) + ' (' + quem(f) + ')').slice(0, 60),
        m: margemDe(x.critico), x: mult || multiplicadorCritico(x.critico), td: String(x.tipo || '') } };
  }
  function rolarAtaqueFicha(f, i, slot) {
    const a = f.ataques[i];
    if (!a) return null;
    const nome = a.nome || 'ataque';
    //  🛡 arma destruída não serve (Ameaças de Arton p. 375): o 🎲 avisa
    //  em vez de rolar — o conserto está no 🛡 da mochila
    if (armaDestruida(f, a)) {
      resultados[slot] = { erro: objetoDoAtaque(f, a).it.nome + ' está destruído — conserte no 🛡 da mochila (Ameaças de Arton, p. 375)', curto: 'Ataque' };
      pintarResultado(slot);
      return { nome: nome, erro: resultados[slot].erro };
    }
    if ((f.situacao || {}).coberturaTotal) {
      resultados[slot] = { erro: 'alvo com cobertura total — não pode ser atacado (p. 239)', curto: 'Ataque' };
      pintarResultado(slot);
      return { nome: nome, erro: resultados[slot].erro };
    }
    const st = situacaoNoAtaque(f, a), notas = [], ex = extraAlvo(f, i, 'atq');
    //  🧱 o chip "Alvo com cobertura leve" já tirou 5 do ataque: a do mapa não soma de novo na Defesa
    if (ex && ex.alvo.cob === 'l' && (f.situacao || {}).alvoCobertura) delete ex.alvo.cob;
    const r = rolar(d20(valorAtaque(f, a) + st.soma), quem(f) + ' · ' + nome + setaAlvo(ex) +
      (st.partes.length ? ' (' + st.partes.join(', ') + ')' : ''), slot, 'Ataque' + (st.soma ? ' ' + sinal(st.soma) : ''), ex);
    ultimoAtaque = i; roEscolha = { tipo: '', local: '' };
    if (!r) return { nome: nome, erro: (resultados[slot] || {}).erro || 'não deu para rolar' };
    const natural = ((r.dados || []).find(d => d.lados === 20) || { rolls: [] }).rolls[0];
    if (natural === 1 && regra(f, 'falhas')) notas.push('<strong>💀 1 natural: role a Falha crítica</strong>');
    //  camuflagem / cegueira: o d10 de falha vai junto, e a pílula diz o veredito
    if (st.falha && window.GA_Dados) {
      const d10 = window.GA_Dados.rolar(10), limite = st.falha / 10;
      notas.push('falha ' + st.falha + '%: d10 = ' + d10 + (d10 <= limite ? ' → <strong>ERROU</strong>' : ' → passou pela falha'));
    }
    const m = gastarMunicao(f, a);
    if (m) { notas.push(textoMunicao(m)); atualizarDerivados(); salvar(); }
    notaNoResultado(slot, notas);
    return { nome: nome, r: r, natural: natural, detalhe: [r.detalhe].concat(notas).join(' · ') };
  }
  function rolarPericiaFicha(f, chave, slot) {
    const p = D.pericia(chave);
    if (!p) return null;
    const cob = p.chave === 'reflexos' && regra(f, 'coberturaLeve') && (f.situacao || {}).cobReflexos ? 5 : 0;
    const r = rolar(d20(valorPericia(f, p.chave) + cob), quem(f) + ' · ' + nomeRolado(p, f.pericias[p.chave]) + (cob ? ' (cobertura leve +5)' : ''), slot, cob ? 'Com cobertura +5' : '',
      p.chave === 'iniciativa' ? { ini: true, fichaId: f.id } : undefined);
    return r ? { nome: p.nome + (cob ? ' (cobertura +5)' : ''), r: r, detalhe: r.detalhe } : null;
  }
  //  Dano (ou crítico) de um ataque: a mesma conta nos três lugares.
  function rolarDanoFicha(f, i, crit, slot) {
    const a = f.ataques[i];
    if (!a || !String(a.dano || '').trim()) return null;
    const mult = multAtq(f, a) + (crit && regra(f, 'escalando') && (f.situacao || {}).naCabeca ? 1 : 0);
    if (crit) ultimoAtaque = i;
    const nome = (crit ? '💥 crítico ×' + mult + ' de ' : 'dano de ') + (a.nome || 'ataque');
    const ex = extraAlvo(f, i, crit ? 'crit' : 'dano', mult);
    const r = rolar(exprComPartes(f, a, ex, crit ? danoCriticoExpr(a, mult, f) : danoComExtras(a, f).expr, crit ? mult : 0),
      quem(f) + ' · ' + (crit ? '💥 CRÍTICO ×' + mult + ' de ' : 'dano de ') + (a.nome || 'ataque') + setaAlvo(ex) + rotuloExtras(a, f), slot, crit ? '💥 Crítico ×' + mult : 'Dano', ex);
    return r ? { nome: nome, r: r, detalhe: r.detalhe } : null;
  }

  // Escreve o resultado no lugar dele, sem redesenhar a ficha (um
  // re-render tiraria o cursor de quem estivesse digitando ao lado).
  //  Só a marca de erro liga e desliga: as outras classes da pílula
  //  (fi-res--atq, fi-res--crit) dizem ONDE ela mora na linha. Trocar o
  //  className inteiro as apagava, e os três resultados do ataque caíam
  //  nas colunas estreitas da grade — o número do dano e o do crítico
  //  saíam para fora da pílula (a print 3 dele, 11/09/2026).
  function pintarResultado(slot) {
    if (!secao) return;
    const el = secao.querySelector('[data-res="' + cssEsc(slot) + '"]');
    if (!el) return;
    const r = resultados[slot];
    if (!r) { el.innerHTML = ''; el.hidden = true; return; }
    el.hidden = false;
    el.classList.toggle('fi-res--erro', !!r.erro);
    el.innerHTML = (r.curto ? '<span class="fi-res-rot">' + esc(r.curto) + '</span>' : '') +
      (r.erro
      ? '⚠ ' + esc(r.erro)
      : '<strong class="fi-res-num">' + r.total + '</strong>' +
        '<span class="fi-res-det">' + r.detalhe + '</span>') +
      '<button type="button" class="fi-res-x" data-acao="fecha-res" data-slot="' + esc(slot) + '"' +
      ' title="Fechar esta rolagem" aria-label="Fechar esta rolagem">✕</button>';
  }
  // os slots têm ':' no nome, que em seletor CSS precisa de escape
  function cssEsc(s) { return String(s).replace(/:/g, '\\:'); }

  function pintarHistorico() {
    const cx = secao && secao.querySelector('[data-fi-hist]');
    if (cx) cx.innerHTML = listaHistorico();
  }

  // Trocar de ficha troca o caderno: os resultados pendurados nas linhas
  // e o histórico são daquele personagem, não desta tela.
  function abrirFicha(id) {
    // subir() envia a ficha aberta. Entregue a edição pendente ANTES de
    // trocar o ponteiro; senão o timer enviaria apenas a próxima ficha.
    if (dados.aberta !== id && _timer !== null) salvarAgora();
    dados.aberta = id;
    resultados = {};
    direcionar = {};
    carregarHistorico(id);
    avisarAba('aqui', id);
  }
  function d20(valor) { return valor === 0 ? '1d20' : '1d20' + sinal(valor); }
  function quem(f) { return f.nome || 'personagem sem nome'; }

  // ── DANO E CURA ──────────────────────────────────────────────────
  //  A conta está em gastarPontos(); aqui é a parte que a pessoa vê: o
  //  eco que conta de onde saiu cada ponto. É o aviso que faltava — sem
  //  ele ninguém percebe que os temporários foram consumidos, e é aí
  //  que o PV atual cai sem precisar.
  //  `tipo` só vale para o PM, e é a etiqueta do mini-log (magia, poder,
  //  habilidade, sustentar, outro). Quem não passa nada cai em 'outro'.
  function aplicarDano(f, qual, n, porQue, tipo) {
    const antes = window.GA_HistoricoJogo?.foto(f, [qual + '.atual', qual + '.temp']);
    const rot = qual === 'pv' ? 'PV' : 'PM';
    const pvAntes = pvAtual(f);
    const r = gastarPontos(f, qual, n);
    if (antes) window.GA_HistoricoJogo.registrar('ficha:' + (donoDe(f.id) || meuUid || 'local') + ':' + f.id, (f.nome || 'Personagem') + ' perdeu ' + n + ' ' + rot, antes, f);
    sujar(f.id, qual);
    //  Todo gasto de mana passa por aqui, e é aqui que ele vira linha do
    //  mini-log — nenhum caminho do site escapa (ver anotarPm).
    if (qual === 'pm' && n > 0) anotarPm(f, n, porQue, tipo);
    const partes = [];
    if (r.temp)  partes.push('<strong>' + r.temp + '</strong> dos temporários');
    if (r.atual) partes.push('<strong>' + r.atual + '</strong> do ' + rot);
    const sobra = f[qual].temp || 0;
    ultimoDano = '🩸 −' + n + ' ' + rot + (porQue ? ' (' + esc(porQue) + ')' : '') +
                 (partes.length ? ': ' + partes.join(' e ') : '') +
                 (r.temp && !r.atual ? ' — o ' + rot + ' nem foi tocado' : '') +
                 (sobra ? ' · ainda ' + (sobra === 1 ? 'resta 1 temporário' : 'restam ' + sobra + ' temporários') : '');
    if (qual === 'pv') { const v = transicaoVital(f, pvAntes); if (v) ultimoDano += ' · ' + v; }
    atualizarDerivados();
    salvar();
  }
  function aplicarCura(f, qual, n) {
    const antes = window.GA_HistoricoJogo?.foto(f, [qual + '.atual', qual + '.temp']);
    const rot = qual === 'pv' ? 'PV' : 'PM';
    const preso = qual === 'pv' ? manchado(f) : 0;
    const noTeto = qual === 'pv' && preso > 0 && pvAtual(f) >= tetoPv(f);
    const pvAntesCura = pvAtual(f);
    const ganho = curarPontos(f, qual, n);
    const vital = qual === 'pv' ? transicaoVital(f, pvAntesCura) : '';
    if (antes) window.GA_HistoricoJogo.registrar('ficha:' + (donoDe(f.id) || meuUid || 'local') + ':' + f.id, (f.nome || 'Personagem') + ' recuperou ' + ganho + ' ' + rot, antes, f);
    sujar(f.id, qual);
    // o "o resto passaria do máximo" vira outra frase quando quem
    // segurou a cura foi a mancha: ali o teto não é o máximo
    const porQue = noTeto || (preso && ganho < n)
      ? ' — <strong>' + preso + '</strong> ' + rot + ' manchado' + (preso > 1 ? 's' : '') +
        ' não voltam por cura, só cumprindo a condição'
      : (ganho < n ? ' (o resto passaria do máximo)' : '');
    ultimoDano = ganho
      ? '✚ +' + ganho + ' ' + rot + porQue
      : '✚ nada a recuperar — o ' + rot +
        (noTeto ? ' já está no teto' + porQue : ' já está cheio');
    if (vital) ultimoDano += ' · ' + vital;
    atualizarDerivados();
    salvar();
  }

  // ── O HISTÓRICO ──────────────────────────────────────────────────
  //  Fica no fim da ficha e guarda as 30 últimas rolagens DESTA ficha,
  //  neste navegador. Não é o log da mesa (esse é do GA_Rolagens, mora
  //  no canto e é compartilhado): é o seu caderninho, e sobrevive ao F5.
  function listaHistorico() {
    if (!historico.length) {
      return '<p class="fi-hist-vazio">Nenhuma rolagem ainda nesta ficha.</p>';
    }
    return historico.map(h => `
      <li class="fi-hist-item">
        <span class="fi-hist-hora">${esc(hora(h.quando))}</span>
        <span class="fi-hist-rot">${esc(curto(h.rotulo))}</span>
        <span class="fi-hist-det">${h.detalhe}</span>
      </li>`).join('');
  }
  function hora(t) {
    try { return new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  // "Vex · Percepção" → "Percepção": o nome do personagem se repete em
  // toda linha do histórico e só rouba a largura.
  function curto(rot) {
    const i = String(rot || '').indexOf(' · ');
    return i >= 0 ? rot.slice(i + 3) : (rot || 'rolagem');
  }
  function blocoHistorico() {
    return `
      <div class="fi-cartao fi-hist">
        <h2 class="fi-cartao-tit">🎲 Histórico de rolagens
          <span class="fi-cartao-nota">as ${HIST_MAX} últimas desta ficha, neste navegador</span>
          <button type="button" class="fi-mini fi-hist-limpar" data-acao="limpar-hist"
                  title="Esvaziar o histórico desta ficha">🗑 Limpar</button>
        </h2>
        <ul class="fi-hist-lista" data-fi-hist>${listaHistorico()}</ul>
      </div>`;
  }

  // ── O RECIBO DA LOJA ─────────────────────────────────────────────
  //  Logo abaixo do histórico de rolagens: o que entrou na mochila pelo
  //  🎒 da 🏪 Loja, com o que foi pago. Mora DENTRO da ficha (e não no
  //  localStorage, como as rolagens), porque quem precisa consultar é o
  //  dono dela — e quem compra pode ser o mestre, na tela dele.
  function dataHora(t) {
    if (!t) return '';
    try {
      const d = new Date(t);
      const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      return dia + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ''; }
  }
  function contaDaCompra(c) {
    //  num(): o T$ em português — "1.5" se lia "mil e quinhentos" (09/12/2026)
    if (c.faltou) return '⚠ não pagou — faltou T$ ' + num(arredonda(c.faltou));
    if (c.pago)   return 'T$ ' + num(arredonda(c.pago));
    if (c.preco)  return 'sem pagar · vale T$ ' + num(arredonda(c.preco));
    return 'sem preço de tabela';
  }
  function listaCompras(f) {
    if (!f.compras.length) {
      return '<p class="fi-hist-vazio">Nada comprado ainda. O botão <strong>🎒 Levar</strong> ' +
             'de cada item da 🏪 Loja traz o que você comprar para cá; o 🔧 conserto do 🛡 de cada item também.</p>';
    }
    return f.compras.map(c => `
      <li class="fi-hist-item">
        <span class="fi-hist-hora">${esc(dataHora(c.quando))}</span>
        <span class="fi-hist-rot">${esc(c.nome)}${c.qtd > 1 ? ' ×' + c.qtd : ''}</span>
        <span class="fi-hist-det${c.faltou ? ' fi-compra-erro' : ''}">${esc(contaDaCompra(c))}${
          c.por ? ' <em class="fi-compra-por">· por ' + esc(c.por) + '</em>' : ''}</span>
      </li>`).join('');
  }
  function blocoCompras(f) {
    const gasto = arredonda(f.compras.reduce((s, c) => s + (c.pago || 0), 0));
    return `
      <div class="fi-cartao fi-hist fi-compras">
        <h2 class="fi-cartao-tit">🧾 Compras e serviços
          <span class="fi-cartao-nota">${f.compras.length
            ? 'as ' + Math.min(COMPRAS_MAX, f.compras.length) + ' últimas' + (gasto ? ' · T$ ' + num(gasto) + ' gastos aqui' : '')
            : 'as ' + COMPRAS_MAX + ' últimas compras desta ficha'}</span>
          ${f.compras.length ? `<button type="button" class="fi-mini fi-hist-limpar" data-acao="limpar-compras"
                  title="Esvaziar este recibo — o que está na mochila continua lá">🗑 Limpar</button>` : ''}
        </h2>
        <ul class="fi-hist-lista">${listaCompras(f)}</ul>
      </div>`;
  }

  // ── O CRÍTICO, NA REGRA DO LIVRO ─────────────────────────────────
  //  p. 142: "multiplique os DADOS de dano por 2. Bônus numéricos e
  //  dados extras não são multiplicados. Por exemplo, um dano de 1d8+3
  //  torna-se 2d8+3 com um acerto crítico."
  //  Ou seja: multiplica a QUANTIDADE de cada dado e deixa os números
  //  fixos quietos — 2d6+1d4+5 com ×3 vira 6d6+3d4+5.
  //  É rolado à mão, de propósito: quem decide se o 20 virou crítico é
  //  a mesa (margem de ameaça, alvo imune, confirmação da casa…).
  function expressaoCritica(dano, mult) {
    return String(dano || '').replace(/(\d*)d(\d+)/gi, (todo, qtd, lados) => {
      const n = (parseInt(qtd, 10) || 1) * mult;
      return n + 'd' + lados;
    });
  }
  // "19/×3" → 3 · "x4" → 4 · "19" ou vazio → 2 (o padrão do livro)
  function multiplicadorCritico(critico) {
    const m = String(critico || '').match(/[x×]\s*(\d+)/i);
    return m ? Math.max(2, Math.min(10, parseInt(m[1], 10))) : 2;
  }

  // ═══ RENDER ═══════════════════════════════════════════════════════
  function render() {
    const cont = document.getElementById('ficha-content');
    if (!cont) return;
    //  Redesenhar troca o DOM (e o campo de nível que estivesse em edição):
    //  a foto do máximo tirada no foco deixa de valer, então se descarta.
    maxAoFocarNivel = null;
    fecharBreakdown();   // o popover aponta para um ⓘ que o render vai recriar
    const f = fichaAberta();
    //  📦 a ficha aberta pede a base de poderes e magias (ver esperarRegras):
    //  desenha já, com a cópia que cada poder guardou, e se redesenha quando
    //  ela chega (o ouvinte do 'ga-pacote' no init)
    if (f && window.GA_Pacotes && !window.GA_Pacotes.pronto('regras')) window.GA_Pacotes.carregar('regras').catch(() => {});

    let html = `
      <div class="fi-cabecalho">
        <h1>Ficha de Personagem</h1>
        <p class="fi-subtitulo">A matemática do livro, feita sozinha — o resto é seu, para escrever</p>
      </div>
      <div class="sf-seletor" data-sf="ficha">
      ${window.GA_SeletorFicha && (dados.fichas.length + sfItensDaBarra().length) > 3 ? '<div class="fi-sf-linha">' + window.GA_SeletorFicha.controles('ficha', sfItensDaBarra()) + '</div>' : ''}
      <div class="fi-barra">
        ${dados.fichas.map(x => `
          <button type="button" class="fi-aba ${x.id === dados.aberta ? 'fi-aba--ativa' : ''}${retidas[x.id] ? ' fi-aba--retida' : ''}"
                  data-acao="abrir" data-id="${esc(x.id)}"${sfAttrs(x)}${retidas[x.id] ? ' title="Esta ficha espera você escolher entre a deste navegador e a do banco"' : ''}>
            ${retidas[x.id] ? '⚠ ' : ''}${esc(x.nome || '(sem nome)')}
          </button>`).join('')}
        <button type="button" class="fi-add" data-acao="nova">＋ Nova ficha</button>
        <button type="button" class="fi-add fi-add--sortear" data-acao="sortear"
                title="Monta uma ficha inteira ao acaso — raça, classe, atributos, origem — já aberta para você mexer">🎲 Sortear ficha</button>
      </div>
      ${lobbyFichas()}
      ${barraDaMesa()}
      </div>
      ${avisoDeSincronia(f)}
      ${avisoAbaConcorrente(f)}
`;

    // O rolador livre que ficava aqui saiu em 11/09/2026, a pedido dele:
    // na mesa, quem rola à mão é o painel 🎲 Rolagens (o mesmo do mestre);
    // na ficha, rola quem tem número — perícia, ataque, dano.
    if (!f) {
      //  Duas telas de "vazio": se já HÁ fichas para escolher (as minhas,
      //  as da mesa, ou as que só estão na mesa esperando o ⬇), o texto
      //  convida a escolher — porque agora a aba abre sem nada aberto
      //  (ver carregar). Só quando não há nenhuma é que ensina a criar.
      let temAlguma = dados.fichas.length;
      try { temAlguma = temAlguma || fichasDaMesa().length || soNaMesa().length; } catch (e) {}
      html += temAlguma
        ? `<p class="fi-vazio">Escolha uma ficha para abrir — nas abas aqui em cima,
           em <strong>👥 Da mesa</strong>, ou no <strong>🗂 Minhas fichas</strong> logo abaixo.<br>
           Ou comece uma em <strong>＋ Nova ficha</strong>.</p>`
        : `<p class="fi-vazio">Nenhuma ficha ainda.<br>
           Clique em <strong>＋ Nova ficha</strong>: escolha a classe e o nível, digite os seis atributos,
           e o resto — PV, PM, Defesa, carga e as 29 perícias — sai sozinho.</p>`;
      cont.innerHTML = html;
      devolverFocoAtiva(cont);
      if (window.GA_SeletorFicha) window.GA_SeletorFicha.aplicarTodos(cont);
      return;
    }

    //  As habilidades de raça/origem e as de classe e poderes sobem para
    //  logo DEPOIS de Ataques e ANTES de Magias (pedido dele em 24/09/2026):
    //  são o que o personagem "sabe fazer", e ficavam soterradas embaixo das
    //  listas de magia e inventário. Anotações (📜) segue mais abaixo.
    //  ── A FICHA EM DUAS COLUNAS, COM ABAS (03/11/2026) ────────────
    //  Era uma coluna só, de dezesseis cartões empilhados: para rolar
    //  um ataque no meio do turno dava três telas de rolagem, e as
    //  perícias — a consulta mais frequente de toda a mesa — ficavam no
    //  meio do caminho. Agora:
    //    · à ESQUERDA, o que não se dobra: quem é o personagem, o
    //      estado de combate, as condições, os atributos e o PV/PM;
    //    · logo abaixo, um cartão de ABAS com os seis assuntos que se
    //      consultam um de cada vez (Ataques, Defesa, Poderes, Magias,
    //      Equipamentos, Parceiros);
    //    · à DIREITA, as perícias, que ficam fixas enquanto a página
    //      rola — a coluna da direita é exatamente o que elas pedem;
    //    · embaixo, de uma ponta à outra, os textos e os cadernos.
    //  Nada de conteúdo mudou de dono: cada bloco é o mesmo de antes,
    //  desenhado pela mesma função. O que mudou foi onde ele mora.
    const abas = [
      { id: 'ataques',   rot: '⚔ Ataques',      corpo: () => blocoAtaques(f) },
      { id: 'defesa',    rot: '🛡 Defesa',       corpo: () => blocoNumeros(f, ['def']) + blocoApara(f) },
      { id: 'poderes',   rot: '✨ Poderes',      corpo: () => avisoAuto(f) + blocoDePoderes(f, 'racaOrigem') + blocoDePoderes(f, 'classePoderes') },
      { id: 'magias',    rot: '✦ Magias',       corpo: () => blocoMagias(f) },
      { id: 'equip',     rot: '🎒 Equipamentos', corpo: () => blocoInventario(f) },
      { id: 'parceiros', rot: '🤝 Parceiros',    corpo: () => blocoParceiros(f) + blocoAmigos(f) },
    ];
    if (!abas.some(a => a.id === abaAberta)) abaAberta = 'ataques';

    html += barraCelular(f) + `
      <div class="fi-palco">
        <div class="fi-coluna fi-coluna--principal">
          ${bloqueIdentidade(f)}${blocoCombate(f)}${blocoComplicacoes(f)}${blocoCondicoes(f)}${blocoEfeitosArea(f)}${blocoEfeitosEmJogo(f)}
          ${blocoNumeros(f, ['atr', 'vida'])}
          <div class="fi-cartao fi-abas-cartao">
            <div class="fi-abas" role="tablist" aria-label="Partes da ficha">
              ${abas.map(a => `
                <button type="button" role="tab" id="fiAba-${a.id}"
                        class="fi-abas-btn ${a.id === abaAberta ? 'fi-abas-btn--ativa' : ''}"
                        data-acao="aba-ficha" data-aba="${a.id}"
                        aria-selected="${a.id === abaAberta}" aria-controls="fiPainel-${a.id}"
                        tabindex="${a.id === abaAberta ? '0' : '-1'}">${a.rot}</button>`).join('')}
            </div>
            ${/*  Os seis painéis saem TODOS desenhados, e o que não é o
                   da aba aberta fica `hidden`. Não é desperdício: meia
                   dúzia de coisas do site procuram pedaços da ficha no
                   DOM (o painel do turno, os efeitos em área, o eco da
                   rolagem, a sincronia da mesa), e desenhar só a aba
                   aberta faria cada uma delas achar que o bloco não
                   existe. O custo é o mesmo da coluna única de antes.  */''}
            ${abas.map(a => `
              <div class="fi-abas-painel" role="tabpanel" id="fiPainel-${a.id}"
                   aria-labelledby="fiAba-${a.id}" ${a.id === abaAberta ? '' : 'hidden'}>
                ${a.corpo()}
              </div>`).join('')}
          </div>
        </div>
        <aside class="fi-coluna fi-coluna--lado">
          ${blocoPericias(f)}
        </aside>
      </div>
      ${blocoTextos(f)}${blocoHistorico()}${blocoCompras(f)}`;
    const donoAberta = donoDe(f.id);
    html += `
      <div class="fi-rodape">
        <button type="button" class="ga-btn-sec fi-imprimir" data-acao="imprimir"
                title="Uma folha limpa da ficha, sem botões, para imprimir ou para «Salvar como PDF» na janela de impressão. O Ctrl+P com a ficha aberta faz o mesmo.">🖨 Imprimir ou salvar em PDF</button>
        <button type="button" class="fi-remover" data-acao="remover" data-id="${esc(f.id)}"
                title="${donoAberta
                  ? 'Tirar da mesa a ficha de ' + esc(nomeDoDono(donoAberta, f)) + ' — some para ela também'
                  : 'Apagar esta ficha deste navegador (e da mesa, se estiver nela)'}">
          🗑 ${donoAberta ? 'Tirar esta ficha da mesa' : 'Apagar esta ficha'}</button>
      </div>`;
    cont.innerHTML = html;
    devolverFocoAtiva(cont);
    pintarClima(f);      // 🌫 o clima das bordas segue a ficha aberta
    if (window.GA_SeletorFicha) window.GA_SeletorFicha.aplicarTodos(cont);
    // o innerHTML apagou os resultados — recoloca cada um no seu lugar
    Object.keys(resultados).forEach(pintarResultado);
    // …e o desenho sai inteiro: é aqui que as 🔍 barras voltam a esconder o
    // que não casa (os termos vivem fora dos <input>, em filtroMagias etc.)
    aplicarFiltroMagias();
    aplicarFiltroPericias();
    aplicarFiltroAtaques();
    aplicarFiltroPoderes('racaOrigem');
    aplicarFiltroPoderes('classePoderes');
    //  O ＋ de uma perícia acabou de criar um efeito no painel ⚡: leva o
    //  olho até ele e abre o cursor na fonte, para escrever de onde vem.
    if (focarEfeitoNovo) {
      focarEfeitoNovo = false;
      const inp = secao && secao.querySelector('.fi-efj-lista .fi-efj-item:last-child .fi-efj-fonte');
      if (inp) { try { inp.scrollIntoView({ block: 'center' }); inp.focus(); } catch (e) {} }
    }
  }

  // ═══ 🖨 A FOLHA DE PAPEL (09/12/2026, ideia 14) ══════════════════════
  //  "Imprimir ou salvar em PDF". A tela não serve para o papel: as abas
  //  escondem cinco dos seis assuntos, os campos saem com borda e seta, e as
  //  duas colunas quebram no meio de uma perícia. Então a ficha aberta vira
  //  uma FOLHA à parte, só de leitura, montada pelas MESMAS contas da tela
  //  (nada é calculado duas vezes). Ela só existe enquanto a janela de
  //  impressão está aberta: o beforeprint a monta e liga o .fi-imprimindo no
  //  <html>, o CSS de impressão (ficha_style.css) esconde o resto do site e o
  //  afterprint desmonta. Vale para o 🖨 do rodapé e para o Ctrl+P com a
  //  ficha aberta na tela; "Salvar como PDF" é o destino da própria janela.
  //  Os números saem SEM o que é da cena (atributo temporário, efeito em jogo
  //  com ✓ somar, condição): a folha vale para a próxima sessão, e o pé dela
  //  diz o que ficou de fora.
  function semOQueEDaCena(f) {
    const g = JSON.parse(JSON.stringify(f));
    const fora = [];
    if (temTemp(f)) fora.push('atributo temporário');
    const efs = (f.efeitosEmJogo || []).filter(x => x.ativo && x.somar && x.valor);
    if (efs.length) fora.push(efs.length === 1 ? 'um efeito em jogo' : efs.length + ' efeitos em jogo');
    const conds = Array.isArray(f.condicoes) ? f.condicoes.length : 0;
    if (conds) fora.push(conds === 1 ? 'uma condição' : conds + ' condições');
    D.ATRIBUTOS.forEach(a => { g.atributosTemp[a.chave] = 0; });
    g.efeitosEmJogo = [];
    g.condicoes = [];
    return { f: g, fora: fora };
  }

  function folhaImpressa(f0) {
    const { f, fora } = semOQueEDaCena(f0);
    const n = nivel(f);
    const num = v => String(v).replace('.', ',');
    const classes = f.classes.filter(c => c.classe).map(c => {
      const C = D.classe(c.classe), cam = c.caminho && D.caminho(c.caminho);
      return (C ? C.nome : c.classe) + ' ' + c.nivel +
        (cam && cam.nome ? ' (' + cam.nome + ')' : '') + (c.linhagem ? ' (' + c.linhagem + ')' : '');
    }).join(' / ');
    const desl = deslocamentoAgora(f).m;
    const quem = [f.jogador && 'Jogador: ' + f.jogador, f.raca, f.origem, classes, f.divindade && 'Divindade: ' + f.divindade]
      .filter(Boolean).map(esc).join(' · ');
    const linha2 = ['Nível ' + n, f.tamanho, 'Deslocamento ' + num(desl) + ' m (' + num(quadrados(desl)) + ' q)',
      f.xp ? f.xp + ' XP' : ''].filter(Boolean).map(esc).join(' · ');

    const atrs = D.ATRIBUTOS.map(a =>
      `<div class="fi-papel-caixa"><span>${esc(a.nome)}</span><strong>${sinal(atr(f, a.chave))}</strong></div>`).join('');

    const cdM = cdMagias(f), cdH = cdHabilidades(f);
    const caixas = [
      ['PV', pvAtual(f) + ' / ' + pvMax(f)],
      ['PM', pmAtual(f) + ' / ' + pmMax(f)],
      ['Defesa', defesa(f)],
      cdM === cdH ? ['CD', cdM] : ['CD magias', cdM],
      cdM === cdH ? null : ['CD habilidades', cdH],
      ['Carga', num(cargaUsada(f)) + ' / ' + num(cargaMax(f))],
      ['T$', num(f.tibares || 0)],
    ].filter(Boolean).map(([r, v]) => `<div class="fi-papel-caixa"><span>${esc(r)}</span><strong>${esc(String(v))}</strong></div>`).join('');

    //  As perícias, na ordem do livro; Ofício vira uma linha por especialidade
    const pericias = D.PERICIAS.map(P => {
      const linha = (nome, e, v) => `<li class="${e.treinada ? 'fi-papel-trein' : ''}${P.resist ? ' fi-papel-resist' : ''}">
          <span aria-hidden="true">${e.treinada ? '●' : '○'}</span><span>${esc(nome)} <small>${esc(atrCurto(atrPericia(P, e)))}</small></span><strong>${sinal(v)}</strong></li>`;
      if (P.multipla) {
        return f.oficios.map((o, i) => (o.esp || o.treinada) ? linha(nomeOficio(o), o, valorOficio(f, i)) : '').join('');
      }
      return linha(P.nome, f.pericias[P.chave] || {}, valorPericia(f, P.chave));
    }).join('');

    const ataques = f.ataques.filter(a => a.nome || a.dano).map(a => `
        <tr><td><strong>${esc(a.nome || '—')}</strong>${a.notas ? '<div class="fi-papel-nota">' + rico(a.notas) + '</div>' : ''}</td>
          <td>${sinal(valorAtaque(f, a))}</td><td>${esc(danoComExtras(a, f).expr || a.dano || '—')}</td>
          <td>${esc(a.critico || '—')}</td><td>${esc(a.tipo || '')}</td><td>${esc(a.alcance || '')}</td></tr>`).join('');

    //  As habilidades fixas de classe (as que a ficha alcança e não tirou)
    const MAPA = window.GA_HABILIDADES_CLASSE || {};
    const fixas = [];
    const pegaFixa = (classe, nome) => {
      const a = fixaData(classe, nome);
      if (a && fixaNaFicha(f, classe, nome) && !fixas.some(x => x.classe === classe && x.nome === nome)) fixas.push({ classe: classe, a: a });
    };
    f.classes.forEach(c => (MAPA[c.classe] || []).forEach(a => pegaFixa(c.classe, a.nome)));
    (f.fixasExtras || []).forEach(x => pegaFixa(x.classe, x.nome));
    const umaHab = (nome, marca, corpo, extra) => `<div class="fi-papel-hab"><h4>${esc(nome)}${marca ? ' <span title="habilidade mágica">✦</span>' : ''}${extra ? ' <small>' + esc(extra) + '</small>' : ''}</h4>${corpo}</div>`;
    const habsFixas = fixas.map(x => {
      const C = D.classe(x.classe);
      return umaHab(x.a.nome, x.a.magica, '<p>' + esc(x.a.texto || '') + '</p>', (C ? C.nome : x.classe) + ' ' + x.a.nivel + 'º');
    }).join('');
    const poderesDe = bloco => f.poderes.filter(p => blocoDoGrupo(p.grupo) === bloco).map(p =>
      umaHab(p.nome || '(sem nome)', p.magicaMao ? p.magicaMao === 'sim' : p.magica, textoDoPoder(p) + (p.obs ? '<p><em>' + esc(p.obs) + '</em></p>' : ''),
        p.custo || '')).join('');

    const magias = f.magias.slice().sort((a, b) => (a.circulo - b.circulo) || a.nome.localeCompare(b.nome, 'pt-BR')).map(m => {
      const dados = [m.execucao && 'Execução: ' + m.execucao, m.alcance && 'Alcance: ' + m.alcance, m.alvo && 'Alvo/área: ' + m.alvo,
        m.duracao && 'Duração: ' + m.duracao, m.resistencia && 'Resistência: ' + m.resistencia].filter(Boolean).join(' · ');
      const cab = [m.tipo && m.circulo ? m.tipo + ' ' + m.circulo + 'º' : '', m.escola, m.pm ? m.pm + ' PM' : '', 'CD ' + cdDaMagia(f, m)].filter(Boolean).join(' · ');
      return umaHab(m.nome || '(sem nome)', false, (dados ? '<p class="fi-papel-dados">' + esc(dados) + '</p>' : '') +
        (m.resumo ? '<p>' + esc(m.resumo) + '</p>' : ''), cab);
    }).join('');

    //  🛡 a arma, a armadura e o escudo saem com RD, PV e o estado (ideia 29)
    const objImpresso = it => {
      const o = objetoDe(f, it);
      //  o item comum inteiro só com palpite não enche a folha (ideia 31)
      if (!o || (!ehDeCombate(o) && o.palpite && !o.dano && o.estado === 'inteiro')) return '';
      return ' <small>' + esc((o.ind ? 'indestrutível' : 'RD ' + o.rd + ' · PV ' + o.pv + '/' + o.pvMax) +
        (o.estado !== 'inteiro' ? ' · ' + rotuloEstado(o).replace(/^\S+ /, '').toLowerCase() : '')) + '</small>';
    };
    const itens = f.inventario.filter(it => it.nome).map(it => `<li><span>${esc(it.nome)}${it.qtd !== 1 ? ' ×' + it.qtd : ''}${it.vestido ? ' 👕' : ''}${it.obs ? ' <small>' + esc(it.obs) + '</small>' : ''}${objImpresso(it)}</span><span>${num(arredonda((it.espacos || 0) * (it.cada ? it.qtd : 1)))} esp.</span></li>`).join('');

    const parceiros = f.parceiros.map(p => esc([p.nome, p.tipo, p.nivel].filter(Boolean).join(', ')))
      .concat(f.amigos.map(a => esc((a.nome || 'Amigo') + (a.especie ? ', ' + a.especie : '')) + ' — PV ' + pvAmigoMax(f, a)));

    const textoLivre = (campo, titulo) => {
      const t = (f.blocos && f.blocos[campo]) || '';
      return t.replace(/<[^>]*>/g, '').trim() ? `<div class="fi-papel-livre">${titulo ? '<h4>' + esc(titulo) + '</h4>' : ''}${rico(t)}</div>` : '';
    };
    //  <div>, não <section>: o style.css esconde toda <section> que não é a
    //  página ativa (as páginas do site são <section>)
    const secao = (titulo, corpo, classe) => corpo ? `<div class="fi-papel-secao${classe ? ' ' + classe : ''}"><h3>${titulo}</h3>${corpo}</div>` : '';
    const hoje = new Date().toLocaleDateString('pt-BR');

    return `
      <article class="fi-papel" lang="pt-BR">
        <header class="fi-papel-cab">
          <h2>${esc(f.nome || 'Personagem sem nome')}</h2>
          ${quem ? '<p>' + quem + '</p>' : ''}
          <p>${linha2}</p>
        </header>
        <div class="fi-papel-linha">${atrs}</div>
        <div class="fi-papel-linha fi-papel-linha--num">${caixas}</div>
        ${secao('Perícias', '<ul class="fi-papel-per">' + pericias + '</ul><p class="fi-papel-leg">● treinada · as três de resistência em negrito</p>')}
        ${secao('Ataques', ataques ? '<table class="fi-papel-atq"><thead><tr><th>Ataque</th><th>Teste</th><th>Dano</th><th>Crítico</th><th>Tipo</th><th>Alcance</th></tr></thead><tbody>' + ataques + '</tbody></table>' : '')}
        ${secao('Proficiências', f.proficiencias ? '<p>' + esc(f.proficiencias) + '</p>' : '')}
        ${secao('Complicações', textoLivre('complicacoes') + textoLivre('complicacoesIdade', 'Idade'))}
        ${secao('Raça e origem', poderesDe('racaOrigem') + textoLivre('racaOrigem'), 'fi-papel-colunas')}
        ${secao('Classe e poderes', habsFixas + poderesDe('classePoderes') + textoLivre('classePoderes'), 'fi-papel-colunas')}
        ${secao('Magias', magias + textoLivre('magias'), 'fi-papel-colunas')}
        ${secao('Equipamento', (itens ? '<ul class="fi-papel-itens">' + itens + '</ul>' : '') + textoLivre('inventario'))}
        ${secao('Parceiros', parceiros.length ? '<ul class="fi-papel-lista">' + parceiros.map(x => '<li>' + x + '</li>').join('') + '</ul>' : '')}
        ${secao('Anotações', textoLivre('anotacoes'))}
        <footer class="fi-papel-pe">Grifos Alados · ficha impressa em ${esc(hoje)}${fora.length ? ' · fora da conta, por serem da cena: ' + esc(fora.join(', ')) : ''}</footer>
      </article>`;
  }

  function prepararImpressao() {
    const f = fichaAberta();
    //  Só com a ficha na tela: o Ctrl+P de outra aba do site imprime a aba.
    const cont = document.getElementById('ficha-content');
    if (!f || !cont || !cont.getClientRects().length) return false;
    let el = document.getElementById('fiImpressa');
    if (!el) {
      el = document.createElement('div');
      el.id = 'fiImpressa';
      el.className = 'fi-impressa';
      document.body.appendChild(el);
    }
    el.innerHTML = folhaImpressa(f);
    document.documentElement.classList.add('fi-imprimindo');
    return true;
  }
  function desfazerImpressao() {
    document.documentElement.classList.remove('fi-imprimindo');
    const el = document.getElementById('fiImpressa');
    if (el) el.remove();
  }
  window.addEventListener('beforeprint', prepararImpressao);
  window.addEventListener('afterprint', desfazerImpressao);

  // ── A BARRA DA MESA ──────────────────────────────────────────────
  //  Para o MESTRE: as fichas de todo mundo, ao vivo, com o nome de
  //  quem é dono. Ele abre, consulta, rola e baixa o PV — e a tela do
  //  jogador acompanha.
  //  Para o JOGADOR: nada de ficha dos outros (o banco nem manda), só
  //  a linha dizendo que a dele está indo para o mestre — e isso é
  //  informação, não enfeite: dá para saber se o mestre está vendo.
  //  ── A GAVETA DA CONTA, NA TELA ─────────────────────────────────
  //   Aparece com o login, esteja ou não numa mesa. Duas coisas ela
  //   precisa dizer, e nenhuma delas é enfeite: que a ficha não vai
  //   morrer com este navegador, e QUAIS fichas da conta ainda não
  //   estão aqui — com o botão de trazer cada uma.
  function barraDaGaveta(e) {
    if (!e.logado) return '';
    const faltando = soNaGaveta();
    const quem = (e.usuario && (e.usuario.displayName || e.usuario.email)) || 'a sua conta';
    let html = '';
    if (faltando.length) {
      html += `
        <div class="fi-barra fi-barra--gaveta">
          <span class="fi-barra-rot" title="Ficam guardadas na sua conta, não neste aparelho">🗄 Na sua conta</span>
          ${faltando.map(f => `
            <button type="button" class="fi-aba fi-aba--gaveta" data-acao="trazer" data-id="${esc(f.id)}"${sfAttrs(f)}
                    title="Trazer esta ficha para este aparelho — ela continua na sua conta">
              ⬇ ${esc(f.nome || '(sem nome)')}
              <em>${esc(resumoDaFicha(f))}</em>
            </button>`).join('')}
        </div>`;
    }
    html += `<p class="fi-mesa-linha fi-mesa-linha--conta">
      🗄 As suas fichas ficam guardadas em <strong>${esc(quem)}</strong> — entre com ela em qualquer
      aparelho e elas aparecem${faltando.length ? ' (é o que está logo acima)' : ''}.</p>`;
    return html;
  }
  //  Seletor com filtro (ideia 12, js/seletor-ficha.js): os data-* de cada aba
  function sfAttrs(f, extra) {
    if (!window.GA_SeletorFicha) return '';
    return window.GA_SeletorFicha.attrs(Object.assign({ id: f.id, nome: f.nome, mesa: f.mesa || '', mesaNome: f.mesaNome || '',
      contaSo: !!f.contaSo, minha: true }, extra || {}));
  }
  function sfItensDaBarra() {
    const itens = dados.fichas.map(f => ({ nome: f.nome, mesa: f.mesa || '', mesaNome: f.mesaNome || '', contaSo: !!f.contaSo, minha: true }));
    try { soNaGaveta().forEach(f => itens.push({ nome: f.nome, mesa: f.mesa || '', mesaNome: f.mesaNome || '', contaSo: !!f.contaSo, minha: true })); } catch (e) {}
    try { fichasDaMesa().forEach(({ uid, ficha }) => itens.push({ nome: ficha.nome, mesa: ficha.mesa || salaAtual().id, dono: uid, donoNome: nomeDoDono(uid, ficha) })); } catch (e) {}
    return itens;
  }
  function resumoDaFicha(f) {
    const c = (f.classes || []).filter(x => x.classe && x.nivel > 0)
      .map(x => (D.classe(x.classe) || {}).nome || x.classe);
    return c.length ? c.join(' / ') + ' ' + nivel(f) : 'nível ' + nivel(f);
  }

  //  👥 DA MESA, AO VIVO: Ativos | Não ativos (01/12/2026, pedido dele).
  //  A "não ativa" continua na mesa e na conta de quem a fez; só deixa de
  //  aparecer no Grupo, no Controlador, na iniciativa, no Disparador…
  //  (js/fichas-ativas.js). Troca de lado no botão, ou arrastando.
  const foraDaMesa = f => !!(f && window.GA_FichasAtivas && window.GA_FichasAtivas.inativa(f.id));
  let focoAtiva = null;
  function devolverFocoAtiva(cont) {
    if (!focoAtiva || Date.now() > focoAtiva.ate || (document.activeElement && document.activeElement !== document.body)) return;
    const b = [...cont.querySelectorAll('[data-acao="mesa-ativar"],[data-acao="mesa-desativar"]')].find(x => x.dataset.id === focoAtiva.id);
    if (b) b.focus({ preventScroll: true });
  }
  function barraAoVivo(daMesa) {
    const sala = salaAtual().id, A = window.GA_FichasAtivas, pode = !!(A && A.pode());
    const todas = daMesa.concat(dados.fichas.filter(f => sala && !f.contaSo && f.mesa === sala).map(f => ({ uid: '', ficha: f })));
    const chip = ({ uid, ficha }) => {
      const dono = uid ? nomeDoDono(uid, ficha) : 'sua', fora = foraDaMesa(ficha), nome = ficha.nome || '(sem nome)';
      return `<span class="fi-aba-mesa-wrap" data-sf-embrulho${pode ? ' draggable="true" data-ativa-arrasta="' + esc(ficha.id) + '"' : ''}>
        <button type="button" class="fi-aba fi-aba--mesa ${ficha.id === dados.aberta ? 'fi-aba--ativa' : ''}"
                data-acao="abrir" data-id="${esc(ficha.id)}"${sfAttrs(ficha, uid ? { mesa: ficha.mesa || sala, minha: false, dono: uid, donoNome: dono } : {})}
                title="${uid ? 'Ficha de ' + esc(dono) + ' — você pode consultar, rolar e mexer' : 'Ficha sua, vinculada a esta campanha'}">
          ${esc(nome)}
          <em>${esc(dono)}</em>
        </button>
        ${pode ? `<button type="button" class="fi-mini fi-aba-mesa-x" data-acao="${fora ? 'mesa-ativar' : 'mesa-desativar'}" data-id="${esc(ficha.id)}"
                aria-label="${fora ? 'Pôr ' + esc(nome) + ' entre os ativos' : 'Pôr ' + esc(nome) + ' entre os não ativos'}"
                title="${fora ? 'Pôr entre os ativos: volta a aparecer nas ferramentas' : 'Pôr entre os não ativos: some das ferramentas (a ficha não muda, e o jogador continua com ela)'}">${fora ? '▶' : '⏸'}</button>` : ''}
        ${uid ? `<button type="button" class="fi-mini fi-mini--x fi-aba-mesa-x" data-acao="tira-ficha-mesa"
                data-id="${esc(ficha.id)}" data-uid="${esc(uid)}"
                title="Remover esta ficha DESTA campanha (a conta do jogador não é afetada — use se ela veio parar na mesa errada)">✕</button>` : ''}
        </span>`;
    };
    const lado = (l, fora, vazio) => `<div class="fi-mesa-lado${fora ? ' fi-mesa-lado--fora' : ''}" data-ativa-lado="${fora ? 'fora' : 'dentro'}">
        <span class="fi-mesa-lado-tit">${fora ? 'Não ativos' : 'Ativos'} <b>${l.length}</b></span>
        <div class="fi-mesa-lado-fichas">${l.length ? l.map(chip).join('') : '<span class="fi-barra-vazio">' + vazio + '</span>'}</div></div>`;
    const on = todas.filter(x => !foraDaMesa(x.ficha)), off = todas.filter(x => foraDaMesa(x.ficha));
    return `
      <div class="fi-barra fi-barra--mesa">
        <span class="fi-barra-rot" title="Só o mestre e o auxiliar recebem estas fichas">👥 Da mesa, ao vivo</span>
        ${!todas.length ? '<span class="fi-barra-vazio">nenhum jogador subiu ficha ainda</span>' : `
        <div class="fi-mesa-lados">
          ${lado(on, false, 'ninguém em jogo: use o ▶ ao lado')}
          ${lado(off, true, pode ? 'o ⏸ manda para cá as fichas de teste: elas somem das ferramentas' : 'nenhuma')}
        </div>
        ${A && A.recusa() ? '<p class="fi-mesa-recusa" role="alert">⚠ ' + esc(A.recusa()) + '</p>' : ''}`}
      </div>`;
  }

  function barraDaMesa() {
    const e = window.GA_FichaMesa ? window.GA_FichaMesa.estado() : null;
    if (!e || !e.configurado) return '';       // site sem Firebase: a ficha é local e pronto

    if (!e.ligado) {
      return barraDaGaveta(e) + `<p class="fi-mesa-linha fi-mesa-linha--off">
        📡 Esta ficha ${e.logado ? 'não está em mesa nenhuma' : 'está só neste navegador'}.
        ${e.usuario
          ? 'Entre na mesa pela aba <strong>🎲 Mesa</strong> para o mestre poder vê-la.'
          : 'Entre com o Google na aba <strong>🎲 Mesa</strong> para o mestre poder vê-la.'}</p>`;
    }

    const daMesa = fichasDaMesa();
    let html = barraDaGaveta(e);
    const minhaFaltando = soNaMesa();
    if (minhaFaltando.length) {
      html += `
        <div class="fi-barra fi-barra--gaveta">
          <span class="fi-barra-rot" title="Ficam guardadas nesta mesa, não neste aparelho">📡 Nesta mesa</span>
          ${minhaFaltando.map(f => `
            <button type="button" class="fi-aba fi-aba--gaveta" data-acao="trazer-mesa" data-id="${esc(f.id)}"${sfAttrs(f, { mesa: f.mesa || salaAtual().id })}
                    title="Trazer esta ficha para este aparelho — ela continua na mesa">
              ⬇ ${esc(f.nome || '(sem nome)')}
              <em>${esc(resumoDaFicha(f))}</em>
            </button>`).join('')}
        </div>`;
    }
    if (e.vejoTodas) html += barraAoVivo(daMesa);

    const daAberta = fichaAberta();
    const dono = daAberta ? donoDe(daAberta.id) : null;
    let onde;
    if (dono) onde = '· mexendo na ficha de <strong>' + esc(nomeDoDono(dono, daAberta)) + '</strong>, e ela vê na hora';
    else if (e.vejoTodas) onde = '· esta ficha é sua; as dos jogadores estão na fileira de cima';
    else onde = '· a sua ficha vai para o mestre a cada mudança';

    html += `<p class="fi-mesa-linha fi-mesa-linha--on">
      📡 Mesa <strong>${esc(e.sala)}</strong>${e.papel ? ' · você é <strong>' + esc(e.papel) + '</strong>' : ''}
      ${onde}
      ${e.erro ? '<span class="fi-mesa-erro">⚠ ' + esc(e.erro) + '</span>' : ''}</p>`;
    return html;
  }

  // ── IDENTIDADE ───────────────────────────────────────────────────
  const CHAVE_IDENT_CEL = 'grifosAlados.fichaIdentAberta';
  function identAbertaCel() { try { return localStorage.getItem(CHAVE_IDENT_CEL) === '1'; } catch (e) { return false; } }
  function bloqueIdentidade(f) {
    const opsTam = D.TAMANHOS.map(t =>
      `<option value="${esc(t)}" ${t === f.tamanho ? 'selected' : ''}>${esc(t)}</option>`).join('');
    // As 30 numa lista só, em dois grupos — a escolha dele, em 10/09/2026:
    // quem joga de Burguês acha o Burguês, sem precisar saber de que
    // básica ele vem. A básica vai entre parênteses.
    const opcao = (C, sel) =>
      `<option value="${C.chave}" ${C.chave === sel ? 'selected' : ''}>${esc(C.nome)}${
        C.de ? ' (' + esc(D.classe(C.de).nome.toLowerCase()) + ')' : ''}</option>`;
    const linhasClasse = f.classes.map((c, i) => {
      const ops = '<option value="">— classe —</option>' +
        '<optgroup label="Classes básicas">' +
          D.CLASSES.filter(C => !C.de).map(C => opcao(C, c.classe)).join('') + '</optgroup>' +
        '<optgroup label="Classes variantes">' +
          D.CLASSES.filter(C => C.de).map(C => opcao(C, c.classe)).join('') + '</optgroup>';
      return `
        <div class="fi-classe">
          <select class="fi-sel" data-campo="classes.${i}.classe" title="Classe">${ops}</select>
          <input class="fi-num fi-num--nivel" type="number" min="0" max="20" value="${c.nivel}"
                 data-campo="classes.${i}.nivel" title="Nível nesta classe">
          ${seletorCaminho(f, c, i)}
          ${f.classes.length > 1
            ? `<button type="button" class="fi-mini fi-mini--x" data-acao="tira-classe" data-i="${i}" title="Tirar esta classe">✕</button>`
            : ''}
        </div>`;
    }).join('');

    //  📱 No celular a identificação vem DOBRADA numa linha (26/11/2026): ela
    //  ocupava a primeira tela inteira, e no jogo quase não se mexe nela. O
    //  ✎ abre para editar; a escolha fica lembrada neste aparelho. No
    //  computador o resumo nem aparece e nada é escondido (só CSS).
    const classesTxt = f.classes.filter(c => c.classe).map(c => {
      const C = D.classe(c.classe); return (C ? C.nome : c.classe) + ' ' + c.nivel; }).join(' / ');
    const resumo = [f.raca, f.origem, classesTxt].filter(Boolean).join(' · ');
    return `
      <div class="fi-cartao fi-ident${identAbertaCel() ? '' : ' fi-ident--dobrado'}">
        <button type="button" class="fi-ident-resumo" data-acao="ident-cel" aria-expanded="${identAbertaCel()}">
          <span class="fi-ident-resumo-nome">${esc(f.nome || 'Personagem sem nome')}</span>
          <span class="fi-ident-resumo-linha">${esc(resumo || 'sem raça, origem nem classe ainda')} · Nível ${nivel(f)}</span>
          <span class="fi-ident-resumo-ac">${identAbertaCel() ? '▴ fechar' : '✎ editar'}</span>
        </button>
        ${blocoCampanhaFicha(f)}
        <div class="fi-ident-nomes">
          <label class="fi-campo fi-campo--largo">
            <span class="fi-rot">Personagem</span>
            <input class="fi-txt fi-txt--nome" type="text" value="${esc(f.nome)}" data-campo="nome"
                   placeholder="o nome dele" autocomplete="off">
          </label>
          <label class="fi-campo">
            <span class="fi-rot">Jogador</span>
            <input class="fi-txt" type="text" value="${esc(f.jogador)}" data-campo="jogador"
                   placeholder="quem joga" autocomplete="off">
          </label>
        </div>
        <div class="fi-ident-linha">
          <label class="fi-campo"><span class="fi-rot">Raça</span>
            <input class="fi-txt" type="text" value="${esc(f.raca)}" data-campo="raca" placeholder="humano, elfo…" autocomplete="off"></label>
          <label class="fi-campo"><span class="fi-rot">Origem</span>
            <input class="fi-txt" type="text" value="${esc(f.origem)}" data-campo="origem" placeholder="acólito, batedor…" autocomplete="off"></label>
          <label class="fi-campo"><span class="fi-rot">Divindade</span>
            <input class="fi-txt" type="text" value="${esc(f.divindade)}" data-campo="divindade" placeholder="ou nenhuma" autocomplete="off"></label>
          <label class="fi-campo fi-campo--curto"><span class="fi-rot">Tamanho</span>
            <select class="fi-sel" data-campo="tamanho">${opsTam}</select></label>
          <label class="fi-campo fi-campo--curto"><span class="fi-rot">Desloc. base (m)</span>
            <input class="fi-num" type="number" min="0" step="1.5" value="${f.deslocamento}" data-campo="deslocamento"
                   title="O deslocamento que a raça lhe dá — 9 m para quase todas (p. 95). O que soma ou tira metros (armadura, poder, carga) vai em «O que mexe no deslocamento», no cartão Defesa & Carga."></label>
        </div>
        ${blocoDevocao(f)}
        ${notaDoTamanho(f)}
        <div class="fi-ident-classes">
          <span class="fi-rot">Classe(s) e nível</span>
          <div class="fi-classes">
            ${linhasClasse}
            <button type="button" class="fi-mini" data-acao="add-classe" title="Multiclasse: acrescentar outra classe">＋</button>
          </div>
          <span class="fi-nivel-selo">Nível <strong data-der="nivel">${nivel(f)}</strong>
            <em data-der="patamar">${patamar(nivel(f))}</em></span>
          ${f.poderes.some(p => p.grupo === 'deus-menor') ? '<span class="fi-nivel-selo fi-selo-deus" title="Este personagem ascendeu a Deus Menor (tem dádivas divinas). As dádivas estão no cartão ⚔ Habilidades de classe e Poderes.">🔱 Deus Menor</span>' : ''}
          ${avisoMesmaClasse(f)}
          ${blocoCaminho(f)}
          ${blocoClasseInicial(f)}
        </div>
        <div class="fi-ident-xp">
          <label class="fi-campo fi-campo--curto"><span class="fi-rot">XP</span>
            <input class="fi-num" type="number" min="0" step="100" value="${f.xp}" data-campo="xp"
                   title="Pontos de experiência acumulados (Tabela 1-4, p. 34)"></label>
          <span class="fi-xp-somar">
            <span class="fi-rot">Ganhou agora</span>
            <input class="fi-num fi-xp-quanto" type="number" step="50" id="fiXpQuanto" placeholder="400"
                   aria-label="Quanto de XP entrou agora"
                   title="Quanto de XP entrou agora. O ＋ Somar acrescenta isto ao total, e anota a linha no caderno.">
            <input class="fi-txt fi-xp-nota" type="text" id="fiXpNota" autocomplete="off"
                   aria-label="De onde veio este XP" placeholder="de onde veio (a sessão, a missão…)">
            <button type="button" class="fi-add fi-add--menor" data-acao="xp-somar"
                    title="Somar ao total e anotar no caderno">＋ Somar</button>
          </span>
          <span class="fi-xp-conta" data-der="xpconta">${contaXp(f)}</span>
          <button type="button" class="fi-add fi-add--menor fi-subir${podeSubirXp(f) ? ' fi-subir--pronto' : ''}" data-acao="subir-nivel" data-der="xpsobe"
                  title="O passo a passo de subir: a classe, o PV e o PM com a conta, as habilidades do nível, o poder e as magias a escolher">⬆ Subir de nível</button>
          <span class="fi-xp-barra" data-der="xpbarra" aria-hidden="true">${barraXp(f)}</span>
          ${blocoXpLog(f)}
        </div>
      </div>`;
  }

  // ── O CADERNO DO XP ──────────────────────────────────────────────
  //  Recolhido, mostra só a última soma — que é a resposta da pergunta
  //  dele ("já coloquei o XP desta sessão?"). Aberto, mostra todas, com
  //  o total em que cada uma deixou a ficha e o ↩ que desfaz.
  //  Aberto ou fechado é deste NAVEGADOR, como o resto do que dobra.
  function blocoXpLog(f) {
    const n = f.xpLog.length;
    if (!n) {
      return `<p class="fi-xp-vazio">Nenhuma soma anotada ainda. Escreva quanto ganhou em
        <strong>Ganhou agora</strong> e clique em <strong>＋ Somar</strong>: o total sobe sozinho e a
        linha fica guardada aqui.</p>`;
    }
    const u = f.xpLog[0];
    const linhas = f.xpLog.map((x, i) => `
      <li class="fi-xp-linha">
        <span class="fi-xp-quando">${esc(dataHora(x.quando))}</span>
        <strong class="fi-xp-quanto-val${x.quanto < 0 ? ' fi-xp-quanto-val--neg' : ''}">${sinalXp(x.quanto)}</strong>
        <span class="fi-xp-linha-nota">${x.nota ? esc(x.nota) : '<em>sem anotação</em>'}</span>
        <span class="fi-xp-linha-total">ficou em ${num(x.total)}</span>
        <button type="button" class="fi-mini" data-acao="xp-desfaz" data-i="${i}"
                title="Desfazer: tira ${sinalXp(x.quanto)} XP do total e apaga esta linha">↩</button>
      </li>`).join('');
    return `
      <details class="fi-xp-log"${xpLogAberto ? ' open' : ''}>
        <summary data-acao="xp-log">📜 ${n} soma${n > 1 ? 's' : ''} anotada${n > 1 ? 's' : ''}
          <em>última: ${sinalXp(u.quanto)} XP${u.nota ? ' (' + esc(u.nota) + ')' : ''}
            em ${esc(dataHora(u.quando))}</em></summary>
        <ul class="fi-xp-lista">${linhas}</ul>
        <p class="fi-nota">O caderno guarda as ${XPLOG_MAX} últimas somas feitas pelo botão. Mexer no
          campo <strong>XP</strong> à mão não passa por aqui — é a porta de escape de sempre.</p>
      </details>`;
  }
  function sinalXp(v) { return (v >= 0 ? '+' : '−') + num(Math.abs(v)); }

  // ── A MESMA CLASSE EM DUAS LINHAS ────────────────────────────────
  //  "Não é possível fazer multiclasse entre uma classe básica e uma de
  //  suas variantes — para todos os efeitos, ambas são a mesma classe"
  //  (Heróis de Arton, p. 22). A ficha diz e não trava, como no resto.
  //  Não depende do nível, só de qual classe está em cada linha, então
  //  o render() que toda troca de classe já faz basta para atualizar.
  function avisoMesmaClasse(f) {
    const vista = {};
    const avisos = [];
    f.classes.forEach(c => {
      const C = D.classe(c.classe);
      if (!C) return;
      const b = D.basicaDe(C.chave);
      const A = vista[b];
      if (!A) { vista[b] = C; return; }
      if (A.chave === C.chave) {
        avisos.push(`${esc(C.nome)} está em duas linhas — é uma classe só; some os níveis numa linha.`);
      } else {
        const v = C.de ? C : A;
        avisos.push(`${esc(v.nome)} é a variante do ${esc(D.classe(v.de).nome.toLowerCase())}: para o livro,
          as duas são a mesma classe e não fazem multiclasse (Heróis de Arton, p. 22). Fique com uma e
          some os níveis nela.`);
      }
    });
    // três linhas de Guerreiro dariam o mesmo aviso duas vezes
    return avisos.filter((a, i) => avisos.indexOf(a) === i)
      .map(a => `<p class="fi-classes-aviso">⚠ ${a}</p>`).join('');
  }

  // ═══ ⚠ COMPLICAÇÕES (Heróis de Arton, p. 282 e 289) ═══════════════
  //  Pedido dele em 22/09/2026: "alguma caixa para escrever
  //  COMPLICAÇÕES e COMPLICAÇÕES DE IDADE, ele teria que ser lá em cima
  //  para lembrar sempre dele". É exatamente o que o livro quer delas:
  //  pôr a restrição em regras "garante que essa característica
  //  apareça nas aventuras e tenha peso na história" (p. 282). No fim
  //  da ficha, junto das anotações, ninguém lembra — então o cartão
  //  fica logo abaixo do nome, antes de qualquer número.
  //
  //  São duas coisas diferentes no livro, e por isso duas caixas:
  //   • COMPLICAÇÃO (p. 282): UMA por personagem, escolhida na criação,
  //     e em troca vem um poder geral extra. Conta como habilidade — se
  //     impõe uma condição, você a sofre mesmo sendo imune a ela. As
  //     comportamentais cobram caro se violadas: perde todos os PM e só
  //     os recupera a partir do dia seguinte;
  //   • COMPLICAÇÕES DE IDADE (p. 289): uma POR FAIXA ETÁRIA — adulto
  //     1, maduro 2, velho 3, ancião 4 —, e "seus efeitos se acumulam".
  //  A caixa é de texto rico, como o resto do que se escreve na ficha:
  //  a ficha não tem lista de complicações, e nem vai ter — o site não
  //  policia escolha de ninguém.
  function dicaDoBloco(campo) {
    const b = TODOS_BLOCOS.find(x => x.campo === campo);
    return (b && b.dica) || '';
  }
  //  As opções do seletor de Complicações: as Gerais (qualquer classe) e
  //  depois uma seção (optgroup) por classe, em ordem. O † é a comportamental.
  function opcoesComplicacoes() {
    const comps = window.GA_COMPLICACOES || [];
    const op = c => `<option value="${esc(c.id)}">${esc(c.nome)}${c.comportamental ? ' †' : ''}</option>`;
    const gerais = comps.filter(c => !c.classe);
    const porClasse = {};
    comps.filter(c => c.classe).forEach(c => { (porClasse[c.classe] || (porClasse[c.classe] = [])).push(c); });
    let html = '<option value="">＋ escolher da lista (Heróis de Arton)…</option>';
    if (gerais.length) html += '<optgroup label="Gerais (qualquer classe)">' + gerais.map(op).join('') + '</optgroup>';
    Object.keys(porClasse).sort((a, b) => a.localeCompare(b, 'pt-BR')).forEach(cl => {
      html += '<optgroup label="' + esc(cl) + '">' + porClasse[cl].map(op).join('') + '</optgroup>';
    });
    return html;
  }

  function opcoesComplicacoesIdade() {
    const comps = window.GA_COMPLICACOES_IDADE || [];
    let html = '<option value="">＋ escolher da lista (Heróis de Arton, p. 290)…</option>';
    html += comps.map(c => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('');
    return html;
  }

  function blocoComplicacoes(f) {
    return `
      <div class="fi-cartao fi-bloco fi-compl">
        <h2 class="fi-cartao-tit">⚠ Complicações
          <span class="fi-cartao-nota">Heróis de Arton, p. 282 e 289 — aqui em cima para não esquecer delas</span>
        </h2>
        <div class="fi-compl-grade">
          <div class="fi-compl-caixa">
            <h3 class="fi-compl-tit">🎭 Complicação
              <em>uma só, escolhida na criação — e por ela veio um poder geral extra</em></h3>
            <select class="fi-sel fi-compl-sel" data-acao="escolher-complicacao"
                    aria-label="Escolher uma complicação da lista do livro">${opcoesComplicacoes()}</select>
            ${caixaRicaCampo('blocos.complicacoes', f.blocos.complicacoes, dicaDoBloco('complicacoes'), true)}
          </div>
          <div class="fi-compl-caixa">
            <h3 class="fi-compl-tit">⏳ Complicações de idade
              <em>uma por faixa etária: adulto 1, maduro 2, velho 3, ancião 4</em></h3>
            <select class="fi-sel fi-compl-sel" data-acao="escolher-complicacao-idade"
                    aria-label="Escolher uma complicação de idade da lista do livro">${opcoesComplicacoesIdade()}</select>
            ${caixaRicaCampo('blocos.complicacoesIdade', f.blocos.complicacoesIdade, dicaDoBloco('complicacoesIdade'), true)}
          </div>
        </div>
        <p class="fi-nota">Complicação <strong>conta como habilidade</strong>: se ela impõe uma condição, você a
          sofre <em>mesmo sendo imune</em> a ela. As comportamentais cobram caro — violou, perde todos os PM e só
          recupera a partir do dia seguinte. As <strong>de idade se acumulam</strong>, e é numa delas que nasceu o
          <strong>🩶 PV manchado</strong> da Vida &amp; Mana: a Gota (p. 290) tira 1d6 PV que "só podem ser
          recuperados com descanso".</p>
      </div>`;
  }

  // ── XP: FALTA MUITO PARA SUBIR? ──────────────────────────────────
  //  A Tabela 1-4 (p. 34) diz o XP de cada nível; daqui sai a frase que
  //  se quer ler no fim da sessão. O nível continua sendo o que ELE
  //  escreve nas classes — o XP não sobe ninguém sozinho, porque subir
  //  de nível é escolher poder, perícia e mais coisa. Quando os dois
  //  discordam, a ficha DIZ, e não conserta.
  function xpDoNivel(n) {
    const t = D.XP_POR_NIVEL || [];
    return t[Math.max(1, Math.min(20, n))] || 0;
  }
  function contaXp(f) {
    const xp = Math.max(0, f.xp || 0);
    const n = nivel(f);
    const nPeloXp = D.nivelDoXp ? D.nivelDoXp(xp) : 1;
    if (n >= 20) return 'Nível 20 — o teto do livro. ' + num(xp) + ' XP.';
    const alvo = xpDoNivel(n + 1);
    const faltam = Math.max(0, alvo - xp);
    let frase = faltam === 0
      ? '✔ já dá para o nível ' + (n + 1) + ' — ' + num(xp) + ' de ' + num(alvo) + ' XP'
      : 'faltam <strong>' + num(faltam) + '</strong> XP para o nível ' + (n + 1) +
        ' <em>(' + num(xp) + ' de ' + num(alvo) + ')</em>';
    if (nPeloXp > n) {
      frase += ' · <strong class="fi-xp-alerta">a tabela já lhe dá o nível ' + nPeloXp + '</strong>';
    } else if (nPeloXp < n && xp > 0) {
      frase += ' · <em class="fi-xp-alerta">a tabela daria o nível ' + nPeloXp + '</em>';
    }
    return frase;
  }
  // Quanto do caminho entre o nível de agora e o próximo já foi andado.
  function barraXp(f) {
    const n = nivel(f);
    if (n >= 20) return '<span class="fi-xp-parte" style="width:100%"></span>';
    const de = xpDoNivel(n), ate = xpDoNivel(n + 1);
    const xp = Math.max(0, f.xp || 0);
    const p = ate > de ? Math.max(0, Math.min(100, Math.round((xp - de) / (ate - de) * 100))) : 0;
    return '<span class="fi-xp-parte" style="width:' + p + '%"></span>';
  }
  function num(n) { return (n || 0).toLocaleString('pt-BR'); }

  // ══ ⬆ SUBIR DE NÍVEL (08/12/2026, ideia 7) ═══════════════════════════
  //  O passo a passo de quando o XP chega. As regras (Tormenta20, p. 34–35):
  //   · PV e PM da classe, com o atributo do PV somado (nunca menos de 1 PV
  //     por nível); as habilidades do nível alcançado, pela tabela; e o
  //     bônus de perícia (metade do nível) — esse a ficha já faz sozinha.
  //   · multiclasse: o 1º nível de uma classe nova dá o PV de nível seguinte
  //     (não o do 1º) e NÃO dá as perícias treinadas nem as proficiências dela.
  //   · um "poder de <classe>" em TODO nível do 2º ao 20º da classe (conferido
  //     nas tabelas das 14 básicas, do Frade e do Treinador), e "você sempre
  //     pode substituir um poder de classe por um poder geral".
  //   · as magias, pela regra de cada classe (as do gerador, GA_FichaGerador.regras).
  //  A ficha já calcula PV, PM, fixas e perícias pelas classes: subir é só
  //  mudar o nível de UMA classe. O que é ESCOLHA (o poder, as magias) abre
  //  as mesmas buscas da ficha, já filtradas, e o assistente vai marcando.
  //  O nível não sobe sozinho com o XP — subir é escolher.
  function podeSubirXp(f) {
    if (!f || !D.nivelDoXp) return 0;
    const n = nivel(f);
    return n < 20 && D.nivelDoXp(Math.max(0, f.xp || 0)) > n ? n + 1 : 0;
  }
  const classesValidas = f => f.classes.filter(c => D.classe(c.classe));
  //  quantas magias a classe conhece e até que círculo, neste nível DELA
  function magiasDaLinha(linha, n) {
    const R = window.GA_FichaGerador && window.GA_FichaGerador.regras;
    if (!R || !linha || n < 1) return { conhece: 0, circ: 0 };
    const base = D.basicaDe(linha.classe) || linha.classe;
    return { conhece: R.magiasConhecidas(linha.classe, base, n, linha.caminho || '') || 0, circ: R.circuloMax(base, n) || 0 };
  }
  //  O que muda subindo UM nível na classe `chave`. A conta sai de uma CÓPIA
  //  da ficha, pelas mesmas funções que desenham o PV e o PM — a prévia não
  //  tem como discordar do que a ficha vai mostrar depois.
  function previaSubida(f, chave) {
    const C = D.classe(chave);
    if (!C || nivel(f) >= 20) return null;
    const i = f.classes.findIndex(c => c.classe === chave);
    const antes = i >= 0 ? (f.classes[i].nivel || 0) : 0, n = antes + 1;
    const copia = JSON.parse(JSON.stringify(f));
    if (i >= 0) copia.classes[i].nivel = n;
    else copia.classes.push({ classe: chave, nivel: 1, caminho: '', linhagem: '' });
    const linha = i >= 0 ? f.classes[i] : { classe: chave, caminho: '' };
    const m0 = magiasDaLinha(linha, antes), m1 = magiasDaLinha(linha, n);
    const con = conPv(f), nomeAtrPv = (D.ATRIBUTOS.find(a => a.chave === atrDoPv(f)) || {}).nome || 'Constituição';
    const n0 = nivel(f), n1 = nivel(copia), pm0 = pmMax(f), pm1 = pmMax(copia), pmAtr = pm1 - pm0 - C.pmNivel;
    const TAB = window.GA_HABILIDADES_CLASSE || {};
    return {
      C: C, chave: chave, antes: antes, n: n, nova: i < 0, nivel0: n0, nivel1: n1,
      pv: [pvMax(f), pvMax(copia)], pm: [pm0, pm1],
      pvConta: C.pvNivel + ' do ' + C.nome + (con ? sinalCon(con) + ' de ' + nomeAtrPv : '') + (C.pvNivel + con < 1 ? ' — o mínimo é 1 (p. 34)' : ''),
      //  o atributo-chave entra no PM uma vez por classe conjuradora (p. 37) —
      //  só aparece aqui no 1º nível de uma classe que traz atributo novo
      pmConta: C.pmNivel + ' do ' + C.nome + (pmAtr ? (pmAtr > 0 ? ' + ' : ' − ') + Math.abs(pmAtr) + ' do atributo-chave' : ''),
      metade: Math.floor(n1 / 2) - Math.floor(n0 / 2), treinoMais: treino(n1, true) - treino(n0, true),
      temTabela: Array.isArray(TAB[chave]),
      fixas: (TAB[chave] || []).filter(a => a.nivel === n),
      poder: n >= 2,
      //  a variante ganha o poder da BÁSICA: "poder de arcanista" na tabela do Necromante
      nomePoder: ((D.classe(D.basicaDe(chave) || chave) || C).nome || '').toLowerCase(),
      magias: Math.max(0, m1.conhece - m0.conhece), circ: m1.circ, circNovo: m1.circ > m0.circ ? m1.circ : 0,
      lista: (D.basicaDe(chave) || chave) === 'arcanista' || (D.basicaDe(chave) || chave) === 'bardo' ? 'arcana' : 'divina',
    };
  }
  //  o que entrou na ficha DEPOIS de subir (o poder e as magias escolhidos)
  function escolhidosDesde(f, antes) {
    return { poderes: f.poderes.filter(p => !antes.poderes.has(p.id)), magias: f.magias.filter(m => !antes.magias.has(m.id)) };
  }
  //  Sobe UM nível na classe da prévia `p` e devolve o que o ↩ desfaz. O
  //  desfazer volta só o que ESTA subida fez (o nível daquela classe, o PV e
  //  o PM somados, o que foi escolhido aqui): um dano que o mestre aplicou com
  //  a janela aberta continua aplicado.
  function aplicarSubida(f, p, somar) {
    const a = { p: p, somouPv: 0, somouPm: 0,
      poderes: new Set(f.poderes.map(x => x.id)), magias: new Set(f.magias.map(x => x.id)) };
    const i = f.classes.findIndex(c => c.classe === p.chave);
    if (i >= 0) f.classes[i].nivel = p.n;
    else f.classes.push({ classe: p.chave, nivel: 1, caminho: '', linhagem: '' });
    sujar(f.id, 'classes');
    if (somar) {
      const dPv = p.pv[1] - p.pv[0], dPm = p.pm[1] - p.pm[0];
      if (f.pv.atual != null && dPv > 0) { f.pv.atual += dPv; a.somouPv = dPv; sujar(f.id, 'pv'); }
      if (f.pm.atual != null && dPm > 0) { f.pm.atual += dPm; a.somouPm = dPm; sujar(f.id, 'pm'); }
    }
    return a;
  }
  function desfazerSubida(f, a) {
    const p = a.p, e = escolhidosDesde(f, a), i = f.classes.findIndex(c => c.classe === p.chave);
    if (i >= 0) { if (p.nova) f.classes.splice(i, 1); else f.classes[i].nivel = p.antes; }
    sujar(f.id, 'classes');
    if (a.somouPv && f.pv.atual != null) { f.pv.atual -= a.somouPv; sujar(f.id, 'pv'); }
    if (a.somouPm && f.pm.atual != null) { f.pm.atual -= a.somouPm; sujar(f.id, 'pm'); }
    if (e.poderes.length) { f.poderes = f.poderes.filter(x => a.poderes.has(x.id)); sujar(f.id, 'poderes'); }
    if (e.magias.length) { f.magias = f.magias.filter(x => a.magias.has(x.id)); sujar(f.id, 'magias'); }
    return e;
  }
  //  a janela de baixo fica sabendo quando a de cima (a busca) fecha
  function quandoFechar(overlay, cb) {
    if (!overlay || typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver(() => { if (!overlay.isConnected) { mo.disconnect(); cb(); } });
    mo.observe(document.body, { childList: true });
  }
  function abrirSubirNivel(f) {
    if (!f || !window.GA_abrirModal) return null;
    const validas = classesValidas(f);
    const overlay = window.GA_abrirModal(`
      <div class="ga-modal-cab"><span>⬆ Subir de nível — ${esc(quem(f))}</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <div class="fi-sn" data-sn-corpo></div>`);
    overlay.querySelector('.ga-modal').classList.add('fi-sn-modal');
    const corpo = overlay.querySelector('[data-sn-corpo]');
    //  multiclasse só com classe de OUTRA básica: classe e variante "são a mesma
    //  classe" e não se misturam (Heróis, p. 22)
    const basica = k => D.basicaDe(k) || k;
    const outras = () => D.CLASSES.filter(C => !f.classes.some(c => c.classe && basica(c.classe) === basica(C.chave)));
    const st = { chave: (validas[0] || {}).classe || '', outra: '', somar: true, passo: 'escolher', antes: null };

    function telaEscolher() {
      const sai = '<div class="ga-modal-acoes"><button type="button" class="ga-btn-principal" data-ga-fechar data-sn-pronto>Entendi</button></div>';
      if (!validas.length) return '<p class="fi-sn-nota">Escolha a classe no topo da ficha primeiro: é dela que saem o PV, o PM e as habilidades.</p>' + sai;
      const p = previaSubida(f, st.chave);
      if (!p) return '<p class="fi-sn-nota">Nível 20 — o teto do livro.</p>' + sai;
      const xp = Math.max(0, f.xp || 0), alvo = xpDoNivel(p.nivel0 + 1);
      const linhaXp = podeSubirXp(f)
        ? `<span class="fi-sn-xp fi-sn-xp--ok">✔ o XP já dá o ${p.nivel0 + 1}º nível (${num(xp)} de ${num(alvo)})</span>`
        : `<span class="fi-sn-xp">o XP ainda não chega ao ${p.nivel0 + 1}º nível (faltam ${num(alvo - xp)}) — se a mesa sobe por marcos, suba assim mesmo</span>`;
      const ehOutra = !validas.some(c => c.classe === st.chave);
      const ops = validas.map(c => `<label class="fi-sn-op"><input type="radio" name="fiSnClasse" value="${esc(c.classe)}" data-sn-classe${st.chave === c.classe ? ' checked' : ''}>
          <b>${esc(D.classe(c.classe).nome)}</b> ${c.nivel || 0} → ${(c.nivel || 0) + 1}</label>`).join('') +
        (outras().length ? `<label class="fi-sn-op"><input type="radio" name="fiSnClasse" value="" data-sn-classe${ehOutra ? ' checked' : ''}> outra classe (multiclasse):</label>
          <select class="fi-sel fi-sel--mini" data-sn-outra aria-label="A classe nova">${outras().map(C =>
            `<option value="${esc(C.chave)}"${st.outra === C.chave ? ' selected' : ''}>${esc(C.nome)}</option>`).join('')}</select>` : '');
      const li = [
        `❤ <b>PV máximo ${p.pv[0]} → ${p.pv[1]}</b> <small>(+${p.pv[1] - p.pv[0]}: ${esc(p.pvConta)})</small>`,
        `✦ <b>PM máximo ${p.pm[0]} → ${p.pm[1]}</b> <small>(+${p.pm[1] - p.pm[0]}: ${esc(p.pmConta)})</small>`,
      ];
      if (p.metade || p.treinoMais) li.push('🎯 Perícias: ' + [p.metade ? '<b>+1 em todas</b> (o bônus é a metade do nível)' : '',
        p.treinoMais ? '<b>+2 nas treinadas</b> (o treino vira +' + treino(p.nivel1, true) + ', p. 114)' : ''].filter(Boolean).join(' e ') + ' — a ficha já soma');
      if (!p.temTabela) li.push('⚔ A tabela de ' + esc(p.C.nome) + ' não está na ficha: confira no livro o que o ' + p.n + 'º nível dá.');
      else if (p.fixas.length) li.push('⚔ ' + (p.fixas.length > 1 ? 'Habilidades' : 'Habilidade') + ' do ' + p.n + 'º nível de ' + esc(p.C.nome) + ': ' +
        p.fixas.map(a => '<b>' + esc(a.nome) + '</b>').join(', ') + ' <small>— entra' + (p.fixas.length > 1 ? 'm' : '') + ' sozinha' + (p.fixas.length > 1 ? 's' : '') + ' na ficha</small>');
      if (p.poder) li.push('✨ <b>1 poder de ' + esc(p.nomePoder) + '</b> à sua escolha — ou um poder geral no lugar <small>(p. 34)</small>');
      if (p.magias) li.push('📖 <b>' + p.magias + (p.magias > 1 ? ' magias novas' : ' magia nova') + '</b>, até o ' + p.circ + 'º círculo' +
        (p.circNovo && p.antes ? ' <em>— agora você lança magias de ' + p.circNovo + 'º círculo</em>' : ''));
      else if (p.circNovo && p.antes) li.push('📖 Agora você lança magias de <b>' + p.circNovo + 'º círculo</b>');
      if (p.nova) li.push('<span class="fi-sn-aviso">⚠ Multiclasse: o 1º nível de ' + esc(p.C.nome) + ' dá o PV de nível seguinte (não o do 1º) e ' +
        '<b>não</b> dá as perícias treinadas nem as proficiências dela (p. 35).' +
        ((D.basicaDe(p.chave) || p.chave) === 'arcanista' ? ' Depois, escolha o Caminho do Arcanista no topo da ficha.' : '') + '</span>');
      const contaAtual = f.pv.atual != null || f.pm.atual != null;
      return `<p class="fi-sn-topo">Nível <b>${p.nivel0}</b> → <b>${p.nivel1}</b> ${linhaXp}</p>
        <fieldset class="fi-sn-classes"><legend>1 · Em que classe?</legend>${ops}</fieldset>
        <div class="fi-sn-previa"><p class="fi-sn-tit">2 · O que muda</p><ul>${li.map(x => '<li>' + x + '</li>').join('')}</ul></div>
        ${contaAtual ? `<label class="fi-sn-somar"><input type="checkbox" data-sn-somar${st.somar ? ' checked' : ''}>
          somar o PV e o PM ganhos aos atuais também <small>(hoje ${pvAtual(f)} PV e ${pmAtual(f)} PM)</small></label>` : ''}
        <div class="ga-modal-acoes">
          <button type="button" class="ga-btn-sec" data-ga-fechar>Agora não</button>
          <button type="button" class="ga-btn-principal" data-sn="subir">⬆ Subir para o nível ${p.nivel1}</button>
        </div>`;
    }
    function telaFeito() {
      const p = st.antes.p, e = escolhidosDesde(f, st.antes);
      const linha = f.classes.find(c => c.classe === p.chave);
      const itens = [];
      if (p.poder) itens.push(`<li class="${e.poderes.length ? 'fi-sn-ok' : ''}">✨ <b>Poder de ${esc(p.nomePoder)}</b> (ou um geral):
          ${e.poderes.length ? e.poderes.map(x => '<b>' + esc(x.nome) + '</b>').join(', ') + ' ✔' : 'falta escolher'}
          <button type="button" class="fi-add fi-add--menor" data-sn="poder">${e.poderes.length ? '＋ outro' : 'Escolher o poder…'}</button></li>`);
      if (p.magias) itens.push(`<li class="${e.magias.length >= p.magias ? 'fi-sn-ok' : ''}">📖 <b>${e.magias.length} de ${p.magias}</b> ${p.magias > 1 ? 'magias' : 'magia'} (até o ${p.circ}º círculo)${
          e.magias.length ? ': ' + e.magias.map(x => esc(x.nome)).join(', ') : ''}${e.magias.length >= p.magias ? ' ✔' : ''}
          <button type="button" class="fi-add fi-add--menor" data-sn="magia">${e.magias.length >= p.magias ? '＋ outra' : 'Escolher magia…'}</button>
          ${(D.basicaDe(p.chave) || p.chave) === 'bardo' || (D.basicaDe(p.chave) || p.chave) === 'druida' ? '<small>só das três escolas que você escolheu</small>' : ''}</li>`);
      return `<p class="fi-sn-pronto">✔ <b>${esc(quem(f))}</b> agora é <b>${esc(p.C.nome)} ${linha ? linha.nivel : p.n}</b> — nível ${nivel(f)}.
          PV máximo ${pvMax(f)}, PM máximo ${pmMax(f)}.</p>
        ${itens.length ? '<p class="fi-sn-tit">Agora as escolhas</p><ul class="fi-sn-falta">' + itens.join('') + '</ul>' +
            '<p class="fi-sn-nota">Dá para fechar e escolher depois: é o mesmo ＋ Adicionar dos cartões ⚔ Habilidades de classe e poderes e ✨ Magias.</p>'
          : '<p class="fi-sn-nota">Neste nível não há nada para escolher: o que ele dá já está na ficha.</p>'}
        <div class="ga-modal-acoes">
          <button type="button" class="ga-btn-sec" data-sn="desfazer" title="Volta o nível e tira o que foi escolhido aqui">↩ Desfazer a subida</button>
          <button type="button" class="ga-btn-principal" data-ga-fechar data-sn-pronto>Pronto</button>
        </div>`;
    }
    //  Redesenhar trocaria o nó com foco: quem usa o teclado voltaria para o
    //  começo da página. O foco volta para o "mesmo" controle; sem ele, para
    //  a próxima escolha pendente (ou o Pronto) — nunca para o ↩ Desfazer.
    function pintarSn() {
      if (!overlay.isConnected) return;
      const caixa = overlay.querySelector('.ga-modal');
      const a = document.activeElement, dentro = !!(a && corpo.contains(a));
      const marca = !dentro ? null : { sn: a.dataset.sn || '', classe: a.matches('[data-sn-classe]') ? a.value : null,
        outra: a.matches('[data-sn-outra]'), somar: a.matches('[data-sn-somar]') };
      corpo.innerHTML = st.passo === 'feito' ? telaFeito() : telaEscolher();
      //  o foco estava em outro lugar de verdade (o ✕, outra janela): fica lá
      const solto = document.activeElement === caixa || !caixa.contains(document.activeElement);
      if (!dentro && !solto) return;
      const els = Array.prototype.slice.call(corpo.querySelectorAll('input,select,button'));
      const igual = marca && els.find(x => (marca.classe != null && x.matches('[data-sn-classe]') && x.value === marca.classe) ||
        (marca.outra && x.matches('[data-sn-outra]')) || (marca.somar && x.matches('[data-sn-somar]')) || (marca.sn && x.dataset.sn === marca.sn));
      const volta = igual || corpo.querySelector('[data-sn-classe]:checked, [data-sn="poder"], [data-sn="magia"]') ||
        corpo.querySelector('[data-sn="subir"], [data-sn-pronto]');
      if (volta) volta.focus();
    }
    function subir() {
      const p = previaSubida(f, st.chave);
      if (!p) return;
      const H = window.GA_HistoricoJogo, foto = H && H.foto ? H.foto(f, ['classes', 'pv', 'pm']) : null;
      st.antes = aplicarSubida(f, p, st.somar);
      registrarHistoricoFicha(f, 'Subiu para o nível ' + p.nivel1 + ' (' + p.C.nome + ' ' + p.n + ')', foto);
      salvar(); render();
      st.passo = 'feito'; pintarSn();
    }
    function desfazer() {
      const a = st.antes;
      if (!a) return;
      const e = escolhidosDesde(f, a);
      if (!window.confirm('Desfazer a subida?\n\nO nível volta para ' + a.p.nivel0 +
        (e.poderes.length || e.magias.length ? ', e sai o que foi escolhido aqui: ' + e.poderes.concat(e.magias).map(x => x.nome).join(', ') : '') + '.')) return;
      const H = window.GA_HistoricoJogo, foto = H && H.foto ? H.foto(f, ['classes', 'pv', 'pm', 'poderes', 'magias']) : null;
      desfazerSubida(f, a);
      registrarHistoricoFicha(f, 'Desfez a subida para o nível ' + a.p.nivel1, foto);
      salvar(); render();
      st.antes = null; st.passo = 'escolher'; pintarSn();
    }
    overlay.addEventListener('change', ev => {
      const t = ev.target;
      if (t.matches('[data-sn-classe]')) st.chave = t.value || st.outra || (outras()[0] || {}).chave || st.chave;
      else if (t.matches('[data-sn-outra]')) { st.outra = t.value; st.chave = t.value; }
      else if (t.matches('[data-sn-somar]')) { st.somar = t.checked; return; }
      else return;
      pintarSn();
    });
    overlay.addEventListener('click', ev => {
      const b = ev.target.closest('[data-sn]');
      if (!b) return;
      const k = b.dataset.sn, p = st.antes && st.antes.p;
      if (k === 'subir') return subir();
      if (k === 'desfazer') return desfazer();
      if (k === 'poder' && p) return quandoFechar(abrirBuscaPoder(f, 'classePoderes', { grupo: 'classe', classe: classeDosPoderes(p.chave) }), pintarSn);
      if (k === 'magia' && p) return quandoFechar(abrirBuscaMagia(f, { lista: p.lista, circMax: p.circ, classe: p.chave,
        rotulo: 'as magias ' + (p.lista === 'arcana' ? 'arcanas' : 'divinas') + ' até o ' + p.circ + 'º círculo' }), pintarSn);
    });
    pintarSn();
    return overlay;
  }

  // ── ESTADO DE COMBATE: a barra que liga e desliga o rascunho ─────
  //  Desligado, um convite discreto. Ligado, uma faixa carmim que não
  //  deixa esquecer que os números estão em modo de luta — e o botão de
  //  sair, que restaura e pergunta antes.
  function blocoCombate(f) { return faixaVital(f) + blocoCombateBase(f); }
  function blocoCombateBase(f) {
    const on = f.combate && f.combate.ativo;
    //  Fora de combate (morto/inconsciente): não entra em novas iniciativas.
    const morto = `
      <button type="button" class="fi-morto-btn${f.morto ? ' fi-morto-btn--on' : ''}" data-acao="morto-toggle"
        title="Fora de combate (morto/inconsciente): o personagem não entra em novas montagens de iniciativa. Clique de novo para voltar.">
        ${f.morto ? '💀 Fora de combate — fora das próximas iniciativas' : '💀 Marcar fora de combate'}</button>`;
    if (on) {
      return `
        <div class="fi-cartao fi-combate fi-combate--on">
          <h2 class="fi-cartao-tit">⚔ Em combate</h2>
          <p class="fi-combate-txt">Mexa à vontade em <strong>atributos, perícias, ofícios, defesa,
            deslocamento</strong> e no <strong>Outros</strong> das CDs — é tudo rascunho. Ao sair, esses
            valores voltam ao que eram; o <strong>PV e o PM</strong> que você gastou continuam gastos.</p>
          <button type="button" class="fi-add fi-combate-btn fi-combate-btn--sair" data-acao="combate-sair">
            ⏹ Sair do combate e restaurar</button>
          ${morto}
        </div>`;
    }
    return `
      <div class="fi-cartao fi-combate fi-combate--off">
        <div class="fi-combate-off-linha">
          <button type="button" class="fi-add fi-combate-btn" data-acao="combate-entrar">⚔ Entrar em combate</button>
          <p class="fi-combate-txt">Um rascunho por cima da ficha para a luta: bagunça atributos, perícias,
            defesa e deslocamento à vontade. Ao sair, tudo isso volta ao <em>valor real</em> — só o PV e o PM
            gastos é que ficam.</p>
        </div>
        ${morto}
      </div>`;
  }

  // ── OS NÚMEROS: atributos · vida e mana · defesa e carga ─────────
  //  `quais` é a lista de cartões a desenhar, em ordem: 'atr', 'vida',
  //  'def'. A ficha nova deixa Atributos e Vida & Mana sempre à vista,
  //  no alto, e manda Defesa & Carga para a aba 🛡 Defesa. Sem `quais`,
  //  saem os três — que é como era antes e como a impressão pede.
  function blocoNumeros(f, quais) {
    const atrs = D.ATRIBUTOS.map(a => {
      const t = atrTemp(f, a.chave);
      return `
      <label class="fi-atr${t ? ' fi-atr--temp' : ''}">
        <span class="fi-atr-nome">${esc(a.curto)}</span>
        <input class="fi-atr-val" type="number" value="${f.atributos[a.chave]}"
               data-campo="atributos.${a.chave}" title="${esc(a.nome)} — em T20 o valor já é o modificador">
        <span class="fi-atr-efet" data-der="atrEfet:${a.chave}" ${t ? '' : 'hidden'}
              title="Valor efetivo, com o temporário — é ele que entra nas perícias, na Defesa, na CD e nos ataques">→ ${atr(f, a.chave)}</span>
      </label>`;
    }).join('');

    // ── O QUADRADINHO DOS TEMPORÁRIOS ──────────────────────────────
    //  Aberto sozinho quando há algum valor, para o jogador não esquecer
    //  que está sob um efeito. Some no PV/PM de propósito (ver atrBase).
    const tempInputs = D.ATRIBUTOS.map(a => `
      <label class="fi-atr-temp-cel">
        <span class="fi-atr-temp-nome">${esc(a.curto)}</span>
        <input class="fi-num fi-num--mini fi-atr-temp-val" type="number" value="${atrTemp(f, a.chave)}"
               data-campo="atributosTemp.${a.chave}"
               title="Bônus (ou penalidade) temporário em ${esc(a.nome)} — some no fim do efeito. Não dá PV nem PM.">
      </label>`).join('');
    const temp = `
      <details class="fi-atr-temp-caixa"${temTemp(f) ? ' open' : ''}>
        <summary class="fi-atr-temp-tit">⏳ Atributos temporários${temTemp(f) ? ' <em class="fi-atr-temp-ativo">ativos</em>' : ''}</summary>
        <div class="fi-atr-temp-grade">${tempInputs}</div>
        <div class="fi-atr-temp-pe">
          <p class="fi-nota fi-nota--temp">Bônus (ou penalidade) de combate — de uma magia, poção, poder ou condição.
            Entram em <strong>tudo o que o atributo faz</strong> (perícias, Defesa, CD, ataque, testes), mas
            <strong>não dão PV nem PM</strong>: muita magia dá Constituição e diz, com todas as letras, que você
            não ganha PV/PM temporários — e a regra aqui vale para qualquer atributo.</p>
          <button type="button" class="fi-add fi-add--menor" data-acao="limpar-temp-atr"
                  title="Zerar todos os atributos temporários (fim do efeito, fim do combate)">✦ Zerar temporários</button>
        </div>
      </details>`;

    const opsCd = D.ATRIBUTOS.map(a =>
      `<option value="${a.chave}" ${a.chave === f.cdAtributo ? 'selected' : ''}>${esc(a.curto)}</option>`).join('');

    const cartaoAtr = `
        <div class="fi-cartao fi-atributos">
          <h2 class="fi-cartao-tit">Atributos</h2>
          <div class="fi-atr-grade">${atrs}</div>
          <p class="fi-nota">Em Tormenta 20 o valor <em>já é</em> o modificador: Força 3 soma +3.
            Digite o total, com o que a raça deu.</p>
          ${temp}
        </div>`;

    const cartaoVida = `
        <div class="fi-cartao fi-vida">
            <h2 class="fi-cartao-tit">Vida &amp; Mana</h2>
          ${medidor(f, 'pv')}
          <div class="ga-dano-real"><label><span>Dano recebido</span>
            <input class="fi-num" type="number" min="1" step="1" inputmode="numeric" data-dano-real placeholder="Dano final" aria-label="Dano final recebido"></label>
            <button type="button" class="ga-dano-btn ga-dano-btn--aplicar" data-acao="dano-real">Aplicar dano</button>
            <button type="button" class="ga-dano-btn ga-dano-btn--historico" data-acao="historico-jogo">Histórico / desfazer</button>
            <small>Sem descontar RD. PV temporários são consumidos primeiro.</small></div>
          ${medidor(f, 'pm')}

          <p class="fi-dano-eco" data-acao="fechar-eco" title="Clique para fechar este aviso" ${ultimoDano ? '' : 'hidden'}><span class="fi-dano-eco-txt" data-der="danoeco">${ultimoDano}</span><button type="button" class="fi-dano-eco-x" data-acao="fechar-eco" aria-label="Fechar este aviso" title="Fechar">✕</button></p>

          <div class="fi-extras">
            <label class="fi-extra fi-extra--temp"><span>⛨ PV temporários</span>
              <input class="fi-num" type="number" value="${f.pv.temp}" data-campo="pv.temp"
                     title="Somam ao seu PV atual, mesmo passando do máximo — e são os primeiros a serem gastos (p. 105)"></label>
            <label class="fi-extra fi-extra--temp"><span>✦ PM temporários</span>
              <input class="fi-num" type="number" value="${f.pm.temp}" data-campo="pm.temp"
                     title="Mesma regra dos PV temporários: entram por cima e saem primeiro"></label>
            <label class="fi-extra"><span>＋ PV máximo</span>
              <input class="fi-num" type="number" value="${f.pv.outros}" data-campo="pv.outros"
                     title="O que soma ao PV máximo além da classe: poderes (Vitalidade, Sarado…), itens, raça. Pode ser negativo."></label>
            <label class="fi-extra fi-extra--atr"><span>Atributo do PV</span>
              ${seletorAtr('pvAtr', atrDoPv(f), 'con',
                'Qual atributo entra no PV por nível. Pelo livro é Constituição (p. 40); se uma classe, ' +
                'um poder ou um acordo da sua mesa mandar outro — Sabedoria, por exemplo —, escolha aqui: ' +
                'ele entra NO LUGAR da Constituição em toda a conta do PV, e a conta por extenso passa a ' +
                'dizer qual foi. É sempre o valor CRU: o atributo temporário NÃO aumenta o PV, igual à ' +
                'Constituição, que também nunca aumentou.', 'fi-sel', false)}</label>
            <label class="fi-extra"><span>＋ PM máximo</span>
              <input class="fi-num" type="number" value="${f.pm.outros}" data-campo="pm.outros"
                     title="O que soma ao PM máximo além da classe e do atributo: poderes (Vontade de Ferro, Totem Espiritual, Elo com a Natureza…), itens. Negativo para uma Penalidade de PM (p. 221)."></label>
          </div>
          <p class="fi-nota fi-nota--temp">Os temporários entram <em>por cima</em> do seu total, mesmo passando do
            máximo, e são <strong>sempre os primeiros a serem gastos</strong> — por isso o dano daqui desce
            deles antes de tocar no seu PV. No fim do dia, somem.</p>
          ${blocoManchas(f)}
          ${blocoAtrChavePm(f)}
          ${blocoPmLog(f)}
          <p class="fi-turno-chamar">
            <button type="button" class="fi-add fi-add--menor" data-acao="abrir-turno"
                    title="Abrir o painel do turno: ataques, magias, poderes com custo, condições a resolver e quem vem depois na ordem">🌀 Painel do turno</button>
            <span class="fi-nota">${avisoLigado()
              ? 'Ele abre sozinho quando a iniciativa chega em você.'
              : 'Está marcado para <strong>não abrir sozinho</strong> neste navegador — abra pelo botão, ou ligue de novo lá dentro.'}</span>
            <button type="button" class="fi-add fi-add--menor" data-av-config title="Vibrar, notificar e manter a tela acesa: como este aparelho avisa que chegou a sua vez">📳 Avisos da minha vez</button>
          </p>
          <p class="fi-conta" data-der="pvconta">${contaPv(f)}</p>
          ${notaDoPm(f)}
        </div>`;

    const cartaoDef = `
        <div class="fi-cartao fi-defesa">
          <h2 class="fi-cartao-tit">Defesa &amp; Carga</h2>
          <div class="fi-grande">
            <span class="fi-grande-rot">Defesa</span>
            <strong class="fi-grande-val${brilho(efDefesa(f))}" data-der="defesa">${defesa(f)}</strong>
            ${botaoBd('defesa', 'a Defesa')}
          </div>
          <p class="fi-conta" data-der="defconta">${contaDefesa(f)}</p>
          <div class="fi-extras">
            <label class="fi-extra fi-extra--atr"><span>Atributo</span>
              ${seletorAtr('defesa.atributo', atrDefesa(f), 'des',
                'Qual atributo entra na Defesa. Pelo livro é Destreza (p. 106); se um poder, um item ' +
                'ou uma classe sua mandar outro — Sabedoria, Carisma —, escolha aqui: ele entra NO LUGAR ' +
                'da Destreza, e a conta acima passa a mostrar qual foi. «— nenhum» é para quando NADA ' +
                'entra: com armadura pesada "você não aplica sua Destreza na Defesa" (p. 152), e há ' +
                'poderes, condições e efeitos que dizem o mesmo. (Armadura pesada delicada ou de mitral ' +
                'deixa 1 ou 2 pontos: escolha nenhum e ponha esses pontos em Outros.)', 'fi-sel', true)}</label>
            <label class="fi-extra"><span>Outros</span>
              <input class="fi-num" type="number" value="${f.defesa.outros}" data-campo="defesa.outros"></label>
            <label class="fi-extra"><span>Penal. extra</span>
              <input class="fi-num" type="number" value="${f.defesa.penalidade}" data-campo="defesa.penalidade"
                     title="Penalidade de armadura que NÃO vem da armadura nem do escudo abaixo — uma condição, um poder, a sobrecarga. Cai só em Acrobacia, Furtividade e Ladinagem."></label>
          </div>
          ${blocoPecasDefesa(f)}
          ${blocoFontesDefesa(f)}
          <label class="fi-regra-opc" title="Regra OPCIONAL (Heróis de Arton, p.297). Com ela, sua Defesa aumenta em +1 para cada nível PAR — a mesma progressão das perícias (no 20 são +10). «Indicada para campanhas de ação exagerada.» Nasce desligada; ligue só se a sua mesa usa.">
            <input type="checkbox" data-acao="regra-defesa-epica" ${f.regras.defesaEpica || regra(f, 'defesaEpica') ? 'checked' : ''} ${regra(f, 'defesaEpica') ? 'disabled' : ''}>
            <span>Defesa Épica <em>${regra(f, 'defesaEpica') ? 'ligada pela mesa' : 'opcional'} · +⌊nível ÷ 2⌋ na Defesa</em></span>
          </label>
          <div class="fi-linhas">
            <div class="fi-linha fi-linha--carga">
              <span>Carga</span>
              <span><strong data-der="cargausada">${cargaUsada(f)}</strong>
                / <strong data-der="cargamax">${cargaMax(f)}</strong> espaços
                <em class="fi-carga-estado" data-der="cargaestado">${rotuloCarga(f)}</em>
                <label class="fi-cd-outros" title="${esc(DICA_CARGA_OUTROS)}">
                  <span>Outros</span>
                  <input class="fi-num fi-num--cd" type="number" value="${f.carga.outros}"
                         data-campo="carga.outros" data-der="eco:carga.outros"></label></span>
            </div>
            <div class="fi-linha fi-linha--cd">
              <span>CD das magias</span>
              <span><strong data-der="cdmag">${cdMagias(f)}</strong>
                <label class="fi-cd-outros" title="Bônus de fora que sobem SÓ a CD das suas magias (um item, uma magia, um poder…). A base já entra sozinha.">
                  <span>Outros</span>
                  <input class="fi-num fi-num--cd" type="number" value="${f.cdMagiaOutros}" data-campo="cdMagiaOutros"></label></span>
            </div>
            <div class="fi-linha fi-linha--cd">
              <span>CD das habilidades</span>
              <span><strong data-der="cdhab">${cdHabilidades(f)}</strong>
                <label class="fi-cd-outros" title="Bônus de fora que sobem SÓ a CD das suas habilidades (de classe, de raça, de origem). A base já entra sozinha.">
                  <span>Outros</span>
                  <input class="fi-num fi-num--cd" type="number" value="${f.cdHabOutros}" data-campo="cdHabOutros"></label></span>
            </div>
            <div class="fi-linha fi-linha--cdatr">
              <span>Atributo das duas CDs</span>
              <span><select class="fi-sel fi-sel--mini" data-campo="cdAtributo"
                        title="Atributo-chave das suas magias E habilidades — no arcanista, é também o que ele soma no PM (Bruxo e Mago: Int; Feiticeiro: Car)">${opsCd}</select></span>
            </div>
            <div class="fi-linha">
              <span>Deslocamento</span>
              <span><strong data-der="desloc">${deslocamento(f)}</strong> m (<strong data-der="quadrados">${quadrados(deslocamento(f))}</strong> quadrados)</span>
            </div>
            <p class="fi-desl-agora" data-der="deslagora" ${linhaDeslocAgora(f) ? '' : 'hidden'}>🦶 ${linhaDeslocAgora(f)}</p>
          </div>
          ${blocoDesloc(f)}
        </div>`;

    const peca = { atr: cartaoAtr, vida: cartaoVida, def: cartaoDef };
    const lista = (quais && quais.length) ? quais : ['atr', 'vida', 'def'];
    return '<div class="fi-numeros fi-numeros--' + lista.join('-') + '">' +
      lista.map(k => peca[k] || '').join('') + '</div>';
  }

  // ── FONTES DE DEFESA (30/09/2026) ────────────────────────────────
  //  Uma linha por fonte de Defesa com nome — como a Redução de Dano.
  //  O valor entra na conta; o texto diz de onde veio (uma magia, um
  //  item, um poder). Fica colado no número da Defesa.
  // ── 🛡 A ARMADURA VESTIDA E O ESCUDO NA MÃO (03/11/2026) ─────────
  //  Duas peças, não três números. Cada uma tem nome (porque é "Gibão
  //  de peles", não "armadura"), bônus de Defesa, penalidade e um texto
  //  dobrável — que é onde moram as melhorias, os encantos e o material
  //  especial, exatamente como ele pediu.
  //  O interruptor é o que faz a peça valer: a armadura VESTIDA e o
  //  escudo EMPUNHADO (✋) somam na Defesa e cobram a penalidade; soltos,
  //  não fazem nem uma coisa nem a outra. É a regra da p. 152 — a
  //  penalidade vem de estar usando o equipamento — e resolve o caso de
  //  todo dia: largar o escudo para empunhar a arma de duas mãos.
  //  🧥 (10/12/2026) as OUTRAS armaduras (ou escudos) da mochila, a um
  //  clique: a que está aqui volta para a mochila com os números guardados
  function trocaDePeca(f, k) {
    const atual = itemDaPeca(f, k);
    const outras = (f.inventario || []).filter(x => x !== atual && pecaDoItem(f, x) === k);
    if (!outras.length) return '';
    const arm = k === 'armadura';
    return `<div class="fi-peca-trocar"><span>${arm ? '🧥 Vestir outra:' : '✋ Empunhar outro:'}</span>
      ${outras.map(x => `<button type="button" class="fi-peca-troca" data-acao="inv-vestir" data-item="${esc(x.id)}" data-peca="${k}"
          title="${esc((arm ? 'Vestir ' : 'Empunhar ') + (x.nome || '') + ': ' + (arm ? 'a armadura' : 'o escudo') + ' daqui volta para a mochila com os números guardados')}">${esc(x.nome)}</button>`).join('')}
    </div>`;
  }
  function blocoPecasDefesa(f) {
    const def = (k, rot, icone, verbo, dica) => {
      const p = pecaDefesa(f, k);
      const ehEscudo = k === 'escudo';
      return `
      <li class="fi-peca ${p.ativo ? 'fi-peca--on' : 'fi-peca--off'}">
        <button type="button" class="fi-peca-mao ${p.ativo ? 'fi-peca-mao--on' : ''}"
                data-acao="peca-ativa" data-peca="${k}" aria-pressed="${p.ativo}"
                title="${p.ativo
                  ? esc(rot + ' em uso: ' + (p.defesa ? 'soma ' + sinal(p.defesa) + ' na Defesa' : 'sem bônus') +
                        (p.penalidade ? ' e cobra −' + p.penalidade + ' em Acrobacia, Furtividade e Ladinagem' : '') +
                        '. Clique para ' + (ehEscudo ? 'largar' : 'tirar') + '.')
                  : esc(rot + ' fora de uso: não soma na Defesa nem cobra penalidade. Clique para ' + verbo + '.')}">
          ${icone}</button>
        <span class="fi-peca-rot">${esc(rot)}</span>
        <input class="fi-txt fi-peca-nome" type="text" value="${esc(p.nome)}"
               data-campo="equipDefesa.${k}.nome" autocomplete="off"
               placeholder="${ehEscudo ? 'escudo leve, escudo pesado…' : 'gibão de peles, brunea, armadura completa…'}">
        <label class="fi-peca-n"><span>Defesa</span>
          <input class="fi-num fi-num--mini" type="number" value="${p.defesa}"
                 data-campo="equipDefesa.${k}.defesa" title="${esc(dica)}"></label>
        <label class="fi-peca-n"><span>Penal.</span>
          <input class="fi-num fi-num--mini" type="number" min="0" value="${p.penalidade}"
                 data-campo="equipDefesa.${k}.penalidade"
                 title="A penalidade de armadura desta peça, sem sinal (o livro imprime −3; escreva 3). Cai em Acrobacia, Furtividade e Ladinagem — e só enquanto a peça estiver em uso."></label>
        ${ehEscudo ? '' : (() => {
          const pes = armaduraPesada(f), mao = p.pesada === true || p.pesada === false;
          return `<button type="button" class="fi-mini fi-peca-pesada${pes ? ' fi-mini--on' : ''}" data-acao="peca-pesada" aria-pressed="${pes}"
                title="${esc((pes ? 'Armadura PESADA' : 'Armadura leve (ou nenhuma)') + (mao ? ' — marcado à mão.' : ' — pelo nome, do catálogo do livro.') +
                  ' Pesada corta o que pede «sem armadura pesada» (Casca Grossa, Insolência…) nas Fontes de Defesa. Clique para trocar.')}">⚖ ${pes ? 'pesada' : 'leve'}</button>`;
        })()}
        <button type="button" class="fi-mini ${p.aberto ? 'fi-mini--on' : ''}${p.notas && !p.aberto ? ' fi-mini--tem' : ''}"
                data-acao="peca-texto" data-peca="${k}" aria-pressed="${!!p.aberto}"
                title="${p.aberto ? 'Dobrar a descrição desta peça' : 'Abrir a descrição — material especial, melhorias, encantos, o que ela faz'}">✎</button>
        ${chipObjeto(objetoDaPeca(f, k))}
        ${trocaDePeca(f, k)}
        ${p.aberto ? seletorItemLigado(f, 'equipDefesa.' + k + '.itemId', p.itemId || '', p.nome) : ''}
        ${p.aberto ? `
        <div class="ga-rich-wrap ga-rich-wrap--barra fi-peca-texto" data-jog-edita>
          ${window.GA_barraRica ? window.GA_barraRica() : ''}
          <div class="fi-texto ga-rich" contenteditable="true" spellcheck="true"
               data-campo="equipDefesa.${k}.notas"
               data-ph="${ehEscudo
                 ? 'Mitral, +1 de encanto, a melhoria Espinhos, o poder que ele concede…'
                 : 'Couro batido, −1 de penalidade por ser delicada, +1 de encanto, as melhorias…'}"
               >${rico(p.notas)}</div>
        </div>` : ''}
      </li>`;
    };
    const pen = penalidadeArmadura(f);
    return `
      <div class="fi-desl fi-pecas">
        <div class="fi-desl-topo">
          <span class="fi-desl-rot">🛡 Vestido e empunhado</span>
          <span class="fi-pecas-pen" data-der="penarm"${pen ? '' : ' hidden'}
                title="Soma das penalidades em uso. Cai em Acrobacia, Furtividade e Ladinagem (p. 152).">
            Penalidade de armadura <strong>−${pen}</strong></span>
        </div>
        <ul class="fi-pecas-lista">
          ${def('armadura', 'Armadura', '🧥', 'vestir',
                'Bônus de Defesa que esta armadura dá (p. 152). Só entra na conta enquanto ela estiver vestida.')}
          ${def('escudo', 'Escudo', '✋', 'empunhar',
                'Bônus de Defesa que este escudo dá (p. 152). Só entra na conta enquanto ele estiver NA MÃO — largue-o para usar a arma de duas mãos e o bônus sai sozinho.')}
        </ul>
        ${recadoMochila.id === f.id && recadoMochila.t && Date.now() - recadoMochila.quando < 30000
          ? '<p class="fi-inv-recado" role="status">' + esc(recadoMochila.t) + '</p>' : ''}
        <p class="fi-nota">A <strong>✋</strong> do escudo é o interruptor: na mão, ele soma a Defesa e cobra a
          penalidade; largado, não faz nenhuma das duas. Vale o mesmo para a armadura vestida. Quem tem mais de
          uma armadura (ou escudo) na 🎒 troca no <strong>🧥</strong> da linha dela, ou no «vestir outra» acima: a que sai
          guarda os números. O que não for peça — o +2 de uma magia, de um item ou de um poder — vai nas
          <em>Fontes de Defesa</em>, logo abaixo.</p>
      </div>`;
  }

  //  ── AS HABILIDADES QUE SOMAM UM ATRIBUTO NA DEFESA (08/12/2026) ──────
  //  Lidas do texto do livro (habilidades de classe, poderes, raça). `fixa`:
  //  [classe, nome] da habilidade de classe que a ficha já tem sozinha;
  //  `poder`: o nome na aba ✨ Poderes. Com uma delas na ficha, o bloco
  //  OFERECE a linha (nada entra sem o jogador clicar).
  const DEF_HABS = [
    { k: 'casca-grossa', nome: 'Casca Grossa', quem: 'Lutador · Atleta (p. 77)', atr: 'con', lim: 'nivel', arm: 'sem-pesada',
      escada: { classes: ['lutador', 'atleta'], ini: 7, cada: 4 }, fixa: [['lutador', 'Casca Grossa'], ['atleta', 'Casca Grossa']] },
    { k: 'insolencia', nome: 'Insolência', quem: 'Bucaneiro · Duelista (também não vale imóvel)', atr: 'car', lim: 'nivel', arm: 'sem-pesada',
      fixa: [['bucaneiro', 'Insolência'], ['duelista', 'Insolência']] },
    { k: 'tanga-de-peles', nome: 'Tanga de Peles', quem: 'Machado de Pedra (sem armadura)', atr: 'con', arm: 'sem-armadura',
      escada: { classes: ['machado-de-pedra'], ini: 3, cada: 4 }, fixa: [['machado-de-pedra', 'Tanga de Peles']] },
    { k: 'defesa-estrategica', nome: 'Defesa Estratégica', quem: 'Guerreiro, poder (Heróis p. 67)', atr: 'int', lim: 'nivel', poder: 'Defesa Estratégica' },
    { k: 'carapaca-kappa', nome: 'Carapaça Kappa', quem: 'Kappa, raça', atr: 'con', lim: 'nivel' },
    { k: 'duro-como-aco', nome: 'Duro como Aço', quem: 'Anão, poder — só com armadura pesada; a Des sai (atributo da Defesa: «— nenhum»)', atr: 'con', arm: 'so-pesada', poder: 'Duro como Aço' },
    { k: 'torre-inabalavel', nome: 'Torre Inabalável', quem: 'Cavaleiro, postura — nasce desligada', atr: 'con', poder: 'Postura de Combate: Torre Inabalável', desligada: true },
    { k: 'explorador', nome: 'Explorador', quem: 'Caçador, no terreno escolhido (mínimo +1) — nasce desligada', atr: 'sab', min: 1, fixa: [['cacador', 'Explorador']], desligada: true },
    { k: 'livre', nome: 'Outro atributo', quem: 'monte à mão: atributo, limite e armadura', atr: 'con' },
  ];
  //  A ficha tem esta habilidade? (a fixa alcançada e não removida, a extra, ou o poder)
  function temHabDefesa(f, h) {
    const fixa = (h.fixa || []).some(([cl, nome]) => {
      const d = fixaData(cl, nome);
      const auto = d && (f.classes || []).some(c => c.classe === cl && (c.nivel || 0) >= d.nivel) && !fixaRemovida(f, chaveFixa(cl, nome));
      return auto || (f.fixasExtras || []).some(x => x.classe === cl && x.nome === nome);
    });
    return fixa || (!!h.poder && (f.poderes || []).some(p => mesmoNome(p.nome, h.poder)));
  }
  function novaFonteDeHab(h) {
    return { id: novoId(), valor: 0, de: h.k === 'livre' ? '' : h.nome, ativo: !h.desligada,
      auto: { atr: h.atr, hab: h.k, lim: h.lim || '', temp: true, arm: h.arm || '', armTudo: false, min: h.min || 0,
        escada: h.escada ? { classes: h.escada.classes.slice(), ini: h.escada.ini, cada: h.escada.cada } : null } };
  }
  const ARM_ROT = { '': 'com qualquer armadura', 'sem-pesada': 'só sem armadura pesada', 'sem-armadura': 'só sem armadura', 'so-pesada': 'só com armadura pesada' };
  function blocoFontesDefesa(f) {
    const fontes = (f.defesa.fontes) || [];
    const liga = (x, i) => `<button type="button" class="fi-mini fi-dfonte-liga${x.ativo ? ' fi-mini--on' : ''}" data-acao="defesa-fonte-liga" data-i="${i}"
                aria-pressed="${x.ativo}" title="${x.ativo ? 'Ligada — entra na Defesa. Clique para desligar (fica guardada).' : 'Desligada — guardada, não soma. Clique para ligar.'}">◉</button>`;
    const linhas = fontes.map((x, i) => {
      const off = x.ativo ? '' : ' fi-dfonte--off';
      if (!x.auto) return `
      <li class="fi-desl-linha fi-dfonte${off}">
        ${liga(x, i)}
        <input class="fi-num fi-num--mini" type="number" step="1" value="${x.valor}"
               data-campo="defesa.fontes.${i}.valor" title="Quanto de Defesa esta fonte dá (ou tira, com o sinal −)">
        <input class="fi-txt" type="text" value="${esc(x.de)}" data-campo="defesa.fontes.${i}.de"
               placeholder="magia (Bênção), item, poder…" autocomplete="off">
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-defesa-fonte" data-i="${i}"
                title="Tirar esta fonte">✕</button>
      </li>`;
      const a = x.auto, r = valorFonteDefesa(f, x);
      const atrOps = D.ATRIBUTOS.map(t => `<option value="${t.chave}"${t.chave === a.atr ? ' selected' : ''}>${esc(atrCurto(t.chave))}</option>`).join('');
      const armOps = Object.keys(ARM_ROT).map(k => `<option value="${k}"${k === a.arm ? ' selected' : ''}>${esc(ARM_ROT[k])}</option>`).join('');
      return `
      <li class="fi-desl-linha fi-dfonte fi-dfonte--auto${off}${r.bloq ? ' fi-dfonte--bloq' : ''}">
        ${liga(x, i)}
        <strong class="fi-dfonte-val" data-der="dfonte:${i}" title="Conta da ficha — muda sozinha com o atributo, o nível e a armadura">${sinal(r.v)}</strong>
        <input class="fi-txt" type="text" value="${esc(x.de)}" data-campo="defesa.fontes.${i}.de"
               placeholder="nome da habilidade" autocomplete="off">
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-defesa-fonte" data-i="${i}"
                title="Tirar esta fonte">✕</button>
        <div class="fi-dfonte-ajustes">
          <select class="fi-sel fi-sel--mini" data-campo="defesa.fontes.${i}.auto.atr" title="O atributo que esta habilidade soma">${atrOps}</select>
          <button type="button" class="fi-mini${a.lim ? ' fi-mini--on' : ''}" data-acao="defesa-fonte-lim" data-i="${i}" aria-pressed="${!!a.lim}"
                  title="${a.lim ? 'Limitado pelo seu nível de personagem (' + nivel(f) + '). Clique para tirar o limite.' : 'Sem limite. Clique para limitar pelo nível de personagem.'}">≤ nível</button>
          <button type="button" class="fi-mini${a.temp ? ' fi-mini--on' : ''}" data-acao="defesa-fonte-temp" data-i="${i}" aria-pressed="${a.temp}"
                  title="${a.temp ? 'Soma COM o atributo temporário (o quadradinho dos Atributos). Clique para usar só o atributo base.' : 'Soma só o atributo BASE, sem o temporário. Clique para somar com ele.'}">⏱ temporário</button>
          <select class="fi-sel fi-sel--mini" data-campo="defesa.fontes.${i}.auto.arm" title="Quando a armadura corta esta habilidade">${armOps}</select>
          ${a.escada && a.arm ? `<button type="button" class="fi-mini${a.armTudo ? ' fi-mini--on' : ''}" data-acao="defesa-fonte-armtudo" data-i="${i}" aria-pressed="${a.armTudo}"
                  title="${a.armTudo ? 'A armadura corta TUDO, inclusive o +1 da escada. Clique para cortar só o atributo.' : 'A armadura corta só o atributo; o +1 da escada continua (o livro diz «Além disso»). Clique se a sua mesa lê que corta tudo.'}">corta o +1 também</button>` : ''}
        </div>
        <small class="fi-dfonte-conta" data-der="dfconta:${i}">${esc(contaFonteDefesa(f, x))}</small>
      </li>`;
    }).join('');
    const ja = new Set(fontes.map(x => x.auto && x.auto.hab).filter(Boolean));
    const ofertas = DEF_HABS.filter(h => h.k !== 'livre' && !ja.has(h.k) && temHabDefesa(f, h));
    return `
      <div class="fi-desl fi-defesa-fontes">
        <div class="fi-desl-topo">
          <span class="fi-desl-rot">Fontes de Defesa</span>
          <details class="fi-dfonte-menu">
            <summary class="fi-add fi-add--menor" title="Uma habilidade que soma um atributo na Defesa — a conta fica com a ficha">＋ Habilidade</summary>
            <div class="fi-dfonte-menu-lista">${DEF_HABS.map(h => `<button type="button" class="fi-dfonte-op" data-acao="add-defesa-hab" data-k="${h.k}">
              <b>${esc(h.nome)}</b> <small>${esc(atrCurto(h.atr))}${h.lim ? ' ≤ nível' : ''}${h.escada ? ' · +1 a cada ' + h.escada.cada + ' níveis' : ''} — ${esc(h.quem)}</small></button>`).join('')}</div>
          </details>
          <button type="button" class="fi-add fi-add--menor" data-acao="add-defesa-fonte"
                  title="Uma fonte de Defesa com nome — em vez de somar tudo em «Outros», diz de onde vem cada ponto">＋ Acrescentar</button>
        </div>
        ${ofertas.map(h => `<p class="fi-dfonte-oferta">✨ Você tem <b>${esc(h.nome)}</b> — ${esc(atrCurto(h.atr))} na Defesa${h.lim ? ', limitado pelo nível' : ''}.
          <button type="button" class="fi-mini" data-acao="add-defesa-hab" data-k="${h.k}">＋ pôr na Defesa</button></p>`).join('')}
        ${linhas ? `<ul class="fi-desl-lista">${linhas}</ul>`
          : '<p class="fi-desl-vazio">Nenhuma fonte com nome. Use para o +2 de uma magia, de um item ou de um poder — sem misturar em «Outros». O ◉ de cada linha liga e desliga sem apagar.</p>'}
      </div>`;
  }

  // ── O QUE MEXE NO DESLOCAMENTO ───────────────────────────────────
  //  Uma linha por coisa que soma ou tira metros: a armadura pesada que
  //  tira 3, o Ímpeto que dá 6, a carga que passou do limite. Fica
  //  colado no número, que é onde se lê o resultado.
  function blocoDesloc(f) {
    const mods = deslocMods(f);
    const linhas = mods.map((x, i) => `
      <li class="fi-desl-linha">
        <input class="fi-num fi-num--mini" type="number" step="1.5" value="${x.valor}"
               data-campo="deslocMods.${i}.valor" title="Metros que esta linha soma (ou tira, com o sinal −)">
        <span class="fi-desl-m" aria-hidden="true">m</span>
        <input class="fi-txt" type="text" value="${esc(x.de)}" data-campo="deslocMods.${i}.de"
               placeholder="armadura pesada, Ímpeto, carga…" autocomplete="off">
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-desloc" data-i="${i}"
                title="Tirar esta linha">✕</button>
      </li>`).join('');
    return `
      <div class="fi-desl">
        <div class="fi-desl-topo">
          <span class="fi-desl-rot">O que mexe no deslocamento</span>
          <button type="button" class="fi-add fi-add--menor" data-acao="add-desloc"
                  title="Uma linha que soma ou tira metros — a base fica lá em cima, ao lado do Tamanho">＋ Acrescentar</button>
        </div>
        ${linhas ? `<ul class="fi-desl-lista">${linhas}</ul>` : autoDe(f, 'desloc').length ? ''
          : '<p class="fi-desl-vazio">Nada mexe nele: valem os <strong data-der="desloc2">' +
            f.deslocamento + '</strong> m da base, lá em cima.</p>'}
        <p class="fi-conta fi-desl-conta" data-der="desloconta" ${contaDesloc(f) ? '' : 'hidden'}>${contaDesloc(f)}</p>
      </div>`;
  }

  // ── O MEDIDOR DE PV / PM ─────────────────────────────────────────
  //  Os dois são iguais, fora a cor e o rótulo — e os dois precisam
  //  mostrar o temporário. A barra tem DOIS pedaços: o atual (ferrugem
  //  no PV, azul no PM) e o temporário logo depois, em ouro. É a
  //  "marca" pedida: dá para ver de longe que há escudo em cima da
  //  vida, e a etiqueta ao lado diz quantos são, por escrito.
  //  E, desde 22/09/2026, a MANCHA: o pedaço do fim da barra que a cura
  //  não alcança. Fica encostado no máximo (é de lá que ele some), com
  //  hachura cinza — de longe se vê que o teto daquela ficha desceu.
  function medidor(f, qual) {
    const ehPv  = qual === 'pv';
    const atual = ehPv ? pvAtual(f) : pmAtual(f);
    const max   = ehPv ? pvMax(f)   : pmMax(f);
    const temp  = f[qual].temp || 0;
    const rot   = ehPv ? 'PV' : 'PM';
    const preso = ehPv ? manchado(f) : 0;
    return `
      <div class="fi-medidor">
        <span class="fi-medidor-rot">${rot}</span>
        <button type="button" class="fi-passo" data-acao="${qual}-menos" title="−1 ${rot}">−</button>
        <input class="fi-medidor-val" type="number" value="${atual}" data-campo="${qual}.atual" title="${rot} atual">
        <span class="fi-medidor-max">/ <strong data-der="${qual}max">${max}</strong></span>
        ${botaoBd(qual, 'o ' + rot + ' máximo')}
        <button type="button" class="fi-passo" data-acao="${qual}-mais" title="+1 ${rot}">+</button>
        <span class="fi-temp-selo fi-temp-selo--${qual}" data-der="${qual}selo" ${temp ? '' : 'hidden'}
              title="${rot} temporários — gastos antes do seu ${rot} de verdade">
          ${ehPv ? '⛨' : '✦'} <strong>${temp}</strong> temp
        </span>
        ${ehPv ? `<span class="fi-temp-selo fi-temp-selo--mancha" data-der="pvmanchaselo" ${preso ? '' : 'hidden'}
              title="PV manchados: a cura para no ${tetoPv(f)}, e esses pontos só voltam quando a condição de cada mancha for cumprida">
          🩶 <strong>${preso}</strong> manchados
        </span>` : ''}
      </div>
      <div class="fi-barra-pv fi-barra-pv--${qual}">
        <span class="fi-barra-parte" data-der="${qual}barra" style="width:${fatia(atual, max, temp)}%"></span>
        <span class="fi-barra-temp" data-der="${qual}barratemp" style="width:${fatia(temp, max, temp)}%"></span>
        ${ehPv ? `<span class="fi-barra-mancha" data-der="pvbarramancha"
              style="width:${fatia(preso, max, temp)}%"></span>` : ''}
      </div>${ehPv ? `<p class="fi-limite-morte" title="Tormenta20, p. 236: morre com −10 PV ou com PV negativos iguais à metade do PV máximo — o que for mais baixo">💀 Se chegar a <strong data-der="pvmorte">${limiteMorte(max)}</strong> PV, morre.</p>` : ''}`;
  }
  // ── 🩶 OS PV MANCHADOS, NA TELA ──────────────────────────────────
  //  Uma linha por mancha: quantos pontos, e o que os solta. O ✓ é o
  //  cumprimento da condição (dormiu a noite, achou a magia): tira a
  //  mancha E devolve os pontos, que é o que se quer com um clique só.
  //  O ✕ é para a linha digitada errado — sai sem devolver nada.
  function blocoManchas(f) {
    const lista = manchas(f);
    const linhas = lista.map((m, i) => `
      <li class="fi-mancha-linha">
        <input class="fi-num fi-num--mini" type="number" min="0" value="${m.pontos}"
               data-campo="pv.manchas.${i}.pontos" title="Quantos PV estão presos nesta mancha">
        <span class="fi-mancha-rot" aria-hidden="true">PV</span>
        <input class="fi-txt" type="text" value="${esc(m.motivo)}" data-campo="pv.manchas.${i}.motivo"
               aria-label="O que solta estes PV" title="O que devolve estes PV: descanso, uma magia, um ritual…"
               placeholder="só com descanso, só com magia de restauração…" autocomplete="off">
        <button type="button" class="fi-mini fi-mancha-ok" data-acao="cura-mancha" data-i="${i}"
                title="Cumpriu a condição: tira a mancha e devolve ${m.pontos} PV">✓</button>
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-mancha" data-i="${i}"
                title="Tirar esta linha — sem devolver PV nenhum">✕</button>
      </li>`).join('');
    return `
      <div class="fi-mancha">
        <div class="fi-desl-topo">
          <span class="fi-desl-rot">🩶 PV manchados — o que a cura não alcança</span>
          <button type="button" class="fi-add fi-add--menor" data-acao="add-mancha"
                  title="Marcar PV que só voltam cumprindo uma condição — o 1d6 da Gota, por exemplo (Heróis de Arton, p. 290)"
            >＋ Manchar</button>
        </div>
        ${linhas ? `<ul class="fi-desl-lista">${linhas}</ul>`
          : '<p class="fi-desl-vazio">Nada manchado: a cura vai até o máximo.</p>'}
        <p class="fi-conta fi-mancha-conta" data-der="manchaconta"
           ${manchado(f) ? '' : 'hidden'}>${contaManchas(f)}</p>
      </div>`;
  }
  //  A conta por extenso, do jeito que se explica na mesa: "36 − 4
  //  manchados = a cura para em 32". E o aviso de quem marcou a mancha
  //  sem ter tirado o dano ainda, com o botão que tira.
  function contaManchas(f) {
    const preso = manchado(f);
    if (!preso) return '';
    const porQue = manchas(f).filter(m => m.pontos > 0)
      .map(m => m.pontos + ' ' + (m.motivo ? esc(m.motivo) : '<em>sem condição escrita</em>')).join(' · ');
    const sobra = pvAtual(f) - tetoPv(f);
    return 'PV máximo <strong>' + pvMax(f) + '</strong> − <strong>' + preso + '</strong> manchado' +
      (preso > 1 ? 's' : '') + ' = a cura para em <strong>' + tetoPv(f) + '</strong>' +
      (porQue ? ' <em>(' + porQue + ')</em>' : '') +
      (sobra > 0
        ? ' · <span class="fi-mancha-aviso">⚠ o seu PV está ' + sobra + ' acima desse teto: o dano da mancha ' +
          'ainda não foi tirado <button type="button" class="fi-mini" data-acao="mancha-dano" ' +
          'title="Tirar agora os ' + sobra + ' PV que esta mancha custou">🩸 tirar ' + sobra + '</button></span>'
        : '');
  }

  // A barra precisa caber atual + temporário, e o temporário pode passar
  // do máximo (é o que a regra manda). Então a régua é o maior dos dois.
  function fatia(parte, max, temp) {
    const base = Math.max(1, max, (max || 0) + (temp || 0), parte + (temp || 0));
    return Math.max(0, Math.min(100, Math.round(Math.max(0, parte) / base * 100)));
  }

  // O mapa é em quadrados de 1,5 m; os METROS é que mandam, e o quadrado
  // é conta — a mesma política do resto do site.
  function quadrados(m) { return Math.round(((m || 0) / 1.5) * 10) / 10; }

  // ── DESLOCAMENTO ─────────────────────────────────────────────────
  //  O que vale é a base MAIS tudo que a ficha listar — e o total não
  //  desce de 0 (imóvel é 0m, p. 394; abaixo disso não existe).
  function deslocMods(f) { return f.deslocMods || []; }
  //  as linhas à mão e o que os poderes ⚡ somam (Soldado de Infantaria…)
  function somaDesloc(f) { return deslocMods(f).reduce((s, x) => s + (x.valor || 0), 0) + somaAuto(autoDe(f, 'desloc')); }
  function deslocamento(f) { return Math.max(0, (f.deslocamento || 0) + somaDesloc(f)); }
  //  🦶 O DESLOCAMENTO DE AGORA (02/12/2026, pedido dele). O da ficha MAIS os ⚡
  //  efeitos em jogo de deslocamento (ligados e somando), e o que as condições
  //  fazem com ele pelo texto do livro (Tormenta20, pp. 394–395): imóvel,
  //  agarrado e paralisado = 0 m; atordoado, pasmo e inconsciente não agem;
  //  lento (e cego, enredado, exausto, que deixam lento) = metade, arredondada
  //  para baixo ao 1,5 m; caído = 1,5 m; sobrecarregado = −3 m; enjoado só tem
  //  UMA ação (não anda duas vezes). É MOSTRA: a base da ficha não muda — o
  //  🦉 Owlbear desenha o alcance com este número e a ficha diz o porquê.
  const DESLOC_ZERA = ['imovel', 'agarrado', 'paralisado', 'atordoado', 'pasmo', 'inconsciente'];
  const DESLOC_METADE = ['lento', 'cego', 'enredado', 'exausto'];
  function deslocComCondicoes(m, chaves) {
    const ks = new Set(chaves || []), notas = [];
    const nome = k => { const c = acharCond(k); return c ? c.nome : k; };
    let v = Number(m) || 0;
    if (ks.has('sobrecarregado')) { v -= 3; notas.push('Sobrecarregado −3 m'); }
    v = Math.max(0, v);
    const metade = DESLOC_METADE.filter(k => ks.has(k));
    if (metade.length) { v = Math.floor(v / 2 / 1.5) * 1.5; notas.push(metade.map(nome).join(', ') + ': metade'); }
    if (ks.has('caido') && v > 1.5) { v = 1.5; notas.push('Caído: 1,5 m'); }
    const zera = DESLOC_ZERA.filter(k => ks.has(k));
    if (zera.length) { v = 0; notas.push(zera.map(nome).join(', ') + ': não se move'); }
    return { m: Math.round(v * 10) / 10, notas: notas, duasAcoes: v > 0 && !ks.has('enjoado') };
  }
  function deslocamentoAgora(f) {
    const efs = efeitosDoAlvo(f, 'desloc').filter(ef => ef.somar && ef.valor);
    const base = deslocamento(f) + efs.reduce((s, ef) => s + ef.valor, 0);
    const r = deslocComCondicoes(base, f.condicoes);
    r.notas = efs.map(ef => (ef.valor > 0 ? '+' : '−') + Math.abs(ef.valor) + ' m ' + (ef.fonte || 'efeito')).concat(r.notas);
    return r;
  }
  function linhaDeslocAgora(f) {
    const a = deslocamentoAgora(f);
    if (a.m === deslocamento(f) && !a.notas.length) return '';
    return 'agora <strong>' + String(a.m).replace('.', ',') + ' m</strong>' + (a.notas.length ? ' (' + esc(a.notas.join(' · ')) + ')' : '') + (a.duasAcoes ? '' : ' — sem andar duas vezes');
  }
  //  A conta por extenso, do jeito que se explica na mesa: "12 m − 3 m
  //  (armadura pesada) = 9 m". Sem linha nenhuma, não há o que explicar.
  function contaDesloc(f) {
    const mods = deslocMods(f).filter(x => x.valor || x.de), au = autoDe(f, 'desloc');
    if (!mods.length && !au.length) return '';
    const p = [(f.deslocamento || 0) + ' m'];
    mods.forEach(x => {
      const v = x.valor || 0;
      p.push((v < 0 ? '− ' : '+ ') + Math.abs(v) + ' m' + (x.de ? ' (' + esc(x.de) + ')' : ''));
    });
    au.forEach(x => p.push((x.v < 0 ? '− ' : '+ ') + Math.abs(x.v) + ' m (⚡ ' + esc(x.nome) + ')'));
    const bateu = (f.deslocamento || 0) + somaDesloc(f) < 0;
    return p.join(' ') + ' = <strong>' + deslocamento(f) + ' m</strong>' +
      (bateu ? ' <em>(a conta deu menos que zero; 0 m é o piso)</em>' : '');
  }
  function porcento(a, b) { return b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0; }

  function contaPv(f) {
    const c = f.classes.filter(x => D.classe(x.classe) && x.nivel > 0);
    if (!c.length) return 'Escolha a classe e o nível para o PV e o PM aparecerem.';
    const con = conPv(f);   // a conta do PV usa o CRU do atributo escolhido, como o próprio PV
    const partes = c.map((x, i) => {
      const C = D.classe(x.classe);
      return i === 0
        ? `${esc(C.nome)}: ${C.pvBase}${sinalCon(con)} + ${x.nivel - 1}×${pvDoNivelTxt(C, con)}`
        : `${esc(C.nome)}: ${x.nivel}×${pvDoNivelTxt(C, con)}`;
    });
    const pm = c.map(x => `${D.classe(x.classe).pmNivel}×${x.nivel}`).join(' + ') +
      atributosDoPm(f).map(x => {
        const v = atrBase(f, x.atr);
        //  Quando o atributo foi trocado à mão (eiradaan, Tradição
        //  Perdida), a conta diz no lugar de quê — e a fonte, se nomeada.
        const troca = x.trocado
          ? ` no lugar de ${atrCurto(x.auto)}${x.de ? ', ' + esc(x.de) : ''}`
          : '';
        return ` + ${atrCurto(x.atr)} ${v < 0 ? '−' + Math.abs(v) : v} <em>(${esc(x.classe.nome.toLowerCase())}${troca})</em>`;
      }).join('');
    const notaPvAtr = atrDoPv(f) !== 'con'
      ? ` <em>(${esc(nomeAtr(atrDoPv(f)))} no lugar de Constituição)</em>` : '';
    const doPoder = k => autoDe(f, k).map(x => ' ' + sinal(x.v) + ' <em>(⚡ ' + esc(x.nome) + ')</em>').join('');
    return `PV = ${partes.join(' + ')}${f.pv.outros ? ' ' + sinal(f.pv.outros) : ''}${doPoder('pv')}${notaPvAtr} · PM = ${pm}${f.pm.outros ? ' ' + sinal(f.pm.outros) : ''}${doPoder('pm')}`;
  }
  function sinalCon(con) { return con === 0 ? '' : (con > 0 ? ' + ' + con : ' − ' + Math.abs(con)); }
  // ── A NOTA DO PM DE DUAS CLASSES CONJURADORAS ───────────────────
  //  Pergunta dele em 01/11/2026: "sou frade e arcanista está somando os
  //  atributos de PM total… pode fazer isso? acho que não". Pode — e a
  //  ficha passa a DIZER por que, porque um total de PM que ninguém
  //  consegue explicar é pior do que um total errado.
  //  Só aparece quando há dois atributos na conta: é a única vez em que a
  //  pergunta nasce. Sem números, de propósito: a conta por extenso
  //  logo acima já os tem, e esta linha não é redesenhada a cada tecla.
  function notaDoPm(f) {
    const a = atributosDoPm(f);
    if (a.length < 2) return '';
    const quais = a.map(x => nomeAtr(x.atr) + ' pelo ' + x.classe.nome.toLowerCase() +
      (x.caminho ? ' ' + x.caminho.nome.toLowerCase() : ''));
    return `
      <p class="fi-nota fi-nota--pm">✦ <strong>Duas classes suas lançam magia</strong>, e cada uma soma o
        <em>seu</em> atributo-chave no total de PM: ${esc(quais.join(' e '))}. O <strong>mesmo</strong> atributo
        não entraria duas vezes — <em>"um clérigo/druida não soma duas vezes sua Sabedoria nos pontos de
        mana"</em> (p. 226) —, mas atributos <strong>diferentes</strong> somam os dois: a regra da p. 226 é sobre
        o atributo, não sobre a habilidade, e na mesma página o quadro <em>Acumulando Efeitos</em> deixa
        habilidades de classes diferentes acumularem. Se a sua mesa ler ao contrário, desconta em
        <strong>＋ PM máximo</strong>, que aceita número negativo.</p>`;
  }

  // ══ 🔑 O ATRIBUTO-CHAVE DO PM, TROCADO À MÃO (11/11/2026) ════════
  //  Pedido dele: o eiradaan (raça de Heróis de Arton, p. 12) tem a
  //  habilidade Magia Instintiva — "você pode usar Sabedoria no lugar de
  //  seu atributo-chave de magias arcanas e Misticismo". Um feiticeiro
  //  (Caminho do Arcanista, que lança com Carisma) eiradaan passa, então,
  //  a lançar magia arcana com Sabedoria — e, pela mesma leitura, é a
  //  Sabedoria que soma no PM, no lugar do Carisma. A Tradição Perdida
  //  (Heróis, p. 91) faz a mesma coisa de forma geral.
  //  Isto troca SÓ o atributo SOMADO no PM; a base (nível × PM por nível)
  //  é fixa e não muda — o jogador foi claro nisso. É opt-in porque a
  //  troca é uma leitura de regra que nem toda mesa faz igual (tal como o
  //  Caminho OFERECE em vez de corrigir sozinho — ver o painelCaminho).
  //
  //  As classes desta ficha que já SOMAM um atributo no PM (com nível),
  //  cada uma com o seu índice e o atributo automático (sem a troca).
  function classesComPm(f) {
    return (f.classes || []).map((c, i) => ({ c, i }))
      .filter(x => x.c.nivel > 0 && (() => {
        const C = D.classe(x.c.classe);
        return C && C.pmAtr;
      })())
      .map(x => ({ c: x.c, i: x.i, C: D.classe(x.c.classe), auto: atrChaveAutoDaClasse(f, x.c) }));
  }
  //  A CD SEGUE A TROCA (pedido dele, 11/11/2026): o atributo-chave rege o
  //  PM E a CD das magias. A ficha guarda UM atributo de CD só (campo
  //  "Atributo das duas CDs"), compartilhado por magias e habilidades —
  //  por isso só dá para movê-lo sozinho quando há UMA classe que conjura.
  //  Com duas, mover estragaria a CD da outra; aí o 🔑 oferece o botão e o
  //  jogador escolhe (mesma razão do painelCaminho). Roda nas duas direções:
  //  pôr e tirar a troca levam a CD junto, no caso de uma classe só.
  function sincronizarCdComPm(f) {
    const cl = classesComPm(f);
    if (cl.length !== 1) return;
    const k = atrChaveDaClasse(f, cl[0].c);
    if (k && f.cdAtributo !== k) { f.cdAtributo = k; sujar(f.id, 'cdAtributo'); }
  }
  //  O seletor da troca: «— o da classe (Car) —» (valor vazio) + os seis
  //  atributos. Acende como «trocado» quando não é o automático.
  function seletorTrocaPmAtr(f, c, i, auto) {
    const atual = (c.pmAtr && D.ATRIBUTOS.some(a => a.chave === c.pmAtr)) ? c.pmAtr : '';
    const ops = `<option value="" ${atual === '' ? 'selected' : ''}>— o da classe (${esc(atrCurto(auto))}) —</option>` +
      D.ATRIBUTOS.map(a =>
        `<option value="${a.chave}" ${a.chave === atual ? 'selected' : ''}>${esc(a.curto)}</option>`).join('');
    return `<select class="fi-sel fi-sel--atr${atual === '' ? '' : ' fi-sel--trocado'}"
              data-campo="classes.${i}.pmAtr"
              title="Qual atributo esta classe soma no seu total de PM. O padrão é o da classe/Caminho; troque aqui quando um poder ou raça mandar outro — o eiradaan soma Sabedoria no lugar de Carisma (Magia Instintiva, Heróis p. 12). Troca só o que é SOMADO, nunca a base do PM.">${ops}</select>`;
  }
  //  O painel: uma linha por classe conjuradora. Só aparece se há alguma —
  //  e fica fechado até o jogador abrir, ou aberto sozinho quando já há
  //  uma troca em jogo, para a troca nunca ficar escondida.
  function blocoAtrChavePm(f) {
    const linhas = classesComPm(f);
    if (!linhas.length) return '';
    const temTroca = linhas.some(x => x.c.pmAtr && x.c.pmAtr !== x.auto);
    const umaSo = linhas.length === 1;
    const corpo = linhas.map(x => {
      const k = atrChaveDaClasse(f, x.c);
      const trocado = x.c.pmAtr && x.c.pmAtr === k && x.c.pmAtr !== x.auto;
      //  A CD das magias desta classe: bate com o atributo-chave, ou não.
      //  Quando não bate, o botão move a CD para este atributo. Com uma
      //  classe só, a CD já segue sozinha (sincronizarCdComPm), então o
      //  botão quase nunca aparece ali; com duas, é como a ficha pergunta
      //  qual das duas rege a CD, que é uma só.
      const cdBate = f.cdAtributo === k;
      const cdLinha = cdBate
        ? `<span class="fi-trpm-cd fi-trpm-cd--ok" title="A CD das suas magias já usa ${esc(nomeAtr(k))}">✓ e na CD das magias (${esc(atrCurto(k))})</span>`
        : `<span class="fi-trpm-cd fi-trpm-cd--aviso">a CD das magias está em <strong>${esc(atrCurto(f.cdAtributo))}</strong>
             <button type="button" class="fi-mini fi-mini--ok" data-acao="cd-do-pmatr" data-i="${x.i}"
                     title="Pôr ${esc(nomeAtr(k))} no campo «Atributo das duas CDs» — a CD das magias e das habilidades passa a usar ${esc(nomeAtr(k))}">usar ${esc(atrCurto(k))} na CD</button></span>`;
      return `
        <li class="fi-trpm-linha">
          <span class="fi-trpm-classe">${esc(x.C.nome)}</span>
          <span class="fi-trpm-soma">soma</span>
          ${seletorTrocaPmAtr(f, x.c, x.i, x.auto)}
          <span class="fi-trpm-fim">no PM</span>
          <input class="fi-txt fi-txt--mini fi-trpm-de" type="text" value="${esc(x.c.pmAtrDe || '')}"
                 data-campo="classes.${x.i}.pmAtrDe" autocomplete="off"
                 placeholder="de onde vem (Magia Instintiva, Tradição Perdida…)"
                 ${trocado ? '' : 'hidden'}
                 title="O nome da fonte da troca, só para o log dizer de onde veio">
          ${cdLinha}
        </li>`;
    }).join('');
    return `
      <details class="fi-trpm"${(trocaPmAberto || temTroca) ? ' open' : ''}>
        <summary data-acao="troca-pm">🔑 Atributo-chave do PM
          ${temTroca ? '<em>trocado à mão</em>' : '<em>no automático</em>'}</summary>
        <ul class="fi-trpm-lista">${corpo}</ul>
        <p class="fi-nota">Toda classe que lança magia soma o <strong>atributo-chave dela</strong> no total de PM
          (p. 226). O padrão é o da classe (ou do Caminho, no arcanista); troque aqui quando um poder ou raça
          mandar outro — o <strong>eiradaan</strong> usa <strong>Sabedoria no lugar de Carisma</strong> pela
          <em>Magia Instintiva</em> (Heróis de Arton, p. 12), e a <em>Tradição Perdida</em> (Heróis, p. 91) faz
          isso de forma geral. A troca muda só o atributo <strong>somado</strong>; a <strong>base do PM</strong>
          (nível × PM por nível) é fixa e não se mexe. O mesmo atributo nunca entra duas vezes.
          ${umaSo
            ? 'E a <strong>CD das suas magias segue a troca sozinha</strong>: como você só tem uma classe que lança magia, o atributo-chave rege o PM e a CD juntos.'
            : 'A <strong>CD é uma só</strong> para as duas classes (campo «Atributo das duas CDs»), então, com dois conjuradores, a ficha <strong>pergunta</strong> qual atributo rege a CD em vez de mexer sozinha — pelo botão ao lado da classe.'}</p>
      </details>`;
  }

  // O aviso da p. 141, com o preço já escrito: quem passa do limite
  // sofre −5 de armadura e −3m de deslocamento; acima do dobro, não
  // carrega. A ficha avisa e não impede — como o resto dela.
  function rotuloCarga(f) {
    const e = estadoCarga(f);
    if (e === 'demais') return '⚠ acima do dobro do limite — o livro diz que não dá para carregar';
    if (e === 'sobrecarregado') return '⚠ sobrecarregado: −5 de armadura e −3m de deslocamento';
    return '';
  }

  function contaDefesa(f) {
    const k = atrDefesa(f);
    const p = ['10'];
    if (k !== 'nenhum') p.push(atrCurto(k) + ' ' + sinal(atr(f, k)));
    //  As duas peças entram pelo NOME quando ele existe — "Gibão de
    //  peles +4" diz mais que "armadura +4" —, e só quando estão em uso.
    const pa = pecaDefesa(f, 'armadura'), pe = pecaDefesa(f, 'escudo');
    //  🛡 a peça destruída aparece sem somar; a avariada traz o −5 junto
    [['armadura', pa], ['escudo', pe]].forEach(([k, pc]) => {
      if (!pc.ativo) return;
      const x = objetoDaPeca(f, k), nome = pc.nome ? esc(pc.nome) : k;
      if (x && x.o.estado === 'destruido') { if (pc.defesa) p.push(nome + ' +0 (destruído)'); return; }
      if (pc.defesa) p.push(nome + ' ' + sinal(pc.defesa));
      if (x && x.o.estado === 'avariado') p.push(nome + ' avaria −5');
    });
    if (f.defesa.armadura) p.push('armadura ' + sinal(f.defesa.armadura));
    if (f.defesa.escudo)   p.push('escudo ' + sinal(f.defesa.escudo));
    if (f.defesa.outros)   p.push('outros ' + sinal(f.defesa.outros));
    if (defesaEpica(f))    p.push('Defesa Épica ' + sinal(defesaEpica(f)));
    if (condPen(f).defesa) p.push(esc(nomeCondK(condPen(f).defesa.de)) + ' −' + condPen(f).defesa.v);
    ((f.defesa.fontes) || []).forEach(x => {
      const v = x.ativo === false ? 0 : valorFonteDefesa(f, x).v;
      if (v) p.push((x.de ? esc(x.de) : 'fonte') + ' ' + sinal(v));
    });
    //  Os efeitos em jogo com ∑ ligado que miram a Defesa — a conta diz a
    //  fonte ("Oração +2"), senão o número subia sem explicação.
    efeitosDoAlvo(f, 'defesa').filter(ef => ef.somar && ef.valor).forEach(ef => {
      p.push((ef.fonte ? esc(ef.fonte) : 'efeito') + ' ' + sinal(ef.valor));
    });
    autoDe(f, 'defesa').forEach(x => p.push('⚡ ' + esc(x.nome) + ' ' + sinal(x.v)));
    // quando o atributo não é o da p. 106, a conta diz o que está
    // fazendo — senão o número parece errado para quem olha de fora
    const nota = k === 'des' ? ''
      : k === 'nenhum' ? ' <em>(nenhum atributo na Defesa — como com armadura pesada, p. 152)</em>'
      : ' <em>(' + esc(nomeAtr(k)) + ' no lugar da Destreza)</em>';
    return p.join(' + ').replace(/\+ -/g, '− ') + nota;
  }

  // ═══ 🔎 BREAKDOWN UNIVERSAL — «por que esse número?» (07/11/2026) ═══
  //  Um ⓘ ao lado de cada total (Defesa, PV, PM, cada perícia, cada
  //  ataque) abre um popover com a conta ABERTA: base + cada fonte =
  //  total. Decisão dele (07/11): ⓘ em TUDO, uniforme. As fontes «em
  //  jogo» (o painel ⚡) entram marcadas, para o número nunca subir sem
  //  dizer de onde veio. Reaproveita as MESMAS funções que fazem os
  //  totais (defesa, pvMax, pmMax, valorPericia, valorAtaque): a conta é
  //  só a soma aberta do que elas já somam fechado.
  function partesBreakdown(f, tipo, chave) {
    const L = [];
    const efj = (alvo, ch, soAtaqueDano) => {
      efeitosDoAlvo(f, alvo, ch).forEach(e => {
        if (!e.somar || !e.valor) return;
        if (soAtaqueDano && e.alcance !== 'ataquedano') return;  // o 'tudo' já entrou pela perícia
        L.push({ rot: e.fonte || 'efeito', val: e.valor, efjMarca: true });
      });
    };
    if (tipo === 'defesa') {
      L.push({ rot: 'base', val: 10 });
      const k = atrDefesa(f);
      if (k !== 'nenhum') L.push({ rot: atrCurto(k), val: atr(f, k) });
      ['armadura', 'escudo'].forEach(k => {
        const pc = pecaDefesa(f, k);
        if (!pc.ativo) return;
        const x = objetoDaPeca(f, k), nome = pc.nome || k;
        if (x && x.o.estado === 'destruido') { if (pc.defesa) L.push({ rot: nome + ' (destruído: não soma)', val: 0 }); return; }
        if (pc.defesa) L.push({ rot: nome, val: pc.defesa });
        if (x && x.o.estado === 'avariado') L.push({ rot: 'avaria: ' + nome + ' (Ameaças p. 375)', val: -5 });
      });
      if (f.defesa.armadura) L.push({ rot: 'armadura (à mão)', val: f.defesa.armadura });
      if (f.defesa.escudo)   L.push({ rot: 'escudo (à mão)', val: f.defesa.escudo });
      if (f.defesa.outros)   L.push({ rot: 'outros', val: f.defesa.outros });
      if (defesaEpica(f))    L.push({ rot: 'Defesa Épica', val: defesaEpica(f) });
      if (condPen(f).defesa) L.push({ rot: nomeCondK(condPen(f).defesa.de) + ' (⚙ condição)', val: -condPen(f).defesa.v });
      ((f.defesa.fontes) || []).forEach(x => {
        if (x.ativo === false) return;
        const r = valorFonteDefesa(f, x);
        if (r.v || r.bloq) L.push({ rot: (x.de || 'fonte') + (x.auto ? ' (' + contaFonteDefesa(f, x) + ')' : ''), val: r.v });
      });
      efj('defesa');
      autoDe(f, 'defesa').forEach(x => L.push({ rot: '⚡ ' + x.nome, val: x.v }));
      return { rot: 'Defesa', total: defesa(f), linhas: L, sinalTotal: false };
    }
    if (tipo === 'pv' || tipo === 'pm') {
      const ehPv = tipo === 'pv';
      const c = f.classes.filter(x => D.classe(x.classe) && x.nivel > 0);
      if (!c.length) return { rot: ehPv ? 'PV máximo' : 'PM máximo', total: ehPv ? pvMax(f) : pmMax(f),
        linhas: [{ rot: 'escolha a classe e o nível', val: 0, nota: true }], sinalTotal: false };
      const con = conPv(f);
      c.forEach((x, i) => {
        const C = D.classe(x.classe);
        if (ehPv) {
          const val = (i === 0) ? C.pvBase + con + (x.nivel - 1) * pvDoNivel(C, con)
                                : x.nivel * pvDoNivel(C, con);
          const detalhe = (i === 0)
            ? C.pvBase + sinalCon(con) + ' + ' + (x.nivel - 1) + '×' + pvDoNivelTxt(C, con)
            : x.nivel + '×' + pvDoNivelTxt(C, con);
          L.push({ rot: C.nome + ' — ' + detalhe, val });
        } else {
          L.push({ rot: C.nome + ' — ' + x.nivel + '×' + C.pmNivel, val: x.nivel * C.pmNivel });
        }
      });
      if (!ehPv) atributosDoPm(f).forEach(x => {
        const troca = x.trocado
          ? ' no lugar de ' + atrCurto(x.auto) + (x.de ? ', ' + x.de : '')
          : '';
        L.push({ rot: atrCurto(x.atr) + ' (' + x.classe.nome.toLowerCase() + troca + ')', val: atrBase(f, x.atr) });
      });
      const outros = ehPv ? (f.pv.outros || 0) : (f.pm.outros || 0);
      if (outros) L.push({ rot: '＋ máximo (à mão)', val: outros });
      autoDe(f, tipo).forEach(x => L.push({ rot: '⚡ ' + x.nome, val: x.v }));
      const temp = f[tipo].temp || 0;
      if (temp) L.push({ rot: 'temporários (entram por cima)', val: temp, nota: true });
      return { rot: ehPv ? 'PV máximo' : 'PM máximo', total: ehPv ? pvMax(f) : pmMax(f), linhas: L, sinalTotal: false };
    }
    if (tipo === 'pericia') {
      const P = D.pericia(chave);
      if (!P) return null;
      const e = f.pericias[chave] || {};
      const n = nivel(f), k = atrPericia(P, e);
      L.push({ rot: 'nível ÷ 2', val: Math.floor(n / 2) });
      L.push({ rot: atrCurto(k), val: atr(f, k) });
      if (e.treinada) L.push({ rot: 'treino', val: treino(n, true) });
      if (e.outros)   L.push({ rot: 'outros', val: e.outros });
      if (P.chave === D.PERICIA_DO_TAMANHO && modFurtividade(f)) L.push({ rot: 'tamanho', val: modFurtividade(f) });
      if (P.armadura && penalidadeArmadura(f)) L.push({ rot: 'armadura' + (autoDe(f, 'penArm').length ? ' (com ⚡ ' + resumoAuto(autoDe(f, 'penArm')).replace(/\+/g, '−') + ')' : ''), val: -penalidadeArmadura(f) });
      if (lesoes(f)) L.push({ rot: 'Lesões', val: -2 * lesoes(f) });
      efj('pericia', chave);
      autoPericia(f, chave).forEach(x => L.push({ rot: '⚡ ' + x.nome, val: x.v }));
      return { rot: P.nome, total: valorPericia(f, chave), linhas: L, sinalTotal: true };
    }
    if (tipo === 'ataque') {
      const a = f.ataques[+chave];
      if (!a) return null;
      L.push({ rot: a.pericia === 'pontaria' ? 'Pontaria' : 'Luta', val: valorPericia(f, a.pericia) });
      if (a.extra) L.push({ rot: 'extra', val: a.extra });
      if (agilAtaque(f, a)) L.push({ rot: '🤸 Des no lugar de ' + atrCurto(atrDaLuta(f)), val: agilAtaque(f, a) });
      //  o −2/−5 das condições com o ⚙ ligado já saía do total, mas não
      //  tinha linha: a conta aberta não fechava (achado de 09/12/2026)
      if (penCondAtaque(f, a)) L.push({ rot: 'condições (⚙)', val: -penCondAtaque(f, a) });
      if (avariaNoAtaque(f, a)) L.push({ rot: 'avaria: ' + objetoDoAtaque(f, a).it.nome + ' (Ameaças p. 375)', val: -5 });
      efj('ataque', null, true);
      autoAtq(f, a, 'ataque').forEach(x => L.push({ rot: '⚡ ' + x.nome, val: x.v }));
      return { rot: a.nome || 'Ataque', total: valorAtaque(f, a), linhas: L, sinalTotal: true };
    }
    return null;
  }
  function htmlBreakdown(parts) {
    const linhas = parts.linhas.map(l => `
      <div class="fi-bd-linha${l.efjMarca ? ' fi-bd-linha--efj' : ''}${l.nota ? ' fi-bd-linha--nota' : ''}">
        <span class="fi-bd-rot">${esc(l.rot)}</span>
        <span class="fi-bd-val">${l.nota && !l.val ? '' : sinal(l.val)}</span>
      </div>`).join('');
    return `<div class="fi-bd-cab">${esc(parts.rot)}</div>
      <div class="fi-bd-corpo">${linhas}
        <div class="fi-bd-linha fi-bd-total"><span class="fi-bd-rot">= total</span>
          <strong class="fi-bd-val">${parts.sinalTotal ? sinal(parts.total) : parts.total}</strong></div>
      </div>`;
  }
  //  O ⓘ que abre o breakdown. `bd` é "tipo" (defesa, pv, pm) ou
  //  "tipo:chave" (pericia:luta, ataque:0).
  function botaoBd(bd, oQue) {
    return `<button type="button" class="fi-bd-btn" data-acao="breakdown" data-bd="${esc(bd)}"
            title="Por que esse número? — abre a conta" aria-label="Por que ${esc(oQue || 'esse número')}?">ⓘ</button>`;
  }
  //  O popover é UM só, filho do <body> (position:fixed), para não ser
  //  cortado pela coluna nem apagado pelo render do #ficha-content.
  let _bdPop = null;
  function bdPopover() {
    if (_bdPop && document.body.contains(_bdPop)) return _bdPop;
    _bdPop = document.createElement('div');
    _bdPop.className = 'fi-bd';
    _bdPop.setAttribute('role', 'dialog');
    _bdPop.hidden = true;
    document.body.appendChild(_bdPop);
    return _bdPop;
  }
  function fecharBreakdown() {
    if (_bdPop) { _bdPop.hidden = true; _bdPop._btn = null; }
  }
  function abrirBreakdown(btn) {
    const f = fichaAberta();
    if (!f) return;
    const pop = bdPopover();
    if (pop._btn === btn && !pop.hidden) { fecharBreakdown(); return; }   // o mesmo ⓘ fecha
    const campos = (btn.dataset.bd || '').split(':');
    const parts = partesBreakdown(f, campos[0], campos[1]);
    if (!parts) { fecharBreakdown(); return; }
    pop.innerHTML = htmlBreakdown(parts);
    pop._btn = btn;
    pop.hidden = false;
    posicionarBreakdown(pop, btn);
  }
  function posicionarBreakdown(pop, btn) {
    const r = btn.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight, marg = 8;
    let left = r.left;
    if (left + pw > window.innerWidth - marg) left = window.innerWidth - pw - marg;
    if (left < marg) left = marg;
    let top = r.bottom + 6;
    if (top + ph > window.innerHeight - marg) top = r.top - ph - 6;   // não cabe embaixo → vai pra cima
    if (top < marg) top = marg;
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  // ═══ 🌀 CONDIÇÕES (Tormenta 20, p. 394) ═══════════════════════════
  //  Pedido dele em 17/09/2026: "poder colocar condições (semelhante
  //  aos dos monstros)". A fileira de etiquetas é a mesma ideia — o
  //  nome, o tipo de efeito na cor dele e o texto INTEIRO do livro na
  //  nuvem de mouse —, mas o desenho é o da ficha (prefixo `fi-`) e o
  //  texto vem de window.GA_CONDICOES: a tabela de REGRA que a sub-aba
  //  🌀 Condições das Consultas já lê. Não é dado de criatura, é do
  //  livro, como as magias e os poderes que a ficha lê de lá.
  //
  //  A ficha MOSTRA e não aplica. Um −2 na Defesa que aparecesse
  //  sozinho na conta seria impossível de conferir na mesa, e a p. 394
  //  ainda manda não acumular condições de mesmo efeito ("um
  //  personagem desprevenido e vulnerável sofre –5 na Defesa, não –7").
  //  Quem decide isso é a mesa; a ficha põe o texto na mão dela.
  function baseCondicoes() {
    const G = window.GA_CONDICOES;
    return (G && Array.isArray(G.LISTA)) ? G.LISTA : [];
  }
  function chaveCond(nome) {
    return semAcento(nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function acharCond(chave) {
    return baseCondicoes().find(c => chaveCond(c.nome) === chave) || null;
  }
  function tipoCond(c) {
    const G = window.GA_CONDICOES;
    const t = (G && G.TIPOS || []).find(x => x.chave === (c && c.tipo));
    return t || null;
  }
  function condicoesDa(f) {
    return (f.condicoes || []).map(k => ({ chave: k, c: acharCond(k) })).filter(x => x.c);
  }

  // ── O −X DE CADA CONDIÇÃO (12/11/2026, pedido dele) ──────────────
  //  Um resumo CURTO do efeito mecânico, para o jogador ver no relance o
  //  que a condição faz, sem abrir o tooltip. É um RESUMO (do texto do
  //  livro, que continua inteiro na nuvem), não a transcrição — por isso
  //  mora aqui, e não altera a base conferida em condicoes-data.js. A
  //  ficha MOSTRA, não aplica ([[nada-sintetico-na-ficha]]): quem decide
  //  os −2/−5 (que não se somam entre condições de mesmo efeito) é a mesa.
  const EFEITO_CURTO_COND = {
    'Abalado': '−2 em perícias',
    'Agarrado': 'desprevenido, imóvel, −2 em ataque',
    'Alquebrado': '+1 PM no custo das habilidades',
    'Apavorado': '−5 em perícias; foge da fonte',
    'Atordoado': 'desprevenido; sem ações',
    'Caído': '−5 Defesa corpo a corpo, +5 à distância; −5 ataque corpo a corpo; desloc. 1,5m',
    'Cego': 'desprevenido, lento; −5 em perícias de Força/Destreza',
    'Confuso': 'age ao acaso (1d6 por turno)',
    'Debilitado': '−5 em Força, Destreza e Constituição',
    'Desprevenido': '−5 na Defesa e em Reflexos',
    'Doente': 'sob efeito de uma doença',
    'Em Chamas': '1d6 de dano de fogo por turno',
    'Enfeitiçado': 'prestativo à fonte; ela recebe +10 em Diplomacia',
    'Enjoado': 'só uma ação (padrão ou movimento) por rodada',
    'Enredado': 'lento, vulnerável, −2 em ataque',
    'Envenenado': 'varia com o veneno (perda de vida ou condição)',
    'Esmorecido': '−5 em Inteligência, Sabedoria e Carisma',
    'Exausto': 'debilitado, lento e vulnerável',
    'Fascinado': '−5 em Percepção; sem ações exceto observar',
    'Fatigado': 'fraco e vulnerável',
    'Fraco': '−2 em Força, Destreza e Constituição',
    'Frustrado': '−2 em Inteligência, Sabedoria e Carisma',
    'Imóvel': 'deslocamento 0m',
    'Inconsciente': 'indefeso; sem ações',
    'Indefeso': 'desprevenido; −10 na Defesa; falha em Reflexos',
    'Lento': 'deslocamento pela metade; sem corrida nem investida',
    'Ofuscado': '−2 em ataque e em Percepção',
    'Paralisado': 'imóvel e indefeso; só ações mentais',
    'Pasmo': 'sem ações',
    'Petrificado': 'inconsciente; redução de dano 8',
    'Sangrando': 'Constituição CD 15 no turno, ou perde 1d6 PV',
    'Sobrecarregado': 'penalidade de armadura −5; desloc. −3m',
    'Surdo': '−5 em Iniciativa; não ouve; ruim para lançar magias',
    'Surpreendido': 'desprevenido; sem ações',
    'Vulnerável': '−2 na Defesa',
  };

  function etiquetaCond(x, i) {
    const t = tipoCond(x.c);
    const efeito = EFEITO_CURTO_COND[x.c.nome] || '';
    //  A etiqueta inteira recebe foco (tabindex="0"): é o que faz a
    //  nuvem abrir no TOQUE e no teclado, não só no mouse — sem isso,
    //  no celular o único jeito de chegar ao texto seria tocar no ✕.
    const id = 'ficond-' + x.chave;
    return `
      <span class="fi-cond" style="--cond:${t ? t.cor : 'var(--rust-dark)'}"
            tabindex="0" aria-describedby="${id}">
        <span class="fi-cond-nome ga-brilho-ruim">${esc(x.c.nome)}</span>
        ${t ? `<span class="fi-cond-tipo">${esc(t.nome)}</span>` : ''}
        ${efeito ? `<span class="fi-cond-efeito">${esc(efeito)}</span>` : ''}
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-condicao" data-i="${i}"
                title="Tirar ${esc(x.c.nome)}">✕</button>
        <span class="fi-cond-nuvem" role="tooltip" id="${id}">
          <strong>${esc(x.c.nome)}</strong>${t ? ` <em>efeito de ${esc(t.nome.toLowerCase())}</em>` : ''}
          <span>${esc(x.c.texto)}</span>
        </span>
      </span>`;
  }

  // ── AS DUAS CAIXAS ESCRITAS (22/09/2026) ─────────────────────────
  //  Sustentada não está na lista de condições do livro — é DURAÇÃO de
  //  habilidade (p. 227) —, mas é a que mais se esquece na mesa, e é
  //  por isso que ele a pediu aqui: o 1 PM de ação livre no começo de
  //  cada turno seu. O texto abaixo é o do livro, palavra por palavra.
  const TXT_SUSTENTADA =
    'A habilidade precisa de um fluxo constante de mana. O personagem deve gastar 1 PM como uma ação ' +
    'livre no início de cada turno seu para manter o efeito ativo. Se não o fizer, a habilidade termina. ' +
    'Você pode manter diversas habilidades sustentadas, pagando o custo de cada uma, mas apenas uma ' +
    'magia sustentada por vez.';

  function condLivres(f) { return f.condicoesLivres || []; }
  function linhaCondLivre(c, i) {
    const sust = c.tipo === 'sustentada';
    const id = 'ficondl-' + c.id;
    return `
      <li class="fi-condl fi-condl--${c.tipo}">
        <span class="fi-condl-rot"${sust ? ` tabindex="0" aria-describedby="${id}"` : ''}>
          ${sust ? '✋ Sustentada' : '✎ Outros'}
          ${sust ? `<span class="fi-cond-nuvem" role="tooltip" id="${id}">
            <strong>Sustentada</strong> <em>duração de habilidade — Tormenta 20, p. 227</em>
            <span>${esc(TXT_SUSTENTADA)}</span>
          </span>` : ''}
        </span>
        <input class="fi-txt" type="text" value="${esc(c.texto)}" data-campo="condicoesLivres.${i}.texto"
               aria-label="${sust ? 'O que você está sustentando' : 'A condição, com as suas palavras'}"
               placeholder="${sust ? 'o que você está sustentando — a magia, o poder, o item…'
                                   : 'o que está pegando agora, com as suas palavras…'}" autocomplete="off">
        ${sust ? `<button type="button" class="fi-mini${c.magia ? ' fi-mini--on' : ''}" data-acao="livre-magia"
                data-i="${i}" aria-pressed="${!!c.magia}"
                title="${c.magia ? 'Não é magia: desmarcar' : 'É uma MAGIA sustentada — e só cabe uma delas por vez'}"
          >✦</button>` : `
        <input class="fi-txt fi-txt--mini fi-condl-porturno" type="text" value="${esc(c.porTurno || '')}"
               data-campo="condicoesLivres.${i}.porTurno" placeholder="por turno (1d6)" autocomplete="off"
               title="Dano ou cura a cada turno — ex.: 1d12 (veneno), 2d6, 5, +5 (regeneração). Rolado no aviso de início de turno.">
        <button type="button" class="fi-mini fi-condl-tipoturno" data-acao="livre-tipoturno" data-i="${i}"
                title="${c.porTurnoTipo === 'cura' ? 'Cura por turno — clique para virar dano' : 'Dano por turno — clique para virar cura'}"
          >${c.porTurnoTipo === 'cura' ? '💚' : '💥'}</button>
        <input class="fi-num fi-num--mini fi-condl-turnos" type="number" min="0" value="${c.turnos || 0}"
               data-campo="condicoesLivres.${i}.turnos" title="Dura quantos turnos (0 = sem contagem; conta pra baixo a cada turno)">`}
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-livre" data-i="${i}"
                title="Tirar esta linha">✕</button>
      </li>`;
  }
  //  O preço de manter tudo de pé, somado: é a conta que ninguém faz no
  //  meio do combate e que derruba magia por falta de 1 PM.
  function contaSustentadas(f) {
    const s = condLivres(f).filter(c => c.tipo === 'sustentada');
    if (!s.length) return '';
    const magias = s.filter(c => c.magia).length;
    return '<strong>' + s.length + '</strong> sustentada' + (s.length > 1 ? 's' : '') + ': <strong>' +
      s.length + ' PM</strong> como ação livre no início de cada turno seu, ou o efeito termina' +
      (magias > 1
        ? ' · <span class="fi-mancha-aviso">⚠ ' + magias + ' delas estão marcadas como <strong>magia</strong>, e o ' +
          'livro deixa manter <em>apenas uma magia sustentada por vez</em></span>'
        : '');
  }

  //  ── AVISO DE INÍCIO DE TURNO (rodadas automáticas) ──────────────
  //  Quando a iniciativa chega na ficha, junta o que é "por turno" e
  //  oferece rolar + aplicar: Sangrando (Con CD 15 → dano), Em Chamas
  //  (dano de fogo), sustentadas (1 PM ou largar) e os "Outros" com
  //  efeito por turno e/ou duração. Só regra oficial; o teste de
  //  concentração é de LANÇAR (p. 170), não de manter — fica de fora.
  function efeitosDeTurno(f) {
    const itens = [];
    const cond = f.condicoes || [];
    if (cond.indexOf(chaveCond('Sangrando')) >= 0) itens.push({ k: 'sangrando' });
    if (cond.indexOf(chaveCond('Em Chamas')) >= 0) itens.push({ k: 'chamas' });
    condLivres(f).forEach((c, i) => {
      if (c.tipo === 'sustentada') itens.push({ k: 'sust', i: i });
      else if ((c.porTurno && c.porTurno.trim()) || (c.turnos | 0) > 0) itens.push({ k: 'outros', i: i });
    });
    return itens;
  }
  //  Conta também os efeitos de área (🔆 Oração e afins) como razão de ter
  //  algo "de turno" — sem isso, um personagem que só está sob um buff de
  //  área (nenhum sangramento, nenhuma sustentada) nunca via aviso nenhum.
  function temEfeitosDeTurno(f) { return efeitosDeTurno(f).length > 0 || efeitosDaFicha(f).length > 0; }

  // ═══ O AVISO DE TURNO, POR DENTRO (reformado em 29/10/2026) ══════
  //  Pedido dele: *"melhorar e MUITO os pop-up de iniciativa dos
  //  jogadores contra as criaturas e deixar tudo mais dinâmico"*.
  //
  //  O QUE ERA. Uma caixa que só abria quando havia algo "por turno" a
  //  resolver (Sangrando, Em Chamas, sustentada, efeito de área). Na
  //  maioria dos turnos ela não aparecia — e quando aparecia, resolvia
  //  o efeito e pronto: para atacar, lançar magia ou ver quanto de PM
  //  sobrava, o jogador fechava a caixa, rolava a página até a ficha e
  //  procurava. No meio de um combate de nove fichas, isso é o turno
  //  inteiro.
  //
  //  O QUE É AGORA. A caixa abre em TODO turno seu e traz o turno
  //  inteiro para dentro dela, nesta ordem:
  //    ① quem está jogando, em que posição, e quem vem depois;
  //    ② PV e PM, com barra — o número que decide o que dá para fazer;
  //    ③ o que RESOLVER antes de agir (os efeitos de sempre);
  //    ④ 🔆 os efeitos de área sobre você;
  //    ⑤ ⚔ os seus ataques, com 🎯 ataque, 💥 dano e crítico;
  //    ⑥ ✦ as suas magias, com 🔥 gastar e 🎲 rolar;
  //    ⑦ ◈ os poderes e habilidades que você marcou com custo em PM;
  //    ⑧ ⚡ os últimos gastos de mana;
  //    ⑨ ▶ passar o turno (só para quem manda na lista).
  //
  //  Toda rolagem feita aqui vai para o log da mesa, como qualquer
  //  outra — a caixa é um atalho para a ficha, nunca um canal paralelo.
  //  E quem não quiser a caixa abrindo sozinha tem o ✕ de "não abrir
  //  sozinho" no rodapé: é escolha DESTE navegador, como o resto do que
  //  dobra e desdobra.
  const AVISO_KEY = 'grifosAlados.avisoDeTurno';   // '0' = não abrir sozinho
  function avisoLigado() {
    try { return localStorage.getItem(AVISO_KEY) !== '0'; } catch (e) { return true; }
  }
  function guardarAviso(liga) {
    try { localStorage.setItem(AVISO_KEY, liga ? '1' : '0'); } catch (e) {}
  }

  //  ① A VIZINHANÇA. Sai da iniciativa, e só com o que o jogador pode
  //  ver: nome e posição. Nenhum valor rolado atravessa esta porta.
  function painelCenaTurno() {
    const I = window.GA_Iniciativa;
    const c = (I && I.cenaAgora) ? I.cenaAgora() : null;
    if (!c || !c.agora) return '';
    const fila = c.ordem.map(o =>
      `<span class="fi-turno-fila-item${o.vez ? ' fi-turno-fila-item--vez' : ''}"
             title="${esc(o.pos + 'º na ordem')}">${o.tipo === 'jogador' ? '🧑' : '👹'} ${esc(o.nome)}</span>`).join('');
    return `
      <div class="fi-turno-cena">
        <p class="fi-turno-cena-lin">
          <strong>${c.posicao}º</strong> de ${c.quantos} na ordem${c.proximo
            ? ' · a seguir <strong>' + esc(c.proximo.nome) + '</strong>' +
              (c.viraRodada ? ' <em>(e a rodada vira)</em>' : '')
            : ''}</p>
        <div class="fi-turno-fila">${fila}</div>
      </div>`;
  }

  //  ② OS DOIS NÚMEROS QUE DECIDEM O TURNO.
  function painelVitais(f) {
    const barra = (qual, atual, max, temp) => `
      <div class="fi-turno-vital fi-turno-vital--${qual}">
        <span class="fi-turno-vital-rot">${qual === 'pv' ? 'PV' : 'PM'}</span>
        <strong class="fi-turno-vital-num">${atual + temp}</strong>
        <span class="fi-turno-vital-max">/ ${max}</span>
        ${temp ? `<span class="fi-turno-vital-temp">${qual === 'pv' ? '⛨' : '✦'} ${temp} temp</span>` : ''}
        <span class="fi-barra-pv fi-barra-pv--${qual}">
          <span class="fi-barra-parte" style="width:${fatia(atual, max, temp)}%"></span>
          <span class="fi-barra-temp" style="width:${fatia(temp, max, temp)}%"></span>
        </span>
      </div>`;
    const conds = condicoesDa(f);
    return `
      <div class="fi-turno-vitais">
        ${barra('pv', pvAtual(f), pvMax(f), f.pv.temp || 0)}
        ${barra('pm', pmAtual(f), pmMax(f), f.pm.temp || 0)}
      </div>
      ${conds.length ? `<p class="fi-turno-conds">🌀 ${conds.map(x =>
        '<span class="fi-turno-cond">' + esc(x.c.nome) + '</span>').join(' ')}</p>` : ''}`;
  }

  //  ⑤ OS ATAQUES. Os mesmos números e as mesmas contas do cartão ⚔ da
  //  ficha (valorAtaque, danoDoAtaque e os passos da Tabela 3-2) — aqui
  //  é só outro lugar de clicar neles.
  function painelAtaquesTurno(f) {
    if (!f.ataques.length) return '';
    const linhas = f.ataques.map((a, i) => {
      const mult = multAtq(f, a);
      const temDano = !!String(a.dano || '').trim();
      return `
        <li class="fi-turno-atq">
          <span class="fi-turno-atq-nome">${esc(a.nome || 'ataque sem nome')}</span>
          <button type="button" class="ga-btn-sec fi-turno-b" data-acao="turno-atq" data-i="${i}"
                  title="Rolar 1d20 ${sinal(valorAtaque(f, a))}">🎯 <span class="${brilho(efAtaque(f, a))}">${sinal(valorAtaque(f, a))}</span></button>
          ${temDano ? `<button type="button" class="ga-btn-sec fi-turno-b" data-acao="turno-dano" data-i="${i}"
                  title="${esc(tituloDano(a, f))}">💥 ${esc(danoComExtras(a, f).expr)}</button>
          <button type="button" class="ga-btn-sec fi-turno-b fi-turno-b--crit" data-acao="turno-crit" data-i="${i}"
                  title="Crítico ×${mult}">×${mult}</button>` : ''}
        </li>`;
    }).join('');
    return `
      <details class="fi-turno-bloco" open>
        <summary>⚔ Seus ataques <em>${f.ataques.length}</em></summary>
        <ul class="fi-turno-atqs">${linhas}</ul>
      </details>`;
  }

  //  ⑥ AS MAGIAS. O 🔥 cobra o custo QUE VOCÊ ESCREVEU (ou o do livro,
  //  se não escreveu nenhum) já com os aprimoramentos ligados — é o
  //  mesmo número do cartão da ficha, pela mesma função.
  //  As que não cabem na mana que resta aparecem apagadas: a caixa
  //  AVISA e não impede, como o resto da ficha.
  function painelMagiasTurno(f) {
    if (!f.magias.length) return '';
    const resta = pmAtual(f) + (f.pm.temp || 0);
    const linhas = f.magias.map((m, i) => {
      const p = pmDaMagia(f, m);
      const dd = dadosDaMagia(m);
      const cara = p.total > resta;
      return `
        <li class="fi-turno-mag${cara ? ' fi-turno-mag--cara' : ''}">
          <span class="fi-turno-mag-nome">${esc(m.nome)}${m.circulo ? ' <em>' + m.circulo + 'º</em>' : ''}${m.atr ? ' <em>🔑 ' + esc(atrCurto(m.atr)) + ' · CD ' + cdDaMagia(f, m) + '</em>' : ''}</span>
          ${p.total ? `<button type="button" class="ga-btn-sec fi-turno-b${p.trocado ? ' fi-pm-selo--meu' : ''}"
                  data-acao="turno-magia-pm" data-i="${i}" ${cara ? 'disabled' : ''}
                  title="${cara ? 'Você só tem ' + resta + ' PM' : 'Gastar ' + p.total + ' PM'}${p.trocado ? ' — o SEU custo; no livro são ' + p.livro : ''}"
            >🔥 ${p.total}</button>` : ''}
          ${dd.bases.map((d, bi) => `<button type="button" class="ga-btn-sec fi-turno-b"
                  data-acao="turno-magia-rolar" data-i="${i}" data-b="${bi}"
                  title="Rolar ${esc(d.expr + dd.bonus)}">🎲 ${esc(d.rotulo || d.expr)}</button>`).join('')}
        </li>`;
    }).join('');
    return `
      <details class="fi-turno-bloco">
        <summary>✦ Suas magias <em>${f.magias.length} · ${resta} PM na mão</em></summary>
        <ul class="fi-turno-mags">${linhas}</ul>
      </details>`;
  }

  //  ⑦ OS PODERES E HABILIDADES COM PREÇO. Só os que têm custo — o que
  //  o livro deixou ler ou o que o jogador escreveu. Um poder sem preço
  //  não tem o que fazer num aviso de turno: ele não gasta nada e o
  //  texto dele está na ficha.
  function poderesComPm(f) {
    const saida = [];
    f.poderes.forEach(p => {
      const k = chavePmPoder(p);
      const s = pmSugerido(p.custo, (p.texto || []).join(' '));
      const c = custoPm(f, k, s.pm);
      if (c.total) saida.push({ chave: k, nome: p.nome, livro: s.pm, c: c, tipo: 'poder' });
    });
    const MAPA = window.GA_HABILIDADES_CLASSE || {};
    (f.classes || []).forEach(cl => {
      const lista = MAPA[cl.classe] || [];
      lista.forEach(a => {
        if ((cl.nivel || 0) < a.nivel) return;
        const k = chaveFixa(cl.classe, a.nome);
        if (fixaRemovida(f, k)) return;
        const s = pmSugerido('', a.texto || '');
        const c = custoPm(f, k, s.pm);
        if (c.total && !saida.some(x => x.chave === k)) {
          saida.push({ chave: k, nome: a.nome, livro: s.pm, c: c, tipo: 'habilidade' });
        }
      });
    });
    (f.fixasExtras || []).forEach(x => {
      const a = fixaData(x.classe, x.nome);
      if (!a) return;
      const k = chaveFixa(x.classe, x.nome);
      const s = pmSugerido('', a.texto || '');
      const c = custoPm(f, k, s.pm);
      if (c.total && !saida.some(z => z.chave === k)) {
        saida.push({ chave: k, nome: a.nome, livro: s.pm, c: c, tipo: 'habilidade' });
      }
    });
    return saida;
  }
  function painelPoderesTurno(f) {
    const lista = poderesComPm(f);
    if (!lista.length) return '';
    const resta = pmAtual(f) + (f.pm.temp || 0);
    const linhas = lista.map(x => {
      const cara = x.c.total > resta;
      return `
        <li class="fi-turno-pod${cara ? ' fi-turno-mag--cara' : ''}">
          <span class="fi-turno-mag-nome">${x.tipo === 'habilidade' ? '🎓' : '◈'} ${esc(x.nome)}</span>
          <button type="button" class="ga-btn-sec fi-turno-b${x.c.trocado ? ' fi-pm-selo--meu' : ''}"
                  data-acao="turno-pm" data-pmchave="${esc(x.chave)}" data-pmlivro="${x.livro}"
                  data-pmtipo="${esc(x.tipo)}" data-pmnome="${esc(x.nome)}" ${cara ? 'disabled' : ''}
                  title="${cara ? 'Você só tem ' + resta + ' PM' : 'Gastar ' + x.c.total + ' PM'}${x.c.trocado ? ' — o SEU custo; no livro são ' + x.livro : ''}"
            >🔥 ${x.c.total}</button>
        </li>`;
    }).join('');
    return `
      <details class="fi-turno-bloco">
        <summary>◈ Poderes e habilidades com custo <em>${lista.length}</em></summary>
        <ul class="fi-turno-pods">${linhas}</ul>
        <p class="fi-nota">Só aparece aqui o que tem preço. Para pôr (ou baixar) o custo de um poder,
          abra o cartão dele na ficha e escreva em <strong>⚡ Custo em PM</strong>.</p>
      </details>`;
  }

  //  ⑧ OS ÚLTIMOS GASTOS. Três linhas bastam: é a resposta de "por que
  //  eu estou com 4 PM?" sem sair do turno. O mini-log inteiro está no
  //  cartão Vida & Mana.
  function painelPmTurno(f) {
    const ult = (f.pmLog || []).slice(0, 3);
    if (!ult.length) return '';
    return `
      <p class="fi-turno-pm">⚡ ${ult.map(x =>
        '<span class="fi-turno-pm-item"><strong>−' + x.quanto + '</strong> ' +
        (x.de ? esc(x.de) : 'sem nome') + '</span>').join('')}</p>`;
  }

  //  O painel do turno aberto agora (ou null). O que muda a ficha DE FORA
  //  com ele aberto — dano ou PV temporários de uma área do 🦉 mapa, a
  //  consequência de um teste — refaz as barras dele também (02/12/2026:
  //  o Lucas levou 11 de fogo e a caixa continuava dizendo 40/55).
  let repintarTurnoAberto = null;

  //  `forcado` é o botão 🌀 do cartão Vida & Mana: abre o painel na mão,
  //  fora de combate e mesmo com o "não abrir sozinho" ligado.
  function avisoDeTurno(f, rodada, forcado) {
    if (!f || !window.GA_abrirModal) return false;
    //  O 🔕 "não abrir sozinho" do rodapé. Fica no localStorage, como o
    //  resto do que recolhe e abre: é escolha deste navegador, e não um
    //  campo da ficha (que viajaria para a mesa e para os outros
    //  aparelhos sem ninguém pedir).
    if (!forcado && !avisoLigado()) return false;
    const itens = efeitosDeTurno(f);
    const efArea = efeitosDaFicha(f);
    //  ABRE SEMPRE (29/10/2026). Antes só abria com Sangrando/Em Chamas/
    //  sustentada/outro "por turno"; em 17/10 o efeito de área virou
    //  motivo também. Mas na maioria dos turnos não havia nenhum dos
    //  dois, e aí o aviso simplesmente não existia — justo nos turnos
    //  comuns, que são quase todos, e em que o jogador mais precisa dos
    //  ataques e das magias à mão.
    //  Agora o aviso é o PAINEL DO TURNO: abre em todo turno seu, e os
    //  efeitos a resolver são uma das seções dele, não a razão de ser.
    const linha = (it, idx) => {
      if (it.k === 'sangrando') return `
        <div class="fi-turno-item" data-idx="${idx}">
          <div class="fi-turno-cab">🩸 <strong>Sangrando</strong> <em>Constituição (CD 15): passa estabiliza, falha perde o dado</em></div>
          <div class="fi-turno-linha">
            <label class="fi-turno-dado">dado <input type="text" class="fi-txt fi-txt--mini" data-dado value="${esc(f.condTurno.sangrando || '1d6')}"></label>
            <button type="button" class="ga-btn-sec" data-acao="turno-sangrando">🎲 Rolar Constituição</button>
            <span class="fi-turno-out" data-out></span>
          </div>
        </div>`;
      if (it.k === 'chamas') return `
        <div class="fi-turno-item" data-idx="${idx}">
          <div class="fi-turno-cab">🔥 <strong>Em Chamas</strong> <em>dano de fogo no início do turno</em></div>
          <div class="fi-turno-linha">
            <label class="fi-turno-dado">dado <input type="text" class="fi-txt fi-txt--mini" data-dado value="${esc(f.condTurno['em-chamas'] || '1d6')}"></label>
            <button type="button" class="ga-btn-sec" data-acao="turno-chamas">🎲 Sofrer fogo</button>
            <span class="fi-turno-out" data-out></span>
          </div>
        </div>`;
      const c = condLivres(f)[it.i] || {};
      if (it.k === 'sust') return `
        <div class="fi-turno-item" data-idx="${idx}">
          <div class="fi-turno-cab">✋ <strong>Sustentando</strong>${c.magia ? ' ✦' : ''}: ${esc(c.texto || 'algo')} <em>1 PM por turno</em></div>
          <div class="fi-turno-linha">
            <button type="button" class="ga-btn-sec" data-acao="turno-manter">Manter (−1 PM)</button>
            <button type="button" class="ga-btn-sec" data-acao="turno-largar">Largar</button>
            <span class="fi-turno-out" data-out></span>
          </div>
        </div>`;
      // outros
      const temDado = c.porTurno && c.porTurno.trim();
      const cura = c.porTurnoTipo === 'cura';
      const temTurnos = (c.turnos | 0) > 0;
      return `
        <div class="fi-turno-item" data-idx="${idx}">
          <div class="fi-turno-cab">✎ <strong>${esc(c.texto || 'Efeito')}</strong>${temTurnos ? ' <em>resta<span data-turnos>' + (c.turnos | 0) + '</span> turno(s)</em>' : ''}</div>
          <div class="fi-turno-linha">
            ${temDado ? `<label class="fi-turno-dado">${cura ? '💚 cura' : '💥 dano'} <input type="text" class="fi-txt fi-txt--mini" data-dado value="${esc(c.porTurno)}"></label>
            <button type="button" class="ga-btn-sec" data-acao="turno-outros">🎲 ${cura ? 'Curar' : 'Sofrer'}</button>` : ''}
            ${temTurnos ? `<button type="button" class="ga-btn-sec" data-acao="turno-tick">−1 turno</button>` : ''}
            <span class="fi-turno-out" data-out></span>
          </div>
        </div>`;
    };
    //  Lembrete dos efeitos em área sobre esta ficha — agora é, ele
    //  mesmo, um dos motivos de o aviso ter aberto (ver acima).
    const lembreteArea = efArea.length ? `
      <div class="fi-turno-area">
        <div class="fi-turno-area-tit">🔆 Você está sob:</div>
        ${efArea.map(e => `<div class="fi-turno-area-item${e.rel === 'inimigo' ? ' fi-turno-area-item--in' : ''}" data-ef-id="${esc(e.id)}">
          <strong>${esc(e.nome)}</strong>${e.de ? ' <em>de ' + esc(e.de) + '</em>' : ''} — ${esc(e.texto || (e.rel === 'inimigo' ? '(efeito contrário)' : '(bônus)'))}
          ${e.porTurno ? `
            <div class="fi-turno-linha">
              <button type="button" class="ga-btn-sec" data-acao="turno-area" data-ef-id="${esc(e.id)}">
                🎲 ${e.porTurnoTipo === 'cura' ? 'Curar' : 'Sofrer'} ${esc(e.porTurno)}</button>
              <span class="fi-turno-out" data-out></span>
            </div>` : ''}</div>`).join('')}
      </div>` : '';
    const podePassar = !!(window.GA_Iniciativa && window.GA_Iniciativa.podePassar &&
                          window.GA_Iniciativa.podePassar());
    const overlay = window.GA_abrirModal(`
      <div class="ga-modal-cab">
        <span>🌀 Seu turno — ${esc(f.nome || 'personagem')}${rodada ? ' · rodada ' + rodada : ''}</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button>
      </div>
      ${painelCenaTurno()}
      ${painelVitais(f)}
      ${(itens.length || efArea.length) ? `
        <p class="ga-modal-dica">Resolva o que está pegando antes de agir. Role e aceite: cai na ficha
          na hora. O que não quiser resolver agora, deixe para depois.</p>
        ${lembreteArea}
        <div class="fi-turno-lista">${itens.map(linha).join('')}</div>`
        : '<p class="ga-modal-dica">Nada a resolver no começo deste turno. A sua vez está aberta.</p>'}
      <div class="fi-turno-saida" data-saida hidden></div>
      ${painelAtaquesTurno(f)}
      ${painelMagiasTurno(f)}
      ${painelPoderesTurno(f)}
      ${painelPmTurno(f)}
      <div class="ga-modal-acoes fi-turno-pe">
        <button type="button" class="fi-mini fi-turno-calar" data-acao="turno-calar"
                aria-pressed="${!avisoLigado()}"
                title="${avisoLigado()
                  ? 'Parar de abrir esta caixa sozinha neste navegador. O painel continua existindo — só não pula na tela, e o botão 🌀 da ficha abre quando você quiser.'
                  : 'Voltar a abrir sozinha quando a iniciativa chegar em você'}"
          >${avisoLigado() ? '🔕 não abrir sozinho' : '🔔 voltar a abrir sozinho'}</button>
        ${podePassar ? `<button type="button" class="ga-btn-sec" data-acao="turno-passar"
                title="Passar a vez para quem vem depois">▶ Passar o turno</button>` : ''}
        <button type="button" class="ga-btn-principal" data-ga-fechar>Fechar</button>
      </div>`);
    if (!overlay) return false;
    //  Onde o resultado de toda rolagem feita AQUI aparece. A rolagem em
    //  si vai pelo rolar() de sempre — ou seja, para o log da mesa e para
    //  o histórico da ficha, como qualquer outra. Esta tira é só o eco,
    //  para não ter de procurar o número no canto da tela.
    const saida = overlay.querySelector('[data-saida]');
    const dizer = (rot, r) => {
      if (!saida) return;
      saida.hidden = false;
      saida.innerHTML = r
        ? '<span class="fi-turno-saida-rot">' + esc(rot) + '</span>' +
          '<strong class="fi-turno-saida-num">' + r.total + '</strong>' +
          '<span class="fi-turno-saida-det">' + r.detalhe + '</span>'
        : '<span class="fi-turno-saida-rot">' + esc(rot) + '</span>';
    };
    //  O PV e o PM mudaram dentro da caixa (gastou mana, sofreu fogo):
    //  as duas barras do topo se refazem no lugar, sem fechar nada.
    const repintarVitais = (fx) => {
      const cx = overlay.querySelector('.fi-turno-vitais');
      if (!cx) return;
      const molde = document.createElement('div');
      molde.innerHTML = painelVitais(fx || f);
      const novo = molde.querySelector('.fi-turno-vitais');
      if (novo) cx.innerHTML = novo.innerHTML;
      //  a linha das condições, logo abaixo (entra, sai ou muda)
      const cAntes = overlay.querySelector('.fi-turno-conds'), cNovo = molde.querySelector('.fi-turno-conds');
      if (cAntes && cNovo) cAntes.innerHTML = cNovo.innerHTML;
      else if (cAntes) cAntes.remove();
      else if (cNovo) cx.insertAdjacentElement('afterend', cNovo);
    };
    repintarTurnoAberto = fx => {
      if (!overlay.isConnected) { repintarTurnoAberto = null; return; }
      if (fx && fx.id === f.id) repintarVitais(fx);
    };
    const dadoDe = row => {
      const inp = row.querySelector('[data-dado]');
      return (inp && inp.value.trim()) || '1d6';
    };
    const feito = (row, txt) => {
      const out = row.querySelector('[data-out]');
      if (out) out.innerHTML = '<span class="fi-turno-feito">✓ ' + esc(txt) + '</span>';
      row.querySelectorAll('button[data-acao]').forEach(b => { b.disabled = true; });
    };
    overlay.addEventListener('click', e => {
      const btn = e.target.closest('[data-acao]');
      if (!btn) return;
      //  O 🔆 de área não tem [data-idx] (não é um dos 4 "itens" de
      //  sempre — vem de outra ficha/mesa) — resolve sozinho e sai antes
      //  do lookup de baixo, que presume [data-idx] e quebraria aqui.
      //  SÓ muda a PRÓPRIA ficha (f): nunca escreve em `efeitosArea`.
      if (btn.dataset.acao === 'turno-area') {
        const ef = efArea.find(x => x.id === btn.dataset.efId);
        if (!ef || !ef.porTurno) return;
        const rd = rolar(ef.porTurno, quem(f) + ' · ' + (ef.nome || 'efeito de área'), 'turno');
        const v = rd ? rd.total : 0;
        if (v) {
          if (ef.porTurnoTipo === 'cura') aplicarCura(f, 'pv', v);
          else aplicarDano(f, 'pv', v, ef.nome || 'efeito de área');
        }
        const item = btn.closest('[data-ef-id]');
        const out = item && item.querySelector('[data-out]');
        if (out) out.innerHTML = '<span class="fi-turno-feito">✓ ' +
          esc((ef.porTurnoTipo === 'cura' ? 'curou ' : 'perdeu ') + v + ' PV') + '</span>';
        btn.disabled = true;
        salvar();
        return;
      }
      //  ── OS BOTÕES NOVOS DO PAINEL DO TURNO (29/10/2026) ─────────
      //  Todos saem ANTES do `[data-idx]` de baixo, que é dos quatro
      //  "itens a resolver" e presume a linha deles — um botão de
      //  ataque, que não tem [data-idx], quebraria ali (foi o mesmo
      //  cuidado que o 🔆 de área já precisou ter, logo acima).
      const ac = btn.dataset.acao;
      if (ac === 'turno-calar') {
        const liga = !avisoLigado();          // estava calado → volta a abrir
        guardarAviso(liga);
        btn.textContent = liga ? '🔕 não abrir sozinho' : '🔔 voltar a abrir sozinho';
        btn.setAttribute('aria-pressed', String(!liga));
        dizer(liga
          ? 'Volta a abrir sozinho quando a iniciativa chegar em você.'
          : 'Não abre mais sozinho neste navegador — use o 🌀 Painel do turno, no cartão Vida & Mana da ficha.', null);
        return;
      }
      if (ac === 'turno-passar') {
        //  FECHA ANTES de passar. Na lista local o passarTurno() resolve
        //  na hora e já pode abrir o aviso da PRÓXIMA ficha deste mesmo
        //  aparelho — e aí teríamos dois modais empilhados, com o de
        //  baixo fechando por cima do novo. Fechar primeiro, passar
        //  depois, com o setTimeout deixando o DOM assentar.
        const fechar = overlay.querySelector('[data-ga-fechar]');
        if (fechar) fechar.click();
        setTimeout(() => {
          const I = window.GA_Iniciativa;
          if (I && I.passar) I.passar();
        }, 0);
        return;
      }
      if (ac === 'turno-atq') {
        //  o MESMO caminho do cartão ⚔: situações, regras da mesa e munição
        const x = rolarAtaqueFicha(f, +btn.dataset.i, 'turno');
        if (x) dizer('🎯 ' + x.nome, x.erro ? { total: '⚠', detalhe: esc(x.erro) } : { total: x.r.total, detalhe: x.detalhe });
        return;
      }
      if (ac === 'turno-dano' || ac === 'turno-crit') {
        const a = f.ataques[+btn.dataset.i];
        if (!a || !String(a.dano || '').trim()) return;
        const mult = multAtq(f, a);
        const crit = ac === 'turno-crit';
        dizer((crit ? '💥 crítico ×' + mult + ' de ' : '💥 dano de ') + (a.nome || 'ataque') + rotuloExtras(a, f),
              rolar(crit ? danoCriticoExpr(a, mult, f) : danoComExtras(a, f).expr,
                    quem(f) + ' · ' + (crit ? '💥 CRÍTICO ×' + mult + ' de ' : 'dano de ') + (a.nome || 'ataque') + rotuloExtras(a, f),
                    'turno'));
        return;
      }
      if (ac === 'turno-magia-pm') {
        const m = f.magias[+btn.dataset.i];
        if (!m) return;
        const p = pmDaMagia(f, m);
        if (!p.total) return;
        aplicarDano(f, 'pm', p.total, m.nome + (p.extra ? ' (aprimorada)' : ''), 'magia');
        dizer('🔥 ' + m.nome + ' — ' + p.total + ' PM, sobraram ' +
              (pmAtual(f) + (f.pm.temp || 0)), null);
        repintarVitais(); pintarPmLog();
        return;
      }
      if (ac === 'turno-magia-rolar') {
        const m = f.magias[+btn.dataset.i];
        if (!m) return;
        const dd = dadosDaMagia(m);
        const d = dd.bases[+btn.dataset.b || 0];
        if (!d) return;
        dizer('🎲 ' + m.nome + (d.rotulo ? ' — ' + d.rotulo : ''),
              rolar(d.expr + dd.bonus,
                    quem(f) + ' · ' + m.nome + (d.rotulo ? ' — ' + d.rotulo : '') +
                    (dd.bonus ? ' (aprimorada)' : ''), 'turno'));
        return;
      }
      if (ac === 'turno-pm') {
        const chave = btn.dataset.pmchave || '';
        const c = custoPm(f, chave, parseInt(btn.dataset.pmlivro, 10) || 0);
        if (!c.total) return;
        aplicarDano(f, 'pm', c.total, btn.dataset.pmnome || 'habilidade',
                    btn.dataset.pmtipo || 'outro');
        dizer('🔥 ' + (btn.dataset.pmnome || 'habilidade') + ' — ' + c.total + ' PM, sobraram ' +
              (pmAtual(f) + (f.pm.temp || 0)), null);
        repintarVitais(); pintarPmLog();
        return;
      }
      const row = btn.closest('[data-idx]');
      const it = itens[+row.dataset.idx];
      if (!it) return;
      const c = (it.i != null) ? condLivres(f)[it.i] : null;
      if (btn.dataset.acao === 'turno-sangrando') {
        const dado = dadoDe(row);
        f.condTurno.sangrando = dado; sujar(f.id, 'condTurno');
        const r = rolar(d20(atr(f, 'con')), quem(f) + ' · Sangrando (Constituição CD 15)', 'turno');
        if (!r) return;
        if (r.total >= 15) {
          const cond = f.condicoes || [];
          const j = cond.indexOf(chaveCond('Sangrando'));
          if (j >= 0) cond.splice(j, 1);
          sujar(f.id, 'condicoes');
          feito(row, 'Constituição ' + r.total + ' ≥ 15 — estabilizou (Sangrando removido)');
        } else {
          const rd = rolar(dado, quem(f) + ' · Sangramento', 'turno');
          const perda = rd ? rd.total : 0;
          if (perda) aplicarDano(f, 'pv', perda, 'Sangrando');
          feito(row, 'Constituição ' + r.total + ' < 15 — perdeu ' + perda + ' PV (continua sangrando)');
        }
        salvar();
      } else if (btn.dataset.acao === 'turno-chamas') {
        const dado = dadoDe(row);
        f.condTurno['em-chamas'] = dado; sujar(f.id, 'condTurno');
        const rd = rolar(dado, quem(f) + ' · Em Chamas (fogo)', 'turno');
        const perda = rd ? rd.total : 0;
        if (perda) aplicarDano(f, 'pv', perda, 'Em Chamas');
        feito(row, 'perdeu ' + perda + ' PV de fogo'); salvar();
      } else if (btn.dataset.acao === 'turno-manter') {
        aplicarDano(f, 'pm', 1, 'Sustentar' + (c && c.texto ? ' ' + c.texto : ''), 'sustentar');
        feito(row, 'mantido — −1 PM'); salvar();
      } else if (btn.dataset.acao === 'turno-largar') {
        if (c) { const arr = f.condicoesLivres; const k = arr.indexOf(c); if (k >= 0) arr.splice(k, 1); sujar(f.id, 'condicoesLivres'); largarNoMapa(f, [c]); }
        feito(row, 'largou'); salvar();
      } else if (btn.dataset.acao === 'turno-outros') {
        if (!c) return;
        const dado = dadoDe(row);
        c.porTurno = dado; sujar(f.id, 'condicoesLivres');
        const rd = rolar(dado, quem(f) + ' · ' + (c.texto || 'efeito'), 'turno');
        const v = rd ? rd.total : 0;
        if (v) { if (c.porTurnoTipo === 'cura') aplicarCura(f, 'pv', v); else aplicarDano(f, 'pv', v, c.texto || 'efeito'); }
        // se tiver duração, um turno se foi
        let msg = (c.porTurnoTipo === 'cura' ? 'curou ' : 'perdeu ') + v + ' PV';
        if ((c.turnos | 0) > 0) {
          c.turnos = (c.turnos | 0) - 1;
          const sp = row.querySelector('[data-turnos]'); if (sp) sp.textContent = c.turnos;
          msg += ' · resta ' + c.turnos + ' turno(s)' + (c.turnos <= 0 ? ' (acabou)' : '');
          if (c.turnos <= 0) { const arr = f.condicoesLivres; const k = arr.indexOf(c); if (k >= 0) arr.splice(k, 1); }
          sujar(f.id, 'condicoesLivres');
        }
        feito(row, msg); salvar();
      } else if (btn.dataset.acao === 'turno-tick') {
        if (!c) return;
        c.turnos = Math.max(0, (c.turnos | 0) - 1);
        const sp = row.querySelector('[data-turnos]'); if (sp) sp.textContent = c.turnos;
        if (c.turnos <= 0) { const arr = f.condicoesLivres; const k = arr.indexOf(c); if (k >= 0) arr.splice(k, 1); }
        sujar(f.id, 'condicoesLivres');
        feito(row, c.turnos <= 0 ? 'acabou — removido' : 'resta ' + c.turnos + ' turno(s)'); salvar();
      }
    });
    //  Ao fechar (✕ ou Fechar), redesenha a ficha para o PV/PM já aparecerem
    //  atualizados atrás do modal. O setTimeout deixa o modal fechar primeiro.
    overlay.querySelectorAll('[data-ga-fechar]').forEach(b =>
      b.addEventListener('click', () => setTimeout(render, 0)));
    return true;
  }

  //  O que o ⚙ está tirando agora, em uma linha — para conferir na mesa.
  function blocoPenCond(f) {
    const c = condPen(f), ks = Object.keys(c);
    if (!ks.length) return '<p class="fi-conta fi-cond-pen">⚙ Nenhuma condição com número fixo agora.</p>';
    return '<p class="fi-conta fi-cond-pen">⚙ Na conta agora: ' + ks.map(ef =>
      '<strong>−' + c[ef].v + '</strong> ' + esc(NOME_PEN[ef]) + ' <small>(' + esc(nomeCondK(c[ef].de)) + ')</small>').join(' · ') + '</p>';
  }
  //  ── 📱 A BARRA DO CELULAR (26/11/2026) ───────────────────────────
  //  No celular a ficha tem ~9.500px de altura, e a Vida & Mana fica a
  //  4.000px do topo: no meio do combate o jogador rolava a tela inteira
  //  para tirar 1 PV. A barra fica presa embaixo (só em tela estreita —
  //  o CSS a esconde no computador) com o PV e o PM e os mesmos −/+ do
  //  medidor (mesmas ações, mesma regra de dano/cura), e um "Ir para"
  //  que pula direto para cada parte da ficha.
  const CEL_IR = [
    ['.fi-ident', '👤 Topo'], ['.fi-vida', '❤ Vida & Mana'], ['.fi-condicoes', '🌀 Condições'],
    ['.fi-atributos', '💪 Atributos'], ['.fi-abas-cartao', '⚔ Ataques, magias, inventário'], ['.fi-pericias', '🎯 Perícias'],
  ];
  function barraCelular(f) {
    const pv = pvAtual(f) + (f.pv.temp || 0), pm = pmAtual(f) + (f.pm.temp || 0);
    return `<nav class="fi-celbar" aria-label="Atalhos da ficha">
        <span class="fi-celbar-rec fi-celbar-rec--pv">
          <button type="button" class="fi-celbar-btn" data-acao="pv-menos" aria-label="−1 PV">−</button>
          <span class="fi-celbar-val"><span class="fi-celbar-ic">❤ </span><b data-der="celpv">${pv}</b><i>/<span data-der="celpvmax">${pvMax(f)}</span></i></span>
          <button type="button" class="fi-celbar-btn" data-acao="pv-mais" aria-label="+1 PV">+</button>
        </span>
        <span class="fi-celbar-rec fi-celbar-rec--pm">
          <button type="button" class="fi-celbar-btn" data-acao="pm-menos" aria-label="−1 PM">−</button>
          <span class="fi-celbar-val"><span class="fi-celbar-ic">✦ </span><b data-der="celpm">${pm}</b><i>/<span data-der="celpmmax">${pmMax(f)}</span></i></span>
          <button type="button" class="fi-celbar-btn" data-acao="pm-mais" aria-label="+1 PM">+</button>
        </span>
        <button type="button" class="fi-celbar-btn fi-celbar-dado" data-acao="cel-rolar" aria-label="Rolar ataques e perícias">🎲</button>
        <details class="fi-celbar-ir">
          <summary aria-label="Ir para uma parte da ficha">☰</summary>
          <div class="fi-celbar-menu">${CEL_IR.map(([sel, rot]) =>
            `<button type="button" data-acao="cel-ir" data-alvo="${sel}">${rot}</button>`).join('')}</div>
        </details>
      </nav>`;
  }
  // ═══ 📱 ROLAR PELA BARRA (01/12/2026, pedido dele) ═══════════════
  //  O 🎲 da barra abre uma folha que sobe de baixo com tudo o que se rola:
  //  ataques (com dano, crítico e a munição) e perícias. As ⭐ são deste
  //  aparelho, por personagem, e sobem para o alto.
  const CEL_FAV = 'grifosAlados.celPericiasFav';
  let folhaCel = null, filtroCel = '';
  function lerFavCel() { try { return JSON.parse(localStorage.getItem(CEL_FAV) || '{}') || {}; } catch (e) { return {}; } }
  function favCel(f) { const l = lerFavCel()[f.id]; return Array.isArray(l) ? l : []; }
  function alternarFavCel(f, k) {
    const t = lerFavCel(), l = favCel(f), i = l.indexOf(k);
    if (i >= 0) l.splice(i, 1); else l.push(k);
    if (l.length) t[f.id] = l; else delete t[f.id];
    window.GA_guardar(CEL_FAV, JSON.stringify(t));
  }
  function listaRolarCel(f) {
    const q = semAcento(filtroCel.trim()), casa = t => !q || semAcento(t).indexOf(q) >= 0, fav = favCel(f);
    const sec = (tit, linhas) => linhas.length ? '<h3 class="fi-rc-tit">' + tit + '</h3>' + linhas.join('') : '';
    const atqs = f.ataques.map((a, i) => ({ a: a, i: i })).filter(x => casa(x.a.nome || 'ataque')).sort((x, y) => (y.a.fav ? 1 : 0) - (x.a.fav ? 1 : 0))
      .map(({ a, i }) => {
        const it = munItem(f, a), st = situacaoNoAtaque(f, a), dano = String(a.dano || '').trim();
        return '<div class="fi-rc-atq"><span class="fi-rc-nome">' + (a.fav ? '⭐ ' : '') + esc(a.nome || 'ataque sem nome') +
          (it ? ' <small' + (it.qtd <= POUCA_MUNICAO ? ' class="fi-mun-n--pouca"' : '') + '>🏹 ' + it.qtd + (a.municao.gasta ? '' : ' (não gasta)') + '</small>' : '') + '</span>' +
          '<span class="fi-rc-bots"><button type="button" data-rc="atq" data-i="' + i + '">🎯 ' + sinal(valorAtaque(f, a) + st.soma) + '</button>' +
          (dano ? '<button type="button" data-rc="dano" data-i="' + i + '">💥 ' + esc(danoComExtras(a, f).expr) + '</button>' +
            '<button type="button" data-rc="crit" data-i="' + i + '" aria-label="Crítico de ' + esc(a.nome || 'ataque') + '">×' + multAtq(f, a) + '</button>' : '') + '</span></div>';
      });
    const per = p => { const on = fav.indexOf(p.chave) >= 0;
      return '<div class="fi-rc-per"><button type="button" class="fi-rc-fav" data-rc="fav" data-p="' + p.chave + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Tirar ' : 'Pôr ') + esc(p.nome) + (on ? ' das favoritas' : ' nas favoritas') + '">' + (on ? '⭐' : '☆') + '</button>' +
        '<button type="button" class="fi-rc-rolar" data-rc="per" data-p="' + p.chave + '"><span>' + esc(p.nome) + '</span><b>' + sinal(valorPericia(f, p.chave)) + '</b></button></div>'; };
    const P = D.PERICIAS.filter(p => !p.multipla && casa(p.nome)), grupo = fn => P.filter(fn).map(per);
    const naFav = p => fav.indexOf(p.chave) >= 0, tr = p => !!(f.pericias[p.chave] || {}).treinada;
    const ofs = f.oficios.map((o, i) => ({ o: o, i: i })).filter(x => casa(nomeOficio(x.o)))
      .map(({ o, i }) => '<div class="fi-rc-per"><button type="button" class="fi-rc-rolar" data-rc="of" data-i="' + i + '"><span>' + esc(nomeOficio(o)) + '</span><b>' + sinal(valorOficio(f, i)) + '</b></button></div>');
    const man = casa('manobra agarrar derrubar desarmar empurrar quebrar') ? ['<div class="fi-rc-per"><button type="button" class="fi-rc-rolar" data-rc="man"><span>✊ Manobra</span><b>' + sinal(valorManobra(f)) + '</b></button></div>'] : [];
    const h = sec('⭐ Favoritas', grupo(naFav)) + sec('⚔ Ataques', atqs.concat(man)) + sec('🛡 Resistências', grupo(p => p.resist && !naFav(p))) +
      sec('🎯 Treinadas', grupo(p => !p.resist && tr(p) && !naFav(p))) + sec('Outras perícias', grupo(p => !p.resist && !tr(p) && !naFav(p))) + sec('🔨 Ofícios', ofs);
    return h || '<p class="fi-busca-vazio">Nada com esse nome.</p>';
  }
  function abrirRolarCel(f) {
    if (!f || !window.GA_abrirModal) return;
    filtroCel = '';
    const m = folhaCel = window.GA_abrirModal('<div class="ga-modal-cab"><span>🎲 Rolar — ' + esc(f.nome || 'personagem') + '</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>' +
      '<div class="fi-rc-res" data-rc-res role="status" aria-live="polite">Toque no que quer rolar.</div>' +
      '<input type="search" class="fi-busca-mag fi-rc-q" data-rc-q placeholder="Procurar perícia ou ataque…" aria-label="Procurar perícia ou ataque" autocomplete="off">' +
      '<div class="fi-rc-lista" data-rc-lista>' + listaRolarCel(f) + '</div>');
    m.classList.add('fi-rc'); m.dataset.ficha = f.id;
    //  o campo de busca não rouba o foco: no celular ele abriria o teclado
    const cx = m.querySelector('.ga-modal'); if (cx) cx.focus();
    const res = m.querySelector('[data-rc-res]');
    const dizer = x => {
      if (!x) return;
      const por = () => { res.innerHTML = x.erro ? '⚠ ' + esc(x.erro) : '<span class="fi-rc-rot">' + esc(x.nome) + '</span><strong>' + x.r.total + '</strong><span class="fi-rc-det">' + x.detalhe + '</span>'; };
      const espera = x.r && window.GA_DadoAnimado && window.GA_DadoAnimado.duracao ? window.GA_DadoAnimado.duracao() : 0;
      if (espera) { res.innerHTML = '<span class="fi-rc-rot">' + esc(x.nome) + '</span><strong>…</strong>'; setTimeout(por, espera); } else por();
    };
    m.querySelector('[data-rc-q]').addEventListener('input', e => { filtroCel = e.target.value; pintarFolhaCel(); });
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-rc]');
      const g = fichaConhecida(f.id), ficha = (g && g.f) || (remotas[donoDe(f.id)] || {})[f.id] || f;
      if (!b) return;
      const i = +b.dataset.i, k = b.dataset.rc;
      if (k === 'fav') { alternarFavCel(ficha, b.dataset.p); return pintarFolhaCel(); }
      if (k === 'per') dizer(rolarPericiaFicha(ficha, b.dataset.p, 'per:' + b.dataset.p));
      else if (k === 'atq') { dizer(rolarAtaqueFicha(ficha, i, 'atq:' + i)); pintarFolhaCel(); }
      else if (k === 'dano' || k === 'crit') dizer(rolarDanoFicha(ficha, i, k === 'crit', (k === 'crit' ? 'crit:' : 'dano:') + i));
      else if (k === 'of') { const r = rolar(d20(valorOficio(ficha, i)), quem(ficha) + ' · ' + nomeRolado(D.pericia('oficio'), ficha.oficios[i], nomeOficio(ficha.oficios[i])), 'of:' + i); dizer(r && { nome: nomeOficio(ficha.oficios[i]), r: r, detalhe: r.detalhe }); }
      else if (k === 'man') { const v = modManobra(ficha), r = rolar(d20(valorManobra(ficha)), quem(ficha) + ' · manobra (Luta' + (v ? ', tamanho ' + sinal(v) : '') + ')', 'per:' + D.PERICIA_DA_MANOBRA); dizer(r && { nome: 'Manobra', r: r, detalhe: r.detalhe }); }
    });
  }
  function pintarFolhaCel() {
    const l = folhaCel && folhaCel.isConnected && folhaCel.querySelector('[data-rc-lista]');
    const g = l && fichaConhecida(folhaCel.dataset.ficha), f = l && ((g && g.f) || (remotas[donoDe(folhaCel.dataset.ficha)] || {})[folhaCel.dataset.ficha]);
    if (f) { const h = listaRolarCel(f); if (l._h !== h) { l._h = h; l.innerHTML = h; } }
  }

  function blocoCondicoes(f) {
    const minhas = condicoesDa(f);
    const livres = condLivres(f);
    const temBase = baseCondicoes().length;
    const quantas = minhas.length + livres.length;
    return `
      <div class="fi-cartao fi-bloco fi-condicoes">
        <h2 class="fi-cartao-tit">🌀 Condições
          <span class="fi-cartao-nota">${quantas ? quantas + ' agora' : 'nenhuma agora'}${
            temBase ? ' · ' + temBase + ' na lista do livro (p. 394)' : ''}</span>
          <span class="fi-pod-botoes">
            ${quantas ? `<button type="button" class="fi-add fi-add--menor" data-acao="limpa-condicoes"
                    title="Tirar todas — é o que acontece no fim da cena">🧹 Fim da cena</button>` : ''}
            <button type="button" class="fi-add fi-add--menor" data-acao="add-livre" data-tipo="sustentada"
                    title="Uma habilidade sustentada: 1 PM de ação livre no início de cada turno seu (p. 227)"
              >✋ Sustentada</button>
            <button type="button" class="fi-add fi-add--menor" data-acao="add-livre" data-tipo="outros"
                    title="Uma linha em branco, para o que não está na lista do livro">✎ Outros</button>
            <button type="button" class="fi-add fi-add--menor" data-acao="add-condicao" ${temBase ? '' : 'disabled'}
                    >＋ Condição</button>
          </span>
        </h2>
        <div class="fi-cond-fila">
          ${minhas.length ? minhas.map(etiquetaCond).join('')
            : '<span class="fi-cond-nenhuma">Nenhuma condição do livro agora. O <strong>＋ Condição</strong> abre a lista.</span>'}
        </div>
        ${livres.length ? `<ul class="fi-condl-lista">${livres.map(linhaCondLivre).join('')}</ul>` : ''}
        <p class="fi-conta fi-condl-conta" data-der="sustconta"
           ${contaSustentadas(f) ? '' : 'hidden'}>${contaSustentadas(f)}</p>
        <label class="fi-cond-auto" title="Ligado: os −2/−5 das condições do livro entram sozinhos na Defesa, nas perícias e nos ataques. Desligado: a ficha só mostra, e a conta é sua.">
          <input type="checkbox" data-acao="cond-auto" ${condAutoLigada(f) ? 'checked' : ''}>
          ⚙ Aplicar os −X das condições nas contas</label>
        ${condAutoLigada(f) ? blocoPenCond(f) : ''}
        <p class="fi-nota">Passe o mouse (ou toque) numa etiqueta para ler o texto inteiro do livro.
          ${condAutoLigada(f)
            ? 'Com o ⚙ ligado, cada efeito conta <strong>uma vez só</strong>, pelo maior — condições de mesmo efeito <em>não se somam</em> ("desprevenido e vulnerável sofre –5 na Defesa, não –7", p. 394). Ficam por sua conta o que não é número fixo: Caído na Defesa, falha automática em Reflexos do Indefeso, deslocamento e ações perdidas.'
            : '<strong>A ficha mostra, não aplica</strong>: os −2 e os −5 continuam por sua conta, porque condições de mesmo efeito <em>não se somam</em> — "um personagem desprevenido e vulnerável sofre –5 na Defesa, não –7" (p. 394). Ligue o ⚙ acima para a ficha fazer a conta.'}
          No fim da cena, todas terminam, a menos que a condição diga o contrário.</p>
      </div>`;
  }

  // ── 🔆 EFEITOS EM ÁREA (30/09/2026) ──────────────────────────────
  //  O "lembrete guiado": os efeitos de área que miram ESTA ficha, vindos
  //  do js/efeitos-area.js (que cuida da mesa e da autoria). Aliado → o
  //  bônus; inimigo → o efeito contrário. A ficha MOSTRA; os números o
  //  jogador aplica com os Atributos Temporários e as Fontes de Defesa.
  function efeitosDaFicha(f) {
    return (window.GA_EfeitosArea && window.GA_EfeitosArea.paraFicha)
      ? window.GA_EfeitosArea.paraFicha(f) : [];
  }
  //  Ao PUXAR um efeito de área para o ⚡ painel: um palpite do valor, lido
  //  do texto do livro ("−3 em perícias", "+2 Defesa"). Só o primeiro
  //  número com sinal; 0 quando não há um claro — o jogador corrige.
  function valorDoTextoDeArea(txt) {
    const m = String(txt || '').match(/[−–+\-]\s?\d+/);  // aceita o traço tipográfico e o en-dash
    if (!m) return 0;
    const n = parseInt(m[0].replace(/[−–]/, '-').replace(/\s/g, ''), 10);
    return isFinite(n) ? n : 0;
  }
  //  A duração em texto ("5 rodadas", "sustentada", "1 dia") vira um balde
  //  do painel; na dúvida, cena — o padrão do livro (p. 228).
  function duracaoDeArea(txt) {
    const s = semAcento(String(txt || '').toLowerCase());
    if (/rodada/.test(s)) return 'rodadas';
    if (/\bdia/.test(s)) return 'dia';
    if (/permanente/.test(s)) return 'permanente';
    if (/sustentad/.test(s)) return 'outro';
    return 'cena';
  }
  function blocoEfeitosArea(f) {
    const lista = efeitosDaFicha(f);
    const s = salaAtual();
    // sem mesa e sem efeito nenhum, não polui a folha solo
    if (!lista.length && !(s && s.souMembro)) return '';
    const souMestre = !!(window.GA_Mesa && window.GA_Mesa.souMestre && window.GA_Mesa.souMestre());
    const cards = lista.map(e => {
      const inimigo = e.rel === 'inimigo';
      const podeTirar = e.souAutor || souMestre;
      const jaNoPainel = (f.efeitosEmJogo || []).some(x => x.deArea === e.id);
      return `
        <li class="fi-ea${inimigo ? ' fi-ea--inimigo' : ''}">
          <div class="fi-ea-topo">
            <span class="fi-ea-nome">🔆 <span class="${inimigo ? 'ga-brilho-ruim' : 'ga-brilho-bom'}">${esc(e.nome)}</span></span>
            ${e.de ? `<span class="fi-ea-de">de ${esc(e.de)}</span>` : ''}
            <span class="fi-ea-rel">${inimigo ? '⚔ contra você' : '🛡 em você'}</span>
            ${jaNoPainel
              ? `<span class="fi-ea-nopainel" title="Já está no seu ⚡ painel «O que está me afetando agora» — ajuste o valor e o ∑ por lá">⚡ no painel</span>`
              : `<button type="button" class="fi-mini fi-ea-puxar" data-acao="efeito-puxar" data-id="${esc(e.id)}"
                      title="Trazer para o ⚡ painel «O que está me afetando agora»: lá você escreve de quanto é e liga o ∑ para somar no total (até lá, é só lembrete)">⚡ Somar no painel</button>`}
            ${podeTirar ? `<button type="button" class="fi-mini fi-mini--x" data-acao="efeito-remover" data-id="${esc(e.id)}"
                    title="Encerrar este efeito para todos">✕</button>` : ''}
          </div>
          ${e.texto ? `<p class="fi-ea-txt">${esc(e.texto)}</p>`
            : `<p class="fi-ea-txt fi-ea-txt--vazio">${inimigo ? '(sem efeito contrário descrito)' : '(sem bônus descrito)'}</p>`}
          ${e.porTurno ? `<p class="fi-ea-turno${e.porTurnoTipo === 'cura' ? ' fi-ea-turno--cura' : ' fi-ea-turno--dano'}">${e.porTurnoTipo === 'cura' ? '💚 cura' : '💥 dano'} ${esc(e.porTurno)} por turno
                  <em>— role no aviso de início do seu turno</em></p>` : ''}
          ${e.duracao ? `<p class="fi-ea-dur">⏱ ${esc(e.duracao)}</p>` : ''}
        </li>`;
    }).join('');
    return `
      <div class="fi-cartao fi-bloco fi-efeitos-area">
        <h2 class="fi-cartao-tit">🔆 Efeitos em área
          <span class="fi-cartao-nota">${lista.length ? lista.length + ' sobre você' : 'nenhum sobre você agora'}</span>
          <span class="fi-pod-botoes">
            <button type="button" class="fi-add fi-add--menor" data-acao="efeito-criar"
                    title="Lançar um efeito em área (magia/poder) e marcar quem está nele — aliados e inimigos">🔆 Lançar efeito</button>
          </span>
        </h2>
        ${lista.length ? `<ul class="fi-ea-lista">${cards}</ul>`
          : '<p class="fi-nota">Nenhum efeito em área sobre você agora. Quando alguém (você inclusive) lançar um e marcar você, ele aparece aqui.</p>'}
        <p class="fi-nota">A ficha <strong>mostra, não aplica</strong>: some os bônus com os <strong>Atributos temporários</strong>
          e as <strong>Fontes de Defesa</strong> ali em cima. As partes <em>por turno</em> (cura, dano) reaparecem no aviso de
          início do seu turno.</p>
      </div>`;
  }

  // ── RESISTÊNCIAS, RD E IMUNIDADES (Tormenta 20, p. 229) ──────────
  //  Três coisas, e a mesa vive confundindo as duas primeiras. Aqui
  //  cada uma tem a sua lista e a sua frase, com as palavras do livro:
  //   • resistência entra no TESTE (Fortitude, Reflexos ou Vontade);
  //   • a RD entra no DANO — em todo dano, se não disser de qual;
  //   • imunidade: nem uma coisa nem outra, aquilo não o atinge.
  const APARAM = [
    { campo: 'resistencias', titulo: '🜂 Resistências', icone: '🜂',
      dica: 'Resistência a magia +2, a veneno +5… é BÔNUS no teste de Fortitude, Reflexos ou Vontade contra aquele efeito — não tira dano',
      phValor: '+2', titValor: 'Bônus no teste de resistência contra este efeito',
      phDo: 'magia, veneno, medo, fogo…', comValor: true },
    { campo: 'reducoes', titulo: '🛡 Redução de dano', icone: '🛡',
      dica: 'RD 5 ignora 5 de TODO dano que você sofre — corte, fogo, psíquico, magia… Só vale para um tipo quando diz qual ("redução de fogo 10"). Dá para ter várias',
      phValor: '5', titValor: 'Quanto de dano ignora',
      phDo: 'Geral', comValor: true },
    { campo: 'imunidades', titulo: '🚫 Imunidades', icone: '🚫',
      dica: 'Nenhuma consequência direta daquilo: um tipo de dano, uma condição, um efeito — veneno, medo, sono…',
      phValor: '', phDo: 'veneno, doenças, medo…', comValor: false },
  ];

  function linhaApara(f, bloco, x, i) {
    return `
      <li class="fi-apara">
        ${bloco.comValor
          ? `<input class="fi-num fi-num--mini" type="text" inputmode="numeric" value="${esc(x.valor)}"
                   data-campo="${bloco.campo}.${i}.valor" placeholder="${bloco.phValor}" title="${esc(bloco.titValor)}">`
          : `<span class="fi-apara-icone" aria-hidden="true">${bloco.icone}</span>`}
        <input class="fi-txt" type="text" value="${esc(x.do_)}" data-campo="${bloco.campo}.${i}.do_"
               placeholder="${esc(bloco.phDo)}" autocomplete="off">
        <span class="fi-apara-ordem">
          ${setasDeOrdem('apara', i, i, (f[bloco.campo] || []).length, x.do_ || 'esta linha',
                         ' data-campo="' + bloco.campo + '"')}
        </span>
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-apara"
                data-campo="${bloco.campo}" data-i="${i}" title="Tirar esta linha">✕</button>
        <input class="fi-txt fi-txt--obs" type="text" value="${esc(x.obs)}" data-campo="${bloco.campo}.${i}.obs"
               placeholder="de onde vem, quando vale…" autocomplete="off">
        ${bloco.campo === 'reducoes' && (regra(f, 'rdCombinada') || x.peca) ? `<select class="fi-sel fi-sel--mini" data-campo="reducoes.${i}.peca" aria-label="De onde vem esta RD"><option value="">RD comum</option>${['armadura', 'escudo'].map(p => `<option value="${p}"${x.peca === p ? ' selected' : ''}>da ${p}</option>`.replace('da escudo', 'do escudo')).join('')}</select>` : ''}
      </li>`;
  }

  // ── ⇈ ↑ ↓: A ORDEM DE UMA LISTA ──────────────────────────────────
  //  As mesmas três setas do inventário, agora onde ele pediu em
  //  17/09/2026: "às vezes quero que o novo item que eu coloquei esteja
  //  lá em cima em vez de eu ficar escrevendo tudo para baixo".
  //  `prefixo` vira as ações <prefixo>-topo / -sobe / -desce; `i` é o
  //  índice na lista guardada e `pos`/`quantos` o lugar na lista que se
  //  VÊ (nos poderes as duas diferem: a tela agrupa, a lista é uma só).
  //  `extra` leva o que mais o clique precisa saber.
  function setasDeOrdem(prefixo, i, pos, quantos, oQue, extra) {
    const primeiro = pos === 0, ultimo = pos === quantos - 1;
    const b = (acao, seta, dica) => `<button type="button" class="fi-mini" data-acao="${prefixo}-${acao}"
            data-i="${i}"${extra || ''} ${(acao === 'desce' ? ultimo : primeiro) ? 'disabled' : ''}
            title="${dica}" aria-label="${dica} — ${esc(oQue)}">${seta}</button>`;
    return b('topo', '⇈', 'Levar para o topo') + b('sobe', '↑', 'Mover para cima') + b('desce', '↓', 'Mover para baixo');
  }

  // ═══ ⚡ O QUE ESTÁ ME AFETANDO AGORA (04/11/2026) ═════════════════════
  //  UM painel para o que a cena joga no personagem. Cada efeito: a fonte,
  //  por quanto, em quê (o alcance), por quanto tempo, com ◉ liga/desliga e
  //  ∑ somar. Padrão: só lembrete. O ∑ ligado faz a ficha aplicar o valor
  //  no total (perícia, ataque ou Defesa), e aí o número diz de onde veio.
  //  🔆 o efeito que veio de uma ÁREA liga e desliga com ela (sincronizarDeArea):
  //  a marca diz por quê — dentro, fora, ou a área acabou.
  function marcaDaArea(f, ef) {
    if (!ef.deArea || !window.GA_EfeitosArea) return '';
    const existe = !!window.GA_EfeitosArea.ativos()[ef.deArea];
    const dentro = existe && efeitosDaFicha(f).some(e => e.id === ef.deArea);
    const txt = dentro ? '🔆 na área' : existe ? '🔆 fora da área' : '🔆 a área acabou';
    const dica = dentro ? 'Você está na área deste efeito: ele fica ligado sozinho enquanto estiver'
      : existe ? 'Você saiu da área: o efeito desligou sozinho e volta a ligar se você voltar'
      : 'O efeito em área foi encerrado — pode tirar esta linha (✕)';
    return '<span class="fi-efj-area' + (dentro ? '' : ' fi-efj-area--fora') + '" title="' + esc(dica) + '">' + txt + '</span>';
  }
  function linhaEfeito(f, ef, i) {
    const opsAlc = EFEITO_ALCANCES.map(a =>
      `<option value="${a.v}"${ef.alcance === a.v ? ' selected' : ''}>${a.r}</option>`).join('');
    const opsDur = EFEITO_DURACOES.map(d =>
      `<option value="${d.v}"${ef.duracao === d.v ? ' selected' : ''}>${d.r}</option>`).join('');
    const selPer = ef.alcance === 'pericia'
      ? `<select class="fi-sel fi-sel--mini fi-efj-per" data-campo="efeitosEmJogo.${i}.pericia" aria-label="Qual perícia">
           <option value="">— qual perícia? —</option>
           ${D.PERICIAS.filter(p => !p.multipla).map(p =>
             `<option value="${p.chave}"${ef.pericia === p.chave ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}
         </select>`
      : '';
    return `
      <li class="fi-efj-item${ef.ativo ? '' : ' fi-efj-item--off'}${ef.somar && ef.ativo ? ' fi-efj-item--soma' : ''}">
        <button type="button" class="fi-efj-ativo" data-acao="efeito-ativo" data-i="${i}" aria-pressed="${ef.ativo}"
                title="${ef.ativo ? 'Ativo — clique para desligar (guarda sem apagar)' : 'Desligado — clique para ligar'}">${ef.ativo ? '◉' : '○'}</button>
        <input class="fi-txt fi-efj-fonte" type="text" value="${esc(ef.fonte)}" data-campo="efeitosEmJogo.${i}.fonte"
               placeholder="Oração (criatura), Heroísmo, estátua da praça…" autocomplete="off">
        ${marcaDaArea(f, ef)}
        <input class="fi-num fi-num--mini fi-efj-valor" type="number" value="${ef.valor}" data-campo="efeitosEmJogo.${i}.valor"
               title="Quanto soma (+) ou tira (−). Só entra na conta com o ∑ ligado.">
        <select class="fi-sel fi-sel--mini fi-efj-alc" data-campo="efeitosEmJogo.${i}.alcance" aria-label="Em que o efeito pega">${opsAlc}</select>
        ${selPer}
        <select class="fi-sel fi-sel--mini fi-efj-dur" data-campo="efeitosEmJogo.${i}.duracao" aria-label="Duração">${opsDur}</select>
        <button type="button" class="fi-mini fi-efj-somar${ef.somar ? ' fi-mini--on' : ''}" data-acao="efeito-somar" data-i="${i}" aria-pressed="${ef.somar}"
                title="${ef.somar ? 'A ficha SOMA este valor no total — clique para virar só lembrete' : 'Só lembrete (não muda os números) — clique para a ficha somar no total'}">∑</button>
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-efeito" data-i="${i}" title="Tirar este efeito">✕</button>
      </li>`;
  }

  function blocoEfeitosEmJogo(f) {
    const lista = f.efeitosEmJogo || [];
    const ativos = lista.filter(ef => ef.ativo).length;
    return `
      <div class="fi-cartao fi-bloco fi-efj">
        <h2 class="fi-cartao-tit">⚡ O que está me afetando agora${ativos ? ' <span class="fi-efj-cont">' + ativos + '</span>' : ''}
          <span class="fi-cartao-nota">a Oração da criatura, o Heroísmo, a estátua… — escreva uma vez, não em cada perícia</span>
        </h2>
        <ul class="fi-efj-lista">
          ${lista.length ? lista.map((ef, i) => linhaEfeito(f, ef, i)).join('')
            : '<li class="fi-atq-vazio">Nada te afetando agora.</li>'}
        </ul>
        <div class="fi-efj-botoes">
          <button type="button" class="fi-add fi-add--menor" data-acao="add-efeito">＋ Acrescentar efeito</button>
          ${lista.some(ef => ef.duracao === 'cena') ? `<button type="button" class="fi-mini fi-efj-limpar" data-acao="limpar-cena"
                  title="Tirar da lista todos os efeitos de duração «Cena» — o fim da luta. Os de 1 dia, rodadas e permanente ficam.">🧹 Limpar os de Cena</button>` : ''}
        </div>
        <p class="fi-nota">Cada efeito diz a <strong>fonte</strong>, por <strong>quanto</strong>, em <strong>quê</strong>
          (perícias, ataque e dano, Defesa, ou uma perícia) e por quanto <strong>tempo</strong>. Por padrão é só
          <strong>lembrete</strong> — a ficha mostra, você aplica. Ligue o <strong>∑</strong> de um efeito e a ficha
          <strong>soma</strong> o valor no total, e aí o número da perícia (ou do ataque, ou da Defesa) já passa a
          dizer de onde veio. O <strong>◉</strong> liga e desliga sem apagar; no fim da cena, o
          <strong>🧹 Limpar os de Cena</strong> tira de uma vez os que duram só a luta.</p>
      </div>`;
  }

  //  A imunidade é só uma PALAVRA (veneno, medo, sono…): vira uma PÍLULA que
  //  quebra em linha, não uma linha inteira com valor, observação e setas.
  //  Um nível 20 pode ter dez — dez pílulas cabem em duas ou três linhas, dez
  //  linhas inteiras são uma parede. (Resistência e RD seguem em linha: têm
  //  valor e observação que importam.) A observação não aparece na pílula: o
  //  dado fica no modelo (não se perde) e volta como dica do mouse.
  function linhaImune(f, b, x, i) {
    return `
      <li class="fi-imune"${x.obs ? ' title="' + esc(x.obs) + '"' : ''}>
        <input class="fi-imune-txt" type="text" value="${esc(x.do_)}" data-campo="${b.campo}.${i}.do_"
               placeholder="${esc(b.phDo)}" autocomplete="off" aria-label="Imunidade">
        <button type="button" class="fi-imune-x" data-acao="tira-apara"
                data-campo="${b.campo}" data-i="${i}" aria-label="Tirar esta imunidade" title="Tirar">✕</button>
      </li>`;
  }

  function blocoApara(f) {
    const cartoes = APARAM.map(b => {
      const lista = f[b.campo] || [];
      const corpo = !b.comValor
        ? `<ul class="fi-imune-lista">
             ${lista.map((x, i) => linhaImune(f, b, x, i)).join('')}
             <li class="fi-imune-add"><button type="button" class="fi-add fi-add--menor"
                   data-acao="add-apara" data-campo="${b.campo}">＋ Imunidade</button></li>
           </ul>`
        : `<ul class="fi-apara-lista">
             ${lista.length ? lista.map((x, i) => linhaApara(f, b, x, i)).join('')
               : '<li class="fi-atq-vazio">Nada por enquanto.</li>'}
           </ul>
           <button type="button" class="fi-add fi-add--menor" data-acao="add-apara"
                   data-campo="${b.campo}">＋ Acrescentar</button>
           ${b.campo === 'reducoes' && autoDe(f, 'rd').length ? `<p class="fi-conta fi-auto-conta">⚡ Dos poderes: ${autoDe(f, 'rd').map(x => 'RD ' + x.v + ' (' + esc(x.nome) + ')').join(' · ')} — contada como uma linha geral.</p>` : ''}
           ${b.campo === 'reducoes' && regra(f, 'rdCombinada') && lista.length ? `<p class="fi-conta">🛡 RD combinada: <strong>${rdTotal(f).v}</strong>${rdTotal(f).t ? ' (' + esc(rdTotal(f).t) + ')' : ' — marque as linhas da armadura e do escudo'}</p>` : ''}`;
      return `
        <div class="fi-apara-grupo${b.comValor ? '' : ' fi-apara-grupo--imune'}">
          <h3 class="fi-apara-tit">${b.titulo}
            <span class="fi-apara-dica">${esc(b.dica)}</span></h3>
          ${corpo}
        </div>`;
    }).join('');

    return `
      <div class="fi-cartao fi-bloco fi-aparas">
        <h2 class="fi-cartao-tit">🛡 Resistências, RD e imunidades
          <span class="fi-cartao-nota">três coisas diferentes (Tormenta 20, p. 229)</span>
        </h2>
        <div class="fi-apara-grade">${cartoes}</div>
        <label class="fi-campo fi-campo--largo fi-prof">
          <span class="fi-rot">🎓 Proficiências</span>
          <input class="fi-txt" type="text" value="${esc(f.proficiencias)}" data-campo="proficiencias"
                 placeholder="armas simples, armaduras leves, escudos…" autocomplete="off">
        </label>
        <p class="fi-nota"><strong>Resistência entra no teste; RD entra no dano.</strong> Com resistência a
          fogo +5, você soma +5 no Fortitude, Reflexos ou Vontade que rolar para resistir a um efeito de fogo —
          são as perícias com o selo <strong>resistência</strong>, lá em cima. Com RD 5, sem dizer de quê, você
          ignora 5 de <em>qualquer</em> dano que sofrer; <em>redução de fogo 10</em> vale só para fogo, e
          <em>RD 10/mágico</em> vale para tudo, menos o dano mágico. Imunidade: você não sofre nenhuma
          consequência <em>direta</em> daquilo.</p>
      </div>`;
  }

  // ── PERÍCIAS ─────────────────────────────────────────────────────
  // ══ A CLASSE INICIAL (p. 35) ═════════════════════════════════════
  //  Pedido dele em 01/11/2026: "poder escolher a classe inicial, para
  //  receber as perícias iniciais, proficiência, vida inicial…".
  //  PV e PM a ficha já dava sozinha desde sempre (pvMax/pmMax usam o
  //  pvBase da PRIMEIRA classe, que é a regra do 1º nível). O que
  //  faltava eram as perícias treinadas e as proficiências — as duas
  //  linhas que todo livro imprime em "Características de Classe" e que
  //  aqui ficavam a cargo da memória do jogador.
  //  Este painel OFERECE, não aplica: cada perícia é um botão que liga e
  //  desliga o treino de verdade na ficha, e a conta é feita em cima do
  //  que está marcado. Nada de estado paralelo — é a regra de
  //  "nada sintético na ficha": se o jogador vai mexer naquilo, aquilo
  //  mora na ficha.
  //  SÓ A PRIMEIRA CLASSE conta: "Quando você ganha o primeiro nível em
  //  uma nova classe, não ganha as perícias treinadas ou proficiências
  //  da nova classe" (p. 35). O painel só olha para f.classes[0] e diz
  //  isso com todas as letras quando há mais de uma.
  function treinada(f, k) { return !!(f.pericias[k] && f.pericias[k].treinada); }
  //  Um botão-pastilha que LIGA E DESLIGA o treino de verdade. Reusa a
  //  ação 'treinar' do cartão de Perícias — a mesma, com o mesmo
  //  redesenho —, para não haver dois caminhos de gravar a mesma coisa.
  function pastilhaPericia(f, k, marca) {
    const P = D.pericia(k);
    if (!P) return '';
    const on = treinada(f, k);
    return '<button type="button" class="fi-ci-pastilha' + (on ? ' fi-ci-pastilha--on' : '') +
      '" data-acao="treinar" data-p="' + k + '"' +
      ' aria-pressed="' + on + '"' +
      ' title="' + esc((on ? 'Treinada — clique para destreinar ' : 'Marcar ') + P.nome +
        ' como treinada. É o mesmo ✓ do cartão de Perícias.') + '">' +
      (on ? '✓ ' : '') + esc(P.nome) + (marca ? '<em>' + esc(marca) + '</em>' : '') + '</button>';
  }

  function blocoClasseInicial(f) {
    const c0 = (f.classes || [])[0];
    const C = D.classe(c0 && c0.classe);
    if (!C || !C.treino) return '';
    const t = C.treino;
    const fixas = t.fixas || [];
    const ou = t.ou || null;
    const entre = t.entre || [];

    //  O que já está marcado, de cada grupo
    const faltamFixas = fixas.filter(k => !treinada(f, k));
    const ouFeito = !ou || ou.some(k => treinada(f, k));
    //  as escolhidas: as da lista que estão treinadas e NÃO são de graça
    const degraca = fixas.concat(ou || []);
    const escolhidas = entre.filter(k => treinada(f, k) && degraca.indexOf(k) < 0);
    const faltamEscolhas = Math.max(0, (t.escolhe || 0) - escolhidas.length);
    const profPosta = String(f.proficiencias || '').trim() !== '';
    const completo = !faltamFixas.length && ouFeito && !faltamEscolhas && (profPosta || !t.prof);

    const chipsFixas = fixas.map(k => pastilhaPericia(f, k)).join('');
    const chipsOu = ou ? ou.map(k => pastilhaPericia(f, k)).join('<span class="fi-ci-ou">ou</span>') : '';
    //  A lista de escolha sem repetir o que já é de graça: o livro repete
    //  Luta e Pontaria lá dentro justamente porque quem pegou uma pode
    //  escolher a outra — então só some com a que JÁ foi pega.
    const chipsEntre = entre
      .filter(k => fixas.indexOf(k) < 0 && !(ou && treinada(f, k) && ou.indexOf(k) >= 0))
      .map(k => pastilhaPericia(f, k)).join('');

    return `
      <details class="fi-ci"${completo ? '' : ' open'}>
        <summary class="fi-ci-tit">🎓 Classe inicial <strong>${esc(C.nome)}</strong>
          <em>${completo ? 'tudo marcado' : (
            (faltamFixas.length ? faltamFixas.length + ' de graça por marcar · ' : '') +
            (ouFeito ? '' : 'falta escolher uma das duas · ') +
            (faltamEscolhas ? 'faltam ' + faltamEscolhas + ' de ' + t.escolhe : '') ||
            'falta pôr a proficiência')}</em></summary>
        <div class="fi-ci-corpo">
          ${fixas.length ? `
          <div class="fi-ci-grupo">
            <span class="fi-ci-rot">Treinadas de graça</span>
            <div class="fi-ci-chips">${chipsFixas}</div>
            ${faltamFixas.length
              ? `<button type="button" class="fi-add fi-add--menor" data-acao="treino-de-graca"
                   title="Marcar como treinadas as perícias que a classe dá sem escolha">✓ Marcar as ${faltamFixas.length}</button>`
              : ''}
          </div>` : ''}
          ${ou ? `
          <div class="fi-ci-grupo">
            <span class="fi-ci-rot">Uma destas duas</span>
            <div class="fi-ci-chips">${chipsOu}</div>
          </div>` : ''}
          ${t.escolhe ? `
          <div class="fi-ci-grupo">
            <span class="fi-ci-rot">Escolha ${t.escolhe}
              <em>${escolhidas.length} marcada${escolhidas.length === 1 ? '' : 's'}${
                faltamEscolhas ? ' · faltam ' + faltamEscolhas : ''}</em></span>
            <div class="fi-ci-chips fi-ci-chips--escolha">${chipsEntre}</div>
          </div>` : ''}
          ${t.prof ? `
          <div class="fi-ci-grupo fi-ci-grupo--prof">
            <span class="fi-ci-rot">Proficiências</span>
            <strong class="fi-ci-prof">${esc(t.prof)}</strong>
            <button type="button" class="fi-add fi-add--menor" data-acao="treino-proficiencia"
                    title="Escrever esta linha no campo 🎓 Proficiências, no cartão de Perícias">
              ${profPosta ? '↻ Reescrever no campo' : '＋ Pôr no campo'}</button>
          </div>` : ''}
          ${t.nota ? `<p class="fi-nota">O livro acrescenta: <strong>${esc(t.nota)}</strong>.</p>` : ''}
          <p class="fi-nota">${f.classes.length > 1
            ? 'Você tem mais de uma classe, e só a <strong>primeira</strong> dá perícias e proficiências: ' +
              '<em>"quando você ganha o primeiro nível em uma nova classe, não ganha as perícias treinadas ou ' +
              'proficiências da nova classe"</em> (p. 35). Por isso este painel só olha para ' +
              '<strong>' + esc(C.nome) + '</strong>.'
            : 'Todo personagem já sabe usar <strong>armas simples e armaduras leves</strong> — a linha acima é o ' +
              'que a classe acrescenta (p. 142 e 152). A conta do PV e do PM iniciais a ficha já faz sozinha, ' +
              'pelo nível e pela Constituição.'}
            Raça, origem e poderes também treinam perícias, e essas entram por fora desta conta.</p>
        </div>
      </details>`;
  }

  // ══ O CAMINHO DO ARCANISTA (p. 37) ═══════════════════════════════
  //  Pedido dele em 01/11/2026: "poder escolher os caminhos do Arcanista
  //  e fazer as coisas automáticas". O seletor fica na LINHA da classe,
  //  colado no nível, porque é ali que se diz o que o personagem é; o que
  //  o Caminho FAZ fica no painel abaixo das classes.
  //  Só o arcanista tem Caminho a escolher. O Necromante, que é variante
  //  dele, não tem: "Seu atributo-chave para magias é Inteligência"
  //  (Heróis de Arton, p. 35), e já está na tabela das classes.
  function ehArcanista(c) { return c && c.classe === 'arcanista'; }
  //  A linhagem escrita à mão: casa pela chave, pelo nome ou pelo nome
  //  sem acento — o campo é texto livre com datalist, e o datalist
  //  oferece o NOME ("Dracônica"), não a chave. Procurar só pela chave
  //  fazia a herança básica nunca aparecer para quem clicava na
  //  sugestão. O que não casa com nenhuma das três fica como está: é a
  //  porta para uma linhagem que os livros desta casa não imprimem.
  function linhagemDe(txt) {
    const k = semAcento(String(txt || '').trim());
    if (!k) return null;
    return (D.LINHAGENS || []).find(l => l.chave === k || semAcento(l.nome) === k) || null;
  }
  function seletorCaminho(f, c, i) {
    if (!ehArcanista(c)) return '';
    const ops = '<option value="">— Caminho —</option>' + D.CAMINHOS.map(k =>
      `<option value="${k.chave}" ${k.chave === c.caminho ? 'selected' : ''}>${esc(k.nome)}</option>`).join('');
    return `<select class="fi-sel fi-sel--caminho${c.caminho ? '' : ' fi-sel--pedindo'}"
              data-campo="classes.${i}.caminho"
              title="O Caminho do Arcanista (p. 37): Bruxo e Mago lançam com Inteligência, Feiticeiro com Carisma. Ele decide o atributo que entra no seu PM e na CD das suas magias, e quantas magias você conhece.">${ops}</select>`;
  }

  //  As linhas de arcanista desta ficha (com nível), na ordem em que estão.
  function linhasDeArcanista(f) {
    return (f.classes || []).map((c, i) => ({ c: c, i: i }))
      .filter(x => ehArcanista(x.c) && (x.c.nivel > 0));
  }

  //  O painel: um por linha de arcanista. Diz o que o Caminho dá, com os
  //  números desta ficha já feitos — e PERGUNTA, quando ainda não foi
  //  escolhido, porque sem Caminho o atributo-chave é um chute.
  function blocoCaminho(f) {
    const linhas = linhasDeArcanista(f);
    if (!linhas.length) return '';
    return datalistLinhagens() + linhas.map(x => painelCaminho(f, x.c, x.i)).join('');
  }

  function painelCaminho(f, c, i) {
    const cam = D.caminho(c.caminho);
    if (!cam) {
      return `
        <p class="fi-nota fi-nota--pedindo">🜚 <strong>Escolha o Caminho do Arcanista</strong> ali em cima, no menu
          ao lado do nível. Ele decide o atributo-chave (Bruxo e Mago, Inteligência; Feiticeiro, Carisma), e esse
          atributo é o que soma no seu <strong>total de PM</strong> e o que dá a <strong>CD das suas magias</strong>.
          Sem ele, a ficha usa o atributo do campo <em>Atributo das duas CDs</em> — que pode não ser o seu.
          <em>(Tormenta 20, p. 37. "Uma vez feita, essa escolha não pode ser mudada.")</em></p>`;
    }
    const n = c.nivel || 0;
    const m = D.magiasDoArcanista(cam.chave, n);
    const circ = D.circulosDoArcanista(n);
    const vAtr = atr(f, cam.atr);
    const naFicha = (f.magias || []).length;
    const bateCd = f.cdAtributo === cam.atr;

    // O foco do bruxo e o grimório do mago: "RD 10 e PV iguais à metade
    // dos seus" — a metade do PV MÁXIMO, que é o que a ficha sabe.
    const item = cam.item
      ? `<li><strong>${esc(cam.item.charAt(0).toUpperCase() + cam.item.slice(1))}:</strong>
           RD 10 e <strong>${Math.floor(pvMax(f) / 2)} PV</strong>
           <em>(metade dos seus ${pvMax(f)})</em>. Destruído, você fica atordoado por uma rodada;
           danificado, volta inteiro quando você recuperar PM.</li>`
      : '';

    // A linhagem, só do feiticeiro. Texto livre com sugestão: as três do
    // livro básico são as únicas impressas nos livros desta casa.
    const linha = linhagemDe(c.linhagem);
    const linhagem = cam.chave !== 'feiticeiro' ? '' : `
      <li class="fi-cam-linhagem">
        <strong>Linhagem sobrenatural:</strong>
        <input class="fi-txt fi-txt--linhagem" type="text" value="${esc(c.linhagem)}"
               list="fiLinhagens" data-campo="classes.${i}.linhagem" autocomplete="off"
               placeholder="dracônica, feérica, rubra, abençoada…"
               title="A linhagem de que vem o seu sangue (p. 39). Você recebe a herança básica dela; as outras duas vêm pelos poderes Herança Aprimorada (6º) e Herança Superior (11º).">
        ${linha ? `<span class="fi-cam-heranca"><em>${esc(linha.sangue)}</em>
            <strong>Herança básica.</strong> ${esc(linha.basica)}
            ${linha.pvCarisma ? `<span class="fi-cam-conta">São <strong>${sinal(atr(f, 'car'))} PV</strong>
              (o seu Carisma) nos pontos de vida iniciais — ponha em <strong>＋ PV máximo</strong>, no cartão
              Vida &amp; Mana, que é o campo do que vem de fora da classe.</span>` : ''}</span>`
          : '<span class="fi-cam-heranca fi-cam-heranca--vazia">Escreva a linhagem e a herança básica dela aparece aqui. As impressas nos livros daqui são quatro: <strong>Dracônica</strong>, <strong>Feérica</strong> e <strong>Rubra</strong> (básico) e <strong>Abençoada</strong> (Deuses de Arton).</span>'}
      </li>`;

    return `
      <div class="fi-caminho">
        <h3 class="fi-caminho-tit">🜚 Caminho do Arcanista <strong>${esc(cam.nome)}</strong>
          <em>arcanista de ${n}º nível</em></h3>
        <ul class="fi-caminho-lista">
          <li><strong>Atributo-chave:</strong> ${esc(nomeAtr(cam.atr))} <strong>${sinal(vAtr)}</strong> —
            soma no seu <strong>total de PM</strong> e é a <strong>CD das suas magias</strong>.
            ${bateCd ? '' : `<span class="fi-cam-aviso">⚠ o campo <em>Atributo das duas CDs</em> desta ficha está em
              <strong>${esc(nomeAtr(f.cdAtributo))}</strong>. O PM já usa o atributo do Caminho (${esc(nomeAtr(cam.atr))}), mas a
              CD não: a ficha guarda um atributo de CD só, e com duas classes conjuradoras cada uma tem o seu.
              <button type="button" class="fi-mini fi-mini--ok" data-acao="cd-do-caminho" data-i="${i}"
                      title="Pôr ${esc(nomeAtr(cam.atr))} no campo «Atributo das duas CDs»">usar ${esc(nomeAtr(cam.atr))}</button></span>`}</li>
          <li><strong>Círculos:</strong> você lança até o <strong>${circ}º círculo</strong>
            <em>(1º no 1º nível, e um a mais a cada quatro: 5º, 9º, 13º, 17º)</em>.</li>
          <li><strong>Magias conhecidas:</strong> <strong>${m.total}</strong> —
            ${m.base} no 1º nível${m.ganhas ? ` + ${m.ganhas} por nível${cam.soImpar ? ' ímpar' : ''}` : ''}${
              m.porCirculo ? ` + ${m.porCirculo} por círculo novo` : ''}.
            <em>Esta ficha tem ${naFicha} no cartão ✦ Magias</em>${
              naFicha === m.total ? ' — bate.' : '.'}
            <span class="fi-cam-ressalva">A conta é a da classe: magia que vem de <strong>poder</strong>
              (Conhecimento Mágico dá duas de cada vez), de raça, de origem ou de item entra por fora.</span></li>
          ${item}
          ${linhagem}
        </ul>
        <details class="fi-caminho-livro">
          <summary>📖 O que o livro diz do ${esc(cam.nome)}</summary>
          <p>${esc(cam.texto)}</p>
          ${linha ? `<p><strong>${esc(linha.nome)} — aprimorada.</strong> ${esc(linha.aprimorada)}</p>
            <p><strong>${esc(linha.nome)} — superior.</strong> ${esc(linha.superior)}</p>` : ''}
          <p class="fi-nota">Tormenta 20, p. 37${cam.chave === 'feiticeiro' ? ' e 39' : ''}.</p>
        </details>
      </div>`;
  }

  //  O datalist das linhagens — um só na página, como o dos ofícios.
  function datalistLinhagens() {
    return '<datalist id="fiLinhagens">' +
      D.LINHAGENS.map(l => `<option value="${esc(l.nome)}">`).join('') + '</datalist>';
  }

  // ══ O QUE O TAMANHO FAZ (Tabela 1-21, p. 107) ════════════════════
  //  A linha de baixo do seletor de Tamanho. Em Médio ela não aparece:
  //  "Criaturas Médias não recebem modificadores por tamanho", e uma
  //  linha de "nada muda" em toda ficha do site é ruído.
  function notaDoTamanho(f) {
    const t = tamMod(f);
    const nada = !t.furtividade && !t.manobras && !t.passoArma;
    if (nada) return '';
    const pericia = D.pericia(D.PERICIA_DO_TAMANHO);
    const luta = D.pericia(D.PERICIA_DA_MANOBRA);
    //  O bônus contado duas vezes: quem compensava o tamanho à mão no
    //  "outros" da Furtividade agora soma dobrado. É o único jeito de
    //  isto dar número errado, então a ficha procura o caso e avisa.
    const naMao = ((f.pericias[D.PERICIA_DO_TAMANHO] || {}).outros) || 0;
    const dobrado = naMao !== 0 && naMao === t.furtividade;
    return `
      <p class="fi-nota fi-nota--tamanho">📐 <strong>${esc(f.tamanho)}</strong>
        <em>(${esc(t.exemplos)})</em> —
        ${t.furtividade ? `<strong>${sinal(t.furtividade)} em ${esc(pericia.nome)}</strong>,
          já somado na perícia; ` : ''}
        ${t.manobras ? `<strong>${sinal(t.manobras)} em manobras de combate</strong>
          (${esc(D.MANOBRAS.join(', '))}) — some na sua rolagem de ${esc(luta.nome)} quando a jogada é uma manobra, não no ataque comum; ` : ''}
        ocupa <strong>${esc(t.espaco)}</strong> (${t.quadrados === '1×1' ? 'um quadrado' :
          esc(t.quadrados) + ' quadrados'}), que é também o seu alcance natural${
          t.passoArma ? `; usa <strong>armas ${esc(t.arma)}</strong>, de
          <strong>${sinal(t.passoArma)} passo${Math.abs(t.passoArma) === 1 ? '' : 's'} de dano</strong> —
          este não entra sozinho, porque depende da arma que está na sua mão (empunhar uma de outra categoria
          dá −5 no ataque em vez de passo). Ponha o número no campo <em>⇅</em> do ataque` : ''}.
        <em>Tabela 1-21, p. 107.</em>
        ${dobrado ? `<span class="fi-cam-aviso">⚠ a Furtividade desta ficha tem <strong>${sinal(naMao)}</strong>
          em «outros», que é exatamente o seu bônus de tamanho — pode estar contado duas vezes agora que a ficha
          soma sozinha. <button type="button" class="fi-mini fi-mini--ok" data-acao="zera-furt-tamanho"
            title="Zerar o «outros» da ${esc(pericia.nome)}">zerar o «outros»</button></span>` : ''}</p>`;
  }

  //  `f` é opcional: só o selo de TAMANHO precisa da ficha, e ele só
  //  aparece na perícia que a Tabela 1-21 nomeia. Um número que aparece
  //  na perícia sem nada explicando é a pior saída possível — por isso o
  //  modificador automático vem com etiqueta.
  function marcasDe(p, f) {
    const tam = (f && p.chave === D.PERICIA_DO_TAMANHO) ? modFurtividade(f) : 0;
    return (p.resist   ? '<span class="fi-selo fi-selo--res" title="Teste de resistência">resistência</span>' : '') +
           (p.ataque   ? '<span class="fi-selo fi-selo--atq" title="Teste de ataque ' + esc(p.ataque) + '">ataque</span>' : '') +
           (p.treinada ? '<span class="fi-selo" title="Só pode ser usada se você for treinado nela">só treinada</span>' : '') +
           (p.armadura ? '<span class="fi-selo fi-selo--arm" title="Sofre a penalidade de armadura">armadura</span>' : '') +
           (tam ? '<span class="fi-selo fi-selo--tam" title="' +
             esc('Modificador de tamanho: ' + f.tamanho + ' dá ' + sinal(tam) + ' em ' + p.nome +
                 ' (Tabela 1-21, p. 107). Já está somado no número ao lado.') +
             '">tamanho ' + sinal(tam) + '</span>' : '');
  }

  //  O ✊ da linha de Luta: o TESTE DE MANOBRA. "Uma manobra é um ataque
  //  corpo a corpo para fazer algo diferente de causar dano… Faça um teste
  //  de manobra (um teste de ataque corpo a corpo) oposto com a criatura"
  //  (p. 234) — por isso ele rola Luta, e não um valor próprio. O que o
  //  botão acrescenta é o modificador de TAMANHO, que entra na manobra e
  //  não no ataque comum (Tabela 1-21, p. 107).
  //  Ele aparece SEMPRE, mesmo em Médio (modificador 0): a manobra é uma
  //  rolagem com nome próprio na mesa, e esconder o botão de quem é Médio
  //  seria esconder a regra de quase todo mundo.
  function botaoManobra(f, p) {
    if (p.chave !== D.PERICIA_DA_MANOBRA) return '';
    const m = modManobra(f), v = valorManobra(f);
    return `<button type="button" class="fi-mini fi-per-manobra${m ? ' fi-per-manobra--mod' : ''}"
              data-acao="rolar-manobra"
              title="${esc('Rolar um teste de MANOBRA: 1d20 ' + sinal(v) + ' (Luta ' +
                sinal(valorPericia(f, D.PERICIA_DA_MANOBRA)) + (m ? ', tamanho ' + sinal(m) : '') +
                '). É o teste oposto de ' + D.MANOBRAS.join(', ') + ' — p. 234.')}"
              >✊ ${sinal(v)}</button>`;
  }
  function botaoTreinar(marcada, attrs) {
    return `<button type="button" class="fi-per-check" ${attrs}
              title="${marcada ? 'Treinada — clique para destreinar' : 'Marcar como treinada'}"
              aria-pressed="${marcada}">${marcada ? '✓' : ''}</button>`;
  }

  function blocoPericias(f) {
    const n = nivel(f);
    const L = lesoes(f);
    const linhas = D.PERICIAS.map(p => {
      // Ofício não é UMA perícia: no lugar dela entram as especialidades
      // que este personagem tem (p. 121). Ver linhasOficio().
      if (p.multipla) return linhasOficio(f, p);
      const e = f.pericias[p.chave];
      const v = valorPericia(f, p.chave);
      const bEfj = bonusEmJogo(f, 'pericia', p.chave) || penCondPericia(f, p, e).v;   // modificada por efeito em jogo ou condição?
      //  O botão de rolar virou DOIS — o nome e o número —, com o
      //  seletor de atributo entre eles, onde antes ficava o "DES"
      //  escrito. Um <select> dentro de um <button> não abre (e o
      //  clique cairia no botão), então o botão teve de se partir; os
      //  dois rolam a mesma perícia, e a linha continua igual na tela.
      return `
        <li class="fi-per ${e.treinada ? 'fi-per--treinada' : ''}" data-busca="${esc(semAcento(p.nome))}">
          ${botaoTreinar(e.treinada, 'data-acao="treinar" data-p="' + p.chave + '"')}
          <button type="button" class="fi-per-rolar fi-per-rolar--nome" data-acao="rolar-pericia" data-p="${p.chave}"
                  title="Rolar 1d20 ${sinal(v)} de ${esc(p.nome)}">
            <span class="fi-per-nome">${esc(p.nome)}</span>
          </button>
          ${seletorAtr('pericias.' + p.chave + '.atr', atrPericia(p, e), p.atr,
            'Qual atributo entra em ' + p.nome + '. Pelo livro é ' + nomeAtr(p.atr) +
            ' (Tabela 2-1, p. 115); se um poder, um item ou uma classe sua mandar outro, escolha aqui — muda só esta perícia.')}
          <button type="button" class="fi-per-rolar fi-per-rolar--val" data-acao="rolar-pericia" data-p="${p.chave}"
                  title="Rolar 1d20 ${sinal(v)} de ${esc(p.nome)}">
            <span class="fi-per-val${bEfj ? ' fi-per-val--efj' : ''}${brilho(efPericia(f, p, e))}" data-der="per:${p.chave}"${bEfj ? ' title="' + esc([resumoEfj(f, 'pericia', p.chave), textoPenCond(penCondPericia(f, p, e).partes)].filter(Boolean).join(' · ')) + '"' : ''}>${sinal(v)}</span>
            <span class="fi-per-dado" aria-hidden="true">🎲</span>
          </button>
          <input class="fi-num fi-num--mini" type="number" value="${e.outros}"
                 data-campo="pericias.${p.chave}.outros" title="Outros bônus nesta perícia">
          <span class="fi-per-acoes">
            <button type="button" class="fi-mini fi-per-maisbonus" data-acao="efeito-pericia" data-p="${p.chave}"
                    title="Anotar um bônus COM FONTE nesta perícia (Heroísmo, Oração da criatura…) — cria uma linha em ⚡ O que está me afetando agora, já mirada aqui"
                    aria-label="Bônus temporário em ${esc(p.nome)}">＋</button>
            ${botaoBd('pericia:' + p.chave, p.nome)}
          </span>
          <span class="fi-per-marcas">${marcasDe(p, f)}</span>
          <span class="fi-res" data-res="per:${p.chave}" hidden></span>
        </li>`;
    }).join('');

    return `
      <div class="fi-cartao fi-pericias">
        <h2 class="fi-cartao-tit">Perícias
          <span class="fi-cartao-nota">⌊nível ÷ 2⌋ + atributo + treino <span data-der="treino">${sinal(treino(n, true))}</span> − penalidade de armadura${L ? ' − <strong>' + (2 * L) + '</strong> de lesão' : ''}</span>
        </h2>
        <div class="fi-lesoes${L ? ' fi-lesoes--ativa' : ''}"
             title="Regra OPCIONAL (Heróis de Arton, p.304). Ao cair a 0 PV você ganha uma lesão; cada lesão é −2 CUMULATIVO em TODO teste de perícia — ataque e manobra inclusos, porque também são testes de perícia. Lesões curam no descanso (1 por noite). Deixe em 0 se a sua mesa não usa a regra.">
          <span class="fi-lesoes-rot">🩹 Lesões <em>opcional</em></span>
          <div class="fi-lesoes-stepper">
            <button type="button" class="fi-mini" data-acao="lesao-menos" aria-label="Menos uma lesão"${L ? '' : ' disabled'}>−</button>
            <strong class="fi-lesoes-n">${L}</strong>
            <button type="button" class="fi-mini" data-acao="lesao-mais" aria-label="Mais uma lesão">＋</button>
          </div>
          <span class="fi-lesoes-efeito">${L
            ? '−' + (2 * L) + ' em todo teste de perícia e de ataque'
            : 'cada uma: −2 em todo teste de perícia'}</span>
        </div>
        ${barraBusca('pericias', filtroPericias, 'buscar perícia (Luta, Furtividade, Ofício…)', false, false)}
        <ul class="fi-per-lista">${linhas}</ul>
        <p class="fi-busca-nada" data-busca-nada hidden>Nenhuma perícia casa a busca.</p>
        <p class="fi-nota">O <strong>🎲</strong> rola 1d20 com o bônus já somado, e a rolagem aparece na mesa.
          O ✓ marca treinada — o site não confere quantas você pode treinar, isso é escolha sua.
          As <em>só treinada</em> aparecem mesmo sem treino porque o livro proíbe o uso, não a rolagem.
          A sigla do meio é o <strong>atributo</strong>: vem o da Tabela 2-1, e você pode trocar por outro
          (usar Sabedoria em Misticismo, por exemplo). Trocado, ele fica em destaque e o nome da rolagem
          vai para a mesa com o atributo entre parênteses.
          O modificador de <strong>tamanho</strong> entra sozinho na Furtividade — com o selo
          <em>tamanho</em> dizendo quanto é (Tabela 1-21, p. 107) — e, numa <strong>manobra</strong>
          (agarrar, derrubar, desarmar, empurrar, atropelar, p. 234), soma na sua rolagem de Luta.</p>
      </div>`;
  }

  // ── OS OFÍCIOS ───────────────────────────────────────────────────
  //  "Ofício na verdade são várias perícias diferentes. Cada uma
  //  permite fabricar itens de certas categorias" (p. 121) — armeiro,
  //  artesão, alquimista, cozinheiro, alfaiate, "e você pode inventar
  //  outros". Cada linha aqui é uma perícia inteira, com o treino e o
  //  bônus dela; ser alquimista não faz de você um engenhoqueiro.
  function linhasOficio(f, p) {
    const lista = D.OFICIOS.map(o => `<option value="${esc(o.nome)}">`).join('');
    return f.oficios.map((o, i) => {
      const v = valorOficio(f, i);
      return `
        <li class="fi-per fi-per--oficio ${o.treinada ? 'fi-per--treinada' : ''}" data-busca="${esc(semAcento('oficio ' + (o.esp || '')))}">
          ${botaoTreinar(o.treinada, 'data-acao="treinar-oficio" data-i="' + i + '"')}
          <span class="fi-per-nome fi-per-nome--of">Ofício</span>
          <input class="fi-txt fi-of-esp" type="text" value="${esc(o.esp)}" list="fiOficios"
                 data-campo="oficios.${i}.esp" placeholder="de quê? alquimista, engenhoqueiro…"
                 autocomplete="off" title="A especialidade deste ofício">
          ${seletorAtr('oficios.' + i + '.atr', atrPericia(p, o), p.atr,
            'Qual atributo entra neste ofício. Pelo livro é ' + nomeAtr(p.atr) +
            ' (p. 121); cada ofício é uma perícia à parte, e escolhe o seu.')}
          <button type="button" class="fi-per-rolar fi-per-rolar--of" data-acao="rolar-oficio" data-i="${i}"
                  title="Rolar 1d20 ${sinal(v)} de ${esc(nomeOficio(o))}">
            <span class="fi-per-val" data-der="of:${i}">${sinal(v)}</span>
            <span class="fi-per-dado" aria-hidden="true">🎲</span>
          </button>
          <input class="fi-num fi-num--mini" type="number" value="${o.outros}"
                 data-campo="oficios.${i}.outros" title="Outros bônus neste ofício">
          <span class="fi-per-marcas">
            ${marcasDe(p, f)}
            ${f.oficios.length > 2
              ? `<button type="button" class="fi-mini fi-mini--x" data-acao="tira-oficio" data-i="${i}"
                         title="Tirar este ofício">✕</button>` : ''}
            ${i === f.oficios.length - 1
              ? `<button type="button" class="fi-mini" data-acao="add-oficio"
                         title="Acrescentar outro ofício — cada um é uma perícia à parte">＋</button>` : ''}
          </span>
          <span class="fi-res" data-res="of:${i}" hidden></span>
        </li>`;
    }).join('') +
    `<datalist id="fiOficios">${lista}</datalist>`;
  }
  function atrCurto(chave) {
    const a = D.ATRIBUTOS.find(x => x.chave === chave);
    return a ? a.curto : chave;
  }
  function nomeAtr(chave) {
    const a = D.ATRIBUTOS.find(x => x.chave === chave);
    return a ? a.nome : chave;
  }

  // ── O SELETOR DE ATRIBUTO DE UMA LINHA ───────────────────────────
  //  O "DES" que ficava ao lado do nome era um rótulo; agora é escolha.
  //  Serve à Defesa e a cada perícia (e a cada ofício), e vai sempre com
  //  o do LIVRO guardado em `data-livro`: é ele que acende a marca de
  //  "esta linha saiu do padrão" — sem precisar redesenhar a ficha
  //  inteira a cada troca (ver atualizarDerivados).
  //  `comNenhum` (só a Defesa, 15/09/2026) acrescenta «— nenhum», para
  //  quando atributo nenhum entra — a armadura pesada, p. 152.
  function seletorAtr(campo, valor, doLivro, dica, classe, comNenhum) {
    const ops = D.ATRIBUTOS.map(x =>
      `<option value="${x.chave}" ${x.chave === valor ? 'selected' : ''}>${esc(x.curto)}</option>`).join('') +
      (comNenhum ? `<option value="nenhum" ${valor === 'nenhum' ? 'selected' : ''}>— nenhum</option>` : '');
    return `<select class="${classe || 'fi-sel fi-sel--atr'}${valor === doLivro ? '' : ' fi-sel--trocado'}"
              data-campo="${campo}" data-livro="${doLivro}" title="${esc(dica)}">${ops}</select>`;
  }

  // ── DANO EXTRA POR ATAQUE (liga/desliga) ─────────────────────────
  //  A lista do dano adicional condicional de um ataque, no padrão das
  //  Fontes de Defesa: cada linha é {◉ ligar, dado, fonte, ✕}. Só os
  //  LIGADOS (◉ aceso) entram no 🎲 dano e no 💥 crítico. Nasce vazio e
  //  só aparece uma linha quando o jogador acrescenta — mas o «＋ dano
  //  extra» está sempre ali, discreto, para a gambiarra morrer.
  function blocoDanoExtra(a, i) {
    const itens = (a.danoExtra || []).map((e, j) => `
      <span class="fi-atq-extra-item${e.ativo ? ' fi-atq-extra-item--on' : ''}">
        <button type="button" class="fi-mini fi-atq-extra-liga ${e.ativo ? 'fi-mini--on' : ''}"
                data-acao="atq-extra-liga" data-i="${i}" data-j="${j}" aria-pressed="${e.ativo}"
                title="${e.ativo ? 'Ligado — este dano extra ENTRA na rolagem. Clique para desligar.' : 'Desligado — clique para somar este dano no 🎲 dano e no 💥 crítico.'}">◉</button>
        <input class="fi-txt fi-txt--mini fi-atq-extra-dado" type="text" value="${esc(e.dado)}"
               data-campo="ataques.${i}.danoExtra.${j}.dado" placeholder="1d6" autocomplete="off"
               title="O que SOMA no dano quando ligado (ex.: 1d6, +2, 2d6)">
        <input class="fi-txt fi-txt--mini fi-atq-extra-fonte" type="text" value="${esc(e.fonte)}"
               data-campo="ataques.${i}.danoExtra.${j}.fonte" placeholder="de onde vem (Imolação Sagrada, fogo)" autocomplete="off"
               title="De onde vem — um poder, um encanto, uma magia">
        ${selTipoExtra(a, e, i, j)}
        <button type="button" class="fi-mini fi-atq-extra-crit ${e.critico ? 'fi-mini--on' : ''}"
                data-acao="atq-extra-crit" data-i="${i}" data-j="${j}" aria-pressed="${e.critico}"
                title="${e.critico ? 'DOBRA no acerto crítico (exceção — só alguns encantos dobram).' : 'Normal: dano extra NÃO dobra no crítico. Ligue só se o encanto disser que dobra.'}">💥</button>
        <button type="button" class="fi-mini fi-mini--x" data-acao="atq-extra-tira" data-i="${i}" data-j="${j}"
                title="Tirar este dano extra">✕</button>
      </span>`).join('');
    return `
      <div class="fi-atq-extra">
        <span class="fi-atq-extra-rot"
              title="Dano adicional condicional — um poder, um encanto (a Imolação Sagrada dá +1d6 de fogo). Fica guardado e você LIGA com o ◉ quando estiver valendo; aí o 🎲 dano e o 💥 crítico passam a somá-lo.">🔥 Dano extra</span>
        ${itens}
        <button type="button" class="fi-mini fi-atq-extra-add" data-acao="atq-extra-add" data-i="${i}">＋ dano extra</button>
      </div>`;
  }

  // ═══ 🏹 MUNIÇÃO (01/12/2026, pedido dele: "com alternador de gastar
  //  ou não gastar") ═════════════════════════════════════════════════
  //  O livro (p. 151): munição vem em pacotes de 20, e "sempre que você faz
  //  um ataque com uma arma de disparo, a munição é perdida,
  //  independentemente de o ataque acertar ou não". O ataque aponta para um
  //  item da mochila; com o alternador ligado, cada 🎯 tira um dele.
  //  O PACOTE ("Flechas (20)") se abre na hora de ligar: vira "Flechas ×20",
  //  com os espaços no total, e eles descem conforme os pacotes esvaziam.
  function pacoteDe(nome) {
    const m = /\(\s*(\d+)\s*\)/.exec(String(nome || ''));
    const n = m ? parseInt(m[1], 10) : 0;
    return n > 1 ? { n: n, base: (nome.slice(0, m.index) + nome.slice(m.index + m[0].length)).replace(/\s{2,}/g, ' ').trim() } : null;
  }
  function abrirPacote(it) {
    const p = pacoteDe(it.nome);
    if (!p) return false;
    const cada = it.cada === false ? (it.espacos || 0) / (it.qtd || 1) : (it.espacos || 0);
    it.nome = p.base;
    it.pacote = { n: p.n, esp: arredonda(cada) };
    it.qtd = (it.qtd || 0) * p.n;
    it.cada = false;
    espacosDoPacote(it);
    return true;
  }
  //  21 flechas ocupam dois pacotes; 20, um; nenhuma, nada.
  function espacosDoPacote(it) {
    if (it && it.pacote && it.cada === false) it.espacos = arredonda(Math.ceil((it.qtd || 0) / it.pacote.n) * it.pacote.esp);
  }
  function munItem(f, a) {
    const id = a && a.municao && a.municao.item;
    return (id && f.inventario.find(i => i.id === id)) || null;
  }
  //  Outro pacote fechado da MESMA munição na mochila (comprado depois).
  function pacoteFechado(f, it) {
    return f.inventario.find(x => { const p = x !== it && x.qtd > 0 && pacoteDe(x.nome); return p && mesmoNome(p.base, it.nome); }) || null;
  }
  //  Tira UMA. null: este ataque não gasta munição (ou o alternador está desligado).
  function gastarMunicao(f, a) {
    const it = munItem(f, a);
    if (!it || !a.municao.gasta) return null;
    if (!(it.qtd > 0)) return { nome: it.nome, resta: 0, acabou: true };
    mudarMunicao(f, it, -1);
    return { nome: it.nome, resta: it.qtd, acabou: false };
  }
  function mudarMunicao(f, it, d) {
    it.qtd = Math.max(0, (it.qtd || 0) + d);
    espacosDoPacote(it);
    sujar(f.id, 'inventario');
    pintarMunicao(f, it);
  }
  const POUCA_MUNICAO = 5;
  //  O número muda no lugar, sem redesenhar a ficha (a pílula do resultado fica).
  function pintarMunicao(f, it) {
    if (!secao) return;
    secao.querySelectorAll('[data-mun-n="' + it.id + '"]').forEach(el => {
      el.textContent = it.qtd;
      el.classList.toggle('fi-mun-n--pouca', it.qtd <= POUCA_MUNICAO);
    });
    const k = f.inventario.indexOf(it);
    [['qtd', it.qtd], ['espacos', it.espacos]].forEach(([c, v]) => {
      const el = secao.querySelector('[data-campo="inventario.' + k + '.' + c + '"]');
      if (el && el !== document.activeElement) el.value = v;
    });
  }
  function textoMunicao(m) {
    if (!m) return '';
    return m.acabou ? '🏹 <strong>acabou: ' + esc(m.nome) + '</strong>'
      : '🏹 ' + esc(m.nome) + ': ' + (m.resta <= POUCA_MUNICAO ? '<strong>' + (m.resta ? 'restam ' + m.resta : 'era a última') + '</strong>' : 'restam ' + m.resta);
  }
  //  O que a arma costuma atirar, só para pôr a certa no alto da lista.
  const ATIRA = [[/arco/, /flecha/], [/besta/, /virote/], [/funda/, /pedra/], [/pistola|mosquet|arcabuz|bacamarte|garrucha|rifle/, /bala/], [/zarabatana/, /dardo/], [/canh/, /bola/]];
  function opcoesMunicao(f, a) {
    const sel = munItem(f, a), nomeArma = semAcento(a.nome);
    const par = ATIRA.find(([arma]) => arma.test(nomeArma));
    const eh = it => /flecha|virote|\bbalas?\b|\bpedras?\b|\bdardos?\b|munic|projet|bola de ferro/.test(semAcento(it.nome)) || !!pacoteDe(it.nome);
    const nota = it => (it === sel ? 4 : 0) + (par && par[1].test(semAcento(it.nome)) ? 2 : 0) + (mesmoNome(it.nome, a.nome) ? 1 : 0);
    const l = f.inventario.filter(it => String(it.nome || '').trim() && (it.qtd > 0 || it === sel)).sort((x, y) => nota(y) - nota(x));
    const op = it => '<option value="' + esc(it.id) + '"' + (it === sel ? ' selected' : '') + '>' + esc(it.nome) + ' ×' + it.qtd + '</option>';
    const mun = l.filter(eh), resto = l.filter(it => !eh(it));
    return '<option value="">— nenhuma —</option>' +
      (mun.length ? '<optgroup label="Munição na mochila">' + mun.map(op).join('') + '</optgroup>' : '') +
      (resto.length ? '<optgroup label="Outro item (arma de arremesso…)">' + resto.map(op).join('') + '</optgroup>' : '');
  }
  function blocoMunicao(f, a, i) {
    const it = munItem(f, a);
    if (!it && a.pericia !== 'pontaria') return '';
    const pac = it && pacoteFechado(f, it), gasta = a.municao && a.municao.gasta;
    return `
      <div class="fi-atq-mun">
        <label class="fi-atq-extra-rot" title="Cada ataque com arma de disparo perde a munição, acerte ou erre (p. 151). Escolha de onde ela sai.">🏹 Munição
          <select class="fi-sel fi-sel--mini" data-mun-sel="${i}" aria-label="De onde sai a munição de ${esc(a.nome || 'este ataque')}">${opcoesMunicao(f, a)}</select></label>
        ${it ? `<button type="button" class="fi-mini" data-acao="mun-menos" data-i="${i}" aria-label="Uma a menos">−</button>
        <strong class="fi-mun-n${it.qtd <= POUCA_MUNICAO ? ' fi-mun-n--pouca' : ''}" data-mun-n="${esc(it.id)}" title="Quantas restam">${it.qtd}</strong>
        <button type="button" class="fi-mini" data-acao="mun-mais" data-i="${i}" aria-label="Uma a mais (recuperou do chão)">＋</button>
        <button type="button" class="fi-mun-chave${gasta ? ' fi-mun-chave--on' : ''}" data-acao="mun-gasta" data-i="${i}" aria-pressed="${!!gasta}"
                title="${gasta ? 'Ligado: cada 🎯 deste ataque tira uma. Clique para a munição não ser gasta.' : 'Desligado: atacar não gasta munição. Clique para voltar a gastar.'}">${gasta ? '🔥 gasta munição' : '∞ não gasta'}</button>
        ${pac ? `<button type="button" class="fi-mini fi-mun-pac" data-acao="mun-pacote" data-i="${i}" title="Juntar um pacote fechado da mochila">📦 abrir ${esc(pac.nome)}</button>` : ''}` : ''}
      </div>`;
  }

  // ── ATAQUES ──────────────────────────────────────────────────────
  function blocoAtaques(f) {
    //  Ordem de EXIBIÇÃO: as ⭐ favoritas primeiro (sort estável — mantém a
    //  ordem que as setas ⇈↑↓ montaram dentro de cada grupo). O data-i de
    //  cada linha continua sendo o índice GUARDADO no array, para as setas,
    //  o ✕ e os campos mexerem no ataque certo mesmo com a lista reordenada.
    const ordem = f.ataques.map((a, i) => ({ a, i }))
      .sort((x, y) => (y.a.fav ? 1 : 0) - (x.a.fav ? 1 : 0));
    const linhas = ordem.map(({ a, i }) => {
      const mult = multAtq(f, a);
      return `
      <li class="fi-atq${a.fav ? ' fi-atq--fav' : ''}${armaDestruida(f, a) ? ' fi-atq--destruido' : ''}" data-fav="${a.fav ? '1' : '0'}" data-busca="${esc(buscaDeAtaque(a))}">
        <span class="fi-atq-nomecel">
          <button type="button" class="fi-mini fi-atq-fav${a.fav ? ' fi-atq-fav--on' : ''}" data-acao="fav-ataque" data-i="${i}"
                  aria-pressed="${a.fav}" title="${a.fav
                    ? 'Favorita — fica no topo e aparece no «⭐ só favoritos». Clique para tirar.'
                    : 'Marcar favorita — sobe para o topo e aparece no «⭐ só favoritos» do combate.'}">${a.fav ? '⭐' : '☆'}</button>
          <input class="fi-txt fi-txt--atq" type="text" value="${esc(a.nome)}" data-campo="ataques.${i}.nome"
                 placeholder="espada longa" autocomplete="off">
        </span>
        <select class="fi-sel fi-sel--mini" data-campo="ataques.${i}.pericia" title="Com qual perícia se ataca">
          <option value="luta" ${a.pericia === 'luta' ? 'selected' : ''}>Luta</option>
          <option value="pontaria" ${a.pericia === 'pontaria' ? 'selected' : ''}>Pontaria</option>
        </select>
        <input class="fi-num fi-num--mini" type="number" value="${a.extra}" data-campo="ataques.${i}.extra"
               title="Bônus extra deste ataque (arma mágica, poder…)">
        <span class="fi-atq-rolagem">
          <button type="button" class="fi-atq-val" data-acao="rolar-ataque" data-i="${i}"
                  title="Rolar 1d20 ${sinal(valorAtaque(f, a))} de ataque"><span class="fi-atq-num${brilho(efAtaque(f, a))}">${sinal(valorAtaque(f, a))}</span> 🎲</button>
          ${botaoBd('ataque:' + i, a.nome || 'o ataque')}
          ${botaoAgil(f, a, i)}
        </span>
        <input class="fi-txt fi-txt--mini" type="text" value="${esc(a.dano)}" data-campo="ataques.${i}.dano"
               placeholder="1d8+3" autocomplete="off">
        <input class="fi-num fi-num--passos${a.passos ? ' fi-num--andou' : ''}" type="number" min="-12" max="12" step="1"
               value="${a.passos}" data-campo="ataques.${i}.passos" aria-label="Passos de dano"
               title="Passos de dano (Tabela 3-2, p. 143): +1 para cada passo que um poder, a arma adaptável usada com as duas mãos ou uma arma maior sobem; −1 para cada um que descem. O dado da arma anda na tabela sozinho — o resto do dano fica como está.">
        <button type="button" class="fi-atq-dano" data-acao="rolar-dano" data-i="${i}"
                title="${esc(tituloDano(a, f))}">🎲 dano</button>
        <input class="fi-txt fi-txt--mini" type="text" value="${esc(a.critico)}" data-campo="ataques.${i}.critico"
               placeholder="19/×3" autocomplete="off">
        <button type="button" class="fi-atq-crit" data-acao="rolar-critico" data-i="${i}"
                title="${esc(tituloCriticoAtq(a, f))}">💥 Crítico</button>
        <input class="fi-txt fi-txt--mini" type="text" value="${esc(a.tipo)}" data-campo="ataques.${i}.tipo"
               placeholder="corte" autocomplete="off">
        <input class="fi-txt fi-txt--mini" type="text" value="${esc(a.alcance)}" data-campo="ataques.${i}.alcance"
               placeholder="corpo a corpo" autocomplete="off">
        <button type="button" class="fi-mini fi-atq-nota ${a.aberto ? 'fi-mini--on' : ''}${a.notas && !a.aberto ? ' fi-mini--tem' : ''}"
                data-acao="atq-texto" data-i="${i}" aria-pressed="${a.aberto}"
                title="${a.aberto ? 'Dobrar o texto desta arma' : 'Abrir o texto desta arma — o encanto, o que ela faz'}">✎</button>
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-ataque" data-i="${i}" title="Tirar este ataque">✕</button>
        ${f.ataques.length > 1 ? `<span class="fi-atq-ordem">
          <button type="button" class="fi-mini" data-acao="atq-topo" data-i="${i}" ${i === 0 ? 'disabled' : ''}
                  title="Levar para o topo" aria-label="Levar ${esc(a.nome || 'este ataque')} para o topo">⇈</button>
          <button type="button" class="fi-mini" data-acao="atq-sobe" data-i="${i}" ${i === 0 ? 'disabled' : ''}
                  title="Mover para cima" aria-label="Mover ${esc(a.nome || 'este ataque')} para cima">↑</button>
          <button type="button" class="fi-mini" data-acao="atq-desce" data-i="${i}" ${i === f.ataques.length - 1 ? 'disabled' : ''}
                  title="Mover para baixo" aria-label="Mover ${esc(a.nome || 'este ataque')} para baixo">↓</button>
        </span>` : ''}
        ${blocoDanoExtra(a, i)}
        ${blocoMunicao(f, a, i)}
        <span class="fi-atq-passos${avisoDePassos(a) ? ' fi-atq-passos--aviso' : ''}" data-der="passos:${i}"
              ${passosDe(a.passos) ? '' : 'hidden'}>${linhaDePassos(a)}</span>
        ${linhaAutoAtq(f, a)}
        ${chipObjeto(objetoDoAtaque(f, a))}
        <span class="fi-res fi-res--atq" data-res="atq:${i}" hidden></span>
        <span class="fi-res fi-res--atq" data-res="dano:${i}" hidden></span>
        <span class="fi-res fi-res--atq fi-res--crit" data-res="crit:${i}" hidden></span>
        ${a.aberto ? seletorItemLigado(f, 'ataques.' + i + '.itemId', a.itemId || '', a.nome) : ''}
        ${a.aberto ? `
        <div class="ga-rich-wrap ga-rich-wrap--barra fi-atq-texto" data-jog-edita>
          ${window.GA_barraRica ? window.GA_barraRica() : ''}
          <div class="fi-texto ga-rich" contenteditable="true" spellcheck="true"
               data-campo="ataques.${i}.notas"
               data-ph="O que esta arma faz: o encanto, o efeito no crítico, a habilidade que custa PM…"
               >${rico(a.notas)}</div>
        </div>` : ''}
      </li>`;
    }).join('');

    return `
      <div class="fi-cartao fi-ataques">
        <h2 class="fi-cartao-tit">Ataques
          <span class="fi-cartao-nota">o valor de ataque <em>é</em> a perícia — Luta ou Pontaria</span>
        </h2>
        ${f.ataques.length > 1 ? barraBusca('ataques', filtroAtaques, 'buscar arma, tipo, dano, alcance…', true, soFavAtaques) : ''}
        ${f.ataques.length ? blocoSituacao(f) : ''}
        ${f.ataques.length ? lugarDoAlvo(f) : ''}
        ${blocoRegrasAtaque(f)}
        <div class="fi-atq-cab">
          <span>Arma</span><span>Perícia</span><span>Extra</span><span>Ataque</span>
          <span>Dano</span><span title="Passos de dano — Tabela 3-2, p. 143">Passos</span><span></span><span>Crítico</span><span></span><span>Tipo</span><span>Alcance</span><span></span><span></span>
        </div>
        <ul class="fi-atq-lista">${linhas || '<li class="fi-atq-vazio">Nenhum ataque ainda.</li>'}</ul>
        <p class="fi-busca-nada" data-busca-nada hidden>Nenhum ataque casa a busca.</p>
        <button type="button" class="fi-add fi-add--menor" data-acao="add-ataque">＋ Acrescentar ataque</button>
        <p class="fi-nota">O dano de corpo a corpo e de arremesso soma a Força — escreva o total aqui (ex.: <code>1d8+3</code>).
          O <strong>💥 Crítico</strong> rola o crítico <em>à mão</em>, porque quem decide se o 20 virou crítico é a mesa:
          ele multiplica só os <strong>dados</strong>, como o livro manda (p. 142) — <code>1d8+3</code> com ×2 vira
          <code>2d8+3</code>, e o +3 não dobra. Embaixo de cada arma vai o texto dela (o encanto, o que ela faz);
          o <strong>✎</strong> dobra e desdobra.</p>
        <p class="fi-nota">A coluna <strong>Passos</strong> anda o dado da arma na Tabela 3-2 (p. 143): com
          <code>1d8+3</code> e <code>+2</code>, o que se rola é <code>1d12+3</code> — e o crítico multiplica o
          dado já andado. Só o primeiro dado anda; o <code>+1d6</code> de um encanto e os números ficam como estão.</p>
        ${blocoMaos(f)}
        ${tabelaDePassos(f)}
      </div>`;
  }

  // ── MÃOS OCUPADAS (22/10/2026) ────────────────────────────────────
  //  Pedido dele: um personagem de mais de duas mãos precisa saber o
  //  que está em CADA uma — porque isso muda o que ela pode fazer. Cada
  //  linha pode apontar pra um Ataque ou um item do Inventário (os dois
  //  já existem na ficha — sem copiar o nome de novo) ou virar texto
  //  livre, pra quando não é nenhum dos dois (uma tocha, uma corda, uma
  //  mão vazia de propósito). O ✎ guarda o que aquilo DÁ — +1 na Defesa
  //  com o escudo, a CD do foco arcano — a mesma caixa rica do resto.
  const TIPOS_MAO = [
    { v: 'livre',       r: 'Mão livre' },
    { v: 'arma-cac',    r: 'Arma corpo a corpo' },
    { v: 'arma-dist',   r: 'Arma à distância' },
    { v: 'escudo',      r: 'Escudo' },
    { v: 'foco',        r: 'Foco arcano' },
    { v: 'instrumento', r: 'Instrumento musical' },
    { v: 'outro',       r: 'Outro' },
  ];
  function opsTipoMao(sel) {
    return TIPOS_MAO.map(t => `<option value="${t.v}" ${t.v === sel ? 'selected' : ''}>${t.r}</option>`).join('');
  }
  function opsAtaquesParaMao(f, sel) {
    return '<option value="">— escolha o ataque —</option>' +
      f.ataques.map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.nome || '(ataque sem nome)')}</option>`).join('') +
      (sel && !f.ataques.some(a => a.id === sel) ? `<option value="${sel}" selected>(ataque removido)</option>` : '');
  }
  function opsItensParaMao(f, sel) {
    return '<option value="">— escolha o item —</option>' +
      f.inventario.map(it => `<option value="${it.id}" ${it.id === sel ? 'selected' : ''}>${esc(it.nome || '(item sem nome)')}</option>`).join('') +
      (sel && !f.inventario.some(it => it.id === sel) ? `<option value="${sel}" selected>(item removido)</option>` : '');
  }
  // O nome que aparece nos títulos de confirmação e na dica das setas —
  // puxa do ataque/item ligado quando é o caso, senão é o texto livre.
  function nomeDaMao(f, m) {
    if (m.modo === 'ataque') { const a = f.ataques.find(x => x.id === m.ataqueId); return a ? a.nome : ''; }
    if (m.modo === 'item')   { const it = f.inventario.find(x => x.id === m.itemId); return it ? it.nome : ''; }
    return m.nome;
  }
  function blocoMaos(f) {
    const linhas = f.maos.map((m, i) => {
      const nome = nomeDaMao(f, m);
      const campoConteudo = m.modo === 'ataque'
        ? `<select class="fi-sel fi-sel--mini" data-campo="maos.${i}.ataqueId" title="Qual ataque está empunhado nesta mão">
             ${opsAtaquesParaMao(f, m.ataqueId)}</select>`
        : m.modo === 'item'
        ? `<select class="fi-sel fi-sel--mini" data-campo="maos.${i}.itemId" title="Qual item do inventário está nesta mão">
             ${opsItensParaMao(f, m.itemId)}</select>`
        : `<input class="fi-txt fi-txt--mini" type="text" value="${esc(m.nome)}" data-campo="maos.${i}.nome"
                  placeholder="uma tocha, uma corda…" autocomplete="off">`;
      return `
      <li class="fi-mao">
        <span class="fi-mao-num">Mão ${i + 1}</span>
        <select class="fi-sel fi-sel--mini" data-campo="maos.${i}.modo" title="De onde vem o que está nesta mão">
          <option value="livre"  ${m.modo === 'livre'  ? 'selected' : ''}>✎ Escrever</option>
          <option value="ataque" ${m.modo === 'ataque' ? 'selected' : ''}>⚔ Um ataque</option>
          <option value="item"   ${m.modo === 'item'   ? 'selected' : ''}>🎒 Um item</option>
        </select>
        ${campoConteudo}
        <select class="fi-sel fi-sel--mini" data-campo="maos.${i}.tipo" title="O tipo, pra bater o olho rápido">
          ${opsTipoMao(m.tipo)}
        </select>
        <button type="button" class="fi-mini fi-mao-nota ${m.aberto ? 'fi-mini--on' : ''}${m.notas && !m.aberto ? ' fi-mini--tem' : ''}"
                data-acao="mao-texto" data-i="${i}" aria-pressed="${m.aberto}"
                title="${m.aberto ? 'Dobrar o texto desta mão' : 'Abrir o texto desta mão — o bônus que ela dá, o que muda nela'}">✎</button>
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-mao" data-i="${i}" title="Tirar esta mão">✕</button>
        ${f.maos.length > 1 ? `<span class="fi-atq-ordem">
          <button type="button" class="fi-mini" data-acao="mao-topo" data-i="${i}" ${i === 0 ? 'disabled' : ''}
                  title="Levar para o topo" aria-label="Levar ${esc(nome || 'esta mão')} para o topo">⇈</button>
          <button type="button" class="fi-mini" data-acao="mao-sobe" data-i="${i}" ${i === 0 ? 'disabled' : ''}
                  title="Mover para cima" aria-label="Mover ${esc(nome || 'esta mão')} para cima">↑</button>
          <button type="button" class="fi-mini" data-acao="mao-desce" data-i="${i}" ${i === f.maos.length - 1 ? 'disabled' : ''}
                  title="Mover para baixo" aria-label="Mover ${esc(nome || 'esta mão')} para baixo">↓</button>
        </span>` : ''}
        ${m.aberto ? `
        <div class="ga-rich-wrap ga-rich-wrap--barra fi-mao-texto" data-jog-edita>
          ${window.GA_barraRica ? window.GA_barraRica() : ''}
          <div class="fi-texto ga-rich" contenteditable="true" spellcheck="true"
               data-campo="maos.${i}.notas"
               data-ph="O que esta mão dá: +1 na Defesa com o escudo, a CD do foco arcano, o bônus de Atuação do instrumento…"
               >${rico(m.notas)}</div>
        </div>` : ''}
      </li>`;
    }).join('');

    return `
      <div class="fi-maos">
        <h3 class="fi-maos-tit">✋ Mãos ocupadas
          <span class="fi-cartao-nota">pra quem tem mais (ou menos) de duas — o que está em cada uma</span>
        </h3>
        <ul class="fi-maos-lista">${linhas || '<li class="fi-atq-vazio">Nenhuma mão registrada ainda.</li>'}</ul>
        <button type="button" class="fi-add fi-add--menor" data-acao="add-mao">＋ Acrescentar mão</button>
      </div>`;
  }
  // O multiplicador saiu do botão ("💥 ×2" virou "💥 Crítico", a pedido
  // dele) e mora na dica do mouse — que é a conta inteira, com os dados
  // já multiplicados. O campo "19/×3" ao lado continua dizendo o ×N.
  function tituloCritico(dano, mult) {
    return 'Rolar o dano CRÍTICO: ' + expressaoCritica(dano || '—', mult) +
      ' (×' + mult + ' — só os dados multiplicam, p. 142)';
  }

  // ── PASSOS DE DANO (Tabela 3-2, p. 143) — 15/09/2026 ─────────────
  //  O que se rola é o dano escrito com o PRIMEIRO dado andado na tabela
  //  (D.danoComPassos). A ficha guarda só o número de passos; o dado
  //  andado é conta, como tudo o mais aqui. `extra` são passos que vêm de
  //  fora do campo (os truques do melhor amigo).
  function danoDoAtaque(a, extra) {
    return D.danoComPassos(String((a && a.dano) || '').trim(), passosDe(a && a.passos) + (extra || 0));
  }
  // ── DANO EXTRA CONDICIONAL (10/11/2026) ──────────────────────────
  //  Os danos adicionais LIGADOS entram na rolagem. `sinalDeExtra` deixa
  //  o pedaço pronto para colar na expressão ("1d6"→"+1d6", "-2" fica).
  function sinalDeExtra(s) {
    s = String(s || '').trim();
    return s ? (/^[+\-−]/.test(s) ? s.replace('−', '-') : '+' + s) : '';
  }
  function extrasAtivos(a) {
    return ((a && a.danoExtra) || []).filter(e => e.ativo && String(e.dado || '').trim());
  }
  //  A expressão de dano COM os extras ligados somados ao fim, e a lista
  //  dos que entraram (para o rótulo da rolagem).
  function danoComExtras(a, f) {
    const r = danoDoAtaque(a);
    const ativos = extrasAtivos(a);
    const efeito = bonusEmJogo(f, 'dano') + somaAuto(autoAtq(f, a, 'dano')), ag = f ? agilDano(f, a) : 0;
    return { base: r, extras: ativos,
      expr: (r.expr || '') + ativos.map(e => sinalDeExtra(e.dado)).join('') + (ag ? '+' + ag : '') + (efeito ? sinal(efeito) : '') };
  }
  //  "1d6 Imolação Sagrada, +2 veneno" — o que dizer na pílula da rolagem.
  function rotuloExtras(a, f) {
    const e = extrasAtivos(a);
    const extra = e.length ? ' + ' + e.map(x => sinalDeExtra(x.dado).replace(/^\+/, '') +
      (x.fonte ? ' ' + x.fonte : '')).join(', ') : '';
    const efeitos = [resumoEfj(f, 'dano'), resumoAuto(autoAtq(f, a, 'dano'))].filter(Boolean).join('; '), ag = f ? agilDano(f, a) : 0;
    return extra + (ag ? ' + ' + ag + ' 🤸 Des no lugar de For' : '') + (efeitos ? ' (' + efeitos + ')' : '');
  }
  //  A expressão do CRÍTICO: os dados da arma dobram (expressaoCritica),
  //  e o dano extra SÓ dobra se a linha tiver o 💥 ligado (exceção dos
  //  encantos, p. 142); o resto entra uma vez, DEPOIS da multiplicação.
  function danoCriticoExpr(a, mult, f) {
    const r = danoDoAtaque(a);
    const ativos = extrasAtivos(a);
    const dobram = ativos.filter(e => e.critico).map(e => sinalDeExtra(e.dado)).join('');
    const umaVez = ativos.filter(e => !e.critico).map(e => sinalDeExtra(e.dado)).join('');
    const efeito = bonusEmJogo(f, 'dano') + somaAuto(autoAtq(f, a, 'dano')), ag = f ? agilDano(f, a) : 0;
    return expressaoCritica((r.expr || '') + dobram, mult) + umaVez + (ag ? '+' + ag : '') + (efeito ? sinal(efeito) : '');
  }
  // ── 🗡 O TIPO DE CADA DANO EXTRA (08/12/2026, ideia 24) ─────────────
  //  Sem escolha, o tipo sai do texto da fonte: a palavra do tipo ("fogo") ou
  //  o nome do encanto (Flamejante, Congelante…). Nada no texto: o da arma.
  const ENCANTO_TIPO = { flamejante: 'fogo', congelante: 'frio', corrosiva: 'acido', eletrica: 'eletricidade', cristalina: 'luz' };
  function tipoAutoDoExtra(e) {
    const bruto = String((e && e.fonte) || '');
    const sa = (window.GA_semAcento ? window.GA_semAcento(bruto) : bruto).toLowerCase();
    const t = ' ' + sa.replace(/[^a-z]+/g, ' ').trim() + ' ';
    if (/ (veneno|peconha) /.test(t)) return 'veneno';
    if (/ perda de (vida|pv) /.test(t)) return 'perda';
    let melhor = '', pos = Infinity;
    TIPOS_EXTRA.forEach(([k]) => {
      if (k === 'arma' || k === 'perda' || k === 'veneno') return;
      const p = t.indexOf(' ' + k + ' ');
      if (p >= 0 && p < pos) { pos = p; melhor = k; }
    });
    if (melhor) return melhor;
    for (const n in ENCANTO_TIPO) if (t.indexOf(' ' + n + ' ') >= 0) return ENCANTO_TIPO[n];
    return '';
  }
  //  o tipo que vale: o escolhido, senão o do texto, senão 'arma'
  function tipoDoExtra(e) { return (e && e.tipo) || tipoAutoDoExtra(e) || 'arma'; }
  const nomeTipoExtra = k => (TIPOS_EXTRA.find(t => t[0] === k) || [k, k])[1];
  function selTipoExtra(a, e, i, j) {
    const auto = tipoAutoDoExtra(e);
    return '<select class="fi-sel fi-sel--mini fi-atq-extra-tipo" data-campo="ataques.' + i + '.danoExtra.' + j + '.tipo" aria-label="Tipo deste dano extra"' +
      ' title="O tipo deste dano extra. Com um alvo escolhido, o mestre desconta a RD, a imunidade e a vulnerabilidade da criatura pelo tipo de cada parte.">' +
      '<option value="">auto: ' + esc(auto ? nomeTipoExtra(auto) : 'o da arma') + '</option>' +
      TIPOS_EXTRA.map(t => '<option value="' + t[0] + '"' + (e.tipo === t[0] ? ' selected' : '') + '>' + esc(t[1]) + '</option>').join('') + '</select>';
  }
  //  O dano em PARTES: a arma (com a Des do 🤸 e os efeitos em jogo) e cada
  //  extra ligado com o seu tipo. `mult` > 0: o crítico — os dados da arma
  //  multiplicam, e os do extra só com o 💥 da linha. O total é o mesmo da
  //  expressão de sempre (danoComExtras / danoCriticoExpr), só em outra ordem.
  function partesDoDano(f, a, mult) {
    const r = danoDoAtaque(a), ativos = extrasAtivos(a);
    const efeito = bonusEmJogo(f, 'dano'), ag = f ? agilDano(f, a) : 0;
    const base = (mult ? expressaoCritica(r.expr || '', mult) : (r.expr || '')) + (ag ? '+' + ag : '') + (efeito ? sinal(efeito) : '');
    const partes = [];
    if (base) partes.push({ e: base, td: String(a.tipo || '') });
    ativos.forEach(x => {
      const e = sinalDeExtra(x.dado), k = tipoDoExtra(x);
      partes.push({ e: mult && x.critico ? expressaoCritica(e, mult) : e, td: k === 'arma' ? String(a.tipo || '') : k });
    });
    return { expr: partes.map((p, k) => (k && !/^[+\-]/.test(p.e) ? '+' : '') + p.e).join(''), partes: partes };
  }
  //  🗡 com alvo e dano extra ligado, a rolagem vai por partes (a fila do
  //  mestre separa os tipos); sem isso, a expressão de sempre
  function exprComPartes(f, a, xa, expr, mult) {
    if (!xa || !extrasAtivos(a).length) return expr;
    const pd = partesDoDano(f, a, mult);
    if (pd.partes.length < 2) return expr;
    xa.partes = pd.partes;
    return pd.expr;
  }
  function tituloCriticoAtq(a, f) {
    const mult = multAtq(f, a);
    const expr = danoCriticoExpr(a, mult, f);
    const pod = autoAtq(f, a, 'margem').concat(autoAtq(f, a, 'mult'));
    return 'Rolar o dano CRÍTICO: ' + (expr || '—') +
      ' (×' + mult + ' — os dados da arma dobram; o dano extra só dobra com o 💥 da linha, p. 142)' +
      (pod.length ? ' · ⚡ ameaça em ' + margemAtq(f, a) + '–20, ×' + mult + ' (' + resumoAuto(pod) + ')' : '');
  }
  function textoPassos(n) {
    return (n > 0 ? '+' : '−') + Math.abs(n) + ' passo' + (Math.abs(n) === 1 ? '' : 's');
  }
  function tituloDano(a, f) {
    const r = danoDoAtaque(a);
    if (!r.expr) return 'Rolar o dano';
    const ex = danoComExtras(a, f);
    return 'Rolar o dano: ' + ex.expr + (passosDe(a.passos) && r.ok && !r.semDado
      ? ' (' + r.base + ' ' + textoPassos(passosDe(a.passos)) + ', Tabela 3-2)' : '') +
      (ex.extras.length ? ' · com o dano extra ligado' : '') +
      (resumoEfj(f, 'dano') ? ' · ' + resumoEfj(f, 'dano') : '') +
      (autoAtq(f, a, 'dano').length ? ' · ⚡ ' + resumoAuto(autoAtq(f, a, 'dano')) : '');
  }
  // A linha embaixo do ataque: para onde o dado andou — ou por que não andou.
  function linhaDePassos(a, extra, fontes) {
    const n = passosDe(a.passos) + (extra || 0);
    if (!n) return '';
    const r = danoDoAtaque(a, extra);
    const quais = fontes ? ' <em>(' + esc(fontes) + ')</em>' : '';
    if (r.semDado) {
      return '⚠ ' + textoPassos(n) + quais + ' — escreva o dado da arma no dano (ex.: <code>1d8+3</code>) ' +
        'para ele andar na tabela';
    }
    if (!r.ok) return '⚠ <strong>' + esc(r.base) + '</strong> não está na Tabela 3-2 — o dano sai sem os passos';
    return '⇅ <strong>' + esc(r.base) + '</strong> ' + textoPassos(n) + quais + ' → <strong>' + esc(r.dado) + '</strong>' +
      (r.dado === '4d12' ? ' <em>(o máximo da tabela)</em>' : '') +
      (r.limitado && r.dado !== '4d12' ? ' <em>(a tabela não desce mais)</em>' : '') +
      ' <em>· Tabela 3-2, p. 143</em>';
  }
  function avisoDePassos(a, extra) {
    if (!(passosDe(a.passos) + (extra || 0))) return false;
    const r = danoDoAtaque(a, extra);
    return !!(r.semDado || !r.ok);
  }
  // A tabela inteira, recolhida no cartão: a linha do dado de cada arma da
  // ficha acende, para quem quiser conferir a conta com os próprios olhos.
  function tabelaDePassos(f) {
    const usadas = {};
    (f.ataques || []).forEach(a => {
      const r = danoDoAtaque(a, 0);
      if (r.base) usadas[r.base] = true;
    });
    const cab = ['–2', '–1', 'Normal', '+1', '+2', '+3'];
    const linhas = D.PASSOS_DANO.map(l => {
      const usada = l[2].some(d => usadas[d]);
      return '<tr' + (usada ? ' class="fi-passos-usada"' : '') + '>' + l.map((c, i) =>
        '<td' + (i === 2 ? ' class="fi-passos-normal"' : '') + '>' +
          esc(i === 2 ? c.join(' ou ') : (c === '4d12' ? '4d12 (máx.)' : c)) + '</td>').join('') + '</tr>';
    }).join('');
    return `
        <details class="fi-passos-tabela"${tabelaPassosAberta ? ' open' : ''}>
          <summary data-acao="passos-tabela">📊 Tabela 3-2 — passos de dano</summary>
          <div class="fi-passos-rola">
            <table class="fi-passos-tab">
              <thead><tr>${cab.map((c, i) => '<th' + (i === 2 ? ' class="fi-passos-normal"' : '') + '>' + c + '</th>').join('')}</tr></thead>
              <tbody>${linhas}</tbody>
            </table>
            <p class="fi-passos-nota">Ache o dado da arma na coluna Normal e ande para os lados. Além das pontas,
              anda-se de passo em passo pela própria tabela, até o 4d12, que é o máximo. (Tormenta 20, p. 143 —
              a mesma tabela está em 📚 Consultas → ⚔ Arsenal &amp; Regras.)</p>
          </div>
        </details>`;
  }

  // ═══ O MELHOR AMIGO DO TREINADOR (Heróis de Arton, p. 17–22) ══════
  //  Um parceiro com ficha COMPLETA — atributos, PV, Defesa, perícias,
  //  ataques e truques —, que age com as ações do treinador. As contas
  //  são as da p. 20. O nível que vale é o de treinador; com o poder
  //  Treinador Eclético, o de personagem (só para PV, perícias e Defesa).
  //  Não vem do bestiário nem fala com ele: "se você escolher um melhor
  //  amigo gorlogg, ele terá as características abaixo, não aquelas
  //  descritas em Tormenta20, p. 291" — é o livro que separa.
  function nivelTreinador(f) {
    return f.classes.reduce((s, c) => s + (c.classe === 'treinador' ? Math.max(0, c.nivel || 0) : 0), 0);
  }
  function nivelDoAmigo(f) {
    return Math.max(1, f.treinador.ecletico ? nivel(f) : nivelTreinador(f));
  }
  function temTruque(a, k) { return (a.truques[k] || 0) > 0; }
  function nomeAmigo(a) { return a.nome || 'melhor amigo'; }

  // "Começa com 16 pontos de vida + Constituição e ganha 4 PV + Con por
  // nível" — a Constituição é a DELE. Treino Intensivo: "+4 PV por nível".
  function pvAmigoMax(f, a) {
    const n = nivelDoAmigo(f), con = a.atributos.con || 0;
    let pv = D.AMIGO.pvBase + con + (n - 1) * (D.AMIGO.pvNivel + con);
    if (f.treinador.treino === 'intensivo') pv += 4 * n;
    return pv + (a.pvOutros || 0);
  }
  function pvAmigoAtual(f, a) {
    const v = f.amigosPv[a.id];
    return typeof v === 'number' ? v : pvAmigoMax(f, a);
  }
  // p. 236: "Quando seus pontos de vida chegam a –10 ou a um número
  // negativo igual à metade de seus PV totais (o que for mais baixo),
  // você morre."
  //  ── SITUAÇÕES ESPECIAIS NO ATAQUE (Tabela 5-3, Tormenta20 p. 239) — 26/11/2026 ──
  //  Chips no cartão de Ataques: o que está ligado entra SOZINHO no 🎲 do ataque.
  //  O que o livro põe na Defesa do ALVO (caído, desprevenido, cobertura) vira
  //  o mesmo número no ataque — a comparação com a Defesa normal dá igual.
  //  Camuflagem e cegueira são chance de FALHA: o d10 é rolado junto.
  const SITUACOES = [
    { k: 'flanqueando', rot: 'Flanqueando', corpo: 2, dica: '+2 no ataque corpo a corpo' },
    { k: 'elevado', rot: 'Posição elevada', v: 2, dica: '+2 no ataque' },
    { k: 'caido', rot: 'Você caído', v: -5, dica: '−5 no ataque' },
    { k: 'ofuscado', rot: 'Ofuscado', v: -2, dica: '−2 no ataque' },
    { k: 'invisivel', rot: 'Invisível', v: 5, dica: '+5 no ataque (não contra alvo cego)' },
    { k: 'cego', rot: 'Você cego', falha: 50, dica: '50% de chance de falha' },
  ];
  const SITUACOES_ALVO = [
    { k: 'alvoCaido', rot: 'Alvo caído', corpo: 5, distancia: -5, dica: 'Defesa −5 contra corpo a corpo, +5 contra distância' },
    { k: 'alvoCego', rot: 'Alvo cego', v: 5, dica: 'Defesa −5 (e o +5 de Invisível não vale contra ele)' },
    { k: 'alvoDesprevenido', rot: 'Alvo desprevenido', v: 5, dica: 'Defesa −5' },
    { k: 'alvoCobertura', rot: 'Alvo com cobertura leve', v: -5, dica: 'Defesa +5' },
    { k: 'camLeve', rot: 'Alvo com camuflagem leve', falha: 20, dica: '20% de falha (1–2 no d10)' },
    { k: 'camTotal', rot: 'Alvo com camuflagem total', falha: 50, dica: '50% de falha (1–5 no d10)' },
    { k: 'coberturaTotal', rot: 'Alvo com cobertura total', bloqueia: true, dica: 'o alvo não pode ser atacado' },
  ];
  //  As que só existem com uma regra opcional da mesa (js/regras-mesa.js).
  const SITUACOES_OPC = [
    { k: 'miraMembro', regra: 'mirados', rot: '🎯 Mirar em membro ou tronco', v: -5, dica: '−5 no ataque; acertando, o efeito crítico de menor severidade da parte' },
    { k: 'miraCabeca', regra: 'mirados', rot: '🎯 Mirar na cabeça', v: -10, dica: '−10 no ataque' },
    { k: 'costas', regra: 'posicionamento', rot: 'Alvo pela retaguarda', v: 2, dica: 'o alvo fica vulnerável (Defesa −2)' },
    { k: 'naCabeca', regra: 'escalando', rot: 'Na cabeça da criatura', v: 5, dica: 'ela conta como desprevenida contra você (Defesa −5); +2 na margem de ameaça e +1 no multiplicador' },
    { k: 'cobReflexos', regra: 'coberturaLeve', rot: 'Cobertura leve: +5 em Reflexos', dica: 'soma no 🎲 de Reflexos' },
  ];
  const TODAS_SIT = SITUACOES.concat(SITUACOES_ALVO, SITUACOES_OPC);
  function ehCorpoACorpo(a) { return (a && a.pericia) !== 'pontaria'; }
  //  O que as situações ligadas fazem NESTE ataque: {soma, partes[], falha%}
  function situacaoNoAtaque(f, a) {
    const sit = f.situacao || {}, corpo = ehCorpoACorpo(a);
    let soma = 0, falha = 0; const partes = [];
    TODAS_SIT.forEach(x => {
      if (!sit[x.k] || (x.regra && !regra(f, x.regra))) return;
      if (x.k === 'naCabeca' && sit.alvoDesprevenido) return;   // o mesmo −5 não conta duas vezes
      if (x.k === 'invisivel' && sit.alvoCego) return;   // "não se aplica a alvos cegos"
      let v = x.v || 0;
      if (x.corpo !== undefined || x.distancia !== undefined) v = corpo ? (x.corpo || 0) : (x.distancia || 0);
      if (v) { soma += v; partes.push(x.rot + ' ' + sinal(v)); }
      if (x.falha) falha = Math.max(falha, x.falha);
    });
    return { soma, partes, falha };
  }
  function blocoSituacao(f) {
    const sit = f.situacao || {};
    const chip = x => `<button type="button" class="fi-sit${sit[x.k] ? ' fi-sit--on' : ''}" data-acao="situacao" data-k="${x.k}" aria-pressed="${!!sit[x.k]}" title="${esc(x.dica)}">${esc(x.rot)}</button>`;
    const ligadas = TODAS_SIT.some(x => sit[x.k]);
    const opc = SITUACOES_OPC.filter(x => regra(f, x.regra));
    return `<div class="fi-situacao">
        <span class="fi-sit-tit">🎯 Situação <small>(Tabela 5-3, p. 239 — entra sozinha no 🎲 do ataque)</small></span>
        <span class="fi-sit-grupo"><em>Você:</em> ${SITUACOES.map(chip).join('')}</span>
        <span class="fi-sit-grupo"><em>O alvo:</em> ${SITUACOES_ALVO.map(chip).join('')}</span>
        ${opc.length ? `<span class="fi-sit-grupo"><em>Regras da mesa:</em> ${opc.map(chip).join('')}</span>` : ''}
        ${ligadas ? '<button type="button" class="fi-sit-limpar" data-acao="situacao-limpar">limpar</button>' : ''}
      </div>`;
  }

  function limiteMorte(max) { return Math.min(-10, -Math.floor(max / 2)); }

  //  ── FERIMENTOS & MORTE DO PERSONAGEM (Tormenta20, p. 236) — 26/11/2026 ──
  //  A conta já existia para o melhor amigo; agora vale para a ficha. Pela
  //  regra, cair a 0 PV ou menos É ficar inconsciente e sangrando, e voltar a
  //  PV positivo por cura É recobrar a consciência (e qualquer cura de 1 PV
  //  estabiliza) — por isso as condições entram e saem sozinhas, dizendo o que
  //  fizeram. Chegar ao limite marca 💀 (fora de combate); desmarcar é à mão.
  function poeCond(f, nome) { const k = chaveCond(nome); if (acharCond(k) && f.condicoes.indexOf(k) < 0) { f.condicoes.push(k); return true; } return false; }
  function tiraCond(f, nome) { const i = f.condicoes.indexOf(chaveCond(nome)); if (i >= 0) { f.condicoes.splice(i, 1); return true; } return false; }
  function transicaoVital(f, antes) {
    const agora = pvAtual(f), lim = limiteMorte(pvMax(f)), ditos = [];
    if (antes > 0 && agora <= 0) {
      //  Lesões (Heróis p. 304): entra sozinha; na Morte Alternativa quem dá é o teste
      if (!regra(f, 'morteAlternativa')) {
        if (regra(f, 'ferimentos')) ditos.push(sortearFerimento());
        else if (regra(f, 'lesoes')) { f.regras.lesoes = (f.regras.lesoes || 0) + 1; sujar(f.id, 'regras'); ditos.push('🩹 sofreu uma lesão (' + f.regras.lesoes + ')'); }
      }
    }
    if (regra(f, 'morteAlternativa')) {
      //  Heróis p. 300: não há PV negativo; a 0, inconsciente e moribundo
      if (agora < 0) { f.pv.atual = 0; sujar(f.id, 'pv'); }
      if (antes > 0 && agora <= 0) {
        if (poeCond(f, 'Inconsciente')) sujar(f.id, 'condicoes');
        f.regras.morte.vezes++; f.regras.morte.moribundo = true; sujar(f.id, 'regras');
        ditos.push('☠ moribundo: Teste de Morte CD ' + cdMorte(f));
      } else if (antes <= 0 && agora < antes) ditos.push('☠ sofreu dano moribundo: faça um Teste de Morte CD ' + cdMorte(f));
      if (antes <= 0 && agora > 0) {
        f.regras.morte.moribundo = false; sujar(f.id, 'regras');
        if (tiraCond(f, 'Inconsciente')) sujar(f.id, 'condicoes');
        ditos.push('deixou de estar moribundo');
      }
      return ditos.join(' · ');
    }
    if (antes > 0 && agora <= 0) {
      const a = poeCond(f, 'Inconsciente'), b = poeCond(f, 'Sangrando');
      if (a || b) { sujar(f.id, 'condicoes'); ditos.push('🩸 caiu: inconsciente e sangrando'); }
    }
    if (agora <= lim && regra(f, 'desafiando') && !f.regras.desafiando) { ditos.push('fora do jogo até a próxima cena (não desafiava a morte)'); }
    else if (agora <= lim && !f.morto) { f.morto = true; sujar(f.id, 'morto'); ditos.push('💀 morreu (limite ' + lim + ' PV)'); }
    if (antes <= 0 && agora > 0) {
      const a = tiraCond(f, 'Inconsciente'), b = tiraCond(f, 'Sangrando');
      if (a || b) { sujar(f.id, 'condicoes'); ditos.push('recobrou a consciência'); }
    }
    return ditos.join(' · ');
  }
  function faixaVital(f) {
    const pv = pvAtual(f);
    if (pv > 0) return '';
    if (regra(f, 'morteAlternativa') && !f.morto) return blocoMorte(f);
    const lim = limiteMorte(pvMax(f));
    if (pv <= lim && !f.morto && regra(f, 'desafiando') && !f.regras.desafiando) return '<p class="fi-vital">💤 <strong>Fora do jogo</strong> até a próxima cena — não estava desafiando a morte. <small>Heróis de Arton, p. 297</small></p>';
    if (pv <= lim || f.morto) return '<p class="fi-vital fi-vital--morto">💀 <strong>Morto</strong> — os PV chegaram a ' + pv + ' (o limite é ' + lim + '). <small>Tormenta20, p. 236</small></p>';
    return '<p class="fi-vital">🩸 <strong>Caído</strong> — com 0 PV ou menos fica inconsciente e sangrando (Constituição CD 15 no início do turno). ' +
      'Morre em <strong>' + lim + ' PV</strong>. Estabiliza com Cura (CD 15) ou qualquer cura de 1 PV. <small>Tormenta20, p. 236</small></p>';
  }
  // ═══ ⚖ AS REGRAS OPCIONAIS DA MESA NA FICHA (01/12/2026) ═══════════
  const NOMES_FER = ['Força', 'Destreza', 'Constituição', 'Inteligência', 'Sabedoria', 'Carisma'];
  function sortearFerimento() { return '🩸 ferimento permanente: −1 em ' + NOMES_FER[window.GA_Dados.rolar(6) - 1] + ' (baixe no atributo; só Desejo ou Intervenção Divina curam)'; }
  //  "CD 10 +2 para cada vez além da primeira … e +2 para cada teste que já realizou nessa cena"
  function cdMorte(f) { const m = f.regras.morte; return 10 + 2 * Math.max(0, m.vezes - 1) + 2 * m.testes; }
  function blocoMorte(f) {
    const m = f.regras.morte;
    return '<div class="fi-vital">☠ <strong>' + (m.moribundo === false ? 'Inconsciente, fora de perigo' : 'Moribundo') + '</strong> — ' +
      (m.moribundo === false ? 'estável. ' : 'teste no início do seu turno e ao sofrer dano. Cura (primeiros socorros) com a mesma CD ' + cdMorte(f) + ' estabiliza. ') +
      '<small>Heróis de Arton, p. 300</small><div class="ro-linha">' +
      (m.moribundo === false ? '' : '<button type="button" class="fi-add fi-add--menor" data-acao="ro-morte">🎲 Teste de Morte (CD ' + cdMorte(f) + ')</button><button type="button" class="fi-add fi-add--menor" data-acao="ro-estabilizar">✚ Recebeu primeiros socorros</button>') +
      '</div><span class="fi-res" data-res="ro-morte" hidden></span></div>';
  }
  function testeDeMorte(f) {
    const cd = cdMorte(f), m = f.regras.morte, r = rolar(d20(atr(f, 'con')), quem(f) + ' · Teste de Morte (CD ' + cd + ')', 'ro-morte');
    if (!r) return;
    const d = r.total - cd; m.testes++;
    let t;
    if (d <= -10) { f.morto = true; sujar(f.id, 'morto'); t = '💀 morreu'; }
    else if (d <= -5) {
      if (regra(f, 'ferimentos')) t = sortearFerimento();
      else { f.regras.lesoes = (f.regras.lesoes || 0) + 1; t = '🩹 sofre uma lesão e continua moribundo'; }
    } else if (d < 0) t = 'continua moribundo';
    else if (d >= 5) { m.moribundo = false; f.pv.atual = 1; tiraCond(f, 'Inconsciente'); sujar(f.id, 'pv'); sujar(f.id, 'condicoes'); t = '✔ acorda com 1 PV'; }
    else { m.moribundo = false; t = '✔ estável: acorda em ' + window.GA_Dados.rolar(4) + ' hora(s) com 1 PV'; }
    sujar(f.id, 'regras'); dizerRegra(f, 'Teste de Morte: ' + r.total + ' contra ' + cd + ' — ' + t);
  }
  let recadoRegra = { id: '', t: '' };
  function dizerRegra(f, t) {
    recadoRegra = { id: f.id, t: t };
    if (window.GA_Rolagens) window.GA_Rolagens.publicar({ criatura: '⚖ ' + quem(f), pericia: '', formula: esc(t), tipo: 'critico' });
    salvar(); render();
  }
  function tipoCritico(a) {
    const t = semAcento(String((a && a.tipo) || ''));
    return /corte/.test(t) ? 'corte' : /impacto/.test(t) ? 'impacto' : /perfura/.test(t) ? 'perfuracao' : /acido|eletric|essencia|fogo|frio|psiq|trevas/.test(t) ? 'energia' : 'corte';
  }
  let roEscolha = { tipo: '', local: '' };
  function blocoRegrasAtaque(f) {
    const R = window.GA_RegrasMesa, G = window.GA_CRITICOS;
    if (!R) return '';
    const tem = k => regra(f, k), p = [];
    if (G && (tem('efeitosCriticos') || tem('mirados') || tem('falhas'))) {
      const a = f.ataques[ultimoAtaque] || f.ataques[0] || {}, mult = multAtq(f, a);
      const ops = (l, v) => l.map(o => '<option value="' + o.key + '"' + (o.key === v ? ' selected' : '') + '>' + esc(o.rot) + '</option>').join('');
      p.push('<div class="ro-linha"><select class="fi-sel fi-sel--mini" data-ro="tipo" aria-label="Tipo de dano">' + ops(G.TIPO_OPCOES, roEscolha.tipo || tipoCritico(a)) + '</select>' +
        '<select class="fi-sel fi-sel--mini" data-ro="local" aria-label="Parte do corpo">' + ops(G.LOCAL_OPCOES, roEscolha.local || (tem('mirados') && (f.situacao || {}).miraCabeca ? 'cabeca' : '')) + '</select>' +
        (tem('efeitosCriticos') ? '<button type="button" class="fi-add fi-add--menor" data-acao="ro-efeito" title="1d10 de localização (se não mirou) e 1d10 de severidade, com o modificador do multiplicador">💥 Efeito crítico' + (a.nome ? ' de ' + esc(a.nome) : '') + ' (×' + mult + ')</button>' : '') +
        (tem('mirados') ? '<button type="button" class="fi-add fi-add--menor" data-acao="ro-mira" title="Acertou o ataque mirado e causou dano">🎯 Efeito da mira</button>' : '') +
        (tem('mirados') && !tem('efeitosCriticos') ? '<button type="button" class="fi-add fi-add--menor" data-acao="ro-mira2">🎯 Mira com crítico</button>' : '') +
        (tem('falhas') ? '<button type="button" class="fi-add fi-add--menor" data-acao="ro-falha">💀 Falha crítica (1d100)</button>' : '') + '</div>');
    }
    if (tem('escalando')) {
      const alvo = f.regras.escaladaAlvo, n = f.regras.escalada;
      p.push('<div class="ro-linha"><b>🧗 Escalar</b> <select class="fi-sel fi-sel--mini" data-ro="escala" aria-label="Tamanho da criatura">' + [[1, 'Grande'], [2, 'Enorme'], [4, 'Colossal']].map(x => '<option value="' + x[0] + '"' + (x[0] === alvo ? ' selected' : '') + '>' + x[1] + ' (' + x[0] + ')</option>').join('') + '</select>' +
        '<span>' + n + ' de ' + alvo + (n >= alvo ? ' — <b>na cabeça</b>' : '') + '</span><label>Reflexos dela <input class="fi-num fi-num--mini" type="number" data-ro="reflexos" placeholder="total"></label>' +
        '<label title="Você tem deslocamento de escalada"><input type="checkbox" data-ro="garras"> +5 escalada</label>' +
        '<button type="button" class="fi-add fi-add--menor" data-acao="ro-escalar" data-p="atletismo">🎲 Atletismo</button><button type="button" class="fi-add fi-add--menor" data-acao="ro-escalar" data-p="acrobacia">🎲 Acrobacia</button>' +
        (n ? '<button type="button" class="fi-add fi-add--menor" data-acao="ro-descer">↺ Desceu</button>' : '') + '</div>');
    }
    if (tem('desafiando')) p.push('<div class="ro-linha">' + (f.regras.desafiando ? '🔥 <b>Desafiando a morte</b>: limite de PM +2; se chegar ao limite de PV, morre de verdade. <button type="button" class="fi-add fi-add--menor" data-acao="ro-desafio-fim">Acabou a cena</button>'
      : '<button type="button" class="fi-add fi-add--menor" data-acao="ro-desafiar" title="Só quando há risco real de morrer. Rola 2d6 PM temporários por patamar">🔥 Desafiar a morte</button>') + '</div>');
    if (tem('morteAlternativa') && (f.regras.morte.vezes || f.regras.morte.testes)) p.push('<div class="ro-linha">☠ Nesta cena: moribundo ' + f.regras.morte.vezes + '×, ' + f.regras.morte.testes + ' teste(s). <button type="button" class="fi-add fi-add--menor" data-acao="ro-morte-zera">Nova cena</button></div>');
    const lem = R.lista.filter(r => (r.k === 'oportunidade' || r.k === 'lancinante' || r.k === 'acoesRapidas' || r.k === 'intercalado' || r.k === 'posicionamento' || r.k === 'saqueLimitado') && tem(r.k));
    if (lem.length) p.push('<div class="ro-linha">📖 ' + lem.map(r => '<span title="' + esc(r.t) + '">' + esc(r.n) + '</span>').join(' · ') + '</div>');
    if (recadoRegra.id === f.id && recadoRegra.t) p.push('<p class="ro-res" role="status">' + esc(recadoRegra.t) + '</p>');
    return p.length ? '<div class="ro-bloco"><b>⚖ Regras da mesa</b> <button type="button" class="fi-add fi-add--menor" data-rm-abrir>ver todas</button>' + p.join('') + '</div>' : '';
  }
  let ultimoAtaque = 0;
  function acaoRegra(acao, btn, f) {
    const G = window.GA_CRITICOS, bl = btn.closest('.ro-bloco'), v = k => { const x = bl && bl.querySelector('[data-ro="' + k + '"]'); return x ? x.value : ''; };
    if (acao === 'ro-morte') return testeDeMorte(f);
    if (acao === 'ro-estabilizar') { f.regras.morte.moribundo = false; sujar(f.id, 'regras'); salvar(); return render(); }
    if (acao === 'ro-morte-zera') { f.regras.morte = { vezes: pvAtual(f) <= 0 ? 1 : 0, testes: 0, moribundo: f.regras.morte.moribundo !== false && pvAtual(f) <= 0 }; sujar(f.id, 'regras'); salvar(); return render(); }
    if (acao === 'ro-desafiar') {
      const n = { 'iniciante': 1, 'veterano': 2, 'campeão': 3, 'lenda': 4 }[patamar(nivel(f))];
      const r = window.GA_Rolagens.rolarEPublicar((2 * n) + 'd6', quem(f) + ' · Desafiando a Morte (PM temporários)');
      f.regras.desafiando = true; f.pm.temp = (f.pm.temp || 0) + r.total; f.regras.pmDesafio = r.total;
      sujar(f.id, 'regras'); sujar(f.id, 'pm');
      return dizerRegra(f, '🔥 desafia a morte: +' + r.total + ' PM temporários e +2 no limite de PM até o fim da cena');
    }
    if (acao === 'ro-desafio-fim') {
      f.regras.desafiando = false; f.pm.temp = Math.max(0, (f.pm.temp || 0) - (f.regras.pmDesafio || 0)); f.regras.pmDesafio = 0;
      sujar(f.id, 'regras'); sujar(f.id, 'pm'); return dizerRegra(f, 'deixou de desafiar a morte');
    }
    if (acao === 'ro-descer') { f.regras.escalada = 0; if (f.situacao) delete f.situacao.naCabeca; sujar(f.id, 'regras'); sujar(f.id, 'situacao'); salvar(); return render(); }
    if (acao === 'ro-escalar') {
      const ref = parseInt(v('reflexos'), 10), g = bl.querySelector('[data-ro="garras"]'), bon = g && g.checked ? 5 : 0, P = D.pericia(btn.dataset.p);
      if (isNaN(ref)) { const x = bl.querySelector('[data-ro="reflexos"]'); if (x) x.focus(); return; }
      const r = window.GA_Rolagens.rolarEPublicar(d20(valorPericia(f, P.chave) + bon), quem(f) + ' · escalar criatura (' + P.nome + ')');
      const topo = f.regras.escalada >= f.regras.escaladaAlvo;
      let t = r.total + ' contra ' + ref + ': ';
      if (r.total > ref) { if (topo) t += 'continua na cabeça'; else { f.regras.escalada++; t += 'sobe (' + f.regras.escalada + ' de ' + f.regras.escaladaAlvo + ')'; } }
      else if (r.total <= ref - 5) {
        const n = f.regras.escalada; t += 'cai, fica caído e adjacente';
        if (n) { const d = window.GA_Rolagens.rolarEPublicar((2 * n) + 'd6', quem(f) + ' · queda da criatura'); t += ' — ' + d.total + ' de dano de impacto (aplique com a sua RD)'; }
        f.regras.escalada = 0; if (poeCond(f, 'Caído')) sujar(f.id, 'condicoes');
      } else t += topo ? 'continua na cabeça' : 'não consegue subir';
      f.situacao = f.situacao || {};
      if (f.regras.escalada >= f.regras.escaladaAlvo) f.situacao.naCabeca = true; else delete f.situacao.naCabeca;
      sujar(f.id, 'regras'); sujar(f.id, 'situacao'); return dizerRegra(f, '🧗 ' + t);
    }
    if (!G) return;
    if (acao === 'ro-falha') { const d = window.GA_Dados.rolar(100); return dizerRegra(f, '💀 Falha crítica (1d100 = ' + d + '): ' + G.FALHAS[d - 1]); }
    const tipo = v('tipo') || 'corte'; let local = v('local'), como = '';
    const mirado = !!local;
    if (!mirado && acao === 'ro-efeito' && regra(f, 'mirados') && (f.situacao || {}).miraMembro) return pedirParte(bl);
    if (!mirado && acao !== 'ro-efeito') return pedirParte(bl);
    if (!mirado) { const d = window.GA_Dados.rolar(10), e = G.LOCAL.find(l => d >= l.min && d <= l.max); local = e.key; como = e.rot + ' (1d10 = ' + d + ')'; }
    else como = G.LOCAL_ROT[local] + ' (mirado)';
    let faixa = acao === 'ro-mira' ? 0 : 1, sev = '';
    if (acao === 'ro-efeito') {
      const a = f.ataques[ultimoAtaque] || f.ataques[0] || {}, m = Math.min(5, Math.max(2, multAtq(f, a) + ((f.situacao || {}).naCabeca && regra(f, 'escalando') ? 1 : 0)));
      const d = window.GA_Dados.rolar(10), mod = G.SEV_MOD['x' + m] || 0;
      faixa = G.faixaSeveridade(d + mod); sev = ', severidade ' + (d + mod) + ' (1d10 = ' + d + (mod ? ' +' + mod : '') + ')';
    }
    //  "cumulativos com os das severidades inferiores"
    const L = G.TABELA[tipo][local], antes = L.slice(0, faixa).map(x => x.txt);
    roEscolha = { tipo: tipo, local: mirado ? local : '' };
    return dizerRegra(f, '💥 ' + como + sev + ': ' + L[faixa].txt + (antes.length ? ' — e também: ' + antes.join('; ') : ''));
  }
  function pedirParte(bl) { const x = bl && bl.querySelector('[data-ro="local"]'); if (x) { x.focus(); x.title = 'Escolha a parte do corpo'; } }
  //  RD: a do livro (a maior das gerais) e a combinada (p. 304)
  function rdTotal(f) {
    //  ⚡ a RD dos poderes (bárbaro, Encastelado…) é geral: entra como uma linha "geral"
    let g = autoDe(f, 'rd').reduce((m, x) => Math.max(m, x.v), 0), a = 0, e = 0;
    (f.reducoes || []).forEach(x => {
      const n = parseInt(x.valor, 10) || 0;
      if (x.peca === 'armadura') a = Math.max(a, n); else if (x.peca === 'escudo') e = Math.max(e, n);
      else if (!semAcento(x.do_).trim() || /^(geral|todo|tudo|dano)/.test(semAcento(x.do_).trim())) g = Math.max(g, n);
    });
    return regra(f, 'rdCombinada') && a && e ? { v: Math.max(g, a + e), t: 'armadura ' + a + ' + escudo ' + e + (g > a + e ? '; a geral ' + g + ' é maior' : '') } : { v: Math.max(g, a, e), t: '' };
  }
  function estadoAmigo(f, a) {
    const pv = pvAmigoAtual(f, a), max = pvAmigoMax(f, a);
    if (pv <= limiteMorte(max)) return 'morto';
    return pv <= 0 ? 'caido' : '';
  }
  function textoEstado(f, a) {
    const e = estadoAmigo(f, a);
    if (e === 'morto') return '💀 <strong>Morto.</strong> O treinador fica atordoado por 1d4 rodadas, e um novo ' +
      'melhor amigo se treina com um mês de trabalho (p. 17).';
    if (e === 'caido') return '🩸 <strong>Caído</strong>, com 0 PV ou menos — morre em −' +
      Math.abs(limiteMorte(pvAmigoMax(f, a))) + ' PV (Tormenta20, p. 236).';
    return '';
  }

  // "Defesa. 10 + Destreza + Carisma do treinador + metade do nível do
  // treinador." Treinamento Defensivo troca a metade pelo nível; Veloz, +2.
  function defesaAmigo(f, a) {
    const n = nivelDoAmigo(f);
    return 10 + (a.atributos.des || 0) + atr(f, 'car') +
      (temTruque(a, 'treinamento-defensivo') ? n : Math.floor(n / 2)) +
      (temTruque(a, 'veloz') ? 2 : 0) + (a.defOutros || 0);
  }

  // Treinada por escolha (as 3 da p. 20), pelo tipo (o animal) ou pelo
  // truque Veloz (Atletismo — "se já for, recebe +2 nessa perícia").
  function treinoAmigo(a, k) {
    const T = D.tipoAmigo(a.tipo);
    const doTipo = !!(T && T.treina && T.treina.indexOf(k) >= 0);
    const doVeloz = k === 'atletismo' && temTruque(a, 'veloz');
    const escolhida = !!(a.pericias[k] && a.pericias[k].treinada);
    return { treinada: escolhida || doTipo || doVeloz, escolhida: escolhida, doTipo: doTipo, doVeloz: doVeloz };
  }
  function valorPericiaAmigo(f, a, k) {
    const P = D.pericia(k);
    if (!P) return 0;
    const n = nivelDoAmigo(f), t = treinoAmigo(a, k);
    let v = Math.floor(n / 2) + (a.atributos[P.atr] || 0) + treino(n, t.treinada) + ((a.pericias[k] || {}).outros || 0);
    if (t.doVeloz && (t.escolhida || t.doTipo)) v += 2;
    return v;
  }
  // As 3 que o jogador escolheu — as do tipo não contam, vêm de graça.
  function escolhidasAmigo(a) {
    return D.AMIGO.pericias.filter(k => { const t = treinoAmigo(a, k); return t.escolhida && !t.doTipo; }).length;
  }

  // Treinamento Marcial: +2, e +1 por patamar acima de iniciante.
  function marcialAmigo(f, a) {
    if (!temTruque(a, 'treinamento-marcial')) return 0;
    const n = nivelDoAmigo(f);
    return 2 + (n >= 17 ? 3 : n >= 11 ? 2 : n >= 5 ? 1 : 0);
  }
  function valorAtaqueAmigo(f, a, x) {
    return valorPericiaAmigo(f, a, x.pericia) + (x.extra || 0) +
      (temTruque(a, 'amigo-feroz') ? 2 : 0) + marcialAmigo(f, a);
  }
  // O dano é o dado da arma + a Força (corpo a corpo) + Treinamento
  // Marcial. Aqui a ficha soma sozinha, ao contrário dos ataques do
  // personagem: a arma é a do livro e a Força é a do bicho, que ninguém
  // lembra de corrigir quando o Condicionamento Especial a sobe.
  //  E o dado já sai ANDADO na Tabela 3-2 (15/09/2026): os passos que o
  //  jogador escreveu, mais os dos truques que dizem que o dano das armas
  //  naturais "aumenta em um passo" — o Amigão e o Amigo Feroz. Esses
  //  entram sozinhos, como a Força, porque são do bicho e não da arma.
  function passosDosTruques(a) {
    const p = [];
    if (temTruque(a, 'amigao')) p.push('Amigão');
    if (temTruque(a, 'amigo-feroz')) p.push('Amigo Feroz');
    return p;
  }
  function fontesDePassos(x, a) {
    const p = passosDosTruques(a).map(t => t + ' +1');
    if (!p.length) return '';
    if (passosDe(x.passos)) p.push('outros ' + sinal(passosDe(x.passos)));
    return p.join(' · ');
  }
  function danoAmigo(f, a, x) {
    if (!String(x.dano || '').trim()) return '';
    const dado = danoDoAtaque(x, passosDosTruques(a).length).expr;
    const b = (x.pericia === 'luta' ? (a.atributos.for || 0) : 0) + marcialAmigo(f, a);
    return b ? dado + (b > 0 ? '+' : '-') + Math.abs(b) : dado;
  }

  // RD: a do Treino Intensivo (5; 10 no 11º nível; 15 no 17º) e a do
  // truque Redução de Dano. São habilidades diferentes, e "efeitos de
  // habilidades e perícias acumulam entre si" (p. 226).
  function rdAmigo(f, a) {
    const nt = nivelTreinador(f), partes = [];
    if (f.treinador.treino === 'intensivo' && nt >= 5) {
      partes.push({ v: nt >= 17 ? 15 : nt >= 11 ? 10 : 5, de: 'Treino Intensivo' });
    }
    if (temTruque(a, 'reducao-de-dano')) partes.push({ v: 5, de: 'truque' });
    return partes;
  }
  function textoRd(f, a) {
    const p = rdAmigo(f, a);
    if (!p.length) return '';
    const total = p.reduce((s, x) => s + x.v, 0);
    return 'RD <strong>' + total + '</strong> <em>(' + p.map(x => x.de + (p.length > 1 ? ' ' + x.v : '')).join(' + ') + ')</em>';
  }
  function deslocAmigo(a) { return (a.deslocamento || 0) + (temTruque(a, 'veloz') ? 3 : 0); }

  // "Ele começa com dois truques a sua escolha e recebe um novo truque a
  // cada três níveis seguintes" (p. 17): 2, 3 no 4º, 4 no 7º… O Treino
  // Intensivo dá mais um, e outro no 11º. O poder Ensinar Truque a ficha
  // não conhece — por isso a conta DIZ, e não trava.
  function truquesDoNivel(f) {
    const n = nivelTreinador(f);
    if (n < 1) return 0;
    let t = 2 + Math.floor((n - 1) / 3);
    if (f.treinador.treino === 'intensivo' && n >= 5) t += n >= 11 ? 2 : 1;
    return t;
  }
  function contaTruques(f, a) {
    const tem = Object.keys(a.truques).reduce((s, k) => s + (a.truques[k] || 0), 0);
    const da = truquesDoNivel(f);
    return '<strong>' + tem + '</strong> marcado' + (tem === 1 ? '' : 's') + ' · o nível dá <strong>' + da + '</strong>' +
      (tem > da ? ' <em>— passou; o poder Ensinar Truque dá mais um por patamar</em>' : '');
  }
  // Amigo Veterano e Amigo Mestre sobem o degrau do parceiro (p. 21).
  function degrauParceiro(a) {
    return temTruque(a, 'amigo-mestre') ? 'mestre' : temTruque(a, 'amigo-veterano') ? 'veterano' : 'iniciante';
  }

  function contaPvAmigo(f, a) {
    const n = nivelDoAmigo(f), con = a.atributos.con || 0;
    let t = 'PV = ' + D.AMIGO.pvBase + sinalCon(con) +
      (n > 1 ? ' + ' + (n - 1) + '×(' + D.AMIGO.pvNivel + sinalCon(con) + ')' : '');
    if (f.treinador.treino === 'intensivo') t += ' + 4×' + n + ' <em>(Treino Intensivo)</em>';
    if (a.pvOutros) t += ' ' + sinal(a.pvOutros);
    return t;
  }
  function contaDefAmigo(f, a) {
    const n = nivelDoAmigo(f);
    const p = ['10', 'Des ' + sinal(a.atributos.des || 0), 'Car do treinador ' + sinal(atr(f, 'car')),
      temTruque(a, 'treinamento-defensivo') ? 'nível ' + n + ' (Treinamento Defensivo)' : 'metade do nível ' + Math.floor(n / 2)];
    if (temTruque(a, 'veloz')) p.push('Veloz 2');
    if (a.defOutros) p.push('outros ' + sinal(a.defOutros));
    return 'Defesa = ' + p.join(' + ').replace(/\+ -/g, '− ');
  }

  // Trocar de tipo tira o pacote do velho e põe o do novo (p. 20–21).
  function trocarTipo(a, de, para) {
    const A = D.tipoAmigo(de), B = D.tipoAmigo(para);
    if (A && A.atr) Object.keys(A.atr).forEach(k => { a.atributos[k] = (a.atributos[k] || 0) - A.atr[k]; });
    if (B && B.atr) Object.keys(B.atr).forEach(k => { a.atributos[k] = (a.atributos[k] || 0) + B.atr[k]; });
  }
  // Os truques de número fixo (Amigão: +1 For e Enorme; Anatomia
  // Humanoide: Int –2 em vez de –4) entram ao ligar e saem ao desligar.
  function pacoteTruque(a, T, estava, fica) {
    if (estava === fica) return;
    const s = fica ? 1 : -1;
    if (T.atr) Object.keys(T.atr).forEach(k => { a.atributos[k] = (a.atributos[k] || 0) + s * T.atr[k]; });
    if (T.tamanho) {
      if (fica) a.tamanho = T.tamanho;
      else if (a.tamanho === T.tamanho) a.tamanho = 'Grande';       // o Amigão pede um amigo Grande
    }
  }

  // ═══ 🤝 PARCEIROS (Tormenta 20, p. 259–262) ═══════════════════════
  //  O pedido dele: "eles também têm até uma pequena abinha de
  //  'Parceiros' já contando com os limites dependendo do nosso nível".
  //  O limite é da p. 260 e é de patamar, não de nível solto: 1 até o
  //  4º, 2 do 5º ao 16º, 3 do 17º em diante.
  //  A ficha CONTA e AVISA, mas não impede — porque o próprio livro
  //  prevê o parceiro temporário além do limite (do qual você não se
  //  beneficia, mas pode passar adiante) e porque meia dúzia de poderes
  //  dão parceiro "que não conta em seu limite". É o que a chave ☆ de
  //  cada linha faz: tira aquele parceiro da conta.
  function limiteParceiros(f) {
    const P = window.GA_PARCEIROS;
    return P ? P.limite(nivel(f)) : { quantos: 1, patamar: 'iniciante' };
  }
  function parceirosQueContam(f) {
    return (f.parceiros || []).filter(p => !p.fora).length;
  }
  function blocoParceiros(f) {
    const P = window.GA_PARCEIROS;
    if (!P) return '';
    const lim = limiteParceiros(f);
    const contam = parceirosQueContam(f);
    const estado = contam > lim.quantos ? 'acima' : contam === lim.quantos ? 'cheio' : 'ok';

    const grupos = [];
    P.TIPOS.forEach(t => {
      let g = grupos.find(x => x.nome === t.grupo);
      if (!g) { g = { nome: t.grupo, itens: [] }; grupos.push(g); }
      g.itens.push(t);
    });

    const linhas = (f.parceiros || []).map((p, i) => {
      const t = P.porId(p.tipo);
      const nvl = (P.NIVEIS.find(n => n.id === p.nivel) || P.NIVEIS[0]);
      const beneficio = t ? (t[p.nivel] || '') : '';
      const opsTipo = '<option value="">— escolha o tipo —</option>' + grupos.map(g =>
        `<optgroup label="${esc(g.nome)}">` + g.itens.map(x =>
          `<option value="${esc(x.id)}" ${x.id === p.tipo ? 'selected' : ''}>${esc(x.nome)}${
            x.tamanho ? ' (' + esc(x.tamanho) + ')' : ''}</option>`).join('') + '</optgroup>').join('');
      const opsNvl = P.NIVEIS.map(n =>
        `<option value="${n.id}" ${n.id === p.nivel ? 'selected' : ''}>${esc(n.nome)}</option>`).join('');
      return `
        <li class="fi-parc ${p.fora ? 'fi-parc--fora' : ''} ${p.ferido ? 'fi-parc--ferido' : ''}">
          <input class="fi-txt fi-parc-nome" type="text" value="${esc(p.nome)}" data-campo="parceiros.${i}.nome"
                 placeholder="o nome dele — Ilde, o cavalo; a cavaleira do barão…" autocomplete="off">
          <select class="fi-sel fi-sel--mini" data-campo="parceiros.${i}.tipo" title="Tipo de parceiro (p. 260–262)">${opsTipo}</select>
          <select class="fi-sel fi-sel--mini" data-campo="parceiros.${i}.nivel"
                  title="Nível de poder do parceiro. É uma classificação abstrata, que não diz classe nem nível do NPC, e fica a cargo do mestre (p. 260).">${opsNvl}</select>
          <button type="button" class="fi-mini ${p.fora ? 'fi-mini--on' : ''}" data-acao="parc-fora" data-i="${i}"
                  aria-pressed="${!!p.fora}"
                  title="${p.fora
                    ? 'Fora da conta: este parceiro NÃO conta no seu limite (é o que dizem os poderes que dão parceiro «que não conta em seu limite»). Clique para voltar a contar.'
                    : 'Clique se este parceiro NÃO conta no seu limite — é o que dizem vários poderes de classe e de distinção.'}">☆</button>
          <button type="button" class="fi-mini ${p.ferido ? 'fi-mini--on' : ''}" data-acao="parc-ferido" data-i="${i}"
                  aria-pressed="${!!p.ferido}"
                  title="${p.ferido
                    ? 'Ferido (variante Parceiros Vulneráveis, p. 262): um novo «1» no ' + nvl.dado + ' e ele morre. Clique para curá-lo.'
                    : 'Marcar como ferido — só na variante Parceiros Vulneráveis (p. 262), em que se rola um ' + nvl.dado + ' por parceiro a cada dano que você sofre.'}">🩹</button>
          <button type="button" class="fi-mini ${p.aberto ? 'fi-mini--on' : ''}${p.notas && !p.aberto ? ' fi-mini--tem' : ''}"
                  data-acao="parc-texto" data-i="${i}" aria-pressed="${!!p.aberto}"
                  title="${p.aberto ? 'Dobrar o texto deste parceiro' : 'Escrever sobre ele — quem é, de onde veio, quais perícias ele escolheu'}">✎</button>
          <button type="button" class="fi-mini fi-mini--x" data-acao="tira-parceiro" data-i="${i}"
                  title="Tirar este parceiro">✕</button>
          <p class="fi-parc-benef">${t
            ? `<em>${esc(t.resumo)}</em> <strong>${esc(nvl.nome)}:</strong> ${esc(beneficio)}` +
              (t.nota ? ` <span class="fi-parc-nota">${esc(t.nota)}</span>` : '')
            : '<em>Escolha o tipo e o benefício do livro aparece aqui.</em>'}</p>
          ${p.aberto ? `
          <div class="ga-rich-wrap ga-rich-wrap--barra fi-parc-texto" data-jog-edita>
            ${window.GA_barraRica ? window.GA_barraRica() : ''}
            <div class="fi-texto ga-rich" contenteditable="true" spellcheck="true"
                 data-campo="parceiros.${i}.notas"
                 data-ph="Quem é, de onde veio, que perícias o Ajudante escolheu, o tipo de dano do Destruidor…"
                 >${rico(p.notas)}</div>
          </div>` : ''}
        </li>`;
    }).join('');

    return `
      <div class="fi-cartao fi-bloco fi-parceiros">
        <h2 class="fi-cartao-tit">🤝 Parceiros
          <span class="fi-parc-placar fi-parc-placar--${estado}"
                title="Limite do seu patamar (p. 260): 1 parceiro até o 4º nível, 2 do 5º ao 16º, 3 do 17º em diante.">
            <strong>${contam}</strong> / ${lim.quantos}
            <em>${esc(lim.patamar)}</em></span>
          <span class="fi-pod-botoes">
            <button type="button" class="fi-add fi-add--menor" data-acao="add-parceiro">＋ Acrescentar parceiro</button>
          </span>
        </h2>
        ${estado === 'acima' ? `
        <p class="fi-parc-aviso">⚠ Você está com <strong>${contam}</strong> parceiros contando para um limite de
          <strong>${lim.quantos}</strong>. O livro não proíbe: diz que, se um efeito fornecer um parceiro temporário
          além do limite, <em>você não se beneficia dele — mas pode passá-lo para outro personagem</em> (p. 260).
          Se um deles vier de um poder que diz “não conta em seu limite”, marque o <strong>☆</strong> na linha dele.</p>` : ''}
        <ul class="fi-parc-lista">${linhas ||
          '<li class="fi-atq-vazio">Nenhum parceiro ainda. Parceiros são NPCs que se aventuram com o grupo: não têm turno e não agem — cada um ajuda <strong>um</strong> personagem com um bônus, conforme o tipo e o nível de poder.</li>'}</ul>
        <details class="fi-parc-regras">
          <summary>📖 As regras de parceiro, em miúdo</summary>
          <ul class="fi-parc-regras-lista">
            ${P.REGRAS.map(r => `<li>${r}</li>`).join('')}
          </ul>
          <p class="fi-nota">${esc(P.FONTE)}</p>
        </details>
      </div>`;
  }

  function blocoAmigos(f) {
    if (nivelTreinador(f) < 1) return '';
    const cfg = f.treinador;
    const opcoes = [
      ['', '— ainda não escolhido —'],
      ['numeros', 'Conquistar pelos Números — um segundo amigo'],
      ['intensivo', 'Treino Intensivo — +4 PV por nível, RD e um truque'],
    ].map(([v, r]) => `<option value="${v}" ${cfg.treino === v ? 'selected' : ''}>${esc(r)}</option>`).join('');
    const cabem = cfg.treino === 'numeros' ? 2 : 1;
    return `
      <div class="fi-cartao fi-amigos">
        <h2 class="fi-cartao-tit">🐾 Melhor amigo
          <span class="fi-cartao-nota">o parceiro do treinador, com ficha completa — Heróis de Arton, p. 20</span>
        </h2>
        <div class="fi-am-opcoes">
          <label class="fi-campo fi-campo--largo"><span class="fi-rot">Treino especializado (5º nível)</span>
            <select class="fi-sel" data-campo="treinador.treino" title="Heróis de Arton, p. 19">${opcoes}</select></label>
          <button type="button" class="fi-am-chave ${cfg.ecletico ? 'fi-am-chave--on' : ''}" data-acao="am-ecletico"
                  aria-pressed="${cfg.ecletico}"
                  title="Poder Treinador Eclético (p. 19): os amigos usam o nível de personagem, em vez do de treinador, para PV, perícias e Defesa">
            ${cfg.ecletico ? '✓' : '＋'} Treinador Eclético</button>
          <span class="fi-am-nivel" title="Para o amigo vale o nível de treinador (p. 20) — ou o de personagem, com Treinador Eclético">
            nível do amigo <strong data-der="am:nivel">${nivelDoAmigo(f)}</strong></span>
        </div>
        ${f.amigos.map((a, i) => cartaoAmigo(f, a, i)).join('') ||
          `<p class="fi-am-vazio">O melhor amigo ainda não está na ficha. O botão abaixo o cria com as regras da
            p. 20: For 1, Des 1, Con 1, Int –4, Sab 1, Car 0, 16 PV e uma arma natural de 1d8.</p>`}
        ${f.amigos.length < cabem ? `<button type="button" class="fi-add" data-acao="am-criar">${
          f.amigos.length ? '＋ O segundo melhor amigo (Conquistar pelos Números)' : '🐾 Criar o melhor amigo'}</button>` : ''}
        <datalist id="fiArmasNaturais">${(D.ARMAS_NATURAIS || []).map(w =>
          `<option value="${esc(w.nome)}">${esc(w.tipo)}</option>`).join('')}</datalist>
      </div>`;
  }
  // A arma da Tabela 2-1 com este nome, se for uma delas — sem ligar para
  // maiúscula nem acento ("mordida", "pinca").
  function armaNatural(nome) {
    const k = semAcento(String(nome || '').trim());
    return (D.ARMAS_NATURAIS || []).find(w => semAcento(w.nome) === k) || null;
  }
  // Escolher uma arma da tabela preenche o tipo de dano dela — a não ser
  // que o jogador tenha escrito outra coisa ali ("perfuração e veneno"):
  // só troca o que está vazio ou é um dos três tipos do livro.
  const TIPOS_DA_TABELA = ['corte', 'impacto', 'perfuracao'];     // sem acento, para comparar
  function tipoDaArma(x) {
    const w = armaNatural(x.nome);
    if (!w || w.tipo === x.tipo) return false;
    if (x.tipo && TIPOS_DA_TABELA.indexOf(semAcento(x.tipo).trim()) < 0) return false;
    x.tipo = w.tipo;
    return true;
  }

  function cartaoAmigo(f, a, i) {
    const T = D.tipoAmigo(a.tipo), P = D.parceiro(a.parceiro);
    const opts = (itens, atual, rot) => '<option value="">' + rot + '</option>' + itens.map(x =>
      `<option value="${x.chave}" ${x.chave === atual ? 'selected' : ''}>${esc(x.nome)}</option>`).join('');
    const opsTam = D.AMIGO.tamanhos.map(t =>
      `<option value="${esc(t)}" ${t === a.tamanho ? 'selected' : ''}>${esc(t)}</option>`).join('');
    const degrau = degrauParceiro(a);
    const max = pvAmigoMax(f, a), atual = pvAmigoAtual(f, a);
    const estado = textoEstado(f, a);
    const dir = !!direcionar[a.id];
    const aberto = !!truquesAbertos[a.id];
    const truques = D.TRUQUES.filter(t => aberto || temTruque(a, t.chave));

    return `
      <div class="fi-am">
        <div class="fi-am-cab">
          <label class="fi-campo fi-campo--largo"><span class="fi-rot">Nome</span>
            <input class="fi-txt fi-txt--nome" type="text" value="${esc(a.nome)}" data-campo="amigos.${i}.nome"
                   placeholder="o nome do bicho" autocomplete="off"></label>
          <label class="fi-campo"><span class="fi-rot">Espécie</span>
            <input class="fi-txt" type="text" value="${esc(a.especie)}" data-campo="amigos.${i}.especie"
                   placeholder="lobo, golem, espírito…" autocomplete="off"></label>
        </div>
        <div class="fi-am-cab">
          <label class="fi-campo fi-campo--curto"><span class="fi-rot">Tipo</span>
            <select class="fi-sel" data-campo="amigos.${i}.tipo" title="Heróis de Arton, p. 20–21">${opts(D.TIPOS_AMIGO, a.tipo, '— tipo —')}</select></label>
          <label class="fi-campo fi-campo--curto"><span class="fi-rot">Tamanho</span>
            <select class="fi-sel" data-campo="amigos.${i}.tamanho">${opsTam}</select></label>
          <label class="fi-campo fi-campo--largo"><span class="fi-rot">Tipo de parceiro</span>
            <select class="fi-sel" data-campo="amigos.${i}.parceiro" title="Tormenta20, p. 260–262">${opts(D.PARCEIROS, a.parceiro, '— o que ele faz por você —')}</select></label>
        </div>
        ${T ? `<p class="fi-am-linha"><strong>${esc(T.nome)}.</strong> ${esc(T.texto)}
          <em>${T.treina ? 'Os atributos do tipo já estão somados e as duas perícias já vêm treinadas.' : 'Os atributos do tipo já estão somados.'}</em></p>` : ''}
        ${P ? `<p class="fi-am-linha fi-am-linha--parc"><strong>🤝 ${esc(P.nome)} ${degrau}:</strong> ${esc(P[degrau])}
          ${P.nota ? esc(P.nota) + ' ' : ''}<em>Só vale com ele em alcance curto de você.</em></p>` : ''}

        <div class="fi-am-grade">
          <div class="fi-am-sub">
            <h3 class="fi-am-tit">Atributos</h3>
            <div class="fi-atr-grade">${D.ATRIBUTOS.map(x => `
              <label class="fi-atr">
                <span class="fi-atr-nome">${esc(x.curto)}</span>
                <input class="fi-atr-val" type="number" value="${a.atributos[x.chave]}"
                       data-campo="amigos.${i}.atributos.${x.chave}" title="${esc(x.nome)} — o tipo já está somado">
              </label>`).join('')}</div>
          </div>
          <div class="fi-am-sub">
            <h3 class="fi-am-tit">Vida &amp; Defesa</h3>
            <div class="fi-medidor">
              <span class="fi-medidor-rot">PV</span>
              <button type="button" class="fi-passo" data-acao="am-pv-menos" data-i="${i}" title="−1 PV">−</button>
              <input class="fi-medidor-val" type="number" value="${atual}" data-campo="amigosPv.${esc(a.id)}"
                     title="PV atual — em branco, volta a cheio">
              <span class="fi-medidor-max">/ <strong data-der="am:${i}:pvmax">${max}</strong></span>
              <button type="button" class="fi-passo" data-acao="am-pv-mais" data-i="${i}" title="+1 PV">+</button>
            </div>
            <div class="fi-barra-pv">
              <span class="fi-barra-parte" data-der="am:${i}:pvbarra" style="width:${porcento(Math.max(0, atual), max)}%"></span>
            </div>
            <p class="fi-am-estado" data-der="am:${i}:estado" ${estado ? '' : 'hidden'}>${estado}</p>
            <div class="fi-grande">
              <span class="fi-grande-rot">Defesa</span>
              <strong class="fi-grande-val" data-der="am:${i}:def">${defesaAmigo(f, a)}</strong>
              <span class="fi-am-rd" data-der="am:${i}:rd">${textoRd(f, a)}</span>
            </div>
            <div class="fi-linha"><span>Deslocamento</span>
              <span><strong data-der="am:${i}:desloc">${deslocAmigo(a)}</strong> m
                (<strong data-der="am:${i}:quad">${quadrados(deslocAmigo(a))}</strong> quadrados)</span></div>
            <div class="fi-extras">
              <label class="fi-extra"><span>＋ PV máximo</span>
                <input class="fi-num" type="number" value="${a.pvOutros}" data-campo="amigos.${i}.pvOutros"></label>
              <label class="fi-extra"><span>Defesa: outros</span>
                <input class="fi-num" type="number" value="${a.defOutros}" data-campo="amigos.${i}.defOutros"
                       title="Os itens que ele veste (até dois) e o que mais somar"></label>
              <label class="fi-extra"><span>Desloc. base (m)</span>
                <input class="fi-num" type="number" min="0" step="1.5" value="${a.deslocamento}" data-campo="amigos.${i}.deslocamento"
                       title="12m pelo livro; a montaria usa o que ela fornece. O Veloz soma +3m sozinho."></label>
            </div>
            <p class="fi-conta" data-der="am:${i}:pvconta">${contaPvAmigo(f, a)}</p>
            <p class="fi-conta" data-der="am:${i}:defconta">${contaDefAmigo(f, a)}</p>
          </div>
        </div>

        <div class="fi-am-bloco">
          <h3 class="fi-am-tit">Perícias
            <span class="fi-cartao-nota">${escolhidasAmigo(a)} de ${D.AMIGO.escolhe} escolhidas${T && T.treina ? ', fora as do tipo' : ''}</span></h3>
          <button type="button" class="fi-am-dir ${dir ? 'fi-am-dir--on' : ''}" data-acao="am-direcionar" data-i="${i}"
                  aria-pressed="${dir}"
                  title="Direcionar (p. 17): com ele em alcance curto, gaste 2 PM para somar o seu Carisma no teste de perícia dele — e o ataque é teste de perícia">
            📣 ${dir ? 'Direcionando — o próximo teste soma Car' : 'Direcionar o próximo teste: 2 PM, Car'}
            <strong data-der="am:car">${sinal(atr(f, 'car'))}</strong></button>
          <ul class="fi-per-lista fi-per-lista--am">${D.AMIGO.pericias.map(k => linhaPericiaAmigo(f, a, i, k)).join('')}</ul>
        </div>

        <div class="fi-am-bloco">
          <h3 class="fi-am-tit">Ataques
            <span class="fi-cartao-nota">escreva só o dado da arma — a Força${marcialAmigo(f, a) ? ' e o Treinamento Marcial entram' : ' entra'} sozinha${marcialAmigo(f, a) ? 's' : ''}</span></h3>
          ${a.ataques.length ? lugarDoAlvo(f) : ''}
          <div class="fi-atq-cab fi-atq--am">
            <span>Arma</span><span>Perícia</span><span>Extra</span><span>Ataque</span>
            <span>Dado</span><span title="Passos de dano — Tabela 3-2, p. 143">Passos</span><span></span><span>Crítico</span><span></span><span>Tipo</span><span></span>
          </div>
          <ul class="fi-atq-lista">${a.ataques.map((x, j) => linhaAtaqueAmigo(f, a, i, x, j)).join('') ||
            '<li class="fi-atq-vazio">Nenhuma arma natural.</li>'}</ul>
          <button type="button" class="fi-add fi-add--menor" data-acao="am-add-atq" data-i="${i}">＋ Arma natural</button>
          ${notaAtaquesAmigo(a)}
        </div>

        <div class="fi-am-bloco">
          <h3 class="fi-am-tit">Truques
            <span class="fi-cartao-nota" data-der="am:${i}:truq">${contaTruques(f, a)}</span>
            <button type="button" class="fi-mini fi-am-ver" data-acao="am-ver-truques" data-i="${i}">
              ${aberto ? '▴ só os marcados' : '▾ ver os ' + D.TRUQUES.length}</button></h3>
          ${truques.length ? `<ul class="fi-apr-lista">${truques.map(t => linhaTruque(a, i, t)).join('')}</ul>`
            : '<p class="fi-am-vazio">Nenhum truque marcado ainda — o ▾ mostra os 22 do livro, com o texto de cada um.</p>'}
        </div>

        <div class="fi-am-bloco">
          <h3 class="fi-am-tit">Anotações
            <span class="fi-cartao-nota">o que ele veste (até dois itens), como ele é, de onde veio…</span></h3>
          ${caixaRicaCampo('amigos.' + i + '.notas', a.notas, 'Itens vestidos, manias, a história de vocês dois…')}
        </div>
        <div class="fi-am-rodape">
          <button type="button" class="fi-remover" data-acao="am-tirar" data-i="${i}">✕ Tirar ${esc(nomeAmigo(a))} da ficha</button>
        </div>
      </div>`;
  }

  function linhaPericiaAmigo(f, a, i, k) {
    const P = D.pericia(k), t = treinoAmigo(a, k), v = valorPericiaAmigo(f, a, k);
    const selo = t.doTipo ? 'do tipo' : (t.doVeloz ? (t.escolhida ? 'Veloz +2' : 'Veloz') : '');
    return `
      <li class="fi-per ${t.treinada ? 'fi-per--treinada' : ''}">
        ${t.doTipo
          ? `<span class="fi-per-check fi-per-check--auto" aria-pressed="true" title="Treinada pelo tipo — vem de graça">✓</span>`
          : botaoTreinar(t.escolhida, 'data-acao="am-treinar" data-i="' + i + '" data-p="' + k + '"')}
        <button type="button" class="fi-per-rolar" data-acao="am-rolar-per" data-i="${i}" data-p="${k}"
                title="Rolar 1d20 ${sinal(v)} de ${esc(P.nome)}">
          <span class="fi-per-nome">${esc(P.nome)}</span>
          <span class="fi-per-atr">${esc(atrCurto(P.atr))}</span>
          <span class="fi-per-val" data-der="am:${i}:per:${k}">${sinal(v)}</span>
          <span class="fi-per-dado" aria-hidden="true">🎲</span>
        </button>
        <input class="fi-num fi-num--mini" type="number" value="${a.pericias[k].outros}"
               data-campo="amigos.${i}.pericias.${k}.outros" title="Outros bônus nesta perícia">
        <span class="fi-per-marcas">${selo ? '<span class="fi-selo">' + selo + '</span>' : ''}${
          P.resist ? '<span class="fi-selo fi-selo--res" title="Teste de resistência">resistência</span>' : ''}${
          P.ataque ? '<span class="fi-selo fi-selo--atq" title="Teste de ataque ' + esc(P.ataque) + '">ataque</span>' : ''}</span>
        <span class="fi-res" data-res="am:${i}:per:${k}" hidden></span>
      </li>`;
  }

  function linhaAtaqueAmigo(f, a, i, x, j) {
    const v = valorAtaqueAmigo(f, a, x), dano = danoAmigo(f, a, x);
    return `
      <li class="fi-atq fi-atq--am">
        <input class="fi-txt fi-txt--atq" type="text" value="${esc(x.nome)}" data-campo="amigos.${i}.ataques.${j}.nome"
               list="fiArmasNaturais" placeholder="mordida, garra…" autocomplete="off"
               title="As 12 armas naturais de Ameaças de Arton (p. 374) aparecem como sugestão — escolher uma preenche o tipo de dano">
        <select class="fi-sel fi-sel--mini" data-campo="amigos.${i}.ataques.${j}.pericia" title="Com qual perícia ele ataca">
          <option value="luta" ${x.pericia === 'luta' ? 'selected' : ''}>Luta</option>
          <option value="pontaria" ${x.pericia === 'pontaria' ? 'selected' : ''}>Pontaria</option>
        </select>
        <input class="fi-num fi-num--mini" type="number" value="${x.extra}" data-campo="amigos.${i}.ataques.${j}.extra"
               title="Bônus extra deste ataque">
        <button type="button" class="fi-atq-val" data-acao="am-rolar-atq" data-i="${i}" data-j="${j}"
                title="Rolar o ataque"><span data-der="am:${i}:atq:${j}">${sinal(v)}</span> 🎲</button>
        <input class="fi-txt fi-txt--mini" type="text" value="${esc(x.dano)}" data-campo="amigos.${i}.ataques.${j}.dano"
               placeholder="1d8" autocomplete="off" title="Só o dado da arma — a Força entra sozinha">
        <input class="fi-num fi-num--passos${x.passos ? ' fi-num--andou' : ''}" type="number" min="-12" max="12" step="1"
               value="${x.passos}" data-campo="amigos.${i}.ataques.${j}.passos" aria-label="Passos de dano"
               title="Passos de dano de FORA dos truques (Tabela 3-2, p. 143). O Amigão e o Amigo Feroz já sobem um passo cada, sozinhos.">
        <button type="button" class="fi-atq-dano" data-acao="am-rolar-dano" data-i="${i}" data-j="${j}"
                title="Rolar o dano">🎲 <span data-der="am:${i}:dano:${j}">${esc(dano || 'dano')}</span></button>
        <input class="fi-txt fi-txt--mini" type="text" value="${esc(x.critico)}" data-campo="amigos.${i}.ataques.${j}.critico"
               placeholder="×2" autocomplete="off">
        <button type="button" class="fi-atq-crit" data-acao="am-rolar-crit" data-i="${i}" data-j="${j}"
                title="${esc(tituloCritico(dano, multiplicadorCritico(x.critico)))}">💥 Crítico</button>
        <input class="fi-txt fi-txt--mini" type="text" value="${esc(x.tipo)}" data-campo="amigos.${i}.ataques.${j}.tipo"
               placeholder="corte, impacto…" autocomplete="off">
        <button type="button" class="fi-mini fi-mini--x" data-acao="am-tira-atq" data-i="${i}" data-j="${j}"
                title="Tirar esta arma">✕</button>
        <span class="fi-atq-passos${avisoDePassos(x, passosDosTruques(a).length) ? ' fi-atq-passos--aviso' : ''}"
              data-der="am:${i}:passos:${j}" ${(passosDe(x.passos) + passosDosTruques(a).length) ? '' : 'hidden'}>${
          linhaDePassos(x, passosDosTruques(a).length, fontesDePassos(x, a))}</span>
        <span class="fi-res fi-res--atq" data-res="am:${i}:atq:${j}" hidden></span>
        <span class="fi-res fi-res--atq" data-res="am:${i}:dano:${j}" hidden></span>
        <span class="fi-res fi-res--atq fi-res--crit" data-res="am:${i}:crit:${j}" hidden></span>
      </li>`;
  }
  // O que a ficha NÃO mexe sozinha na arma, e por quê: a margem de
  // ameaça depende de qual arma é, e o livro deixa escolher entre várias
  // (Ameaças de Arton, p. 374). O passo de dano dos truques, sim: desde
  // 15/09/2026 ele anda sozinho na Tabela 3-2 (ver danoAmigo).
  function notaAtaquesAmigo(a) {
    const p = [];
    if (a.tipo === 'animal') p.push('o <strong>animal</strong> tem +1 na margem de ameaça (escreva <code>19/×2</code> no crítico)');
    if (a.tipo === 'monstro') p.push('o <strong>monstro</strong> tem uma segunda arma natural — o ＋ acrescenta');
    if (temTruque(a, 'amigo-feroz')) p.push('o <strong>Amigo Feroz</strong> já soma +2 no ataque e sobe o dano um passo; a margem +2 é com você');
    if (temTruque(a, 'amigao')) p.push('o <strong>Amigão</strong> já sobe o dano um passo (1d8 vira 1d10)');
    return '<p class="fi-nota">O nome sugere as 12 armas naturais da Tabela 2-1 de Ameaças de Arton (p. 374), e ' +
      'escolher uma preenche o tipo de dano. O dano segue <code>1d8</code> ×2, que é a regra do amigo (p. 20) — o ' +
      '1d6 daquela tabela vale para as ameaças.' + (p.length ? ' Na arma: ' + p.join('; ') + '.' : '') + '</p>';
  }

  function linhaTruque(a, i, T) {
    const n = a.truques[T.chave] || 0;
    const ctrl = T.vezes
      ? `<span class="fi-apr-ctrl">
           <button type="button" class="fi-apr-btn fi-apr-btn--menos" data-acao="am-truque-menos" data-i="${i}" data-t="${T.chave}"
                   ${n ? '' : 'disabled'} title="Uma vez a menos">−</button>
           <span class="fi-apr-vezes">×${n}</span>
           <button type="button" class="fi-apr-btn" data-acao="am-truque" data-i="${i}" data-t="${T.chave}"
                   title="Mais uma vez — o livro deixa tomar de novo">＋</button>
         </span>`
      : `<button type="button" class="fi-apr-btn" data-acao="am-truque" data-i="${i}" data-t="${T.chave}"
                 aria-pressed="${!!n}" title="${n ? 'Desmarcar' : 'Marcar este truque'}">
           <span class="fi-apr-sinal">${n ? '✓' : '＋'}</span></button>`;
    return `
      <li class="fi-apr ${n ? 'fi-apr--on' : ''}">
        ${ctrl}
        <span class="fi-apr-txt"><strong>${esc(T.nome)}.</strong> ${esc(T.texto)}
          ${T.req ? '<span class="fi-apr-marca fi-apr-marca--req">requer ' + esc(T.req) + '</span>' : ''}</span>
      </li>`;
  }

  // ── MAGIAS ───────────────────────────────────────────────────────
  //  A lista é montada a partir da MESMA base das Consultas
  //  (window.GA_MAGIAS, as 254 do livro): "＋ Adicionar magia" abre a
  //  busca e o que entra já vem com círculo, PM, execução, alcance,
  //  alvo, duração e resistência preenchidos — ninguém copia à mão.
  //  O TEXTO INTEIRO, E O RECOLHER. Cada magia mostra o texto do livro
  //  direto no cartão (pedido dele, 11/09/2026 — o resumo de uma linha
  //  não servia na mesa). Com isso a lista de um conjurador de nível
  //  alto fica comprida, e o inventário lá no fim; então cada cartão
  //  recolhe até sobrar só o nome, e o "Recolher todas" faz o mesmo com
  //  a lista inteira.
  //  O que está recolhido é deste NAVEGADOR, não da ficha: o mestre
  //  recolhendo as magias de um jogador não pode recolhê-las na tela do
  //  jogador — e não há por que mandar isso para a mesa.
  const MAG_FECHADAS_KEY = 'grifosAlados.fichaMagiasFechadas';
  let magiasFechadas = (function () {
    try { return JSON.parse(localStorage.getItem(MAG_FECHADAS_KEY) || '{}') || {}; } catch (e) { return {}; }
  })();
  function guardarFechadas() {
    try { window.GA_guardar(MAG_FECHADAS_KEY, JSON.stringify(magiasFechadas)); } catch (e) {}
  }

  //  Recolhida ou aberta: a chave presente quer dizer "fechada".
  function estaFechada(m) { return !!magiasFechadas[m.id]; }
  function alternarFechada(m) {
    if (estaFechada(m)) delete magiasFechadas[m.id]; else magiasFechadas[m.id] = 1;
    guardarFechadas();
  }

  //  A magia de um botão: pela posição dela em f.magias (data-i). Os três
  //  botões do cartão — abrir/recolher, 🔥 gastar PM e 🎲 rolar — falam
  //  dessa posição.
  function magiaDoBotao(f, btn) { return f.magias[+btn.dataset.i]; }

  //  ── POR QUE NÃO HÁ MAGIA AUTOMÁTICA DE CLASSE (04/10/2026) ──────
  //  De 30/09 a 04/10 o Usurpador recebia sozinho a lista divina inteira
  //  até o círculo que alcançava (a habilidade Usurpar, Heróis de Arton
  //  p. 40), montada na hora e marcada "🔓 da classe". ELE PEDIU PARA
  //  TIRAR, e a razão é boa: aquelas magias não moravam na ficha, então
  //  não aceitavam aprimoramento — que é justamente o que se mexe na
  //  mesa. Agora toda magia do cartão é magia DA FICHA, posta pelo
  //  ＋ Adicionar magia, com aprimoramentos, anotação e ✕.
  //  A regra do Usurpar não se perdeu: ela é habilidade fixa de classe e
  //  aparece no alto do ⚔ (js/habilidades-classe-data.js). Se um dia a
  //  lista automática voltar, tem de voltar GUARDANDO na ficha — nunca
  //  como cartão sintético.

  //  ── A BARRA DE PESQUISA DO CARTÃO (04/10/2026) ──────────────────
  //  "tem que ter uma barra de pesquisa no bloco de Magias" — pedido
  //  dele. Um conjurador de nível alto tem dezenas delas, e o
  //  ▸ Recolher todas só encurta a lista: ainda é preciso ler nome a
  //  nome para achar a magia.
  //  O termo NÃO se guarda (é coisa do momento), mas vive aqui fora e
  //  não dentro do <input>, porque qualquer clique na ficha redesenha a
  //  tela toda (render() reescreve o innerHTML) — assim o filtro
  //  sobrevive a ligar um aprimoramento ou a gastar PM.
  //  E quem esconde/mostra é SEMPRE a aplicarFiltroMagias(), chamada no
  //  fim do render() e a cada tecla: um caminho só, sem o desenho e a
  //  digitação divergirem.
  let filtroMagias = '';
  //  ⭐ só favoritos (combate) nas magias — do MOMENTO, não se guarda.
  let soFavMagias = false;
  //  O que a busca varre: nome, escola, tipo, círculo ("3º"), o resumo do
  //  livro e A ANOTAÇÃO DO JOGADOR — procurar "chefe" acha a magia onde
  //  ele escreveu "guardar para o chefe".
  function textoDeBuscaMagia(m) {
    return semAcento([m.nome, m.escola, m.tipo, (m.circulo || 0) + 'º',
                      m.resumo || '', m.obs || ''].join(' '));
  }
  //  As magias que o filtro deixa à vista. É o conjunto em que o
  //  ▸ Recolher todas mexe: procurar "cura" e abrir todas abre só elas.
  function magiasVisiveis(f) {
    const q = semAcento(String(filtroMagias).trim());
    let lista = f.magias.slice();
    if (soFavMagias) lista = lista.filter(m => m.fav);
    if (q) lista = lista.filter(m => textoDeBuscaMagia(m).indexOf(q) >= 0);
    return lista;
  }
  function aplicarFiltroMagias() {
    const cartao = secao && secao.querySelector('.fi-magias');
    if (!cartao) return;
    const q = semAcento(String(filtroMagias).trim());
    let vistas = 0, total = 0;
    cartao.querySelectorAll('.fi-mag-grupo').forEach(g => {
      let n = 0;
      g.querySelectorAll('.fi-mag').forEach(li => {
        const casaBusca = !q || (li.dataset.busca || '').indexOf(q) >= 0;
        const casaFav = !soFavMagias || li.dataset.fav === '1';
        const casa = casaBusca && casaFav;
        li.hidden = !casa;
        total++;
        if (casa) n++;
      });
      vistas += n;
      g.hidden = (n === 0);
      const conta = g.querySelector('[data-mag-conta-grupo]');
      if (conta) conta.textContent = n + (n === 1 ? ' magia' : ' magias');
    });
    const conta = cartao.querySelector('[data-mag-conta]');
    if (conta) conta.textContent = (q || soFavMagias) ? (vistas + ' de ' + total) : '';
    const nada = cartao.querySelector('[data-mag-nada]');
    if (nada) nada.hidden = !((q || soFavMagias) && vistas === 0);
    const limpar = cartao.querySelector('[data-acao="limpa-filtro-magias"]');
    if (limpar) limpar.hidden = !q;
  }

  // ── BUSCA E ⭐ FAVORITOS NOS CARTÕES (12/11/2026) ────────────────
  //  Pedido dele (ideia #4): num nível alto há dezenas de perícias,
  //  poderes, ataques e magias — buscar/filtrar, e FIXAR os mais usados
  //  no topo pro combate. As Magias já tinham a barra (04/10); isto
  //  estende o mesmo princípio aos outros cartões.
  //  Como nas Magias: o termo vive AQUI FORA, não no <input>, porque todo
  //  clique redesenha a ficha (render reescreve o innerHTML) — assim o
  //  filtro sobrevive a ligar um aprimoramento ou gastar PM. E quem
  //  esconde/mostra é SEMPRE a aplicarFiltro...(), chamada no fim do
  //  render() e a cada tecla: um caminho só, sem o desenho e a digitação
  //  divergirem.
  //  O "⭐ só favoritos" é do MOMENTO (combate), então também vive aqui
  //  fora e não se guarda; já a estrela — O QUE é favorito — mora na
  //  ficha (o jogador mexe, sincroniza entre aparelhos).
  let filtroPericias = '', filtroAtaques = '';
  let soFavAtaques = false;
  //  Poderes têm DOIS cartões (racaOrigem, classePoderes) e cada um filtra
  //  sozinho — estado por campo. A ⭐ sobe DENTRO da gaveta (não cruza
  //  gavetas), e o "só favoritos" esconde o resto no cartão.
  let filtroPoderes = { racaOrigem: '', classePoderes: '' };
  let soFavPoderes = { racaOrigem: false, classePoderes: false };

  //  A barra de um cartão: 🔍 + campo + ✕ (limpar) + contador, e opcional
  //  o botão ⭐ só favoritos. `tipo` casa com o data-filtro do campo e com
  //  as ações limpa-filtro-<tipo> / so-fav-<tipo>.
  function barraBusca(tipo, termo, ph, comFav, soFav) {
    return `
      <div class="fi-busca" data-busca-cartao="${tipo}">
        <span class="fi-busca-lupa" aria-hidden="true">🔍</span>
        <input type="text" class="fi-busca-campo" data-filtro="${tipo}" value="${esc(termo)}"
               placeholder="${esc(ph)}" autocomplete="off" aria-label="${esc(ph)}">
        <button type="button" class="fi-busca-x" data-acao="limpa-filtro-${tipo}"
                title="Limpar a busca" aria-label="Limpar a busca"${termo ? '' : ' hidden'}>✕</button>
        ${comFav ? `<button type="button" class="fi-busca-fav${soFav ? ' fi-busca-fav--on' : ''}"
                data-acao="so-fav-${tipo}" aria-pressed="${!!soFav}"
                title="${soFav ? 'Mostrando só as ⭐ favoritas — clique para ver todas'
                  : 'Mostrar só as ⭐ favoritas (para o combate)'}">${soFav ? '⭐' : '☆'} só favoritos</button>` : ''}
        <span class="fi-busca-conta" data-busca-conta aria-live="polite"></span>
      </div>`;
  }

  //  O aplicador genérico: esconde cada item cujo data-busca não casa o
  //  termo (e, se "só favoritos" estiver ligado, cada um sem data-fav="1");
  //  atualiza o contador, o ✕ e a mensagem de "nada encontrado".
  function aplicarFiltroLista(cartaoSel, itemSel, termo, soFav) {
    const cartao = secao && secao.querySelector(cartaoSel);
    if (!cartao) return;
    const q = semAcento(String(termo || '').trim());
    let vistas = 0, total = 0;
    cartao.querySelectorAll(itemSel).forEach(li => {
      const casaBusca = !q || (li.dataset.busca || '').indexOf(q) >= 0;
      const casaFav = !soFav || li.dataset.fav === '1';
      const casa = casaBusca && casaFav;
      li.hidden = !casa;
      total++;
      if (casa) vistas++;
    });
    const conta = cartao.querySelector('[data-busca-conta]');
    if (conta) conta.textContent = (q || soFav) ? (vistas + ' de ' + total) : '';
    const x = cartao.querySelector('[data-acao^="limpa-filtro-"]');
    if (x) x.hidden = !q;
    const nada = cartao.querySelector('[data-busca-nada]');
    if (nada) nada.hidden = !((q || soFav) && vistas === 0);
    return vistas;
  }
  function aplicarFiltroPericias() {
    aplicarFiltroLista('.fi-pericias', '.fi-per', filtroPericias, false);
  }
  function aplicarFiltroAtaques() {
    aplicarFiltroLista('.fi-ataques', '.fi-atq', filtroAtaques, soFavAtaques);
  }
  //  Poderes: além de esconder os cards, esconde a GAVETA cujos cards
  //  sumiram todos (uma gaveta recolhida — sem cards no DOM — fica como
  //  está, mostrando só o cabeçalho). `campo` é 'racaOrigem' ou
  //  'classePoderes'.
  function aplicarFiltroPoderes(campo) {
    const cartao = secao && secao.querySelector('.fi-poderes--' + campo);
    if (!cartao) return;
    const q = semAcento(String(filtroPoderes[campo] || '').trim());
    const soFav = !!soFavPoderes[campo];
    let vistas = 0, total = 0;
    cartao.querySelectorAll('.fi-pod').forEach(li => {
      const casaBusca = !q || (li.dataset.busca || '').indexOf(q) >= 0;
      const casaFav = !soFav || li.dataset.fav === '1';
      const casa = casaBusca && casaFav;
      li.hidden = !casa;
      total++;
      if (casa) vistas++;
    });
    cartao.querySelectorAll('.fi-pod-grupo').forEach(g => {
      const cards = g.querySelectorAll('.fi-pod');
      if (!cards.length) return;      // gaveta recolhida: deixa o cabeçalho
      g.hidden = ![...cards].some(li => !li.hidden);
    });
    const conta = cartao.querySelector('[data-busca-conta]');
    if (conta) conta.textContent = (q || soFav) ? (vistas + ' de ' + total) : '';
    const x = cartao.querySelector('[data-acao^="limpa-filtro-"]');
    if (x) x.hidden = !q;
    const nada = cartao.querySelector('[data-busca-nada]');
    if (nada) nada.hidden = !((q || soFav) && vistas === 0);
  }
  //  O texto que a busca de um ataque varre: nome, tipo, alcance, dano,
  //  crítico e a anotação (o ✎), sem as marcas de HTML.
  function buscaDeAtaque(a) {
    return semAcento([a.nome, a.tipo, a.alcance, a.dano, a.critico,
      String(a.notas || '').replace(/<[^>]*>/g, ' ')].join(' '));
  }
  //  O texto que a busca de um poder varre: nome, tags (distinção/raça),
  //  deus, pré-requisito, a anotação e o texto do livro.
  function buscaDePoder(p) {
    return semAcento([p.nome, p.tags, p.deus, p.preReq, p.obs,
      (p.texto || []).join(' ')].join(' '));
  }

  // ═══ ✨ PODERES ═══════════════════════════════════════════════════
  //  Pedido dele em 15/09/2026: "ADICIONAR PODER… e dentro da aba um
  //  filtro e sub árvores de poder de classe, poder geral, poder
  //  concedido, poder da tormenta, poder de raça". A base é
  //  window.GA_PODERES (js/poderes-data.js): os 460 poderes dos livros
  //  FORA os de classe, com o texto integral, a página e as tags — os
  //  deuses de um concedido, as raças de um poder de raça. Origens e
  //  distinções ficaram de fora, decisão dele no mesmo dia.
  //  Para o que não está na base — poder de CLASSE, poder caseiro — tem
  //  o "✍ Escrever", que guarda nome, grupo e texto na própria ficha.
  //
  //  O recolhido é deste NAVEGADOR, não da ficha: o mestre recolhendo os
  //  poderes de um jogador não pode recolhê-los na tela do jogador (a
  //  mesma razão do cartão de magias).
  const POD_FECHADOS_KEY = 'grifosAlados.fichaPoderesFechados';
  let poderesFechados = (function () {
    try { return JSON.parse(localStorage.getItem(POD_FECHADOS_KEY) || '{}') || {}; } catch (e) { return {}; }
  })();
  function guardarPodFechados() {
    try { window.GA_guardar(POD_FECHADOS_KEY, JSON.stringify(poderesFechados)); } catch (e) {}
  }
  const GRUPO_LIVRE = { chave: 'livre', nome: 'Escritos à mão', emoji: '✍' };
  //  ── OS PODERES DE CLASSE (17/09/2026) ────────────────────────────
  //  Entraram como um GRUPO a mais, ao lado de combate, destino, magia,
  //  concedidos, Tormenta, raça e grupo — e dentro dele cada classe tem
  //  a sua gaveta, porque "Aumento de Atributo" existe em todas as 16 e
  //  o que muda é de quem ele é. A base é window.GA_PODERES_CLASSE.
  //  A caixa de texto "⚔ Habilidades de classe e poderes" lá embaixo
  //  CONTINUA onde estava: quem já escreveu o poder à mão não perde uma
  //  linha (foi a condição que ele pôs).
  const GRUPO_CLASSE = { chave: 'classe', nome: 'Classe', emoji: '⚔' };
  //  ── AS DÁDIVAS DE DEUS MENOR (25/11/2026) ────────────────────────
  //  As 16 dádivas (Deuses de Arton, pp. 234–237) viram um GRUPO de poder
  //  à parte, com seu card no ＋ Adicionar poder. Elas moram no motor da
  //  ascensão (GA_Ascensao.dadivas); aqui viram poderes com pid 'dadiva:<id>'
  //  para a ficha tratar igual aos outros. O Caderno é só do mestre e por
  //  campanha, então não empurra para cá — quem joga um poder na ficha é o
  //  próprio card. Ver [[reforma-do-caderno]].
  //  SEM `quantos` aqui: quem conta é o gruposDePoder(), com o
  //  Object.assign({ quantos: 16 }, este) — um `quantos: 0` neste objeto
  //  passava por cima e o chip mostrava "🔱 Deus Menor 0" (revisão 25/11).
  const GRUPO_DEUS_MENOR = { chave: 'deus-menor', nome: 'Deus Menor', emoji: '🔱' };
  function dadivasComoPoderes() {
    const A = window.GA_Ascensao;
    if (!A || !Array.isArray(A.dadivas)) return [];
    return A.dadivas.map(d => {
      const req = [];
      if (d.status) req.push('status divino ' + d.status);
      if (d.naturezas) req.push(d.naturezas.join(' ou '));
      if (d.requer) { const r = A.dadivas.find(x => x.id === d.requer); req.push('a dádiva ' + (r ? r.nome : d.requer)); }
      const texto = [d.texto];
      if (req.length) texto.push('Pré-requisito: ' + req.join('; ') + '.');
      if (d.repete) texto.push('Pode ser escolhida mais de uma vez (para escolhas diferentes).');
      texto.push('Dádiva divina — conta como bônus de estrutura (não acumula com bases, domínios e negócios).');
      return { id: 'dadiva:' + d.id, nome: d.nome, grupo: 'deus-menor', magica: false,
        livro: 'deuses', pagina: d.pagina, tags: '', deus: null,
        texto: texto, preReq: null, custo: null, quadro: null };
    });
  }
  function dadivaPseudo(pid) { return dadivasComoPoderes().find(p => p.id === pid) || null; }
  //  O ✦ que o livro imprime no fim de um poder: aquilo é MÁGICO, e
  //  importa em jogo. (A mesma marca dos statblocks, escrita aqui de
  //  novo — a ficha não puxa nada de criatura.)
  const DICA_MAGICA = 'Habilidade mágica — pode ser alvo de Dissipar Magia (inclusive como ' +
    'contramágica) e é anulada onde a magia não funciona.';
  function baseClasse() {
    return Array.isArray(window.GA_PODERES_CLASSE) ? window.GA_PODERES_CLASSE : [];
  }
  function listasDeClasse() {
    return Array.isArray(window.GA_PODERES_CLASSE_LISTAS) ? window.GA_PODERES_CLASSE_LISTAS : [];
  }
  function listaDeClasse(chave) {
    return listasDeClasse().find(l => l.chave === chave) || null;
  }
  //  A variante NÃO tem lista própria: "você recebe esta habilidade como
  //  o <básica> básico" (Heróis de Arton, p. 22–45). Quem responde pela
  //  variante é a básica — a mesma regra que o resto da ficha já usa.
  function classeDosPoderes(chave) { return D.basicaDe(chave) || chave; }
  //  ── QUAL CARTÃO DE BAIXO É DONO DE CADA GRUPO (23/09/2026) ────────
  //  O ✨ Poderes lá de cima foi desmontado: os grupos de poder passaram
  //  a morar nos dois cartões que já existiam embaixo — 🌿 Habilidades de
  //  raça e origem e ⚔ Habilidades de classe e poderes —, cada um com o
  //  seu ✍ Escrever, ＋ Adicionar e Abrir/Recolher todos. Raça e origem
  //  juntam a habilidade de raça e o poder de origem; classe e poderes
  //  ficam com o resto (combate, destino, magia, concedidos, Tormenta,
  //  grupo, distinção, o poder de raça, os de classe e os escritos à
  //  mão). A caixa de texto livre de cada cartão CONTINUA embaixo — a
  //  condição dele de 15/09: quem escreveu à mão não perde uma linha.
  //  O 🧬 Poder de raça saiu daqui (28/09/2026, decisão dele): é grupo de
  //  PODER, não de habilidade de raça, então mora no cartão ⚔ com os
  //  outros poderes. No 🌿 ficam só a habilidade de raça (🌿) e o poder
  //  de origem (🎯).
  const POD_BLOCO_DE_GRUPO = {
    'raca-hab': 'racaOrigem', 'origem': 'racaOrigem',
  };
  function blocoDoGrupo(chave) { return POD_BLOCO_DE_GRUPO[chave] || 'classePoderes'; }
  //  A gaveta 'classe:guerreiro' pertence ao grupo 'classe', e a
  //  'distincao:aeronauta-goblin' ao grupo 'distincao'; as outras têm a
  //  chave igual ao grupo.
  function grupoDaGaveta(chaveGaveta) {
    if (chaveGaveta.slice(0, 7) === 'classe:') return 'classe';
    if (chaveGaveta.slice(0, 10) === 'distincao:') return 'distincao';
    return chaveGaveta;
  }
  //  Quantos poderes DAQUELA distinção a ficha tem — a conta que faz os
  //  poderes que escalam crescer (Heróis de Arton, p. 104). A MARCA não
  //  conta: ela é habilidade automática, não "poder da distinção".
  function nDistincao(f, slug) {
    if (!slug) return 0;
    return f.poderes.filter(p => p.grupo === 'distincao' && (p.distincao || '') === slug && !p.marca).length;
  }
  function blocoDaGaveta(chaveGaveta) { return blocoDoGrupo(grupoDaGaveta(chaveGaveta)); }
  function ressalvaDaVariante(chave) {
    const v = (window.GA_PODERES_CLASSE_VARIANTES || []).find(x => x.chave === chave);
    return (v && v.nota) ? v : null;
  }
  function gruposDePoder() {
    return (window.GA_PODERES_GRUPOS || []).concat(
      baseClasse().length ? [Object.assign({ quantos: baseClasse().length }, GRUPO_CLASSE)] : [GRUPO_CLASSE],
      (window.GA_Ascensao && window.GA_Ascensao.dadivas) ? [Object.assign({ quantos: window.GA_Ascensao.dadivas.length }, GRUPO_DEUS_MENOR)] : [],
      [GRUPO_LIVRE]);
  }
  function grupoDePoder(chave) {
    return gruposDePoder().find(g => g.chave === chave) || GRUPO_LIVRE;
  }
  function daBasePoder(pid) {
    if (!pid) return null;
    //  As habilidades fixas acrescentadas à mão têm pid 'fixa:classe:nome'
    //  e não moram em base nenhuma — nascem do mapa de habilidades.
    if (typeof pid === 'string' && pid.slice(0, 5) === 'fixa:') {
      const p = partesFixa(pid);
      return fixaPseudo(p.classe, p.nome);
    }
    if (typeof pid === 'string' && pid.slice(0, 7) === 'dadiva:') return dadivaPseudo(pid);
    if (Array.isArray(window.GA_PODERES)) {
      const x = window.GA_PODERES.find(p => p.id === pid);
      if (x) return x;
    }
    return baseClasse().find(p => p.id === pid) || null;
  }
  function fontePoder(p) {
    const nome = (window.GA_PODERES_LIVROS || {})[p.livro] || '';
    return nome ? nome + (p.pagina ? ', p. ' + p.pagina : '') : '';
  }
  //  O texto do livro: o da base quando ela está carregada; sem ela, a
  //  cópia que a ficha guardou na hora de adicionar. EXCEÇÃO: habilidade de
  //  raça pode ter sido escolhida em partes (subconjunto do Osteon, herança do
  //  Moreau, passos do Duende…) — aí a cópia guardada É a verdade, não a base.
  function textoDoPoder(p) {
    const b = daBasePoder(p.pid);
    const paras = (p.grupo === 'raca-hab')
      ? ((p.texto && p.texto.length) ? p.texto : ((b && b.texto) || []))
      : ((b && b.texto) || p.texto || []);
    const quadro = b && b.quadro;
    return paras.map(t => '<p>' + esc(t) + '</p>').join('') +
      (quadro ? '<div class="fi-pod-quadro"><strong>' + esc(quadro.titulo) + '</strong>' +
        (quadro.texto || []).map(t => '<p>' + esc(t) + '</p>').join('') + '</div>' : '');
  }

  //  ── A CONTA DA TORMENTA ──────────────────────────────────────────
  //  DOIS contadores, como o livro manda: a ESCALA de cada poder conta
  //  os poderes da Tormenta da ficha MAIS o que "conta como" um sem ser
  //  (Deformidade do lefou, p. 24: "cada um desses bônus conta como um
  //  poder da Tormenta, exceto para perda de Carisma"); a perda de
  //  CARISMA (p. 136) conta só os de verdade.
  //  A conta mora em js/ficha-tormenta.js — cópia da do Bestiário, por
  //  decisão dele: a ficha do jogador não toca no arquivo das criaturas.
  function poderesDaTormenta(f) { return f.poderes.filter(p => p.grupo === 'tormenta'); }
  //  🧬 o SIMBIONTE (Dádivas de Aharadak, Ameaças de Arton p. 61) vale por dois
  //  poderes da Tormenta — sem exceção, então vale 2 nos dois contadores.
  //  O que FALHOU na implantação vale 0: no caso da falha, o livro troca o
  //  "vale por dois" pela perda de 1 ponto de Carisma (o Carisma entra à
  //  parte, em carismaDosFalhos).
  function baseSimbionte(p) {
    const d = p && p.pid && Array.isArray(window.GA_PODERES) ? window.GA_PODERES.find(x => x.id === p.pid) : null;
    return d && d.simbionte ? d : null;
  }
  function pesoTormenta(p) {
    if (p && p.implante === 'falhou' && baseSimbionte(p)) return 0;
    const d = p && p.pid && Array.isArray(window.GA_PODERES) ? window.GA_PODERES.find(x => x.id === p.pid) : null;
    return d && d.vale > 1 ? d.vale : 1;
  }
  function simbiontesDaFicha(f) { return f.poderes.filter(p => baseSimbionte(p)); }
  function carismaDosFalhos(f) { return simbiontesDaFicha(f).filter(p => p.implante === 'falhou').length; }
  //  A CD da implantação: 10, mais 1 por OUTRO poder da Tormenta que ele tiver
  //  — os que contam como (Deformidade) também; o próprio simbionte, não.
  function cdImplante(f, p) { return 10 + totalDaTormenta(f) - pesoTormenta(p); }
  function somaTormenta(l) { return l.reduce((s, p) => s + pesoTormenta(p), 0); }
  function marcadosComoTormenta(f) {
    return f.poderes.filter(p => p.grupo !== 'tormenta' && p.contaTormenta);
  }
  function totalDaTormenta(f) {
    return somaTormenta(poderesDaTormenta(f)) + marcadosComoTormenta(f).length + (f.tormentaConta || 0);
  }

  function blocoTormenta(f) {
    const T = window.GA_FICHA_TORMENTA;
    const meus = poderesDaTormenta(f);
    const marcados = marcadosComoTormenta(f);
    const soltos = f.tormentaConta || 0;
    if (!meus.length && !marcados.length && !soltos) return '';
    const reais = somaTormenta(meus);
    const n = reais + marcados.length + soltos;
    const falhos = carismaDosFalhos(f);
    const car = (T ? T.carismaPerdido(reais) : 0) + falhos;
    //  os pré-requisitos (tantos outros poderes da Tormenta) contam pelo PESO:
    //  o simbionte entra duas vezes, o que falhou nenhuma, e o que "conta como"
    //  (a Deformidade do lefou, p. 24) entra também
    const ids = [];
    meus.forEach(p => { for (let k = 0; k < pesoTormenta(p); k++) if (p.pid) ids.push(p.pid); });
    for (let k = 0; k < marcados.length + soltos; k++) ids.push('conta-como:' + k);
    const simbs = meus.filter(p => baseSimbionte(p));
    const linhas = meus.map(p => {
      const e = T && T.escala(p.pid, n);
      const falta = T ? T.faltando(p.pid, ids) : [];
      const simb = baseSimbionte(p);
      return `
        <li class="fi-pod-esc${simb && p.implante === 'falhou' ? ' fi-pod-esc--falho' : ''}">
          <span class="fi-pod-esc-nome">${esc(p.nome)}${!simb ? '' : p.implante === 'falhou'
            ? ' <em>(simbionte que falhou: não conta; custa 1 de Carisma)</em>' : ' <em>(simbionte: conta como ' + pesoTormenta(p) + ')</em>'}</span>
          ${e ? `<span class="fi-pod-esc-vale">${esc(e.txt)}</span>` : ''}
          ${e && e.calc ? `<em class="fi-pod-esc-conta">${esc(e.calc)}</em>` : ''}
          ${falta.length ? `<em class="fi-pod-esc-falta">⚠ falta ${esc(falta.join(', '))}</em>` : ''}
        </li>`;
    }).join('');
    return `
      <div class="fi-pod-tormenta">
        <h3 class="fi-pod-tormenta-tit">🩸 Poderes da Tormenta
          <span class="fi-pod-tormenta-n">${n} contando${n !== reais
            ? ` <em>(${reais} de verdade + ${n - reais} que contam como)</em>` : simbs.length
            ? ` <em>(${meus.length} poder${meus.length > 1 ? 'es' : ''}; ${[simbs.length > falhos ? 'o simbionte vale 2' : '', falhos ? 'o que falhou não conta' : ''].filter(Boolean).join(', ')})</em>` : ''}</span>
        </h3>
        <p class="fi-pod-carisma">Carisma <strong>−${car}</strong>
          <em>(${reais ? '1 pelo primeiro + 1 a cada dois outros — p. 136' : ''}${reais && falhos ? '; ' : ''}${falhos ? '+ 1 por simbionte que falhou na implantação — Ameaças p. 61' : ''})</em>
          — a ficha só mostra a conta; quem muda o Car na caixa de atributos é você.</p>
        <p class="fi-pod-comoconta">
          <span>Contam como poder da Tormenta sem ser um:</span>
          <button type="button" class="fi-mini" data-acao="tormenta-conta" data-delta="-1" ${soltos ? '' : 'disabled'}
                  title="Um a menos">−</button>
          <strong data-der="tormenta">${soltos}</strong>
          <button type="button" class="fi-mini" data-acao="tormenta-conta" data-delta="1"
                  title="Um a mais — os bônus da Deformidade do lefou (p. 24), por exemplo">＋</button>
          ${marcados.length ? `<em>e mais ${marcados.length} marcado${marcados.length > 1 ? 's' : ''} com 🩸 na lista</em>` : ''}
        </p>
        ${linhas ? `<ul class="fi-pod-escalas">${linhas}</ul>` : ''}
        ${atr(f, 'car') < -5 ? '<p class="fi-pod-aviso">⚠ Com Car abaixo de −5 o livro diz que o personagem vira NPC do mestre (p. 136).</p>' : ''}
      </div>`;
  }

  //  O cartão de um poder. O nome inteiro é o botão que recolhe e abre —
  //  uma ficha de nível alto tem poder demais para deixar tudo aberto.
  //  `pos`/`quantos` são o lugar DENTRO da gaveta em que o cartão está
  //  desenhado: as setas andam com os vizinhos que se vê, não com a
  //  lista crua (ver pod-sobe, em aoClicar).
  //  🧬 Os simbiontes que SÃO peça (Ameaças de Arton p. 62): a Armadura do
  //  Devorador "funciona como uma armadura completa espinhosa selada sob medida
  //  de matéria vermelha" (+10, penalidade 5 − 2 do sob medida = 3, pesada) e
  //  o Flagelo "conta como um escudo leve de matéria vermelha" (+1, −1). O
  //  botão do cartão põe a peça no 🛡 Vestido e empunhado; a armadura entra
  //  DESLIGADA (ela é invocada) e o 🧥 dela é o ativar — que rola o 1d4 da dor.
  const SIMB_PECA = {
    'armadura-do-devorador': { k: 'armadura', nome: 'Armadura do Devorador', defesa: 10, penalidade: 3, pesada: true, ativo: false,
      notas: 'Simbionte (Ameaças de Arton p. 62): armadura completa espinhosa selada sob medida de matéria vermelha, sem exigir proficiência. Invocar e desativar: ação livre. Ativa sozinha como reação ao sofrer dano (Vontade CD 10 + dano para evitar). Ao ativar: perde 1d4 PV e qualquer outra armadura vestida é destruída. Ativa, não precisa respirar.<br>Selada: +1 nos testes de resistência. Espinhosa: agarrar ou ser agarrado causa dano de perfuração igual à sua Força. Matéria vermelha: 25% de chance de falha para cada ataque contra você; −2 em perícias de Carisma (exceto Intimidação).' },
    'flagelo-do-devorador': { k: 'escudo', nome: 'Flagelo do Devorador', defesa: 1, penalidade: 1, ativo: true,
      notas: 'Simbionte (Ameaças de Arton p. 62): escudo leve de matéria vermelha, preso ao antebraço. Matéria vermelha: 10% de chance de falha para cada ataque contra você (cumulativa com a da armadura); −2 em perícias de Carisma (exceto Intimidação). Lança Jato Corrosivo como ação de movimento.' },
  };
  //  a peça do simbionte que está no cartão da Defesa (pelo nome), ou null
  function pecaDoSimbionte(f, p) {
    const s = SIMB_PECA[p && p.pid];
    if (!s) return null;
    const x = pecaDefesa(f, s.k);
    return x && mesmoNome(x.nome, s.nome) ? x : null;
  }
  //  marca o resultado da implantação; o que falhou desliga a peça dele na Defesa
  function marcarImplante(f, p, v) {
    p.implante = v === 'ok' || v === 'falhou' ? v : '';
    const x = p.implante === 'falhou' ? pecaDoSimbionte(f, p) : null;
    if (x && x.ativo) { x.ativo = false; sujar(f.id, 'equipDefesa'); }
    sujar(f.id, 'poderes');
  }
  function blocoPecaSimbionte(f, pid) {
    const s = SIMB_PECA[pid], p = pecaDefesa(f, s.k), ja = mesmoNome(p.nome, s.nome);
    const dica = ja ? 'Já está no 🛡 Vestido e empunhado.'
      : 'Põe ' + s.nome + ' como ' + s.k + ' no cartão da Defesa' + (p.nome ? ' (no lugar de ' + p.nome + ')' : '') + '.';
    const nota = ja ? 'já está na Defesa' + (s.k === 'armadura' ? ' — o 🧥 dela ativa e desativa (ativar rola 1d4 de perda de PV)' : '')
      : s.k === 'armadura' ? 'entra desativada: ative no 🧥 do cartão da Defesa' : 'entra empunhado';
    return '<p class="fi-pod-agora"><button type="button" class="fi-mini" data-acao="simbionte-peca" data-pid="' + esc(pid) + '"' + (ja ? ' disabled' : '') +
      ' title="' + esc(dica) + '">' + (s.k === 'armadura' ? '🧥 Pôr como armadura' : '✋ Pôr como escudo') + '</button> <em>' + esc(nota) + '</em></p>';
  }
  //  🧬 A IMPLANTAÇÃO (Ameaças de Arton p. 61, pedido dele de 08/12/2026: o
  //  Flagelo de um jogador falhou). Três estados no cartão do simbionte:
  //  não marcado (funciona, como o livro supõe), passou, falhou. O que falhou
  //  continua na ficha (o livro não dá jeito de tirar um simbionte), ocupa um
  //  item vestido e custa 1 de Carisma, e só.
  function blocoImplante(f, p, i) {
    const cd = cdImplante(f, p), con = atr(f, 'con'), v = vestidosDaFicha(f);
    //  o 👕 mora no 🎒 Inventário, que fica na aba Equipamentos: o botão leva lá
    const vest = esc('ocupa 1 dos ' + v.limite + ' itens vestidos (' + v.lista.length + ' em uso — ') +
      '<button type="button" class="fi-simb-ir" data-acao="ir-vestidos" title="Abre a aba 🎒 Equipamentos na linha dos itens vestidos">ver os 👕 vestidos</button>)';
    const desfazer = '<button type="button" class="fi-mini" data-acao="simb-implante" data-v="" data-i="' + i + '" title="Voltar a não marcado">↺</button>';
    const pill = '<span class="fi-res" data-res="simb:' + esc(p.id) + '" hidden></span>';
    if (p.implante === 'falhou') {
      return '<div class="fi-simb fi-simb--falho"><p><strong>✖ A implantação falhou.</strong> ' + desfazer + ' ' + pill + '</p>' +
        '<p>O simbionte não faz nada, <strong>não conta como poder da Tormenta</strong> e <strong>custa 1 de Carisma</strong> (já somado no 🩸 Poderes da Tormenta). ' +
        'Continua no corpo — não há como tirar — e ' + vest + '.</p>' +
        (pecaDoSimbionte(f, p) ? '<p class="fi-simb-peca">A peça dele no 🛡 Vestido e empunhado ficou <strong>desligada</strong> (não soma na Defesa); apague lá se quiser.</p>' : '') +
        '</div>';
    }
    if (p.implante === 'ok') {
      return '<div class="fi-simb fi-simb--ok"><p><strong>✔ Implantado:</strong> funciona normalmente e conta como 2 poderes da Tormenta; ' + vest + '. ' + desfazer + ' ' + pill + '</p></div>';
    }
    return '<div class="fi-simb"><p><strong>🧬 Implantação:</strong> teste de Constituição <strong>CD ' + cd + '</strong> ' +
      '<em>(10 + 1 por outro poder da Tormenta que você tem)</em>. ' +
      '<button type="button" class="fi-mini" data-acao="simb-rolar" data-i="' + i + '" title="Rola ' + esc(d20(con)) + ' contra a CD ' + cd + ' e marca o resultado">🎲 Rolar ' + esc(d20(con)) + '</button> ' +
      pill + '</p>' +
      '<p class="fi-simb-marcar">Rolou na mesa? ' +
      '<button type="button" class="fi-mini" data-acao="simb-implante" data-v="ok" data-i="' + i + '">✔ Passou</button> ' +
      '<button type="button" class="fi-mini fi-mini--x" data-acao="simb-implante" data-v="falhou" data-i="' + i + '" title="Falhou: não conta como poder da Tormenta, custa 1 de Carisma e ainda ocupa um item vestido">✖ Falhou</button>' +
      ' <em>Sem marcar, ele funciona e ' + vest + '.</em></p></div>';
  }
  function cartaoPoder(f, p, i, pos, quantos) {
    const fechado = !!poderesFechados[p.id];
    const T = window.GA_FICHA_TORMENTA;
    const DIST = window.GA_FICHA_DISTINCOES;
    //  O "Agora:" de um poder que cresce: os da Tormenta contam TODOS os
    //  poderes da Tormenta; os de distinção contam só os da MESMA
    //  distinção (a marca fica de fora). Um poder nunca é dos dois.
    const escala = (p.grupo === 'tormenta' && T) ? T.escala(p.pid, totalDaTormenta(f))
      : (p.grupo === 'distincao' && DIST && p.distincao) ? DIST.escala(p.pid, nDistincao(f, p.distincao))
      : null;
    const fonte = fontePoder(p);
    const base = daBasePoder(p.pid);
    //  O LIVRO manda (a auditoria de 12/11 conferiu os 2.006): um ✦ antigo
    //  salvo na ficha não sobrevive ao livro que o tirou. Só a marca à mão
    //  (magicaMao) passa por cima.
    const magicaLivro = base ? !!base.magica : !!p.magica;
    const magica = p.magicaMao === 'sim' ? true : p.magicaMao === 'nao' ? false : magicaLivro;
    //  O custo em PM deste poder: o que o texto do livro deixa ler, e o
    //  que o jogador escreveu por cima (29/10/2026).
    const kPm = chavePmPoder(p);
    const cPm = custoPmDe(f, kPm, p.custo, (p.texto || []).join(' '), p.nome, 'poder');
    const simbionte = !!baseSimbionte(p);
    return `
      <li class="fi-pod${fechado ? ' fi-pod--fechado' : ''}${p.contaTormenta ? ' fi-pod--conta' : ''}${p.fav ? ' fi-pod--fav' : ''}${simbionte && p.implante === 'falhou' ? ' fi-pod--falho' : ''}" data-fav="${p.fav ? '1' : '0'}" data-busca="${esc(buscaDePoder(p))}">
        <button type="button" class="fi-pod-abrir" data-acao="dobra-poder" data-i="${i}"
                aria-expanded="${!fechado}"
                title="${fechado ? 'Abrir' : 'Recolher'} o texto de ${esc(p.nome)}">
          <span class="fi-pod-seta" aria-hidden="true">${fechado ? '▸' : '▾'}</span>
          <span class="fi-pod-nome">${esc(p.nome)}</span>
          ${magica ? `<span class="fi-pod-magica${p.magicaMao ? ' fi-pod-magica--mao' : ''}" title="${esc(DICA_MAGICA)}${p.magicaMao ? ' — marcada à mão' : ''}">✦<span>mágica</span></span>` : ''}
          ${p.tags ? `<span class="fi-pod-tag">${esc(p.tags)}</span>` : ''}
          ${p.deus ? `<span class="fi-pod-tag fi-pod-tag--deus">${esc(p.deus)}</span>` : ''}
          ${p.contaTormenta ? '<span class="fi-pod-tag fi-pod-tag--conta">🩸 conta como Tormenta</span>' : ''}
          ${etiquetaAuto(f, kPm)}
          ${simbionte && p.implante === 'falhou' ? '<span class="fi-pod-tag fi-pod-tag--falho">✖ implantação falhou</span>' : ''}
        </button>
        <span class="fi-pod-ordem">${setasDeOrdem('pod', i, pos, quantos, p.nome, '')}</span>
        <span class="fi-pod-acoes">
          <button type="button" class="fi-mini fi-pod-fav${p.fav ? ' fi-pod-fav--on' : ''}" data-acao="fav-poder" data-i="${i}"
                  aria-pressed="${p.fav}" title="${p.fav
                    ? 'Favorito — fica no topo da gaveta e aparece no «⭐ só favoritos». Clique para tirar.'
                    : 'Marcar favorito — sobe na gaveta e aparece no «⭐ só favoritos» do combate.'}">${p.fav ? '⭐' : '☆'}</button>
          ${seloPm(f, kPm, cPm.s.pm, p.nome, 'poder')}
          ${p.pid ? '' : `<button type="button" class="fi-mini" data-acao="editar-poder" data-i="${i}"
                  title="Editar este poder escrito à mão">✍</button>`}
          ${p.grupo === 'tormenta' ? '' : `<button type="button" class="fi-mini fi-pod-conta-btn${p.contaTormenta ? ' fi-mini--on' : ''}"
                  data-acao="poder-conta" data-i="${i}" aria-pressed="${!!p.contaTormenta}"
                  title="${p.contaTormenta ? 'Parar de contar como poder da Tormenta'
                    : 'Marcar: conta como um poder da Tormenta sem ser um (Deformidade do lefou, p. 24)'}">🩸</button>`}
          <button type="button" class="fi-mini fi-mini--x" data-acao="tira-poder" data-i="${i}"
                  title="Tirar ${esc(p.nome)} da ficha">✕</button>
        </span>
        ${fechado ? '' : `
        <div class="fi-pod-corpo">
          ${fonte ? `<p class="fi-pod-fonte">${esc(fonte)}</p>` : ''}
          <div class="fi-pod-desc">${textoDoPoder(p)}</div>
          ${p.preReq ? `<p class="fi-pod-req"><strong>Pré-requisito:</strong> ${esc(p.preReq)}</p>` : ''}
          ${p.custo ? `<p class="fi-pod-req"><strong>Custo:</strong> ${esc(p.custo)}</p>` : ''}
          <p class="fi-pod-magica-linha">
            <button type="button" class="fi-mini${p.magicaMao ? ' fi-mini--on' : ''}" data-acao="poder-magica" data-i="${i}"
                    title="Para poder em que a magia depende da sua escolha, ou escrito à mão">${magica ? '✦ tirar a marca de mágica' : '✦ marcar como mágica'}</button>
            <small>${base ? (magicaLivro ? 'o livro imprime o ✦ neste poder' : 'o livro não imprime o ✦ neste poder') : 'poder escrito à mão'}${p.magicaMao ? ' · <strong>marcado à mão</strong> (clique de novo para voltar ao livro)' : ''}</small>
          </p>
          ${simbionte ? blocoImplante(f, p, i) : ''}
          ${SIMB_PECA[p.pid] && p.implante !== 'falhou' ? blocoPecaSimbionte(f, p.pid) : ''}
          ${escala ? `<p class="fi-pod-agora"><strong>Agora:</strong> ${esc(escala.txt)}
            ${escala.calc ? `<em>${esc(escala.calc)}</em>` : ''}</p>` : ''}
          ${faixaAuto(f, kPm)}
          ${cPm.caixa}
          <input class="fi-txt fi-pod-obs" type="text" value="${esc(p.obs)}" data-campo="poderes.${i}.obs"
                 placeholder="sua anotação (quando usou, com o que combina…)" autocomplete="off">
        </div>`}
      </li>`;
  }

  //  ── AS GAVETAS, E A ORDEM DELAS (22/09/2026) ─────────────────────
  //  Cada gaveta é um grupo desenhado: 'combate', 'magia', e uma por
  //  classe ('classe:guerreiro'). Quem monta a lista é esta função — e
  //  ela é a mesma que o clique das setas consulta, para a ordem que se
  //  vê e a ordem que se move serem uma coisa só.
  //  Pedido dele: "jogar os poderes de Combate para cima, ou os de
  //  magia". A ordem de fábrica é a dos livros; as setas ⇈ ↑ ↓ do
  //  título escrevem a dele em f.poderesOrdem, e o que ela não citar
  //  continua na ordem do livro, depois do que foi escolhido.
  function gavetasDePoder(f) {
    const porGrupo = {};
    f.poderes.forEach((p, i) => { (porGrupo[p.grupo] || (porGrupo[p.grupo] = [])).push({ p: p, i: i }); });
    const saida = [];
    gruposDePoder().filter(g => porGrupo[g.chave]).forEach(g => {
      //  Os de classe ganham uma gaveta POR CLASSE: numa ficha
      //  multiclasse, saber de quem é cada poder é metade da leitura.
      if (g.chave === 'classe') {
        const porClasse = {};
        porGrupo.classe.forEach(x => {
          const k = x.p.classe || '';
          (porClasse[k] || (porClasse[k] = [])).push(x);
        });
        Object.keys(porClasse).forEach(k => {
          const L = listaDeClasse(k), C = D.classe(k);
          saida.push({
            chave: 'classe:' + k,
            titulo: 'Poderes de ' + ((L && L.nome) || (C && C.nome) || 'classe'),
            emoji: g.emoji, itens: porClasse[k],
          });
        });
        return;
      }
      //  As distinções também ganham uma gaveta CADA — porque o
      //  escalonamento conta só os poderes da MESMA distinção, então vê-los
      //  juntos é o que faz a conta do "Agora:" fazer sentido.
      if (g.chave === 'distincao') {
        const porDist = {};
        porGrupo.distincao.forEach(x => {
          const k = x.p.distincao || '';
          (porDist[k] || (porDist[k] = [])).push(x);
        });
        Object.keys(porDist).forEach(k => {
          const nome = k ? (porDist[k][0].p.tags || 'Distinção') : 'Distinção (escrita à mão)';
          saida.push({
            chave: k ? 'distincao:' + k : 'distincao',
            titulo: nome, emoji: g.emoji, itens: porDist[k],
          });
        });
        return;
      }
      saida.push({ chave: g.chave, titulo: g.nome, emoji: g.emoji, itens: porGrupo[g.chave] });
    });
    const ordem = f.poderesOrdem || [];
    const lugar = g => { const i = ordem.indexOf(g.chave); return i < 0 ? ordem.length : i; };
    saida.forEach((g, i) => { g.pos = i; });          // o desempate: a ordem do livro
    saida.sort((a, b) => (lugar(a) - lugar(b)) || (a.pos - b.pos));
    return saida;
  }

  //  As gavetas de UM dos dois cartões de baixo, já na ordem. A posição
  //  de cada uma é recomputada DENTRO do cartão — é ela que as setas
  //  ⇈ ↑ ↓ do título da gaveta usam para andar sem sair do cartão.
  function gavetasDoBloco(f, campo) {
    return gavetasDePoder(f).filter(g => blocoDaGaveta(g.chave) === campo);
  }
  //  Quantos poderes DOS LIVROS caem neste cartão — para o rótulo do
  //  cabeçalho e a dica da busca. Os de classe só contam no de classe.
  function baseDoBloco(campo) {
    const geral = (window.GA_PODERES || []).filter(p => blocoDoGrupo(p.grupo) === campo).length;
    return geral + (campo === 'classePoderes' ? baseClasse().length : 0);
  }
  //  Os poderes da ficha que moram neste cartão.
  function poderesDoBloco(f, campo) {
    return f.poderes.filter(p => blocoDoGrupo(p.grupo) === campo);
  }

  //  Uma gaveta desenhada: o título, as setas que a movem inteira, e os
  //  cartões com a posição que cada um ocupa NELA (é com essa posição
  //  que as setas do poder andam). `itens` são pares { p, i } — o poder
  //  e o índice guardado.
  function gavetaDePoder(f, g, pos, quantas, campo) {
    const n = g.itens.length;
    const setasGrupo = quantas > 1 ? `<span class="fi-pod-ordem fi-pod-grupo-ordem">${
      setasDeOrdem('podgrp', pos, pos, quantas, 'a gaveta ' + g.titulo,
                   ' data-k="' + esc(g.chave) + '" data-bloco="' + esc(campo || '') + '"')}</span>` : '';
    //  DISTINÇÃO: um CARD por distinção, recolhido por padrão (decisão
    //  dele, 25/09/2026). O cabeçalho vira botão que abre/fecha os poderes;
    //  mesmo fechado, mostra "marca + N poderes" para bater o olho. O
    //  estado (aberto) mora em poderesFechados com a chave 'distAberto:…'
    //  (presença = aberto), então o padrão é fechado sem virar a semântica
    //  do resto (onde presença = fechado).
    if (g.chave === 'distincao' || g.chave.slice(0, 10) === 'distincao:') {
      const key = 'distAberto:' + g.chave;
      const aberto = !!poderesFechados[key];
      const temMarca = g.itens.some(x => x.p.marca);
      const nPod = g.itens.filter(x => !x.p.marca).length;
      const resumo = (temMarca ? 'marca' : 'sem marca') +
        (nPod ? ' + ' + nPod + ' poder' + (nPod > 1 ? 'es' : '') : '');
      return `
      <div class="fi-pod-grupo fi-pod-grupo--dist${aberto ? '' : ' fi-pod-grupo--fechado'}">
        <h3 class="fi-pod-grupo-tit">
          <button type="button" class="fi-pod-grupo-abrir" data-acao="dobra-distgrp" data-k="${esc(key)}"
                  aria-expanded="${aberto}" title="${aberto ? 'Recolher' : 'Abrir'} ${esc(g.titulo)}">
            <span class="fi-pod-seta" aria-hidden="true">${aberto ? '▾' : '▸'}</span>
            <span class="fi-pod-emoji" aria-hidden="true">${g.emoji}</span>${esc(g.titulo)}
            <em>${esc(resumo)}</em>
          </button>
          ${setasGrupo}
        </h3>
        ${aberto ? `<ul class="fi-pod-lista">${g.itens.slice()
          .sort((a2, b2) => (b2.p.fav ? 1 : 0) - (a2.p.fav ? 1 : 0)).map((x, i) =>
          cartaoPoder(f, x.p, x.i, i, n)).join('')}</ul>` : ''}
      </div>`;
    }
    return `
      <div class="fi-pod-grupo">
        <h3 class="fi-pod-grupo-tit">
          <span class="fi-pod-emoji" aria-hidden="true">${g.emoji}</span>${esc(g.titulo)}
          <em>${n} poder${n > 1 ? 'es' : ''}</em>
          ${setasGrupo}
        </h3>
        <ul class="fi-pod-lista">${g.itens.slice()
          .sort((a2, b2) => (b2.p.fav ? 1 : 0) - (a2.p.fav ? 1 : 0)).map((x, i) =>
          cartaoPoder(f, x.p, x.i, i, n)).join('')}</ul>
      </div>`;
  }

  //  ── ORIGEM E SEUS BENEFÍCIOS (28/09/2026) ─────────────────────────
  //  No topo do cartão 🌿: escolher a origem e marcar os benefícios. Pela
  //  regra (Tormenta20, p. 85), pega-se DOIS — entre as perícias e os
  //  poderes que a origem lista. A trava não deixa passar do limite; para
  //  trocar, é só desmarcar um. Guarda em f.origemEscolha; o poder marcado
  //  ainda precisa ser adicionado no ＋ Adicionar (a origem só diz QUAIS
  //  pode pegar), e a perícia, treinada na lista de perícias — este cartão
  //  é a ESCOLHA; aplicar fica com quem já faz isso na ficha.
  function origemAtual(f) {
    return (window.GA_ORIGENS || []).find(o => o.id === (f.origemEscolha || {}).origem) || null;
  }
  //  ── O BENEFÍCIO DA ORIGEM, APLICADO DE VERDADE (05/10/2026) ──────
  //  Até aqui, marcar um benefício era SÓ a escolha: a nota mandava o
  //  jogador treinar a perícia na lista e trazer o poder no ＋ Adicionar.
  //  Funcionava, mas deixava a conta da origem meio no ar — e é o único
  //  lugar da ficha em que algo escolhido não vira nada.
  //
  //  O "aplicar" fecha isso escrevendo a COISA DE VERDADE: marca o
  //  `treinada` daquela perícia, ou empurra o cartão do poder. Nada
  //  sintético, nada que a ficha tenha de lembrar: depois de aplicado, é
  //  um treino e um poder como qualquer outro — dá para desmarcar na
  //  lista de perícias e tirar no ✕ do cartão, sem passar por aqui.
  //
  //  Ofício é o caso à parte: "Ofício na verdade são várias perícias"
  //  (p. 121), e mora em f.oficios com a especialidade escrita à mão.
  //  Então o benefício "Ofício (alquimista)" cria a linha de ofício já
  //  treinada e com a especialidade preenchida.
  const RE_OFICIO = /^Of[ií]cio(?:\s*\(([^)]+)\))?$/i;

  function periciaPorNome(nome) {
    const alvo = semAcento(String(nome || '').trim());
    return (D.PERICIAS || []).filter(p => semAcento(p.nome) === alvo)[0] || null;
  }
  function poderPorNome(nome) {
    const alvo = semAcento(String(nome || '').trim());
    return (window.GA_PODERES || []).filter(p => semAcento(p.nome) === alvo)[0] || null;
  }
  //  Em que pé está um benefício já escolhido: já virou ficha, ou ainda
  //  falta aplicar? Devolve também o rótulo do botãozinho.
  function estadoBenef(f, nome, tipo) {
    if (tipo === 'flex') {
      return { feito: false, podeAplicar: false, rotulo: 'com o mestre',
               dica: 'Esta vaga é definida pelo mestre — escolha com ele e aplique à mão.' };
    }
    const mOf = RE_OFICIO.exec(String(nome || '').trim());
    if (tipo === 'pericia' && mOf) {
      const esp = semAcento(mOf[1] || '');
      const achou = (f.oficios || []).some(o => o.treinada && (!esp || semAcento(o.esp) === esp));
      return achou
        ? { feito: true, podeAplicar: false, rotulo: '✓ na ficha', dica: 'O ofício já está treinado na ficha.' }
        : { feito: false, podeAplicar: true, rotulo: 'aplicar',
            dica: 'Cria a linha de Ofício' + (mOf[1] ? ' (' + mOf[1] + ')' : '') + ' já treinada.' };
    }
    if (tipo === 'pericia') {
      const p = periciaPorNome(nome);
      if (!p) return { feito: false, podeAplicar: false, rotulo: '—', dica: 'Perícia fora da lista da ficha.' };
      return f.pericias[p.chave] && f.pericias[p.chave].treinada
        ? { feito: true, podeAplicar: false, rotulo: '✓ treinada', dica: 'Você já é treinado em ' + p.nome + '.' }
        : { feito: false, podeAplicar: true, rotulo: 'aplicar', dica: 'Marca ' + p.nome + ' como treinada.' };
    }
    const b = poderPorNome(nome);
    if (!b) return { feito: false, podeAplicar: false, rotulo: '—', dica: 'Poder não encontrado na base.' };
    return f.poderes.some(x => x.pid === b.id)
      ? { feito: true, podeAplicar: false, rotulo: '✓ na ficha', dica: 'O poder já está na ficha.' }
      : { feito: false, podeAplicar: true, rotulo: 'aplicar', dica: 'Traz o cartão de ' + b.nome + ' para a ficha.' };
  }
  //  Escreve o benefício na ficha. Devolve o que fez, para o aviso.
  function aplicarBenefOrigem(f, nome, tipo) {
    const mOf = RE_OFICIO.exec(String(nome || '').trim());
    if (tipo === 'pericia' && mOf) {
      const esp = mOf[1] || '';
      //  Reaproveita uma linha de ofício vazia antes de criar outra — o
      //  normalizar já deixa duas à vista, e criar uma terceira em branco
      //  por cima delas seria sujeira.
      const vaga = (f.oficios || []).filter(o => !String(o.esp || '').trim() && !o.treinada)[0];
      if (vaga) { vaga.esp = esp; vaga.treinada = true; }
      else f.oficios.push({ id: novoId(), esp: esp, treinada: true, outros: 0, atr: '' });
      sujar(f.id, 'oficios');
      return 'Ofício' + (esp ? ' (' + esp + ')' : '') + ' treinado.';
    }
    if (tipo === 'pericia') {
      const p = periciaPorNome(nome);
      if (!p) return '';
      f.pericias[p.chave].treinada = true;
      sujar(f.id, 'pericias');
      return p.nome + ' marcada como treinada.';
    }
    const b = poderPorNome(nome);
    if (!b) return '';
    autoAntesDeGanhar(f);
    f.poderes.push({
      id: novoId(), pid: b.id, nome: b.nome, grupo: b.classe ? 'classe' : b.grupo,
      classe: b.classe || '', distincao: b.distincao || '', marca: !!b.marca,
      magica: !!b.magica, livro: b.livro || '', pagina: b.pagina || 0,
      tags: b.tags || '', deus: b.deus || '', preReq: b.preReq || '',
      custo: b.custo || '', texto: (b.texto || []).slice(), obs: '', contaTormenta: false,
    });
    sujar(f.id, 'poderes');
    return b.nome + ' entrou no bloco de poderes.';
  }

  function blocoOrigem(f) {
    const O = window.GA_ORIGENS || [];
    if (!O.length) return '';
    const sel = (f.origemEscolha || {}).origem || '';
    const o = origemAtual(f);
    const LIV = window.GA_ORIGENS_LIVROS || {};
    const opt = x => `<option value="${esc(x.id)}"${x.id === sel ? ' selected' : ''}>${esc(x.nome)}</option>`;
    const nuc = O.filter(x => (x.tipo || 'nucleo') === 'nucleo');
    const espH = O.filter(x => x.tipo === 'especial' && x.livro !== 'atlas');
    const espA = O.filter(x => x.tipo === 'especial' && x.livro === 'atlas');
    const ops = '<option value="">— escolha a origem —</option>' +
      '<optgroup label="Tormenta20">' + nuc.map(opt).join('') + '</optgroup>' +
      (espH.length ? '<optgroup label="Heróis de Arton — origens especiais">' + espH.map(opt).join('') + '</optgroup>' : '') +
      (espA.length ? '<optgroup label="Atlas de Arton — Origens Regionais">' + espA.map(opt).join('') + '</optgroup>' : '');
    let corpo = '';
    //  Origem ESPECIAL (Heróis) ou REGIONAL (Atlas): benefício único e fixo,
    //  não se escolhe 2. A regional ainda mostra a 📍 região e cita a p. 470.
    if (o && o.tipo === 'especial') {
      const regional = o.livro === 'atlas';
      corpo = `
        <p class="fi-orig-regra">${regional && o.regiao ? '<span class="fi-orig-regiao">📍 ' + esc(o.regiao) + '</span> ' : ''}<span class="fi-orig-fonte">${esc(LIV[o.livro] || o.livro)}, p. ${o.pagina}</span></p>
        <div class="fi-orig-especial">
          <p><strong>Benefício.</strong> ${esc(o.beneficio)}</p>
          ${o.itens ? `<p class="fi-orig-itens"><strong>Itens.</strong> ${esc(o.itens)}</p>` : ''}
        </div>
        <p class="fi-nota">${regional
          ? 'Origem <strong>regional</strong>: escolhida no lugar de uma origem comum, se você for nativo da região (ou tiver passado lá seus anos formativos). O benefício é único e fixo; se ela treina uma perícia em que você já é treinado, treine outra de classe (Atlas de Arton, p. 470).'
          : 'Origem <strong>especial</strong>: o benefício é único e fixo (não se escolhe 2). Efeitos de origem contam como habilidades para acúmulo; se ela treina uma perícia em que você já é treinado, treine outra de classe (Heróis de Arton, p. 46).'}</p>`;
      return `
        <div class="fi-orig">
          <label class="fi-campo fi-orig-sel"><span class="fi-rot">🎯 Origem</span>
            <select class="fi-sel" data-campo="origemEscolha.origem"
                    title="Escolha a origem do personagem">${ops}</select></label>
          ${corpo}
        </div>`;
    }
    if (o) {
      const escolhidos = (f.origemEscolha.itens || []);
      const tem = nome => escolhidos.some(i => i.nome === nome);
      const n = escolhidos.length;
      const limite = o.escolher || 2;
      const cheio = n >= limite;
      const chip = (nome, tipo) => {
        const on = tem(nome);
        const rot = tipo === 'pericia' ? 'perícia' : (tipo === 'flex' ? 'à escolha' : 'poder');
        //  O ESTADO do benefício escolhido: ele já está na ficha de verdade?
        //  (a perícia treinada, o poder no cartão). Enquanto não estiver,
        //  aparece o "aplicar" — ver aplicarBenefOrigem.
        const ap = on ? estadoBenef(f, nome, tipo) : null;
        return `<button type="button" class="fi-orig-benef fi-orig-benef--${tipo}${on ? ' fi-orig-benef--on' : ''}"
                  data-acao="origem-benef" data-nome="${esc(nome)}" data-tipo="${tipo}" aria-pressed="${on}"
                  ${(!on && cheio) ? 'disabled title="Já escolheu ' + limite + ' — desmarque um para trocar"' : ''}>
                  <span class="fi-orig-benef-marca" aria-hidden="true">${on ? '✓' : '＋'}</span>
                  <span class="fi-orig-benef-nome">${esc(nome)}</span>
                  <em>${rot}</em></button>` +
               (ap ? `<button type="button" class="fi-orig-aplicar${ap.feito ? ' fi-orig-aplicar--feito' : ''}"
                  data-nome="${esc(nome)}" data-tipo="${tipo}"
                  ${ap.podeAplicar ? 'data-acao="origem-aplicar"' : 'disabled'}
                  title="${esc(ap.dica)}">${esc(ap.rotulo)}</button>` : '');
      };
      const pericias = (o.pericias || []).map(p => chip(p, 'pericia')).join('');
      const poderes = (o.poderes || []).map(p => chip(p, 'poder')).join('');
      const flex = (o.flexiveis || []).map(p => chip(p, 'flex')).join('');
      corpo = `
        <p class="fi-orig-regra">Escolha <strong>${limite}</strong> benefício${limite > 1 ? 's' : ''}
          — entre perícias e poderes. <em class="fi-orig-conta${cheio ? ' fi-orig-conta--cheio' : ''}">${n}/${limite}</em>
          <span class="fi-orig-fonte">${esc((window.GA_ORIGENS_LIVROS || {})[o.livro] || o.livro)}, p. ${o.pagina}</span></p>
        ${o.nota ? `<p class="fi-orig-nota">${esc(o.nota)}</p>` : ''}
        <div class="fi-orig-benefs">${pericias}${poderes}${flex}</div>
        <p class="fi-nota">Marcar é a <strong>escolha</strong>; o <strong>aplicar</strong> ao lado é que escreve na ficha
          — marca a perícia como treinada (ou cria a linha de Ofício) e traz o cartão do poder. Depois disso é
          treino e poder como qualquer outro: dá para desmarcar na lista de perícias e tirar no ✕ do cartão,
          sem passar por aqui. Nada é aplicado sozinho.</p>
        <p class="fi-nota">Precisa só do <strong>poder de OUTRA origem</strong> (há efeitos que permitem)? Ele não
          precisa ser a sua: abra o <strong>＋ Adicionar</strong> abaixo e filtre pelo grupo <strong>🎯 Origem</strong>
          — os poderes-assinatura das 35 origens estão todos lá.</p>`;
    }
    return `
      <div class="fi-orig">
        <label class="fi-campo fi-orig-sel"><span class="fi-rot">🎯 Origem</span>
          <select class="fi-sel" data-campo="origemEscolha.origem"
                  title="Escolha a origem do personagem — a lista de benefícios aparece abaixo">${ops}</select></label>
        ${corpo}
      </div>`;
  }

  //  ── HABILIDADES DE CLASSE: TIRAR E ACRESCENTAR (24/09 → 28/09/2026) ─
  //  As habilidades FIXAS da tabela de cada classe (Devoto Fiel, Fúria,
  //  Inspiração, Mão da Divindade…) não se escolhem: vêm por NÍVEL. Elas
  //  aparecem sozinhas no topo do cartão ⚔, uma gaveta por classe da
  //  ficha, mostrando só as que o nível daquela classe já alcançou.
  //  Fonte: js/habilidades-classe-data.js.
  //
  //  MAS (28/09/2026) há poderes que TIRAM uma habilidade de classe e
  //  poderes que DÃO a de outra classe. O Cavaleiro Bandido perde Código
  //  de Honra e Duelo, e ganha Ataque Furtivo "como um ladino". Então:
  //    f.fixasRemovidas  chaves 'fixa:classe:nome' que a ficha esconde
  //                      (o ✕ da fixa automática); voltam pelo ↺ do rodapé
  //    f.fixasExtras     { classe, nome } acrescentadas à mão pelo seletor,
  //                      de QUALQUER classe e SEM porteiro de nível (quem
  //                      concede é o poder). Aparecem no grupo 🎓 daquela
  //                      classe, mesmo que o personagem não a tenha.
  //  Cada cartão recolhe/abre como um poder (dobra-fixa), guardado com a
  //  chave 'fixa:<classe>:<nome>' no mesmo poderesFechados.
  function chaveFixa(classe, nome) { return 'fixa:' + classe + ':' + nome; }
  //  A chave desmontada: split(':') estraga nomes com ':' — nenhum tem,
  //  mas junto o resto por garantia.
  function partesFixa(key) {
    const p = key.split(':');
    return { classe: p[1] || '', nome: p.slice(2).join(':') };
  }
  function fixaData(classe, nome) {
    const L = (window.GA_HABILIDADES_CLASSE || {})[classe] || [];
    return L.find(a => a.nome === nome) || null;
  }
  function fixaRemovida(f, key) { return (f.fixasRemovidas || []).indexOf(key) >= 0; }
  function fixaNasExtras(f, classe, nome) {
    return (f.fixasExtras || []).some(x => x.classe === classe && x.nome === nome);
  }
  //  A ficha ALCANÇA esta fixa sozinha? (tem a classe, no nível, e não a
  //  removeu.) É o que decide o "já está na ficha" do seletor.
  function fixaAutomatica(f, classe, nome) {
    const a = fixaData(classe, nome);
    if (!a) return false;
    return (f.classes || []).some(c => c.classe === classe && (c.nivel || 0) >= a.nivel)
      && !fixaRemovida(f, chaveFixa(classe, nome));
  }
  function fixaNaFicha(f, classe, nome) {
    return fixaAutomatica(f, classe, nome) || fixaNasExtras(f, classe, nome);
  }
  //  Acrescentar: se estava removida, DEVOLVE; se já vem sozinha, não faz
  //  nada; senão entra como extra.
  function adicionarFixa(f, classe, nome) {
    if (!Array.isArray(f.fixasRemovidas)) f.fixasRemovidas = [];
    if (!Array.isArray(f.fixasExtras)) f.fixasExtras = [];
    const key = chaveFixa(classe, nome);
    const r = f.fixasRemovidas.indexOf(key);
    if (r >= 0) { f.fixasRemovidas.splice(r, 1); return; }
    if (fixaAutomatica(f, classe, nome)) return;
    if (!fixaNasExtras(f, classe, nome)) f.fixasExtras.push({ classe: classe, nome: nome });
  }
  //  A fixa como se fosse um poder da base — para o seletor mostrar, buscar
  //  e ler o texto inteiro antes de acrescentar. `ehFixa` a distingue dos
  //  poderes de verdade em toda parte que decide rótulo, grupo e o "add".
  function fixaPseudo(classe, nome) {
    const a = fixaData(classe, nome);
    if (!a) return null;
    const key = chaveFixa(classe, nome);
    return {
      id: key, pid: key, nome: a.nome, grupo: 'classe', classe: classe,
      texto: [a.texto], magica: !!a.magica, ehFixa: true, nivelFixa: a.nivel,
      livro: '', pagina: 0, tags: '', deus: '', preReq: '', custo: '',
    };
  }
  function todasFixasPseudo() {
    const MAPA = window.GA_HABILIDADES_CLASSE || {};
    const out = [];
    Object.keys(MAPA).forEach(cl => (MAPA[cl] || []).forEach(a => out.push(fixaPseudo(cl, a.nome))));
    return out;
  }

  function fixasDaClasse(f) {
    const MAPA = window.GA_HABILIDADES_CLASSE;
    if (!MAPA) return '';
    //  As classes a desenhar: as do personagem (que têm tabela) e as que
    //  ganharam uma fixa de fora, na ordem em que aparecem.
    const classes = [];
    (f.classes || []).forEach(c => {
      const k = (c && c.classe) || '';
      if (k && Array.isArray(MAPA[k]) && classes.indexOf(k) < 0) classes.push(k);
    });
    (f.fixasExtras || []).forEach(x => {
      if (x.classe && Array.isArray(MAPA[x.classe]) && classes.indexOf(x.classe) < 0) classes.push(x.classe);
    });
    const partes = [];
    classes.forEach(chave => {
      const lista = MAPA[chave] || [];
      const temClasse = (f.classes || []).some(c => c.classe === chave);
      const nivel = (f.classes || []).reduce((m, c) => c.classe === chave ? Math.max(m, c.nivel || 0) : m, 0);
      //  automáticas ALCANÇADAS e não removidas
      const auto = lista
        .filter(a => temClasse && nivel >= a.nivel && !fixaRemovida(f, chaveFixa(chave, a.nome)))
        .map(a => ({ a: a, origem: 'auto' }));
      //  extras desta classe que ainda não estão entre as automáticas
      const extras = (f.fixasExtras || [])
        .filter(x => x.classe === chave)
        .map(x => ({ a: fixaData(chave, x.nome), origem: 'extra' }))
        .filter(o => o.a && !auto.some(z => z.a.nome === o.a.nome));
      const itens = auto.concat(extras);
      //  automáticas que foram REMOVIDAS — para o rodapé "↺ devolver"
      const removidas = lista.filter(a => temClasse && nivel >= a.nivel && fixaRemovida(f, chaveFixa(chave, a.nome)));
      if (!itens.length && !removidas.length) return;
      const C = D.classe(chave);
      const nomeClasse = (C && C.nome) || chave;
      const cards = itens.map(({ a, origem }) => {
        const key = chaveFixa(chave, a.nome);
        const fechado = !!poderesFechados[key];
        //  A chave do custo é a MESMA do cartão ('fixa:<classe>:<nome>'):
        //  a habilidade de classe não é objeto na ficha, nasce da tabela
        //  por classe e nível — e a chave é o que lhe dá identidade.
        const cPm = custoPmDe(f, key, '', a.texto || '', a.nome, 'habilidade');
        return `
        <li class="fi-pod fi-pod--fixa${origem === 'extra' ? ' fi-pod--fixaextra' : ''}${fechado ? ' fi-pod--fechado' : ''}" data-fav="0" data-busca="${esc(semAcento((a.nome || '') + ' ' + (a.texto || '')))}">
          <button type="button" class="fi-pod-abrir" data-acao="dobra-fixa" data-k="${esc(key)}"
                  aria-expanded="${!fechado}" title="${fechado ? 'Abrir' : 'Recolher'} ${esc(a.nome)}">
            <span class="fi-pod-seta" aria-hidden="true">${fechado ? '▸' : '▾'}</span>
            <span class="fi-pod-nome">${esc(a.nome)}</span>
            ${a.magica ? `<span class="fi-pod-magica" title="${esc(DICA_MAGICA)}">✦<span>mágica</span></span>` : ''}
            <span class="fi-pod-tag">${origem === 'extra' ? 'acrescentada' : a.nivel + 'º nível'}</span>
            ${etiquetaAuto(f, key)}
          </button>
          <span class="fi-pod-acoes">
            ${seloPm(f, key, cPm.s.pm, a.nome, 'habilidade')}
            <button type="button" class="fi-mini fi-mini--x" data-acao="tira-fixa" data-k="${esc(key)}"
                    title="${origem === 'extra' ? 'Tirar esta habilidade acrescentada'
                      : 'Tirar esta habilidade de classe (há poderes que a removem)'}">✕</button>
          </span>
          ${fechado ? '' : `<div class="fi-pod-corpo"><div class="fi-pod-desc">${esc(a.texto)}</div>
            ${faixaAuto(f, key)}
            ${cPm.caixa}</div>`}
        </li>`;
      }).join('');
      const rodape = removidas.length ? `
        <p class="fi-pod-fixa-devolver">Removidas: ${removidas.map(a =>
          `<button type="button" class="fi-mini fi-pod-devolver" data-acao="devolve-fixa" data-k="${esc(chaveFixa(chave, a.nome))}"
                   title="Devolver ${esc(a.nome)}">↺ ${esc(a.nome)}</button>`).join(' ')}</p>` : '';
      partes.push(`
        <div class="fi-pod-grupo fi-pod-grupo--fixa">
          <h3 class="fi-pod-grupo-tit">
            <span class="fi-pod-emoji" aria-hidden="true">🎓</span>Habilidades de ${esc(nomeClasse)}
            <em>${temClasse ? 'automáticas, por nível' : 'acrescentadas à mão'}</em>
          </h3>
          <ul class="fi-pod-lista">${cards}</ul>
          ${rodape}
        </div>`);
    });
    return partes.join('');
  }

  //  Um dos dois cartões de baixo, agora com os poderes do grupo dele —
  //  o que era o ✨ Poderes, fragmentado (23/09/2026). `campo` é
  //  'racaOrigem' ou 'classePoderes'. Cada um tem os seus botões (só
  //  mexem nos poderes DELE), as suas gavetas, e a caixa de texto livre
  //  que já existia, embaixo. A conta da Tormenta mora no de classe.
  function blocoDePoderes(f, campo) {
    const b = BLOCOS.find(x => x.campo === campo) || { campo: campo, titulo: campo, dica: '' };
    const daClasse = campo === 'classePoderes';
    const nBase = baseDoBloco(campo);
    const meus = poderesDoBloco(f, campo);
    const todosFechados = meus.length > 0 && meus.every(p => poderesFechados[p.id]);
    const gavetas = gavetasDoBloco(f, campo);
    const grupos = gavetas.map((g, pos) => gavetaDePoder(f, g, pos, gavetas.length, campo)).join('');
    const mexida = (f.poderesOrdem || []).some(k => blocoDaGaveta(k) === campo);
    const vazia = daClasse
      ? `<p class="fi-pod-vazia">Nenhum poder ainda. O <strong>＋ Adicionar poder</strong> abre a busca nos
          ${nBase || 808} poderes deste cartão — <strong>classe</strong> (com uma gaveta para cada uma das 16),
          combate, destino, magia, concedidos, Tormenta, grupo, distinção e o poder de raça. Para o que não
          está em livro nenhum, o <strong>✍ Escrever</strong>.</p>`
      : `<p class="fi-pod-vazia">Nenhuma habilidade ainda. O <strong>＋ Adicionar</strong> abre a busca nas
          <strong>habilidades de raça</strong> e nos <strong>poderes de origem</strong> dos livros — o
          <strong>poder de raça</strong> mudou para o cartão ⚔ (é grupo de poder). Para o que não está em
          livro nenhum, o <strong>✍ Escrever</strong>.</p>`;

    return `
      <div class="fi-cartao fi-bloco fi-poderes fi-poderes--${campo}">
        <h2 class="fi-cartao-tit">${b.titulo}
          <span class="fi-cartao-nota">${meus.length} na ficha${nBase
            ? ' · ' + nBase + ' nos livros' + (daClasse ? ', com os de classe' : '') : ''}</span>
          <span class="fi-pod-botoes">
            ${mexida ? `<button type="button" class="fi-add fi-add--menor" data-acao="pod-ordem-livro" data-bloco="${campo}"
                    title="Devolver as gavetas deste cartão à ordem dos livros"
              >↺ Ordem do livro</button>` : ''}
            ${meus.length > 1 ? `<button type="button" class="fi-add fi-add--menor" data-acao="dobra-poderes" data-bloco="${campo}"
                    title="${todosFechados ? 'Mostrar o texto de todos' : 'Deixar só os nomes'}"
              >${todosFechados ? '▾ Abrir todos' : '▸ Recolher todos'}</button>` : ''}
            <button type="button" class="fi-add fi-add--menor" data-acao="escrever-poder" data-bloco="${campo}"
                    title="Um poder que não está na base: o caseiro, o que o mestre inventou">✍ Escrever</button>
            <button type="button" class="fi-add fi-add--menor fi-pod-add" data-acao="add-poder" data-bloco="${campo}" ${nBase ? '' : 'disabled'}>
              ＋ Adicionar${daClasse ? ' poder' : ''}</button>
          </span>
        </h2>
        ${meus.length > 1 ? barraBusca('pod-' + campo, filtroPoderes[campo],
          'buscar poder: nome, distinção, deus, texto…', true, soFavPoderes[campo]) : ''}
        ${daClasse ? blocoTormenta(f) + fixasDaClasse(f) : blocoOrigem(f)}
        ${grupos || vazia}
        <p class="fi-busca-nada" data-busca-nada hidden>Nenhum poder casa a busca neste cartão.</p>
        <p class="fi-nota">Cada poder traz o <strong>texto inteiro</strong> do livro, com a página. Clique no
          <strong>nome</strong> para recolher ou abrir, e use <strong>⇈ ↑ ↓</strong> para pôr na ordem que você quer
          ler — as setas <em>do cartão</em> andam com o poder dentro da gaveta dele, e as setas <em>do título de
          cada gaveta</em> levam a gaveta inteira para cima ou para baixo.${daClasse ? ` O <strong>🩸</strong> de um
          poder marca que ele <em>conta como</em> poder da Tormenta sem ser um: entra na escala dos outros, mas não
          na perda de Carisma.` : ''} O <strong>✦</strong> é do livro: aquele poder é uma habilidade
          <em>mágica</em>.</p>
        ${caixaRica(f, b)}
      </div>`;
  }

  // ── ⚡ O LIMITE DE PM POR MAGIA, COM FONTES (11/11/2026) ─────────
  //  O teto da p. 224 (base + aprimoramentos ligados ≤ o seu nível) e as
  //  fontes que o AUMENTAM, num cartão só, no topo da aba de Magias —
  //  para ele ver, "quando começar a fazer as melhorias", de quanto é o
  //  teto e de onde vem cada ponto a mais. As fontes espelham as Fontes
  //  de Defesa: cada linha é {valor, de, ✕}.
  function blocoLimitePmFontes(f) {
    const fontes = (f.pmLimite && f.pmLimite.fontes) || [];
    const classes = f.classes.filter(c => D.classe(c.classe));
    const linhas = fontes.map((x, i) => {
      const ops = `<option value="todas" ${x.escopo === 'todas' ? 'selected' : ''}>todas as magias</option>` +
        classes.map(c => `<option value="${esc(c.classe)}" ${x.escopo === c.classe ? 'selected' : ''}>${esc(D.classe(c.classe).nome)}</option>`).join('');
      return `
      <li class="fi-desl-linha${x.atrChave ? ' fi-desl-linha--atr' : ''}">
        ${x.atrChave
          ? '<span class="fi-pmlim-atr" title="Soma o atributo-chave de CADA magia: Sabedoria nas do clérigo, Carisma nas da Tatuagem Mística…">＋ atributo-chave</span>'
          : `<input class="fi-num fi-num--mini" type="number" step="1" value="${x.valor}"
               data-campo="pmLimite.fontes.${i}.valor" title="Quanto este poder/item soma ao teto de PM por magia (ou tira, com o sinal −)">`}
        <button type="button" class="fi-mini${x.atrChave ? ' fi-mini--on' : ''}" data-acao="pm-fonte-atr" data-i="${i}" aria-pressed="${x.atrChave}"
                title="${x.atrChave ? 'Agora soma o atributo-chave de cada magia. Clique para voltar a um número fixo.' : 'Somar o ATRIBUTO-CHAVE de cada magia em vez de um número fixo (é o que a Magia Ilimitada faz, p. 131)'}">🔑</button>
        <select class="fi-sel fi-sel--mini" data-campo="pmLimite.fontes.${i}.escopo" title="A quais magias este aumento se aplica: todas, ou só as de uma classe">${ops}</select>
        <input class="fi-txt" type="text" value="${esc(x.de)}" data-campo="pmLimite.fontes.${i}.de"
               placeholder="Magia Ilimitada (+Int), item…" autocomplete="off">
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-pm-fonte" data-i="${i}"
                title="Tirar esta fonte">✕</button>
      </li>`;
    }).join('');
    return `
      <div class="fi-desl fi-pmlim-fontes">
        <div class="fi-desl-topo">
          <span class="fi-desl-rot">Fontes do limite</span>
          <button type="button" class="fi-add fi-add--menor" data-acao="add-pm-fonte"
                  title="Um poder, um item ou um acordo que aumenta o seu teto de PM por magia — e fica escrito de onde veio">＋ Acrescentar</button>
          <button type="button" class="fi-add fi-add--menor" data-acao="add-pm-ilimitada"
                  title="Magia Ilimitada (Tormenta 20, p. 131): soma o atributo-chave de cada magia no teto de PM — o Carisma nas magias do Qareen, a Sabedoria nas de clérigo…">＋ Magia Ilimitada</button>
        </div>
        ${linhas ? `<ul class="fi-desl-lista">${linhas}</ul>`
          : '<p class="fi-desl-vazio">Nenhuma fonte. O <strong>＋ Magia Ilimitada</strong> já soma o atributo-chave de cada magia (o 🔑 da linha); use o <strong>＋ Acrescentar</strong> para um item ou um acordo da mesa com número fixo — e diga de qual classe ela vale.</p>'}
      </div>`;
  }
  function blocoLimitePm(f) {
    const classes = f.classes.filter(c => D.classe(c.classe));
    const multi = classes.length > 1;
    const nv = nivel(f);
    const resumo = multi
      ? classes.map(c => `<span class="fi-pmlim-classe">${esc(D.classe(c.classe).nome)}: <strong>${Math.max(0, c.nivel || 0)}</strong></span>`).join('') +
        `<span class="fi-pmlim-classe fi-pmlim-classe--geral">raça/origem/geral: <strong>${nv}</strong></span>`
      : `<strong>${classes.length ? Math.max(0, classes[0].nivel || 0) : nv}</strong> PM <em>(o seu nível)</em>`;
    return `
      <div class="fi-pmlim">
        <div class="fi-pmlim-topo">
          <span class="fi-pmlim-rot">⚡ Limite de PM por magia</span>
          <span class="fi-pmlim-val">${resumo}</span>
        </div>
        ${blocoLimitePmFontes(f)}
        <p class="fi-nota">O máximo de PM que você gasta em <em>uma</em> magia — a base MAIS os aprimoramentos
          ligados — é o <strong>seu nível na classe que deu a magia</strong> (p. 224); magia de raça, origem ou
          poder geral usa o <strong>nível de personagem</strong>.${multi ? ' Como você tem mais de uma classe, diga em cada magia (lá embaixo) de qual classe ela veio.' : ''}
          Poderes como <strong>Magia Ilimitada</strong>, itens e acordos aumentam o teto: anote-os como
          <em>fontes</em>, cada uma com a classe a que se aplica (ou «todas»). Cada magia mostra, nos
          <strong>✨ Aprimoramentos</strong>, quanto ainda cabe. A ficha <strong>só avisa</strong> quando passa.</p>
      </div>`;
  }

  // ── ⚡ REDUÇÃO DE CUSTO DE PM, POR ESCOLA (11/11/2026) ───────────
  //  Logo abaixo do limite, no mesmo feitio: uma lista de fontes, cada
  //  linha com {quanto reduz, de qual escola, de onde vem, ✕}. O desconto
  //  aparece já aplicado no 🔥 e nos ✨ Aprimoramentos de cada magia.
  function blocoReducaoPmFontes(f) {
    const fontes = (f.pmReducao && f.pmReducao.fontes) || [];
    const linhas = fontes.map((x, i) => {
      const opsEsc = ['todas'].concat(ESCOLAS_MAGIA).map(e =>
        `<option value="${e}" ${e === x.escola ? 'selected' : ''}>${e === 'todas' ? 'todas as escolas' : esc(e)}</option>`).join('');
      return `
      <li class="fi-desl-linha">
        <input class="fi-num fi-num--mini" type="number" min="0" step="1" value="${x.valor}"
               data-campo="pmReducao.fontes.${i}.valor" title="Quantos PM esta fonte tira do custo da magia (base + aprimoramentos). Nunca zera: o mínimo é 1 PM.">
        <select class="fi-sel fi-sel--mini" data-campo="pmReducao.fontes.${i}.escola" title="De qual escola esta redução vale — ou «todas as escolas»">${opsEsc}</select>
        <input class="fi-txt" type="text" value="${esc(x.de)}" data-campo="pmReducao.fontes.${i}.de"
               placeholder="de onde vem (um poder, um item…)" autocomplete="off">
        <button type="button" class="fi-mini fi-mini--x" data-acao="tira-pm-red-fonte" data-i="${i}"
                title="Tirar esta redução">✕</button>
      </li>`;
    }).join('');
    return `
      <div class="fi-desl fi-pmred-fontes">
        <div class="fi-desl-topo">
          <span class="fi-desl-rot">Reduções de custo</span>
          <button type="button" class="fi-add fi-add--menor" data-acao="add-pm-red-fonte"
                  title="Um poder ou item que baixa o custo das suas magias (de uma escola, ou de todas)">＋ Acrescentar</button>
        </div>
        ${linhas ? `<ul class="fi-desl-lista">${linhas}</ul>`
          : '<p class="fi-desl-vazio">Nenhuma redução. Use para um poder ou item que baixe o custo das suas magias — de uma escola («Abjuração»), ou de «todas».</p>'}
      </div>`;
  }
  function blocoReducaoPm(f) {
    const n = ((f.pmReducao && f.pmReducao.fontes) || []).length;
    return `
      <div class="fi-pmlim fi-pmred">
        <div class="fi-pmlim-topo">
          <span class="fi-pmlim-rot">⚡ Redução de custo de PM</span>
          <span class="fi-pmlim-val">${n ? n + ' fonte' + (n > 1 ? 's' : '') : '—'}</span>
        </div>
        ${blocoReducaoPmFontes(f)}
        <p class="fi-nota">Um poder ou item que <strong>baixa o custo</strong> das suas magias. A redução tira PM da
          <strong>base + os aprimoramentos ligados</strong> e <strong>nunca zera</strong>: toda magia custa no mínimo
          <strong>1 PM</strong>. Escolha a <em>escola</em> de cada fonte (ou «todas»). Cada magia mostra o desconto já
          aplicado no 🔥 e nos ✨ Aprimoramentos. Para <em>encarecer</em> uma magia, use o campo ⚡ Custo em PM dela.</p>
        <blockquote class="fi-nota fi-nota--livro"><strong>Reduções de Custo.</strong> Reduções no custo de PM não são
          cumulativas. Uma habilidade nunca pode ter seu custo reduzido para menos de 1 PM.
          <cite>— Tormenta 20, p. 226</cite></blockquote>
      </div>`;
  }

  function blocoMagias(f) {
    const temBase = Array.isArray(window.GA_MAGIAS) && window.GA_MAGIAS.length;
    // agrupadas por círculo, como o livro lista e como se procura na mesa
    const porCirculo = {};
    f.magias.forEach((m, i) => {
      const c = m.circulo || 0;
      (porCirculo[c] || (porCirculo[c] = [])).push({ m: m, i: i });
    });
    const total = f.magias.length;
    //  O rótulo do ▸ Recolher todas fala do que o filtro deixou à vista
    const aVista = magiasVisiveis(f);
    const todasFechadas = aVista.length > 0 && aVista.every(m => estaFechada(m));

    const grupos = Object.keys(porCirculo).sort((a, b) => a - b).map(c => `
      <div class="fi-mag-grupo">
        <h3 class="fi-mag-circulo-tit">
          <span class="fi-mag-circ">${c === '0' ? '—' : c + 'º'}</span>
          ${c === '0' ? 'sem círculo' : 'círculo'}
          <em data-mag-conta-grupo>${porCirculo[c].length} magia${porCirculo[c].length > 1 ? 's' : ''}</em>
        </h3>
        <ul class="fi-mag-lista">${porCirculo[c].slice()
          .sort((x, y) => (y.m.fav ? 1 : 0) - (x.m.fav ? 1 : 0))
          .map(({ m, i }) => cartaoMagia(f, m, i)).join('')}</ul>
      </div>`).join('');

    return `
      <div class="fi-cartao fi-bloco fi-magias">
        <h2 class="fi-cartao-tit">✨ Magias
          <span class="fi-cartao-nota">${total} na ficha · a CD delas:
            <strong data-der="cdmag">${cdMagias(f)}</strong></span>
          <span class="fi-mag-botoes">
            ${total > 1 ? `<button type="button" class="fi-add fi-add--menor fi-mag-dobra" data-acao="dobra-magias"
                    title="${todasFechadas ? 'Mostrar o texto de todas as magias à vista' : 'Deixar só os nomes, para achar uma magia (ou chegar ao inventário) sem descer tanto'}"
              >${todasFechadas ? '▾ Abrir todas' : '▸ Recolher todas'}</button>` : ''}
            <button type="button" class="fi-add fi-add--menor fi-mag-add" data-acao="add-magia" ${temBase ? '' : 'disabled'}>
              ＋ Adicionar magia</button>
          </span>
        </h2>
        ${total ? blocoLimitePm(f) + blocoReducaoPm(f) + blocoArmar(f) + lugarDoAlvo(f, 'mag') : ''}
        ${total > 1 ? `
        <div class="fi-mag-filtro">
          <span class="fi-mag-filtro-lupa" aria-hidden="true">🔍</span>
          <input type="text" class="fi-mag-filtro-campo" data-filtro="magias" value="${esc(filtroMagias)}"
                 placeholder="achar uma magia: nome, escola, 3º, a sua anotação…"
                 aria-label="Procurar entre as magias desta ficha" autocomplete="off">
          <button type="button" class="fi-mag-filtro-x" data-acao="limpa-filtro-magias"
                  title="Mostrar todas de novo" aria-label="Limpar a procura" hidden>✕</button>
          <button type="button" class="fi-busca-fav${soFavMagias ? ' fi-busca-fav--on' : ''}"
                  data-acao="so-fav-magias" aria-pressed="${!!soFavMagias}"
                  title="${soFavMagias ? 'Mostrando só as ⭐ favoritas — clique para ver todas'
                    : 'Mostrar só as ⭐ favoritas (para o combate)'}">${soFavMagias ? '⭐' : '☆'} só favoritos</button>
          <span class="fi-mag-filtro-conta" data-mag-conta aria-live="polite"></span>
        </div>` : ''}
        ${grupos || '<p class="fi-mag-vazia">Nenhuma magia ainda. O <strong>＋ Adicionar magia</strong> abre a busca nas ' +
          (temBase ? window.GA_MAGIAS.length : 254) + ' magias do livro — as mesmas da aba 📚 Consultas.</p>'}
        <p class="fi-mag-vazia" data-mag-nada hidden>Nenhuma magia desta ficha com isso.
          O <strong>＋ Adicionar magia</strong> procura nas ${temBase ? window.GA_MAGIAS.length : 254} do livro.</p>
        <p class="fi-nota">Cada magia traz o <strong>texto inteiro</strong> do livro. Clique no <strong>nome</strong>
          para recolher ou abrir uma delas, e o <strong>▸ Recolher todas</strong> deixa só os nomes — para achar
          uma magia, ou chegar ao inventário, sem descer a página inteira. A <strong>🔍 barra</strong> lá em cima
          procura entre as magias desta ficha: pelo nome, pela escola, pelo círculo (<code>3º</code>) ou pela
          <em>sua anotação</em>.
          Os <strong>＋ aprimoramentos</strong> ligam e desligam: o total em PM se acerta sozinho, e fica
          guardado para a próxima vez. O <strong>🔥</strong> gasta esse total — <em>dos temporários
          primeiro</em>, como manda a p. 105.</p>
        ${caixaRica(f, BLOCOS_EMBUTIDOS[0])}
      </div>`;
  }

  // ── OS APRIMORAMENTOS, COM BOTÃO ─────────────────────────────────
  //  "em vez de o jogador ficar fazendo cálculo, apertar o botão de
  //  adicionar ou remover o Aprimorado e saber quantos PM gasta e
  //  quanto aumenta o benefício" — pedido dele em 10/09/2026.
  //
  //  A lista vem da base das Consultas (window.GA_MAGIAS), onde cada
  //  aprimoramento já é dado de verdade: `{ pm, condicao, texto,
  //  requer, itens }`. A ficha guarda só QUAIS estão ligados (`m.apr`),
  //  porque na mesa a combinação se repete toda semana.
  //
  //  Sem a base carregada (ficha exportada, site offline) o cartão
  //  simplesmente não aparece — e o 🔥 volta a ser o PM do círculo.
  function aprimoramentosDe(m) {
    const b = daBase(m.mid);
    return (b && Array.isArray(b.aprimoramentos)) ? b.aprimoramentos : [];
  }

  //  ── APRIMORAMENTOS CUMULATIVOS (Magia, p. 171) ─────────────────
  //  O livro dá o teste pronto, e ele é literal:
  //
  //   "Para aprimoramentos que aumentam um valor (o texto começa com a
  //    palavra «aumenta»), você pode gastar aquela quantidade de PM
  //    várias vezes para acumular o aumento. A magia Bola de Fogo causa
  //    6d6 pontos de dano e tem um aprimoramento que aumenta esse dano
  //    em +2d6 por +2 PM. Um arcanista de 11º nível pode gastar até 11
  //    PM ao lançar essa magia, causando 14d6 pontos de dano."
  //
  //  Então: quem começa com "aumenta" ganha ＋ e −, e o resto continua
  //  sendo liga/desliga. São 153 dos 671 aprimoramentos do livro.
  function cumulativo(a) {
    return /^\s*aumenta/i.test((a && a.texto) || '');
  }
  //  O quanto o aumento vira, vezes N. Pega o PRIMEIRO "+XdY" ou "+X"
  //  do texto — que é onde o livro põe o valor — e multiplica só ele.
  //  Sem número reconhecível ("aumenta o dano da arma em mais um
  //  passo"), devolve nada e a tela mostra só o ×N.
  function aumentoVezes(a, n) {
    const m = /\+(\d+)(d\d+)?/.exec((a && a.texto) || '');
    if (!m || n < 2) return '';
    return '+' + (parseInt(m[1], 10) * n) + (m[2] || '');
  }
  //  O teto por magia (p. 224): "o máximo de PM que você pode gastar
  //  por uso é igual ao seu nível NA CLASSE que fornece a habilidade".
  //  ── O TETO DE PM É POR MAGIA (p. 224) ───────────────────────────
  //  "o máximo de PM que você pode gastar por uso é igual ao seu nível NA
  //  CLASSE que fornece a habilidade … Para habilidades de raça, origem ou
  //  outras fontes e poderes gerais, o limite é o seu nível de personagem."
  //  (Tormenta20, p. 224; a seção de Magia manda obedecer a essa regra.)
  //  Então NÃO é um teto só: cada magia guarda de qual classe veio
  //  (`m.classe` = o chave da classe; vazio = raça/origem/poder geral) e o
  //  teto é o SEU NÍVEL NAQUELA classe — ou o nível de personagem, quando a
  //  magia não é de classe. Com UMA classe só, nível de classe = nível de
  //  personagem, e `m.classe` vazio já dá o número certo; o seletor por
  //  magia só aparece quando há duas ou mais classes (ver cartaoMagia).
  //  Pergunta dele em 11/11/2026: um druida 3/clérigo 3 tem teto 3 em cada
  //  (não 6), e Liriel arcanista 3/frade 3 tem 3 para arcana e 3 para
  //  divina. O antigo `limitePm` usava o MAIOR nível de classe — errado
  //  para multiclasse assimétrica (um arcanista 3/frade 5 dava 5 em tudo).
  function classeDaMagia(f, m) {
    const k = m && m.classe;
    return (k && f.classes.some(c => c.classe === k && D.classe(c.classe))) ? k : '';
  }
  function nivelNaClasse(f, chave) {
    const c = f.classes.find(x => x.classe === chave);
    return c ? Math.max(0, c.nivel || 0) : 0;
  }
  function limiteBaseDaMagia(f, m) {
    const k = classeDaMagia(f, m);
    return Math.max(1, k ? nivelNaClasse(f, k) : nivel(f));
  }
  //  As fontes que AUMENTAM o teto (Magia Ilimitada, item, acordo), cada
  //  uma com um escopo: «todas» (qualquer magia) ou o chave de UMA classe
  //  (só as magias daquela classe). Uma magia de raça/origem/geral (classe
  //  vazia) só recebe as de escopo «todas».
  function somaFontesLimiteMagia(f, m) {
    const k = classeDaMagia(f, m);
    return ((f.pmLimite && f.pmLimite.fontes) || []).reduce((s, x) => {
      const v = x.atrChave ? atr(f, atrDaMagia(f, m)) : x.valor;
      if (!v) return s;
      if (x.escopo === 'todas' || (k && x.escopo === k)) return s + v;
      return s;
    }, 0);
  }
  //  ── 🔑 O ATRIBUTO-CHAVE DE CADA MAGIA (28/11/2026, pedido dele) ────
  //  A ficha tem UM atributo das CDs (cdAtributo), mas há magias que o livro
  //  manda lançar com outro: a Tatuagem Mística do Qareen e a Grande Marca de
  //  Wynna dão magias "(atributo-chave Carisma)" (Heróis p. 89) — num clérigo,
  //  cuja CD é de Sabedoria. Então cada magia pode dizer o seu (`m.atr`).
  //  O atributo DA MAGIA: o escolhido nela; senão o da classe que a deu
  //  (multiclasse); senão o da ficha. É o que a Magia Ilimitada soma.
  function atrDaMagia(f, m) {
    if (m && D.ATRIBUTOS.some(a => a.chave === m.atr)) return m.atr;
    const k = classeDaMagia(f, m);
    if (k) { const a = atrChaveDaClasse(f, f.classes.find(c => c.classe === k)); if (a) return a; }
    return f.cdAtributo;
  }
  //  A CD DA MAGIA: com atributo próprio, 10 + ⌊nível÷2⌋ + ESSE atributo (+ o
  //  "Outros" da CD de magia); sem, é a CD de magias da ficha, como sempre foi.
  function cdDaMagia(f, m) {
    if (!(m && m.atr)) return cdMagias(f);
    return 10 + Math.floor(nivel(f) / 2) + atr(f, m.atr) + (f.cdMagiaOutros || 0);
  }
  function seletorAtrMagia(f, m, i) {
    const ops = D.ATRIBUTOS.map(a =>
      `<option value="${a.chave}" ${m.atr === a.chave ? 'selected' : ''}>${esc(a.nome)}</option>`).join('');
    return `
      <div class="fi-mag-atr${m.atr ? ' fi-mag-atr--proprio' : ''}">
        <label><span>🔑 Atributo-chave</span>
          <select class="fi-sel fi-sel--mini" data-campo="magias.${i}.atr"
                  title="Com qual atributo você lança ESTA magia. Mude só quando o livro mandar — ex.: Qareen, Tatuagem Mística e Grande Marca de Wynna: «atributo-chave Carisma». Muda a CD desta magia e o que a Magia Ilimitada soma no teto de PM.">
            <option value="" ${m.atr ? '' : 'selected'}>o da ficha (${esc(atrCurto(f.cdAtributo))})</option>
            ${ops}
          </select></label>
        <span class="fi-mag-atr-val">CD <strong data-der="cdmagia:${esc(m.id)}">${cdDaMagia(f, m)}</strong></span>
        <span class="fi-mag-atr-val">teto <strong data-der="tetomagia:${esc(m.id)}">${limiteDaMagia(f, m)}</strong> PM</span>
      </div>`;
  }
  //  O teto DE VERDADE desta magia. Nunca abaixo de 1 — um teto de 0
  //  esconderia o aviso até nas magias que o jogador pode mesmo lançar.
  function limiteDaMagia(f, m) {
    return Math.max(1, limiteBaseDaMagia(f, m) + somaFontesLimiteMagia(f, m));
  }
  //  ── REDUÇÃO DE CUSTO DE PM, POR ESCOLA ──────────────────────────
  //  As oito escolas do T20, com o acento exato do que as magias trazem
  //  em `escola` (conferido na base GA_MAGIAS). «todas» é a fonte que não
  //  escolhe escola — vale para qualquer magia.
  const ESCOLAS_MAGIA = ['Abjuração', 'Adivinhação', 'Convocação', 'Encantamento',
    'Evocação', 'Ilusão', 'Necromancia', 'Transmutação'];
  function escolaReducaoValida(k) {
    if (k === 'todas') return 'todas';
    return ESCOLAS_MAGIA.indexOf(String(k)) >= 0 ? String(k) : 'todas';
  }
  //  O quanto reduz o custo DESTA magia: a soma das fontes «todas» mais as
  //  da escola dela (comparando sem acento, por segurança). O piso de 1 PM
  //  é aplicado em pmDaMagia, sobre a base + os aprimoramentos.
  function reducaoDaMagia(f, m) {
    const fontes = (f && f.pmReducao && f.pmReducao.fontes) || [];
    if (!fontes.length) return 0;
    const esc = semAcento(String((m && m.escola) || ''));
    return fontes.reduce((s, x) => {
      if (!x.valor) return s;
      if (x.escola === 'todas' || semAcento(String(x.escola)) === esc) return s + x.valor;
      return s;
    }, 0);
  }
  function quantos(m, k) {
    return (m.apr || []).filter(x => x === k).length;
  }
  // ═══ O CUSTO EM PM, E QUEM O ESCREVE (29/10/2026) ════════════════
  //  O livro imprime um preço; a mesa quase sempre tem um motivo para
  //  cobrar outro. Um poder que reduz o custo da classe, um item que
  //  paga parte, uma herança de raça, um acordo do mestre. Até aqui o
  //  jogador tinha de fazer a conta de cabeça e mexer no PM na mão —
  //  e aí nada ficava registrado em lugar nenhum.
  //
  //  Agora cada magia, cada poder e cada habilidade de classe tem um
  //  campo de custo. Em branco = o do livro (que continua escrito ao
  //  lado, sempre, para a conferência não depender de memória). Com
  //  número = é esse que o 🔥 cobra, e o botão se marca para ninguém
  //  achar que o livro mudou.
  function custoEscrito(f, chave) {
    const v = f.pmCustos ? f.pmCustos[chave] : undefined;
    return (typeof v === 'number' && isFinite(v) && v >= 0) ? v : null;
  }
  //  O que o 🔥 vai cobrar, e por quê. `livro` é o preço impresso (nas
  //  magias, já com os aprimoramentos ligados — eles são do livro
  //  também, p. 171); `meu` é o que o jogador escreveu.
  function custoPm(f, chave, doLivro) {
    const meu = custoEscrito(f, chave);
    return {
      livro: doLivro, meu: meu,
      total: meu == null ? doLivro : meu,
      trocado: meu != null && meu !== doLivro,
    };
  }
  //  O selo 🔥 do cabeçalho do cartão — o que se clica sem abrir nada.
  function seloPm(f, chave, doLivro, nome, tipo) {
    const c = custoPm(f, chave, doLivro);
    if (!c.total && c.meu == null) return '';
    return `<button type="button" class="fi-pm-selo${c.trocado ? ' fi-pm-selo--meu' : ''}"
            data-acao="gastar-pm" data-pmchave="${esc(chave)}" data-pmlivro="${doLivro}"
            data-pmtipo="${esc(tipo)}" data-pmnome="${esc(nome)}" data-pmselo="${esc(chave)}"
            title="Gastar ${c.total} PM${c.trocado ? ' (o seu custo; no livro são ' + doLivro + ')' : ''} — os temporários saem primeiro"
      >🔥 ${c.total} PM</button>`;
  }
  //  A caixinha "⚡ Custo em PM" que vai no CORPO de todo cartão que
  //  custa mana. `rotLivro` é a frase do livro quando ela não é um
  //  número redondo ("2 PM", "1 PM por aliado") — o texto fica, e o
  //  número ao lado é o que o botão usa.
  //  `semBotao` é para a magia: lá o 🔥 mora no cabeçalho do cartão (é o
  //  que deixa lançar sem abrir), e ele já soma os aprimoramentos
  //  ligados. Dois botões com totais diferentes no mesmo cartão seriam
  //  uma armadilha.
  //  `rotHtml` é para o poder e a habilidade de classe, onde o preço do
  //  livro é LIDO do texto e o rótulo precisa dizer de onde saiu.
  function caixaCustoPm(f, chave, doLivro, rotLivro, nome, tipo, semBotao, rotHtml) {
    const c = custoPm(f, chave, doLivro);
    return `
      <div class="fi-pmc">
        <span class="fi-pmc-rot">⚡ Custo em PM</span>
        <span class="fi-pmc-livro">${rotHtml || (rotLivro ? esc(rotLivro) : (doLivro ? doLivro + ' PM' : '—')) +
          ' <em>no livro</em>'}</span>
        <input class="fi-num fi-num--mini fi-pmc-val${c.meu == null ? '' : ' fi-pmc-val--meu'}" type="number" min="0"
               value="${c.meu == null ? '' : c.meu}" data-pmcusto="${esc(chave)}"
               placeholder="${doLivro || '—'}" aria-label="O seu custo em PM"
               title="Quanto ISTO custa a VOCÊ — o poder, a raça, o item ou o acordo que baratearam. Em branco vale o do livro${doLivro ? ' (' + doLivro + ' PM)' : ''}. Pode ser 0: há poder que zera o preço.">
        ${semBotao ? '' : `<button type="button" class="fi-pmc-gastar${c.trocado ? ' fi-pmc-gastar--meu' : ''}"
                data-acao="gastar-pm" data-pmchave="${esc(chave)}"
                data-pmlivro="${doLivro}" data-pmtipo="${esc(tipo)}" data-pmnome="${esc(nome)}"
                ${c.total ? '' : 'disabled'}
                title="Gastar os PM agora — os temporários saem primeiro">
          🔥 Gastar <strong data-pmbtn="${esc(chave)}">${c.total}</strong> PM</button>`}
        <span class="fi-pmc-nota">${c.trocado
          ? 'o 🔥 cobra <strong>' + c.meu + '</strong>, não os ' + doLivro + ' do livro'
          : (!c.total && c.meu == null)
            ? 'escreva quanto custa a você e o 🔥 acende'
            : 'em branco = o do livro'}${semBotao
          ? ' · os aprimoramentos ligados somam por cima' : ''}</span>
      </div>`;
  }
  //  O campo mudou: o 🔥 do corpo e o selo do cabeçalho se atualizam NO
  //  LUGAR. Redesenhar a ficha inteira arrancaria o cursor de dentro do
  //  número que a pessoa está digitando.
  function pintarCustoPm(f, chave) {
    if (!secao) return;
    secao.querySelectorAll('[data-pmbtn="' + cssEsc(chave) + '"]').forEach(el => {
      const btn = el.closest('[data-pmchave]');
      const doLivro = btn ? (parseInt(btn.dataset.pmlivro, 10) || 0) : 0;
      const c = custoPm(f, chave, doLivro);
      el.textContent = c.total;
      if (btn) {
        btn.classList.toggle('fi-pmc-gastar--meu', c.trocado);
        btn.disabled = !c.total;      // 0 PM não é botão, é informação
      }
    });
    //  A frase de baixo muda junto: ela é quem explica por que o número
    //  do 🔥 não é o do livro.
    secao.querySelectorAll('[data-pmcusto="' + cssEsc(chave) + '"]').forEach(inp => {
      inp.classList.toggle('fi-pmc-val--meu', custoEscrito(f, chave) != null);
      const cx = inp.closest('.fi-pmc');
      const nota = cx && cx.querySelector('.fi-pmc-nota');
      const btn = cx && cx.querySelector('[data-pmchave]');
      if (!nota) return;
      const doLivro = btn ? (parseInt(btn.dataset.pmlivro, 10) || 0) : 0;
      const c = custoPm(f, chave, doLivro);
      nota.innerHTML = c.trocado
        ? 'o 🔥 cobra <strong>' + c.meu + '</strong>, não os ' + doLivro + ' do livro'
        : (!c.total && c.meu == null) ? 'escreva quanto custa a você e o 🔥 acende'
        : 'em branco = o do livro';
    });
    secao.querySelectorAll('[data-pmselo="' + cssEsc(chave) + '"]').forEach(el => {
      const doLivro = parseInt(el.dataset.pmlivro, 10) || 0;
      //  O selo da MAGIA mostra o total COM os aprimoramentos ligados —
      //  é esse o número que o 🔥 do cabeçalho cobra.
      const m = chave.indexOf('magia:') === 0
        ? f.magias.find(x => chavePmMagia(x) === chave) : null;
      const c = m ? pmDaMagia(f, m) : custoPm(f, chave, doLivro);
      el.innerHTML = '🔥 ' + c.total + ' PM';
      el.classList.toggle('fi-pm-selo--meu', !!c.trocado);
    });
  }

  // ── O MINI-LOG DE PM ─────────────────────────────────────────────
  //  Uma linha por gasto, escrita no único lugar por onde TODO gasto de
  //  mana passa (aplicarDano com qual = 'pm'). Não há porta de serviço:
  //  a magia, o poder, a habilidade de classe, a sustentada do aviso de
  //  turno e o gasto escrito à mão caem todos aqui.
  //  Mexer no campo de PM à mão NÃO passa por aqui, e é de propósito —
  //  é a mesma porta de escape que o caderno do XP deixa aberta.
  function anotarPm(f, quanto, de, tipo) {
    if (!Array.isArray(f.pmLog)) f.pmLog = [];
    f.pmLog.unshift({
      quando: Date.now(),
      quanto: Math.max(0, Math.round(quanto) || 0),
      de: String(de || '').trim(),
      tipo: String(tipo || 'outro'),
      restou: pmAtual(f) + (f.pm.temp || 0),
    });
    f.pmLog = f.pmLog.slice(0, PMLOG_MAX);
    sujar(f.id, 'pmLog');
  }
  const PM_ICONE = { magia: '✦', poder: '◈', habilidade: '🎓', sustentar: '✋', outro: '⚡' };
  function linhasPmLog(f) {
    return (f.pmLog || []).map((x, i) => `
      <li class="fi-pml-linha">
        <span class="fi-pml-hora">${esc(hora(x.quando))}</span>
        <span class="fi-pml-ico" aria-hidden="true">${PM_ICONE[x.tipo] || PM_ICONE.outro}</span>
        <strong class="fi-pml-quanto">−${x.quanto}</strong>
        <span class="fi-pml-de">${x.de ? esc(x.de) : '<em>sem nome</em>'}</span>
        <span class="fi-pml-restou">ficou em ${x.restou}</span>
        <button type="button" class="fi-mini" data-acao="pm-desfaz" data-i="${i}"
                title="Desfazer: devolve ${x.quanto} PM e apaga esta linha">↩</button>
      </li>`).join('');
  }
  function blocoPmLog(f) {
    const n = (f.pmLog || []).length;
    const gasto = (f.pmLog || []).reduce((s, x) => s + x.quanto, 0);
    const u = n ? f.pmLog[0] : null;
    return `
      <details class="fi-pml"${pmLogAberto ? ' open' : ''}>
        <summary data-acao="pm-log">⚡ Gastos de PM
          ${n ? `<em>último: ${u.quanto} PM em ${u.de ? esc(u.de) : 'algo sem nome'} · ${esc(hora(u.quando))}</em>`
              : '<em>nada gasto ainda nesta ficha</em>'}</summary>
        ${n ? `<ul class="fi-pml-lista">${linhasPmLog(f)}</ul>
        <p class="fi-nota">As <strong>${PMLOG_MAX}</strong> últimas habilidades que custaram mana —
          magia, poder, habilidade de classe, sustentada, ou o que você escrever no
          <strong>⚡ Gastar à mão</strong>. O ↩ devolve os PM e apaga a linha.
          Mexer no campo <strong>PM</strong> direto não passa por aqui: é a porta de escape de sempre.</p>`
          : `<p class="fi-pml-vazio">O 🔥 de uma magia, de um poder ou de uma habilidade de classe anota
             aqui sozinho. Para o resto — uma poção, um ritual, um acordo com o mestre — use o
             <strong>⚡ Gastar à mão</strong>.</p>`}
        <div class="fi-pml-mao">
          <input class="fi-num fi-num--mini" type="number" min="1" id="fiPmMao" value="1"
                 aria-label="Quantos PM" title="Quantos PM saíram">
          <input class="fi-txt" type="text" id="fiPmMaoNota" autocomplete="off"
                 aria-label="Em quê" placeholder="em quê (a poção, o ritual, o acordo…)">
          <button type="button" class="fi-add fi-add--menor" data-acao="pm-mao"
                  title="Tirar esses PM e anotar a linha">⚡ Gastar à mão</button>
          ${n ? `<button type="button" class="fi-mini fi-pml-limpar" data-acao="pm-limpa"
                  title="Esvaziar o mini-log (não devolve PM nenhum)">🗑</button>` : ''}
        </div>
        ${n ? `<p class="fi-conta">${gasto} PM nestas ${n} linha${n > 1 ? 's' : ''}.</p>` : ''}
      </details>`;
  }
  //  Redesenha SÓ o mini-log, no lugar. Um render() inteiro fecharia o
  //  <details> aberto e arrancaria o foco de quem estivesse escrevendo a
  //  nota do "⚡ Gastar à mão" — e o gasto de PM acontece no meio do
  //  combate, quando menos se quer a tela pulando.
  function pintarPmLog() {
    if (!secao) return;
    const f = fichaAberta();
    if (!f) return;
    const velho = secao.querySelector('.fi-pml');
    if (!velho) return;
    const aberto = velho.open;
    const molde = document.createElement('div');
    molde.innerHTML = blocoPmLog(f);
    const novo = molde.firstElementChild;
    if (!novo) return;
    novo.open = aberto || pmLogAberto;
    velho.replaceWith(novo);
    atualizarDerivados();
  }

  //  O custo da magia: o do livro, ou o que o JOGADADOR escreveu no lugar
  //  dele. O que ele escreve troca a BASE, e não o total — os
  //  aprimoramentos continuam somando por cima, porque eles também são
  //  do livro (p. 171) e o poder que barateia a magia não barateia o
  //  aprimoramento junto.
  //  POR CIMA de tudo vem a REDUÇÃO de custo por escola (pedido dele,
  //  11/11): ela pega a BASE + os aprimoramentos (o `bruto`) e NUNCA zera —
  //  toda magia custa no mínimo 1 PM. `total` já é o que o 🔥 cobra, o que
  //  o painel do turno gasta e o que o teto por magia confere. `bruto` e
  //  `reducaoAplicada` existem só para a conta por extenso.
  function pmDaMagia(f, m) {
    const lista = aprimoramentosDe(m);
    const extra = (m.apr || []).reduce((s, k) => s + ((lista[k] && lista[k].pm) || 0), 0);
    const livro = m.pm || 0;
    const meu = f ? custoEscrito(f, chavePmMagia(m)) : null;
    const base = meu == null ? livro : meu;
    const bruto = base + extra;
    const reducao = f ? reducaoDaMagia(f, m) : 0;
    //  O piso de 1 só morde quando há redução E havia o que gastar: uma
    //  habilidade de 0 PM continua 0 (não se inventa custo onde não há).
    const total = (reducao > 0 && bruto > 0) ? Math.max(1, bruto - reducao) : bruto;
    return {
      livro: livro, meu: meu, base: base, extra: extra,
      bruto: bruto, reducao: reducao, reducaoAplicada: bruto - total, total: total,
      trocado: meu != null && meu !== livro,
    };
  }
  function chavePmMagia(m) { return 'magia:' + m.id; }

  //  ── O CUSTO DO PODER E DA HABILIDADE DE CLASSE ─────────────────
  //  A magia tem campo de PM no livro; o poder e a habilidade de classe
  //  NÃO têm. O preço deles mora no meio da frase, e em três feitios:
  //    "(Padrão, 2 PM)"   — o cabeçalho de ação que o livro usa
  //    "Você pode gastar 2 PM para…"  — a Fúria do bárbaro
  //    "Custo: +1 PM"     — os aprimoramentos de magia
  //  Então aqui é LEITURA, não dado: o número que sai é uma SUGESTÃO, o
  //  rótulo diz de onde veio, e quem decide continua sendo o jogador —
  //  que é exatamente o que ele pediu. Sem achar nada, o campo nasce
  //  vazio e o botão só aparece depois que ele escrever.
  function pmSugerido(custoTxt, texto) {
    const t = String(texto || '');
    let m = /(\d+)\s*PM/.exec(String(custoTxt || ''));
    if (m) return { pm: parseInt(m[1], 10), de: 'do "Custo:" do livro' };
    m = /\((?:[^)]*?,\s*)?(\d+)\s*PM[^)]*\)/.exec(t);
    if (m) return { pm: parseInt(m[1], 10), de: 'lido do cabeçalho de ação' };
    m = /\b(?:gastar|pagar|custa)\s+(\d+)\s*PM/i.exec(t);
    if (m) return { pm: parseInt(m[1], 10), de: 'lido do texto' };
    return { pm: 0, de: '' };
  }
  function chavePmPoder(p) { return 'poder:' + p.id; }
  //  A caixa de custo de um poder/habilidade, já com a leitura feita.
  function custoPmDe(f, chave, custoTxt, texto, nome, tipo) {
    const s = pmSugerido(custoTxt, texto);
    const rot = s.pm ? s.pm + ' PM <em>' + esc(s.de) + '</em>' : 'o livro não diz um número';
    return { s: s, caixa: caixaCustoPm(f, chave, s.pm, null, nome, tipo, false, rot) };
  }
  //  ── ROLAR A MAGIA (dano/cura) ──────────────────────────────────
  //  Acha os dados "NdM" no texto da magia e soma os aprimoramentos
  //  LIGADOS que são cumulativos e têm DADO (+XdY) — os de área/alcance
  //  usam "+Xm", sem dado, e por isso ficam de fora. Bola de Fogo com o
  //  "+2d6" ligado 1× vira 6d6+2d6; ligado 2×, 6d6+4d6.
  //  Devolve { bases:[{expr, rotulo}], bonus:'+2d6' }.
  function bonusDadoApr(a, n) {
    const x = /\+(\d+)(d\d+)/.exec((a && a.texto) || '');   // exige o "d" (dado)
    return x ? '+' + (parseInt(x[1], 10) * (n || 1)) + x[2] : '';
  }
  //  Os tipos de dano do T20, para nomear cada 🎲 quando uma magia tem
  //  VÁRIOS (Momento de Tormenta tem quatro: ácido, veneno, eletricidade,
  //  psíquico). Comparo sem acento, e paro no primeiro que aparece na
  //  janela depois do dado — o texto põe o tipo logo em seguida.
  const TIPOS_DANO = ['eletricidade', 'ácido', 'fogo', 'frio', 'veneno',
    'psíquico', 'mental', 'luz', 'trevas', 'sombra', 'essência', 'profano',
    'sagrado', 'radiante', 'impacto', 'corte', 'perfuração', 'sônico'];
  function tipoDeDano(janela) {
    const d = semAcento(janela);
    for (let i = 0; i < TIPOS_DANO.length; i++) {
      if (d.indexOf(semAcento(TIPOS_DANO[i])) >= 0) return TIPOS_DANO[i];
    }
    return '';
  }
  function dadosDaMagia(m) {
    const b = daBase(m.mid);
    const desc = b ? (b.descricao || []).join(' ') : (m.resumo || '');
    const bases = [];
    const vistosDado = {};
    const re = /(\d+d\d+)/g;
    let mm;
    while ((mm = re.exec(desc))) {
      const expr = mm[1];
      const depois = desc.slice(mm.index + expr.length, mm.index + expr.length + 60);
      const antes = desc.slice(Math.max(0, mm.index - 30), mm.index);
      //  FORA da rolagem de dano: perda/gasto de PM ("perde 1d4 PM" — o 5º
      //  botão falso de Momento de Tormenta) e duração ("dura 1d4 rodadas").
      if (/^\s*PM\b/i.test(depois)) continue;
      if (/^\s*(rodada|turno|dia|hora|minuto|cena|semana|m[êe]s|round)/i.test(depois)) continue;
      //  Só dados de DANO/CURA/PV viram 🎲 — pula "6d4 dados de auxílio",
      //  "role 1d6 em segredo" e afins.
      const ehCura = /\bcura|recupera|restaura/i.test(antes);
      const ehDano = /dano|sofre|caus|perde|reduz/i.test(antes)
        || /pontos de dano|de dano|pontos de vida|\bPV\b/i.test(depois);
      if (!ehCura && !ehDano) continue;
      let rot;
      if (ehCura) rot = 'cura';
      else if (/pontos de vida tempor/i.test(depois)) rot = 'PV temporários';
      else rot = tipoDeDano(depois) || 'dano';   // "ácido", "veneno"… ou só "dano"
      //  Não repete a mesma linha (mesmo dado + mesmo rótulo).
      const chave = expr + '|' + rot;
      if (vistosDado[chave]) continue;
      vistosDado[chave] = 1;
      bases.push({ expr: expr, rotulo: rot });
    }
    const lista = aprimoramentosDe(m);
    const vistos = {};
    let bonus = '';
    (m.apr || []).forEach(k => {
      if (vistos[k]) return;
      vistos[k] = 1;
      const a = lista[k];
      if (a && cumulativo(a)) bonus += bonusDadoApr(a, quantos(m, k));
    });
    return { bases: bases, bonus: bonus };
  }
  //  ── 🎯 MIRAR A ÁREA NO OWLBEAR (02/12/2026, pedido dele) ──────────
  //  A magia de ÁREA ("esfera com 6m de raio", "cone de 9m", "cubo de 6m")
  //  ganha um 🎯 no cartão — só nas mesas que jogam no Owlbear (a classe
  //  `ga-com-owlbear`, que js/rolagens.js põe quando o mestre liga a ponte).
  //  O clique manda pelo log da mesa o texto do livro (área, alcance,
  //  resistência), o dano já com os aprimoramentos ligados e a CD desta ficha;
  //  a aba 🦉 do mestre leva ao Owlbear, e lá a mira começa sozinha no token
  //  ligado a esta ficha. Quem lê o texto é a extensão (owlbear/logica.js,
  //  com testes); aqui só se olha se a área é desenhável. O PM continua no 🔥.
  //  O que o Owlbear desenha (a mesma regra de L.lerAreaTexto, conferida magia
  //  por magia no teste): forma com número, sem km. Os 9 cubos do Controlar
  //  Terra e as linhas da Katana Celestial entraram em 03/12/2026.
  function areaDesenhavelOw(txt) {
    const a = String(txt || '');
    if (!a || /\d\s*km\b/i.test(a)) return false;
    return /\b(esfera|nuvem|cilindro|raio|cone|linhas?|quadrado|cubos?|domo|aura)\b/i.test(a) && /\d/.test(a);
  }
  //  🦉 A ÁREA QUE O LIVRO NÃO PÔS NO CAMPO "ÁREA" (03/12/2026, "você colocou
  //  todas as magias?"): no "Alvo ou Área" (Área Escorregadia, Dissipar Magia,
  //  Desfazer Engenhoca, Runa de Proteção), no "Efeito" (Névoa, Refúgio, Criar
  //  Ilusão, os dois Enxames) e só no texto — estas cinco, com a medida da frase
  //  do livro. `sem`: os aprimoramentos que tiram a área (a magia vai nos olhos
  //  de 1 criatura, os globos da Luz). De fora: as muralhas e a Barragem
  //  Elemental (4 explosões), que não são uma área só.
  const AREA_NO_TEXTO = {
    escuridao: { a: 'esfera com 6m de raio', sem: [2] },              // "O alvo emana sombras em uma área com 6m de raio"
    luz: { a: 'esfera com 6m de raio', sem: [3, 4, 6] },              // "O alvo emite luz (…) em uma área com 6m de raio"
    'campo-antimagia': { a: 'esfera com 3m de raio centrada em você' },            // "uma barreira invisível com 3m de raio que o acompanha"
    'globo-de-invulnerabilidade': { a: 'esfera com 3m de raio centrada em você' }, // "uma esfera mágica brilhante com 3m de raio"
    'perturbacao-sombria': { a: 'esfera com 6m de raio centrada em você' },        // "emana uma aura de sombras com 6m de raio"
  };
  function areaDoLivroOw(b) {
    if (!b) return { a: '', sem: [] };
    if (areaDesenhavelOw(b.area)) return { a: String(b.area), sem: [] };
    //  "Alvo ou Área": a parte que é área ("quadrado de 3m ou 1 objeto")
    if (b.alvo && (/área/i.test(b.alvoRotulo || '') || /^\s*uma área\b/i.test(b.alvo))) {
      const p = String(b.alvo).split(/\s+ou\s+/).find(areaDesenhavelOw);
      if (p) return { a: p.replace(/^\s*uma\s+/i, '').trim(), sem: [] };
    }
    //  "Efeito": "nuvem com 6m de raio…", "1 enxame Médio (quadrado de 1,5m)",
    //  "ilusão que se estende a até 4 cubos de 1,5m"
    if (areaDesenhavelOw(b.efeito)) {
      const e = String(b.efeito), x = /\(([^)]*\d[^)]*)\)/.exec(e) || /(\d+\s+cubos?\b.*)$/i.exec(e);
      return { a: (x && areaDesenhavelOw(x[1]) ? x[1] : e).trim(), sem: [] };
    }
    const t = AREA_NO_TEXTO[b.id];
    return t ? { a: t.a, sem: t.sem || [] } : { a: String(b.area || ''), sem: [] };
  }
  //  A área, o alcance, a duração e a resistência com os aprimoramentos
  //  LIGADOS que mexem neles (03/12/2026), conferido com as 254 magias:
  //   · "muda a área para…", "muda o alvo para área (de|:|() …)", "muda o
  //     efeito para esfera…" — a área nova (o último ligado manda);
  //   · "muda a área para alvo…" e "muda … o alvo para você" — deixa de ser
  //     área: some o 🎯 (Relâmpago, Controlar Terra fundido à pedra);
  //   · "muda o alcance / a duração / a resistência para…";
  //   · "aumenta o raio (da área) em +Xm", "aumenta a área em +Xm de raio" e
  //     "aumenta o número de cubos … em +N" — cada um quantas vezes ligado.
  function owDaMagia(m, b) {
    const base = areaDoLivroOw(b);
    const o = { a: base.a, al: String(m.alcance || (b && b.alcance) || ''), du: String(m.duracao || (b && b.duracao) || ''),
      r: String(m.resistencia || (b && b.resistencia) || '') };
    //  o bloco que juntou a resistência na duração ("sustentada. Resistência: Fortitude…")
    const dr = /^(.*?)\.\s*Resistência:\s*(.+)$/i.exec(o.du);
    if (dr) { o.du = dr[1].trim(); if (!o.r) o.r = dr[2].trim(); }
    if (/centrad[ao] em você/i.test(o.a)) o.al = 'pessoal';
    const num = v => parseFloat(String(v).replace(',', '.')) || 0, fmt = v => String(Math.round(v * 10) / 10).replace('.', ',');
    const lista = aprimoramentosDe(m);
    let alvoTxt = String(m.alvo || (b && b.alvo) || ''), alvosMais = 0;
    for (const k of [...new Set(m.apr || [])].sort((x, y) => x - y)) {
      const t = String((lista[k] && lista[k].texto) || ''), n = quantos(m, k);
      let x = /\bmuda\b[^.]*?\ba área para (?:uma? )?([^.;]+?)(?:\s+e\s+(?:(?:a|o)\s+(?:duração|resistência|alcance|alvo|execução)|adiciona)\b|[.;]|$)/i.exec(t), nova = null;
      if (x) nova = x[1].trim();
      else if ((x = /\bmuda\b[^.]*?\bo alvo para área(?:\s+de|:|\s*\()\s*([^.;)]+?)(?:\)|\s+e\s+(?:(?:a|o)\s+(?:duração|resistência|alcance|alvo|execução)|adiciona)\b|[.;,]|$)/i.exec(t))) nova = x[1].trim();
      else if ((x = /\bmuda\b[^.]*?\bo efeito para (?:uma? )?([^.;]+?)(?:\s+e\s+(?:a|o)\s+|[.;]|$)/i.exec(t)) && areaDesenhavelOw(x[1])) nova = x[1].trim();
      else if (/\bmuda\b[^.]*?\bo alvo para [“"]?você[”"]?(?:[\s,.;]|$)/i.test(t)) nova = '';
      else if (base.sem.indexOf(k) >= 0) nova = '';
      if (nova != null) o.a = nova;
      if (/centrad[ao] em você/i.test(o.a)) o.al = 'pessoal';
      if ((x = /\bmuda o alcance para ([^.,;]+?)(?:,|\s+e\s+|[.;]|$)/i.exec(t))) o.al = x[1].trim();
      if ((x = /\bmuda\b[^.]*?\ba duração para ([^.;,]+?)(?:\s+e\s+(?:a\s|o\s|adiciona\b|resistência\b)|[.;,]|$)/i.exec(t))) o.du = x[1].trim();
      if ((x = /\bmuda\b[^.]*?\ba resistência para ([^.;,]+?)(?:\s+e\s+(?:a|o)\s+|[.;,]|$)/i.exec(t))) o.r = /^nenhum/i.test(x[1]) ? '' : x[1].trim();
      //  "aumenta a área (da escuridão / iluminada) em +Xm de raio", "aumenta o raio (da área) em +Xm"
      if ((x = /\baumenta (?:a área(?: [^.+]*?)? em \+?(\d+(?:,\d+)?)\s*m de raio|o raio(?: da área)? em \+?(\d+(?:,\d+)?)\s*m)/i.exec(t))) {
        const mais = num(x[1] || x[2]) * n;
        o.a = o.a.replace(/(\d+(?:,\d+)?)(\s*m de raio)/i, (s, v, r) => fmt(num(v) + mais) + r)
          .replace(/(raio de )(\d+(?:,\d+)?)(\s*m)/i, (s, p, v, r) => p + fmt(num(v) + mais) + r);
      }
      //  os cubos a mais: Controlar Terra ("o número de cubos… em +2") e Criar Ilusão ("o efeito da ilusão em +1 cubo")
      const cubos = /\baumenta (?:o número de cubos|o efeito da ilusão)[^+]*\+\s*(\d+)/i.exec(t);
      if (cubos) o.a = o.a.replace(/^(\s*)(\d+)(\s+cubos)/i, (s, e, v, r) => e + (Number(v) + Number(cubos[1]) * n) + r);
      //  🎯 os alvos (04/12/2026): "muda o alvo para até 5 criaturas", "aumenta o número de alvos em +1"
      if ((x = /\bmuda\b[^.]*?\bo alvo para ([^.;,]+?)(?:\s+e\s+(?:a|o)\s+|[.;,]|$)/i.exec(t)) && !/^(?:área|você)\b/i.test(x[1])) alvoTxt = x[1].trim();
      if ((x = /\baumenta o número de alvos em \+?(\d+)/i.exec(t))) alvosMais += Number(x[1]) * n;
    }
    //  🎯 A MAGIA DE ALVO NO MAPA (04/12/2026, pedido dele): sem área, mas com
    //  alvos e alcance (toque, curto…), vira uma peça de 1,5m por alvo, posta
    //  dentro do alcance em cima de quem é tocado — "1 ser" = 1 peça; o
    //  aprimoramento que dá mais alvos dá mais peças. Quem lança fica de fora.
    //  (revisão 04/12) só alcance que o mapa desenha: "ilimitado" (Sonho, Vidência) fica de fora
    if (!areaDesenhavelOw(o.a) && /^\s*(?:toque|curto|m[eé]dio|longo)\b/i.test(o.al)) {
      const q = /^\s*(?:at[eé]\s+)?(\d+|uma?)\s+(?:criaturas?|seres?|alvos?|objetos?|pessoas?|aliados?|inimigos?|humanoides?|animais|animal|mortos-vivos?|espíritos?|construtos?)\b/i.exec(alvoTxt);
      const qt = q ? (/^\d/.test(q[1]) ? Number(q[1]) : 1) + alvosMais : 0;
      if (qt >= 1 && qt <= 60) { o.a = qt === 1 ? '1 cubo de 1,5m' : qt + ' cubos de 1,5m'; o.alvos = qt; }
    }
    return o;
  }
  function areaDaMagiaOw(m) {
    const b = daBase(m.mid);
    return b && areaDesenhavelOw(owDaMagia(m, b).a) ? b : null;
  }
  //  A área que o Owlbear recebe da magia — o 🎯 do cartão e a lista da vez
  //  do painel do jogador (03/12/2026): forma, alcance, dano/cura, CD, duração e
  //  o CUSTO em PM, tudo com os aprimoramentos LIGADOS na ficha.
  function pedidoAreaDaMagia(f, m) {
    const b = areaDaMagiaOw(m);
    if (!b) return null;
    const p0 = pmDaMagia(f, m), ow0 = owDaMagia(m, b), dd = dadosDaMagia(m);
    //  🪄 o poder armado amplia esta magia (se servir) e soma o PM dele
    const amp = ampliarOw(f, ow0), ow = amp || ow0;
    const p = amp ? Object.assign({}, p0, { total: p0.total + f.armado.pm, amp: f.armado.nome }) : p0;
    const dano = dd.bases.find(x => x.rotulo !== 'cura' && x.rotulo !== 'PV temporários');
    const cura = dd.bases.find(x => x.rotulo === 'cura');
    const resist = ow.r;
    const area = {
      n: m.nome, q: quem(f), a: ow.a, al: ow.al, r: resist,
      d: dano ? dano.expr + dd.bonus : '', ti: dano && dano.rotulo !== 'dano' ? dano.rotulo : '',
      cu: !dano && cura ? cura.expr + dd.bonus : '',
      cd: /fortitude|reflexos|vontade/i.test(resist) ? cdDaMagia(f, m) : 0,
      du: ow.du, pm: p.total,
    };
    return { area: area, p: p, ow: ow };
  }
  // ── ✨ OS PODERES COM ÁREA NO OWLBEAR (04/12/2026, pedido dele) ────
  //  Sacrários do Frade (regra comum do Deuses: padrão + 3 PM, esfera de 3m
  //  de raio em alcance curto, a cena; Ampliar Sacrário = 6m e médio), o
  //  Rugido Imponente da Herança do Leão, as auras, os sopros: o texto do
  //  livro diz a forma, o custo, o dano e o teste; a CD é a das habilidades.
  //  Herança de raça (vários poderes num texto só): um parágrafo, um poder.
  const ALC_POD = { curto: 9, 'médio': 30, medio: 30, longo: 90 };
  function areaDoTextoDePoder(nome, corpo) {
    const s = String(corpo || ''), num = v => String(v).replace(',', '.');
    let a = '', al = '', x;
    if ((x = /\bcone de (\d+(?:,\d+)?)\s*m\b/i.exec(s))) a = 'cone de ' + num(x[1]) + 'm';
    else if ((x = /\blinha de (\d+(?:,\d+)?)\s*m\b/i.exec(s))) a = 'linha de ' + num(x[1]) + 'm';
    else if ((x = /\b(?:esfera|explos[aã]o|nuvem|aura)\b[^.;]{0,25}?(\d+(?:,\d+)?)\s*m(?:\s+de\s+raio)?\b/i.exec(s))) {
      a = 'esfera com ' + num(x[1]) + 'm de raio';
      if (/\baura\b/i.test(x[0]) || !/\bem alcance\b/i.test(s)) { a += ' centrada em você'; al = 'pessoal'; }
    }
    else if ((x = /\b(?:cubo|quadrado)\b[^.;]{0,15}?(\d+(?:,\d+)?)\s*m\s+de\s+lado\b/i.exec(s))) a = 'quadrado de ' + num(x[1]) + 'm de lado';
    else if ((x = /\b(?:todas? as criaturas|todos os (?:inimigos|seres|aliados)|seus aliados|inimigos|aliados)\b[^.;]{0,40}?\bem alcance (curto|m[eé]dio)\b/i.exec(s))) {
      a = 'esfera com ' + ALC_POD[x[1].toLowerCase()] + 'm de raio centrada em você'; al = 'pessoal';
    }
    if (!a) return null;
    if (!al) { const y = /\bem alcance (curto|m[eé]dio|longo)\b/i.exec(s); al = /^(cone|linha)/.test(a) ? 'pessoal' : y ? y[1].toLowerCase().replace('medio', 'médio') : ''; }
    const o = { n: String(nome).slice(0, 60), a: a, al: al };
    const dn = /(\d+d\d+(?:\s*[+−-]\s*\d+)?)\s+pontos de dano(?: de ([a-zà-ú]+))?/i.exec(s);
    if (dn) { o.d = dn[1].replace(/\s+/g, '').replace('−', '-'); if (dn[2]) o.ti = dn[2].toLowerCase(); }
    const rs = /\((Ref(?:lexos)?|Fort(?:itude)?|Von(?:tade)?)\.?\s*(?:CD\s*(\d+))?([^)]*)\)/i.exec(s);
    if (rs) {
      const t = /^ref/i.test(rs[1]) ? 'Reflexos' : /^fort/i.test(rs[1]) ? 'Fortitude' : 'Vontade';
      o.r = (t + ' ' + rs[3].replace(/^[\s,;]+/, '')).trim().slice(0, 60);
      if (rs[2]) o.cd = Number(rs[2]);
    }
    const pm = /\bgast(?:ar|a)\b[^.]{0,60}?\b(\d+)\s*PM\b/i.exec(s);
    if (pm) o.pm = Number(pm[1]);
    if (/\bsustentad/i.test(s)) o.du = 'sustentada';
    else if (/at[eé] o fim da cena/i.test(s)) o.du = 'cena';
    else { const r = /\bpor (\d+) rodadas?\b/i.exec(s); if (r) o.du = r[1] + (r[1] === '1' ? ' rodada' : ' rodadas'); }
    return o;
  }
  function areasDosPoderes(f) {
    const out = [], ampliar = (f.poderes || []).some(p => /^Ampliar Sacr[aá]rio$/i.test(p.nome));
    //  as habilidades FIXAS de classe também (Aura Sagrada, Dádiva da Fé…)
    const MAPA = window.GA_HABILIDADES_CLASSE || {};
    (f.classes || []).forEach(c => ((c && MAPA[c.classe]) || []).forEach(h => {
      if (h.nivel > (c.nivel || 0)) return;
      const o = areaDoTextoDePoder(h.nome, h.texto);
      if (o) out.push({ k: 'fx' + c.classe + h.nivel, o: o });
    }));
    (f.poderes || []).forEach(p => {
      //  o que só MUDA outra área (Ampliar Sacrário, Aura Poderosa) não vira botão
      if (/^Ampliar |^Aura Poderosa$/i.test(p.nome)) return;
      const b = daBasePoder(p.pid);
      const paras = p.grupo === 'raca-hab' ? ((p.texto && p.texto.length) ? p.texto : ((b && b.texto) || [])) : ((b && b.texto) || p.texto || []);
      if (/^Sacr[aá]rio d/i.test(p.nome)) {
        //  a regra comum dos sacrários; o texto do poder só muda a duração
        const t = paras.join(' ');
        out.push({ k: p.id, o: { n: p.nome.slice(0, 60), a: 'esfera com ' + (ampliar ? 6 : 3) + 'm de raio', al: ampliar ? 'médio' : 'curto',
          pm: 3, du: /sustentad/i.test(t) ? 'sustentada' : 'cena' } });
        return;
      }
      if (p.grupo === 'raca-hab' && paras.length > 1) {
        paras.forEach((t, j) => { const m = /^([^.]{2,40})\.\s+(.*)$/.exec(String(t)); const o = m && areaDoTextoDePoder(m[1], m[2]); if (o) out.push({ k: p.id + '-' + j, o: o }); });
        return;
      }
      const o = areaDoTextoDePoder(p.nome, paras.join(' '));
      if (o) out.push({ k: p.id, o: o });
    });
    return out.map(x => {
      const o = Object.assign({ q: quem(f) }, x.o);
      //  'Reflexos CD Sab reduz à metade': a CD do poder = 10 + ⌊nível ÷ 2⌋ + o atributo dito
      const ca = o.r && /\bCD (For|Des|Con|Int|Sab|Car)\b/i.exec(o.r);
      if (ca) { o.cd = 10 + Math.floor(nivel(f) / 2) + atr(f, ca[1].toLowerCase()); o.r = o.r.replace(/\s*CD (?:For|Des|Con|Int|Sab|Car)\b[^,]*?(?= reduz| evita| anula|,|$)/i, '').trim(); }
      if (o.r && !o.cd && /fortitude|reflexos|vontade/i.test(o.r)) o.cd = cdHabilidades(f);
      return { i: ('p' + x.k).slice(0, 40), area: o };
    });
  }
  // ── 🪄 ARMAR A PRÓXIMA MAGIA (04/12/2026, proposta aprovada por ele) ──
  //  O poder que AMPLIA uma magia (Magia Ampliada: alcance um passo acima OU
  //  a área dobrada; os de "+1 PM: alcance um passo") fica ARMADO: nada é
  //  gasto. A próxima magia que ele servir sai ampliada — no 🎯, na lista do
  //  Owlbear e no 🔥 — e o PM dele sai junto; o ✕ desarma sem gastar. Magia
  //  em que ele não serve (sem alcance que suba, sem área) sai normal e ele
  //  continua armado.
  const PASSO_ALC = { toque: 'curto', curto: 'médio', 'médio': 'longo', medio: 'longo' };
  function modificadoresDaFicha(f) {
    const out = [];
    (f.poderes || []).forEach(p => {
      const b = daBasePoder(p.pid);
      const t = ((b && b.texto) || p.texto || []).join(' ');
      if (!/\bmagia/i.test(t)) return;
      const modos = [];
      if (/\balcance\b[^.]{0,30}\bem um passo\b/i.test(t)) modos.push('alcance');
      if (/\bdobra(?:r)? a área\b/i.test(t)) modos.push('area');
      if (!modos.length) return;
      const pm = /(\d+)\s*PM/i.exec(String((b && b.custo) || '') + ' ' + t);
      out.push({ nome: p.nome, modos: modos, pm: pm ? Number(pm[1]) : 0 });
    });
    return out;
  }
  //  o que o armado faz NESTA magia: null = não serve (ela sai normal)
  function ampliarOw(f, ow) {
    const a = f && f.armado;
    if (!a || !ow) return null;
    if (a.modo === 'alcance') {
      const k = String(ow.al || '').trim().toLowerCase(), novo = PASSO_ALC[k];
      return novo ? Object.assign({}, ow, { al: novo }) : null;
    }
    if (!areaDesenhavelOw(ow.a) || ow.alvos) return null;
    let feito = false;
    const a2 = String(ow.a).replace(/(\d+(?:,\d+)?)(\s*m\b)/i, (s, v, r) => { feito = true; return String(Math.round(parseFloat(v.replace(',', '.')) * 20) / 10).replace('.', ',') + r; });
    return feito ? Object.assign({}, ow, { a: a2 }) : null;
  }
  //  o selo no cartão: esta magia sai ampliada pelo armado (ou ele não serve aqui)
  function seloArmado(f, m) {
    if (!f.armado) return '';
    const b = daBase(m.mid), amp = b ? ampliarOw(f, owDaMagia(m, b)) : null;
    return amp ? `<span class="fi-mag-tag fi-mag-tag--amp" title="Sai ampliada por ${esc(f.armado.nome)}${f.armado.pm ? ' (+' + f.armado.pm + ' PM)' : ''}">🪄 ${f.armado.modo === 'area' ? 'área ' + esc(amp.a) : 'alcance ' + esc(amp.al)}</span>`
      : `<span class="fi-mag-tag" title="${esc(f.armado.nome)} não serve nesta magia: ela sai normal e ele continua armado">🪄 não serve</span>`;
  }
  function blocoArmar(f) {
    const mods = modificadoresDaFicha(f);
    if (!mods.length && !f.armado) return '';
    const txtModo = m => (m === 'area' ? 'dobrar a área' : 'alcance um passo acima');
    if (f.armado) {
      return `<div class="fi-armado"><strong>🪄 Armado para a próxima magia:</strong> ${esc(f.armado.nome)} — ${txtModo(f.armado.modo)}${f.armado.pm ? ' · +' + f.armado.pm + ' PM quando a magia sair' : ''}
        <button type="button" class="fi-mini" data-acao="desarmar" title="Desarmar: nada é gasto">✕ desarmar</button></div>`;
    }
    return `<div class="fi-armado fi-armado--livre"><span>🪄 Armar para a próxima magia:</span> ${mods.map(x => x.modos.map(mo =>
      `<button type="button" class="fi-mini" data-acao="armar" data-n="${esc(x.nome)}" data-modo="${mo}" data-pm="${x.pm}"
        title="Nada é gasto agora: a próxima magia em que servir sai ampliada (${txtModo(mo)})${x.pm ? ' e os +' + x.pm + ' PM saem com ela' : ''}">${esc(x.nome)}: ${txtModo(mo)}${x.pm ? ' (+' + x.pm + ' PM)' : ''}</button>`).join(' ')).join(' ')}</div>`;
  }
  function mirarNoOwlbear(f, m) {
    const R = window.GA_Rolagens, slot = 'magia:' + m.id;
    const avisa = (txt, ruim) => {
      resultados[slot] = ruim ? { erro: txt, curto: '🎯 ' + m.nome } : { total: '🎯', detalhe: esc(txt), curto: m.nome };
      pintarResultado(slot);
    };
    const x = pedidoAreaDaMagia(f, m);
    if (!x) return;
    if (!R || !R.publicar) return avisa('as rolagens da mesa não carregaram', true);
    //  🔥 (03/12/2026, pedido dele) o 🎯 só MIRA: o PM sai quando a área CAI no
    //  mapa (o fundo do mestre pede o gasto e ele chega por aplicarDeFora) —
    //  Esc no Owlbear desiste sem custar nada, e mirar serve para "só ver".
    //  Sem PM bastante, nada sai.
    const area = x.area, p = x.p, ow = x.ow, resist = ow.r, tem = pmAtual(f) + (f.pm.temp || 0);
    if (p.total > tem) return avisa('faltam PM: ' + m.nome + ' custa ' + p.total + ' e você tem ' + tem + ' — nada foi mandado (para só ver o tamanho, use o 🔍 da lista no Owlbear)', true);
    const partes = [ow.a, area.al ? 'alcance ' + area.al : '', area.d ? '💥 ' + area.d + (area.ti ? ' de ' + area.ti : '') : '',
      area.cu ? '✚ ' + area.cu : '', area.cd ? resist + ' (CD ' + area.cd + ')' : '', p.total ? '🔥 ' + p.total + ' PM' : ''].filter(Boolean);
    const entrada = { criatura: '🎯 ' + quem(f) + ' · ' + m.nome, pericia: 'mirar a área no Owlbear', formula: esc(partes.join(' · ')),
      tipo: 'chat', fichaId: f.id, area: area };
    const r = R.publicar(entrada);
    if (r === 'escondida') return avisa('🙈 as suas rolagens estão escondidas, e o pedido ficou só aqui: desligue o 🙈 (ou use a lista da vez no Owlbear)', true);
    if (r !== 'ok') return avisa('entre na mesa (podendo escrever) para mandar ao Owlbear', true);
    const sust = /^\s*sustentad/i.test(ow.du), teto = limiteDaMagia(f, m);
    avisa('foi para o Owlbear: a mira começa lá, no seu token — aponte e clique'
      + (p.total ? ' · 🔥 os ' + p.total + ' PM saem quando a área cair (Esc lá desiste sem gastar)' : '')
      + (sust ? ' · ✋ a sustentada entra nas condições quando a área cair' : '')
      + (p.total > teto ? ' · ⚠ passa do seu limite de ' + teto + ' PM por magia' : ''));
  }
  //  ✋ (03/12/2026) A MAGIA SUSTENTADA lançada pelo 🎯: a linha ✋ nasce sozinha
  //  (o painel do turno pergunta Manter −1 PM / Largar) e guarda o pedido da
  //  área (`ow`). Largar, o ✕ da linha ou o fim da cena tiram a área do mapa.
  function sustentarNoMapa(f, m, rq) {
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(rq || ''))) return false;
    const antes = window.GA_HistoricoJogo?.foto(f, ['condicoesLivres']);
    const ja = f.condicoesLivres.find(c => c.tipo === 'sustentada' && String(c.texto || '').trim() === m.nome);
    if (ja && ja.ow && ja.ow !== rq) largarNoMapa(f, [ja]);   // relançou: a área velha sai
    if (ja) { ja.ow = rq; ja.magia = true; }
    else f.condicoesLivres.push({ id: novoId(), tipo: 'sustentada', texto: m.nome, magia: true, porTurno: '', porTurnoTipo: 'dano', turnos: 0, ow: rq });
    registrarHistoricoFicha(f, 'Sustentando ' + m.nome, antes);
    sujar(f.id, 'condicoesLivres'); salvar();
    return true;
  }
  //  a linha "largou" no log da mesa: o Owlbear tira a área daquele pedido
  function largarNoMapa(f, linhas) {
    const R = window.GA_Rolagens;
    if (!R || !R.publicar) return;
    for (const c of linhas || []) {
      if (!c || c.tipo !== 'sustentada' || !c.ow) continue;
      const nome = String(c.texto || 'a magia').slice(0, 40);
      R.publicar({ criatura: '✋ ' + quem(f), pericia: 'largou a magia ' + nome, formula: esc(nome), tipo: 'chat', fichaId: f.id, fimArea: c.ow });
    }
  }
  //  O seletor "de qual classe veio esta magia" — só aparece quando a
  //  ficha tem duas ou mais classes (com uma só não há o que escolher: o
  //  teto já é o nível dela). «raça/origem/poder geral» cai no nível de
  //  personagem. O teto resultante fica escrito ao lado, para a escolha
  //  ter consequência visível na hora.
  function seletorClasseMagia(f, m, i) {
    const classes = f.classes.filter(c => D.classe(c.classe));
    if (classes.length < 2) return '';
    const ops = classes.map(c =>
      `<option value="${esc(c.classe)}" ${m.classe === c.classe ? 'selected' : ''}>${esc(D.classe(c.classe).nome)} (nível ${Math.max(0, c.nivel || 0)})</option>`).join('');
    return `
      <label class="fi-mag-classe">
        <span>Classe da magia</span>
        <select class="fi-sel fi-sel--mini" data-campo="magias.${i}.classe"
                title="De qual classe veio esta magia — o teto de PM por uso é o seu nível NESSA classe (p. 224). «raça/origem/poder geral» usa o seu nível de personagem.">
          ${ops}
          <option value="" ${classeDaMagia(f, m) ? '' : 'selected'}>raça/origem/poder geral</option>
        </select>
        <em class="fi-mag-classe-teto">teto ${limiteDaMagia(f, m)} PM</em>
      </label>`;
  }
  function blocoAprimoramentos(f, m, i) {
    const lista = aprimoramentosDe(m);
    if (!lista.length) return '';
    const p = pmDaMagia(f, m);
    const limite = limiteDaMagia(f, m);
    const linhas = lista.map((a, k) => {
      const n = quantos(m, k);
      const on = n > 0;
      const cum = cumulativo(a);
      const rotPm = a.pm > 0 ? '+' + a.pm + ' PM' : 'sem PM';
      const controles = cum
        ? `${on ? `<button type="button" class="fi-apr-btn fi-apr-btn--menos" data-acao="apr-menos" data-i="${i}" data-k="${k}"
                  title="Uma vez a menos (−${a.pm} PM)">−</button>
             <span class="fi-apr-vezes">×${n}</span>` : ''}
           <button type="button" class="fi-apr-btn" data-acao="apr" data-i="${i}" data-k="${k}"
                  title="Mais uma vez (+${a.pm} PM) — o livro deixa acumular, p. 171">
             <span class="fi-apr-sinal" aria-hidden="true">＋</span>
             <span class="fi-apr-pm">${rotPm}</span></button>`
        : `<button type="button" class="fi-apr-btn" data-acao="apr" data-i="${i}" data-k="${k}"
                  aria-pressed="${on}" title="${on ? 'Tirar este aprimoramento' : 'Somar este aprimoramento'}">
             <span class="fi-apr-sinal" aria-hidden="true">${on ? '−' : '＋'}</span>
             <span class="fi-apr-pm">${rotPm}</span></button>`;
      const soma = cum && n > 1 ? aumentoVezes(a, n) : '';
      return `
        <li class="fi-apr${on ? ' fi-apr--on' : ''}${cum ? ' fi-apr--cum' : ''}">
          <span class="fi-apr-ctrl">${controles}</span>
          <span class="fi-apr-txt">
            ${a.condicao ? `<span class="fi-apr-marca">${esc(a.condicao)}</span>` : ''}
            ${a.requer ? `<span class="fi-apr-marca fi-apr-marca--req" title="Este aprimoramento só pode ser usado por quem lança magias de ${a.requer}º círculo">requer ${a.requer}º círculo</span>` : ''}
            ${esc(a.texto)}
            ${soma ? `<strong class="fi-apr-soma">→ ${esc(soma)} ao todo, por ${a.pm * n} PM</strong>` : ''}
            ${on && Array.isArray(a.itens) && a.itens.length
              ? '<span class="fi-apr-itens">' + a.itens.map(t => '<em>' + esc(t) + '</em>').join('') + '</span>'
              : ''}
          </span>
        </li>`;
    }).join('');
    return `
      <div class="fi-apr-caixa">
        <div class="fi-apr-cab">
          <span class="fi-apr-tit">✨ Aprimoramentos</span>
          <span class="fi-apr-conta" data-der="apr:${i}">${contaApr(p, limite)}</span>
          ${p.extra ? `<button type="button" class="fi-mini" data-acao="apr-limpa" data-i="${i}"
                  title="Desligar todos os aprimoramentos desta magia">✦ limpar</button>` : ''}
        </div>
        <ul class="fi-apr-lista">${linhas}</ul>
      </div>`;
  }
  //  O total, e o aviso do teto quando ele estoura. A ficha AVISA e não
  //  impede — o limite depende da classe que deu a magia, e só quem
  //  está com ela na mão sabe qual foi.
  function contaApr(p, limite) {
    const red = p.reducaoAplicada || 0;
    let base;
    if (p.extra && red) {
      base = '<strong>' + p.total + ' PM</strong> <em>(' + p.base + ' da magia + ' + p.extra + ' − ' + red + ' de redução)</em>';
    } else if (p.extra) {
      base = '<strong>' + p.total + ' PM</strong> <em>(' + p.base + ' da magia + ' + p.extra + ')</em>';
    } else if (red) {
      base = '<strong>' + p.total + ' PM</strong> <em>(' + p.base + ' − ' + red + ' de redução)</em>';
    } else {
      base = '<strong>' + p.base + ' PM</strong> <em>(sem aprimoramento)</em>';
    }
    if (!limite) return base;
    if (p.total > limite) {
      return base + ' <em class="fi-apr-teto">⚠ passa do seu limite de ' + limite +
        ' PM por magia (o seu nível, p. 224)</em>';
    }
    //  Quanto ainda cabe: o teto menos o que esta magia já gasta. No teto
    //  redondo diz "no limite"; com folga, "cabe ainda +X PM" — a sugestão
    //  que ele pediu, para saber de quanto ainda dá para aprimorar.
    const folga = limite - p.total;
    const sufixo = folga > 0
      ? ' <em class="fi-apr-folga">cabe ainda +' + folga + ' PM (teto ' + limite + ')</em>'
      : ' <em class="fi-apr-folga fi-apr-folga--cheio">no limite de ' + limite + ' PM</em>';
    return base + sufixo;
  }

  // O cartão de uma magia na ficha. O nome inteiro é o botão que
  // recolhe e abre: recolhida, sobra a linha do nome, com o 🔥 à mão
  // para lançar sem precisar abrir.
  function cartaoMagia(f, m, i) {
    const p = pmDaMagia(f, m);
    const dd = dadosDaMagia(m);
    //  🎲: um só dado → rola direto; vários → um botão por dado (o jogador
    //  escolhe qual). Sempre soma os aprimoramentos de dado ligados (dd.bonus).
    const rollHtml = !dd.bases.length ? '' : (dd.bases.length === 1
      ? `<button type="button" class="fi-mag-roll" data-acao="rolar-magia" data-i="${i}" data-b="0"
              title="Rolar ${esc(dd.bases[0].expr + dd.bonus)}${dd.bases[0].rotulo ? ' — ' + esc(dd.bases[0].rotulo) : ''}">🎲</button>`
      : dd.bases.map((d, bi) => `<button type="button" class="fi-mag-roll fi-mag-roll--multi" data-acao="rolar-magia" data-i="${i}" data-b="${bi}"
              title="Rolar ${esc(d.expr + dd.bonus)}">🎲 ${esc(d.rotulo || d.expr)}</button>`).join(''));
    //  🎯 a área no Owlbear (o botão só aparece nas mesas que jogam lá: CSS)
    const bOw = areaDaMagiaOw(m);
    const owB = bOw ? owDaMagia(m, bOw) : null, owPm = bOw ? pmDaMagia(f, m).total : 0;
    const owHtml = !bOw ? '' : `<button type="button" class="fi-mag-ow" data-acao="owlbear-magia" data-i="${i}"
              title="🎯 Lançar ${esc(m.nome)} no Owlbear (${esc(owB.a)}${owB.al ? ', alcance ' + esc(owB.al) : ''}): a mira começa lá, no seu token, com o dano e a CD daqui${owPm ? ' — os ' + owPm + ' PM só saem quando a área cair no mapa (Esc lá desiste sem gastar; não use o 🔥 junto, senão paga duas vezes)' : ''}.">🎯</button>`;
    const fechada = estaFechada(m);
    //  data-busca: o que a 🔍 barra do cartão compara (ver aplicarFiltroMagias)
    return `
      <li class="fi-mag${fechada ? ' fi-mag--fechada' : ''}${m.fav ? ' fi-mag--fav' : ''}" data-fav="${m.fav ? '1' : '0'}" data-busca="${esc(textoDeBuscaMagia(m))}">
        <button type="button" class="fi-mag-abrir" data-acao="dobra-magia" data-i="${i}"
                aria-expanded="${!fechada}"
                title="${fechada ? 'Abrir' : 'Recolher'} o texto de ${esc(m.nome)}">
          <span class="fi-mag-seta" aria-hidden="true">${fechada ? '▸' : '▾'}</span>
          <span class="fi-mag-nome">${esc(m.nome)}</span>
          ${m.escola ? `<span class="fi-mag-tag">${esc(m.escola)}</span>` : ''}
          ${m.tipo ? `<span class="fi-mag-tag fi-mag-tag--tipo">${esc(m.tipo)}</span>` : ''}
          ${seloArmado(f, m)}
          ${m.atr ? `<span class="fi-mag-tag fi-mag-tag--atr" title="Esta magia usa ${esc(nomeAtr(m.atr))} como atributo-chave">🔑 ${esc(atrCurto(m.atr))} · CD <span data-der="cdmagia:${esc(m.id)}">${cdDaMagia(f, m)}</span></span>` : ''}
        </button>
        <span class="fi-mag-acoes">
          <button type="button" class="fi-mini fi-mag-fav${m.fav ? ' fi-mag-fav--on' : ''}" data-acao="fav-magia" data-i="${i}"
                  aria-pressed="${m.fav}" title="${m.fav
                    ? 'Favorita — fica no topo do círculo e aparece no «⭐ só favoritos». Clique para tirar.'
                    : 'Marcar favorita — sobe no círculo e aparece no «⭐ só favoritos» do combate.'}">${m.fav ? '⭐' : '☆'}</button>
          ${(p.total || p.meu != null) ? `<button type="button" class="fi-mag-pm-btn${p.extra ? ' fi-mag-pm-btn--apr' : ''}${p.trocado ? ' fi-pm-selo--meu' : ''}"
                  data-acao="gastar-magia" data-i="${i}"
                  data-pmselo="${esc(chavePmMagia(m))}" data-pmlivro="${p.livro}"
                  title="Gastar ${p.total} PM${p.trocado ? ' — o SEU custo é ' + p.base + ', no livro são ' + p.livro : ''}${p.extra ? ' (' + p.base + ' da magia + ' + p.extra + ' de aprimoramento)' : ''}${p.reducaoAplicada ? ' − ' + p.reducaoAplicada + ' de redução de custo' : ''} — os temporários saem primeiro"
            >🔥 ${p.total} PM</button>` : ''}
          ${rollHtml}
          ${owHtml}
          <button type="button" class="fi-mini fi-mini--x" data-acao="tira-magia" data-i="${i}"
                  title="Tirar ${esc(m.nome)} da ficha">✕</button>
          <span class="fi-res fi-res--mag" data-res="magia:${m.id}" hidden></span>
        </span>
        ${fechada ? '' : `
        <div class="fi-mag-corpo">
          <div class="fi-mag-linha">
            ${campoMag('Execução', m.execucao)}${campoMag('Alcance', m.alcance)}
            ${campoMag('Alvo', m.alvo)}${campoMag('Duração', m.duracao)}
            ${campoMag('Resistência', m.resistencia)}
          </div>
          <div class="fi-mag-desc">${descricaoDaMagia(m)}</div>
          ${seletorClasseMagia(f, m, i)}
          ${seletorAtrMagia(f, m, i)}
          ${blocoAprimoramentos(f, m, i)}
          ${caixaCustoPm(f, chavePmMagia(m), p.livro,
             p.livro ? p.livro + ' PM' : 'sem custo', m.nome, 'magia', true)}
          <input class="fi-txt fi-mag-obs" type="text" value="${esc(m.obs)}" data-campo="magias.${i}.obs"
                 placeholder="sua anotação (alvo preferido, quem costuma acompanhar…)" autocomplete="off">
        </div>`}
      </li>`;
  }
  function campoMag(rot, v) {
    return v ? `<span class="fi-mag-campo"><em>${esc(rot)}</em> ${esc(v)}</span>` : '';
  }
  // O texto do livro no cartão: a descrição e o truque. Os
  // aprimoramentos não se repetem aqui — estão logo abaixo, com botão.
  // Sem a base carregada (ficha exportada, site sem as magias), fica o
  // resumo que a ficha guardou ao adicionar.
  function descricaoDaMagia(m) {
    const b = daBase(m.mid);
    if (!b) return m.resumo ? '<p>' + esc(m.resumo) + '</p>' : '';
    return (b.descricao || []).map(p => '<p>' + esc(p) + '</p>').join('') +
      (b.truque ? '<p class="fi-mag-truque"><strong>Truque.</strong> ' + esc(b.truque) + '</p>' : '');
  }

  // ── INVENTÁRIO ───────────────────────────────────────────────────
  //  A conta de espaços é a da p. 141, e a coluna "cada / no total" é o
  //  que faz a regra do livro E a decisão do mestre caberem na mesma
  //  linha: duas poções de ½ dão 1 espaço (cada), e duas armaduras que
  //  o mestre disse que juntas ocupam 5 dão 5 (no total).
  //  ── 👕 OS ITENS VESTIDOS (08/12/2026) ──────────────────────────────
  //  Só quatro itens vestidos dão benefício ao mesmo tempo (T20 p. 141);
  //  Costas Largas dá mais um (p. 130). Conta o que o jogador marca com 👕
  //  na mochila e, sozinhos, os simbiontes — cada um vale um item vestido,
  //  mesmo o que falhou (Ameaças p. 61).
  //  🧥 (10/12/2026) a armadura VESTIDA na 🛡 Defesa conta sozinha, sem o 👕:
  //  é o que não se empunha (p. 141). A da mochila que está fora do corpo
  //  não conta; a escrita só no cartão (sem linha na mochila) conta também.
  function vestidosDaFicha(f) {
    const arm = pecaDefesa(f, 'armadura'), vestida = arm.ativo && String(arm.nome || '').trim() && !pecaDestruida(f, 'armadura');
    const itArm = vestida ? itemDaPeca(f, 'armadura') : null;
    const lista = f.inventario.filter(it => it.vestido || it === itArm)
      .map(it => ({ nome: it.nome || 'item sem nome', simb: false, falho: false, arm: it === itArm }))
      .concat(vestida && !itArm && !pecaEhSimbionte('armadura', arm.nome) ? [{ nome: arm.nome, simb: false, falho: false, arm: true }] : [])
      .concat(simbiontesDaFicha(f).map(p => ({ nome: p.nome, simb: true, falho: p.implante === 'falhou' })));
    const costas = f.poderes.some(p => p.pid === 'costas-largas');
    return { lista: lista, limite: 4 + (costas ? 1 : 0), costas: costas };
  }
  function linhaVestidos(f) {
    const v = vestidosDaFicha(f);
    if (!v.lista.length) return '';
    const n = v.lista.length, passou = n > v.limite;
    const nomes = v.lista.map(x => esc(x.nome) + (x.simb ? ' <em>(simbionte' + (x.falho ? ', falhou' : '') + ')</em>' : x.arm ? ' <em>(armadura)</em>' : '')).join(', ');
    return '<p class="fi-vestidos' + (passou ? ' fi-vestidos--passou' : '') + '" title="Marque 👕 nos itens que você veste (anel, manto, amuleto…); a armadura vestida (🧥) e os simbiontes contam sozinhos.">' +
      '👕 <strong>' + n + ' de ' + v.limite + '</strong> itens vestidos' + (v.costas ? ' <em>(+1 de Costas Largas)</em>' : '') + ': ' + nomes +
      (passou ? ' — <strong>⚠ passou do limite:</strong> o que passar não dá benefício até você tirar outro (p. 141).' : '.') + '</p>';
  }
  //  o recado da última troca de armadura / item do catálogo, embaixo da carga
  let recadoMochila = { id: '', t: '', quando: 0 };
  function recadoNaMochila(f, t) { recadoMochila = { id: f.id, t: t || '', quando: Date.now() }; }
  //  🧥 / ✋ na linha da armadura e do escudo (10/12/2026): aceso = é a peça
  //  da 🛡 Defesa e está em uso. No lugar do 👕: vestir a armadura é isto.
  function botaoVestirPeca(f, it, i) {
    const k = pecaDoItem(f, it);
    if (!k) return '';
    const arm = k === 'armadura', em = itemDaPeca(f, k) === it, on = em && pecaDefesa(f, k).ativo;
    const nome = it.nome || (arm ? 'esta armadura' : 'este escudo');
    const dica = on
      ? (arm ? 'Vestida: a 🛡 Defesa usa esta armadura (e ela conta nos itens vestidos, p. 141). Clique para tirar.'
             : 'Na mão: a 🛡 Defesa usa este escudo. Clique para largar.')
      : em
        ? (arm ? 'É a armadura da Defesa, mas está fora do corpo. Clique para vestir de novo.'
               : 'É o escudo da Defesa, mas está largado. Clique para empunhar de novo.')
        : (arm ? 'Vestir esta armadura: a Defesa passa a usar o bônus e a penalidade dela, e a que estava vestida volta para a mochila com os números guardados.'
               : 'Empunhar este escudo: a Defesa passa a usar o bônus e a penalidade dele, e o que estava na mão volta para a mochila com os números guardados.');
    return `<button type="button" class="fi-mini${on ? ' fi-mini--on' : ''}" data-acao="inv-vestir" data-i="${i}" data-peca="${k}"
        aria-pressed="${on}" title="${esc(dica)}"
        aria-label="${esc((on ? (arm ? 'Tirar ' : 'Largar ') : (arm ? 'Vestir ' : 'Empunhar ')) + nome)}">${arm ? '🧥' : '✋'}</button>`;
  }
  //  📖 na linha da tira 🛡 (embaixo do item), com texto: na fileira do
  //  nome, um quinto botão deixava o nome com 58 px no celular de 360.
  //  Só aparece quando o texto do item ainda não tem a descrição do livro.
  function tiraDoItem(f, it, i) {
    const obj = linhaObjeto(f, it, i);
    if (!descricaoQueFalta(it).length) return obj;
    return `<div class="fi-inv-tira">${obj}
        <button type="button" class="fi-inv-ler" data-acao="inv-desc" data-i="${i}"
          title="Escreve no começo do texto (✎) deste item o que o livro diz dele — depois o texto é seu: corte, apague, escreva por cima"
          aria-label="Pôr a descrição do livro no texto de ${esc(it.nome || 'este item')}">📖 pôr a descrição</button>
      </div>`;
  }
  function blocoInventario(f) {
    const opsEsp = D.ESPACOS.map(e =>
      `<option value="${e.v}">${e.rot} — ${esc(e.ex)}</option>`).join('');

    const linhas = f.inventario.map((it, i) => {
      const total = it.cada ? (it.espacos || 0) * (it.qtd || 0) : (it.espacos || 0);
      return `
        <li class="fi-inv">
          <input class="fi-txt fi-inv-nome" type="text" value="${esc(it.nome)}" data-campo="inventario.${i}.nome"
                 placeholder="espada longa, poção de cura…" autocomplete="off">
          <span class="fi-inv-conta-linha">
          <span class="fi-inv-qtd">
            <button type="button" class="fi-mini" data-acao="inv-menos" data-i="${i}" title="Uma a menos">−</button>
            <input class="fi-num fi-num--mini" type="number" min="0" value="${it.qtd}" data-campo="inventario.${i}.qtd"
                   title="Quantas unidades">
            <button type="button" class="fi-mini" data-acao="inv-mais" data-i="${i}" title="Uma a mais">＋</button>
          </span>
          <span class="fi-inv-esp">
            <input class="fi-num fi-num--mini" type="number" min="0" step="0.5" value="${it.espacos}"
                   data-campo="inventario.${i}.espacos" list="fiEspacos" title="Espaços (½, 1, 2, 5, 10 — p. 141)">
            <button type="button" class="fi-inv-modo ${it.cada ? '' : 'fi-inv-modo--total'}"
                    data-acao="inv-modo" data-i="${i}" aria-pressed="${!it.cada}"
                    title="${it.cada
                      ? 'Agora: cada unidade ocupa esse tanto. Clique para dizer que o monte INTEIRO ocupa isso.'
                      : 'Agora: o monte inteiro ocupa esse tanto, quantas unidades forem. Clique para voltar a contar por unidade.'}"
              >${it.cada ? 'cada' : 'no total'}</button>
          </span>
          <span class="fi-inv-total" data-der="inv:${i}" title="Espaços que esta linha ocupa">${arredonda(total)}</span>
          </span>
          <input class="fi-txt fi-inv-obs" type="text" value="${esc(it.obs)}" data-campo="inventario.${i}.obs"
                 placeholder="onde está, quem emprestou, encanto…" autocomplete="off">
          <span class="fi-inv-ordem">
            <button type="button" class="fi-mini" data-acao="inv-topo" data-i="${i}" ${i === 0 ? 'disabled' : ''}
                    title="Levar para o topo da lista" aria-label="Levar ${esc(it.nome || 'este item')} para o topo">⇈</button>
            <button type="button" class="fi-mini" data-acao="inv-sobe" data-i="${i}" ${i === 0 ? 'disabled' : ''}
                    title="Mover para cima" aria-label="Mover ${esc(it.nome || 'este item')} para cima">↑</button>
            <button type="button" class="fi-mini" data-acao="inv-desce" data-i="${i}" ${i === f.inventario.length - 1 ? 'disabled' : ''}
                    title="Mover para baixo" aria-label="Mover ${esc(it.nome || 'este item')} para baixo">↓</button>
          </span>
          <span class="fi-inv-fim">
            ${botaoVestirPeca(f, it, i)}
            ${!pecaDoItem(f, it) || it.vestido ? `<button type="button" class="fi-mini${it.vestido ? ' fi-mini--on' : ''}" data-acao="inv-vestido" data-i="${i}" aria-pressed="${!!it.vestido}"
                    title="${it.vestido ? 'Vestido: conta nos itens vestidos (até 4, p. 141). Clique para despir.' : 'Vestir: conta nos itens vestidos (até 4, p. 141) — anel, manto, amuleto… (a armadura se veste no 🧥)'}"
                    aria-label="${it.vestido ? 'Despir' : 'Vestir'} ${esc(it.nome || 'este item')}">👕</button>` : ''}
            <button type="button" class="fi-mini ${it.aberto ? 'fi-mini--on' : ''}${it.notas && !it.aberto ? ' fi-mini--tem' : ''}"
                    data-acao="item-texto" data-i="${i}"
                    title="${it.aberto ? 'Fechar o texto deste item' : 'Escrever sobre este item — o que ele faz, o encanto, a habilidade que custa PM'}"
                    aria-pressed="${!!it.aberto}">✎</button>
            <button type="button" class="fi-mini" data-ts-entregar="${esc(it.id)}" data-ficha="${esc(f.id)}" title="Compartilhar ou entregar a alguém da mesa" aria-label="Compartilhar ou entregar ${esc(it.nome || 'este item')}">🤝</button>
            <button type="button" class="fi-mini fi-mini--x" data-acao="tira-item" data-i="${i}" title="Tirar do inventário">✕</button>
          </span>
          ${tiraDoItem(f, it, i)}
          ${it.aberto ? `
          <div class="ga-rich-wrap ga-rich-wrap--barra fi-inv-texto" data-jog-edita>
            ${window.GA_barraRica ? window.GA_barraRica() : ''}
            <div class="fi-texto ga-rich" contenteditable="true" spellcheck="true"
                 data-campo="inventario.${i}.notas"
                 data-ph="O que este item faz: o encanto, o dano extra, a habilidade que custa PM…"
                 >${rico(it.notas)}</div>
          </div>
          ${(G => G && G.id ? `<button type="button" class="ga-btn-sec fi-inv-melhorar" data-acao="inv-melhorar" data-i="${i}"
              title="Melhoria, material especial ou encanto: o preço, a CD e o pagamento (Tormenta20 p. 164 e 334)">⚒ Melhorar ${esc(it.nome)}</button>` : '')(grupoMelDe(f, it))}` : ''}
        </li>`;
    }).join('');

    return `
      <div class="fi-cartao fi-bloco fi-inventario">
        <h2 class="fi-cartao-tit">🎒 Inventário
          <span class="fi-cartao-nota">
            <strong data-der="cargausada2">${cargaUsada(f)}</strong> de
            <strong data-der="cargamax2">${cargaMax(f)}</strong> espaços</span>
        </h2>
        <div class="fi-inv-carga">
          <span class="fi-inv-carga-num">
            <strong data-der="cargausada3">${cargaUsada(f)}</strong> de
            <strong data-der="cargamax3">${cargaMax(f)}</strong> espaços
          </span>
          <span class="fi-barra-pv fi-barra-pv--carga">
            <span class="fi-barra-parte" data-der="cargabarra" style="width:${fatiaCarga(f)}%"></span>
          </span>
          <em class="fi-carga-estado" data-der="cargaestado2">${rotuloCarga(f)}</em>
          <label class="fi-inv-carga-outros" title="${esc(DICA_CARGA_OUTROS)}">
            <span>＋ espaços à mão</span>
            <input class="fi-num fi-num--mini" type="number" value="${f.carga.outros}"
                   data-campo="carga.outros" data-der="eco:carga.outros"></label>
        </div>
        <p class="fi-conta fi-inv-conta-max" data-der="cargamaxconta">${esc(contaCargaMax(f))}</p>
        ${linhaResumoMochila(f)}
        ${recadoMochila.id === f.id && recadoMochila.t && Date.now() - recadoMochila.quando < 30000
          ? '<p class="fi-inv-recado" role="status">' + esc(recadoMochila.t) + '</p>' : ''}
        ${linhaVestidos(f)}
        ${window.GA_Tesouro ? window.GA_Tesouro.faixa(f.id) : ''}
        <div class="fi-inv-cab">
          <span>Item</span><span>Quantas</span><span>Espaços</span><span>Ocupa</span><span>Anotação</span><span>Ordem</span><span></span>
        </div>
        <ul class="fi-inv-lista">${linhas || '<li class="fi-atq-vazio">Mochila vazia.</li>'}</ul>
        <datalist id="fiEspacos">${opsEsp}</datalist>
        <div class="fi-inv-acoes">
          <button type="button" class="fi-add fi-add--menor" data-acao="add-item">＋ Acrescentar item</button>
          <button type="button" class="fi-add fi-add--menor fi-add--cat" data-acao="catalogo-item"
                  title="Escolher um item do catálogo do livro, lendo a ficha e a descrição antes de pôr — a arma já vira um ataque pronto; a armadura e o escudo vão para a Defesa quando o lugar está vazio">📖 Do catálogo</button>
          ${(n => n > 1 ? `<button type="button" class="fi-add fi-add--menor" data-acao="inv-desc-todos"
                  title="Escreve no começo do texto (✎) de cada item o que o livro diz dele — o que você já escreveu fica embaixo">📖 Pôr a descrição em ${n} itens</button>` : '')(f.inventario.filter(it => descricaoQueFalta(it).length).length)}
        </div>

        <div class="fi-inv-pe">
          <label class="fi-extra fi-extra--tibar"><span>💰 Tibares (T$)</span>
            <input class="fi-num" type="number" min="0" step="0.1" value="${f.tibares}" data-campo="tibares"
                   title="O dinheiro do personagem"></label>
          <button type="button" class="fi-add fi-add--menor" data-ts-entregar="" data-dinheiro data-ficha="${esc(f.id)}">🤝 Dar T$ ou itens</button>
          <button type="button" class="fi-moeda-chave ${f.moedasPesam ? 'fi-moeda-chave--on' : ''}"
                  data-acao="moedas-pesam" aria-pressed="${!!f.moedasPesam}"
                  title="${f.moedasPesam
                    ? 'Ligado: cada mil moedas ocupam 1 espaço, como o livro manda (p. 141). Clique para a moeda voltar a não pesar.'
                    : 'A moeda não pesa — é a regra que a sua mesa usa. Clique para ligar a do livro: mil moedas = 1 espaço.'}"
            >${f.moedasPesam ? '⚖ a moeda pesa' : '🪶 a moeda não pesa'}</button>
          <span class="fi-inv-conta" data-der="invconta">${contaCarga(f)}</span>
        </div>
        <p class="fi-nota">Um item ocupa <strong>1 espaço</strong> por padrão. Meio espaço para alquímicos,
          poções e pergaminhos; 2 para armas de duas mãos, armaduras leves e escudos pesados; 5 para armaduras
          pesadas e baús; 10 para o que for muito grande. O botão <strong>cada / no total</strong> é para quando
          o mestre disser que o monte inteiro ocupa aquilo — o livro deixa essa decisão com ele.<br>
          O livro também diz que <em>mil moedas ocupam 1 espaço</em>, mas a sua mesa não usa isso: por padrão a
          <strong>moeda não pesa</strong>, e o 🪶 ao lado do T$ liga a regra do livro para quem quiser.</p>
        ${caixaRica(f, BLOCOS_EMBUTIDOS[1])}
      </div>`;
  }

  // ── 🛡 O ITEM COMO OBJETO NA TELA (09/12/2026, ideia 29) ──────────────
  //  A tira embaixo da linha da mochila: RD e PV sempre à vista (o pedido
  //  é o jogador SABER) e o estado quando não está inteiro. Item que a
  //  ficha não reconhece ganha, com o ✎ aberto, o botão de dar PV e RD.
  function linhaObjeto(f, it, i) {
    const o = objetoDe(f, it);
    if (!o) return it.aberto && String(it.nome || '').trim()
      ? `<button type="button" class="fi-inv-obj fi-inv-obj-dar" data-acao="inv-objeto" data-i="${i}"
           title="Arma, armadura, escudo ou outro objeto que pode ser quebrado (Tabela 5-4, p. 239)">🛡 Dar PV e RD a este item</button>` : '';
    const ef = efeitoDoEstado(o);
    //  ideia 31: no item comum inteiro a tira fica apagada (sem borda); a
    //  arma, a armadura e o escudo, e o que levou dano, continuam marcados
    //  (ideia 30: o item melhorado ou mágico também fica marcado)
    const nMel = ((it.obj || {}).melh || []).length;
    const comum = !ehDeCombate(o) && o.estado === 'inteiro' && !o.dano && !nMel && !o.M;
    const pal = textoPalpite(o);
    return `<button type="button" class="fi-inv-obj fi-inv-obj--${o.estado}${comum ? ' fi-inv-obj--comum' : ''}" data-acao="inv-objeto" data-i="${i}"
        title="${esc((it.nome || 'Este item') + ': dano, avaria e conserto' + (pal ? '. ' + pal.charAt(0).toUpperCase() + pal.slice(1) + ' (Tabela 5-4, p. 239)' : ''))}">
        <span class="fi-inv-obj-num">🛡 ${o.ind ? '♾ indestrutível' : 'RD ' + o.rd + ' · PV ' + o.pv + '/' + o.pvMax}</span>
        ${o.estado !== 'inteiro' ? `<span class="fi-inv-obj-estado">${esc(rotuloEstado(o) + (ef ? ': ' + ef : ''))}</span>` : ''}
        ${o.M ? `<span class="fi-inv-obj-mag">✨ mágico ${esc(o.M.rot)}</span>` : ''}
        ${nMel ? `<span class="fi-inv-obj-mel">⚒ ${nMel} ${nMel > 1 ? 'melhorias' : 'melhoria'}</span>` : ''}
        ${o.T ? `<span class="fi-inv-obj-tam">${esc(o.T.curto)}</span>` : ''}
        ${pal ? `<span class="fi-inv-obj-como">${esc(pal)}</span>` : ''}
      </button>`;
  }
  //  "palpite: parecido com corda" — o tipo que a ficha escolheu sozinha
  //  para o que não é arma, armadura nem escudo do catálogo
  function textoPalpite(o) {
    if (!o || !o.palpite) return '';
    return (o.palpite === 'padrao' ? 'palpite, confira: ' : 'palpite: ') + 'parecido com ' + o.como;
  }
  //  O aviso na peça da Defesa e no ataque, numa linha só dele: aparece
  //  quando a avaria muda a conta, e o clique leva ao conserto
  function chipObjeto(x) {
    if (!x || x.o.estado === 'inteiro') return '';
    const d = x.o.estado === 'destruido';
    return `<button type="button" class="fi-obj-chip fi-obj-chip--${x.o.estado}" data-acao="inv-objeto" data-item="${esc(x.it.id)}"
      title="Abrir o 🛡 do item: dano, avaria e conserto">${d ? '✖ Item destruído' : '⚠ Item avariado'}: ${esc(x.it.nome || 'sem nome')} · ${esc(efeitoDoEstado(x.o))}</button>`;
  }
  //  🎒 qual item da mochila é esta peça / este ataque: pelo nome (o normal)
  //  ou o escolhido aqui — para quando há dois de mesmo nome
  function seletorItemLigado(f, caminho, valor, nome) {
    const porNome = itemPeloNome(f, nome);
    const ops = [`<option value=""${!valor ? ' selected' : ''}>pelo nome${porNome ? ' — ' + esc(porNome.nome) : ' (nenhum com esse nome)'}</option>`,
      `<option value="-"${valor === '-' ? ' selected' : ''}>nenhum</option>`]
      .concat((f.inventario || []).filter(it => String(it.nome || '').trim())
        .map(it => `<option value="${esc(it.id)}"${valor === it.id ? ' selected' : ''}>${esc(it.nome)}</option>`));
    return `<label class="fi-obj-liga"><span>🎒 Item da mochila</span>
      <select class="fi-sel fi-sel--mini" data-campo="${caminho}"
              title="O item cujo PV, RD e avaria valem para esta peça ou arma">${ops.join('')}</select></label>`;
  }
  //  Mexe no objeto do item, com história (↶) e gravação. `fn` recebe a
  //  cópia de it.obj e a muda; o que sobrar passa pelo normObjeto.
  //  op.separar: mexe numa unidade separada da pilha; op.juntar: depois,
  //  devolve a unidade inteira à pilha. Devolve o item que ficou.
  //  `fn` recebe também o item (o ⚒ escreve no texto dele) e op.foto, o que
  //  mais entra na foto do ↶ (o ⚒ que sacrifica PM).
  function mexerNoObjeto(f, it, fn, rotulo, op) {
    op = op || {};
    const antes = window.GA_HistoricoJogo?.foto(f, ['inventario', 'tibares', 'compras'].concat(op.juntar ? ['ataques', 'equipDefesa'] : [], op.foto || []));
    let alvo = op.separar ? separarUm(f, it) : it;
    const o = Object.assign({}, alvo.obj || {});
    fn(o, alvo);
    const n = normObjeto(o);
    if (n) alvo.obj = n; else delete alvo.obj;
    if (op.juntar) alvo = juntarDeVolta(f, alvo);
    sujar(f.id, 'inventario');
    (op.grupos || []).forEach(g => sujar(f.id, g));
    registrarHistoricoFicha(f, rotulo, antes);
    salvar(); render();
    return alvo;
  }
  //  O serviço (conserto) entra no 🧾 como as compras da Loja: pago se o
  //  T$ cobre; senão fica o "faltou" — quem resolve é a mesa (receberItem)
  function pagarServico(f, nome, custo, pagar) {
    let pago = 0, faltou = 0;
    if (pagar && custo > 0) {
      if ((f.tibares || 0) >= custo) { f.tibares = arredonda((f.tibares || 0) - custo); pago = custo; sujar(f.id, 'tibares'); }
      else faltou = custo;
    }
    f.compras.unshift({ quando: Date.now(), nome: nome, qtd: 1, preco: arredonda(custo), pago: pago, faltou: faltou, por: quemComprou(f) });
    f.compras = f.compras.slice(0, COMPRAS_MAX);
    sujar(f.id, 'compras');
    return { pago, faltou };
  }
  function htmlObjeto(f, it, recado) {
    const o = objetoDe(f, it), ob = it.obj || {}, adiv = tipoObjetoPeloNome(it.nome);
    const sel = (v, atual) => (v === atual ? ' selected' : '');
    //  em grupos: as linhas do livro primeiro, as "peças" de palpite depois
    const opTipo = k => { const b = OBJETOS[k];
      return `<option value="${k}"${sel(k, ob.tipo)}>${esc(b.rot)}${b.tam ? ' (' + esc(b.tam) + ')' : b.analoga ? ' (como ' + esc(b.como) + ')' : b.ex ? ' (' + esc(b.ex) + ')' : ''} — RD ${b.rd}, PV ${b.pv}</option>`; };
    const grupo = (rot, quais) => `<optgroup label="${esc(rot)}">${Object.keys(OBJETOS).filter(k => quais(OBJETOS[k])).map(opTipo).join('')}</optgroup>`;
    const auto = !adiv ? 'Escolha o tipo…'
      : adiv.por === 'catalogo' ? 'Pelo catálogo: ' + OBJETOS[adiv.tipo].rot
      : adiv.por === 'nao' ? 'Pela Loja: animal ou serviço, sem PV'
      : (adiv.por === 'padrao' ? 'Palpite, confira: parecido com ' : 'Palpite pelo livro: parecido com ') + comoDoTipo(adiv.tipo);
    const opsTipo = `<option value=""${sel('', ob.tipo || '')}>${esc(auto)}</option>` +
      grupo('Armas, armaduras e escudos (Tabela 5-4)', ehDeCombate) +
      grupo('Objetos gerais (Tabela 5-4)', b => b.cat === 'objeto' && !b.analoga) +
      grupo('Como uma arma da tabela (palpite)', b => !!b.analoga) +
      `<optgroup label="Outros"><option value="outro"${sel('outro', ob.tipo)}>Outro objeto (PV e RD à mão)</option>
        <option value="nao"${sel('nao', ob.tipo)}>Não é objeto: esconder PV e RD</option></optgroup>`;
    const campoTipo = `<label class="ob-campo"><span>O que ele é (Tabela 5-4, p. 239)</span><select class="fi-sel" data-ob="tipo">${opsTipo}</select></label>`;
    const linhaRecado = `<p class="ob-recado" role="status"${recado ? '' : ' hidden'}>${esc(recado || '')}</p>`;
    if (!o) return `${linhaRecado}
      <p class="ga-modal-dica">${ob.tipo === 'nao' ? 'Marcado como «não é objeto»: sem PV e RD. Para dar de novo, escolha o tipo.'
        : adiv && adiv.por === 'nao' ? esc(it.nome) + ' é animal ou serviço da Loja: não tem PV de objeto. Se for outra coisa, escolha o tipo.'
        : 'Escolha o tipo para ' + esc(it.nome || 'este item') + ' ganhar PV e RD.'}</p>
      ${campoTipo}`;
    const c = consertoDe(f, it), ef = efeitoDoEstado(o), casa = regra(f, 'metadePvAvaria');
    const opsMag = ['', 'menor', 'medio', 'maior'].map(k => `<option value="${k}"${sel(k, ob.mag || '')}>${k
      ? 'Mágico ' + OBJ_MAGICO[k].rot + ' (' + OBJ_MAGICO[k].n + ' encanto' + (OBJ_MAGICO[k].n > 1 ? 's' : '') + ') — +' + OBJ_MAGICO[k].pv + ' em PV e RD'
      : 'Não é mágico'}</option>`).join('');
    const ligados = ligacoesDoItem(f, it);
    const pvConta = o.T ? 'PV ' + o.pvTab + ' ' + o.T.conta + ' = ' + o.pvBase : 'PV ' + o.pvBase;
    const conta = o.ind ? '' : [o.rot + ': RD ' + o.rdBase + ', ' + pvConta + (o.T ? ' (' + o.T.curto + ')' : '')].concat(
      o.M ? ['mágico ' + o.M.rot + ': +' + o.M.rd + ' em cada'] : [],
      (ob.ajRd || ob.ajPv) ? ['ajuste' + (ob.ajDe ? ' (' + ob.ajDe + ')' : '') + ': ' + [ob.ajRd ? 'RD ' + sinal(ob.ajRd) : '', ob.ajPv ? 'PV ' + sinal(ob.ajPv) : ''].filter(Boolean).join(', ')] : []).join(' · ');
    const consertar = o.estado !== 'inteiro' || o.dano;
    const pal = textoPalpite(o), pilha = (it.qtd || 0) > 1;
    return `
      <div class="ob-estado ob-estado--${o.estado}">
        <strong class="ob-num">${o.ind ? '♾ Indestrutível' : 'RD ' + o.rd + ' · PV ' + o.pv + ' / ' + o.pvMax}</strong>
        <span class="ob-rot">${esc(rotuloEstado(o) + (ef ? ': ' + ef : ''))}</span>
        ${o.por === 'metade' ? '<span class="ob-de">🏠 Regra da casa: metade dos PV ou menos.</span>' : ''}
        ${conta ? '<span class="ob-de">' + esc(conta) + (o.auto && !o.palpite && adiv && adiv.base ? ' — tipo pelo catálogo (' + esc(adiv.base) + ')' : '') + '</span>' : ''}
        ${o.def != null ? '<span class="ob-de">Solto no chão: Defesa ' + o.def + ' (' + esc(o.tam) + '), +5 se estiver em movimento.</span>' : ''}
        ${o.res ? '<span class="ob-de">Sozinho, resiste com +' + o.res + ' (item mágico, p. 334).</span>' : ''}
      </div>
      ${pal ? `<div class="ob-palpite">
        <p>💡 <strong>${o.palpite === 'padrao' ? 'Palpite, confira' : 'Palpite pelo livro'}</strong>: parecido com <strong>${esc(o.como)}</strong>${
          o.palpite === 'padrao' ? '. A ficha não reconheceu o nome e começou pela corda, o objeto mais comum de uma mochila.'
            : ', escolhido pelo nome' + (o.palpite === 'categoria' && o.categoria ? ' e pela categoria da Loja (' + esc(o.categoria) + ')' : '') + '.'}
          O livro dá exemplos de objeto, não a lista de todo item: se não combinar, troque em «O que ele é».</p>
        <button type="button" class="ga-btn-sec" data-ob-acao="confirmar">✔ Está certo</button>
      </div>` : ''}
      ${linhaRecado}
      ${o.ind ? '<p class="ob-nota">Artefato indestrutível: dano e avaria não o alcançam.</p>' : `
      <h3 class="ob-sec">💥 Dano e avaria</h3>
      <div class="ob-linha">
        <label class="ob-campo ob-campo--num"><span>Dano no item</span>
          <input class="fi-num" type="number" min="0" inputmode="numeric" data-ob-dano></label>
        <label class="ob-chk"><input type="checkbox" data-ob-ignora> ignora a RD <small>(Despedaçar, Flecha Ácida)</small></label>
        <button type="button" class="ga-btn-principal" data-ob-acao="dano">💥 Aplicar</button>
      </div>
      <p class="ob-nota">O golpe perde a RD (${o.rd}) antes de chegar aos PV; com 0 PV o item é destruído (p. 239).</p>
      ${pilha ? `<p class="ob-nota">São ${it.qtd} nesta linha: o dano e a avaria acertam um só, que passa para uma linha própria logo abaixo. Consertado, ele volta para a pilha.</p>` : ''}
      <div class="ob-linha">
        <button type="button" class="ga-btn-sec" data-ob-acao="avariar"${o.estado === 'destruido' ? ' disabled' : ''}>⚠ Avariar</button>
        <span class="ob-nota">Para a criatura ou magia que avaria. Avariar de novo destrói (Ameaças de Arton, p. 375).</span>
      </div>
      <h3 class="ob-sec">🔧 Conserto</h3>
      ${!consertar ? '<p class="ob-nota">Nada a consertar.</p>' : `
      <p class="ob-nota">${esc(c.pericia)} contra CD ${c.cd}${c.categoria ? ' (' + esc(c.categoria.toLowerCase()) + (c.nMel ? (c.nMel > 1 ? ', mais as melhorias' : ', mais a melhoria') : '') + (o.M ? ', mais o encanto' : '') + ')' : ''}.
        Cada tentativa leva 1 hora e custa T$ ${num(arredonda(c.custo))}, um décimo do preço; se falhar, perde os dois (Tormenta20, p. 121).</p>
      <div class="ob-linha ob-linha--botoes">
        <button type="button" class="ga-btn-principal" data-ob-acao="conserto-pago">🔧 Consertado: pagar T$ ${num(arredonda(c.custo))}</button>
        <button type="button" class="ga-btn-sec" data-ob-acao="conserto-gratis">🎁 Consertado de graça</button>
        <button type="button" class="ga-btn-sec" data-ob-acao="conserto-falhou">✖ Falhou: pagar T$ ${num(arredonda(c.custo))}</button>
      </div>
      <p class="ob-nota">De graça é o presente do mestre, ou o aprimoramento de Transmutar Objetos.</p>`}`}
      <h3 class="ob-sec">🧾 O que ele é</h3>
      ${campoTipo}
      ${ehDeCombate(o) ? `<label class="ob-campo"><span>Feito para (nota da Tabela 5-4; tamanhos na p. 106)</span>
        <select class="fi-sel" data-ob="tam"><option value=""${sel('', ob.tam || '')}>criatura Pequena ou Média: PV da tabela</option>
        ${Object.keys(TAM_ITEM).map(k => `<option value="${k}"${sel(k, ob.tam || '')}>${esc(TAM_ITEM[k].rot)}</option>`).join('')}</select></label>` : ''}
      ${ob.tipo === 'outro' ? `<div class="ob-linha">
        <label class="ob-campo ob-campo--num"><span>PV</span><input class="fi-num" type="number" min="0" value="${ob.pv || 0}" data-ob="pv"></label>
        <label class="ob-campo ob-campo--num"><span>RD</span><input class="fi-num" type="number" min="0" value="${ob.rd || 0}" data-ob="rd"></label></div>` : ''}
      <label class="ob-campo"><span>Item mágico permanente (p. 334)</span><select class="fi-sel" data-ob="mag">${opsMag}</select></label>
      <div class="ob-linha">
        <label class="ob-campo ob-campo--num"><span>± PV</span><input class="fi-num" type="number" value="${ob.ajPv || 0}" data-ob="ajPv"></label>
        <label class="ob-campo ob-campo--num"><span>± RD</span><input class="fi-num" type="number" value="${ob.ajRd || 0}" data-ob="ajRd"></label>
        <label class="ob-campo ob-campo--txt"><span>De onde vem o ajuste</span>
          <input class="fi-txt" type="text" value="${esc(ob.ajDe || '')}" data-ob="ajDe" placeholder="poder, magia, decisão do mestre…" autocomplete="off"></label>
      </div>
      <label class="ob-chk"><input type="checkbox" data-ob="indestrutivel"${ob.indestrutivel ? ' checked' : ''}> Indestrutível (artefato)</label>
      <label class="ob-campo ob-campo--num"><span>Preço do item (T$)</span>
        <input class="fi-num" type="number" min="0" step="0.1" value="${c.preco}" data-ob="preco"></label>
      ${c.precoEstimado ? '<p class="ob-nota">Preço do catálogo' + (c.nMel || o.M ? ', mais ' + [c.nMel ? (c.nMel > 1 ? 'o das melhorias' : 'o da melhoria') : '', o.M ? 'o do encanto' : ''].filter(Boolean).join(' e ') : '') + '. Se ele vale outro tanto, corrija: o conserto sai daqui.</p>' : ''}
      <details class="ob-mao"><summary>Corrigir à mão</summary>
        <div class="ob-linha">
          <label class="ob-campo ob-campo--num"><span>PV perdidos</span><input class="fi-num" type="number" min="0" value="${ob.dano || 0}" data-ob="dano"></label>
          <label class="ob-campo"><span>Marcado como</span><select class="fi-sel" data-ob="estado">
            <option value=""${sel('', ob.estado || '')}>nada</option>
            <option value="avariado"${sel('avariado', ob.estado || '')}>avariado</option>
            <option value="destruido"${sel('destruido', ob.estado || '')}>destruído</option></select></label>
        </div>
        <p class="ob-nota">Não gera recibo: é para desfazer um clique errado.</p>
      </details>
      <p class="ob-nota">${ligados.length ? 'Na ficha: ' + ligados.map(esc).join(' · ') + '.'
        : 'Nada da ficha aponta para este item. A armadura, o escudo e os ataques acham o item pelo nome, ou pelo 🎒 no ✎ de cada um.'}</p>
      <details class="ob-regras"><summary>As regras, em resumo</summary>
        <p>A RD e os PV saem do tipo (Tormenta20, Tabela 5-4, p. 239). Um acerto no item causa o dano normal menos a RD; com 0 PV ele é destruído.</p>
        <p>A tabela dá exemplos (pergaminho, corda, corrente, cadeira, barril, portas, carroça…), não a lista de todo item. No que não é arma, armadura nem escudo, a ficha escolhe o exemplo parecido pelo nome e pela categoria da Loja: é palpite, e o ✔ Está certo ou a troca do tipo o confirmam.</p>
        <p>Solto no chão, o objeto tem a Defesa do tamanho (Minúsculo 15, Pequeno 12, Médio 10, Grande 8, Enorme 5, Colossal 0), +5 se estiver em movimento. Na mão de alguém, quem quer quebrá-lo faz a manobra Quebrar, um teste oposto (p. 234).</p>
        <p>Os PV de arma, armadura e escudo da tabela são os do item comum: metade no reduzido, o dobro no aumentado, cinco vezes no gigante.</p>
        <p>Pilha: o dano e a avaria acertam uma unidade só, que vai para uma linha própria e volta para a pilha quando consertada.</p>
        <p>Item mágico permanente: +10, +20 ou +40 em PV e RD (menor, médio, maior) e testes de resistência próprios de +5, +10 ou +20 (p. 334).</p>
        <p>Avariado (Ameaças de Arton, p. 375): −5 nos testes com a arma ou ferramenta, −5 na Defesa com a armadura ou o escudo; avariar de novo destrói. Destruído não serve nem dá benefício.</p>
        <p>🏠 Regra da casa desta mesa, «metade dos PV ou menos deixa o item avariado»: <strong>${casa ? 'ligada' : 'desligada'}</strong>. Liga e desliga no ⚖ Regras da mesa, no 📚 Caderno da campanha.</p>
      </details>`;
  }
  //  A janela 🛡 de um item. Relê a ficha a cada clique (o mestre pode estar
  //  com a de um jogador, e o banco troca o objeto da ficha quando chega).
  //  ⚒ A aba Melhorar (ideia 30). `est`: o que está escolhido na janela
  //  ({ sel, per }), que não é dado da ficha.
  function htmlMelhorar(f, it, est, recado) {
    const G = grupoMelDe(f, it), ob = it.obj || {};
    const sel = (v, atual) => (v === atual ? ' selected' : '');
    const linhaRecado = `<p class="ob-recado" role="status"${recado ? '' : ' hidden'}>${esc(recado || '')}</p>`;
    //  o grupo que a ficha acharia sozinha, para o rótulo da opção vazia
    const Gauto = ob.grupo ? grupoMelDe(f, Object.assign({}, it, { obj: Object.assign({}, ob, { grupo: '' }) })) : G;
    const opsG = `<option value="">${esc(Gauto && Gauto.id ? (Gauto.por === 'catalogo' ? 'Pelo catálogo: ' : 'Pelo tipo de objeto: ') + Gauto.rot : 'Escolha o que ele é…')}</option>` +
      Object.keys(GRUPO_MEL).map(k => `<option value="${k}"${sel(k, ob.grupo || '')}>${esc(GRUPO_MEL[k].rot)} (CD ${GRUPO_MEL[k].cd})</option>`).join('') +
      `<option value="nao"${sel('nao', ob.grupo || '')}>Não recebe melhoria</option>`;
    const campoGrupo = `<label class="ob-campo"><span>Que item é, para fabricar (a CD base, Tormenta20 p. 122)</span>
      <select class="fi-sel" data-ob="grupo">${opsG}</select></label>`;
    if (!G || !G.id) return `${linhaRecado}
      <p class="ga-modal-dica">${ob.grupo === 'nao' ? 'Marcado como «não recebe melhoria».'
        : G && G.categoria ? 'Pela Loja, ' + esc(it.nome) + ' é ' + esc(G.categoria.toLowerCase()) + ': não recebe melhoria.'
        : 'A ficha não sabe que item é ' + esc(it.nome || 'este') + '.'}
        Só armas, armaduras, escudos, esotéricos, ferramentas e vestuário recebem melhorias (Tormenta20, p. 164). Se ele for um desses, diga qual.</p>
      ${campoGrupo}`;
    if (!oficinaPronta()) return est.semTabelas
      ? `<p class="ob-nota" role="alert">Não deu para buscar as tabelas de melhorias e encantos. Confira a internet e abra a janela de novo.</p>`
      : `<p class="ob-nota" role="status">⏳ Buscando as tabelas de melhorias e encantos…</p>`;
    const E = encantosDoItem(ob, G), F = FAMILIA_MEL[G.fam], P = precoDoItemObj(it, G);
    const tb = v => 'T$\u00a0' + num(v);              // o T$ não se separa do número
    const melh = (ob.melh || []).filter(n => n !== 'Material especial');
    const encTxt = E.nomes.length || E.soltas
      ? esc(E.nomes.join(', ')) + (E.soltas ? (E.nomes.length ? ' e ' : '') + E.soltas + ' sem nome (do mágico marcado no 🛡 Estado)' : '') +
        ' — mágico ' + esc(OBJ_MAGICO[MAG_POR_VAGAS[E.total]].rot)
      : 'nenhum';
    const tem = `<div class="ob-mel-tem">
        <p><strong>⚒ Melhorias</strong> (${(ob.melh || []).length} de ${MAX_MELHORIAS}): ${melh.length ? esc(melh.join(', ')) : ob.mat ? 'só o material' : 'nenhuma'}</p>
        ${ob.mat ? `<p><strong>⛏ Material especial</strong>: ${esc(ob.mat)} <small>(conta como melhoria)</small></p>` : ''}
        ${F.enc ? `<p><strong>✨ Encantos</strong>: ${encTxt}</p>` : ''}
        <p class="ob-de">${esc(G.rot)}, CD base ${G.cd}${G.por === 'catalogo' && G.base ? ' (pelo catálogo: ' + esc(G.base) + ')' : ''} · ${P.estimado && !G.base ? 'sem preço: escreva no 🛡 Estado, se souber' : 'preço do item ' + tb(P.preco) + (P.estimado ? ' (pelo catálogo)' : '')}</p>
        ${ob.estado === 'destruido' ? '<p class="ob-nota">✖ Destruído: o 🔧 conserto no 🛡 Estado vem antes de pagar ou fabricar.</p>' : ''}
      </div>`;
    const op = opcoesMelhorar(f, it, G);
    const curto = s => { s = String(s || ''); return s.length > 56 ? s.slice(0, 53).trim() + '…' : s; };
    const opt = (k, x, rot) => `<option value="${esc(k)}"${sel(k, est.sel)}${x.pode ? '' : ' disabled'}>${esc(rot)}</option>`;
    const gm = op.melhorias.map(x => opt('m:' + x.nome, x, x.nome + ' — ' + (x.pode ? curto(x.efeito) + (x.soGratis ? ' (só 🎁)' : '') : x.porque))).join('');
    const gmat = op.materiais.map(x => opt('mat:' + x.nome, x, x.nome + ' — ' + (!x.pode ? x.porque
      : x.preco != null ? '+' + tb(x.preco) : 'não se vende' + (x.pecas ? ': ' + x.pecas + ' peças da criatura' : '')))).join('');
    const ge = op.encantos.map(x => opt('e:' + x.nome, x, x.nome + (x.vagas > 1 ? ' (conta como dois)' : '') + ' — ' + (x.pode ? curto(x.efeito) : x.porque))).join('');
    const campoSel = `<label class="ob-campo"><span>O que entra</span><select class="fi-sel" data-mel="sel">
        <option value="">Escolha a melhoria, o material ou o encanto…</option>
        ${gm ? `<optgroup label="Melhorias">${gm}</optgroup>` : ''}
        ${gmat ? `<optgroup label="Material especial (é uma melhoria)">${gmat}</optgroup>` : ''}
        ${ge ? `<optgroup label="Encantos">${ge}</optgroup>` : ''}
      </select></label>
      ${op.especifico ? '<p class="ob-nota">✨ ' + esc(it.nome) + ' é um item mágico específico: não recebe encanto (Tormenta20, p. 334).</p>' : ''}
      ${!F.enc ? '<p class="ob-nota">Ferramenta e vestuário não recebem encanto nem material especial.</p>' : ''}`;
    const p = est.sel ? planoMelhorar(f, it, est.sel) : null;
    let plano = '';
    if (p) {
      const x = p.x, fonte = x.livro ? x.livro + (x.pag ? ', p. ' + x.pag : '') : '';
      const nM = n => n + (n === 1 ? ' melhoria' : ' melhorias'), nE = n => n + (n === 1 ? ' encanto' : ' encantos');
      const cdPartes = G.cd + ' de ' + G.rot.toLowerCase() + (p.cdMel ? ' + ' + p.cdMel + ' de ' + nM(p.depois.mel) : '') + (p.cdEnc ? ' + ' + p.cdEnc + ' de ' + nE(p.depois.enc) : '');
      const Q = quemFabrica(f, p), pers = periciasDeFabricar(f, p);
      const kPer = est.per && pers.some(o => o.k === est.per) ? est.per : ((pers.find(o => o.bate) || pers.find(o => o.tr) || pers[0] || {}).k || '');
      const travado = !p.pode || x.soGratis || p.destruido;
      plano = `
      <div class="ob-mel-plano">
        <p><strong>${esc(p.tipo === 'mat' ? 'Material especial: ' + p.nome : p.nome)}</strong>${fonte ? ' <small>(' + esc(fonte) + ')</small>' : ''}${x.efeito ? ': ' + esc(x.efeito) : ''}</p>
        ${!p.pode ? '<p class="ob-nota">✖ Não entra: ' + esc(p.porque) + '.</p>' : ''}
        ${p.pode && p.destruido ? '<p class="ob-nota">✖ O item está destruído: pagar ou fabricar espera o 🔧 conserto. O 🎁 ainda anota o que ele já tinha.</p>' : ''}
        ${p.semPreco ? '<p class="ob-nota">A ficha não sabe o preço deste item: soma só a diferença, sem gravar preço.</p>' : ''}
        ${x.confira ? '<p class="ob-nota">⚠ Confira: ' + esc(x.confira.charAt(0).toLowerCase() + x.confira.slice(1)) + '. A ficha não acha este item no catálogo para conferir sozinha.</p>' : ''}
        <p class="ob-de">${p.tipo === 'e' ? 'Encantos ' + p.antes.enc + ' → ' + p.depois.enc + ' (mágico ' + esc(OBJ_MAGICO[p.depois.mag].rot) + ')' : 'Melhorias ' + p.antes.mel + ' → ' + p.depois.mel}
          · preço ${p.semPreco ? '' : tb(p.antes.preco) + ' → ' + tb(p.depois.preco) + ' '}(+${tb(p.diff)}${p.extra ? ', ' + tb(p.extra) + ' do material' : ''})
          · CD de fabricar ${p.cd} (${esc(cdPartes)})</p>
        ${p.meia < 1 ? '<p class="ob-nota">Pacote de munição: o aumento é a metade (Tormenta20, p. 151).</p>' : ''}
        ${p.tipo === 'mat' && x.preco == null ? '<p class="ob-nota">O livro não vende este material' + (x.pecas ? ': a fabricação pede ' + x.pecas + ' peças da criatura' : '') + '. Combine com o mestre.</p>' : ''}
      </div>
      <div class="ob-linha ob-linha--botoes">
        <button type="button" class="ga-btn-principal" data-ob-acao="mel-artesao"${travado ? ' disabled' : ''}>🛠 Artesão: pagar ${tb(p.diff)}</button>
        <button type="button" class="ga-btn-sec" data-ob-acao="mel-gratis"${p.pode ? '' : ' disabled'}>🎁 De graça</button>
      </div>
      <p class="ob-nota">🎁 é o presente do mestre, ou o que o item já tinha e faltava anotar.${x.soGratis ? ' «Usado» não se encomenda: só vem de item de segunda mão (Heróis de Arton, p. 240).' : ''}</p>
      <fieldset class="ob-mel-fab"${travado ? ' disabled' : ''}>
        <legend>🔨 Eu fabrico: ${tb(p.terco)} (um terço) e um teste contra CD ${p.cd}</legend>
        <p class="ob-nota">${esc(Q.txt)}</p>
        <div class="ob-linha">
          <label class="ob-campo"><span>Perícia</span><select class="fi-sel" data-mel="per">${pers.map(o =>
            `<option value="${o.k}"${sel(o.k, kPer)}>${esc(o.rot)} ${sinal(o.v)}${o.tr ? '' : ' (sem treino)'}</option>`).join('')}</select></label>
          <button type="button" class="ga-btn-sec" data-ob-acao="mel-rolar"${kPer ? '' : ' disabled'}>🎲 Rolar e fabricar</button>
        </div>
        <div class="ob-linha">
          <label class="ob-campo ob-campo--num"><span>Ou o resultado que tirou</span>
            <input class="fi-num" type="number" inputmode="numeric" data-mel-res></label>
          <button type="button" class="ga-btn-sec" data-ob-acao="mel-usar">✔ Usar o resultado</button>
        </div>
        <p class="ob-nota">Passou: entra. Falhou: o T$ e o tempo se perdem, como no conserto (p. 121). Falhou por 5 ou mais: o item se estraga (p. 167) e fica ✖ destruído até o 🔧 conserto.${
          p.pm ? ' Encantar sacrifica ' + p.pm + ' PM para sempre: sai do ＋ PM máximo, e volta se você destruir o item (p. 334).' : ''} O livro conta um mês de trabalho para item superior ou mágico (p. 121).</p>
      </fieldset>`;
    }
    const lista = melh.map(n => ['m:' + n, '⚒ ' + n]).concat(ob.mat ? [['mat', '⛏ ' + ob.mat]] : [], E.nomes.map(n => ['e:' + n, '✨ ' + n]));
    const corrigir = lista.length ? `<details class="ob-mao"><summary>Corrigir à mão</summary>
        <ul class="ob-mel-lista">${lista.map(([k, rot]) => `<li><span>${esc(rot)}</span>
          <button type="button" class="fi-mini fi-mini--x" data-ob-acao="mel-tira" data-k="${esc(k)}" aria-label="Tirar ${esc(rot.slice(2))} da lista">✕</button></li>`).join('')}</ul>
        <p class="ob-nota">Tira da lista sem devolver T$ e sem mexer no preço; a linha no texto do item se apaga no ✎. É para desfazer um clique errado.</p>
      </details>` : '';
    return `${tem}
      ${linhaRecado}
      <h3 class="ob-sec">＋ Acrescentar</h3>
      ${campoSel}
      ${plano}
      <h3 class="ob-sec">🧾 O que ele é</h3>
      ${campoGrupo}
      ${corrigir}
      <details class="ob-regras"><summary>As regras, em resumo</summary>
        <p>Só armas, armaduras, escudos, esotéricos, ferramentas e vestuário recebem melhorias: cada uma uma vez, até quatro. O preço e a CD sobem pelo número: +T$ 300, 3.000, 9.000 e 18.000; +5, 10, 15 e 20 na CD (Tormenta20, Tabela 3-7, p. 164).</p>
        <p>No item pronto, paga-se a diferença pelo número novo; quem fabrica paga um terço e faz o teste contra a CD nova, e falhar por 5 ou mais estraga o item. Fabricar item superior pede a habilidade Fabricar Item Superior (p. 167).</p>
        <p>Material especial é uma melhoria, com o preço do material por cima (Tabela 3-9, p. 167; Ameaças de Arton, Tabela 3-4, p. 400).</p>
        <p>Encantos: 1, 2 ou 3 vagas fazem o item mágico menor, médio ou maior (+10, +20 ou +40 em PV e RD); +T$ 18.000, 36.000 e 72.000 e +10, 15 e 20 na CD (Tabela 8-7, p. 334). Alguns contam como dois. Quem encanta sacrifica 1, 2 ou 3 PM para sempre. Item mágico específico não recebe encanto.</p>
        <p>Pacote de munição paga metade do aumento (p. 151). O efeito de cada melhoria e encanto vai para o texto do item: a ficha não soma os números sozinha.</p>
      </details>`;
  }
  //  A aba ⚒ aparece no que recebe melhoria, no item que a ficha não conhece
  //  (para dizer o que ele é) e no que alguém marcou à mão (para desfazer).
  //  A corda e a poção do catálogo ficam só com o 🛡: o livro já respondeu.
  function mostraMelhorar(f, it) {
    const G = grupoMelDe(f, it);
    return !!G && (!!G.id || !!(it.obj && it.obj.grupo) || !G.base);
  }
  //  As duas abas da janela do item.
  function abasObjeto(aba) {
    const b = (k, rot) => `<button type="button" role="tab" id="ob-aba-${k}" class="ob-aba${aba === k ? ' ob-aba--ativa' : ''}" data-ob-aba="${k}"
      aria-selected="${aba === k}" aria-controls="ob-painel" tabindex="${aba === k ? 0 : -1}">${rot}</button>`;
    return `<div class="ob-abas" role="tablist" aria-label="O que fazer com o item">${b('estado', '🛡 Estado')}${b('melhorar', '⚒ Melhorar')}</div>`;
  }
  //  A janela 🛡 de um item (e a ⚒, ideia 30). Relê a ficha a cada clique
  //  (o mestre pode estar com a de um jogador, e o banco troca o objeto da
  //  ficha quando chega).
  function abrirObjeto(f0, itemId, abaInicial) {
    if (!window.GA_abrirModal) return;
    const fid = f0.id;
    const ov = window.GA_abrirModal(`
      <div class="ga-modal-cab"><span data-ob-tit>🛡</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <div class="ob-corpo" data-ob-corpo></div>`);
    const caixa = ov.querySelector('.ga-modal');
    if (caixa) caixa.classList.add('ob-modal');
    const corpo = ov.querySelector('[data-ob-corpo]');
    let recado = '', aba = abaInicial === 'melhorar' ? 'melhorar' : 'estado', esperando = false, pedidos = 0;
    const est = { sel: '', per: '', semTabelas: false };
    //  A página dos jogadores busca as tabelas do 🎁 na primeira vez. Duas
    //  tentativas no máximo: sem o limite, um arquivo que chega quebrado
    //  faria o pintar pedir o pacote de novo para sempre.
    function pedirTabelas() {
      if (esperando || oficinaPronta()) return;
      if (!window.GA_Pacotes || pedidos >= 2) { est.semTabelas = true; return; }
      esperando = true; pedidos++;
      window.GA_Pacotes.depois('oficina', () => { esperando = false; if (aba === 'melhorar') pintar(); });
    }
    const achar = () => {
      const f = fichaAberta();
      const it = f && f.id === fid ? f.inventario.find(x => x.id === itemId) : null;
      return it ? { f, it } : null;
    };
    function pintar(foco) {
      const x = achar();
      if (!x) { if (ov._fechar) ov._fechar(); return; }
      const comMel = mostraMelhorar(x.f, x.it);
      if (!comMel) aba = 'estado';
      if (aba === 'melhorar') pedirTabelas();
      ov.querySelector('[data-ob-tit]').textContent = (aba === 'melhorar' ? '⚒ ' : '🛡 ') + (x.it.nome || 'Item sem nome');
      corpo.innerHTML = (comMel ? abasObjeto(aba) : '') +
        `<div class="ob-painel" id="ob-painel"${comMel ? ' role="tabpanel" aria-labelledby="ob-aba-' + aba + '"' : ''}>` +
        (aba === 'melhorar' ? htmlMelhorar(x.f, x.it, est, recado) : htmlObjeto(x.f, x.it, recado)) + '</div>';
      const el = foco && corpo.querySelector(foco);
      if (el) el.focus();
    }
    function trocarAba(nova) {
      if (nova === aba) return;
      aba = nova; recado = '';
      pintar('[data-ob-aba="' + nova + '"]');
    }
    //  ← → entre as abas, como pede o padrão de abas (WAI-ARIA)
    corpo.addEventListener('keydown', e => {
      const t = e.target.closest && e.target.closest('[data-ob-aba]');
      if (!t || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      trocarAba(t.dataset.obAba === 'estado' ? 'melhorar' : 'estado');
    });
    corpo.addEventListener('change', e => {
      const el = e.target, m = el && el.dataset && el.dataset.mel;
      if (m) { est[m] = el.value; recado = ''; return pintar('[data-mel="' + m + '"]'); }
      const k = el && el.dataset && el.dataset.ob;
      const x = k && achar();
      if (!x) return;
      const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? parseFloat(el.value) : el.value;
      mexerNoObjeto(x.f, x.it, o => {
        if (el.type === 'number' && (el.value === '' || isNaN(v))) delete o[k];
        else if ((k === 'tipo' || k === 'estado' || k === 'mag' || k === 'tam' || k === 'grupo') && !v) delete o[k];
        else o[k] = v;
      }, 'Mudou ' + (x.it.nome || 'o item') + ' (objeto)');
      if (k === 'grupo') est.sel = '';
      recado = '';
      pintar('[data-ob="' + k + '"]');
    });
    corpo.addEventListener('click', e => {
      const t = e.target.closest && e.target.closest('[data-ob-aba]');
      if (t) return trocarAba(t.dataset.obAba);
      const b = e.target.closest && e.target.closest('[data-ob-acao]');
      const x = b && achar();
      if (!x) return;
      const { f, it } = x, o = objetoDe(f, it), nome = it.nome || 'o item', ac = b.dataset.obAcao;
      //  ⚒ melhorar: artesão, de graça, fabricar (rolando ou com o número)
      if (ac.indexOf('mel-') === 0) {
        if (ac === 'mel-tira') {
          const G = grupoMelDe(f, it);
          mexerNoObjeto(f, it, ob => tirarDaLista(ob, G, b.dataset.k || ''), 'Corrigiu as melhorias de ' + nome);
          recado = '✕ Tirado da lista. O preço e o T$ ficaram como estavam.';
          return pintar();
        }
        const p = planoMelhorar(f, it, est.sel);
        if (!p || !p.pode) return pintar();
        let teste = null;
        if (ac === 'mel-usar') {
          const v = parseInt((corpo.querySelector('[data-mel-res]') || {}).value, 10);
          if (!isFinite(v)) { recado = 'Escreva o resultado do teste, ou role.'; return pintar('[data-mel-res]'); }
          teste = { total: v, nat: null };
        }
        if (ac === 'mel-rolar') {
          const pers = periciasDeFabricar(f, p);
          const k = est.per && pers.some(q => q.k === est.per) ? est.per : ((pers.find(q => q.bate) || pers.find(q => q.tr) || pers[0] || {}).k);
          teste = k ? rolarFabricar(f, it, p, k) : null;
          if (!teste) { recado = 'Não deu para rolar aqui. Role na mesa e escreva o resultado.'; return pintar('[data-mel-res]'); }
        }
        const modo = ac === 'mel-artesao' ? 'artesao' : ac === 'mel-gratis' ? 'gratis' : 'fabrico';
        const r = executarMelhorar(f, it, p, modo, teste);
        itemId = r.alvo.id;
        recado = r.recado;
        if (r.res === 'ok') est.sel = '';
        //  o número aparece quando o 🎲 animado para (como no simbionte)
        const espera = ac === 'mel-rolar' && window.GA_DadoAnimado && window.GA_DadoAnimado.duracao ? window.GA_DadoAnimado.duracao() : 0;
        if (espera) { recado = '🎲 …'; pintar(); setTimeout(() => { recado = r.recado; pintar(); }, espera); return; }
        return pintar();
      }
      if (!o) return;
      if (ac === 'dano') {
        const ign = !!(corpo.querySelector('[data-ob-ignora]') || {}).checked;
        const r = danoNoObjeto(o, (corpo.querySelector('[data-ob-dano]') || {}).value, ign);
        if (!r.bruto) { recado = 'Escreva quanto de dano o item levou.'; return pintar('[data-ob-dano]'); }
        const eram = it.qtd || 0;
        if (r.passou) itemId = mexerNoObjeto(f, it, ob => { ob.dano = (ob.dano || 0) + r.passou; }, (r.destruiu ? 'Destruiu ' : 'Dano em ') + nome, { separar: true }).id;
        recado = r.passou
          ? '💥 ' + r.bruto + (ign ? ' (ignora a RD)' : ' − RD ' + o.rd) + ' = ' + r.passou + ' no item. ' + (r.destruiu ? '✖ Destruído.' : 'PV ' + r.pvDepois + ' de ' + o.pvMax + '.') +
            (eram > 1 ? ' Um dos ' + eram + ' foi para uma linha própria.' : '')
          : '🛡 A RD ' + o.rd + ' segurou os ' + r.bruto + ' de dano: nada passou.';
      } else if (ac === 'avariar') {
        const novo = avariarObjeto(o), eram = it.qtd || 0;
        if (!novo) return;
        itemId = mexerNoObjeto(f, it, ob => { ob.estado = novo; }, (novo === 'destruido' ? 'Destruiu ' : 'Avariou ') + nome, { separar: true }).id;
        recado = (novo === 'destruido' ? '✖ Avariado de novo: destruído.' : '⚠ Avariado: ' + efeitoDoEstado(Object.assign({}, o, { estado: 'avariado' })) + '.') +
          (eram > 1 ? ' Um dos ' + eram + ' foi para uma linha própria.' : '');
      } else if (ac === 'conserto-pago' || ac === 'conserto-gratis' || ac === 'conserto-falhou') {
        const c = consertoDe(f, it), falhou = ac === 'conserto-falhou';
        let pg = { pago: 0, faltou: 0 };
        const fica = mexerNoObjeto(f, it, ob => {
          pg = pagarServico(f, '🔧 Conserto de ' + nome + (falhou ? ' (falhou)' : ''), c.custo, ac !== 'conserto-gratis');
          if (!falhou) { delete ob.dano; delete ob.estado; }
        }, (falhou ? 'Tentou consertar ' : 'Consertou ') + nome, { grupos: ['compras', 'tibares'], juntar: !falhou });
        itemId = fica.id;
        recado = (falhou ? '✖ A tentativa falhou.' : '🔧 Consertado.') +
          (ac === 'conserto-gratis' ? ' De graça.' : pg.faltou ? ' ⚠ Não pagou: faltou T$ ' + num(arredonda(pg.faltou)) + '.' : ' T$ ' + num(arredonda(pg.pago)) + ' pagos.') +
          (fica !== it ? ' Voltou para a pilha (×' + fica.qtd + ').' : '');
      } else if (ac === 'confirmar') {
        mexerNoObjeto(f, it, ob => { ob.tipo = o.tipo; }, 'Confirmou o tipo de ' + nome);
        recado = '✔ Confirmado: parecido com ' + o.como + '.';
      }
      pintar();
    });
    pintar();
  }

  // Uma linha "tem conteúdo" quando tem algo que se leia: nome, anotação
  // ou texto. O texto rico pode sobrar só com tags vazias ("<br>"), então
  // conta o que aparece, não o HTML.
  function temConteudo() {
    return Array.prototype.some.call(arguments, v =>
      String(v || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() !== '');
  }

  // Depois de mover, o item que andou continua EMBAIXO DO PONTEIRO — a
  // página rola o tanto que a linha andou — e com o foco do teclado. Sem
  // isso, o segundo clique no mesmo lugar acertava o vizinho, que tinha
  // ido para onde o item estava, e desfazia o primeiro. O ⇈ é a exceção:
  // o item foi para o topo, e é lá que se quer vê-lo.
  //  `acao` é '<prefixo>-sobe' / '-desce' / '-topo', e `filtro` afina a
  //  busca quando a mesma ação existe em mais de uma lista na tela (os
  //  três cartões de resistência, RD e imunidade).
  function seguirItem(acao, i, antes, filtro) {
    if (!secao) return;
    const pre = acao.slice(0, acao.lastIndexOf('-'));
    const q = a => secao.querySelector('[data-acao="' + a + '"][data-i="' + i + '"]' + (filtro || ''));
    const mesmo = q(acao);
    if (!mesmo) return;
    if (acao === pre + '-topo') mesmo.scrollIntoView({ block: 'nearest' });
    else window.scrollBy(0, mesmo.getBoundingClientRect().top - antes);
    // chegou na ponta, o botão apagou: o foco vai para a seta do outro lado
    const foco = !mesmo.disabled ? mesmo : q(acao === pre + '-desce' ? pre + '-sobe' : pre + '-desce');
    if (foco && !foco.disabled) foco.focus({ preventScroll: true });
  }

  //  O LIMITE por extenso: de onde vêm os espaços. Sem nada à mão é a conta
  //  pura do livro; com o «＋ espaços à mão» preenchido, mostra as duas
  //  parcelas, para ninguém esquecer que mexeu no teto.
  function contaCargaMax(f) {
    const F = atr(f, 'for');
    const base = (F >= 0 ? 10 + 2 * F : 10 + F);
    const basePorExtenso = F >= 0
      ? '10 + 2 × ' + F + ' de Força'
      : '10 − ' + Math.abs(F) + ' de Força negativa';
    const x = f.carga.outros || 0, au = autoDe(f, 'carga');
    if (!x && !au.length) return 'Limite: ' + basePorExtenso + ' = ' + base + ' espaços (p. 141).';
    return 'Limite: ' + basePorExtenso + ' = ' + base +
           (x ? (x > 0 ? ' + ' + x : ' − ' + Math.abs(x)) + ' à mão' : '') +
           au.map(y => (y.v > 0 ? ' + ' + y.v : ' − ' + Math.abs(y.v)) + ' (⚡ ' + y.nome + ')').join('') +
           ' = ' + cargaMax(f) + ' espaços.';
  }
  function contaCarga(f) {
    const it = arredonda(cargaItens(f)), mo = cargaMoedas(f);
    const p = [];
    if (it) p.push(it + ' de itens');
    if (mo) p.push(mo + ' das moedas (' + Math.floor(f.tibares) + ' T$ ÷ ' + D.MOEDAS_POR_ESPACO + ')');
    if (!p.length) return 'Nada carregado ainda.';
    const total = p.join(' + ') + ' = ' + cargaUsada(f) + ' espaços';
    return total + (!f.moedasPesam && f.tibares ? ' · a moeda não está pesando' : '');
  }

  // ── OS BLOCOS DE TEXTO ───────────────────────────────────────────
  function caixaRica(f, b) {
    return caixaRicaCampo('blocos.' + b.campo, f.blocos[b.campo], b.dica);
  }
  // A mesma caixa, para qualquer campo da ficha (as anotações do amigo).
  //  `semBarra`: a caixa continua texto rico (Ctrl+B/I, colar formatado),
  //  só sem a fileira de ferramentas — as Complicações pediram (27/11/2026).
  function caixaRicaCampo(campo, html, dica, semBarra) {
    const barra = (!semBarra && window.GA_barraRica) ? window.GA_barraRica() : '';
    return `
      <div class="ga-rich-wrap${barra ? ' ga-rich-wrap--barra' : ''}" data-jog-edita>
        ${barra}
        <div class="fi-texto ga-rich" contenteditable="true" spellcheck="true"
             data-campo="${campo}" data-ph="${esc(dica)}">${rico(html)}</div>
      </div>`;
  }
  //  Raça e origem e Classe e poderes viraram cartões de poder (têm
  //  gavetas, busca e os botões); Anotações continua caixa de texto pura.
  function blocoTextos(f) {
    //  Raça/origem e Classe/poderes já foram desenhados lá em cima (logo
    //  após Ataques); aqui sobra só a caixa de texto pura (📜 Anotações).
    return BLOCOS
      .filter(b => b.campo !== 'racaOrigem' && b.campo !== 'classePoderes')
      .map(b => `<div class="fi-cartao fi-bloco">
           <h2 class="fi-cartao-tit">${b.titulo}</h2>
           ${caixaRica(f, b)}
         </div>`).join('');
  }

  // ═══ SÓ OS NÚMEROS, SEM REDESENHAR ════════════════════════════════
  //  Redesenhar a aba a cada tecla tira o cursor do campo. Então quem
  //  muda de valor é marcado com data-der e reescrito aqui.
  //  ── 🌫 O CLIMA DA FICHA (26/11/2026, TESTE — pedido dele) ─────────
  //  Com uma condição, as BORDAS da tela ganham o tom dela, bem de leve
  //  (cego: esbranquiçado; em chamas: laranja tremendo; envenenado: verde…).
  //  Com pouca vida (≤ 10% do máximo) entra um vermelho que fica mais forte
  //  quanto mais perto do limite de morte. Só desenha: nada muda na conta.
  //  Desliga no painel ⚙ ("Sem clima de condição na ficha"); o "Menos
  //  movimento" para as pulsações. Com várias condições, vale a mais forte
  //  da lista abaixo (a ordem é a do quanto ela muda a cena).
  const CLIMA_ORDEM = [
    ['inconsciente', 'apagado'], ['petrificado', 'pedra'], ['paralisado', 'preso'], ['em-chamas', 'fogo'],
    ['sangrando', 'sangue'], ['cego', 'cego'], ['apavorado', 'pavor'], ['confuso', 'confuso'],
    ['envenenado', 'veneno'], ['doente', 'veneno'], ['enjoado', 'veneno'], ['atordoado', 'atordoado'],
    ['pasmo', 'atordoado'], ['enfeiticado', 'encanto'], ['fascinado', 'fascinio'], ['agarrado', 'preso'],
    ['enredado', 'preso'], ['imovel', 'preso'], ['lento', 'lento'], ['exausto', 'fraqueza'],
    ['debilitado', 'fraqueza'], ['fatigado', 'fraqueza'], ['fraco', 'fraqueza'], ['esmorecido', 'mente'],
    ['frustrado', 'mente'], ['alquebrado', 'mente'], ['ofuscado', 'ofuscado'], ['surdo', 'surdo'],
    ['abalado', 'medo'], ['indefeso', 'guarda'], ['caido', 'chao'], ['desprevenido', 'guarda'],
    ['surpreendido', 'guarda'], ['vulneravel', 'guarda'], ['sobrecarregado', 'chao'],
  ];
  //  As condições que pesam no clima: as marcadas da lista do livro E as que
  //  o jogador ESCREVEU à mão em "✎ Outros" (28/11/2026 — um "Inconsciente"
  //  escrito à mão não acendia nada, nem no 🎯 Controlador do mestre). O
  //  texto vale se tiver o nome da condição como palavra: "inconsciente",
  //  "Em chamas (1d6)", "caído no chão". As sustentadas não contam.
  function condicoesDoClima(f) {
    const tem = {}; (f.condicoes || []).forEach(k => { tem[k] = 1; });
    (f.condicoesLivres || []).forEach(l => {
      if (!l || l.tipo === 'sustentada' || !l.texto) return;
      const s = '-' + chaveCond(l.texto) + '-';
      CLIMA_ORDEM.forEach(([k]) => { if (s.indexOf('-' + k + '-') >= 0) tem[k] = 1; });
    });
    return tem;
  }
  function climaDa(f) {
    const tem = condicoesDoClima(f);
    const achou = CLIMA_ORDEM.find(([k]) => tem[k]);
    return achou ? achou[1] : '';
  }
  //  🌡 POR CONDIÇÃO (28/11/2026, pedido dele): as condições da ficha que têm
  //  desenho na tela, da mais forte para a mais fraca — cada uma com o seu
  //  nível no 🎯 Controlador. `amao`: veio de "✎ Outros", não da lista.
  function climasDaFicha(f) {
    if (!f) return [];
    const tem = condicoesDoClima(f), daLista = {};
    (f.condicoes || []).forEach(k => { daLista[k] = 1; });
    return CLIMA_ORDEM.filter(([k]) => tem[k]).map(([k, clima]) => {
      const c = acharCond(k);
      return { chave: k, clima: clima, nome: c ? c.nome : k, amao: !daLista[k] };
    });
  }
  //  o nível de UMA condição: o dela, se o mestre mexeu; senão o geral da ficha; senão 1
  function nivelDaCond(cfg, chave) {
    if (cfg && cfg.niveis && typeof cfg.niveis[chave] === 'number') return cfg.niveis[chave];
    return cfg && typeof cfg.nivel === 'number' ? cfg.nivel : 1;
  }
  //  O que aparece na tela: a prévia do mestre, se houver; senão a condição
  //  mais forte que NÃO está em 0 (pôr uma em 0 deixa a de baixo aparecer).
  function climaEscolhido(f, cfg) {
    const geral = cfg && typeof cfg.nivel === 'number' ? cfg.nivel : 1;
    if (cfg && cfg.previa) return { clima: cfg.previa, nivel: geral, chave: '' };
    for (const c of climasDaFicha(f)) {
      const n = nivelDaCond(cfg, c.chave);
      if (n > 0) return { clima: c.clima, nivel: n, chave: c.chave };
    }
    return { clima: '', nivel: geral, chave: '' };
  }
  //  0 (nada) a 1 (no limite da morte)
  function dorDa(f) {
    const max = pvMax(f), pv = pvAtual(f) + (f.pv.temp || 0);
    if (!max || f.morto) return f.morto ? 1 : 0;
    if (pv > max * 0.1) return 0;
    if (pv > 0) return 0.22 + 0.18 * (1 - pv / (max * 0.1));
    const lim = limiteMorte(max);
    return Math.min(1, 0.45 + 0.55 * (pv / lim));
  }
  let climaFixo = null;
  //  🌡 intensidade vinda do 🎯 Controlador do mestre (27/11): 0 desliga,
  //  1 é o normal, 4 o extremo; a prévia mostra um clima sem a condição.
  //  POR PERSONAGEM E POR CONDIÇÃO (28/11): fichaId → { nivel, previa, niveis: { chave: n } };
  //  ficha sem entrada vale nível 1 em tudo.
  let climaPorFicha = {};
  function pintarClima(f) {
    let el = document.getElementById('fiClima');
    if (!el) {
      el = document.createElement('div');
      el.id = 'fiClima'; el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<span class="fi-clima-cond"></span><span class="fi-clima-vida"></span>';
      document.body.appendChild(el);
    }
    //  a vitrine (climaDemo) fica presa nesta aba até recarregar
    const esc = climaEscolhido(f, f && climaPorFicha[f.id]);
    const clima = climaFixo ? climaFixo.clima : esc.clima,
          dor = climaFixo ? climaFixo.dor : (f ? dorDa(f) : 0);
    const nv = climaFixo && climaFixo.nivel != null ? climaFixo.nivel : esc.nivel;
    if (clima && nv > 0) el.setAttribute('data-clima', clima); else el.removeAttribute('data-clima');
    el.setAttribute('data-nivel', String(nv));
    el.style.setProperty('--int', String(nv));
    if (!el.querySelector('.fi-clima-extra')) el.insertAdjacentHTML('beforeend', '<span class="fi-clima-extra"><i></i><i></i></span>');
    //  🎬 as camadas do "cinema" (28/11): o filtro da tela toda e o das bordas, por baixo de tudo
    if (!el.querySelector('.fi-clima-cine')) el.insertAdjacentHTML('afterbegin', '<span class="fi-clima-cine"></span><span class="fi-clima-borda"></span>');
    //  🔥 fogo e 😴 olhos fechando se mexem num <canvas> (js/clima-fx.js)
    if (window.GA_ClimaFx) window.GA_ClimaFx.atualizar(el, (clima && nv > 0) ? clima : '', nv);
    el.style.setProperty('--dor', dor.toFixed(2));
    el.classList.toggle('fi-clima--dor', dor > 0);
  }
  function atualizarDerivados() {
    const f = fichaAberta();
    pintarClima(f);
    if (!f || !secao) return;
    const n = nivel(f);
    secao.querySelectorAll('[data-der]').forEach(el => {
      const d = el.dataset.der;
      //  `eco:<campo>` — o MESMO campo da ficha aparecendo em dois lugares da
      //  tela (o «Outros» da carga está no cartão Defesa & Carga e no topo do
      //  🎒 Inventário). Quem está com o foco é quem manda: o outro recebe o
      //  valor novo sem redesenhar, e o cursor de quem digita não se move.
      if (d.slice(0, 4) === 'eco:') {
        if (el === document.activeElement) return;
        const v = valorDoCampo(f, d.slice(4));
        const novo = (v == null) ? '' : String(v);
        if (el.value !== novo) el.value = novo;
        return;
      }
      if (d.slice(0, 3) === 'am:')  { derivadoAmigo(f, el, d); return; }
      //  O valor efetivo de um atributo (base + temporário): acende ao lado
      //  do número quando há temporário, some quando volta a zero.
      if (d.slice(0, 8) === 'atrEfet:') {
        const k = d.slice(8), t = atrTemp(f, k);
        el.hidden = (t === 0);
        el.textContent = '→ ' + atr(f, k);
        const cel = el.closest('.fi-atr');
        if (cel) cel.classList.toggle('fi-atr--temp', t !== 0);
        return;
      }
      //  a fonte de Defesa que soma atributo: o número e a conta dela
      if (d.slice(0, 7) === 'dfonte:' || d.slice(0, 8) === 'dfconta:') {
        const i = +d.slice(d.indexOf(':') + 1), x = (f.defesa.fontes || [])[i];
        if (x) el.textContent = d.slice(0, 7) === 'dfonte:' ? sinal(valorFonteDefesa(f, x).v) : contaFonteDefesa(f, x);
        return;
      }
      if (d.slice(0, 4) === 'per:') { el.textContent = sinal(valorPericia(f, d.slice(4))); return; }
      if (d.slice(0, 4) === 'atq:') { el.textContent = sinal(valorAtaque(f, f.ataques[+d.slice(4)] || {})); return; }
      if (d.slice(0, 7) === 'passos:') {
        const a = f.ataques[+d.slice(7)];
        if (a) {
          el.innerHTML = linhaDePassos(a);
          el.hidden = !passosDe(a.passos);
          el.classList.toggle('fi-atq-passos--aviso', avisoDePassos(a));
        }
        return;
      }
      if (d.slice(0, 3) === 'of:')  { el.textContent = sinal(valorOficio(f, +d.slice(3))); return; }
      if (d.slice(0, 4) === 'inv:') {
        const it = f.inventario[+d.slice(4)];
        if (it) el.textContent = arredonda(it.cada ? (it.espacos || 0) * (it.qtd || 0) : (it.espacos || 0));
        return;
      }
      //  O aviso de aprimoramento de cada magia ("cabe ainda +X PM"): o teto
      //  mudou quando uma fonte do limite foi editada, então recalcula aqui
      //  sem redesenhar a aba (o cursor pode estar na fonte).
      if (d.slice(0, 4) === 'apr:') {
        const m = f.magias[+d.slice(4)];
        if (m) el.innerHTML = contaApr(pmDaMagia(f, m), limiteDaMagia(f, m));
        return;
      }
      if (d === 'nivel')     el.textContent = n;
      if (d === 'patamar')   el.textContent = patamar(n);
      if (d === 'treino')    el.textContent = sinal(treino(n, true));
      if (d === 'pvmax')     el.textContent = pvMax(f);
      if (d === 'pvmorte')   el.textContent = limiteMorte(pvMax(f));
      if (d === 'celpv')     el.textContent = pvAtual(f) + (f.pv.temp || 0);
      if (d === 'celpm')     el.textContent = pmAtual(f) + (f.pm.temp || 0);
      if (d === 'celpvmax')  el.textContent = pvMax(f);
      if (d === 'celpmmax')  el.textContent = pmMax(f);
      if (d === 'pmmax')     el.textContent = pmMax(f);
      if (d === 'defesa')    el.textContent = defesa(f);
      if (d === 'cargamax' || d === 'cargamax2' || d === 'cargamax3') el.textContent = cargaMax(f);
      if (d === 'cargausada' || d === 'cargausada2' || d === 'cargausada3') el.textContent = cargaUsada(f);
      if (d === 'cargaestado' || d === 'cargaestado2') el.textContent = rotuloCarga(f);
      if (d === 'cargabarra') {
        el.style.width = fatiaCarga(f) + '%';
        el.parentElement.classList.toggle('fi-barra-pv--cheia', estadoCarga(f) !== 'ok');
      }
      if (d === 'invconta')  el.innerHTML = contaCarga(f);
      if (d === 'invresumo') { const t = textoResumoMochila(f); el.innerHTML = t; el.hidden = !t; }
      if (d === 'cargamaxconta') el.textContent = contaCargaMax(f);
      if (d === 'cdmag') el.textContent = cdMagias(f);
      if (d.slice(0, 8) === 'cdmagia:') { const mg = f.magias.find(x => x.id === d.slice(8)); if (mg) el.textContent = cdDaMagia(f, mg); }
      if (d.slice(0, 10) === 'tetomagia:') { const mg = f.magias.find(x => x.id === d.slice(10)); if (mg) el.textContent = limiteDaMagia(f, mg); }
      if (d === 'cdhab') el.textContent = cdHabilidades(f);
      if (d === 'desloc')    el.textContent = deslocamento(f);
      if (d === 'desloc2')   el.textContent = f.deslocamento;
      if (d === 'quadrados') el.textContent = quadrados(deslocamento(f));
      if (d === 'desloconta') { el.innerHTML = contaDesloc(f); el.hidden = !contaDesloc(f); }
      if (d === 'deslagora') { const t = linhaDeslocAgora(f); el.innerHTML = t ? '🦶 ' + t : ''; el.hidden = !t; }
      if (d === 'pvconta')   el.innerHTML = contaPv(f);
      if (d === 'defconta')  el.innerHTML = contaDefesa(f);
      if (d === 'penarm') {
        const pen = penalidadeArmadura(f);
        el.hidden = !pen;
        const forte = el.querySelector('strong');
        if (forte) forte.textContent = '−' + pen;
      }
      if (d === 'xpconta')   el.innerHTML = contaXp(f);
      if (d === 'xpbarra')   el.innerHTML = barraXp(f);
      if (d === 'xpsobe')    el.classList.toggle('fi-subir--pronto', !!podeSubirXp(f));
      if (d === 'danoeco')   {
        el.innerHTML = ultimoDano;
        const ecoCaixa = el.closest('.fi-dano-eco');
        if (ecoCaixa) ecoCaixa.hidden = !ultimoDano; else el.hidden = !ultimoDano;
      }
      // os dois medidores: barra, pedaço temporário e o selo ao lado
      if (d === 'pvbarra')     el.style.width = fatia(pvAtual(f), pvMax(f), f.pv.temp) + '%';
      if (d === 'pmbarra')     el.style.width = fatia(pmAtual(f), pmMax(f), f.pm.temp) + '%';
      if (d === 'pvbarratemp') el.style.width = fatia(f.pv.temp, pvMax(f), f.pv.temp) + '%';
      if (d === 'pmbarratemp') el.style.width = fatia(f.pm.temp, pmMax(f), f.pm.temp) + '%';
      if (d === 'pvselo' || d === 'pmselo') {
        const t = f[d.slice(0, 2)].temp || 0;
        el.hidden = !t;
        const forte = el.querySelector('strong');
        if (forte) forte.textContent = t;
      }
      // 🩶 os PV manchados: o pedaço riscado no fim da barra, o selo ao
      // lado do medidor e a conta do teto
      if (d === 'pvbarramancha') el.style.width = fatia(manchado(f), pvMax(f), f.pv.temp) + '%';
      if (d === 'pvmanchaselo') {
        const m = manchado(f);
        el.hidden = !m;
        el.title = 'PV manchados: a cura para no ' + tetoPv(f) + ', e esses pontos só voltam quando a ' +
                   'condição de cada mancha for cumprida';
        const forte = el.querySelector('strong');
        if (forte) forte.textContent = m;
      }
      if (d === 'manchaconta') { el.innerHTML = contaManchas(f); el.hidden = !manchado(f); }
      // ✋ o preço das sustentadas, por turno
      if (d === 'sustconta') { el.innerHTML = contaSustentadas(f); el.hidden = !el.innerHTML; }
    });
    // A marca de "este atributo não é o do livro" acende e apaga junto
    // com o <select>. Fica aqui, e não num render(), porque redesenhar a
    // ficha por causa de uma sigla arrancaria a rolagem pendurada na
    // linha e o cursor de quem estivesse escrevendo ao lado.
    secao.querySelectorAll('[data-livro]').forEach(sel => {
      sel.classList.toggle('fi-sel--trocado', sel.value !== sel.dataset.livro);
    });
    //  Os 🔥 das magias: o total muda quando uma fonte de REDUÇÃO de custo
    //  é editada (ela baixa todas as magias da escola de uma vez). O
    //  pintarCustoPm já sabe recalcular o selo de cada magia no lugar, sem
    //  redesenhar a aba. Só roda quando há redução — ficha sem isso nem entra.
    if (f.pmReducao && (f.pmReducao.fontes || []).length) {
      f.magias.forEach(m => pintarCustoPm(f, chavePmMagia(m)));
    }
    // os campos de PV/PM atuais também mudam sozinhos (dano, cura, ＋/−)
    ['pv', 'pm'].forEach(q => {
      const campo = secao.querySelector('[data-campo="' + q + '.atual"]');
      if (campo && document.activeElement !== campo) {
        campo.value = q === 'pv' ? pvAtual(f) : pmAtual(f);
      }
      const temp = secao.querySelector('[data-campo="' + q + '.temp"]');
      if (temp && document.activeElement !== temp) temp.value = f[q].temp || 0;
    });
    // e o PV atual de cada melhor amigo (o ± e a subida de nível mexem nele)
    f.amigos.forEach(a => {
      const campo = secao.querySelector('[data-campo="amigosPv.' + a.id + '"]');
      if (campo && document.activeElement !== campo) campo.value = pvAmigoAtual(f, a);
    });
    // o botão de ataque não é [data-der] (é botão), mas o valor dele muda
    secao.querySelectorAll('[data-acao="rolar-ataque"]').forEach(b => {
      const a = f.ataques[+b.dataset.i];
      if (a) { const sp = b.querySelector('.fi-atq-num'); if (sp) { sp.textContent = sinal(valorAtaque(f, a)); sp.className = 'fi-atq-num' + brilho(efAtaque(f, a)); } else b.textContent = sinal(valorAtaque(f, a)) + ' 🎲'; }
    });
    secao.querySelectorAll('[data-acao="atq-agil"]').forEach(b => {
      const a = f.ataques[+b.dataset.i], g = a && agilDe(f, a);
      if (!a) return;
      b.classList.toggle('fi-mini--on', !!(g && g.liga)); b.setAttribute('aria-pressed', String(!!(g && g.liga))); b.title = tituloAgil(f, a);
    });
    // e a dica do 💥 Crítico segue o que está escrito no campo "19/×3" —
    // com o dado já andado pelos passos
    secao.querySelectorAll('[data-acao="rolar-critico"]').forEach(b => {
      const a = f.ataques[+b.dataset.i];
      if (a) b.title = tituloCriticoAtq(a, f);
    });
    secao.querySelectorAll('[data-acao="rolar-dano"]').forEach(b => {
      const a = f.ataques[+b.dataset.i];
      if (a) b.title = tituloDano(a, f);
    });
    // o campo de passos acende quando sai do zero, como o atributo trocado
    secao.querySelectorAll('.fi-num--passos').forEach(el => {
      el.classList.toggle('fi-num--andou', (parseInt(el.value, 10) || 0) !== 0);
    });
    secao.querySelectorAll('[data-acao="am-rolar-crit"]').forEach(b => {
      const a = f.amigos[+b.dataset.i], x = a && a.ataques[+b.dataset.j];
      if (x) b.title = tituloCritico(danoAmigo(f, a, x), multiplicadorCritico(x.critico));
    });
  }

  // Os números do melhor amigo: 'am:0:pvmax', 'am:0:per:luta',
  // 'am:1:atq:0'… — o índice é a posição em f.amigos.
  function derivadoAmigo(f, el, d) {
    if (d === 'am:nivel') { el.textContent = nivelDoAmigo(f); return; }
    if (d === 'am:car')   { el.textContent = sinal(atr(f, 'car')); return; }
    const p = d.split(':'), a = f.amigos[+p[1]];
    if (!a) return;
    const x = a.ataques[+p[3]] || {};
    switch (p[2]) {
      case 'pvmax':    el.textContent = pvAmigoMax(f, a); break;
      case 'pvbarra':  el.style.width = porcento(Math.max(0, pvAmigoAtual(f, a)), pvAmigoMax(f, a)) + '%'; break;
      case 'estado':   el.innerHTML = textoEstado(f, a); el.hidden = !el.innerHTML; break;
      case 'pvconta':  el.innerHTML = contaPvAmigo(f, a); break;
      case 'def':      el.textContent = defesaAmigo(f, a); break;
      case 'defconta': el.innerHTML = contaDefAmigo(f, a); break;
      case 'rd':       el.innerHTML = textoRd(f, a); break;
      case 'desloc':   el.textContent = deslocAmigo(a); break;
      case 'quad':     el.textContent = quadrados(deslocAmigo(a)); break;
      case 'per':      el.textContent = sinal(valorPericiaAmigo(f, a, p[3])); break;
      case 'atq':      el.textContent = sinal(valorAtaqueAmigo(f, a, x)); break;
      case 'dano':     el.textContent = danoAmigo(f, a, x) || 'dano'; break;
      case 'passos': {
        const extra = passosDosTruques(a).length;
        el.innerHTML = linhaDePassos(x, extra, fontesDePassos(x, a));
        el.hidden = !(passosDe(x.passos) + extra);
        el.classList.toggle('fi-atq-passos--aviso', avisoDePassos(x, extra));
        break;
      }
      case 'truq':     el.innerHTML = contaTruques(f, a); break;
    }
  }

  // ═══ ESCRITAS ═════════════════════════════════════════════════════
  //  'atributos.for', 'pericias.percepcao.outros', 'ataques.0.dano'…
  //  O par de leitura do gravarCampo: segue o caminho ('carga.outros') e
  //  devolve o valor, ou null se o caminho não existir nesta ficha.
  // Caminha ('carga.outros') até o objeto-pai do último trecho e devolve
  //  {pai, chave}, ou null se o caminho se quebrar. Recusa trechos que
  //  poluiriam o protótipo (__proto__, constructor, prototype) — a mesma
  //  guarda do GA_HistoricoJogo. O percurso usa reduce (não um laço) de
  //  propósito: evita o padrão de poluição que o SAST aponta no for.
  function paiDoCampo(f, caminho) {
    const p = caminho.split('.');
    if (p.some(k => k === '__proto__' || k === 'constructor' || k === 'prototype')) return null;
    const pai = p.slice(0, -1).reduce((alvo, chave) => (alvo ? alvo[chave] : alvo), f);
    return pai ? { pai, chave: p[p.length - 1] } : null;
  }

  function valorDoCampo(f, caminho) {
    const alvo = paiDoCampo(f, caminho);
    if (!alvo) return null;
    const v = alvo.pai[alvo.chave];
    return (v === undefined) ? null : v;
  }

  // ── 🙏 DEVOÇÃO (30/11/2026) — ver js/devocao.js ──────────────────
  function dogmaDaClasse(f) {
    const base = (f.classes || []).map(c => { const k = D.classe(c.classe); return (k && k.de) || c.classe; });
    return ['paladino', 'druida'].find(k => base.indexOf(k) >= 0) || 'sacerdote';
  }
  const devAbertos = {};               // o que está desdobrado é da tela, não da ficha
  function blocoDevocao(f) {
    const V = window.GA_Devocao;
    if (!V || (!f.divindade.trim() && !f.fundamentalista)) return '';
    const d = V.achar(f.divindade), trad = d ? V.tradicao(d.chave, f.dogma, dogmaDaClasse(f)) : '';
    const n = (f.poderes || []).filter(p => p.grupo === 'concedido').length;
    const det = (k, tit, corpo) => `<details data-dev-det="${k}"${devAbertos[f.id + k] ? ' open' : ''}><summary>${tit}</summary><div class="dv-corpo">${corpo}</div></details>`;
    return `<div class="dv-bloco${f.fundamentalista ? ' dv-bloco--fund' : ''}">
        <div class="dv-cab">
          <span>🙏 ${d ? 'Devoto de <strong>' + esc(d.nome) + '</strong> ' + d.icone : esc(f.divindade || 'Sem divindade')}</span>
          <label class="dv-marca"><input type="checkbox" data-dev="fund"${f.fundamentalista ? ' checked' : ''}> ⛓ Fundamentalista</label>
          ${d && f.fundamentalista ? V.select(d, trad, 'data-dev="dogma"') : ''}
        </div>
        ${!d ? '<p class="dv-fonte">O site tem as regras dos 20 deuses maiores do Panteão. Para outra divindade, consulte o livro e anote na ficha.</p>' : ''}
        ${d && f.fundamentalista ? det('f', '⛓ O dogma que segue, a arma e a punição', V.regrasFund(d, trad) +
          '<p class="dv-fonte">Poderes concedidos na ficha: ' + n + '. O adicional se escolhe no cartão de Poderes.</p>') : ''}
        ${d ? det('o', '📜 Crenças e Obrigações &amp; Restrições', V.regras(d) + V.violacao(f.fundamentalista)) : ''}
      </div>`;
  }
  document.addEventListener('toggle', e => {
    const k = e.target && e.target.dataset && e.target.dataset.devDet;
    if (k && e.target.isConnected) devAbertos[dados.aberta + k] = e.target.open;
  }, true);

  function gravarCampo(f, caminho, valor) {
    const raizHistorico = caminho.split('.')[0];
    const camposHistorico = /^(pv|pm)\.(atual|temp)$/.test(caminho) ? [caminho] : ['inventario','condicoes','condicoesLivres'].includes(raizHistorico) ? [raizHistorico] : [];
    const antes = camposHistorico.length ? window.GA_HistoricoJogo?.foto(f, camposHistorico) : null;
    const alvo = paiDoCampo(f, caminho);
    if (!alvo) return;
    alvo.pai[alvo.chave] = valor;
    registrarHistoricoFicha(f, 'Editou ' + caminho, antes);
    sujar(f.id, raizHistorico);      // 'pv', 'pericias', 'inventario'… → sobe só isso
  }

  function registrarHistoricoFicha(f, rotulo, antes) {
    if (antes) window.GA_HistoricoJogo.registrar('ficha:' + (donoDe(f.id) || meuUid || 'local') + ':' + f.id, rotulo, antes, f);
  }

  function aoEntrada(e) {
    const el = e.target;
    if (!el || !el.dataset) return;
    //  A 🔍 barra do cartão de Magias não é campo da ficha: nada é
    //  gravado, nada é redesenhado (redesenhar tiraria o foco do campo a
    //  cada tecla) — só se esconde e se mostra o que já está na tela.
    if (el.dataset.filtro === 'magias') {
      filtroMagias = el.value;
      return aplicarFiltroMagias();
    }
    if (el.dataset.filtro === 'pericias') {
      filtroPericias = el.value;
      return aplicarFiltroPericias();
    }
    if (el.dataset.filtro === 'ataques') {
      filtroAtaques = el.value;
      return aplicarFiltroAtaques();
    }
    if (el.dataset.filtro && el.dataset.filtro.indexOf('pod-') === 0) {
      const campo = el.dataset.filtro.slice(4);
      filtroPoderes[campo] = el.value;
      return aplicarFiltroPoderes(campo);
    }
    //  ⚡ O CUSTO EM PM ESCRITO PELO JOGADOR (29/10/2026). Não passa
    //  pelo caminho de sempre de propósito: lá o campo numérico em
    //  branco vira 0, e aqui 0 é um custo DE VERDADE (há poder que zera
    //  o preço). Em branco quer dizer "o do livro", e isso se guarda
    //  APAGANDO a chave, não gravando zero.
    if (el.dataset.pmcusto) {
      const fc = fichaAberta();
      if (!fc) return;
      const k = el.dataset.pmcusto;
      const bruto = String(el.value).trim();
      if (!fc.pmCustos || typeof fc.pmCustos !== 'object') fc.pmCustos = {};
      if (bruto === '') delete fc.pmCustos[k];
      else fc.pmCustos[k] = Math.max(0, parseInt(bruto, 10) || 0);
      sujar(fc.id, 'pmCustos');
      pintarCustoPm(fc, k);
      return salvar();
    }
    const campo = el.dataset.campo;
    if (!campo) return;
    const f = fichaAberta();
    if (!f) return;

    if (el.classList.contains('ga-rich')) {
      gravarCampo(f, campo, window.GA_limparHtml ? window.GA_limparHtml(el.innerHTML) : el.innerHTML);
      return salvar();
    }
    if (el.type === 'number') {
      const bruto = String(el.value).trim();
      // PV/PM atuais em branco voltam a "cheio" (null); o resto vira 0
      const ehAtual = (campo === 'pv.atual' || campo === 'pm.atual' || campo.indexOf('amigosPv.') === 0);
      const v = bruto === '' ? (ehAtual ? null : 0) : (parseFloat(bruto) || 0);
      gravarCampo(f, campo, v);
      // o amigo cheio é a AUSÊNCIA da chave: o banco apaga null, e a
      // ficha que voltasse dele pareceria outra
      if (v === null && campo.indexOf('amigosPv.') === 0) delete f.amigosPv[campo.slice(9)];
    } else {
      gravarCampo(f, campo, el.value);
    }
    // a arma do amigo escolhida da Tabela 2-1 traz o tipo de dano junto;
    // escreve direto no campo, sem redesenhar (o cursor está no nome)
    const ma = /^amigos\.(\d+)\.ataques\.(\d+)\.nome$/.exec(campo);
    if (ma) {
      const a = f.amigos[+ma[1]], x = a && a.ataques[+ma[2]];
      if (x && tipoDaArma(x)) {
        const t = secao.querySelector('[data-campo="amigos.' + ma[1] + '.ataques.' + ma[2] + '.tipo"]');
        if (t) t.value = x.tipo;
      }
    }
    // o nome do personagem também é o rótulo da aba — esse precisa redesenhar
    if (campo === 'nome') {
      const aba = secao.querySelector('.fi-aba--ativa');
      if (aba) aba.textContent = f.nome || '(sem nome)';
    }
    atualizarDerivados();
    salvar();
  }

  function aoMudar(e) {
    const el = e.target;
    //  ⚡ onde vale um efeito de poder: qual ataque, qual perícia (10/12/2026)
    if (el && el.dataset && el.dataset.autoK) {
      const f = fichaAberta(); if (!f) return;
      const fo = fonteAuto(f, el.dataset.autoK), i = +el.dataset.autoEf;
      if (!fo || !(i >= 0 && i < fo.efs.length)) return;
      const st = gravaAuto(f, fo);
      if (el.value) st.e['i' + i] = el.value; else delete st.e['i' + i];
      sujar(f.id, 'auto'); salvar(); return render();
    }
    if (el && el.dataset && el.dataset.dev) {
      const f = fichaAberta(); if (!f) return;
      if (el.dataset.dev === 'fund') { f.fundamentalista = el.checked; sujar(f.id, 'fundamentalista'); if (el.checked) devAbertos[f.id + 'f'] = true; }
      else { f.dogma = el.value; sujar(f.id, 'dogma'); }
      salvar(); return render();
    }
    //  saiu do campo Divindade: o bloco de devoção acompanha (o texto já foi gravado)
    if (el && el.dataset && el.dataset.campo === 'divindade') setTimeout(() => {
      const a = document.activeElement;
      const f = fichaAberta(), cont = secao && secao.querySelector('.fi-ident-linha:has([data-campo="divindade"])');
      if (!f || !cont) return;
      const velho = cont.parentNode.querySelector('.dv-bloco');
      if (velho && velho.contains(a)) return;
      if (velho) velho.remove();
      cont.insertAdjacentHTML('afterend', blocoDevocao(f));
    }, 0);
    //  Os seletores de Complicação: escolher uma da lista do livro INSERE o
    //  nome + texto na caixa (em vez de digitar). O † marca a comportamental.
    //  Uma caixa é a das complicações normais (Gerais/Classe), a outra é a
    //  das de idade (p. 290, que se acumulam e não têm comportamental).
    if (el && el.dataset && (el.dataset.acao === 'escolher-complicacao' || el.dataset.acao === 'escolher-complicacao-idade')) {
      const idade = el.dataset.acao === 'escolher-complicacao-idade';
      const lista = idade ? (window.GA_COMPLICACOES_IDADE || []) : (window.GA_COMPLICACOES || []);
      const campo = idade ? 'blocos.complicacoesIdade' : 'blocos.complicacoes';
      const f = fichaAberta();
      const c = lista.find(x => x.id === el.value);
      el.value = '';
      if (!f || !c) return;
      const cx = secao && secao.querySelector('[data-campo="' + campo + '"]');
      const atual = cx ? cx.innerHTML : (idade ? (f.blocos.complicacoesIdade || '') : (f.blocos.complicacoes || ''));
      const vazio = !String(atual || '').replace(/<br\s*\/?>/gi, '').replace(/&nbsp;/gi, '').trim();
      const bloco = '<p><strong>' + esc(c.nome) + (c.comportamental ? ' †' : '') + '.</strong> ' + esc(c.texto) + '</p>';
      const novo = vazio ? bloco : (atual + bloco);
      if (idade) f.blocos.complicacoesIdade = novo; else f.blocos.complicacoes = novo;
      sujar(f.id, 'blocos');
      salvar(); return render();
    }
    //  O seletor de campanha (o selo de registro): muda a campanha de uma
    //  ficha — a aberta, no cartão; ou qualquer uma, no Lobby (inclusive as
    //  de fora, movidas na cópia da conta). Um só caminho: moverCampanhaFicha.
    if (el && el.dataset && el.dataset.acao === 'campanha-sel') {
      return moverCampanhaFicha(el.dataset.id, el.value);
    }
    if (!el || !el.dataset || !el.dataset.campo) return;
    const f = fichaAberta();
    if (!f) return;
    if (el.tagName === 'SELECT') {
      const campo = el.dataset.campo;
      //  Trocar de origem zera os benefícios marcados (a lista muda) e
      //  acerta o rótulo de texto livre para o nome da origem.
      if (campo === 'origemEscolha.origem') {
        f.origemEscolha.origem = el.value;
        f.origemEscolha.itens = [];
        const o = origemAtual(f);
        if (o) f.origem = o.nome;
        sujar(f.id, 'origemEscolha'); sujar(f.id, 'origem');
        salvar(); return render();
      }
      //  A troca do atributo-chave do PM: grava e, quando a ficha tem UMA
      //  classe que conjura, leva a CD das magias junto (sincronizarCdComPm).
      //  Com duas, a CD é compartilhada e quem decide é o botão do bloco 🔑.
      if (/^classes\.\d+\.pmAtr$/.test(campo)) {
        gravarCampo(f, campo, el.value);
        sincronizarCdComPm(f);
        salvar(); return render();
      }
      // o tipo do amigo traz um pacote de atributos: sai o do velho e
      // entra o do novo, ANTES de gravar o nome do tipo
      const mt = /^amigos\.(\d+)\.tipo$/.exec(campo);
      if (mt && f.amigos[+mt[1]]) trocarTipo(f.amigos[+mt[1]], f.amigos[+mt[1]].tipo, el.value);
      // trocar pra "ligado a um ataque/item" empurra a etiqueta pra um
      // valor que faz mais sentido — só quando ainda está no padrão
      // ("Mão livre"); se o jogador já escolheu outra, essa fica
      const mm = /^maos\.(\d+)\.modo$/.exec(campo);
      if (mm && f.maos[+mm[1]] && f.maos[+mm[1]].tipo === 'livre') {
        if (el.value === 'ataque') f.maos[+mm[1]].tipo = 'arma-cac';
        else if (el.value === 'item') f.maos[+mm[1]].tipo = 'outro';
      }
      gravarCampo(f, campo, el.value);
      salvar();
      // trocar de classe muda PV, PM e todas as perícias — e o rótulo da
      // conta por extenso; redesenhar é mais honesto que remendar. O
      // mesmo vale para o tipo, o parceiro e o treino do amigo. E pra
      // mão: trocar o "modo" troca o campo de baixo (texto ↔ um dos
      // dois menus ligados).
      //  E para o parceiro: trocar o tipo ou o nível de poder troca o
      //  benefício escrito embaixo da linha, que vem do livro.
      if (campo.indexOf('classes.') === 0 || campo.indexOf('amigos.') === 0 ||
          /^defesa\.fontes\.\d+\.auto\./.test(campo) ||   // o atributo/armadura da fonte automática refaz a linha
          campo.indexOf('treinador.') === 0 || campo.indexOf('maos.') === 0 ||
          /\.itemId$/.test(campo) ||                // 🎒 trocar o item da peça/arma muda a avaria que vale
          campo.indexOf('efeitosEmJogo.') === 0 ||   // trocar o alcance mostra/esconde a perícia e refaz os totais
          /^parceiros\.\d+\.(tipo|nivel)$/.test(campo) ||
          campo === 'tamanho' || campo === 'cdAtributo' || campo === 'pvAtr' ||
          /^magias\.\d+\.(classe|atr)$/.test(campo)) return render();
      atualizarDerivados();
      return;
    }
    if (/^classes\.\d+\.(linhagem|pmAtrDe)$/.test((el.dataset || {}).campo || '')) {
      //  A linhagem e o NOME DA FONTE da troca do atributo-chave do PM são
      //  texto: salvam a cada tecla no aoEntrada, mas só redesenham no
      //  commit (blur), para a conta por extenso passar a mostrar a fonte
      //  sem tirar o cursor de quem ainda está escrevendo.
      const fl = fichaAberta();
      if (!fl) return;
      gravarCampo(fl, el.dataset.campo, el.value);
      salvar();
      return render();
    }
    //  Mudar o NÍVEL de uma classe (input numérico) altera QUAIS habilidades
    //  de classe automáticas já foram alcançadas — e o total de poderes etc.
    //  Isso vai no 'change' (commit), não no 'input': redesenhar a cada tecla
    //  atrapalharia a digitação. (Os números derivados já saem no 'input'.)
    if (el.type === 'number' && /^classes\.\d+\.nivel$/.test(el.dataset.campo || '')) {
      ajustarPontosPorNivel(f);   // o atual de PV/PM acompanha o máximo que subiu
      salvar();
      return render();
    }
    //  Mudar o VALOR de um efeito em jogo com ∑ ligado refaz perícias, ataque
    //  e Defesa — redesenha no commit (no 'input' a conta derivada já corre).
    if (el.type === 'number' && /^efeitosEmJogo\.\d+\.valor$/.test(el.dataset.campo || '')) {
      return render();
    }
  }

  //  O foco entrou num campo de nível de classe: fotografa o PV/PM
  //  máximos de agora, para ajustarPontosPorNivel saber de quanto o
  //  máximo cresceu quando o nível for comitado. Só o nível muda entre o
  //  foco e o commit — trocar de classe, de atributo ou de ＋máximo tira
  //  o foco daqui antes, então a foto nunca mistura duas mudanças.
  function aoFocarCampo(e) {
    const el = e.target;
    if (!el || !el.dataset || !/^classes\.\d+\.nivel$/.test(el.dataset.campo || '')) return;
    const f = fichaAberta();
    maxAoFocarNivel = f ? { id: f.id, pv: pvMax(f), pm: pmMax(f) } : null;
  }

  // ═══ OS BOTÕES DA FICHA, POR ASSUNTO (09/12/2026, decisão 8 da auditoria) ═
  //  Eram 170 `if (acao === …)` numa função só, de 1.375 linhas. Agora cada
  //  assunto tem a sua TABELA: o data-acao do botão aponta para a função que
  //  ele chama. Os corpos são os de antes, movidos sem mudança, e cada
  //  `return` continua encerrando o clique. Toda função recebe (e, btn, acao,
  //  f); a `acao` serve às que atendem mais de um botão (sobe/desce/topo).
  //  · uma chave pode nomear VÁRIAS ações, separadas por espaço;
  //  · terminada em `*`, vale para toda ação com aquele começo (ro-*, am-*);
  //  · nenhuma ação mora em duas tabelas (tests/ficha-botoes.test.cjs confere).
  //  A tabela da BARRA vale sem ficha aberta; as outras só com uma, como na
  //  guarda `if (!f) return` que ficava no meio da corrente de antes.
  function tabelaDeAcoes(defs) {
    const t = { exatas: Object.create(null), prefixos: [] };
    Object.keys(defs).forEach(chave => chave.split(' ').forEach(a => {
      if (a.slice(-1) === '*') t.prefixos.push([a.slice(0, -1), defs[chave]]);
      else t.exatas[a] = defs[chave];
    }));
    return t;
  }
  function acaoNa(t, acao) {
    if (t.exatas[acao]) return t.exatas[acao];
    const p = t.prefixos.find(x => acao.indexOf(x[0]) === 0);
    return p ? p[1] : null;
  }

  //  ── 🗂 A barra de fichas, a mesa e a navegação (valem sem ficha aberta) ──
  const ACOES_BARRA = tabelaDeAcoes({
    'nova'(e, btn, acao, f) {
      //  NASCE SEM CAMPANHA, de propósito (04/11/2026, decisão dele). Antes
      //  ela colava na mesa aberta — e quem criava numa campanha querendo
      //  outra só descobria depois, com a ficha já publicada no lugar errado.
      //  Agora o padrão é previsível: toda ficha nova mora só na conta até
      //  você vinculá-la à campanha — no card «🎲 Campanha» da própria ficha
      //  ou no Lobby (🗂 Minhas fichas). Sem vínculo, ela não entra em mesa
      //  nenhuma (ver o enviar() do ficha-mesa.js: ficha sem `mesa` só vai
      //  para a gaveta da conta).
      //  ⚡ nasce "de agora": os poderes que valem sempre entram ligados
      const nova = normalizar({ nome: '', auto: { ver: 1 } });
      dados.fichas.push(nova);
      abrirFicha(nova.id);
      salvar(); return render();
    },
    //  🎲 Sortear ficha: o gerador (js/ficha-gerador.js) monta uma ficha
    //  inteira ao acaso e a entrega por criarEabrir (abaixo). O módulo é
    //  quem tem a camada de regras (mods raciais, perfis de atributo).
    'sortear'(e, btn, acao, f) {
      //  o gerador sorteia poderes e magias: espera a base (ver esperarRegras)
      if (esperarRegras(() => { if (window.GA_FichaGerador && window.GA_FichaGerador.abrir) window.GA_FichaGerador.abrir(); })) return;
      if (window.GA_FichaGerador && window.GA_FichaGerador.abrir) window.GA_FichaGerador.abrir();
      return;
    },
    //  🖨 a folha de papel (09/12/2026, ideia 14): ver folhaImpressa
    'imprimir'(e, btn, acao, f) { if (prepararImpressao()) window.print(); return; },
    //  Os botões «Vincular» / «Só na conta» / «destravar» do cartão viraram
    //  um seletor só (o selo de registro) — ver selectCampanha e o handler
    //  'campanha-sel' no aoMudar. Vincular = escolher a campanha; "só na
    //  conta" e "sem campanha" são opções do mesmo seletor.
    'tira-ficha-mesa'(e, btn, acao, f) {
      const id = btn.dataset.id, uid = btn.dataset.uid;
      const item = fichasDaMesa().find(x => x.ficha.id === id && x.uid === uid);
      const nome = (item && item.ficha.nome) || 'esta ficha';
      if (!confirm('Remover «' + nome + '» DESTA campanha?\n\nSai só a cópia compartilhada com esta mesa. ' +
          'A ficha continua na conta do jogador — ele pode vinculá-la à campanha certa e ela volta no lugar dela.')) return;
      if (window.GA_FichaMesa && window.GA_FichaMesa.apagar) window.GA_FichaMesa.apagar(id, uid);
      return;
    },
    'mesa-desativar mesa-ativar'(e, btn, acao, f) {
      const id = btn.dataset.id;
      //  o chip muda de lado e a tela se redesenha (agora, e de novo quando o
      //  banco responde): o foco do teclado vai junto com ele
      focoAtiva = { id: id, ate: Date.now() + 2000 };
      if (window.GA_FichasAtivas) window.GA_FichasAtivas.marcar(id, acao === 'mesa-desativar');
      return;
    },
    'abrir'(e, btn, acao, f) {
      abrirFicha(btn.dataset.id);
      salvar(); return render();
    },
    'trazer'(e, btn, acao, f) { return trazerDaGaveta(btn.dataset.id); },
    'trazer-mesa'(e, btn, acao, f) { return trazerDaMesa(btn.dataset.id); },
    'trazer-outra'(e, btn, acao, f) { return trazerDeOutraMesa(btn.dataset.sala, btn.dataset.id); },
    'painel-todas-alterna'(e, btn, acao, f) {
      painelTodasAberto = !painelTodasAberto;
      if (painelTodasAberto && outrasCampanhas === null) carregarOutrasCampanhas();
      return render();
    },
    'painel-todas-atualizar'(e, btn, acao, f) { return carregarOutrasCampanhas(); },
    // a Tabela 3-2 recolhida lembra se está aberta, para um render não a
    // fechar na cara de quem está lendo (o clique vem ANTES de abrir)
    'passos-tabela'(e, btn, acao, f) { tabelaPassosAberta = !(btn.closest('details') || {}).open; return; },
    //  Trocar de aba não redesenha a ficha inteira: só troca o `hidden`
    //  dos painéis e o estado dos botões. Assim nada que estivesse sendo
    //  digitado ou rolado em outro painel se perde, e o resultado da
    //  última rolagem continua pendurado onde estava.
    'aba-ficha'(e, btn, acao, f) {
      const alvo = btn.dataset.aba;
      if (!alvo || alvo === abaAberta) return;
      abaAberta = alvo;
      try { localStorage.setItem(ABA_KEY, alvo); } catch (e) {}
      const cartao = btn.closest('.fi-abas-cartao');
      if (!cartao) return render();
      cartao.querySelectorAll('.fi-abas-btn').forEach(b => {
        const on = b.dataset.aba === alvo;
        b.classList.toggle('fi-abas-btn--ativa', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        b.tabIndex = on ? 0 : -1;
      });
      cartao.querySelectorAll('.fi-abas-painel').forEach(p => {
        p.hidden = (p.id !== 'fiPainel-' + alvo);
      });
      return;
    },
    //  👕 do cartão do simbionte: abre a aba Equipamentos na linha dos vestidos
    'ir-vestidos'(e, btn, acao, f) {
      const aba = document.querySelector('.fi-abas-btn[data-aba="equip"]');
      if (aba) aba.click();
      const linha = document.querySelector('.fi-vestidos');
      if (linha) try { linha.scrollIntoView({ block: 'center' }); } catch (e) {}
      return;
    },
    // o ✕ da pílula: some com a rolagem daqui. A da mesa (o painel
    // 🎲 Rolagens) continua lá — aquela é o histórico de todo mundo
    'fecha-res'(e, btn, acao, f) {
      delete resultados[btn.dataset.slot];
      return pintarResultado(btn.dataset.slot);
    },
  });

  //  ── ⚔ Ataques, mãos, munição e situações especiais ──
  const ACOES_ATAQUES = tabelaDeAcoes({
    'add-ataque'(e, btn, acao, f) { f.ataques.push({ id: novoId(), nome: '', pericia: 'luta', extra: 0, dano: '', passos: 0, critico: '', tipo: '', alcance: '', notas: '', aberto: true, danoExtra: [] }); salvar(); return render(); },
    'add-mao'(e, btn, acao, f) { f.maos.push({ id: novoId(), modo: 'livre', ataqueId: '', itemId: '', nome: '', tipo: 'livre', notas: '', aberto: false }); sujar(f.id, 'maos'); salvar(); return render(); },
    // o ✕ do ataque mora colado no ✎ — no dedo, errar um pelo outro é
    // fácil; a pergunta só aparece se houver algo escrito
    'tira-ataque'(e, btn, acao, f) {
      const a = f.ataques[+btn.dataset.i];
      if (!a) return;
      if (temConteudo(a.nome, a.dano, a.notas) &&
          !confirm('Tirar o ataque "' + (a.nome || 'sem nome') + '"?' +
                   (temConteudo(a.notas) ? '\n\nO texto escrito nele vai junto.' : ''))) return;
      f.ataques.splice(+btn.dataset.i, 1);
      sujar(f.id, 'ataques'); salvar(); return render();
    },
    //  Levar um ataque para cima, para baixo ou para o topo — a mesma
    //  lógica do inventário e dos poderes (pedido dele em 30/09/2026).
    'atq-sobe atq-desce atq-topo'(e, btn, acao, f) {
      const de = +btn.dataset.i;
      const para = acao === 'atq-topo' ? 0 : de + (acao === 'atq-sobe' ? -1 : 1);
      if (!f.ataques[de] || para < 0 || para >= f.ataques.length || para === de) return;
      const [at] = f.ataques.splice(de, 1);
      f.ataques.splice(para, 0, at);
      sujar(f.id, 'ataques'); salvar(); return render();
    },
    // o texto da arma dobra e desdobra, e o estado fica guardado, como o
    // do item do inventário
    'atq-texto'(e, btn, acao, f) {
      const a = f.ataques[+btn.dataset.i];
      if (a) { a.aberto = !a.aberto; sujar(f.id, 'ataques'); salvar(); render(); }
      return;
    },
    // ── O DANO EXTRA CONDICIONAL DE UM ATAQUE ──────────────────────
    'atq-extra-add'(e, btn, acao, f) {
      const a = f.ataques[+btn.dataset.i];
      if (!a) return;
      if (!Array.isArray(a.danoExtra)) a.danoExtra = [];
      a.danoExtra.push({ id: novoId(), dado: '', fonte: '', ativo: false });
      sujar(f.id, 'ataques'); salvar(); return render();
    },
    'atq-extra-tira'(e, btn, acao, f) {
      const a = f.ataques[+btn.dataset.i];
      if (!a || !Array.isArray(a.danoExtra)) return;
      a.danoExtra.splice(+btn.dataset.j, 1);
      sujar(f.id, 'ataques'); salvar(); return render();
    },
    'atq-extra-liga'(_e, btn, acao, f) {
      const a = f.ataques[+btn.dataset.i];
      const e = a && a.danoExtra && a.danoExtra[+btn.dataset.j];
      if (!e) return;
      e.ativo = !e.ativo;
      sujar(f.id, 'ataques'); salvar(); return render();
    },
    'atq-extra-crit'(_e, btn, acao, f) {
      const a = f.ataques[+btn.dataset.i];
      const e = a && a.danoExtra && a.danoExtra[+btn.dataset.j];
      if (!e) return;
      e.critico = !e.critico;
      sujar(f.id, 'ataques'); salvar(); return render();
    },

    // o ✕ da mão mora colado no ✎, igual ao do ataque — e só pergunta
    // se houver nome (de qualquer modo) ou texto escrito
    'tira-mao'(e, btn, acao, f) {
      const m = f.maos[+btn.dataset.i];
      if (!m) return;
      if (temConteudo(nomeDaMao(f, m), m.notas) &&
          !confirm('Tirar esta mão (' + (nomeDaMao(f, m) || 'sem nome') + ')?' +
                   (temConteudo(m.notas) ? '\n\nO texto escrito nela vai junto.' : ''))) return;
      f.maos.splice(+btn.dataset.i, 1);
      sujar(f.id, 'maos'); salvar(); return render();
    },
    'mao-sobe mao-desce mao-topo'(e, btn, acao, f) {
      const de = +btn.dataset.i;
      const para = acao === 'mao-topo' ? 0 : de + (acao === 'mao-sobe' ? -1 : 1);
      if (!f.maos[de] || para < 0 || para >= f.maos.length || para === de) return;
      const [mm] = f.maos.splice(de, 1);
      f.maos.splice(para, 0, mm);
      sujar(f.id, 'maos'); salvar(); return render();
    },
    'mao-texto'(e, btn, acao, f) {
      const m = f.maos[+btn.dataset.i];
      if (m) { m.aberto = !m.aberto; sujar(f.id, 'maos'); salvar(); render(); }
      return;
    },
    'limpa-filtro-ataques'(e, btn, acao, f) {
      filtroAtaques = '';
      const campo = secao.querySelector('[data-filtro="ataques"]');
      if (campo) { campo.value = ''; campo.focus(); }
      return aplicarFiltroAtaques();
    },
    //  ⭐ só favoritos é do MOMENTO (combate): não se guarda nem redesenha,
    //  só alterna e reaplica o filtro. O botão troca de cara pelo render?
    //  Não — para não perder o foco da busca, repinta o próprio botão.
    'so-fav-ataques'(e, btn, acao, f) {
      soFavAtaques = !soFavAtaques;
      btn.classList.toggle('fi-busca-fav--on', soFavAtaques);
      btn.setAttribute('aria-pressed', String(soFavAtaques));
      btn.innerHTML = (soFavAtaques ? '⭐' : '☆') + ' só favoritos';
      btn.title = soFavAtaques ? 'Mostrando só as ⭐ favoritas — clique para ver todas'
        : 'Mostrar só as ⭐ favoritas (para o combate)';
      return aplicarFiltroAtaques();
    },
    //  A estrela SIM mora na ficha (sincroniza entre aparelhos). Marcar
    //  reordena a lista (favoritas no topo), então redesenha.
    //  🤸 Armas Ágeis à mão: o clique inverte o que vale agora
    'atq-agil'(e, btn, acao, f) {
      const a = f.ataques[+btn.dataset.i];
      if (!a) return;
      const g = agilDe(f, a);
      a.agil = !(g && g.liga);
      sujar(f.id, 'ataques'); salvar(); return render();
    },
    'fav-ataque'(e, btn, acao, f) {
      const a = f.ataques[+btn.dataset.i];
      if (!a) return;
      a.fav = !a.fav;
      sujar(f.id, 'ataques'); salvar(); return render();
    },
    'rolar-ataque'(e, btn, acao, f) {
      rolarAtaqueFicha(f, +btn.dataset.i, 'atq:' + btn.dataset.i);
      return;
    },
    //  🏹 munição: o alternador, o acerto à mão e abrir mais um pacote
    'mun-gasta mun-menos mun-mais mun-pacote'(e, btn, acao, f) {
      const a = f.ataques[+btn.dataset.i], it = a && munItem(f, a);
      if (!it) return;
      if (acao === 'mun-gasta') { a.municao.gasta = !a.municao.gasta; sujar(f.id, 'ataques'); salvar(); return render(); }
      if (acao === 'mun-pacote') {
        const p = pacoteFechado(f, it);
        if (!p) return;
        const novo = pacoteDe(p.nome), esp = p.cada === false ? (p.espacos || 0) / (p.qtd || 1) : (p.espacos || 0);
        if (!it.pacote) it.pacote = { n: novo.n, esp: arredonda(esp) };
        //  item que contava por unidade passa a contar no total, como o pacote
        it.cada = false;
        p.qtd -= 1;
        if (p.qtd <= 0) f.inventario.splice(f.inventario.indexOf(p), 1);
        mudarMunicao(f, it, novo.n);
        salvar(); return render();
      }
      mudarMunicao(f, it, acao === 'mun-mais' ? 1 : -1);
      atualizarDerivados(); return salvar();
    },
    'situacao'(e, btn, acao, f) {
      const k = btn.dataset.k;
      if (!TODAS_SIT.some(x => x.k === k)) return;
      f.situacao = f.situacao || {};
      if (f.situacao[k]) delete f.situacao[k]; else f.situacao[k] = true;
      //  camuflagem leve e total não valem juntas
      if (k === 'camLeve' && f.situacao.camLeve) delete f.situacao.camTotal;
      if (k === 'camTotal' && f.situacao.camTotal) delete f.situacao.camLeve;
      if (k === 'miraMembro' && f.situacao.miraMembro) delete f.situacao.miraCabeca;
      if (k === 'miraCabeca' && f.situacao.miraCabeca) delete f.situacao.miraMembro;
      sujar(f.id, 'situacao'); salvar(); return render();
    },
    'situacao-limpar'(e, btn, acao, f) { f.situacao = {}; sujar(f.id, 'situacao'); salvar(); return render(); },
    // O dano sai com o dado já andado pelos passos (Tabela 3-2), e o
    // crítico multiplica ESSE dado: os "dados de dano" da p. 142 são os da
    // arma como ela está agora.
    'rolar-dano'(e, btn, acao, f) {
      const a = f.ataques[+btn.dataset.i];
      if (!a || !a.dano.trim()) return;
      const r = danoDoAtaque(a);
      const ex = danoComExtras(a, f);
      const p = (passosDe(a.passos) && r.ok && !r.semDado) ? ' (' + textoPassos(passosDe(a.passos)) + ')' : '';
      const xa = extraAlvo(f, +btn.dataset.i, 'dano');      // 🗡 com alvo, vai junto
      rolar(exprComPartes(f, a, xa, ex.expr, 0), quem(f) + ' · dano de ' + (a.nome || 'ataque') + setaAlvo(xa) + p + rotuloExtras(a, f),
            'dano:' + btn.dataset.i, 'Dano' + p + (ex.extras.length ? ' +extra' : ''), xa);
      return;
    },
    'rolar-critico'(e, btn, acao, f) {
      const i = +btn.dataset.i, a = f.ataques[i];
      if (!a || !a.dano.trim()) return;
      ultimoAtaque = i;
      const mult = multAtq(f, a) + (regra(f, 'escalando') && (f.situacao || {}).naCabeca ? 1 : 0);
      const r = danoDoAtaque(a);
      const ex = danoComExtras(a, f);
      const p = (passosDe(a.passos) && r.ok && !r.semDado) ? ' (' + textoPassos(passosDe(a.passos)) + ')' : '';
      const xa = extraAlvo(f, i, 'crit', mult);
      rolar(exprComPartes(f, a, xa, danoCriticoExpr(a, mult, f), mult),
            quem(f) + ' · 💥 CRÍTICO ×' + mult + ' de ' + (a.nome || 'ataque') + setaAlvo(xa) + p + rotuloExtras(a, f),
            'crit:' + i, '💥 Crítico ×' + mult + p + (ex.extras.length ? ' +extra' : ''), xa);
      return;
    },
  });

  //  ── ✦ Magias e aprimoramentos ──
  const ACOES_MAGIAS = tabelaDeAcoes({
    // ── MAGIAS ─────────────────────────────────────────────────────
    'add-magia'(e, btn, acao, f) { return abrirBuscaMagia(f); },
    'limpa-filtro-magias'(e, btn, acao, f) {
      filtroMagias = '';
      const campo = secao.querySelector('[data-filtro="magias"]');
      if (campo) { campo.value = ''; campo.focus(); }
      return aplicarFiltroMagias();
    },
    'so-fav-magias'(e, btn, acao, f) {
      soFavMagias = !soFavMagias;
      btn.classList.toggle('fi-busca-fav--on', soFavMagias);
      btn.setAttribute('aria-pressed', String(soFavMagias));
      btn.innerHTML = (soFavMagias ? '⭐' : '☆') + ' só favoritos';
      btn.title = soFavMagias ? 'Mostrando só as ⭐ favoritas — clique para ver todas'
        : 'Mostrar só as ⭐ favoritas (para o combate)';
      return aplicarFiltroMagias();
    },
    'fav-magia'(e, btn, acao, f) {
      const m = f.magias[+btn.dataset.i];
      if (!m) return;
      m.fav = !m.fav;
      sujar(f.id, 'magias'); salvar(); return render();
    },
    // o ✕ da magia mora colado no 🔥 de lançar — pergunta antes
    'tira-magia'(e, btn, acao, f) {
      const m = f.magias[+btn.dataset.i];
      if (!m) return;
      if (!confirm('Tirar ' + (m.nome || 'esta magia') + ' da ficha?' +
                   ((m.apr && m.apr.length) || m.obs ? '\n\nOs aprimoramentos ligados e a sua anotação vão junto.' : ''))) return;
      if (magiasFechadas[m.id]) { delete magiasFechadas[m.id]; guardarFechadas(); }
      f.magias.splice(+btn.dataset.i, 1);
      sujar(f.id, 'magias'); salvar(); return render();
    },
    // recolher e abrir não mexem na ficha: é deste navegador (ver blocoMagias)
    'dobra-magia'(e, btn, acao, f) {
      const m = magiaDoBotao(f, btn);
      if (!m) return;
      alternarFechada(m); return render();
    },
    'dobra-magias'(e, btn, acao, f) {
      // tudo fechado agora → o clique abre tudo; senão, recolhe tudo. Só
      // mexe no que está no estado contrário ao alvo (abrir === estaFechada).
      // E só no que a 🔍 barra deixou à vista: procurar "cura" e clicar em
      // "Abrir todas" abre as de cura, não as oitenta da ficha.
      const lista = magiasVisiveis(f);
      const abrir = lista.every(estaFechada);
      lista.forEach(m => { if (estaFechada(m) === abrir) alternarFechada(m); });
      return render();
    },
    //  🪄 armar / desarmar o poder que amplia a próxima magia (nada é gasto)
    'armar desarmar'(e, btn, acao, f) {
      f.armado = acao === 'armar' ? { nome: String(btn.dataset.n || '').slice(0, 60), modo: btn.dataset.modo === 'area' ? 'area' : 'alcance',
        pm: Math.max(0, Math.min(20, parseInt(btn.dataset.pm, 10) || 0)) } : null;
      sujar(f.id, 'armado'); salvar(); render();
      return;
    },
    'gastar-magia'(e, btn, acao, f) {
      const m = magiaDoBotao(f, btn);
      if (!m) return;
      const p = pmDaMagia(f, m);
      //  🪄 o armado que serve nesta magia sai junto (e desarma)
      const b = daBase(m.mid), amp = b && f.armado ? ampliarOw(f, owDaMagia(m, b)) : null, extraAmp = amp ? f.armado.pm : 0;
      const nomeAmp = amp ? f.armado.nome : '';
      if (amp) { f.armado = null; sujar(f.id, 'armado'); salvar(); }
      // o rótulo diz o que saiu: "Bola de Fogo · com +2 aprimorado"
      if (p.total + extraAmp) aplicarDano(f, 'pm', p.total + extraAmp, m.nome + (p.extra ? ' (aprimorada)' : '') + (nomeAmp ? ' + ' + nomeAmp : ''), 'magia');
      if (amp) render();
      pintarPmLog();
      return;
    },
    'rolar-magia'(e, btn, acao, f) {
      const m = magiaDoBotao(f, btn);
      if (!m) return;
      const dd = dadosDaMagia(m);
      const d = dd.bases[+btn.dataset.b || 0];
      if (!d) return;
      const xa = extraAlvoMagia(f, m, d);       // 🔮 (ideia 23) a magia de um alvo só
      rolar(d.expr + dd.bonus,
            quem(f) + ' · ' + m.nome + (d.rotulo ? ' — ' + d.rotulo : '') + (dd.bonus ? ' (aprimorada)' : '') + setaAlvo(xa),
            'magia:' + m.id, '🎲 ' + m.nome, xa);
      return;
    },
    'owlbear-magia'(e, btn, acao, f) {
      const m = magiaDoBotao(f, btn);
      if (m) mirarNoOwlbear(f, m);
      return;
    },
    // ── APRIMORAMENTOS ─────────────────────────────────────────────
    //  O que começa com "aumenta" ACUMULA (p. 171): o ＋ soma mais uma
    //  vez, e a lista `apr` guarda o índice repetido. O resto é
    //  liga/desliga, como sempre foi.
    'apr'(e, btn, acao, f) {
      const m = f.magias[+btn.dataset.i], k = +btn.dataset.k;
      if (!m) return;
      const a = aprimoramentosDe(m)[k];
      const j = (m.apr || []).indexOf(k);
      if (a && cumulativo(a)) m.apr.push(k);          // mais uma vez
      else if (j >= 0) m.apr.splice(j, 1);
      else m.apr.push(k);
      m.apr.sort((x, y) => x - y);
      sujar(f.id, 'magias');
      salvar(); return render();
    },
    'apr-menos'(e, btn, acao, f) {
      const m = f.magias[+btn.dataset.i], k = +btn.dataset.k;
      if (!m) return;
      const j = (m.apr || []).indexOf(k);
      if (j >= 0) m.apr.splice(j, 1);
      sujar(f.id, 'magias');
      salvar(); return render();
    },
    'apr-limpa'(e, btn, acao, f) {
      const m = f.magias[+btn.dataset.i];
      if (!m || !m.apr.length) return;
      m.apr = [];
      sujar(f.id, 'magias');
      salvar(); return render();
    },
  });

  //  ── 🎒 Inventário e dinheiro ──
  const ACOES_INVENTARIO = tabelaDeAcoes({
    // ── INVENTÁRIO ─────────────────────────────────────────────────
    'add-item'(e, btn, acao, f) {
      const antes = window.GA_HistoricoJogo?.foto(f, ['inventario']);
      f.inventario.push({ id: novoId(), nome: '', qtd: 1, espacos: 1, cada: true, obs: '' });
      registrarHistoricoFicha(f, 'Adicionou item ao inventário', antes);
      sujar(f.id, 'inventario');
      salvar(); return render();
    },
    'catalogo-item'(e, btn, acao, f) { return abrirCatalogoItens(f); },
    // Tirar pergunta antes — "às vezes sem querer eu posso remover um item
    // que eu não queria" (11/09/2026). A linha em branco sai sem pergunta:
    // é quase sempre o ＋ apertado a mais.
    'tira-item'(e, btn, acao, f) {
      const it = f.inventario[+btn.dataset.i];
      if (!it) return;
      if (temConteudo(it.nome, it.obs, it.notas) &&
          !confirm('Tirar "' + (it.nome || 'este item') + '" do inventário?' +
                   (it.notas ? '\n\nO texto escrito nele vai junto.' : ''))) return;
      const antes = window.GA_HistoricoJogo?.foto(f, ['inventario']);
      f.inventario.splice(+btn.dataset.i, 1);
      registrarHistoricoFicha(f, 'Removeu ' + (it.nome || 'item') + ' do inventário', antes);
      sujar(f.id, 'inventario'); salvar(); return render();
    },
    // A ordem: ↑ e ↓ um passo, e ⇈ direto para o topo ("adicionei um
    // item mas eu quero que ele esteja no topo!").
    'inv-sobe inv-desce inv-topo'(e, btn, acao, f) {
      const de = +btn.dataset.i;
      const para = acao === 'inv-topo' ? 0 : de + (acao === 'inv-sobe' ? -1 : 1);
      if (!f.inventario[de] || para < 0 || para >= f.inventario.length || para === de) return;
      const antes = btn.getBoundingClientRect().top;
      const [it] = f.inventario.splice(de, 1);
      f.inventario.splice(para, 0, it);
      sujar(f.id, 'inventario'); salvar(); render();
      seguirItem(acao, para, antes);
      return;
    },
    'inv-menos inv-mais'(e, btn, acao, f) {
      const it = f.inventario[+btn.dataset.i];
      if (!it) return;
      const antes = window.GA_HistoricoJogo?.foto(f, ['inventario']);
      it.qtd = Math.max(0, (it.qtd || 0) + (acao === 'inv-mais' ? 1 : -1));
      espacosDoPacote(it);
      pintarMunicao(f, it);
      registrarHistoricoFicha(f, 'Alterou quantidade de ' + (it.nome || 'item'), antes);
      sujar(f.id, 'inventario');
      const campo = secao.querySelector('[data-campo="inventario.' + btn.dataset.i + '.qtd"]');
      if (campo) campo.value = it.qtd;
      atualizarDerivados(); return salvar();
    },
    'moedas-pesam'(e, btn, acao, f) {
      f.moedasPesam = !f.moedasPesam;
      sujar(f.id, 'moedasPesam');
      salvar(); return render();
    },
    'inv-modo'(e, btn, acao, f) {
      const it = f.inventario[+btn.dataset.i];
      if (it) { it.cada = !it.cada; sujar(f.id, 'inventario'); salvar(); render(); }
      return;
    },
    //  👕 vestir/despir: só a conta dos itens vestidos (p. 141) muda
    'inv-vestido'(e, btn, acao, f) {
      const it = f.inventario[+btn.dataset.i];
      if (it) { it.vestido = !it.vestido; sujar(f.id, 'inventario'); salvar(); render(); }
      return;
    },
    //  🧥 / ✋ (10/12/2026): veste a armadura (ou empunha o escudo) desta
    //  linha na 🛡 Defesa; a que sai guarda os números. Vem da linha da
    //  mochila (data-i) ou do «vestir outra» do cartão da Defesa (data-item).
    'inv-vestir'(e, btn, acao, f) {
      const k = btn.dataset.peca;
      const it = btn.dataset.item ? f.inventario.find(x => x.id === btn.dataset.item) : f.inventario[+btn.dataset.i];
      if (!it || (k !== 'armadura' && k !== 'escudo')) return;
      const antes = window.GA_HistoricoJogo?.foto(f, ['inventario', 'equipDefesa']);
      const r = vestirItem(f, it, k);
      recadoNaMochila(f, recadoVestir(f, it, k, r));
      sujar(f.id, 'inventario'); sujar(f.id, 'equipDefesa');
      registrarHistoricoFicha(f, (k === 'armadura' ? (r.feito === 'tirou' ? 'Tirou ' : 'Vestiu ') : (r.feito === 'tirou' ? 'Largou ' : 'Empunhou ')) + (it.nome || k), antes);
      salvar(); render();
      return;
    },
    //  📖 a descrição do livro entra no começo do texto do item, e ele abre
    'inv-desc'(e, btn, acao, f) {
      const it = f.inventario[+btn.dataset.i];
      if (!it) return;
      const antes = window.GA_HistoricoJogo?.foto(f, ['inventario']);
      if (!porDescricao(it)) return;
      it.aberto = true;
      sujar(f.id, 'inventario');
      registrarHistoricoFicha(f, 'Descrição do livro no texto de ' + (it.nome || 'um item'), antes);
      salvar(); render();
      return;
    },
    'inv-desc-todos'(e, btn, acao, f) {
      const antes = window.GA_HistoricoJogo?.foto(f, ['inventario']);
      const n = f.inventario.filter(it => porDescricao(it)).length;
      if (!n) return;
      recadoNaMochila(f, '📖 A descrição do livro entrou no texto (✎) de ' + n + (n === 1 ? ' item.' : ' itens.'));
      sujar(f.id, 'inventario');
      registrarHistoricoFicha(f, 'Descrição do livro em ' + n + ' itens', antes);
      salvar(); render();
      return;
    },
    // a caixa grande do item: abre e fecha, e o estado fica guardado —
    // quem escreveu sobre a espada quer achar aquilo aberto amanhã
    'item-texto'(e, btn, acao, f) {
      const it = f.inventario[+btn.dataset.i];
      if (it) { it.aberto = !it.aberto; sujar(f.id, 'inventario'); salvar(); render(); }
      return;
    },
    //  🛡 a janela do item como objeto (09/12/2026, ideia 29): da linha da
    //  mochila (data-i) ou do aviso na peça/no ataque (data-item = id)
    'inv-objeto'(e, btn, acao, f) {
      const it = btn.dataset.item ? f.inventario.find(x => x.id === btn.dataset.item) : f.inventario[+btn.dataset.i];
      if (it) abrirObjeto(f, it.id);
      return;
    },
    //  ⚒ a mesma janela, já na aba Melhorar (ideia 30)
    'inv-melhorar'(e, btn, acao, f) {
      const it = f.inventario[+btn.dataset.i];
      if (it) abrirObjeto(f, it.id, 'melhorar');
      return;
    },
  });

  //  ── 🛡 Defesa, aparar e deslocamento ──
  const ACOES_DEFESA = tabelaDeAcoes({
    // ── O QUE APARA O DANO ─────────────────────────────────────────
    'add-apara'(e, btn, acao, f) {
      const c = btn.dataset.campo;
      if (!Array.isArray(f[c])) return;
      f[c].push({ id: novoId(), valor: '', do_: '', obs: '' });
      sujar(f.id, c); salvar(); return render();
    },
    'tira-apara'(e, btn, acao, f) {
      const c = btn.dataset.campo;
      if (!Array.isArray(f[c])) return;
      f[c].splice(+btn.dataset.i, 1);
      sujar(f.id, c); salvar(); return render();
    },
    // ⇈ ↑ ↓ (17/09/2026): "quero que o novo item esteja lá em cima em
    // vez de eu ficar escrevendo tudo para baixo"
    'apara-sobe apara-desce apara-topo'(e, btn, acao, f) {
      const c = btn.dataset.campo;
      if (!Array.isArray(f[c])) return;
      const de = +btn.dataset.i;
      const para = acao === 'apara-topo' ? 0 : de + (acao === 'apara-sobe' ? -1 : 1);
      if (!f[c][de] || para < 0 || para >= f[c].length || para === de) return;
      const antes = btn.getBoundingClientRect().top;
      const [x] = f[c].splice(de, 1);
      f[c].splice(para, 0, x);
      sujar(f.id, c); salvar(); render();
      seguirItem(acao, para, antes, ' [data-campo="' + c + '"]');
      return;
    },

    // ── O QUE MEXE NO DESLOCAMENTO ─────────────────────────────────
    'add-desloc'(e, btn, acao, f) {
      f.deslocMods.push({ id: novoId(), valor: -3, de: '' });
      sujar(f.id, 'deslocMods'); salvar(); return render();
    },
    'tira-desloc'(e, btn, acao, f) {
      f.deslocMods.splice(+btn.dataset.i, 1);
      sujar(f.id, 'deslocMods'); salvar(); return render();
    },

    // ── 🛡 A ARMADURA E O ESCUDO ───────────────────────────────────
    'peca-ativa'(e, btn, acao, f) {
      const k = btn.dataset.peca;
      const p = f.equipDefesa && f.equipDefesa[k];
      if (!p) return;
      p.ativo = !p.ativo;
      sujar(f.id, 'equipDefesa');
      //  🧥 (10/12/2026) a armadura tirada sai dos itens vestidos: o 👕
      //  antigo da linha dela cai junto (vestida, ela conta sozinha)
      if (k === 'armadura' && !p.ativo) {
        const it = itemDaPeca(f, 'armadura');
        if (it && it.vestido) { it.vestido = false; sujar(f.id, 'inventario'); }
      }
      //  🧬 a Armadura do Devorador (Ameaças de Arton p. 62): ativar dói —
      //  "o hospedeiro perde 1d4 pontos de vida devido à dor da transformação"
      if (k === 'armadura' && p.ativo && /^armadura do devorador/.test(semAcento(p.nome || '').trim())) {
        let n = 1 + Math.floor(Math.random() * 4);
        try { if (window.GA_Rolagens) n = window.GA_Rolagens.rolarEPublicar('1d4', quem(f) + ' · Armadura do Devorador (dor da transformação)').total || n; } catch (e) {}
        aplicarDano(f, 'pv', n, 'dor da Armadura do Devorador');
      }
      salvar(); return render();
    },
    'peca-texto'(e, btn, acao, f) {
      const k = btn.dataset.peca;
      const p = f.equipDefesa && f.equipDefesa[k];
      if (!p) return;
      p.aberto = !p.aberto;
      sujar(f.id, 'equipDefesa'); salvar(); return render();
    },

    'add-defesa-fonte'(e, btn, acao, f) {
      f.defesa.fontes.push({ id: novoId(), valor: 0, de: '' });   // começa em 0 (pedido dele, 27/11/2026)
      sujar(f.id, 'defesa'); salvar(); return render();
    },
    'tira-defesa-fonte'(e, btn, acao, f) {
      f.defesa.fontes.splice(+btn.dataset.i, 1);
      sujar(f.id, 'defesa'); salvar(); return render();
    },
    //  ◉ liga/desliga, e os ajustes da fonte que soma atributo (08/12/2026)
    'defesa-fonte-liga defesa-fonte-lim defesa-fonte-temp defesa-fonte-armtudo'(e, btn, acao, f) {
      const x = f.defesa.fontes[+btn.dataset.i];
      if (!x) return;
      if (acao === 'defesa-fonte-liga') x.ativo = !x.ativo;
      else if (!x.auto) return;
      else if (acao === 'defesa-fonte-lim') x.auto.lim = x.auto.lim ? '' : 'nivel';
      else if (acao === 'defesa-fonte-temp') x.auto.temp = !x.auto.temp;
      else x.auto.armTudo = !x.auto.armTudo;
      sujar(f.id, 'defesa'); salvar(); return render();
    },
    'simbionte-peca'(e, btn, acao, f) {
      const s = SIMB_PECA[btn.dataset.pid];
      if (!s) return;
      //  (a peça de antes sai do cartão; o botão avisa no title. Na mochila, nada muda)
      f.equipDefesa[s.k] = { nome: s.nome, defesa: s.defesa, penalidade: s.penalidade, ativo: s.ativo,
        notas: s.notas, aberto: false };
      if (s.pesada) f.equipDefesa[s.k].pesada = true;
      sujar(f.id, 'equipDefesa'); salvar(); return render();
    },
    'peca-pesada'(e, btn, acao, f) {
      const p = f.equipDefesa && f.equipDefesa.armadura;
      if (!p) return;
      const agora = armaduraPesada(f);
      //  voltou a bater com o nome? some a marca à mão (o nome volta a mandar)
      if (pesadaPeloNome(p.nome) === !agora) delete p.pesada; else p.pesada = !agora;
      sujar(f.id, 'equipDefesa'); salvar(); return render();
    },
    'add-defesa-hab'(e, btn, acao, f) {
      const h = DEF_HABS.find(z => z.k === btn.dataset.k);
      if (!h) return;
      f.defesa.fontes.push(novaFonteDeHab(h));
      sujar(f.id, 'defesa'); salvar(); return render();
    },

    // ── ⚙ REGRAS OPCIONAIS DE COMBATE (Heróis de Arton) ────────────
    //  Ligam por ficha e nascem desligadas. Defesa Épica é liga/desliga;
    //  Lesões é um contador (cada lesão, −2 em todo teste de perícia).
    //  Um render() redesenha tudo que elas tocam — Defesa, a conta por
    //  extenso, e cada perícia/ataque (o −2 passa por calcPericia).
    'regra-defesa-epica'(e, btn, acao, f) {
      if (!f.regras) f.regras = {};
      f.regras.defesaEpica = !f.regras.defesaEpica;
      sujar(f.id, 'regras'); salvar(); return render();
    },
  });

  //  ── ✨ Poderes, habilidades fixas, origem e Tormenta ──
  const ACOES_PODERES = tabelaDeAcoes({
    //  🧬 a implantação do simbionte: marcar à mão, ou rolar o teste de Con
    'simb-implante simb-rolar'(e, btn, acao, f) {
      const p = f.poderes[+btn.dataset.i];
      if (!p || !baseSimbionte(p)) return;
      if (acao === 'simb-implante') { marcarImplante(f, p, btn.dataset.v); salvar(); return render(); }
      const cd = cdImplante(f, p);
      const r = rolar(d20(atr(f, 'con')), quem(f) + ' · implantar ' + p.nome + ' (Constituição, CD ' + cd + ')', 'simb:' + p.id, 'Con');
      if (!r) return;
      //  20 natural sempre passa e 1 natural sempre falha (p. 221)
      const nat = ((r.dados || []).find(d => d.lados === 20) || { rolls: [] }).rolls[0];
      marcarImplante(f, p, nat === 20 || (nat !== 1 && r.total >= cd) ? 'ok' : 'falhou');
      salvar();
      //  o número aparece no pill quando o 🎲 animado para; o cartão muda junto
      const espera = window.GA_DadoAnimado && window.GA_DadoAnimado.duracao ? window.GA_DadoAnimado.duracao() : 0;
      if (espera) setTimeout(render, espera); else render();
      return;
    },

    // ── PODERES ────────────────────────────────────────────────────
    'add-poder'(e, btn, acao, f) { return abrirBuscaPoder(f, btn.dataset.bloco); },
    'escrever-poder'(e, btn, acao, f) { return escreverPoder(f, undefined, btn.dataset.bloco); },
    'editar-poder'(e, btn, acao, f) { return escreverPoder(f, +btn.dataset.i); },
    'tira-poder'(e, btn, acao, f) {
      const p = f.poderes[+btn.dataset.i];
      if (!p) return;
      if (!confirm('Tirar ' + (p.nome || 'este poder') + ' da ficha?' +
                   (p.obs ? '\n\nA sua anotação vai junto.' : ''))) return;
      if (poderesFechados[p.id]) { delete poderesFechados[p.id]; guardarPodFechados(); }
      f.poderes.splice(+btn.dataset.i, 1);
      sujar(f.id, 'poderes'); salvar(); return render();
    },
    //  ⇈ ↑ ↓ do poder: andam DENTRO da gaveta em que o cartão está —
    //  o grupo, e nos de classe a classe. A lista guardada é uma só e
    //  intercalada, então o vizinho da tela quase nunca é o vizinho de
    //  índice: quem manda é a ordem desenhada.
    'pod-sobe pod-desce pod-topo'(e, btn, acao, f) {
      const de = +btn.dataset.i;
      const p = f.poderes[de];
      if (!p) return;
      const irmaos = [];
      f.poderes.forEach((x, k) => {
        if (x.grupo !== p.grupo) return;
        if (p.grupo === 'classe' && (x.classe || '') !== (p.classe || '')) return;
        if (p.grupo === 'distincao' && (x.distincao || '') !== (p.distincao || '')) return;
        irmaos.push(k);
      });
      const pos = irmaos.indexOf(de);
      const alvo = acao === 'pod-topo' ? 0 : pos + (acao === 'pod-sobe' ? -1 : 1);
      if (alvo < 0 || alvo >= irmaos.length || alvo === pos) return;
      const antes = btn.getBoundingClientRect().top;
      const [x] = f.poderes.splice(de, 1);
      f.poderes.splice(irmaos[alvo], 0, x);
      sujar(f.id, 'poderes'); salvar(); render();
      seguirItem(acao, irmaos[alvo], antes);
      return;
    },
    //  ⇈ ↑ ↓ da GAVETA (22/09/2026, escopada por cartão em 23/09): a
    //  gaveta sobe ou desce DENTRO do cartão dela. Reordena as gavetas
    //  daquele cartão e reescreve a ordem global preservando as do outro
    //  cartão no lugar — onde havia uma gaveta deste cartão, entra a
    //  próxima da nova ordem.
    'podgrp-sobe podgrp-desce podgrp-topo'(e, btn, acao, f) {
      const campo = btn.dataset.bloco;
      const doBloco = gavetasDoBloco(f, campo).map(g => g.chave);
      const de = doBloco.indexOf(btn.dataset.k || '');
      if (de < 0) return;
      const para = acao === 'podgrp-topo' ? 0 : de + (acao === 'podgrp-sobe' ? -1 : 1);
      if (para < 0 || para >= doBloco.length || para === de) return;
      const antes = btn.getBoundingClientRect().top;
      const [k] = doBloco.splice(de, 1);
      doBloco.splice(para, 0, k);
      const todas = gavetasDePoder(f).map(g => g.chave);
      let j = 0;
      f.poderesOrdem = todas.map(ch => blocoDaGaveta(ch) === campo ? doBloco[j++] : ch);
      sujar(f.id, 'poderesOrdem'); salvar(); render();
      seguirItem(acao, para, antes, '[data-k="' + k + '"]');
      return;
    },
    'pod-ordem-livro'(e, btn, acao, f) {
      const campo = btn.dataset.bloco;
      const antes = f.poderesOrdem || [];
      const nova = antes.filter(k => blocoDaGaveta(k) !== campo);
      if (nova.length === antes.length) return;
      f.poderesOrdem = nova;
      sujar(f.id, 'poderesOrdem'); salvar(); return render();
    },
    // o 🩸: este poder conta como um poder da Tormenta sem ser um
    'poder-conta'(e, btn, acao, f) {
      const p = f.poderes[+btn.dataset.i];
      if (!p) return;
      p.contaTormenta = !p.contaTormenta;
      sujar(f.id, 'poderes'); salvar(); return render();
    },
    // o que conta como poder da Tormenta e não é poder nenhum
    'tormenta-conta'(e, btn, acao, f) {
      const d = parseInt(btn.dataset.delta, 10) || 0;
      f.tormentaConta = Math.max(0, (f.tormentaConta || 0) + d);
      sujar(f.id, 'tormentaConta'); salvar(); return render();
    },
    // recolher e abrir não mexem na ficha: é deste navegador
    'dobra-poder'(e, btn, acao, f) {
      const p = f.poderes[+btn.dataset.i];
      if (!p) return;
      if (poderesFechados[p.id]) delete poderesFechados[p.id]; else poderesFechados[p.id] = 1;
      guardarPodFechados(); return render();
    },
    'dobra-poderes'(e, btn, acao, f) {
      const meus = poderesDoBloco(f, btn.dataset.bloco);
      const abrir = meus.every(p => poderesFechados[p.id]);
      meus.forEach(p => { if (abrir) delete poderesFechados[p.id]; else poderesFechados[p.id] = 1; });
      guardarPodFechados(); return render();
    },
    'dobra-fixa'(e, btn, acao, f) {
      const k = btn.dataset.k;
      if (!k) return;
      if (poderesFechados[k]) delete poderesFechados[k]; else poderesFechados[k] = 1;
      guardarPodFechados(); return render();
    },
    //  Tirar uma habilidade de classe: se foi acrescentada à mão, some da
    //  lista de extras; se vem automática, entra na lista de removidas
    //  (some da ficha, mas fica um ↺ para devolver). Poderes que TIRAM
    //  habilidade de classe (Cavaleiro Bandido) usam este ✕.
    'tira-fixa'(e, btn, acao, f) {
      const k = btn.dataset.k;
      if (!k) return;
      const pf = partesFixa(k);
      if (fixaNasExtras(f, pf.classe, pf.nome)) {
        f.fixasExtras = f.fixasExtras.filter(x => !(x.classe === pf.classe && x.nome === pf.nome));
        sujar(f.id, 'fixasExtras');
      } else {
        if (!Array.isArray(f.fixasRemovidas)) f.fixasRemovidas = [];
        if (f.fixasRemovidas.indexOf(k) < 0) f.fixasRemovidas.push(k);
        sujar(f.id, 'fixasRemovidas');
      }
      salvar(); return render();
    },
    //  Devolver uma automática que fora removida.
    'devolve-fixa'(e, btn, acao, f) {
      const k = btn.dataset.k;
      if (!k) return;
      f.fixasRemovidas = (f.fixasRemovidas || []).filter(x => x !== k);
      sujar(f.id, 'fixasRemovidas'); salvar(); return render();
    },

    // ── ORIGEM: marcar/desmarcar um benefício (trava no limite) ─────
    'origem-benef'(e, btn, acao, f) {
      const o = origemAtual(f);
      if (!o) return;
      const nome = btn.dataset.nome, tipo = btn.dataset.tipo;
      if (!nome) return;
      const itens = f.origemEscolha.itens || (f.origemEscolha.itens = []);
      const i = itens.findIndex(x => x.nome === nome);
      if (i >= 0) itens.splice(i, 1);
      else {
        if (itens.length >= (o.escolher || 2)) return;   // cheio: desmarque um antes
        itens.push({ nome: nome, tipo: tipo });
      }
      sujar(f.id, 'origemEscolha'); salvar(); return render();
    },
    //  "aplicar": escreve o benefício escolhido na ficha de verdade —
    //  marca o treino da perícia (ou cria a linha de Ofício) e empurra o
    //  cartão do poder. Daí para a frente é treino e poder como qualquer
    //  outro: desmarca na lista, tira no ✕ do cartão.
    'origem-aplicar'(e, btn, acao, f) {
      const nome = btn.dataset.nome, tipo = btn.dataset.tipo;
      if (!nome) return;
      const fez = aplicarBenefOrigem(f, nome, tipo);
      if (!fez) return;
      salvar();
      //  O leitor de tela precisa ouvir o que mudou: o botão some (vira
      //  "✓ treinada") e a mudança acontece longe daqui, na lista de
      //  perícias ou no bloco de poderes.
      if (window.GA_anunciar) window.GA_anunciar(fez);
      return render();
    },
    //  Abre/fecha o card de uma distinção inteira (padrão: fechado).
    'dobra-distgrp'(e, btn, acao, f) {
      const k = btn.dataset.k;
      if (!k) return;
      if (poderesFechados[k]) delete poderesFechados[k]; else poderesFechados[k] = 1;
      guardarPodFechados(); return render();
    },
    //  Poderes: cada cartão (racaOrigem/classePoderes) tem busca e ⭐ só
    //  favoritos próprios — o campo vem no fim da ação.
    'limpa-filtro-pod-*'(e, btn, acao, f) {
      const campo = acao.slice('limpa-filtro-pod-'.length);
      filtroPoderes[campo] = '';
      const campoEl = secao.querySelector('[data-filtro="pod-' + campo + '"]');
      if (campoEl) { campoEl.value = ''; campoEl.focus(); }
      return aplicarFiltroPoderes(campo);
    },
    'so-fav-pod-*'(e, btn, acao, f) {
      const campo = acao.slice('so-fav-pod-'.length);
      soFavPoderes[campo] = !soFavPoderes[campo];
      const on = soFavPoderes[campo];
      btn.classList.toggle('fi-busca-fav--on', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.innerHTML = (on ? '⭐' : '☆') + ' só favoritos';
      btn.title = on ? 'Mostrando só os ⭐ favoritos — clique para ver todos'
        : 'Mostrar só os ⭐ favoritos (para o combate)';
      return aplicarFiltroPoderes(campo);
    },
    'fav-poder'(e, btn, acao, f) {
      const p = f.poderes[+btn.dataset.i];
      if (!p) return;
      p.fav = !p.fav;
      sujar(f.id, 'poderes'); salvar(); return render();
    },
    'poder-magica'(e, btn, acao, f) {
      const p = f.poderes[+btn.dataset.i];
      if (!p) return;
      if (p.magicaMao) p.magicaMao = '';
      else {
        const b = daBasePoder(p.pid);
        const livro = b ? !!b.magica : !!p.magica;
        p.magicaMao = livro ? 'nao' : 'sim';
      }
      sujar(f.id, 'poderes'); salvar(); return render();
    },
    //  ⚡ (10/12/2026) liga e desliga um efeito de poder que soma sozinho
    'auto-liga'(e, btn, acao, f) {
      const fo = fonteAuto(f, btn.dataset.k), i = +btn.dataset.ef;
      if (!fo || !(i >= 0 && i < fo.efs.length)) return;
      const st = gravaAuto(f, fo);
      st.l = st.l.slice(0, i) + (st.l.charAt(i) === '1' ? '0' : '1') + st.l.slice(i + 1);
      sujar(f.id, 'auto'); salvar(); return render();
    },
    //  a faixa da ficha de antes: «Ligar» deixa o padrão de agora valer
    //  para o que não foi mexido; «Deixar» grava tudo desligado primeiro
    'auto-ver-liga auto-ver-deixa'(e, btn, acao, f) {
      if (acao === 'auto-ver-deixa') fontesAuto(f).forEach(fo => { if (!estadoAuto(f, fo.chave)) gravaAuto(f, fo); });
      f.auto = Object.assign({ f: {} }, f.auto, { ver: 1 });
      sujar(f.id, 'auto'); salvar(); return render();
    },
  });

  //  ── ⚡ Condições, efeitos em jogo, combate e regras opcionais ──
  const ACOES_CONDICOES = tabelaDeAcoes({
    // ⚡ O que está me afetando agora: efeitos em jogo
    'add-efeito'(e, btn, acao, f) {
      if (!f || !Array.isArray(f.efeitosEmJogo)) return;
      f.efeitosEmJogo.push({ id: novoId(), fonte: '', valor: 0, alcance: 'tudo', pericia: '', duracao: 'cena', somar: false, ativo: true });
      sujar(f.id, 'efeitosEmJogo'); salvar(); return render();
    },
    'tira-efeito'(e, btn, acao, f) {
      if (!f || !Array.isArray(f.efeitosEmJogo)) return;
      f.efeitosEmJogo.splice(+btn.dataset.i, 1);
      sujar(f.id, 'efeitosEmJogo'); salvar(); return render();
    },
    'efeito-ativo efeito-somar'(e, btn, acao, f) {
      if (!f || !Array.isArray(f.efeitosEmJogo)) return;
      const ef = f.efeitosEmJogo[+btn.dataset.i];
      if (!ef) return;
      if (acao === 'efeito-ativo') ef.ativo = !ef.ativo; else ef.somar = !ef.somar;
      sujar(f.id, 'efeitosEmJogo'); salvar(); return render();
    },
    //  O ＋ de uma perícia: cria, no painel ⚡, um efeito já mirado nela
    //  (alcance «uma perícia», ∑ ligado) e abre o cursor na fonte. É o
    //  atalho de «bônus temporário por perícia» — mora no painel central,
    //  onde a conta pode somar e o breakdown mostra a origem.
    'efeito-pericia'(e, btn, acao, f) {
      if (!f || !Array.isArray(f.efeitosEmJogo)) return;
      f.efeitosEmJogo.push({ id: novoId(), fonte: '', valor: 0, alcance: 'pericia',
        pericia: btn.dataset.p || '', duracao: 'cena', somar: true, ativo: true });
      sujar(f.id, 'efeitosEmJogo'); salvar();
      focarEfeitoNovo = true;          // o render foca a fonte do novo efeito
      return render();
    },
    //  🧹 O fim da luta: tira de uma vez os efeitos de duração «Cena».
    'limpar-cena'(e, btn, acao, f) {
      if (!f || !Array.isArray(f.efeitosEmJogo)) return;
      const n = f.efeitosEmJogo.filter(ef => ef.duracao === 'cena').length;
      if (!n) return;
      if (!confirm('Tirar ' + (n === 1 ? 'o efeito de «Cena»' : 'os ' + n + ' efeitos de «Cena»') +
        '?\n\nSaem da lista. Os de 1 dia, rodadas e permanente ficam.')) return;
      f.efeitosEmJogo = f.efeitosEmJogo.filter(ef => ef.duracao !== 'cena');
      sujar(f.id, 'efeitosEmJogo'); salvar(); return render();
    },
    'ro-*'(e, btn, acao, f) { return acaoRegra(acao, btn, f); },
    'cond-auto'(e, btn, acao, f) {
      if (!f.regras) f.regras = {};
      f.regras.condAuto = !f.regras.condAuto;
      sujar(f.id, 'regras'); salvar(); return render();
    },
    'lesao-mais lesao-menos'(e, btn, acao, f) {
      if (!f.regras) f.regras = {};
      const d = acao === 'lesao-mais' ? 1 : -1;
      f.regras.lesoes = Math.max(0, (f.regras.lesoes || 0) + d);
      sujar(f.id, 'regras'); salvar(); return render();
    },

    // ── CONDIÇÕES ──────────────────────────────────────────────────
    'add-condicao'(e, btn, acao, f) { return abrirBuscaCondicao(f); },
    'tira-condicao'(e, btn, acao, f) {
      const antes = window.GA_HistoricoJogo?.foto(f, ['condicoes']);
      f.condicoes.splice(+btn.dataset.i, 1);
      registrarHistoricoFicha(f, 'Removeu uma condição', antes);
      sujar(f.id, 'condicoes'); salvar(); return render();
    },
    // "a menos que especificado o contrário, condições terminam no fim
    // da cena" (p. 394) — o botão é esse fim de cena, de uma vez. As
    // escritas saem junto: a sustentada acaba quando ninguém mais paga
    // o PM, e é no fim da cena que isso acontece.
    'limpa-condicoes'(e, btn, acao, f) {
      const quantas = f.condicoes.length + condLivres(f).length;
      if (!quantas) return;
      if (!confirm('Tirar as ' + quantas + ' condições desta ficha?\n\n' +
                   'É o que acontece no fim da cena — mas as que duram mais que ela saem junto, ' +
                   'e o que você escreveu nas linhas ✋ e ✎ vai junto também.')) return;
      const antes = window.GA_HistoricoJogo?.foto(f, ['condicoes', 'condicoesLivres']);
      largarNoMapa(f, f.condicoesLivres);   // ✋ as sustentadas do Owlbear saem do mapa junto
      f.condicoes = [];
      f.condicoesLivres = [];
      registrarHistoricoFicha(f, 'Encerrou as condições', antes);
      sujar(f.id, 'condicoes'); sujar(f.id, 'condicoesLivres'); salvar(); return render();
    },
    // ── AS DUAS CAIXAS ESCRITAS: ✋ Sustentada e ✎ Outros ──────────
    'add-livre'(e, btn, acao, f) {
      const antes = window.GA_HistoricoJogo?.foto(f, ['condicoesLivres']);
      f.condicoesLivres.push({
        id: novoId(),
        tipo: btn.dataset.tipo === 'sustentada' ? 'sustentada' : 'outros',
        texto: '', magia: false,
      });
      registrarHistoricoFicha(f, 'Adicionou uma condição livre', antes);
      sujar(f.id, 'condicoesLivres'); salvar(); return render();
    },
    'tira-livre'(e, btn, acao, f) {
      const c = f.condicoesLivres[+btn.dataset.i];
      if (!c) return;
      if (temConteudo(c.texto) &&
          !confirm('Tirar esta linha' + (c.tipo === 'sustentada' ? ' de sustentada' : '') + '?\n\n' +
                   '"' + c.texto + '"')) return;
      const antes = window.GA_HistoricoJogo?.foto(f, ['condicoesLivres']);
      f.condicoesLivres.splice(+btn.dataset.i, 1);
      largarNoMapa(f, [c]);   // ✋ a sustentada lançada pelo 🎯: a área sai do mapa
      registrarHistoricoFicha(f, 'Removeu uma condição livre', antes);
      sujar(f.id, 'condicoesLivres'); salvar(); return render();
    },
    // o ✦: esta sustentada é uma MAGIA — "apenas uma magia sustentada
    // por vez" (p. 227), e a conta avisa quando passa de uma
    'livre-magia'(e, btn, acao, f) {
      const c = f.condicoesLivres[+btn.dataset.i];
      if (!c) return;
      c.magia = !c.magia;
      sujar(f.id, 'condicoesLivres'); salvar(); return render();
    },
    'livre-tipoturno'(e, btn, acao, f) {
      const c = f.condicoesLivres[+btn.dataset.i];
      if (!c) return;
      c.porTurnoTipo = c.porTurnoTipo === 'cura' ? 'dano' : 'cura';
      sujar(f.id, 'condicoesLivres'); salvar(); return render();
    },

    // ── ESTADO DE COMBATE ──────────────────────────────────────────
    'combate-entrar'(e, btn, acao, f) {
      f.combate = { ativo: true, snap: snapshotCombate(f) };
      sujar(f.id, 'combate'); salvar(); return render();
    },
    'combate-sair'(e, btn, acao, f) {
      if (!confirm('Sair do combate devolve atributos, perícias, ofícios, defesa e deslocamento ao ' +
                   'que eram antes da luta. O PV e o PM gastos continuam gastos. Sair?')) return;
      restaurarCombate(f);
      f.combate = { ativo: false, snap: null };
      // vários grupos podem ter voltado — sobe todos os que o snap mexe
      ['atributos', 'defesa', 'pericias', 'oficios', 'deslocamento', 'deslocMods',
       'cdMagiaOutros', 'cdHabOutros', 'combate'].forEach(g => sujar(f.id, g));
      salvar(); return render();
    },
    //  Fora de combate (morto/inconsciente): só liga/desliga o `morto`; o
    //  iniciativa.js é quem o deixa de fora das novas montagens.
    'morto-toggle'(e, btn, acao, f) {
      f.morto = !f.morto;
      sujar(f.id, 'morto'); salvar(); return render();
    },
    //  Zerar os atributos temporários de uma vez (fim do efeito/combate).
    'limpar-temp-atr'(e, btn, acao, f) {
      if (!temTemp(f)) return;
      D.ATRIBUTOS.forEach(a => { f.atributosTemp[a.chave] = 0; });
      sujar(f.id, 'atributosTemp');
      salvar(); return render();
    },
    //  🔆 EFEITOS EM ÁREA — a autoria e a sincronização moram no
    //  js/efeitos-area.js; aqui só se abre a oficina e se encerra um efeito.
    'efeito-criar'(e, btn, acao, f) {
      if (window.GA_EfeitosArea) window.GA_EfeitosArea.abrirCriar(f);
      return;
    },
    'efeito-remover'(e, btn, acao, f) {
      if (window.GA_EfeitosArea) window.GA_EfeitosArea.remover(btn.dataset.id);
      return;   // o aoMudar do módulo redesenha quando o banco confirmar
    },
    //  ⚡ PUXAR um efeito de área (🔆, do mestre) para o painel «O que está
    //  me afetando agora». Nasce como LEMBRETE (somar:false) — a ficha
    //  mostra, não aplica; o jogador escreve de quanto é e liga o ∑. Guarda
    //  o `deArea` para o card do mestre virar "⚡ no painel" e não duplicar.
    'efeito-puxar'(_e, btn, acao, f) {
      if (!f || !Array.isArray(f.efeitosEmJogo)) return;
      const e = efeitosDaFicha(f).find(x => x.id === btn.dataset.id);
      if (!e) return;
      if (f.efeitosEmJogo.some(x => x.deArea === e.id)) return;   // já puxado
      //  a área do 🦉 mapa traz o NÚMERO e o alcance (02/12/2026): nasce certo e
      //  já somando; a marcada à mão continua palpite do texto e só lembrete
      const m = e.mod && Number(e.mod.v) ? e.mod : null;
      f.efeitosEmJogo.push({
        id: novoId(),
        fonte: e.nome + (e.de ? ' (' + e.de + ')' : ''),
        valor: m ? Math.round(Number(m.v)) : valorDoTextoDeArea(e.texto),
        alcance: m && EFEITO_ALCANCES.some(a => a.v === m.alc) ? m.alc : 'tudo',
        pericia: '',
        duracao: duracaoDeArea(e.duracao),
        somar: !!m,              // sem o número: opt-in, só lembrete até o jogador ligar o ∑
        ativo: true,
        deArea: e.id,
      });
      sujar(f.id, 'efeitosEmJogo'); salvar();
      focarEfeitoNovo = true;    // leva o olho ao novo efeito e abre o cursor na fonte
      return render();
    },
  });

  //  ── ❤ PV, PM, manchas e XP ──
  const ACOES_VIDA = tabelaDeAcoes({
    //  "Usar [atr] na CD" do bloco 🔑: põe no campo «Atributo das duas
    //  CDs» o atributo-chave (trocado ou automático) daquela classe — a CD
    //  das magias E das habilidades passa a usá-lo. É o jeito de a troca
    //  levar a CD junto quando a ficha tem duas classes conjuradoras e não
    //  pode mover sozinha (a CD é uma só). Ver sincronizarCdComPm.
    'cd-do-pmatr'(e, btn, acao, f) {
      if (!f) return;
      const c = f.classes[+btn.dataset.i];
      const k = atrChaveDaClasse(f, c);
      if (!k) return;
      f.cdAtributo = k;
      sujar(f.id, 'cdAtributo');
      salvar(); return render();
    },

    //  As fontes do LIMITE DE PM por magia (Magia Ilimitada, item, acordo):
    //  o mesmo padrão das Fontes de Defesa. Nasce com +2, que é o aumento
    //  mais comum, e o jogador acerta o número e escreve de onde vem.
    'add-pm-fonte add-pm-ilimitada'(e, btn, acao, f) {
      if (!f.pmLimite || typeof f.pmLimite !== 'object') f.pmLimite = { fontes: [] };
      if (!Array.isArray(f.pmLimite.fontes)) f.pmLimite.fontes = [];
      //  ＋ Magia Ilimitada: já vem somando o atributo-chave de cada magia (p. 131)
      f.pmLimite.fontes.push(acao === 'add-pm-ilimitada'
        ? { id: novoId(), valor: 0, escopo: 'todas', de: 'Magia Ilimitada (p. 131)', atrChave: true }
        : { id: novoId(), valor: 2, escopo: 'todas', de: '' });
      sujar(f.id, 'pmLimite'); salvar(); return render();
    },
    //  🔑 a fonte passa a somar o atributo-chave de cada magia (ou volta ao número fixo)
    'pm-fonte-atr'(e, btn, acao, f) {
      const x = f.pmLimite && Array.isArray(f.pmLimite.fontes) ? f.pmLimite.fontes[+btn.dataset.i] : null;
      if (x) { x.atrChave = !x.atrChave; sujar(f.id, 'pmLimite'); salvar(); }
      return render();
    },
    'tira-pm-fonte'(e, btn, acao, f) {
      if (f.pmLimite && Array.isArray(f.pmLimite.fontes)) f.pmLimite.fontes.splice(+btn.dataset.i, 1);
      sujar(f.id, 'pmLimite'); salvar(); return render();
    },

    //  As fontes de REDUÇÃO de custo de PM, por escola. Nasce com −1 em
    //  «todas» — o caso mais simples; o jogador acerta o número, a escola
    //  e de onde vem.
    'add-pm-red-fonte'(e, btn, acao, f) {
      if (!f.pmReducao || typeof f.pmReducao !== 'object') f.pmReducao = { fontes: [] };
      if (!Array.isArray(f.pmReducao.fontes)) f.pmReducao.fontes = [];
      f.pmReducao.fontes.push({ id: novoId(), valor: 1, escola: 'todas', de: '' });
      sujar(f.id, 'pmReducao'); salvar(); return render();
    },
    'tira-pm-red-fonte'(e, btn, acao, f) {
      if (f.pmReducao && Array.isArray(f.pmReducao.fontes)) f.pmReducao.fontes.splice(+btn.dataset.i, 1);
      sujar(f.id, 'pmReducao'); salvar(); return render();
    },
    'pv-menos pm-menos'(e, btn, acao, f) {
      aplicarDano(f, acao.slice(0, 2), 1); return;
    },
    'dano-real'(e, btn, acao, f) {
      const input = btn.closest('.ga-dano-real').querySelector('[data-dano-real]');
      const n = Number(input.value);
      if (!Number.isSafeInteger(n) || n <= 0) { input.setCustomValidity('Informe um dano inteiro positivo.'); input.reportValidity(); input.setCustomValidity(''); return; }
      aplicarDano(f, 'pv', n, 'dano final recebido'); input.value = ''; return;
    },
    'pv-mais pm-mais'(e, btn, acao, f) {
      aplicarCura(f, acao.slice(0, 2), 1); return;
    },
    // ── 🩶 PV MANCHADOS ────────────────────────────────────────────
    'add-mancha'(e, btn, acao, f) {
      f.pv.manchas.push({ id: novoId(), pontos: 0, motivo: '' });
      sujar(f.id, 'pv'); salvar(); return render();
    },
    'tira-mancha'(e, btn, acao, f) {
      f.pv.manchas.splice(+btn.dataset.i, 1);
      sujar(f.id, 'pv'); salvar(); return render();
    },
    // o ✓: cumpriu a condição (dormiu a noite, achou a magia). A mancha
    // sai E os pontos voltam — que é o que se quer com um clique só.
    'cura-mancha'(e, btn, acao, f) {
      const i = +btn.dataset.i, m = f.pv.manchas[i];
      if (!m) return;
      const pontos = Math.max(0, m.pontos || 0);
      f.pv.manchas.splice(i, 1);
      sujar(f.id, 'pv');
      if (pontos) aplicarCura(f, 'pv', pontos);    // já salva e escreve o eco
      else salvar();
      return render();
    },
    // marcou a mancha e ainda não tinha tirado o dano: o botão do aviso
    'mancha-dano'(e, btn, acao, f) {
      const sobra = pvAtual(f) - tetoPv(f);
      if (sobra <= 0) return;
      aplicarDano(f, 'pv', sobra, 'PV manchados');
      return;
    },

    // ── XP: SOMAR, E O CADERNO ─────────────────────────────────────
    //  "eu coloco 400 e o sistema já calcula com a soma" — e a linha
    //  fica anotada, para no fim da sessão seguinte dar para saber se o
    //  XP daquela noite já entrou.
    // ── ⚡ O CUSTO EM PM E O MINI-LOG (29/10/2026) ──────────────────
    //  Nenhum destes redesenha a ficha inteira: o gasto de PM acontece
    //  no meio do combate, e a tela pulando no meio de um turno é pior
    //  do que o número desatualizado. O que muda é repintado no lugar
    //  (atualizarDerivados cuida do PV/PM e das barras).
    'pm-log'(e, btn, acao, f) { pmLogAberto = !(btn.closest('details') || {}).open; return; },
    'troca-pm'(e, btn, acao, f) { trocaPmAberto = !(btn.closest('details') || {}).open; return; },
    //  O 🌀 da ficha: abre o painel do turno na mão. Fora de combate
    //  também — ele é útil como "mesa de trabalho" do personagem, e o
    //  jogador que desligou o abrir-sozinho precisa de uma porta.
    'abrir-turno'(e, btn, acao, f) {
      const I = window.GA_Iniciativa;
      avisoDeTurno(f, (I && I.rodadaAtual) ? I.rodadaAtual() : 0, true);
      return;
    },
    'gastar-pm'(e, btn, acao, f) {
      const chave = btn.dataset.pmchave || '';
      const livro = parseInt(btn.dataset.pmlivro, 10) || 0;
      const c = custoPm(f, chave, livro);
      if (!c.total) return;
      aplicarDano(f, 'pm', c.total, btn.dataset.pmnome || 'habilidade',
                  btn.dataset.pmtipo || 'outro');
      pintarPmLog();
      return;
    },
    'pm-mao'(e, btn, acao, f) {
      const campo = secao.querySelector('#fiPmMao');
      const nota  = secao.querySelector('#fiPmMaoNota');
      const quanto = Math.max(0, parseInt((campo && campo.value) || '', 10) || 0);
      if (!quanto) { if (campo) campo.focus(); return; }
      aplicarDano(f, 'pm', quanto, ((nota && nota.value) || '').trim(), 'outro');
      pmLogAberto = true;
      pintarPmLog();
      const n2 = secao.querySelector('#fiPmMaoNota');
      if (n2) n2.value = '';
      return;
    },
    //  O ↩ devolve os PM pela porta da CURA — e por isso respeita o
    //  máximo, como qualquer recuperação. Devolver "no braço" faria um
    //  desfazer repetido inflar o PM acima do teto.
    'pm-desfaz'(e, btn, acao, f) {
      const i = +btn.dataset.i, x = (f.pmLog || [])[i];
      if (!x) return;
      curarPontos(f, 'pm', x.quanto);
      f.pmLog.splice(i, 1);
      sujar(f.id, 'pm'); sujar(f.id, 'pmLog');
      salvar(); pintarPmLog();
      return;
    },
    'pm-limpa'(e, btn, acao, f) {
      if (!confirm('Esvaziar o mini-log de PM?\n\nSó apaga as linhas — os PM gastos continuam gastos.')) return;
      f.pmLog = [];
      sujar(f.id, 'pmLog');
      salvar(); pintarPmLog();
      return;
    },

    'xp-log'(e, btn, acao, f) { xpLogAberto = !(btn.closest('details') || {}).open; return; },
    'subir-nivel'(e, btn, acao, f) { abrirSubirNivel(f); return; },
    'xp-somar'(e, btn, acao, f) {
      const campo = secao.querySelector('#fiXpQuanto');
      const nota  = secao.querySelector('#fiXpNota');
      const quanto = parseInt((campo && campo.value) || '', 10);
      if (!quanto) { if (campo) campo.focus(); return; }
      f.xp = Math.max(0, (f.xp || 0) + quanto);
      f.xpLog.unshift({
        quando: Date.now(), quanto: quanto,
        nota: ((nota && nota.value) || '').trim(), total: f.xp,
      });
      f.xpLog = f.xpLog.slice(0, XPLOG_MAX);
      xpLogAberto = true;                          // somou: o caderno abre na linha nova
      sujar(f.id, 'xp'); sujar(f.id, 'xpLog');
      salvar(); return render();
    },
    'xp-desfaz'(e, btn, acao, f) {
      const i = +btn.dataset.i, x = f.xpLog[i];
      if (!x) return;
      const volta = Math.max(0, (f.xp || 0) - x.quanto);
      if (!confirm('Desfazer ' + sinalXp(x.quanto) + ' XP' + (x.nota ? ' (' + x.nota + ')' : '') + '?\n\n' +
                   'O total volta para ' + num(volta) + ', e a linha sai do caderno.')) return;
      f.xp = volta;
      f.xpLog.splice(i, 1);
      // as linhas MAIS NOVAS que ela diziam um total que já não existe
      for (let k = 0; k < i; k++) f.xpLog[k].total = Math.max(0, f.xpLog[k].total - x.quanto);
      sujar(f.id, 'xp'); sujar(f.id, 'xpLog');
      salvar(); return render();
    },
  });

  //  ── 🎯 Perícias, ofícios e treino ──
  const ACOES_PERICIAS = tabelaDeAcoes({
    //  "Marcar as N": as perícias que a classe inicial dá SEM escolha.
    //  Só liga; nunca desliga nada que já estivesse marcado.
    'treino-de-graca'(e, btn, acao, f) {
      if (!f) return;
      const C0 = D.classe((f.classes[0] || {}).classe);
      if (!C0 || !C0.treino) return;
      (C0.treino.fixas || []).forEach(k => { if (f.pericias[k]) f.pericias[k].treinada = true; });
      sujar(f.id, 'pericias');
      salvar(); return render();
    },
    //  A linha de proficiências da classe, escrita no campo que já
    //  existia. Substitui o que estiver lá: é a linha do livro, e quem
    //  acrescentou coisa à mão pode reescrever depois — o campo é dele.
    'treino-proficiencia'(e, btn, acao, f) {
      if (!f) return;
      const C0 = D.classe((f.classes[0] || {}).classe);
      if (!C0 || !C0.treino || !C0.treino.prof) return;
      f.proficiencias = C0.treino.prof;
      sujar(f.id, 'proficiencias');
      salvar(); return render();
    },
    //  O teste de MANOBRA (p. 234): Luta + o modificador de tamanho. Cai
    //  no mesmo lugar do resultado da linha de Luta, porque é a mesma
    //  perícia — o que muda é o nome que vai para a mesa.
    'rolar-manobra'(e, btn, acao, f) {
      if (!f) return;
      const m = modManobra(f);
      rolar(d20(valorManobra(f)),
        quem(f) + ' · manobra (Luta' + (m ? ', tamanho ' + sinal(m) : '') + ')',
        'per:' + D.PERICIA_DA_MANOBRA);
      return;
    },
    //  O bônus de tamanho que estava contado à mão: agora a ficha soma
    //  sozinha, e o "outros" da Furtividade duplicava o número.
    'zera-furt-tamanho'(_e, btn, acao, f) {
      if (!f) return;
      const e = f.pericias[D.PERICIA_DO_TAMANHO];
      if (!e) return;
      e.outros = 0;
      sujar(f.id, 'pericias');
      salvar(); return render();
    },

    'treinar'(e, btn, acao, f) {
      const p = btn.dataset.p;
      f.pericias[p].treinada = !f.pericias[p].treinada;
      sujar(f.id, 'pericias');
      salvar(); return render();
    },

    // ── OFÍCIOS ────────────────────────────────────────────────────
    'treinar-oficio'(e, btn, acao, f) {
      const o = f.oficios[+btn.dataset.i];
      if (o) { o.treinada = !o.treinada; sujar(f.id, 'oficios'); salvar(); render(); }
      return;
    },
    'add-oficio'(e, btn, acao, f) {
      f.oficios.push({ id: novoId(), esp: '', treinada: false, outros: 0 });
      salvar(); return render();
    },
    'tira-oficio'(e, btn, acao, f) {
      f.oficios.splice(+btn.dataset.i, 1);
      while (f.oficios.length < 2) f.oficios.push({ id: novoId(), esp: '', treinada: false, outros: 0 });
      salvar(); return render();
    },
    'rolar-oficio'(e, btn, acao, f) {
      const i = +btn.dataset.i, o = f.oficios[i];
      if (o) rolar(d20(valorOficio(f, i)),
                   quem(f) + ' · ' + nomeRolado(D.pericia('oficio'), o, nomeOficio(o)), 'of:' + i);
      return;
    },

    // ── BUSCA E ⭐ FAVORITOS (12/11/2026) ───────────────────────────
    //  Limpar a busca não mexe na ficha nem redesenha (tiraria o foco): só
    //  zera o termo que vive fora do <input> e reaplica o filtro.
    'limpa-filtro-pericias'(e, btn, acao, f) {
      filtroPericias = '';
      const campo = secao.querySelector('[data-filtro="pericias"]');
      if (campo) { campo.value = ''; campo.focus(); }
      return aplicarFiltroPericias();
    },

    // ── AS ROLAGENS DA FICHA ───────────────────────────────────────
    'rolar-pericia'(e, btn, acao, f) { rolarPericiaFicha(f, btn.dataset.p, 'per:' + btn.dataset.p); return; },
  });

  //  ── 📜 O resto da ficha: classes, parceiros, amigo, mesa, celular e cadernos ──
  const ACOES_FICHA = tabelaDeAcoes({
    // ── A CONFERÊNCIA: a escolha de quem está com a ficha ──────────
    'sinc-de-la sinc-daqui sinc-voltar sinc-descartar'(e, btn, acao, f) {
      return decidirSincronia(f, acao);
    },

    'remover'(e, btn, acao, f) {
      const dono = donoDe(f.id);
      const nome = f.nome || 'sem nome';
      const aviso = dono
        ? 'Tirar da mesa a ficha "' + nome + '", de ' + nomeDoDono(dono, f) + '?\n\n' +
          'Ela some da mesa para todo mundo, inclusive para quem a escreveu. ' +
          'A cópia que essa pessoa tem no navegador dela continua lá.'
        : 'Apagar a ficha de ' + nome + '? Isto não tem volta.';
      if (!confirm(aviso)) return;
      if (window.GA_FichaMesa) window.GA_FichaMesa.apagar(f.id, dono, dono ? undefined : (f.contaSo ? '' : (f.mesa || '')));
      clearTimeout(_timer); _timer = null;
      if (dono) {
        if (remotas[dono]) delete remotas[dono][f.id];
      } else {
        dados.fichas = dados.fichas.filter(x => x.id !== f.id);
      }
      delete sujos[f.id];
      if (!dono) esquecerSincronia(f.id);
      dados.aberta = dados.fichas.length ? dados.fichas[0].id : null;
      gravar(); return render();
    },
    'add-classe'(e, btn, acao, f) { f.classes.push({ classe: '', nivel: 1, caminho: '', linhagem: '' }); salvar(); return render(); },
    'tira-classe'(e, btn, acao, f) { f.classes.splice(+btn.dataset.i, 1); if (!f.classes.length) f.classes.push({ classe: '', nivel: 1 }); salvar(); return render(); },
    //  "usar Inteligência": põe o atributo do Caminho no campo das CDs.
    //  Não é automático porque a ficha guarda UM atributo de CD, e numa
    //  ficha com duas classes conjuradoras escolher sozinha estragaria a
    //  CD da outra. Ver painelCaminho().
    'cd-do-caminho'(e, btn, acao, f) {
      if (!f) return;
      const c = f.classes[+btn.dataset.i];
      const cam = c && D.caminho(c.caminho);
      if (!cam) return;
      f.cdAtributo = cam.atr;
      sujar(f.id, 'cdAtributo');
      salvar(); return render();
    },
    //  ⓘ O breakdown de um total (Defesa, PV, PM, perícia, ataque).
    'breakdown'(e, btn, acao, f) { abrirBreakdown(btn); return; },
    // ── 🤝 PARCEIROS ───────────────────────────────────────────────
    'add-parceiro'(e, btn, acao, f) {
      f.parceiros.push({ id: novoId(), tipo: '', nivel: 'iniciante', nome: '',
                         fora: false, ferido: false, notas: '', aberto: false });
      sujar(f.id, 'parceiros'); salvar(); return render();
    },
    'tira-parceiro'(e, btn, acao, f) {
      f.parceiros.splice(+btn.dataset.i, 1);
      sujar(f.id, 'parceiros'); salvar(); return render();
    },
    'parc-fora parc-ferido parc-texto'(e, btn, acao, f) {
      const p = f.parceiros[+btn.dataset.i];
      if (!p) return;
      const k = acao === 'parc-fora' ? 'fora' : acao === 'parc-ferido' ? 'ferido' : 'aberto';
      p[k] = !p[k];
      sujar(f.id, 'parceiros'); salvar(); return render();
    },

    // ── O MELHOR AMIGO ─────────────────────────────────────────────
    'am-*'(e, btn, acao, f) { return aoClicarAmigo(f, btn, acao); },
    // ── VIDA E MANA ────────────────────────────────────────────────
    //  Tudo passa por gastarPontos/curarPontos: é lá que a regra dos
    //  temporários mora, e é o que impede o engano de tirar do PV
    //  atual enquanto ainda há escudo temporário em pé.
    'ident-cel'(e, btn, acao, f) {
      try { localStorage.setItem(CHAVE_IDENT_CEL, identAbertaCel() ? '0' : '1'); } catch (e) {}
      return render();
    },
    'cel-rolar'(e, btn, acao, f) { return abrirRolarCel(f); },
    'cel-ir'(e, btn, acao, f) {
      const alvo = secao && secao.querySelector(btn.dataset.alvo);
      const menu = btn.closest('details'); if (menu) menu.open = false;
      if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    },
    'historico-jogo'(e, btn, acao, f) {
      const id = f.id;
        const identidade = meuUid, campanhaHistorico = window.GA_Sala?.id, proprietario = donoDe(id);
      window.GA_HistoricoJogo?.abrir('ficha:' + (donoDe(id) || meuUid || 'local') + ':' + id,
          () => {
            if (meuUid !== identidade || window.GA_Sala?.id !== campanhaHistorico || (proprietario && !window.GA_Mesa?.transmite())) return null;
            return fichaConhecida(id)?.f || remotas[proprietario]?.[id];
          }, campos => { campos.forEach(c=>sujar(id,c)); salvarAgora(); render(); });
      return;
    },
    //  O ✕ do eco de PV/PM: o aviso ("🩸 −7 PM…") que nasce embaixo do
    //  medidor ao gastar mana ou levar dano NÃO some sozinho — é bom
    //  poder relê-lo depois. Clicar nele (no ✕ ou em qualquer ponto) o
    //  apaga, sem redesenhar a ficha no meio do turno.
    'fechar-eco'(e, btn, acao, f) {
      ultimoDano = '';
      const cx = btn.closest('.fi-dano-eco');
      if (cx) {
        cx.hidden = true;
        const txt = cx.querySelector('[data-der="danoeco"]');
        if (txt) txt.innerHTML = '';
      }
      return;
    },
    'limpar-hist'(e, btn, acao, f) {
      historico = [];
      salvarHistorico(f.id);
      pintarHistorico();
      return;
    },
    // limpar o recibo não devolve nada: o que está na mochila fica lá
    'limpar-compras'(e, btn, acao, f) {
      f.compras = [];
      sujar(f.id, 'compras');
      salvar(); return render();
    },
  });

  const ACOES_COM_FICHA = [ACOES_ATAQUES, ACOES_MAGIAS, ACOES_INVENTARIO, ACOES_DEFESA, ACOES_PODERES, ACOES_CONDICOES, ACOES_VIDA, ACOES_PERICIAS, ACOES_FICHA];

  function aoClicar(e) {
    const btn = e.target.closest('[data-acao]');
    if (!btn) return;
    const acao = btn.dataset.acao;
    const f = fichaAberta();
    const daBarra = acaoNa(ACOES_BARRA, acao);
    if (daBarra) return daBarra(e, btn, acao, f);
    if (!f) return;
    for (const grupo of ACOES_COM_FICHA) {
      const fn = acaoNa(grupo, acao);
      if (fn) return fn(e, btn, acao, f);
    }
  }

  function aoClicarAmigo(f, btn, acao) {
    if (acao === 'am-ecletico') {
      f.treinador.ecletico = !f.treinador.ecletico;
      sujar(f.id, 'treinador'); salvar(); return render();
    }
    if (acao === 'am-criar') {
      f.amigos.push(novoAmigo());
      sujar(f.id, 'amigos'); salvar(); return render();
    }
    const i = +btn.dataset.i, a = f.amigos[i];
    if (!a) return;

    if (acao === 'am-tirar') {
      if (!confirm('Tirar ' + nomeAmigo(a) + ' desta ficha? A ficha dele vai junto, e isto não tem volta.')) return;
      f.amigos.splice(i, 1);
      delete f.amigosPv[a.id];
      sujar(f.id, 'amigos'); sujar(f.id, 'amigosPv');
      salvar(); return render();
    }
    if (acao === 'am-pv-menos' || acao === 'am-pv-mais') {
      const agora = pvAmigoAtual(f, a);
      f.amigosPv[a.id] = acao === 'am-pv-mais' ? Math.min(pvAmigoMax(f, a), agora + 1) : agora - 1;
      sujar(f.id, 'amigosPv');
      atualizarDerivados(); return salvar();
    }
    if (acao === 'am-treinar') {
      const e = a.pericias[btn.dataset.p];
      if (e) { e.treinada = !e.treinada; sujar(f.id, 'amigos'); salvar(); render(); }
      return;
    }
    if (acao === 'am-truque' || acao === 'am-truque-menos') {
      const T = D.truque(btn.dataset.t);
      if (!T) return;
      const antes = a.truques[T.chave] || 0;
      const depois = acao === 'am-truque-menos' ? Math.max(0, antes - 1)
        : (T.vezes ? Math.min(9, antes + 1) : (antes ? 0 : 1));
      pacoteTruque(a, T, antes > 0, depois > 0);
      if (depois) a.truques[T.chave] = depois; else delete a.truques[T.chave];
      sujar(f.id, 'amigos'); salvar(); return render();
    }
    if (acao === 'am-ver-truques') { truquesAbertos[a.id] = !truquesAbertos[a.id]; return render(); }
    if (acao === 'am-direcionar')  { direcionar[a.id] = !direcionar[a.id]; return render(); }
    if (acao === 'am-add-atq') {
      a.ataques.push({ id: novoId(), nome: '', pericia: 'luta', extra: 0,
                       dano: D.AMIGO.arma.dano, passos: 0, critico: D.AMIGO.arma.critico, tipo: '' });
      sujar(f.id, 'amigos'); salvar(); return render();
    }

    const j = +btn.dataset.j, x = a.ataques[j];
    if (acao === 'am-tira-atq') {
      if (x) { a.ataques.splice(j, 1); sujar(f.id, 'amigos'); salvar(); render(); }
      return;
    }
    // ── as rolagens: caem na mesa com o nome do bicho ──
    const rot = quem(f) + ' · ' + nomeAmigo(a);
    if (acao === 'am-rolar-per') {
      const P = D.pericia(btn.dataset.p);
      if (!P) return;
      const d = usarDirecionar(f, a);
      rolar(d20(valorPericiaAmigo(f, a, P.chave) + d.bonus), rot + ' · ' + P.nome + d.rotulo, 'am:' + i + ':per:' + P.chave);
      return d.depois();
    }
    if (!x) return;
    //  🗡 (ideia 22) com o alvo da ficha escolhido, o golpe do amigo também
    //  vai à fila 🗡 Ataques do mestre (q = 'am' + i separa quem bateu)
    if (acao === 'am-rolar-atq') {
      const d = usarDirecionar(f, a), xa = extraAlvoAmigo(f, i, a, j, x, 'atq');
      rolar(d20(valorAtaqueAmigo(f, a, x) + d.bonus), rot + ' · ' + (x.nome || 'ataque') + setaAlvo(xa) + d.rotulo, 'am:' + i + ':atq:' + j,
            d.bonus ? 'Ataque direcionado' : 'Ataque', xa);
      return d.depois();
    }
    const dano = danoAmigo(f, a, x);
    if (!dano) return;
    if (acao === 'am-rolar-dano') {
      const xa = extraAlvoAmigo(f, i, a, j, x, 'dano');
      rolar(dano, rot + ' · dano de ' + (x.nome || 'ataque') + setaAlvo(xa), 'am:' + i + ':dano:' + j, 'Dano', xa);
      return;
    }
    if (acao === 'am-rolar-crit') {
      const mult = multiplicadorCritico(x.critico), xa = extraAlvoAmigo(f, i, a, j, x, 'crit', mult);
      rolar(expressaoCritica(dano, mult), rot + ' · 💥 CRÍTICO ×' + mult + ' de ' + (x.nome || 'ataque') + setaAlvo(xa), 'am:' + i + ':crit:' + j,
            '💥 Crítico ×' + mult, xa);
    }
  }

  // Direcionar (p. 17): "Se o seu melhor amigo estiver em alcance curto e
  // fizer um teste de perícia, você pode gastar 2 PM para somar seu
  // Carisma no teste dele." Fica armado até o próximo teste — e o ataque
  // É teste de perícia (Luta ou Pontaria). Os 2 PM saem do treinador
  // pelo caminho de todo gasto de mana: os temporários primeiro.
  function usarDirecionar(f, a) {
    if (!direcionar[a.id]) return { bonus: 0, rotulo: '', depois: () => {} };
    const car = atr(f, 'car');
    delete direcionar[a.id];
    return {
      bonus: car,
      rotulo: ' (direcionado, Car ' + sinal(car) + ')',
      depois: () => { aplicarDano(f, 'pm', 2, 'Direcionar', 'habilidade'); render(); },
    };
  }

  // ═══ O QUE CHEGA DA MESA ══════════════════════════════════════════
  //  Chamado pelo ficha-mesa.js a cada mudança no banco. Duas coisas
  //  chegam por aqui:
  //   • as fichas dos OUTROS (só o mestre e o auxiliar recebem) — vão
  //     para `remotas` e aparecem na barra;
  //   • as MINHAS, quando o mestre mexeu nelas. Essas são aplicadas
  //     por cima da cópia local: é o "o mestre baixou meu PV e eu vi
  //     acontecer" — o motivo de tudo isto existir.
  //  `editadoEm` (15/09/2026) também fica de fora: é a hora da última
  //  mudança feita num navegador, e duas fichas iguais com horas
  //  diferentes continuam sendo a mesma ficha.
  const CARIMBO = { dono: 1, autor: 1, atualizadoEm: 1, editadoEm: 1 };

  // Comparação estável: o Firebase devolve as chaves em outra ordem, e
  // um JSON.stringify cru acharia diferença onde não há — o que faria a
  // tela se redesenhar a cada eco da própria escrita.
  function canon(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    return '{' + Object.keys(v).filter(k => !CARIMBO[k]).sort()
      .map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  }
  function igual(a, b) { return canon(a) === canon(b); }

  // Redesenhar por baixo do cursor arranca o foco no meio de uma
  // palavra. Enquanto alguém escreve, o que chegou fica guardado e
  // entra quando ela sair do campo.
  function digitando() {
    const a = document.activeElement;
    return !!(a && secao && secao.contains(a) &&
      (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable));
  }
  let ouvindoSaida = false, chegouAdiado = false;
  function adiarChegada() {
    chegouAdiado = true;
    if (ouvindoSaida) return;
    ouvindoSaida = true;
    document.addEventListener('focusout', function sair() {
      document.removeEventListener('focusout', sair);
      ouvindoSaida = false;
      setTimeout(() => {
        if (digitando()) return adiarChegada();
        if (chegouAdiado) { chegouAdiado = false; aplicarChegada(); }
      }, 0);
    });
  }

  let ultimoRecebido = null;
  let ultimoDaGaveta = null;
  function receberDaMesa(mapa, uid) {
    meuUid = uid || '';
    ultimoRecebido = mapa || {};
    if (digitando()) return adiarChegada();
    aplicarChegada();
  }
  // A gaveta chega pelo mesmo caminho, e espera a digitação do mesmo jeito.
  function receberDaGaveta(mapa) {
    ultimoDaGaveta = mapa || {};
    if (digitando()) return adiarChegada();
    aplicarChegada();
  }

  function aplicarChegada() {
    const antes = canon(remotas);

    // TODA ficha que chega passa pelo normalizar, não só as minhas. Ela
    // vem do navegador de outra pessoa, que pode estar numa versão mais
    // velha do site (sem `oficios`, sem `inventario`…) — e um cartão
    // que lê `f.defesa.armadura` de um `f.defesa` que não existe derruba
    // o render INTEIRO. Quem paga seria o mestre, no meio do combate,
    // com a tela travada na ficha anterior sem nenhum aviso.
    const mapa = {};
    Object.keys(ultimoRecebido || {}).forEach(uid => {
      const de = ultimoRecebido[uid] || {};
      const para = mapa[uid] = {};
      Object.keys(de).forEach(id => {
        const f = de[id];
        if (!f || typeof f !== 'object') return;
        const n = normalizar(f);
        n.id = id;                       // a chave do banco é a verdade
        n.autor = f.autor || '';         // carimbo do ficha-mesa.js
        //  o que EU (mestre) acabei de mexer na ficha dele ainda está saindo
        const velha = uid !== meuUid && (remotas[uid] || {})[id];
        para[id] = velha ? misturar(n, velha, uid) : n;
      });
    });
    remotas = mapa;

    // as minhas, mexidas pelo mestre → entram na cópia local
    const minhas = mapa[meuUid] || {};
    const salaConectada = (window.GA_FichaMesa && window.GA_FichaMesa.estado().sala) || '';
    const minhasValidas = {};
    let mudou = false;
    let mudouSinc = false;
    Object.keys(minhas).forEach(id => {
      const vinda = minhas[id];
      if (!vinda || typeof vinda !== 'object') return;
      const i = dados.fichas.findIndex(x => x.id === id);
      if (i < 0) return;                       // ficha que só existe na mesa: não puxo
      //  Travada na conta, SEM campanha, ou presa a OUTRA mesa: o que
      //  estiver nesta sala conectada para este id é sobra (de um bug velho,
      //  ou escrita feita no lugar errado) — a conta é quem manda, não a sala
      //  em que se está. Ficha sem `mesa` é da conta: não adota a sala aberta.
      const local = dados.fichas[i];
      if (local.contaSo || !local.mesa || (salaConectada && local.mesa !== salaConectada)) return;
      minhasValidas[id] = true;
      // antes da conferência, e na ficha retida, o banco não entra por cima
      if (aguardando || retidas[id]) return;
      if (igual(dados.fichas[i], vinda)) {         // é o eco da minha própria escrita
        mudouSinc = marcarSinc(id, vinda) || mudouSinc;
        return;
      }
      //  a combinada com o banco é a de LÁ, sem o que ainda está saindo daqui
      mudouSinc = marcarSinc(id, vinda) || mudouSinc;
      const junta = misturar(vinda, dados.fichas[i], null);   // já veio normalizada acima
      if (igual(dados.fichas[i], junta)) return;
      dados.fichas[i] = junta;
      mudou = true;
      // o mestre baixou o PV pela mesa: a gaveta da conta tem de saber,
      // senão o outro aparelho continua com o número velho
      if (window.GA_FichaMesa && window.GA_FichaMesa.guardarNaConta) {
        window.GA_FichaMesa.guardarNaConta(junta);
      }
    });

    // ── E O QUE VEM DA GAVETA DA CONTA ─────────────────────────────
    const antesGaveta = canon(gaveta);
    const daConta = {};
    Object.keys(ultimoDaGaveta || {}).forEach(id => {
      const f = ultimoDaGaveta[id];
      if (!f || typeof f !== 'object') return;
      const n = normalizar(f);
      n.id = id;
      n.autor = f.autor || '';
      daConta[id] = n;
    });
    gaveta = daConta;

    //  A ficha que TAMBÉM está na mesa segue a MESA, não a gaveta: é a
    //  mesa que carrega o PV que o mestre acabou de baixar, e a gaveta
    //  pode estar um segundo atrás. Fora da mesa, a gaveta é quem manda
    //  — é ela que sincroniza o celular com o computador.
    Object.keys(gaveta).forEach(id => {
      if (minhasValidas[id]) return;
      const i = dados.fichas.findIndex(x => x.id === id);
      if (i < 0) return;                           // só na gaveta: espera o botão "trazer"
      if (aguardando || retidas[id]) return;
      if (igual(dados.fichas[i], gaveta[id])) { mudouSinc = marcarSinc(id, gaveta[id]) || mudouSinc; return; }
      mudouSinc = marcarSinc(id, gaveta[id]) || mudouSinc;
      const junta = misturar(gaveta[id], dados.fichas[i], null);
      if (igual(dados.fichas[i], junta)) return;
      dados.fichas[i] = junta;
      mudou = true;
    });

    if (mudouSinc) guardarSinc();
    if (mudou) gravar();
    if (mudou || antes !== canon(remotas) || antesGaveta !== canon(gaveta)) { render(); avisar(); }
  }

  // As fichas da conta que ainda não estão neste aparelho.
  function soNaGaveta() {
    return Object.keys(gaveta)
      .filter(id => !dados.fichas.some(f => f.id === id))
      .map(id => gaveta[id]);
  }

  // "⬇ Trazer": a ficha da conta vira ficha deste navegador. Daí em
  // diante ela é local como qualquer outra — e volta a subir a cada
  // mudança, para a conta e para a mesa.
  function trazerDaGaveta(id) {
    const f = gaveta[id];
    if (!f || dados.fichas.some(x => x.id === id)) return;
    const copia = normalizar(JSON.parse(JSON.stringify(f)));
    dados.fichas.push(copia);
    if (marcarSinc(id, copia)) guardarSinc();     // veio da conta: é a versão combinada
    abrirFicha(id);
    salvar(); render();
  }

  //  O MESMO BURACO DA GAVETA, do lado da mesa (25/10/2026): uma ficha
  //  MINHA que só existe em `mesas/<sala>/fichas/<meuUid>` (nunca chegou
  //  à gaveta, e este navegador nunca teve ela local) ficava invisível —
  //  `aplicarChegada()` só atualiza fichas que JÁ estão em `dados.fichas`
  //  ("ficha que só existe na mesa: não puxo"), e só a gaveta tinha um
  //  botão de trazer. É o caso de abrir o site num aparelho novo: a ficha
  //  está na conta Google (então deveria aparecer), mas se um bug antigo
  //  a deixou só na mesa, sem gaveta, ela "sumia" de vez.
  function soNaMesa() {
    const minhas = remotas[meuUid] || {};
    return Object.keys(minhas)
      .filter(id => !dados.fichas.some(f => f.id === id))
      .map(id => minhas[id]);
  }
  function trazerDaMesa(id) {
    const minhas = remotas[meuUid] || {};
    const f = minhas[id];
    if (!f || dados.fichas.some(x => x.id === id)) return;
    const copia = normalizar(JSON.parse(JSON.stringify(f)));
    dados.fichas.push(copia);
    if (marcarSinc(id, copia)) guardarSinc();     // veio da mesa: é a versão combinada
    abrirFicha(id);
    salvar(); render();
  }

  // ═══ PAINEL "TODAS AS SUAS FICHAS" (25/10/2026) ═══════════════════
  //  Uma ficha pode morar em até 4 lugares (este aparelho, a conta, a
  //  mesa conectada, outra mesa em que você está) — pedido dele: "ficar
  //  em locais diferentes só gera resíduo, seria ótimo ter alguma parada
  //  mais organizada". Isto é só uma LISTA — nada se edita aqui, cada
  //  linha só abre ou traz; editar continua sendo nas abas de cima.
  let painelTodasAberto = false;
  let outrasCampanhas = null;     // salaId → {nome, fichas} | null = não pedido ainda
  let carregandoOutras = false;
  function carregarOutrasCampanhas() {
    if (!window.GA_FichaMesa || !window.GA_FichaMesa.lerOutrasMesas || carregandoOutras) return;
    carregandoOutras = true;
    window.GA_FichaMesa.lerOutrasMesas().then(mapa => {
      outrasCampanhas = mapa; carregandoOutras = false; render();
    }).catch(() => { carregandoOutras = false; render(); });
  }
  //  Uma linha por ficha conhecida, juntando os 4 lugares — sem repetir
  //  a mesma ficha quando ela mora em mais de um (o `id` é sempre o
  //  mesmo, então a primeira fonte que achar ganha).
  function todasAsFichas() {
    const vistas = {};
    const saida = [];
    function add(f, origem, salaId) {
      if (!f || !f.id || vistas[f.id]) return;
      vistas[f.id] = true;
      saida.push({ f: f, origem: origem, salaId: salaId || '' });
    }
    dados.fichas.forEach(f => add(f, 'local'));
    Object.keys(gaveta).forEach(id => add(gaveta[id], 'conta'));
    Object.keys(remotas[meuUid] || {}).forEach(id => add((remotas[meuUid] || {})[id], 'mesa'));
    if (outrasCampanhas) {
      Object.keys(outrasCampanhas).forEach(salaId => {
        const c = outrasCampanhas[salaId] || {};
        Object.keys(c.fichas || {}).forEach(id => add(c.fichas[id], 'outraMesa', salaId));
      });
    }
    return saida;
  }
  function trazerDeOutraMesa(salaId, id) {
    const c = (outrasCampanhas || {})[salaId];
    const f = c && c.fichas && c.fichas[id];
    if (!f || dados.fichas.some(x => x.id === id)) return;
    const copia = normalizar(JSON.parse(JSON.stringify(f)));
    dados.fichas.push(copia);
    if (marcarSinc(id, copia)) guardarSinc();
    abrirFicha(id);
    salvar(); render();
  }
  // ═══ O LOBBY DE FICHAS (04/11/2026) ═══════════════════════════════
  //  Um lar baseado na CONTA: toda ficha que você tem, agrupada pela
  //  campanha a que pertence, dizendo onde ela mora (📱 este aparelho,
  //  🗄 a conta, 📡 a mesa) e deixando MOVER de campanha ali mesmo, no
  //  seletor de cada linha. Nasceu do painel "Todas as suas fichas", e
  //  responde a pergunta que ficava solta — "em que mesa esta ficha está,
  //  e como eu troco?". Aqui é só um APONTADOR: editar a ficha continua
  //  nas abas de cima; o Lobby abre, traz e escolhe a campanha.

  //  "há 2 dias", "há 3 min", "agora" — a última vez que a ficha foi mexida,
  //  para o Lobby dizer qual é a mais atual de um relance. Além de ~1 ano,
  //  volta para a data cheia (o dataHora de sempre).
  function tempoRelativo(ms) {
    if (!ms) return '';
    const s = Math.floor((Date.now() - ms) / 1000);
    if (s < 45) return 'agora';
    const m = Math.floor(s / 60); if (m < 60) return 'há ' + m + ' min';
    const h = Math.floor(m / 60); if (h < 24) return 'há ' + h + ' h';
    const d = Math.floor(h / 24); if (d < 30) return 'há ' + d + (d > 1 ? ' dias' : ' dia');
    const meses = Math.floor(d / 30); if (meses < 12) return 'há ' + meses + (meses > 1 ? ' meses' : ' mês');
    return dataHora(ms);
  }

  //  Aplica um destino de campanha a uma ficha — o valor do seletor do
  //  Lobby: uma mesa, "sem campanha" (só na conta, destravável) ou "🔒 só
  //  na conta" (travado). Os mesmos três estados dos botões do card.
  function aplicaDestinoCampanha(f, destino) {
    if (destino === '__conta__') { f.mesa = ''; f.mesaNome = ''; f.contaSo = true; return; }
    if (destino === '__sem__' || !destino) { f.mesa = ''; f.mesaNome = ''; f.contaSo = false; return; }
    const minhas = (window.GA_Mesa && window.GA_Mesa.minhasMesas && window.GA_Mesa.minhasMesas()) || {};
    f.mesa = destino; f.mesaNome = minhas[destino] || f.mesaNome || destino; f.contaSo = false;
  }
  //  A ficha, onde quer que ela esteja conhecida (local tem prioridade) —
  //  é o que deixa mover a de FORA sem precisar trazer.
  function fichaConhecida(id) {
    const l = dados.fichas.find(x => x.id === id);
    if (l) return { f: l, local: true };
    if (gaveta[id]) return { f: gaveta[id], local: false };
    if ((remotas[meuUid] || {})[id]) return { f: (remotas[meuUid])[id], local: false };
    if (outrasCampanhas) {
      let achada = null;
      Object.keys(outrasCampanhas).forEach(s => { const x = ((outrasCampanhas[s] || {}).fichas || {})[id]; if (x) achada = x; });
      if (achada) return { f: achada, local: false };
    }
    return null;
  }

  //  Mover a ficha de campanha a partir do Lobby. Para a ficha DESTE
  //  aparelho é igual aos botões «Vincular» / «Só na conta» do card. Para
  //  uma ficha de FORA (só na conta, ou numa mesa) muda a campanha na cópia
  //  da CONTA e publica na mesa nova se eu puder escrever lá — sem precisar
  //  "trazer" primeiro. A conta é sempre atualizada; a cópia ao vivo da mesa
  //  só quando estou conectado a ela com escrita (ver o enviar() do
  //  ficha-mesa.js), e a cópia antiga da mesa de origem fica como resíduo
  //  (some das listas pelo `mesa`, limpa com o ✕ do mestre).
  function moverCampanhaFicha(id, destino) {
    const achada = fichaConhecida(id);
    if (!achada) return;
    if (achada.local) {
      aplicaDestinoCampanha(achada.f, destino);
      sujar(id, 'mesa'); sujar(id, 'mesaNome'); sujar(id, 'contaSo');
      salvar(); return render();
    }
    if (!window.GA_FichaMesa || !window.GA_FichaMesa.publicar) return;
    const copia = normalizar(JSON.parse(JSON.stringify(achada.f)));
    copia.id = id;
    aplicaDestinoCampanha(copia, destino);
    copia.editadoEm = Date.now();
    gaveta[id] = copia;                       // otimista: a tela já mostra no grupo novo
    window.GA_FichaMesa.publicar(copia, null, null);
    return render();
  }

  //  Onde a ficha mora, pelos quatro cantos (os selos da linha).
  function ondeMora(id) {
    return {
      aqui:  dados.fichas.some(f => f.id === id),
      conta: !!gaveta[id],
      mesa:  !!(remotas[meuUid] || {})[id],
      outra: !!(outrasCampanhas && Object.keys(outrasCampanhas)
               .some(s => ((outrasCampanhas[s] || {}).fichas || {})[id])),
    };
  }

  //  A linha de uma ficha no Lobby. O seletor de campanha só aparece na
  //  ficha DESTE aparelho — é onde o `mesa` se edita; para as de fora, o
  //  caminho é "trazer" primeiro.
  function lobbyLinha(it, minhas, salaId, salaNome, souMembro) {
    const f = it.f;
    const onde = ondeMora(f.id);
    const retida = !!retidas[f.id];
    const selos =
      (onde.aqui  ? '<span class="fi-lobby-selo" title="Neste aparelho">📱</span>' : '') +
      (onde.conta ? '<span class="fi-lobby-selo" title="Na sua conta, em qualquer aparelho">🗄</span>' : '') +
      (onde.mesa || onde.outra ? '<span class="fi-lobby-selo" title="Numa mesa, ao vivo">📡</span>' : '');

    let acao;
    if (onde.aqui) {
      acao = f.id === dados.aberta
        ? '<span class="fi-mini fi-lobby-aqui">✓ aberta</span>'
        : `<button type="button" class="fi-mini" data-acao="abrir" data-id="${esc(f.id)}">abrir</button>`;
    } else if (it.origem === 'conta') {
      acao = `<button type="button" class="fi-mini" data-acao="trazer" data-id="${esc(f.id)}">⬇ trazer</button>`;
    } else if (it.origem === 'mesa') {
      acao = `<button type="button" class="fi-mini" data-acao="trazer-mesa" data-id="${esc(f.id)}">⬇ trazer</button>`;
    } else {
      acao = `<button type="button" class="fi-mini" data-acao="trazer-outra" data-id="${esc(f.id)}" data-sala="${esc(it.salaId)}">⬇ trazer</button>`;
    }

    //  O MESMO seletor-selo do cartão — aqui vale para QUALQUER ficha, até a
    //  de fora (movida na cópia da conta, sem trazer — ver moverCampanhaFicha).
    const mover = selectCampanha(f, minhas, salaId, salaNome, souMembro);

    const quando = f.editadoEm || f.atualizadoEm || 0;
    const meta = quando ? `<span class="fi-lobby-quando" title="Última vez mexida">${esc(tempoRelativo(quando))}</span>` : '';

    return `
      <div class="fi-lobby-item${retida ? ' fi-lobby-item--retida' : ''}">
        <span class="fi-lobby-nome"${retida ? ' title="Esta ficha espera você escolher entre a deste navegador e a do banco"' : ''}>${retida ? '⚠ ' : ''}${esc(f.nome || '(sem nome)')}</span>
        <span class="fi-lobby-resumo">${esc(resumoDaFicha(f))}</span>
        ${meta}
        <span class="fi-lobby-selos">${selos}</span>
        ${mover}
        ${acao}
      </div>`;
  }

  function lobbyFichas() {
    const e = window.GA_FichaMesa ? window.GA_FichaMesa.estado() : null;
    if (!e || !e.logado) return '';
    const s = salaAtual();
    const minhas = (window.GA_Mesa && window.GA_Mesa.minhasMesas && window.GA_Mesa.minhasMesas()) || {};
    const itens = todasAsFichas();

    //  Agrupa por campanha. A ordem põe a campanha ABERTA em cima (é a que
    //  importa agora), depois "sem campanha" (que pede uma escolha), as
    //  outras campanhas, e por fim "só na conta".
    const grupos = {};
    function grupoDe(f) {
      if (f.contaSo) return { chave: '__conta__', titulo: '🔒 Só na conta', ordem: 4 };
      if (!f.mesa)   return { chave: '__sem__',   titulo: '🗂 Sem campanha', ordem: 1 };
      const nome = esc(f.mesaNome || minhas[f.mesa] || f.mesa);
      if (s.id && f.mesa === s.id) return { chave: f.mesa, titulo: '📍 Nesta campanha · ' + nome, ordem: 0 };
      return { chave: f.mesa, titulo: '🎲 ' + nome, ordem: 2 };
    }
    itens.forEach(it => {
      const g = grupoDe(it.f);
      (grupos[g.chave] || (grupos[g.chave] = { titulo: g.titulo, ordem: g.ordem, itens: [] })).itens.push(it);
    });
    const chaves = Object.keys(grupos).sort((a, b) =>
      grupos[a].ordem - grupos[b].ordem || grupos[a].titulo.localeCompare(grupos[b].titulo, 'pt-BR'));
    //  Dentro de cada grupo, por nome — a lista fica estável e fácil de achar.
    chaves.forEach(k => grupos[k].itens.sort((x, y) =>
      String(x.f.nome || '').localeCompare(String(y.f.nome || ''), 'pt-BR')));
    const semCampanha = ((grupos['__sem__'] || {}).itens || []).length;
    const nCampanhas = chaves.filter(k => k !== '__sem__' && k !== '__conta__').length;

    const corpo = chaves.map(k => {
      const g = grupos[k];
      return `
        <div class="fi-lobby-grupo">
          <h4 class="fi-lobby-grupo-tit">${g.titulo} <span class="fi-lobby-cont">${g.itens.length}</span></h4>
          ${k === '__sem__' ? '<p class="fi-lobby-dica">Toda ficha nova nasce aqui. Escolha a campanha no seletor para o mestre dela poder ver a ficha.</p>' : ''}
          ${g.itens.map(it => lobbyLinha(it, minhas, s.id, s.nome, s.souMembro)).join('')}
        </div>`;
    }).join('');

    const rotulo = '🗂 Minhas fichas' + (itens.length ? ' (' + itens.length + ')' : '') +
      (semCampanha ? ' · <span class="fi-lobby-aviso">' + semCampanha + ' sem campanha</span>' : '');

    const resumoHdr = itens.length + (itens.length === 1 ? ' ficha' : ' fichas') +
      (nCampanhas ? ' · ' + nCampanhas + (nCampanhas === 1 ? ' campanha' : ' campanhas') : '') +
      (semCampanha ? ' · ' + semCampanha + ' sem campanha' : '');

    return `
      <div class="fi-lobby">
        <button type="button" class="fi-mini fi-lobby-btn" data-acao="painel-todas-alterna">
          ${painelTodasAberto ? '▾' : '▸'} ${rotulo}
        </button>
        ${painelTodasAberto ? `
          <div class="fi-lobby-corpo">
            <p class="fi-lobby-hdr"><span class="fi-lobby-resumo-num">${resumoHdr}</span>
              <span class="fi-lobby-legenda">📱 aparelho · 🗄 conta · 📡 mesa</span></p>
            ${corpo || '<p class="fi-hist-vazio">Nenhuma ficha ainda.</p>'}
            <button type="button" class="fi-mini fi-lobby-buscar" data-acao="painel-todas-atualizar" ${carregandoOutras ? 'disabled' : ''}>
              ${carregandoOutras ? '⏳ procurando em outras campanhas…' : '🔄 procurar fichas em outras campanhas'}
            </button>
          </div>` : ''}
      </div>`;
  }

  function mesaMudou() {
    // saiu da conta: não há com quem conferir, e a escolha pendente espera
    // o próximo login, que refaz a conferência do zero
    const e = window.GA_FichaMesa ? window.GA_FichaMesa.estado() : null;
    if (e && !e.logado) { aguardando = false; retidas = {}; }
    render();
  }

  // ═══ A CONFERÊNCIA ════════════════════════════════════════════════
  //  O desenho está no começo do arquivo, junto de `sinc`. Aqui é a parte
  //  que decide — chamada pelo ficha-mesa.js quando a gaveta (e a mesa,
  //  se houver) responderam pela primeira vez depois de entrar.
  function digitalDa(f) {
    const s = canon(f);
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36) + '.' + s.length;
  }
  function marcarSinc(id, f) {
    const d = digitalDa(f);
    if (sinc[id] === d) return false;
    sinc[id] = d;
    return true;
  }
  function guardarSinc() { window.GA_guardar(SINC_KEY, JSON.stringify(sinc)); }
  function guardarGuardadas() { window.GA_guardar(GUARDADAS_KEY, JSON.stringify(guardadas)); }
  function esquecerSincronia(id) {
    delete sinc[id]; delete guardadas[id]; delete retidas[id];
    guardarSinc(); guardarGuardadas();
  }
  function copiaNormalizada(x, id) {
    if (!x || typeof x !== 'object') return null;
    const n = normalizar(JSON.parse(JSON.stringify(x)));
    n.id = id;
    n.autor = x.autor || '';
    return n;
  }
  // A versão que perde uma escolha fica guardada neste navegador — uma por
  // ficha, com o motivo e a hora —, e o "↩ voltar" troca de novo.
  function guardarVersao(f, motivo) {
    guardadas[f.id] = { quando: Date.now(), motivo: motivo, ficha: JSON.parse(JSON.stringify(f)) };
    guardarGuardadas();
  }
  // A ficha inteira, para a mesa e para a conta: é o que se manda quando a
  // conferência decide que a daqui vale (e para acertar uma cópia atrasada).
  function publicarInteira(f) {
    delete sujos[f.id];
    if (window.GA_FichaMesa) window.GA_FichaMesa.publicar(f, null, null);
  }

  function esperarConferencia() { aguardando = true; }

  //  Para cada ficha minha, três versões: a DAQUI, as cópias de LÁ (a da
  //  mesa e a da conta) e a COMBINADA (a digital em `sinc`). "Nova" é a
  //  cópia de lá que não é nem a daqui nem a combinada: mudou por outra
  //  mão, e este navegador ainda não viu.
  //    • nenhuma nova                    → a daqui vale (sobe, se alguma cópia ficou atrás);
  //    • uma nova, e a daqui é a combinada → desce a nova (o mestre baixou o PV);
  //    • nova, e a daqui também mudou — ou nunca houve combinada, ou lá há
  //      duas novas diferentes → RETIDA, e o jogador escolhe.
  function conferir() {
    aguardando = false;
    retidas = {};
    const e = window.GA_FichaMesa ? window.GA_FichaMesa.estado() : {};
    const naMesa  = (ultimoRecebido && ultimoRecebido[meuUid]) || {};
    const naConta = ultimoDaGaveta || {};
    const salaConectada = e.sala || '';
    let mudouDados = false;
    dados.fichas.forEach((local, i) => {
      const id = local.id;
      //  Travada na conta, SEM campanha, ou presa a OUTRA mesa: o que
      //  estiver na sala conectada agora não conta como cópia dela — é sobra,
      //  não a dona. Ficha sem `mesa` é da conta e não publica em sala
      //  nenhuma sozinha (era o vazamento: abrir uma mesa já empurrava a
      //  órfã para dentro dela pela `faltaCopia`).
      const foraDaMesaAtual = local.contaSo || !local.mesa || (salaConectada && local.mesa !== salaConectada);
      const m = foraDaMesaAtual ? null : copiaNormalizada(naMesa[id], id);
      const g = copiaNormalizada(naConta[id], id);
      const copias = [m, g].filter(Boolean);
      const faltaCopia = (!foraDaMesaAtual && e.ligado && e.escreve && !m) || !g;
      if (!copias.length) { publicarInteira(local); return; }      // o banco ainda não a conhece
      const dL = digitalDa(local), dK = sinc[id];
      const novas = copias.filter(c => { const d = digitalDa(c); return d !== dL && d !== dK; });
      if (!novas.length) {
        if (copias.every(c => digitalDa(c) === dL)) {
          marcarSinc(id, local);
          if (faltaCopia) publicarInteira(local);
        } else {
          publicarInteira(local);          // a daqui é mais nova que a combinada: sobe
        }
        return;
      }
      const la = novas.reduce((x, y) => ((y.atualizadoEm || 0) > (x.atualizadoEm || 0) ? y : x));
      const umaSo = new Set(novas.map(digitalDa)).size === 1;
      if (dK && dK === dL && umaSo) {                              // aqui nada mudou: desce
        dados.fichas[i] = la;
        marcarSinc(id, la);
        delete sujos[id];
        mudouDados = true;
        if (faltaCopia || copias.some(c => digitalDa(c) !== digitalDa(la))) publicarInteira(la);
        return;
      }
      retidas[id] = { remota: la, de: la === m ? 'mesa' : 'conta', em: la.atualizadoEm || 0 };
    });
    guardarSinc();
    if (mudouDados) gravar();
    render(); avisar();
  }

  // O que muda entre duas versões, com o nome que se lê na ficha.
  const NOMES_GRUPO = {
    nome: 'nome', jogador: 'jogador', raca: 'raça', origem: 'origem', divindade: 'divindade',
    fundamentalista: 'fundamentalista', dogma: 'dogma',
    recibos: 'recibos do tesouro', regras: 'regras opcionais',
    tamanho: 'tamanho', deslocamento: 'deslocamento', deslocMods: 'penalidades de deslocamento',
    classes: 'classes e níveis', atributos: 'atributos', atributosTemp: 'atributos temporários',
    pv: 'PV', pm: 'PM', defesa: 'Defesa', equipDefesa: 'armadura e escudo',
    carga: 'carga', cdAtributo: 'atributo da CD', xp: 'XP',
    xpLog: 'caderno do XP',
    pmCustos: 'custos em PM escritos por você', pmLog: 'mini-log de PM',
    resistencias: 'resistências', reducoes: 'RD', imunidades: 'imunidades', proficiencias: 'proficiências',
    condicoes: 'condições', condicoesLivres: 'sustentadas e outras condições',
    pericias: 'perícias', oficios: 'ofícios', inventario: 'inventário', tibares: 'T$',
    compras: 'recibo da Loja', magias: 'magias', poderes: 'poderes', tormentaConta: 'conta da Tormenta',
    poderesOrdem: 'ordem das gavetas de poder', auto: 'poderes que somam sozinhos',
    ataques: 'ataques', treinador: 'treinador', moedasPesam: 'peso das moedas',
    amigos: 'melhor amigo', amigosPv: 'PV do melhor amigo', parceiros: 'parceiros',
    blocos: 'textos',
  };
  function gruposDiferentes(a, b) {
    const chaves = {}, saida = [];
    Object.keys(a || {}).concat(Object.keys(b || {})).forEach(k => { chaves[k] = true; });
    Object.keys(chaves).forEach(k => {
      if (CARIMBO[k] || k === 'id') return;
      if (canon((a || {})[k]) !== canon((b || {})[k])) saida.push(NOMES_GRUPO[k] || k);
    });
    return saida;
  }

  // O aviso no alto da ficha: a retida (escolha) ou a versão guardada (↩).
  function avisoDeSincronia(f) {
    if (!f || donoDe(f.id)) return '';
    const r = retidas[f.id];
    if (r) {
      const la = r.de === 'mesa' ? 'da mesa' : 'da sua conta';
      const muda = gruposDiferentes(f, r.remota);
      return `
      <div class="fi-sinc fi-sinc--retida" role="alert">
        <p><strong>⚠ Esta ficha está diferente da ${la}</strong>, e não dá para saber sozinho qual é a certa:
          ${sinc[f.id] ? 'as duas mudaram desde a última vez que este navegador conversou com o banco'
                       : 'este navegador ainda não tinha conversado com o banco sobre ela'}.
          Enquanto você não escolher, <strong>nada desta ficha sobe nem desce</strong>.</p>
        <p>${r.em ? 'A ' + la + ' foi salva em <strong>' + esc(dataHora(r.em)) + '</strong>' : 'A ' + la + ' não diz quando foi salva'}${
          f.editadoEm ? '; a deste navegador foi mexida em <strong>' + esc(dataHora(f.editadoEm)) + '</strong>' : ''}.
          ${muda.length ? 'O que muda entre as duas: <strong>' + esc(muda.join(', ')) + '</strong>.' : ''}</p>
        <div class="fi-sinc-acoes">
          <button type="button" class="fi-add fi-add--menor" data-acao="sinc-de-la">⬇ Ficar com a ${la}</button>
          <button type="button" class="fi-add fi-add--menor" data-acao="sinc-daqui">⬆ Ficar com a deste navegador</button>
        </div>
        <p class="fi-sinc-nota">A que você não escolher fica guardada neste navegador, com um botão para voltar a ela.</p>
      </div>`;
    }
    const gd = guardadas[f.id];
    if (gd && gd.ficha) {
      return `
      <div class="fi-sinc fi-sinc--guardada">
        <p>↩ Ficou guardada outra versão desta ficha — ${esc(gd.motivo)} (${esc(dataHora(gd.quando))}).
          <button type="button" class="fi-mini" data-acao="sinc-voltar"
                  title="Trocar a da tela pela guardada; a da tela fica guardada no lugar">↩ Voltar para ela</button>
          <button type="button" class="fi-mini" data-acao="sinc-descartar" title="Esquecer a versão guardada">✕ Descartar</button></p>
      </div>`;
    }
    return '';
  }

  //  O aviso de "aberta em outra aba" — ver o canalAbas, lá no topo do
  //  arquivo. Puramente local a este navegador; não troca nada com o
  //  aviso da conferência (esse é com o banco).
  function avisoAbaConcorrente(f) {
    if (!f) return '';
    const quando = outrasAbas[f.id];
    if (!quando || Date.now() - quando > ABA_TTL) return '';
    return `
      <div class="fi-sinc fi-sinc--aba" role="status">
        <p>🪟 <strong>Esta ficha também está aberta em outra aba deste navegador agora.</strong>
          O que for digitado aqui ou lá pode sobrescrever o outro lado — feche uma das duas, ou
          espere uma delas ficar parada antes de mexer na outra.</p>
      </div>`;
  }

  function decidirSincronia(f, acao) {
    const i = dados.fichas.findIndex(x => x.id === f.id);
    if (i < 0) return;                                   // só as minhas passam por conferência
    const r = retidas[f.id];
    if (acao === 'sinc-de-la' && r) {
      guardarVersao(f, 'era a deste navegador, trocada pela ' + (r.de === 'mesa' ? 'da mesa' : 'da conta'));
      dados.fichas[i] = r.remota;
      delete retidas[f.id];
      if (marcarSinc(f.id, r.remota)) guardarSinc();
      publicarInteira(r.remota);                          // acerta a outra cópia, se estiver atrás
      gravar(); return render();
    }
    if (acao === 'sinc-daqui' && r) {
      guardarVersao(r.remota, 'era a ' + (r.de === 'mesa' ? 'da mesa' : 'da conta') + ', substituída pela deste navegador');
      delete retidas[f.id];
      publicarInteira(f);
      return render();
    }
    const gd = guardadas[f.id];
    if (acao === 'sinc-voltar' && gd && gd.ficha) {
      if (!confirm('Voltar para a versão guardada de "' + (f.nome || 'sem nome') + '"?\n\n' +
                   'A que está na tela agora fica guardada no lugar dela, e a de volta sobe para a conta e a mesa.')) return;
      const volta = copiaNormalizada(gd.ficha, f.id);
      guardarVersao(f, 'era a que estava na tela antes do ↩');
      dados.fichas[i] = volta;
      delete retidas[f.id];
      publicarInteira(volta);
      gravar(); return render();
    }
    if (acao === 'sinc-descartar' && gd) {
      delete guardadas[f.id];
      guardarGuardadas();
      return render();
    }
  }

  // ═══ AS MAGIAS, VINDAS DA BASE DO SITE ════════════════════════════
  //  A ficha não guarda uma segunda cópia das 254 magias: ela busca na
  //  MESMA window.GA_MAGIAS que a aba 📚 Consultas usa, e copia para
  //  dentro da ficha só o que se lê na mesa (círculo, PM, execução,
  //  alcance, alvo, duração, resistência e o resumo). O texto inteiro
  //  fica de fora de propósito — o cartão vai buscá-lo na base na hora
  //  de desenhar, e uma ficha não precisa carregar o livro junto para
  //  ser exportada.
  const semAcento = window.GA_semAcento || (s => String(s || '').toLowerCase());

  function daBase(mid) {
    return (window.GA_MAGIAS || []).find(m => m.id === mid) || null;
  }

  // O texto integral de uma magia: a ficha guarda só os campos que se
  // leem na mesa, e a descrição vem da base na hora de mostrar.
  function corpoDaMagia(mid, resumoGuardado) {
    const b = daBase(mid);
    if (!b) return '<p>' + esc(resumoGuardado || 'Sem texto guardado para esta magia.') + '</p>';
    return (b.descricao || []).map(p => '<p>' + esc(p) + '</p>').join('') +
      (b.truque ? '<p class="fi-mag-truque"><strong>Truque.</strong> ' + esc(b.truque) + '</p>' : '') +
      ((b.aprimoramentos || []).length
        ? '<div class="fi-mag-aprim"><strong>Aprimoramentos</strong>' +
          b.aprimoramentos.map(a => '<p><span class="fi-mag-aprim-pm">+' + a.pm + ' PM</span> ' +
            (a.condicao ? esc(a.condicao) + ' — ' : '') + esc(a.texto) +
            (a.requer ? ' <em>(requer ' + a.requer + 'º círculo)</em>' : '') + '</p>').join('') + '</div>'
        : '');
  }
  // O cabeçalho de estatísticas, igual na busca e na ficha.
  function fichaDaMagia(m) {
    return `
      <p class="fi-mag-ficha">${m.circulo}º círculo · ${esc(m.escola || '')} · ${esc(m.tipo || '')}
        · <strong>${m.pm} PM</strong></p>
      <div class="fi-mag-linha fi-mag-linha--modal">
        ${campoMag('Execução', m.execucao)}${campoMag('Alcance', m.alcance)}
        ${campoMag('Alvo', m.alvo || m.area || m.efeito)}${campoMag('Duração', m.duracao)}
        ${campoMag('Resistência', m.resistencia)}
      </div>`;
  }

  //  A busca tem DOIS passos de propósito: achar e, só depois de ler,
  //  adicionar. Antes um toque na lista já jogava a magia na ficha —
  //  e o dedo escorregando numa lista de 254 nomes é fácil demais.
  // ═══ 📖 O CATÁLOGO NA MOCHILA (03/11/2026) ════════════════════════
  //  O pedido dele: "os equipamentos que pode adicionar já algum item
  //  existente… o que iria facilitar muito as adições de espadas,
  //  escudos, armaduras".
  //  A Loja já sabia mandar um item para a mochila, mas só de lá para
  //  cá — era preciso sair da ficha, achar o item na vitrine do dia e
  //  voltar. Agora a mochila puxa do mesmo catálogo (LojaCompleta, os
  //  458 itens-base do livro) sem sair do lugar, e cada tipo de item
  //  vai para onde é o lugar dele:
  //    · ARMA    → vira linha do inventário E um ataque pronto, com o
  //                dano, o crítico, o tipo de dano e a perícia certa
  //                (Luta ou Pontaria, pela coluna de alcance do livro);
  //    · ESCUDO  → vira a peça ✋ Escudo, com bônus e penalidade;
  //    · ARMADURA→ vira a peça 🧥 Armadura, idem;
  //    · o resto → linha do inventário, com os espaços do livro.
  //  Nada de preço: o T$ é assunto da Loja, que tem o recibo. Aqui só
  //  entra a FICHA do item.
  const CAT_ICONE = { weapon: '⚔', armor: '🛡', misc: '🎒' };
  function catalogoDaLoja() {
    //  O loja_completa.js declara `const LojaCompleta` no topo do
    //  arquivo — e `const` de script clássico NÃO vira propriedade do
    //  window. Procurar por `window.LojaCompleta` devolvia sempre
    //  undefined, com o catálogo carregado ali do lado.
    const L = (typeof LojaCompleta !== 'undefined') ? LojaCompleta : null;
    if (!L || typeof L.catalogoNomes !== 'function') return [];
    //  O catálogo do livro não muda durante a visita, e montá-lo custa ~0,1 s
    //  (cada nome procura a própria linha): o Disparador fazia isso por ITEM.
    if (!catalogoPronto) catalogoPronto = L.catalogoNomes().map(it => {
      const s = (typeof L.statsDeItem === 'function' && L.statsDeItem(it.nome)) || {};
      return { nome: it.nome, kind: it.kind, categoria: it.categoria || s.categoria || '', s: s };
    });
    return catalogoPronto.slice();
  }
  let catalogoPronto = null;
  //  O que se lê no fim da linha: a ficha do item em uma frase.
  function resumoDoItemCat(it) {
    const s = it.s || {};
    if (it.kind === 'weapon') {
      return [s.dano, s.critico, s.tipo, s.alcance].filter(Boolean).join(' · ') +
             (s.peso ? ' · ' + arredonda(s.peso) + ' esp.' : '');
    }
    if (it.kind === 'armor') {
      const pen = Math.abs(parseInt(s.penalidade, 10) || 0);
      return (s.bonus ? '+' + s.bonus + ' de Defesa' : 'sem bônus') +
             (pen ? ' · penalidade −' + pen : ' · sem penalidade') +
             (s.peso ? ' · ' + arredonda(s.peso) + ' esp.' : '');
    }
    return (s.peso ? arredonda(s.peso) + ' espaço' + (s.peso === 1 ? '' : 's') : 'espaços à escolha');
  }
  //  Um escudo é uma "armadura" da categoria Escudos — é assim que o
  //  livro organiza a Tabela 3-4, e é assim que o catálogo guarda.
  function ehEscudoCat(it) { return /escudo/i.test(it.categoria || ''); }

  //  10/12/2026: o catálogo virou DOIS passos, como a busca de magias —
  //  achar, LER (a ficha do item e a descrição do livro) e só então pôr na
  //  mochila. A janela fica aberta para o próximo item. A armadura e o
  //  escudo não passam mais por cima da peça vestida: vão para a 🛡 Defesa
  //  só se o lugar está vazio (ou se ele pedir «pôr e vestir»); senão ficam
  //  na mochila, e o 🧥 da linha troca quando ele quiser.
  function abrirCatalogoItens(f) {
    const base = catalogoDaLoja();
    if (!window.GA_abrirModal) return;
    if (!base.length) {
      alert('O catálogo de itens (js/loja_completa.js) não carregou nesta página.');
      return;
    }
    const overlay = window.GA_abrirModal(`
      <div class="ga-modal-cab">
        <span>📖 Pôr um item do catálogo na mochila</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button>
      </div>
      <div id="fiCatCorpo"></div>`);
    const corpo = overlay.querySelector('#fiCatCorpo');
    let filtro = '';     // '', 'weapon', 'escudo', 'armor', 'misc'

    corpo.innerHTML = `
      <p class="ga-modal-dica">Os ${base.length} itens-base do livro, os mesmos da 🏪 Loja. Toque num item para ler a
        ficha e a descrição antes de pôr na mochila. A <strong>arma</strong> vira também um ataque pronto; a
        <strong>armadura</strong> e o <strong>escudo</strong> vão para a 🛡 Defesa quando o lugar está vazio (se não,
        ficam na mochila, e o 🧥 da linha troca). O preço fica com a Loja — aqui entra só a ficha do item.</p>
      <div class="fi-cat-chips">
        <button type="button" class="fi-cat-chip fi-cat-chip--on" data-cat="">Tudo</button>
        <button type="button" class="fi-cat-chip" data-cat="weapon">⚔ Armas</button>
        <button type="button" class="fi-cat-chip" data-cat="escudo">✋ Escudos</button>
        <button type="button" class="fi-cat-chip" data-cat="armor">🧥 Armaduras</button>
        <button type="button" class="fi-cat-chip" data-cat="misc">🎒 Equipamento</button>
      </div>
      <input type="text" class="fi-busca-mag" id="fiBuscaCat" placeholder="espada longa, marcial, brunea, corda de seda…"
             autocomplete="off" aria-label="Buscar item do catálogo">
      <p class="fi-cat-recado" role="status" hidden></p>
      <div class="fi-busca-res" id="fiCatRes"></div>
      <div class="fi-cat-ver" id="fiCatVer" hidden></div>`;
    const campo  = corpo.querySelector('#fiBuscaCat');
    const res    = corpo.querySelector('#fiCatRes');
    const ver    = corpo.querySelector('#fiCatVer');
    const recado = corpo.querySelector('.fi-cat-recado');
    const chips  = corpo.querySelector('.fi-cat-chips');
    const dica   = corpo.querySelector('.ga-modal-dica');

    function casaFiltro(it) {
      if (!filtro) return true;
      if (filtro === 'weapon') return it.kind === 'weapon';
      if (filtro === 'escudo') return it.kind === 'armor' && ehEscudoCat(it);
      if (filtro === 'armor')  return it.kind === 'armor' && !ehEscudoCat(it);
      return it.kind === 'misc';
    }
    //  "Arma marcial · Corpo a Corpo — Uma Mão": a proficiência na frente
    const metaCat = it => [PROF_ROT[(it.s || {}).prof] || '', it.categoria].filter(Boolean).join(' · ');
    function listar() {
      const q = semAcento((campo.value || '').trim());
      const achados = base.filter(it => casaFiltro(it) &&
        (!q || semAcento(it.nome + ' ' + metaCat(it)).indexOf(q) >= 0)).slice(0, 80);
      res.innerHTML = achados.length ? achados.map(it => `
        <button type="button" class="fi-busca-item fi-cat-item" data-i="${base.indexOf(it)}">
          <span class="fi-busca-circ">${CAT_ICONE[it.kind] || '🎒'}</span>
          <span class="fi-busca-nome">${esc(it.nome)}</span>
          <span class="fi-busca-meta">${esc(metaCat(it))}</span>
          <span class="fi-busca-res-txt">${esc(resumoDoItemCat(it))}</span>
        </button>`).join('')
        : '<p class="fi-busca-vazio">Nenhum item com isso.</p>';
    }
    //  o segundo passo: a ficha do item, a descrição e os botões
    function mostrar(it) {
      const k = it.kind === 'armor' ? (ehEscudoCat(it) ? 'escudo' : 'armadura') : '';
      const p = k ? pecaDefesa(f, k) : null;
      const ocupada = !!(p && (String(p.nome || '').trim() || p.defesa || p.penalidade || String(p.notas || '').trim()));
      const texto = textoDoCatalogo(it.nome);
      const botoes = k && ocupada
        ? `<button type="button" class="ga-btn-sec" data-cat-por="mochila">＋ Só na mochila</button>
           <button type="button" class="ga-btn-principal" data-cat-por="vestir"
             title="${esc((p.nome || 'A peça de agora') + ' volta para a mochila com os números guardados')}">${k === 'armadura' ? '🧥 Pôr e vestir' : '✋ Pôr e empunhar'}</button>`
        : `<button type="button" class="ga-btn-principal" data-cat-por="mochila">＋ Pôr na mochila</button>`;
      ver.innerHTML = `
        <h3 class="fi-cat-ver-tit"><span class="fi-busca-circ">${CAT_ICONE[it.kind] || '🎒'}</span> ${esc(it.nome)}</h3>
        <p class="fi-cat-ver-meta">${esc(metaDoItem(it.s) || it.categoria || '')}</p>
        ${texto ? `<div class="fi-cat-ver-txt">${texto}</div>` : '<p class="fi-cat-ver-txt fi-inv-desc-nada">O livro não tem texto para este item, só a ficha acima.</p>'}
        ${k && ocupada ? `<p class="fi-cat-ver-aviso">${k === 'armadura' ? '🧥 Já há uma armadura vestida' : '✋ Já há um escudo na mão'}: <strong>${esc(p.nome || 'sem nome')}</strong>.</p>` : ''}
        <div class="ga-modal-acoes fi-cat-ver-acoes">
          <button type="button" class="ga-btn-sec" data-cat-voltar>← Voltar à lista</button>
          ${botoes}
        </div>`;
      ver.dataset.i = String(base.indexOf(it));
      ver.hidden = false;
      res.hidden = chips.hidden = campo.hidden = dica.hidden = true;
      recado.hidden = true;
      const prim = ver.querySelector('.ga-btn-principal');
      if (prim) prim.focus();
    }
    function voltar(txt) {
      ver.hidden = true;
      res.hidden = chips.hidden = campo.hidden = dica.hidden = false;
      recado.textContent = txt || '';
      recado.hidden = !txt;
      campo.focus();
    }
    chips.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
      filtro = b.dataset.cat;
      chips.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('fi-cat-chip--on', x === b));
      listar();
    }));
    campo.addEventListener('input', listar);
    res.addEventListener('click', e => {
      const b = e.target.closest('[data-i]');
      const it = b && base[+b.dataset.i];
      if (it) mostrar(it);
    });
    ver.addEventListener('click', e => {
      if (e.target.closest('[data-cat-voltar]')) return voltar('');
      const b = e.target.closest('[data-cat-por]');
      const it = b && base[+ver.dataset.i];
      if (!it) return;
      const r = porItemDoCatalogo(f, it, { vestir: b.dataset.catPor === 'vestir' });
      render();
      const t = ['✔ ' + it.nome + ' na mochila'];
      if (r.ataque) t.push('e um ataque pronto em ⚔ Ataques');
      if (r.vestiu) t.push('— ' + recadoVestir(f, r.linha, r.k, r.vestiu));
      voltar(t.join(' ') + (r.vestiu ? '' : '.'));
    });
    listar();
    campo.focus();
  }

  //  → { linha, ataque, k, vestiu }: a linha nova da mochila, o ataque que
  //  nasceu dela, e a troca da peça (o resultado do vestirItem), se houve
  function porItemDoCatalogo(f, it, op) {
    op = op || {};
    const antes = window.GA_HistoricoJogo?.foto(f, ['inventario', 'ataques', 'equipDefesa']);
    const s = it.s || {};
    const esp = (typeof s.peso === 'number' && isFinite(s.peso)) ? s.peso : 1;

    //  Arma: além da linha da mochila, um ataque pronto. A perícia sai
    //  da categoria do livro — "Ataque à Distância" é Pontaria, o resto
    //  é Luta — e o alcance vem da coluna de alcance da tabela.
    //  Munição ("Flechas (20)") não vira ataque: quem ataca é o arco, e ela
    //  se liga a ele na linha 🏹 (antes nascia um ataque "Flechas" sem dano).
    let ataque = null;
    if (it.kind === 'weapon' && !/[(] *[0-9]+ *[)]/.test(it.nome)) {
      const distancia = /dist[âa]ncia/i.test(it.categoria || '');
      ataque = {
        id: novoId(),
        nome: it.nome,
        pericia: distancia ? 'pontaria' : 'luta',
        extra: 0,
        dano: s.dano || '',
        passos: 0,
        critico: s.critico || '',
        tipo: s.tipo || '',
        alcance: s.alcance || (distancia ? 'à distância' : 'corpo a corpo'),
        notas: '', aberto: false,
      };
      f.ataques.push(ataque);
      sujar(f.id, 'ataques');
    }

    const linha = {
      id: novoId(),
      nome: it.nome,
      qtd: 1,
      espacos: esp,
      cada: true,
      obs: [PROF_ROT[s.prof] || '', it.categoria || ''].filter(Boolean).join(' · '),
      notas: '', aberto: false,
      cat: it.nome,                       // 📖 a descrição se acha por aqui
    };
    porDescricao(linha);                  // 📖 e entra no texto do item
    f.inventario.push(linha);

    //  Escudo e armadura: viram a PEÇA do cartão da Defesa quando o lugar
    //  está vazio (o caso de quem acabou de comprar) ou quando ele pediu
    //  «pôr e vestir». Com outra peça ali, ficam só na mochila — antes a
    //  nova passava por cima da vestida, e a velha sumia da Defesa.
    let k = '', vestiu = null;
    if (it.kind === 'armor') {
      k = ehEscudoCat(it) ? 'escudo' : 'armadura';
      const p = pecaDefesa(f, k);
      const vazia = !String(p.nome || '').trim() && !p.defesa && !p.penalidade && !String(p.notas || '').trim();
      if (vazia || op.vestir) { vestiu = vestirItem(f, linha, k); sujar(f.id, 'equipDefesa'); }
    }
    registrarHistoricoFicha(f, 'Adicionou ' + it.nome + ' pelo catálogo', antes);
    sujar(f.id, 'inventario');
    salvar();
    return { linha, ataque, k, vestiu };
  }

  //  `filtro` (⬆ subir de nível, 08/12/2026): { lista: 'arcana'|'divina',
  //  circMax, rotulo, classe } — a busca começa só com o que a classe aprende
  //  neste nível; o "ver todas" tira o filtro (magia de poder, de item…). A
  //  `classe` vai para a magia: em multiclasse ela decide o teto de PM (p. 224).
  //  📦 A BASE DE PODERES E MAGIAS CHEGA DEPOIS DA PÁGINA (pacote "regras"
  //  do GA_Pacotes, 09/12/2026, ideia 26). Quem precisa dela para abrir
  //  (os seletores de magia e de poder, o gerador) pede o pacote e refaz o
  //  pedido quando ele chega. Se ele não vier (rede caída), refaz UMA vez
  //  sem esperar e cai no "sem base" de sempre, em vez de tentar sem fim.
  let _semEsperarRegras = false;
  function esperarRegras(refazer) {
    const P = window.GA_Pacotes;
    if (_semEsperarRegras || !P || P.pronto('regras')) return false;
    P.carregar('regras').then(refazer, () => {
      _semEsperarRegras = true;
      try { refazer(); } finally { _semEsperarRegras = false; }
    });
    return true;
  }
  function abrirBuscaMagia(f, filtro) {
    if (esperarRegras(() => abrirBuscaMagia(f, filtro))) return null;
    const todas = window.GA_MAGIAS || [];
    if (!todas.length || !window.GA_abrirModal) return null;
    let filtrar = !!filtro;
    const cabe = m => !filtrar || ((!filtro.lista || (m.listas || []).indexOf(filtro.lista) >= 0) &&
      (!filtro.circMax || (m.circulo || 0) <= filtro.circMax));

    const overlay = window.GA_abrirModal(`
      <div class="ga-modal-cab" id="fiMagCab">
        <span>✨ Adicionar magia</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button>
      </div>
      <div id="fiMagCorpo"></div>`);
    const corpo = overlay.querySelector('#fiMagCorpo');

    function telaBusca(termo) {
      const base = todas.filter(cabe);
      corpo.innerHTML = `${filtro ? `
        <p class="fi-mag-so-classe">${filtrar ? '🔎 Só ' + esc(filtro.rotulo || 'as da classe') + ' <em>(' + base.length + ')</em>'
          : '🔎 Todas as ' + todas.length + ' magias'}
          <button type="button" class="fi-pod-chip" data-so-classe>${filtrar ? 'ver todas' : 'só as da classe'}</button></p>` : ''}
        <p class="ga-modal-dica">As ${todas.length} magias do livro, as mesmas das Consultas.
          Busque pelo nome, pela escola ou pelo círculo (<code>3º</code>, <code>evocação</code>, <code>arcana</code>…).</p>
        <input type="text" class="fi-busca-mag" id="fiBuscaMag" placeholder="bola de fogo, cura, ilusão…"
               autocomplete="off" aria-label="Buscar magia" value="${esc(termo || '')}">
        <div class="fi-busca-res" id="fiBuscaRes"></div>`;
      const campo = corpo.querySelector('#fiBuscaMag');
      const res   = corpo.querySelector('#fiBuscaRes');

      function listar() {
        const q = semAcento((campo.value || '').trim());
        const achadas = !q ? base.slice(0, 40) : base.filter(m => {
          const alvo = semAcento(m.nome + ' ' + m.escola + ' ' + m.tipo + ' ' + m.circulo + 'º ' + (m.resumo || ''));
          return alvo.indexOf(q) >= 0;
        }).slice(0, 60);
        const jaTem = {};
        f.magias.forEach(m => { jaTem[m.mid] = true; });

        res.innerHTML = achadas.length ? achadas.map(m => `
          <button type="button" class="fi-busca-item ${jaTem[m.id] ? 'fi-busca-item--tem' : ''}" data-mid="${esc(m.id)}">
            <span class="fi-busca-circ">${m.circulo}º</span>
            <span class="fi-busca-nome">${esc(m.nome)}${jaTem[m.id] ? ' <em>já está na ficha</em>' : ''}</span>
            <span class="fi-busca-meta">${esc(m.escola)} · ${esc(m.tipo)} · ${m.pm} PM</span>
            <span class="fi-busca-res-txt">${esc(m.resumo || '')}</span>
          </button>`).join('')
          : '<p class="fi-busca-vazio">Nenhuma magia com isso.</p>';
      }
      campo.addEventListener('input', listar);
      res.addEventListener('click', e => {
        const b = e.target.closest('[data-mid]');
        if (b) telaMagia(b.dataset.mid, campo.value);
      });
      const so = corpo.querySelector('[data-so-classe]');
      if (so) so.addEventListener('click', () => { filtrar = !filtrar; telaBusca(campo.value); });
      listar();
      campo.focus();
    }

    // segundo passo: leu, e aí decide
    function telaMagia(mid, termo) {
      const m = daBase(mid);
      if (!m) return;
      const jaTem = f.magias.some(x => x.mid === mid);
      corpo.innerHTML = `
        <div class="fi-mag-topo">
          <button type="button" class="fi-mag-voltar" data-voltar>← voltar à busca</button>
          <strong class="fi-mag-titulo">${esc(m.nome)}</strong>
        </div>
        ${fichaDaMagia(m)}
        <div class="fi-mag-texto">${corpoDaMagia(m.id, m.resumo)}</div>
        <div class="ga-modal-acoes">
          <button type="button" class="ga-btn-sec" data-voltar>← Voltar</button>
          <button type="button" class="ga-btn-principal" data-add ${jaTem ? 'disabled' : ''}>
            ${jaTem ? '✓ já está na ficha' : '＋ Adicionar esta magia'}</button>
        </div>`;
      corpo.querySelectorAll('[data-voltar]').forEach(b =>
        b.addEventListener('click', () => telaBusca(termo)));
      const add = corpo.querySelector('[data-add]');
      if (add && !jaTem) add.addEventListener('click', () => {
        f.magias.push(Object.assign({
          id: novoId(), mid: m.id, nome: m.nome, circulo: m.circulo, pm: m.pm,
          tipo: m.tipo || '', escola: m.escola || '', execucao: m.execucao || '',
          alcance: m.alcance || '', alvo: m.alvo || m.area || m.efeito || '',
          duracao: m.duracao || '', resistencia: m.resistencia || '',
          resumo: m.resumo || '', obs: '',
        }, filtro && filtro.classe ? { classe: filtro.classe } : {}));
        sujar(f.id, 'magias');
        salvar();
        overlay._fechar();
        render();
      });
    }

    telaBusca('');
    return overlay;
  }

  //  A BUSCA DOS PODERES. Dois passos, como a das magias: achar e, só
  //  depois de LER, adicionar. Os filtros de grupo em cima são as "sub
  //  árvores" do pedido — e a busca também acha pelo texto, pelo deus do
  //  poder concedido e pela raça do poder de raça.
  //  ── A LISTA DE CONDIÇÕES ─────────────────────────────────────────
  //  Marca e desmarca ali mesmo, quantas quiser: na mesa nunca é uma só
  //  ("o personagem fica desprevenido e imóvel"). A ficha por trás vai
  //  mudando; o ✕ da etiqueta faz o caminho de volta.
  function abrirBuscaCondicao(f) {
    const base = baseCondicoes();
    if (!base.length || !window.GA_abrirModal) return;
    const G = window.GA_CONDICOES;
    const overlay = window.GA_abrirModal(`
      <div class="ga-modal-cab">
        <span>🌀 Condições</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button>
      </div>
      <p class="ga-modal-dica">${esc((G && G.intro) || '')}</p>
      <input type="text" class="fi-busca-mag" id="fiBuscaCond" placeholder="cego, veneno, −5 na Defesa…"
             autocomplete="off" aria-label="Buscar condição">
      <div class="fi-cond-lista" id="fiCondLista"></div>
      <div class="ga-modal-acoes">
        <button type="button" class="ga-btn-principal" data-ga-fechar>Pronto</button>
      </div>`);
    const campo = overlay.querySelector('#fiBuscaCond');
    const lista = overlay.querySelector('#fiCondLista');

    function pintar() {
      const q = semAcento((campo.value || '').trim());
      const achadas = base.filter(c => !q ||
        semAcento(c.nome + ' ' + c.texto + ' ' + (c.tipo || '')).indexOf(q) >= 0);
      lista.innerHTML = achadas.length ? achadas.map(c => {
        const k = chaveCond(c.nome), t = tipoCond(c), tem = f.condicoes.indexOf(k) >= 0;
        return `
          <button type="button" class="fi-cond-opcao${tem ? ' fi-cond-opcao--on' : ''}"
                  style="--cond:${t ? t.cor : 'var(--rust-dark)'}" data-cond="${esc(k)}" aria-pressed="${tem}">
            <span class="fi-cond-opcao-cab">
              <span class="fi-cond-opcao-marca" aria-hidden="true">${tem ? '✓' : '＋'}</span>
              <span class="fi-cond-opcao-nome">${esc(c.nome)}</span>
              ${t ? `<span class="fi-cond-tipo">${esc(t.nome)}</span>` : ''}
            </span>
            <span class="fi-cond-opcao-txt">${esc(c.texto)}</span>
          </button>`;
      }).join('') : '<p class="fi-busca-vazio">Nenhuma condição com isso.</p>';
    }
    campo.addEventListener('input', pintar);
    lista.addEventListener('click', e => {
      const b = e.target.closest('[data-cond]');
      if (!b) return;
      const k = b.dataset.cond, i = f.condicoes.indexOf(k);
      const antes = window.GA_HistoricoJogo?.foto(f, ['condicoes']);
      if (i >= 0) f.condicoes.splice(i, 1); else f.condicoes.push(k);
      registrarHistoricoFicha(f, (i >= 0 ? 'Removeu ' : 'Adicionou ') + 'condição ' + k, antes);
      sujar(f.id, 'condicoes');
      salvar();
      pintar();
      render();          // a fileira de etiquetas atrás do modal acompanha
    });
    pintar();
    campo.focus();
  }

  //  `inicio` (⬆ subir de nível, 08/12/2026): { grupo: 'classe', classe:
  //  '<básica>' } abre já nos poderes da classe que subiu.
  function abrirBuscaPoder(f, campo, inicio) {
    if (esperarRegras(() => abrirBuscaPoder(f, campo, inicio))) return null;
    //  A busca é ESCOPADA ao cartão que a abriu (23/09/2026): o de raça e
    //  origem só acha habilidade de raça e poder de origem; o de classe e
    //  poderes acha o resto, com o poder de raça, os DE classe (GA_PODERES_
    //  CLASSE) e as habilidades FIXAS de toda classe (28/09/2026), para
    //  poder pegar a de OUTRA classe — Ataque Furtivo num cavaleiro. O
    //  grupo "⚔ Classe" abre a segunda fileira de chips, uma por classe,
    //  com as DA FICHA na frente — quase sempre é uma delas.
    const daClasse = campo === 'classePoderes';
    const base = (window.GA_PODERES || []).filter(p => blocoDoGrupo(p.grupo) === campo)
      .concat(daClasse ? baseClasse() : [])
      .concat(daClasse ? todasFixasPseudo() : [])
      .concat(daClasse ? dadivasComoPoderes() : []);
    const gruposAqui = gruposDePoder().filter(g => g.chave !== 'livre' && blocoDoGrupo(g.chave) === campo);
    if (!base.length || !window.GA_abrirModal) return null;

    const overlay = window.GA_abrirModal(`
      <div class="ga-modal-cab">
        <span>✨ ${daClasse ? 'Adicionar poder' : 'Adicionar habilidade'}</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button>
      </div>
      <div id="fiPodCorpo"></div>`);
    const corpo = overlay.querySelector('#fiPodCorpo');
    let grupo = (inicio && inicio.grupo) || '';        // '' = todos
    let classe = (inicio && inicio.classe) || '';      // dentro de ⚔ Classe: '' = todas
    let distAberta = '';   // dentro de 🎖 Distinção: '' = a vitrine de cartões

    //  As classes que ESTA ficha tem, já resolvendo a variante para a
    //  básica ("ambas são a mesma classe", Heróis de Arton, p. 22).
    function minhasClasses() {
      const vistas = [];
      f.classes.forEach(c => {
        const k = classeDosPoderes(c.classe);
        if (k && listaDeClasse(k) && vistas.indexOf(k) < 0) vistas.push(k);
      });
      return vistas;
    }
    //  ── A VITRINE DE DISTINÇÕES (05/10/2026) ───────────────────────
    //  Pedido dele: "na parte de adicionar poderes da distinção seria
    //  interessante ter o card DA distinção e não os poderes soltos".
    //  Com os dois livros são 59 distinções e 365 poderes — uma lista
    //  achatada obriga a saber o nome do poder ANTES de procurá-lo, que
    //  é o contrário de como se escolhe uma distinção na mesa: primeiro
    //  se escolhe a ORDEM, depois o que aprender dentro dela.
    //
    //  Então o chip 🎖 Distinção passa a mostrar um cartão por distinção
    //  (nome, deus, livro e página, a marca, quantos poderes), e só
    //  depois de entrar em uma é que aparecem os poderes dela.
    //
    //  A marca é o que o livro chama de automática: "o personagem recebe
    //  sempre a marca da distinção correspondente e ganha acesso a seus
    //  poderes" (Deuses de Arton, p. 68; Heróis de Arton, p. 104). Por
    //  isso o botão de entrar TRAZ a marca — e, por isso mesmo, ele diz
    //  o que vai fazer antes de fazer.
    function distincoesDaBase() {
      const mapa = {};
      base.forEach(p => {
        if (p.grupo !== 'distincao' || !p.distincao) return;
        const d = mapa[p.distincao] || (mapa[p.distincao] = {
          slug: p.distincao, nome: p.tags || p.distincao, deus: '', livro: p.livro,
          pagIni: p.pagina || 0, pagFim: p.pagina || 0, marca: null, poderes: [],
        });
        if (p.deus && !d.deus) d.deus = p.deus;
        if (p.pagina) {
          d.pagIni = d.pagIni ? Math.min(d.pagIni, p.pagina) : p.pagina;
          d.pagFim = Math.max(d.pagFim, p.pagina);
        }
        if (p.marca) d.marca = p; else d.poderes.push(p);
      });
      return Object.keys(mapa).map(k => mapa[k])
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    }
    //  Quantos poderes DESTA distinção a ficha já tem (sem a marca) — é a
    //  mesma conta que faz os poderes crescerem, então o cartão já mostra
    //  o número que o "Agora:" vai usar.
    function quantosNaFicha(slug) {
      return f.poderes.filter(p => p.grupo === 'distincao' &&
        (p.distincao || '') === slug && !p.marca).length;
    }
    function temAMarca(slug) {
      return f.poderes.some(p => p.grupo === 'distincao' &&
        (p.distincao || '') === slug && p.marca);
    }

    //  A ressalva impressa da variante, quando a ficha tem uma delas.
    function ressalvas() {
      return f.classes.map(c => ({ v: ressalvaDaVariante(c.classe), C: D.classe(c.classe) }))
        .filter(x => x.v && x.C)
        .filter((x, i, t) => t.findIndex(y => y.C.chave === x.C.chave) === i);
    }

    function telaBusca(termo) {
      const chips = [{ chave: '', nome: 'Todos', emoji: '✨', quantos: base.length }]
        .concat(gruposAqui)
        .map(g => `<button type="button" class="fi-pod-chip${grupo === g.chave ? ' fi-pod-chip--on' : ''}"
                data-grupo="${esc(g.chave)}">${g.emoji} ${esc(g.nome)} <em>${g.quantos}</em></button>`).join('');
      const minhas = minhasClasses();
      const ordem = listasDeClasse().slice().sort((a, b) => {
        const ma = minhas.indexOf(a.chave) >= 0, mb = minhas.indexOf(b.chave) >= 0;
        return ma === mb ? a.nome.localeCompare(b.nome, 'pt-BR') : (ma ? -1 : 1);
      });
      const chipsClasse = grupo !== 'classe' ? '' : `
        <div class="fi-pod-chips fi-pod-chips--classe" id="fiPodClasses">
          <button type="button" class="fi-pod-chip${classe ? '' : ' fi-pod-chip--on'}" data-classe="">
            Todas <em>${baseClasse().length}</em></button>
          ${ordem.map(L => `<button type="button" class="fi-pod-chip${classe === L.chave ? ' fi-pod-chip--on' : ''}${
              minhas.indexOf(L.chave) >= 0 ? ' fi-pod-chip--minha' : ''}" data-classe="${esc(L.chave)}"
              ${minhas.indexOf(L.chave) >= 0 ? 'title="Uma das classes desta ficha"' : ''}
            >${minhas.indexOf(L.chave) >= 0 ? '★ ' : ''}${esc(L.nome)} <em>${L.quantos}</em></button>`).join('')}
        </div>
        ${ressalvas().map(x => `<p class="fi-pod-ressalva">⚠ <strong>${esc(x.C.nome)}</strong> usa a lista do
          ${esc((D.classe(D.basicaDe(x.C.chave)) || {}).nome || '')} — ${esc(x.v.nota)}
          <em>(Heróis de Arton, p. ${x.v.pagina})</em></p>`).join('')}`;
      //  Dentro de uma distinção: a faixa de volta, no lugar dos chips.
      const dAberta = distAberta ? distincoesDaBase().filter(d => d.slug === distAberta)[0] : null;
      const faixaDist = !dAberta ? '' : `
        <div class="fi-dist-faixa">
          <button type="button" class="fi-pod-chip" data-dist-voltar>← todas as distinções</button>
          <span class="fi-dist-faixa-nome">🎖 ${esc(dAberta.nome)}</span>
          ${dAberta.deus ? `<span class="fi-pod-tag fi-pod-tag--deus">${esc(dAberta.deus)}</span>` : ''}
          <span class="fi-dist-faixa-conta">${temAMarca(dAberta.slug) ? 'marca + ' : ''}${
            quantosNaFicha(dAberta.slug)} de ${dAberta.poderes.length} poderes na ficha</span>
        </div>
        ${temAMarca(dAberta.slug) ? '' : `<p class="fi-pod-ressalva fi-dist-aviso">🎖 Você ainda não é
          <strong>${esc(dAberta.nome)}</strong>. Ao entrar na distinção o personagem recebe a marca
          <strong>${esc(dAberta.marca ? dAberta.marca.nome : '')}</strong> — ela é automática, está
          primeiro na lista, e <em>não conta</em> na soma que faz os outros poderes crescerem.</p>`}`;
      corpo.innerHTML = `
        <p class="ga-modal-dica">${daClasse
          ? 'Os ' + base.length + ' poderes deste cartão — <strong>com os ' + baseClasse().length +
            ' de classe e as habilidades fixas de toda classe</strong>. Busque pelo nome, pelo texto, pelo deus ou pela classe'
          : 'As ' + base.length + ' habilidades de raça e origem dos livros. Busque pelo nome, pelo texto ou pela raça'} — ou filtre
          pelo grupo.</p>
        <div class="fi-pod-chips" id="fiPodChips">${chips}</div>
        ${chipsClasse}
        ${faixaDist}
        <input type="text" class="fi-busca-mag" id="fiBuscaPod" placeholder="${
          grupo === 'distincao' && !distAberta
            ? 'o nome da distinção, o deus, ou um poder dela…'
            : 'esquiva, fúria, lefou, Wynna, +2 em Luta…'}"
               autocomplete="off" aria-label="Buscar poder" value="${esc(termo || '')}">
        <div class="fi-busca-res" id="fiPodRes"></div>`;
      const campo = corpo.querySelector('#fiBuscaPod');
      const res = corpo.querySelector('#fiPodRes');
      const jaTem = {};
      f.poderes.forEach(p => { if (p.pid) jaTem[p.pid] = true; });
      //  As fixas não moram em f.poderes: o "já está" delas é estar na
      //  ficha por classe+nível (e não removida) ou acrescentada à mão.
      base.forEach(p => { if (p.ehFixa && fixaNaFicha(f, p.classe, p.nome)) jaTem[p.id] = true; });

      //  O rótulo de uma fixa: "Habilidade de <classe>", com o 🎓 — não
      //  "Poder de <classe>", que é a lista dos selecionáveis.
      function rotuloFixa(p) { return 'Habilidade de ' + esc((D.classe(p.classe) || {}).nome || p.classe); }

      //  A vitrine: um cartão por distinção, em vez dos poderes soltos.
      //  A busca aqui procura na distinção INTEIRA (nome, deus, livro e o
      //  texto de todos os poderes dela), para "clone sombrio" ou "trevas"
      //  acharem o sombra de Tenebra sem você saber o nome da ordem.
      function listarDistincoes(q) {
        const todas = distincoesDaBase().filter(d => {
          if (!q) return true;
          const tudo = [d.nome, d.deus, (window.GA_PODERES_LIVROS || {})[d.livro] || '',
            d.marca ? d.marca.nome + ' ' + (d.marca.texto || []).join(' ') : '',
            d.poderes.map(p => p.nome + ' ' + (p.texto || []).join(' ')).join(' ')].join(' ');
          return semAcento(tudo).indexOf(q) >= 0;
        });
        if (!todas.length) {
          res.innerHTML = '<p class="fi-busca-vazio">Nenhuma distinção com isso.</p>';
          return;
        }
        res.innerHTML = '<div class="fi-dist-vitrine">' + todas.map(d => {
          const n = quantosNaFicha(d.slug), tem = temAMarca(d.slug);
          const paginas = d.pagIni === d.pagFim ? 'p. ' + d.pagIni : 'p. ' + d.pagIni + '–' + d.pagFim;
          const fonte = ((window.GA_PODERES_LIVROS || {})[d.livro] || '') + ', ' + paginas;
          //  A primeira linha da marca é o floreio do livro: serve de
          //  "o que é esta distinção" sem eu inventar resumo nenhum.
          const resumo = d.marca ? ((d.marca.texto || [])[0] || '')
            .replace(/^Marca da distinção\.\s*/, '') : '';
          return `
            <button type="button" class="fi-dist-card${tem ? ' fi-dist-card--minha' : ''}" data-dist="${esc(d.slug)}">
              <span class="fi-dist-card-cab">
                <span class="fi-dist-card-nome">🎖 ${esc(d.nome)}</span>
                ${d.deus ? `<span class="fi-pod-tag fi-pod-tag--deus">${esc(d.deus)}</span>` : ''}
              </span>
              <span class="fi-dist-card-fonte">${esc(fonte)}</span>
              ${d.marca ? `<span class="fi-dist-card-marca">Marca: <strong>${esc(d.marca.nome)}</strong></span>` : ''}
              <span class="fi-dist-card-txt">${esc(resumo)}</span>
              <span class="fi-dist-card-pe">${tem
                ? `<em class="fi-dist-card-tem">✓ você já é — ${n} de ${d.poderes.length} poderes</em>`
                : `<em>${d.poderes.length} poderes</em>`}</span>
            </button>`;
        }).join('') + '</div>';
      }

      function listar() {
        const q = semAcento((campo.value || '').trim());
        //  🎖 Distinção sem nenhuma aberta: mostra as distinções, não os poderes.
        if (grupo === 'distincao' && !distAberta) return listarDistincoes(q);
        const achados = base.filter(p => {
          if (grupo && (p.classe ? 'classe' : p.grupo) !== grupo) return false;
          if (grupo === 'classe' && classe && p.classe !== classe) return false;
          if (distAberta && (p.distincao || '') !== distAberta) return false;
          if (!q) return true;
          const daClasse = p.classe ? (listaDeClasse(p.classe) || {}).nome || '' : '';
          //  As sub-opções das escolhas (herança do Moreau, bênção, presente…)
          //  também entram na busca: procurar "Raposa" ou "Sopro de Dragão" acha
          //  a raça dona.
          const escTexto = (p.escolhas || []).map(e => e.rotulo + ' ' +
            (e.opcoes || []).map(o => o.nome + ' ' + (o.texto || []).join(' ')).join(' ')).join(' ');
          return semAcento([p.nome, p.tags || '', p.deus || '', p.preReq || '', (p.texto || []).join(' '),
            escTexto, daClasse, (window.GA_PODERES_LIVROS || {})[p.livro] || ''].join(' ')).indexOf(q) >= 0;
        });
        //  Dentro de uma distinção, a MARCA vem primeiro: é o que se
        //  recebe ao entrar, e o resto é escolha.
        if (distAberta) achados.sort((a, b) => (b.marca ? 1 : 0) - (a.marca ? 1 : 0));
        const mostra = achados.slice(0, 60);
        res.innerHTML = mostra.length
          ? mostra.map(p => {
            const L = (!p.ehFixa && p.classe) ? listaDeClasse(p.classe) : null;
            const g = p.ehFixa ? { emoji: '🎓', nome: 'Habilidade de classe' }
              : (p.classe ? GRUPO_CLASSE : grupoDePoder(p.grupo));
            const rot = p.ehFixa ? rotuloFixa(p) : (L ? 'Poder de ' + esc(L.nome) : esc(g.nome));
            const fonte = fontePoder(p);
            return `
            <button type="button" class="fi-busca-item ${jaTem[p.id] ? 'fi-busca-item--tem' : ''}" data-pid="${esc(p.id)}">
              <span class="fi-busca-circ">${g.emoji}</span>
              <span class="fi-busca-nome">${esc(p.nome)}${p.magica ? ' ✦' : ''}${
                p.marca ? ' <em class="fi-busca-marca">marca da distinção</em>' : ''}${
                jaTem[p.id] ? ' <em>já está na ficha</em>' : ''}</span>
              <span class="fi-busca-meta">${rot}${p.tags ? ' · ' + esc(p.tags) : ''}${p.deus ? ' · ' + esc(p.deus) : ''}${fonte ? ' · ' + esc(fonte) : ''}</span>
              <span class="fi-busca-res-txt">${esc((p.texto || [])[0] || '')}</span>
            </button>`; }).join('') +
            (achados.length > mostra.length
              ? `<p class="fi-busca-vazio">…e mais ${achados.length - mostra.length}. Escreva mais para afinar.</p>` : '')
          : '<p class="fi-busca-vazio">Nenhum poder com isso. Se for caseiro, use o ✍ Escrever.</p>';
      }
      campo.addEventListener('input', listar);
      corpo.querySelector('#fiPodChips').addEventListener('click', e => {
        const b = e.target.closest('[data-grupo]');
        if (!b) return;
        grupo = b.dataset.grupo;
        if (grupo !== 'classe') classe = '';
        // entrando em ⚔ Classe com uma só classe na ficha, ela já vem aberta
        else if (!classe && minhasClasses().length === 1) classe = minhasClasses()[0];
        //  Trocar de chip sempre volta para a vitrine: estar "dentro" do
        //  bufão de Hyninn e clicar em ⚔ Classe não pode deixar o filtro
        //  da distinção ligado por baixo.
        distAberta = '';
        telaBusca(campo.value);
      });
      //  A faixa de volta da distinção aberta.
      const faixa = corpo.querySelector('.fi-dist-faixa');
      if (faixa) faixa.addEventListener('click', e => {
        if (!e.target.closest('[data-dist-voltar]')) return;
        distAberta = '';
        telaBusca(campo.value);
      });
      const fileira = corpo.querySelector('#fiPodClasses');
      if (fileira) fileira.addEventListener('click', e => {
        const b = e.target.closest('[data-classe]');
        if (!b) return;
        classe = b.dataset.classe;
        telaBusca(campo.value);
      });
      res.addEventListener('click', e => {
        //  Entrar numa distinção: limpa a busca, porque o que ela filtrava
        //  era a lista de distinções, e dentro já se vê tudo de uma vez.
        const d = e.target.closest('[data-dist]');
        if (d) { distAberta = d.dataset.dist; return telaBusca(''); }
        const b = e.target.closest('[data-pid]');
        if (b) telaPoder(b.dataset.pid, campo.value);
      });
      listar();
      campo.focus();
    }

    // segundo passo: leu o poder inteiro, e aí decide
    function telaPoder(pid, termo) {
      const b = daBasePoder(pid);
      if (!b) return;
      //  A fixa não vive em f.poderes: o "já está" dela é a conta de classe.
      const jaTem = b.ehFixa ? fixaNaFicha(f, b.classe, b.nome) : f.poderes.some(x => x.pid === pid);
      const L = (!b.ehFixa && b.classe) ? listaDeClasse(b.classe) : null;
      const g = b.ehFixa ? { emoji: '🎓', nome: 'Habilidade de classe' }
        : (b.classe ? GRUPO_CLASSE : grupoDePoder(b.grupo));
      const rot = b.ehFixa ? 'Habilidade de ' + esc((D.classe(b.classe) || {}).nome || b.classe)
        : (L ? 'Poder de ' + esc(L.nome) : esc(g.nome));
      const fonte = fontePoder(b);
      //  RAÇA: se tem mais de uma habilidade-base, deixa ESCOLHER quais pegar
      //  (tudo marcado por padrão — o caso comum é a raça inteira; serve o
      //  Osteon/Yidishan). E se tem GRUPOS DE ESCOLHA (b.escolhas: herança do
      //  Moreau, bênçãos de Kallyanach, passos do Duende…), cada grupo vira
      //  sub-cards — "escolha 1" é rádio; "escolha N" é caixa com limite.
      const naFicha = jaTem;
      const escolhas = (b.grupo === 'raca-hab' && !naFicha && Array.isArray(b.escolhas)) ? b.escolhas : [];
      const escolheBase = b.grupo === 'raca-hab' && (b.texto || []).length > 1 && !naFicha;
      const interativo = escolheBase || escolhas.length > 0;
      const mostraCont = escolheBase && !escolhas.length;
      const baseHtml = escolheBase
        ? '<p class="fi-pod-escolha-cab">' + (escolhas.length ? 'Habilidades base' : 'Quais habilidades pegar?') +
          ' <span>desmarque o que não for pegar</span></p>' +
          (b.texto || []).map((t, i) =>
            `<label class="fi-pod-escolha"><input type="checkbox" data-hab="${i}" checked><span>${esc(t)}</span></label>`).join('')
        : (b.texto || []).map(t => '<p>' + esc(t) + '</p>').join('');
      const escolhasHtml = escolhas.map((e, gi) => {
        const lim = (typeof e.escolher === 'number' && e.escolher > 0) ? e.escolher : 0;
        const conta = lim ? `<em class="fi-pod-grupo-conta" data-conta="${gi}">0/${lim}</em>` : '';
        const nota = e.nota ? `<p class="fi-pod-grupo-nota">${esc(e.nota)}</p>` : '';
        const ops = e.opcoes.map((o, oi) => {
          const ctrl = `<input type="checkbox" data-esc="${gi}" data-opt="${oi}">`;
          const linhas = (o.texto || []).map(t => `<span class="fi-pod-sub-linha">${esc(t)}</span>`).join('');
          return `<label class="fi-pod-sub fi-pod-sub--off">${ctrl}<span class="fi-pod-sub-txt"><strong>${esc(o.nome)}</strong>${linhas}</span></label>`;
        }).join('');
        return `<div class="fi-pod-grupo" data-grupo="${gi}">
          <p class="fi-pod-grupo-cab">${esc(e.rotulo)}${lim ? ' · escolha ' + lim : ''} ${conta}</p>
          ${nota}<div class="fi-pod-subs">${ops}</div></div>`;
      }).join('');
      corpo.innerHTML = `
        <div class="fi-mag-topo">
          <button type="button" class="fi-mag-voltar" data-voltar>← voltar à busca</button>
          <strong class="fi-mag-titulo">${esc(b.nome)}</strong>
        </div>
        <p class="fi-pod-ficha">${g.emoji} ${rot}${b.tags ? ' · ' + esc(b.tags) : ''}${b.deus ? ' · ' + esc(b.deus) : ''}${fonte ? ' · ' + esc(fonte) : ''}${b.magica ? ' · <span class="fi-pod-magica" title="' + esc(DICA_MAGICA) + '">✦<span>mágica</span></span>' : ''}</p>
        ${b.ehFixa ? `<p class="fi-pod-req"><strong>Habilidade fixa</strong> — normalmente vem por classe e nível (${b.nivelFixa}º). Acrescente à mão só quando um poder a concede (o Cavaleiro Bandido ganha Ataque Furtivo).</p>` : ''}
        <div class="fi-mag-texto">
          ${baseHtml}
          ${escolhasHtml}
          ${b.quadro ? '<div class="fi-pod-quadro"><strong>' + esc(b.quadro.titulo) + '</strong>' +
            (b.quadro.texto || []).map(t => '<p>' + esc(t) + '</p>').join('') + '</div>' : ''}
          ${b.preReq ? '<p class="fi-pod-req"><strong>Pré-requisito:</strong> ' + esc(b.preReq) + '</p>' : ''}
          ${b.custo ? '<p class="fi-pod-req"><strong>Custo:</strong> ' + esc(b.custo) + '</p>' : ''}
        </div>
        <div class="ga-modal-acoes">
          <button type="button" class="ga-btn-sec" data-voltar>← Voltar</button>
          <button type="button" class="ga-btn-principal" data-add ${naFicha ? 'disabled' : ''}>
            ${naFicha ? '✓ já está na ficha'
              : (interativo ? '＋ Adicionar' + (mostraCont ? ' (<span data-cont>' + (b.texto || []).length + '</span>)' : '')
              : (b.ehFixa ? '＋ Acrescentar esta habilidade' : '＋ Adicionar este poder'))}</button>
        </div>`;
      corpo.querySelectorAll('[data-voltar]').forEach(x => x.addEventListener('click', () => telaBusca(termo)));
      const add = corpo.querySelector('[data-add]');
      function habsMarcadas() {
        return Array.prototype.slice.call(corpo.querySelectorAll('[data-hab]'))
          .filter(c => c.checked).map(c => +c.dataset.hab);
      }
      function opcMarcadas(gi) {
        return Array.prototype.slice.call(corpo.querySelectorAll('[data-esc="' + gi + '"]'))
          .filter(c => c.checked).map(c => +c.dataset.opt);
      }
      //  Cada grupo de escolha: conta, trava no limite (caixas) e esmaece o não marcado.
      escolhas.forEach((e, gi) => {
        const lim = (typeof e.escolher === 'number' && e.escolher > 0) ? e.escolher : 0;
        const conta = corpo.querySelector('[data-conta="' + gi + '"]');
        const inputs = Array.prototype.slice.call(corpo.querySelectorAll('[data-esc="' + gi + '"]'));
        function att() {
          const marc = opcMarcadas(gi);
          if (conta) conta.textContent = marc.length + '/' + lim;
          if (lim) inputs.forEach(c => { if (!c.checked) c.disabled = marc.length >= lim; });
          inputs.forEach(c => { const l = c.closest('.fi-pod-sub'); if (l) l.classList.toggle('fi-pod-sub--off', !c.checked); });
        }
        inputs.forEach(c => c.addEventListener('change', att));
        att();
      });
      if (mostraCont && add) {
        const cont = add.querySelector('[data-cont]');
        corpo.querySelectorAll('[data-hab]').forEach(c => c.addEventListener('change', () => {
          const n = habsMarcadas().length;
          if (cont) cont.textContent = n;
          add.disabled = n === 0;
        }));
      }
      if (add) add.addEventListener('click', () => {
        if (naFicha) return;
        autoAntesDeGanhar(f);
        if (b.ehFixa) {
          adicionarFixa(f, b.classe, b.nome);
          sujar(f.id, 'fixasExtras');
          sujar(f.id, 'fixasRemovidas');
        } else {
          let linhas;
          if (interativo) {
            linhas = (b.texto || []).filter((_, i) => !escolheBase || habsMarcadas().indexOf(i) >= 0);
            escolhas.forEach((e, gi) => opcMarcadas(gi).forEach(oi => { linhas = linhas.concat(e.opcoes[oi].texto || []); }));
            if (!linhas.length) return;
          } else {
            linhas = (b.texto || []).slice();
          }
          f.poderes.push({
            id: novoId(), pid: b.id, nome: b.nome, grupo: b.classe ? 'classe' : b.grupo,
            classe: b.classe || '', distincao: b.distincao || '', marca: !!b.marca,
            magica: !!b.magica, livro: b.livro || '',
            pagina: b.pagina || 0, tags: b.tags || '', deus: b.deus || '', preReq: b.preReq || '',
            custo: b.custo || '', texto: linhas, obs: '', contaTormenta: false,
          });
          sujar(f.id, 'poderes');
        }
        salvar();
        overlay._fechar();
        render();
      });
    }

    telaBusca('');
    return overlay;
  }

  //  O poder que não está na base: os de CLASSE (que ficaram para outra
  //  hora) e os caseiros. Fica com o grupo que a pessoa escolher e o
  //  texto que ela escrever — o resto do cartão funciona igual.
  function escreverPoder(f, i, campo) {
    if (!window.GA_abrirModal) return;
    const p = (typeof i === 'number') ? f.poderes[i] : null;
    if (typeof i === 'number' && !p) return;
    //  Editando, o cartão é o do próprio poder; escrevendo, é o que
    //  clicou. Os grupos oferecidos são só os DAQUELE cartão — um poder
    //  escrito à mão não pula para o outro cartão sem querer.
    campo = campo || (p ? blocoDoGrupo(p.grupo) : 'classePoderes');
    const daClasse = campo === 'classePoderes';
    const gruposAqui = gruposDePoder().filter(g => blocoDoGrupo(g.chave) === campo);
    const grupoPadrao = p ? p.grupo : (daClasse ? 'livre' : 'raca-hab');
    const overlay = window.GA_abrirModal(`
      <div class="ga-modal-cab">
        <span>✍ ${p ? 'Editar' : 'Escrever'} ${daClasse ? 'um poder' : 'uma habilidade'}</span>
        <button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button>
      </div>
      <p class="ga-modal-dica">Para o que não está nos livros: o caseiro, o que o mestre inventou, a
        variação da mesa. Uma linha em branco separa parágrafos.</p>
      <label class="fi-campo"><span class="fi-rot">Nome</span>
        <input type="text" class="fi-txt" id="fiPodNome" autocomplete="off"
               value="${p ? esc(p.nome) : ''}" placeholder="${daClasse ? 'Golpe Pessoal, Fúria do Bárbaro…' : 'Visão na Penumbra, Herança…'}"></label>
      <label class="fi-campo"><span class="fi-rot">Grupo</span>
        <select class="fi-sel" id="fiPodGrupo">${gruposAqui.map(g =>
          `<option value="${esc(g.chave)}"${g.chave === grupoPadrao ? ' selected' : ''}>${g.emoji} ${esc(g.nome)}</option>`).join('')}</select></label>
      <label class="fi-campo" id="fiPodClasseCampo" ${p && p.grupo === 'classe' ? '' : 'hidden'}>
        <span class="fi-rot">De qual classe</span>
        <select class="fi-sel" id="fiPodClasse">
          <option value="">— nenhuma —</option>
          ${listasDeClasse().map(L =>
            `<option value="${esc(L.chave)}"${p && p.classe === L.chave ? ' selected' : ''}>${esc(L.nome)}</option>`).join('')}
        </select></label>
      <label class="fi-campo"><span class="fi-rot">Texto</span>
        <textarea class="fi-txt fi-pod-area" id="fiPodTexto" rows="6"
                  placeholder="o que o poder faz, como está escrito">${p ? esc((p.texto || []).join('\n\n')) : ''}</textarea></label>
      <div class="ga-modal-acoes">
        <button type="button" class="ga-btn-sec" data-ga-fechar>Cancelar</button>
        <button type="button" class="ga-btn-principal" id="fiPodSalvar">${p ? 'Salvar' : '＋ Adicionar'}</button>
      </div>`);
    const campoNome = overlay.querySelector('#fiPodNome');
    // "de qual classe" só faz sentido no grupo ⚔ Classe
    const selGrupo = overlay.querySelector('#fiPodGrupo');
    const campoClasse = overlay.querySelector('#fiPodClasseCampo');
    selGrupo.addEventListener('change', () => { campoClasse.hidden = selGrupo.value !== 'classe'; });
    overlay.querySelector('#fiPodSalvar').addEventListener('click', () => {
      const nome = (campoNome.value || '').trim();
      if (!nome) return campoNome.focus();
      const texto = (overlay.querySelector('#fiPodTexto').value || '')
        .split(/\n{2,}/).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
      const grupo = selGrupo.value || 'livre';
      const classe = grupo === 'classe' ? (overlay.querySelector('#fiPodClasse').value || '') : '';
      if (p) {
        p.nome = nome; p.grupo = grupo; p.classe = classe; p.texto = texto;
      } else {
        f.poderes.push({
          id: novoId(), pid: '', nome: nome, grupo: grupo, classe: classe, magica: false,
          livro: '', pagina: 0, tags: '', deus: '', preReq: '', custo: '', texto: texto,
          obs: '', contaTormenta: false,
        });
      }
      sujar(f.id, 'poderes');
      salvar();
      overlay._fechar();
      render();
    });
    campoNome.focus();
  }

  // ═══ O QUE A FICHA EMPRESTA AO RESTO DO SITE ══════════════════════
  //  Duas portas, as duas de mão única: quem chama sabe da ficha, e a
  //  ficha não sabe de quem chama. A lista de iniciativa PERGUNTA os
  //  números (`visiveis`), e a 🏪 Loja ENTREGA um item comprado
  //  (`receberItem`). Nenhuma das duas traz nada de criatura para cá —
  //  a fronteira de docs/ficha-do-jogador.md continua onde estava.
  const ouvintes = [];
  function escutar(cb) { if (typeof cb === 'function') ouvintes.push(cb); }
  function avisar() {
    ouvintes.forEach(cb => {
      try { cb(); } catch (e) { console.warn('[ficha] ouvinte:', e && e.message); }
    });
  }

  //  Todas as fichas que ESTE navegador enxerga: as minhas (o
  //  localStorage) e as que o banco me deixa ler — para o jogador, as
  //  dele em outro aparelho; para o mestre, as da mesa inteira. Vão com
  //  os números JÁ CALCULADOS: quem recebe não repete conta nenhuma do
  //  livro, e por isso não precisa conhecer o modelo da ficha.
  function grupoCru() {
    const sala = (window.GA_FichaMesa && window.GA_FichaMesa.estado().sala) || '';
    const saida = [];
    const juntar = (f, dono) => { if (f && typeof f === 'object' && f.pv && !f.contaSo && sala && f.mesa === sala && !foraDaMesa(f)) saida.push({ f: f, dono: dono }); };
    dados.fichas.forEach(f => juntar(f, meuUid));
    Object.keys(remotas).forEach(uid => { if (uid !== meuUid) Object.values(remotas[uid] || {}).forEach(f => juntar(f, uid)); });
    return saida;
  }
  function grupoDaMesa() {
    const aparas = l => (l || []).filter(x => x.valor || x.do_).map(x => [x.valor, x.do_].filter(Boolean).join(' ')).join(', ');
    return grupoCru().map(({ f, dono }) => ({
      id: f.id, dono: dono, minha: dono === meuUid, nome: quem(f), jogador: f.jogador || (dono === meuUid ? '' : nomeDoDono(dono, f)),
      nivel: nivel(f), patamar: patamar(nivel(f)), raca: f.raca || '', tamanho: f.tamanho || '', xp: Math.max(0, f.xp || 0),
      classes: f.classes.map(c => { const C = D.classe(c.classe); return (C ? C.nome : c.classe) + ' ' + c.nivel; }).filter(Boolean).join(' / '),
      pv: { atual: pvAtual(f), max: pvMax(f), temp: f.pv.temp || 0, manchado: manchado(f) },
      pm: { atual: pmAtual(f), max: pmMax(f), temp: f.pm.temp || 0 },
      defesa: defesa(f), desloc: deslocamento(f), deslocAgora: deslocamentoAgora(f), rd: rdTotal(f).v, reducoes: aparas(f.reducoes), resistencias: aparas(f.resistencias), imunidades: aparas(f.imunidades),
      pericias: D.PERICIAS.filter(p => !p.multipla).map(p => ({ k: p.chave, n: p.nome, v: valorPericia(f, p.chave), t: !!(f.pericias[p.chave] || {}).treinada, resist: !!p.resist })),
      oficios: f.oficios.map((o, i) => ({ n: nomeOficio(o), v: valorOficio(f, i) })),
      condicoes: condicoesDa(f).map(x => x.c.nome), livres: condLivres(f).filter(x => x.texto).map(x => (x.tipo === 'sustentada' ? '✋ ' : '✎ ') + x.texto),
      efeitos: (f.efeitosEmJogo || []).filter(e => e.ativo).map(e => (e.fonte || 'efeito') + (e.valor ? ' ' + sinal(e.valor) : '')),
      lesoes: lesoes(f), morto: !!f.morto, vital: pvAtual(f) <= 0 ? (f.morto ? 'morto' : 'caido') : '',
      tibares: f.tibares || 0, carga: cargaUsada(f), limite: cargaMax(f), atualizadoEm: f.atualizadoEm || 0,
    }));
  }

  function visiveis() {
    const saida = [];
    //  SÓ AS FICHAS DESTA CAMPANHA. Uma ficha presa a OUTRA mesa, ou travada
    //  "só na conta", não conta para a iniciativa da mesa atual — nem a
    //  minha, nem uma cópia que sobrou no nó desta mesa (resíduo de
    //  re-vínculo). É o mesmo filtro da lista `fichasDaMesa`; sem ele, a
    //  iniciativa de uma campanha mostrava o PV de uma ficha de outra (a
    //  linha do próprio mestre pegava a ficha dele mexida mais recentemente,
    //  fosse de que campanha fosse). Fora de mesa (sala conectada vazia) nada
    //  é filtrado por campanha: a lista local do mestre segue como era.
    const salaConectada = (window.GA_FichaMesa && window.GA_FichaMesa.estado().sala) || '';
    function daMesaAtual(f) {
      if (f.contaSo) return false;
      return !(f.mesa && salaConectada && f.mesa !== salaConectada);
    }
    function juntar(f, dono) {
      if (!f || typeof f !== 'object' || !f.pv) return;
      if (!daMesaAtual(f)) return;
      saida.push({
        id: f.id, dono: dono || '',
        mesa: f.mesa || '',      // a campanha a que a ficha está vinculada (o 🎯 controlador filtra por ela)
        inativa: foraDaMesa(f),  // ⏸ o mestre a deixou fora das ferramentas (quem já está na iniciativa continua)
        nome: f.nome || '', jogador: f.jogador || '',
        nivel: nivel(f),
        // O desempate da lista de iniciativa. Em T20 o modificador é a
        // Destreza — mas quem trocou o atributo da perícia Iniciativa
        // nesta ficha desempata com o dele, senão a lista contaria uma
        // história diferente da que o jogador está vendo na ficha.
        des: atr(f, atrPericia(D.pericia('iniciativa'), f.pericias.iniciativa)),
        pv: { atual: pvAtual(f), max: pvMax(f), temp: f.pv.temp || 0 },
        pm: { atual: pmAtual(f), max: pmMax(f), temp: f.pm.temp || 0 },
        defesa: defesa(f),
        morto: !!f.morto,           // fora de combate: o iniciativa.js usa para não montar
        //  🌡 o painel ao vivo do 🎯 Controlador mostra e controla o clima de cada
        //  jogador: precisa das condições (as do livro e as escritas à mão)
        condicoes: Array.isArray(f.condicoes) ? f.condicoes.slice() : [],
        condicoesLivres: (f.condicoesLivres || []).filter(l => l && l.tipo !== 'sustentada' && l.texto)
          .map(l => ({ tipo: l.tipo, texto: l.texto })),
        atualizadoEm: f.atualizadoEm || 0,
      });
    }
    dados.fichas.forEach(f => juntar(f, meuUid));
    Object.keys(remotas).forEach(uid => {
      if (uid === meuUid) return;                  // as minhas já foram
      const m = remotas[uid] || {};
      Object.keys(m).forEach(id => juntar(m[id], uid));
    });
    return saida;
  }

  //  Abrir uma ficha vindo DE FORA (o painel de iniciativa, clicando no
  //  PV). Troca a aba do site, entra na sub-aba certa e põe a ficha na
  //  tela — senão o clique "funcionava" numa aba que ninguém está vendo.
  function abrirNaTela(id) {
    const minha  = dados.fichas.some(f => f.id === id);
    const daMesa = fichasDaMesa().some(x => x.ficha.id === id);
    if (!minha && !daMesa) return false;
    abrirFicha(id);
    gravar(); render();
    const cont = document.getElementById('ficha-content');
    const sec  = cont ? cont.closest('section') : null;
    if (sec) {
      const link = document.querySelector('.nav-link[data-section="' + sec.id + '"]');
      if (link) link.click();
    }
    // no index a ficha divide a aba 📖 com os PDFs importados
    const sub = document.querySelector('[data-fi-subtabs] [data-fi-tab="ficha"]');
    if (sub) sub.click();
    if (cont && cont.scrollIntoView) cont.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return true;
  }

  //  UM ITEM COMPRADO NA LOJA. Chega só com o que qualquer item tem —
  //  nome, espaços, preço e uma anotação —, e daqui para dentro é a
  //  regra da p. 141 de sempre. Vai para a ficha ABERTA: se o mestre
  //  está com a ficha de um jogador na tela, o item cai na mochila dele
  //  (e a resposta diz de quem é, para ninguém dar espada ao vizinho).
  //
  //  O site não policia: se o dinheiro não cobre, o item vai do mesmo
  //  jeito e o T$ fica como estava — quem resolve é a mesa, não a tela.
  //  Quem clicou no 🎒, quando não é o dono da ficha: é o mestre
  //  comprando para um jogador, e o recibo tem de dizer isso — senão o
  //  jogador vê uma espada que não lembra de ter comprado.
  function quemComprou(f) {
    if (!donoDe(f.id)) return '';                  // a ficha é minha: não há o que explicar
    const e = window.GA_FichaMesa ? window.GA_FichaMesa.estado() : null;
    const u = e && e.usuario;
    return (u && (u.displayName || u.email)) || 'o mestre';
  }

  function receberItem(item) {
    const f = fichaAberta();
    if (!f) return { ok: false, motivo: 'sem-ficha' };
    const nome = String((item && item.nome) || '').trim();
    if (!nome) return { ok: false, motivo: 'sem-nome' };
    const antesHistorico = window.GA_HistoricoJogo?.foto(f, ['inventario', 'tibares', 'compras']);

    const qtd     = Math.max(1, parseInt(item.qtd, 10) || 1);
    const espacos = (typeof item.espacos === 'number' && isFinite(item.espacos)) ? item.espacos : 1;
    const preco   = (typeof item.preco === 'number' && isFinite(item.preco) && item.preco > 0) ? item.preco : null;

    // o mesmo item comprado duas vezes vira "×2", não duas linhas iguais
    const chaveNome = s => String(s || '').trim().toLowerCase();
    //  (o item com história — avariado, mágico… — não recebe a espada nova)
    const igual = f.inventario.find(it =>
      chaveNome(it.nome) === chaveNome(nome) && it.cada !== false && it.espacos === espacos && !objetoMexido(it));
    //  📖 o nome no catálogo (10/12/2026): é por ele que a descrição se acha
    const cat = String((item && item.cat) || '').trim().slice(0, 80);
    if (igual) { igual.qtd = (igual.qtd || 0) + qtd; if (cat && !igual.cat) igual.cat = cat; }
    else {
      const nova = Object.assign({
        id: novoId(), nome: nome, qtd: qtd, espacos: espacos, cada: true,
        obs: String((item && item.obs) || ''), notas: '',
      }, cat ? { cat } : {});
      porDescricao(nova);                 // 📖 a descrição do livro já no texto do item
      f.inventario.push(nova);
    }
    sujar(f.id, 'inventario');

    let pagou = 0, faltou = 0;
    if (preco != null && item.pagar !== false) {
      const custo = arredonda(preco * qtd);
      if ((f.tibares || 0) >= custo) {
        f.tibares = arredonda((f.tibares || 0) - custo);
        pagou = custo;
        sujar(f.id, 'tibares');
      } else {
        faltou = custo;
      }
    }

    // o recibo, no fim da ficha. Vai para dentro da ficha (e sobe para a
    // mesa) de propósito: quem tem de consultar o que comprou é o dono
    // dela, e o mestre compra na tela dele.
    f.compras.unshift({
      quando: Date.now(), nome: nome, qtd: qtd,
      preco: preco == null ? 0 : arredonda(preco * qtd),
      pago: pagou, faltou: faltou,
      por: quemComprou(f),
    });
    f.compras = f.compras.slice(0, COMPRAS_MAX);
    registrarHistoricoFicha(f, 'Recebeu ' + nome + ' da loja', antesHistorico);
    sujar(f.id, 'compras');

    salvar(); render();
    const dono = donoDe(f.id);
    return {
      ok: true, nome: nome, qtd: qtd,
      personagem: f.nome || 'ficha sem nome',
      de: dono ? nomeDoDono(dono, f) : '',
      pagou: pagou, faltou: faltou, tibares: f.tibares || 0,
      carga: cargaUsada(f), limite: cargaMax(f), estadoCarga: estadoCarga(f),
    };
  }

  // ═══ AS SUB-ABAS DA 📖 FICHAS ═════════════════════════════════════
  //  Só o index.html tem duas: a ficha feita aqui e os PDFs importados
  //  (js/fichas.js, que continua dono do #fichas-content sem saber disto).
  //  No jogadores.html a aba é só a ficha, e esta função não acha nada.
  const SUBABA_KEY = 'grifosAlados.fichaSubaba';
  function ligarSubabas() {
    const nav = document.querySelector('[data-fi-subtabs]');
    if (!nav) return;
    let atual = 'ficha';
    try { atual = localStorage.getItem(SUBABA_KEY) || 'ficha'; } catch (e) {}
    function mostrar(qual) {
      try { localStorage.setItem(SUBABA_KEY, qual); } catch (e) {}
      nav.querySelectorAll('[data-fi-tab]').forEach(b =>
        b.classList.toggle('fi-subtab--ativa', b.dataset.fiTab === qual));
      document.querySelectorAll('[data-fi-panel]').forEach(p => {
        p.hidden = p.dataset.fiPanel !== qual;
      });
    }
    nav.addEventListener('click', e => {
      const b = e.target.closest('[data-fi-tab]');
      if (b) mostrar(b.dataset.fiTab);
    });
    mostrar(atual);
  }

  // ═══ INÍCIO ═══════════════════════════════════════════════════════
  function init() {
    ligarSubabas();
    const cont = document.getElementById('ficha-content');
    if (!cont || !D) return;                 // página que não tem a aba
    secao = cont.closest('section') || cont;
    carregar();
    carregarHistorico(dados.aberta);
    render();
    avisarAba('aqui', dados.aberta);
    secao.addEventListener('click', aoClicar);
    secao.addEventListener('input', aoEntrada);
    secao.addEventListener('change', aoMudar);
    secao.addEventListener('change', e => {
      const k = e.target.dataset && e.target.dataset.ro, f = fichaAberta(); if (!k || !f) return;
      if (k === 'escala') { f.regras.escaladaAlvo = +e.target.value; sujar(f.id, 'regras'); salvar(); render(); }
      else if (k === 'tipo' || k === 'local') roEscolha[k] = e.target.value;
    });
    //  🗡 o alvo do ataque (js/ataques-alvo.js guarda)
    secao.addEventListener('change', e => {
      const f = fichaAberta();
      if (!f || !e.target.matches || !e.target.matches('[data-alvo-sel]') || !AA()) return;
      AA().escolher(f.id, e.target.value);
      const nota = e.target.closest('[data-alvo-lugar]');
      if (nota) { const h = blocoAlvo(f, nota.dataset.alvoLugar), t = document.createElement('div'); t.innerHTML = h; const novo = t.querySelector('.fi-alvo-nota'), velho = nota.querySelector('.fi-alvo-nota'); if (novo && velho) velho.replaceWith(novo); }
    });
    secao.addEventListener('change', e => {
      const s = e.target.dataset && e.target.dataset.munSel, f = fichaAberta();
      if (s === undefined || !f) return;
      const a = f.ataques[+s];
      if (!a) return;
      a.municao = { item: e.target.value, gasta: !(a.municao && a.municao.gasta === false) };
      const it = munItem(f, a);
      if (it && abrirPacote(it)) sujar(f.id, 'inventario');
      sujar(f.id, 'ataques'); salvar(); render();
    });
    escutar(pintarFolhaCel);
    //  📦 a base de poderes e magias chegou (pacote "regras"): a ficha aberta
    //  se redesenha com o texto do livro e as contas que dependem dela (o peso
    //  da Tormenta). Com o cursor num campo da ficha, espera ele sair — o
    //  modelo já tem o que foi digitado, mas o redesenho tiraria o foco.
    document.addEventListener('ga-pacote', e => {
      if (!(e.detail && e.detail.nome === 'regras') || !fichaAberta()) return;
      const a = document.activeElement;
      if (a && secao.contains(a) && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) {
        a.addEventListener('focusout', () => setTimeout(render, 0), { once: true });
      } else render();
    });
    secao.addEventListener('focusin', aoFocarCampo);
    //  Fechar o popover do breakdown: clique fora dele (que não seja num
    //  ⓘ, pois esse é o próprio gatilho), Esc, ou a janela mudando de
    //  tamanho (a âncora saiu do lugar).
    document.addEventListener('click', e => {
      if (!_bdPop || _bdPop.hidden) return;
      if (e.target.closest('.fi-bd') || e.target.closest('[data-acao="breakdown"]')) return;
      fecharBreakdown();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharBreakdown(); });
    window.addEventListener('resize', fecharBreakdown);
    secao.addEventListener('mousedown', window.GA_richDescMousedown);
    secao.addEventListener('paste', window.GA_richPaste);
    // Ao fechar/esconder, só grava se ESTA aba tem edição pendente: uma aba
    // parada (com retrato talvez velho de TODAS as fichas) não escreve por
    // cima do que outra salvou. O ping "fechei" às abas irmãs vai sempre.
    window.addEventListener('beforeunload', () => { if (_sujo) salvarAgora(); avisarAba('fechei', dados.aberta); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && _sujo) salvarAgora();
    });

    // conversa entre abas: se outra aba do navegador gravar as MINHAS
    // fichas (criar uma, mexer no PV de outra…), esta relê — a menos que
    // tenha edição própria pendente. O `carregar` zera `dados.aberta`, então
    // guardo qual ficha estava aberta e a reabro se ela ainda existir, para
    // a releitura não fechar a ficha na cara de quem está olhando. Isto é
    // só a convergência local; a conferência com a mesa/conta é à parte.
    window.GA_SyncAbas({
      chave: STORAGE_KEY,
      sujo: () => _sujo,
      recarregar: () => {
        const abertaAntes = dados.aberta;
        carregar();
        if (abertaAntes && dados.fichas.some(f => f.id === abertaAntes)) dados.aberta = abertaAntes;
        render();
      }
    });
  }
  // O que o ficha-mesa.js chama. Ele cuida do Firebase; a ficha cuida
  // do modelo e da tela. Nenhum dos dois sabe do outro além disto.
  // As quatro últimas são as portas para o resto do site (a iniciativa
  // e a Loja) — ver "O QUE A FICHA EMPRESTA", mais acima.
  // ── 📦 O BAÚ DA BASE (30/11/2026) ────────────────────────────────
  //  O js/bau.js tira e põe itens por estas portas. Só entram as fichas
  //  DESTA campanha: as minhas e, para mestre e auxiliar, as da mesa.
  //  Não passa pelo "Histórico de jogo": desfazer lá devolveria o item à
  //  mochila sem tirá-lo do baú. Quem conta a história é o caderno do baú.
  function fichasDoBau() {
    const sala = (window.GA_FichaMesa && window.GA_FichaMesa.estado().sala) || '';
    const daqui = f => f && !f.contaSo && !(f.mesa && sala && f.mesa !== sala);
    const saida = dados.fichas.filter(daqui).map(f => ({ f: f, dono: null }));
    if (window.GA_Mesa && window.GA_Mesa.estado().transmite) Object.keys(remotas).forEach(uid => {
      if (uid === meuUid) return;
      Object.values(remotas[uid] || {}).forEach(f => {
        if (daqui(f) && Array.isArray(f.inventario) && !saida.some(x => x.f.id === f.id)) saida.push({ f: f, dono: uid });
      });
    });
    return saida;
  }
  function daListaDoBau(id) { return fichasDoBau().find(x => x.f.id === id) || null; }
  function fecharBau(x, grupos) {
    const f = x.f;
    grupos.forEach(g => sujar(f.id, g));
    //  o subir() do salvar só manda a ficha ABERTA; as outras vão daqui
    if (f.id !== dados.aberta && window.GA_FichaMesa && (x.dono || (!aguardando && !retidas[f.id]))) {
      const g = sujos[f.id]; delete sujos[f.id];
      window.GA_FichaMesa.publicar(f, x.dono, g);
    }
    salvarAgora(); render();
    return { nome: f.nome || 'Ficha sem nome', carga: cargaUsada(f), limite: cargaMax(f), estado: estadoCarga(f) };
  }
  const mesmoNome = (a, b) => semAcento(String(a || '')).trim() === semAcento(String(b || '')).trim();
  //  O que acompanha o item quando o monte INTEIRO sai: o ataque e a peça
  //  de Defesa de mesmo nome (sem isso a espada ficaria no baú e o ataque na ficha).
  function pecasDoItem(f, it) {
    const p = {};
    //  🧥 (10/12/2026) a armadura fora do corpo leva os números guardados:
    //  o baú e o tesouro já carregam as `pecas` inteiras (em texto), então
    //  a guardada vai junto sem mudar nenhum dos dois
    if (it.peca && it.peca.k) p.guardada = JSON.parse(JSON.stringify(it.peca));
    //  a peça ligada a ESTA linha (pelo 🧥 ou pelo 🎒) é dela, sem dúvida
    ['armadura', 'escudo'].forEach(k => { const pk = pecaDefesa(f, k); if (pk.itemId && pk.itemId === it.id) p[k] = pk; });
    if (!String(it.nome || '').trim() || f.inventario.some(o => o !== it && mesmoNome(o.nome, it.nome))) return p;
    const a = (f.ataques || []).find(x => mesmoNome(x.nome, it.nome));
    if (a) p.ataque = a;
    ['armadura', 'escudo'].forEach(k => { const pk = pecaDefesa(f, k); if (!p[k] && !pk.itemId && mesmoNome(pk.nome, it.nome)) p[k] = pk; });
    return p;
  }
  const bauPortas = {
    fichas: () => fichasDoBau().map(({ f, dono }) => ({
      id: f.id, nome: f.nome || 'Ficha sem nome', minha: !dono, daMesa: !!f.mesa, aberta: f.id === dados.aberta, inativa: foraDaMesa(f),
      tibares: f.tibares || 0, carga: cargaUsada(f), limite: cargaMax(f),
      inventario: f.inventario.map(i => ({ id: i.id, nome: i.nome, qtd: i.qtd, espacos: i.espacos, cada: i.cada, obs: i.obs, notas: i.notas })),
    })),
    //  Copia sem tirar: o baú grava primeiro e só depois a mochila perde.
    olhar: function (fichaId, itemId) {
      const x = daListaDoBau(fichaId), it = x && x.f.inventario.find(i => i.id === itemId);
      if (!it) return null;
      //  `obj` (🛡 dano, avaria, tipo): o estado viaja com o item
      return JSON.parse(JSON.stringify({ nome: it.nome, qtd: it.qtd, espacos: it.espacos, cada: it.cada !== false,
        obs: it.obs || '', notas: it.notas || '', pecas: pecasDoItem(x.f, it), obj: it.obj || null, cat: it.cat || '' }));
    },
    tirar: function (fichaId, itemId, qtd) {
      const x = daListaDoBau(fichaId), it = x && x.f.inventario.find(i => i.id === itemId);
      if (!it) return null;
      const grupos = ['inventario'];
      tirarDaMochila(x.f, it, qtd, grupos);
      return fecharBau(x, grupos);
    },
    //  ── 🎁 o tesouro em custódia (js/tesouro.js) ──
    //  null = a ficha não está neste aparelho (ou não é minha)
    temRecibo: function (fichaId, op) {
      const x = daListaDoBau(fichaId);
      return x && !x.dono ? x.f.recibos.indexOf(op) >= 0 : null;
    },
    //  Sai tudo de uma vez, com o recibo na MESMA gravação — ou não sai nada.
    entregar: function (fichaId, op, lista, t) {
      const x = daListaDoBau(fichaId);
      if (!x || x.dono) return null;
      const f = x.f, its = lista.map(l => f.inventario.find(i => i.id === l.id));
      if (its.some((it, k) => !it || it.qtd < lista[k].n) || (f.tibares || 0) < (t || 0)) return null;
      const grupos = ['inventario', 'recibos'];
      lista.forEach((l, k) => tirarDaMochila(f, its[k], l.n, grupos));
      if (t) { f.tibares = arredonda((f.tibares || 0) - t); grupos.push('tibares'); }
      f.recibos.push(op);
      return fecharBau(x, grupos);
    },
    //  Repetir o mesmo recibo não põe de novo: devolve como se tivesse posto.
    receber: function (fichaId, op, itens, t) {
      const x = daListaDoBau(fichaId);
      if (!x || x.dono) return null;
      const f = x.f, grupos = ['inventario', 'recibos'];
      if (f.recibos.indexOf(op) >= 0) return { nome: f.nome || 'Ficha sem nome', carga: cargaUsada(f), limite: cargaMax(f), repetido: true };
      itens.forEach(i => porNaMochila(f, i, grupos));
      if (t) { f.tibares = arredonda((f.tibares || 0) + t); grupos.push('tibares'); }
      f.recibos.push(op);
      return fecharBau(x, grupos);
    },
    por: function (fichaId, item) {
      const x = daListaDoBau(fichaId);
      if (!x) return null;
      const grupos = ['inventario'];
      porNaMochila(x.f, item, grupos);
      return fecharBau(x, grupos);
    },
    tibares: function (fichaId, delta) {
      const x = daListaDoBau(fichaId);
      if (!x) return null;
      const novo = arredonda((x.f.tibares || 0) + delta);
      if (novo < 0) return null;
      x.f.tibares = novo;
      return fecharBau(x, ['tibares']);
    },
    catalogo: catalogoDaLoja,
  };
  function porNaMochila(f, item, grupos) {
      //  as peças vieram do banco: passam pelo normalizar antes de entrar.
      //  O 🎒 escolhido à mão (itemId) aponta para um id da OUTRA ficha: aqui
      //  a peça se liga à linha que acabou de entrar
      const p = JSON.parse(JSON.stringify(item.pecas || {}));
      ['ataque', 'armadura', 'escudo'].forEach(k => { if (p[k]) delete p[k].itemId; });
      const comPeca = !!(p.armadura || p.escudo || p.guardada);
      //  🛡 só junta com o de mesmo estado: a espada avariada não some
      //  dentro da inteira (nem passa a avaria para ela). 🧥 Armadura com
      //  números guardados não se junta a nenhuma: cada uma tem os seus.
      const obj = normObjeto(item.obj), sinalObj = JSON.stringify(obj);
      const igual = item.cada !== false && !comPeca && f.inventario.find(i => i.cada !== false && mesmoNome(i.nome, item.nome) &&
        i.espacos === item.espacos && (i.obs || '') === (item.obs || '') && (!i.notas || !item.notas || i.notas === item.notas) &&
        JSON.stringify(normObjeto(i.obj)) === sinalObj && !i.peca);
      const cat = String(item.cat || '').trim().slice(0, 80);
      let linha = igual;
      if (igual) { igual.qtd += item.qtd; if (!igual.notas) igual.notas = item.notas || ''; if (cat && !igual.cat) igual.cat = cat; }
      else {
        linha = Object.assign({ id: novoId(), nome: item.nome, qtd: item.qtd, espacos: item.espacos, cada: item.cada !== false,
          obs: item.obs || '', notas: item.notas || '', aberto: false }, obj ? { obj: obj } : {}, cat ? { cat } : {});
        if (!temConteudo(linha.notas)) porDescricao(linha);   // 📖 só na caixa vazia: o texto de quem deu fica
        f.inventario.push(linha);
      }
      if (p.ataque && !f.ataques.some(a => mesmoNome(a.nome, p.ataque.nome))) {
        const a = (normalizar({ ataques: [p.ataque] }).ataques || [])[0];
        if (a) { a.id = novoId(); f.ataques.push(a); grupos.push('ataques'); }
      }
      ['armadura', 'escudo'].forEach(k => {
        if (!p[k]) return;
        const pk = pecaDefesa(f, k);
        //  já há outra peça vestida ali: o item vai só para a mochila, mas
        //  com os números que tinha (o 🧥 da linha veste quando ele quiser)
        if (String(pk.nome || '').trim() || pk.defesa) {
          if (!linha.peca) linha.peca = normPecaGuardada(Object.assign({}, p[k], { k }));
          return;
        }
        f.equipDefesa[k] = Object.assign(normalizar({ equipDefesa: { [k]: p[k] } }).equipDefesa[k], { itemId: linha.id });
        grupos.push('equipDefesa');
      });
      if (p.guardada && !linha.peca) { const g = normPecaGuardada(p.guardada); if (g) linha.peca = g; }
  }
  function tirarDaMochila(f, it, qtd, grupos) {
      if (qtd >= it.qtd) {
        const p = pecasDoItem(f, it);
        f.inventario.splice(f.inventario.indexOf(it), 1);
        if (p.ataque) { f.ataques.splice(f.ataques.indexOf(p.ataque), 1); grupos.push('ataques'); }
        ['armadura', 'escudo'].forEach(k => {
          if (p[k]) { f.equipDefesa[k] = { nome: '', defesa: 0, penalidade: 0, ativo: true, notas: '', aberto: false }; grupos.push('equipDefesa'); }
        });
      } else {
        if (it.cada === false) it.espacos = arredonda(it.espacos * (it.qtd - qtd) / it.qtd);
        it.qtd -= qtd;
      }
  }

  window.GA_Ficha = {
    bau: bauPortas,                    // 📦 o baú da base (js/bau.js)
    abertaId: () => dados.aberta || '',
    receberDaMesa: receberDaMesa,      // o banco mudou
    receberDaGaveta: receberDaGaveta,  // a conta mudou (as minhas, de qualquer aparelho)
    esperarConferencia: esperarConferencia, // entrou: o banco não entra por cima até conferir
    conferir: conferir,                // a gaveta (e a mesa) responderam: decide ficha a ficha
    mesaMudou: mesaMudou,              // login/papel mudou → redesenhar a barra
    minhasFichas: () => dados.fichas.slice(),
    referenciasCaderno: () => {
      const lista = dados.fichas.map(f => ({ f, dono: meuUid || 'local' }));
      if (window.GA_Mesa?.transmite()) Object.entries(remotas).forEach(([dono, fs]) => {
        Object.values(fs || {}).forEach(f => { if (!lista.some(x => x.f.id === f.id)) lista.push({ f, dono }); });
      });
      //  `divindade` e `concedidos` (só leitura): ao ascender, o Caderno diz
      //  ao mestre de quem ele era devoto e quais poderes dependiam disso
      //  (Deuses de Arton, p. 234) — a ficha continua sendo editada só aqui.
      return lista.map(({ f, dono }) => ({ id:f.id, nome:f.nome || 'Sem nome', dono,
        mesa: String(f.mesa || ''), mesaNome: String(f.mesaNome || ''), contaSo: !!f.contaSo, inativa: foraDaMesa(f),
        minha: dono === (meuUid || 'local'), donoNome: dono === (meuUid || 'local') ? '' : nomeDoDono(dono, f),
        divindade: String(f.divindade || ''),
        concedidos: (f.poderes || []).filter(p => p.grupo === 'concedido').map(p => String(p.nome || '')).filter(Boolean),
        inventario:(f.inventario || []).map(i => ({ id:i.id, nome:i.nome || 'Item sem nome' })) }));
    },
    //  O gerador (js/ficha-gerador.js) entrega uma ficha pré-preenchida;
    //  aqui ela passa pelo MESMO caminho da ＋ Nova ficha — normalizar,
    //  entra na lista, abre, salva, redesenha. Nasce sem campanha.
    criarEabrir: function (obj) {
      const nova = normalizar(obj || {});
      dados.fichas.push(nova);
      abrirFicha(nova.id);
      salvarAgora(); render();
      return nova;
    },
    recarregar: () => { carregar(); render(); },
    //  👥 (01/12/2026, js/grupo.js) as fichas DESTA campanha, com os números
    //  que o mestre consulta no meio do jogo. Só leitura, e só o que o banco
    //  já entrega a este navegador (mestre e auxiliar veem as da mesa).
    grupo: grupoDaMesa,
    //  🦉 (03/12/2026, ideia 3) a lista da vez no Owlbear: as magias de área de
    //  uma ficha do grupo, com os aprimoramentos LIGADOS e o custo. A ponte do
    //  mestre manda com o resumo; o jogador mira de lá e o PM sai quando cai.
    areasDaFicha: function (fichaId) {
      const par = grupoCru().find(x => x.f.id === fichaId);
      if (!par) return [];
      const f = par.f;
      return (f.magias || []).map(m => {
        let x = null;
        try { x = pedidoAreaDaMagia(f, m); } catch (e) { x = null; }
        //  `sem`: faltam PM agora (o botão do Owlbear fica aceso com 🔍: só para ver)
        return x ? Object.assign({ i: String(m.id || '').slice(0, 40) }, x.area, x.p.total > pmAtual(f) + (f.pm.temp || 0) ? { sem: true } : {}) : null;
      }).filter(Boolean).slice(0, 12)
        //  ✨ (04/12/2026) e os poderes com área (sacrários, rugido, auras, sopros)
        .concat((() => { try { return areasDosPoderes(f); } catch (e) { return []; } })()
          .map(x => Object.assign({ i: x.i }, x.area, (x.area.pm || 0) > pmAtual(f) + (f.pm.temp || 0) ? { sem: true } : {})).slice(0, 8));
    },
    //  🦶 a mesma regra de deslocamento para as criaturas (js/monstros.js)
    deslocComCondicoes: deslocComCondicoes,
    //  🙈 o bônus de um teste de qualquer ficha à vista, para a rolagem secreta
    bonusDe: function (fichaId, alvo) {
      const x = grupoCru().find(y => y.f.id === fichaId);
      if (!x || !alvo) return null;
      if (alvo.tipo === 'atributo') { const a = D.ATRIBUTOS.find(y => y.chave === alvo.chave); return a ? { bonus: atr(x.f, a.chave), rotulo: a.nome, ficha: quem(x.f) } : null; }
      const P = D.pericia(alvo.chave);
      return P ? { bonus: valorPericia(x.f, alvo.chave), rotulo: P.nome, ficha: quem(x.f) } : null;
    },
    visiveis: visiveis,                // as fichas que este navegador enxerga
    //  🌡 para o controlador do mestre: qual clima a ficha mostra e o nome da condição pela chave
    climaDaFicha: f => (f ? climaDa(f) : ''),
    condDoTexto: t => { const s = '-' + chaveCond(t || '') + '-'; const k = CLIMA_ORDEM.find(([c]) => s.indexOf('-' + c + '-') >= 0); return k ? k[0] : ''; },
    climasDaFicha: climasDaFicha,             // [{ chave, clima, nome, amao }] da mais forte à mais fraca
    climaEscolhido: climaEscolhido,           // (ficha, { nivel, previa, niveis }) → { clima, nivel, chave } na tela
    nomeCond: k => { const c = acharCond(k); return c ? c.nome : k; },
    aoMudar: escutar,                  // avisa quando qualquer número muda
    receberItem: receberItem,          // um item comprado na 🏪 Loja
    abrirNaTela: abrirNaTela,          // trazer uma ficha para a frente
    //  A iniciativa chama quando o turno chega numa ficha deste aparelho:
    //  abre o aviso de início de turno. Devolve false se a ficha não é daqui
    //  ou não há nada "por turno" a resolver.
    //  🌫 só para VER o clima (vitrine/teste): pinta um clima e uma dor (0–1)
    //  sem mexer em ficha nenhuma; fica preso nesta aba até recarregar (climaDemo() sem nada solta).
    //  🌡 o nível de cada ficha deste aparelho, vindo do 🎯 Controlador: { fichaId: { nivel, previa } }
    climaIntensidade: function (mapa) {
      const novo = {};
      Object.keys(mapa || {}).forEach(id => {
        const c = mapa[id] || {};
        const nv = x => Math.max(0, Math.min(4, Math.round(Number(x) || 0)));
        const niveis = {};
        Object.keys(c.niveis || {}).forEach(k => { if (typeof c.niveis[k] === 'number') niveis[k] = nv(c.niveis[k]); });
        novo[id] = { nivel: typeof c.nivel === 'number' ? nv(c.nivel) : 1, previa: String(c.previa || '').replace(/[^a-z]/g, ''), niveis: niveis };
      });
      if (JSON.stringify(novo) === JSON.stringify(climaPorFicha)) return;
      climaPorFicha = novo; pintarClima(fichaAberta());
    },
    climaDemo: function (clima, dor, nivel) {
      climaFixo = (clima || dor) ? { clima: clima || '', dor: dor || 0, nivel: nivel == null ? null : nivel } : null;
      pintarClima(fichaAberta());
    },
    avisoTurno: function (fichaId, rodada) {
      const f = (dados.fichas || []).find(x => x.id === fichaId);
      return f ? avisoDeTurno(f, rodada) : false;
    },
    //  ── DISPAROS DA MESA (25/11/2026) ─────────────────────────────
    //  O 🎯 controlador do mestre e o ✨ disparo para aliados (js/disparos.js)
    //  falam com a ficha só por estas duas portas, e só com as fichas DESTE
    //  aparelho — quem escreve a ficha é o dono dela, como sempre.
    //  O BÔNUS de um teste: o número que a própria ficha mostraria (já com
    //  treino, metade do nível, atributo, os ∑ do painel ⚡ e as lesões).
    //  A ficha mora NESTE aparelho? (só o dono aplica o que chega de fora)
    ehDaqui: function (fichaId) { return (dados.fichas || []).some(x => x.id === fichaId); },
    bonusTeste: function (fichaId, alvo) {
      const f = (dados.fichas || []).find(x => x.id === fichaId);
      if (!f || !alvo) return null;
      if (alvo.tipo === 'atributo') {
        const a = (D.ATRIBUTOS || []).find(x => x.chave === alvo.chave);
        return a ? { bonus: atr(f, a.chave), rotulo: a.nome, ficha: f.nome || 'Personagem' } : null;
      }
      const P = D.pericia(alvo.chave);
      return P ? { bonus: valorPericia(f, alvo.chave), rotulo: P.nome, ficha: f.nome || 'Personagem' } : null;
    },
    //  APLICAR o que chegou de fora: dano (com tipo), cura, uma condição do
    //  livro, ou um efeito no painel ⚡ (bônus com fonte e duração). Passa
    //  pelos mesmos caminhos dos botões da ficha (temporários primeiro, PV
    //  manchado, histórico de jogo) e sobe para a mesa por grupo. Devolve
    //  uma frase do que aconteceu, para o aviso do pop-up.
    //  "🛡 Não sofrer a condição" do pop-up do mestre (27/11/2026): tira a
    //  condição que o disparo pôs e o dano por turno que veio com ela.
    desfazerCondicao: function (fichaId, acao) {
      const f = (dados.fichas || []).find(x => x.id === fichaId);
      if (!f || !acao || !acao.condicao) return '';
      const k = chaveCond(String(acao.condicao));
      const i = f.condicoes.indexOf(k);
      if (i >= 0) { f.condicoes.splice(i, 1); sujar(f.id, 'condicoes'); }
      if (acao.condTurno && acao.condTurno.dado) {
        const pre = String(acao.condicao).slice(0, 40);
        for (let j = f.condicoesLivres.length - 1; j >= 0; j--) {
          const l = f.condicoesLivres[j];
          if (l.porTurno === String(acao.condTurno.dado).slice(0, 20) && String(l.texto || '').indexOf(pre) === 0) {
            f.condicoesLivres.splice(j, 1); sujar(f.id, 'condicoesLivres'); break;
          }
        }
      }
      salvar(); render();
      if (repintarTurnoAberto) repintarTurnoAberto(f);
      return (acharCond(k) || {}).nome || String(acao.condicao);
    },
    //  ⬆ (08/12/2026, ideias 6 e 7) o aviso do XP que chegou pergunta se dá
    //  para subir (o próximo nível, ou 0) e abre o assistente daqui
    podeSubir: function (fichaId) {
      const f = (dados.fichas || []).find(x => x.id === fichaId);
      return f ? podeSubirXp(f) : 0;
    },
    subirDeNivel: function (fichaId) {
      const f = (dados.fichas || []).find(x => x.id === fichaId);
      return f ? abrirSubirNivel(f) : null;
    },
    aplicarDeFora: function (fichaId, acao) {
      const f = (dados.fichas || []).find(x => x.id === fichaId);
      if (!f || !acao) return '';
      const porQue = String(acao.porQue || '').slice(0, 80);
      const partes = [];
      const n = v => Math.max(0, Math.round(Number(v) || 0));
      if (n(acao.dano)) {
        const tipo = String(acao.tipoDano || '').slice(0, 30);
        aplicarDano(f, 'pv', n(acao.dano), porQue + (tipo ? (porQue ? ' — ' : '') + tipo : ''));
        partes.push('−' + n(acao.dano) + ' PV' + (tipo ? ' de ' + tipo : ''));
      }
      if (n(acao.cura)) {
        const antes = pvAtual(f);
        aplicarCura(f, 'pv', n(acao.cura));        // o mesmo caminho do ✚ da ficha (teto, PV manchado, histórico)
        const ganho = pvAtual(f) - antes;
        partes.push(ganho ? '+' + ganho + ' PV' : 'PV já no máximo');
      }
      //  🛡 PV TEMPORÁRIOS (a área do 🦉 mapa, 02/12/2026): "são somados a seus
      //  pontos atuais, mesmo que ultrapassem o máximo" e saem primeiro (p. 105)
      if (n(acao.pvTemp)) {
        f.pv.temp = (Number(f.pv.temp) || 0) + n(acao.pvTemp);
        sujar(f.id, 'pv');
        partes.push('+' + n(acao.pvTemp) + ' PV temporários (agora ' + f.pv.temp + ')');
      }
      if (acao.condicao) {
        const k = chaveCond(String(acao.condicao));
        if (acharCond(k) && f.condicoes.indexOf(k) < 0) {
          f.condicoes.push(k); sujar(f.id, 'condicoes');
          partes.push('condição ' + acharCond(k).nome);
        }
      }
      //  🦉 o mestre tirou a condição pelo Owlbear (01/12/2026)
      if (acao.tirarCondicao) {
        const k = chaveCond(String(acao.tirarCondicao)), i = f.condicoes.indexOf(k);
        if (i >= 0) { f.condicoes.splice(i, 1); sujar(f.id, 'condicoes'); partes.push('condição ' + ((acharCond(k) || {}).nome || acao.tirarCondicao) + ' retirada'); }
      }
      //  dano POR TURNO da condição (veneno, chamas…): entra como um efeito
      //  "outros" que o aviso de início de turno rola e conta para baixo
      if (acao.condicao && acao.condTurno && acao.condTurno.dado) {
        const dado = String(acao.condTurno.dado).slice(0, 20);
        const turnos = Math.max(0, parseInt(acao.condTurno.turnos, 10) || 0);
        f.condicoesLivres.push({ id: novoId(), tipo: 'outros', texto: String(acao.condicao).slice(0, 40) + (porQue ? ' (' + porQue.slice(0, 40) + ')' : ''),
          magia: false, porTurno: dado, porTurnoTipo: 'dano', turnos: turnos });
        sujar(f.id, 'condicoesLivres');
        partes.push(dado + ' por turno' + (turnos ? ' por ' + turnos + ' turnos' : ''));
      }
      //  🔥 (03/12/2026) a magia do 🦉 mapa CAIU: o PM sai agora (o 🎯 e a lista da
      //  vez só miram — Esc não custa nada). O mesmo caminho do 🔥 do cartão.
      if (n(acao.gastaPm)) {
        const nome = String(acao.magia || porQue || 'magia').slice(0, 60);
        const faltou = n(acao.gastaPm) > pmAtual(f) + (f.pm.temp || 0);
        aplicarDano(f, 'pm', n(acao.gastaPm), nome, 'magia');
        //  🪄 a magia do mapa saiu ampliada (o custo já trazia o PM do armado): desarma
        if (f.armado && acao.magia) {
          const mm = (f.magias || []).find(x => x.nome === String(acao.magia)), bb = mm && daBase(mm.mid);
          if (bb && ampliarOw(f, owDaMagia(mm, bb))) { partes.push('🪄 ' + f.armado.nome + ' usado'); f.armado = null; sujar(f.id, 'armado'); }
        }
        partes.push('−' + n(acao.gastaPm) + ' PM (' + nome + ')' + (faltou ? ' ⚠ não havia PM bastante: o PM ficou em 0' : ''));
      }
      //  ✋ a sustentada nasce ligada à área do mapa (`ow`): Largar tira a área
      if (acao.sustenta && typeof acao.sustenta === 'object' && String(acao.sustenta.n || '').trim()
        && sustentarNoMapa(f, { nome: String(acao.sustenta.n).trim().slice(0, 60) }, String(acao.sustenta.ow || ''))) {
        partes.push('✋ ' + String(acao.sustenta.n).trim().slice(0, 40) + ' sustentada');
      }
      //  ✋ (04/12/2026) a área da sustentada saiu do mapa: a linha sai (sem
      //  publicar "largou" — a área já não está lá) e o PM gasto não volta
      if (acao.larga && typeof acao.larga === 'object' && /^[A-Za-z0-9_-]{1,40}$/.test(String(acao.larga.ow || ''))) {
        const ow = String(acao.larga.ow), sai = f.condicoesLivres.filter(c => c.tipo === 'sustentada' && c.ow === ow);
        if (sai.length) {
          f.condicoesLivres = f.condicoesLivres.filter(c => sai.indexOf(c) < 0);
          sujar(f.id, 'condicoesLivres');
          partes.push('✋ ' + String(sai[0].texto || 'a sustentada').slice(0, 40) + ' saiu do mapa: largada');
        }
      }
      //  ⭐ (08/12/2026, ideia 6) o XP que o mestre deu pelo 👥 Grupo: entra no
      //  caderno do XP como uma soma do ＋ Somar (o ↩ de lá desfaz igual). O
      //  nível NÃO sobe sozinho — subir é escolher; o ⬆ assistente faz isso.
      if (n(acao.xp)) {
        const q = Math.min(200000, n(acao.xp));
        f.xp = Math.max(0, (f.xp || 0) + q);
        f.xpLog.unshift({ quando: Date.now(), quanto: q, nota: ('⭐ do mestre' + (porQue ? ': ' + porQue : '')).slice(0, 80), total: f.xp });
        f.xpLog = f.xpLog.slice(0, XPLOG_MAX);
        sujar(f.id, 'xp'); sujar(f.id, 'xpLog');
        const nx = D.nivelDoXp ? D.nivelDoXp(f.xp) : nivel(f);
        partes.push('+' + num(q) + ' XP (agora ' + num(f.xp) + ')' + (nx > nivel(f) ? ' · ⬆ a tabela já dá o nível ' + nx : ''));
      }
      if (acao.efeito && typeof acao.efeito === 'object') {
        const e = acao.efeito;
        const alcance = EFEITO_ALCANCES.some(x => x.v === e.alcance) ? e.alcance : 'tudo';
        const duracao = EFEITO_DURACOES.some(x => x.v === e.duracao) ? e.duracao : 'cena';
        const valor = parseInt(e.valor, 10) || 0;
        f.efeitosEmJogo.push({ id: novoId(), fonte: String(e.fonte || porQue || 'efeito').slice(0, 80),
          valor: valor, alcance: alcance, pericia: '', duracao: duracao, somar: !!valor, ativo: true });
        sujar(f.id, 'efeitosEmJogo');
        partes.push((valor >= 0 ? '+' : '−') + Math.abs(valor) + ' (' + String(e.fonte || porQue || 'efeito').slice(0, 40) + ')');
      }
      if (!partes.length) return '';
      salvar(); render();
      if (repintarTurnoAberto) repintarTurnoAberto(f);
      return partes.join(' · ');
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  //  Os efeitos em área (js/efeitos-area.js) e a base das magias
  //  (js/magias-data.js) são carregados DEPOIS deste arquivo no HTML — e,
  //  com defer, este init() roda em "interactive", ANTES deles (ver
  //  [[defer-readystate-interactive]]). Por isso o redesenho ao terminar de
  //  carregar (aoTerminarDeCarregar), e o registro do aoMudar dos efeitos.
  function ligarEfeitosArea() {
    if (!window.GA_EfeitosArea || !window.GA_EfeitosArea.aoMudar) return;
    window.GA_EfeitosArea.aoMudar(function () {
      const mudou = sincronizarDeArea();
      if (mudou) salvar();
      if (document.getElementById('ficha-content') && fichaAberta()) render();
    });
    //  a lista pode ter chegado ANTES deste ouvinte (saiu da área com a aba fechada)
    if (sincronizarDeArea()) salvar();
  }
  //  ⚡ LIGA E DESLIGA SOZINHO COM A ÁREA (02/12/2026, pedido dele). O efeito que
  //  o jogador puxou de um 🔆 efeito em área («⚡ Somar no painel», com o
  //  `deArea`) fica LIGADO enquanto a área o pega e DESLIGADO quando ele sai —
  //  saiu da Oração, o +2 para de somar; voltou, soma de novo. A área pode ser
  //  marcada à mão no 🔆 ou pelo mapa do 🦉 Owlbear. Só as fichas DESTE
  //  aparelho: quem escreve a ficha continua sendo o dono.
  function sincronizarDeArea() {
    const E = window.GA_EfeitosArea;
    //  só depois que a lista da mesa CHEGOU (no meio da carga, "ninguém na área"
    //  desligaria tudo para ligar de novo um instante depois)
    const de = E && E.lidoDe ? E.lidoDe() : '';
    if (!de) return false;
    let mudou = false;
    (dados.fichas || []).forEach(f => {
      const lista = f && f.efeitosEmJogo;
      if (!Array.isArray(lista) || !lista.some(ef => ef.deArea)) return;
      //  a lista lida é a da mesa DESTA ficha (a do navegador, para a ficha sem mesa)
      if (de === '@local' ? !!f.mesa : f.mesa !== de) return;
      const ids = new Set(efeitosDaFicha(f).map(e => e.id));
      lista.forEach(ef => {
        if (!ef.deArea) return;
        const dentro = ids.has(ef.deArea);
        if (ef.ativo !== dentro) { ef.ativo = dentro; sujar(f.id, 'efeitosEmJogo'); mudou = true; }
      });
    });
    return mudou;
  }
  function aoTerminarDeCarregar() {
    ligarEfeitosArea();
    //  🗡 o alvo: a iniciativa mudou ou o 🦉 mapa escolheu outro (js/ataques-alvo.js)
    document.addEventListener('ga-alvo', pintarAlvo);
    //  ⚖ a mesa ligou ou desligou uma regra: os números mudam na hora. (Aqui,
    //  e não no init: o regras-mesa.js carrega depois deste arquivo.)
    if (window.GA_RegrasMesa) window.GA_RegrasMesa.aoMudar(() => { if (!digitando()) render(); });
    if (window.GA_FichasAtivas) window.GA_FichasAtivas.aoMudar(() => { avisar(); if (!digitando()) render(); });
    //  Um redesenho quando TUDO já carregou (magias, efeitos em área): o
    //  init() rodou em "interactive", antes destes módulos, então o
    //  primeiro desenho não tinha nem o texto das magias nem os efeitos.
    if (document.getElementById('ficha-content') && fichaAberta()) render();
  }
  if (document.readyState === 'complete') aoTerminarDeCarregar();
  else window.addEventListener('DOMContentLoaded', aoTerminarDeCarregar);
})();
