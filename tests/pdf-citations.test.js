const test = require('node:test');
const assert = require('node:assert/strict');
const { deflateSync } = require('node:zlib');
const { extractPdfTextWithOcr } = require('../search-engine/ocr');
const { analyzeCitationConsistency } = require('../search-engine/citations');

// Valid compressed two-page PDF: this exercises the real PDF reader, not a text mock.
function manuscriptPdf() {
  const escape = text => text.replace(/[\\()]/g, '\\$&');
  const pages = [
    ['Research manuscript validation', 'Santos (2020) describes research archives and access.', 'The findings support manuscript preservation (Cruz, 2021).'],
    ['References', 'Santos, A. (2020). Research archives. School Press.', 'Cruz, B. (2021). Manuscript preservation. School Press.']
  ];
  const objects = [
    Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
    Buffer.from('<< /Type /Pages /Kids [4 0 R 6 0 R] /Count 2 >>'),
    Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
  ];
  pages.forEach((lines, index) => {
    const stream = deflateSync(Buffer.from('BT /F1 12 Tf 50 750 Td 18 TL ' + lines.map(line => `(${escape(line)}) Tj T*`).join(' ') + ' ET'));
    objects.push(Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + index * 2} 0 R >>`));
    objects.push(Buffer.concat([Buffer.from(`<< /Length ${stream.length} /Filter /FlateDecode >>\nstream\n`), stream, Buffer.from('\nendstream')]));
  });
  const chunks = [Buffer.from('%PDF-1.4\n')];
  const offsets = [0];
  let length = chunks[0].length;
  objects.forEach((object, index) => {
    offsets.push(length);
    const chunk = Buffer.concat([Buffer.from(`${index + 1} 0 obj\n`), object, Buffer.from('\nendobj\n')]);
    chunks.push(chunk); length += chunk.length;
  });
  const xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.slice(1).map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('');
  chunks.push(Buffer.from(xref + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF`));
  return Buffer.concat(chunks);
}

test('compressed multi-page PDF retains references and produces matched citation evidence offline', async () => {
  const savedFetch = global.fetch;
  global.fetch = () => { throw Error('No network permitted for citation analysis'); };
  try {
    const extraction = await extractPdfTextWithOcr(manuscriptPdf());
    assert.equal(extraction.provider, 'pdfjs-text');
    assert.equal(extraction.totalPages, 2);
    assert.equal(extraction.complete, true);
    assert.match(extraction.text, /\nReferences\s*\n/);
    const report = analyzeCitationConsistency(extraction.text, { complete: extraction.complete });
    assert.equal(report.matchedCitations, 2, JSON.stringify(report));
    assert.equal(report.consistent, true);
  } finally { global.fetch = savedFetch; }
});

module.exports = { manuscriptPdf };
