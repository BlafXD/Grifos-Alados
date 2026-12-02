// ═══════════════════════════════════════════════════════════════════
//  OWLBEAR/MENU.JS — botão direito no token → "Grifos Alados" (só o mestre).
//  UM token: a quem ele está ligado (e trocar), PV e condições, dano, cura,
//  condição, passar a vez se for dele.
//  VÁRIOS: o mesmo dano/cura/condição em todos os ligados de uma vez (a
//  bola de fogo), e ligar em sequência aos "Goblin 1, 2, 3".
// ═══════════════════════════════════════════════════════════════════
import { OBR, L, sessao, pedir, tokens, ligar, aplicarTema, esc } from './sessao.js';

const $ = id => document.getElementById(id);
let st = null, sel = [], toks = [], todos = [], busca = '', ocupado = false, grupoSeq = [];

OBR.onReady(async () => {
  aplicarTema();
  sel = (await OBR.player.getSelection()) || [];
  const pegar = async () => { todos = await tokens(); toks = sel.map(id => todos.find(t => t.id === id)).filter(Boolean); render(); };
  OBR.scene.items.onChange(pegar);
  OBR.player.onChange(p => { const n = p.selection || []; if (JSON.stringify(n) !== JSON.stringify(sel)) { sel = n; pegar(); } });
  sessao(x => { st = x; render(); });
  document.body.addEventListener('click', clicar);
  document.body.addEventListener('input', ev => { if (ev.target.id === 'busca') { busca = ev.target.value; pintarLista(); } });
  document.body.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'valor') { ev.preventDefault(); const b = document.querySelector('[data-a=dano]'); if (b) b.click(); } });
  pegar();
});

const pill = e => '<span class="pv" style="background:' + L.corDe(e) + '">' + esc(L.pvTexto(e)) + (e.pv && e.pv.t > 0 ? ' <small>+' + esc(e.pv.t) + '</small>' : '') + '</span>';
const alvos = () => toks.map(t => ({ t, lig: L.ligacao(t), e: L.dadoDe(L.ligacao(t), st && st.mesa) })).filter(x => x.e);

