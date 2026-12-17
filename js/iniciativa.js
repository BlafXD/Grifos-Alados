// ═══════════════════════════════════════════════════════════════════
//  INICIATIVA.JS — a ordem do combate, na tela do mestre e da mesa
//  Carregado nas DUAS páginas. Uma lista só, de cima para baixo, com
//  criaturas e jogadores misturados; um botão passa o turno e a linha
//  da vez brilha na tela de todo mundo.
//
//  ONDE A LISTA MORA — DUAS CASAS (revisto em 08/09/2026):
//   • dentro de uma mesa → no Firebase, e todo mundo vê ao vivo;
//   • fora dela → no localStorage DESTE navegador, só para o mestre.
//  A segunda existe porque o painel antes sumia inteiro para quem não
//  estava numa mesa: quem joga na mesa da sala de casa, sem conta e sem
//  banco, também precisa da ordem do combate na tela. A lista local só
//  existe na página do MESTRE (a que tem a aba ⚔ Combates) — no
//  jogadores.html a iniciativa é sempre a da mesa, senão cada jogador
//  teria uma ordem só dele, que não é ordem nenhuma.
//
//  QUEM VÊ O QUÊ na mesa (decidido em 08/09/2026, ver
//  docs/mesa-de-verdade.md §10): o jogador vê **nome e ordem**, mais
//  nada — nem PV, nem defesa, nem o valor rolado. Por isso os números
//  moram num nó à parte, `iniciativaValores`, que só o mestre lê. A
//  lista pública tem nome, tipo (para o ícone) e posição.
//
//  QUEM MEXE: mestre e auxiliar. A ordem nasce do valor (maior primeiro,
//  desempatando pelo modificador de Iniciativa — que em T20 é a
//  Destreza, como o livro manda), mas o mestre ARRASTA qualquer linha,
//  inclusive a de um jogador: é assim que se atrasa uma ação, se prepara
//  outra, e todo o resto que muda a ordem no meio do combate.
//
//  As criaturas vêm da cena que ele está narrando na aba ⚔ Combates
//  (GA_Combates.cenaParaIniciativa), e os jogadores, de quem está na
//  mesa mais o GRUPO — os nomes que ele já digitou na mão, que voltam
//  sozinhos no combate seguinte (é a mesma gente toda semana).
//
//  Quem abre a lista é o botão "⚔ Iniciativa" do Painel de combate
//  (js/monstros.js chama GA_Iniciativa.abrir()).
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  const esc = window.GA_esc;

  let mesa = null;            // último estado do GA_Mesa
  let linhas = {};            // id → { nome, tipo, ordem }
  let valores = {};           // id → { valor, mod }   (só o mestre)
  let atual = null, rodada = 1;
  //  🦉 quem escuta a lista de fora (js/owlbear.js): avisado a cada redesenho
  const ouvintesFora = [];
  function avisarFora() { ouvintesFora.forEach(fn => { try { fn(); } catch (e) {} }); }
  let quando = 0;             // última mexida na lista (para o "⏸ parado desde…")
  const PARADO_MS = 6 * 60 * 60 * 1000;   // seis horas sem mexer = combate parado
  let turnoVisto;             // combatente + rodada já vistos: não repete o aviso de turno
  let chaveVista = '';        // ⏱ a chave desse turno (ver chaveDoTurno)
  let refs = [], salaLigada = '';
  let recado = '';            // aviso de uma vez só, no lugar da lista vazia
  //  ⏳ quando a lista foi MONTADA (02/12/2026): a Iniciativa rolada na ficha
  //  depois disso (com 2 min de folga) vira o número da linha sozinha
  let montadaEm = 0;
  //  🩸 (ideia 2) a palavra do estado de cada criatura, e se o mestre a mostra
  let estados = {}, estadoOn = false;

  //  A lista deste navegador é POR CAMPANHA (faxina de 25/11/2026): era uma
  //  chave só, e o combate velho da bancada aparecia em qualquer campanha.
  const LOCAL_KEY   = window.GA_Sala ? window.GA_Sala.chave('grifosAlados.iniciativaLocal')
                                     : 'grifosAlados.iniciativaLocal';
  const GRUPO_KEY   = 'grifosAlados.iniciativaGrupo';    // os nomes dos jogadores
  const ABERTO_KEY  = 'grifosAlados.iniciativaAberta';   // recolhido ou não
  const VISIVEL_KEY = 'grifosAlados.iniciativaVisivel';  // aberto pelo botão ⚔

  function db() { return window.GA_Mesa ? window.GA_Mesa.db() : null; }

  // ── ONDE ESTAMOS ─────────────────────────────────────────────────
  let _paginaMestre = null;
  function paginaDoMestre() {
    // a aba ⚔ Combates só existe no index.html; os scripts são `defer`,
    // então o DOM já está montado quando isto roda pela primeira vez
    if (_paginaMestre === null) _paginaMestre = !!document.getElementById('monstros');
    return _paginaMestre;
  }
  function naMesa() { return !!(mesa && mesa.souMembro); }
  //  A MESA AINDA ESTÁ RESPONDENDO (faxina de 25/11/2026). Numa página de
  //  campanha, o login e o papel na mesa chegam um instante depois do F5.
  //  Nesse meio-tempo a iniciativa se achava "fora de mesa" e desenhava a
  //  lista LOCAL — o combate velho que aparecia ao recarregar. Agora ela
  //  espera: sem lista, sem botões, até a mesa dizer quem é quem.
  function resolvendo() {
    return !!(window.GA_Sala && window.GA_Sala.id && mesa && mesa.configurado &&
              (!mesa.pronto || (mesa.usuario && !mesa.papelLido)));
  }
  function local()  { return paginaDoMestre() && !naMesa() && !resolvendo(); }
  function mando()  { return local() || !!(mesa && mesa.transmite); }   // mestre ou auxiliar
  function base()    { return 'mesas/' + mesa.mesaId + '/iniciativa'; }
  //  Os valores moram FORA do nó da iniciativa, e não dentro dele: no
  //  Firebase a permissão de leitura DESCE para os filhos, então um
  //  "valores" aninhado seria legível por qualquer membro — e o combinado
  //  é que o jogador não vê número nenhum. Nó irmão, regra própria.
  function baseVal() { return 'mesas/' + mesa.mesaId + '/iniciativaValores'; }

  // ── A LISTA DESTE NAVEGADOR ──────────────────────────────────────
  function zerar() { linhas = {}; valores = {}; atual = null; rodada = 1; quando = 0; turnoVisto = undefined; chaveVista = ''; montadaEm = 0; estados = {}; estadoOn = false; }
  //  O carimbo vai com cada escrita: o do servidor na mesa, o do relógio aqui fora.
  function carimbo() {
    return (typeof firebase !== 'undefined' && firebase.database && firebase.database.ServerValue)
      ? firebase.database.ServerValue.TIMESTAMP : Date.now();
  }
  function salvarLocal() {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify({
        linhas: linhas, valores: valores, atual: atual, rodada: rodada, atualizadoEm: (quando = Date.now()),
        montadaEm: montadaEm || undefined,
      }));
    } catch (e) {}
  }
  function carregarLocal() {
    try {
      const j = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null');
      linhas  = (j && j.linhas)  || {};
      valores = (j && j.valores) || {};
      atual   = (j && j.atual)   || null;
      rodada  = (j && j.rodada)  || 1;
      quando  = (j && j.atualizadoEm) || 0;
      montadaEm = (j && typeof j.montadaEm === 'number') ? j.montadaEm : 0;
    } catch (e) { zerar(); }
    // A carga inicial só registra o turno. O primeiro clique em passar
    // já é um turno novo, inclusive quando só resta um combatente vivo.
    turnoVisto = undefined;
    aoMudarAtual();
  }

  // O GRUPO: os nomes que o mestre digitou na mão. Ficam guardados para
  // voltarem sozinhos na próxima vez que ele montar — mesa de amigos é a
  // mesma gente toda semana, e redigitar quatro nomes por combate cansa.
  // Tirar alguém da lista com o ✕ também tira do grupo (é o que "não
  // quero mais este aqui" quer dizer).
  function grupo() {
    try { const g = JSON.parse(localStorage.getItem(GRUPO_KEY) || '[]'); return Array.isArray(g) ? g : []; }
    catch (e) { return []; }
  }
  function salvarGrupo(g) { try { localStorage.setItem(GRUPO_KEY, JSON.stringify(g.slice(0, 30))); } catch (e) {} }
  function chave(nome) { return String(nome || '').trim().toLowerCase(); }
  function lembrarNoGrupo(nome) {
    const g = grupo();
    if (!chave(nome) || g.some(n => chave(n) === chave(nome))) return;
    g.push(String(nome).trim()); salvarGrupo(g);
  }
  function esquecerDoGrupo(nome) {
    salvarGrupo(grupo().filter(n => chave(n) !== chave(nome)));
  }

  // ── A FICHA DE QUEM ESTÁ NA LISTA ────────────────────────────────
  //  O PV que aparece ao lado do nome sai da ficha de personagem, e sai
  //  pela porta que o ficha.js abriu (`GA_Ficha.visiveis`). Quem vê o
  //  quê continua sendo decisão do BANCO, não desta tela: o jogador só
  //  enxerga as fichas dele, o mestre e o auxiliar enxergam as da mesa.
  //  Ou seja — o jogador vê o próprio PV na lista, e o do vizinho não
  //  chega nem aqui. Nada de criatura entra por este caminho.
  function fichasVisiveis() {
    try {
      return (window.GA_Ficha && window.GA_Ficha.visiveis) ? window.GA_Ficha.visiveis() : [];
    } catch (e) { return []; }
  }
  function maisNova(lista) {
    return lista.slice().sort((a, b) => (b.atualizadoEm || 0) - (a.atualizadoEm || 0))[0];
  }
  //  Três maneiras de casar, da mais firme para a mais frouxa: o id
  //  guardado na linha, o dono (o uid de quem está na mesa) e o nome.
  //  O nome vale pelos DOIS lados da ficha — o do personagem e o de
  //  quem joga —, porque o mestre tanto digita "Zézinho" quanto
  //  "Cleber" no campo de quem faltou.
  //  Entre várias fichas da mesma pessoa, a da campanha ABERTA vence: a
  //  ficha do mestre de outra mesa não entra no combate desta (ideia 12).
  function daCampanha(arr) {
    const aqui = (window.GA_Sala && window.GA_Sala.id) || (mesa && mesa.mesaId) || '';
    if (!aqui) return arr;
    const so = arr.filter(f => f.mesa === aqui);
    return so.length ? so : arr.filter(f => !f.mesa);
  }
  function fichaDaLinha(l, fichas) {
    if (!l || l.tipo !== 'jogador') return null;
    const lista = fichas || fichasVisiveis();
    if (!lista.length) return null;
    if (l.fichaId) {
      const f = lista.find(x => x.id === l.fichaId);
      if (f) return f;
    }
    //  As ativas primeiro: a ficha de teste do jogador (⏸ não ativa) não toma
    //  o lugar da que está em jogo, mesmo mexida depois.
    const ativas = lista.filter(f => !f.inativa);
    const doNome = daCampanha(ativas.filter(f => chave(f.nome) && chave(f.nome) === chave(l.nome)));
    if (l.uid) {
      const daPessoa = daCampanha(ativas.filter(f => f.dono === l.uid));
      const casado = doNome.find(f => f.dono === l.uid);
      if (casado) return casado;
      if (daPessoa.length) return maisNova(daPessoa);
    }
    if (doNome.length) return maisNova(doNome);
    const doJogador = daCampanha(ativas.filter(f => chave(f.jogador) && chave(f.jogador) === chave(l.nome)));
    if (doJogador.length) return maisNova(doJogador);
    //  o nome que o mestre escreveu à mão vale até para quem não está ativo
    const fora = daCampanha(lista.filter(f => f.inativa && chave(f.nome) && chave(f.nome) === chave(l.nome)));
    return fora.length ? maisNova(fora) : null;
  }
  //  A ficha de um membro da mesa, na hora de montar a lista: com uma
  //  só, é ela; com várias, a mexida mais recentemente (e o nome do
  //  personagem aparece na nuvem, para o engano não ser mudo).
  function fichaDoMembro(uid, fichas) {
    const dele = daCampanha((fichas || fichasVisiveis()).filter(f => f.dono === uid && !f.inativa));
    return dele.length ? maisNova(dele) : null;
  }

  // ── ASSINATURAS ──────────────────────────────────────────────────
  function desligarRefs() {
    refs.forEach(r => { r.ativa = false; try { r.ref.off('value', r.cb); } catch (e) {} });
    refs = [];
    salaLigada = '';
  }
  function ligar(caminho, cb) {
    const b = db(); if (!b) return;
    const ref = b.ref(caminho);
    const r = { ref, cb: null, ativa: true };
    refs.push(r);
    r.cb = ref.on('value', snap => { if (r.ativa) { cb(snap.val()); render(); } },
      err => { if (r.ativa) console.warn('[iniciativa] ' + caminho + ':', err && err.message); });
  }
  function assinar() {
    if (resolvendo()) {               // a mesa ainda não disse quem é quem: nada na tela
      if (salaLigada === '@espera') return;
      desligarRefs(); zerar(); salaLigada = '@espera';
      return;
    }
    if (local()) {                    // fora de mesa: a lista é a deste navegador
      if (salaLigada === '@local') return;
      desligarRefs(); salaLigada = '@local'; recado = '';
      return carregarLocal();
    }
    if (!naMesa()) { desligarRefs(); zerar(); return; }
    const assinatura = mesa.mesaId + '|' + ((mesa.usuario && mesa.usuario.uid) || '') + '|' + mando();
    if (assinatura === salaLigada) return;
    desligarRefs(); zerar(); recado = '';
    salaLigada = assinatura;
    // Uma leitura do estado público inteiro mantém o combatente e a
    // rodada do MESMO instante. Com três assinaturas, o aviso de turno
    // podia abrir antes de chegar a nova rodada (ou a nova linha).
    ligar(base(), v => {
      linhas = (v && v.linhas) || {};
      atual = (v && v.atual) || null;
      rodada = (v && v.rodada) || 1;
      quando = (v && typeof v.atualizadoEm === 'number') ? v.atualizadoEm : 0;
      montadaEm = (v && typeof v.montadaEm === 'number') ? v.montadaEm : 0;
      estados = (v && v.estados && typeof v.estados === 'object') ? v.estados : {};
      aoMudarAtual();
      preencherDasRolagens();
      conferirEstados();
    });
    //  🩸 o interruptor do estado das criaturas (só quem manda precisa saber:
    //  o jogador mostra a palavra que estiver na linha)
    if (mando()) ligar('mesas/' + mesa.mesaId + '/meta/estadoCriaturas', v => { estadoOn = v === true; conferirEstados(); });
    // os valores são só do mestre — assinar sendo jogador daria um
    // "permission denied" no console a cada carga, e por nada
    if (mando()) ligar(baseVal(), v => { valores = v || {}; preencherDasRolagens(); });
  }

  // ── A LISTA ──────────────────────────────────────────────────────
  function emOrdem() {
    return Object.keys(linhas)
      .map(id => ({ id, ...linhas[id] }))
      //  Os "fora de combate" (💀) afundam para o fim da lista, mantendo
      //  a ordem entre si — saem da briga sem sumir (dá para reviver).
      .sort((a, b) => ((a.morto ? 1 : 0) - (b.morto ? 1 : 0)) || ((a.ordem || 0) - (b.ordem || 0)));
  }
  function quantas() { return Object.keys(linhas).length; }
  //  ⏳ MONTADA, ESPERANDO (02/12/2026, pedido dele): a lista existe mas a vez
  //  ainda não é de ninguém — falta a iniciativa de algum personagem. Antes a
  //  vez ia na hora para o topo (a criatura que já tinha rolado), e o jogador
  //  que tirou mais depois ficava para trás.
  function esperando() { return quantas() > 0 && !atual; }
  //  os nomes de quem falta (a marca ⏳ é pública; o número, não)
  function faltamNomes() { return emOrdem().filter(l => l.espera && !l.morto).map(l => l.nome); }
  function todosRolaram(lista) { return lista.some(l => !l.morto) && lista.every(l => l.morto || l.valor != null); }
  //  A ORDEM DE PASSAR A VEZ é a da lista, SEM afundar os mortos (revisão
  //  de 25/11/2026). A tela mostra o 💀 no fim, mas quem morre NO PRÓPRIO
  //  turno continua marcando o lugar dele na rodada: procurar o "próximo"
  //  a partir do fim da lista virava a rodada e todo mundo que vinha
  //  depois dele perdia a vez.
  function emOrdemDeTurno() {
    return Object.keys(linhas)
      .map(id => ({ id, ...linhas[id] }))
      .sort((a, b) => ((a.ordem || 0) - (b.ordem || 0)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  //  `de`: de quem se procura o próximo (o atual, se omitido). `semEle`:
  //  essa linha não conta como candidata — é a que está saindo da lista.
  function idSeguinte(de, semEle) {
    const lista = emOrdemDeTurno();
    if (!lista.length) return null;
    const ref = de === undefined ? atual : de;
    const i = lista.findIndex(l => l.id === ref);
    //  SURPRESA (p. 231): o surpreendido "não age na primeira rodada" — o
    //  turno pula ele SÓ enquanto a rodada for a 1ª.
    const rod = rodada || 1;
    //  O turno PULA quem está fora de combate (💀): procura o próximo VIVO,
    //  dando a volta. Se ninguém mais está vivo, não há a quem passar.
    for (let k = 1; k <= lista.length; k++) {
      const cand = lista[(i + k) % lista.length];
      const virou = i >= 0 && (i + k) >= lista.length;
      if (cand && cand.surpreso && (virou ? rod + 1 : rod) === 1) continue;
      if (cand && !cand.morto && !(semEle && cand.id === ref)) {
        return { proximo: cand.id, virou: virou };
      }
    }
    return null;
  }

  //  ⚔ "É A SUA VEZ!" (26/11/2026, pedido dele): quando o turno chega numa
  //  ficha DESTE aparelho, uma faixa grande no alto da tela por ~3 s e dois
  //  toques de sino (o mesmo 🔊/🔇 dos dados). No celular, o painel mudar de
  //  cor sozinho passava batido.
  function suaVez(nome) {
    try { if (window.GA_DadoAnimado && window.GA_DadoAnimado.sino) window.GA_DadoAnimado.sino(); } catch (e) {}
    try { if (window.GA_AvisoVez) window.GA_AvisoVez.vez(nome); } catch (e) {}   // 📳 vibra / notifica
    let el = document.getElementById('gaSuaVez');
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'gaSuaVez'; el.className = 'ga-sua-vez'; el.setAttribute('role', 'status');
    el.innerHTML = '<span class="ga-sua-vez-ico" aria-hidden="true">⚔</span> É a sua vez' +
      (nome ? ', <strong>' + esc(nome) + '</strong>' : '') + '!';
    el.addEventListener('click', () => el.remove());
    document.body.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.classList.add('ga-sua-vez--saindo'); }, 2800);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 3400);
  }

  //  RODADAS AUTOMÁTICAS: quando o turno chega numa linha ligada a uma ficha
  //  DESTE aparelho, abre o aviso de início de turno (Sangrando, Em Chamas,
  //  sustentadas, Outros). A 1ª sincronização só registra — não abre sozinho
  //  ao carregar. O GA_Ficha.avisoTurno devolve false se a ficha não é daqui.
  //  ⏱ A CHAVE DO TURNO (ideia 35b, 10/12/2026): o combate (montadaEm), a
  //  rodada e quem joga. A ficha marca com ela o poder usado "até o seu
  //  próximo turno" e o tira quando o turno vira; o que nasceu NESTE turno
  //  fica, mesmo que outro aparelho do jogador veja o começo dele depois.
  //  Ela é tirada UMA vez, quando o turno é registrado, e é essa que sai
  //  pelo turnoChave(): o carimbo do servidor (montadaEm) chega primeiro
  //  estimado e depois o de verdade, e a chave não pode mudar no meio do turno.
  function chaveDoTurno() { return atual ? (montadaEm || 0) + ':' + rodada + ':' + atual : ''; }
  function aoMudarAtual() {
    const turno = (atual || '') + '|' + rodada;
    if (turnoVisto === undefined) { turnoVisto = turno; chaveVista = chaveDoTurno(); return; }
    if (turno === turnoVisto) return;
    turnoVisto = turno;
    //  ⏱ acabou o turno que estava (de quem for: a Mira Apurada e o «todo o
    //  turno» vão até o fim DELE) e, sem ninguém na vez, acabou o combate
    const acabou = chaveVista;
    chaveVista = chaveDoTurno();
    if (acabou && window.GA_Ficha && window.GA_Ficha.fimTurno) { try { window.GA_Ficha.fimTurno(acabou); } catch (e) {} }
    if (!atual) {
      if (acabou && window.GA_Ficha && window.GA_Ficha.fimCombate) { try { window.GA_Ficha.fimCombate(); } catch (e) {} }
      return;
    }
    const l = linhas[atual];
    const fid = l && l.fichaId;
    //  🐉 (37a, 11/12/2026, decisão dele) a vez de uma CRIATURA abre o painel
    //  dela na tela de quem manda na lista (mestre, auxiliar ou a lista local).
    //  Só o index.html tem o painel (o GA_VezCriatura); o 🔕 é de cada aparelho.
    if (l && l.criaturaId && !l.morto && mando() && window.GA_VezCriatura && window.GA_VezCriatura.aviso) {
      try { window.GA_VezCriatura.aviso(String(l.criaturaId), rodada, chaveVista); } catch (e) {}
    }
    //  🐾 (37d) a linha sem card e sem ficha pode ser um capanga invocado: o
    //  painel pergunta ao ⚔ Combates se ela é de um grupo (se não for, nada abre)
    else if (l && !l.criaturaId && !l.fichaId && l.tipo !== 'jogador' && !l.morto && mando() && window.GA_VezCriatura && window.GA_VezCriatura.avisoLinha) {
      try { window.GA_VezCriatura.avisoLinha(String(atual), rodada, chaveVista); } catch (e) {}
    }
    if (fid && window.GA_Ficha && window.GA_Ficha.avisoTurno) {
      try { window.GA_Ficha.avisoTurno(String(fid), rodada, chaveVista); } catch (e) {}
      let minha = false;
      try { minha = !!(window.GA_Ficha.ehDaqui && window.GA_Ficha.ehDaqui(String(fid))); } catch (e) {}
      if (minha) suaVez(l.nome);
    }
    //  📳 "você é o próximo" (js/aviso-vez.js, desligado por padrão): não vale
    //  para quem já está jogando nem quando o mesmo personagem joga de novo
    const s = idSeguinte(), prox = s && s.proximo !== atual ? linhas[s.proximo] : null;
    try {
      if (prox && prox.fichaId && window.GA_AvisoVez && window.GA_Ficha && window.GA_Ficha.ehDaqui && window.GA_Ficha.ehDaqui(String(prox.fichaId))) window.GA_AvisoVez.proximo(prox.nome);
    } catch (e) {}
  }

  // ── ESCRITAS (só quem manda) ─────────────────────────────────────
  // O patch vem no formato do Firebase ('linhas/ID/ordem': 2). Na lista
  // local, aplicamos os mesmos caminhos à mão — assim o resto do arquivo
  // não precisa saber em que casa a lista está.
  function aplicarLocal(caminho, valor) {
    const p = String(caminho).split('/');
    //  Na lista LOCAL (mestre fora de mesa) o aviso de turno nunca
    //  abria: quem o chamava era só o ouvinte do Firebase, e aqui não
    //  há banco nenhum. Com o painel do turno de 29/10 isso passou a
    //  importar — ele é útil para o próprio mestre, que também tem
    //  ficha. Mesma função, mesma guarda contra repetir (turnoVisto).
    if (p[0] === 'atual')  { atual  = valor; return; }
    if (p[0] === 'rodada') { rodada = valor; return; }
    if (p[0] === 'linhas' && p[1] && p[2] && linhas[p[1]]) linhas[p[1]][p[2]] = valor;
  }
  function gravar(patch) {
    if (!mando()) return;
    if (local()) {
      Object.keys(patch).forEach(k => aplicarLocal(k, patch[k]));
      aoMudarAtual();
      salvarLocal(); return render();
    }
    const b = db(); if (!b) return;
    patch.atualizadoEm = carimbo();
    b.ref(base()).update(patch)
      .catch(e => console.warn('[iniciativa] não deu para gravar:', e && e.message));
  }

  // Monta a lista do zero: as criaturas da cena narrada + quem está na
  // mesa + o grupo. Cada criatura rola 1d20 + o modificador dela; os
  // jogadores entram sem valor, para o mestre preencher com o que cada
  // um rolou.
  //  O NOME DA CAMPANHA, não o id dela. `minhasMesas` é id → nome, e é
  //  o que o mestre reconhece: «Penitência de Azgher» diz algo,
  //  `penitencia-de-azgher` não. Sem o nome à mão, fica o id, que ainda
  //  é melhor do que nada (o mesmo acordo do rotuloDaMesa do
  //  js/mesa-de-hoje.js).
  function rotuloDaCampanha(id) {
    if (!id) return '';
    const minhas = (window.GA_Mesa && window.GA_Mesa.minhasMesas && window.GA_Mesa.minhasMesas()) || {};
    return minhas[id] || id;
  }

  //  O AVISO QUE RESOLVE, em vez de só reclamar (02/11/2026). Quando a
  //  cena foi descartada por ser de outra campanha, o mestre tem duas
  //  saídas, e as duas cabem num botão: ir para a campanha dela, ou
  //  trazer a sessão para esta. A campanha é da SESSÃO, não da cena —
  //  então o botão diz o nome da sessão e quantas cenas vêm junto, e
  //  pergunta antes.
  let largadaNaTela = null;      // a sessão que o último "montar" descartou

  function botoesDoRecado() {
    const l = largadaNaTela;
    if (!l || !l.sessaoId) return '';
    const nome = rotuloDaCampanha(l.mesa) || l.mesa;
    let h = '<span class="ga-ini-recado-acoes">';
    if (l.mesa && window.GA_Sala && window.GA_Sala.link) {
      h += '<a class="ga-ini-btn" href="' + esc(window.GA_Sala.link(l.mesa)) + '">↪ Ir para «' + esc(nome) + '»</a>';
    }
    h += '<button type="button" class="ga-ini-btn" data-ini="trazer-sessao" ' +
         'title="Muda a campanha da sessão «' + esc(l.sessao) + '» para esta mesa. Dá para desfazer no seletor da sessão, no ⚔ Combates.">' +
         '⇤ Trazer «' + esc(l.sessao) + '» para cá</button>';
    return h + '</span>';
  }

  function montar() {
    if (!mando()) return;
    recado = '';
    largadaNaTela = null;
    const cena = window.GA_Combates ? window.GA_Combates.cenaParaIniciativa() : null;
    const novas = [];

    const criaturas = (cena && cena.criaturas) ? cena.criaturas : [];
    // três goblins numa cena viram "Goblin 1", "Goblin 2", "Goblin 3": a
    // lista serve para saber DE QUEM é a vez, e três linhas idênticas com
    // valores diferentes não dizem isso. Nome que aparece uma vez só fica
    // como está.
    const repetidos = {};
    criaturas.forEach(cr => { const k = chave(cr.nome); repetidos[k] = (repetidos[k] || 0) + 1; });
    const contados = {};
    criaturas.forEach(cr => {
      const k = chave(cr.nome);
      let nome = cr.nome;
      if (repetidos[k] > 1) { contados[k] = (contados[k] || 0) + 1; nome = cr.nome + ' ' + contados[k]; }
      const d = window.GA_Dados ? window.GA_Dados.rolar(20) : 0;
      novas.push({ nome: nome, tipo: 'criatura', valor: d + (cr.mod || 0), mod: cr.mod || 0, criaturaId: cr.id || '' });
    });

    // os jogadores entram sempre, mesmo sem valor: a lista tem de mostrar
    // o grupo inteiro, e o que falta é o número
    const fichas = fichasVisiveis();
    const vistos = {};
    function jogador(nome, uid, ficha) {
      const k = chave(nome);
      if (!k || vistos[k]) return;
      // fora de combate (marcado NA FICHA): não entra na montagem — vale por
      // AQUI para pegar os dois caminhos (os membros e os nomes do grupo).
      if (ficha && ficha.morto) return;
      vistos[k] = 1;
      novas.push({
        nome: String(nome).trim(), tipo: 'jogador', valor: null,
        // o modificador de Iniciativa em T20 É a Destreza, e é ele que
        // desempata quem rolou o mesmo número
        mod: ficha ? (ficha.des || 0) : 0,
        uid: uid || '', fichaId: ficha ? ficha.id : '',
      });
    }
    if (naMesa()) {
      Object.keys(mesa.membros || {}).forEach(uid => {
        const m = mesa.membros[uid];
        if (!m || m.papel === 'espectador') return;
        // Quando dá para saber qual é a ficha, a linha nasce com o nome
        // do PERSONAGEM e amarrada a ela — é o que traz o PV para o lado
        // do nome, e o que tira da lista de combate o nome da conta.
        const f = fichaDoMembro(uid, fichas);
        // SÓ ENTRA QUEM TEM PERSONAGEM (ficha) NESTA CAMPANHA (12/11/2026).
        // Antes, qualquer membro virava uma linha pelo nome da CONTA — a do
        // mestre ("Caique Harmatiuk Bodnar"), e a de jogadores sem ficha
        // vinculada aqui (Tekony, Pe H). A iniciativa é de personagens, não
        // de contas: sem ficha na mesa, não entra. (Quem faltou mesmo assim,
        // o mestre acrescenta pelo nome no campo ＋.) O morto (fora de
        // combate) é barrado dentro do jogador(), que pega os dois caminhos.
        if (!f) return;
        jogador(f.nome, uid, f);
      });
    }
    // um nome por vez: o forEach entrega o índice no segundo argumento,
    // e ele viraria o `uid` da linha
    grupo().forEach(n => jogador(n, '', fichaDaLinha({ tipo: 'jogador', nome: n }, fichas)));

    //  NUNCA MONTAR SEM CRIATURA E EM SILÊNCIO (02/11/2026).
    //
    //  Era aqui o defeito que fez as criaturas do mestre "sumirem": o
    //  recado só existia quando a lista saía VAZIA. Mas a lista quase
    //  nunca sai vazia — basta UM membro na mesa (o próprio mestre
    //  conta) para ela ter uma linha. Então o mestre clicava em
    //  "⚔ Iniciativa", a lista nascia só com os jogadores, as criaturas
    //  não vinham, e **nada na tela dizia por quê**: a explicação estava
    //  escrita e era jogada fora, e a prévia que avisaria some assim que
    //  passa a existir lista. Um clique, e o combate inteiro evaporava
    //  sem uma palavra.
    //
    //  Agora o aviso é sobre AS CRIATURAS, não sobre a lista. Se a cena
    //  não trouxe nenhuma, ele é dito — com lista ou sem ela.
    if (!criaturas.length) {
      const largada = (cena && cena.largada) || null;
      largadaNaTela = largada;
      recado = (cena && cena.foraDaCampanha)
        ? 'Nenhuma criatura entrou: a cena' +
          (largada && largada.cena ? ' «' + largada.cena + '»' : '') +
          ' que está marcada como "narrando" é de OUTRA campanha' +
          (largada && largada.mesa ? ' («' + rotuloDaCampanha(largada.mesa) + '»)' : '') +
          (largada && !largada.mesa && largada.encerrada ? ' («' + largada.encerrada + '», encerrada)' : '') +
          (largada && largada.criaturas
            ? ' — as ' + largada.criaturas + ' criaturas dela estão lá, inteiras, e não se perderam.'
            : '.') +
          (largada && !largada.mesa && largada.encerrada
            ? ' Traga a sessão para cá, ou escolha uma cena desta no Painel de combate.'
            : ' Abra aquela campanha, ou escolha uma cena desta no Painel de combate.')
        : (cena && cena.nome)
        ? 'Nenhuma criatura entrou: a cena «' + cena.nome + '» está sem criaturas. ' +
          'Adicione-as no Painel de combate, ou escreva os nomes aqui embaixo.'
        : 'Nenhuma criatura entrou: não há cena desta campanha para montar. ' +
          'Marque a cena que você está narrando no Painel de combate — ou escreva os nomes aqui embaixo.';
    }

    if (!novas.length) return render();
    //  ⏳ a vez só começa quando todo personagem tiver número (ou o mestre
    //  apertar ▶ Começar já) — com quem tirou mais, já em ordem
    gravarLista(novas, { esperar: true, montada: true });
  }

  // Ordena por valor (maior primeiro), desempatando pelo modificador —
  // que em T20 é a Destreza. Sem valor vai para o fim, esperando o número.
  function ordenar(lista) {
    return lista.slice().sort((a, b) => {
      const va = (a.valor == null) ? -Infinity : a.valor;
      const vb = (b.valor == null) ? -Infinity : b.valor;
      if (vb !== va) return vb - va;
      if ((b.mod || 0) !== (a.mod || 0)) return (b.mod || 0) - (a.mod || 0);
      return String(a.nome).localeCompare(String(b.nome), 'pt-BR');
    });
  }

  //  `opc` (ou o antigo `true` = manter o atual):
  //    manterAtual — a vez continua com quem está;
  //    preservar   — a lista JÁ vem na ordem da mesa (com o arrasto e as
  //                  setas do mestre): só renumera, NÃO reordena por valor.
  //                  Ordenar por valor é de quem monta do zero ou aperta
  //                  "ordenar" (revisão de 25/11/2026: ✕, ＋ e 🐾 desfaziam
  //                  a ordem feita à mão);
  //    atual/rodada — quem fica com a vez e em que rodada (tirar quem está
  //                  jogando passa a vez adiante, e não para o topo);
  //    esperar     — ⏳ ninguém fica com a vez enquanto houver personagem vivo
  //                  sem número (as linhas dele levam a marca `espera`). Quem
  //                  mexe na lista ESPERANDO (＋, ✕, ⇅) continua esperando;
  //    montada     — a lista nasceu agora (o carimbo `montadaEm`).
  function gravarLista(lista, opc) {
    if (!mando()) return;
    const o = (opc && typeof opc === 'object') ? opc : { manterAtual: !!opc };
    const manterAtual = !!o.manterAtual;
    const esperar = !!o.esperar || (manterAtual && esperando());
    const ordenada = o.preservar ? lista.slice() : ordenar(lista);
    const publico = { linhas: {}, rodada: o.rodada || (manterAtual ? (rodada || 1) : 1), atualizadoEm: carimbo() };
    const secreto = {}, faltam = [];
    ordenada.forEach((l, i) => {
      const id = l.id || ('l' + Date.now().toString(36) + i.toString(36));
      const linha = { nome: String(l.nome || ''), tipo: l.tipo === 'jogador' ? 'jogador' : 'criatura', ordem: i };
      if (l.surpreso) linha.surpreso = true;   // 😱 não age na 1ª rodada (p. 231)
      if (l.morto) linha.morto = true;    // a marca "fora de combate" sobrevive a montar/ordenar/adicionar
      // De quem é a linha e qual ficha ela puxa. É público, como o resto
      // da lista — e não abre nada: quem lê a FICHA continua sendo só o
      // dono dela e o mestre, pela regra do banco.
      if (l.uid) linha.uid = String(l.uid);
      if (l.fichaId) linha.fichaId = String(l.fichaId);
      //  a criatura do Painel de combate que esta linha é (o 🦉 Owlbear acha
      //  o token dela por aqui, e não pelo nome)
      if (l.criaturaId) linha.criaturaId = String(l.criaturaId);
      publico.linhas[id] = linha;
      secreto[id] = { valor: (l.valor == null ? null : l.valor), mod: l.mod || 0 };
      if (esperar && !l.morto && l.valor == null) faltam.push(id);
    });
    const ids = Object.keys(publico.linhas);
    const pedido = o.atual !== undefined ? o.atual : (manterAtual ? atual : null);
    //  sem pedido, a vez abre no 1º que pode agir (nem 💀, nem 😱 na 1ª rodada)
    const primeiro = ids.find(id => !publico.linhas[id].morto && !(publico.linhas[id].surpreso && publico.rodada === 1)) || ids[0];
    if (faltam.length) {
      //  ⏳ montada, esperando: a vez não é de ninguém ainda
      faltam.forEach(id => { publico.linhas[id].espera = true; });
      publico.atual = null; publico.rodada = 1;
    } else publico.atual = (pedido && ids.indexOf(pedido) >= 0) ? pedido : (ids.length ? primeiro : null);
    if (o.montada) publico.montadaEm = carimbo();
    else if (montadaEm) publico.montadaEm = montadaEm;
    //  🩸 a palavra de quem continua na lista vai junto (a escrita de cima troca
    //  o nó inteiro), e a de quem entrou já nasce — sem piscar para os jogadores
    if (!local() && estadoOn) {
      const est = {}, calc = estadosCalculados(publico.linhas);
      ids.forEach(id => { const e = id in calc ? calc[id] : estados[id]; if (e && publico.linhas[id].tipo !== 'jogador') est[id] = e; });
      if (Object.keys(est).length) publico.estados = est;
    }

    if (local()) {
      linhas = publico.linhas; valores = secreto;
      atual = publico.atual;   rodada = publico.rodada;
      if (o.montada) montadaEm = publico.montadaEm;
      aoMudarAtual();
      salvarLocal(); return render();
    }
    const b = db(); if (!b) return;
    // os dois numa escrita só: a lista e os valores não podem ficar
    // desencontrados nem por um instante
    b.ref('mesas/' + mesa.mesaId).update({ iniciativa: publico, iniciativaValores: secreto })
      .catch(e => console.warn('[iniciativa] não deu para montar:', e && e.message));
  }

  // ── 🩸 O ESTADO DAS CRIATURAS PARA OS JOGADORES (08/12/2026, ideia 2) ──
  //  O jogador nunca vê o PV de uma criatura, mas o personagem dele VÊ se ela
  //  está inteira ou caindo aos pedaços. Com o 🩸 ligado pelo mestre (vale para
  //  a campanha: `meta/estadoCriaturas`), cada criatura da lista ganha uma
  //  palavra — Ileso, Arranhado, Ferido, Muito ferido, Quase caindo, Caído —
  //  escrita pelo aparelho de quem manda em `iniciativa/estados/<linha>`. Fora
  //  de `linhas` de propósito: a palavra de uma linha que acabou de sair não
  //  ressuscita a linha. Número nenhum sai daqui.
  //  As faixas são as mesmas do 🦉 Owlbear (owlbear/logica.js, estimativa).
  function estimativa(atual, max) {
    if (typeof atual !== 'number' || !isFinite(atual) || !(max > 0)) return '';
    if (atual <= 0) return 'Caído';
    if (atual >= max) return 'Ileso';
    const p = atual / max;
    return p > 0.75 ? 'Arranhado' : p > 0.5 ? 'Ferido' : p > 0.25 ? 'Muito ferido' : 'Quase caindo';
  }
  //  Só as criaturas que ESTE aparelho conhece (o Painel de combate é do
  //  navegador do mestre): o auxiliar, sem elas, não apaga a palavra de ninguém.
  function estadosCalculados(lns) {
    const C = window.GA_Combates, cr = {}, out = {};
    (C && C.emCombate ? C.emCombate() : []).forEach(c => { cr[c.id] = c; });
    Object.keys(lns || {}).forEach(id => {
      const l = lns[id], c = l && l.tipo !== 'jogador' && l.criaturaId ? cr[l.criaturaId] : null;
      if (!c) return;
      const e = estimativa(c.pv && c.pv.atual, c.pv && c.pv.max);
      out[id] = e || null;      // null: conhece, mas sem PV máximo — tira a palavra
    });
    return out;
  }
  let tEstados = 0;
  function conferirEstados() { clearTimeout(tEstados); tEstados = setTimeout(gravarEstados, 250); }
  function gravarEstados() {
    if (!mando() || local() || !naMesa()) return;
    const calc = estadoOn ? estadosCalculados(linhas) : {}, patch = {};
    Object.keys(estados).forEach(id => {
      //  desligado, ou a linha saiu: some. Ligado, só muda o que este aparelho conhece.
      if (!estadoOn || !linhas[id] || calc[id] === null) patch['estados/' + id] = null;
    });
    Object.keys(calc).forEach(id => { if (calc[id] && linhas[id] && estados[id] !== calc[id]) patch['estados/' + id] = calc[id]; });
    if (!Object.keys(patch).length) return;
    const b = db(); if (!b) return;
    //  sem carimbo de hora: a palavra mudar não é "mexer na lista"
    b.ref(base()).update(patch).catch(e => console.warn('[iniciativa] estado das criaturas:', e && e.message));
  }
  function trocarEstado() {
    if (!mando() || local() || !naMesa()) return;
    const b = db(); if (!b) return;
    const novo = !estadoOn;
    b.ref('mesas/' + mesa.mesaId + '/meta/estadoCriaturas').set(novo ? true : null)
      .catch(e => console.warn('[iniciativa] estado das criaturas:', e && e.message));
  }
  const ESTADO_CLASSE = { 'Ileso': 'ileso', 'Arranhado': 'arranhado', 'Ferido': 'ferido', 'Muito ferido': 'muito', 'Quase caindo': 'quase', 'Caído': 'caido' };
  function estadoHtml(l) {
    const e = l.tipo !== 'jogador' && !l.morto ? estados[l.id] : '';
    if (!e || !ESTADO_CLASSE[e]) return '';
    return '<span class="ga-ini-est ga-ini-est--' + ESTADO_CLASSE[e] + '" title="O que os personagens enxergam (sem número): ' + esc(e) + '">' + esc(e) + '</span>';
  }

  // A lista de agora, no formato que o gravarLista come.
  function listaAtual() {
    return emOrdem().map(l => ({
      id: l.id, nome: l.nome, tipo: l.tipo, morto: !!l.morto, surpreso: !!l.surpreso,
      uid: l.uid || '', fichaId: l.fichaId || '', criaturaId: l.criaturaId || '',
      valor: (valores[l.id] && valores[l.id].valor != null) ? valores[l.id].valor : null,
      mod: (valores[l.id] && valores[l.id].mod) || 0,
    }));
  }

  //  ▶ COMEÇAR (com a lista ⏳ esperando): ordena pelo valor e a vez vai para
  //  quem tirou mais. Quem ainda não rolou fica no fim, sem o ⏳ — o número
  //  dele ainda pode ser digitado (e o ⇅ Ordenar o põe no lugar).
  function comecar(lista, atualPedido) {
    gravarLista(lista || listaAtual(), atualPedido ? { atual: atualPedido } : {});
  }
  function passarTurno() {
    if (!mando()) return;
    if (esperando()) return comecar();
    const p = idSeguinte();
    if (!p) return;
    const patch = p.virou ? { atual: p.proximo, rodada: (rodada || 1) + 1 } : { atual: p.proximo };
    //  a 1ª rodada acabou: a surpresa acabou junto
    if (p.virou) Object.keys(linhas).forEach(id => { if (linhas[id].surpreso) patch['linhas/' + id + '/surpreso'] = null; });
    gravar(patch);
  }

  // As setas trocam as vizinhas na ordem VISÍVEL. Renumerar todas
  // evita índices repetidos depois de um morto afundar para o fim.
  function mover(id, passo) {
    if (!mando()) return;
    const lista = emOrdem();
    const i = lista.findIndex(l => l.id === id);
    const j = i + passo;
    if (i < 0 || j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    const patch = {};
    lista.forEach((l, k) => { patch['linhas/' + l.id + '/ordem'] = k; });
    gravar(patch);
  }

  //  Um ou mais números de uma vez ({ linhaId: valor | null }). Com a lista ⏳
  //  esperando, o ÚLTIMO número que faltava começa o combate: ordena e dá a
  //  vez a quem tirou mais. Vários juntos numa escrita só: dois jogadores que
  //  rolam no mesmo instante não começam o combate cada um com a sua conta.
  function porValores(mapa) {
    if (!mando()) return;
    const ids = Object.keys(mapa || {}).filter(id => linhas[id]);
    if (!ids.length) return;
    const espera = esperando();
    if (espera) {
      const lista = listaAtual().map(l => (ids.indexOf(l.id) >= 0 ? Object.assign(l, { valor: mapa[l.id] }) : l));
      if (todosRolaram(lista)) return comecar(lista);
    }
    if (local()) {
      ids.forEach(id => {
        if (!valores[id]) valores[id] = { valor: null, mod: 0 };
        valores[id].valor = mapa[id];
        if (espera) { if (mapa[id] == null && !linhas[id].morto) linhas[id].espera = true; else delete linhas[id].espera; }
      });
      return salvarLocal();   // sem render: o campo está sob o dedo dele
    }
    const b = db(); if (!b) return;
    const patch = {};
    ids.forEach(id => {
      patch['iniciativaValores/' + id + '/valor'] = mapa[id];
      if (espera) patch['iniciativa/linhas/' + id + '/espera'] = mapa[id] == null && !linhas[id].morto ? true : null;
    });
    b.ref('mesas/' + mesa.mesaId).update(patch)
      .catch(e => console.warn('[iniciativa] não deu para mudar o valor:', e && e.message));
  }
  function mudarValor(id, valor) {
    const n = parseInt(valor, 10);
    porValores({ [id]: isNaN(n) ? null : n });
  }
  //  ⇅ ORDENAR. No COMEÇO do combate (1ª rodada, a vez ainda com o primeiro a
  //  agir), a vez acompanha o novo topo: o número do jogador chegou depois, e
  //  quem tirou mais age primeiro. Com o combate andando, a vez fica onde está.
  function reordenar() {
    if (esperando()) return gravarLista(listaAtual(), true);
    const rod = rodada || 1;
    const podem = emOrdemDeTurno().filter(l => !l.morto && !(l.surpreso && rod === 1));
    const noComeco = rod === 1 && podem.length > 0 && podem[0].id === atual;
    gravarLista(listaAtual(), noComeco ? {} : true);
  }

  //  🎲 A INICIATIVA ROLADA NA FICHA ENTRA SOZINHA (02/12/2026, pedido dele).
  //  O jogador clica em Iniciativa na ficha; a rolagem vai para o log da mesa
  //  com o total e a ficha (`ini` e `fichaId`, js/rolagens.js), e a lista do
  //  mestre põe o número na linha daquele personagem — só se ela ainda está
  //  SEM número (o que o mestre digitou manda) e só rolagem feita depois de
  //  montar (com 2 min de folga: quem rola assim que o mestre anuncia). Cada
  //  rolagem vale uma vez; a do mestre escondida (🙈) também conta.
  const usadas = new Set();
  let preenchendo = 0;
  function preencherDasRolagens() {
    clearTimeout(preenchendo);
    preenchendo = setTimeout(() => {
      const R = window.GA_Rolagens;
      if (!R || !mando() || local() || !naMesa() || !montadaEm || !quantas()) return;
      const todas = (R.lista ? R.lista() : []).concat(R.ocultas ? R.ocultas() : [])
        .sort((a, b) => (a.quando || 0) - (b.quando || 0));
      const mapa = {};
      todas.forEach(r => {
        if (!r || typeof r.ini !== 'number' || !r.fichaId || usadas.has(r.id)) return;
        if (typeof r.quando !== 'number' || r.quando < montadaEm - 120000) return;
        const id = Object.keys(linhas).find(k => linhas[k].fichaId === r.fichaId && !linhas[k].morto);
        //  sem a linha de valores ainda (a escuta não chegou): espera a próxima vez
        if (!id || !valores[id] || valores[id].valor != null || mapa[id] !== undefined) return;
        usadas.add(r.id);
        mapa[id] = Math.round(r.ini);
      });
      if (Object.keys(mapa).length) porValores(mapa);
    }, 80);
  }

  //  ── ARRASTAR PARA REORDENAR (12/11/2026) ───────────────────────
  //  Pedido dele ("fica apertando botão... demora muito"). Mexe no `ordem`
  //  de cada linha DIRETO (como o mover das setas), nunca pelo gravarLista
  //  — que reordenaria tudo por VALOR e desfaria o arrasto. As setas ↑ ↓
  //  continuam, para o toque (o arrasto HTML5 é do mouse) e a precisão.
  let arrastandoId = '';
  function reordenarArrastando(draggedId, targetId, depois) {
    if (!mando() || !draggedId || !targetId || draggedId === targetId) return;
    const lista = emOrdem();
    const from = lista.findIndex(l => l.id === draggedId);
    if (from < 0) return;
    const item = lista.splice(from, 1)[0];
    let to = lista.findIndex(l => l.id === targetId);
    if (to < 0) to = lista.length - 1;
    lista.splice(depois ? to + 1 : to, 0, item);
    const patch = {};
    lista.forEach((l, i) => { patch['linhas/' + l.id + '/ordem'] = i; });
    gravar(patch);
  }
  function limparIndicadores() {
    if (!painel) return;
    painel.querySelectorAll('.ga-ini-drop-antes, .ga-ini-drop-depois')
      .forEach(el => el.classList.remove('ga-ini-drop-antes', 'ga-ini-drop-depois'));
  }
  function limpezaArrasto() {
    limparIndicadores();
    if (painel) painel.querySelectorAll('.ga-ini-linha--arrastando')
      .forEach(el => el.classList.remove('ga-ini-linha--arrastando'));
    arrastandoId = '';
  }
  function aoArrastarInicio(e) {
    const grip = e.target.closest('.ga-ini-grip');
    if (!grip || !mando()) return;
    const li = grip.closest('.ga-ini-linha');
    if (!li || !li.dataset.linhaId) return;
    arrastandoId = li.dataset.linhaId;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', arrastandoId); } catch (err) {}
    try { e.dataTransfer.setDragImage(li, 12, 12); } catch (err) {}
    li.classList.add('ga-ini-linha--arrastando');
  }
  function aoArrastarSobre(e) {
    if (!arrastandoId || !painel) return;
    const li = e.target.closest('.ga-ini-linha');
    if (!li || !painel.contains(li)) return;
    e.preventDefault();                       // sem isto o "soltar" não dispara
    e.dataTransfer.dropEffect = 'move';
    limparIndicadores();
    if (li.dataset.linhaId === arrastandoId) return;
    const r = li.getBoundingClientRect();
    li.classList.add((e.clientY - r.top) > r.height / 2 ? 'ga-ini-drop-depois' : 'ga-ini-drop-antes');
  }
  function aoSoltar(e) {
    if (!arrastandoId || !painel) return;
    const li = e.target.closest('.ga-ini-linha');
    e.preventDefault();
    if (li && li.dataset.linhaId && li.dataset.linhaId !== arrastandoId) {
      const r = li.getBoundingClientRect();
      reordenarArrastando(arrastandoId, li.dataset.linhaId, (e.clientY - r.top) > r.height / 2);
    }
    limpezaArrasto();
  }

  function remover(id) {
    if (!mando()) return;
    const alvo = linhas[id];
    if (alvo && alvo.tipo === 'jogador') esquecerDoGrupo(alvo.nome);
    const lista = listaAtual().filter(l => l.id !== id);
    if (!lista.length) return limpar();
    const opc = { manterAtual: true, preservar: true };
    //  Tirar quem está COM A VEZ passa a vez ao próximo vivo — antes ela
    //  voltava ao topo e o primeiro da lista agia duas vezes na rodada.
    if (id === atual) {
      const p = idSeguinte(id, true);
      if (p) { opc.atual = p.proximo; if (p.virou) opc.rodada = (rodada || 1) + 1; }
    }
    gravarLista(lista, opc);
  }

  //  Encaixa linhas NOVAS na ordem que já está na mesa, sem mexer nela:
  //  cada nova entra logo DEPOIS do último vivo de valor maior ou igual ao
  //  dela (sem valor conta como o menor de todos — o jogador que ainda vai
  //  rolar fica no fim dos vivos), e os mortos continuam embaixo. Quem o
  //  mestre pôs no topo à mão continua lá.
  function encaixar(existentes, novas) {
    const val = l => (l.valor == null ? -Infinity : l.valor);
    const lista = existentes.slice();
    novas.forEach(n => {
      let ultimo = -1;
      lista.forEach((l, i) => { if (!l.morto && val(l) >= val(n)) ultimo = i; });
      lista.splice(ultimo + 1, 0, n);
    });
    return lista;
  }

  // Aceita vários nomes de uma vez ("Cleber, Zézinho, Elias"): é assim
  // que se monta o grupo na primeira vez. O valor digitado vale para o
  // primeiro nome; o resto entra sem número.
  function acrescentar(txt, valor) {
    if (!mando()) return;
    const nomes = String(txt || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!nomes.length) return;
    const n = parseInt(valor, 10);
    const novas = nomes.map((nome, i) => ({
      nome: nome, tipo: 'jogador', valor: (i === 0 && !isNaN(n)) ? n : null, mod: 0,
    }));
    nomes.forEach(lembrarNoGrupo);
    recado = '';
    gravarLista(encaixar(listaAtual(), novas), { manterAtual: true, preservar: true });
  }

  // Capangas invocados por uma habilidade (ex. Servos do Dragão) somados
  // à lista JÁ em andamento — nunca cria uma lista do zero; quem chama
  // (js/monstros.js, pelo botão que nasce do texto da própria habilidade)
  // já confere isso antes. Cada um rola o próprio 1d20+mod — o "mod" é a
  // Destreza simplificada que o livro dá a esses capangas — em vez de
  // entrar sem valor como os jogadores "que faltaram".
  //  🐾 (37d, 11/12/2026) devolve os ids das linhas novas: o grupo de capangas
  //  do ⚔ Combates guarda quais linhas são dele (o contador, o 💀 −1 e o 🧹
  //  do fim da cena). O "_" separa do id que o gravarLista inventa sozinho.
  //  `elos` (37e): [{ criaturaId, nome }] — o reforço com ficha própria entra
  //  com o elo de cada criatura (a vez dele abre o 🐉, como no ⚔ Montar)
  function invocar(nomeBase, quantidade, mod, elos) {
    if (!mando() || !quantas()) return [];
    const n = Math.max(0, Math.min(30, parseInt(quantidade, 10) || 0));
    if (!n) return [];
    const novas = [], base = 'l' + Date.now().toString(36) + '_';
    for (let i = 1; i <= n; i++) {
      const d = window.GA_Dados ? window.GA_Dados.rolar(20) : 0;
      const e = Array.isArray(elos) && elos[i - 1] ? elos[i - 1] : null;
      const l = {
        id: base + i.toString(36),
        nome: e && e.nome ? String(e.nome).trim() : String(nomeBase || 'criatura').trim() + (n > 1 ? ' ' + i : ''),
        tipo: 'criatura', valor: d + (mod || 0), mod: mod || 0,
      };
      if (e && e.criaturaId) l.criaturaId = String(e.criaturaId);
      novas.push(l);
    }
    recado = '';
    gravarLista(encaixar(listaAtual(), novas), { manterAtual: true, preservar: true });
    // traz o painel à vista e pisca — senão o mestre invoca e não vê onde
    // os capangas entraram, se o painel estava fechado ou recolhido
    visivel = true; guardar(VISIVEL_KEY, '1');
    aberto  = true; guardar(ABERTO_KEY,  '1');
    piscar();
    return novas.map(l => l.id);
  }

  //  💀 fora de combate (ou de volta): a linha afunda para o fim e o turno a pula
  function alternarMorto(id) {
    if (!mando()) return;
    const al = linhas[id]; if (!al) return;
    if (esperando()) {
      //  ⏳ tirar da luta o último que faltava também começa o combate
      const lista = listaAtual().map(l => (l.id === id ? Object.assign(l, { morto: !al.morto }) : l));
      if (todosRolaram(lista)) return comecar(lista);
      const semValor = !(valores[id] && valores[id].valor != null);
      return gravar({ ['linhas/' + id + '/morto']: !al.morto, ['linhas/' + id + '/espera']: !al.morto || !semValor ? null : true });
    }
    return gravar({ ['linhas/' + id + '/morto']: !al.morto });
  }
  function marcarMorto(id, sim) {
    const al = linhas[id];
    if (!mando() || !al) return false;
    if (!!al.morto !== !!sim) alternarMorto(id);
    return true;
  }

  //  🐾 (37d) tirar várias linhas numa escrita só (o 🧹 Fim da cena dispensa
  //  os capangas). Quem está com a vez e sai passa a vez ao próximo vivo que
  //  fica — a mesma regra do ✕ de uma linha.
  function tirarVarias(ids) {
    if (!mando()) return 0;
    const fora = new Set((ids || []).map(String).filter(id => linhas[id]));
    if (!fora.size) return 0;
    const lista = listaAtual().filter(l => !fora.has(l.id));
    if (!lista.length) { limpar(); return fora.size; }
    const opc = { manterAtual: true, preservar: true };
    if (atual && fora.has(atual)) {
      const ordem = emOrdemDeTurno(), i = ordem.findIndex(l => l.id === atual), rod = rodada || 1;
      for (let k = 1; k <= ordem.length; k++) {
        const cand = ordem[(i + k) % ordem.length], virou = (i + k) >= ordem.length;
        if (fora.has(cand.id) || cand.morto || (cand.surpreso && (virou ? rod + 1 : rod) === 1)) continue;
        opc.atual = cand.id;
        if (virou) opc.rodada = rod + 1;
        break;
      }
    }
    gravarLista(lista, opc);
    return fora.size;
  }

  function limpar() {
    if (!mando()) return;
    if (local()) {
      //  ⏱ (ideia 35b) o turno de quem estava e o combate acabam: a ficha tira
      //  o que valia até ali (na mesa, quem vê é o ouvinte, com a lista vazia)
      atual = null; aoMudarAtual();
      zerar(); recado = '';
      try { localStorage.removeItem(LOCAL_KEY); } catch (e) {}
      return render();
    }
    const b = db(); if (!b) return;
    b.ref('mesas/' + mesa.mesaId).update({ iniciativa: null, iniciativaValores: null })
      .catch(e => console.warn('[iniciativa] não deu para limpar:', e && e.message));
  }

  // ── O PAINEL ─────────────────────────────────────────────────────
  let painel = null;
  let aberto = true;      // recolhido ou expandido
  let visivel = false;    // fora de mesa: só aparece quando ele abre pelo ⚔
  let chamando = false;   // pisca uma vez, quando abre pelo botão
  let chamada = null;
  let tinhaLista = false; // para reabrir sozinho quando um combate começa
  try { aberto  = localStorage.getItem(ABERTO_KEY)  !== '0'; } catch (e) {}
  try { visivel = localStorage.getItem(VISIVEL_KEY) === '1'; } catch (e) {}
  function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function montarPainel() {
    if (painel) return painel;
    painel = document.createElement('div');
    painel.id = 'gaIniciativa';
    painel.className = 'ga-ini';
    const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : document.body;
    col.insertBefore(painel, col.firstChild);   // acima das rolagens
    painel.addEventListener('click', aoClicar);
    painel.addEventListener('change', aoMudar);
    painel.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      if (e.target.id === 'gaIniNome' || e.target.id === 'gaIniValor') {
        e.preventDefault();
        acrescentarDoCampo();
      }
    });
    // arrastar para reordenar (só o mestre tem o pegador ⠿)
    painel.addEventListener('dragstart', aoArrastarInicio);
    painel.addEventListener('dragover', aoArrastarSobre);
    painel.addEventListener('drop', aoSoltar);
    painel.addEventListener('dragend', limpezaArrasto);
    painel.addEventListener('dragleave', e => { if (e.target === painel) limparIndicadores(); });
    return painel;
  }
  function valorDe(id) { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
  function acrescentarDoCampo() {
    acrescentar(valorDe('gaIniNome'), valorDe('gaIniValor'));
    const n = document.getElementById('gaIniNome');  if (n) n.value = '';
    const v = document.getElementById('gaIniValor'); if (v) v.value = '';
  }

  function aoClicar(e) {
    const btn = e.target.closest('[data-ini]');
    if (!btn) return;
    e.preventDefault();
    const acao = btn.dataset.ini, id = btn.dataset.id;
    if (acao === 'toggle') {
      aberto = !aberto; guardar(ABERTO_KEY, aberto ? '1' : '0');
      return render();
    }
    if (acao === 'fechar') {
      visivel = false; guardar(VISIVEL_KEY, '0');
      return render();
    }
    if (acao === 'estado') return trocarEstado();
    if (acao === 'trazer-sessao') {
      const l = largadaNaTela;
      const C = window.GA_Combates;
      if (!l || !l.sessaoId || !C || !C.trazerSessaoPara) return;
      const aqui = (mesa && mesa.mesaId) || '';
      if (!aqui) return;
      const quantas = l.cenas === 1 ? 'a cena dela' : 'as ' + l.cenas + ' cenas dela';
      if (!confirm('Trazer a sessão «' + l.sessao + '» para esta campanha?\n\n' +
                   'Ela sai de «' + (rotuloDaCampanha(l.mesa) || (l.encerrada ? l.encerrada + ', encerrada' : 'sem campanha')) + '» e vem com ' +
                   quantas + '. Nada é apagado, e dá para desfazer no ' +
                   'seletor da sessão, no ⚔ Combates.')) return;
      const r = C.trazerSessaoPara(l.sessaoId, aqui);
      if (!r) return;
      return montar();              // agora a cena serve: monta de novo, já com as criaturas
    }
    if (acao === 'montar') {
      // remontar zera o combate em andamento — pergunta antes
      if (quantas() && !confirm('Montar de novo apaga a ordem deste combate e rola tudo outra vez. Continuar?')) return;
      return montar();
    }
    // o disparador de efeito/condição em área: o mestre escolhe um pronto
    // (ou escreve), marca quem está sob ele na lista de combate, e o efeito
    // aparece sozinho na ficha de cada afetado (nó compartilhado da mesa).
    if (acao === 'efeito') {
      if (window.GA_EfeitosArea && window.GA_EfeitosArea.abrirCriar) window.GA_EfeitosArea.abrirCriar();
      return;
    }
    //  🎯 o controlador do mestre e ✨ a ajuda do jogador (js/disparos.js)
    if (acao === 'controlador') { if (window.GA_Disparos) window.GA_Disparos.abrirControlador(); return; }
    if (acao === 'ajuda') { if (window.GA_Disparos) window.GA_Disparos.abrirAjuda(); return; }
    if (acao === 'efeito-editar') {
      if (window.GA_EfeitosArea && window.GA_EfeitosArea.abrirCriar) window.GA_EfeitosArea.abrirCriar(null, btn.dataset.ef);
      return;
    }
    if (acao === 'efeito-tirar') {
      if (window.GA_EfeitosArea && window.GA_EfeitosArea.remover) window.GA_EfeitosArea.remover(btn.dataset.ef);
      return;
    }
    // o PV: abre a ficha daquela pessoa na aba do site. Vale para o
    // jogador também — a ficha dele é dele.
    if (acao === 'ficha') {
      if (window.GA_Ficha && window.GA_Ficha.abrirNaTela) window.GA_Ficha.abrirNaTela(btn.dataset.ficha);
      return;
    }
    if (acao === 'passar')  return passarTurno();
    if (acao === 'limpar')  return limpar();
    if (acao === 'sobe')    return mover(id, -1);
    if (acao === 'desce')   return mover(id, 1);
    if (acao === 'morto') return alternarMorto(id);
    if (acao === 'surpreso') {
      const al = linhas[id]; if (!al) return;
      const patch = { ['linhas/' + id + '/surpreso']: al.surpreso ? null : true };
      //  marcou quem está com a vez na 1ª rodada: a vez passa adiante
      if (!al.surpreso && id === atual && (rodada || 1) === 1) {
        linhas[id].surpreso = true; const p = idSeguinte(id, true); linhas[id].surpreso = false;
        if (p) { patch.atual = p.proximo; if (p.virou) patch.rodada = 2; }
      }
      return gravar(patch);
    }
    if (acao === 'surpresa-lado') {
      //  um lado inteiro não percebeu o outro: marca/desmarca todos dele
      const tipo = btn.dataset.tipo;
      const dele = Object.keys(linhas).filter(k => linhas[k].tipo === tipo);
      const ligar = dele.some(k => !linhas[k].surpreso);
      const patch = {};
      dele.forEach(k => { patch['linhas/' + k + '/surpreso'] = ligar ? true : null; });
      if (ligar && dele.indexOf(atual) >= 0 && (rodada || 1) === 1) {
        dele.forEach(k => { linhas[k].surpreso = true; });
        const p = idSeguinte(atual, true);
        dele.forEach(k => { linhas[k].surpreso = false; });
        if (p) { patch.atual = p.proximo; if (p.virou) patch.rodada = 2; }
      }
      return gravar(patch);
    }
    if (acao === 'tira')    return remover(id);
    if (acao === 'ordena')  return reordenar();
    if (acao === 'add')     return acrescentarDoCampo();
    //  clicar numa linha dá a vez a ela (com a lista ⏳ esperando: começa por ela)
    if (acao === 'vez') return esperando() ? comecar(null, id) : gravar({ atual: id });
  }
  function aoMudar(e) {
    const campo = e.target.closest('input[data-ini-valor]');
    if (campo) mudarValor(campo.dataset.iniValor, campo.value);
  }

  // ── O PV DA FICHA, AO LADO DO NOME ───────────────────────────────
  //  Cabe num painel de 19rem porque só o essencial é grande: o número
  //  forte é o que a pessoa TEM agora — o atual mais o temporário, que
  //  é o primeiro a ser gasto (p. 105) —, e o pequeno é o máximo. A cor
  //  conta de longe como vai a vida; a nuvem conta por escrito.
  //  Clicar abre a ficha: é lá que o dano se aplica, com a regra dos
  //  temporários no meio. Daqui não se mexe em PV de ninguém.
  function nomeDoDono(uid) {
    const m = mesa && mesa.membros && mesa.membros[uid];
    return (m && m.nome) || '';
  }
  function pvHtml(l, fichas) {
    const f = fichaDaLinha(l, fichas);
    if (!f) return '';
    const temp  = f.pv.temp || 0;
    const max   = f.pv.max || 0;
    // O que ela TEM para gastar é o atual mais o temporário — e é esse
    // número que manda no tamanho e na cor. Separar os dois faria a cor
    // dizer "caído" ao lado de um número vivo (PV atual negativo com
    // temporário em pé, que se digita direto no campo).
    const total = f.pv.atual + temp;
    const parte = max > 0 ? total / max : 1;
    const cor = total <= 0   ? ' ga-ini-pv--caido'
              : parte <= 0.25 ? ' ga-ini-pv--mal'
              : parte <= 0.5  ? ' ga-ini-pv--meio' : '';
    const dono = nomeDoDono(f.dono);
    const titulo = 'PV de ' + (f.nome || 'sem nome') + (dono ? ' (ficha de ' + dono + ')' : '') +
      ': ' + f.pv.atual + ' de ' + max +
      (temp ? ' · ' + temp + ' temporário' + (temp > 1 ? 's' : '') + ', gastos primeiro' : '') +
      (total <= 0 ? ' · caído' : '') +
      ' · clique para abrir a ficha';
    return '<button type="button" class="ga-ini-pv' + cor + (temp ? ' ga-ini-pv--temp' : '') + '"' +
      ' data-ini="ficha" data-ficha="' + esc(f.id) + '" data-ini-pv="' + esc(l.id) + '"' +
      ' title="' + esc(titulo) + '">' +
      '<b>' + total + '</b><i>/' + max + '</i></button>';
  }

  //  ── UMA LINHA DA LISTA, EM COLUNAS FIXAS (29/10/2026) ───────────
  //  Antes a linha era um flex solto: o nome crescia, e o que vinha
  //  depois dele — o PV, o número da iniciativa, as setas — começava
  //  onde o anterior acabasse. Como o PV só existe em quem tem ficha à
  //  vista, e "8/40" é mais estreito que "120/120", cada linha punha os
  //  seus botões num lugar diferente: a lista inteira ficava em
  //  escadinha, e o ✕ de uma linha caía em cima do ↓ da outra.
  //
  //  Agora é uma GRADE com as mesmas colunas em todas as linhas:
  //    nº │ ícone + nome │ PV │ valor │ ↑ ↓ ✕
  //  A célula do PV existe mesmo vazia (é o que mantém o alinhamento
  //  da criatura, que nunca tem ficha), e as duas últimas colunas só
  //  nascem para quem manda — por isso o <ol> leva a classe
  //  `ga-ini-lista--mando`, que é quem escolhe o desenho da grade.
  function linhaHtml(l, i, fichas, proximo) {
    const eu = l.id === atual;
    const v = valores[l.id] || {};
    const icone = l.tipo === 'jogador' ? '🧑' : '👹';
    const controles = mando() ? '' +
      '<input class="ga-ini-val" type="number" inputmode="numeric" value="' +
        (v.valor == null ? '' : esc(v.valor)) + '" data-ini-valor="' + esc(l.id) + '" title="Valor da iniciativa">' +
      '<span class="ga-ini-ctrl">' +
        '<button type="button" class="ga-ini-mini" data-ini="sobe" data-id="' + esc(l.id) + '" title="Subir">↑</button>' +
        '<button type="button" class="ga-ini-mini" data-ini="desce" data-id="' + esc(l.id) + '" title="Descer">↓</button>' +
        '<button type="button" class="ga-ini-mini ga-ini-mini--morto' + (l.morto ? ' ga-ini-mini--on' : '') +
          '" data-ini="morto" data-id="' + esc(l.id) + '" title="' +
          (l.morto ? 'Reviver — volta para a ordem do combate' : 'Fora de combate (morto/inconsciente) — sai da ordem, o turno pula') + '">💀</button>' +
        '<button type="button" class="ga-ini-mini ga-ini-mini--surpresa' + (l.surpreso ? ' ga-ini-mini--on' : '') +
          '" data-ini="surpreso" data-id="' + esc(l.id) + '" title="' +
          (l.surpreso ? 'Tirar a surpresa' : 'Surpreendido: não percebeu os inimigos — fica desprevenido e não age na 1ª rodada (p. 231)') + '">😱</button>' +
        '<button type="button" class="ga-ini-mini ga-ini-mini--x" data-ini="tira" data-id="' + esc(l.id) + '" title="Tirar da lista">✕</button>' +
      '</span>'
      : '';
    return '<li class="ga-ini-linha' + (eu ? ' ga-ini-linha--vez' : '') +
        (proximo ? ' ga-ini-linha--proximo' : '') + (l.morto ? ' ga-ini-linha--morto' : '') +
        '" data-linha-id="' + esc(l.id) + '">' +
      (mando()
        ? '<span class="ga-ini-pos ga-ini-grip" draggable="true" title="Arraste para reordenar — ou use ↑ ↓">⠿</span>'
        : '<span class="ga-ini-pos">' + (i + 1) + '</span>') +
      '<button type="button" class="ga-ini-nome" data-ini="' + (mando() ? 'vez' : '') + '" data-id="' + esc(l.id) + '"' +
        (mando() ? ' title="Dar a vez a esta linha"' : ' disabled') + '>' +
        '<span class="ga-ini-ico" aria-hidden="true">' + icone + '</span>' +
        '<span class="ga-ini-txt">' + esc(l.nome) + '</span>' +
        (l.surpreso && (rodada || 1) === 1
          ? '<span class="ga-ini-surpresa" title="Surpreendido (p. 231): desprevenido (−5 na Defesa e em Reflexos) e não age na 1ª rodada">😱 surpreso</span>' : '') +
        (l.espera && !atual && !l.morto
          ? '<span class="ga-ini-falta" title="Ainda sem iniciativa: role Iniciativa na ficha (o número vai sozinho para a lista)">⏳ rolar</span>' : '') +
        estadoHtml(l) +
      '</button>' +
      '<span class="ga-ini-pvcel">' + pvHtml(l, fichas) + '</span>' + controles +
    '</li>';
  }

  // O PV mudou na ficha e o dedo do mestre está dentro do painel (ele
  // digita o valor da iniciativa de alguém): redesenhar arrancaria o
  // foco no meio do número. Então só os PV são repintados, no lugar.
  function pintarPvs() {
    if (!painel) return;
    const fichas = fichasVisiveis();
    painel.querySelectorAll('[data-ini-pv]').forEach(el => {
      const l = linhas[el.dataset.iniPv];
      if (!l) return;
      const novo = pvHtml({ id: el.dataset.iniPv, ...l }, fichas);
      if (!novo) return;                       // a ficha sumiu: fica como está até o próximo render
      const molde = document.createElement('div');
      molde.innerHTML = novo;
      const b = molde.firstChild;
      el.className = b.className;
      el.title = b.title;
      el.innerHTML = b.innerHTML;
    });
  }

  // Um combate que começa abre o painel sozinho — inclusive ao recarregar
  // a página com a lista salva, e inclusive quando quem montou foi o
  // auxiliar do outro lado da mesa. É a transição de vazia para cheia que
  // manda; enquanto ela não vem, o ✕ mantém o painel fechado.
  function conferirLista() {
    const n = quantas();
    if (n && !tinhaLista) { visivel = true; guardar(VISIVEL_KEY, '1'); }
    tinhaLista = n > 0;
  }

  function render() {
    conferirLista();
    avisarFora();       // 🦉 quem está de fora (o Owlbear) refaz a vez
    const lista = emOrdem();
    const temLista = lista.length > 0;
    // Quem vê o painel:
    //  • o mestre na página dele → o que ele mandou (o ✕ fecha, o botão
    //    ⚔ Iniciativa do Painel de combate traz de volta);
    //  • o auxiliar no jogadores.html → sempre, que lá não há botão nenhum
    //    para reabrir;
    //  • o jogador → só quando há combate.
    const comBotao = paginaDoMestre() && mando();
    const mostrar = comBotao ? visivel
                  : mando()  ? true
                             : (naMesa() && temLista);
    if (!mostrar) {
      if (painel) { painel.remove(); painel = null; }
      return;
    }
    const el = montarPainel();
    el.className = 'ga-ini' + (aberto ? '' : ' ga-ini--fechado') + (chamando ? ' ga-ini--chamou' : '');

    let corpo = '';
    if (aberto) {
      const fichas = fichasVisiveis();
      //  Quem joga depois de quem está jogando: a linha dele ganha um
      //  traço no lado, e o rodapé diz o nome. Numa mesa de nove fichas,
      //  é o que faz a pessoa já ir pegando os dados.
      const seg = temLista ? idSeguinte() : null;
      const prox = (seg && atual) ? seg.proximo : null;
      //  ⏳ montada, esperando a iniciativa de alguém: a vez ainda não é de ninguém
      const faltam = temLista && !atual ? faltamNomes() : [];
      const espera = !temLista || atual ? ''
        : mando()
          ? '<p class="ga-ini-espera" role="status">⏳ ' + (faltam.length
              ? 'Esperando a iniciativa de <strong>' + esc(faltam.join(', ')) + '</strong>. Quem rolar Iniciativa na ficha entra sozinho (ou digite o número); com o último, a vez começa com quem tirou mais.'
              : 'Pronta para começar.') +
            ' <button type="button" class="ga-ini-btn ga-ini-btn--forte" data-ini="passar" title="Ordena pelos valores e dá a vez a quem tirou mais — quem ainda não rolou fica no fim">▶ Começar já</button></p>'
          : '<p class="ga-ini-espera" role="status">⏳ Rolem a <strong>Iniciativa</strong> na ficha: o número vai sozinho para o mestre.' +
            (faltam.length ? ' Falta: <strong>' + esc(faltam.join(', ')) + '</strong>.' : '') + '</p>';
      corpo = temLista
        ? espera + '<ol class="ga-ini-lista' + (mando() ? ' ga-ini-lista--mando' : '') + '">' +
            lista.map((l, i) => linhaHtml(l, i, fichas, l.id === prox && l.id !== atual)).join('') +
          '</ol>' +
          (prox && linhas[prox] && prox !== atual
            ? '<p class="ga-ini-seguir">a seguir: <strong>' + esc(linhas[prox].nome) + '</strong>' +
              (seg.virou ? ' <em>— e a rodada vira</em>' : '') + '</p>'
            : '')
        : '<p class="ga-ini-vazio">' + esc(recado ||
            'Nenhuma iniciativa rolada. Monte com a cena que você está narrando.') +
          (mando() ? botoesDoRecado() : '') + '</p>';
      if (mando()) {
        //  O RECADO ACOMPANHA A LISTA (02/11/2026). Ele só aparecia no
        //  lugar da lista vazia — e a lista com jogadores e sem criatura
        //  nenhuma, que é justamente o caso em que ele é necessário,
        //  ficava muda. Agora ele vem junto, por cima dos botões, e só
        //  para quem monta: os jogadores não precisam ver isto.
        if (temLista && recado) {
          corpo += '<p class="ga-ini-vazio ga-ini-vazio--alerta">⚠ ' + esc(recado) + botoesDoRecado() + '</p>';
        }
        //  UM COMBATE PARADO HÁ HORAS (faxina de 25/11/2026): a lista fica até
        //  alguém limpar — o que é certo quando a luta continua na semana que
        //  vem, mas confunde quando ela já acabou. Não se apaga nada sozinho:
        //  o painel só diz desde quando ela está parada.
        if (temLista && quando && Date.now() - quando > PARADO_MS) {
          let dataTxt = '';
          try { dataTxt = new Date(quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) {}
          corpo += '<p class="ga-ini-prev ga-ini-prev--parado">⏸ Combate parado desde ' + esc(dataTxt) +
            '. Se ele já acabou, 🗑 Limpar.</p>';
        }
        // Prévia de qual cena vai entrar — ANTES de montar, não depois. É o
        // que deixa ver, de cara, se o que vai subir para a mesa é a cena
        // certa (inclusive avisar se a "narrada" é de outra campanha), em
        // vez de descobrir só depois de montar e os jogadores já verem.
        if (!temLista) {
          const prev = window.GA_Combates ? window.GA_Combates.cenaParaIniciativa() : null;
          if (prev && prev.foraDaCampanha) {
            corpo += '<p class="ga-ini-prev ga-ini-prev--alerta">⚠ a cena "narrando" agora é de outra campanha — ' +
              '"⚔ Montar" vai pedir os nomes na mão. Escolha a cena certa no Painel de combate.</p>';
          } else if (prev && prev.doPainel) {
            corpo += '<p class="ga-ini-prev">Pronta para montar: as ' + prev.criaturas.length +
              ' criatura' + (prev.criaturas.length > 1 ? 's' : '') + ' fixadas (◫) no Painel de combate</p>';
          } else if (prev && prev.nome) {
            corpo += '<p class="ga-ini-prev">Pronta para montar: cena «' + esc(prev.nome) + '»' +
              (prev.criaturas.length
                ? ' · ' + prev.criaturas.length + ' criatura' + (prev.criaturas.length > 1 ? 's' : '')
                : ' — ainda sem criaturas') + '</p>';
          }
        }
        corpo += '<div class="ga-ini-acoes">' +
          '<button type="button" class="ga-ini-btn ga-ini-btn--forte" data-ini="montar" ' +
            'title="Rola 1d20 para cada criatura da cena narrada e traz os jogadores">' +
            (temLista ? '⚔ Montar de novo' : '⚔ Montar com a cena') + '</button>' +
          (temLista && (rodada || 1) === 1
            ? '<button type="button" class="ga-ini-btn" data-ini="surpresa-lado" data-tipo="jogador" title="Os jogadores não perceberam os inimigos: todos ficam surpreendidos na 1ª rodada (p. 231)">😱 Grupo surpreso</button>' +
              '<button type="button" class="ga-ini-btn" data-ini="surpresa-lado" data-tipo="criatura" title="As criaturas não perceberam o grupo: todas ficam surpreendidas na 1ª rodada (p. 231)">😱 Criaturas surpresas</button>'
            : '') +
          (naMesa() ? '<button type="button" class="ga-ini-btn ga-ini-btn--estado" data-ini="estado" aria-pressed="' + estadoOn + '" title="' +
            (estadoOn ? 'Ligado: os jogadores veem uma palavra do estado de cada criatura (Ileso, Arranhado, Ferido, Muito ferido, Quase caindo, Caído) — nunca o PV. Clique para desligar.'
                      : 'Mostrar aos jogadores uma palavra do estado de cada criatura (Ileso, Arranhado, Ferido, Muito ferido, Quase caindo, Caído) — nunca o PV. Vale para a campanha.') +
            '">🩸 Estado ' + (estadoOn ? 'à vista' : 'escondido') + '</button>' : '') +
          (temLista ? '<button type="button" class="ga-ini-btn" data-ini="ordena" title="Reordenar pelos valores">⇅ Ordenar</button>' +
                      '<button type="button" class="ga-ini-btn ga-ini-btn--x" data-ini="limpar">🗑 Limpar</button>' : '') +
        '</div>';
        corpo += '<div class="ga-ini-add">' +
          '<input type="text" id="gaIniNome" placeholder="quem faltou (vários, por vírgula)" autocomplete="off">' +
          '<input type="number" id="gaIniValor" placeholder="ini" inputmode="numeric">' +
          '<button type="button" class="ga-ini-btn" data-ini="add">＋</button>' +
        '</div>';
        corpo += efeitosAtivosHtml();
        if (local()) {
          corpo += '<p class="ga-ini-nota">Esta lista está só nesta tela. Entre numa mesa (aba 🎲) para os jogadores verem a ordem.</p>';
        }
      }
      //  O jogador (quem não manda na lista) ganha o ✨: mandar cura ou bônus
      //  para um aliado da iniciativa, que aceita na tela dele (js/disparos.js).
      if (!mando() && temLista && window.GA_Disparos && window.GA_Disparos.podeAjudar()) {
        corpo += '<div class="ga-ini-acoes"><button type="button" class="ga-ini-btn ga-ini-btn--efeito" data-ini="ajuda" ' +
          'title="Mandar cura ou um bônus (uma magia, um poder) para um aliado — entra na ficha dele quando ele aceitar">✨ Ajudar um aliado</button>' +
          //  o 🔆 efeito em área também é do jogador (a Oração dele, a Bênção dela)
          '<button type="button" class="ga-ini-btn ga-ini-btn--efeito" data-ini="efeito" ' +
          'title="Lançar um efeito em área (uma magia, um poder) e marcar quem está sob ele — aparece na ficha de cada um">🔆 Efeito em área</button></div>';
      }
    }

    if (aberto && temLista && window.GA_AvisoVez && window.GA_Ficha && window.GA_Ficha.minhasFichas && window.GA_Ficha.minhasFichas().length) {
      corpo += '<p class="ga-ini-avisos"><button type="button" class="gd-link" data-av-config>📳 Avisos da minha vez</button></p>';
    }
    el.innerHTML =
      '<div class="ga-ini-cab">' +
        '<button type="button" class="ga-ini-tit" data-ini="toggle" title="Recolher / abrir">⚔ Iniciativa' +
          (temLista ? ' <span class="ga-ini-rodada">rodada ' + rodada + '</span>' : '') + '</button>' +
        (aberto && mando() && temLista
          ? '<button type="button" class="ga-ini-passar" data-ini="passar" title="' + (atual ? 'Passar o turno' : 'Começar já: a vez vai para quem tirou mais') + '">▶</button>' : '') +
        '<button type="button" class="ga-ini-x" data-ini="toggle" title="' + (aberto ? 'Recolher' : 'Abrir') + '">' +
          (aberto ? '▾' : '▴') + '</button>' +
        (comBotao ? '<button type="button" class="ga-ini-x" data-ini="fechar" ' +
            'title="Fechar (o botão ⚔ Iniciativa do Painel de combate traz de volta)">✕</button>' : '') +
      '</div>' + corpo;
  }

  // ── O QUE O PAINEL DE COMBATE CHAMA ──────────────────────────────
  // Um clique só: abre a lista, e se ela estiver vazia já monta com a
  // cena narrada. Nunca apaga um combate em andamento — para refazer há
  // o "⚔ Montar de novo" de dentro do painel, que pergunta antes.
  function abrir() {
    visivel = true; guardar(VISIVEL_KEY, '1');
    aberto  = true; guardar(ABERTO_KEY,  '1');
    if (!quantas()) montar();
    render();
    piscar();
  }
  function piscar() {
    chamando = true;
    if (painel) painel.classList.add('ga-ini--chamou');
    clearTimeout(chamada);
    chamada = setTimeout(() => {
      chamando = false;
      if (painel) painel.classList.remove('ga-ini--chamou');
    }, 1600);
  }
  window.GA_Iniciativa = {
    abrir: abrir,
    suaVez: suaVez,   // o botão de teste dos 📳 avisos
    //  traz o painel de volta SEM montar combate (a sub-aba do js/doca.js)
    mostrar: () => { if (!mando()) return; visivel = true; guardar(VISIVEL_KEY, '1'); aberto = true; guardar(ABERTO_KEY, '1'); render(); },
    mando: mando,   // mestre/auxiliar (ou o mestre offline): as faixas 🎯/🔆 da coluna

    quantas: quantas,
    invocar: invocar,
    //  🐾 (37d) o grupo de capangas: 💀 numa linha, tirar várias, de quem é a vez
    marcarMorto: marcarMorto,
    tirar: tirarVarias,
    linhaDaVez: function () { return atual || ''; },
    rodadaAtual: function () { return rodada; },
    //  ⏱ a chave do turno de agora ('' sem combate): ver chaveDoTurno
    turnoChave: function () { return chaveVista; },
    //  ⏱ é a vez desta ficha? ela luta (está na lista, sem 💀)? Só o elo com
    //  a ficha sai daqui, nada do valor rolado (ideia 35b)
    vezDe: function (fichaId) {
      const l = atual && linhas[atual];
      return !!(l && l.fichaId && String(l.fichaId) === String(fichaId));
    },
    //  🐉 é a vez desta criatura do ⚔ Combates? (o ▶ do painel 37a só passa a dela)
    vezDeCriatura: function (criaturaId) {
      const l = atual && linhas[atual];
      return !!(l && l.criaturaId && String(l.criaturaId) === String(criaturaId));
    },
    temFicha: function (fichaId) {
      return Object.keys(linhas).some(function (id) {
        const l = linhas[id];
        return !!(l && !l.morto && l.fichaId && String(l.fichaId) === String(fichaId));
      });
    },
    //  ── O QUE O AVISO DE TURNO PRECISA SABER (29/10/2026) ─────────
    //  O pop-up de início de turno da ficha mostra a vizinhança do
    //  combate: quem está jogando, quem vem depois, em que posição da
    //  ordem você está. Só NOME e POSIÇÃO saem daqui — nunca o valor
    //  rolado, que continua sendo segredo do mestre (ver o cabeçalho
    //  deste arquivo, "QUEM VÊ O QUÊ na mesa").
    cenaAgora: function () {
      const lista = emOrdem();
      if (!lista.length) return null;
      const i = lista.findIndex(function (l) { return l.id === atual; });
      const seguinte = i >= 0 ? idSeguinte() : null;
      const seg = seguinte ? linhas[seguinte.proximo] : null;
      return {
        rodada: rodada,
        quantos: lista.length,
        posicao: i >= 0 ? i + 1 : 0,
        agora: i >= 0 ? { nome: lista[i].nome, tipo: lista[i].tipo || 'criatura' } : null,
        proximo: seg ? { nome: seg.nome, tipo: seg.tipo || 'criatura' } : null,
        viraRodada: !!(seguinte && seguinte.virou),
        ordem: lista.map(function (l, k) {
          return { nome: l.nome, tipo: l.tipo || 'criatura', vez: k === i, pos: k + 1 };
        }),
      };
    },
    //  Passar o turno DE DENTRO do aviso. Só funciona para quem já
    //  manda na lista (mestre e auxiliar): a função sai pela mesma
    //  porta de sempre, e o `mando()` lá dentro é o porteiro.
    podePassar: mando,
    passar: passarTurno,
    //  ⏳ montada e esperando a iniciativa de alguém (o ▶ começa)
    esperando: esperando,
    //  A lista de combatentes de agora — para o seletor de alvos dos
    //  "efeitos em área" (js/efeitos-area.js). Só nome, tipo e os elos com
    //  a ficha; nada de valor rolado (que é secreto do mestre).
    combatentes: function () {
      return emOrdem().map(function (l) {
        //  💀 `morto`: o 🗡 Alvo da ficha (js/ataques-alvo.js) não oferece quem caiu
        return { id: l.id, nome: l.nome, tipo: l.tipo || 'criatura',
                 fichaId: l.fichaId || '', uid: l.uid || '', criaturaId: l.criaturaId || '', morto: !!l.morto };
      });
    },
    //  🦉 O OWLBEAR (01/12/2026): de quem é a vez, quem vem depois e a ordem,
    //  com o ELO de cada linha (ficha ou criatura) — é por ele que a auréola
    //  acha o token. Nada de valor rolado. E o aviso de quando muda.
    paraFora: function () {
      const lista = emOrdem();
      if (!lista.length) return null;
      const seg = atual ? idSeguinte() : null;
      const ref = l => (l ? { id: l.id, nome: l.nome, tipo: l.tipo || 'criatura', fichaId: l.fichaId || '', criaturaId: l.criaturaId || '' } : null);
      return {
        rodada: rodada || 1,
        vez: ref(linhas[atual] ? Object.assign({ id: atual }, linhas[atual]) : null),
        prox: ref(seg && linhas[seg.proximo] ? Object.assign({ id: seg.proximo }, linhas[seg.proximo]) : null),
        ordem: lista.map(l => Object.assign(ref(l), { vez: l.id === atual, morto: !!l.morto }, estadoHtml(l) ? { estado: estados[l.id] } : {})),
        //  ⏳ montada, esperando: quem ainda não rolou (a vez é null até lá)
        esperando: atual ? [] : faltamNomes(),
      };
    },
    aoMudar: function (fn) { if (typeof fn === 'function') ouvintesFora.push(fn); },
    //  (17/12/2026) qual combate é este: o carimbo de quando a lista foi montada
    //  (1 na somada linha a linha, 0 sem lista) — o convite do modo combate
    //  (js/modo-combate.js) pergunta uma vez por combate
    montagem: function () { return Object.keys(linhas).length ? montadaEm || 1 : 0; },
    //  🩸 o mestre mostra o estado das criaturas? (o 🦉 põe a palavra no token)
    estadoVisivel: function () { return estadoOn && naMesa(); },
    _estimativa: estimativa,
  };

  // ⚠ O GA_Mesa nasce no mesa.js, que é carregado DEPOIS deste arquivo
  //  nas duas páginas (ele depende do Firebase, que vem do CDN). E um
  //  script `defer` roda com document.readyState já em "interactive" —
  //  não em "loading". Ou seja: o init() de baixo acontecia ANTES de o
  //  mesa.js existir, caía no `else` e NUNCA registrava o aoMudar.
  //
  //  Para o mestre isso passava despercebido, porque a lista local dele
  //  não depende do banco. Para o JOGADOR, era a iniciativa não aparecer
  //  nunca — nem depois de entrar na mesa, nem com combate rolando.
  //  Por isso a segunda chance: se o GA_Mesa ainda não chegou, tenta de
  //  novo no fim da fila dos `defer`.
  //  O MESMO CUIDADO VALE PARA O GA_Ficha: o ficha.js também é carregado
  //  depois deste arquivo, e é dele que vem o PV que aparece na lista.
  //  Registrar cedo demais aqui seria o mesmo defeito de antes, calado.
  let fichaLigada = false;
  //  A FICHA MORREU (26/11/2026): chegou ao limite da p. 236 e a ficha se
  //  marcou 💀 — a linha dela na iniciativa vai junto, e a vez passa a pular.
  //  Só de vivo para morto: reviver continua sendo o clique do mestre.
  function sincronizarMortos() {
    if (!mando()) return;
    const fichas = fichasVisiveis(), patch = {};
    Object.keys(linhas).forEach(id => {
      const l = linhas[id];
      if (l.morto || l.tipo !== 'jogador') return;
      const f = fichaDaLinha(Object.assign({ id }, l), fichas);
      if (f && f.morto) patch['linhas/' + id + '/morto'] = true;
    });
    if (Object.keys(patch).length) gravar(patch);
  }
  function ligarFicha() {
    if (fichaLigada || !window.GA_Ficha || !window.GA_Ficha.aoMudar) return;
    fichaLigada = true;
    window.GA_Ficha.aoMudar(function () {
      sincronizarMortos();
      // com o dedo dentro do painel (ele digita a iniciativa de alguém),
      // redesenhar arrancaria o foco: só os PV são repintados
      if (painel && painel.contains(document.activeElement)) return pintarPvs();
      render();
    });
  }

  //  OS EFEITOS EM ÁREA ATIVOS, na mão do mestre durante o combate: cada um
  //  com ✎ (reabre o modal para remarcar quem entrou/saiu da área) e ✕
  //  (encerra para todos). Só o mestre vê — é ele quem dispara e gerencia.
  //  O tooltip de um efeito: o que ele faz e QUEM está sob ele (aliados e
  //  inimigos, pelo nome). É o que o mouse mostra na lista — e é por aqui
  //  que se vê o efeito nas CRIATURAS, que não têm ficha para ler paraFicha.
  function efeitoTooltip(e) {
    const alvos = e.alvos || {};
    const aliados = [], inimigos = [];
    Object.keys(alvos).forEach(k => {
      const a = alvos[k]; if (!a || !a.nome) return;
      if (a.rel === 'aliado') aliados.push(a.nome);
      else if (a.rel === 'inimigo') inimigos.push(a.nome);
    });
    const L = [(e.nome || 'efeito') + (e.de ? ' (de ' + e.de + ')' : '')];
    if (e.bonus || aliados.length) L.push('🛡 ' + (e.bonus || 'em você') + (aliados.length ? ' → ' + aliados.join(', ') : ''));
    if (e.contrario || inimigos.length) L.push('⚔ ' + (e.contrario || 'contra você') + (inimigos.length ? ' → ' + inimigos.join(', ') : ''));
    if (e.porTurno) L.push((e.porTurnoTipo === 'cura' ? '💚 cura ' : '💥 dano ') + e.porTurno + ' por turno');
    if (e.duracao) L.push('⏱ ' + e.duracao);
    return L.join('\n');
  }
  function efeitosAtivosHtml() {
    if (!mando() || !window.GA_EfeitosArea || !window.GA_EfeitosArea.ativos) return '';
    const efs = window.GA_EfeitosArea.ativos() || {};
    const ids = Object.keys(efs).sort((a, b) => (efs[a].criadoEm || 0) - (efs[b].criadoEm || 0));
    if (!ids.length) return '';
    const linhas = ids.map(id => {
      const e = efs[id] || {};
      const n = e.alvos ? Object.keys(e.alvos).length : 0;
      return '<li class="ga-ini-ef" title="' + esc(efeitoTooltip(e)) + '">' +
        '<span class="ga-ini-ef-nome">🔆 ' + esc(e.nome || 'efeito') + '</span>' +
        '<span class="ga-ini-ef-n">' + n + ' na área</span>' +
        '<button type="button" class="ga-ini-mini" data-ini="efeito-editar" data-ef="' + esc(id) + '" title="Editar — remarcar quem entrou ou saiu da área">✎</button>' +
        '<button type="button" class="ga-ini-mini ga-ini-mini--x" data-ini="efeito-tirar" data-ef="' + esc(id) + '" title="Encerrar este efeito para todos">✕</button>' +
      '</li>';
    }).join('');
    return '<div class="ga-ini-efeitos-cab">🔆 efeitos em área</div><ul class="ga-ini-efeitos">' + linhas + '</ul>';
  }
  let efeitosLigados = false;
  function ligarEfeitos() {
    if (efeitosLigados || !window.GA_EfeitosArea || !window.GA_EfeitosArea.aoMudar) return;
    efeitosLigados = true;
    window.GA_EfeitosArea.aoMudar(function () {
      if (painel && painel.contains(document.activeElement)) return;   // não arranca o foco
      render();
    });
  }

  //  🩸 o PV de uma criatura mudou no Painel de combate: a palavra acompanha
  let combatesLigados = false;
  function ligarCombates() {
    if (combatesLigados || !window.GA_Combates || !window.GA_Combates.aoMudar) return;
    combatesLigados = true;
    window.GA_Combates.aoMudar(conferirEstados);
  }
  let rolagensLigadas = false;
  function ligarRolagens() {
    if (rolagensLigadas || !window.GA_Rolagens || !window.GA_Rolagens.aoMudar) return;
    rolagensLigadas = true;
    window.GA_Rolagens.aoMudar(preencherDasRolagens);
  }
  function init(segundaChance) {
    ligarFicha();
    ligarCombates();
    ligarEfeitos();
    ligarRolagens();
    if (window.GA_Mesa) {
      window.GA_Mesa.aoMudar(function (e) { mesa = e; assinar(); render(); });
      return;
    }
    // Ainda há `defer` na fila? O mesa.js é um deles. O DOMContentLoaded
    // só dispara depois que TODOS rodaram — é lá que se sabe de verdade
    // se este site tem mesa ou não.
    if (!segundaChance && document.readyState !== 'complete') {
      document.addEventListener('DOMContentLoaded', function () { init(true); }, { once: true });
      return;
    }
    // sem Firebase (CDN fora do ar, config em branco) a lista local
    // continua de pé — ela nunca dependeu do banco
    assinar(); render();
  }
  init();
})();
