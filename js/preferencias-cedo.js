// As preferências de leitura (⚙ painel de acessibilidade) entram ANTES da
// primeira pintura: sem isto, o modo noturno e o tamanho do texto piscam.
// Carregado sem defer, no <head> do index.html e do jogadores.html. Era um
// <script> dentro da página; virou arquivo em 09/12/2026 para a CSP não
// precisar de 'unsafe-inline'.
try {
  var p = JSON.parse(localStorage.getItem('grifosAlados.acessibilidade') || '{}') || {};
  var r = document.documentElement;
  if (p.texto) r.setAttribute('data-ga-texto', p.texto);
  if (p.modoNoturno)  r.classList.add('ga-noturno');
  if (p.peleNova)     r.classList.add('ga-pele-nova');
  if (p.contraste)    r.classList.add('ga-contraste');
  if (p.semMovimento) r.classList.add('ga-sem-movimento');
  if (p.focoForte)    r.classList.add('ga-foco-forte');
  if (p.letraAntiga)  r.setAttribute('data-ga-letra', 'antiga');
} catch (e) {}
