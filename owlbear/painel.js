// ═══════════════════════════════════════════════════════════════════
//  OWLBEAR/PAINEL.JS — o escudo dourado no canto de cima do Owlbear.
//  MESTRE: ligar a sala à mesa (o código), de quem é a vez (ir até,
//  passar), as ligações token ↔ ficha/criatura com as sugestões pelo nome,
//  e o que os jogadores veem.
//  JOGADOR: a ordem da iniciativa (só nomes) e a câmera/aviso dele.
//
//  (02/12/2026, pedido dele) TODOS põem ÁREA com o que ela faz — dano,
//  cura, PV temporários, condição, teste de resistência com a CD de quem
//  lançou, e o ± enquanto estiver dentro. O MESTRE ganha o ⚡ RESOLVER: a área
//  com efeito na hora abre o painel, ele rola o teste das criaturas (com o
//  bônus do Grifos), confere o dano sugerido e aplica num clique; o jogador
//  dentro da área recebe o pedido do teste na ficha. E as 🎲 rolagens do
//  Grifos aparecem aqui.
//
//  (02/12/2026, noite) 📏 o alcance da magia no formulário (a área não passa
//  dele), 🙋 "você" para o jogador (a área sai do token dele sem selecionar),
//  🎯 as magias mandadas pelas fichas viram botões, ✔ quem lançou recebe o
//  resultado, e o mestre já recebe o teste das criaturas ROLADO.
// ═══════════════════════════════════════════════════════════════════
import { OBR, L, sessao, prefs, gravarPrefs, guardarCodigo, esquecerCodigo, codigoDaSala, pedir, tokens, ligar, porToken, irAte, aplicarTema, esc,
  porAreaNoMapa, tirarArea, marcarResolvida, mirarArea, mirarNovaArea, cancelarMira, podePorArea, modelos, guardarModelo, esquecerModelo, geometriaDaArea,
  voce, guardarVoce, ultimoResultado, guardarResultado, lerParedes, coberturaEntre } from './sessao.js';

const $ = id => document.getElementById(id);
let papel = 'PLAYER', s = null, st = null, toks = [], sel = [], opc = L.opcoes(), vezJog = null, rolSala = null, meuId = '';
//  a escala da grade (o "12 m de ponta a ponta"), os pedidos da ficha que já
//  viraram área na cena, e o ✔ resultado da última área que este aparelho pôs
let escalaGrade = null, rqFeitos = new Set(), resultado = null;
//  🧱 (09/12/2026, ideia 21) as paredes da névoa neste aparelho e a cobertura do alvo do card
let paredes = [], sigPar = L.sigParedes([]), cobCard = { k: '', v: '' };
//  o que está aberto (opções, código) sobrevive ao redesenho do painel
const abertos = { opcoes: false, codigo: false, novaArea: false, rol: true, modelos: false, fichaCr: true };
//  ✨ as áreas no mapa (o fundo do mestre conta quem está dentro e manda), as
//  do jogador (as que ele mesmo pôs), e o formulário da área nova — guardado
//  aqui, para o redesenho não apagar o que se digitou
let areas = [], minhas = [];
const FA_PADRAO = {
  nome: '', forma: 'circulo', m: '9', cor: 'ouro', efeito: '', bonus: '', contra: '', lado: 'pj', noToken: true, presa: false, escondida: false,
  //  o que faz: os botões ligam os campos
  chDano: false, chCura: false, chTemp: false, chCond: false, chMod: false,
  dano: '', tipo: '', cura: '', temp: '', cond: '', teste: '', cd: '', passou: 'metade', quem: 'todos',
  ma: '', mi: '', alc: 'tudo', mirar: true,
  //  📏 o alcance de quem lança (círculo e quadrado): '' sem limite, pessoal, curto, medio, longo
  alcance: '',
  //  🧩 quantas peças (cubos, linhas) e ⏳ a duração ('' fica até tirar, cena, sust, r1…)
  n: '', du: '',
  //  🔥 (17/12/2026) a Rápida que nasceu da magia de uma ficha: quanto custa e de quem sai
  pm: 0, fp: '', ft: 'f', cobrar: true,
};
const fa = Object.assign({}, FA_PADRAO);
let quemAuto = true, bonusAuto = true, contraAuto = true;
let sug = { um: [], grupos: [] }, velhas = [], ultimo = null;
//  quem está digitando não leva redesenho no meio (o cursor voltava ao começo)
let digitouEm = 0, adiado = 0;
//  ... nem quem está com uma LISTA aberta (o tipo do dano, a forma, o teste): o
//  redesenho trocava o <select> no meio da escolha, a lista fechava e a escolha
//  se perdia (visto ao vivo em 02/12: digitar o dano e logo abrir o tipo)
let escolhendoEm = 0;
//  ... nem com o botão do mouse APERTADO: o redesenho entre o apertar e o soltar
//  troca o botão por outro igual, e o clique se perde (o 🌀 que não ligava)
let apertadoEm = 0;
//  🎯 a área que espera o clique no mapa (o fundo mostra a prévia e põe):
//  { pedido, modelo, ok: o fundo respondeu } — o formulário só limpa quando ela nasce
let mirando = null, vigiaMira = 0;
//  ✨ o pedido da lista da vez esperando o fundo responder (calado: não está rodando)
let esperaLista = '', vigiaLista = 0;
//  o aviso da mira já saiu na lista da vez (o formulário não repete)
let mirandoNaLista = false;
//  ✨ os tokens cuja lista de magias já está na tela (a Rápida igual não se repete)
const listaNaTela = new Set();
//  ✨ (ideia 19) o site atualizou: o fundo conta; o ✕ esconde aquela versão
let versaoNova = null, versaoFechada = '';

OBR.onReady(async () => {
  aplicarTema();
  papel = await OBR.player.getRole();
  try { meuId = OBR.player.id; } catch (e) {}
  sel = (await OBR.player.getSelection()) || [];
  OBR.player.onChange(p => {
    let mudou = false;
    if (p.role !== papel) { papel = p.role; ligarSessao(); mudou = true; }
    const n = p.selection || [];
    if (JSON.stringify(n) !== JSON.stringify(sel)) { sel = n; mudou = true; }
    if (mudou) render();
  });
  const md = await OBR.room.getMetadata();
  opc = L.opcoes(md[L.K.OPC]); vezJog = md[L.K.VEZ] || null; rolSala = md[L.K.ROL] || null;
  OBR.room.onMetadataChange(m => { opc = L.opcoes(m[L.K.OPC]); vezJog = m[L.K.VEZ] || null; rolSala = m[L.K.ROL] || null; render(); });
  const pegar = async () => {
    const pronta = await OBR.scene.isReady();
    toks = pronta ? await tokens() : [];
    const todas = pronta ? await OBR.scene.items.getItems(i => !!(i.metadata && i.metadata[L.K.AREA])) : [];
    minhas = meuId ? todas.filter(i => i.createdUserId === meuId).map(geometriaDaArea).filter(Boolean) : [];
    //  🎯 o pedido da ficha que já virou área (de quem for) some da lista de botões
    rqFeitos = new Set(todas.map(i => L.limparArea(i.metadata[L.K.AREA]).rq).filter(Boolean));
    try { const e = pronta ? await OBR.scene.grid.getScale() : null; escalaGrade = e && e.parsed ? e.parsed : null; } catch (e) { escalaGrade = null; }
    render();
  };
  OBR.scene.onReadyChange(pegar); OBR.scene.items.onChange(pegar); OBR.scene.grid.onChange(pegar); pegar();
  //  🧱 (ideia 21) as paredes da névoa (cena local): a cobertura do alvo da criatura conta por elas
  const novasParedes = p => { const sg = L.sigParedes(p); if (sg !== sigPar) { paredes = p; sigPar = sg; render(); } };
  lerParedes().then(novasParedes);
  OBR.scene.local.onChange(its => novasParedes(L.paredesDosItens((its || []).filter(i => i && i.type === 'WALL'))));
  //  ✔ o resultado da área que este aparelho pôs (o fundo guarda e avisa)
  resultado = ultimoResultado();
  OBR.broadcast.onMessage(L.ID + '/resultado-chegou', () => { resultado = ultimoResultado(); render(); });
  //  outro pedaço da extensão (o menu, outra aba) trocou o código: reconecta;
  //  se só mudaram as preferências, basta redesenhar
  OBR.broadcast.onMessage(L.ID + '/religar', () => {
    if (papel === 'GM' && JSON.stringify(codigoDaSala()) !== JSON.stringify((st && st.cod) || null)) ligarSessao(); else render();
  });
  OBR.broadcast.onMessage(L.ID + '/areas', ev => { areas = Array.isArray(ev.data) ? ev.data : []; rolarPendentes(); render(); });
  OBR.broadcast.onMessage(L.ID + '/posta', ev => respostaDaMira(ev && ev.data));
  OBR.broadcast.onMessage(L.ID + '/mira-dentro', ev => {
    const d = ev && ev.data;
    if (!d || !mirando || d.pedido !== mirando.pedido || !Array.isArray(d.n)) return;
    mirando.dentro = d.n.map(x => String(x).slice(0, 40)); mirando.mais = +d.mais || 0;
    mirando.atras = Array.isArray(d.b) ? d.b.map(x => String(x).slice(0, 40)) : [];
    render();
  });
  OBR.broadcast.sendMessage(L.ID + '/pedir-areas', {}, { destination: 'LOCAL' }).catch(() => {});
  OBR.broadcast.onMessage(L.ID + '/versao', ev => {
    const d = ev && ev.data;
    if (!d || typeof d.v !== 'string' || !d.v) return;
    versaoNova = { v: d.v.slice(0, 80), n: typeof d.n === 'string' ? d.n.slice(0, 160) : '' };
    render();
  });
  OBR.broadcast.sendMessage(L.ID + '/versao-pergunta', {}, { destination: 'LOCAL' }).catch(() => {});
  document.body.addEventListener('input', digitar);
  document.body.addEventListener('click', clicar);
  document.body.addEventListener('change', mudar);
  //  apertar numa lista marca; apertar em qualquer outra coisa desmarca. (O campo
  //  de texto que perde o foco dispara o `change` DELE nessa hora — e o redesenho
  //  que vinha dali fechava a lista que acabava de abrir.)
  document.body.addEventListener('pointerdown', ev => { apertadoEm = Date.now(); escolhendoEm = ev.target && ev.target.tagName === 'SELECT' ? Date.now() : 0; }, true);
  const soltou = () => { apertadoEm = 0; };
  document.body.addEventListener('pointerup', soltou, true);
  document.body.addEventListener('pointercancel', soltou, true);
  document.body.addEventListener('keydown', ev => { if (ev.target && ev.target.tagName === 'SELECT') escolhendoEm = Date.now(); }, true);
  //  o Esc com o foco AQUI (acabou de clicar no botão) também cancela a mira
  document.body.addEventListener('keydown', ev => { if (ev.key === 'Escape' && mirando) { ev.preventDefault(); pararMira(); } });
  document.body.addEventListener('submit', enviar);
  document.body.addEventListener('toggle', ev => { const d = ev.target; if (d && d.dataset && d.dataset.dt) abertos[d.dataset.dt] = d.open; }, true);
  ligarSessao();
  setInterval(render, 5000);
});

function ligarSessao() {
  if (s) s.fechar();
  s = null; st = null;
  if (papel === 'GM') s = sessao(x => { st = x; rolarPendentes(); render(); });
  render();
}

// ── DESENHO DO PAINEL ────────────────────────────────────────────────
//  O painel é redesenhado inteiro (innerHTML). Com o cursor num campo de
//  texto, o campo novo volta com o MESMO texto, o mesmo foco e o MESMO ponto
//  do cursor (antes voltava para o começo: "volta pro começo da escrita") —
//  e, enquanto a pessoa digita, o redesenho espera ela parar.
const ehTexto = el => !!el && ((el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit)$/.test(el.type)) || el.tagName === 'TEXTAREA');
function render() {
  const ativo = document.activeElement;
  const escolhendo = Date.now() - escolhendoEm < 6000;
  if (apertadoEm && Date.now() - apertadoEm < 1500) { clearTimeout(adiado); adiado = setTimeout(render, 150); return; }
  if ((ehTexto(ativo) && Date.now() - digitouEm < 1500) || escolhendo) { clearTimeout(adiado); adiado = setTimeout(render, escolhendo ? 700 : 1600); return; }
  mirandoNaLista = false; listaNaTela.clear();
  const h = papel === 'GM' ? htmlMestre() : htmlJogador();
  const c = $('corpo');
  if (c._h === h) return;
  const id = ativo && ativo.id, val = id && 'value' in ativo ? ativo.value : null;
  let a0 = null, a1 = null;
  if (ehTexto(ativo)) { try { a0 = ativo.selectionStart; a1 = ativo.selectionEnd; } catch (e) {} }
  const sc = document.scrollingElement, topoAntes = sc ? sc.scrollTop : 0;
  c._h = h; c.innerHTML = h;
  const novo = id ? $(id) : null;
  if (novo) {
    novo.focus({ preventScroll: true });
    if (val != null && 'value' in novo && novo.value !== val) novo.value = val;
    if (a0 != null && ehTexto(novo)) { try { novo.setSelectionRange(a0, a1); } catch (e) {} }
  }
  if (sc) sc.scrollTop = topoAntes;
}
//  ❤ 29/55, e os PV temporários (+17) como no rótulo do token
const pill = e => '<span class="pv" style="background:' + L.corDe(e) + '">' + esc(L.pvTexto(e)) + (e.pv && e.pv.t > 0 ? ' <small>+' + esc(e.pv.t) + '</small>' : '') + '</span>';
const linha = (esq, dir) => '<div class="linha"><div class="nome">' + esq + '</div><div class="acoes">' + dir + '</div></div>';
const umToken = () => sel.length === 1 && toks.some(t => t.id === sel[0]);
//  🙋 o token do jogador neste aparelho (a ficha guardada como "você")
const meuTok = () => { if (papel === 'GM') return null; const v = voce(); return v ? L.tokenDe(v, toks) : null; };
//  de onde a área sai: o token selecionado; sem seleção, o 🙋 você do jogador;
//  com a caixa desligada, de lugar nenhum (o meio da tela)
function origemDaArea() {
  if (!fa.noToken) return null;
  if (umToken()) return sel[0];
  const t = meuTok();
  return t ? t.id : null;
}
const andaSozinha = () => fa.forma === 'circulo' || fa.forma === 'quadrado' || fa.forma === 'cubos';
//  🎯 vai mirar antes de pôr? A área que NÃO anda vai direto: a aura PRESA ao
//  token e a de alcance PESSOAL (nasce em quem lança)
const vaiMirar = () => !!fa.mirar && !(andaSozinha() && (fa.presa || fa.alcance === 'pessoal') && origemDaArea());
const sinal = n => (n < 0 ? '−' : '+') + Math.abs(n);
//  "Raio 6 m → 12 m de ponta a ponta (8 quadrados)": o que a área ocupa na
//  grade desta cena (o RAIO é a metade: o desenho tem o dobro de largura)
function dicaTamanho() {
  const m = parseFloat(String(fa.m).replace(',', '.'));
  if (!(m > 0 && m <= 300)) return '';
  const q = L.celulasFrac(m, escalaGrade || { multiplier: 1.5, unit: 'm' });
  if (q == null) return '';
  const fq = n => { const r = Math.round(n * 10) / 10; return String(r).replace('.', ',') + (r === 1 ? ' quadrado' : ' quadrados'); };
  if (fa.forma === 'circulo') return 'Raio ' + L.fmtMetros(m) + ' → ' + L.fmtMetros(Math.round(m * 20) / 10) + ' de ponta a ponta (' + fq(q * 2) + ')';
  if (fa.forma === 'quadrado') return fq(q) + ' de lado';
  //  🧩 as de várias peças: a mira marca uma por clique
  if (fa.forma === 'cubos') return L.textoDaForma('cubos', m, fa.n) + ' (' + fq(q) + ' de lado cada) — um clique por casa na mira';
  if (fa.forma === 'linhas') return L.textoDaForma('linhas', m, fa.n) + ' de ' + fq(q) + ' cada, a partir da borda de quem lança — um clique por linha';
  return fq(q) + ' de comprimento, a partir da borda de quem lança';
}

