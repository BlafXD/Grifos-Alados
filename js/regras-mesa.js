// ═══════════════════════════════════════════════════════════════════
//  REGRAS-MESA.JS — ⚖ as regras opcionais da campanha (01/12/2026)
//  Heróis de Arton, p. 280–304 e a lista da p. 328. O mestre marca uma vez
//  (`mesas/<sala>/regrasMesa/<chave>` = true) e toda ficha VINCULADA à
//  campanha obedece. Cada navegador guarda a última lista de cada campanha:
//  a ficha aberta fora da mesa continua com a mesma Defesa.
//  Fora de campanha o painel vale para este navegador (chave 'hub').
//  🏠 Regras da casa (09/12/2026): o que a mesa usa e o livro não tem. Mesmo
//  lugar no banco, seção à parte no painel; os estilos do livro não mexem.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  //  auto: o que o site FAZ quando ligada (sem isso, é só texto de consulta)
  const REGRAS = [
    { k: 'acoesRapidas', n: 'Ações Rápidas', p: 296, t: 'Uma ação de movimento pode virar duas ações rápidas, feitas em sequência: levantar-se, manipular item, mirar, sacar ou guardar item, ou percorrer metade do deslocamento. Com Posicionamento, erguer o escudo também é ação rápida.' },
    { k: 'armasAgeis', n: 'Armas Leves e Ágeis', p: 296, t: 'Destreza no lugar de Força no ataque corpo a corpo e no dano com armas leves, ágeis e de arremesso. Ignore o pré-requisito Acuidade com Arma.', auto: 'o 🤸 de cada ataque: a ficha reconhece a arma pelo nome e troca a Força pela Destreza no ataque e no dano' },
    { k: 'oportunidade', n: 'Ataques de Oportunidade', p: 296, cr: 'contador por rodada, pelo patamar do ND', t: 'Reação, um por rodada, corpo a corpo, quando um inimigo ao alcance: ataca à distância; levanta-se (não como ação livre); lança magia (não como reação ou ação livre; magia de toque não provoca o próprio alvo); sai de um quadrado ameaçado; usa item complexo.\nReposicionar (movimento): 1,5m sem provocar. Recuar (completa): metade do deslocamento sem provocar, se o deslocamento for ao menos 3m. Conjuração defensiva: Vontade CD 20 + custo em PM, ou perde a magia e os PM.\nAmeaças por rodada: iniciante 1, veterano 2, campeão 3, lenda 4, S e S+ ilimitados.' },
    { k: 'mirados', n: 'Ataques Mirados', p: 297, t: 'Mire uma parte do corpo: −5 no ataque para pernas, braços, tronco e asas; −10 para a cabeça. Acertando e causando dano, o efeito crítico de MENOR severidade daquela parte; se for crítico, a severidade seguinte (ou o efeito crítico normal, com a regra Efeitos Críticos).', auto: 'botões de mira nos Ataques, com a penalidade no 🎲 e o efeito no 💥', cr: 'os mesmos botões, e 🎯 Acerto mirado nos Críticos' },
    { k: 'coberturaLeve', n: 'Cobertura Leve e Efeitos', p: 297, t: 'Cobertura leve dá +5 em Reflexos contra efeitos com alvo, e de área, vindos do outro lado da cobertura.', auto: 'botão nos Ataques que soma +5 no 🎲 de Reflexos', cr: 'botão que soma +5 no Reflexos dela' },
    { k: 'defesaEpica', n: 'Defesa Épica', p: 297, t: '+1 na Defesa para cada nível par.', auto: 'soma na Defesa de toda ficha da campanha' },
    { k: 'desafiando', n: 'Desafiando a Morte', p: 297, t: 'Personagem que chega ao limite de PV negativos não morre: fica fora do jogo até a próxima cena. Pode declarar que desafia a morte, se houver risco real: limite de PM +2 e 2d6 PM temporários por patamar até o fim da cena, mas nessa cena morre de verdade.', auto: 'botão 🔥 que rola e põe os PM temporários; o limite não mata quem não desafiou', cr: 'não vale: o livro diz “não falamos nada de NPCs”' },
    { k: 'efeitosCriticos', n: 'Efeitos Críticos', p: 298, t: 'Acerto crítico causa também um efeito: 1d10 de localização e 1d10 de severidade (+2 para ×3, +3 para ×4, +4 para ×5 ou mais). Cumulativo com as severidades inferiores. Imune a crítico, imune ao efeito.', auto: 'botão que rola a localização, a severidade e diz o efeito', cr: '🎲 Críticos, já com os efeitos das severidades menores' },
    { k: 'escalando', n: 'Escalando Criaturas', p: 300, t: 'Criatura Grande ou maior, e duas categorias maior que você. Adjacente, ação de movimento: Acrobacia ou Atletismo contra o Reflexos dela (+5 com deslocamento de escalada). Sucessos: 1 Grande, 2 Enorme, 4 Colossal. Perder por 5 ou mais: cai, 2d6 por avanço. Na cabeça: camuflagem, ela fica desprevenida contra você, +2 na margem e +1 no multiplicador; teste livre no início de cada turno.', auto: 'contador de avanços e teste, com a queda', cr: 'das Grandes para cima: avanços e o Reflexos dela' },
    { k: 'falhas', n: 'Falhas Críticas', p: 300, t: '1 natural no ataque: erra e rola 1d100 na Tabela 4-6. Efeito que não cabe na cena é ignorado. Se parecer injusto com quem ataca muito, vale só no primeiro ataque da rodada.', auto: 'aviso no 1 natural e botão que rola a tabela', cr: 'aviso no 1 natural do 🎯 ataque' },
    { k: 'morteAlternativa', n: 'Morte Alternativa', p: 300, t: 'Sem PV negativos: a 0 PV, inconsciente e moribundo. No início do turno e ao sofrer dano: Constituição CD 10, +2 por vez moribundo além da primeira e +2 por teste já feito na cena. Passa por 5+: acorda com 1 PV. Passa: acorda em 1d4 horas com 1 PV. Falha: continua. Falha por 5+: uma lesão. Falha por 10+: morre. Primeiros socorros usam a mesma CD.', auto: 'PV param em 0, sem limite de morte, com o Teste de Morte na ficha', cr: 'só na criatura marcada como NPC importante' },
    { k: 'ferimentos', n: 'Ferimentos Permanentes', p: 301, t: 'No lugar da lesão: perde 1 ponto permanente num atributo (1d6), ou uma complicação. Só Desejo ou Intervenção Divina curam, uma vez cada.', auto: 'o Teste de Morte e a queda a 0 PV sorteiam o atributo' },
    { k: 'lancinante', n: 'Lancinante Revisado', p: 304, t: 'No crítico, o bônus de dano do encanto dilacerante também é multiplicado. Pré-requisito: dilacerante.' },
    { k: 'lesoes', n: 'Lesões', p: 304, t: 'Ao cair a 0 PV ou menos, uma lesão: −2 cumulativo em testes de perícia. Cura uma por noite de sono (duas com cuidados prolongados).', auto: 'a lesão entra sozinha ao cair', cr: 'só na criatura marcada como NPC importante' },
    { k: 'maisAgeis', n: 'Mais Armas Ágeis', p: 304, t: 'Azagaia (corpo a corpo), bordão e lança são armas ágeis.', auto: 'o 🤸 dos Ataques reconhece as três (com Armas Leves e Ágeis ligada)' },
    { k: 'intercalado', n: 'Movimento Intercalado', p: 304, t: 'A ação de movimento pode ser partida: andar, agir e andar o resto.' },
    { k: 'posicionamento', n: 'Posicionamento', p: 304, t: 'No fim do turno declare a fronte. O escudo só vale contra a fronte e o flanco da mão dele; ação de movimento ergue o escudo e cobre mais um lado até o próximo turno. Retaguarda: vulnerável. Encurralado junto a uma parede: vulnerável nos flancos livres. Ataque de cima ou de baixo conta como retaguarda.', auto: 'botão de ataque pela retaguarda nos Ataques', cr: 'o mesmo botão' },
    { k: 'rdCombinada', n: 'RD Combinada', p: 304, t: 'A RD de armaduras e a de escudos se acumulam. Armadura e escudo pesados de adamante: RD 7.', auto: 'a ficha soma as linhas de RD marcadas como armadura e escudo' },
    { k: 'saqueLimitado', n: 'Saque Rápido Limitado', p: 304, t: 'Cada efeito que saca ou guarda como ação livre só vale uma vez por rodada. Efeitos diferentes se acumulam.' },
  ];
  //  Escolhas do mestre que o livro não decide. Só aparecem com a regra-mãe.
  const EXTRAS = [{ k: 'defesaEpicaCr', de: 'defesaEpica', n: 'Também nas criaturas, +½ ND', t: 'O livro fala em nível, e criatura tem ND: é escolha da mesa.' }];
  //  🏠 REGRAS DA CASA (09/12/2026, aprovadas por ele): o que NÃO é do livro
  //  e a mesa quer usar. Moram à parte das opcionais do Heróis, com o aviso,
  //  e os botões de estilo do livro não mexem nelas.
  const CASA = [
    { k: 'metadePvAvaria', n: 'Item com metade dos PV fica avariado',
      t: 'Arma, armadura ou escudo com metade dos PV ou menos fica avariado sozinho: −5 nos testes com a arma, −5 na Defesa com a armadura ou o escudo. Avariar de novo destrói. No livro, só um efeito avaria (Ameaças de Arton, p. 375).',
      auto: 'a ficha marca ⚠ avariado quando o item chega à metade dos PV' },
  ];
  const nomeDaRegra = k => (REGRAS.find(r => r.k === k) || CASA.find(r => r.k === k) || {}).n || k;
  const ESTILOS = { tatica: ['Tática', ['acoesRapidas', 'oportunidade', 'mirados', 'coberturaLeve', 'efeitosCriticos', 'escalando', 'falhas', 'morteAlternativa', 'lancinante', 'intercalado', 'posicionamento', 'rdCombinada', 'saqueLimitado']],
    epica: ['Épica', ['defesaEpica', 'desafiando', 'escalando', 'rdCombinada']], velha: ['Velha Guarda', ['efeitosCriticos', 'falhas', 'lesoes', 'ferimentos']] };
  const CH = s => 'grifosAlados.regrasMesa.' + (s || 'hub');
  const cache = {}, ouvintes = [];
  let mesa = {}, ligada = '', refR = null, erro = '';
  const db = () => (window.GA_Mesa && window.GA_Mesa.db && window.GA_Mesa.db()) || null;
  const sala = () => (window.GA_Sala && window.GA_Sala.id) || '';
  const pode = () => (sala() ? !!(mesa.souMembro && mesa.transmite) : !document.documentElement.classList.contains('ga-jogador'));
  function ler(s) {
    const k = s || 'hub';
    if (!cache[k]) { try { cache[k] = JSON.parse(localStorage.getItem(CH(s))) || {}; } catch (e) { cache[k] = {}; } }
    return cache[k];
  }
  //  A regra vale para a ficha: a da campanha DELA. Ficha sem campanha usa a
  //  do site aberto fora de mesa.
  function vale(f, k) { return !!(f && ler(f.mesa)[k]); }
  function guardar(s, m) { cache[s || 'hub'] = m; window.GA_guardar(CH(s), JSON.stringify(m)); avisar(); }
  function avisar() { ouvintes.forEach(fn => { try { fn(); } catch (e) {} }); pintar(); }
  function mudar(m, oQue) {
    erro = '';
    const s = sala();
    if (!s) return guardar('', m);
    const limpo = {}; REGRAS.concat(CASA).forEach(r => { if (m[r.k]) limpo[r.k] = true; });
    EXTRAS.forEach(x => { if (m[x.k] && m[x.de]) limpo[x.k] = true; });
    db().ref('mesas/' + s + '/regrasMesa').set(Object.keys(limpo).length ? limpo : null).then(() => {
      guardar(s, limpo); if (window.GA_Registro) window.GA_Registro.anotar('⚖ ' + oQue, 'regra');
    }, e => { erro = /permission/i.test(e.code || e.message) ? 'O banco recusou. As regras novas do Firebase já foram coladas no console?' : e.message; pintar(); });
  }
  function html() {
    const m = ler(sala()), p = pode(), n = REGRAS.filter(r => m[r.k]).length;
    return `<h2 class="rg-tit">⚖ Regras opcionais ${sala() ? 'desta campanha' : 'deste navegador'} <small>${n} ligada${n === 1 ? '' : 's'}</small></h2>
      <p class="ga-modal-dica">Heróis de Arton, p. 296–304. ${sala() ? 'Valem para toda ficha vinculada a esta campanha.' : 'Fora de campanha, valem para as fichas sem campanha neste navegador. Dentro de uma, o mestre marca para todos.'}${p ? '' : ' Só o mestre muda.'}</p>
      ${erro ? '<p class="ts-erro">' + esc(erro) + '</p>' : ''}
      ${p ? '<div class="rm-estilos">Estilos do livro: ' + Object.keys(ESTILOS).map(k => `<button type="button" class="ga-btn-sec" data-rm-estilo="${k}">${ESTILOS[k][0]}</button>`).join('') + '<button type="button" class="ga-btn-sec" data-rm-estilo="">Desligar todas</button></div>' : ''}
      <div class="rm-lista">${REGRAS.map(r => `<div class="rm-item${m[r.k] ? ' rm-item--on' : ''}"><label><input type="checkbox" data-rm="${r.k}"${m[r.k] ? ' checked' : ''}${p ? '' : ' disabled'}> <b>${esc(r.n)}</b> <small>p. ${r.p}</small></label>
        ${r.auto || r.cr ? '' : '<p class="rm-auto rm-auto--so">📖 só consulta</p>'}${r.auto ? '<p class="rm-auto">⚙ ' + esc(r.auto) + '</p>' : ''}${r.cr ? '<p class="rm-auto">👹 ' + esc(r.cr) + '</p>' : ''}${EXTRAS.filter(x => x.de === r.k && m[r.k]).map(x => `<label class="rm-extra" title="${esc(x.t)}"><input type="checkbox" data-rm="${x.k}"${m[x.k] ? ' checked' : ''}${p ? '' : ' disabled'}> 👹 ${esc(x.n)}</label>`).join('')}<details><summary>A regra</summary><p>${esc(r.t).replace(/\n/g, '<br>')}</p></details></div>`).join('')}</div>
      <h3 class="rm-casa-tit">🏠 Regras da casa <small>não são do livro</small></h3>
      <div class="rm-lista rm-lista--casa">${CASA.map(r => `<div class="rm-item rm-item--casa${m[r.k] ? ' rm-item--on' : ''}"><label><input type="checkbox" data-rm="${r.k}"${m[r.k] ? ' checked' : ''}${p ? '' : ' disabled'}> <b>${esc(r.n)}</b></label>
        <p class="rm-auto">⚙ ${esc(r.auto)}</p><details><summary>A regra</summary><p>${esc(r.t)}</p></details></div>`).join('')}</div>`;
  }
  function pintar() {
    document.querySelectorAll('[data-rm-painel]').forEach(el => {
      const h = html(); if (el._h === h) return;
      const ab = [...el.querySelectorAll('.rm-item')].map(x => !!(x.querySelector('details') || {}).open);
      el._h = h; el.innerHTML = h;
      el.querySelectorAll('.rm-item details').forEach((d, i) => { d.open = !!ab[i]; });
    });
  }
  function abrir() {
    const m = window.GA_abrirModal('<div class="ga-modal-cab"><span>⚖ Regras da mesa</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div><div data-rm-painel></div>');
    m.querySelector('.ga-modal').classList.add('rm-modal'); pintar();
  }
  document.addEventListener('change', e => {
    const k = e.target.dataset && e.target.dataset.rm; if (!k || !pode()) return;
    const m = Object.assign({}, ler(sala())); if (e.target.checked) m[k] = true; else delete m[k];
    document.querySelectorAll('[data-rm-painel]').forEach(el => { el._h = ''; });
    const x = EXTRAS.find(y => y.k === k), mae = x && REGRAS.find(r => r.k === x.de);
    mudar(m, (e.target.checked ? 'Ligou a regra ' : 'Desligou a regra ') + (x ? mae.n + ' nas criaturas' : nomeDaRegra(k)));
  });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-rm-estilo]');
    if (b && pode()) {
      const s = ESTILOS[b.dataset.rmEstilo];
      if (!window.confirm(s ? 'Trocar as regras ligadas pelas do estilo ' + s[0] + '? (As regras da casa ficam como estão.)' : 'Desligar todas as regras opcionais do livro? (As regras da casa ficam como estão.)')) return;
      //  as regras da casa ficam como estão: o estilo é só do livro
      const m = {}, atual = ler(sala()); (s ? s[1] : []).forEach(k => { m[k] = true; });
      CASA.forEach(r => { if (atual[r.k]) m[r.k] = true; });
      return mudar(m, s ? 'Adotou o estilo ' + s[0] : 'Desligou todas as regras opcionais');
    }
    if (e.target.closest && e.target.closest('[data-rm-abrir]')) abrir();
  });
  function ligar() {
    const k = mesa.souMembro && sala() && db() ? sala() + '|' + (mesa.usuario || {}).uid : '';
    if (k !== ligada) {
      if (refR) refR.off(); refR = null; ligada = k;
      if (k) { const s = sala(); refR = db().ref('mesas/' + s + '/regrasMesa');
        refR.on('value', x => { const v = x.val() || {}; if (JSON.stringify(v) !== JSON.stringify(ler(s))) guardar(s, v); else pintar(); }, () => {}); }
    }
    document.querySelectorAll('[data-rm-painel]').forEach(el => { el._h = ''; });
    pintar();
  }
  function init() { if (window.GA_Mesa && window.GA_Mesa.aoMudar) window.GA_Mesa.aoMudar(m => { mesa = m; ligar(); }); pintar(); }
  if (document.readyState === 'complete') init(); else document.addEventListener('DOMContentLoaded', init);
  window.GA_RegrasMesa = { vale: vale, lista: REGRAS, casa: CASA, abrir: abrir, aoMudar: fn => ouvintes.push(fn) };
})();
