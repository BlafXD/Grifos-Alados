window.GA_BuscaRegras = (()=>{
  'use strict';
  let cache;
  const texto=v=>Array.isArray(v)?v.map(texto).join('\n'):v&&typeof v==='object'?Object.entries(v).map(([k,x])=>k+': '+texto(x)).join('\n'):String(v??'');
  function indice(){if(cache)return cache;const out=[];
    function add(tipo,arr,fonte){(arr||[]).forEach((d,i)=>{const nome=d.nome||d.titulo;if(!nome)return;const origem=typeof fonte==='function'?fonte(d):fonte;out.push({id:tipo+':'+(d.id||d.chave||i),tipo,nome,fonte:origem,conteudo:texto(d.texto||d.descricao||d.efeito||d),busca:window.GA_semAcento(nome+' '+texto(d))});});}
    add('Poder',window.GA_PODERES,d=>(window.GA_PODERES_LIVROS?.[d.livro]||d.livro||'Catálogo de poderes')+(d.pagina?', p. '+d.pagina:''));
    add('Magia',(window.GA_MAGIAS||[]).map(m=>({...m,texto:[m.tipo+' '+m.circulo+' • '+m.escola,'Execução: '+m.execucao+' • Alcance: '+m.alcance,'Duração: '+m.duracao,'Alvo/área: '+(m.alvo||m.area||m.efeito||'—'),'Resistência: '+(m.resistencia||'—'),...(m.descricao||[]),m.truque?'Truque: '+m.truque:'',...(m.aprimoramentos||[]).map(a=>(a.pm>=0?'+':'')+a.pm+' PM: '+a.texto+(a.itens?'\n'+a.itens.join('\n'):''))]})),d=>(window.GA_REFERENCIAS_MAGIAS?.[d.id]||[]).map(r=>r.livro+', p. '+r.pagina).join(' / ')||'Catálogo existente — referência de página ainda não identificada');
    add('Condição',window.GA_CONDICOES?.lista||window.GA_CONDICOES?.LISTA,'Tormenta20, pp. 394–395');
    add('Ação',window.REGRAS_ACOES,'Tormenta20 — A Rodada de Combate');
    add('Regra de magia',window.REGRAS_MAGIA,'Tormenta20 — Magias');
    add('Regra de item',window.REGRAS_ITENS,'Tormenta20 — Equipamento');
    add('Item ou melhoria',Object.entries({...window.GA_ITENS_DESC_EXTRA,...window.GA_ITENS_DESC}).map(([nome,texto])=>({id:nome,nome,texto})),'Catálogo de itens — Tormenta20 / Heróis de Arton (origem individual não registrada no catálogo)');
    for(const nome of ['FICHAS_T20','FICHAS_AMEACAS_ARTON','FICHAS_DEUSES_ARTON']){const livro=window[nome];if(livro)add('Criatura',livro.categorias?.flatMap(c=>(c.fichas||[]).map(f=>({...f,id:nome+':'+f.chave}))),d=>livro.livro+(d.pagina?', p. '+d.pagina:' — '+(livro.fonte||'Ameaças')));}
    add('Perigo',window.PERIGOS_COMPLEXOS,d=>d.fonte);
    add('Deus menor',window.GA_DEUSES_MENORES,d=>d.livro+', p. '+d.pagina);
    add('Dádiva',window.GA_Ascensao?.dadivas,d=>'Deuses de Arton, p. '+d.pagina);
    add('Objetivo heroico',window.GA_CadernoCore?.objetivos,'Heróis de Arton, pp. 292–293');
    // o 3º campo de cada opcional é a FONTE, não o texto: sem isto, o card
    // repetia a página duas vezes e não dizia o que a regra é
    add('Regra opcional',(window.GA_CadernoCore?.opcionais||[]).map(([id,nome,fonte])=>({id,nome,fonte,texto:'Regra opcional: '+nome+'. O texto completo está no livro — '+fonte+'.'})),d=>d.fonte);
    // ── o que faltava no índice (30/11/2026, para a 🔎 busca geral) ──
    const livros={t20:'Tormenta20',herois:'Heróis de Arton',deuses:'Deuses de Arton',ameacas:'Ameaças de Arton',atlas:'Atlas de Arton'};
    const fonte=(d,resto)=>[resto,livros[d.livro]||d.livro||d.fonte,d.pagina?'p. '+d.pagina:''].filter(Boolean).join(', ');
    const classes={};[...(window.GA_PODERES_CLASSE_LISTAS||[]),...(window.GA_PODERES_CLASSE_VARIANTES||[])].forEach(c=>{if(c.nome)classes[c.chave]=c.nome;});
    const classe=k=>classes[k]||k.charAt(0).toUpperCase()+k.slice(1);
    add('Poder de classe',(window.GA_PODERES_CLASSE||[]).map(d=>({...d,texto:[...[].concat(d.texto||[]),d.preReq?'Pré-requisitos: '+texto(d.preReq):''].filter(Boolean)})),d=>fonte(d,classe(d.classe)));
    Object.entries(window.GA_HABILIDADES_CLASSE||{}).forEach(([c,l])=>add('Habilidade de classe',Array.isArray(l)?l.map((h,i)=>({...h,id:c+'-'+i})):[],d=>classe(d.id.replace(/-\d+$/,''))+(d.nivel?', '+d.nivel+'º nível':'')));
    add('Origem',(window.GA_ORIGENS||[]).map(o=>({...o,texto:['Perícias: '+(o.pericias||[]).join(', '),'Poderes: '+(o.poderes||[]).join(', ')]})),d=>fonte(d));
    add('Complicação',[...(window.GA_COMPLICACOES||[]),...(window.GA_COMPLICACOES_IDADE||[])],'Complicações');
    add('Parceiro',(window.PARCEIRO_TIPOS||[]).map(d=>({nome:d.nome,texto:[d.desc,d.ini&&'Iniciante: '+d.ini,d.vet&&'Veterano: '+d.vet,d.mes&&'Mestre: '+d.mes].filter(Boolean)})),'Parceiros');
    add('Montaria',(window.MONTARIAS||[]).map(d=>({nome:d.nome,fonte:d.fonte,texto:[d.desc,d.ini&&'Iniciante: '+d.ini,d.vet&&'Veterano: '+d.vet,d.mes&&'Mestre: '+d.mes,d.obs].filter(Boolean)})),d=>d.fonte||'Animais e montarias');
    add('Familiar',(window.FAMILIARES||[]).map(d=>({...d,texto:d.beneficio})),d=>fonte(d));
    const rot={preco:'Preço',tamanho:'Tamanho',desloc:'Deslocamento',defesa:'Defesa',pv:'PV',rd:'RD',tripulacao:'Tripulação',capacidade:'Capacidade'};
    add('Veículo',(window.VEICULOS||[]).map(d=>({...d,texto:[...Object.keys(rot).filter(k=>d[k]!=null&&typeof d[k]!=='object').map(k=>rot[k]+': '+d[k]),texto(d.texto||d.descricao||d.efeito||'')].filter(Boolean)})),'Veículos');
    add('Serviço',(window.GA_SERVICOS||[]).flatMap(b=>(b.secoes||[]).flatMap(x=>(x.itens||[]).map(i=>({...i,livro:b.livro,pagina:b.pagTexto,texto:['T$ '+texto(i.preco)+(i.unidade?' '+i.unidade:''),i.desc||'']})))),d=>fonte(d));
    add('Culinária',(window.GA_CULINARIA?.INGREDIENTES||[]).map(d=>({...d,texto:['T$ '+d.preco,d.desc||'']})),'Culinária');
    add('Regra de ameaça',window.REGRAS_AMEACAS,'Ameaças de Arton');
    add('Vida urbana',window.REGRAS_URBANO,d=>String(d.grupo||'Vida urbana'));
    add('Perigo',(window.PERIGOS_REFERENCIA?.entradas||[]).map((d,i)=>({...d,id:'ref-'+i})),'Perigos e ambientes');
    add('Deus maior',(window.DEUSES_ARTON_ARTIGOS?.deuses||[]).map(d=>({...d,texto:[d.epiteto,d.dados,d.abertura].filter(Boolean).map(texto)})),'Deuses de Arton');
    add('Cômodo',window.BASE_COMODOS,'Heróis de Arton — Bases');
    add('Mobília',window.BASE_MOBILIAS,'Heróis de Arton — Bases');
    if(window.GUIA_NPCS)add('Criatura',(window.GUIA_NPCS.categorias||[]).flatMap(c=>(c.fichas||[]).map(f=>({...f,id:'GUIA_NPCS:'+f.chave}))),'Guia de NPCs');
    const jaPoder=new Set(out.filter(x=>x.tipo==='Poder').map(x=>window.GA_semAcento(x.nome)));
    add('Poder',(window.GA_TORMENTA?.PODERES||[]).filter(d=>!jaPoder.has(window.GA_semAcento(d.nome))).map(d=>({...d,id:'tormenta-'+d.chave,texto:d.desc})),d=>d.fonte);
    // o catálogo da Loja: põe o nome como o livro escreve e os números na frente
    const L=typeof LojaCompleta!=='undefined'?LojaCompleta:null;
    if(L&&L.catalogoNomes){const porNome=new Map(out.filter(x=>x.tipo==='Item ou melhoria').map(x=>[window.GA_semAcento(x.nome),x]));
      L.catalogoNomes().forEach(it=>{const s=L.statsDeItem(it.nome)||{};
        const n=[it.categoria,s.preco!=null?'T$ '+s.preco:'',s.dano?'Dano '+s.dano:'',s.critico?'Crítico '+s.critico:'',s.tipo,s.alcance?'Alcance '+s.alcance:'',s.bonus?'Defesa +'+s.bonus:'',s.penalidade?'Penalidade –'+Math.abs(s.penalidade):'',s.peso!=null?s.peso+' espaço(s)':''].filter(Boolean).join(' · ');
        const k=window.GA_semAcento(it.nome),e=porNome.get(k);
        if(e){if(e.comNumeros)return;e.comNumeros=true;e.nome=it.nome;e.conteudo=n+'\n\n'+e.conteudo;e.busca+=' '+window.GA_semAcento(it.nome+' '+n);}
        else {const novo={id:'Item ou melhoria:'+k,tipo:'Item ou melhoria',nome:it.nome,fonte:'Catálogo da Loja',conteudo:n,comNumeros:true,busca:window.GA_semAcento(it.nome+' '+n)};out.push(novo);porNome.set(k,novo);}});}
    out.forEach(x=>{if(x.tipo==='Item ou melhoria')x.nome=x.nome.charAt(0).toUpperCase()+x.nome.slice(1);});
    cache=out;return out;
  }
  // O bestiário chega depois da página (GA_Pacotes): um índice montado antes
  // dele ficaria sem as criaturas para sempre — então ele é refeito.
  if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('ga-pacote',()=>{cache=null;});
  function buscar(q,tipo=''){const termos=window.GA_semAcento(q).split(/\s+/).filter(Boolean);return indice().filter(r=>(!tipo||r.tipo===tipo)&&termos.every(t=>r.busca.includes(t)));}
  return {indice,buscar,encontrar:id=>indice().find(r=>r.id===id)};
})();