function chip() {
  if (!st) return '';
  const fresco = st.mesa && typeof st.mesa.em === 'number' && Date.now() - st.mesa.em < 180000;
  if (st.estado === 'negado') return '<span class="chip chip--ruim">Código recusado</span>';
  if (st.estado === 'erro') return '<span class="chip chip--ruim">Sem conexão</span>';
  if (!st.cod) return '<span class="chip chip--meio">Sem código</span>';
  if (st.estado !== 'ok' || !st.mesa) return '<span class="chip chip--meio">Conectando…</span>';
  return fresco ? '<span class="chip chip--ok">Ligado</span>' : '<span class="chip chip--meio">Grifos quieto</span>';
}
function topo() { return '<div class="topo"><h1>🦅 Grifos Alados</h1>' + chip() + '</div>' + htmlVersao(); }
//  ✨ (ideia 19) a versão nova do site: a linha fica no alto até o F5 (ou o ✕)
function htmlVersao() {
  if (!versaoNova || versaoNova.v === versaoFechada) return '';
  return '<div class="aviso aviso--versao" role="status">' + linha('<b>✨ O Grifos Alados atualizou</b>' + (versaoNova.n ? '<small>' + esc(versaoNova.n) + '</small>' : '')
    + '<small>Aperte <b>F5</b> (recarregar a página do Owlbear) para usar a versão nova.</small>',
    '<button class="btn btn--mini" data-a="versao-fechar" title="Fechar o aviso (volta se sair outra versão)" aria-label="Fechar o aviso">✕</button>') + '</div>';
}

function htmlMestre() {
  if (!st) return topo();
  if (st.estado === 'semBanco') return topo() + '<p class="erro">Não achei a configuração do banco do Grifos.</p>';
  if (!st.cod || st.estado === 'negado') return topo() + htmlLigar(st.estado === 'negado');
  const m = st.mesa;
  if (!m) return topo() + '<div class="cartao"><p><b>Esperando o Grifos…</b></p><p class="apagado">No Grifos: 🎛 Mestre → 🦉 Owlbear. Deixe aquela aba aberta enquanto joga: é ela que manda os números.</p></div>' + rodape();
  const ents = L.entidades(m);
  sug = L.sugestoes(toks, ents);
  velhas = toks.filter(t => L.ligacao(t) && !L.dadoDe(L.ligacao(t), m));
  return topo() + (m.nome ? '<p class="apagado">Mesa: <b>' + esc(m.nome) + '</b></p>' : '') + htmlFrescor(m)
    + htmlResolver(m) + htmlUltimo() + htmlVez(m) + htmlDoSelecionado(m) + htmlFichaCriatura(m) + htmlAreas(m) + htmlRolagens()
    + htmlSugestoes() + htmlListas(m, ents) + htmlVelhas() + htmlOpcoes() + rodape();
}
function htmlLigar(negado) {
  return `<div class="cartao"><p><b>Ligue esta sala à mesa do Grifos</b></p>
    <ol class="passos"><li>No Grifos: <b>🎛 Mestre → 🦉 Owlbear → Copiar o código</b>.</li><li>Cole aqui. Ele fica guardado só neste navegador.</li></ol>
    ${negado ? '<div class="erro">O banco recusou o código guardado. Ele foi trocado no Grifos? Copie e cole o novo.</div>' : ''}
    <form id="f-cod" class="acoes"><input id="cod" type="text" placeholder="sala.código" autocomplete="off" spellcheck="false" style="flex:1" aria-label="Código da mesa">
      <button class="btn btn--cheio">Ligar</button></form>
    <p class="apagado" style="margin-top:8px">O código abre o PV de todos: <b>não passe para os jogadores</b>.</p></div>`;
}
function htmlFrescor(m) {
  if (typeof m.em !== 'number') return '';
  const ms = Date.now() - m.em;
  return ms > 180000 ? '<div class="aviso">O Grifos não dá notícia ' + L.idade(ms) + '. A aba dele (🎛 Mestre) está aberta? Os números podem estar velhos.</div>' : '';
}
function htmlVez(m) {
  const ini = m.ini;
  //  ⏳ montada, esperando a iniciativa dos personagens: ninguém tem a vez ainda
  if (ini && !ini.vez && (ini.ordem || []).length) {
    const esp = ini.esp || [];
    return '<div class="cartao cartao--vez"><p><b>⏳ Iniciativa montada — esperando as rolagens</b></p>'
      + (esp.length ? '<p>Falta: <b>' + esc(esp.join(', ')) + '</b></p><p class="apagado">Quem rolar Iniciativa na ficha do Grifos entra sozinho na lista. Com o último, a vez começa com quem tirou mais.</p>'
        : '<p class="apagado">Todos rolaram.</p>')
      + '<div class="acoes"><button class="btn btn--cheio" data-a="passar" title="Ordena pelos valores e dá a vez a quem tirou mais — quem ainda não rolou fica no fim">▶ Começar já</button></div></div>';
  }
  if (!ini || !ini.vez) return '<div class="cartao"><p class="apagado">⚔ Sem combate na iniciativa do Grifos.</p>'
    + '<div class="acoes"><button class="btn btn--cheio" data-a="montar" title="Monta a iniciativa no Grifos: as criaturas do Painel de combate e os personagens da mesa. A vez só começa quando os jogadores rolarem.">⚔ Montar a iniciativa</button></div></div>';
  const t = L.tokenDe(ini.vez, toks), e = L.dadoDe(ini.vez, m);
  let h = '<div class="cartao cartao--vez"><div class="topo"><div><small>⚔ Na vez · rodada ' + (ini.r || 1) + '</small><div class="vez-nome">' + esc(ini.vez.n) + '</div></div>' + (e ? pill(e) : '') + '</div>';
  h += '<div class="acoes">' + (t ? '<button class="btn" data-a="ir" data-tok="' + esc(t.id) + '">📍 Ir até</button>' : '') + '<button class="btn btn--cheio" data-a="passar">▶ Passar a vez</button></div>';
  if (t && (ini.vez.t === 'f' || ini.vez.t === 'c')) h += htmlMagiasDaFicha(t, ini.vez.n);
  if (ini.prox) h += '<p class="apagado" style="margin-top:8px">Depois: <b>' + esc(ini.prox.n) + '</b>' + (ini.prox.id && !L.tokenDe(ini.prox, toks) ? ' · sem token' : '') + '</p>';
  if (!t) {
    h += ini.vez.id
      ? '<div class="aviso">Ninguém no mapa está ligado a <b>' + esc(ini.vez.n) + '</b>. Selecione o token dele e '
        + '<button class="btn btn--mini" data-a="ligar-sel" data-t="' + esc(ini.vez.t) + '" data-id="' + esc(ini.vez.id) + '" data-n="' + esc(ini.vez.n) + '"' + (umToken() ? '' : ' disabled') + '>🔗 Ligar ao selecionado</button>'
        + ' ou <button class="btn btn--mini" data-a="por" data-t="' + esc(ini.vez.t) + '" data-id="' + esc(ini.vez.id) + '" data-n="' + esc(ini.vez.n) + '">🖼 Pôr no mapa</button></div>'
      : '<div class="aviso">Esta linha da iniciativa foi escrita à mão: não tem ficha nem criatura do Painel por trás, então não há token para achar.</div>';
  }
  return h + '</div>';
}

// ── 🐉 A FICHA DA CRIATURA (08/12/2026, pedido dele) ─────────────────────
//  "É como se eu tivesse a ficha inteira dela no Owlbear": a criatura da vez
//  (ou a que o mestre selecionou no mapa) com Defesa, PM, os testes, os
//  ataques com 🎯/💥 e as habilidades e magias do bloco. Quem rola é o Grifos
//  (o card dela, com situação e distinção somadas): o resultado cai no log da
//  mesa e aparece aqui embaixo, em 🎲 Rolagens.
//  O ALVO: com a criatura na vez, o token selecionado; com a criatura
//  selecionada, o OUTRO token selecionado — o 🎯 já diz se acerta a Defesa dele.
const TESTES_CR = [['f', 'fortitude', 'Fort'], ['r', 'reflexos', 'Ref'], ['v', 'vontade', 'Von'], ['i', 'iniciativa', 'Inic'], ['p', 'percepcao', 'Perc']];
//  🎯 (16/12/2026, ideia 57) "no botão de ataque aparecer uma listinha de quem
//  ele quer atacar": sem o outro token selecionado, o card lista quem está
//  ligado no mapa (os personagens primeiro) e o clique escolhe o alvo — o
//  mesmo que selecionar o token dele. Fica guardado por criatura (a da vez
//  seguinte tem o dela); o token que sai do mapa leva a escolha junto.
const alvoDoCard = {};
function alvosDoMapa(m, idAt) {
  const vistos = new Set(), out = [];
  for (const t of toks) {
    const l = L.ligacao(t);
    if (!l || (l.t === 'c' && l.id === idAt) || vistos.has(l.t + ':' + l.id)) continue;
    vistos.add(l.t + ':' + l.id);
    const d = defesaDoAlvo(m, l);
    if (d && d.d != null) out.push({ t: l.t, id: l.id, n: d.n, d: d.d });
  }
  return out.sort((a, b) => (a.t === 'f' ? 0 : 1) - (b.t === 'f' ? 0 : 1)).slice(0, 16);
}
function htmlAlvosDoCard(m, idAt, atual) {
  const l = alvosDoMapa(m, idAt);
  if (!l.length) return '';
  return '<div class="chips-ef fcr-alvos" role="group" aria-label="Quem ela ataca">' + l.map(x => {
    const on = !!(atual && atual.t === x.t && atual.id === x.id);
    return '<button type="button" class="chip-ef' + (on ? ' on' : '') + '" data-a="cr-alvo" data-at="' + esc(idAt) + '" data-t="' + x.t + '" data-id="' + esc(x.id) + '" data-n="' + esc(x.n) + '" aria-pressed="' + on + '"'
      + ' title="' + esc(on ? 'Clique de novo para tirar o alvo' : 'Atacar ' + x.n + ' (Defesa ' + x.d + ')') + '">' + (x.t === 'f' ? '🧝 ' : '🐉 ') + esc(x.n) + ' <small>· Def ' + x.d + '</small></button>';
  }).join('') + '</div>';
}
function quemNaFicha(m) {
  const crs = (m && m.criaturas) || {};
  const ligs = sel.map(id => { const t = toks.find(x => x.id === id); return t ? L.ligacao(t) : null; }).filter(Boolean);
  const selCr = ligs.filter(l => l.t === 'c' && crs[l.id] && crs[l.id].fx);
  const vez = m && m.ini && m.ini.vez && m.ini.vez.t === 'c' && crs[m.ini.vez.id] && crs[m.ini.vez.id].fx ? m.ini.vez : null;
  const at = selCr[0] || vez;
  if (!at) return null;
  const doMapa = ligs.find(l => !(l.t === at.t && l.id === at.id)) || null;
  //  🎯 (ideia 57) sem o outro token selecionado, vale o da listinha (se o token dele continua no mapa)
  const daLista = !doMapa && alvoDoCard[at.id] && toks.some(t => L.mesmaRef(L.ligacao(t), alvoDoCard[at.id])) ? alvoDoCard[at.id] : null;
  return { at: { t: 'c', id: at.id }, cr: crs[at.id], alvo: doMapa || daLista, daLista: !!daLista, daVez: !selCr.length || (vez && vez.id === at.id) };
}
function defesaDoAlvo(m, a) {
  if (!a) return null;
  const x = a.t === 'f' ? m.fichas && m.fichas[a.id] : m.criaturas && m.criaturas[a.id];
  if (!x) return null;
  const d = a.t === 'f' ? x.df : x.fx && x.fx.d;
  return { n: x.n || a.n || 'alvo', d: typeof d === 'number' ? d : null };
}
//  🧱 (09/12/2026, ideia 21) a cobertura do alvo contra a criatura (p. 239):
//  conta de novo quando alguém anda ou a névoa muda; enquanto conta, nada
function coberturaDoCard(idAt, idAlvo) {
  const k = idAt + '>' + idAlvo + '|' + sigPar + '|' + toks.map(t => t.id + '@' + Math.round(t.position.x) + ',' + Math.round(t.position.y) + (t.visible === false ? '-' : '')).join(';');
  if (cobCard.k !== k) {
    cobCard = { k, v: '' };
    coberturaEntre(idAt, idAlvo, paredes).then(v => { if (cobCard.k === k && v !== cobCard.v) { cobCard.v = v; render(); } }).catch(() => {});
  }
  return cobCard.v;
}
function htmlFichaCriatura(m) {
  const q = quemNaFicha(m);
  if (!q) return '';
  const cr = q.cr, fx = cr.fx, id = q.at.id, nome = cr.n || 'Criatura', tok = L.tokenDe({ t: 'c', id }, toks);
  const alvo = defesaDoAlvo(m, q.alvo);
  const tokAlvo = q.alvo ? L.tokenDe(q.alvo, toks) : null;
  const cob = tok && tokAlvo ? coberturaDoCard(tok.id, tokAlvo.id) : '';
  //  a Defesa que o 🎯 enfrenta: +5 com a cobertura leve
  const defAtq = alvo && alvo.d != null ? alvo.d + (cob === 'leve' ? 5 : 0) : null;
  const b = (attrs, txt, dica) => '<button type="button" class="chip-ef" data-a="cr-rolar" data-id="' + esc(id) + '" data-n="' + esc(nome) + '"' + attrs + ' title="' + esc(dica) + '">' + txt + '</button>';
  let h = '<details data-dt="fichaCr"' + (abertos.fichaCr ? ' open' : '') + ' class="ficha-cr"><summary>🐉 Ficha de ' + esc(nome)
    + (fx.nd ? ' <small>· ND ' + esc(fx.nd) + '</small>' : '') + (q.daVez ? '' : ' <small>· selecionada</small>') + '</summary><div class="cartao">';
  //  a linha de cima: Defesa, PM e o alvo
  const pm = fx.pm && typeof fx.pm.m === 'number' ? '🔥 PM <b>' + (typeof fx.pm.a === 'number' ? fx.pm.a : fx.pm.m) + '</b>/' + fx.pm.m : '';
  h += '<p class="fcr-topo">' + (typeof fx.d === 'number' ? '🛡 Defesa <b>' + fx.d + '</b>' : '') + (pm ? ' · ' + pm : '')
    + (fx.tp ? ' <span class="apagado">· ' + esc(fx.tp) + '</span>' : '') + '</p>';
  h += '<p class="fcr-alvo">' + (alvo ? '🎯 Alvo: <b>' + esc(alvo.n) + '</b>' + (alvo.d != null ? ' (Defesa ' + alvo.d + (cob === 'leve' ? ' + 5 de cobertura = <b>' + defAtq + '</b>' : '') + ') — o ataque já diz se acerta' : ' — sem Defesa no Grifos')
    + (cob === 'leve' ? '<br><small>🧱 Cobertura leve: parede ou criatura no caminho entre os cantos (p. 239)</small>'
      : cob === 'total' ? '<br><small class="fcr-nota">🧱 Cobertura total: nenhuma linha livre de parede até o alvo — pelo livro, não dá para atacá-lo (p. 239)</small>' : '')
    : '<span class="apagado">🎯 Sem alvo: escolha abaixo ' + (q.daVez ? '(ou selecione o token de quem ela ataca)' : '(ou selecione também o token de quem ela ataca, Shift+clique)') + ' e o ataque já diz se acerta.</span>') + '</p>'
    //  🎯 (ideia 57) a listinha: sem alvo, ou com o alvo que veio dela (para trocar)
    + (!q.alvo || q.daLista ? htmlAlvosDoCard(m, id, q.daLista ? q.alvo : null) : '');
  const ct = alvo && alvo.d != null ? ' data-ct="' + esc(q.alvo.id) + '"' + (L.letraDaCobertura(cob) ? ' data-cob="' + L.letraDaCobertura(cob) + '"' : '') : '';
  //  🎲 os testes
  const ts = fx.ts || {};
  const testes = TESTES_CR.filter(([k]) => typeof ts[k] === 'number');
  if (testes.length) h += '<div class="chips-ef fcr-testes">' + testes.map(([k, s, rot]) => b(' data-k="teste" data-s="' + s + '"', '🎲 ' + rot + ' <small>' + sinal(ts[k]) + '</small>', 'Rola 1d20' + sinal(ts[k]) + ' (' + rot + ') no Grifos')).join('') + '</div>';
  //  ⚔ os ataques
  const at = fx.at || [];
  if (at.length) {
    h += '<div class="fcr-sec">⚔ Ataques</div>' + at.map((a, i) => a.sa
      //  🐾 (16/12/2026, ideia 59) o capanga não rola ataque: a ação padrão causa
      //  o dano num adjacente (ou na área); com alvo, o 💥 já vai a ele
      ? '<div class="fcr-atq"><div><b>💥 ' + esc(a.n) + '</b> <small class="apagado">(' + esc(a.x || a.d) + ')</small><small class="fcr-nota">sem rolar ataque: ' + (a.ae ? 'em ' + esc(a.ae) : 'numa criatura adjacente') + '</small></div><div class="chips-ef">'
        + b(' data-k="dano" data-i="' + i + '"', '💥 ' + esc(a.d), 'Dano: ' + a.d)
        + (ct ? b(' data-k="dano" data-i="' + i + '"' + ct + ' data-ap="1"', '💥 e aplicar', 'Rola o dano e manda a ' + alvo.n + (q.alvo.t === 'f' ? ' — o jogador confere a RD e aplica' : ' — sai do card dela')) : '') + '</div></div>'
      : '<div class="fcr-atq"><div><b>' + (a.c ? '🗡 ' : '🏹 ') + esc(a.n) + '</b> <span>' + esc(a.b) + '</span> <small class="apagado">(' + esc(a.x || a.d) + ')</small>'
      + (a.o ? '<small class="fcr-nota">já somado: ' + esc(a.o) + '</small>' : '') + '</div><div class="chips-ef">'
      + b(' data-k="atq" data-i="' + i + '"' + ct, '🎯 ' + esc(a.b), 'Ataque: 1d20' + a.b + (defAtq != null ? ' contra a Defesa ' + defAtq + ' de ' + alvo.n + (cob === 'leve' ? ' (com a cobertura leve)' : '') : ''))
      + b(' data-k="dano" data-i="' + i + '"', '💥 ' + esc(a.d), 'Dano: ' + a.d)
      //  ⚔ com alvo: rola o ataque e, se acertar, o dano (crítico incluso) vai ao alvo
      + (ct ? b(' data-k="atq" data-i="' + i + '"' + ct + ' data-ap="1"', '⚔ Atacar e aplicar', 'Ataca ' + alvo.n + ': se acertar, o Grifos rola o dano (no crítico, multiplica o dado da arma) e manda a ' + alvo.n
        + (q.alvo.t === 'f' ? ' — o jogador confere a RD e aplica' : ' — sai do card dela')) : '') + '</div></div>').join('');
  }
  //  ✦ as habilidades e as magias
  const hs = fx.h || [];
  if (hs.length || fx.cb) {
    h += '<div class="fcr-sec">✦ Habilidades' + (hs.some(x => x.g) ? ' e magias' : '') + '</div>' + (fx.cb ? '<p class="apagado fcr-cab">' + esc(fx.cb) + '</p>' : '');
    h += hs.map(x => '<div class="fcr-hab' + (x.g ? ' fcr-hab--magia' : '') + '"><div>' + (x.n ? '<b>' + (x.g ? '✨ ' : '') + esc(x.n) + '</b>' + (x.m ? ' <small>(' + esc(x.m) + ')</small>' : '') + ' ' : '')
      + (x.u ? '<small class="fcr-nota">⟳ ' + esc(x.u) + '</small> ' : '') + '<span>' + esc(x.t) + '</span></div>'
      + ((x.ar && tok) || x.pm || x.lm ? '<div class="chips-ef">'
        + (x.ar && tok ? '<button type="button" class="chip-ef" data-a="magia-ficha" data-t="c" data-f="' + esc(id) + '" data-i="' + esc(x.ar) + '" data-n="' + esc(x.n || 'área') + '" title="' + (x.es ? 'Mostra o alcance no mapa; quem é pego você marca no ⚡' : 'Mira a área no mapa') + ' (o PM sai quando ela cair)">🎯 ' + (x.es ? 'Alvo' : 'Área') + '</button>' : '')
        //  ⟳ (12/12/2026, ideia 51) o limite de uso: a área que cai marca sozinha; a
        //  habilidade sem área se marca aqui; a que não está pronta recarrega aqui
        + (x.lm && x.u ? chipRecarga(id, nome, x.n, x.rc, x.u) : '')
        + (x.lm && !x.u && !x.ar && !x.pm ? '<button type="button" class="chip-ef" data-a="cr-uso" data-id="' + esc(id) + '" data-n="' + esc(nome) + '" data-h="' + esc(x.n || 'habilidade') + '" title="Marca o uso no card de ' + esc(nome) + ' (' + esc(x.lm) + ')">✓ Usou <small>' + esc(x.lm) + '</small></button>' : '')
        + (x.pm && !x.ar ? '<button type="button" class="chip-ef" data-a="cr-pm" data-id="' + esc(id) + '" data-n="' + esc(nome) + '" data-pm="' + x.pm + '" data-h="' + esc(x.n || 'habilidade') + '" title="Tira ' + x.pm + ' PM do card de ' + esc(nome) + ' no Grifos">🔥 ' + x.pm + ' PM</button>' : '')
        + '</div>' : '') + '</div>').join('');
  }
  const extra = [fx.df && '🛡 ' + fx.df, fx.se && '👁 ' + fx.se, fx.pe && '📚 ' + fx.pe].filter(Boolean);
  if (extra.length) h += '<div class="fcr-extra">' + extra.map(t => '<small>' + esc(t) + '</small>').join('') + '</div>';
  return h + '</div></details>';
}

