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
//
//  (02/12/2026) EM TODOS: o aviso das 🎲 rolagens do Grifos (o mestre põe as
//  últimas na sala), o aviso da área posta com dano/teste, e a 🎯 mira com o
//  mouse — a área nova é mirada ANTES de existir e nasce já virada no clique.
//  NO MESTRE: a área com efeito NA HORA abre o painel (o ⚡ resolver) e põe o
//  número no escudo.
//  (02/12/2026, noite) A magia mandada pelo 🎯 da FICHA começa a mira sozinha
//  no aparelho de quem lança (🙋 você); o 📏 alcance da magia aparece
//  tracejado e a área não passa dele; e quem pôs a área recebe o ✔ resultado
//  quando o mestre aplica.
// ═══════════════════════════════════════════════════════════════════
import { buildLabel, buildShape, buildCurve, buildPath } from './vendor/obr-sdk-3.1.0.js'; // cópia guardada, ver vendor/LEIA-ME.md (09/12/2026)
import { OBR, L, sessao, prefs, tokens, irAte, marcarVisto, codigoDaSala, pedir, geometriaDaArea, previaDaArea, porAreaNoMapa, PREVIA,
  guardarModelo, voce, guardarResultado, podePorArea, lerParedes, coberturaEntre } from './sessao.js';

let papel = 'PLAYER', s = null, mesa = null, cenaPronta = false, grade = null, opc = L.opcoes();
let chaveVez = '', inicioVez = null, vezJogPublicada = '', vezJogVista = '', viEspera = false, espJogVista = '';
let fila = Promise.resolve(), timer = 0, batida = 0;
//  🧱 (09/12/2026, ideia 21) as paredes da névoa NESTE aparelho (L.paredesDosItens) e a assinatura delas
let paredes = [], sigPar = L.sigParedes([]);
const rolVistas = new Set();
let rolAgora = [];   // as rolagens da sala de agora (o painel pede uma pelo id: 🎯 da ficha)

OBR.onReady(async () => {
  papel = await OBR.player.getRole();
  contarFicha();
  OBR.player.onChange(p => { if (p.role !== papel) { papel = p.role; contarFicha(); religar(); } });
  //  🗡 o mestre vê o que cada jogador selecionou (o alvo do ataque)
  OBR.party.onChange(ps => { if (papel === 'GM') filaAlvo = filaAlvo.then(() => conferirAlvos(ps)).catch(() => {}); });

  const md = await OBR.room.getMetadata();
  opc = L.opcoes(md[L.K.OPC]);
  OBR.room.onMetadataChange(m => {
    const n = L.opcoes(m[L.K.OPC]);
    if (JSON.stringify(n) !== JSON.stringify(opc)) { opc = n; agendar(); }
    ouvirVez(m[L.K.VEZ]);
    ouvirRolagens(m[L.K.ROL]);
  });
  vezJogVista = chaveDaVezJog(md[L.K.VEZ]);   // o que já estava não avisa
  espJogVista = chaveDaEspera(md[L.K.VEZ]);
  rolAgora = L.limparRolagens(md[L.K.ROL] && md[L.K.ROL].l);
  for (const r of rolAgora) rolVistas.add(r.id);
  //  🎯 o painel pediu para mirar a magia que uma ficha mandou (o botão dela)
  OBR.broadcast.onMessage(L.ID + '/mirar-pedido', ev => {
    const id = ev && ev.data && String(ev.data.id || '');
    const r = id && rolAgora.find(x => x.id === id);
    if (r) pedidoDaFicha(r, true); else responder({ pedido: 'f' + id.slice(0, 30), erro: 'esse pedido da ficha já saiu da lista — mande de novo pela ficha' });
  });
  //  ✨ (03/12/2026, ideia 3) a LISTA DA VEZ: o painel pediu uma magia da ficha
  //  (a do token dela — o mestre grava lá) com a chave que ele deu. A mira é a
  //  mesma do 🎯 da ficha; o PM só sai quando a área cai.
  OBR.broadcast.onMessage(L.ID + '/mirar-magia', ev => naFila(async () => {
    const d = ev && ev.data, f = d ? String(d.f || '') : '', i = d ? String(d.i || '') : '', rq = d ? String(d.rq || '') : '', t = d && d.t === 'c' ? 'c' : 'f';
    if (!f || !i || !/^[A-Za-z0-9_-]{1,40}$/.test(rq)) return;
    let tok = null;
    try { tok = L.tokenDe({ t, id: f }, await tokens()); } catch (e) {}
    const x = tok ? L.limparCatalogo(tok.metadata && tok.metadata[L.K.CAT]).find(y => y.i === i) : null;
    if (!x) return responder({ pedido: 'f' + rq, erro: 'essa magia não está mais na lista da ficha' });
    //  🔍 sem PM bastante (03/12/2026, escolha dele): a mira abre SÓ PARA VER — o
    //  tamanho, o alcance e quem pega aparecem, mas o clique não lança
    pedidoDaFicha({ id: rq, ar: x, f, t, cat: true, soVer: !!x.s }, true);
  }));
  //  ✔ o mestre aplicou a área que ESTE aparelho pôs: o resultado fica guardado
  //  (o painel mostra quando abrir) e chega um aviso
  OBR.broadcast.onMessage(L.ID + '/resultado', ev => {
    const d = ev && ev.data;
    let eu = '';
    try { eu = OBR.player.id; } catch (e) {}
    if (!d || !eu || d.para !== eu) return;
    const res = L.limparResultado(d);
    if (!res) return;
    guardarResultado(res);
    OBR.broadcast.sendMessage(L.ID + '/resultado-chegou', {}, { destination: 'LOCAL' }).catch(() => {});
    if (prefs(papel).avisarRol) OBR.notification.show(L.textoDoResultado(res), 'SUCCESS').catch(() => {});
  });
  //  💥 (12/12/2026, ideia 50) o dano ou o teste foi para a MINHA ficha: o pop-up
  //  abre no site, e o recado aqui chama quem está olhando o mapa
  OBR.broadcast.onMessage(L.ID + '/na-ficha', ev => {
    const d = ev && ev.data, v = papel === 'GM' ? null : voce();
    if (!d || typeof d.x !== 'string' || !v || v.t !== 'f' || v.id !== d.f || !prefs(papel).avisar) return;
    OBR.notification.show(d.x.slice(0, 180), 'WARNING').catch(() => {});
  });
  //  ✨ alguém pôs uma área com dano/teste: o aviso chega a todos
  OBR.broadcast.onMessage(L.ID + '/rolou', ev => {
    const t = ev && ev.data && typeof ev.data.txt === 'string' ? ev.data.txt.slice(0, 200) : '';
    if (t && prefs(papel).avisarRol) OBR.notification.show(t, 'INFO').catch(() => {});
  });
  OBR.broadcast.onMessage(L.ID + '/mirar', ev => { if (ev && ev.data && ev.data.id) naFila(() => mirar(String(ev.data.id))); });
  //  🎯 a área NOVA, mirada antes de existir (o painel manda o que ela é)
  OBR.broadcast.onMessage(L.ID + '/mirar-nova', ev => {
    const d = ev && ev.data;
    if (!d || !d.cfg || typeof d.cfg !== 'object') return;
    const pedido = String(d.pedido || '').slice(0, 40);
    responder({ pedido, recebido: true });   // o painel sabe na hora que o fundo está vivo
    naFila(() => mirarNova(d.cfg, pedido));
  });
  OBR.broadcast.onMessage(L.ID + '/mirar-cancelar', () => naFila(() => terminarMira(true)));
  //  🧩 do painel: "✔ Pôr as marcadas" (área de várias peças) e "⇄ a outra forma" (Katana)
  //  (o ✔ do painel põe SÓ as marcadas: o mouse está no painel, não no mapa)
  OBR.broadcast.onMessage(L.ID + '/mira-pronto', () => naFila(() => {
    if (!(mira && mira.multi && mira.multi.pecas.length)) return null;
    return terminarMira(false);
  }));
  OBR.broadcast.onMessage(L.ID + '/mira-trocar', () => naFila(() => (mira ? trocarForma(mira) : null)));

  cenaPronta = await OBR.scene.isReady();
  if (cenaPronta) { await lerGrade(); limparPrevias(); trocarParedes(await lerParedes()); agendarSombras(); }   // a prévia de uma mira que ficou pela metade
  OBR.scene.onReadyChange(async r => {
    cenaPronta = r; chaveVez = ''; inicioVez = null;
    //  ✋ outra cena: as sustentadas da cena velha não "saíram do mapa" (não larga a linha)
    sustNoMapa.clear();
    if (!r && mira) naFila(() => terminarMira(true, true));   // trocou de cena no meio da mira
    if (r) { await lerGrade(); trocarParedes(await lerParedes()); }
    agendar(); agendarSombras();
  });
  OBR.scene.grid.onChange(async () => { await lerGrade(); agendar(); agendarSombras(); });
  OBR.scene.items.onChange(() => { agendar(); agendarSombras(); });
  //  🧱 as paredes da névoa moram na cena LOCAL: mudou alguma (a porta abriu,
  //  o mestre desenhou outra), conta de novo quem a área pega e a sombra dela
  OBR.scene.local.onChange(its => { if (trocarParedes(L.paredesDosItens((its || []).filter(i => i && i.type === 'WALL')))) { agendar(); agendarSombras(); } });
  //  o painel guardou outro código (ou esqueceu): reconecta. Preferência
  //  mudada não precisa — ela é lida na hora de usar.
  OBR.broadcast.onMessage(L.ID + '/pedir-areas', () => contarAreas());   // o painel abriu agora
  OBR.broadcast.onMessage(L.ID + '/religar', () => {
    contarFicha();      // o 🙋 você pode ter mudado
    if (JSON.stringify(codigoDaSala()) !== JSON.stringify((s && s.st.cod) || null)) religar(); else agendar();
  });

  //  o botão direito no token (só o mestre): ligar, dano, cura, condição
  OBR.contextMenu.create({
    id: L.ID + '/menu',
    icons: [{ icon: '/owlbear/icone.svg', label: 'Grifos Alados',
      filter: { every: [{ key: 'layer', value: 'CHARACTER', coordinator: '||' }, { key: 'layer', value: 'MOUNT' }], roles: ['GM'] } }],
    embed: { url: '/owlbear/menu.html', height: 470 },
  });
  //  ✨ (08/12/2026, ideia 19) a versão do site: a de agora, e de 3 em 3 min
  //  (o painel que abre depois pergunta se já saiu outra)
  OBR.broadcast.onMessage(L.ID + '/versao-pergunta', () => { if (VER.nova) OBR.broadcast.sendMessage(L.ID + '/versao', VER.nova, { destination: 'LOCAL' }).catch(() => {}); });
  conferirVersao();
  setInterval(() => { if (typeof document === 'undefined' || document.visibilityState !== 'hidden') conferirVersao(); }, 3 * 60 * 1000);
  religar();
});

