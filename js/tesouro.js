// ═══════════════════════════════════════════════════════════════════
//  TESOURO.JS — 🎁 o Disparador do mestre e o 🤝 Entregar do jogador
//  (01/12/2026). Os dois são a MESMA coisa: um pacote em CUSTÓDIA.
//
//  mesas/<sala>/tesouros/<pid>
//    { tipo:'mestre'|'entrega', de, deNome, deFicha, deFichaNome, titulo, em,
//      estado:'preparando'|'aberto'|'fechado', alvos:{uid:nome}, dividir,
//      itens:{<iid>:{nome, qtd, q, espacos, cada, obs, notas, pecas}}, t0, t,
//      pegas:{<op>:{uid, ficha, fichaNome, l:{iid:n}, t, em, ok, volta}}, recusas:{uid:true} }
//  mesas/<sala>/tesouroAviso/<uid>/<pid> = true   (o que é MEU para ler)
//
//  POR QUE NADA SE PERDE NEM DOBRA
//  1. Quem entrega não "manda" o item: ele SAI da mochila e fica no pacote.
//     Apagar a ficha, editar ou fechar a página não mexe no que está lá.
//  2. Pegar é UMA transação no pacote: baixa o saldo e grava o recibo (a
//     `pega`) no mesmo instante. Dois clicando juntos: um leva, o outro vê.
//  3. A ficha guarda o número do recibo JUNTO com o item (f.recibos). Caiu a
//     internet entre o banco e a ficha? Ao voltar, o recibo sem `ok` é
//     refeito; se a ficha já o tem, só se marca `ok`. Nunca duas vezes.
//  4. Recusado ou cancelado: o que sobrou volta para quem deu, pelo mesmo
//     caminho. Offline, volta quando a pessoa abrir o site.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const arred = n => Math.round(n * 100) / 100;
  const inteiro = v => Math.max(0, parseInt(v, 10) || 0);
  const real = v => arred(Math.max(0, parseFloat(String(v).replace(',', '.')) || 0));
  const moeda = n => 'T$ ' + arred(n || 0).toLocaleString('pt-BR');
  const novoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const TAB = novoId('a');

  // ═══ A LÓGICA PURA (testada em tests/tesouro.test.cjs) ═════════════
  const temResto = p => (p.t || 0) > 0 || Object.values(p.itens || {}).some(i => (i.q || 0) > 0);
  const cota = p => p.dividir ? Math.floor((p.t0 || 0) / Math.max(1, Object.keys(p.alvos || {}).length) * 100) / 100 : 0;
  //  quanto de T$ esta pessoa ainda pode pegar
  function tetoT(p, uid) {
    if (!p.dividir) return p.t || 0;
    const ja = Object.values(p.pegas || {}).filter(x => x.uid === uid && !x.volta).reduce((s, x) => s + (x.t || 0), 0);
    return Math.max(0, Math.min(p.t || 0, arred(cota(p) - ja)));
  }
  //  Todos responderam que não: hora de voltar.
  const todosRecusaram = p => { const a = Object.keys(p.alvos || {}); return a.length > 0 && a.every(u => (p.recusas || {})[u]); };
  //  Tira do pacote. Devolve o pacote novo, ou null se não há nada a levar.
  function aplicarPega(p, op, quem, quer, agora) {
    if (!p || (p.pegas || {})[op]) return null;
    const dono = quem.uid === p.de && quem.volta;
    if (dono ? !(p.estado === 'fechado') : !(p.estado === 'aberto' && (p.alvos || {})[quem.uid])) return null;
    const n = JSON.parse(JSON.stringify(p)), l = {};
    Object.keys(quer.l || {}).forEach(iid => {
      const it = n.itens && n.itens[iid]; if (!it) return;
      const q = Math.min(it.q || 0, inteiro(quer.l[iid]));
      if (q > 0) { it.q -= q; l[iid] = q; }
    });
    const t = arred(Math.min(dono ? (n.t || 0) : tetoT(n, quem.uid), real(quer.t)));
    n.t = arred((n.t || 0) - t);
    if (!t && !Object.keys(l).length) return null;
    n.pegas = n.pegas || {};
    n.pegas[op] = { uid: quem.uid, ficha: quem.ficha, fichaNome: quem.fichaNome, l: l, t: t, em: agora, aba: quem.aba || '', ok: false };
    if (dono) n.pegas[op].volta = true;
    if (!temResto(n)) n.estado = 'fechado';
    return n;
  }
  //  O recibo virando itens de mochila.
  function itensDaPega(p, pega) {
    return Object.keys(pega.l || {}).map(iid => {
      const it = p.itens[iid]; if (!it) return null;
      const n = pega.l[iid];
      let pecas = {}, obj = null;
      if (n >= it.qtd) try { pecas = JSON.parse(it.pecas || '{}') || {}; } catch (e) {}
      try { obj = it.obj ? JSON.parse(it.obj) : null; } catch (e) {}
      return Object.assign({ nome: it.nome, qtd: n, cada: it.cada !== false, obs: it.obs || '', pecas: pecas,
        espacos: it.cada === false ? arred((it.espacos || 0) * n / (it.qtd || 1)) : (it.espacos || 0),
        notas: window.GA_limparHtml ? window.GA_limparHtml(String(it.notas || '')) : String(it.notas || '') },
        obj && typeof obj === 'object' ? { obj: obj } : {});
    }).filter(Boolean);
  }
  function descreverPega(p, pega) {
    return Object.keys(pega.l || {}).map(iid => (p.itens[iid] ? p.itens[iid].nome : 'item') + (pega.l[iid] > 1 ? ' ×' + pega.l[iid] : ''))
      .concat(pega.t ? [moeda(pega.t)] : []).join(', ');
  }
  function descrever(p, soResto) {
    return Object.values(p.itens || {}).map(i => [i.nome, soResto ? i.q : i.qtd]).filter(x => x[1] > 0)
      .map(x => x[0] + (x[1] > 1 ? ' ×' + x[1] : '')).concat((soResto ? p.t : p.t0) ? [moeda(soResto ? p.t : p.t0)] : []).join(', ');
  }
  //  "1.000 T$", "T$ 350", "2 TO", "50 TC", "350 tibares" → em T$ (1 TO = 10 T$ = 100 TC)
  const numeroBR = s => { s = String(s); return /,/.test(s) ? parseFloat(s.replace(/\./g, '').replace(',', '.')) : /^\d{1,3}(\.\d{3})+$/.test(s) ? parseFloat(s.replace(/\./g, '')) : parseFloat(s); };
  function lerTexto(txt) {
    const saida = { t: 0, itens: [] };
    const FATOR = { to: 10, tc: 0.1 };
    String(txt || '').split(/\r?\n|;/).forEach(l0 => {
      let l = l0.replace(/^[\s•◆◇\-–—*]+/, '').replace(/\s+/g, ' ').trim();
      if (!l || /^[─═]+$/.test(l) || /^(💰|🎒|recompensa\b|\(escolha|sem (dinheiro|itens))/i.test(l)) return;
      //  o rótulo do livro ("Tesouro:") só sai da frente
      l = l.replace(/^(tesouro|recompensas?|dinheiro|itens?)\s*:\s*/i, '');
      const soDinheiro = l.match(/^(?:(\d[\d.,]*) ?(T\$|TO|TC|tibares?(?: de (?:ouro|prata|cobre))?)|T\$ ?(\d[\d.,]*))(?: ?\([^)]*\))?\.?$/i);
      if (soDinheiro) {
        const u = (soDinheiro[2] || 't$').toLowerCase();
        saida.t += numeroBR(soDinheiro[1] || soDinheiro[3]) * (/ouro/.test(u) ? 10 : /cobre/.test(u) ? 0.1 : FATOR[u] || 1);
        return;
      }
      let qtd = 1, m = l.match(/^(\d{1,3}) ?[x×] (.+)$/i) || l.match(/^(\d{1,3})x(.+)$/i);
      if (m) { qtd = +m[1]; l = m[2].trim(); }
      else if ((m = l.match(/^(.+?) ?[x×] ?(\d{1,3})$/i))) { l = m[1]; qtd = +m[2]; }
      if (l) saida.itens.push({ nome: l.slice(0, 160), qtd: Math.max(1, qtd) });
    });
    saida.t = arred(saida.t);
    return saida;
  }
  const puro = { temResto, tetoT, cota, todosRecusaram, aplicarPega, itensDaPega, descreverPega, descrever, lerTexto };

  // ═══ A MESA ════════════════════════════════════════════════════════
  let mesa = {}, pacotes = {}, refs = {}, refLista = null, refElenco = null, ligada = '', elenco = {}, erroBanco = '';
  const db = () => (window.GA_Mesa && window.GA_Mesa.db && window.GA_Mesa.db()) || null;
  const sala = () => (window.GA_Sala && window.GA_Sala.id) || '';
  const uid = () => (mesa.usuario && mesa.usuario.uid) || '';
  const meuNome = () => (mesa.usuario && (mesa.usuario.displayName || String(mesa.usuario.email || '').split('@')[0])) || 'alguém';
  const naMesa = () => !!(mesa.souMembro && sala() && db() && uid());
  const mando = () => naMesa() && !!mesa.transmite;
  const escreve = () => naMesa() && !!mesa.escreve;
  const portas = () => (window.GA_Ficha && window.GA_Ficha.bau) || null;
  const ref = c => db().ref('mesas/' + sala() + '/' + c);
  const agora = () => firebase.database.ServerValue.TIMESTAMP;
  const minhasFichas = () => (portas() ? portas().fichas().filter(f => f.minha) : []);
  const explicar = e => /permission/i.test((e && (e.code || e.message)) || '') ? 'O banco recusou. As regras novas do Firebase já foram coladas no console?' : ((e && e.message) || 'Não deu certo.');

  function avisar(txt, ruim) {
    let p = document.getElementById('tsAviso');
    if (!p) { p = document.createElement('div'); p.id = 'tsAviso'; p.setAttribute('role', 'status'); document.body.appendChild(p); }
    p.className = 'bau-aviso' + (ruim ? ' bau-aviso--ruim' : ''); p.textContent = txt; p.hidden = false;
    clearTimeout(avisar.t); avisar.t = setTimeout(() => { p.hidden = true; }, 6000);
  }
  //  Fila: uma operação por vez nesta aba, e (onde dá) neste navegador.
  let fila = Promise.resolve();
  function emFila(fn) {
    const roda = () => (navigator.locks ? navigator.locks.request('ga-tesouro', fn) : fn());
    const r = fila.then(roda, roda);
    fila = r.catch(() => {});
    return r;
  }
  function transacao(pid, fn) {
    let ok = false;
    return ref('tesouros/' + pid).transaction(cur => {
      ok = false;
      if (!cur) return null;                 // palpite do cache: o banco corrige
      const n = fn(cur);
      if (!n) return undefined;
      ok = true; return n;
    }, undefined, false).then(r => (r.committed && ok ? r.snapshot.val() : null));
  }

  //  ⏸ as fichas não ativas não aparecem entre os nomes de ninguém
  const fora = id => !!(window.GA_FichasAtivas && window.GA_FichasAtivas.inativa(id));
  //  onde o item pode cair: as ativas; só com nenhuma, as outras
  const ondeCai = fs => { const a = fs.filter(f => !f.inativa); return a.length ? a : fs; };
  function nomesDe(u) {
    const m = (mesa.membros || {})[u] || {}, e = elenco[u] || {}, fs = Object.keys(e).filter(id => e[id] && !fora(id)).map(id => e[id]);
    return { conta: m.nome || 'jogador', fichas: fs, rotulo: fs.length ? fs.join(' / ') : (m.nome || 'jogador') };
  }
  function pessoas(semMim) {
    return Object.keys(mesa.membros || {}).filter(u => (mesa.membros[u] || {}).papel !== 'espectador' && !(semMim && u === uid()))
      .map(u => Object.assign({ uid: u, papel: mesa.membros[u].papel }, nomesDe(u)))
      .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
  }
  //  🤝 (17/12/2026) as fichas da campanha, para quem ajuda um amigo fora do
  //  combate (js/disparos.js): o nome e o dono, o que cada um já conta à mesa
  function elencoDaMesa() {
    const out = [];
    Object.keys(elenco).forEach(u => {
      const m = (mesa.membros || {})[u];
      if (!m || m.papel === 'espectador') return;
      Object.keys(elenco[u] || {}).forEach(id => { if (elenco[u][id] && !fora(id)) out.push({ uid: u, fichaId: id, nome: String(elenco[u][id]) }); });
    });
    return out;
  }
  //  Cada um conta à mesa o NOME das suas fichas (nada além disso).
  let ultimoElenco = '';
  function publicarElenco() {
    if (!escreve()) return;
    const e = {};
    minhasFichas().forEach(f => { if (f.daMesa && !f.inativa) e[f.id] = String(f.nome).slice(0, 80); });
    const j = sala() + uid() + JSON.stringify(e);
    if (j === ultimoElenco) return;
    ultimoElenco = j;
    ref('elenco/' + uid()).set(Object.keys(e).length ? e : null).catch(() => {});
  }

  function ligar() {
    const chave = naMesa() ? sala() + '|' + uid() + '|' + (mando() ? 'm' : 'j') : '';
    if (chave === ligada) return;
    Object.values(refs).forEach(r => r.off()); refs = {};
    if (refLista) refLista.off();
    if (refElenco) refElenco.off();
    refLista = refElenco = null; pacotes = {}; elenco = {}; ligada = chave; erroBanco = '';
    if (!chave) return pintar();
    refElenco = ref('elenco');
    refElenco.on('value', s => { elenco = s.val() || {}; pintar(); }, () => {});
    const falha = e => { erroBanco = explicar(e); pintar(); };
    if (mando()) {
      refLista = ref('tesouros');
      refLista.on('value', s => { pacotes = s.val() || {}; chegou(); }, falha);
    } else {
      refLista = ref('tesouroAviso/' + uid());
      refLista.on('value', s => {
        const v = s.val() || {};
        Object.keys(v).forEach(pid => {
          if (refs[pid]) return;
          const r = refs[pid] = ref('tesouros/' + pid);
          r.on('value', x => { if (x.val()) pacotes[pid] = x.val(); else delete pacotes[pid]; chegou(); },
            () => { delete refs[pid]; });
        });
        Object.keys(refs).forEach(pid => { if (!v[pid]) { refs[pid].off(); delete refs[pid]; delete pacotes[pid]; } });
        chegou();
      }, falha);
    }
    publicarElenco();
  }
  let tChegou = null;
  function chegou() {
    pintar(); pintarPopups();
    clearTimeout(tChegou); tChegou = setTimeout(recuperar, 300);
  }

  // ═══ O CONSERTO AUTOMÁTICO (roda sempre que algo muda) ═════════════
  const tentando = new Set();
  function recuperar() {
    if (!escreve()) return;
    Object.keys(pacotes).forEach(pid => {
      const p = pacotes[pid], meu = p.de === uid();
      //  entrega que ficou pela metade: a ficha diz em que ponto parou
      if (meu && p.tipo === 'entrega' && p.estado === 'preparando' && p.aba !== TAB && !tentando.has(pid)) {
        const tem = portas() && portas().temRecibo(p.deFicha, 'sai-' + pid);
        if (tem === null || Date.now() - (p.em || 0) < 15000) { /* a ficha não está aqui, ou outra aba ainda trabalha */ }
        else { tentando.add(pid); emFila(() => (tem ? abrir(pid, p) : ref('tesouros/' + pid).remove())).catch(() => {}).then(() => tentando.delete(pid)); }
      }
      //  recibo sem ok: põe na ficha (se ainda não está) e confirma
      Object.keys(p.pegas || {}).forEach(op => {
        const g = p.pegas[op];
        if (g.uid !== uid() || g.ok || tentando.has(op)) return;
        if (g.aba !== TAB && Date.now() - (g.em || 0) < 15000) return;
        tentando.add(op);
        emFila(() => entrarNaFicha(pid, op)).catch(() => {}).then(() => tentando.delete(op));
      });
      //  todos recusaram, ou fechou com sobra: volta para quem deu
      if (meu && p.tipo === 'entrega' && temResto(p) && (p.estado === 'fechado' || (p.estado === 'aberto' && todosRecusaram(p))) && !tentando.has('v' + pid)) {
        if (!portas() || portas().temRecibo(p.deFicha, 'x') === null) return;   // a ficha de origem não está neste aparelho
        tentando.add('v' + pid);
        emFila(() => devolver(pid)).catch(e => console.warn('[tesouro] devolver', e && e.message)).then(() => tentando.delete('v' + pid));
      }
    });
  }
  setInterval(() => { if (naMesa()) { recuperar(); publicarElenco(); } }, 16000);

  async function entrarNaFicha(pid, op) {
    const s = await ref('tesouros/' + pid).once('value'), p = s.val(), g = p && p.pegas && p.pegas[op];
    if (!g || g.ok) return true;
    const r = portas() && portas().receber(g.ficha, op, itensDaPega(p, g), g.t || 0);
    if (!r) return false;                      // a ficha não está aqui: fica pendente, nada se perde
    const origem = p.tipo === 'mestre' ? (p.titulo || 'tesouro do mestre') : (p.deFichaNome || p.deNome);
    const txt = g.volta ? '↩ Voltou para ' + g.fichaNome + ': ' + descreverPega(p, g)
      : p.tipo === 'mestre' ? '🖐 ' + g.fichaNome + ' pegou ' + descreverPega(p, g) + ' (' + origem + ')'
      : '✔ ' + g.fichaNome + ' aceitou de ' + origem + ': ' + descreverPega(p, g);
    if (window.GA_Registro) await window.GA_Registro.anotar(txt, p.tipo === 'mestre' ? 'pegou' : 'entrega', pid, op);
    await ref('tesouros/' + pid + '/pegas/' + op + '/ok').set(true);
    return r;
  }
  function pegar(pid, quer, fichaId, volta) {
    const f = minhasFichas().find(x => x.id === fichaId);
    if (!f) return Promise.reject(new Error('Abra ou crie a sua ficha neste aparelho para receber.'));
    const op = novoId('p');
    return transacao(pid, p => aplicarPega(p, op, { uid: uid(), ficha: f.id, fichaNome: f.nome, aba: TAB, volta: volta }, quer, Date.now()))
      .then(p => {
        if (!p) throw new Error('Alguém levou antes, ou o pacote já fechou.');
        return entrarNaFicha(pid, op).then(r => ({ r: r, txt: descreverPega(p, p.pegas[op]) }));
      });
  }
  async function devolver(pid) {
    let p = (await ref('tesouros/' + pid).once('value')).val();
    if (!p) return;
    if (p.estado !== 'fechado') {
      p = await transacao(pid, c => (c.estado === 'aberto' ? Object.assign({}, c, { estado: 'fechado' }) : null)) || p;
    }
    const l = {}; Object.keys(p.itens || {}).forEach(i => { if (p.itens[i].q > 0) l[i] = p.itens[i].q; });
    if (!temResto(p)) return;
    const r = await pegar(pid, { l: l, t: p.t }, p.deFicha, true);
    avisar('↩ Voltou para a mochila: ' + r.txt);
  }
  function recusar(pid) {
    const p = pacotes[pid];
    return ref('tesouros/' + pid + '/recusas/' + uid()).set(true).then(() => window.GA_Registro &&
      window.GA_Registro.anotar('✖ ' + nomesDe(uid()).rotulo + ' não quis nada de ' + (p.tipo === 'mestre' ? (p.titulo || 'tesouro do mestre') : (p.deFichaNome || p.deNome)),
        p.tipo === 'mestre' ? 'pegou' : 'entrega', pid));
  }

  function montar(tipo, itens, t, alvos, extra) {
    const m = {};
    itens.forEach(i => {
      m[novoId('i')] = Object.assign({ nome: String(i.nome).slice(0, 160), qtd: i.qtd, q: i.qtd, espacos: i.espacos == null ? 1 : i.espacos, cada: i.cada !== false,
        obs: String(i.obs || '').slice(0, 300), notas: String(i.notas || '').slice(0, 20000), pecas: JSON.stringify(i.pecas || {}) },
        //  🛡 o estado do item como objeto (dano, avaria, tipo — 09/12/2026)
        //  viaja em texto, como as peças; a regra do banco não mede o campo
        i.obj ? { obj: JSON.stringify(i.obj).slice(0, 2000) } : {});
    });
    return Object.assign({ tipo: tipo, de: uid(), deNome: meuNome().slice(0, 80), em: agora(), estado: 'aberto', alvos: alvos, itens: m, t0: t, t: t, aba: TAB }, extra);
  }
  function gravar(pid, p) {
    const patch = { ['tesouros/' + pid]: p };
    Object.keys(p.alvos).concat(p.de).forEach(u => { patch['tesouroAviso/' + u + '/' + pid] = true; });
    return ref('').update(patch);
  }

  // ── O JOGADOR ENTREGA ──────────────────────────────────────────────
  async function entregar(fichaId, lista, t, alvos, recado) {
    const P = portas(), f = minhasFichas().find(x => x.id === fichaId);
    if (!P || !f) throw new Error('Só dá para entregar da sua própria ficha, neste aparelho.');
    const itens = lista.map(x => {
      const it = P.olhar(fichaId, x.id);
      if (!it || it.qtd < x.n) throw new Error('A mochila mudou: confira as quantidades.');
      if (it.cada === false) it.espacos = arred(it.espacos * x.n / it.qtd);
      return Object.assign(it, { pecas: x.n >= it.qtd ? it.pecas : {}, qtd: x.n });
    });
    if (t > f.tibares) throw new Error(f.nome + ' só tem ' + moeda(f.tibares) + '.');
    const pid = novoId('e');
    const p = montar('entrega', itens, t, alvos, { estado: 'preparando', deFicha: f.id, deFichaNome: f.nome, titulo: recado || '' });
    await gravar(pid, p);                                    // 1º a custódia…
    if (!P.entregar(fichaId, 'sai-' + pid, lista, t)) {      // …depois sai da mochila, com o recibo junto
      await ref('tesouros/' + pid).remove();
      throw new Error('A mochila mudou no meio do caminho; nada saiu dela.');
    }
    await abrir(pid, p);
    return pid;
  }
  async function abrir(pid, p) {
    await ref('tesouros/' + pid + '/estado').set('aberto');
    if (window.GA_Registro) await window.GA_Registro.anotar('🤝 ' + p.deFichaNome + (Object.keys(p.alvos).length > 1 ? ' compartilhou com ' : ' quer entregar a ') +
      Object.keys(p.alvos).map(u => nomesDe(u).rotulo).join(', ') + ': ' + descrever(p) + (p.titulo ? ' — “' + p.titulo + '”' : ''), 'entrega', pid, 'a-' + pid);
  }
  function telaEntregar(fichaId, itemId, soDinheiro) {
    if (!escreve()) return avisar('Para entregar, abra o endereço da campanha e entre com a sua conta (aba 🎲 Mesa).', true);
    const f = minhasFichas().find(x => x.id === fichaId);
    if (!f) return avisar('Só o dono da ficha entrega o que é dela. O mestre usa o 🎁 Disparador.', true);
    const gente = pessoas(true).filter(p => p.papel !== 'mestre' || p.fichas.length);
    if (!gente.length) return avisar('Ainda não há mais ninguém nesta mesa.', true);
    const inv = f.inventario.filter(i => i.nome.trim() && i.qtd > 0);
    const m = window.GA_abrirModal(`<div class="ga-modal-cab"><span>🤝 Compartilhar ou entregar</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <div class="ts-form"><p class="ts-passo">Para quem</p>
      <div class="ts-chips">${gente.map(p => `<label class="ts-chip"><input type="checkbox" data-para value="${esc(p.uid)}"><span>${esc(p.rotulo)}${p.fichas.length ? ' <small>' + esc(p.conta) + '</small>' : ''}</span></label>`).join('')}</div>
      <p class="ga-modal-dica" data-modo>Uma pessoa: é uma entrega. Duas ou mais: todas veem e cada uma pega o que quiser.</p>
      <p class="ts-passo">O quê</p>
      <label class="bau-campo">T$ (você tem ${moeda(f.tibares)}) <input type="number" min="0" max="${f.tibares}" step="0.01" value="" placeholder="0" data-t inputmode="decimal"></label>
      ${inv.length > 6 ? '<input type="text" class="bau-filtro" data-q placeholder="Filtrar a mochila…" aria-label="Filtrar a mochila">' : ''}
      <div class="bau-mochila">${inv.map(i => `<div class="bau-linha" data-linha="${esc(window.GA_semAcento(i.nome))}"><label><input type="checkbox" class="bau-caixa" data-m="${esc(i.id)}"${i.id === itemId ? ' checked' : ''}> ${esc(i.nome)} <small>×${i.qtd}</small></label>
        <input type="number" min="1" max="${i.qtd}" value="${i.id === itemId ? 1 : i.qtd}" data-n="${esc(i.id)}" aria-label="Quantos de ${esc(i.nome)}"></div>`).join('')}</div>
      <label class="bau-campo">Recado (opcional) <input type="text" maxlength="140" data-r></label>
      <p class="ga-modal-dica">Sai da sua mochila agora e fica guardado até aceitarem. Recusou ou você cancelou: volta sozinho.</p>
      <p class="ts-erro" data-erro hidden></p>
      <div class="ga-modal-acoes"><button type="button" class="ga-btn-sec" data-ga-fechar>Cancelar</button><button type="button" class="ga-btn-principal" data-ok>🤝 Mandar</button></div></div>`);
    const q = m.querySelector('[data-q]');
    if (q) q.addEventListener('input', () => m.querySelectorAll('[data-linha]').forEach(l => { l.hidden = l.dataset.linha.indexOf(window.GA_semAcento(q.value)) < 0; }));
    if (soDinheiro) setTimeout(() => m.querySelector('[data-t]').focus(), 60);
    if (gente.length === 1) m.querySelector('[data-para]').checked = true;
    m.querySelector('[data-ok]').addEventListener('click', async e => {
      const erro = t => { const p = m.querySelector('[data-erro]'); p.hidden = !t; p.textContent = t; };
      const alvos = {}; m.querySelectorAll('[data-para]:checked').forEach(c => { alvos[c.value] = nomesDe(c.value).rotulo.slice(0, 80); });
      const ns = {}; m.querySelectorAll('[data-n]').forEach(n => { ns[n.dataset.n] = Math.min(inteiro(n.max), Math.max(1, inteiro(n.value))); });
      const lista = [...m.querySelectorAll('[data-m]:checked')].map(c => ({ id: c.dataset.m, n: ns[c.dataset.m] }));
      const t = real(m.querySelector('[data-t]').value);
      if (!Object.keys(alvos).length) return erro('Marque para quem.');
      if (!lista.length && !t) return erro('Marque um item ou escreva quantos T$.');
      const b = e.currentTarget; b.disabled = true;
      try {
        await emFila(() => entregar(fichaId, lista, t, alvos, m.querySelector('[data-r]').value.trim()));
        avisar('Mandado. Você vê a resposta na faixa 📨 do inventário.'); m._fechar();
      } catch (er) { erro(explicar(er)); b.disabled = false; }
    });
  }
  //  A faixa dentro do 🎒 Inventário (a ficha chama).
  function faixa(fichaId) {
    if (!naMesa()) return '';
    const meus = Object.keys(pacotes).filter(k => pacotes[k].de === uid() && pacotes[k].tipo === 'entrega' && pacotes[k].deFicha === fichaId && temResto(pacotes[k]));
    const chegando = paraMim();
    if (!meus.length && !chegando.length) return '';
    return chegando.map(k => `<p class="ts-faixa">${pacotes[k].tipo === 'mestre' ? '🎁' : '📨'} <b>${esc(pacotes[k].tipo === 'mestre' ? (pacotes[k].titulo || 'Tesouro') : pacotes[k].deFichaNome)}</b>: ${esc(descrever(pacotes[k], true))} <button type="button" class="fi-add fi-add--menor" data-ts-ver="${esc(k)}">Ver</button></p>`).join('') +
      meus.map(k => { const p = pacotes[k];
        return `<p class="ts-faixa">⏳ Guardado para ${esc(Object.values(p.alvos).join(', '))}: ${esc(descrever(p, true))} ${p.estado === 'fechado' ? '<em>voltando…</em>' : `<button type="button" class="fi-add fi-add--menor" data-ts-cancelar="${esc(k)}">↩ Cancelar</button>`}</p>`; }).join('');
  }
  const htmlFaixa = fichaId => `<div data-ts-faixa="${esc(fichaId)}">${faixa(fichaId)}</div>`;

  // ═══ O POP-UP DE QUEM RECEBE ═══════════════════════════════════════
  const escondidos = new Set(), abertos = {};
  let fichaEscolhida = '';
  function paraMim() {
    return Object.keys(pacotes).filter(k => { const p = pacotes[k];
      return p.estado === 'aberto' && (p.alvos || {})[uid()] && !(p.recusas || {})[uid()] && temResto(p); });
  }
  function corpoPop(pid) {
    const p = pacotes[pid], fs = ondeCai(minhasFichas()), teto = tetoT(p, uid());
    const alvos = Object.keys(p.alvos || {}), so = alvos.length === 1;
    const sel = (fs.find(f => f.id === fichaEscolhida) || fs.find(f => f.aberta) || fs.find(f => f.daMesa) || fs[0] || {}).id;
    const itens = Object.keys(p.itens || {}).map(k => Object.assign({ id: k }, p.itens[k]));
    const levou = Object.values(p.pegas || {}).filter(g => !g.volta);
    return `<p class="gd-pop-de">${p.tipo === 'mestre' ? '🎁 ' + esc(p.deNome) + ' (mestre)' : '🤝 ' + esc(p.deFichaNome) + ' quer ' + (so ? 'entregar a você' : 'compartilhar')}</p>
      <h3 class="gd-pop-tit">${esc(p.tipo === 'mestre' ? (p.titulo || 'Vocês encontraram') : (p.titulo ? '“' + p.titulo + '”' : 'Uma entrega'))}</h3>
      ${alvos.length > 1 ? '<p class="ts-quem">Também veem: ' + esc(alvos.filter(u => u !== uid()).map(u => nomesDe(u).rotulo).join(', ')) + '</p>' : ''}
      ${fs.length > 1 ? `<label class="bau-campo">Vai para a ficha <select data-ts-ficha>${fs.map(f => `<option value="${esc(f.id)}"${f.id === sel ? ' selected' : ''}>${esc(f.nome)} (${f.carga}/${f.limite} espaços)</option>`).join('')}</select></label>`
        : fs.length ? `<p class="ts-quem">Vai para <b>${esc(fs[0].nome)}</b> (${fs[0].carga}/${fs[0].limite} espaços)</p>` : '<p class="ts-erro">A sua ficha não está neste aparelho. Abra a aba 📖 Ficha; o tesouro espera.</p>'}
      ${p.t0 ? `<div class="ts-linha${p.t ? '' : ' ts-linha--fim'}"><div class="ts-linha-nome"><b>🪙 ${moeda(p.t)}</b>${p.t !== p.t0 ? ' <small>de ' + moeda(p.t0) + '</small>' : ''}${p.dividir ? '<small class="ts-sub">dividido: ' + moeda(cota(p)) + ' para cada</small>' : ''}</div>
        ${teto > 0 ? `<input type="number" min="0" step="0.01" max="${teto}" value="${alvos.length > 1 && !p.dividir ? Math.min(teto, Math.floor((p.t0 || 0) / alvos.length)) : teto}" data-ts-t aria-label="Quantos tibares"><button type="button" class="gd-btn" data-ts-pegar="t">Pegar</button>` : `<small>${p.t ? 'você já pegou a sua parte' : 'acabou'}</small>`}</div>` : ''}
      ${itens.map(i => `<div class="ts-linha${i.q ? '' : ' ts-linha--fim'}"><div class="ts-linha-nome">${tipoItem(i.nome) ? '<span class="ts-tag">' + tipoItem(i.nome).ico + ' ' + tipoItem(i.nome).rot + '</span> ' : ''}<b>${esc(i.nome)}</b>${i.qtd > 1 ? ' <small>×' + i.q + '</small>' : ''}${i.obs ? '<small class="ts-sub">' + esc(i.obs) + '</small>' : ''}${magiaDoPergaminho(i.nome) ? '<small class="ts-sub ts-resumo">' + esc(magiaDoPergaminho(i.nome).resumo) + '</small>' : ''}
          ${i.notas ? `<details data-k="${esc(i.id)}"><summary>${tipoItem(i.nome) && tipoItem(i.nome).perg ? '📖 Ler a magia' : 'Descrição'}</summary><div class="ts-desc">${window.GA_limparHtml(i.notas)}</div></details>` : ''}</div>
        ${i.q ? `${i.q > 1 ? `<input type="number" min="1" max="${i.q}" value="${so ? i.q : 1}" data-ts-n="${esc(i.id)}" aria-label="Quantos de ${esc(i.nome)}">` : ''}<button type="button" class="gd-btn" data-ts-pegar="${esc(i.id)}">Pegar</button>` : '<small>já levaram</small>'}</div>`).join('')}
      ${levou.length ? `<ul class="ts-levou">${levou.map(g => `<li>${esc(g.fichaNome)} pegou ${esc(descreverPega(p, g))}</li>`).join('')}</ul>` : ''}
      <p class="ts-erro" data-ts-erro hidden></p>
      <div class="gd-pop-acoes">${so && fs.length ? `<button type="button" class="gd-btn gd-btn--forte" data-ts-tudo>✔ ${p.tipo === 'mestre' ? 'Pegar tudo' : 'Aceitar tudo'}</button>` : ''}
        <button type="button" class="gd-btn" data-ts-recusar>${p.tipo === 'mestre' ? 'Não quero nada' : 'Recusar'}</button></div>`;
  }
  function pintarPopups() {
    const meus = naMesa() ? paraMim() : [];
    Object.keys(abertos).forEach(pid => { if (meus.indexOf(pid) < 0) { abertos[pid].remove(); delete abertos[pid]; } });
    meus.forEach(pid => {
      if (escondidos.has(pid)) return;
      let c = abertos[pid];
      if (!c) {
        c = abertos[pid] = document.createElement('div');
        c.className = 'gd-pop ts-pop'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Tesouro recebido'); c.dataset.pid = pid;
        c.innerHTML = '<button type="button" class="gd-pop-x" data-ts-esconder aria-label="Deixar para depois" title="Deixar para depois (fica na coluna, em 🎁 Tesouro)">✕</button><div data-ts-corpo></div>';
        pilha().appendChild(c);
        if (window.GA_DadoAnimado && window.GA_DadoAnimado.sino) try { window.GA_DadoAnimado.sino(); } catch (e) {}
      }
      const alvo = c.querySelector('[data-ts-corpo]'), j = JSON.stringify(pacotes[pid]) + JSON.stringify(elenco) + minhasFichas().map(f => f.id + f.nome + f.carga).join();
      if (c._j === j) return;
      //  o que a pessoa digitava e o que tinha aberto sobrevivem ao redesenho
      const vals = {}; alvo.querySelectorAll('[data-ts-n]').forEach(i => { vals[i.dataset.tsN] = i.value; });
      const tVal = alvo.querySelector('[data-ts-t]'), tTxt = tVal && document.activeElement === tVal ? tVal.value : null;
      const ab = [...alvo.querySelectorAll('details[open]')].map(d => d.dataset.k);
      c._j = j; alvo.innerHTML = corpoPop(pid);
      alvo.querySelectorAll('[data-ts-n]').forEach(i => { if (vals[i.dataset.tsN]) i.value = Math.min(+vals[i.dataset.tsN], +i.max); });
      alvo.querySelectorAll('details').forEach(d => { d.open = ab.indexOf(d.dataset.k) >= 0; });
      const t2 = alvo.querySelector('[data-ts-t]'); if (t2 && tTxt !== null) { t2.value = tTxt; t2.focus(); }
    });
  }
  function pilha() {
    let p = document.getElementById('tsPilha');
    if (!p) { p = document.createElement('div'); p.id = 'tsPilha'; p.className = 'ts-pilha'; document.body.appendChild(p); }
    return p;
  }
  async function clicarPop(e) {
    const c = e.target.closest('.ts-pop'); if (!c) return;
    const pid = c.dataset.pid, p = pacotes[pid], erro = t => { const x = c.querySelector('[data-ts-erro]'); if (x) { x.hidden = !t; x.textContent = t; } };
    if (e.target.closest('[data-ts-esconder]')) { escondidos.add(pid); c.remove(); delete abertos[pid]; return pintar(); }
    const b = e.target.closest('[data-ts-pegar],[data-ts-tudo],[data-ts-recusar]'); if (!b || b.disabled) return;
    if (b.hasAttribute('data-ts-recusar')) { b.disabled = true; return recusar(pid).catch(er => { erro(explicar(er)); b.disabled = false; }); }
    const sel = c.querySelector('[data-ts-ficha]'), fs = ondeCai(minhasFichas());
    const ficha = sel ? sel.value : ((fs[0] || {}).id);
    const quer = { l: {}, t: 0 };
    if (b.hasAttribute('data-ts-tudo')) { Object.keys(p.itens || {}).forEach(k => { if (p.itens[k].q) quer.l[k] = p.itens[k].q; }); quer.t = tetoT(p, uid()); }
    else if (b.dataset.tsPegar === 't') quer.t = real(c.querySelector('[data-ts-t]').value);
    else { const n = [...c.querySelectorAll('[data-ts-n]')].find(x => x.dataset.tsN === b.dataset.tsPegar); quer.l[b.dataset.tsPegar] = n ? Math.max(1, inteiro(n.value)) : 1; }
    c.querySelectorAll('button').forEach(x => { x.disabled = true; });
    try {
      const r = await emFila(() => pegar(pid, quer, ficha));
      avisar(r.r ? '🎒 ' + r.txt + ' → ' + r.r.nome + ' · carga ' + r.r.carga + '/' + r.r.limite : 'Guardado para você; entra na ficha quando ela carregar.');
    } catch (er) { erro(explicar(er)); }
    c.querySelectorAll('button').forEach(x => { x.disabled = false; });
  }

  // ═══ 🎁 O DISPARADOR DO MESTRE ═════════════════════════════════════
  const CH = k => 'grifosAlados.disparador.' + k + '.' + (sala() || 'hub');
  function lerLocal(k, v) { try { return JSON.parse(localStorage.getItem(CH(k))) || v; } catch (e) { return v; } }
  const guardarLocal = (k, v) => window.GA_guardar(CH(k), JSON.stringify(v));
  let cesta = null, modal = null, aba = 'rolagens', buscaLivro = '';
  const vazia = () => ({ titulo: '', t: 0, dividir: false, itens: [] });
  const carregarCesta = () => { cesta = cesta || lerLocal('cesta', vazia()); if (!Array.isArray(cesta.itens)) cesta = vazia(); return cesta; };
  const salvarCesta = () => guardarLocal('cesta', cesta);
  //  📜 PERGAMINHOS: as 254 magias não estão no catálogo da Loja. "Pergaminho
  //  de X", "Pergaminho (X)" ou "Pergaminho: X" → o registro da magia.
  const ML = () => window.Magias || null;
  let porNome = null;
  function magiaDe(nomeMagia) {
    const g = window.GA_MAGIAS || []; if (!g.length) return null;
    if (!porNome) { porNome = {}; g.forEach(m => { porNome[window.GA_semAcento(m.nome)] = m; }); }
    return porNome[window.GA_semAcento(String(nomeMagia || '').replace(/[\s.()"“”]+$/g, '').trim())] || null;
  }
  function magiaDoPergaminho(nome) {
    const m = String(nome || '').trim().match(/^pergaminhos?\s*(?:d[eao]s?\s+|\(|:\s*|—\s*|-\s*)(.+?)\)?$/i);
    return m ? magiaDe(m[1]) : null;
  }
  const rotuloMagia = m => m.circulo + 'º círculo · ' + m.tipo + ' · ' + m.escola + ' · ' + m.pm + ' PM';
  function textoPergaminho(m) {
    const M = ML(), fmt = n => Number(n).toLocaleString('pt-BR');
    const p = M && M.montarPergaminho ? M.montarPergaminho({ nome: m.nome, circulo: m.circulo }) : null;
    const precos = p ? ['Pergaminho: T$ ' + fmt(p.precoPergaminho) + ' · ½ espaço', 'Aprender: +T$ ' + fmt(p.precoAprender) + ' · ' + p.diasAprender + ' dia' + (p.diasAprender !== 1 ? 's' : '') + ' de trabalho'] : [];
    const t = M && M.textoPuro ? M.textoPuro(m.nome, precos, { extrasNoCabecalho: true, aprimoramentosSoltos: true }) : (m.nome + '\n' + m.resumo);
    return '📜 PERGAMINHO — lançar a magia uma vez, sem gastar PM (o pergaminho se desfaz).\n\n' + t;
  }
  //  o que é: ícone e etiqueta para a cesta e para o pop-up do jogador
  function tipoItem(nome) {
    const m = magiaDoPergaminho(nome);
    if (m) return { ico: '📜', rot: 'Pergaminho', sub: rotuloMagia(m), perg: true };
    if (/^pergaminho/i.test(nome)) return { ico: '📜', rot: 'Pergaminho' };
    if (/^(po[çc][ãa]o|[óo]leo|elixir|ung[üu]ento)/i.test(nome)) return { ico: '🧪', rot: 'Poção' };
    return null;
  }
  //  completa com o livro o que faltar: espaços, descrição, ataque, peça
  function completar(i) {
    const mg = magiaDoPergaminho(i.base || i.nome);
    if (mg) {
      const o = Object.assign({ qtd: 1, cada: true, obs: '', notas: '', pecas: {} }, i);
      //  a rolagem traz só o resumo de uma linha: troca pelo texto inteiro
      if (!o.notas || o.notas.length < 400) o.notas = window.GA_nl2br(textoPergaminho(mg));
      if (o.espacos == null) o.espacos = 0.5;
      if (!o.obs || /círculo/.test(o.obs)) o.obs = '📜 ' + rotuloMagia(mg);
      delete o.base;
      return o;
    }
    const d = window.GA_Bau && window.GA_Bau.doLivro ? window.GA_Bau.doLivro(i.base || i.nome, i.qtd) : null;
    const o = Object.assign({ qtd: 1, cada: true, obs: '', notas: '', pecas: {} }, i);
    if (d) {
      if (o.espacos == null) o.espacos = d.espacos;
      if (!o.notas) o.notas = d.notas;
      if (o.base ? false : !Object.keys(o.pecas).length) o.pecas = d.pecas;
      else if (o.base && !Object.keys(o.pecas).length) {
        o.pecas = JSON.parse(JSON.stringify(d.pecas));
        Object.keys(o.pecas).forEach(k => { o.pecas[k].nome = o.nome; });
      }
    }
    if (o.espacos == null) o.espacos = /^(po[çc][ãa]o|pergaminho)/i.test(o.nome) ? 0.5 : 1;
    delete o.base;
    return o;
  }
  function por(c) {
    carregarCesta();
    cesta.t = arred((cesta.t || 0) + (c.t || 0));
    if (!cesta.titulo && c.titulo) cesta.titulo = c.titulo;
    (c.itens || []).forEach(i => cesta.itens.push(Object.assign(completar(i), { id: novoId('c'), fora: !!i.fora })));
    salvarCesta();
  }
  function painelFonte() {
    if (aba === 'rolagens') {
      const R = window.GA_Recompensas, l = R ? R.log() : [];
      return l.length ? l.map((en, k) => { const c = R.cesta(en);
        return `<div class="ts-fonte"><div><b>ND ${esc(en.nd)}</b> <small>${esc(new Date(en.quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}</small>
          <p>${esc([c.t ? moeda(c.t) : ''].concat(c.itens.map(i => i.nome + (i.qtd > 1 ? ' ×' + i.qtd : ''))).filter(Boolean).join(' · ') || 'sem tesouro')}</p></div>
          <button type="button" class="ga-btn-sec" data-td="rolagem" data-k="${k}">＋ Pôr</button></div>`; }).join('')
        : '<p class="ts-vazio">Nenhuma rolagem ainda. Role em 🎁 Recompensas e ela aparece aqui.</p>';
    }
    if (aba === 'guardados') {
      const g = lerLocal('guardados', []);
      return g.length ? g.map((x, k) => `<div class="ts-fonte"><div><b>${esc(x.nome)}</b><p>${esc([x.t ? moeda(x.t) : ''].concat((x.itens || []).map(i => i.nome + (i.qtd > 1 ? ' ×' + i.qtd : ''))).filter(Boolean).join(' · '))}</p></div>
        <button type="button" class="ga-btn-principal" data-td="usar" data-k="${k}">Usar</button><button type="button" class="ga-btn-sec" data-td="somar" data-k="${k}" title="Somar ao que já está na cesta">＋</button><button type="button" class="ga-btn-sec" data-td="apagar" data-k="${k}" aria-label="Apagar ${esc(x.nome)}">✕</button></div>`).join('')
        : '<p class="ts-vazio">Monte a cesta e clique em 💾 Guardar: o “baú da sala 3” fica pronto para a hora certa.</p>';
    }
    if (aba === 'livro') return `<input type="text" class="bau-filtro" data-td-busca value="${esc(buscaLivro)}" placeholder="Nome do item, ou escreva um que não existe e tecle Enter" autocomplete="off"><div data-td-achados>${achados()}</div>`;
    if (aba === 'abertos') return htmlAbertos();
    return `<textarea class="ts-area" rows="9" data-td-texto placeholder="Uma linha por coisa:&#10;1.000 T$&#10;2x Poção de Curar Ferimentos&#10;Espada longa certeira&#10;T$ 350"></textarea>
      <div class="ga-modal-acoes"><button type="button" class="ga-btn-principal" data-td="texto">＋ Pôr na cesta</button></div>`;
  }
  //  o que o catálogo da Loja não tem: os 232 nomeados (com a categoria),
  //  as poções da tabela e os artefatos que o site conhece
  let _extras = null;
  //  A lista de extras (os simbiontes) sai da base de poderes e magias, que chega DEPOIS da página (pacote
  //  "regras", 09/12/2026): o que se montar antes dele fica sem eles para sempre.
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('ga-pacote', e => { if (e.detail && e.detail.nome === 'regras') _extras = null; });
  }
  //  🏺 OS ARTEFATOS (08/12/2026): não têm preço nem tabela de sorteio — só
  //  entram na campanha quando o mestre decide (Tormenta20 p. 346). O texto
  //  abaixo é um resumo das regras com palavras nossas; a história e o texto
  //  inteiro estão no livro, na página indicada.
  const ARTEFATOS = [
    { item: 'Espada-Deus', livro: 'Tormenta20', pag: 346,
      desc: 'Espada longa atroz, precisa, pungente, ameaçadora, magnífica e veloz, com dano base 2d12. Ignora redução de dano, seus críticos pegam até quem é imune a crítico, e nada a destrói.\nExige 15 níveis ou mais em classes que começam treinadas em Luta; quem não cumpre isso nunca acerta com ela (e nem consegue tirá-la de onde ela espera o próximo dono).' },
    { item: 'Joia da Alma', livro: 'Tormenta20', pag: '346–347',
      desc: 'Gema de vinte faces, indestrutível. +3 em Inteligência (depois de um dia de uso) e, para magos, magias arcanas custam 0 PM (os aprimoramentos se pagam).\nSegurá-la pede Vontade CD 25 (falhou: atordoado por 1 rodada e ela cai). O teste volta no início de cada dia, com a CD +1 acumulada por dia: na 1ª falha fica frustrado, na 2ª esmorecido, na 3ª perde a sanidade — personagem jogador vira NPC do mestre.' },
    { item: 'Baralho do Caos', livro: 'Tormenta20', pag: '347–348',
      desc: '+10 em Jogatina — que vira −10 se o usuário abusar da sorte (o mestre decide quando).\nApostando tudo, o usuário saca de 1 a 4 cartas (escolha dele) de uma vez; cada carta sai no d% da tabela das 22 cartas (Tormenta20 p. 347–348; role de novo as repetidas), e o efeito é imediato, bom ou ruim. Quem é treinado em Jogatina pode, uma vez, testar Jogatina CD 30 para descartar uma carta e sacar outra. Usado assim, o baralho some e reaparece em alguma mesa de jogo de Arton.' },
    { item: 'Olho de Sszzaas', livro: 'Tormenta20', pag: 348,
      desc: 'Gema verde num cajado de madeira fóssil. Lança, como habilidade mágica e sem gastar PM, qualquer magia arcana ou divina que o portador conheça ou de que já tenha ouvido falar (aprimoramentos se pagam).\nCada uso pede Misticismo CD 20 + o custo em PM (com aprimoramentos); na falha a magia não sai ou sai torta — na verdade, é Sszzaas guiando tudo. Reconhecer o cajado e saber usá-lo: Conhecimento CD 30.' },
    { item: 'Rubi da Virtude', livro: 'Tormenta20', pag: 349,
      desc: 'Incrustado no corpo (Cura CD 25; o efeito vem em um dia), cada rubi dá um nível a mais em uma classe que o portador já tem. Cada um também dá redução de dano 2 e +1 nos testes de resistência, acumulando com outros efeitos — até com os outros rubis.\nMagia de adivinhação contra o portador só funciona se o conjurador passar em Misticismo CD 30 + o número de rubis. Só um deus do Panteão consegue destruí-los, e nenhuma magia os detecta.' },
    { item: 'Armadura de Crânio Negro', livro: 'Heróis de Arton', pag: 274,
      desc: 'Armadura completa fortificada, guardiã e macabra, cujas placas se ajustam sozinhas: conta como armadura leve com penalidade 0.\nO preço: as memórias de quem serviu para forjá-la invadem o usuário — no começo de cada combate, Vontade CD 25 ou fica atordoado por 1 rodada.' },
    { item: 'Escudo Impérvio', livro: 'Heróis de Arton', pag: 274,
      desc: 'Escudo pesado de adamante e mitral: +8 na Defesa, +5 nos testes de resistência e redução de dano 30.' },
    { item: 'Kailash', livro: 'Heróis de Arton', pag: 275,
      desc: 'Boleadeira precisa, de arremesso, dilacerante, flamejante e magnífica.\nCaptura: arremessada para agarrar à distância, dá +5 na manobra; contra uma criatura Pequena ou menor, o mesmo teste pega também as vizinhas dela que sejam Pequenas ou menores (um teste só, comparado com o de cada uma). Arrastar: com alguém preso, uma ação de movimento faz um novo teste de agarrar e, vencendo, arrasta até 9m. Nova arma: sob comando vira maça-estrela anticriatura (mortos-vivos), picareta anticriatura (gigantes) ou lança anticriatura (dragões), mantendo o resto.' },
    { item: 'Lorde Enxame', livro: 'Heróis de Arton', pag: 275,
      desc: 'Espada longa certeira, cruel, anticriatura (humanoides), magnífica e venenosa. O usuário lança Legião (CD Car), mas só em criaturas de natureza insetoide (a critério do mestre).\nArma inteligente: Artefato (nível 20); Ego 39, Int 5, Sab 2, Car 4, 31 PM; perícias Conhecimento +21, Enganação +20, Percepção +18; magias Compreensão, Enxame de Pestes e Visão Mística (CD 25, Int). Fala e tem percepção às cegas (médio).' },
    { item: 'Monóculo da Verdade', livro: 'Heróis de Arton', pag: 276,
      desc: '+10 PM (depois de um dia de uso) e +10 em Iniciativa, Intuição e Percepção. Lança Orientação e Visão da Verdade e usa os aprimoramentos delas como um clérigo do seu nível.' },
    { item: 'Slash Calliber', livro: 'Heróis de Arton', pag: 276,
      desc: 'Espada longa certeira, cruel, elétrica e formidável. Lança Relâmpago (quem já lança paga −1 PM).\nArma inteligente: Artefato (nível 20); Ego 31, Int 1, Sab −1, Car 5, 25 PM; perícias Enganação +21, Intimidação +21, Intuição +18, Percepção +18; magias Compreensão e Relâmpago (CD 25, Car). Fala — demais — e tem visão no escuro. Adora começar briga; entediada, é capaz de tudo.' },
    { item: 'Vingança de Khinlanas', livro: 'Heróis de Arton', pag: 277,
      desc: 'Arco longo atroz, preciso, pungente e magnífico. Elfo ou devoto de Glórienn ganha +1 em ataque e dano (+2 se for os dois), e todo usuário soma o Carisma no dano.' },
    { item: 'Wakizashi da Morte', livro: 'Heróis de Arton', pag: 277,
      desc: 'Espada curta formidável. Quem tem Int −3 ou mais e vê o próprio reflexo na lâmina descobre o momento da própria morte: recebe +2 na Defesa e nos testes de resistência — até a hora marcada se aproximar, quando sofre −10 nos dois e todo ataque que o acerta é crítico.\nSe a morte prevista não for em combate, o efeito muda (o livro dá o exemplo da doença). Eliminar a causa por completo muda o destino — ou parece mudar.' },
    { item: 'Armadura Risonha', livro: 'Deuses de Arton', pag: 246,
      desc: 'Armadura completa guardiã e reluzente, leve como roupa: o usuário conta como sem armadura e sob o efeito de Libertação (Tormenta20 p. 196).\nEm alcance curto, toda criatura que faz um teste rola dois d20 e fica com o pior; devotos de Nimb e de Hyninn, e criaturas especialmente caóticas (a critério do mestre), ficam com o melhor. Às vezes vem com um escudo pesado guardião refletor, cujo refletor não gasta PM (ainda uma vez por rodada).' },
    { item: 'Cálice dos Deuses', livro: 'Deuses de Arton', pag: '246–247',
      desc: 'Todo líquido posto nele vira uma versão pura e mágica. Quem bebe ganha, por 24 horas: +5 em todos os testes e rolagens de dano, 50 PV temporários, 20 PM temporários e imunidade a medo — acumula com outros itens e não pode ser encerrado nem suprimido.\nEm troca, fica confiante demais: não usa Furtividade, não prepara ações e não escolhe 10 nem 20.' },
    { item: 'Holy Avenger', livro: 'Deuses de Arton', pag: 247,
      desc: 'Espada bastarda: +10 nos testes de ataque e +4d12 de dano de essência. O usuário tem +5 nos testes de resistência e, com uma ação padrão, lança Dissipar Magia (só o efeito básico, testando Luta no lugar de Misticismo).\nAo atacar, pode gastar 20 PM: se acertar, o alvo é destruído por completo, sem teste de resistência — até um deus maior, mesmo no próprio reino.' },
    { item: 'Rhumnam', livro: 'Deuses de Arton', pag: 248,
      desc: 'A espada-pistola de Khalmyr: espada-calibre aumentada, pungente, defensora e magnífica; energética no corpo a corpo e caçadora no modo pistola.\nArma inteligente: Artefato (nível 20); Ego 40, Int 3, Sab 5, Car 4, 31 PM; perícias Conhecimento +19, Intuição +21, Percepção +21; magias Compreensão, Círculo da Justiça e Visão Mística (CD 25, Sab). Fala todos os idiomas de Arton e tem percepção às cegas (médio).\nCom portador digno (a critério do mestre): imunidade a magias arcanas e dano dobrado contra malignos ou culpados de crimes graves; não fere inocentes. Com indigno (maligno ou culpado de crime grave): vira uma espada-calibre aumentada comum e traz pesadelos (como Sonho, Vontade CD 49).' },
    { item: 'Toga do Reitor', livro: 'Deuses de Arton', pag: '248–249',
      desc: 'Robe místico aprimorado: +10 na Defesa, +5 nos testes de resistência e redução 20 contra ácido, eletricidade, essência, fogo, frio, luz, psíquico e trevas.\nMagia de até 3º círculo que mire o usuário não faz nada e vira PM temporários iguais ao custo dela; ao lançar uma magia, ele ganha +5 PM só para aprimoramentos. Só funciona com quem é treinado em Conhecimento e Misticismo e lança magias arcanas de 4º círculo ou mais; para os outros, é só um robe místico aprimorado sem poder nenhum.' },
    { item: 'Coroa da União Púrpura', livro: 'Deuses de Arton', pag: 249,
      desc: 'Só funciona para o Rei das Tribos escolhido no ritual — ou para quem o vencer em combate ritual e tomar o lugar dele; se o rei morre ou abandona o posto, a coroa perde o poder.\nDá a Fúria do bárbaro (quem já tem: −1 PM para ativar e +2 nos bônus dela), treino em Diplomacia, Enganação e Intimidação, o poder Comandar com +2 no bônus, e melhora em uma categoria a atitude do povo dos Ermos Púrpuras.\nCom uma ação de movimento e 2 PM, invoca 2d6+1 capangas guerreiros púrpuras em espaços livres em alcance curto: uma ação livre (1 vez por rodada) faz todos andarem (deslocamento 12m), e uma ação de movimento faz cada um causar 1d8+5 de perfuração num adjacente. Têm Defesa 17 e 1 PV, falham em todo teste de resistência ou oposto, só agem com ordem e somem quando caem ou no fim da cena.\nTrair os princípios da coroa tira tudo e piora em uma categoria a atitude dos Ermos.' },
    { item: 'Amuleto do Abutre', livro: 'Ameaças de Arton', pag: 403,
      desc: '+50 PM (depois de um dia de uso), +5 na CD das suas magias arcanas e a habilidade Conhecimento Sequestrado (CD Int, Ameaças p. 294).\nÉ um segundo filactério de Ferren Asloth: cada dia de uso pede Vontade CD 20 + 1 por dia a mais. 1ª falha: pensamentos cruéis; 2ª: fica dependente e não consegue mais tirá-lo (e reage com agressividade se outro tentar); 3ª: a alma é destruída — e, se Ferren estiver destruído, ele volta no corpo do portador. Quem matou um conjurador arcano no dia anterior passa no teste.' },
    { item: 'Rompedor da Realidade', livro: 'Ameaças de Arton', pag: 403,
      desc: 'Machado de guerra gigante atroz, pungente, anticriatura (não lefeu), magnífico, de matéria vermelha. Ignora redução de dano, fortificação e imunidade a crítico.\nQuem é atingido perde 1 ponto permanente de um atributo aleatório (Fort CD For evita), acumulando. Quem empunha e não é lefeu fica debilitado até o fim da cena.' },
  ];
  function extras() {
    if (_extras) return _extras;
    const N = window.GA_ItensNomeados, R = window.GA_Recompensas, l = [];
    const p = (lista, ico, rot) => (lista || []).forEach(r => l.push({ nome: r.item, row: r, ico: ico, rot: rot + (r.preco ? ' · T$ ' + r.preco : '') + (r.livro ? ' · ' + r.livro + (r.pag ? ' p. ' + r.pag : '') : '') }));
    if (N) { p(N.acessorioMenor, '💍', 'Acessório menor'); p(N.acessorioMedio, '💍', 'Acessório médio'); p(N.acessorioMaior, '💍', 'Acessório maior');
      p(N.arma, '⚔', 'Arma específica'); p(N.armadura, '🛡', 'Armadura/escudo específico'); p(N.esoterico, '🔮', 'Esotérico específico'); }
    if (R && R.pocoes) p(R.pocoes, '🧪', 'Poção');
    ARTEFATOS.forEach(a => l.push({ nome: a.item, row: a, art: true, ico: '🏺', rot: 'Artefato · ' + a.livro + ' p. ' + a.pag }));
    //  🧬 as Dádivas de Aharadak (Ameaças p. 61–62): o simbionte em forma larval
    p((window.GA_PODERES || []).filter(x => x.simbionte).map(x => ({ item: x.nome, preco: Number(x.preco || 0).toLocaleString('pt-BR'), livro: 'Ameaças de Arton', pag: x.pagina })),
      '🧬', 'Simbionte (Dádiva de Aharadak)');
    if (N) _extras = l;
    return l;
  }
  //  nomeado/poção: a mesma descrição das 🎁 Recompensas (preço, livro, texto)
  function itemDaBusca(n) {
    const x = extraDe(n), R = window.GA_Recompensas;
    if (!x || !x.row) return { nome: n, qtd: 1 };
    //  🏺 o artefato: sem preço; a fonte e o resumo das regras
    if (x.art) return { nome: n, qtd: 1, obs: '🏺 Artefato', notas: window.GA_nl2br('Fonte: ' + x.row.livro + ', p. ' + x.row.pag + '\n\n' + x.row.desc) };
    const d = R && R.descItem ? R.descItem(x.row) : '';
    return { nome: (x.rot.indexOf('Poção') === 0 ? 'Poção: ' : '') + n, qtd: 1, obs: x.ico + ' ' + x.rot.split(' · ')[0], notas: d ? window.GA_nl2br(d) : '' };
  }
  const extraDe = n => extras().find(x => x.nome === n) || null;
  function achados() {
    const t0 = window.GA_semAcento(buscaLivro.trim()); if (t0.length < 2) return '';
    //  "pergaminho muralha", "pergaminho de muralha" ou só "muralha"
    const pm = t0.match(/^pergaminhos?\s*(?:d[eao]s?\s+)?(.*)$/), t = pm ? pm[1] : t0;
    const v = {}, cat = portas() ? portas().catalogo() : [];
    //  acha pelo nome e, depois, pela etiqueta: "artefato", "poção", "acessório
    //  maior" ou "heróis de arton" listam a categoria inteira (o nome vem antes)
    const porNome = new Map(extras().map(x => [x.nome, x]));
    const onde = n => { const i = window.GA_semAcento(n).indexOf(t); if (i >= 0) return i;
      const x = porNome.get(n), j = x ? window.GA_semAcento(x.rot).indexOf(t) : -1; return j >= 0 ? 1000 + j : -1; };
    const l = pm ? [] : extras().concat(cat).map(c => c.nome || c.item).filter(n => n && !v[n] && (v[n] = 1) && onde(n) >= 0)
      .sort((a, b) => onde(a) - onde(b)).slice(0, 25);
    const mgs = (window.GA_MAGIAS || []).filter(m => !t || window.GA_semAcento(m.nome).indexOf(t) >= 0)
      .sort((a, b) => window.GA_semAcento(a.nome).indexOf(t) - window.GA_semAcento(b.nome).indexOf(t) || a.circulo - b.circulo).slice(0, pm ? 40 : 15);
    const htmlItem = n => { const k = tipoItem(n), x = extraDe(n); return `<button type="button" class="ts-achado" data-td="item" data-nome="${esc(n)}">＋ ${k ? k.ico + ' ' : x ? x.ico + ' ' : ''}${esc(n)}${x ? '<small>' + esc(x.rot) + '</small>' : ''}</button>`; };
    const htmlPerg = m => `<button type="button" class="ts-achado ts-achado--perg" data-td="item" data-nome="${esc('Pergaminho de ' + m.nome)}">＋ 📜 Pergaminho de <b>${esc(m.nome)}</b><small>${esc(rotuloMagia(m))}</small></button>`;
    return (l.map(htmlItem).join('') + (mgs.length ? '<p class="ts-achados-tit">📜 Pergaminhos de magia</p>' + mgs.map(htmlPerg).join('') : '')) ||
      `<button type="button" class="ts-achado" data-td="item" data-nome="${esc(buscaLivro.trim())}">＋ “${esc(buscaLivro.trim())}” (fora do livro)</button>`;
  }
  function htmlAbertos() {
    const l = Object.keys(pacotes).filter(k => temResto(pacotes[k]) || Object.values(pacotes[k].pegas || {}).some(g => !g.ok)).sort((a, b) => (pacotes[b].em || 0) - (pacotes[a].em || 0));
    if (!l.length) return '<p class="ts-vazio">Nada esperando. O histórico completo está no Caderno, em 📜 Registro.</p>';
    return l.map(k => { const p = pacotes[k], pend = Object.values(p.pegas || {}).filter(g => !g.ok);
      return `<div class="ts-aberto"><b>${p.tipo === 'mestre' ? '🎁 ' + esc(p.titulo || 'Tesouro') : '🤝 ' + esc(p.deFichaNome) + ' → ' + esc(Object.values(p.alvos || {}).join(', '))}</b>
        ${temResto(p) ? `<p>Resta: ${esc(descrever(p, true))}</p>` : ''}
        ${Object.values(p.pegas || {}).map(g => `<p class="ts-pega">${g.ok ? '✔' : '⏳'} ${esc(g.fichaNome)}: ${esc(descreverPega(p, g))}${g.ok ? '' : ' <em>(entra quando a ficha carregar)</em>'}</p>`).join('')}
        ${Object.keys(p.recusas || {}).map(u => `<p class="ts-pega">✖ ${esc(nomesDe(u).rotulo)} não quis</p>`).join('')}
        ${temResto(p) ? `<div class="ga-modal-acoes"><button type="button" class="ga-btn-sec" data-td="recolher" data-k="${esc(k)}">${p.tipo === 'mestre' ? '⏹ Recolher o resto para a cesta' : '⏹ Encerrar e devolver'}</button>
        ${p.tipo === 'entrega' ? `<button type="button" class="ga-btn-sec" data-td="tomar" data-k="${esc(k)}" title="Só se quem deu saiu da mesa e não volta">Trazer para a minha cesta</button>` : ''}</div>` : pend.length ? '' : ''}</div>`; }).join('');
  }
  function htmlCesta() {
    const c = carregarCesta();
    return `<label class="bau-campo">Título que os jogadores veem <input type="text" maxlength="100" data-tc="titulo" value="${esc(c.titulo)}" placeholder="O baú do necromante"></label>
      <div class="ts-dinheiro"><label class="bau-campo">🪙 T$ <input type="number" min="0" step="0.01" data-tc="t" value="${c.t || ''}" placeholder="0" inputmode="decimal"></label>
      <label class="ts-check"><input type="checkbox" data-tc="dividir"${c.dividir ? ' checked' : ''}> dividir igual entre quem recebe</label></div>
      ${c.itens.length ? c.itens.map(i => `<div class="ts-cesta-item${i.fora ? ' ts-cesta-item--fora' : ''}"><input type="checkbox" data-tc="vai" data-id="${esc(i.id)}"${i.fora ? '' : ' checked'} aria-label="Incluir ${esc(i.nome)}">
        <input type="text" value="${esc(i.nome)}" data-tc="nome" data-id="${esc(i.id)}" aria-label="Nome"><input type="number" min="1" value="${i.qtd}" data-tc="qtd" data-id="${esc(i.id)}" aria-label="Quantidade">
        <button type="button" class="ts-x" data-td="tira" data-id="${esc(i.id)}" aria-label="Tirar ${esc(i.nome)}">✕</button>${i.obs ? '<small>' + esc(i.obs) + '</small>' : ''}</div>`).join('')
      : '<p class="ts-vazio">Cesta vazia. Escolha ao lado, ou cole um texto.</p>'}`;
  }
  function htmlAlvos() {
    const g = pessoas(false).filter(p => p.papel === 'jogador' || p.papel === 'auxiliar' || p.fichas.length).filter(p => !(p.papel === 'mestre' && !p.fichas.length));
    const antes = lerLocal('alvos', null);
    return g.length ? g.map(p => `<label class="ts-chip"><input type="checkbox" data-alvo value="${esc(p.uid)}"${!antes || antes.indexOf(p.uid) >= 0 ? ' checked' : ''}><span>${esc(p.rotulo)}${p.fichas.length ? ' <small>' + esc(p.conta) + '</small>' : ''}</span></label>`).join('')
      : '<p class="ts-vazio">Nenhum jogador nesta mesa ainda.</p>';
  }
  function abrirDisparador(inicial) {
    if (!mando()) return avisar('O 🎁 Disparador precisa da campanha aberta (endereço com ?mesa=) e da sua conta de mestre ou auxiliar.', true);
    carregarCesta();
    if (inicial) por(inicial);
    if (modal && modal.isConnected) return redesenhar();
    if (!inicial) aba = 'rolagens';
    modal = window.GA_abrirModal(`<div class="ga-modal-cab"><span>🎁 Disparador</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      ${erroBanco ? `<p class="ts-erro">${esc(erroBanco)}</p>` : ''}
      <div class="ts-disp"><div class="ts-col"><div class="ts-abas" role="tablist">${[['rolagens', '🎲 Rolagens'], ['guardados', '💾 Guardados'], ['livro', '📖 Livro'], ['texto', '✎ Colar'], ['abertos', '⏳ Em aberto']].map(a => `<button type="button" role="tab" data-td="aba" data-k="${a[0]}">${a[1]}</button>`).join('')}</div><div class="ts-fontes" data-td-fonte></div></div>
      <div class="ts-col"><div class="ts-cesta" data-td-cesta></div>
      <div class="ts-atalhos"><button type="button" class="ga-btn-sec" data-td="guardar">💾 Guardar para depois</button><button type="button" class="ga-btn-sec" data-td="limpar">🧹 Esvaziar</button></div>
      <p class="ts-passo">Para quem <button type="button" class="gd-link" data-td="todos">todos</button> · <button type="button" class="gd-link" data-td="ninguem">ninguém</button></p><div class="ts-chips" data-td-alvos></div>
      <p class="ts-erro" data-td-erro hidden></p>
      <button type="button" class="ga-btn-principal ts-fogo" data-td="disparar">🎁 Disparar</button></div></div>`);
    modal.querySelector('.ga-modal').classList.add('ts-modal');
    modal.addEventListener('click', clicarDisp);
    modal.addEventListener('input', entradaDisp);
    modal.addEventListener('change', e => { if (e.target.matches('[data-alvo]')) guardarLocal('alvos', [...modal.querySelectorAll('[data-alvo]:checked')].map(c => c.value)); });
    modal.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.matches('[data-td-busca]') && buscaLivro.trim()) { const b = modal.querySelector('[data-td="item"]'); por({ itens: [itemDaBusca(b ? b.dataset.nome : buscaLivro.trim())] }); redesenhar(); modal.querySelector('[data-td-busca]').select(); }
    });
    redesenhar();
  }
  function redesenhar(so) {
    if (!modal || !modal.isConnected) return;
    modal.querySelectorAll('[data-td="aba"]').forEach(b => b.setAttribute('aria-selected', b.dataset.k === aba));
    const f = modal.querySelector('[data-td-fonte]'), b = modal.querySelector('[data-td-busca]'), foco = b && document.activeElement === b;
    if (so !== 'cesta' && !(f.contains(document.activeElement) && f.querySelector('textarea'))) f.innerHTML = painelFonte();
    if (foco) { const n = modal.querySelector('[data-td-busca]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }
    modal.querySelector('[data-td-cesta]').innerHTML = htmlCesta();
    modal.querySelector('[data-td-alvos]').innerHTML = htmlAlvos();
  }
  function entradaDisp(e) {
    const t = e.target;
    if (t.matches('[data-td-busca]')) { buscaLivro = t.value; modal.querySelector('[data-td-achados]').innerHTML = achados(); return; }
    const k = t.dataset.tc; if (!k) return;
    const i = t.dataset.id && cesta.itens.find(x => x.id === t.dataset.id);
    if (k === 'titulo') cesta.titulo = t.value;
    else if (k === 't') cesta.t = real(t.value);
    else if (k === 'dividir') cesta.dividir = t.checked;
    else if (i && k === 'nome') { Object.values(i.pecas || {}).forEach(p => { if (p && p.nome === i.nome) p.nome = t.value; }); i.nome = t.value; }
    else if (i && k === 'qtd') i.qtd = Math.max(1, inteiro(t.value));
    else if (i && k === 'vai') { i.fora = !t.checked; t.closest('.ts-cesta-item').classList.toggle('ts-cesta-item--fora', i.fora); }
    salvarCesta();
  }
  async function clicarDisp(e) {
    const b = e.target.closest('[data-td]'); if (!b) return;
    const a = b.dataset.td, k = b.dataset.k, g = lerLocal('guardados', []);
    const erro = t => { const p = modal.querySelector('[data-td-erro]'); p.hidden = !t; p.textContent = t || ''; };
    erro('');
    if (a === 'aba') { aba = k; b.blur(); modal.querySelector('[data-td-fonte]').innerHTML = ''; redesenhar(); const x = modal.querySelector('[data-td-busca],[data-td-texto]'); if (x) x.focus(); return; }
    if (a === 'rolagem') { const R = window.GA_Recompensas; por(R.cesta(R.log()[+k])); return redesenhar('cesta'); }
    if (a === 'usar' || a === 'somar') {
      if (a === 'usar') {
        if ((cesta.itens.length || cesta.t) && !window.confirm('Trocar o que está na cesta por “' + g[+k].nome + '”?')) return;
        cesta = vazia(); cesta.dividir = !!g[+k].dividir; cesta.titulo = g[+k].titulo || g[+k].nome;
      }
      por(JSON.parse(JSON.stringify(g[+k]))); return redesenhar('cesta');
    }
    if (a === 'apagar') { if (!window.confirm('Apagar “' + g[+k].nome + '” dos guardados?')) return; g.splice(+k, 1); guardarLocal('guardados', g); return redesenhar(); }
    if (a === 'item') { por({ itens: [itemDaBusca(b.dataset.nome)] }); return redesenhar('cesta'); }
    if (a === 'texto') { const t = modal.querySelector('[data-td-texto]'); por(lerTexto(t.value)); t.value = ''; return redesenhar('cesta'); }
    if (a === 'tira') { cesta.itens = cesta.itens.filter(x => x.id !== b.dataset.id); salvarCesta(); return redesenhar('cesta'); }
    if (a === 'limpar') { cesta = vazia(); salvarCesta(); return redesenhar('cesta'); }
    if (a === 'todos' || a === 'ninguem') { modal.querySelectorAll('[data-alvo]').forEach(c => { c.checked = a === 'todos'; }); guardarLocal('alvos', a === 'todos' ? null : []); return; }
    if (a === 'guardar') {
      if (!cesta.itens.length && !cesta.t) return erro('A cesta está vazia.');
      const n = { nome: cesta.titulo.trim() || 'Tesouro de ' + new Date().toLocaleDateString('pt-BR'), titulo: cesta.titulo, t: cesta.t, dividir: cesta.dividir, itens: cesta.itens };
      const i = g.findIndex(x => x.nome === n.nome);
      if (i >= 0 && !window.confirm('Já há um guardado “' + n.nome + '”. Trocar por este?')) return;
      if (i >= 0) g[i] = n; else g.unshift(n);
      if (!guardarLocal('guardados', g)) return erro('O navegador não conseguiu guardar.');
      cesta = vazia(); salvarCesta(); aba = 'guardados'; return redesenhar();
    }
    if (a === 'recolher' || a === 'tomar') {
      const p = pacotes[k]; if (!p) return;
      if (a === 'tomar' && !window.confirm('Tirar isto de ' + p.deFichaNome + ' e trazer para a sua cesta? Não volta mais para a ficha dele(a) sozinho.')) return;
      b.disabled = true;
      try {
        let sobra = null;
        await transacao(k, c => {
          const n = JSON.parse(JSON.stringify(c)); n.estado = 'fechado';
          sobra = null;
          if (c.tipo === 'mestre' || a === 'tomar') {
            sobra = { titulo: c.titulo, t: c.t || 0, itens: Object.values(c.itens || {}).filter(i => i.q > 0).map(i => itensDaPega({ itens: { x: i } }, { l: { x: i.q } })[0]) };
            n.t = 0; Object.values(n.itens || {}).forEach(i => { i.q = 0; });
          }
          return n;
        });
        if (sobra) por(sobra);
        if (window.GA_Registro) window.GA_Registro.anotar(sobra ? '⏹ O mestre recolheu o resto: ' + descrever(p, true) : '⏹ O mestre encerrou a entrega; volta para ' + p.deFichaNome + ': ' + descrever(p, true), p.tipo, k);
      } catch (er) { erro(explicar(er)); }
      return redesenhar();
    }
    if (a === 'disparar') {
      const itens = cesta.itens.filter(i => !i.fora && i.nome.trim()), alvos = {};
      modal.querySelectorAll('[data-alvo]:checked').forEach(c => { alvos[c.value] = nomesDe(c.value).rotulo.slice(0, 80); });
      if (!itens.length && !cesta.t) return erro('A cesta está vazia.');
      if (!Object.keys(alvos).length) return erro('Marque quem recebe.');
      b.disabled = true;
      try {
        const pid = novoId('m'), p = montar('mestre', itens, cesta.t || 0, alvos, { titulo: cesta.titulo.trim(), dividir: !!cesta.dividir && cesta.t > 0 });
        await gravar(pid, p);
        if (window.GA_Registro) window.GA_Registro.anotar('🎁 O mestre disparou para ' + Object.values(alvos).join(', ') + (p.titulo ? ' — “' + p.titulo + '”' : '') + ': ' + descrever(p) + (p.dividir ? ' (dividido igual)' : ''), 'mestre', pid, 'a-' + pid);
        const sobrou = cesta.itens.filter(i => i.fora);
        cesta = vazia(); cesta.itens = sobrou; salvarCesta(); limparVelhos();
        avisar('🎁 Disparado para ' + Object.values(alvos).join(', ')); aba = 'abertos'; redesenhar();
      } catch (er) { erro(explicar(er)); }
      b.disabled = false;
    }
  }
  //  Pacotes vazios, confirmados e com mais de 15 dias saem do banco (o registro fica).
  function limparVelhos() {
    const lim = Date.now() - 15 * 864e5, patch = {};
    Object.keys(pacotes).forEach(k => { const p = pacotes[k];
      if (temResto(p) || (p.em || 0) > lim || Object.values(p.pegas || {}).some(g => !g.ok)) return;
      patch['tesouros/' + k] = null; Object.keys(p.alvos || {}).concat(p.de).forEach(u => { patch['tesouroAviso/' + u + '/' + k] = null; }); });
    if (Object.keys(patch).length) ref('').update(patch).catch(() => {});
  }

  // ═══ A COLUNA E OS CLIQUES ═════════════════════════════════════════
  let botao = null;
  function pintar() {
    document.querySelectorAll('[data-ts-faixa]').forEach(el => { const h = faixa(el.dataset.tsFaixa); if (el._h !== h) { el._h = h; el.innerHTML = h; } });
    const meus = naMesa() ? paraMim() : [], mostrar = mando() || meus.length;
    if (!mostrar) { if (botao) botao.remove(); }
    else {
      if (!botao) { botao = document.createElement('button'); botao.type = 'button'; botao.id = 'gaTesouro'; botao.className = 'ga-lanc ga-lanc--tesouro';
        botao.addEventListener('click', () => { if (mando() && !paraMim().some(k => escondidos.has(k))) abrirDisparador(); else { escondidos.clear(); pintarPopups(); } }); }
      if (!botao.parentNode) { const col = window.GA_ColunaMesa ? window.GA_ColunaMesa() : document.body, d = document.getElementById('gaRolagens');
        if (d && d.parentNode === col) col.insertBefore(botao, d); else col.appendChild(botao); }
      const n = mando() ? Object.values(pacotes).filter(p => p.estado === 'aberto' && temResto(p)).length : meus.length;
      const h = '<span class="ga-lanc-ico" aria-hidden="true">🎁</span><span class="ga-lanc-tit">' + (mando() ? 'Disparador' : 'Tesouro') + '</span>' + (n ? '<span class="ga-lanc-selo">' + n + '</span>' : '') + '<span class="ga-lanc-abre" aria-hidden="true">⤢</span>';
      if (botao.innerHTML !== h) botao.innerHTML = h;
    }
    if (modal && modal.isConnected && aba === 'abertos') modal.querySelector('[data-td-fonte]').innerHTML = htmlAbertos();
  }
  document.addEventListener('click', e => {
    if (!e.target.closest) return;
    if (e.target.closest('.ts-pop')) return void clicarPop(e);
    const en = e.target.closest('[data-ts-entregar]');
    if (en) return telaEntregar(en.dataset.ficha, en.dataset.tsEntregar, en.hasAttribute('data-dinheiro'));
    const v = e.target.closest('[data-ts-ver]');
    if (v) { escondidos.delete(v.dataset.tsVer); pintarPopups(); return; }
    const c = e.target.closest('[data-ts-cancelar]');
    if (c) { c.disabled = true; return void emFila(() => devolver(c.dataset.tsCancelar)).then(() => window.GA_Registro &&
      window.GA_Registro.anotar('↩ ' + pacotes[c.dataset.tsCancelar].deFichaNome + ' cancelou a entrega', 'entrega', c.dataset.tsCancelar)).catch(er => { avisar(explicar(er), true); c.disabled = false; }); }
    const r = e.target.closest('[data-ts-rolagem]');
    if (r) { e.preventDefault(); const R = window.GA_Recompensas; return abrirDisparador(R.cesta(R.log()[+r.dataset.tsRolagem || 0])); }
    const cr = e.target.closest('[data-ts-criatura]');
    if (cr) { const cx = cr.parentNode.querySelector('[data-campo="recompensas"]'), t = lerTexto(window.htmlParaTexto ? window.htmlParaTexto(cx.innerHTML) : cx.innerText);
      if (!t.t && !t.itens.length) return avisar('A caixa de Recompensas está vazia.', true);
      t.titulo = 'Tesouro de ' + (cr.dataset.tsCriatura || 'criatura'); return abrirDisparador(t); }
  });
  document.addEventListener('change', e => { if (e.target.matches && e.target.matches('[data-ts-ficha]')) fichaEscolhida = e.target.value; });

  function init() {
    if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(m => { mesa = m; ligar(); pintar(); pintarPopups(); });
    if (window.GA_Ficha && window.GA_Ficha.aoMudar) { let t; window.GA_Ficha.aoMudar(() => { clearTimeout(t); t = setTimeout(() => { publicarElenco(); pintarPopups(); recuperar(); }, 800); }); }
  }
  //  `pessoas`: quem está na mesa, com o nome das fichas ativas (as 🖼 Cartas usam)
  window.GA_Tesouro = { abrir: abrirDisparador, faixa: htmlFaixa, puro: puro, pessoas: pessoas, elenco: elencoDaMesa, _pacotes: () => pacotes,
    _buscar: t => { buscaLivro = String(t || ''); return achados(); }, _itemDaBusca: itemDaBusca };
  if (document.readyState === 'complete') init(); else document.addEventListener('DOMContentLoaded', init);
})();