// ── ⚡ O RESOLVER: o efeito NA HORA da área ─────────────────────────────
//  Cada área com dano/cura/PV temporário/condição que ainda não foi
//  resolvida vira um cartão no alto do painel. As rolagens do mestre e o
//  que ele mexeu ficam guardados neste navegador (o painel pode fechar).
const CH_RES = 'grifosOwlbear.res.';
function lerRes(id) { try { const r = JSON.parse(localStorage.getItem(CH_RES + id)); return r && typeof r === 'object' ? r : {}; } catch (e) { return {}; } }
function gravarRes(id, r) { try { localStorage.setItem(CH_RES + id, JSON.stringify(r)); } catch (e) {} }
function esquecerRes(id) { try { localStorage.removeItem(CH_RES + id); } catch (e) {} }
const ABREV = { fortitude: ['f', 'Fort'], reflexos: ['r', 'Ref'], vontade: ['v', 'Von'] };
const kDe = x => x.t + ':' + x.id;
function modDe(m, x, teste) {
  const cr = x.t === 'c' && m && m.criaturas ? m.criaturas[x.id] : null, k = ABREV[teste] && ABREV[teste][0];
  return cr && cr.r && typeof cr.r[k] === 'number' ? cr.r[k] : null;
}
//  As linhas do cartão: quem está dentro, marcado (pelo "em quem" da área ou
//  pelo clique do mestre), a rolagem e o dano sugerido de cada um
function linhasDoResolver(a, m, r) {
  const h = a.hora, total = a.rolado && a.rolado.dano ? a.rolado.dano.t : 0;
  return (a.dentro || []).map(x => {
    const k = kDe(x), marc = r.marc && typeof r.marc[k] === 'boolean' ? r.marc[k] : L.pegaNaHora(x.rel, h.quem, h, a.dentro);
    const rol = h.teste && x.t === 'c' && r.rol ? r.rol[k] || null : null;
    const passou = rol ? !!rol.passou : null;
    const manual = r.dano && r.dano[k] != null && String(r.dano[k]).trim() !== '' ? Math.max(0, Math.round(Number(String(r.dano[k]).replace(',', '.')) || 0)) : null;
    //  personagem com teste: vai o dano TODO, a ficha dele faz a metade se passar
    const dano = !h.dano ? 0 : manual != null ? manual : L.danoSugerido(total, x.t === 'c' ? passou : null, h.passou);
    return { x, k, marc, rol, passou, dano, mod: modDe(m, x, h.teste) };
  });
}
function htmlResolver(m) {
  return areas.filter(a => a.hora && !a.resolvido).map(a => {
    const h = a.hora, r = lerRes(a.id), rows = linhasDoResolver(a, m, r), ab = h.teste ? ABREV[h.teste][1] : '';
    const det = [a.rolado && a.rolado.dano ? '💥 ' + a.rolado.dano.d : '', a.rolado && a.rolado.cura ? '✚ ' + a.rolado.cura.d : ''].filter(Boolean).join(' · ');
    let html = '<div class="cartao cartao--resolver"><div class="topo"><div><small>⚡ Efeito na hora' + (a.de ? ' · de ' + esc(a.de) : '') + '</small><div class="vez-nome">' + esc(a.nome) + '</div></div>'
      + '<button class="btn btn--mini" data-a="area-ir" data-id="' + esc(a.id) + '" title="Ir até a área">📍</button></div>'
      + '<p class="res-resumo">' + esc(L.resumoDaHora(h, a.rolado)) + '</p>' + (det ? '<p class="apagado res-det">' + esc(det) + '</p>' : '');
    if (h.quem === 'escolhe' && rows.length && !rows.some(x => x.marc)) html += '<p class="res-escolhe">Marque quem a habilidade pega.</p>';
    if (!rows.length) html += '<p class="apagado">Ninguém ligado dentro da área ainda. Arraste ou gire a área no mapa (ou ligue os tokens).</p>';
    else html += '<div class="res-lista">' + rows.map(row => linhaResolver(a, h, row, ab)).join('') + '</div>';
    if (h.cond && h.teste) html += '<p class="apagado">🌀 ' + esc(h.cond) + ' só em quem falhar.</p>';
    if (h.temp && rows.some(x => x.marc && x.x.t === 'c')) html += '<p class="apagado">🛡 PV temporários em criatura: o card do Grifos não guarda — anote à mão.</p>';
    const faltaRolar = h.teste && rows.some(x => x.marc && x.x.t === 'c' && !x.rol);
    const tirar = typeof r.tirar === 'boolean' ? r.tirar : tirarPadrao(a);
    html += '<div class="acoes">'
      + (faltaRolar ? '<button class="btn" data-a="res-rolar-todas" data-id="' + esc(a.id) + '" title="Rola 1d20 + o bônus de ' + esc(ab) + ' de cada criatura marcada">🎲 Rolar ' + esc(ab) + ' das criaturas</button>' : '')
      + '<button class="btn btn--cheio" data-a="res-aplicar" data-id="' + esc(a.id) + '"' + (rows.some(x => x.marc) ? '' : ' disabled') + ' title="' + (faltaRolar ? 'Rola o que falta e aplica' : 'Aplica no Grifos') + '">✔ Aplicar</button>'
      + '<button class="btn" data-a="res-adiar" data-id="' + esc(a.id) + '" title="Não aplica nada: o cartão some e a área fica">Agora não</button></div>'
      + '<label class="troca"><input type="checkbox" data-res-tirar="' + esc(a.id) + '"' + (tirar ? ' checked' : '') + '><span>Tirar a área do mapa depois' + (a.efeito ? ' <small>(e encerrar o 🔆 dela)</small>' : '') + '</span></label>';
    return html + '</div>';
  }).join('');
}
function linhaResolver(a, h, row, ab) {
  const { x, k, marc, rol, passou, dano, mod } = row, id = esc(a.id);
  let teste = '';
  if (h.teste && x.t === 'c') {
    teste = rol
      ? '<button type="button" class="res-dado ' + (passou ? 'ok' : 'ruim') + '" data-a="res-virar" data-id="' + id + '" data-k="' + esc(k) + '" title="1d20 (' + rol.d20 + ') ' + sinal(rol.mod) + ' contra CD ' + h.cd
        + (rol.semMod ? ' — o Grifos não tem o bônus de ' + esc(ab) + ' desta criatura: rolou com +0' : '') + ' — clique para trocar passou/falhou">' + esc(ab) + ' ' + rol.total + (rol.semMod ? '?' : '') + (passou ? ' ✔' : ' ✖') + '</button>'
      : '<button type="button" class="btn btn--mini" data-a="res-rolar" data-id="' + id + '" data-k="' + esc(k) + '" title="' + (mod == null ? 'O Grifos não tem o número de ' + esc(ab) + ' desta criatura: rola com +0' : 'Rolar 1d20 ' + sinal(mod)) + '">🎲 ' + esc(ab) + ' ' + (mod == null ? '?' : esc(sinal(mod))) + '</button>';
  } else if (h.teste && (h.dano || h.cond)) {
    teste = '<small class="res-ficha" title="O jogador recebe o pedido do teste (CD ' + h.cd + ') e a ficha dele aplica: falhou, tudo; passou, ' + (h.passou === 'nada' ? 'nada' : 'metade') + '">🎯 rola na ficha</small>';
  }
  const campo = h.dano ? '<input class="res-dano" id="rd-' + id + '-' + esc(k.replace(/[^A-Za-z0-9_-]/g, '_')) + '" type="text" inputmode="numeric" maxlength="4" data-res-dano="' + esc(k) + '" data-id="' + id + '" value="' + dano + '" aria-label="Dano em ' + esc(x.n) + '" title="Dano sugerido' + (x.t === 'f' && h.teste ? ' (a ficha faz a metade se ele passar)' : '') + ' — confira RD e resistências">' : '';
  return '<div class="res-linha' + (marc ? '' : ' fora') + '"><label class="res-nome"><input type="checkbox" data-res-marc="' + esc(k) + '" data-id="' + id + '"' + (marc ? ' checked' : '') + '>'
    + (x.t === 'f' ? '🧝 ' : '👹 ') + esc(x.n) + (x.rel === 'aliado' ? ' <small>aliado</small>' : '') + '</label>' + teste + campo + '</div>';
}
function htmlUltimo() {
  if (!ultimo) return '';
  return '<div class="cartao cartao--feito"><div class="topo"><b>✔ ' + esc(ultimo.nome) + '</b><button class="btn btn--mini" data-a="ultimo-fechar" title="Fechar">✕</button></div>'
    + '<ul class="feito">' + ultimo.itens.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>'
    + '<p class="apagado">No personagem, o dano chega como sugestão: o jogador confere RD e aplica.</p></div>';
}
function rolarCriatura(a, r, k) {
  const x = (a.dentro || []).find(y => kDe(y) === k);
  if (!x || x.t !== 'c' || !a.hora.teste) return;
  const mod = modDe(st && st.mesa, x, a.hora.teste), d = L.d20(), tot = d + (mod || 0);
  r.rol = r.rol || {};
  //  20 natural sempre passa e 1 natural sempre falha (Tormenta20 p. 221)
  r.rol[k] = { d20: d, mod: mod || 0, total: tot, passou: d === 20 || (d !== 1 && tot >= a.hora.cd) };
  if (mod == null) r.rol[k].semMod = true;   // o "?" no botão: rolou com +0
  //  o dano que o mestre ESCREVEU (a RD dele, por exemplo) fica; o automático
  //  (campo vazio) acompanha a rolagem sozinho
}
//  ⚡ (02/12/2026, "mais agilidade") A área chega com o teste das criaturas JÁ
//  ROLADO: o mestre vê na hora quem passou e o dano de cada uma, confere
//  (clicar no resultado troca passou/falhou) e aplica num clique. Quem entra
//  na área depois rola quando entra. Só com a mesa do Grifos lida: sem ela,
//  o bônus de cada criatura não chegou ainda.
function rolarPendentes() {
  if (papel !== 'GM' || !st || !st.mesa) return;
  for (const a of areas) {
    if (!a || !a.hora || a.resolvido || !a.hora.teste) continue;
    const r = lerRes(a.id);
    let mudou = false;
    for (const x of a.dentro || []) {
      const k = kDe(x);
      if (x.t !== 'c' || (r.rol && r.rol[k])) continue;
      if (!(r.marc && typeof r.marc[k] === 'boolean' ? r.marc[k] : L.pegaNaHora(x.rel, a.hora.quem, a.hora, a.dentro))) continue;
      rolarCriatura(a, r, k); mudou = true;
    }
    if (mudou) gravarRes(a.id, r);
  }
}
async function aplicarArea(a) {
  const m = st && st.mesa;
  if (!m || !st.cod) return dizer('Sem a mesa do Grifos ligada.', false);
  const h = a.hora, r = lerRes(a.id);
  //  um clique só: quem ainda não rolou, rola agora
  if (h.teste) for (const x of a.dentro || []) {
    const k = kDe(x);
    if (x.t === 'c' && !(r.rol && r.rol[k]) && (r.marc && typeof r.marc[k] === 'boolean' ? r.marc[k] : L.pegaNaHora(x.rel, h.quem, h, a.dentro))) rolarCriatura(a, r, k);
  }
  gravarRes(a.id, r);
  const rows = linhasDoResolver(a, m, r).filter(x => x.marc);
  if (!rows.length) return dizer('Ninguém marcado.', false);
  const ab = h.teste ? ABREV[h.teste][1] : '', base = (a.nome + (a.de ? ' (de ' + a.de + ')' : '')).slice(0, 60);
  const cura = a.rolado && a.rolado.cura ? a.rolado.cura.t : 0, pedidos = [], itens = [];
  //  ✔ o que vai para quem lançou: passou/falhou, dano, condição, cura — sem
  //  PV, sem o número do teste, e sem quem está escondido no mapa
  const paraQuemLancou = [];
  for (const row of rows) {
    const { x, rol, passou, dano } = row, alvo = { t: x.t, id: x.id, n: String(x.n || '').slice(0, 60) }, partes = [];
    const tk = toks.find(t => t.id === x.token);
    if (tk && tk.visible !== false) {
      const o = { n: String(x.n || '').slice(0, 40) };
      const fichaRola = x.t === 'f' && h.teste && (h.dano || h.cond);
      if (fichaRola) o.ficha = true;
      else {
        if (x.t === 'c' && rol) o.ok = !!passou;
        if (dano) o.dano = dano;
        if (h.cond && !(x.t === 'c' && h.teste && passou)) o.cond = h.cond;
      }
      if (cura) o.cura = cura;
      if (h.temp) o.temp = h.temp;
      paraQuemLancou.push(o);
    }
    if (x.t === 'c') {
      const porQue = (base + (rol ? ' — ' + ab + ' ' + rol.total + (passou ? ' ✔' : ' ✖') : '')).slice(0, 60);
      if (rol) partes.push(ab + ' ' + rol.total + (passou ? ' ✔' : ' ✖'));
      if (dano) { pedidos.push({ tipo: 'dano', valor: dano, tipoDano: h.tipo || undefined, porQue, alvo }); partes.push('−' + dano + ' PV' + (h.tipo ? ' de ' + h.tipo : '')); }
      if (h.cond && !(h.teste && passou)) { pedidos.push({ tipo: 'cond', cond: h.cond, porQue, alvo }); partes.push(h.cond); }
      if (cura) { pedidos.push({ tipo: 'cura', valor: cura, porQue: base, alvo }); partes.push('+' + cura + ' PV'); }
      if (h.temp) partes.push('+' + h.temp + ' PV temporários (anote à mão)');
    } else {
      if (h.teste && (h.dano || h.cond)) {
        pedidos.push({ tipo: 'teste', teste: h.teste, cd: h.cd, passou: h.passou, valor: dano, tipoDano: h.tipo || undefined, cond: h.cond || undefined, porQue: base, lote: String(a.id).slice(0, 64), alvo });
        partes.push('🎯 ' + ab + ' CD ' + h.cd + ' na ficha');
      } else {
        if (dano) { pedidos.push({ tipo: 'dano', valor: dano, tipoDano: h.tipo || undefined, porQue: base, alvo }); partes.push('−' + dano + ' (sugestão)'); }
        if (h.cond) { pedidos.push({ tipo: 'cond', cond: h.cond, porQue: base, alvo }); partes.push(h.cond); }
      }
      if (cura) { pedidos.push({ tipo: 'cura', valor: cura, porQue: base, alvo }); partes.push('+' + cura + ' PV'); }
      if (h.temp) { pedidos.push({ tipo: 'temp', valor: h.temp, porQue: base, alvo }); partes.push('+' + h.temp + ' PV temporários'); }
    }
    itens.push(x.n + ': ' + (partes.join(' · ') || 'nada'));
  }
  //  📜 (03/12/2026) o mesmo resultado vai para o log de rolagens do Grifos —
  //  quem não está olhando o mapa vê. A área escondida não vai.
  const texto = opc.log && a.visivel !== false ? L.textoDoLog({ nome: a.nome, teste: h.teste, tipo: h.tipo, itens: paraQuemLancou }) : '';
  if (texto) pedidos.push({ tipo: 'log', nome: String(a.nome || 'Área').slice(0, 60), autor: a.de ? String(a.de).slice(0, 40) : undefined, teste: h.teste || undefined, texto });
  //  o banco recusa campo `undefined`: some com ele antes de mandar
  const limpar = p => JSON.parse(JSON.stringify(p));
  const res = await Promise.allSettled(pedidos.map(p => pedir(st, limpar(p))));
  const falhas = res.filter(x => x.status === 'rejected').length;
  const tirar = typeof r.tirar === 'boolean' ? r.tirar : tirarPadrao(a);
  if (tirar) await tirarDoMapa(a);
  else await marcarResolvida(a.id);
  esquecerRes(a.id);
  ultimo = { nome: a.nome + (a.de ? ' (de ' + a.de + ')' : ''), itens };
  //  ✔ quem pôs a área (um jogador) recebe o resultado — se o mestre deixar
  if (opc.resultado && a.autorId && a.autorId !== meuId && a.visivel !== false && paraQuemLancou.length) {
    OBR.broadcast.sendMessage(L.ID + '/resultado', { para: a.autorId, nome: a.nome, teste: h.teste, tipo: h.tipo, itens: paraQuemLancou }, { destination: 'REMOTE' }).catch(() => {});
  }
  dizer(falhas ? 'Não deu para mandar ' + falhas + ' de ' + pedidos.length + ' — o Grifos está aberto?' : '⚡ ' + a.nome + ': aplicado em ' + rows.length, !falhas);
  render();
}
async function tirarDoMapa(a) {
  await tirarArea(a.id);
  //  a área que nasceu com o 🔆 leva ele junto (é a mesma magia)
  if (a.nasce && a.efeito && st && st.cod) await pedir(st, { tipo: 'area-fim', efeito: a.efeito });
}