// ═══ ✨ O SITE ATUALIZOU (08/12/2026, ideia 19) ════════════════════
//  O mesmo aviso do Grifos (js/versao.js), dentro da sala: o fundo pergunta
//  qual versão está no ar (../api/versao). Se mudou desde que a sala abriu,
//  busca de novo na rede os arquivos da extensão — a Vercel deixa o
//  navegador guardar cada um por 5 min (vercel.json), e sem isso o F5 logo
//  depois do aviso podia trazer o código velho —, avisa UMA vez e conta ao
//  painel, que mostra a linha no alto até o F5. Fora da Vercel, calado.
const VER = { ini: null, n0: '', vista: '', parado: false, nova: null };
const ARQS_EXT = ['fundo.html', 'fundo.js', 'painel.html', 'painel.js', 'menu.html', 'menu.js', 'logica.js', 'sessao.js', 'banco.js', 'estilo.css', 'manifest.json', '../js/firebase-config.js'];
const CH_VERSAO = 'grifosOwlbear.versao';
const naWeb = () => typeof location !== 'undefined' && /^https?:$/.test(location.protocol);
const daqui = a => new URL(a, location.href).href;
async function conferirVersao() {
  if (VER.parado || !naWeb()) return;
  let j = null;
  try {
    const r = await fetch(daqui('../api/versao'), { cache: 'no-store' });
    if (r.status === 404 || r.status === 405) { VER.parado = true; return; }
    if (!r.ok) return;
    j = await r.json();
  } catch (e) { return; }
  const v = j && typeof j.v === 'string' ? j.v.trim().slice(0, 80) : '';
  if (!v) { VER.parado = true; return; }
  const n = typeof j.n === 'string' ? j.n.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
  let antes = '';
  try { antes = localStorage.getItem(CH_VERSAO) || ''; localStorage.setItem(CH_VERSAO, v); } catch (e) {}
  if (VER.ini === null) {
    VER.ini = v; VER.n0 = n;
    //  a sala abriu com o código que estava guardado no navegador, e saiu
    //  versão desde a última vez: o código pode ser o velho
    if (antes && antes !== v && veioDoCache()) return avisarVersao(v, n);
    return;
  }
  if (v === VER.ini || v === VER.vista) return;
  return avisarVersao(v, n !== VER.n0 ? n : '');
}
//  o fundo.js desta sala veio do cache do navegador (não da rede)?
function veioDoCache() {
  try {
    const e = performance.getEntriesByName(daqui('fundo.js'))[0];
    return !!e && e.transferSize === 0 && e.decodedBodySize > 0;
  } catch (er) { return false; }
}
async function avisarVersao(v, n) {
  VER.vista = v; VER.nova = { v: v, n: n || '' };
  await Promise.all(ARQS_EXT.map(a => fetch(daqui(a), { cache: 'reload' }).catch(() => null)));
  OBR.notification.show('✨ O Grifos Alados atualizou' + (n ? ': ' + n : '') + ' — aperte F5 para usar a versão nova', 'INFO').catch(() => {});
  OBR.broadcast.sendMessage(L.ID + '/versao', VER.nova, { destination: 'LOCAL' }).catch(() => {});
}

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
    s = sessao(st => { mesa = st.estado === 'negado' ? null : st.mesa; avisoDoGrifos(); miraDoGrifos(); agendar(); });
    if (s.st.cod) {
      const bate = () => marcarVisto(s.st).catch(() => {});
      bate(); batida = setInterval(bate, 30000);
    }
  }
  agendar(); agendarSombras();
}

// ═══ 🗡 O ALVO PELO MAPA (08/12/2026, ideia 1) ══════════════════════
//  O jogador seleciona o token de uma criatura: a ficha dele passa a mirar
//  aquela criatura no Grifos (o 🎯 e o dano chegam à fila 🗡 Ataques do
//  mestre já com o alvo). O fundo do jogador conta qual é a ficha dele (🙋
//  você) nos dados de jogador; o mestre vê a seleção de cada um (OBR.party)
//  e manda o pedido `alvo`, que a ponte grava na mesa. Só o que mudou sai —
//  selecionar outra coisa (ou nada) não apaga a escolha.
function contarFicha() {
  const v = papel === 'GM' ? null : voce();
  OBR.player.setMetadata({ [L.K.EXT]: Object.assign({ v: L.VERSAO }, v ? { f: v.id } : {}) }).catch(() => {});
}
const alvoVisto = new Map();
let filaAlvo = Promise.resolve();      // um jogador por vez, na ordem (a seleção muda rápido)
//  🧱 (09/12/2026, ideia 21) a cobertura vai junto (p. 239): do token da ficha
//  até o da criatura, pelas paredes da névoa e pelos outros tokens no meio.
//  ficha → { tok (o da criatura), alvo, cob } — o desenho refaz quando alguém anda.
const alvosAtivos = new Map();
async function coberturaDaFicha(fi, tokAlvo, todos) {
  const t = L.tokenDe({ t: 'f', id: fi }, todos || await tokens());
  return t ? L.letraDaCobertura(await coberturaEntre(t.id, tokAlvo, paredes)) : '';
}
//  as regras do banco ainda sem o `cob` (o mestre não colou as novas): vai sem ele
async function pedirAlvo(ped) {
  try { await pedir(s.st, ped); }
  catch (e) {
    if (!ped.cob) throw e;
    const sem = Object.assign({}, ped);
    delete sem.cob;
    await pedir(s.st, sem);
  }
}
async function conferirAlvos(jogadores) {
  if (papel !== 'GM' || !s || !s.st.cod) return;
  for (const p of jogadores || []) {
    const sel = p && Array.isArray(p.selection) ? p.selection : [];
    if (sel.length !== 1) continue;
    let it = null;
    try { it = (await OBR.scene.items.getItems([sel[0]]))[0] || null; } catch (e) { it = null; }
    const ped = L.pedidoDeAlvo(p, it);
    if (!ped) continue;
    const k = ped.fi + '>' + ped.alvo.id;
    if (alvoVisto.get(p.connectionId) === k) continue;
    alvoVisto.set(p.connectionId, k);
    let cob = '';
    try { cob = await coberturaDaFicha(ped.fi, it.id); } catch (e) { cob = ''; }
    if (cob) ped.cob = cob;
    try {
      await pedirAlvo(ped);
      alvosAtivos.set(ped.fi, { tok: it.id, alvo: ped.alvo, cob });
    } catch (e) { alvoVisto.delete(p.connectionId); }
  }
}
//  alguém andou (ou a porta abriu): a cobertura de cada alvo escolhido no mapa
//  é contada de novo, e só a que MUDOU vai ao Grifos
let sigCobertura = '';
async function atualizarCoberturas(todos) {
  if (papel !== 'GM' || !alvosAtivos.size || !s || !s.st.cod) return;
  const sg = sigPar + '|' + todos.map(t => t.id + '@' + Math.round(t.position.x) + ',' + Math.round(t.position.y) + (t.visible === false ? '-' : '')).join(';');
  if (sg === sigCobertura) return;
  sigCobertura = sg;
  for (const [fi, a] of [...alvosAtivos]) {
    if (!todos.some(t => t.id === a.tok)) { alvosAtivos.delete(fi); continue; }
    let cob = '';
    try { cob = await coberturaDaFicha(fi, a.tok, todos); } catch (e) { continue; }
    if (cob === a.cob) continue;
    const antes = a.cob;
    a.cob = cob;
    try { await pedirAlvo(Object.assign({ tipo: 'alvo', alvo: a.alvo, fi }, cob ? { cob } : {})); }
    catch (e) { a.cob = antes; sigCobertura = ''; }
  }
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
  //  enquanto ele anda), avisa, leva a câmera e conta para os jogadores.
  //  ⏳ A lista montada ESPERANDO as iniciativas não tem vez ainda: quando o
  //  combate começa, a primeira vez também avisa (ela não é "a que já estava").
  const k = ini && ini.vez && ini.vez.n ? (ini.r || 1) + '|' + (ini.vez.t || '') + ':' + (ini.vez.id || '') + ':' + ini.vez.n : '';
  const esperando = !!(ini && !ini.vez && (ini.ordem || []).length);
  if (k !== chaveVez) {
    const primeira = !chaveVez && !viEspera;
    chaveVez = k;
    inicioVez = vezTok && vezTok.b ? { x: vezTok.b.center.x, y: vezTok.b.center.y } : null;
    if (k && !primeira) aoMudarVez(ini, vezTok);
  } else if (vezTok && vezTok.b && !inicioVez) inicioVez = { x: vezTok.b.center.x, y: vezTok.b.center.y };
  viEspera = esperando;
  await publicarVez(ini, vezTok);
  await publicarRolagens();
  await gravarCatalogos(todos).catch(e => console.warn('[grifos] lista da vez:', e && e.message));

  //  ⏸ pausado: nada no mapa (a vez continua sendo contada, para a volta)
  const plano = prefs('GM').pausa ? [] : L.plano({ tokens: precisam, mesa, opc, grade, vez: vezTok, prox: proxTok, inicioVez });
  await sincronizar(OBR.scene.local, plano.filter(p => p.camada === 'local'));
  await sincronizar(OBR.scene.items, plano.filter(p => p.camada === 'cena'));
  await conferirAreas(precisam);
  await cuidarDasDuracoes(ini);
  await atualizarCoberturas(todos);
}

