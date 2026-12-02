// ═══════════════════════════════════════════════════════════════════
//  OWLBEAR/PAINEL.JS — o escudo dourado no canto de cima do Owlbear.
//  MESTRE: ligar a sala à mesa (o código), de quem é a vez (ir até,
//  passar), as ligações token ↔ ficha/criatura com as sugestões pelo nome,
//  e o que os jogadores veem.
//  JOGADOR: a ordem da iniciativa (só nomes) e a câmera/aviso dele.
// ═══════════════════════════════════════════════════════════════════
import { OBR, L, sessao, prefs, gravarPrefs, guardarCodigo, esquecerCodigo, codigoDaSala, pedir, tokens, ligar, porToken, irAte, aplicarTema, esc, criarArea, tirarArea } from './sessao.js';

const $ = id => document.getElementById(id);
let papel = 'PLAYER', s = null, st = null, toks = [], sel = [], opc = L.opcoes(), vezJog = null;
//  o que está aberto (opções, código) sobrevive ao redesenho do painel
const abertos = { opcoes: false, codigo: false, novaArea: false };
//  ✨ as áreas no mapa (o fundo conta quem está dentro e manda) e o formulário
//  da área nova — guardado aqui, para o redesenho não apagar o que se digitou
let areas = [];
const fa = { nome: '', forma: 'circulo', m: '9', cor: 'ouro', efeito: 'novo', bonus: '', contra: '', lado: 'pj', noToken: true, presa: false, escondida: false };
let sug = { um: [], grupos: [] }, velhas = [];

OBR.onReady(async () => {
  aplicarTema();
  papel = await OBR.player.getRole();
  sel = (await OBR.player.getSelection()) || [];
  OBR.player.onChange(p => {
    let mudou = false;
    if (p.role !== papel) { papel = p.role; ligarSessao(); mudou = true; }
    const n = p.selection || [];
    if (JSON.stringify(n) !== JSON.stringify(sel)) { sel = n; mudou = true; }
    if (mudou) render();
  });
  const md = await OBR.room.getMetadata();
  opc = L.opcoes(md[L.K.OPC]); vezJog = md[L.K.VEZ] || null;
  OBR.room.onMetadataChange(m => { opc = L.opcoes(m[L.K.OPC]); vezJog = m[L.K.VEZ] || null; render(); });
  const pegar = async () => { toks = (await OBR.scene.isReady()) ? await tokens() : []; render(); };
  OBR.scene.onReadyChange(pegar); OBR.scene.items.onChange(pegar); pegar();
  //  outro pedaço da extensão (o menu, outra aba) trocou o código: reconecta;
  //  se só mudaram as preferências, basta redesenhar
  OBR.broadcast.onMessage(L.ID + '/religar', () => {
    if (papel === 'GM' && JSON.stringify(codigoDaSala()) !== JSON.stringify((st && st.cod) || null)) ligarSessao(); else render();
  });
  OBR.broadcast.onMessage(L.ID + '/areas', ev => { areas = Array.isArray(ev.data) ? ev.data : []; render(); });
  OBR.broadcast.sendMessage(L.ID + '/pedir-areas', {}, { destination: 'LOCAL' }).catch(() => {});
  document.body.addEventListener('input', ev => { const i = ev.target; if (i.dataset && i.dataset.fa && i.type !== 'checkbox') fa[i.dataset.fa] = i.value; });
  document.body.addEventListener('click', clicar);
  document.body.addEventListener('change', mudar);
  document.body.addEventListener('submit', enviar);
  document.body.addEventListener('toggle', ev => { const d = ev.target; if (d && d.dataset && d.dataset.dt) abertos[d.dataset.dt] = d.open; }, true);
  ligarSessao();
  setInterval(render, 5000);
});

function ligarSessao() {
  if (s) s.fechar();
  s = null; st = null;
  if (papel === 'GM') s = sessao(x => { st = x; render(); });
  render();
}

