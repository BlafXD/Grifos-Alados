// 🦉 O SDK do Owlbear guardado em owlbear/vendor/ (09/12/2026). Antes a
// extensão importava do jsDelivr, e um `import` não aceita `integrity`: se o
// CDN trocasse o arquivo, ele rodaria dentro da extensão. Estes testes seguram
// três coisas: nenhum import da extensão vem de fora, todo import local aponta
// para um arquivo que existe, e cada cópia guardada é a que foi conferida
// (sha256 da tabela de owlbear/vendor/LEIA-ME.md).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const raiz = path.join(__dirname, '..');
const pasta = path.join(raiz, 'owlbear');
const vendor = path.join(pasta, 'vendor');

const CONFERIDOS = {
  'obr-sdk-3.1.0.js': 'b8a0596fe7216ebe62c687c7643f7583ba05e398e86640740d4716de6abb7ed5',
  'uuid-9.0.1.js': 'ce54b26dd1e3f96f303f6f7f69f588b99318e1705846c80f4ea319822007dacc',
  'immer-10.1.1.js': '095fbc85ec11ec3d440a8f6b6d99fedffa1d2bffa951855abc3170240bc9cd95',
  'js-base64-3.7.7.js': '8652d7c2eae5fdd4c088ac97798812000126f562ed0e8dfe6c4d9526fb2543ac',
};

// `import … from '…'`, `import '…'` e `import('…')`, com aspas simples ou duplas
const importsDe = texto => [...texto.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"]+)\1/g)].map(m => m[2]);

test('nenhum arquivo da extensão importa de outro site', () => {
  const js = fs.readdirSync(pasta).filter(n => n.endsWith('.js'));
  assert.ok(js.length >= 6, 'achei os módulos da extensão');
  for (const n of js) {
    const fora = importsDe(fs.readFileSync(path.join(pasta, n), 'utf8')).filter(s => /^(https?:)?\/\//.test(s));
    assert.deepEqual(fora, [], `${n} importa de fora: ${fora.join(', ')}`);
  }
});

test('todo import relativo da extensão e do SDK aponta para um arquivo que existe', () => {
  const conferir = (dir, n) => {
    for (const s of importsDe(fs.readFileSync(path.join(dir, n), 'utf8'))) {
      if (!s.startsWith('.')) continue;
      assert.ok(fs.existsSync(path.join(dir, s)), `${n} importa ${s}, que não existe`);
    }
  };
  for (const n of fs.readdirSync(pasta).filter(n => n.endsWith('.js'))) conferir(pasta, n);
  for (const n of Object.keys(CONFERIDOS)) conferir(vendor, n);
  const sdk = fs.readFileSync(path.join(vendor, 'obr-sdk-3.1.0.js'), 'utf8');
  assert.deepEqual(importsDe(sdk).sort(), ['./immer-10.1.1.js', './js-base64-3.7.7.js', './uuid-9.0.1.js']);
});

test('as cópias guardadas são as conferidas (sha256)', () => {
  for (const [n, esperado] of Object.entries(CONFERIDOS)) {
    const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(vendor, n))).digest('hex');
    assert.equal(hash, esperado, `${n} mudou: refaça a conferência de owlbear/vendor/LEIA-ME.md antes de trocar o sha256 aqui`);
  }
  const leia = fs.readFileSync(path.join(vendor, 'LEIA-ME.md'), 'utf8');
  for (const [n, h] of Object.entries(CONFERIDOS)) assert.ok(leia.includes(n) && leia.includes(h), `a tabela do LEIA-ME tem ${n}`);
});

test('o SDK guardado exporta o que a extensão usa', () => {
  const sdk = fs.readFileSync(path.join(vendor, 'obr-sdk-3.1.0.js'), 'utf8');
  const exportados = new Set(sdk.match(/export\s*\{([^}]*)\}\s*;?\s*$/)[1].split(',').map(x => x.trim().split(/\s+as\s+/).pop()));
  for (const n of ['fundo.js', 'sessao.js']) {
    const t = fs.readFileSync(path.join(pasta, n), 'utf8');
    const m = t.match(/import\s+(\w+\s*,\s*)?\{([^}]*)\}\s*from\s*'\.\/vendor\/obr-sdk-3\.1\.0\.js'/);
    assert.ok(m, `${n} importa o SDK guardado`);
    if (m[1]) assert.ok(exportados.has('default'), 'o SDK tem export default (OBR)');
    for (const nome of m[2].split(',').map(s => s.trim()).filter(Boolean)) assert.ok(exportados.has(nome), `o SDK exporta ${nome}`);
  }
});