// ── ✨ QUEM ESTÁ EM CADA ÁREA ────────────────────────────────────────
//  Conta de novo a cada mudança da cena (alguém andou, a área foi arrastada).
//  O painel recebe a lista; e, se a área está ligada a um 🔆 efeito do
//  Grifos, quem está dentro vira os alvos dele — mandado só quando muda, e
//  com um respiro, para não disparar a cada passo do arrasto.
let areasAgora = [], enviadas = {}, esperaArea = 0;
async function conferirAreas(tokensComCaixa) {
  const itens = await OBR.scene.items.getItems(i => !!(i.metadata && i.metadata[L.K.AREA]));
  //  🧱 quem está na forma mas atrás de uma parede da névoa fica fora (vai para `atras`)
  areasAgora = itens.map(geometriaDaArea).filter(Boolean).map(a => {
    const atras = [];
    return Object.assign(a, { dentro: L.quemEstaDentro(a, tokensComCaixa, mesa, a.lado, paredes, atras), atras });
  });
  if (papel === 'GM') { largarSumidas(); tirarFixas(); await alinharRotulos(areasAgora); }
  //  🎯 pedido novo na cena: as rolagens da sala saem de novo, com ele em `fe`
  if (anotarRqs(areasAgora.map(a => a.rq))) agendar();
  contarAreas();
  if (!s || !s.st.cod || !mesa) return;
  await cobrarAreas();
  clearTimeout(esperaArea);
  esperaArea = setTimeout(() => { fila = fila.then(mandarAlvos).catch(e => console.warn('[grifos] área:', e)); }, 600);
}
//  🏷 (15/12/2026) O RÓTULO NO MEIO DO CONE E DA LINHA. Ele vai preso à área sem
//  girar junto (texto deitado não se lê); então a alça de girar do Owlbear o
//  deixava para trás. A cada mudança da cena o mestre o leva de volta ao meio
//  da forma (L.lugarDoRotulo) — só o que saiu do lugar, e a mudança que isso
//  causa já o encontra no lugar (não fica em roda).
async function alinharRotulos(areas) {
  const alvo = {};
  for (const a of areas) { const p = L.lugarDoRotulo(a); if (p) alvo[a.id] = p; }
  if (!Object.keys(alvo).length) return;
  try {
    const labs = await OBR.scene.items.getItems(i => !!(i.metadata && i.metadata[L.K.AREATXT] && alvo[i.metadata[L.K.AREATXT].area]));
    const fora = labs.filter(i => { const p = alvo[i.metadata[L.K.AREATXT].area]; return Math.hypot(i.position.x - p.x, i.position.y - p.y) > 2; });
    if (!fora.length) return;
    await OBR.scene.items.updateItems(fora.map(i => i.id), its => {
      for (const it of its) { const p = alvo[it.metadata[L.K.AREATXT].area]; if (p) it.position = { x: p.x, y: p.y }; }
    });
  } catch (e) { console.warn('[grifos] rótulo da área:', e && e.message); }
}
//  🔥 A MAGIA DA FICHA CAIU NO MAPA (03/12/2026, ideia 3): mirar não custa nada;
//  a área que nasce com custo (`pm`) e com a ficha de quem lançou (`fp`) faz o
//  mestre pedir o gasto ao Grifos — uma vez por área: `pago` fica na cena e a
//  lista daqui cobre o meio-tempo. A sustentada vai junto (a linha ✋ da ficha
//  nasce ligada à área, e o Largar dela tira a área do mapa).
const cobradas = new Set();
//  ⚠ (17/12/2026) o Grifos não conseguiu fazer o que o mapa pediu (a ficha saiu da
//  mesa, o card foi apagado): antes só o painel 🦉 de lá sabia, e o PM ficava
//  cheio sem ninguém entender. O recado vem no resumo (`av`) e vale dois minutos.
let avisoVisto = '';
function avisoDoGrifos() {
  const a = mesa && mesa.av;
  if (!a || typeof a !== 'object' || !a.i || a.i === avisoVisto) return;
  avisoVisto = String(a.i);
  if (papel === 'GM' && Math.abs(Date.now() - (Number(a.em) || 0)) < 120000) OBR.notification.show('⚠ ' + String(a.t || '').slice(0, 180), 'WARNING').catch(() => {});
}
//  🎯 (17/12/2026, pedido dele) O «MIRAR NO OWLBEAR» do card da criatura: o
//  mestre clicou lá, e aqui a mira da habilidade já começa no token dela. O
//  pedido vem no resumo (`mi`) e vale dois minutos. Com dois mestres na sala, o
//  segundo espera e não repete se a área já caiu.
let miVista = '';
async function miraDoGrifos() {
  const mi = mesa && mesa.mi;
  if (!mi || typeof mi !== 'object' || !/^[A-Za-z0-9]{1,30}$/.test(String(mi.i || '')) || mi.i === miVista) return;
  miVista = mi.i;
  if (papel !== 'GM' || Math.abs(Date.now() - (Number(mi.q) || 0)) > 120000) return;
  const cr = mesa.criaturas && mesa.criaturas[mi.f], x = L.limparCatalogo(cr && cr.ar).find(y => y.i === mi.a), rq = 'mi' + mi.i;
  if (!x) return;
  try {
    const gms = (await OBR.party.getPlayers()).filter(p => p.role === 'GM').map(p => p.id);
    if (gms.some(id => id < OBR.player.id)) {
      await new Promise(r => setTimeout(r, 1500));
      if (areasAgora.some(a => a.rq === rq)) return;
    }
  } catch (e) {}
  pedidoDaFicha({ id: rq, ar: x, f: String(mi.f), t: 'c', cat: true }, true);
}
//  ✋ (04/12/2026, pedido dele) A SUSTENTADA QUE SAIU DO MAPA (🗑, duração,
//  fim do combate, apagada à mão): a linha ✋ da ficha sai junto — senão o
//  painel do turno seguia pedindo "Manter −1 PM". A que a ficha largou
//  (`largarArea`) não volta a pedir. Só o mestre; o PM gasto não volta (p. 226).
const sustNoMapa = new Map(), largadasPelaFicha = new Set();
function largarSumidas() {
  const agora = new Set();
  for (const a of areasAgora) if (a.du === 'sust' && a.rq && a.fp && a.ft !== 'c' && a.pago) { agora.add(a.rq); sustNoMapa.set(a.rq, a); }
  for (const [rq, a] of sustNoMapa) {
    if (agora.has(rq) || areasAgora.some(x => x.rq === rq)) continue;
    sustNoMapa.delete(rq);
    if (largadasPelaFicha.delete(rq) || !s || !s.st.cod) continue;
    pedir(s.st, { tipo: 'gasto', valor: 0, tirar: true, rq, nome: a.nome, alvo: { t: 'f', id: a.fp, n: String(a.de || '').slice(0, 60) } })
      .catch(e => console.warn('[grifos] largar ✋:', e && e.message));
  }
}
//  🎯 (12/12/2026, ideia 49) A MAGIA DE ALVO JÁ PEGOU QUEM PEGOU: o 🔆 guardou a
//  lista (planoDasAreas não a muda mais) e o desenho sai do mapa uns segundos
//  depois — a Bênção não fica pintada no chão a cena inteira. Espera o ⚡
//  resolver (dano, condição) e o PM ser cobrado. Só a `owx` (de cena ou sem
//  duração): a sustentada e a de rodadas ficam, é o desenho que diz quando acaba.
const fixasSaindo = new Set();
function tirarFixas() {
  for (const a of areasAgora) {
    if (!a.fx || !a.criado || !/^owx/.test(a.efeito || '') || fixasSaindo.has(a.id)) continue;
    if ((a.hora && !a.resolvido) || (a.pm && a.fp && !a.pago)) continue;
    fixasSaindo.add(a.id);
    setTimeout(() => { OBR.scene.items.deleteItems([a.id]).catch(() => {}); }, 4000);
  }
}
//  🔒 DUAS JANELAS DO MESTRE (08/12/2026): o código da mesa mora no navegador,
//  então duas abas da sala no mesmo navegador cobravam a MESMA área duas vezes
//  (as duas viam a área sem `pago` ao mesmo tempo). Com outro mestre na sala,
//  cada aba escreve a SUA marca (o id da conexão), espera a cena assentar e só
//  cobra se a marca que ficou for a dela: a última escrita ganha, e as duas
//  leem o mesmo vencedor. Sozinho na sala, cobra na hora, como sempre.
const ESPERA_TRAVA = 700;
async function outroMestreNaSala() {
  try { return (await OBR.party.getPlayers()).some(p => p && p.role === 'GM'); } catch (e) { return false; }
}
async function travarPago(novas) {
  let eu = '';
  try { eu = await OBR.player.getConnectionId(); } catch (e) {}
  const disputa = !!eu && await outroMestreNaSala();
  const ids = novas.map(a => a.id);
  try { await OBR.scene.items.updateItems(ids, its => { for (const it of its) { const m = it.metadata[L.K.AREA]; if (m && !m.pago) m.pago = disputa ? eu : true; } }); }
  catch (e) { console.warn('[grifos] pago:', e && e.message); }
  if (!disputa) return novas;
  await new Promise(r => setTimeout(r, ESPERA_TRAVA));
  let depois = [];
  try { depois = await OBR.scene.items.getItems(ids); } catch (e) { return []; }
  return novas.filter(a => { const it = depois.find(x => x.id === a.id), m = it && it.metadata[L.K.AREA]; return !!m && m.pago === eu; });
}
async function cobrarAreas() {
  const novas = areasAgora.filter(a => a.fp && !a.pago && !cobradas.has(a.id) && (a.pm || (a.ft !== 'c' && a.du === 'sust' && a.rq) || L.temLimite(a, mesa)));
  if (!novas.length) return;
  novas.forEach(a => cobradas.add(a.id));
  const minhas = await travarPago(novas);
  for (const a of minhas) {
    //  (04/12/2026) `ft: 'c'`: a área é de uma CRIATURA — o PM sai do card dela
    const p = { tipo: 'gasto', valor: a.pm || 0, nome: a.nome, alvo: { t: a.ft === 'c' ? 'c' : 'f', id: a.fp, n: String(a.de || '').slice(0, 60) } };
    if (a.rq) p.rq = a.rq;
    if (a.du === 'sust' && a.rq && a.ft !== 'c') p.sust = true;
    try { await pedir(s.st, p); }
    catch (err) {
      //  recusado com o código certo (o resumo chega): são as regras do banco sem o "gasto"
      const msg = String((err && err.message) || err);
      const porque = /recusou/.test(msg) ? 'o banco recusou: as regras novas do Firebase já foram coladas?' : msg.slice(0, 80);
      const oque = a.pm ? 'descontar ' + a.pm + ' PM na ficha' : a.ft === 'c' ? 'marcar o uso no card' : 'descontar a sustentada na ficha';
      OBR.notification.show('🔥 ' + a.nome + ': não deu para ' + oque + (a.de ? ' de ' + a.de : '') + ' (' + porque + ') — ' + (a.pm ? 'desconte' : 'marque') + ' à mão', 'WARNING').catch(() => {});
    }
  }
}
//  🎯 A LISTA DA VEZ (03/12/2026, ideia 3): as magias de área de cada ficha
//  (com os aprimoramentos ligados lá e o custo) vão no TOKEN dela — a sala tem
//  só 16 KB para tudo. O painel do jogador lê dali. Sem o resumo, nada muda.
async function gravarCatalogos(todos) {
  if (!mesa) return;
  const muda = new Map();
  for (const t of todos) {
    const lig = L.ligacao(t), d = lig && (lig.t === 'f' || lig.t === 'c') ? L.dadoDe(lig, mesa) : null;
    const quer = d ? L.limparCatalogo(d.ar) : [];
    //  comparado pelo MESMO limpador (a ordem das chaves guardadas não engana: uma
    //  diferença falsa regravaria o token a cada desenho, sem parar)
    const tem = t.metadata ? t.metadata[L.K.CAT] : undefined;
    if (tem === undefined ? quer.length : JSON.stringify(L.limparCatalogo(tem)) !== JSON.stringify(quer) || !Array.isArray(tem)) muda.set(t.id, quer);
  }
  if (!muda.size) return;
  //  em lotes de até 30 mil letras: ao abrir a sala, a mesa inteira vai de uma vez
  const lotes = [[]];
  let peso = 0;
  for (const [id, q] of muda) {
    const n = JSON.stringify(q).length;
    if (peso && peso + n > 30000) { lotes.push([]); peso = 0; }
    lotes[lotes.length - 1].push(id); peso += n;
  }
  for (const ids of lotes) await OBR.scene.items.updateItems(ids, its => {
    for (const it of its) { const q = muda.get(it.id); if (q && q.length) it.metadata[L.K.CAT] = q; else delete it.metadata[L.K.CAT]; }
  });
}
function contarAreas() {
  const efs = (mesa && mesa.efeitos) || {};
  OBR.broadcast.sendMessage(L.ID + '/areas', areasAgora.map(a => ({ id: a.id, nome: a.nome, forma: a.feitio, m: a.m, visivel: a.visivel,
    efeito: a.efeito, nasce: a.nasce, criado: a.criado, ligadoA: a.efeito && efs[a.efeito] ? efs[a.efeito].n : '',
    de: a.de, origem: a.origem, ma: a.ma, mi: a.mi, hora: a.hora, rolado: a.rolado, resolvido: a.resolvido, autorId: a.autorId, al: a.al, rq: a.rq,
    n: a.n, du: a.du, r0: a.r0, n0: a.n0,
    dentro: a.dentro.map(x => ({ t: x.t, id: x.id, n: x.n, rel: x.rel, token: x.token })),
    atras: (a.atras || []).map(x => ({ t: x.t, id: x.id, n: x.n, rel: x.rel, token: x.token })) })), { destination: 'LOCAL' }).catch(() => {});
  avisarPendentes();
}