// ── DESENHO DO PAINEL ────────────────────────────────────────────────
function render() {
  const h = papel === 'GM' ? htmlMestre() : htmlJogador();
  const c = $('corpo');
  if (c._h === h) return;
  const foco = document.activeElement, id = foco && foco.id, val = id && 'value' in foco ? foco.value : null;
  c._h = h; c.innerHTML = h;
  if (id && $(id)) { $(id).focus(); if (val != null && 'value' in $(id)) $(id).value = val; }
}
const pill = e => '<span class="pv" style="background:' + L.corDe(e) + '">' + esc(L.pvTexto(e)) + '</span>';
const linha = (esq, dir) => '<div class="linha"><div class="nome">' + esq + '</div><div class="acoes">' + dir + '</div></div>';
const umToken = () => sel.length === 1 && toks.some(t => t.id === sel[0]);

function chip() {
  if (!st) return '';
  const fresco = st.mesa && typeof st.mesa.em === 'number' && Date.now() - st.mesa.em < 180000;
  if (st.estado === 'negado') return '<span class="chip chip--ruim">Código recusado</span>';
  if (st.estado === 'erro') return '<span class="chip chip--ruim">Sem conexão</span>';
  if (!st.cod) return '<span class="chip chip--meio">Sem código</span>';
  if (st.estado !== 'ok' || !st.mesa) return '<span class="chip chip--meio">Conectando…</span>';
  return fresco ? '<span class="chip chip--ok">Ligado</span>' : '<span class="chip chip--meio">Grifos quieto</span>';
}
function topo() { return '<div class="topo"><h1>🦅 Grifos Alados</h1>' + chip() + '</div>'; }

