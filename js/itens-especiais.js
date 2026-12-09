// ════════════════════════════════════════════════════════════════════
//  ITENS-ESPECIAIS.JS — a aba 🔮 Inteligentes & Amaldiçoados (só do mestre)
//  Heróis de Arton, p. 269–273. Pedido dele em 28/11/2026: criar o item
//  inteiro, automático, e sair com o texto pronto para colar na ficha do
//  jogador ou no Discord.
//
//  UM ITEM, TRÊS MODOS: inteligente, amaldiçoado ou os dois (o livro deixa
//  amaldiçoar "um item qualquer, com ou sem encantos"). TRÊS VERSÕES para
//  copiar: 👁 o que se vê (antes de descobrir), 📜 revelado (a ficha) e 🖋 a
//  do mestre (com origem, objetivo e como quebrar).
//
//  O ITEM BASE NÃO É REPETIDO AQUI: armas, armaduras, melhorias, encantos,
//  itens nomeados e preços vêm do recompensas.js/loja_completa.js, as
//  descrições do itens-descricoes.js, as magias do magias-data.js. Deste
//  módulo são só a mente, as maldições e as regras de vaga do encanto (os
//  "conta como dois" e os pré-requisitos — ver itens-especiais-data.js).
//
//  Guarda em localStorage['grifosAlados.itensEspeciais'] (entra no backup).
// ════════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  const D = window.GA_ITENS_ESPECIAIS;
  if (!D) return;
  const CHAVE = 'grifosAlados.itensEspeciais';
  const esc = window.GA_esc;
  const semAcento = window.GA_semAcento;
  const LIMITE_DISCORD = 1900;       // o Discord corta em 2000

  const ATRS = [['int', 'Int', 'Inteligência'], ['sab', 'Sab', 'Sabedoria'], ['car', 'Car', 'Carisma']];
  const ATRS_USUARIO = ['Força', 'Destreza', 'Constituição', 'Inteligência', 'Sabedoria', 'Carisma'];
  const TIPOS = [['arma', '⚔ Arma'], ['armadura', '🛡 Armadura'], ['escudo', '🔰 Escudo'], ['esoterico', '🔮 Esotérico'],
                 ['acessorio', '💍 Acessório'], ['outro', '🎒 Vestuário ou ferramenta']];
  const NOME_TIPO = { arma: 'arma', armadura: 'armadura', escudo: 'escudo', esoterico: 'esotérico', acessorio: 'acessório', outro: 'item' };
  const ORDEM_CAT = ['mundano', 'menor', 'medio', 'maior', 'artefato'];

  // ═══ UTILIDADES ═══════════════════════════════════════════════════
  const d = n => Math.floor(Math.random() * n) + 1;
  const sorteia = lista => lista[Math.floor(Math.random() * lista.length)];
  const novoId = () => 'ie' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const sinal = n => (n < 0 ? '–' + Math.abs(n) : '+' + n);
  const valor = n => (n < 0 ? '–' + Math.abs(n) : String(n));
  const maiuscula = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  const ponto = s => { s = String(s || '').trim(); return !s || /[.!?…]$/.test(s) ? s : s + '.'; };
  const numaLinha = s => String(s || '').replace(/\s*[\r\n]+\s*/g, ' ').trim();
  const faixa = (lista, n) => lista.findIndex(x => n >= x.min && n <= x.max);
  const temMente = it => it.modo !== 'amaldicoado';
  const temMaldicao = it => it.modo !== 'inteligente';
  function norm(s) { return semAcento(String(s || '')).trim(); }

  // ═══ O QUE VEM DOS OUTROS MÓDULOS ═════════════════════════════════
  //  São `const`/`function` de topo de um script clássico: ligação léxica,
  //  não propriedade de window (ver [[const-nao-vira-window]]).
  function tabelaEncantos(tipo) {
    if (tipo === 'arma') return typeof MAGICO_ARMA !== 'undefined' ? MAGICO_ARMA : [];
    if (tipo === 'armadura' || tipo === 'escudo') return typeof MAGICO_ARMADURA !== 'undefined' ? MAGICO_ARMADURA : [];
    if (tipo === 'esoterico') return typeof MAGICO_ESOTER !== 'undefined' ? MAGICO_ESOTER : [];
    return [];
  }
  function tipoRecompensa(tipo) {
    return { arma: 'Arma', armadura: 'Armadura', escudo: 'Armadura', esoterico: 'Esotérico', outro: 'Ferramenta' }[tipo] || null;
  }
  function tabelaDeMelhorias(tipo) {
    const t = tipoRecompensa(tipo);
    return t && typeof tabelaMelhoria === 'function' ? tabelaMelhoria(t).rows : [];
  }
  function stats(nome) { return typeof statsDaLoja === 'function' ? statsDaLoja(nome) : null; }
  function descricao(nome) { return window.ItensDescricoes ? (window.ItensDescricoes.get(nome) || '') : ''; }
  function magia(nome) {
    const k = norm(nome);
    return (window.GA_MAGIAS || []).find(m => norm(m.nome) === k) || null;
  }
  const ehPacote = nome => /\(\s*\d+\s*\)\s*$/.test(nome);   // "Flechas (20)": munição não vira item especial

  //  As bases possíveis de cada tipo, do catálogo inteiro da Loja.
  function bases(tipo) {
    const p = typeof poolLoja === 'function' ? poolLoja() : null;
    if (!p) return [];
    if (tipo === 'arma') return p.Arma.filter(r => !ehPacote(r.item));
    if (tipo === 'armadura') return p.Armadura.filter(r => r.deLoja !== 'Escudos');
    if (tipo === 'escudo') return p.Armadura.filter(r => r.deLoja === 'Escudos');
    if (tipo === 'esoterico') return p['Esotérico'];
    return p.Diverso.filter(r => ['Vestuário', 'Ferramentas', 'Instrumentos Musicais'].indexOf(r.deLoja) >= 0);
  }
  //  Os nomeados prontos (a categoria dos acessórios é a da tabela deles).
  function nomeados(tipo) {
    const N = window.GA_ItensNomeados || {};
    const de = (lista, cat) => (lista || []).map(r => ({ item: r.item, livro: r.livro, pag: r.pag, preco: r.preco,
      categoria: cat || D.CATEGORIA_NOMEADOS[r.item] || null }));
    if (tipo === 'acessorio') return de(N.acessorioMenor, 'menor').concat(de(N.acessorioMedio, 'medio'), de(N.acessorioMaior, 'maior'));
    if (tipo === 'arma') return de(N.arma);
    if (tipo === 'armadura') return de(N.armadura).filter(r => !/^Escudo/.test(r.item));
    if (tipo === 'escudo') return de(N.armadura).filter(r => /^Escudo/.test(r.item));
    if (tipo === 'esoterico') return de(N.esoterico);
    return [];
  }

  // ═══ ENCANTOS: vagas e pré-requisitos ═════════════════════════════
  const linhaEncanto = (tipo, nome) => tabelaEncantos(tipo).find(r => r.item === nome) || null;
  const vagasDe = (tipo, nome) => { const r = linhaEncanto(tipo, nome); return r && r.doisEncantos ? 2 : 1; };
  const vagasUsadas = (tipo, nomes) => nomes.reduce((s, n) => s + vagasDe(tipo, n), 0);
  const limiteVagas = cat => (D.CATEGORIAS[cat] || {}).encantos || 0;
  function encantoPode(tipo, cat, nomes, nome) {
    const r = linhaEncanto(tipo, nome);
    if (!r || nomes.indexOf(nome) >= 0) return false;
    if (r.obs && /Apenas armaduras/i.test(r.obs) && tipo !== 'armadura') return false;
    if (r.obs && /Apenas escudos/i.test(r.obs) && tipo !== 'escudo') return false;
    if (vagasUsadas(tipo, nomes) + (r.doisEncantos ? 2 : 1) > limiteVagas(cat)) return false;
    //  o que um encanto já inclui não entra de novo, nem por cima dele
    const incluidos = nomes.map(n => D.ENCANTO_INCLUI[n]).filter(Boolean);
    if (incluidos.indexOf(nome) >= 0) return false;
    const inclui = D.ENCANTO_INCLUI[nome];
    if (inclui && (nomes.indexOf(inclui) >= 0 || incluidos.indexOf(inclui) >= 0)) return false;
    const exige = D.ENCANTO_EXIGE[nome];
    if (exige === '*') return nomes.length > 0;
    if (exige) return nomes.indexOf(exige) >= 0 || incluidos.indexOf(exige) >= 0;
    return true;
  }
  //  Refaz a lista do zero, aceitando só o que ainda cabe (trocou o tipo,
  //  baixou a categoria, tirou um pré-requisito…). Duas passadas, porque a
  //  ordem em que foram escolhidos não precisa respeitar o pré-requisito.
  function limparEncantos(it) {
    const b = it.base;
    const nomes = [];
    for (let v = 0; v < 2; v++) b.encantos.forEach(e => { if (encantoPode(b.tipo, b.categoria, nomes, e.nome)) nomes.push(e.nome); });
    b.encantos = b.encantos.filter((e, i, a) => nomes.indexOf(e.nome) >= 0 && a.findIndex(x => x.nome === e.nome) === i);
  }
  function novoEncanto(nome) {
    const e = { nome: nome };
    if (nome === 'Anticriatura') e.escolha = sorteia(D.TIPOS_CRIATURA);
    return e;
  }
  function rolarEncantos(it) {
    const b = it.base, tab = tabelaEncantos(b.tipo), nomes = [];
    if (tab.length) for (let i = 0; i < 400 && vagasUsadas(b.tipo, nomes) < limiteVagas(b.categoria); i++) {
      const dp = d(100);                          // 91–100 = item específico: role de novo
      const r = tab.find(x => dp <= x.max);
      if (r && encantoPode(b.tipo, b.categoria, nomes, r.item)) nomes.push(r.item);
    }
    b.encantos = nomes.map(novoEncanto);
  }

  // ═══ MELHORIAS ════════════════════════════════════════════════════
  function melhoriaPode(b, atuais, nome) {
    const r = tabelaDeMelhorias(b.tipo).find(x => x.item === nome);
    const usados = new Set(atuais);
    return !!r && atuais.length < D.MAX_MELHORIAS && !usados.has(nome) && !melhoriaPrereqFalta(nome, usados) &&
      !melhoriaExclui(nome, usados) && melhoriaCabe(r, b.nome);
  }
  function novaMelhoria(b, nome) {
    const m = { nome: nome };
    if (nome === 'Material especial' && typeof sortearMaterial === 'function') {
      const mat = sortearMaterial(b.nome);
      if (mat) m.material = { nome: mat.nome, efeito: mat.efeito || '', obs: mat.obs || '', preco: mat.preco };
    }
    return m;
  }
  function limparMelhorias(it) {
    const b = it.base, ok = [];
    for (let v = 0; v < 2; v++) b.melhorias.forEach(m => { if (ok.indexOf(m.nome) < 0 && melhoriaPode(b, ok, m.nome)) ok.push(m.nome); });
    b.melhorias = b.melhorias.filter((m, i, a) => ok.indexOf(m.nome) >= 0 && a.findIndex(x => x.nome === m.nome) === i);
  }
  function rolarMelhoriasDe(it, qtd) {
    const t = tipoRecompensa(it.base.tipo);
    if (!t || typeof rolarMelhorias !== 'function') { it.base.melhorias = []; return; }
    it.base.melhorias = rolarMelhorias(t, qtd, it.base.nome).map(m => {
      const s = { nome: m.item.item };
      if (m.material) s.material = { nome: m.material.nome, efeito: m.material.efeito || '', obs: m.material.obs || '', preco: m.material.preco };
      return s;
    });
  }

  // ═══ O ITEM BASE ══════════════════════════════════════════════════
  function novoItem() {
    return { id: novoId(), modo: 'inteligente', nivelPortador: null, travas: {},
      base: { origem: 'encantado', tipo: 'arma', nome: '', livro: '', pag: null, preco: null, categoria: 'menor', encantos: [], melhorias: [], descLivre: '' },
      mente: { total: { int: 10, sab: 10, car: 10 }, dCap: 1, dSen: 1, dCom: 1, dPod: 1, menores: [], maiores: [], atrUsuario: 'Força', chave: 'car' },
      maldicoes: [],
      historia: { nome: '', aparencia: '', personalidade: '', objetivo: '', incentiva: '', detesta: '', evento: '', origem: '', pista: '', quebra: '' } };
  }
  function tiposPossiveis(origem) {
    if (origem === 'nomeado') return ['arma', 'armadura', 'escudo', 'esoterico', 'acessorio'];
    if (origem === 'encantado') return ['arma', 'armadura', 'escudo', 'esoterico', 'outro'];
    return TIPOS.map(t => t[0]);
  }
  function categoriasPossiveis(it) {
    const b = it.base;
    return ORDEM_CAT.filter(c => {
      if (c === 'mundano') return it.modo === 'amaldicoado' && b.origem !== 'nomeado';   // só item mágico pensa
      if (b.origem === 'encantado' && b.tipo === 'outro') return false;                   // ferramenta não recebe encanto
      if (c === 'artefato') return b.origem === 'livre';
      return true;
    });
  }
  //  Deixa o item de pé depois de QUALQUER mudança (também o que veio salvo).
  function arrumar(it) {
    const b = it.base;
    if (['encantado', 'nomeado', 'livre'].indexOf(b.origem) < 0) b.origem = 'encantado';
    if (tiposPossiveis(b.origem).indexOf(b.tipo) < 0) { b.tipo = 'arma'; b.nome = ''; }
    //  vestuário/ferramenta não tem encanto no livro: só serve para amaldiçoar
    if (temMente(it) && b.origem === 'encantado' && b.tipo === 'outro') { b.tipo = 'arma'; b.nome = ''; }
    if (b.origem === 'nomeado') {
      const r = nomeados(b.tipo).find(x => x.item === b.nome);
      if (r) { b.livro = r.livro; b.pag = r.pag; b.preco = r.preco; if (r.categoria) b.categoria = r.categoria; }
      b.encantos = []; b.melhorias = [];
    } else if (b.origem === 'livre') { b.encantos = []; b.melhorias = []; b.livro = ''; b.pag = null; b.preco = null; }
    else {
      const r = bases(b.tipo).find(x => norm(x.item) === norm(b.nome));
      b.livro = r ? r.livro : ''; b.pag = r ? r.pag : null; b.preco = null;
      limparMelhorias(it);
    }
    const cats = categoriasPossiveis(it);
    if (cats.indexOf(b.categoria) < 0) b.categoria = cats.indexOf('menor') >= 0 ? 'menor' : cats[0];
    if (b.origem === 'encantado') limparEncantos(it);

    //  acabou de ganhar uma mente: sorteia, em vez de mostrar a de fábrica (10/10/10)
    if (temMente(it) && !it.mente.rolada) rolarMente(it);
    const m = it.mente;
    ATRS.forEach(a => { m.total[a[0]] = Math.min(18, Math.max(3, parseInt(m.total[a[0]], 10) || 10)); });
    ['dCap', 'dSen', 'dCom', 'dPod'].forEach(k => { m[k] = Math.min(100, Math.max(1, parseInt(m[k], 10) || 1)); });
    ajustarPoderes(m);

    const g = grupoMaldicao(b.tipo), vistos = {};
    it.maldicoes = it.maldicoes.filter(x => { const r = maldicao(x.id); const ok = r && r.g.indexOf(g) >= 0 && !vistos[x.id]; vistos[x.id] = 1; return ok; })
      .slice(0, D.MAX_MALDICOES);
    return it;
  }
  function sortearBase(it) {
    const b = it.base;
    if (b.origem === 'livre') return;
    if (b.origem === 'nomeado') {
      const todos = nomeados(b.tipo);
      const daCat = todos.filter(r => r.categoria === b.categoria);
      const r = sorteia(daCat.length ? daCat : todos);
      if (r) b.nome = r.item;
      return;
    }
    //  o sorteio usa a tabela do livro (as faixas dela); o catálogo inteiro
    //  fica para quem escolhe à mão
    const ofic = b.tipo === 'arma' ? (typeof EQUIP_ARMA !== 'undefined' ? EQUIP_ARMA : [])
      : b.tipo === 'esoterico' ? (typeof EQUIP_ESOTER !== 'undefined' ? EQUIP_ESOTER : [])
      : b.tipo === 'outro' ? [] : (typeof EQUIP_ARMADURA !== 'undefined' ? EQUIP_ARMADURA : []);
    const lista = bases(b.tipo), chaves = {};
    lista.forEach(r => { chaves[norm(r.item)] = r.item; });
    const ponte = n => (typeof NOME_NA_LOJA !== 'undefined' && NOME_NA_LOJA[n]) || n;
    for (let i = 0; ofic.length && i < 300; i++) {
      const dp = d(ofic[ofic.length - 1].max);
      const r = ofic.find(x => dp <= x.max);
      const nome = r && chaves[norm(ponte(r.item))];
      if (nome) { b.nome = nome; return; }
    }
    const r = sorteia(lista);
    if (r) b.nome = r.item;
  }

  // ═══ 🧠 A MENTE ═══════════════════════════════════════════════════
  const conv = total => D.TABELA_1_1.find(x => total <= x[0])[1];
  const treino = nivel => nivel >= 15 ? 6 : nivel >= 7 ? 4 : 2;      // Tormenta20: bônus de treinamento
  const tresD6 = () => d(6) + d(6) + d(6);
  const linhaCap = n => D.CAPACIDADES[Math.max(0, faixa(D.CAPACIDADES, n))];
  function sortearPoder(tab, usados) {
    for (let i = 0; i < 400; i++) { const k = faixa(tab, d(100)); if (k >= 0 && usados.indexOf(k) < 0) return k; }   // repetido: role de novo
    return tab.findIndex((x, k) => usados.indexOf(k) < 0);
  }
  //  A quantidade manda: sobra corta, falta rola.
  function ajustarPoderes(m) {
    const q = linhaCap(m.dPod);
    [['menores', D.PODERES_MENORES, q.menores], ['maiores', D.PODERES_MAIORES, q.maiores]].forEach(x => {
      let l = (m[x[0]] || []).filter((k, i, a) => x[1][k] && a.indexOf(k) === i).slice(0, x[2]);
      while (l.length < x[2]) l.push(sortearPoder(x[1], l));
      m[x[0]] = l;
    });
  }
  function rolarMente(it) {
    const m = it.mente;
    m.rolada = true;
    ATRS.forEach(a => { m.total[a[0]] = tresD6(); });
    m.dCap = d(100); m.dSen = d(100); m.dCom = d(100); m.dPod = d(100);
    m.menores = []; m.maiores = []; m.atrUsuario = sorteia(ATRS_USUARIO); m.chave = 'car';
    ajustarPoderes(m);
  }
  function calcMente(it) {
    const m = it.mente, cat = D.CATEGORIAS[it.base.categoria];
    const nivel = cat.nivel || 9;
    const mod = linhaCap(m.dCap).atr, com = linhaCap(m.dCom).com;
    const atr = {}; ATRS.forEach(a => { atr[a[0]] = conv(m.total[a[0]]) + mod[a[0]]; });
    const soma = atr.int + atr.sab + atr.car;
    const meio = Math.floor(nivel / 2);
    const pericias = [], magias = [];
    let bonusAtr = false;
    const ler = p => {
      if (!p) return;
      (p.pericias || []).forEach(n => pericias.push({ nome: n, bonus: meio + treino(nivel) + atr[D.PERICIA_ATR[n]] }));
      if (p.magia) { const g = magia(p.magia); magias.push({ nome: p.magia, nota: p.nota || '', pm: g ? g.pm : null, circulo: g ? g.circulo : null, resistencia: g ? g.resistencia : '', resumo: g ? g.resumo : '' }); }
      if (p.atributo) bonusAtr = true;
    };
    m.menores.forEach(k => ler(D.PODERES_MENORES[k]));
    m.maiores.forEach(k => ler(D.PODERES_MAIORES[k]));
    const ego = [['item ' + cat.nome.toLowerCase(), cat.ego || 5], ['atributos', soma], ['poderes menores', m.menores.length],
                 ['poderes maiores', m.maiores.length * 2], [com.toLowerCase(), D.EGO_COMUNICACAO[com]]];
    return { nivel: nivel, atr: atr, sentidos: linhaCap(m.dSen).sentidos, com: com, pm: Math.max(0, nivel + soma),
      cd: 10 + meio + atr[m.chave], pericias: pericias, magias: magias, atrUsuario: bonusAtr ? m.atrUsuario : '',
      ego: ego.reduce((s, x) => s + x[1], 0), partesEgo: ego.filter(x => x[1]) };
  }

  // ═══ ☠ AS MALDIÇÕES ═══════════════════════════════════════════════
  const maldicao = id => D.MALDICOES.find(x => x.id === id) || null;
  //  o livro tem duas listas: armas, e "armaduras, escudos e acessórios".
  //  Esotérico, vestuário e ferramenta não são arma: ficam com a segunda.
  const grupoMaldicao = tipo => tipo === 'arma' ? 'arma' : 'outros';
  function novaMaldicao(id) {
    const r = maldicao(id), m = { id: id };
    if (r.escolha === 'criatura') m.escolha = sorteia(D.TIPOS_CRIATURA);
    if (r.escolha === 'idade') m.escolha = sorteia(['rejuvenesce', 'envelhece']);
    return m;
  }
  function rolarMaldicoes(it, qtd) {
    const g = grupoMaldicao(it.base.tipo), lista = D.MALDICOES.filter(x => x.g.indexOf(g) >= 0).map(x => x.id);
    it.maldicoes = [];
    for (let i = 0; i < qtd && lista.length; i++) it.maldicoes.push(novaMaldicao(lista.splice(Math.floor(Math.random() * lista.length), 1)[0]));
  }
  function efeitoMaldicao(it, m) {
    const r = maldicao(m.id);
    const nv = parseInt(it.nivelPortador, 10);
    return r.efeito.replace('{cd}', nv > 0 ? 'CD ' + (10 + nv) : 'CD 10 + seu nível').replace('{esc}', String(m.escolha || '').toLowerCase());
  }
  function espacosBase(it) { const s = stats(it.base.nome); return s && s.peso != null ? Number(s.peso) : 1; }
  const espacosDaMaldicao = it => temMaldicao(it) ? it.maldicoes.reduce((n, m) => n + (maldicao(m.id).espacos || 0), 0) : 0;

  // ═══ 📜 A HISTÓRIA ════════════════════════════════════════════════
  const CAMPOS_HIST = [
    ['nome', 'Nome próprio'], ['aparencia', 'Aparência'],
    ['personalidade', 'Personalidade', 'mente'], ['incentiva', 'Incentiva o portador a', 'mente'], ['detesta', 'Não suporta', 'mente'],
    ['objetivo', 'Objetivo', 'mente', 'segredo'], ['evento', 'Como despertou', 'mente', 'segredo'],
    ['pista', 'Pista', 'maldicao', 'segredo'], ['origem', 'De onde veio a maldição', 'maldicao', 'segredo'], ['quebra', 'Como quebrar', 'maldicao', 'segredo'],
  ];
  const camposHist = it => CAMPOS_HIST.filter(c => !c[2] || (c[2] === 'mente' ? temMente(it) : temMaldicao(it)));
  function sugestao(it, campo) {
    const H = D.HISTORIA;
    if (campo === 'nome') return sorteia(temMente(it) ? H.nomesInteligente : H.nomesAmaldicoado);
    return maiuscula(sorteia(H[campo]));
  }
  function rolarHistoria(it) { camposHist(it).forEach(c => { it.historia[c[0]] = sugestao(it, c[0]); }); }

  // ═══ 🎲 GERAR TUDO ════════════════════════════════════════════════
  //  filtro = { tipo, categoria, maldicoes }: vazio é "sorteie". Passo com 🔒
  //  fica como está.
  function gerar(it, filtro) {
    const F = filtro || {}, t = it.travas || {}, b = it.base;
    if (!t.item) {
      const nomeado = F.tipo === 'acessorio' || (F.tipo !== 'outro' && d(6) >= 5);   // 1 em 3 sai nomeado, como no d6 do tesouro
      b.origem = nomeado ? 'nomeado' : 'encantado';
      const pode = tiposPossiveis(b.origem).filter(x => x !== 'outro' || !temMente(it));
      b.tipo = pode.indexOf(F.tipo) >= 0 ? F.tipo : sorteia(pode);
      const cats = categoriasPossiveis(it);
      const r = d(100), sorteada = r <= 50 ? 'menor' : r <= 85 ? 'medio' : 'maior';
      b.categoria = cats.indexOf(F.categoria) >= 0 ? F.categoria : cats.indexOf(sorteada) >= 0 ? sorteada : cats[0];
      b.encantos = []; b.melhorias = [];
      sortearBase(it);
      if (b.origem === 'encantado') { rolarMelhoriasDe(it, sorteia([0, 0, 1, 1, 2])); rolarEncantos(it); }
    }
    if (temMente(it) && !t.mente) rolarMente(it);
    if (temMaldicao(it)) {
      if (!t.maldicoes) { const n = parseInt(F.maldicoes, 10); rolarMaldicoes(it, n >= 1 && n <= 3 ? n : sorteia([1, 1, 1, 2, 2, 3])); }
    }
    arrumar(it);
    if (!t.historia) rolarHistoria(it);
    return it;
  }

  // ═══ O TEXTO ══════════════════════════════════════════════════════
  //  Tudo sai de UMA lista de blocos; os três formatos (tela, ficha e
  //  Discord) só a vestem. versao: 'visto' | 'revelado' | 'mestre'.
  function nomeTecnico(it, versao) {
    const b = it.base;
    //  um item pronto se entrega pelo nome («Anel da regeneração»)
    if (versao === 'visto' && b.origem === 'nomeado') return maiuscula(NOME_TIPO[b.tipo]) + (b.tipo === 'arma' || b.tipo === 'armadura' ? ' misteriosa' : ' misterioso');
    const base = b.nome || 'item sem nome';
    if (b.origem !== 'encantado') return maiuscula(base);
    const adj = b.melhorias.map(m => m.material ? 'de ' + m.material.nome : m.nome.toLowerCase());
    if (versao !== 'visto') b.encantos.forEach(e => adj.push(e.nome.toLowerCase() + (e.escolha ? ' (' + e.escolha.toLowerCase() + ')' : '')));
    return maiuscula([base].concat(adj).join(' '));
  }
  function titulo(it, versao) {
    const t = nomeTecnico(it, versao);
    return it.historia.nome && versao !== 'visto' ? it.historia.nome + ', ' + t.charAt(0).toLowerCase() + t.slice(1) : t;
  }
  function rotulo(it, versao) {
    const b = it.base;
    if (versao === 'visto') return maiuscula(NOME_TIPO[b.tipo]);
    const q = [];
    if (temMente(it)) q.push('inteligente');
    if (temMaldicao(it) && it.maldicoes.length) q.push('amaldiçoado');
    const cat = b.categoria === 'mundano' ? 'item mundano' : b.categoria === 'artefato' ? 'artefato' : 'item mágico ' + D.CATEGORIAS[b.categoria].nome.toLowerCase();
    return maiuscula(cat + (q.length ? ' ' + q.join(' e ') : ''));
  }
  function precoTexto(it) {
    const b = it.base;
    if (b.origem === 'nomeado') return b.preco ? 'T$ ' + b.preco : '';
    if (b.origem !== 'encantado' || typeof precoMontagem !== 'function') return '';
    const p = precoMontagem(b.nome, b.melhorias.length, vagasUsadas(b.tipo, b.encantos.map(e => e.nome)),
      b.melhorias.map(m => m.material).filter(Boolean));
    return p.desconhecido ? '' : 'T$ ' + fmtT$(p.total);
  }
  function fonte(it) {
    const p = [];
    if (temMente(it)) p.push('269–270');
    if (temMaldicao(it)) p.push('271–273');
    const f = ['Heróis de Arton, p. ' + p.join(' e ')];
    if (it.base.livro) f.unshift(it.base.livro + (it.base.pag ? ', p. ' + it.base.pag : ''));
    return f.join(' · ');
  }
  function blocos(it, versao, opts) {
    const o = opts || {}, b = it.base, H = it.historia, comDesc = o.descricoes !== false;
    const out = { titulo: titulo(it, versao), rotulo: rotulo(it, versao), secoes: [] };
    const secao = (icone, nome, linhas) => { linhas = linhas.filter(l => l && l[1]); if (linhas.length) out.secoes.push({ icone: icone, nome: nome, linhas: linhas }); };
    const st = typeof statsItemTexto === 'function' && b.origem === 'encantado' ? statsItemTexto(b.nome) : '';
    const secreto = versao === 'visto';

    // ── o item
    const item = [];
    if (H.aparencia) item.push(['Aparência', H.aparencia]);
    if (st) item.push(['Características', st.replace(/ · [\d.,]+ esp\.$/, '').replace(/^[\d.,]+ esp\.$/, '')]);
    //  o acessório ocupa 1 (T20, p. 333); arma e armadura prontas não têm os
    //  espaços nas tabelas do site, então só se diz o que a maldição soma
    const extra = espacosDaMaldicao(it);
    if (b.origem === 'encantado' || b.tipo === 'acessorio') item.push(['Espaços', String(espacosBase(it) + (secreto ? 0 : extra)).replace('.', ',')]);
    else if (extra && !secreto) item.push(['Espaços', '+' + extra + ' além do normal']);
    if (!secreto) {
      const preco = precoTexto(it);
      if (preco) item.push(['Preço', preco + (b.origem === 'encantado' ? ' (só do item: o livro não dá preço para mente nem para maldição)' : '')]);
      if (b.descLivre && b.origem === 'livre') item.push(['O que faz', numaLinha(b.descLivre)]);
      if (b.origem === 'nomeado' && comDesc) item.push(['O que faz', numaLinha(descricao(b.nome))]);
    }
    secao('📦', 'O item', item);

    b.melhorias.length && secao('🔧', 'Melhorias', b.melhorias.map(m => m.material
      ? ['Material especial: ' + m.material.nome, numaLinha([m.material.efeito, m.material.obs].filter(Boolean).join(' ')) || '—']
      : [m.nome, comDesc ? (numaLinha(descricao(m.nome)) || '—') : '—']));
    if (!secreto && b.encantos.length) secao('✨', 'Encantos', b.encantos.map(e => {
      const inc = D.ENCANTO_INCLUI[e.nome];
      return [e.nome + (e.escolha ? ' (' + e.escolha.toLowerCase() + ')' : ''),
        (comDesc ? numaLinha(descricao(e.nome)) || '—' : '—') + (inc ? ' [Ocupa duas vagas e já inclui ' + inc.toLowerCase() + '.]' : '')];
    }));

    // ── a mente
    if (temMente(it) && !secreto) {
      const c = calcMente(it);
      const linhas = [
        ['Nível', String(c.nivel)],
        ['Atributos', ATRS.map(a => a[1] + ' ' + valor(c.atr[a[0]])).join(', ') + ' (For, Des e Con nulas)'],
        ['Ego', c.ego + (versao === 'mestre' ? ' (' + c.partesEgo.map(x => x[0] + ' ' + sinal(x[1])).join(', ') + ')' : '')],
        ['Pontos de mana', c.pm + '. O portador pode gastá-los nas próprias habilidades, a 2 PM do item por PM. Parado 8 horas por dia, o item recupera ' + c.nivel + ' PM'],
        ['Sentidos', c.sentidos],
        ['Comunicação', c.com === 'Empatia' ? 'Empatia: transmite impulsos, sem palavras' : c.com === 'Fala' ? 'Fala em voz alta' : 'Telepatia, só com o portador'],
      ];
      if (c.pericias.length) linhas.push(['Perícias', c.pericias.map(p => p.nome + ' ' + sinal(p.bonus)).join(', ')]);
      if (c.magias.length) linhas.push(['Magias', 'CD ' + c.cd + ', atributo-chave ' + ATRS.find(a => a[0] === it.mente.chave)[2] + ', gastando os PM do item']);
      c.magias.forEach(g => linhas.push([g.nome + (g.nota ? ' (' + g.nota + ')' : ''),
        (g.pm ? g.pm + ' PM. ' : '') + (g.resumo || '') + (g.resistencia ? ' Resistência: ' + g.resistencia : '')]));
      if (c.atrUsuario) linhas.push(['Dom', '+1 em ' + c.atrUsuario + ' para o portador']);
      secao('🧠', 'A mente', linhas);
      secao('🎭', 'Personalidade', [['Jeito', H.personalidade], ['Incentiva', H.incentiva], ['Não suporta', H.detesta]]);
      secao('⚖', 'Conflito de vontades', [['Contrariar o item', 'Vontade (CD ' + c.ego + '). Se falhar, você não consegue fazer aquilo nem tentar de novo por 1 dia; se falhar por 10 ou mais, o item controla as suas ações por 1 dia']]);
    }

    // ── as maldições
    if (temMaldicao(it) && !secreto && it.maldicoes.length) {
      secao('☠', it.maldicoes.length > 1 ? 'Maldições' : 'Maldição', it.maldicoes.map(m => [maldicao(m.id).nome, efeitoMaldicao(it, m)]));
      secao('⛓', 'Preso ao item', [
        ['Quem usa não larga', 'Se é vestido, não sai do corpo; se é empunhado, reaparece na mão sempre que poderia ser usado'],
        ['Para soltar', 'Purificação com o aprimoramento de +3 PM (a maldição continua no item)'],
        ['Para acabar com a maldição', 'Desejo, Intervenção Divina ou uma ação específica, que cabe ao mestre'],
      ]);
    }

    if (versao === 'mestre') secao('🖋', 'Só para o mestre', camposHist(it).filter(c => c[3] === 'segredo' && (c[2] !== 'maldicao' || it.maldicoes.length)).map(c => [c[1], H[c[0]]]));
    if (!secreto) out.fonte = fonte(it);
    return out;
  }

  //  PARA A FICHA. O campo da ficha passa a colagem pelo GA_limparQuebras,
  //  que JUNTA linhas: só separa em linha em branco ou em "• ". Por isso
  //  toda linha daqui é um marcador e todo título vem depois de um branco.
  function textoFicha(it, versao, opts) {
    const B = blocos(it, versao, opts);
    const l = [B.titulo, '', '(' + B.rotulo + ')'];
    B.secoes.forEach(s => {
      l.push('', s.nome.toUpperCase());
      s.linhas.forEach(x => l.push('• ' + x[0] + (x[1] === '—' ? '' : ': ' + ponto(x[1]))));
    });
    if (B.fonte) l.push('', 'Fonte: ' + B.fonte);
    return l.join('\n');
  }
  //  PARA O DISCORD: markdown, repartido antes do limite de 2000. Parte só
  //  entre linhas; uma linha maior que o limite é cortada em palavras.
  const md = s => String(s).replace(/([*_~`|>])/g, '\\$1');
  function partesDiscord(it, versao, opts) {
    const B = blocos(it, versao, opts);
    const linhas = ['## ' + md(B.titulo), '*' + md(B.rotulo) + '*'];
    B.secoes.forEach(s => {
      linhas.push('', '**' + s.icone + ' ' + s.nome + '**');
      s.linhas.forEach(x => linhas.push('- **' + md(x[0]) + '**' + (x[1] === '—' ? '' : ': ' + md(ponto(x[1])))));
    });
    if (B.fonte) linhas.push('', '-# ' + md(B.fonte));
    const partes = [];
    let atual = '';
    const fechar = () => { if (atual.trim()) partes.push(atual.trim()); atual = ''; };
    linhas.forEach(x => {
      while (x.length > LIMITE_DISCORD) {
        fechar();
        const corte = x.lastIndexOf(' ', LIMITE_DISCORD);
        partes.push(x.slice(0, corte)); x = x.slice(corte + 1);
      }
      if (atual.length + x.length + 1 > LIMITE_DISCORD) fechar();
      atual += (atual ? '\n' : '') + x;
    });
    fechar();
    return partes;
  }

  // ═══ ARMAZENAMENTO ════════════════════════════════════════════════
  let dados = { atual: null, salvos: [] };
  let _sujo = false, _relogio = null;
  function completar(x) {
    const n = novoItem();
    if (!x || typeof x !== 'object') return n;
    const it = Object.assign(n, x);
    ['base', 'mente', 'historia'].forEach(k => { it[k] = Object.assign(novoItem()[k], x[k] && typeof x[k] === 'object' ? x[k] : {}); });
    it.mente.total = Object.assign({ int: 10, sab: 10, car: 10 }, it.mente.total);
    if (['inteligente', 'amaldicoado', 'ambos'].indexOf(it.modo) < 0) it.modo = 'inteligente';
    if (!it.travas || typeof it.travas !== 'object') it.travas = {};
    ['encantos', 'melhorias'].forEach(k => { it.base[k] = Array.isArray(it.base[k]) ? it.base[k].filter(e => e && e.nome) : []; });
    it.maldicoes = Array.isArray(it.maldicoes) ? it.maldicoes.filter(m => m && maldicao(m.id)) : [];
    return arrumar(it);
  }
  function carregar() {
    try {
      const x = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (x && typeof x === 'object') dados = { atual: x.atual || null, salvos: Array.isArray(x.salvos) ? x.salvos.filter(s => s && s.base) : [] };
    } catch (e) { console.warn('[itens-especiais] não deu para ler:', e.message); }
  }
  function salvarAgora() { clearTimeout(_relogio); _relogio = null; _sujo = false; window.GA_guardar(CHAVE, JSON.stringify(dados)); }
  function salvar() { _sujo = true; clearTimeout(_relogio); _relogio = setTimeout(salvarAgora, 350); }

  // ═══ A TELA ═══════════════════════════════════════════════════════
  //  ⚠ NADA de <section>, <header> ou <footer> aqui dentro: no site a <section>
  //  é uma ABA (fica escondida sem .active) e as outras duas têm a listra da gazeta.
  let caixa = null, aba = 'oficina', versao = 'revelado', comDesc = true, buscaMald = '';
  const filtro = { tipo: '', categoria: '', maldicoes: '' };
  let anterior = null;      // o item de antes do último sorteio, para o ↶
  const lembrar = () => { anterior = JSON.parse(JSON.stringify(item())); };
  const op = (v, rot, sel, extra) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}${extra || ''}>${esc(rot)}</option>`;
  const opts = () => ({ descricoes: comDesc });
  const item = () => dados.atual;

  function passo(n, chave, tituloPasso, corpo) {
    const t = !!item().travas[chave];
    return `<div class="ie-passo${t ? ' ie-passo--travado' : ''}">
      <div class="ie-passo-cab"><span class="ie-num" aria-hidden="true">${n}</span><h2>${tituloPasso}</h2>
        <button type="button" class="ie-bt" data-ie="rolar" data-v="${chave}" title="Sortear só este passo">🎲 Sortear</button>
        <button type="button" class="ie-bt${t ? ' ie-bt--on' : ''}" data-ie="trava" data-v="${chave}" aria-pressed="${t}"
          title="${t ? 'Travado: o «Gerar tudo» não mexe aqui' : 'Travar: o «Gerar tudo» passa a pular este passo'}">${t ? '🔒 Travado' : '🔓 Travar'}</button>
      </div>${corpo}</div>`;
  }
  const campo = (rot, html, cls) => `<label class="ie-campo ${cls || ''}"><span>${rot}</span>${html}</label>`;

  function htmlItem() {
    const it = item(), b = it.base;
    const tipos = tiposPossiveis(b.origem).filter(t => t !== 'outro' || !temMente(it) || b.origem === 'livre');
    const cats = categoriasPossiveis(it);
    const lista = b.origem === 'nomeado' ? nomeados(b.tipo) : b.origem === 'encantado' ? bases(b.tipo) : [];
    const fixa = b.origem === 'nomeado' && (lista.find(r => r.item === b.nome) || {}).categoria;
    let h = `<div class="ie-seg" role="group" aria-label="De onde vem o item">
      ${[['encantado', 'Montar item'], ['nomeado', 'Item pronto do livro'], ['livre', 'Escrever o meu']].map(o =>
        `<button type="button" class="ie-seg-bt${b.origem === o[0] ? ' ie-seg-bt--on' : ''}" data-ie="origem" data-v="${o[0]}" aria-pressed="${b.origem === o[0]}">${o[1]}</button>`).join('')}</div>
      <div class="ie-linha">
        ${campo('Tipo', `<select data-ie-campo="base.tipo">${TIPOS.filter(t => tipos.indexOf(t[0]) >= 0).map(t => op(t[0], t[1], b.tipo)).join('')}</select>`)}
        ${campo('Categoria', `<select data-ie-campo="base.categoria"${fixa ? ' disabled title="É a categoria que o livro imprime"' : ''}>${cats.map(c => op(c, D.CATEGORIAS[c].nome, b.categoria)).join('')}</select>`)}
        ${campo('Item', b.origem === 'livre'
          ? `<input type="text" data-ie-campo="base.nome" value="${esc(b.nome)}" placeholder="espada do seu cenário, coroa, relíquia…" autocomplete="off">`
          : `<select data-ie-campo="base.nome">${lista.some(r => r.item === b.nome) ? '' : op('', '— escolha —', '', ' selected')}${lista.map(r => op(r.item, r.item, b.nome)).join('')}</select>`, 'ie-campo--largo')}
      </div>`;
    if (b.origem === 'nomeado' && b.nome && !fixa) h += `<p class="ie-nota">O Tormenta20 não imprime a categoria dos itens específicos dele: escolha você. Ela define o nível e o ego.</p>`;
    if (b.origem === 'livre') h += campo('O que o item faz', `<textarea rows="3" data-ie-campo="base.descLivre" placeholder="bônus, poderes, usos por dia…">${esc(b.descLivre)}</textarea>`);
    if (b.origem === 'encantado') {
      const nomesE = b.encantos.map(e => e.nome), usadas = vagasUsadas(b.tipo, nomesE), lim = limiteVagas(b.categoria);
      if (lim) {
        const cabem = tabelaEncantos(b.tipo).filter(r => encantoPode(b.tipo, b.categoria, nomesE, r.item));
        h += `<div class="ie-grupo"><p class="ie-rot">✨ Encantos <em>${usadas} de ${lim} vaga${lim > 1 ? 's' : ''}</em></p>
          <div class="ie-chips">${b.encantos.map((e, i) => `<span class="ie-chip" title="${esc(descricao(e.nome))}">${esc(e.nome)}${vagasDe(b.tipo, e.nome) > 1 ? ' <small>2 vagas</small>' : ''}
            ${e.escolha ? `<select data-ie-campo="encanto.${i}" aria-label="Contra quem">${D.TIPOS_CRIATURA.map(t => op(t, t, e.escolha)).join('')}</select>` : ''}
            <button type="button" data-ie="tira-encanto" data-v="${i}" aria-label="Tirar ${esc(e.nome)}">✕</button></span>`).join('')}
            ${cabem.length ? `<select class="ie-mais" data-ie-campo="mais-encanto" aria-label="Acrescentar encanto">${op('', '＋ encanto', '')}${cabem.map(r => op(r.item, r.item + (r.doisEncantos ? ' (2 vagas)' : ''), '')).join('')}</select>` : ''}
            <button type="button" class="ie-bt" data-ie="rolar" data-v="encantos" title="Sortear os encantos">🎲</button></div></div>`;
      }
      const nomesM = b.melhorias.map(m => m.nome);
      const cabemM = tabelaDeMelhorias(b.tipo).filter(r => melhoriaPode(b, nomesM, r.item));
      h += `<div class="ie-grupo"><p class="ie-rot">🔧 Melhorias <em>${nomesM.length} de ${D.MAX_MELHORIAS}, opcionais</em></p>
        <div class="ie-chips">${b.melhorias.map((m, i) => `<span class="ie-chip" title="${esc(m.material ? m.material.efeito : descricao(m.nome))}">${esc(m.material ? m.material.nome : m.nome)}
          <button type="button" data-ie="tira-melhoria" data-v="${i}" aria-label="Tirar ${esc(m.nome)}">✕</button></span>`).join('')}
          ${cabemM.length ? `<select class="ie-mais" data-ie-campo="mais-melhoria" aria-label="Acrescentar melhoria">${op('', '＋ melhoria', '')}${cabemM.map(r => op(r.item, r.item, '')).join('')}</select>` : ''}
          ${[1, 2, 3, 4].map(n => `<button type="button" class="ie-bt" data-ie="rolar-melhorias" data-v="${n}" title="Sortear ${n}">🎲${n}</button>`).join('')}</div></div>`;
    }
    return h;
  }

  function htmlMente() {
    const it = item(), m = it.mente, c = calcMente(it);
    const faixas = (k, f) => `<select data-ie-campo="mente.${k}">${D.CAPACIDADES.map(x =>
      op(x.min, String(x.min).padStart(2, '0') + '–' + (x.max === 100 ? '00' : x.max) + ' · ' + f(x), linhaCap(m[k]).min)).join('')}</select>`;
    const mods = x => 'Int ' + sinal(x.atr.int) + ', Sab ' + sinal(x.atr.sab) + ', Car ' + sinal(x.atr.car);
    const qtd = x => x.menores + ' menor' + (x.menores > 1 ? 'es' : '') + (x.maiores ? ' e ' + x.maiores + ' maior' + (x.maiores > 1 ? 'es' : '') : '');
    const nomePoder = p => p.magia ? 'Lança ' + p.magia + (p.nota ? ' (' + p.nota + ')' : '') : p.pericias ? 'Treinado em ' + p.pericias.join(' e ') : '+1 em um atributo do portador';
    const poder = (lista, tab, i) => `<div class="ie-poder"><span class="ie-poder-rot">${lista === 'menores' ? 'menor' : 'maior'}</span>
      <select data-ie-campo="poder.${lista}.${i}" aria-label="Poder ${lista === 'menores' ? 'menor' : 'maior'} ${i + 1}">${tab.map((p, k) => m[lista].indexOf(k) >= 0 && m[lista][i] !== k ? '' : op(k, nomePoder(p), m[lista][i])).join('')}</select>
      ${lista === 'maiores' && tab[m[lista][i]].atributo ? `<select data-ie-campo="mente.atrUsuario" aria-label="Qual atributo">${ATRS_USUARIO.map(a => op(a, a, m.atrUsuario)).join('')}</select>` : ''}
      <button type="button" class="ie-bt" data-ie="rolar-poder" data-v="${lista}.${i}" title="Sortear outro">🎲</button></div>`;
    return `<div class="ie-medidores">
        <div class="ie-medidor ie-medidor--ego"><b>${c.ego}</b><span>Ego</span><small>CD de Vontade</small></div>
        <div class="ie-medidor"><b>${c.pm}</b><span>PM</span><small>nível + atributos</small></div>
        <div class="ie-medidor"><b>${c.nivel}º</b><span>Nível</span><small>pela categoria</small></div>
        <div class="ie-medidor"><b>${c.cd}</b><span>CD</span><small>das magias</small></div>
      </div>
      <p class="ie-conta">Ego: ${c.partesEgo.map(x => esc(x[0]) + ' ' + sinal(x[1])).join(' · ')}</p>
      <div class="ie-atrs">${ATRS.map(a => `<label class="ie-atr"><span>${a[2]}</span><b>${valor(c.atr[a[0]])}</b>
        <small>3d6 = <input type="number" min="3" max="18" data-ie-campo="total.${a[0]}" value="${m.total[a[0]]}" aria-label="3d6 de ${a[2]}"> → ${valor(conv(m.total[a[0]]))} ${sinal(linhaCap(m.dCap).atr[a[0]])}</small></label>`).join('')}</div>
      <div class="ie-linha ie-linha--2">
        ${campo('Atributos (d%)', faixas('dCap', mods))}${campo('Sentidos (d%)', faixas('dSen', x => x.sentidos))}
        ${campo('Comunicação (d%)', faixas('dCom', x => x.com))}${campo('Poderes (d%)', faixas('dPod', qtd))}
      </div>
      <p class="ie-rot">Poderes secundários</p>
      ${m.menores.map((k, i) => poder('menores', D.PODERES_MENORES, i)).join('')}${m.maiores.map((k, i) => poder('maiores', D.PODERES_MAIORES, i)).join('')}
      ${campo('Atributo-chave dos poderes <em>o livro sugere Carisma</em>', `<select data-ie-campo="mente.chave">${ATRS.map(a => op(a[0], a[2], m.chave)).join('')}</select>`, 'ie-campo--curto')}`;
  }

  function htmlMaldicoes() {
    const it = item(), g = grupoMaldicao(it.base.tipo), q = norm(buscaMald);
    const cheio = it.maldicoes.length >= D.MAX_MALDICOES;
    const lista = D.MALDICOES.filter(x => x.g.indexOf(g) >= 0);
    return `<p class="ie-rot">${g === 'arma' ? 'Maldições de armas' : 'Maldições de armaduras, escudos e acessórios'} <em>${it.maldicoes.length} de ${D.MAX_MALDICOES}</em></p>
      ${it.maldicoes.map((m, i) => { const r = maldicao(m.id); return `<div class="ie-mald"><b>${esc(r.nome)}</b> <small>p. ${r.pag}</small>
        ${r.escolha === 'criatura' ? `<select data-ie-campo="maldicao.${i}" aria-label="Tipo de criatura">${D.TIPOS_CRIATURA.map(t => op(t, t, m.escolha)).join('')}</select>` : ''}
        ${r.escolha === 'idade' ? `<select data-ie-campo="maldicao.${i}" aria-label="Efeito">${['rejuvenesce', 'envelhece'].map(t => op(t, t, m.escolha)).join('')}</select>` : ''}
        <button type="button" class="ie-bt" data-ie="tira-maldicao" data-v="${i}" aria-label="Tirar ${esc(r.nome)}">✕</button><p>${esc(efeitoMaldicao(it, m))}</p></div>`; }).join('')}
      <div class="ie-linha">
        <label class="ie-campo ie-campo--largo"><span>Procurar</span><input type="search" data-ie-campo="busca" value="${esc(buscaMald)}" placeholder="dança, dinheiro, magia…" autocomplete="off"></label>
        ${campo('Nível do portador <em>calcula a CD</em>', `<input type="number" min="1" max="20" data-ie-campo="nivelPortador" value="${it.nivelPortador || ''}" placeholder="—">`, 'ie-campo--curto')}
        <div class="ie-campo"><span>Sortear</span><div class="ie-chips">${[1, 2, 3].map(n => `<button type="button" class="ie-bt" data-ie="rolar-maldicoes" data-v="${n}">🎲${n}</button>`).join('')}</div></div>
      </div>
      <div class="ie-malds">${lista.map(r => { const on = it.maldicoes.some(m => m.id === r.id);
        return `<button type="button" class="ie-op${on ? ' ie-op--on' : ''}" data-ie="maldicao" data-v="${r.id}" aria-pressed="${on}" data-busca="${esc(norm(r.nome + ' ' + r.curto + ' ' + r.efeito))}"
          ${q && norm(r.nome + ' ' + r.curto + ' ' + r.efeito).indexOf(q) < 0 ? 'hidden' : ''} ${cheio && !on ? 'disabled' : ''}><b>${esc(r.nome)}</b><small>${esc(r.curto)}</small></button>`; }).join('')}</div>`;
  }

  function htmlHistoria() {
    const it = item();
    return `<p class="ie-nota">Isto o livro deixa com você: as sugestões são do site, e tudo pode ser reescrito. O que tem 🖋 só sai na versão do mestre.</p>
      ${camposHist(it).map(c => `<div class="ie-hist">${campo(esc(c[1]) + (c[3] ? ' 🖋' : ''), c[0] === 'nome'
        ? `<input type="text" data-ie-campo="historia.nome" value="${esc(it.historia.nome)}" autocomplete="off">`
        : `<textarea rows="2" data-ie-campo="historia.${c[0]}">${esc(it.historia[c[0]])}</textarea>`)}
        <button type="button" class="ie-bt" data-ie="rolar-hist" data-v="${c[0]}" title="Outra sugestão" aria-label="Outra sugestão para ${esc(c[1])}">🎲</button></div>`).join('')}`;
  }

  function htmlCartao() {
    const it = item(), B = blocos(it, versao, opts()), partes = partesDiscord(it, versao, opts());
    return `<div class="ie-vers" role="group" aria-label="Versão">
        ${[['visto', '👁 O que se vê', 'Antes de descobrir: sem encantos, sem mente e sem maldição'], ['revelado', '📜 Revelado', 'A ficha do item, para o jogador que já descobriu'], ['mestre', '🖋 Do mestre', 'Tudo, com origem, objetivo e como quebrar']].map(v =>
        `<button type="button" class="ie-ver${versao === v[0] ? ' ie-ver--on' : ''}" data-ie="versao" data-v="${v[0]}" aria-pressed="${versao === v[0]}" title="${v[2]}">${v[1]}</button>`).join('')}</div>
      <div class="ie-copiar">
        <button type="button" class="ie-cop" data-ie="copiar-ficha">⧉ Copiar para a ficha</button>
        ${partes.map((p, i) => `<button type="button" class="ie-cop ie-cop--discord" data-ie="copiar-discord" data-v="${i}">⧉ Discord${partes.length > 1 ? ' ' + (i + 1) + '/' + partes.length : ''}</button>`).join('')}
        ${window.GA_Tesouro ? `<button type="button" class="ie-cop" data-ie="disparar" title="Põe na cesta do 🎁 Disparador como está nesta versão (o Do mestre vai como Revelado, sem os segredos)">🎁 Pôr no Disparador</button>` : ''}
        <button type="button" class="ie-bt" data-ie="copiar-nome" title="Só o nome, para a linha do inventário">⧉ Nome</button>
        <label class="ie-check"><input type="checkbox" data-ie-campo="descricoes"${comDesc ? ' checked' : ''}> com as descrições</label>
      </div>
      <article class="ie-cartao ie-cartao--${it.modo}" aria-live="polite">
        <div class="ie-cartao-cab"><h3>${esc(B.titulo)}</h3><p>${esc(B.rotulo)}</p></div>
        ${B.secoes.map(s => `<div class="ie-sec"><h4><span aria-hidden="true">${s.icone}</span> ${esc(s.nome)}</h4>
          ${s.linhas.map(l => `<p><strong>${esc(l[0])}${l[1] === '—' ? '' : '.'}</strong>${l[1] === '—' ? '' : ' ' + esc(ponto(l[1]))}</p>`).join('')}</div>`).join('')}
        ${B.fonte ? `<p class="ie-cartao-pe">${esc(B.fonte)}</p>` : ''}
      </article>
      <div class="ie-copiar"><button type="button" class="ie-bt ie-bt--forte" data-ie="guardar">💾 Guardar este item</button>
        <button type="button" class="ie-bt" data-ie="novo">＋ Começar outro</button></div>`;
  }

  function htmlOficina() {
    const it = item();
    let n = 1;
    return `<div class="ie-modos" role="group" aria-label="O que criar">
        ${[['inteligente', '🧠', 'Inteligente', 'pensa, fala e tem vontade própria'], ['amaldicoado', '☠', 'Amaldiçoado', 'de uma a três maldições'], ['ambos', '🧠☠', 'Os dois', 'uma mente presa numa maldição']].map(o =>
          `<button type="button" class="ie-modo ie-modo--${o[0]}${it.modo === o[0] ? ' ie-modo--on' : ''}" data-ie="modo" data-v="${o[0]}" aria-pressed="${it.modo === o[0]}"><span aria-hidden="true">${o[1]}</span><b>${o[2]}</b><small>${o[3]}</small></button>`).join('')}</div>
      <div class="ie-gerar"><button type="button" class="ie-grande" data-ie="gerar">🎲 Gerar tudo</button>
        ${anterior ? '<button type="button" class="ie-bt" data-ie="voltar" title="Traz de volta o item de antes do sorteio">↶ Voltar ao anterior</button>' : ''}
        ${campo('Tipo', `<select data-ie-campo="filtro.tipo">${op('', 'qualquer', filtro.tipo)}${TIPOS.filter(t => t[0] !== 'outro' || !temMente(it)).map(t => op(t[0], t[1], filtro.tipo)).join('')}</select>`)}
        ${campo('Categoria', `<select data-ie-campo="filtro.categoria">${op('', 'qualquer', filtro.categoria)}${ORDEM_CAT.filter(c => c !== 'artefato' && (c !== 'mundano' || !temMente(it))).map(c => op(c, D.CATEGORIAS[c].nome, filtro.categoria)).join('')}</select>`)}
        ${temMaldicao(it) ? campo('Maldições', `<select data-ie-campo="filtro.maldicoes">${op('', 'sortear', filtro.maldicoes)}${[1, 2, 3].map(x => op(x, String(x), filtro.maldicoes)).join('')}</select>`) : ''}</div>
      <div class="ie-grade"><div class="ie-passos">
        ${passo(n++, 'item', 'O item', htmlItem())}
        ${temMente(it) ? passo(n++, 'mente', 'A mente', htmlMente()) : ''}
        ${temMaldicao(it) ? passo(n++, 'maldicoes', 'A maldição', htmlMaldicoes()) : ''}
        ${passo(n++, 'historia', 'A história', htmlHistoria())}
      </div><aside class="ie-lado" id="ieLado" aria-label="O item pronto">${htmlCartao()}</aside></div>`;
  }

  function htmlGuardados() {
    if (!dados.salvos.length) return '<p class="ie-vazio">Nenhum item guardado. Na oficina, use <strong>💾 Guardar este item</strong>.</p>';
    return `<div class="ie-lista">${dados.salvos.map(s => { const it = completar(JSON.parse(JSON.stringify(s))); const c = temMente(it) ? calcMente(it) : null;
      return `<article class="ie-salvo ie-cartao--${it.modo}"><h3>${esc(titulo(it, 'mestre'))}</h3><p>${esc(rotulo(it, 'mestre'))}</p>
        <p class="ie-salvo-det">${c ? '🧠 Ego ' + c.ego + ' · ' + c.pm + ' PM · ' + esc(c.com) : ''}${c && temMaldicao(it) && it.maldicoes.length ? '<br>' : ''}${temMaldicao(it) ? it.maldicoes.map(m => '☠ ' + esc(maldicao(m.id).nome)).join(' · ') : ''}</p>
        <div class="ie-copiar"><button type="button" class="ie-bt ie-bt--forte" data-ie="abrir" data-v="${esc(it.id)}">Abrir</button>
          <button type="button" class="ie-bt" data-ie="duplicar" data-v="${esc(it.id)}">Duplicar</button>
          <button type="button" class="ie-bt ie-bt--perigo" data-ie="apagar" data-v="${esc(it.id)}">Apagar</button></div></article>`; }).join('')}</div>`;
  }

  function htmlRegras() {
    const pct = x => String(x.min).padStart(2, '0') + '–' + (x.max === 100 ? '00' : String(x.max).padStart(2, '0'));
    const poder = p => p.magia ? 'Lança ' + p.magia + (p.nota ? ' (' + p.nota + ')' : '') : p.pericias ? 'Treinado em ' + p.pericias.join(' e ') : '+1 em um atributo do portador (sorteado)';
    const tab = (cab, linhas) => `<div class="ie-rolavel"><table class="prog-table"><thead><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const malds = g => `<dl class="ie-dl">${D.MALDICOES.filter(m => m.g.indexOf(g) >= 0).map(m => `<dt>${esc(m.nome)} <small>p. ${m.pag}</small></dt><dd>${esc(m.efeito.replace('{cd}', 'CD 10 + seu nível').replace('{esc}', m.escolha === 'criatura' ? 'sorteado' : 'rejuvenesce ou envelhece'))}</dd>`).join('')}</dl>`;
    return `<div class="ie-regras"><p class="ie-nota">Resumo das regras de <strong>Heróis de Arton, p. 269–273</strong>. O texto do livro cita a «Tabela 3-12», mas a impressa é a 3-13.</p>
      <details open><summary>🧠 Como nasce um item inteligente</summary><ul>
        <li>Parte de um item mágico já pronto. A categoria não muda e dá o nível: menor 9º, médio 13º, maior 17º, artefato 20º.</li>
        <li>Int, Sab e Car: 3d6 cada, convertidos pela Tabela 1-1 (Tormenta20, p. 17), mais o modificador da Tabela 3-13. For, Des e Con são nulas.</li>
        <li>Quatro rolagens de d% na mesma tabela: atributos, sentidos, comunicação e poderes.</li>
        <li>PM = nível + Int + Sab + Car. O portador pode usá-los pagando 2 por 1. Oito horas parado por dia recuperam 1 PM por nível.</li>
        <li>Perícia: metade do nível + treinamento + atributo do item. CD das magias: 10 + metade do nível + atributo-chave (em geral, Carisma).</li>
        <li>Agir contra o item exige Vontade contra o ego. Falhou: nada feito, por 1 dia. Falhou por 10 ou mais: o item controla você por 1 dia.</li></ul></details>
      <details><summary>Tabela 3-13: capacidades</summary>${tab(['d%', 'Atributos', 'Sentidos', 'Comunicação', 'Poderes'], D.CAPACIDADES.map(x => [pct(x), 'Int ' + sinal(x.atr.int) + ', Sab ' + sinal(x.atr.sab) + ', Car ' + sinal(x.atr.car), x.sentidos, x.com, x.menores + ' menor(es)' + (x.maiores ? ', ' + x.maiores + ' maior(es)' : '')]))}</details>
      <details><summary>Tabela 3-14: poderes</summary>${tab(['d%', 'Menor', 'd%', 'Maior'], D.PODERES_MENORES.map((p, i) => [pct(p), poder(p), pct(D.PODERES_MAIORES[i]), poder(D.PODERES_MAIORES[i])]))}</details>
      <details><summary>Tabela 3-15: ego</summary>${tab(['Característica', 'Ego'], [['Item menor', '5'], ['Item médio', '10'], ['Item maior', '15'], ['Artefato', '20'], ['Cada ponto de atributo (negativo desconta)', '+1'], ['Cada poder menor', '+1'], ['Cada poder maior', '+2'], ['Comunicação por fala', '+1'], ['Comunicação por telepatia', '+2']])}</details>
      <details><summary>☠ Como funciona a maldição</summary><ul>
        <li>Vale para qualquer item, com ou sem encantos, até três maldições.</li>
        <li>Quem usa o item (veste, ataca, faz o teste) fica preso a ele até se livrar da maldição.</li>
        <li>Purificação com +3 PM solta o item, mas não o cura. Desejo, Intervenção Divina ou a ação que o mestre definir acabam com a maldição.</li>
        <li>Maldição não é para ser vantagem: em princípio, nenhum uso que ajude os heróis vale (p. 273).</li></ul></details>
      <details><summary>Maldições de armas</summary>${malds('arma')}</details>
      <details><summary>Maldições de armaduras, escudos e acessórios</summary>${malds('outros')}</details></div>`;
  }

  function render() {
    if (!caixa) return;
    //  redesenhar não pode tirar o foco de quem está no teclado
    const at = document.activeElement, dentro = at && caixa.contains(at);
    const chave = dentro ? (at.dataset.ieCampo ? `[data-ie-campo="${at.dataset.ieCampo}"]` : at.dataset.ie ? `[data-ie="${at.dataset.ie}"]` + (at.dataset.v ? `[data-v="${at.dataset.v}"]` : '') : '') : '';
    const rolagem = window.scrollY;
    caixa.innerHTML = `<div class="cr-cabecalho"><h1>🔮 Itens Inteligentes e Amaldiçoados</h1>
        <p>Crie o item inteiro num clique, ajuste o que quiser e copie pronto para a ficha ou para o Discord.</p></div>
      <nav class="ca-subtabs" aria-label="Itens especiais">${[['oficina', '🔮 Oficina'], ['guardados', '💾 Guardados (' + dados.salvos.length + ')'], ['regras', '📖 Regras']].map(a =>
        `<button type="button" class="ca-subtab${aba === a[0] ? ' ca-subtab--ativa' : ''}" data-ie-tab="${a[0]}">${a[1]}</button>`).join('')}</nav>
      ${aba === 'oficina' ? htmlOficina() : aba === 'guardados' ? htmlGuardados() : htmlRegras()}`;
    if (chave) { const el = caixa.querySelector(chave); if (el) el.focus({ preventScroll: true }); }
    if (Math.abs(window.scrollY - rolagem) > 2) window.scrollTo(0, rolagem);
  }
  function pintarCartao() { const el = document.getElementById('ieLado'); if (el) el.innerHTML = htmlCartao(); }
  function mudou() { arrumar(item()); salvar(); render(); }

  // ── copiar (com o plano B de quem abre o arquivo direto do disco) ──
  function copiar(txt, botao) {
    const rot = botao.dataset.rot || (botao.dataset.rot = botao.textContent);
    const diga = ok => { botao.textContent = ok ? '✓ Copiado!' : '✕ Não deu'; setTimeout(() => { botao.textContent = rot; }, 1500); };
    const reserva = () => {
      const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;top:-999px;opacity:0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove(); diga(ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => diga(true), reserva); else reserva();
  }

  function guardar() {
    const it = item(), copia = JSON.parse(JSON.stringify(it));
    copia.salvoEm = Date.now();
    const i = dados.salvos.findIndex(s => s.id === it.id);
    if (i >= 0) dados.salvos[i] = copia; else dados.salvos.unshift(copia);
    salvarAgora();
  }
  //  o que está na oficina já está guardado, igualzinho?
  function naoGuardado() {
    const s = dados.salvos.find(x => x.id === item().id);
    if (!s) return false;                                    // rascunho sorteado: trocar não pede licença
    const limpo = x => { const y = JSON.parse(JSON.stringify(x)); delete y.salvoEm; delete y.travas; return JSON.stringify(completar(y)); };
    return limpo(s) !== limpo(item());
  }
  const podeTrocar = () => !naoGuardado() || window.confirm('Este item tem mudanças que não foram guardadas. Continuar e perdê-las?');

  function aoClicar(e) {
    const tab = e.target.closest('[data-ie-tab]');
    if (tab) { aba = tab.dataset.ieTab; return render(); }
    const bt = e.target.closest('[data-ie]');
    if (!bt) return;
    const it = item(), b = it.base, a = bt.dataset.ie, v = bt.dataset.v;
    if (a === 'modo') { it.modo = v; arrumar(it);
      //  virar inteligente pode ter tirado a ferramenta ou a categoria mundana
      if (!b.nome && b.origem !== 'livre') sortearBase(it);
      if (b.origem === 'encantado' && !b.encantos.length) rolarEncantos(it);
      arrumar(it); if (temMaldicao(it) && !it.maldicoes.length) rolarMaldicoes(it, 1);
      camposHist(it).forEach(c => { if (!it.historia[c[0]]) it.historia[c[0]] = sugestao(it, c[0]); }); return mudou(); }
    if (a === 'voltar' && anterior) { const x = anterior; lembrar(); dados.atual = completar(x); return mudou(); }
    if (a === 'gerar') {
      //  um item já guardado não é reescrito: o sorteio vira um item novo
      if (dados.salvos.some(s => s.id === it.id)) { if (!podeTrocar()) return; it.id = novoId(); delete it.salvoEm; } else lembrar();
      gerar(it, filtro); return mudou();
    }
    if (a === 'trava') { it.travas[v] = !it.travas[v]; return mudou(); }
    if (a === 'rolar') {
      lembrar();
      if (v === 'item') { const t = it.travas; const h = t.historia, m = t.mente, x = t.maldicoes; it.travas = { historia: 1, mente: 1, maldicoes: 1 }; gerar(it, filtro); it.travas = { item: t.item, historia: h, mente: m, maldicoes: x };
        if (temMaldicao(it) && !it.maldicoes.length) rolarMaldicoes(it, 1); }
      else if (v === 'mente') rolarMente(it);
      else if (v === 'maldicoes') rolarMaldicoes(it, it.maldicoes.length || 1);
      else if (v === 'historia') rolarHistoria(it);
      else if (v === 'encantos') rolarEncantos(it);
      return mudou();
    }
    if (a === 'origem') { if (b.origem === v) return; b.origem = v; b.nome = ''; b.encantos = []; b.melhorias = []; arrumar(it); if (v !== 'livre') sortearBase(it); if (v === 'encantado') rolarEncantos(it); return mudou(); }
    if (a === 'tira-encanto') { b.encantos.splice(+v, 1); return mudou(); }
    if (a === 'tira-melhoria') { b.melhorias.splice(+v, 1); return mudou(); }
    if (a === 'rolar-melhorias') { rolarMelhoriasDe(it, +v); return mudou(); }
    if (a === 'rolar-poder') { const p = v.split('.'), l = it.mente[p[0]], tab2 = p[0] === 'menores' ? D.PODERES_MENORES : D.PODERES_MAIORES;
      l[+p[1]] = sortearPoder(tab2, l.slice()); if (tab2[l[+p[1]]].atributo) it.mente.atrUsuario = sorteia(ATRS_USUARIO); return mudou(); }
    if (a === 'maldicao') { const i = it.maldicoes.findIndex(m => m.id === v); if (i >= 0) it.maldicoes.splice(i, 1); else if (it.maldicoes.length < D.MAX_MALDICOES) it.maldicoes.push(novaMaldicao(v)); return mudou(); }
    if (a === 'tira-maldicao') { it.maldicoes.splice(+v, 1); return mudou(); }
    if (a === 'rolar-maldicoes') { rolarMaldicoes(it, +v); return mudou(); }
    if (a === 'rolar-hist') { it.historia[v] = sugestao(it, v); return mudou(); }
    if (a === 'versao') { versao = v; return pintarCartao(); }
    if (a === 'copiar-ficha') return copiar(textoFicha(it, versao, opts()), bt);
    if (a === 'copiar-discord') return copiar(partesDiscord(it, versao, opts())[+v] || '', bt);
    if (a === 'disparar') {
      const vv = versao === 'mestre' ? 'revelado' : versao, B = blocos(it, vv, opts());
      return window.GA_Tesouro.abrir({ itens: [{ nome: titulo(it, vv), base: it.base.nome || undefined, qtd: 1, obs: (it.maldicoes.length && vv !== 'visto' ? '☠ ' : '✨ ') + B.rotulo, notas: window.GA_nl2br(textoFicha(it, vv, opts())) }] });
    }
    if (a === 'copiar-nome') return copiar(titulo(it, versao), bt);
    if (a === 'guardar') { guardar(); render(); const n = caixa.querySelector('[data-ie="guardar"]'); if (n) { n.textContent = '✓ Guardado'; setTimeout(() => { n.textContent = '💾 Guardar este item'; }, 1500); } return; }
    if (a === 'novo') { if (!podeTrocar()) return; lembrar(); const m = it.modo; dados.atual = novoItem(); dados.atual.modo = m; gerar(dados.atual, filtro); return mudou(); }
    const salvo = dados.salvos.find(s => s.id === v);
    if (!salvo) return;
    if (a === 'abrir') { if (!podeTrocar()) return; lembrar(); dados.atual = completar(JSON.parse(JSON.stringify(salvo))); aba = 'oficina'; salvar(); render(); return window.scrollTo(0, 0); }
    if (a === 'duplicar') { const c = JSON.parse(JSON.stringify(salvo)); c.id = novoId(); c.salvoEm = Date.now(); if (c.historia && c.historia.nome) c.historia.nome += ' (cópia)'; dados.salvos.unshift(c); salvarAgora(); return render(); }
    if (a === 'apagar' && window.confirm('Apagar «' + titulo(completar(JSON.parse(JSON.stringify(salvo))), 'mestre') + '» dos guardados?')) { dados.salvos = dados.salvos.filter(s => s.id !== v); salvarAgora(); return render(); }
  }

  //  o texto (input) só repinta o cartão; a escolha (change) redesenha tudo
  function aoDigitar(e) {
    const c = e.target.dataset && e.target.dataset.ieCampo;
    if (!c || e.target.tagName === 'SELECT' || e.target.type === 'checkbox' || e.target.type === 'number') return;
    const it = item();
    if (c === 'busca') { buscaMald = e.target.value; const q = norm(buscaMald); caixa.querySelectorAll('.ie-op').forEach(b => { b.hidden = !!q && b.dataset.busca.indexOf(q) < 0; }); return; }
    const p = c.split('.');
    if (p[0] === 'historia' || p[0] === 'base') { it[p[0]][p[1]] = e.target.value; salvar(); pintarCartao(); }
  }
  function aoEscolher(e) {
    const el = e.target, c = el.dataset && el.dataset.ieCampo;
    if (!c) return;
    const it = item(), b = it.base, v = el.value, p = c.split('.');
    if (el.tagName !== 'SELECT' && el.type !== 'number' && el.type !== 'checkbox') return;      // texto já foi no input
    if (c === 'descricoes') { comDesc = el.checked; return pintarCartao(); }
    if (p[0] === 'filtro') { filtro[p[1]] = v; return; }
    if (c === 'mais-encanto') { if (v && encantoPode(b.tipo, b.categoria, b.encantos.map(x => x.nome), v)) b.encantos.push(novoEncanto(v)); return mudou(); }
    if (c === 'mais-melhoria') { if (v && melhoriaPode(b, b.melhorias.map(x => x.nome), v)) b.melhorias.push(novaMelhoria(b, v)); return mudou(); }
    if (p[0] === 'encanto') { b.encantos[+p[1]].escolha = v; return mudou(); }
    if (p[0] === 'maldicao') { it.maldicoes[+p[1]].escolha = v; return mudou(); }
    if (p[0] === 'poder') { it.mente[p[1]][+p[2]] = +v; return mudou(); }
    if (p[0] === 'total') { it.mente.total[p[1]] = v; return mudou(); }
    if (c === 'nivelPortador') { const n = parseInt(v, 10); it.nivelPortador = n >= 1 ? Math.min(20, n) : null; return mudou(); }
    if (c === 'base.tipo') {
      const antes = grupoMaldicao(b.tipo); b.tipo = v; b.nome = ''; arrumar(it); sortearBase(it);
      if (b.origem === 'encantado') rolarEncantos(it);
      arrumar(it); if (temMaldicao(it) && antes !== grupoMaldicao(b.tipo) && !it.maldicoes.length) rolarMaldicoes(it, 1);
      return mudou();
    }
    if (p[0] === 'base' || p[0] === 'mente') { it[p[0]][p[1]] = v; return mudou(); }
  }

  // ═══ INÍCIO ═══════════════════════════════════════════════════════
  function iniciar() {
    caixa = document.getElementById('itens-especiais-content');
    if (!caixa) return;
    carregar();
    if (dados.atual && dados.atual.base) dados.atual = completar(dados.atual);
    else { dados.atual = novoItem(); gerar(dados.atual, {}); }
    render();
    caixa.addEventListener('click', aoClicar);
    caixa.addEventListener('input', aoDigitar);
    caixa.addEventListener('change', aoEscolher);
    const fechar = () => { if (_sujo) salvarAgora(); };
    window.addEventListener('pagehide', fechar);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') fechar(); });
    if (window.GA_SyncAbas) window.GA_SyncAbas({ chave: CHAVE, sujo: () => _sujo,
      recarregar: () => { carregar(); dados.atual = completar(dados.atual); render(); } });
  }
  window.GA_ItensEspeciais = { novoItem, gerar, arrumar, completar, calcMente, blocos, textoFicha, partesDiscord, encantoPode, vagasUsadas, titulo, bases, nomeados };

  if (document.readyState === 'loading' || document.readyState === 'interactive') document.addEventListener('DOMContentLoaded', iniciar, { once: true });
  else iniciar();
})();
