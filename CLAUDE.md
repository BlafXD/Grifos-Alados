# Grifos Alados — instruções para o Claude Code

Site de mesa de Tormenta 20 (gazeta da campanha, fichas, combates, loja,
consultas) em HTML, CSS e JavaScript puros, sem build no disco (o servidor
local serve o próprio repositório). Publicado na Vercel a partir do `main`
(`grifos-alados.vercel.app`), que antes carimba a versão dos arquivos (ver
"Publicação"); dados ao vivo no Firebase Realtime Database; extensão do
Owlbear Rodeo em `owlbear/`.
Tudo em português: código, comentários, interface e respostas.

## Política de uso (o que o agente NÃO faz)

- **Não faz `git commit` nem `git push`.** Quem commita é o dono. Entregue o
  texto do commit pronto: título curto sem acento, corpo técnico em tópicos
  separados por linha em branco, sem emoji e **sem linha `Co-Authored-By`**.
- **Não mexe no banco de produção.** Nada de script, `curl` ou console contra o
  Firebase real; nada de apagar ou reescrever dados de mesas, fichas ou
  campanhas. Teste com o Firebase desligado ou com o dublê (ver "Testar").
- **Regras do Firebase:** nunca direto no console. Edite
  `Inútil/firebase-rules.json` INTEIRO, valide com `JSON.parse`, rode os testes
  de regra (`tests/*regras*.test.cjs`) e peça ao dono para colar o arquivo.
  Quem escreve um campo novo precisa tentar de novo sem ele, enquanto a regra
  nova não foi colada.
- **Não muda regra de negócio sem aprovação:** conta de dano, teste, PV/PM,
  permissão de papel (mestre/jogador), o que é público. Regra do livro só entra
  conferida no PDF, citando a página IMPRESSA (a do PDF é outra).
- **Livros:** nunca copie texto dos livros nas respostas nem nos comentários
  (parafraseie). Nada do livro proibido `tormenta-rpg-o-mundo-dos-deuses`
  nem dos "Encartes Mundos dos Deuses".
- **Não baixa nem instala** pacote, plugin ou skill de terceiros sem o dono
  aprovar; **não faz teste de carga** contra a produção.
- **Segredos e dados pessoais:** não leia nem cole `.env`, chaves SSH,
  credenciais. O `js/firebase-config.js` é público de propósito (quem protege
  é a regra do banco). O e-mail de quem usa o site nunca vai para um nó
  compartilhado: sem nome na conta, use só o que vem antes do `@`.
- **Apagar é com pergunta:** arquivo, dado ou histórico só sai com um "sim"
  explícito; prefira o reversível.

## Testar

- Testes: `node --test tests/*.test.cjs` (o diretório sozinho não funciona;
  ~75 s). Todo conserto de conta ganha teste em função pura.
- Motor do Owlbear (fora do git): `sh laboratorio/owlbear/motor/rodar.sh`.
- No navegador: um servidor Node local com `js/firebase-config.js` trocado por
  `window.GA_FIREBASE = null` (nada chega ao banco real). `localhost` e
  `127.0.0.1` são origens diferentes (cada uma com o seu `localStorage`).
- A máquina do dono tem 8 GB: pare o servidor e feche as abas no fim.

## Código

- Um arquivo por módulo em `js/`, um prefixo de classe por módulo (`fi-` ficha,
  `mz-` combates, `gd-` disparos, `aa-` ataques, `gr-` grupo…). Globais só no
  formato `window.GA_Nome`. Nomes em português.
- **Todo texto que entra em HTML passa por `esc()`** (`GA_esc`). Endereço
  colado por usuário só vira `href`/`src` depois de checar `http:`/`https:`.
- **Sem JavaScript embutido no HTML:** nada de `<script>` sem `src` (o JSON-LD
  `application/ld+json` é dado, não roda, e pode), nem
  `onclick=`/`onerror=` — o clique mora no módulo (um atributo `data-…` e um
  `addEventListener` com delegação). A CSP do `vercel.json` depende disso.
- Domínio novo (script, imagem fixa, conexão) exige atualizar a CSP do
  `vercel.json`.
- **Publicação:** a Vercel roda `node ferramentas/publicar.cjs`, que copia o
  site para `publicar/` e põe `?v=<impressão digital>` em todo js/, css/ e
  fonte citado nas páginas e no css/. Com `?v=`, o navegador guarda por um ano
  (`vercel.json`). Arquivo citado no HTML sai carimbado sozinho; script que o
  código busca depois passa pelo `GA_VERSOES` (o `comVersao` do `GA_Pacotes`),
  senão vai sem `?v=` e é conferido a cada visita. Para ver o site como a
  Vercel monta: `node ferramentas/publicar.cjs <pasta>`.
