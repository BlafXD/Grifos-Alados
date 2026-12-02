// ═══════════════════════════════════════════════════════════════════
//  OWLBEAR/FUNDO.JS — roda escondido em todo mundo que entra na sala.
//
//  NO MESTRE (GM): lê o resumo da mesa e desenha. O PV e as condições são
//  desenhos LOCAIS (OBR.scene.local): ficam só no aparelho dele, nem passam
//  pelo Owlbear. A auréola de quem está na vez e o alcance de deslocamento
//  de um PERSONAGEM vão para a cena (todo mundo vê, se o token for visível).
//  Na troca de vez: aviso, câmera até o token, e a vez publicada na sala
//  (só NOMES) para o painel dos jogadores.
//
//  NO JOGADOR: nada de banco nem de número. Só ouve a vez publicada pelo
//  mestre — e, se ele quiser, a câmera dele vai junto e chega um aviso.
// ═══════════════════════════════════════════════════════════════════
import { buildLabel, buildShape, buildCurve } from 'https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm';
import { OBR, L, sessao, prefs, tokens, irAte, marcarVisto, codigoDaSala, pedir, geometriaDaArea } from './sessao.js';

let papel = 'PLAYER', s = null, mesa = null, cenaPronta = false, grade = null, opc = L.opcoes();
let chaveVez = '', inicioVez = null, vezJogPublicada = '', vezJogVista = '';
let fila = Promise.resolve(), timer = 0, batida = 0;

OBR.onReady(async () => {
  papel = await OBR.player.getRole();
  OBR.player.setMetadata({ [L.K.EXT]: { v: L.VERSAO } }).catch(() => {});
  OBR.player.onChange(p => { if (p.role !== papel) { papel = p.role; religar(); } });

  const md = await OBR.room.getMetadata();
  opc = L.opcoes(md[L.K.OPC]);
  OBR.room.onMetadataChange(m => {
    const n = L.opcoes(m[L.K.OPC]);
    if (JSON.stringify(n) !== JSON.stringify(opc)) { opc = n; agendar(); }
    ouvirVez(m[L.K.VEZ]);
  });
  vezJogVista = chaveDaVezJog(md[L.K.VEZ]);   // o que já estava não avisa

  cenaPronta = await OBR.scene.isReady();
  if (cenaPronta) await lerGrade();
  OBR.scene.onReadyChange(async r => { cenaPronta = r; chaveVez = ''; inicioVez = null; if (r) await lerGrade(); agendar(); });
  OBR.scene.grid.onChange(async () => { await lerGrade(); agendar(); });
  OBR.scene.items.onChange(() => agendar());
  //  o painel guardou outro código (ou esqueceu): reconecta. Preferência
  //  mudada não precisa — ela é lida na hora de usar.
  OBR.broadcast.onMessage(L.ID + '/pedir-areas', () => contarAreas());   // o painel abriu agora
  OBR.broadcast.onMessage(L.ID + '/religar', () => {
    if (JSON.stringify(codigoDaSala()) !== JSON.stringify((s && s.st.cod) || null)) religar(); else agendar();
  });

  //  o botão direito no token (só o mestre): ligar, dano, cura, condição
  OBR.contextMenu.create({
    id: L.ID + '/menu',
    icons: [{ icon: '/owlbear/icone.svg', label: 'Grifos Alados',
      filter: { every: [{ key: 'layer', value: 'CHARACTER', coordinator: '||' }, { key: 'layer', value: 'MOUNT' }], roles: ['GM'] } }],
    embed: { url: '/owlbear/menu.html', height: 470 },
  });
  religar();
});

async function lerGrade() {
  try {
    const [dpi, escala, metrica, tipo] = await Promise.all([OBR.scene.grid.getDpi(), OBR.scene.grid.getScale(), OBR.scene.grid.getMeasurement(), OBR.scene.grid.getType()]);
    grade = { dpi, escala: escala && escala.parsed, metrica, tipo };
  } catch (e) { grade = null; }
}

function religar() {
  if (s) { s.fechar(); s = null; }
  clearInterval(batida); mesa = null; chaveVez = ''; inicioVez = null;
  if (papel === 'GM') {
    s = sessao(st => { mesa = st.estado === 'negado' ? null : st.mesa; agendar(); });
    if (s.st.cod) {
      const bate = () => marcarVisto(s.st).catch(() => {});
      bate(); batida = setInterval(bate, 30000);
    }
  }
  agendar();
}

function agendar() {
  clearTimeout(timer);
  timer = setTimeout(() => { fila = fila.then(desenhar).catch(e => console.warn('[grifos] desenhar:', e)); }, 90);
}