function render() {
  const c = $('corpo');
  let h;
  if (!st) h = '<p class="apagado">Lendo a mesa…</p>';
  else if (!st.cod) h = '<p><b>Falta ligar esta sala ao Grifos.</b></p><p class="apagado">Abra o escudo dourado (Grifos Alados), no alto à esquerda, e cole o código da mesa (Grifos → 🎛 Mestre → 🦉 Owlbear).</p>';
  else if (st.estado === 'negado') h = '<p class="erro">O código desta sala foi recusado (trocado no Grifos?). Cole o novo no escudo dourado (Grifos Alados), no alto à esquerda.</p>';
  else if (!st.mesa) h = '<p class="apagado">Esperando o Grifos publicar a mesa…</p>';
  else if (!toks.length) h = '<p class="apagado">Selecione um token.</p>';
  else h = toks.length === 1 ? htmlUm(toks[0]) : htmlVarios();
  //  o campo em que se digitava volta com o texto, o foco e o MESMO ponto do
  //  cursor (antes o cursor ia para o começo a cada redesenho)
  const foco = document.activeElement, id = foco && foco.id, val = id && 'value' in foco ? foco.value : null;
  let a0 = null, a1 = null;
  try { if (foco && foco.tagName === 'INPUT') { a0 = foco.selectionStart; a1 = foco.selectionEnd; } } catch (e) {}
  if (c._h !== h) {
    c._h = h; c.innerHTML = h;
    const novo = id ? $(id) : null;
    if (novo) {
      novo.focus({ preventScroll: true });
      if (val != null && novo.value !== val) novo.value = val;
      if (a0 != null) { try { novo.setSelectionRange(a0, a1); } catch (e) {} }
    }
  }
  pintarLista();
}
function controles(conds) {
  const opts = (st.mesa.conds || []).map(n => '<option>' + esc(n) + '</option>').join('');
  return '<div class="grade2"><input id="valor" type="number" min="1" max="999" inputmode="numeric" placeholder="Quanto?" aria-label="Valor de dano, cura ou metros">'
    + '<button class="btn btn--cheio" data-a="dano">💥 Dano</button><button class="btn" data-a="cura">✚ Cura</button></div>'
    //  🦶 metros a mais de deslocamento NESTA cena (Velocidade, uma bênção, a mesa
    //  decidiu): no personagem vira um ⚡ efeito que o jogador vê e desliga;
    //  na criatura, o deslocamento "atual" do card
    + '<div class="acoes"><button class="btn" data-a="desloc" title="Soma estes metros ao deslocamento nesta cena (no personagem, vira um ⚡ efeito na ficha)">🦶 + metros nesta cena</button></div>'
    + (opts ? '<div class="grade2"><select id="cond" aria-label="Condição">' + opts + '</select><button class="btn" data-a="cond" style="grid-column:span 2">＋ Condição</button></div>' : '')
    + (conds && conds.length ? '<div class="conds">' + conds.map(n => '<span class="cond">' + esc(n) + '<button data-a="tirar" data-cond="' + esc(n) + '" title="Tirar ' + esc(n) + '" aria-label="Tirar ' + esc(n) + '">✕</button></span>').join('') + '</div>' : '');
}
function htmlUm(t) {
  const lig = L.ligacao(t), e = L.dadoDe(lig, st.mesa), ini = st.mesa.ini;
  let h = '<div class="topo"><h1>' + esc(L.nomeDoToken(t) || 'Token') + '</h1>' + (e ? pill(e) : '') + '</div>';
  if (e) {
    h += '<p>🔗 <b>' + esc(e.n) + '</b> <small>· ' + (e.t === 'f' ? 'personagem' + (e.j ? ' de ' + esc(e.j) : '') : 'criatura') + (e.d != null ? ' · 🦶 ' + esc(L.fmtMetros(e.d)) + (e.db != null ? ' (base ' + esc(L.fmtMetros(e.db)) + ')' : '') : '') + '</small>'
      + (e.dn ? '<small style="display:block">' + esc(e.dn) + '</small>' : '') + '</p>';
    h += controles(e.c);
    if (e.t === 'f') h += '<p class="apagado">O dano chega ao jogador como sugestão: ele confere RD e magias, e aplica.</p>';
    if (ini && L.mesmaRef(ini.vez, lig)) h += '<div class="acoes"><button class="btn" data-a="passar">▶ Passar a vez</button></div>';
  } else if (lig) h += '<div class="aviso">Ligado a <b>' + esc(lig.n || '?') + '</b>, que não está na luta agora.</div>';
  else h += '<p class="apagado">Sem ligação: escolha abaixo a ficha ou a criatura deste token.</p>';
  h += '<h2>' + (lig ? 'Trocar a ligação' : 'Ligar a…') + '</h2><input id="busca" type="text" placeholder="Buscar ficha ou criatura" autocomplete="off" aria-label="Buscar ficha ou criatura" style="width:100%"><div class="lista-ligar" id="lista"></div>';
  if (lig) h += '<div class="acoes"><button class="btn btn--perigo" data-a="desligar">✕ Desligar este token</button></div>';
  return h;
}
function htmlVarios() {
  const xs = alvos(), soltos = toks.filter(t => !L.ligacao(t));
  grupoSeq = [];
  let h = '<h1>' + toks.length + ' tokens selecionados</h1>';
  h += xs.length ? '<p class="apagado">' + xs.length + ' ligados: ' + esc(xs.map(x => x.e.n).join(', ')) + '</p>' + controles(null) + '<p class="apagado">Vale para todos os ligados de uma vez.</p>'
    : '<p class="apagado">Nenhum deles está ligado ainda.</p>';
  //  ligar em sequência: os tokens soltos, da esquerda para a direita, aos
  //  "Goblin 1, 2, 3…" que ainda não têm token
  if (soltos.length > 1) {
    const ligados = new Set(todos.map(L.ligacao).filter(Boolean).map(l => l.t + ':' + l.id));
    const grupos = new Map();
    for (const e of L.entidades(st.mesa)) {
      if (e.t !== 'c' || L.numeroDe(e.n) == null || ligados.has(e.t + ':' + e.id)) continue;
      const b = L.base(e.n); grupos.set(b, (grupos.get(b) || []).concat(e));
    }
    const ops = [...grupos.values()].filter(g => g.length >= 2).map(g => g.sort((p, q) => L.numeroDe(p.n) - L.numeroDe(q.n)));
    if (ops.length) {
      h += '<h2>Ligar em sequência</h2><p class="apagado">Os ' + soltos.length + ' sem ligação, da esquerda para a direita:</p>';
      h += ops.map((g, i) => '<button class="op" data-a="seq" data-i="' + i + '"><span>' + esc(g[0].n.replace(/ ?[0-9]+$/, '')) + ' ' + esc(g.slice(0, soltos.length).map(e => L.numeroDe(e.n)).join(', ')) + '</span><small>' + Math.min(g.length, soltos.length) + ' de ' + g.length + '</small></button>').join('');
      grupoSeq = ops;
    }
  }
  return h;
}

