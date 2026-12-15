// ═══════════════════════════════════════════════════════════════════
//  AVISO-VEZ.JS — 📳 o celular avisa que chegou a sua vez (01/12/2026)
//  A faixa ⚔ e o sino já existiam (js/iniciativa.js), e continuam. Aqui
//  entram os avisos que chegam a quem NÃO está olhando: vibrar, notificação
//  quando o site está em outra aba ou outro app, o título da aba piscando,
//  o "você é o próximo" e a tela que não apaga. Tudo é escolha DESTE
//  aparelho (localStorage), e só o vibrar nasce ligado.
//
//  O QUE NÃO DÁ: com o navegador fechado ou a tela apagada, o celular
//  suspende a página, e nada chega. Por isso a opção de tela acesa.
//  O sw-aviso.js só existe para mostrar a notificação (o Android exige):
//  ele não guarda página nenhuma, então ninguém fica em versão velha.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const esc = window.GA_esc, CH = 'grifosAlados.avisoVez';
  let pref = { vibrar: true, notificar: false, proximo: false, acesa: false };
  try { pref = Object.assign(pref, JSON.parse(localStorage.getItem(CH) || '{}')); } catch (e) {}
  const guardar = () => window.GA_guardar(CH, JSON.stringify(pref));
  const VEZ = [220, 90, 220, 90, 420];

  const vibra = () => typeof navigator.vibrate === 'function' && /Android/i.test(navigator.userAgent);
  const notifica = () => typeof Notification !== 'undefined' && window.isSecureContext && location.protocol !== 'file:';
  const acende = () => !!(navigator.wakeLock && navigator.wakeLock.request);
  function tremer(p) { try { if (pref.vibrar && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  // ── A NOTIFICAÇÃO ─────────────────────────────────────────────────
  function registro() {
    if (!navigator.serviceWorker) return Promise.resolve(null);
    return navigator.serviceWorker.register('sw-aviso.js').then(() => navigator.serviceWorker.ready).catch(() => null);
  }
  function notificar(titulo, corpo) {
    if (!pref.notificar || !notifica() || Notification.permission !== 'granted') return;
    const o = { body: corpo, tag: 'ga-vez', renotify: true, icon: 'favicon.png', vibrate: pref.vibrar ? VEZ : undefined, data: { url: location.href } };
    registro().then(r => {
      if (r && r.showNotification) return r.showNotification(titulo, o);
      const n = new Notification(titulo, o);          // o computador dispensa o service worker
      n.onclick = () => { window.focus(); n.close(); };
    }).catch(e => console.warn('[aviso] notificação:', e && e.message));
  }

  // ── O TÍTULO DA ABA ───────────────────────────────────────────────
  let tituloAntes = '', pisca = 0;
  function piscarTitulo(t) {
    if (!document.hidden) return;
    if (!pisca) tituloAntes = document.title;
    clearInterval(pisca);
    let on = true; document.title = t;
    pisca = setInterval(() => { on = !on; document.title = on ? t : tituloAntes; }, 1200);
  }
  function pararTitulo() { if (pisca) { clearInterval(pisca); pisca = 0; document.title = tituloAntes; } }

  // ── A TELA ACESA ──────────────────────────────────────────────────
  let luz = null, luzErro = '';
  function acender() {
    if (!pref.acesa || !acende() || document.hidden || luz) return Promise.resolve();
    return navigator.wakeLock.request('screen').then(l => { luz = l; luzErro = ''; l.addEventListener('release', () => { luz = null; pintar(); }); pintar(); },
      e => { luzErro = 'o navegador recusou (economia de bateria?)'; console.warn('[aviso] tela:', e && e.message); pintar(); });
  }
  function apagar() { if (luz) { luz.release().catch(() => {}); luz = null; } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { pararTitulo(); acender(); } });

  // ── O QUE A INICIATIVA CHAMA ──────────────────────────────────────
  function vez(nome) {
    tremer(VEZ);
    piscarTitulo('⚔ É A SUA VEZ!');
    if (document.hidden) notificar('⚔ É a sua vez' + (nome ? ', ' + nome : '') + '!', 'O turno chegou em você.');
  }
  function proximo(nome) {
    if (!pref.proximo) return;
    tremer([120]);
    let el = document.getElementById('gaProximo');
    if (el) el.remove();
    el = document.createElement('div'); el.id = 'gaProximo'; el.className = 'av-proximo'; el.setAttribute('role', 'status');
    el.textContent = '⏳ ' + (nome ? nome + ', você' : 'Você') + ' é o próximo. Vá pensando!';
    el.addEventListener('click', () => el.remove());
    document.body.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 4500);
    if (document.hidden) notificar('⏳ Você é o próximo', nome ? nome + ' joga logo depois deste turno.' : '');
  }

  //  📨 (12/12/2026, ideia 50) o mestre mandou algo que espera resposta (um dano,
  //  um teste) e o jogador está em outra aba: o mesmo aviso da vez, com o texto dele
  function chegou(titulo, corpo) {
    tremer([160, 80, 160]);
    piscarTitulo(titulo);
    if (document.hidden) notificar(titulo, corpo || '');
  }

  // ── A CONFIGURAÇÃO ────────────────────────────────────────────────
  let janela = null;
  function estadoNotif() {
    if (!notifica()) return 'só funciona no site publicado (https), e no iPhone só com o site na tela de início';
    return { granted: 'permitida neste navegador', denied: 'bloqueada: libere nas permissões deste site no navegador', default: 'o navegador vai perguntar' }[Notification.permission] || '';
  }
  function linha(k, rot, dica, pode) {
    return `<label class="av-linha"><input type="checkbox" data-av="${k}"${pref[k] && pode ? ' checked' : ''}${pode ? '' : ' disabled'}><span><b>${rot}</b><small>${esc(dica)}</small></span></label>`;
  }
  function corpo() {
    return linha('vibrar', 'Vibrar', vibra() ? 'três toques quando chega a sua vez' : 'este aparelho não vibra pelo navegador (iPhone e computador)', vibra()) +
      linha('notificar', 'Notificação do sistema', 'quando você está em outra aba ou outro app · ' + estadoNotif(), notifica() && Notification.permission !== 'denied') +
      linha('proximo', 'Avisar quando eu for o próximo', 'um toque curto no turno anterior ao seu', true) +
      linha('acesa', 'Manter a tela acesa', !acende() ? 'este navegador não deixa' : 'enquanto o site estiver aberto na frente' + (luz ? ' · ligada agora' : luzErro ? ' · ' + luzErro : ''), acende());
  }
  function pintar() { const c = janela && janela.isConnected && janela.querySelector('[data-av-corpo]'); if (c) c.innerHTML = corpo(); }
  function abrir() {
    janela = window.GA_abrirModal(`<div class="ga-modal-cab"><span>📳 Avisos da minha vez</span><button type="button" class="ga-modal-x" data-ga-fechar aria-label="Fechar">✕</button></div>
      <p class="ga-modal-dica">Valem só neste aparelho. A faixa ⚔ na tela e o sino (🔊 dos dados) continuam como sempre.</p>
      <div data-av-corpo>${corpo()}</div>
      <p class="ga-modal-dica">Com o navegador fechado ou a tela apagada, o celular suspende o site e nenhum aviso chega. Se for jogar com o celular na mesa, ligue a tela acesa.</p>
      <div class="ga-modal-acoes"><button type="button" class="ga-btn-sec" data-av-teste="5">Testar em 5 segundos</button><button type="button" class="ga-btn-principal" data-av-teste="0">🔔 Testar agora</button></div>`);
    janela.addEventListener('change', e => {
      const k = e.target.dataset.av; if (!k) return;
      const liga = e.target.checked;
      if (k === 'notificar' && liga && Notification.permission !== 'granted') {
        //  o pedido tem de nascer do clique; quem disser não volta desligado
        return void Notification.requestPermission().then(p => { pref.notificar = p === 'granted'; guardar(); if (pref.notificar) registro(); pintar(); });
      }
      pref[k] = liga; guardar();
      if (k === 'vibrar' && liga) tremer([120]);
      if (k === 'notificar' && liga) registro();
      if (k === 'acesa') { if (liga) acender(); else apagar(); }
      pintar();
    });
    janela.addEventListener('click', e => {
      const b = e.target.closest('[data-av-teste]'); if (!b) return;
      const s = +b.dataset.avTeste;
      if (!s) return testar();
      b.disabled = true; b.textContent = 'Em 5 segundos… pode trocar de aba';
      setTimeout(() => { testar(); b.disabled = false; b.textContent = 'Testar em 5 segundos'; }, 5000);
    });
  }
  function testar() { if (window.GA_Iniciativa && window.GA_Iniciativa.suaVez) window.GA_Iniciativa.suaVez('aventureiro'); else vez('aventureiro'); }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-av-config]')) abrir(); });

  //  o pedido da tela acesa precisa de um gesto em alguns navegadores: o
  //  primeiro toque depois de carregar resolve
  acender();
  document.addEventListener('pointerdown', () => acender(), { once: true });
  window.GA_AvisoVez = { vez: vez, proximo: proximo, chegou: chegou, abrir: abrir, pref: () => Object.assign({}, pref) };
})();