async function desenhar() {
  if (papel !== 'GM' || !cenaPronta) return;
  const todos = await tokens();
  const ini = mesa && mesa.ini;
  const vezTok = ini ? L.tokenDe(ini.vez, todos) : null, proxTok = ini ? L.tokenDe(ini.prox, todos) : null;
  const precisam = todos.filter(t => t === vezTok || t === proxTok || L.dadoDe(L.ligacao(t), mesa));
  await Promise.all(precisam.map(async t => { t.b = await OBR.scene.items.getItemBounds([t.id]); }));

  //  A VEZ MUDOU: guarda de onde o token começou (o alcance fica ali
  //  enquanto ele anda), avisa, leva a câmera e conta para os jogadores
  const k = ini && ini.vez && ini.vez.n ? (ini.r || 1) + '|' + (ini.vez.t || '') + ':' + (ini.vez.id || '') + ':' + ini.vez.n : '';
  if (k !== chaveVez) {
    const primeira = !chaveVez;
    chaveVez = k;
    inicioVez = vezTok && vezTok.b ? { x: vezTok.b.center.x, y: vezTok.b.center.y } : null;
    if (k && !primeira) aoMudarVez(ini, vezTok);
  } else if (vezTok && vezTok.b && !inicioVez) inicioVez = { x: vezTok.b.center.x, y: vezTok.b.center.y };
  await publicarVez(ini, vezTok);

  //  ⏸ pausado: nada no mapa (a vez continua sendo contada, para a volta)
  const plano = prefs('GM').pausa ? [] : L.plano({ tokens: precisam, mesa, opc, grade, vez: vezTok, prox: proxTok, inicioVez });
  await sincronizar(OBR.scene.local, plano.filter(p => p.camada === 'local'));
  await sincronizar(OBR.scene.items, plano.filter(p => p.camada === 'cena'));
  await conferirAreas(precisam);
}

// ── ✨ QUEM ESTÁ EM CADA ÁREA ────────────────────────────────────────
//  Conta de novo a cada mudança da cena (alguém andou, a área foi arrastada).
//  O painel recebe a lista; e, se a área está ligada a um 🔆 efeito do
//  Grifos, quem está dentro vira os alvos dele — mandado só quando muda, e
//  com um respiro, para não disparar a cada passo do arrasto.
let areasAgora = [], enviadas = {}, esperaArea = 0;
async function conferirAreas(tokensComCaixa) {
  const itens = await OBR.scene.items.getItems(i => !!(i.metadata && i.metadata[L.K.AREA]));
  areasAgora = itens.map(geometriaDaArea).filter(Boolean).map(a => Object.assign(a, { dentro: L.quemEstaDentro(a, tokensComCaixa, mesa, a.lado) }));
  contarAreas();
  if (!s || !s.st.cod || !mesa) return;
  clearTimeout(esperaArea);
  esperaArea = setTimeout(() => { fila = fila.then(mandarAlvos).catch(e => console.warn('[grifos] área:', e)); }, 600);
}
function contarAreas() {
  const efs = (mesa && mesa.efeitos) || {};
  OBR.broadcast.sendMessage(L.ID + '/areas', areasAgora.map(a => ({ id: a.id, nome: a.nome, forma: a.forma, m: a.m, visivel: a.visivel,
    efeito: a.efeito, nasce: a.nasce, criado: a.criado, ligadoA: a.efeito && efs[a.efeito] ? efs[a.efeito].n : '',
    dentro: a.dentro.map(x => ({ t: x.t, id: x.id, n: x.n, rel: x.rel, token: x.token })) })), { destination: 'LOCAL' }).catch(() => {});
}
async function mandarAlvos() {
  if (!s || !s.st.cod || !mesa) return;
  const p = L.planoDasAreas(areasAgora, mesa.efeitos, mesa.ef === 1, enviadas);
  //  mexer na cena primeiro: a mudança chama outro desenho, que conta de novo
  if (p.marcarCriado.length) await OBR.scene.items.updateItems(p.marcarCriado, its => { for (const it of its) it.metadata[L.K.AREA].criado = true; });
  if (p.soltar.length) await OBR.scene.items.updateItems(p.soltar, its => { for (const it of its) { it.metadata[L.K.AREA].efeito = ''; it.metadata[L.K.AREA].nasce = false; } });
  if (p.tirar.length) {
    await OBR.scene.items.deleteItems(p.tirar);
    OBR.notification.show('✨ ' + p.tirar.length + (p.tirar.length === 1 ? ' área saiu do mapa: o efeito dela foi encerrado no Grifos' : ' áreas saíram do mapa: os efeitos foram encerrados no Grifos')).catch(() => {});
  }
  for (const x of p.pedidos) {
    try { await pedir(s.st, Object.assign({ tipo: 'area' }, x)); }
    catch (err) { delete p.enviadas[x.efeito]; console.warn('[grifos] área:', err && err.message); }
  }
  enviadas = p.enviadas;
}

function aoMudarVez(ini, vezTok) {
  const p = prefs('GM');
  if (p.avisar) {
    const txt = '⚔ Vez de ' + ini.vez.n + ' · rodada ' + (ini.r || 1) + (vezTok ? '' : ' — sem token ligado: botão direito no token → Grifos Alados');
    OBR.notification.show(txt, vezTok ? 'DEFAULT' : 'WARNING').catch(() => {});
  }
  if (vezTok && p.seguir) irAte(vezTok.id).catch(() => {});
}