//  A lista para ligar: com busca, pelo que foi digitado; sem busca, o
//  parecido com o nome do token vem primeiro (é sugestão: quem liga é o clique)
function pintarLista() {
  const lista = $('lista');
  if (!lista || !st || !st.mesa || toks.length !== 1) return;
  const lig = L.ligacao(toks[0]), q = busca.trim(), nomeTok = L.nomeDoToken(toks[0]);
  const nota = e => (q ? Math.max(L.parecido(q, e.n), L.norm(e.n).includes(L.norm(q)) ? 0.95 : 0) : L.parecido(nomeTok, e.n));
  const ents = L.entidades(st.mesa).map(e => ({ e, nota: nota(e) }))
    .filter(x => !q || x.nota >= 0.6)
    .sort((p, r) => {
      if (q) return r.nota - p.nota;
      const sp = p.nota >= 0.86 ? 1 : 0, sr = r.nota >= 0.86 ? 1 : 0;
      if (sp !== sr) return sr - sp;
      return p.e.t === r.e.t ? 0 : p.e.t === 'f' ? -1 : 1;
    });
  const h = ents.map(({ e }) => '<button class="op" data-a="ligar" data-t="' + e.t + '" data-id="' + esc(e.id) + '" data-n="' + esc(e.n) + '"' + (L.mesmaRef(lig, e) ? ' aria-current="true"' : '') + '><span>' + (e.t === 'f' ? '🧝 ' : '👹 ') + esc(e.n) + '</span>' + pill(e) + '</button>').join('') || '<p class="apagado" style="padding:6px 9px">Nada com esse nome.</p>';
  if (lista._h !== h) { lista._h = h; lista.innerHTML = h; }
}

function dizer(txt, bom = true) { const r = $('retorno'); r.textContent = txt; r.className = 'retorno ' + (bom ? 'ok' : 'ruim'); clearTimeout(r._t); r._t = setTimeout(() => { r.textContent = ''; }, 6000); }
async function clicar(ev) {
  const b = ev.target.closest('button[data-a]');
  if (!b || ocupado) return;
  const a = b.dataset.a;
  ocupado = true;
  try {
    if (a === 'ligar') { await ligar([{ token: toks[0].id, ent: { t: b.dataset.t, id: b.dataset.id, n: b.dataset.n } }]); dizer('🔗 Ligado a ' + b.dataset.n); }
    else if (a === 'desligar') { await ligar([{ token: toks[0].id, ent: null }]); dizer('Token desligado'); }
    else if (a === 'seq') {
      const g = grupoSeq[+b.dataset.i] || [];
      const soltos = toks.filter(t => !L.ligacao(t)).sort((p, q) => (p.position.x - q.position.x) || (p.position.y - q.position.y));
      const pares = soltos.slice(0, g.length).map((t, i) => ({ token: t.id, ent: { t: g[i].t, id: g[i].id, n: g[i].n } }));
      await ligar(pares); dizer('🔗 ' + pares.length + ' tokens ligados em sequência');
    }
    else if (a === 'passar') { await pedir(st, { tipo: 'passar' }); dizer('▶ Pedido enviado ao Grifos'); }
    else if (a === 'dano' || a === 'cura') {
      const v = parseInt(($('valor') || {}).value, 10);
      if (!(v > 0 && v <= 999)) { dizer('Escreva quanto (1 a 999).', false); ocupado = false; return; }
      const xs = alvos();
      await Promise.all(xs.map(x => pedir(st, { tipo: a, valor: v, porQue: 'pelo Owlbear', alvo: { t: x.e.t, id: x.e.id, n: x.e.n } })));
      const jog = xs.some(x => x.e.t === 'f') && a === 'dano';
      dizer((a === 'dano' ? '💥 −' : '✚ +') + v + ' PV em ' + (xs.length === 1 ? xs[0].e.n : xs.length + ' alvos') + (jog ? ' (personagem: o jogador confere)' : ''));
      if ($('valor')) $('valor').value = '';
    }
    else if (a === 'desloc') {
      const v = parseInt(($('valor') || {}).value, 10);
      if (!(v > 0 && v <= 999)) { dizer('Escreva quantos metros (ex.: 9).', false); ocupado = false; return; }
      const xs = alvos();
      await Promise.all(xs.map(x => pedir(st, { tipo: 'desloc', valor: v, porQue: 'pelo Owlbear', alvo: { t: x.e.t, id: x.e.id, n: x.e.n } })));
      dizer('🦶 +' + v + ' m nesta cena em ' + (xs.length === 1 ? xs[0].e.n : xs.length + ' alvos'));
      if ($('valor')) $('valor').value = '';
    }
    else if (a === 'cond' || a === 'tirar') {
      const cond = a === 'tirar' ? b.dataset.cond : ($('cond') || {}).value;
      if (!cond) { ocupado = false; return; }
      const xs = a === 'tirar' ? alvos().slice(0, 1) : alvos();
      await Promise.all(xs.map(x => pedir(st, { tipo: 'cond', cond, tirar: a === 'tirar', porQue: 'pelo Owlbear', alvo: { t: x.e.t, id: x.e.id, n: x.e.n } })));
      dizer((a === 'tirar' ? 'Sem ' : '＋ ') + cond + ' em ' + (xs.length === 1 ? xs[0].e.n : xs.length + ' alvos'));
    }
  } catch (e) { dizer('Não deu: ' + ((e && e.message) || e), false); }
  ocupado = false;
}
