// ═══════════════════════════════════════════════════════════════════
//  FICHA-MESA.JS — a ficha do jogador na mesa, ao vivo
//  Carregado nas DUAS páginas, logo depois do ficha.js.
//
//  O QUE ISTO RESOLVE. Até aqui a ficha morava só no localStorage de
//  quem a escreveu: o mestre não tinha como ver a ficha de ninguém, e
//  baixar PV do jogador era pedir o número em voz alta. Agora cada
//  ficha sobe para `mesas/<sala>/fichas/<uid>/<id>` e o mestre abre,
//  consulta, rola e mexe — e o jogador vê mudar na tela dele.
//
//  QUEM VÊ O QUÊ (garantido pelas REGRAS do banco, não por esconder
//  botão — ver MODO-JOGADOR.md):
//    • o jogador  → só as fichas DELE (as suas, em qualquer aparelho);
//    • o mestre e o auxiliar → as fichas de TODOS da mesa;
//    • os outros jogadores → NADA. A ficha de um não chega ao outro.
//  Foi o pedido: "a ficha dos jogadores tem que aparecer somente ao
//  mestre". `fichas` é o primeiro nó da mesa que NÃO é de leitura
//  pública — a loja e a gazeta são; a ficha de alguém não.
//
//  SEM FIREBASE CONFIGURADO, ou sem login, nada disto roda: a ficha
//  continua sendo a folha local de sempre, e o site segue offline.
//
//  A ESCRITA É POR GRUPO, não pela ficha inteira. Quando o mestre
//  baixa o PV enquanto o jogador escreve no inventário, os dois
//  escrevem no mesmo instante — mandar a ficha toda faria o último a
//  falar apagar o outro. Mandando só `pv` e só `inventario`, o banco
//  junta os dois. É o mesmo cuidado que o sync-mestre.js tem com a
//  caixa de entrada, aplicado a um dado que muda muito mais.
//
//  E NADA SOBE ANTES DE O BANCO RESPONDER (15/09/2026). Entrar mandava a
//  cópia deste navegador por cima de tudo; agora entrar pede uma
//  CONFERÊNCIA, que espera a gaveta e a mesa chegarem e decide, ficha a
//  ficha, o que sobe, o que desce e o que pergunta — ver o ficha.js.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  let mesa = null;              // último estado do GA_Mesa
  let refFichas = null, cbFichas = null, salaLigada = '', escopoLigado = '';
  let refGaveta = null, cbGaveta = null, uidGaveta = '';
  let remotas = {};             // uid → { fichaId: ficha }   (a mesa)
  let gaveta = {};              // fichaId → ficha            (a conta)
  let pendentes = {};           // dono/fichaId → { dono, grupos:Set, ficha }
  let timer = null;
  let erros = {};               // operação/destino → aviso ainda não resolvido
  let sessao = 0;               // invalida respostas de outra conta ou mesa
  //  A CONFERÊNCIA (15/09/2026). Entrar na conta ou na mesa mandava a
  //  cópia deste navegador por cima do banco, sem olhar — e um navegador
  //  com a ficha de dias atrás apagava o que outro aparelho tinha
  //  escrito. Agora nada sobe antes de o banco responder o que tem:
  //  quando a gaveta (e a mesa, se houver) chegam, a ficha.js compara
  //  ficha por ficha e decide o que vai, o que vem e o que pergunta.
  let gavetaChegou = false, mesaChegou = false, querConferir = false;

  function db() { return window.GA_Mesa ? window.GA_Mesa.db() : null; }
  function ligado() { return !!(mesa && mesa.configurado && mesa.usuario && mesa.souMembro); }
  //  A GAVETA DA CONTA não depende de mesa nenhuma: basta ter entrado.
  //  É `usuarios/<uid>/fichas`, e a regra dela já existe desde a aba 🎲
  //  ("só o dono lê e escreve") — não foi preciso mexer no console.
  function logado() { return !!(mesa && mesa.configurado && mesa.usuario); }
  // Mestre e auxiliar leem a mesa inteira; os demais, só a própria pasta.
  function vejoTodas() { return !!(mesa && (mesa.papel === 'mestre' || mesa.papel === 'auxiliar')); }
  function meuUid() { return (mesa && mesa.usuario) ? mesa.usuario.uid : ''; }

  // Um erro pertence à operação que falhou. Salvar na conta não prova
  // que a mesa aceitou a ficha; um sucesso no MESMO destino resolve o aviso.
  function avisarEstado() {
    try {
      if (window.GA_Ficha && window.GA_Ficha.mesaMudou) window.GA_Ficha.mesaMudou();
    } catch (e) { console.warn('[ficha-mesa] estado:', e && e.message); }
  }
  function registrarErro(chave, contexto, err, caminho) {
    const mensagem = contexto + ': ' + ((err && (err.message || err.code)) || 'erro desconhecido');
    console.warn('[ficha-mesa] ' + (caminho || chave) + ':', mensagem);
    if (erros[chave] === mensagem) return;
    erros[chave] = mensagem;
    avisarEstado();
  }
  function limparErro(chave) {
    if (!Object.prototype.hasOwnProperty.call(erros, chave)) return;
    delete erros[chave];
    avisarEstado();
  }
  function acompanharEscrita(promessa, caminho, contexto) {
    const nestaSessao = sessao;
    promessa.then(() => {
      if (nestaSessao === sessao) limparErro('escrita:' + caminho);
    }, err => {
      if (nestaSessao === sessao) registrarErro('escrita:' + caminho, contexto, err);
    });
  }
  function destinoDaEscrita(caminho, ficha) {
    const destino = caminho.startsWith('mesas/') ? 'na mesa “' + caminho.split('/')[1] + '”' : 'na sua conta';
    return 'Não foi possível salvar “' + (ficha.nome || 'Ficha sem nome') + '” ' + destino;
  }

  // ── ASSINATURA ───────────────────────────────────────────────────
  //  O caminho muda com o papel: quem é mestre escuta `fichas` inteiro,
  //  quem é jogador escuta `fichas/<meu uid>`. Trocar de papel (o mestre
  //  promoveu alguém) tem de re-assinar — daí o `escopoLigado`.
  function ligar() {
    if (!ligado()) return desligar();
    const b = db();
    if (!b) return;
    const sala = mesa.mesaId;
    const uid = meuUid(), todas = vejoTodas();
    const escopo = (todas ? 'todas:' : 'propria:') + uid;
    if (sala === salaLigada && escopo === escopoLigado) return;
    desligar();
    salaLigada = sala; escopoLigado = escopo;

    const caminho = 'mesas/' + sala + '/fichas' + (todas ? '' : '/' + uid);
    const ref = refFichas = b.ref(caminho);
    mesaChegou = false;
    pedirConferencia();
    cbFichas = refFichas.on('value', snap => {
      if (refFichas !== ref) return;
      limparErro('leitura:mesa');
      const v = snap.val() || {};
      remotas = todas ? v : { [uid]: v };
      mesaChegou = true;
      entregar();
      talvezConferir();
    }, err => {
      if (refFichas !== ref) return;
      // Recusa não significa pasta vazia. A conferência só pode decidir
      // o que subir depois de conhecer as cópias do banco.
      mesaChegou = false;
      pedirConferencia();
      registrarErro('leitura:mesa', 'Não foi possível ler as fichas da mesa “' + sala + '”', err, caminho);
    });
    // Até 15/09/2026 aqui se mandava TUDO o que é meu, por cima do que
    // estivesse na mesa. Agora quem decide é a conferência, com a mesa
    // e a gaveta já respondidas.
  }

  function desligar() {
    if (refFichas && cbFichas) { try { refFichas.off('value', cbFichas); } catch (e) {} }
    refFichas = null; cbFichas = null; salaLigada = ''; escopoLigado = '';
    limparErro('leitura:mesa');
    mesaChegou = false;
    if (Object.keys(remotas).length) { remotas = {}; entregar(); }
  }

  // ── A GAVETA DA CONTA ────────────────────────────────────────────
  //  Mesma conta, qualquer aparelho: é aqui que a ficha do celular novo
  //  vai ser encontrada. Ninguém mais lê isto — nem o mestre, que
  //  continua vendo pela cópia da mesa.
  function ligarGaveta() {
    if (!logado()) return desligarGaveta();
    const b = db();
    if (!b) return;
    if (uidGaveta === meuUid()) return;
    desligarGaveta();
    uidGaveta = meuUid();
    const ref = refGaveta = b.ref('usuarios/' + uidGaveta + '/fichas');
    gavetaChegou = false;
    cbGaveta = refGaveta.on('value', snap => {
      if (refGaveta !== ref) return;
      limparErro('leitura:conta');
      gaveta = snap.val() || {};
      gavetaChegou = true;
      entregarGaveta();
      talvezConferir();
    }, err => {
      if (refGaveta !== ref) return;
      gavetaChegou = false;
      pedirConferencia();
      registrarErro('leitura:conta', 'Não foi possível ler as fichas da sua conta', err);
    });
  }

  function desligarGaveta() {
    if (refGaveta && cbGaveta) { try { refGaveta.off('value', cbGaveta); } catch (e) {} }
    refGaveta = null; cbGaveta = null; uidGaveta = '';
    limparErro('leitura:conta');
    gavetaChegou = false;
    if (Object.keys(gaveta).length) { gaveta = {}; entregarGaveta(); }
  }

  function entregarGaveta() {
    try {
      if (window.GA_Ficha && window.GA_Ficha.receberDaGaveta) {
        window.GA_Ficha.receberDaGaveta(gaveta);
      }
    } catch (e) { console.warn('[ficha-mesa] entregar gaveta:', e && e.message); }
  }

  function entregar() {
    try {
      if (window.GA_Ficha && window.GA_Ficha.receberDaMesa) {
        window.GA_Ficha.receberDaMesa(remotas, meuUid());
      }
    } catch (e) { console.warn('[ficha-mesa] entregar:', e && e.message); }
  }

  // ── ESCRITA ──────────────────────────────────────────────────────
  //  `dono` null quer dizer "é minha". `grupos` é o conjunto de chaves
  //  do primeiro nível que mudaram; vazio manda a ficha inteira (é o
  //  caso da primeira subida e do "acabei de criar").
  function publicar(ficha, dono, grupos) {
    if (!ficha) return;
    //  Dois destinos, e cada um com a sua condição: a MESA (se eu estou
    //  numa e posso escrever) e a GAVETA da conta (se a ficha é minha).
    //  A ficha de um jogador que o mestre está editando NÃO vai para a
    //  gaveta dele — a regra do banco só deixa o dono escrever lá, e é
    //  assim que tem de ser.
    const paraMesa   = ligado() && mesa.escreve;
    const paraGaveta = logado() && !dono;
    if (!paraMesa && !paraGaveta) return;
    const uid = dono || meuUid();
    const chave = uid + '/' + ficha.id;
    const p = pendentes[chave] || (pendentes[chave] = { dono: uid, grupos: new Set(), ficha: null });
    p.dono = uid;
    p.ficha = ficha;
    //  `mesa`/`contaSo` mudando é o DESTINO mudando — um pedaço só (`update()`)
    //  pode cair num caminho que nunca teve a ficha inteira e criar um
    //  bagaço com só esses dois campos (viu nome, atributos... tudo some,
    //  porque quem lê de volta passa pelo normalizar e preenche o vazio
    //  com o padrão). Mudar de destino manda SEMPRE a ficha inteira.
    const mudaDestino = grupos && (grupos.has('mesa') || grupos.has('contaSo'));
    if (!grupos || !grupos.size || mudaDestino) p.grupos = null;   // null = tudo
    else if (p.grupos) grupos.forEach(g => p.grupos.add(g));
    clearTimeout(timer);
    timer = setTimeout(enviar, 700);                          // junta a digitação
  }

  //  🔒 (09/12/2026, LGPD) sem nome na conta Google, vai só o que vem antes do @: o e-mail inteiro não sai deste aparelho
  function autorPublico() { const u = mesa.usuario || {}; return u.displayName || String(u.email || '').split('@')[0] || ''; }
  function enviar() {
    const b = db();
    if (!b || !logado()) return;
    const fila = pendentes; pendentes = {};
    Object.keys(fila).forEach(chave => {
      const p = fila[chave], id = p.ficha.id;
      const carimbo = {
        dono: p.dono,
        autor: autorPublico(),
        atualizadoEm: firebase.database.ServerValue.TIMESTAMP,
      };
      // a hora da última mudança feita num navegador (a conferência mostra)
      if (p.ficha && p.ficha.editadoEm) carimbo.editadoEm = p.ficha.editadoEm;
      const caminhos = [];
      //  A ficha vai para a campanha DELA (`f.mesa`), e SÓ para ela. Uma
      //  ficha SEM campanha marcada NÃO cai mais na "sala aberta agora" —
      //  caía, e era assim que a ficha pessoal de alguém ia parar na primeira
      //  mesa que ele abrisse (bastava abrir para olhar: a conferência
      //  publicava a órfã na sala conectada). Agora ela fica só na gaveta da
      //  conta até ser vinculada (no card «🎲 Campanha» da ficha ou no Lobby
      //  🗂 Minhas fichas). Com `f.mesa` marcada, o banco ainda barra quem
      //  não é membro. `contaSo` é a mesma coisa dita de forma explícita.
      const salaDaFicha = (p.ficha && p.ficha.contaSo) ? '' : ((p.ficha && p.ficha.mesa) || '');
      if (ligado() && mesa.escreve && salaDaFicha) caminhos.push('mesas/' + salaDaFicha + '/fichas/' + p.dono + '/' + id);
      //  📡 fora da mesa, a cópia dela sobe pelo caminho que confere antes
      else if (salaDaFicha && p.dono === meuUid()) garantirNaMesa(p.ficha);
      if (p.dono === meuUid())      caminhos.push('usuarios/' + meuUid() + '/fichas/' + id);

      caminhos.forEach(base => {
        let promessa;
        if (!p.grupos) {
          promessa = b.ref(base).set(Object.assign(limpar(p.ficha), carimbo));
        } else {
          const patch = Object.assign({}, carimbo);
          p.grupos.forEach(g => { patch[g] = valorLimpo(p.ficha[g]); });
          promessa = b.ref(base).update(patch);
        }
        acompanharEscrita(promessa, base, destinoDaEscrita(base, p.ficha));
      });
    });
  }

  // ── 📡 O VÍNCULO FEITO FORA DA MESA (12/12/2026, da mesa dele) ─────
  //  "quando o jogador criou a ficha fora e tentou vincular não apareceu para
  //  mim": a cópia da mesa só subia com a mesa ABERTA (`?mesa=`). Fora dela, o
  //  vínculo ficava só na conta do jogador — e a tela ainda dizia "registrada".
  //  Agora a primeira cópia sobe na hora. As seguintes, só enquanto a de lá for
  //  a que ESTE navegador gravou (o mesmo `atualizadoEm`): ficha que o mestre já
  //  mexeu não é apagada às cegas; abrir a mesa confere, como sempre.
  //    estado: 'vendo' enviando · 'foi' o mestre já vê · 'la' já havia uma lá
  //            'fora' a mesa recusou (não é membro) · 'erro' não deu agora
  let vinculos = {};           // fichaId → { mesa, estado, carimbo, correndo, deNovo }
  function garantirNaMesa(ficha) {
    const b = db(), sala = ficha && ficha.id && !ficha.contaSo ? String(ficha.mesa || '') : '';
    if (!b || !logado() || !sala || (ligado() && mesa.escreve)) return;
    let v = vinculos[ficha.id];
    if (!v || v.mesa !== sala) v = vinculos[ficha.id] = { mesa: sala, estado: '', carimbo: null, correndo: false, deNovo: false };
    if (v.estado === 'la' || v.estado === 'fora') return;
    if (v.correndo) { v.deNovo = true; return; }
    v.correndo = true; v.deNovo = false;
    //  só redesenha quando o estado MUDA: quem está digitando não perde o cursor
    const muda = e => { if (v.estado !== e) { v.estado = e; avisarEstado(); } };
    if (v.estado !== 'foi') muda('vendo');
    const daSessao = sessao, caminho = 'mesas/' + sala + '/fichas/' + meuUid() + '/' + ficha.id;
    const vale = () => daSessao === sessao && vinculos[ficha.id] === v;
    const hora = () => b.ref(caminho + '/atualizadoEm').once('value').then(s => s.val());
    const fim = estado => {
      if (!vale()) return;
      v.correndo = false;
      muda(estado);
      if (v.deNovo && estado === 'foi') garantirNaMesa(ficha);
    };
    hora().then(lido => {
      if (!vale()) return null;
      if (lido != null && lido !== v.carimbo) { fim('la'); return null; }
      const carimbo = { dono: meuUid(), autor: autorPublico(), atualizadoEm: firebase.database.ServerValue.TIMESTAMP };
      if (ficha.editadoEm) carimbo.editadoEm = ficha.editadoEm;
      return b.ref(caminho).set(Object.assign(limpar(ficha), carimbo)).then(hora)
        .then(gravado => { if (vale()) { v.carimbo = gravado; fim('foi'); } });
    }).catch(e => {
      console.warn('[ficha-mesa] vínculo:', e && e.message);
      fim(/permission|denied/i.test(String(e && (e.code || e.message))) ? 'fora' : 'erro');
    });
  }
  //  as fichas vinculadas antes deste conserto nunca subiram: entrar na conta,
  //  fora da mesa, dá a elas a mesma primeira cópia (uma leitura pequena cada)
  function garantirTodas() {
    if (!logado() || (ligado() && mesa.escreve)) return;
    const F = window.GA_Ficha;
    (F && F.minhasFichas ? F.minhasFichas() : []).forEach(f => { if (f && f.mesa && !f.contaSo) garantirNaMesa(f); });
  }

  //  Só a gaveta, sem passar pela mesa. É o que mantém a conta em dia
  //  quando quem mexeu na minha ficha foi o MESTRE: a mudança chegou
  //  pela mesa, e sem isto o outro aparelho continuaria com o PV velho.
  function guardarNaConta(ficha) {
    const b = db();
    if (!b || !logado() || !ficha || !ficha.id) return;
    const caminho = 'usuarios/' + meuUid() + '/fichas/' + ficha.id;
    const promessa = b.ref(caminho)
      .set(Object.assign(limpar(ficha), {
        dono: meuUid(),
        autor: autorPublico(),
        atualizadoEm: firebase.database.ServerValue.TIMESTAMP,
      }));
    acompanharEscrita(promessa, caminho, destinoDaEscrita(caminho, ficha));
  }

  // O Realtime Database recusa `undefined` e transforma array com
  // buraco em objeto — a ficha nunca tem nem um nem outro, mas uma
  // ficha importada de um .json de fora pode ter.
  function valorLimpo(v) {
    if (v === undefined) return null;
    return JSON.parse(JSON.stringify(v));
  }
  function limpar(f) { return valorLimpo(f) || {}; }

  //  Pedir a conferência: a ficha.js para de aceitar o banco por cima das
  //  minhas até conferir, e a conferência sai assim que a gaveta (e a
  //  mesa, se eu estou numa) tiverem respondido pela primeira vez. É ela
  //  quem manda a primeira subida — só do que pode subir.
  function pedirConferencia() {
    querConferir = true;
    try {
      if (window.GA_Ficha && window.GA_Ficha.esperarConferencia) window.GA_Ficha.esperarConferencia();
    } catch (e) { console.warn('[ficha-mesa] esperar a conferência:', e && e.message); }
    talvezConferir();
  }
  function talvezConferir() {
    if (!querConferir || !logado() || !gavetaChegou) return;
    if (ligado() && !mesaChegou) return;
    querConferir = false;
    try {
      if (window.GA_Ficha && window.GA_Ficha.conferir) window.GA_Ficha.conferir();
    } catch (e) { console.warn('[ficha-mesa] conferir:', e && e.message); }
    garantirTodas();
  }

  //  A ABA ESQUECIDA EM SEGUNDO PLANO (25/10/2026). Uma aba parada minutos
  //  (ou horas) continua com a assinatura ligada — o navegador não a
  //  desliga sozinho — mas o que ela tem em `ultimoRecebido`/`ultimoDaGaveta`
  //  pode já estar velho se a conexão caiu e voltou sem avisar. Foi assim
  //  que uma ficha antiga "ressuscitou" sozinha: a aba confiava numa leitura
  //  de muito tempo atrás. Ao voltar ao primeiro plano depois de um tempo
  //  parada, força um reencontro FRESCO com o banco (desliga e religa as
  //  duas assinaturas) e passa pela mesma conferência do login antes de
  //  aceitar publicar de novo — ninguém escreve às cegas.
  let ocultaDesde = 0;
  const LIMITE_OCULTA = 60000;      // 1 minuto escondida já vale reconferir
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (!ocultaDesde) ocultaDesde = Date.now(); return; }
    const parada = ocultaDesde ? Date.now() - ocultaDesde : 0;
    ocultaDesde = 0;
    if (parada < LIMITE_OCULTA) return;
    mesaChegou = false;
    gavetaChegou = false;
    pedirConferencia();
    desligar();       ligar();
    desligarGaveta();  ligarGaveta();
  });

  //  O PAINEL "TODAS AS FICHAS" (25/10/2026). A assinatura viva só cobre a
  //  sala CONECTADA agora — outra campanha em que o jogador está (ver
  //  `usuarios/<uid>/mesas`, o índice que o mesa.js já mantém) fica de
  //  fora. Aqui é uma leitura AVULSA (não fica ouvindo) em cada uma
  //  dessas outras mesas, só quando o painel pede — nada disto assina
  //  nada, então não sobra escuta presa depois de fechar o painel.
  function lerOutrasMesas() {
    const b = db();
    if (!b || !logado() || !window.GA_Mesa || !window.GA_Mesa.minhasMesas) return Promise.resolve({});
    const minhas = window.GA_Mesa.minhasMesas() || {};
    const idsFora = Object.keys(minhas).filter(id => id !== salaLigada);
    if (!idsFora.length) return Promise.resolve({});
    return Promise.all(idsFora.map(id =>
      b.ref('mesas/' + id + '/fichas/' + meuUid()).once('value')
        .then(snap => ({ id: id, nome: minhas[id], fichas: snap.val() || {} }))
        .catch(() => ({ id: id, nome: minhas[id], fichas: {} }))
    )).then(lista => {
      const mapa = {};
      lista.forEach(x => { mapa[x.id] = x; });
      return mapa;
    });
  }

  // Apagar de verdade: some da mesa e da conta junto.
  function apagar(id, dono, salaDaFicha) {
    const b = db();
    if (!b || !logado()) return;
    const uid = dono || meuUid();
    delete pendentes[uid + '/' + id];
    // A exclusão da própria ficha segue o vínculo DELA, inclusive no HUB.
    // O botão "tirar desta mesa" omite o terceiro argumento de propósito.
    const sala = salaDaFicha === undefined ? salaLigada : salaDaFicha;
    if (sala && (!dono || (ligado() && mesa.escreve))) {
      const caminho = 'mesas/' + sala + '/fichas/' + uid + '/' + id;
      acompanharEscrita(b.ref(caminho).remove(), caminho,
        'Não foi possível apagar a ficha “' + id + '” da mesa “' + sala + '”');
    }
    if (!dono) {
      const caminho = 'usuarios/' + meuUid() + '/fichas/' + id;
      acompanharEscrita(b.ref(caminho).remove(), caminho,
        'Não foi possível apagar a ficha “' + id + '” da sua conta');
    }
  }

  //  O que ainda NÃO saiu daqui para o banco, por ficha: null (nada), 'tudo'
  //  ou a lista dos grupos. Quem recebe do banco usa isto para não apagar a
  //  mudança que está a meio caminho (ver misturar(), no ficha.js).
  function porEnviar(id, dono) {
    const p = pendentes[(dono || meuUid()) + '/' + id];
    return !p ? null : p.grupos ? Array.from(p.grupos) : 'tudo';
  }

  window.GA_FichaMesa = {
    publicar: publicar,
    porEnviar: porEnviar,
    guardarNaConta: guardarNaConta,
    apagar: apagar,
    lerOutrasMesas: lerOutrasMesas,
    //  📡 o vínculo feito fora da mesa: { mesa, estado } ou null (ver garantirNaMesa)
    vinculoDe: function (id) { const v = vinculos[id]; return v && v.estado ? { mesa: v.mesa, estado: v.estado } : null; },
    // o que a barra de fichas precisa saber para se desenhar
    estado: function () {
      return {
        ligado: ligado(),
        logado: logado(),
        configurado: !!(mesa && mesa.configurado),
        usuario: mesa ? mesa.usuario : null,
        papel: mesa ? mesa.papel : null,
        vejoTodas: vejoTodas(),
        escreve: !!(mesa && mesa.escreve),
        sala: mesa ? mesa.mesaId : '',
        meuUid: meuUid(),
        erro: Object.values(erros).join(' · '),
      };
    },
  };

  // O GA_Mesa é criado pelo mesa.js, que é carregado depois de nós nas
  // duas páginas (ele depende do Firebase, que vem do CDN). Um script
  // `defer` roda com readyState "interactive", então init() acontece
  // ANTES do mesa.js existir — por isso a segunda chance no
  // DOMContentLoaded, quando todos já se registraram.
  function init() {
    if (!window.GA_Mesa) {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
      } else {
        setTimeout(init, 0);          // ainda na fila dos `defer`
      }
      return;
    }
    window.GA_Mesa.aoMudar(e => {
      const antes = ligado(), antesLogado = logado();
      const mudouSessao = meuUid() !== ((e.usuario && e.usuario.uid) || '') ||
        (mesa && mesa.mesaId !== e.mesaId);
      if (mudouSessao) {
        sessao++;
        clearTimeout(timer);
        pendentes = {};
        vinculos = {};
        erros = {};
        // As edições locais continuam no aparelho. A nova conta refaz
        // a conferência; não herda envios nem respostas da anterior.
        gavetaChegou = false;
        mesaChegou = false;
      }
      mesa = e;
      // Suspende a aplicação de snapshots antes de soltar as assinaturas
      // antigas. A nova sessão precisa receber também a conta novamente.
      if (mudouSessao || (!antes && ligado()) || (!antesLogado && logado())) pedirConferencia();
      if (mudouSessao) { desligar(); desligarGaveta(); }
      ligar();
      ligarGaveta();
      try {
        if (window.GA_Ficha && window.GA_Ficha.mesaMudou) window.GA_Ficha.mesaMudou();
      } catch (err) { console.warn('[ficha-mesa]', err && err.message); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