function htmlMestre() {
  if (!st) return topo();
  if (st.estado === 'semBanco') return topo() + '<p class="erro">Não achei a configuração do banco do Grifos.</p>';
  if (!st.cod || st.estado === 'negado') return topo() + htmlLigar(st.estado === 'negado');
  const m = st.mesa;
  if (!m) return topo() + '<div class="cartao"><p><b>Esperando o Grifos…</b></p><p class="apagado">No Grifos: 🎛 Mestre → 🦉 Owlbear. Deixe aquela aba aberta enquanto joga: é ela que manda os números.</p></div>' + rodape();
  const ents = L.entidades(m);
  sug = L.sugestoes(toks, ents);
  velhas = toks.filter(t => L.ligacao(t) && !L.dadoDe(L.ligacao(t), m));
  return topo() + (m.nome ? '<p class="apagado">Mesa: <b>' + esc(m.nome) + '</b></p>' : '') + htmlFrescor(m) + htmlVez(m)
    + htmlAreas(m) + htmlSugestoes() + htmlListas(m, ents) + htmlVelhas() + htmlOpcoes() + rodape();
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
  if (!ini || !ini.vez) return '<div class="cartao"><p class="apagado">⚔ Sem combate na iniciativa do Grifos.</p>'
    + '<div class="acoes"><button class="btn btn--cheio" data-a="montar" title="Monta a iniciativa no Grifos: as criaturas do Painel de combate e os personagens da mesa">⚔ Montar a iniciativa</button></div></div>';
  const t = L.tokenDe(ini.vez, toks), e = L.dadoDe(ini.vez, m);
  let h = '<div class="cartao cartao--vez"><div class="topo"><div><small>⚔ Na vez · rodada ' + (ini.r || 1) + '</small><div class="vez-nome">' + esc(ini.vez.n) + '</div></div>' + (e ? pill(e) : '') + '</div>';
  h += '<div class="acoes">' + (t ? '<button class="btn" data-a="ir" data-tok="' + esc(t.id) + '">📍 Ir até</button>' : '') + '<button class="btn btn--cheio" data-a="passar">▶ Passar a vez</button></div>';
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
// ── ✨ ÁREAS DE MAGIA ─────────────────────────────────────────────────
//  No lugar do círculo feito à mão: a área sai em METROS, na escala da grade,
//  com o nome escrito. Ligada a um 🔆 efeito em área do Grifos, quem está
//  dentro vira o alvo dele — e o ⚡ que o jogador puxou liga e desliga sozinho.
function htmlAreas(m) {
  const efs = m.efeitos || {};
  let h = '<h2>✨ Áreas no mapa</h2>';
  if (areas.length) {
    h += '<div class="cartao">' + areas.map(a => {
      const al = a.dentro.filter(x => x.rel === 'aliado').map(x => x.n), ini = a.dentro.filter(x => x.rel === 'inimigo').map(x => x.n);
      const elo = !a.efeito ? 'só desenho'
        : a.nasce && !a.criado ? '⏳ criando o 🔆 no Grifos…'
        : a.ligadoA ? '🔆 ' + esc(a.ligadoA) : '🔆 esperando o Grifos';
      const quem = !a.dentro.length ? 'ninguém dentro'
        : [al.length ? '🛡 ' + esc(al.join(', ')) : '', ini.length ? '⚔ ' + esc(ini.join(', ')) : ''].filter(Boolean).join(' · ');
      const titulo = 'Dentro: ' + (a.dentro.map(x => x.n + (x.rel === 'inimigo' ? ' (inimigo)' : ' (aliado)')).join(', ') || 'ninguém');
      return linha('<b>✨ ' + esc(a.nome) + '</b> <small>' + esc(L.FORMAS_AREA[a.forma] ? L.FORMAS_AREA[a.forma].split(' ')[0] : '') + ' ' + esc(L.fmtMetros(a.m))
          + (a.visivel ? '' : ' · 🙈 escondida') + ' · ' + elo + '</small><small title="' + esc(titulo) + '">' + quem + '</small>',
        '<button class="btn btn--mini" data-a="area-ir" data-id="' + esc(a.id) + '" title="Ir até a área">📍</button>'
        + '<button class="btn btn--mini" data-a="area-sel" data-id="' + esc(a.id) + '"' + (a.dentro.length ? '' : ' disabled') + ' title="Selecionar no mapa quem está dentro — depois, botão direito num deles → Grifos Alados: dano, cura ou condição em todos">🎯</button>'
        + '<button class="btn btn--mini btn--perigo" data-a="area-tirar" data-id="' + esc(a.id) + '" title="' + (a.nasce ? 'Tirar a área e encerrar o 🔆 dela no Grifos' : 'Tirar a área do mapa') + '">🗑</button>');
    }).join('') + '</div>';
  }
  //  o formulário da área nova
  const opEf = Object.keys(efs).map(id => '<option value="' + esc(id) + '"' + (fa.efeito === id ? ' selected' : '') + '>' + esc(efs[id].n) + '</option>').join('');
  if (fa.efeito && fa.efeito !== 'novo' && !efs[fa.efeito]) fa.efeito = 'novo';
  const op = (obj, atual) => Object.keys(obj).map(k => '<option value="' + k + '"' + (atual === k ? ' selected' : '') + '>' + esc(obj[k]) + '</option>').join('');
  const cores = { ouro: 'Dourada', vermelho: 'Vermelha', azul: 'Azul', verde: 'Verde', roxo: 'Roxa' };
  const temTok = umToken();
  h += '<details data-dt="novaArea"' + (abertos.novaArea ? ' open' : '') + '><summary>＋ Pôr uma área de magia</summary><form id="f-area" class="cartao">'
    + '<div class="grade-area">'
    + '<input id="fa-nome" data-fa="nome" type="text" maxlength="60" placeholder="Nome: Oração, Bola de Fogo…" aria-label="Nome da área" value="' + esc(fa.nome) + '" class="largo">'
    + '<select id="fa-forma" data-fa="forma" aria-label="Forma">' + op(L.FORMAS_AREA, fa.forma) + '</select>'
    + '<label class="metros"><input id="fa-m" data-fa="m" type="number" min="1" max="300" step="1.5" inputmode="decimal" aria-label="Tamanho em metros" value="' + esc(fa.m) + '"> m</label>'
    + '<select id="fa-cor" data-fa="cor" aria-label="Cor" class="largo">' + op(cores, fa.cor) + '</select>'
    + '</div>'
    + '<label class="campo"><small>No Grifos</small><select id="fa-efeito" data-fa="efeito">'
    + '<option value="novo"' + (fa.efeito === 'novo' ? ' selected' : '') + '>🔆 Criar o efeito em área com este nome</option>'
    + (opEf ? '<optgroup label="Ligar a um 🔆 que já existe">' + opEf + '</optgroup>' : '')
    + '<option value=""' + (fa.efeito === '' ? ' selected' : '') + '>Só desenho (não marca ninguém)</option></select></label>'
    + (fa.efeito === 'novo'
      ? '<input id="fa-bonus" data-fa="bonus" type="text" maxlength="240" placeholder="Nos aliados (opcional): +2 em perícias e dano" aria-label="O que faz nos aliados" value="' + esc(fa.bonus) + '">'
        + '<input id="fa-contra" data-fa="contra" type="text" maxlength="240" placeholder="Nos inimigos (opcional): −2 em perícias e dano" aria-label="O que faz nos inimigos" value="' + esc(fa.contra) + '">'
      : '')
    + (fa.efeito ? '<label class="campo"><small>Quem é aliado e quem é inimigo</small><select id="fa-lado" data-fa="lado">' + op(L.LADOS_AREA, fa.lado) + '</select></label>' : '')
    + caixa('data-fa', 'noToken', fa.noToken && temTok, 'No token selecionado' + (temTok ? '' : ' <small>(nenhum: vai para o meio da tela)</small>'))
    + (fa.noToken && temTok ? caixa('data-fa', 'presa', fa.presa, 'Presa a ele (anda junto)', 'Para auras: a área vai aonde o token for') : '')
    + caixa('data-fa', 'escondida', fa.escondida, 'Escondida dos jogadores')
    + '<div class="acoes"><button class="btn btn--cheio">✨ Pôr no mapa</button></div>'
    + '<p class="apagado">Arraste e gire a área no próprio mapa (o cone e a linha saem da ponta, para a direita). Quem tem o centro do token dentro dela conta.</p>'
    + '</form></details>';
  return h;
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
function caixa(atr, k, marcado, txt, dica) {
  return '<label class="troca"><input type="checkbox" ' + atr + '="' + k + '"' + (marcado ? ' checked' : '') + '><span>' + txt + (dica ? '<br><small>' + dica + '</small>' : '') + '</span></label>';
}
function htmlOpcoes() {
  const p = prefs('GM');
  return '<details data-dt="opcoes"' + (abertos.opcoes ? ' open' : '') + '><summary>Opções</summary><div class="cartao">'
    + '<small>Só para você</small>'
    + caixa('data-pref', 'seguir', p.seguir, 'A câmera vai até quem está na vez')
    + caixa('data-pref', 'avisar', p.avisar, 'Avisar quando muda a vez')
    + caixa('data-pref', 'pausa', p.pausa, '⏸ Pausar os desenhos no mapa', 'Tira auréola, alcance e rótulos. Use antes de desligar a extensão na sala: o que ela desenhou fica travado na cena.')
    + '<small>No mapa</small>'
    + caixa('data-opc', 'alcance', opc.alcance, 'Alcance de deslocamento de quem está na vez', 'Pela grade e pela métrica da cena (a mesma da régua), com as condições e os ⚡ de deslocamento')
    + caixa('data-opc', 'alcance2', opc.alcance2, 'E o dobro, mais apagado (andar duas vezes)')
    + caixa('data-opc', 'pm', opc.pm, 'PM no seu rótulo dos personagens')
    + '<small>O que os jogadores veem</small>'
    + caixa('data-opc', 'aureola', opc.aureola, 'A auréola amarela de quem está na vez')
    + caixa('data-opc', 'alcanceJog', opc.alcanceJog, 'O alcance quando é a vez de um personagem')
    + caixa('data-opc', 'condJog', opc.condJog, 'As condições aparentes (Caído, Agarrado…)', 'Sem número nenhum')
    + '<p class="apagado">PV nunca: nem de criatura, nem dos outros personagens.</p></div></details>';
}
function rodape() {
  if (!st || !st.cod) return '';
  return '<details data-dt="codigo"' + (abertos.codigo ? ' open' : '') + '><summary>Código da mesa</summary><p>Ligado à sala <b>' + esc(st.cod.sala) + '</b> do Grifos, só neste navegador.</p>'
    + '<div class="acoes"><button class="btn" data-a="trocar-cod">Colar outro código</button><button class="btn btn--perigo" data-a="esquecer">Esquecer neste navegador</button></div></details>';
}
function htmlJogador() {
  const p = prefs('PLAYER');
  let h = '<h1>🦅 Grifos Alados</h1>';
  if (vezJog && vezJog.n) {
    h += '<h2>⚔ Iniciativa · rodada ' + (vezJog.r || 1) + '</h2><ol class="ordem">'
      + (vezJog.ordem || []).map(l => '<li class="' + (l.vez ? 'agora' : '') + (l.morto ? ' morto' : '') + '">' + esc(l.n) + '</li>').join('') + '</ol>';
    if (vezJog.tok) h += '<div class="acoes"><button class="btn" data-a="ir" data-tok="' + esc(vezJog.tok) + '">📍 Ir até quem está na vez</button></div>';
  } else h += '<p class="apagado">Sem combate agora.</p>';
  h += '<h2>Para você</h2><div class="cartao">'
    + caixa('data-pref', 'seguir', p.seguir, 'A câmera vai até quem está na vez')
    + caixa('data-pref', 'avisar', p.avisar, 'Avisar quando muda a vez')
    + '</div><p class="apagado">PV e condições ficam com o mestre.</p>';
  return h;
}

// ── AÇÕES ────────────────────────────────────────────────────────────
function dizer(txt, bom = true) { const r = $('retorno'); r.textContent = txt; r.className = 'retorno ' + (bom ? 'ok' : 'ruim'); clearTimeout(r._t); r._t = setTimeout(() => { r.textContent = ''; }, 5000); }
async function clicar(ev) {
  const b = ev.target.closest('button[data-a]');
  if (!b || b.disabled) return;
  const a = b.dataset.a;
  try {
    if (a === 'ir') return await irAte(b.dataset.tok);
    if (a === 'passar') { await pedir(st, { tipo: 'passar' }); return dizer('▶ Pedido enviado ao Grifos'); }
    if (a === 'montar') { await pedir(st, { tipo: 'montar' }); return dizer('⚔ Pedido enviado: o Grifos monta a iniciativa'); }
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
    if (a === 'area-sel') {
      const ar = areas.find(x => x.id === b.dataset.id);
      const ids = ar ? ar.dentro.map(x => x.token).filter(Boolean) : [];
      if (!ids.length) return dizer('Ninguém dentro desta área.', false);
      await OBR.player.select(ids, true);
      return dizer('🎯 ' + ids.length + ' selecionado' + (ids.length === 1 ? '' : 's') + ': botão direito num deles → Grifos Alados');
    }
    if (a === 'area-tirar') {
      const ar = areas.find(x => x.id === b.dataset.id);
      await tirarArea(b.dataset.id);
      //  a área que nasceu com o 🔆 leva ele junto (é a mesma magia)
      if (ar && ar.nasce && ar.efeito && st && st.cod) { await pedir(st, { tipo: 'area-fim', efeito: ar.efeito }); return dizer('🗑 ' + ar.nome + ' saiu do mapa e foi encerrada no Grifos'); }
      return dizer('🗑 Área tirada do mapa');
    }
  } catch (e) { dizer('Não deu: ' + ((e && e.message) || e), false); }
}
async function mudar(ev) {
  const i = ev.target;
  if (i.dataset.fa) { fa[i.dataset.fa] = i.type === 'checkbox' ? i.checked : i.value; return render(); }
  if (i.dataset.pref) { const p = prefs(papel); p[i.dataset.pref] = i.checked; gravarPrefs(p); return; }
  if (i.dataset.opc && papel === 'GM') { await OBR.room.setMetadata({ [L.K.OPC]: Object.assign({}, opc, { [i.dataset.opc]: i.checked }) }); }
}
async function porArea() {
  const efs = (st && st.mesa && st.mesa.efeitos) || {};
  const metros = parseFloat(String(fa.m).replace(',', '.'));
  if (!(metros > 0 && metros <= 300)) return dizer('Escreva o tamanho em metros (ex.: 9).', false);
  const nome = fa.nome.trim() || (fa.efeito && efs[fa.efeito] ? efs[fa.efeito].n : '');
  if (!nome) return dizer('Dê um nome à área (ex.: Oração).', false);
  try {
    await criarArea({ nome, forma: fa.forma, metros, cor: fa.cor, efeito: fa.efeito, lado: fa.lado, bonus: fa.bonus, contra: fa.contra,
      noToken: fa.noToken && umToken() ? sel[0] : null, presa: fa.presa, visivel: !fa.escondida });
    dizer('✨ ' + nome + ' no mapa' + (fa.efeito === 'novo' ? ' — o 🔆 nasce no Grifos' : ''));
    fa.nome = ''; fa.bonus = ''; fa.contra = '';
    render();
  } catch (e) { dizer('Não deu: ' + ((e && e.message) || e), false); }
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