// ── 🧱 AS PAREDES DA NÉVOA (09/12/2026, ideia 21) ───────────────────
//  O Dynamic Fog e o Smoke & Spectre põem as paredes na cena LOCAL de cada
//  aparelho. Mudou alguma: a conta de quem a área pega e a sombra dela
//  refazem. Devolve se mudou.
function trocarParedes(p) {
  const sg = L.sigParedes(p);
  if (sg === sigPar) return false;
  paredes = p; sigPar = sg;
  return true;
}
//  🧱 A SOMBRA DE CADA ÁREA: o pedaço que a parede tapa, escurecido. Em TODO
//  aparelho (cada um com as paredes que a névoa pôs nele), só local — e o
//  jogador não vê a sombra da área escondida.
const SOMBRA = L.ID + '/sombra';
const COR_SOMBRA = '#0b0d14';
let esperaSombra = 0, filaSombra = Promise.resolve(), sombrasPostas = true;   // true: a 1ª vez confere (sobra de antes do F5)
function agendarSombras() {
  //  sem parede e sem sombra no mapa, não há o que fazer (o jogador nem pergunta à cena)
  if (!paredes.length && !sombrasPostas) return;
  clearTimeout(esperaSombra);
  esperaSombra = setTimeout(() => { filaSombra = filaSombra.then(desenharSombras).catch(e => console.warn('[grifos] sombra:', e)); }, 120);
}
async function desenharSombras() {
  const querem = [];
  if (cenaPronta && paredes.length) {
    const itens = await OBR.scene.items.getItems(i => !!(i.metadata && i.metadata[L.K.AREA]));
    for (const it of itens) {
      if (papel !== 'GM' && it.visible === false) continue;
      const g = geometriaDaArea(it), polis = g ? L.sombrasDaArea(g, paredes) : [];
      if (!polis.length) continue;
      const ref = { x: g.x, y: g.y }, cmds = L.comandosDaSombra(polis, ref);
      querem.push({ k: it.id + '#' + L.assinatura(JSON.stringify(cmds)), area: it.id, ref, cmds });
    }
  }
  let existentes = [];
  try { existentes = await OBR.scene.local.getItems(i => !!(i.metadata && i.metadata[SOMBRA])); } catch (e) { return; }
  const quer = new Set(querem.map(x => x.k)), tem = new Set(existentes.map(i => i.metadata[SOMBRA].k));
  const apagar = existentes.filter(i => !quer.has(i.metadata[SOMBRA].k)).map(i => i.id);
  const criar = querem.filter(x => !tem.has(x.k)).map(x => buildPath().commands(x.cmds).fillRule('nonzero').position(x.ref)
    .fillColor(COR_SOMBRA).fillOpacity(0.55).strokeColor(COR_SOMBRA).strokeOpacity(0).strokeWidth(0)
    .layer('DRAWING').locked(true).disableHit(true).name('Grifos Alados: sombra da área').metadata({ [SOMBRA]: { k: x.k, area: x.area } }).build());
  if (apagar.length) await OBR.scene.local.deleteItems(apagar);
  if (criar.length) await OBR.scene.local.addItems(criar);
  sombrasPostas = querem.length > 0;
}
//  ⚡ ÁREA COM EFEITO NA HORA, AINDA SEM RESOLVER (o Sopro do Lucas): o painel
//  do mestre abre sozinho — uma vez por área — e o escudo mostra quantas são
const pendentesVistas = new Set();
let badgePosto = '';
function avisarPendentes() {
  if (papel !== 'GM') return;
  const pend = areasAgora.filter(a => a.hora && !a.resolvido);
  const novas = pend.filter(a => !pendentesVistas.has(a.id));
  novas.forEach(a => pendentesVistas.add(a.id));
  if (novas.length) OBR.action.open().catch(() => {});
  const b = pend.length ? String(pend.length) : '';
  if (b !== badgePosto) {
    badgePosto = b;
    if (b) { OBR.action.setBadgeBackgroundColor('#e5533d').catch(() => {}); OBR.action.setBadgeText(b).catch(() => {}); }
    else OBR.action.setBadgeText(undefined).catch(() => {});
  }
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

// ── ⏳ A DURAÇÃO DAS ÁREAS (03/12/2026, pedido dele; p. 226) ─────────
//  Só no mestre, a cada desenho: a de rodadas conta pela iniciativa (o
//  rótulo diz quanto falta) e sai quando acaba; cena, sustentada e rodadas
//  saem quando o combate termina. A área que criou um 🔆 leva ele junto.
//  Sem o resumo da mesa (Grifos fechado, religando) nada muda: "sem
//  iniciativa" ali não quer dizer que o combate acabou.
let emCombateAntes = null;
async function cuidarDasDuracoes(ini) {
  if (papel !== 'GM' || !mesa) return;
  const vez = ini && ini.vez && ini.vez.n ? { r: Number(ini.r) || 1, n: String(ini.vez.n).slice(0, 60) } : null;
  const emCombate = !!(vez || (ini && (ini.ordem || []).length));
  const fim = emCombateAntes === true && !emCombate;
  emCombateAntes = emCombate;
  const comDu = areasAgora.filter(a => a.du);
  if (!comDu.length) return;
  const p = L.planoDaDuracao(comDu, vez, fim, opc.duracao);
  try {
    if (p.comecar.length) {
      await OBR.scene.items.updateItems(p.comecar.map(x => x.id), its => {
        for (const it of its) { const c = p.comecar.find(x => x.id === it.id), a = it.metadata[L.K.AREA]; if (c && a) { a.r0 = c.r0; a.n0 = c.n0; } }
      });
    }
    if (p.tirar.length) {
      const saem = comDu.filter(a => p.tirar.includes(a.id));
      await OBR.scene.items.deleteItems(p.tirar);
      for (const a of saem) if (a.nasce && a.efeito && s && s.st.cod) pedir(s.st, { tipo: 'area-fim', efeito: a.efeito }).catch(() => {});
      const nomes = saem.map(a => a.nome).join(', ');
      OBR.notification.show(fim ? '⚔ Fim do combate: ' + nomes + (saem.length === 1 ? ' saiu' : ' saíram') + ' do mapa'
        : '⏳ ' + nomes + ': a duração acabou — ' + (saem.length === 1 ? 'saiu' : 'saíram') + ' do mapa').catch(() => {});
    }
    //  o rótulo: só o que mudou
    const rot = p.rotulos.filter(x => !p.tirar.includes(x.id));
    if (rot.length) {
      const labs = await OBR.scene.items.getItems(i => !!(i.metadata && i.metadata[L.K.AREATXT]));
      const muda = [];
      for (const x of rot) {
        const it = labs.find(i => i.metadata[L.K.AREATXT].area === x.id);
        if (it && it.text && it.text.plainText !== x.txt) muda.push([it.id, x.txt]);
      }
      if (muda.length) await OBR.scene.items.updateItems(muda.map(x => x[0]), its => { for (const it of its) { const x = muda.find(y => y[0] === it.id); if (x && it.text) it.text.plainText = x[1]; } });
    }
  } catch (e) { console.warn('[grifos] duração:', e && e.message); }
}
//  ✋ QUEM LANÇOU LARGOU A MAGIA SUSTENTADA (o painel do turno da ficha, o ✕
//  da linha ou o fim da cena): a linha "largou" chega pelas rolagens e a área
//  daquele pedido sai do mapa. Só no mestre (quem tira é um só).
async function largarArea(r) {
  try {
    largadasPelaFicha.add(r.af);
    const its = await OBR.scene.items.getItems(i => !!(i.metadata && i.metadata[L.K.AREA] && i.metadata[L.K.AREA].rq === r.af));
    //  nada no mapa (já tinham tirado): o aviso comum, se ele quer os das rolagens
    if (!its.length) { if (prefs('GM').avisarRol) OBR.notification.show(L.textoDaRolagem(r)).catch(() => {}); return; }
    const a = its.map(geometriaDaArea).filter(Boolean);
    await OBR.scene.items.deleteItems(its.map(i => i.id));
    for (const x of a) if (x.nasce && x.efeito && s && s.st.cod) pedir(s.st, { tipo: 'area-fim', efeito: x.efeito }).catch(() => {});
    OBR.notification.show('✋ ' + a.map(x => x.nome).join(', ') + ' saiu do mapa: ' + (String(r.c || '').replace(/^✋\s*/u, '') || 'quem lançou') + ' largou a magia').catch(() => {});
  } catch (e) { console.warn('[grifos] largar:', e && e.message); }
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
//  visível — o escondido não entrega onde está). ⏳ Com a lista montada e
//  esperando as iniciativas: `esp` (quem falta) e a ordem, sem vez.
async function publicarVez(ini, vezTok) {
  //  `f`: a ficha da linha, quando é um personagem — o 🙋 de cada jogador acha a
  //  própria linha e a própria vez (ids internos: nada de número)
  const daFicha = r => (r && r.t === 'f' && r.id ? { f: String(r.id) } : {});
  //  🩸 `e`: a palavra do estado da criatura (Ferido…), quando o mestre a mostra
  const est = l => (l && l.t === 'c' && typeof l.e === 'string' && l.e ? { e: l.e.slice(0, 20) } : {});
  const ordem = ini ? (ini.ordem || []).slice(0, 40).map(l => ({ n: l.n || '', vez: !!l.vez, morto: !!l.morto, ...daFicha(l), ...est(l) })) : [];
  const v = ini && ini.vez ? {
    n: ini.vez.n || '', r: ini.r || 1, tok: vezTok && vezTok.visible ? vezTok.id : null, ordem, ...daFicha(ini.vez),
  } : ini && ordem.length ? { n: '', r: ini.r || 1, tok: null, ordem, esp: (ini.esp || []).slice(0, 40).map(x => String(x).slice(0, 60)) } : null;
  const j = JSON.stringify(v);
  if (j === vezJogPublicada) return;
  vezJogPublicada = j;
  await OBR.room.setMetadata({ [L.K.VEZ]: v ? Object.assign(v, { em: Date.now() }) : null });
}
const chaveDaVezJog = v => (v && v.n ? (v.r || 1) + '|' + v.n + '|' + (v.tok || '') : '');
const chaveDaEspera = v => (v && !v.n && Array.isArray(v.esp) && v.esp.length ? 'esp' : '');
function ouvirVez(v) {
  if (papel === 'GM') return;
  const p = prefs('PLAYER');
  //  ⏳ a iniciativa foi montada e espera as rolagens: um aviso só
  const ke = chaveDaEspera(v);
  if (ke !== espJogVista) {
    espJogVista = ke;
    if (ke && p.avisar) OBR.notification.show('⚔ Combate! Rolem a Iniciativa na ficha do Grifos — falta: ' + v.esp.slice(0, 8).join(', '), 'WARNING').catch(() => {});
  }
  const k = chaveDaVezJog(v);
  if (!k || k === vezJogVista) return;
  vezJogVista = k;
  //  🙋 a vez é DELE: o aviso é outro (verde), para não passar batido
  const minha = L.ehMinhaVez(v, voce());
  if (p.avisar) OBR.notification.show((minha ? '⚔ Sua vez, ' + v.n + '!' : '⚔ Vez de ' + v.n) + ' · rodada ' + (v.r || 1), minha ? 'SUCCESS' : 'DEFAULT').catch(() => {});
  if (p.seguir && v.tok) irAte(v.tok).catch(() => {});
}

// ── 🎲 AS ROLAGENS DO GRIFOS NO OWLBEAR ─────────────────────────────
//  O mestre (que lê o resumo da mesa) põe as últimas na sala; o fundo de
//  cada um avisa as que ainda não viu. As escondidas (🙈) nunca saem do
//  aparelho de quem rolou — e não aparecem aqui. As condições do Grifos vão
//  junto: a área do jogador escolhe pelo nome certo.
let rolPublicadas = '';
//  🎯 os pedidos da ficha que já viraram área (03/12/2026): o `rq` de cada área
//  que o mestre vê na cena fica anotado, e vai com as rolagens (`fe`) — o painel
//  de todos para de oferecer o pedido, mesmo depois que a área sai do mapa
const rqVistos = new Set();
function anotarRqs(rqs) {
  let novo = false;
  for (const rq of rqs) if (rq && !rqVistos.has(rq)) { rqVistos.add(rq); novo = true; }
  while (rqVistos.size > 200) rqVistos.delete(rqVistos.values().next().value);
  return novo;
}
async function publicarRolagens() {
  if (papel !== 'GM' || !mesa) return;
  const l = L.limparRolagens(mesa.rol), conds = (Array.isArray(mesa.conds) ? mesa.conds : []).slice(0, 60).map(x => String(x).slice(0, 40));
  const fe = l.filter(r => r.ar && rqVistos.has(r.id)).map(r => r.id);
  const j = JSON.stringify([l, conds, fe]);
  if (j === rolPublicadas) return;
  rolPublicadas = j;
  await OBR.room.setMetadata({ [L.K.ROL]: { l, conds, fe, em: Date.now() } });
}
function ouvirRolagens(v) {
  const l = L.limparRolagens(v && v.l);
  rolAgora = l;
  //  o mestre que recarregou herda o que já estava anotado na sala
  if (papel === 'GM') anotarRqs(L.limparFeitos(v && v.fe));
  //  só as de agora (5 min de folga para o relógio de cada um): o mestre que
  //  abre a sala não despeja as rolagens velhas na tela de ninguém
  const novas = l.filter(r => !rolVistas.has(r.id));
  novas.forEach(r => rolVistas.add(r.id));
  const agora = novas.filter(r => !r.q || Date.now() - r.q < 300000);
  //  🎯 a magia da ficha: a mira começa sozinha em quem lançou (3 min de folga)
  for (const r of agora) if (r.ar && (!r.q || Date.now() - r.q < 180000)) pedidoDaFicha(r, false);
  //  ✋ a sustentada largada na ficha: a área dela sai (o mestre tira)
  //  (o aviso dele é um só: o do largarArea, que diz se a área saiu)
  if (papel === 'GM') for (const r of agora) if (r.af) largarArea(r);
  const avisos = papel === 'GM' ? agora.filter(r => !r.af) : agora;
  if (!avisos.length || !prefs(papel).avisarRol) return;
  //  muitas de uma vez (voltou de um cochilo): só as 3 últimas
  for (const r of avisos.slice(-3)) OBR.notification.show(L.textoDaRolagem(r), r.nat === 20 ? 'SUCCESS' : r.nat === 1 ? 'ERROR' : 'DEFAULT').catch(() => {});
}

// ── 🎯 A MAGIA QUE A FICHA MANDOU MIRAR (02/12/2026, pedido dele) ──────
//  O jogador clica no 🎯 do cartão da magia no Grifos e, ao voltar ao
//  Owlbear, a mira já está no mouse: a área do livro, saindo do token ligado
//  à ficha dele, com o dano (e os aprimoramentos), o teste e a CD da ficha.
//  Começa SOZINHA só no aparelho de quem lançou — o 🙋 você do painel — e,
//  no mestre, só no que ele mesmo rolou. Os outros veem o botão no painel
//  (o mestre mira por quem não está no Owlbear). `forcar`: o botão do painel.
async function pedidoDaFicha(r, forcar) {
  const p = L.areaDoPedido(r && r.ar);
  if (!p) return;
  if (!forcar) {
    const v = papel === 'GM' ? null : voce();
    if (papel === 'GM' ? !r.m : !(v && r.f && v.id === r.f)) return;
  }
  const pedido = 'f' + String(r.id).slice(0, 30);
  if (papel !== 'GM' && !(await podePorArea())) {
    responder({ pedido, erro: 'o mestre não deixou os jogadores desenharem nesta sala' });
    OBR.notification.show('🎯 ' + p.nome + ': o mestre não deixou os jogadores desenharem nesta sala (permissão de desenho do Owlbear).', 'WARNING').catch(() => {});
    return;
  }
  let tok = null;
  try { tok = r.f ? L.tokenDe({ t: r.t === 'c' ? 'c' : 'f', id: r.f }, await tokens()) : null; } catch (e) {}
  const lig = tok ? L.ligacao(tok) : null;
  //  🔥 o custo e a ficha vão com a área: o mestre desconta quando ela cai.
  //  A da lista da vez não vira ⚡ Rápida (ela já está na lista, e com o custo).
  //  ✨ (12/12/2026, ideia 49) o que a magia soma vem junto: o 🔆 nasce com a área
  //  (o número entra sozinho na ficha de quem está dentro); a aura anda com quem lança
  const comEfeito = !!(p.bonus || p.contra);
  const cfg = { nome: p.nome, forma: p.forma, metros: p.m, cor: r.t === 'c' ? 'vermelho' : 'ouro', efeito: comEfeito ? 'novo' : '', lado: p.lado || (r.t === 'c' ? 'cr' : 'pj'),
    bonus: p.bonus || '', contra: p.contra || '', ma: null, mi: null, fx: !!p.fx, fora: !!p.fo,
    hora: p.hora, de: String((lig && lig.n) || p.quem || '').slice(0, 40), noToken: tok ? tok.id : null, presa: !!(p.au && tok), visivel: true,
    alcance: p.alcance, bo: !!p.bo, es: p.es || 0, rq: r.id, modelo: r.cat ? null : L.modeloDoPedido(p, { fp: r.f || '', ft: r.t }), n: p.n || 0, alt: p.alt || null, du: p.du || '',
    pm: p.pm || 0, fp: r.f || '', ft: r.t === 'c' ? 'c' : 'f', soVer: !!r.soVer };
  naFila(() => mirarNova(cfg, pedido));
}

// ── 🎯 MIRAR A ÁREA COM O MOUSE ─────────────────────────────────────
//  (02/12/2026, pedido dele: "o cone nascia com a ponta fina à esquerda e a
//  abertura à direita") A área NOVA é mirada ANTES de existir: uma prévia
//  tracejada (só neste aparelho) sai do token já apontando para o adversário
//  mais perto e segue o mouse; o CLIQUE põe a área de verdade, já virada — só
//  aí os dados rolam e o mestre recebe. Esc (ou trocar de ferramenta) cancela:
//  nada é posto. A área que JÁ está no mapa (o 🎯 do painel) gira ou anda do
//  mesmo jeito, e ali o Esc desfaz. O cone e a linha giram em volta da ponta
//  (Shift: de 45 em 45°); o círculo e o quadrado andam com o mouse (Shift:
//  encaixa na grade, no canto ou no meio da casa). Enquanto mira, quem está
//  dentro ganha um anel (só neste aparelho) e o nome no painel — dá para ver
//  quem vai ser pego ANTES de pôr. Uma ferramenta de vez, que some quando
//  termina; tudo numa fila (duas miras pedidas juntas não se atropelam).
const FERR = L.ID + '/mirar', MODO = L.ID + '/mirar-modo';
let mira = null, ferrAntes = null, filaMira = Promise.resolve(), preparando = 0, ferrNaBarra = false;
const naFila = fn => (filaMira = filaMira.then(fn).catch(e => console.warn('[grifos] mirar:', e)));
const responder = x => OBR.broadcast.sendMessage(L.ID + '/posta', x, { destination: 'LOCAL' }).catch(() => {});
async function limparPrevias() {
  try {
    const v = await OBR.scene.local.getItems(i => !!(i.metadata && i.metadata[PREVIA]));
    if (v.length) await OBR.scene.local.deleteItems(v.map(i => i.id));
  } catch (e) {}
}
//  Uma mira começando: a ferramenta da anterior fica na barra (a nova usa a
//  mesma) — e, se a nova não vingar, sai no fim
async function preparar(fn) {
  preparando++;
  try { return await fn(); }
  finally { preparando--; if (!mira && ferrNaBarra) soltarFerramenta(ferrAntes, false); }
}
const mirar = id => preparar(async () => {
  if (mira) await terminarMira(true);
  const [it] = await OBR.scene.items.getItems([id]);
  const a = it && it.metadata && it.metadata[L.K.AREA];
  if (!a) return;
  const gira = L.saiDeQuemLanca(a.forma), pos = { ...it.position }, g = geometriaDaArea(it);
  //  📏 a área com alcance (e quem a lançou ainda no mapa) não passa dele
  const lim = gira ? null : await limiteDaMira(g.al, g.lt), extras = lim ? [desenhoDoLimite(lim)] : [];
  if (extras.length) await OBR.scene.local.addItems(extras);
  await comecarMira({ api: OBR.scene.items, id, gira, nome: a.nome, nova: null, centro: pos, pos, rot: it.rotation || 0, pos0: pos, rot0: it.rotation || 0,
    geo: g, escala: g.escala, origem: a.origem || '', cor: (it.style && it.style.strokeColor) || it.strokeColor || L.CORES_AREA.ouro,
    traco: (it.style && it.style.strokeWidth) || it.strokeWidth || 4, lim, extras: extras.map(i => i.id), encaixe: L.encaixeDaArea(g.feitio, g.m, grade && grade.escala) });
});
const mirarNova = (cfg, pedido) => preparar(async () => {
  if (mira) await terminarMira(true);
  await limparPrevias();
  //  📏 alcance PESSOAL (círculo e quadrado): a área nasce em quem lança — não
  //  há o que mirar, ela vai direto (a magia da ficha também cai aqui)
  const emQuemLanca = cfg.alcance === 'pessoal' && cfg.noToken && !L.saiDeQuemLanca(cfg.forma) && !L.ehDeVarias(cfg.forma);
  if (emQuemLanca && !cfg.soVer) {
    try {
      const r = await porAreaNoMapa(cfg);
      if (cfg.modelo) guardarModelo(cfg.modelo);
      responder({ pedido, ok: true, id: r.area.id, nome: r.dados.nome, resumo: r.resumo, nasce: r.dados.nasce });
      OBR.notification.show('✨ ' + r.dados.nome + (r.dados.de ? ' em ' + r.dados.de : '') + ' (alcance pessoal)' + (r.resumo ? ' — ' + r.resumo : '')).catch(() => {});
    } catch (e) { responder({ pedido, erro: String((e && e.message) || e) }); }
    return;
  }
  let p = null, m = null, postos = [];
  try {
    p = await previaDaArea(cfg);
    //  📏 o alcance de quem lança (curto, médio, longo), tracejado em azul
    const lim = p.gira ? null : await limiteDaMira(cfg.alcance, cfg.noToken), extras = lim ? [desenhoDoLimite(lim)] : [];
    await OBR.scene.local.addItems([p.item, ...extras]);
    postos = [p.item.id, ...extras.map(i => i.id)];
    m = { api: OBR.scene.local, id: p.item.id, gira: p.gira, nome: String(cfg.nome || ''), nova: cfg, pedido, centro: p.centro, pos: p.pos, rot: p.rot,
      geo: p.geo, escala: { x: 1, y: 1 }, origem: p.gira && cfg.noToken ? String(cfg.noToken) : '', cor: p.cor, traco: p.traco,
      lim, extras: extras.map(i => i.id), encaixe: L.encaixeDaArea(cfg.forma, Number(cfg.metros), grade && grade.escala),
      //  🧩 as peças marcadas (cubos, linhas) e ⇄ a outra forma do livro (Katana)
      multi: novaMulti(cfg), alt: L.limparAlt(cfg.alt),
      //  🔍 só para ver a de alcance pessoal: ela fica em quem lança (o mouse não a leva)
      fixa: !!(cfg.soVer && emQuemLanca) };
    await comecarMira(m);
    responder(estadoDaMira(m));
  } catch (e) {
    //  não deu para mirar (a escala da grade, o token sumiu…): nada fica no mapa
    if (m && mira === m) { m.fim = true; mira = null; }
    if (postos.length) await OBR.scene.local.deleteItems(postos).catch(() => {});
    responder({ pedido, erro: String((e && e.message) || e) });
  }
});
//  📏 O ALCANCE NA MIRA: do centro de quem lança, pela métrica da cena (a da
//  régua), com a meia casa do espaço dele. Sem quem lança, sem limite.
async function limiteDaMira(alcance, lancador) {
  if (!lancador || !Object.prototype.hasOwnProperty.call(L.METROS_ALCANCE, alcance)) return null;
  if (!grade) await lerGrade();
  if (!grade || !(grade.dpi > 0)) return null;
  let b = null;
  try { b = await OBR.scene.items.getItemBounds([lancador]); } catch (e) { return null; }
  if (!b || !b.center) return null;
  const tam = Math.max(1, Math.round(Math.min(b.width, b.height) / grade.dpi));
  const h = L.alcanceEmQuadrados(alcance, grade.escala, tam);
  return h ? { c: { x: b.center.x, y: b.center.y }, h, dpi: grade.dpi, metrica: grade.metrica, tipo: grade.tipo, al: alcance } : null;
}
//  o contorno do alcance, só neste aparelho (some com a mira)
function desenhoDoLimite(lim) {
  const c = L.contornoH(lim.h, lim.metrica, lim.tipo), tr = Math.max(2, Math.round(lim.dpi * 0.025));
  const b = c.forma === 'circulo'
    ? buildShape().shapeType('CIRCLE').width(c.r * 2 * lim.dpi).height(c.r * 2 * lim.dpi)
    : buildCurve().points(c.pontos.map(([x, y]) => ({ x: x * lim.dpi, y: y * lim.dpi }))).closed(true).tension(0);
  return b.position(lim.c).fillColor('#9fd3ff').fillOpacity(0.04).strokeColor('#9fd3ff').strokeOpacity(0.85).strokeWidth(tr).strokeDash([tr * 4, tr * 3])
    .layer('DRAWING').locked(true).disableHit(true).name('Grifos Alados: alcance').metadata({ [PREVIA]: true }).build();
}
async function comecarMira(m) {
  let antes = null;
  try { antes = await OBR.tool.getActiveTool(); } catch (e) {}
  if (antes === FERR) antes = ferrAntes;   // uma mira emendada na outra: volta à de ANTES das duas
  ferrAntes = antes;
  mira = Object.assign(m, { antes, ultimo: 0, pendente: null, atraso: 0, fim: false, aneis: new Map(), dentroK: null, alvos: null });
  const fimDa = (desfazer, jaSaiu) => naFila(() => (mira === m ? terminarMira(desfazer, jaSaiu) : null));
  ferrNaBarra = true;
  await OBR.tool.create({ id: FERR, icons: [{ icon: '/owlbear/icone.svg', label: 'Mirar a área (Grifos)', filter: { activeTools: [FERR] } }], defaultMode: MODO });
  await OBR.tool.createMode({
    id: MODO, icons: [{ icon: '/owlbear/icone.svg', label: 'Mirar', filter: { activeTools: [FERR] } }],
    cursors: [{ cursor: 'crosshair' }], preventDrag: { dragging: true },
    onToolMove: (ctx, ev) => mover(m, ev.pointerPosition, ev.shiftKey),
    //  🧩 a área de várias peças: cada clique marca uma; a última põe a área
    onToolClick: (ctx, ev) => {
      mover(m, ev.pointerPosition, ev.shiftKey);
      if (m.multi) naFila(() => (mira === m ? cliqueDaPeca(m) : null)); else fimDa(false);
      return false;
    },
    onKeyDown: (ctx, ev) => {
      if (ev.key === 'Escape') fimDa(true);
      //  Enter: põe só as peças já marcadas (o mesmo que o ✔ do painel)
      else if (ev.key === 'Enter' && m.multi && m.multi.pecas.length) fimDa(false);
      //  V: a outra forma que o livro dá (Katana: duas linhas de 30 m em V)
      else if ((ev.key === 'v' || ev.key === 'V') && m.alt) naFila(() => (mira === m ? trocarForma(m) : null));
    },
    //  saiu pela barra de ferramentas: a área nova não nasce; a que já estava fica onde ficou
    onDeactivate: () => { if (mira === m && !m.fim) fimDa(!!m.nova, true); },
  });
  await OBR.tool.activateTool(FERR);
  //  quem pode estar na mira (o escondido, só o mestre vê)
  m.alvos = await alvosDaMira();
  if (mira === m) contarDentro(m).catch(() => {});
  OBR.notification.show(textoDaMira(m)).catch(() => {});
}
//  o aviso do começo da mira (e o da troca de forma)
function textoDaMira(m) {
  const nome = m.nome ? ' ' + m.nome : ' a área';
  if (m.nova && m.nova.soVer) {
    return '🔍 Só para ver' + nome + ' (faltam PM na ficha): ' + (m.fixa ? 'ela fica em quem lança' : m.multi ? 'marque as casas para ver' : m.gira ? 'aponte com o mouse' : 'leve com o mouse')
      + ' e veja quem pega — o clique não lança, nada é posto nem gasto · Esc sai';
  }
  const alc = m.lim ? ' · alcance ' + String(L.ALCANCES_AREA[m.lim.al] || '').toLowerCase() + ': não passa do tracejado azul' : '';
  const alt = m.alt ? ' · V: ' + L.textoDaForma(m.alt.forma, m.alt.m, m.alt.n) : '';
  if (m.multi) {
    const cubos = m.nova && m.nova.forma === 'cubos', forma = L.textoDaForma(m.nova.forma, m.nova.metros, m.multi.total);
    return '🎯 ' + (cubos ? 'Clique em cada casa para' : 'Aponte e clique cada linha para') + ' pôr' + nome + ' (' + forma + ')'
      + (cubos ? '; clicar num cubo marcado tira ele' : '') + alc + alt + ' — Enter põe as já marcadas · Esc cancela';
  }
  return '🎯 ' + (m.gira ? 'Aponte' : 'Leve') + ' com o mouse e clique para ' + (m.nova ? 'pôr' : 'fixar') + nome
    + (m.gira ? ' (Shift: de 45 em 45°)' : ' (Shift: encaixa na grade)') + alc + alt + ' — Esc ' + (m.nova ? 'cancela' : 'desfaz');
}
const novaMulti = cfg => (L.ehDeVarias(cfg.forma) ? { total: L.quantasPecas(cfg.forma, cfg.n), pecas: [], fixos: [] } : null);
//  o que o painel mostra da mira de agora (quantas peças, a outra forma)
//  (🔍 `soVer` só vai quando é só para ver: a mensagem de sempre não muda)
const estadoDaMira = m => Object.assign({ pedido: m.pedido, mirando: true, nome: m.nome,
  pecas: m.multi ? { feitas: m.multi.pecas.length, total: m.multi.total, cubos: !!(m.nova && m.nova.forma === 'cubos') } : null,
  alt: m.alt ? L.textoDaForma(m.alt.forma, m.alt.m, m.alt.n) : '' }, m.nova && m.nova.soVer ? { soVer: true } : {});
//  🧩 UM CLIQUE NUMA ÁREA DE VÁRIAS PEÇAS (03/12/2026, pedido dele): marca a
//  peça onde a mira está — o cubo numa casa já marcada SAI. A última peça põe
//  a área inteira. As marcadas ficam desenhadas (só neste aparelho) até lá.
async function cliqueDaPeca(m) {
  if (mira !== m || m.fim || !m.multi) return;
  const v = await alvoDaMira(m);
  if (mira !== m || m.fim) return;
  const M = m.multi, pc = { x: v && v.position ? v.position.x : m.pos.x, y: v && v.position ? v.position.y : m.pos.y, rot: v && v.rotation != null ? v.rotation : m.rot };
  if (!m.gira) {
    const j = M.pecas.findIndex(p => Math.hypot(p.x - pc.x, p.y - pc.y) < 1);
    if (j >= 0) {
      M.pecas.splice(j, 1);
      const [id] = M.fixos.splice(j, 1);
      if (id) await OBR.scene.local.deleteItems([id]).catch(() => {});
      return depoisDaPeca(m);
    }
  }
  M.pecas.push(pc);
  if (M.pecas.length >= M.total) return terminarMira(false);
  const it = buildCurve().points(m.geo.pontos.map(([x, y]) => ({ x, y }))).closed(true).tension(0).position({ x: pc.x, y: pc.y }).rotation(pc.rot)
    .fillColor(m.cor).fillOpacity(0.24).strokeColor(m.cor).strokeOpacity(0.95).strokeWidth(m.traco)
    .layer('DRAWING').locked(true).disableHit(true).name('Grifos Alados: peça marcada').metadata({ [PREVIA]: true }).build();
  M.fixos.push(it.id);
  await OBR.scene.local.addItems([it]).catch(() => {});
  if (mira !== m || m.fim) { await OBR.scene.local.deleteItems([it.id]).catch(() => {}); return; }
  depoisDaPeca(m);
}
function depoisDaPeca(m) {
  m.dentroK = null;
  contarDentro(m).catch(() => {});
  responder(estadoDaMira(m));
}
//  ⇄ (tecla V ou o botão do painel) A OUTRA FORMA que o livro dá — a Katana
//  Celestial em uma linha de 60 m OU duas de 30 m em V. Troca a prévia na hora,
//  no mesmo giro; as peças já marcadas saem.
async function trocarForma(m) {
  if (mira !== m || m.fim || !m.nova || !m.alt) return;
  const agora = { forma: m.nova.forma, m: Number(m.nova.metros), n: m.nova.n };
  const nova = Object.assign({}, m.nova, { forma: m.alt.forma, metros: m.alt.m, n: m.alt.n });
  if (nova.modelo) nova.modelo = Object.assign({}, nova.modelo, { forma: nova.forma, m: String(nova.metros).replace('.', ','), n: nova.n ? String(nova.n) : '' });
  const p = await previaDaArea(Object.assign({}, nova, { pos: m.pos, rot: m.rot }));
  if (mira !== m || m.fim) return;
  const velhos = [m.id, ...(m.multi ? m.multi.fixos : [])];
  await OBR.scene.local.addItems([p.item]);
  await OBR.scene.local.deleteItems(velhos).catch(() => {});
  Object.assign(m, { id: p.item.id, nova, alt: L.limparAlt(agora) || agora, geo: p.geo, gira: p.gira, multi: novaMulti(nova), dentroK: null,
    encaixe: L.encaixeDaArea(nova.forma, Number(nova.metros), grade && grade.escala) });
  contarDentro(m).catch(() => {});
  responder(estadoDaMira(m));
  OBR.notification.show('⇄ ' + (m.nome || 'Área') + ': agora ' + L.textoDaForma(nova.forma, nova.metros, nova.n) + ' — V volta para ' + L.textoDaForma(agora.forma, agora.m, agora.n)).catch(() => {});
}
//  o mouse andou: guarda o ponto e redesenha no máximo a cada 30 ms (a prévia é
//  local) ou 70 ms (a área da cena passa pelo Owlbear) — sempre com o MAIS NOVO
function mover(m, p, passo) {
  if (mira !== m || m.fim || !p || m.fixa) return;
  m.pendente = { x: p.x, y: p.y, passo: !!passo };
  if (m.atraso) return;
  const falta = Math.max(0, m.ultimo + (m.nova ? 30 : 70) - Date.now());
  m.atraso = setTimeout(() => {
    m.atraso = 0;
    if (mira !== m || m.fim) return;
    m.ultimo = Date.now();
    aplicarMira(m).catch(() => {});
  }, falta);
}
//  para onde vai, com o ponto mais novo. O círculo e o quadrado não passam do
//  📏 alcance (param na borda, na direção do mouse); com Shift encaixam na
//  grade — a esfera no CANTO de quatro casas (p. 225), o quadrado conforme o
//  lado — desde que o encaixe não saia do alcance.
async function alvoDaMira(m) {
  const p = m.pendente, v = L.miraPara(m.gira, m.centro, p, p && p.passo);
  if (!v || !v.position) return v;
  let pos = v.position;
  if (m.lim) { const q = L.limitarAoAlcance(pos, m.lim); pos = { x: q.x, y: q.y }; }
  //  🧩 o cubo de 1,5 m vai sempre no meio de uma casa (sem precisar do Shift)
  if (p.passo || (m.encaixe && m.encaixe.sempre)) {
    const e = m.encaixe || { cantos: true, meio: true };
    try {
      const s = await OBR.scene.grid.snapPosition(pos, 1, e.cantos, e.meio);
      if (s && (!m.lim || !L.limitarAoAlcance(s, m.lim).preso)) pos = { x: s.x, y: s.y };
    } catch (err) {}
  }
  return { position: pos };
}
async function aplicarMira(m) {
  const v = await alvoDaMira(m);
  if (!v || mira !== m || m.fim) return;
  if (v.rotation != null) m.rot = v.rotation; else m.pos = v.position;
  await m.api.updateItems([m.id], its => { for (const it of its) Object.assign(it, v); });
  contarDentro(m).catch(() => {});
}
//  🎯 QUEM ESTÁ NA MIRA: o centro de cada token dentro da forma de agora (a
//  mesma conta do painel) — um anel em cada um e os nomes para o painel
async function alvosDaMira() {
  try {
    const todos = (await tokens()).filter(t => papel === 'GM' || t.visible !== false);
    return await Promise.all(todos.map(async t => {
      let b = null;
      try { b = await OBR.scene.items.getItemBounds([t.id]); } catch (e) {}
      const lig = L.ligacao(t);
      return { id: t.id, c: b ? b.center : t.position, w: b ? Math.max(b.width, b.height) : (grade && grade.dpi) || 150, n: String((lig && lig.n) || L.nomeDoToken(t) || 'token').slice(0, 40) };
    }));
  } catch (e) { return []; }
}
async function contarDentro(m) {
  if (!m.alvos || !m.geo) return;
  const g = Object.assign({}, m.geo, { x: m.pos.x, y: m.pos.y, rot: m.rot, escala: m.escala || { x: 1, y: 1 } });
  //  🧩 e as peças já marcadas (cada uma no seu lugar e giro)
  const marcadas = m.multi ? m.multi.pecas.map(pc => Object.assign({}, m.geo, { x: pc.x, y: pc.y, rot: pc.rot, escala: { x: 1, y: 1 } })) : [];
  //  🧱 (ideia 21) a parede da névoa tapa: quem está na forma mas atrás dela
  //  (visto da origem da peça) fica fora — e a sombra mostra o pedaço tapado
  const pecas = [g, ...marcadas], vale = t => !(m.gira && t.id === m.origem);
  const dentro = m.alvos.filter(t => vale(t) && pecas.some(q => L.dentroDaArea(t.c, q) && L.alcancaNaArea(q, t.c, paredes)));
  const atras = paredes.length ? m.alvos.filter(t => vale(t) && !dentro.includes(t) && pecas.some(q => L.dentroDaArea(t.c, q))) : [];
  m.filaSombra = (m.filaSombra || Promise.resolve()).then(() => sombraDaMira(m, pecas)).catch(() => {});
  const k = dentro.map(t => t.id).join(',') + '|' + atras.map(t => t.id).join(',');
  if (k === m.dentroK || mira !== m || m.fim) return;
  m.dentroK = k;
  const quer = new Set(dentro.map(t => t.id)), sair = [];
  for (const [tid, aid] of m.aneis) if (!quer.has(tid)) { sair.push(aid); m.aneis.delete(tid); }
  const novos = dentro.filter(t => !m.aneis.has(t.id)).map(t => {
    const d = t.w * 1.18;
    const it = buildShape().shapeType('CIRCLE').width(d).height(d).position(t.c).fillColor(m.cor).fillOpacity(0.14).strokeColor(m.cor).strokeOpacity(1)
      .strokeWidth(Math.max(3, m.traco)).layer('ATTACHMENT').locked(true).disableHit(true).name('Grifos Alados: na mira').metadata({ [PREVIA]: true }).build();
    m.aneis.set(t.id, it.id);
    return it;
  });
  if (sair.length) await OBR.scene.local.deleteItems(sair).catch(() => {});
  if (novos.length) {
    await OBR.scene.local.addItems(novos).catch(() => {});
    //  a mira terminou enquanto os anéis iam: eles não ficam para trás
    if (m.fim || mira !== m) { await OBR.scene.local.deleteItems(novos.map(i => i.id)).catch(() => {}); return; }
  }
  OBR.broadcast.sendMessage(L.ID + '/mira-dentro', Object.assign({ pedido: m.pedido || '', n: dentro.map(t => t.n).slice(0, 12), mais: Math.max(0, dentro.length - 12) },
    atras.length ? { b: atras.map(t => t.n).slice(0, 12) } : {}), { destination: 'LOCAL' }).catch(() => {});
}
//  🧱 a sombra da mira: o pedaço da área (e das peças marcadas) que as paredes
//  tapam, num desenho só deste aparelho que anda com o mouse
async function sombraDaMira(m, pecas) {
  if (m.fim || mira !== m) return;
  const polis = paredes.length ? [].concat(...pecas.map(q => L.sombrasDaArea(q, paredes))) : [];
  const ref = { x: m.pos.x, y: m.pos.y }, cmds = L.comandosDaSombra(polis, ref);
  const sig = cmds.length ? L.assinatura(JSON.stringify(cmds)) : '';
  if (sig === (m.sombraSig || '')) return;
  m.sombraSig = sig;
  if (!m.sombraId) {
    if (!cmds.length) return;
    const it = buildPath().commands(cmds).fillRule('nonzero').position(ref).fillColor(COR_SOMBRA).fillOpacity(0.5).strokeColor(COR_SOMBRA).strokeOpacity(0).strokeWidth(0)
      .layer('DRAWING').locked(true).disableHit(true).name('Grifos Alados: sombra da mira').metadata({ [PREVIA]: true }).build();
    m.sombraId = it.id;
    await OBR.scene.local.addItems([it]);
    //  a mira terminou enquanto a sombra ia: ela não fica para trás
    if (m.fim || mira !== m) await OBR.scene.local.deleteItems([it.id]).catch(() => {});
    return;
  }
  await OBR.scene.local.updateItems([m.sombraId], its => {
    for (const it of its) { if (cmds.length) { it.commands = cmds; it.position = ref; } it.visible = !!cmds.length; }
  });
}
async function terminarMira(desfazer, jaSaiu) {
  const m = mira;
  if (!m || m.fim) return;
  m.fim = true; clearTimeout(m.atraso); mira = null;
  //  os anéis e o 📏 contorno do alcance saem junto
  const sobras = [...m.aneis.values(), ...(m.extras || []), ...(m.multi ? m.multi.fixos : []), ...(m.sombraId ? [m.sombraId] : [])];
  if (sobras.length) OBR.scene.local.deleteItems(sobras).catch(() => {});
  //  onde o clique deixou (em cima da própria ponta: o giro de agora)
  const v = desfazer || m.multi ? null : await alvoDaMira(m);
  if (v) { if (v.rotation != null) m.rot = v.rotation; else m.pos = v.position; }
  if (m.nova && desfazer) {
    await OBR.scene.local.deleteItems([m.id]).catch(() => {});
    responder({ pedido: m.pedido, cancelada: true });
  } else if (m.nova && m.nova.soVer) {
    //  🔍 só para ver: o clique (ou a última peça, ou o Enter) NÃO lança
    await OBR.scene.local.deleteItems([m.id]).catch(() => {});
    responder({ pedido: m.pedido, cancelada: true, soVer: true, nome: m.nome });
    OBR.notification.show('🔍 ' + (m.nome || 'Área') + ': faltam PM na ficha — era só para ver; nada foi posto nem gasto.').catch(() => {});
  } else if (m.nova) {
    const cfg = Object.assign({}, m.nova, { pos: m.pos, rot: m.rot });
    //  🧩 só as peças marcadas (a última clicada, o Enter ou o ✔ do painel)
    if (m.multi) {
      cfg.pecas = m.multi.pecas.slice(0, m.multi.total);
      cfg.n = cfg.pecas.length;
    }
    //  a de verdade nasce ANTES da prévia sair (nada pisca); os dados rolam aqui
    try {
      const r = await porAreaNoMapa(cfg);
      //  a magia que veio da ficha vira uma ⚡ Rápida (o painel guarda as dele)
      if (m.nova.modelo) guardarModelo(m.nova.modelo);
      responder({ pedido: m.pedido, ok: true, id: r.area.id, nome: r.dados.nome, resumo: r.resumo, nasce: r.dados.nasce });
    } catch (e) { responder({ pedido: m.pedido, erro: String((e && e.message) || e) }); }
    await OBR.scene.local.deleteItems([m.id]).catch(() => {});
  } else if (desfazer) await m.api.updateItems([m.id], its => { for (const it of its) { it.rotation = m.rot0; it.position = m.pos0; } }).catch(() => {});
  else if (v) await m.api.updateItems([m.id], its => { for (const it of its) Object.assign(it, v); }).catch(() => {});
  soltarFerramenta(m.antes, jaSaiu);
}
//  a ferramenta de antes volta, e a nossa sai da barra — se uma mira nova não
//  começou (nem está começando) nesse meio-tempo: ela usa a mesma ferramenta
function soltarFerramenta(antes, jaSaiu) {
  setTimeout(async () => {
    if (mira || preparando) return;
    try { if (!jaSaiu) await OBR.tool.activateTool(antes || 'rodeo.owlbear.tool/move'); } catch (e) {}
    if (mira || preparando) return;
    ferrNaBarra = false;
    try { await OBR.tool.removeMode(MODO); } catch (e) {}
    try { await OBR.tool.remove(FERR); } catch (e) {}
  }, 0);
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
