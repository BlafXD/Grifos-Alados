// ═══════════════════════════════════════════════════════════════════
//  OWLBEAR/SESSAO.JS — o que o fundo, o painel e o menu do token dividem:
//  o código da mesa (guardado NESTE navegador, por sala do Owlbear), as
//  preferências de cada um, a escuta do resumo, os pedidos ao Grifos, e as
//  mãos no Owlbear (ligar token, ir até ele, o tema).
// ═══════════════════════════════════════════════════════════════════
import OBR, { buildImage, buildShape, buildCurve, buildLabel } from './vendor/obr-sdk-3.1.0.js'; // cópia guardada, ver vendor/LEIA-ME.md (09/12/2026)
import * as L from './logica.js';
import { baseDoBanco, caminhoDa, acompanhar, mandar, AGORA } from './banco.js';
export { OBR, L };

const CH_COD = 'grifosOwlbear.codigo@', CH_PREF = 'grifosOwlbear.prefs';
function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function gravar(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function avisarFundo() { OBR.broadcast.sendMessage(L.ID + '/religar', { em: Date.now() }, { destination: 'LOCAL' }).catch(() => {}); }

// ── O CÓDIGO DA MESA: só no navegador do mestre, um por sala do Owlbear ──
export function codigoDaSala() { return L.lerCodigo(ler(CH_COD + OBR.room.id)); }
export function guardarCodigo(txt) {
  const c = L.lerCodigo(txt);
  if (!c) return null;
  if (!gravar(CH_COD + OBR.room.id, c.sala + '.' + c.chave)) return null;
  avisarFundo();
  return c;
}
export function esquecerCodigo() { gravar(CH_COD + OBR.room.id, null); avisarFundo(); }

// ── PREFERÊNCIAS DE CADA UM (não vão para a sala) ──
export function prefs(papel) {
  let p = {}; try { p = JSON.parse(ler(CH_PREF)) || {}; } catch (e) {}
  return { seguir: typeof p.seguir === 'boolean' ? p.seguir : papel === 'GM', avisar: typeof p.avisar === 'boolean' ? p.avisar : true,
    //  ⏸ o mestre tira do mapa tudo o que a extensão desenhou (antes de desligá-la na
    //  sala: o que ela desenhou fica travado na cena, e sem ela ninguém apaga)
    pausa: p.pausa === true,
    //  🎲 aviso das rolagens do Grifos (e das áreas postas) no canto do Owlbear
    avisarRol: typeof p.avisarRol === 'boolean' ? p.avisarRol : true };
}
export function gravarPrefs(p) { gravar(CH_PREF, JSON.stringify({ seguir: !!p.seguir, avisar: !!p.avisar, pausa: !!p.pausa, avisarRol: !!p.avisarRol })); avisarFundo(); }

// ── ✨ OS MODELOS DE ÁREA (02/12/2026): a área posta fica guardada pelo nome
//  NESTE navegador — da próxima vez, escolher "Sopro" na lista já preenche
//  forma, tamanho, dano, teste e CD. Os 30 mais recentes.
const CH_MOD = 'grifosOwlbear.modelos';
export function modelos() { try { const l = JSON.parse(ler(CH_MOD)); return Array.isArray(l) ? l.filter(x => x && typeof x.nome === 'string') : []; } catch (e) { return []; } }
export function guardarModelo(cfg) {
  const nome = String(cfg && cfg.nome || '').trim().slice(0, 60);
  if (!nome) return;
  const l = modelos().filter(x => L.norm(x.nome) !== L.norm(nome));
  l.unshift(Object.assign({}, cfg, { nome }));
  gravar(CH_MOD, JSON.stringify(l.slice(0, 30)));
}
export function esquecerModelo(nome) { gravar(CH_MOD, JSON.stringify(modelos().filter(x => L.norm(x.nome) !== L.norm(nome)))); }

// ── 🙋 VOCÊ (02/12/2026): a ficha de quem joga NESTE aparelho, por sala ──
//  Dita uma vez (ou aprendida no 1º 🎯 da ficha): a área sai do token dela sem
//  selecionar, e a magia que a ficha manda mirar começa aqui sozinha.
const CH_VOCE = 'grifosOwlbear.voce@';
export function voce() { try { return L.limparVoce(JSON.parse(ler(CH_VOCE + OBR.room.id))); } catch (e) { return null; } }
export function guardarVoce(v) { const x = L.limparVoce(v); gravar(CH_VOCE + OBR.room.id, x ? JSON.stringify(x) : null); avisarFundo(); return x; }
//  ✔ o último resultado de uma área que ESTE aparelho pôs (o painel pode
//  estar fechado quando o mestre aplica: fica guardado para quando abrir)
const CH_RES = 'grifosOwlbear.resultado@';
export function ultimoResultado() {
  try { const r = JSON.parse(ler(CH_RES + OBR.room.id)); return r && typeof r.em === 'number' && L.limparResultado(r) ? Object.assign(L.limparResultado(r), { em: r.em }) : null; } catch (e) { return null; }
}
export function guardarResultado(r) {
  const x = r ? L.limparResultado(r) : null;
  gravar(CH_RES + OBR.room.id, x ? JSON.stringify(Object.assign(x, { em: Date.now() })) : null);
}

// ── O RESUMO DA MESA, AO VIVO ──
export function sessao(aoMudar) {
  const cod = codigoDaSala(), base = baseDoBanco();
  const st = { cod, base, estado: !base ? 'semBanco' : cod ? 'conectando' : 'sem', mesa: null, recebidoEm: 0 };
  if (!cod || !base) { aoMudar(st); return { st, fechar() {} }; }
  const h = acompanhar(base, caminhoDa(cod) + '/mesa',
    v => { st.mesa = v && typeof v === 'object' ? v : null; st.recebidoEm = Date.now(); aoMudar(st); },
    e => { st.estado = e; aoMudar(st); });
  return { st, fechar: () => h.fechar() };
}
async function quem() { try { return String(await OBR.player.getName()).slice(0, 40); } catch (e) { return ''; } }
export async function pedir(st, p) {
  if (!st || !st.cod) throw new Error('sem o código da mesa');
  const r = await mandar(st.base, caminhoDa(st.cod) + '/pedidos', 'POST', Object.assign({ em: AGORA, de: await quem() }, p));
  //  💥 (12/12/2026, ideia 50) o que vai para a ficha de um jogador avisa o mapa dele
  const aviso = L.avisoDoPedido(p);
  if (aviso) try { OBR.broadcast.sendMessage(L.ID + '/na-ficha', aviso, { destination: 'REMOTE' }).catch(() => {}); } catch (e) {}
  return r;
}
export async function marcarVisto(st) {
  if (!st || !st.cod) return null;
  return mandar(st.base, caminhoDa(st.cod) + '/visto', 'PUT', { em: AGORA, quem: await quem(), v: L.VERSAO });
}

// ── AS MÃOS NO OWLBEAR ──
export const ehToken = i => (i.layer === 'CHARACTER' || i.layer === 'MOUNT') && i.type === 'IMAGE';
export function tokens() { return OBR.scene.items.getItems(ehToken); }
//  🧱 (09/12/2026, ideia 21) as paredes que a névoa (Dynamic Fog, Smoke &
//  Spectre) pôs NESTE aparelho — o SDK só deixa parede na cena local
export async function lerParedes() {
  try { return L.paredesDosItens(await OBR.scene.local.getItems(i => i.type === 'WALL')); } catch (e) { return []; }
}
//  🧱 a cobertura do alvo contra quem ataca (p. 239): '' | 'leve' | 'total'.
//  Os outros tokens visíveis no caminho (criaturas) dão a leve; o que divide
//  o espaço com um dos dois (a montaria) não conta.
export async function coberturaEntre(idAt, idAlvo, paredes) {
  if (!idAt || !idAlvo || idAt === idAlvo) return '';
  const par = paredes || await lerParedes();
  let todos = [], dpi = 150;
  try { [todos, dpi] = await Promise.all([tokens(), OBR.scene.grid.getDpi()]); } catch (e) { return ''; }
  const vale = todos.filter(t => t.id === idAt || t.id === idAlvo || t.visible !== false);
  const espacos = await Promise.all(vale.map(async t => {
    try { const b = await OBR.scene.items.getItemBounds([t.id]); return b && b.center ? { id: t.id, c: b.center, lado: L.ladoDoEspaco(b, dpi) } : null; } catch (e) { return null; }
  }));
  const at = espacos.find(x => x && x.id === idAt), alvo = espacos.find(x => x && x.id === idAlvo);
  if (!at || !alvo) return '';
  return L.cobertura(at, alvo, par, espacos.filter(x => x && x.id !== idAt && x.id !== idAlvo));
}
//  liga (ou desliga, com ent = null) — e a ficha/criatura só fica com UM
//  token: se outro estava ligado a ela, ele perde a ligação
export async function ligar(pares) {
  const todos = await tokens(), mudar = new Map();
  for (const { token, ent } of pares) {
    mudar.set(token, ent || null);
    if (ent) for (const t of todos) if (t.id !== token && L.mesmaRef(L.ligacao(t), ent) && !mudar.has(t.id)) mudar.set(t.id, null);
  }
  if (!mudar.size) return;
  await OBR.scene.items.updateItems([...mudar.keys()], its => {
    for (const it of its) {
      const ent = mudar.get(it.id);
      if (ent) it.metadata[L.K.LIGA] = { t: ent.t, id: ent.id, n: String(ent.n || '').slice(0, 60) };
      else delete it.metadata[L.K.LIGA];
    }
  });
}
//  🖼 PÔR NO MAPA: o mestre escolhe a imagem no acervo do próprio Owlbear (a
//  busca já vem com o nome da ficha) e o token nasce no meio da tela, na
//  grade, JÁ LIGADO — escolher e ligar num passo só.
export async function porToken(ent) {
  const imgs = await OBR.assets.downloadImages(false, String(ent.n || ''), 'CHARACTER');
  const d = imgs && imgs[0];
  if (!d) return null;
  const [w, h] = await Promise.all([OBR.viewport.getWidth(), OBR.viewport.getHeight()]);
  const meio = await OBR.viewport.inverseTransformPoint({ x: w / 2, y: h / 2 });
  const [inicio, dpi, ja] = await Promise.all([OBR.scene.grid.snapPosition(meio), OBR.scene.grid.getDpi(), tokens()]);
  //  não cai em cima de outro token: anda casa a casa para a direita
  const lugar = { ...inicio };
  for (let i = 0; i < 30 && ja.some(t => Math.abs(t.position.x - lugar.x) < dpi / 2 && Math.abs(t.position.y - lugar.y) < dpi / 2); i++) lugar.x += dpi;
  const it = buildImage(d.image, d.grid).name(d.name || String(ent.n || 'Token')).text(d.text).textItemType(d.textItemType)
    .visible(d.visible !== false).locked(!!d.locked).rotation(d.rotation || 0).scale(d.scale || { x: 1, y: 1 })
    .position(lugar).layer(d.type === 'MOUNT' ? 'MOUNT' : 'CHARACTER').build();
  await OBR.scene.items.addItems([it]);
  await ligar([{ token: it.id, ent }]);
  return it;
}
//  ✨ PÔR UMA ÁREA NO MAPA: a forma em metros pela escala da grade, com o nome
//  escrito num rótulo preso a ela. No token selecionado (e, se pedir, presa a
//  ele: anda junto) ou no meio da tela. O mestre arrasta e gira à vontade.
//  (02/12/2026) O jogador também põe a dele; a área leva o que faz NA HORA
//  (`hora`: dano, cura, PV temporários, condição, teste e CD), com os dados
//  já rolados aqui (`rolado`), e o ± de cada lado enquanto estiver dentro
//  (`ma`/`mi`). O cone e a linha que saem de um token não pegam quem lança
//  (`origem`).
export async function podePorArea() {
  try { return await OBR.player.hasPermission('DRAWING_CREATE'); } catch (e) { return true; }
}
//  A forma, o tamanho e de onde a área sai — o mesmo para a PRÉVIA da mira e
//  para a área de verdade. `cfg.pos`/`cfg.rot` vêm da mira (onde o clique
//  deixou); sem eles: no token (ou no meio da tela) e, o cone e a linha que
//  saem de um token, apontando para o adversário mais perto.
async function moldeDaArea(cfg) {
  const [dpi, escala] = await Promise.all([OBR.scene.grid.getDpi(), OBR.scene.grid.getScale()]);
  const upm = L.unidadesPorMetro({ dpi, escala: escala && escala.parsed });
  if (!upm) throw new Error('a escala da grade desta cena não está em metros, pés ou quadrados');
  const m = Math.max(0.5, Math.min(300, Number(cfg.metros) || 0));
  const gira = L.saiDeQuemLanca(cfg.forma);
  //  o espaço de quem lança: o cone e a linha nascem na BORDA dele (p. 225), e
  //  a área de alcance pessoal nasce no meio dele
  const b = cfg.noToken ? await OBR.scene.items.getItemBounds([cfg.noToken]) : null;
  //  📏 (17/12/2026) `bo`: o alcance conta da BORDA de quem lança, então o círculo
  //  soma o corpo dele (o dragão de 3 m com 9 m de alcance chega a 10,5 m do meio).
  //  "Adjacente" é a volta inteira de casas, os cantos também: sai como quadrado
  const corpo = b ? Math.min(b.width, b.height) / 2 : 0;
  const borda = !!cfg.bo && !!b && cfg.alcance === 'pessoal' && cfg.forma === 'circulo', volta = borda && m <= 1.5;
  const f = volta ? L.formaDaArea('quadrado', 2 * (m + corpo / upm), upm, 0) : L.formaDaArea(cfg.forma, borda ? m + corpo / upm : m, upm, gira ? corpo : 0);
  if (!f) throw new Error('escreva o tamanho em metros');
  const pessoal = !gira && cfg.alcance === 'pessoal' && b;
  let pos = pessoal ? { ...b.center } : cfg.pos && Number.isFinite(cfg.pos.x) && Number.isFinite(cfg.pos.y) ? { x: cfg.pos.x, y: cfg.pos.y } : null;
  if (!pos && b) pos = { ...b.center };
  if (!pos) {
    const [w, h] = await Promise.all([OBR.viewport.getWidth(), OBR.viewport.getHeight()]);
    pos = await OBR.viewport.inverseTransformPoint({ x: w / 2, y: h / 2 });
  }
  let rot = 0;
  if (gira) rot = Number.isFinite(cfg.rot) ? cfg.rot : cfg.noToken ? (await rumoDe(cfg.noToken, pos)) || 0 : 0;
  const cor = Object.prototype.hasOwnProperty.call(L.CORES_AREA, cfg.cor) ? L.CORES_AREA[cfg.cor] : L.CORES_AREA.ouro;
  return { dpi, upm, m, f, pos, gira, rot, cor, volta, traco: Math.max(3, Math.round(dpi * 0.03)) };
}
//  o adversário mais perto de quem lança (L.rumoInicial), em graus
async function rumoDe(tokenId, pos) {
  try {
    const todos = await tokens(), eu = todos.find(t => t.id === tokenId), lig = eu ? L.ligacao(eu) : null;
    const outros = todos.filter(t => t.id !== tokenId && t.position)
      .map(t => { const l = L.ligacao(t); return { x: t.position.x, y: t.position.y, t: l ? l.t : '', visivel: t.visible !== false }; });
    return L.rumoInicial(pos, lig ? lig.t : '', outros);
  } catch (e) { return null; }
}
//  o corpo (círculo ou polígono), na posição e no giro do molde
function corpoDaArea(md) {
  const b = md.f.forma === 'circulo'
    ? buildShape().shapeType('CIRCLE').width(md.f.r * 2).height(md.f.r * 2)
    : buildCurve().points(md.f.pontos.map(([x, y]) => ({ x, y }))).closed(true).tension(0);
  return b.position(md.pos).rotation(md.rot);
}
//  🎯 A PRÉVIA da mira: a mesma forma, tracejada, SÓ neste aparelho
//  (OBR.scene.local) — o fundo gira ou leva com o mouse até o clique
export const PREVIA = L.ID + '/previa';
export async function previaDaArea(cfg) {
  const md = await moldeDaArea(cfg);
  const item = corpoDaArea(md).fillColor(md.cor).fillOpacity(0.1).strokeColor(md.cor).strokeOpacity(0.95).strokeWidth(md.traco)
    .strokeDash([md.traco * 3, md.traco * 2]).layer('DRAWING').locked(true).disableHit(true)
    .name('Grifos Alados: mira').metadata({ [PREVIA]: true }).build();
  return { item, gira: md.gira, centro: { ...md.pos }, rot: md.rot, pos: { ...md.pos }, geo: md.f, cor: md.cor, traco: md.traco };
}
export async function criarArea(cfg) {
  const md = await moldeDaArea(cfg), { m, pos, cor } = md;
  const nome = String(cfg.nome || 'Área').trim().slice(0, 60) || 'Área';
  //  nasce: o 🔆 nasce com a área (o fundo pede ao Grifos para criá-lo e, depois de
  //  visto lá, marca `criado`); senão, `efeito` é um 🔆 que já existia (ou nenhum)
  //  ⏳ a duração: a de rodadas guarda a rodada e a vez em que nasceu (sem combate, o
  //  fundo do mestre começa a contar na primeira vez)
  const du = L.limparDuracao(cfg.du);
  //  ✨ (ideia 49) a magia de alvo de cena (ou sem duração) sai do mapa sozinha: id `owx`
  const nasce = cfg.efeito === 'novo', efeito = nasce ? novoIdDeEfeito(cfg.fx && (du === '' || du === 'cena') ? 'owx' : 'ow') : String(cfg.efeito || '').slice(0, 60);
  //  o que faz na hora: os dados rolam AGORA (todo mundo vê o mesmo número)
  const hora = L.limparHora(cfg.hora), rolado = {};
  if (hora && hora.dano) rolado.dano = L.rolarExpr(hora.dano);
  if (hora && hora.cura) rolado.cura = L.rolarExpr(hora.cura);
  //  quem lança fica de fora: do cone e da linha (saem dele), e da área de
  //  alcance PESSOAL que faz mal ("você é o ponto de origem e não é afetado",
  //  p. 225). A aura pessoal que ajuda (cura, ±) o pega.
  const alcance = Object.prototype.hasOwnProperty.call(L.ALCANCES_AREA, cfg.alcance) ? cfg.alcance : '';
  //  (12/12/2026, ideia 49) e quem a magia deixa de fora (`fora`: "as demais criaturas",
  //  "seus aliados"); o mal que só pega os inimigos não tira quem lança da aura
  const foraQuemLanca = md.gira || !!cfg.fora || (alcance === 'pessoal' && hora && (hora.dano || hora.cond) && (hora.quem === 'todos' || hora.quem === 'escolhe'));
  //  🧩 a área de várias peças: as que a mira marcou (ou, sem mira, um bloco de
  //  cubos / as linhas abertas em V ou X) — a 1ª é a área; as outras vão presas a ela
  const varias = L.ehDeVarias(cfg.forma), n = L.quantasPecas(cfg.forma, cfg.n);
  const pecas = !varias ? [] : Array.isArray(cfg.pecas) && cfg.pecas.length
    ? cfg.pecas.slice(0, n).map(p => ({ x: Number(p.x) || 0, y: Number(p.y) || 0, rot: Number(p.rot) || 0 }))
    : L.pecasPadrao(cfg.forma, n, pos, md.rot, m * md.upm);
  if (pecas.length) { pos.x = pecas[0].x; pos.y = pecas[0].y; md.rot = pecas[0].rot; }
  let vez = null;
  try { const v = (await OBR.room.getMetadata())[L.K.VEZ]; if (v && v.n) vez = { r: Number(v.r) || 1, n: String(v.n).slice(0, 60) }; } catch (e) {}
  const dados = L.limparArea({ nome, forma: cfg.forma, m, efeito, nasce, fx: nasce && !!cfg.fx, lado: cfg.lado, cor: cfg.cor,
    bonus: nasce ? cfg.bonus : '', contra: nasce ? cfg.contra : '',
    de: cfg.de, origem: foraQuemLanca && cfg.noToken ? cfg.noToken : '',
    al: md.gira ? '' : alcance, lt: !md.gira && L.METROS_ALCANCE[alcance] && cfg.noToken ? cfg.noToken : '', rq: cfg.rq,
    ma: nasce ? cfg.ma : null, mi: nasce ? cfg.mi : null, hora, rolado,
    n, partes: pecas.length ? L.partesDaArea(md.f.pontos, pecas, { x: pos.x, y: pos.y, rot: md.rot }) : [],
    du, r0: du.charAt(0) === 'r' && vez ? vez.r : 0, n0: du.charAt(0) === 'r' && vez ? vez.n : '',
    //  🔥 a magia da ficha: o custo e de qual ficha sai — o mestre desconta quando ela cai
    pm: cfg.pm, fp: cfg.fp, ft: cfg.ft });
  const meta = { [L.K.AREA]: dados };
  const vis = cfg.visivel !== false;
  let b = corpoDaArea(md).fillColor(cor).fillOpacity(0.16).strokeColor(cor).strokeOpacity(0.9).strokeWidth(md.traco)
    .layer('DRAWING').visible(vis).name('Área: ' + nome).metadata(meta);
  if (cfg.presa && cfg.noToken) b = b.attachedTo(cfg.noToken).disableAttachmentBehavior(['ROTATION', 'SCALE']);
  const area = b.build();
  //  o rótulo: na borda de cima do círculo e do quadrado; no MEIO do cone e da
  //  linha (15/12/2026). Ele vai preso sem girar junto (o texto não deita):
  //  quando a área gira, o fundo do mestre o leva de volta ao meio (fundo.js)
  const quadrada = cfg.forma === 'quadrado' || cfg.forma === 'cubos' || md.volta;
  const alto = md.f.forma === 'circulo' ? md.f.r : md.f.forma === 'poligono' && quadrada ? md.f.pontos[2][1] : 0;
  const meio = pecas.length ? null : L.lugarDoRotulo({ forma: md.f.forma, feitio: md.volta ? 'quadrado' : cfg.forma, pontos: md.f.pontos, x: pos.x, y: pos.y, rot: md.rot });
  const itens = [area];
  //  🧩 as outras peças: o mesmo desenho, presas à 1ª (andam, giram e saem com ela)
  for (const p of pecas.slice(1)) {
    itens.push(corpoDaArea(Object.assign({}, md, { pos: { x: p.x, y: p.y }, rot: p.rot })).fillColor(cor).fillOpacity(0.16).strokeColor(cor).strokeOpacity(0.9).strokeWidth(md.traco)
      .layer('DRAWING').visible(vis).locked(true).disableHit(true).name('Área: ' + nome).attachedTo(area.id)
      .metadata({ [L.K.PARTE]: { area: area.id } }).build());
  }
  //  o rótulo com o nome (sem a permissão de texto, a área vai sem ele)
  let comTexto = true;
  try { comTexto = await OBR.player.hasPermission('TEXT_CREATE'); } catch (e) {}
  if (comTexto) {
    itens.push(buildLabel().plainText(L.rotuloDaArea(dados, vez)).position(meio || { x: pos.x, y: pos.y - alto })
      .pointerDirection('DOWN').pointerWidth(0).pointerHeight(0).fontSize(13).fontWeight(700).fillColor('#ffffff').padding(4)
      .backgroundColor('#24283b').backgroundOpacity(0.85).cornerRadius(6).maxViewScale(2.5).minViewScale(0.6)
      .attachedTo(area.id).disableAttachmentBehavior(['ROTATION', 'SCALE']).layer('TEXT').locked(true).disableHit(true).visible(vis)
      .name('Grifos Alados').metadata({ [L.K.AREATXT]: { area: area.id } }).build());
  }
  await OBR.scene.items.addItems(itens);
  return { area, dados };
}
//  ✨ Põe a área e conta a todos o número que rolou (a escondida, não)
export async function porAreaNoMapa(cfg) {
  const r = await criarArea(cfg);
  const resumo = r.dados.hora ? L.resumoDaHora(r.dados.hora, r.dados.rolado) : '';
  if (resumo && cfg.visivel !== false) {
    OBR.broadcast.sendMessage(L.ID + '/rolou', { txt: '✨ ' + (r.dados.de ? r.dados.de + ' · ' : '') + r.dados.nome + ': ' + resumo }, { destination: 'ALL' }).catch(() => {});
  }
  return Object.assign(r, { resumo });
}
export async function tirarArea(id) { await OBR.scene.items.deleteItems([id]); }
//  ⚡ resolvida: o efeito na hora já foi aplicado (ou o mestre disse "agora não")
export async function marcarResolvida(id) {
  await OBR.scene.items.updateItems([id], its => { for (const it of its) if (it.metadata[L.K.AREA]) it.metadata[L.K.AREA].resolvido = true; });
}
//  🎯 mirar com o mouse: o fundo (que vive enquanto a sala está aberta) cuida.
//  A área NOVA é mirada antes de existir: o fundo põe a prévia e, no clique,
//  a área de verdade — e responde em `/posta` com o mesmo `pedido`.
export function mirarArea(id) {
  return OBR.broadcast.sendMessage(L.ID + '/mirar', { id }, { destination: 'LOCAL' }).catch(() => {});
}
export function mirarNovaArea(cfg, pedido) {
  return OBR.broadcast.sendMessage(L.ID + '/mirar-nova', { cfg, pedido }, { destination: 'LOCAL' });
}
export function cancelarMira() {
  return OBR.broadcast.sendMessage(L.ID + '/mirar-cancelar', {}, { destination: 'LOCAL' }).catch(() => {});
}
//  `owx` (ideia 49): a magia de alvo que sai do mapa sozinha depois de pegar quem pegou
function novoIdDeEfeito(p) { return (p || 'ow') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
//  A área como a lógica a enxerga (posição, giro, escala e a forma de agora)
export function geometriaDaArea(it) {
  const m = it.metadata && it.metadata[L.K.AREA];
  if (!m) return null;
  //  `forma` vira a GEOMETRIA (círculo ou polígono, para a conta de quem está
  //  dentro); `feitio` guarda o que o mestre escolheu (cone, linha, quadrado…)
  const limpa = L.limparArea(m);
  const g = Object.assign(limpa, { feitio: limpa.forma, id: it.id, forma: 'circulo', x: it.position.x, y: it.position.y, rot: it.rotation || 0, escala: it.scale || { x: 1, y: 1 }, visivel: it.visible !== false,
    autorId: String(it.createdUserId || '') });
  //  🧩 a de várias peças conta pelas peças guardadas (a 1ª é só uma delas)
  if (limpa.partes.length) { g.forma = 'multi'; g.partes = limpa.partes; }
  else if (it.type === 'CURVE') { g.forma = 'poligono'; g.pontos = (it.points || []).map(p => [p.x, p.y]); }
  else g.r = (it.width || 0) / 2;
  return g;
}
export async function irAte(tokenId, quadrados = 4) {
  const [b, dpi] = await Promise.all([OBR.scene.items.getItemBounds([tokenId]), OBR.scene.grid.getDpi()]);
  const m = dpi * quadrados;
  await OBR.viewport.animateToBounds({ min: { x: b.center.x - m, y: b.center.y - m }, max: { x: b.center.x + m, y: b.center.y + m }, width: 2 * m, height: 2 * m, center: b.center });
}
export async function aplicarTema() {
  const pinta = t => {
    const r = document.documentElement.style;
    r.setProperty('--obr-fundo', t.background.default); r.setProperty('--obr-papel', t.background.paper);
    r.setProperty('--obr-tinta', t.text.primary); r.setProperty('--obr-apagado', t.text.secondary);
    r.setProperty('--obr-cor', t.primary.main);
    document.documentElement.dataset.tema = t.mode === 'LIGHT' ? 'claro' : 'escuro';
  };
  try { pinta(await OBR.theme.getTheme()); OBR.theme.onChange(pinta); } catch (e) {}
}
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