- Ferramenta nova do mestre entra como aba da doca (`js/doca.js`), nunca como
  barra flutuante.
- Comentário explica o PORQUÊ, com a data (`09/12/2026`) quando conta história.

## Estilo visual

A cara é a de uma gazeta impressa: pergaminho, tinta, ferrugem e ouro.

**Cores** (tokens em `css/style.css` `:root`; o modo noturno troca os valores,
nunca os nomes):

| Papel | Token |
|---|---|
| Tinta e superfície (invertem à noite) | `--ink`, `--ink-faded`, `--parchment`, `--parchment2`, `--parchment3` |
| Faixa escura de marca (NÃO inverte) | `--faixa`, `--faixa-tinta`, `--faixa-ouro` |
| Acento | `--rust`, `--rust-dark`; ouro de tinta `--gold-deep`; ouro de metal `--gold`, `--gold-light` |
| Significado | `--verde` ok/ganho · `--azul` informação · `--teal` mesa ao vivo · `--carmim` erro/perda · `--roxo` magia · `--tormenta` |

- **A regra:** quando o FUNDO não inverte (ouro, `--faixa`, cor fixa, cor que
  vem do dado), o TEXTO também não inverte — use `--faixa` ou `--faixa-tinta`,
  nunca `--ink`/`--parchment`. Nunca `--ink` como fundo.
- Contraste mínimo 4,5:1 contra o PIOR fundo (`--parchment3`, `--gold-pale`),
  conferido nos dois modos. `--gold-dim` é só metal (fio, moldura).

**Letra:** Cinzel nos títulos e rótulos, Alegreya Sans no corpo (`css/fonts.css`,
arquivos locais). Fonte em `rem`: o painel ⚙ escala o site inteiro pelo `rem`,
e `px` não cresce junto. Exceções que já existem e ficam: o painel do Owlbear
(`owlbear/estilo.css`, fora do site e sem o ⚙) e a barra de PV/PM do celular
(`css/grupo.css`, botões de 34 px em que o número precisa caber).
Hoje o CSS não tem escala: são 68 tamanhos diferentes (os mais comuns 0,8 ·
0,85 · 0,9 · 0,95 rem). Código NOVO usa os tokens `--fs-*` de `css/style.css`
(`--fs-xs` 0,62 · `--fs-sm` 0,75 · `--fs-md` 0,85 · `--fs-base` 1 · `--fs-lg`
1,2 · `--fs-xl` 1,5 · `--fs-2xl` 2 rem). Não troque os antigos em massa: muda o
visual do site inteiro de uma vez; troque quando mexer na peça.

**Espaço:** idem, sem escala hoje (74 valores; os mais comuns 0,5 · 0,4 · 0,6 ·
0,3 rem). Código novo: múltiplos de 0,25 rem (0,25 · 0,5 · 0,75 · 1 · 1,5 · 2).
Canto `--raio` (2px). Alvo de toque de 44 px no celular, medido sem invadir o
vizinho.

**Pontos de quebra:** o CSS é "de cima para baixo" (`max-width`) e tem 23
larguras diferentes nas 113 `@media` (as mais comuns 560 · 620 · 820 · 900 px).
Não converta o que existe. Código novo usa só duas: **820px** (onde o menu
vira gaveta e a barra do celular aparece) e **560px** (celular estreito), e
confere sem rolagem lateral em 360 · 390 · 768 · 1024 px. Item flex com texto
que pode crescer leva `min-width: 0`, senão empurra o vizinho para fora da tela.

**Componentes que já existem (use, não reinvente):** botões `ga-btn-principal`
e `ga-btn-sec`; links-botão `gd-link`; chips de escolha `ts-chips`/`ts-chip`
(`css/tesouro.css`, já usados pelo grupo e pelas cartas); modal
`GA_abrirModal()` com `ga-modal-cab`/`ga-modal-acoes`; abas da doca; o
`role="status"` para recado e `role="alert"` para erro.

**Movimento:** curto (≤ 200 ms; o site usa 150 ms quase sempre) e, no código
novo, só em `opacity`/`transform`. Respeite `.ga-sem-movimento` (painel ⚙) e
`prefers-reduced-motion`.

**Acessibilidade:** todo campo com rótulo (`<label>` ou `aria-label`), todo
botão de ícone com nome, foco visível (`--foco`), gaveta escondida com `inert`
(não `visibility`). O `<h1>` da página é o nome no cabeçalho; título de aba
ou módulo NOVO é `<h2>` (os 28 módulos antigos ainda usam `<h1>`: só a aba
visível conta para o leitor de tela; troque quando mexer, conferindo o CSS).

**Mudança visual** se mostra ao dono antes (captura de tela nos dois modos);
ele prefere o sutil ao exagerado.
