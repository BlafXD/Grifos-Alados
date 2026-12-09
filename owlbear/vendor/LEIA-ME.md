# SDK do Owlbear guardado aqui (09/12/2026)

A extensão importava o SDK direto do jsDelivr
(`https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm`). Um `import`
não aceita `integrity`, então, se o CDN servisse outro arquivo, ele rodaria
dentro da extensão sem ninguém perceber. Agora a extensão usa estas cópias,
servidas pelo próprio site.

| Arquivo | De onde veio | sha256 do arquivo daqui |
|---|---|---|
| `obr-sdk-3.1.0.js` | jsDelivr `/npm/@owlbear-rodeo/sdk@3.1.0/+esm` (o pacote do npm é TypeScript compilado em 181 arquivos, sem versão para navegador); trocados só os 3 `import` (de `/npm/…/+esm` para `./…`) e tirada a linha do `sourceMappingURL` | `b8a0596fe7216ebe62c687c7643f7583ba05e398e86640740d4716de6abb7ed5` |
| `uuid-9.0.1.js` | jsDelivr `/npm/uuid@9.0.1/+esm`; tirada a linha do `sourceMappingURL` | `ce54b26dd1e3f96f303f6f7f69f588b99318e1705846c80f4ea319822007dacc` |
| `immer-10.1.1.js` | npm `immer@10.1.1`, `dist/immer.production.mjs`, **sem mudança** | `095fbc85ec11ec3d440a8f6b6d99fedffa1d2bffa951855abc3170240bc9cd95` |
| `js-base64-3.7.7.js` | npm `js-base64@3.7.7`, `base64.mjs`, **sem mudança** | `8652d7c2eae5fdd4c088ac97798812000126f562ed0e8dfe6c4d9526fb2543ac` |

**Como conferi** (sem rodar o código baixado):

- Os quatro pacotes vieram do npm com `npm pack`, que confere o `sha512` do
  registro. O do SDK: `sha512-iepvr522qlG4HDqBrt9yEFwpQk544kLnxmnojFwtd9qhzwcOS1nP/mfwhDHKucVINfNbVA5RWu2pE3VGRmHTDQ==`.
- O SDK do jsDelivr contém as **259 de 259** frases (strings) do código do
  pacote do npm e exporta os mesmos nomes.
- Nenhum dos quatro faz chamada de rede, `eval` ou `new Function`. Os únicos
  endereços são texto de mensagem de erro (immer e uuid) e o comentário do
  jsDelivr.
- O `immer` e o `js-base64` são o arquivo do npm byte a byte. O `immer` ainda
  aponta para um `.map` que não está aqui; isso só aparece com o DevTools
  aberto, e mexer no arquivo tiraria a prova byte a byte.

**Licenças:** MIT (SDK, uuid, immer, o `events` embutido no SDK) e BSD-3
(js-base64), em `LICENCAS.txt`.

**Não edite estes arquivos.** O `.gitattributes` impede o git de trocar o fim
de linha, e o `tests/owlbear-sdk-local.test.cjs` confere o sha256 de cada um.

**Para trocar de versão:**

1. Baixe o `+esm` novo do jsDelivr e os pacotes com `npm pack`, numa pasta
   vazia fora do projeto.
2. Refaça a conferência acima.
3. Troque os arquivos, os `import` de `owlbear/fundo.js` e `owlbear/sessao.js`,
   esta tabela, os sha256 do teste e o `sed` de
   `laboratorio/owlbear/motor/rodar.sh`.
