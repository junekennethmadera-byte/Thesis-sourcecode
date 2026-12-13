const { createCanvas } = require('@napi-rs/canvas');
const { createWorker } = require('tesseract.js');

async function renderPdfPages(buffer, maxPages) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer), disableWorker: true, verbosity: 0 });
  const pdf = await loadingTask.promise;
  const pages = [];
  const pageCount = Math.min(pdf.numPages, maxPages);
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    pages.push(canvas.toBuffer('image/png'));
  }
  return pages;
}

async function extractPdfTextWithOcr(buffer, existingText = '') {
  if (!buffer || !Buffer.isBuffer(buffer)) return { text: existingText || '', provider: 'none', pages: 0, complete: false };
  // Read compressed/font-encoded PDFs directly and preserve reference-entry lines.
  let task;
  let totalPages = 0;
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    task = pdfjs.getDocument({ data: new Uint8Array(buffer), verbosity: 0 });
    const pdf = await task.promise;
    totalPages = pdf.numPages;
    const texts = [];
    let emptyPages = 0;
    let characters = 0;
    for (let pageNumber = 1; pageNumber <= Math.min(totalPages, 500); pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      let text = '';
      let previousY = null;
      for (const item of content.items) {
        if (typeof item.str !== 'string') continue;
        const y = item.transform?.[5];
        if (previousY !== null && y != null && Math.abs(y - previousY) > 3 && !text.endsWith('\n')) text += '\n';
        text += item.str + (item.hasEOL ? '\n' : ' ');
        previousY = y;
      }
      if (text.trim().length < 20) emptyPages++;
      texts.push(text.trim());
      characters += text.length;
      page.cleanup();
      if (characters >= 2000000) break;
    }
    const text = texts.join('\n\n');
    if (text.trim().length >= Number(process.env.OCR_MIN_TEXT || 120)) return {
      text, provider: 'pdfjs-text', pages: 0, totalPages, extractedPages: texts.length,
      complete: texts.length === totalPages && emptyPages === 0 && characters < 2000000
    };
    existingText = text.trim() || existingText;
  } catch (error) {
    console.warn(`Native PDF text extraction unavailable: ${error.message}`);
  } finally { if (task) await task.destroy(); }
  const minimumText = Number(process.env.OCR_MIN_TEXT || 120);
  if (existingText.trim().length >= minimumText || process.env.OCR_ENABLED === 'false') {
    return { text: existingText.trim(), provider: existingText.trim() ? 'pdf-text' : 'none', pages: 0, totalPages, complete: false };
  }

  const maxPages = Math.max(1, Number(process.env.OCR_MAX_PAGES || 20));
  let images;
  try {
    images = await renderPdfPages(buffer, maxPages);
  } catch (error) {
    console.warn(`PDF rendering failed; continuing without OCR: ${error.message}`);
    return { text: existingText.trim(), provider: existingText.trim() ? 'pdf-text' : 'unavailable', pages: 0, complete: false };
  }

  const worker = await createWorker('eng');
  try {
    const pages = [];
    for (const image of images) {
      const result = await worker.recognize(image);
      pages.push(result.data.text);
    }
    const text = pages.join('\n\n').trim();
    return { text, provider: text ? 'tesseract-ocr' : 'unavailable', pages: images.length, totalPages, complete: totalPages > 0 && images.length === totalPages };
  } finally {
    await worker.terminate();
  }
}

module.exports = { extractPdfTextWithOcr };
