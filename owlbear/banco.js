// ═══════════════════════════════════════════════════════════════════
//  OWLBEAR/BANCO.JS — a extensão fala com o banco do Grifos pelo REST do
//  Firebase: sem SDK e sem login. Lê o resumo da mesa com a CHAVE (o banco
//  só deixa quem sabe a chave) e manda os pedidos do mestre.
// ═══════════════════════════════════════════════════════════════════
import { aplicarEvento } from './logica.js';

export function baseDoBanco() {
  const c = (typeof window !== 'undefined' && window.GA_FIREBASE) || {};
  return String(c.databaseURL || '').replace(/[/]+$/, '');
}
export const caminhoDa = cod => 'mesas/' + cod.sala + '/owlbear/' + cod.chave;

//  Acompanha um nó: um GET primeiro (diz na hora se a chave vale) e depois a
//  escuta ao vivo (EventSource). aoEstado: 'conectando' | 'ok' | 'negado' | 'erro'.
//  'negado' não tenta de novo (código trocado ou errado); 'erro' tenta, cada
//  vez mais devagar.
export function acompanhar(base, caminho, aoMudar, aoEstado) {
  let es = null, valor = null, fechado = false, tentativa = 0, espera = 0;
  const url = base + '/' + caminho + '.json';
  async function abrir() {
    if (fechado) return;
    aoEstado('conectando');
    let r;
    try { r = await fetch(url, { cache: 'no-store' }); } catch (e) { return falhou(); }
    if (fechado) return;
    if (r.status === 401 || r.status === 403) return aoEstado('negado');
    if (!r.ok) return falhou();
    try { valor = await r.json(); } catch (e) { valor = null; }
    aoMudar(valor);
    es = new EventSource(url);
    const evento = mistura => ev => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      valor = aplicarEvento(valor, m.path, m.data, mistura);
      aoMudar(valor);
    };
    es.addEventListener('put', evento(false));
    es.addEventListener('patch', evento(true));
    es.addEventListener('cancel', () => { es.close(); aoEstado('negado'); });
    es.addEventListener('auth_revoked', () => { es.close(); falhou(); });
    es.onopen = () => { tentativa = 0; aoEstado('ok'); };
    es.onerror = () => { if (es && es.readyState === 2) falhou(); else aoEstado('conectando'); };
  }
  function falhou() {
    if (fechado) return;
    aoEstado('erro');
    if (es) { es.close(); es = null; }
    clearTimeout(espera);
    espera = setTimeout(abrir, Math.min(30000, 1000 * Math.pow(2, tentativa++)));
  }
  abrir();
  return { fechar() { fechado = true; clearTimeout(espera); if (es) es.close(); es = null; }, valor: () => valor };
}

export async function mandar(base, caminho, metodo, corpo) {
  const r = await fetch(base + '/' + caminho + '.json', {
    method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
  });
  if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'o banco recusou (código trocado?)' : 'HTTP ' + r.status);
  try { return await r.json(); } catch (e) { return null; }
}
export const AGORA = { '.sv': 'timestamp' };