// ── ✨ ÁREAS DE MAGIA ─────────────────────────────────────────────────
//  No lugar do círculo feito à mão: a área sai em METROS, na escala da grade,
//  com o nome escrito. Ligada a um 🔆 efeito em área do Grifos, quem está
//  dentro vira o alvo dele — e o ⚡ que o jogador puxou liga e desliga sozinho.
//  a vez de agora (a que o mestre publica na sala), para a ⏳ duração contar
const vezAgora = () => (vezJog && vezJog.n ? { r: Number(vezJog.r) || 1, n: String(vezJog.n) } : null);
//  a área com duração fica no mapa depois de aplicada (sai quando a duração acaba)
const tirarPadrao = a => !a.efeito && !L.limparDuracao(a.du);
function textoDaArea(a) {
  const k = a.feitio || a.forma, forma = L.FORMAS_AREA[k] ? L.FORMAS_AREA[k].split(' ')[0] : '';
  const hora = a.hora ? ' · ' + (a.resolvido ? '✔ resolvida' : '⚡ esperando o mestre') : '';
  const alc = a.al && L.ALCANCES_AREA[a.al] ? ' · 📏 ' + String(L.ALCANCES_AREA[a.al]).split(' (')[0].toLowerCase() : '';
  const tam = L.ehDeVarias(k) ? L.textoDaForma(k, a.m, a.n) : forma + ' ' + L.fmtMetros(a.m), d = L.estadoDaDuracao(a, vezAgora());
  return esc(tam + alc + (d ? ' · ' + d.txt : '')) + (a.de ? ' · de ' + esc(a.de) : '') + (a.visivel === false ? ' · 🙈 escondida' : '') + hora;
}
function htmlAreas(m) {
  const efs = m.efeitos || {};
  let h = '<h2>✨ Áreas no mapa</h2>';
  if (areas.length) {
    h += '<div class="cartao">' + areas.map(a => {
      const al = a.dentro.filter(x => x.rel === 'aliado').map(x => x.n), ini = a.dentro.filter(x => x.rel === 'inimigo').map(x => x.n);
      const elo = !a.efeito ? '' : ' · ' + (a.nasce && !a.criado ? '⏳ criando o 🔆 no Grifos…' : a.ligadoA ? '🔆 ' + esc(a.ligadoA) : '🔆 esperando o Grifos');
      const quem = !a.dentro.length ? 'ninguém dentro'
        : [al.length ? '🛡 ' + esc(al.join(', ')) : '', ini.length ? '⚔ ' + esc(ini.join(', ')) : ''].filter(Boolean).join(' · ');
      const titulo = 'Dentro: ' + (a.dentro.map(x => x.n + (x.rel === 'inimigo' ? ' (inimigo)' : ' (aliado)')).join(', ') || 'ninguém');
      //  🧱 (ideia 21) na forma, mas atrás de uma parede da névoa: fica fora (p. 225)
      const atras = (a.atras || []).map(x => x.n);
      const barrados = atras.length ? '<small class="apagado" title="Estão dentro da forma, mas uma parede da névoa corta a linha de efeito a partir da origem da área (p. 225): não contam">🧱 atrás da parede: ' + esc(atras.join(', ')) + '</small>' : '';
      return linha('<b>✨ ' + esc(a.nome) + '</b> <small>' + textoDaArea(a) + elo + '</small><small title="' + esc(titulo) + '">' + quem + '</small>' + barrados,
        '<button class="btn btn--mini" data-a="area-ir" data-id="' + esc(a.id) + '" title="Ir até a área">📍</button>'
        + '<button class="btn btn--mini" data-a="area-mirar" data-id="' + esc(a.id) + '" title="Mirar de novo com o mouse">🎯</button>'
        + '<button class="btn btn--mini" data-a="area-sel" data-id="' + esc(a.id) + '"' + (a.dentro.length ? '' : ' disabled') + ' title="Selecionar no mapa quem está dentro — depois, botão direito num deles → Grifos Alados: dano, cura ou condição em todos">👥</button>'
        + '<button class="btn btn--mini btn--perigo" data-a="area-tirar" data-id="' + esc(a.id) + '" title="' + (a.nasce ? 'Tirar a área e encerrar o 🔆 dela no Grifos' : 'Tirar a área do mapa') + '">🗑</button>');
    }).join('') + '</div>';
  }
  return h + htmlFormArea(true, m);
}
function condsDaMesa(m) {
  const l = m && Array.isArray(m.conds) ? m.conds : rolSala && Array.isArray(rolSala.conds) ? rolSala.conds : [];
  return l.map(x => String(x)).filter(Boolean);
}
//  O formulário: o mesmo para o mestre e o jogador. O que a área faz sai de
//  botões ("💥 Dano", "✚ Cura", "🛡 PV temporários", "🌀 Condição", "±
//  Enquanto dentro"): cada um abre só os campos dele.
function htmlFormArea(mestre, m) {
  const efs = (m && m.efeitos) || {};
  const op = (obj, atual) => Object.keys(obj).map(k => '<option value="' + esc(k) + '"' + (atual === k ? ' selected' : '') + '>' + esc(obj[k]) + '</option>').join('');
  const cores = { ouro: 'Dourada', vermelho: 'Vermelha', azul: 'Azul', verde: 'Verde', roxo: 'Roxa' };
  const temTok = umToken(), mods = modelos(), conds = condsDaMesa(m);
  //  de onde a área sai: o selecionado ou, sem seleção, o 🙋 você do jogador
  const orig = origemDaArea(), tOrig = orig ? toks.find(t => t.id === orig) : null, ligOrig = tOrig ? L.ligacao(tOrig) : null;
  const doVoce = !!orig && !(temTok && sel[0] === orig);
  const botao = (k, txt, dica) => '<button type="button" class="chip-ef' + (fa[k] ? ' on' : '') + '" data-chip="' + k + '" aria-pressed="' + (fa[k] ? 'true' : 'false') + '" title="' + esc(dica) + '">' + txt + '</button>';
  const val = k => ' value="' + esc(fa[k]) + '"';
  const naHora = fa.chDano || fa.chCura || fa.chTemp || fa.chCond;
  let h = (mirando && !abertos.novaArea && !mirandoNaLista ? htmlMirando() : '') + htmlPedidosDaFicha(mestre) + htmlRapidas(mods, orig, ligOrig, doVoce)
    + '<details data-dt="novaArea"' + (abertos.novaArea ? ' open' : '') + '><summary>＋ Pôr uma área' + (mestre ? '' : ' (magia, sopro, aura…)') + '</summary>'
    + '<form id="f-area" class="cartao" novalidate autocomplete="off">'
    + '<div class="grade-area">'
    + '<input id="fa-nome" data-fa="nome" type="text" maxlength="60" list="dl-modelos" placeholder="Nome: Sopro, Bola de Fogo, Oração…" aria-label="Nome da área"' + val('nome') + ' class="largo">'
    + '<datalist id="dl-modelos">' + mods.map(x => '<option value="' + esc(x.nome) + '"></option>').join('') + '</datalist>'
    + '<select id="fa-forma" data-fa="forma" aria-label="Forma">' + op(L.FORMAS_AREA, fa.forma) + '</select>'
    + '<label class="metros"><input id="fa-m" data-fa="m" type="text" inputmode="decimal" maxlength="6" list="dl-metros" aria-label="Tamanho em metros"' + val('m') + '> m</label>'
    + '<datalist id="dl-metros">' + ['1,5', '3', '4,5', '6', '9', '12', '15', '18', '30'].map(v => '<option value="' + v + '"></option>').join('') + '</datalist>'
    + '<select id="fa-cor" data-fa="cor" aria-label="Cor" class="largo">' + op(cores, fa.cor) + '</select>'
    //  🧩 quantas peças: os cubos do Controlar Terra (9, +2 por aprimoramento), as linhas da Katana (2 ou 4)
    + (L.ehDeVarias(fa.forma) ? '<label class="metros"><input id="fa-n" data-fa="n" type="text" inputmode="numeric" maxlength="2" placeholder="' + L.quantasPecas(fa.forma, '') + '" aria-label="Quantas peças"' + val('n') + '> ' + (fa.forma === 'cubos' ? 'cubos' : 'linhas') + '</label>' : '')
    + '</div>'
    + '<p class="apagado dica-tam" id="fa-dica">' + esc(dicaTamanho()) + '</p>'
    //  📏 o alcance só vale para o que anda (o cone e a linha saem de quem lança)
    + (andaSozinha() ? '<label class="campo"><small>📏 Alcance de quem lança (até onde a área pode nascer)</small><select id="fa-alcance" data-fa="alcance">' + op(L.ALCANCES_AREA, fa.alcance) + '</select></label>'
      + (fa.alcance && !orig ? '<p class="aviso">' + (fa.alcance === 'pessoal' ? 'Alcance pessoal: a área nasce em quem lança' : 'Para medir o alcance') + ' — selecione o token de quem lança' + (mestre ? '' : ' (ou diga quem é você, no alto)') + '.</p>' : '') : '')
    + (mods.length ? '<p class="apagado dica-modelo">Os nomes já usados ficam na lista do campo: escolher um preenche o resto.</p>' : '')
    + '<p class="rotulo-ef">O que faz</p><div class="chips-ef">'
    + botao('chDano', '💥 Dano', 'Dano na hora (os dados rolam quando a área é posta)')
    + botao('chCura', '✚ Cura', 'Cura na hora')
    + botao('chTemp', '🛡 PV temp.', 'PV temporários na hora (somam aos atuais e saem primeiro)')
    + botao('chCond', '🌀 Condição', 'Uma condição na hora (Caído, Em Chamas…)')
    + botao('chMod', '± Enquanto dentro', 'Bônus ou penalidade que dura enquanto o personagem estiver na área: perícias, ataque e dano, Defesa ou deslocamento')
    + '</div>';
  if (fa.chDano) h += '<div class="linha-ef"><span aria-hidden="true">💥</span><input id="fa-dano" data-fa="dano" type="text" maxlength="40" placeholder="Dano: 6d12, 2d8+4, 21" aria-label="Dano (dados ou número)"' + val('dano') + '>'
    + '<select id="fa-tipo" data-fa="tipo" aria-label="Tipo de dano"><option value="">sem tipo</option>' + L.TIPOS_DANO.map(t => '<option' + (fa.tipo === t ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></div>';
  if (fa.chCura) h += '<div class="linha-ef"><span aria-hidden="true">✚</span><input id="fa-cura" data-fa="cura" type="text" maxlength="40" placeholder="Cura: 2d8+4" aria-label="Cura (dados ou número)"' + val('cura') + '></div>';
  if (fa.chTemp) h += '<div class="linha-ef"><span aria-hidden="true">🛡</span><input id="fa-temp" data-fa="temp" type="text" inputmode="numeric" maxlength="3" placeholder="PV temporários: 10" aria-label="PV temporários"' + val('temp') + '></div>';
  if (fa.chCond) h += '<div class="linha-ef"><span aria-hidden="true">🌀</span><input id="fa-cond" data-fa="cond" type="text" maxlength="40" list="dl-conds" placeholder="Condição: Caído, Em Chamas…" aria-label="Condição"' + val('cond') + '></div>'
    + '<datalist id="dl-conds">' + conds.map(n => '<option value="' + esc(n) + '"></option>').join('') + '</datalist>';
  if (fa.chDano || fa.chCond) {
    h += '<div class="linha-ef"><span aria-hidden="true">🎯</span><select id="fa-teste" data-fa="teste" aria-label="Teste de resistência"><option value="">Sem teste de resistência</option>' + op(L.TESTES_AREA, fa.teste) + '</select>'
      + (fa.teste ? '<label class="cd">CD <input id="fa-cd" data-fa="cd" type="text" inputmode="numeric" maxlength="2" aria-label="CD do teste"' + val('cd') + '></label>' : '') + '</div>';
    if (fa.teste) h += '<label class="campo"><small>Quem passa no teste</small><select id="fa-passou" data-fa="passou">'
      + '<option value="metade"' + (fa.passou === 'metade' ? ' selected' : '') + '>Sofre metade do dano' + (fa.chCond ? ' e evita a condição' : '') + '</option>'
      + '<option value="nada"' + (fa.passou === 'nada' ? ' selected' : '') + '>Não sofre nada</option></select></label>';
  }
  if (naHora) h += '<label class="campo"><small>Em quem, na hora</small><select id="fa-quem" data-fa="quem">' + op(L.QUEM_AREA, fa.quem) + '</select></label>';
  //  ligada a um 🔆 que já existe, o ± é o dele: os números daqui não valem
  const ligaExistente = mestre && fa.efeito && fa.efeito !== 'novo';
  if (fa.chMod && ligaExistente) h += '<p class="apagado">± O 🔆 escolhido abaixo já diz o que faz enquanto estiver dentro.</p>';
  if (fa.chMod && !ligaExistente) {
    h += '<div class="linha-ef"><span aria-hidden="true">±</span><label class="mod">Aliados <input id="fa-ma" data-fa="ma" type="text" inputmode="numeric" maxlength="4" placeholder="+2" aria-label="Bônus nos aliados"' + val('ma') + '></label>'
      + '<label class="mod">Inimigos <input id="fa-mi" data-fa="mi" type="text" inputmode="numeric" maxlength="4" placeholder="−2" aria-label="Penalidade nos inimigos"' + val('mi') + '></label></div>'
      + '<label class="campo"><small>Em quê (vira o ⚡ do painel da ficha, já somando)</small><select id="fa-alc" data-fa="alc">' + op(L.ALCANCES_MOD, fa.alc) + '</select></label>'
      + '<input id="fa-bonus" data-fa="bonus" type="text" maxlength="240" placeholder="Texto nos aliados (opcional)" aria-label="O que a ficha dos aliados mostra"' + val('bonus') + '>'
      + '<input id="fa-contra" data-fa="contra" type="text" maxlength="240" placeholder="Texto nos inimigos (opcional)" aria-label="O que a ficha dos inimigos mostra"' + val('contra') + '>';
  }
  if (mestre) {
    //  o 🔆 do Grifos: nasce com o ± acima, ou a área se liga a um que já existe
    const opEf = Object.keys(efs).map(id => '<option value="' + esc(id) + '"' + (fa.efeito === id ? ' selected' : '') + '>' + esc(efs[id].n) + '</option>').join('');
    if (fa.efeito && fa.efeito !== 'novo' && !efs[fa.efeito]) fa.efeito = fa.chMod ? 'novo' : '';
    if (fa.chMod || opEf) {
      h += '<label class="campo"><small>No Grifos</small><select id="fa-efeito" data-fa="efeito">'
        + (fa.chMod ? '<option value="novo"' + (fa.efeito === 'novo' ? ' selected' : '') + '>🔆 Criar o efeito em área (o ± acima)</option>' : '')
        + (opEf ? '<optgroup label="Ligar a um 🔆 que já existe">' + opEf + '</optgroup>' : '')
        + '<option value=""' + (fa.efeito === '' ? ' selected' : '') + '>' + (fa.chMod ? 'Não criar (só o efeito na hora)' : 'Nada contínuo') + '</option></select></label>';
    }
  }
  if (fa.chMod || fa.efeito || (naHora && fa.quem !== 'todos')) h += '<label class="campo"><small>Quem é aliado e quem é inimigo</small><select id="fa-lado" data-fa="lado">' + op(L.LADOS_AREA, fa.lado) + '</select></label>';
  const txtOrigem = !orig ? 'No token selecionado <small>(nenhum: vai para o meio da tela)</small>'
    : doVoce ? 'Sai de você <small>(' + esc(ligOrig ? ligOrig.n : 'seu token') + ' — ou selecione outro token)</small>'
    : 'No token selecionado' + (ligOrig ? ' <small>(' + esc(ligOrig.n) + ')</small>' : '');
  //  ⏳ a duração (p. 226): a área sai sozinha quando acaba
  const durs = Object.assign({}, L.DURACOES_AREA, fa.du && !L.DURACOES_AREA[fa.du] && L.limparDuracao(fa.du) ? { [fa.du]: fa.du.slice(1) + ' rodadas' } : {});
  h += '<label class="campo"><small>⏳ Duração</small><select id="fa-du" data-fa="du">' + op(durs, fa.du) + '</select></label>';
  h += caixa('data-fa', 'noToken', fa.noToken && !!orig, txtOrigem,
      L.saiDeQuemLanca(fa.forma) ? 'O cone e a linha saem dele (da borda do espaço dele, p. 225) — e não pegam quem lança' : '')
    + (fa.noToken && orig ? caixa('data-fa', 'presa', fa.presa, 'Presa a ele (anda junto)', 'Para auras: a área vai aonde o token for') : '')
    + caixa('data-fa', 'mirar', fa.mirar, '🎯 Mirar com o mouse antes de pôr', 'A área aparece tracejada e segue o mouse: o cone e a linha giram (Shift: de 45 em 45°), o círculo e o quadrado andam até o 📏 alcance (Shift: encaixa no canto das casas). Clique no mapa para pôr; Esc cancela. Sem mirar, o cone sai apontando para o adversário mais perto.')
    + (L.cobraDaRapida(fa, ligOrig) ? caixa('data-fa', 'cobrar', fa.cobrar, '🔥 Tirar ' + fa.pm + ' PM ' + (fa.ft === 'c' ? 'do card dela' : 'da ficha') + ' quando a área cair', 'Esta área nasceu de uma magia: repetir gasta de novo') : '')
    + (mestre ? caixa('data-fa', 'escondida', fa.escondida, 'Escondida dos jogadores') : '')
    + (mirandoNaLista ? '' : htmlMirando())
    + '<div class="acoes"><button class="btn btn--cheio">' + (mirando ? '🎯 Mirar de novo' : vaiMirar() ? '🎯 Mirar e pôr' : '✨ Pôr no mapa') + '</button>'
    + (mods.some(x => L.norm(x.nome) === L.norm(fa.nome)) ? '<button type="button" class="btn btn--mini" data-a="modelo-esquecer" title="Tirar este nome da lista de áreas já usadas">Esquecer “' + esc(fa.nome.trim()) + '”</button>' : '')
    + '</div>'
    + (naHora ? '<p class="apagado">' + (mestre ? 'O efeito na hora aparece no alto deste painel para você rolar o teste das criaturas e aplicar.' : 'O mestre recebe a área para rolar o teste das criaturas e aplicar; quem tem ficha rola o próprio teste no Grifos.') + ' O dano é sugestão: resistências contam.</p>' : '')
    + '<p class="apagado">Arraste e gire a área no próprio mapa quando quiser. Quem tem o centro do token dentro dela conta.</p>'
    + '</form></details>';
  return h;
}
//  🎯 a área esperando o clique no mapa: o nome, quem está na mira agora e o cancelar
function htmlMirando() {
  if (!mirando) return '';
  const d = mirando.dentro, pc = mirando.pecas;
  //  🧩 as de várias peças: quantas já marcou, e o ✔ que põe só essas
  const pecas = pc ? '<br><small>🧩 <b>' + pc.feitas + ' de ' + pc.total + '</b> ' + (pc.cubos ? 'cubos' : 'linhas') + ' marcad' + (pc.cubos ? 'os' : 'as') + '</small>'
    + (pc.feitas && !mirando.soVer ? ' <button type="button" class="btn btn--mini" data-a="mira-pronto" title="Põe só as peças já marcadas no mapa (o mesmo que Enter no mapa)">✔ Pôr ' + (pc.feitas === 1 ? 'esta' : 'estas ' + pc.feitas) + '</button>' : '') : '';
  return '<div class="aviso aviso--mira">' + (mirando.soVer ? '🔍 <b>Só para ver</b> ' + esc(mirando.nome) + ' — faltam PM na ficha: o clique no mapa não lança. '
      : '🎯 <b>' + (pc ? (pc.cubos ? 'Clique em cada casa' : 'Clique cada linha') : 'Clique no mapa') + '</b> para pôr ' + esc(mirando.nome) + '. ')
    + '<button type="button" class="btn btn--mini" data-a="mira-cancelar" title="' + (mirando.deFora ? 'Nada é posto; o botão 🎯 da magia fica aqui para mirar de novo' : 'Nada é posto; o formulário fica como está') + '">✕ ' + (mirando.soVer ? 'Sair' : 'Cancelar') + '</button>'
    //  ⇄ a outra forma do livro (a Katana Celestial: duas linhas de 30 m)
    + (mirando.alt ? ' <button type="button" class="btn btn--mini" data-a="mira-trocar" title="A outra forma que o livro dá (tecla V no mapa)">⇄ ' + esc(mirando.alt) + '</button>' : '')
    + pecas
    + (d ? '<br><small>' + (d.length ? 'Na mira: <b>' + esc(d.join(', ')) + '</b>' + (mirando.mais ? ' +' + mirando.mais : '') : 'Ninguém na mira ainda') + '</small>' : '')
    + (mirando.atras && mirando.atras.length ? '<br><small>🧱 Atrás da parede (fora): ' + esc(mirando.atras.join(', ')) + '</small>' : '') + '</div>';
}
//  o mesmo, curto, sem os símbolos: a 2ª linha da Rápida
const detalhesDoModelo = mo => resumoDoModelo(mo).replace(/(?:📏|💥|✚|🛡|🌀|⏳)\s*/gu, '').replace(/ \([\d,]+ m\)/g, '');
//  ⚡ ÁREAS RÁPIDAS: as últimas usadas neste navegador, num clique — preenche
//  o formulário e já mira (ou põe direto, se o modelo é sem 🎯)
function resumoDoModelo(mo) {
  const forma = Object.prototype.hasOwnProperty.call(L.FORMAS_AREA, mo.forma) ? L.FORMAS_AREA[mo.forma].split(' ')[0] : 'Área';
  const p = [L.ehDeVarias(mo.forma) ? L.textoDaForma(mo.forma, parseFloat(String(mo.m).replace(',', '.')), mo.n) : forma + ' ' + String(mo.m || '?').replace('.', ',') + ' m'];
  if ((mo.forma === 'circulo' || mo.forma === 'quadrado') && mo.alcance && Object.prototype.hasOwnProperty.call(L.ALCANCES_AREA, mo.alcance)) p.push('📏 ' + String(L.ALCANCES_AREA[mo.alcance]).toLowerCase());
  if (mo.chDano && mo.dano) p.push('💥 ' + mo.dano + (mo.tipo ? ' de ' + mo.tipo : ''));
  if (mo.chCura && mo.cura) p.push('✚ ' + mo.cura);
  if (mo.chTemp && mo.temp) p.push('🛡 +' + mo.temp + ' PV temp.');
  if (mo.chCond && mo.cond) p.push('🌀 ' + mo.cond);
  if ((mo.chDano || mo.chCond) && Object.prototype.hasOwnProperty.call(L.TESTES_AREA, mo.teste)) p.push(L.TESTES_AREA[mo.teste] + ' CD ' + mo.cd);
  if (mo.chMod) p.push('± enquanto dentro');
  if (L.limparDuracao(mo.du)) p.push('⏳ ' + String(L.DURACOES_AREA[mo.du] || mo.du).split(' (')[0].toLowerCase());
  return p.join(' · ');
}
//  🎯 AS MAGIAS QUE AS FICHAS MANDARAM MIRAR (o 🎯 do cartão da magia no
//  Grifos): um botão por pedido dos últimos 10 min que ainda não virou área.
//  No aparelho de quem lançou a mira já começou sozinha; o botão serve para
//  mirar de novo (cancelou com Esc) e para o mestre mirar por quem não está no
//  Owlbear. O jogador vê só os da ficha dele — e, sem o 🙋 você, os de todos:
//  clicar ensina qual ficha é a dele.
function pedidosDaFicha(mestre) {
  const eu = mestre ? null : voce();
  //  `fe`: os que o mestre já viu virar área — a área pode até ter saído do
  //  mapa, mas o pedido não volta a ser botão (a magia cairia de novo sem PM)
  const fe = new Set(L.limparFeitos(rolSala && rolSala.fe));
  return L.limparRolagens(rolSala && rolSala.l)
    .filter(r => r.ar && !rqFeitos.has(r.id) && !fe.has(r.id) && (!r.q || Date.now() - r.q < 600000) && (mestre || !eu || eu.id === r.f));
}
function htmlPedidosDaFicha(mestre) {
  const l = pedidosDaFicha(mestre);
  if (!l.length) return '';
  const ensina = !mestre && !voce();
  return '<div class="rapidas pedidos-ficha"><small>Mandadas pela ficha <span class="apagado">· clique para mirar' + (ensina ? ' (e guardar quem é você)' : '') + '</span></small><ul class="mira">'
    + l.slice().reverse().map(r => {
      const p = L.areaDoPedido(r.ar), q = r.ar.q || r.c || r.a || '';
      const dica = (p ? L.textoDaForma(p.forma, p.m) + (p.alcance ? ' · alcance ' + String(L.ALCANCES_AREA[p.alcance]).toLowerCase() : '') + (p.hora ? ' · ' + L.resumoDaHora(p.hora) : '') : '')
        + ' — mirar saindo de ' + (q || 'quem lançou') + (ensina && r.f ? '; guarda ' + (q || 'esta ficha') + ' como você (a próxima começa sozinha)' : '');
      return linhaDeMira({ attrs: 'data-a="pedido-ficha" data-id="' + esc(r.id) + '"', nome: r.ar.n, custo: r.ar.pm, det: L.detalhesDaMira(r.ar), nota: q ? 'de ' + q : '', dica, tom: tomDaMira(r.ar) });
    }).join('') + '</ul></div>';
}
//  🎯 (17/12/2026, pedido dele: "aparece tudo bem distorcido") A LISTA DE MIRA:
//  uma linha por magia, na largura do painel — o nome; embaixo, o tamanho, o
//  dano e a CD; à direita, o custo. Eram pílulas de larguras diferentes: o nome
//  comprido quebrava no meio e o ⟳ caía ao lado da habilidade errada.
//  o: { attrs, nome, custo, det, nota, dica, tom ('dano'|'cura'|''), classe, lado }
function linhaDeMira(o) {
  return '<li class="mira-item' + (o.tom ? ' mira-item--' + o.tom : '') + (o.classe ? ' ' + o.classe : '') + (mirando && mirando.nome === o.nome ? ' mira-item--agora' : '') + '">'
    + '<button type="button" class="mira-btn" ' + o.attrs + ' title="' + esc(o.dica || '') + '"><span class="mira-nome">' + esc(o.nome) + '</span>'
    + (o.custo ? '<span class="mira-pm">' + esc(String(o.custo)) + ' PM</span>' : '')
    + (o.det ? '<small class="mira-det">' + esc(o.det) + '</small>' : '') + (o.nota ? '<small class="mira-nota">' + esc(o.nota) + '</small>' : '') + '</button>' + (o.lado || '') + '</li>';
}
const tomDaMira = x => (x && (x.d || (x.co && !x.ba)) ? 'dano' : x && (x.cu || x.ba) ? 'cura' : '');
//  ⟳ (12/12/2026, ideia 51) o botão que recarrega a habilidade da criatura
const chipRecarga = (id, nome, hab, rc, u, naLista) => '<button type="button" class="' + (naLista ? 'mira-lado' : 'chip-ef chip-ef--recarga') + '" data-a="cr-recarregar" data-id="' + esc(id) + '" data-n="' + esc(nome) + '" data-h="' + esc(hab || 'habilidade') + '" title="' + esc((hab || 'A habilidade') + ': ' + u + '. Clique quando ela voltar a estar pronta.') + '">' + esc(rc || '⟳ Recarregar') + '</button>';
//  ✨ A LISTA DA VEZ (03/12/2026, ideia 3): as magias de área da ficha, com os
//  aprimoramentos ligados LÁ e o custo (o mestre grava no token). O clique só
//  mira — nada é gasto; o clique no mapa lança e o PM sai da ficha; Esc desiste
//  sem gastar. Sem PM bastante na ficha, o botão fica apagado. O aviso da mira
//  aparece aqui mesmo (e não lá embaixo, no formulário).
function htmlMagiasDaFicha(tok, quem) {
  const lig = tok ? L.ligacao(tok) : null;
  //  (04/12/2026) a CRIATURA também tem lista: as áreas do bloco dela (sopro, magias)
  const l = lig && (lig.t === 'f' || lig.t === 'c') ? L.limparCatalogo(tok.metadata && tok.metadata[L.K.CAT]) : [];
  const cri = lig && lig.t === 'c';
  if (!l.length) return '';
  const aviso = mirando && mirando.deFora && !mirandoNaLista && l.some(x => x.n === mirando.nome) ? htmlMirando() : '';
  if (aviso) mirandoNaLista = true;
  listaNaTela.add(tok.id);
  const durTxt = du => String(L.DURACOES_AREA[du] || du).split(' (')[0].toLowerCase();
  //  a magia de um lado e a habilidade (o sopro) ou o poder do outro, quando há dos dois
  const ms = l.filter(x => x.g), hs = l.filter(x => !x.g), misto = ms.length > 0 && hs.length > 0;
  const grupos = !misto ? [['', l]] : cri ? [['Habilidades', hs], ['Magias', ms]] : [['Magias', ms], ['Poderes', hs]];
  //  (o aviso da mira vem antes da lista: no fim, a lista comprida o escondia)
  return '<div class="rapidas magias-ficha"><small>' + (cri ? 'Áreas de ' + esc(quem || lig.n || 'a criatura') : quem ? 'Magias de ' + esc(quem) : 'Suas magias de área')
    + ' <span class="apagado">· clique para mirar' + (l.some(x => x.pm) ? '; o PM sai ao cair' : '') + '</span></small>' + aviso
    + grupos.map(([tit, itens]) => (tit ? '<p class="mira-sub">' + tit + '</p>' : '') + '<ul class="mira">' + itens.map(x => {
      const p = L.areaDoPedido(x);
      const dica = (p ? L.textoDaForma(p.forma, p.m, p.n) + (p.alcance ? ' · alcance ' + String(L.ALCANCES_AREA[p.alcance]).toLowerCase() : '')
        + (p.hora ? ' · ' + L.resumoDaHora(p.hora) : '') + (p.du ? ' · ⏳ ' + durTxt(p.du) : '') : '')
        + (x.pm ? ' · 🔥 ' + x.pm + ' PM' : '') + (x.s ? ' — faltam PM na ficha: dá para mirar e ver o tamanho, mas o clique no mapa não lança' : ' — clique, aponte e clique no mapa; Esc desiste sem gastar');
      //  🔍 sem PM (03/12/2026, escolha dele): aceso, para ver o tamanho — não lança
      return linhaDeMira({ attrs: attrsDaLista(lig, x), nome: x.n, custo: x.pm, det: L.detalhesDaMira(x), tom: tomDaMira(x),
        nota: x.s ? 'faltam PM: dá para ver o tamanho, não lança' : x.u || '', classe: x.s ? 'sem-pm' : x.u ? 'em-espera' : '',
        dica: dica + (x.lm ? ' · ⟳ ' + x.lm + (x.u ? ': ' + x.u : '') : ''),
        lado: cri && x.u ? chipRecarga(lig.id, quem || lig.n || 'a criatura', x.n, x.rc, x.u, true) : '' });
    }).join('') + '</ul>').join('') + '</div>';
}
const attrsDaLista = (lig, x) => 'data-a="magia-ficha"' + (lig.t === 'c' ? ' data-t="c"' : '') + ' data-f="' + esc(lig.id) + '" data-i="' + esc(x.i) + '" data-n="' + esc(x.n) + '"' + (x.s ? ' data-s="1"' : '');
//  ✨ (17/12/2026) as áreas do token selecionado, fora da vez dele: o mestre que
//  testava sem combate só tinha as ⚡ Rápidas para mirar
function htmlDoSelecionado(m) {
  const t = umToken() ? toks.find(x => x.id === sel[0]) : null, lig = t ? L.ligacao(t) : null, vez = m && m.ini && m.ini.vez;
  if (!lig || (vez && L.mesmaRef(lig, vez))) return '';
  const d = L.dadoDe(lig, m), h = htmlMagiasDaFicha(t, (d && d.n) || lig.n);
  return h ? '<div class="cartao">' + h + '</div>' : '';
}
function htmlRapidas(mods, orig, ligOrig, doVoce) {
  //  a Rápida que é magia da ficha de quem está lançando vai pelo caminho da lista
  //  (o custo, a CD e os aprimoramentos de AGORA); se a lista já está na tela, sai daqui
  //  Sem ninguém selecionado, vale o ÚNICO token do mapa que tem essa magia (ou o
  //  da lista que está na tela): era daqui que ela saía de graça.
  const naLista = (t, mo) => { const lg = t && L.ligacao(t); const x = lg && (lg.t === 'f' || lg.t === 'c') ? L.limparCatalogo(t.metadata && t.metadata[L.K.CAT]).find(y => L.norm(y.n) === L.norm(mo.nome)) : null; return x ? { t, lig: lg, x } : null; };
  const daLista = mo => {
    if (orig) return naLista(toks.find(t => t.id === orig), mo);
    const l = toks.map(t => naLista(t, mo)).filter(Boolean);
    return l.find(y => listaNaTela.has(y.t.id)) || (l.length === 1 ? l[0] : null);
  };
  const l = mods.map(mo => ({ mo, d: daLista(mo) })).filter(y => !(y.d && listaNaTela.has(y.d.t.id))).slice(0, 5);
  if (!l.length) return '';
  const quem = orig ? (doVoce ? 'saindo de você' + (ligOrig ? ' (' + ligOrig.n + ')' : '') : ligOrig ? 'saindo de ' + ligOrig.n : 'saindo do token selecionado')
    : 'no meio da tela — selecione antes o token de quem lança';
  return '<div class="rapidas"><small>⚡ Rápidas <span class="apagado">· ' + esc(quem) + '</span></small><ul class="mira">'
    + l.map(({ mo, d }) => {
      if (d) return linhaDeMira({ attrs: attrsDaLista(d.lig, d.x), nome: d.x.n, custo: d.x.pm, det: L.detalhesDaMira(d.x), tom: tomDaMira(d.x), classe: d.x.s ? 'sem-pm' : '',
        nota: [orig ? '' : 'sai de ' + (d.lig.n || 'quem lança'), d.x.s ? 'faltam PM: dá para ver o tamanho, não lança' : ''].filter(Boolean).join(' · '), dica: 'Da lista de ' + (d.lig.n || 'quem lança') + ': o PM sai quando a área cair' });
      const paga = L.cobraDaRapida(mo, ligOrig);
      return linhaDeMira({ attrs: 'data-a="rapida" data-n="' + esc(mo.nome) + '"', nome: mo.nome, custo: paga ? mo.pm : 0, det: detalhesDoModelo(mo), tom: mo.chDano || mo.chCond ? 'dano' : mo.chCura || mo.chTemp ? 'cura' : '',
        dica: resumoDoModelo(mo) + ' — clique: ' + (mo.mirar === false ? 'põe direto' : 'mira e põe') + (paga ? '; o PM sai da ficha quando a área cair' : '') });
    }).join('') + '</ul></div>';
}
function htmlSugestoes() {
  if (!sug.um.length && !sug.grupos.length) return '';
  let h = '<h2>Sugestões pelo nome</h2><div class="cartao"><p class="apagado">Nada liga sozinho: confira e confirme.</p>';
  sug.um.forEach((x, i) => { h += linha('<b>' + esc(x.tokenNome) + '</b><small>→ ' + esc(x.ent.n) + (x.exato ? ' · nome igual' : ' · parecido') + '</small>', '<button class="btn btn--mini" data-a="sug" data-i="' + i + '">✓ Ligar</button>'); });
  sug.grupos.forEach((g, i) => { h += linha('<b>' + g.pares.length + ' tokens “' + esc(g.rotulo) + '”</b><small>→ ' + esc(g.pares.map(p => p.ent.n).join(', ')) + ' · da esquerda para a direita</small>', '<button class="btn btn--mini" data-a="grupo" data-i="' + i + '">✓ Ligar os ' + g.pares.length + '</button>'); });
  if (sug.um.length + sug.grupos.length > 1) h += '<div class="acoes"><button class="btn" data-a="sug-todas">✓ Ligar todas</button></div>';
  return h + '</div>';
}
function htmlListas(m, ents) {
  const selTok = umToken() ? toks.find(t => t.id === sel[0]) : null;
  let h = '<p class="apagado" style="margin-top:12px">' + (selTok ? 'Selecionado no mapa: <b>' + esc(L.nomeDoToken(selTok) || 'token') + '</b> — clique 🔗 na ficha certa.' : 'Para ligar: selecione UM token no mapa e clique 🔗 na ficha certa (ou botão direito no token → Grifos Alados).') + '</p>';
  const lin = e => {
    const t = toks.find(x => L.mesmaRef(L.ligacao(x), e));
    const dir = t
      ? '<button class="btn btn--mini" data-a="ir" data-tok="' + esc(t.id) + '" title="Ir até o token">📍</button><button class="btn btn--mini btn--perigo" data-a="desligar" data-tok="' + esc(t.id) + '" title="Desligar este token">✕</button>'
      : '<button class="btn btn--mini" data-a="ligar-sel" data-t="' + e.t + '" data-id="' + esc(e.id) + '" data-n="' + esc(e.n) + '"' + (selTok ? '' : ' disabled') + ' title="Ligar ao token selecionado no mapa">🔗 Ligar</button>'
        + '<button class="btn btn--mini" data-a="por" data-t="' + e.t + '" data-id="' + esc(e.id) + '" data-n="' + esc(e.n) + '" title="Escolher a imagem no acervo do Owlbear e pôr o token no meio da tela, já ligado">🖼 Pôr</button>';
    const conds = (e.c || []).length ? ' · ' + esc(e.c.slice(0, 3).join(', ')) : '';
    return linha('<b>' + esc(e.n) + '</b> ' + pill(e) + '<small>' + (t ? '🔗 ' + esc(L.nomeDoToken(t) || 'token') : 'sem token') + conds + '</small>', dir);
  };
  const pjs = ents.filter(e => e.t === 'f'), crs = ents.filter(e => e.t === 'c');
  h += '<h2>Personagens</h2>' + (pjs.length ? '<div class="cartao">' + pjs.map(lin).join('') + '</div>' : '<p class="apagado">Nenhuma ficha ativa nesta mesa.</p>');
  h += '<h2>Criaturas da luta</h2>' + (crs.length ? '<div class="cartao">' + crs.map(lin).join('') + '</div>' : '<p class="apagado">Nenhuma criatura no Painel de combate do Grifos.</p>');
  return h;
}
function htmlVelhas() {
  if (!velhas.length) return '';
  return '<div class="aviso">' + velhas.length + (velhas.length === 1 ? ' token está ligado' : ' tokens estão ligados') + ' a quem não está na luta agora (' + esc(velhas.map(t => L.ligacao(t).n).filter(Boolean).slice(0, 4).join(', ')) + '). <button class="btn btn--mini" data-a="limpar-velhas">Desligar</button></div>';
}
//  🎲 As últimas rolagens do Grifos (o mestre as põe na sala): a mais nova em cima
function htmlRolagens() {
  const l = L.limparRolagens(rolSala && rolSala.l);
  if (!l.length) return '';
  return '<details data-dt="rol"' + (abertos.rol ? ' open' : '') + '><summary>🎲 Rolagens do Grifos</summary><div class="cartao"><ol class="rolagens">'
    + l.slice().reverse().map(r => '<li' + (r.nat === 20 ? ' class="nat20"' : r.nat === 1 ? ' class="nat1"' : '') + '><span>' + esc(r.c || r.a || 'alguém')
      + (r.p ? ' <small>' + esc(r.p) + '</small>' : '') + '</span><b>' + (r.t != null ? esc(String(r.t).replace('.', ',')) : '—') + (r.nat === 20 ? ' ✨' : r.nat === 1 ? ' 💀' : '') + '</b></li>').join('')
    + '</ol></div></details>';
}
function caixa(atr, k, marcado, txt, dica) {
  return '<label class="troca"><input type="checkbox" ' + atr + '="' + k + '"' + (marcado ? ' checked' : '') + '><span>' + txt + (dica ? '<br><small>' + dica + '</small>' : '') + '</span></label>';
}
function htmlOpcoes() {
  const p = prefs('GM');
  return '<details data-dt="opcoes"' + (abertos.opcoes ? ' open' : '') + '><summary>Opções</summary><div class="cartao">'
    + '<small>Só para você</small>'
    + caixa('data-pref', 'seguir', p.seguir, 'A câmera vai até quem está na vez')
    + caixa('data-pref', 'avisar', p.avisar, 'Avisar quando muda a vez')
    + caixa('data-pref', 'avisarRol', p.avisarRol, 'Avisar as rolagens do Grifos e as áreas postas')
    + caixa('data-pref', 'pausa', p.pausa, '⏸ Pausar os desenhos no mapa', 'Tira auréola, alcance e rótulos. Use antes de desligar a extensão na sala: o que ela desenhou fica travado na cena.')
    + '<small>No mapa</small>'
    + caixa('data-opc', 'alcance', opc.alcance, 'Alcance de deslocamento de quem está na vez', 'Pela grade e pela métrica da cena (a mesma da régua), com as condições e os ⚡ de deslocamento')
    + caixa('data-opc', 'alcance2', opc.alcance2, 'E o dobro, mais apagado (andar duas vezes)')
    + caixa('data-opc', 'pm', opc.pm, 'PM no seu rótulo dos personagens')
    + '<small>O que os jogadores veem</small>'
    + caixa('data-opc', 'aureola', opc.aureola, 'A auréola amarela de quem está na vez')
    + caixa('data-opc', 'alcanceJog', opc.alcanceJog, 'O alcance quando é a vez de um personagem')
    + caixa('data-opc', 'condJog', opc.condJog, 'As condições aparentes (Caído, Agarrado…)', 'Sem número nenhum')
    + caixa('data-opc', 'resultado', opc.resultado, 'Quem lançou a área vê o resultado quando você aplica', 'Quem passou ou falhou no teste, o dano e a condição em cada um — sem PV, sem o número do teste, e sem quem está escondido')
    + '<small>No Grifos</small>'
    + caixa('data-opc', 'log', opc.log, 'O resultado da área aplicada vai para o log de rolagens', 'Uma linha com quem passou ou falhou, o dano e a condição — para quem não está olhando o mapa. A área escondida não vai.')
    + caixa('data-opc', 'duracao', opc.duracao, 'A área com duração sai do mapa sozinha quando acaba', 'Rodadas contadas pela iniciativa; cena e sustentada saem no fim do combate; a sustentada sai também quando quem lançou larga na ficha')
    + '<p class="apagado">PV nunca: nem de criatura, nem dos outros personagens. As rolagens do Grifos que aparecem aqui são as que já estão no log da mesa.</p></div></details>';
}
function rodape() {
  if (!st || !st.cod) return '';
  return '<details data-dt="codigo"' + (abertos.codigo ? ' open' : '') + '><summary>Código da mesa</summary><p>Ligado à sala <b>' + esc(st.cod.sala) + '</b> do Grifos, só neste navegador.</p>'
    + '<div class="acoes"><button class="btn" data-a="trocar-cod">Colar outro código</button><button class="btn btn--perigo" data-a="esquecer">Esquecer neste navegador</button></div></details>';
}
//  🙋 VOCÊ: qual ficha é a de quem joga neste aparelho (uma vez por sala)
function candidatoVoce() {
  const daFicha = t => { const l = t && L.ligacao(t); return l && l.t === 'f' ? l : null; };
  if (umToken()) { const l = daFicha(toks.find(t => t.id === sel[0])); if (l) return l; }
  //  sem seleção: o único personagem ligado que ESTE jogador pôs no mapa
  const meus = toks.filter(t => daFicha(t) && meuId && t.createdUserId === meuId);
  return meus.length === 1 ? daFicha(meus[0]) : null;
}
function htmlVoce() {
  const eu = voce();
  if (eu) {
    const t = L.tokenDe(eu, toks);
    return '<div class="voce"><span>🙋 Você: <b>' + esc(eu.n || 'sua ficha') + '</b>' + (t ? '' : ' <small>(sem token no mapa)</small>') + '</span><span class="acoes">'
      + (t ? '<button class="btn btn--mini" data-a="ir" data-tok="' + esc(t.id) + '" title="Ir até você">📍</button>' : '')
      + '<button class="btn btn--mini" data-a="nao-sou-eu" title="Este aparelho não é de ' + esc(eu.n || 'quem está guardado') + ': esquecer">Trocar</button></span></div>';
  }
  const c = candidatoVoce();
  if (c) return '<div class="voce voce--sug"><span>🙋 <b>' + esc(c.n) + '</b> é você?</span>'
    + '<button class="btn btn--mini btn--cheio" data-a="sou-eu" data-id="' + esc(c.id) + '" data-n="' + esc(c.n) + '" title="Uma vez só: a área sai do seu token sem selecionar, a magia que a sua ficha mandar mira aqui sozinha, e a sua vez avisa diferente">Sou eu</button></div>';
  return '<p class="apagado voce-dica">🙋 Selecione o seu token e diga que é você: a área sai dele sozinha, e a magia mandada pela ficha do Grifos mira aqui.</p>';
}
//  ✔ o resultado da última área que este aparelho pôs (o mestre aplicou)
function htmlResultado() {
  if (!resultado || Date.now() - resultado.em > 1800000) return '';
  return '<div class="cartao cartao--feito"><div class="topo"><b>✔ ' + esc(resultado.nome) + ' — o mestre aplicou</b><button class="btn btn--mini" data-a="resultado-fechar" title="Fechar">✕</button></div>'
    + '<ul class="feito">' + resultado.itens.map(x => '<li>' + esc(L.linhaDoResultado(x, resultado)) + '</li>').join('') + '</ul></div>';
}
function htmlJogador() {
  const p = prefs('PLAYER'), eu = voce();
  let h = '<h1>🦅 Grifos Alados</h1>' + htmlVersao() + htmlVoce() + htmlResultado();
  if (vezJog && !vezJog.n && Array.isArray(vezJog.ordem) && vezJog.ordem.length) {
    const esp = Array.isArray(vezJog.esp) ? vezJog.esp : [];
    h += '<div class="cartao cartao--vez"><p><b>⚔ Combate! Rolem a Iniciativa na ficha do Grifos</b></p>'
      + (esp.length ? '<p>Falta: <b>' + esc(esp.join(', ')) + '</b></p>' : '')
      + '<p class="apagado">O número vai sozinho para o mestre; a vez começa com quem tirou mais.</p></div>';
  } else if (vezJog && vezJog.n) {
    //  ⚔ a vez é DELE: em destaque, com o atalho para o próprio token
    if (L.ehMinhaVez(vezJog, eu)) {
      const t = L.tokenDe(eu, toks);
      h += '<div class="cartao cartao--minha-vez"><b>⚔ É a sua vez, ' + esc(eu.n || vezJog.n) + '!</b>'
        + (t ? ' <button class="btn btn--mini" data-a="ir" data-tok="' + esc(t.id) + '" title="Ir até você">📍</button>' : '')
        + htmlMagiasDaFicha(t) + '</div>';
    }
    h += '<h2>⚔ Iniciativa · rodada ' + (vezJog.r || 1) + '</h2><ol class="ordem">'
      + (vezJog.ordem || []).map(l => '<li class="' + (l.vez ? 'agora' : '') + (l.morto ? ' morto' : '') + (eu && l.f === eu.id ? ' eu' : '') + '">' + esc(l.n) + (eu && l.f === eu.id ? ' <small>(você)</small>' : '')
        //  🩸 o estado aparente da criatura (sem número), quando o mestre mostra
        + (typeof l.e === 'string' && l.e && !l.morto ? ' <small class="est est--' + esc(L.classeDaEstimativa(l.e)) + '">' + esc(l.e) + '</small>' : '') + '</li>').join('') + '</ol>';
    if (vezJog.tok) h += '<div class="acoes"><button class="btn" data-a="ir" data-tok="' + esc(vezJog.tok) + '">📍 Ir até quem está na vez</button></div>';
  } else h += '<p class="apagado">Sem combate agora.</p>';
  h += htmlRolagens();
  h += '<h2>✨ Suas áreas</h2>';
  //  ✨ fora do combate a lista fica aqui (no combate, só na vez dele: lá em cima)
  if (!(vezJog && (vezJog.n || (Array.isArray(vezJog.ordem) && vezJog.ordem.length)))) h += htmlMagiasDaFicha(meuTok());
  if (minhas.length) {
    h += '<div class="cartao">' + minhas.map(a => linha('<b>✨ ' + esc(a.nome) + '</b><small>' + textoDaArea(a) + '</small>' + (a.hora ? '<small>' + esc(L.resumoDaHora(a.hora, a.rolado)) + '</small>' : ''),
      '<button class="btn btn--mini" data-a="area-ir" data-id="' + esc(a.id) + '" title="Ir até a área">📍</button>'
      + '<button class="btn btn--mini" data-a="area-mirar" data-id="' + esc(a.id) + '" title="Mirar de novo com o mouse">🎯</button>'
      + '<button class="btn btn--mini btn--perigo" data-a="area-tirar" data-id="' + esc(a.id) + '" title="Tirar a área do mapa">🗑</button>')).join('') + '</div>';
  }
  h += htmlFormArea(false, null);
  h += '<h2>Para você</h2><div class="cartao">'
    + caixa('data-pref', 'seguir', p.seguir, 'A câmera vai até quem está na vez')
    + caixa('data-pref', 'avisar', p.avisar, 'Avisar quando muda a vez')
    + caixa('data-pref', 'avisarRol', p.avisarRol, 'Avisar as rolagens do Grifos e as áreas postas')
    + '</div><p class="apagado">PV e condições ficam com o mestre.</p>';
  return h;
}

// ── O FORMULÁRIO: o que se digita, o modelo pelo nome ────────────────
const CAMPOS_MODELO = ['forma', 'm', 'cor', 'chDano', 'chCura', 'chTemp', 'chCond', 'chMod', 'dano', 'tipo', 'cura', 'temp', 'cond', 'teste', 'cd', 'passou', 'quem', 'ma', 'mi', 'alc', 'bonus', 'contra', 'lado', 'presa', 'mirar', 'alcance', 'n', 'du', 'pm', 'fp', 'ft'];
function modeloDoForm() { const o = { nome: fa.nome.trim() }; CAMPOS_MODELO.forEach(k => { o[k] = fa[k]; }); return o; }
function aplicarModelo(nome) {
  const mo = modelos().find(x => L.norm(x.nome) === L.norm(nome));
  if (!mo) return false;
  Object.assign(fa, { pm: 0, fp: '', ft: 'f', cobrar: true });   // o custo da magia de antes não passa para esta
  CAMPOS_MODELO.forEach(k => { if (mo[k] !== undefined && typeof mo[k] === typeof FA_PADRAO[k]) fa[k] = mo[k]; });
  fa.nome = mo.nome;
  fa.efeito = fa.chMod ? 'novo' : '';
  quemAuto = false; bonusAuto = !fa.bonus; contraAuto = !fa.contra;
  return true;
}
//  ± o texto da ficha acompanha o número (até a pessoa escrever o dela)
function textosAuto() {
  if (bonusAuto) fa.bonus = L.textoDoMod({ v: fa.ma, alc: fa.alc });
  if (contraAuto) fa.contra = L.textoDoMod({ v: fa.mi, alc: fa.alc });
  const b = $('fa-bonus'), c = $('fa-contra');
  if (b && b !== document.activeElement) b.value = fa.bonus;
  if (c && c !== document.activeElement) c.value = fa.contra;
}
function digitar(ev) {
  const i = ev.target;
  if (!i || !i.dataset) return;
  if (i.dataset.fa && i.type !== 'checkbox' && i.tagName === 'INPUT') {
    digitouEm = Date.now();
    const k = i.dataset.fa;
    fa[k] = i.value;
    if (k === 'bonus') bonusAuto = !i.value.trim();
    if (k === 'contra') contraAuto = !i.value.trim();
    if (k === 'ma' || k === 'mi') textosAuto();
    //  o "12 m de ponta a ponta" acompanha o que se digita (sem redesenhar)
    if (k === 'm' || k === 'n') { const d = $('fa-dica'); if (d) d.textContent = dicaTamanho(); }
    //  escolheu um nome da lista: o resto se preenche
    if (k === 'nome' && (!ev.inputType || ev.inputType === 'insertReplacementText') && aplicarModelo(i.value)) { digitouEm = 0; render(); }
    return;
  }
  if (i.dataset.resDano) {
    digitouEm = Date.now();
    const r = lerRes(i.dataset.id);
    r.dano = r.dano || {};
    r.dano[i.dataset.resDano] = i.value;
    gravarRes(i.dataset.id, r);
  }
}

// ── AÇÕES ────────────────────────────────────────────────────────────
function dizer(txt, bom = true) { const r = $('retorno'); r.textContent = txt; r.className = 'retorno ' + (bom ? 'ok' : 'ruim'); clearTimeout(r._t); r._t = setTimeout(() => { r.textContent = ''; }, 6000); }
function trocarChip(k) {
  fa[k] = !fa[k];
  //  "em quem" acompanha: dano e condição pegam todos; só cura/PV temporário, os aliados
  if (quemAuto) fa.quem = fa.chDano || fa.chCond ? 'todos' : fa.chCura || fa.chTemp ? 'aliados' : 'todos';
  if (k === 'chMod') { if (fa.chMod && !fa.efeito) fa.efeito = 'novo'; if (!fa.chMod && fa.efeito === 'novo') fa.efeito = ''; textosAuto(); }
  if (!fa.chDano && !fa.chCond) fa.teste = '';
  render();
}
async function clicar(ev) {
  const ch = ev.target.closest('button[data-chip]');
  if (ch) { ev.preventDefault(); return trocarChip(ch.dataset.chip); }
  const b = ev.target.closest('button[data-a]');
  if (!b || b.disabled) return;
  const a = b.dataset.a;
  try {
    if (a === 'ir') return await irAte(b.dataset.tok);
    //  🎯 (16/12/2026, ideia 57) o alvo da criatura escolhido na listinha do card; de novo tira
    if (a === 'cr-alvo') {
      const at = b.dataset.at || '', x = alvoDoCard[at];
      if (!at) return;
      if (x && x.t === b.dataset.t && x.id === b.dataset.id) delete alvoDoCard[at];
      else alvoDoCard[at] = { t: b.dataset.t === 'f' ? 'f' : 'c', id: String(b.dataset.id || ''), n: String(b.dataset.n || '').slice(0, 60) };
      return render();
    }
    if (a === 'versao-fechar') { versaoFechada = versaoNova ? versaoNova.v : ''; return render(); }
    if (a === 'passar') { await pedir(st, { tipo: 'passar' }); return dizer('▶ Pedido enviado ao Grifos'); }
    if (a === 'montar') { await pedir(st, { tipo: 'montar' }); return dizer('⚔ Pedido enviado: o Grifos monta a iniciativa e espera os jogadores rolarem'); }
    if (a === 'ligar-sel') {
      if (!umToken()) return dizer('Selecione UM token no mapa.', false);
      await ligar([{ token: sel[0], ent: { t: b.dataset.t, id: b.dataset.id, n: b.dataset.n } }]);
      return dizer('🔗 Ligado a ' + b.dataset.n);
    }
    if (a === 'desligar') { await ligar([{ token: b.dataset.tok, ent: null }]); return dizer('Token desligado'); }
    if (a === 'por') {
      const t = await porToken({ t: b.dataset.t, id: b.dataset.id, n: b.dataset.n });
      return t ? dizer('🖼 ' + b.dataset.n + ' no mapa, já ligado') : dizer('Nenhuma imagem escolhida.', false);
    }
    if (a === 'sug') { const x = sug.um[+b.dataset.i]; if (x) { await ligar([{ token: x.token, ent: x.ent }]); dizer('🔗 ' + x.tokenNome + ' → ' + x.ent.n); } return; }
    if (a === 'grupo') { const g = sug.grupos[+b.dataset.i]; if (g) { await ligar(g.pares); dizer('🔗 ' + g.pares.length + ' tokens ligados'); } return; }
    if (a === 'sug-todas') { const pares = sug.um.map(x => ({ token: x.token, ent: x.ent })).concat(...sug.grupos.map(g => g.pares)); await ligar(pares); return dizer('🔗 ' + pares.length + ' tokens ligados'); }
    if (a === 'limpar-velhas') { await ligar(velhas.map(t => ({ token: t.id, ent: null }))); return dizer('Ligações antigas desfeitas'); }
    if (a === 'trocar-cod' || a === 'esquecer') { esquecerCodigo(); ligarSessao(); return; }
    if (a === 'area-ir') return await irAte(b.dataset.id, 6);
    if (a === 'area-mirar') return mirarArea(b.dataset.id);
    if (a === 'mira-cancelar') return pararMira();
    if (a === 'mira-pronto') return OBR.broadcast.sendMessage(L.ID + '/mira-pronto', {}, { destination: 'LOCAL' }).catch(() => {});
    if (a === 'mira-trocar') return OBR.broadcast.sendMessage(L.ID + '/mira-trocar', {}, { destination: 'LOCAL' }).catch(() => {});
    //  🙋 você
    if (a === 'sou-eu') {
      const v = guardarVoce({ t: 'f', id: b.dataset.id, n: b.dataset.n });
      render();
      return v ? dizer('🙋 Pronto: ' + (v.n || 'esta ficha') + ' é você neste aparelho. A área sai do seu token, e a magia da ficha mira aqui sozinha.') : dizer('Não deu para guardar.', false);
    }
    if (a === 'nao-sou-eu') { guardarVoce(null); render(); return dizer('🙋 Esquecido: selecione o seu token e diga que é você.'); }
    if (a === 'resultado-fechar') { guardarResultado(null); resultado = null; return render(); }
    //  🎯 a magia que uma ficha mandou: o fundo mira (e o jogador sem 🙋 aprende quem é)
    if (a === 'pedido-ficha') {
      const r = L.limparRolagens(rolSala && rolSala.l).find(x => x.id === b.dataset.id);
      if (!r || !r.ar) { render(); return dizer('Esse pedido já saiu da lista — mande de novo pela ficha.', false); }
      if (papel !== 'GM' && !voce() && r.f) {
        const v = guardarVoce({ t: 'f', id: r.f, n: r.ar.q || '' });
        if (v) dizer('🙋 ' + (v.n || 'Esta ficha') + ' é você neste aparelho: a próxima magia da ficha já começa a mira sozinha.');
      }
      OBR.broadcast.sendMessage(L.ID + '/mirar-pedido', { id: r.id }, { destination: 'LOCAL' }).catch(() => {});
      return render();
    }
    //  ✨ a lista da vez: o fundo mira a magia da ficha (o PM só sai quando a área cair)
    if (a === 'magia-ficha') {
      const rq = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), pedido = 'f' + rq;
      esperaLista = pedido; clearTimeout(vigiaLista);
      vigiaLista = setTimeout(() => { if (esperaLista === pedido) { esperaLista = ''; dizer('A mira não começou: recarregue a sala (F5) e tente de novo.', false); } }, 4000);
      OBR.broadcast.sendMessage(L.ID + '/mirar-magia', { f: b.dataset.f, t: b.dataset.t === 'c' ? 'c' : 'f', i: b.dataset.i, rq }, { destination: 'LOCAL' }).catch(() => {});
      return dizer(b.dataset.s ? '🔍 Só para ver ' + (b.dataset.n || 'a magia') + ': faltam PM na ficha — aponte para ver o tamanho e quem pega; o clique não lança. Esc sai.'
        : '🎯 Aponte no mapa e clique para lançar ' + (b.dataset.n || 'a magia') + ' — Esc desiste sem gastar PM');
    }
    //  🐉 a ficha da criatura: o Grifos rola (e o log da mesa mostra)
    if (a === 'cr-rolar') {
      const p = { tipo: 'rolar', alvo: { t: 'c', id: b.dataset.id, n: String(b.dataset.n || '').slice(0, 60) }, rk: b.dataset.k };
      if (b.dataset.k === 'teste') p.rs = b.dataset.s; else p.ri = Number(b.dataset.i) || 0;
      if (b.dataset.ct) p.ct = b.dataset.ct;
      //  🐾 (59) o 💥 do capanga com alvo também aplica (ele não rola ataque)
      if (b.dataset.ct && b.dataset.ap === '1' && (b.dataset.k === 'atq' || b.dataset.k === 'dano')) p.ap = true;
      //  🧱 (ideia 21) a cobertura do alvo: a leve soma +5 na Defesa lá no Grifos
      if (b.dataset.ct && b.dataset.k === 'atq' && (b.dataset.cob === 'l' || b.dataset.cob === 't')) p.cob = b.dataset.cob;
      //  (regras do banco sem o `cob` ainda: vai sem ele)
      try { await pedir(st, p); } catch (e) { if (!p.cob) throw e; delete p.cob; await pedir(st, p); }
      abertos.rol = true;
      return dizer(p.ap ? (p.rk === 'dano' ? '💥 Pedido enviado: o Grifos rola o dano e manda ao alvo — veja em 🎲 Rolagens' : '⚔ Pedido enviado: se acertar, o Grifos rola o dano e manda ao alvo — veja em 🎲 Rolagens')
        : '🎲 Pedido enviado: o Grifos rola e o resultado aparece em 🎲 Rolagens');
    }
    if (a === 'cr-pm') {
      const pm = Number(b.dataset.pm) || 0;
      if (!pm) return;
      await pedir(st, { tipo: 'gasto', alvo: { t: 'c', id: b.dataset.id, n: String(b.dataset.n || '').slice(0, 60) }, valor: pm, nome: String(b.dataset.h || 'habilidade').slice(0, 60) });
      return dizer('🔥 ' + pm + ' PM: pedido enviado ao card de ' + (b.dataset.n || 'a criatura'));
    }
    //  ⟳ (12/12/2026, ideia 51) marcar o uso / recarregar a habilidade, no card do Grifos
    if (a === 'cr-uso' || a === 'cr-recarregar') {
      const p = { tipo: 'gasto', valor: 0, nome: String(b.dataset.h || 'habilidade').slice(0, 60), alvo: { t: 'c', id: b.dataset.id, n: String(b.dataset.n || '').slice(0, 60) } };
      if (a === 'cr-recarregar') p.tirar = true;
      b.disabled = true;
      await pedir(st, p);
      return dizer((a === 'cr-uso' ? '✓ ' : '⟳ ') + p.nome + ': pedido enviado ao card de ' + (b.dataset.n || 'a criatura'));
    }
    if (a === 'rapida') {
      if (!aplicarModelo(b.dataset.n || '')) { render(); return dizer('Esse modelo não existe mais.', false); }
      digitouEm = 0;
      return await porArea();
    }
    if (a === 'area-sel') {
      const ar = areas.find(x => x.id === b.dataset.id);
      const ids = ar ? ar.dentro.map(x => x.token).filter(Boolean) : [];
      if (!ids.length) return dizer('Ninguém dentro desta área.', false);
      await OBR.player.select(ids, true);
      return dizer('👥 ' + ids.length + ' selecionado' + (ids.length === 1 ? '' : 's') + ': botão direito num deles → Grifos Alados');
    }
    if (a === 'area-tirar') {
      const ar = areas.find(x => x.id === b.dataset.id) || minhas.find(x => x.id === b.dataset.id);
      if (ar && papel === 'GM') { await tirarDoMapa(ar); esquecerRes(ar.id); return dizer('🗑 ' + ar.nome + ' saiu do mapa' + (ar.nasce && ar.efeito ? ' e foi encerrada no Grifos' : '')); }
      await tirarArea(b.dataset.id);
      return dizer('🗑 Área tirada do mapa');
    }
    if (a === 'modelo-esquecer') { esquecerModelo(fa.nome); render(); return dizer('Esquecido: ' + fa.nome.trim()); }
    if (a === 'ultimo-fechar') { ultimo = null; return render(); }
    //  ⚡ o resolver
    const ar = b.dataset.id ? areas.find(x => x.id === b.dataset.id) : null;
    if (a.startsWith('res-') && (!ar || !ar.hora)) return dizer('Essa área não está mais no mapa.', false);
    if (a === 'res-rolar' || a === 'res-rolar-todas') {
      const r = lerRes(ar.id);
      const ks = a === 'res-rolar' ? [b.dataset.k] : linhasDoResolver(ar, st && st.mesa, r).filter(x => x.marc && x.x.t === 'c' && !x.rol).map(x => x.k);
      ks.forEach(k => rolarCriatura(ar, r, k));
      gravarRes(ar.id, r); return render();
    }
    if (a === 'res-virar') {
      const r = lerRes(ar.id), x = r.rol && r.rol[b.dataset.k];
      if (x) { x.passou = !x.passou; gravarRes(ar.id, r); }
      return render();
    }
    if (a === 'res-aplicar') { b.disabled = true; return await aplicarArea(ar); }
    if (a === 'res-adiar') { await marcarResolvida(ar.id); esquecerRes(ar.id); return dizer('O efeito de ' + ar.nome + ' ficou de fora'); }
  } catch (e) { dizer('Não deu: ' + ((e && e.message) || e), false); }
}
async function mudar(ev) {
  const i = ev.target;
  if (i.dataset.fa) {
    const k = i.dataset.fa;
    fa[k] = i.type === 'checkbox' ? i.checked : i.value;
    if (k === 'quem') quemAuto = false;
    if (k === 'alc') textosAuto();
    if (k === 'teste' && fa.teste && !fa.cd) fa.cd = '';
    //  O campo de TEXTO solta o `change` quando perde o foco — quase sempre porque
    //  a pessoa está apertando outra coisa. O que ela digitou já foi guardado
    //  (input); redesenhar aqui só atrapalhava: trocava o botão no meio do clique
    //  e fechava a lista que abria. Só o nome escolhido na lista preenche o resto.
    if (ehTexto(i)) { if (k === 'nome' && aplicarModelo(i.value)) { digitouEm = 0; render(); } return; }
    digitouEm = 0;
    if (i.tagName === 'SELECT') escolhendoEm = 0;   // escolheu: redesenha já
    return render();
  }
  if (i.dataset.resMarc) {
    const r = lerRes(i.dataset.id);
    r.marc = r.marc || {};
    r.marc[i.dataset.resMarc] = i.checked;
    gravarRes(i.dataset.id, r);
    return render();
  }
  if (i.dataset.resTirar) { const r = lerRes(i.dataset.resTirar); r.tirar = i.checked; gravarRes(i.dataset.resTirar, r); return; }
  if (i.dataset.pref) { const p = prefs(papel); p[i.dataset.pref] = i.checked; gravarPrefs(p); return; }
  if (i.dataset.opc && papel === 'GM') { await OBR.room.setMetadata({ [L.K.OPC]: Object.assign({}, opc, { [i.dataset.opc]: i.checked }) }); }
}
//  O que a área faz NA HORA, dos botões ligados
function horaDoForm() {
  return L.limparHora({
    dano: fa.chDano ? fa.dano : '', tipo: fa.tipo, cura: fa.chCura ? fa.cura : '', temp: fa.chTemp ? fa.temp : 0, cond: fa.chCond ? fa.cond : '',
    teste: fa.chDano || fa.chCond ? fa.teste : '', cd: fa.cd, passou: fa.passou, quem: fa.quem,
  });
}
async function porArea() {
  const mestre = papel === 'GM';
  const efs = (mestre && st && st.mesa && st.mesa.efeitos) || {};
  const metros = parseFloat(String(fa.m).replace(',', '.'));
  if (!(metros > 0 && metros <= 300)) return dizer('Escreva o tamanho em metros (ex.: 9 ou 4,5).', false);
  const nome = fa.nome.trim() || (fa.efeito && efs[fa.efeito] ? efs[fa.efeito].n : '');
  if (!nome) return dizer('Dê um nome à área (ex.: Sopro).', false);
  if (fa.chDano && !L.exprDado(fa.dano)) return dizer('O dano é um número ou dados (ex.: 6d12 ou 2d8+4).', false);
  if (fa.chCura && !L.exprDado(fa.cura)) return dizer('A cura é um número ou dados (ex.: 2d8+4).', false);
  if (fa.chTemp && !(parseInt(fa.temp, 10) > 0)) return dizer('Quantos PV temporários? (ex.: 10)', false);
  if (fa.chCond && !String(fa.cond).trim()) return dizer('Qual condição? (ex.: Caído)', false);
  if ((fa.chDano || fa.chCond) && fa.teste && !(parseInt(fa.cd, 10) >= 1 && parseInt(fa.cd, 10) <= 99)) return dizer('Escreva a CD do teste (ex.: 18) — é a de quem lançou.', false);
  const ma = fa.chMod ? L.limparMod({ v: fa.ma, alc: fa.alc }) : null, mi = fa.chMod ? L.limparMod({ v: fa.mi, alc: fa.alc }) : null;
  const efeito = mestre ? fa.efeito : fa.chMod ? 'novo' : '';
  if (efeito === 'novo' && !ma && !mi && !String(fa.bonus).trim() && !String(fa.contra).trim()) return dizer('Escreva o ± dos aliados ou dos inimigos (ex.: +2), ou desligue o "± Enquanto dentro".', false);
  const hora = horaDoForm();
  if (!hora && efeito === '' && !mestre) return dizer('Escolha o que a área faz (💥, ✚, 🛡, 🌀 ou ±).', false);
  //  de onde sai: o selecionado ou o 🙋 você
  const noToken = origemDaArea();
  const alcance = andaSozinha() && Object.prototype.hasOwnProperty.call(L.ALCANCES_AREA, fa.alcance) ? fa.alcance : '';
  if (alcance === 'pessoal' && !noToken) return dizer('Alcance pessoal: a área nasce em quem lança — selecione o token dele' + (mestre ? '' : ' (ou diga quem é você)') + '.', false);
  if (!mestre && !(await podePorArea())) return dizer('O mestre não deixou os jogadores desenharem nesta sala (permissão de desenho do Owlbear).', false);
  const tSel = noToken ? toks.find(t => t.id === noToken) : null, lig = tSel ? L.ligacao(tSel) : null;
  let de = lig && lig.n ? lig.n : '';
  if (!de && !mestre) { try { de = String(await OBR.player.getName()).slice(0, 40); } catch (e) {} }
  const visivel = mestre ? !fa.escondida : true;
  const cfg = { nome, forma: fa.forma, metros, cor: fa.cor, efeito, lado: fa.lado, bonus: fa.bonus, contra: fa.contra,
    ma, mi, hora, de, noToken, presa: fa.presa, visivel, alcance,
    n: L.quantasPecas(fa.forma, fa.n), du: L.limparDuracao(fa.du) };
  //  🔥 a magia da ficha repetida pela Rápida paga como a da lista: o PM sai quando
  //  a área cai (o `rq` é o elo da sustentada com a linha ✋ da ficha)
  if (fa.cobrar && L.cobraDaRapida(fa, lig)) Object.assign(cfg, { pm: fa.pm, fp: fa.fp, ft: fa.ft, rq: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) });
  //  🎯 (02/12/2026, pedido dele) MIRAR ANTES DE PÔR: o fundo mostra a prévia
  //  tracejada seguindo o mouse e, no clique, põe a área já virada (só aí os
  //  dados rolam). A aura PRESA ao token não anda: essa vai direto.
  if (vaiMirar()) {
    const pedido = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    mirando = { pedido, nome, modelo: modeloDoForm(), ok: false };
    const aindaEsta = () => mirando && mirando.pedido === pedido;
    //  o fundo responde na hora; calado, ele não está rodando
    clearTimeout(vigiaMira);
    vigiaMira = setTimeout(() => {
      if (!aindaEsta() || mirando.ok) return;
      mirando = null; render();
      dizer('A mira não começou: recarregue a sala (F5) e tente de novo — ou desligue o 🎯 para pôr direto.', false);
    }, 3000);
    dizer('🎯 Aponte no mapa e clique para pôr ' + nome + ' — Esc cancela');
    render();
    try { await mirarNovaArea(cfg, pedido); }
    catch (e) { if (aindaEsta()) { mirando = null; clearTimeout(vigiaMira); render(); dizer('Não deu: ' + ((e && e.message) || e), false); } }
    return;
  }
  try {
    const r = await porAreaNoMapa(cfg);
    concluirArea(r.dados.nome, r.resumo, r.dados.nasce, modeloDoForm());
  } catch (e) { dizer('Não deu: ' + ((e && e.message) || e), false); }
}
//  A área nasceu: guarda o modelo, conta o que rolou e o formulário volta LIMPO
//  (antes o nome velho ficava e o novo grudava nele: "SoproBola de Fogo").
//  Repetir é escolher o nome na lista do campo. Ficam só as escolhas de
//  jeito: no token, mirar e o lado.
function concluirArea(nome, resumo, nasce, modelo) {
  if (modelo) guardarModelo(modelo);
  dizer('✨ ' + nome + ' no mapa' + (resumo ? ' — ' + resumo : '') + (nasce ? ' · o 🔆 nasce no Grifos' : ''));
  const fica = { noToken: fa.noToken, mirar: fa.mirar, lado: fa.lado };
  Object.assign(fa, FA_PADRAO, fica);
  quemAuto = true; bonusAuto = true; contraAuto = true;
  abertos.novaArea = false;
  digitouEm = 0;
  render();
}
//  O fundo respondeu sobre a mira: começou, pôs, cancelou ou não deu
function respostaDaMira(d) {
  if (!d || !d.pedido) return;
  if (d.pedido === esperaLista) { esperaLista = ''; clearTimeout(vigiaLista); }
  const deFicha = String(d.pedido).charAt(0) === 'f';
  //  🎯 uma mira que o FUNDO começou (a magia mandada pela ficha): o painel mostra
  //  o aviso e o ✕ Cancelar, sem mexer no formulário
  //  🧩 quantas peças já marcou e ⇄ a outra forma (vêm a cada clique e a cada troca)
  const pecas = d.pecas && typeof d.pecas === 'object' ? { feitas: Math.max(0, Number(d.pecas.feitas) || 0), total: Math.max(1, Number(d.pecas.total) || 1), cubos: !!d.pecas.cubos } : null;
  const alt = typeof d.alt === 'string' ? d.alt.slice(0, 60) : '';
  if (d.mirando && deFicha && (!mirando || mirando.pedido !== d.pedido)) {
    mirando = { pedido: d.pedido, nome: String(d.nome || 'a magia').slice(0, 60), modelo: null, ok: true, deFora: true, pecas, alt, soVer: !!d.soVer };
    clearTimeout(vigiaMira); render(); return;
  }
  if (d.mirando && mirando && mirando.pedido === d.pedido) {
    const mudou = JSON.stringify([mirando.pecas || null, mirando.alt || '']) !== JSON.stringify([pecas, alt]);
    Object.assign(mirando, { ok: true, pecas, alt });
    if (mudou) render();
    return;
  }
  if (!mirando || d.pedido !== mirando.pedido) {
    //  a da ficha que terminou sem o painel ter visto começar: só conta
    if (deFicha && d.ok) dizer('✨ ' + String(d.nome || 'Área') + ' no mapa' + (d.resumo ? ' — ' + d.resumo : ''));
    else if (deFicha && d.soVer) dizer('🔍 ' + String(d.nome || 'A magia') + ': era só para ver (faltam PM na ficha) — nada foi posto nem gasto.');
    else if (deFicha && d.erro) dizer('🎯 Não deu: ' + d.erro, false);
    return;
  }
  if (d.recebido || d.mirando) { mirando.ok = true; return; }
  const mo = mirando.modelo, deFora = mirando.deFora;
  mirando = null; clearTimeout(vigiaMira);
  if (d.ok && deFora) { render(); return dizer('✨ ' + String(d.nome || '') + ' no mapa' + (d.resumo ? ' — ' + d.resumo : '')); }
  if (d.soVer) { render(); return dizer('🔍 ' + String(d.nome || 'A magia') + ': era só para ver (faltam PM na ficha) — nada foi posto nem gasto.'); }
  if (d.ok) return concluirArea(String(d.nome || ''), String(d.resumo || ''), !!d.nasce, mo);
  render();
  dizer(d.cancelada ? '🎯 Cancelado: nada foi posto' + (deFora ? ' (o botão 🎯 da magia fica aqui para mirar de novo).' : ' (o formulário ficou como estava).') : 'Não deu: ' + (d.erro || 'a área não foi posta'), !!d.cancelada);
}
function pararMira() {
  if (!mirando) return;
  mirando = null; clearTimeout(vigiaMira);
  cancelarMira();
  render();
  dizer('🎯 Cancelado: nada foi posto (o formulário ficou como estava).');
}
function enviar(ev) {
  ev.preventDefault();
  if (ev.target.id === 'f-area') return porArea();
  if (ev.target.id !== 'f-cod') return;
  const c = guardarCodigo($('cod').value);
  if (!c) return dizer('Esse não é um código da mesa. Ele tem a forma sala.código — copie de novo no Grifos.', false);
  ligarSessao();
  dizer('Ligado à sala ' + c.sala);
}
