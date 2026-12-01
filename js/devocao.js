// ═══════════════════════════════════════════════════════════════════
//  DEVOCAO.JS — 🙏 o que o devoto segue, e o ⛓ Fundamentalista (30/11/2026)
//  Um texto só para a ficha do jogador e para a da criatura. Junta o
//  js/devotos-data.js (Obrigações & Restrições) com o GA_DOGMAS
//  (Deuses de Arton, cap. 1). Aqui nada é guardado: quem guarda é a ficha
//  (f.fundamentalista / f.dogma) ou a criatura (cr.fundamentalista / cr.dogma).
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc;
  const TRAD = [['sacerdote', 'Sacerdote (clérigo ou frade)'], ['druida', 'Druida'], ['paladino', 'Paladino']];
  const deuses = () => (window.GA_DEVOTOS && window.GA_DEVOTOS.deuses) || [];
  const dogmas = ch => (window.GA_DOGMAS || {})[ch] || {};
  const plano = s => ' ' + window.GA_semAcento(String(s || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';

  //  O campo Divindade é texto livre: "Khalmyr", "devota de Lin-Wu", "tannatoh".
  function achar(texto) {
    const t = plano(texto);
    if (!t.trim()) return null;
    return deuses().find(d => t.replace(/ /g, '') === plano(d.nome).replace(/ /g, '')) ||
      deuses().find(d => t.indexOf(plano(d.nome)) >= 0) || null;
  }
  const opcoes = ch => TRAD.filter(([k]) => dogmas(ch)[k]);
  //  A escolhida, se o deus a tem; senão a da classe; senão a do sacerdote,
  //  que todo deus tem.
  function tradicao(ch, escolhida, daClasse) {
    const d = dogmas(ch);
    return d[escolhida] ? escolhida : d[daClasse] ? daClasse : 'sacerdote';
  }
  function dogma(ch, trad) {
    const d = dogmas(ch);
    return String(d[trad] || '').replace('Como o sacerdote.', d.sacerdote || '');
  }
  const p = (tit, txt) => `<p><strong>${tit}.</strong> ${esc(txt).replace(/\n/g, '<br>')}</p>`;
  //  As regras da divindade (sem a parte do fundamentalista).
  function regras(d) {
    return p('Crenças &amp; Objetivos', d.crencas) + p('Obrigações &amp; Restrições', d.obrigacoes) +
      p('Culto', 'Símbolo sagrado: ' + d.simbolo + ' · Canalizar energia: ' + d.energia + ' · Arma preferida: ' + d.arma + '.');
  }
  const PUNICAO = 'Se violar as Obrigações & Restrições ou o dogma, perde os PM e as habilidades de classe divina. Os PM só voltam a partir do próximo dia e as habilidades, após um descanso. Na segunda violação na mesma aventura, PM e habilidades só voltam depois de uma penitência, imposta por outro fundamentalista do mesmo deus.';
  const PUNICAO_COMUM = 'Se violar as Obrigações & Restrições, perde todos os PM e só os recupera a partir do próximo dia. Nova violação na mesma aventura exige penitência (perícia Religião).';
  function regrasFund(d, trad) {
    return p('Dogma — ' + TRAD.find(t => t[0] === trad)[1], dogma(d.chave, trad)) +
      p('Arma', 'Usa apenas a arma favorita da divindade: ' + d.arma + '. Qualquer outra viola o dogma.') +
      p('Benefício', 'Recebe um poder concedido adicional.') +
      p('Violação', (d.chave === 'aharadak' && trad === 'sacerdote' ? 'O dogma deste deus diz que seus fundamentalistas não perdem os poderes. A regra geral seria: ' : '') + PUNICAO) +
      '<p class="dv-fonte">Deuses de Arton, p. 11 (regra geral) e cap. 1 (dogmas).</p>';
  }
  function violacao(fund) { return fund ? '' : p('Violação', PUNICAO_COMUM); }
  function select(d, trad, attrs) {
    return `<label class="dv-trad">Dogma de <select ${attrs}>${opcoes(d.chave).map(([k, r]) =>
      `<option value="${k}"${k === trad ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>`;
  }
  window.GA_Devocao = { achar, tradicao, dogma, opcoes, regras, regrasFund, violacao, select };
})();