//  Para o painel dos jogadores: SÓ nomes, rodada e o token (se ele for
//  visível — o escondido não entrega onde está).
async function publicarVez(ini, vezTok) {
  const v = ini && ini.vez ? {
    n: ini.vez.n || '', r: ini.r || 1, tok: vezTok && vezTok.visible ? vezTok.id : null,
    ordem: (ini.ordem || []).slice(0, 40).map(l => ({ n: l.n || '', vez: !!l.vez, morto: !!l.morto })),
  } : null;
  const j = JSON.stringify(v);
  if (j === vezJogPublicada) return;
  vezJogPublicada = j;
  await OBR.room.setMetadata({ [L.K.VEZ]: v ? Object.assign(v, { em: Date.now() }) : null });
}
const chaveDaVezJog = v => (v && v.n ? (v.r || 1) + '|' + v.n + '|' + (v.tok || '') : '');
function ouvirVez(v) {
  if (papel === 'GM') return;
  const k = chaveDaVezJog(v);
  if (!k || k === vezJogVista) return;
  vezJogVista = k;
  const p = prefs('PLAYER');
  if (p.avisar) OBR.notification.show('⚔ Vez de ' + v.n + ' · rodada ' + (v.r || 1)).catch(() => {});
  if (p.seguir && v.tok) irAte(v.tok).catch(() => {});
}

// ── DESENHAR SÓ A DIFERENÇA ─────────────────────────────────────────
async function sincronizar(api, desejados) {
  const existentes = await api.getItems(i => !!(i.metadata && i.metadata[L.K.ITEM]));
  const { apagar, criar } = L.diferenca(desejados, existentes);
  if (apagar.length) await api.deleteItems(apagar);
  if (criar.length) await api.addItems(criar.map(construir));
}

function construir(d) {
  const dpi = (grade && grade.dpi) || 150;
  const meta = { [L.K.ITEM]: { chave: d.chave, v: L.DESENHO, sig: L.sig(d) } };
  const fim = b => b.locked(true).disableHit(true).visible(!!d.visivel).name('Grifos Alados').metadata(meta).build();
  if (d.tipo === 'rotulo' || d.tipo === 'aparente' || d.tipo === 'nota') {
    const fundo = d.tipo === 'rotulo' ? d.cor : d.tipo === 'nota' ? '#6b5413' : '#24283b';
    let b = buildLabel().plainText(d.texto).position({ x: d.x, y: d.y })
      .pointerWidth(0).pointerHeight(0).pointerDirection(d.tipo === 'rotulo' ? 'UP' : 'DOWN')
      .fontSize(d.fonte).fontWeight(700).fillColor('#ffffff').lineHeight(1.2).padding(4)
      .backgroundColor(fundo).backgroundOpacity(d.tipo === 'nota' ? 0.85 : 0.92).cornerRadius(6)
      //  rótulo do Owlbear tem tamanho de TELA: afastando o zoom ele encolhe
      //  junto com o mapa (não cobre os tokens); chegando perto, cresce pouco
      .maxViewScale(2.5).minViewScale(0.6);
    if (d.tipo === 'nota') b = b.layer('TEXT');
    else b = b.attachedTo(d.token).layer('ATTACHMENT').disableAttachmentBehavior(['ROTATION']);
    return fim(b);
  }
  if (d.tipo === 'anel') {
    return fim(buildShape().shapeType('CIRCLE').width(d.d).height(d.d).position({ x: d.x, y: d.y })
      .fillOpacity(0).strokeColor(d.cor).strokeOpacity(d.opac).strokeWidth(d.traco)
      .strokeDash(d.tracejado ? [d.traco * 3, d.traco * 2] : [])
      .attachedTo(d.token).layer('PROP').disableAttachmentBehavior(['ROTATION', 'SCALE']));
  }
  if (d.tipo === 'alcance') {
    //  o dobro (andar duas vezes) é o mesmo contorno, mais fino e sem preenchimento
    const traco = Math.max(3, Math.round(dpi * (d.fraco ? 0.02 : 0.03))), tr = d.fraco ? [traco * 2, traco * 3] : [traco * 4, traco * 3];
    const enche = d.fraco ? 0 : 0.08, linha = d.fraco ? 0.45 : 0.75;
    if (d.forma === 'circulo') {
      return fim(buildShape().shapeType('CIRCLE').width(d.raio * 2).height(d.raio * 2).position({ x: d.x, y: d.y })
        .fillColor('#ffd23f').fillOpacity(enche).strokeColor('#ffd23f').strokeOpacity(linha).strokeWidth(traco).strokeDash(tr).layer('DRAWING'));
    }
    return fim(buildCurve().points(d.pontos.map(([x, y]) => ({ x, y }))).position({ x: d.x, y: d.y }).closed(true).tension(0)
      .fillColor('#ffd23f').fillOpacity(enche).strokeColor('#ffd23f').strokeOpacity(linha).strokeWidth(traco).strokeDash(tr).layer('DRAWING'));
  }
  throw new Error('desenho desconhecido: ' + d.tipo);
}
