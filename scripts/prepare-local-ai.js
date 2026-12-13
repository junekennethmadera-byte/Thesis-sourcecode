// Downloads public model files, never calls a hosted inference API or loads API keys.
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { MODEL_ID, MODEL_REVISION, MODEL_FILES, WEIGHTS_SHA256, modelDirectory } = require('../search-engine/local-model-config');

async function prepare() {
  for (const file of [...MODEL_FILES, 'README.md']) {
    const target = path.join(modelDirectory(), file);
    let existing;
    try { existing = await fs.readFile(target); } catch { /* First installation. */ }
    if (existing?.length && (file.endsWith('.onnx')
      ? crypto.createHash('sha256').update(existing).digest('hex') === WEIGHTS_SHA256
      : file.endsWith('.json') ? (() => { try { JSON.parse(existing); return true; } catch { return false; } })() : true)) continue;
    console.log(`Downloading public local-model file: ${file}`);
    const response = await fetch(`https://huggingface.co/${MODEL_ID}/resolve/${MODEL_REVISION}/${file}`, { signal: AbortSignal.timeout(180000) });
    if (!response.ok) throw new Error(`Model download failed (${response.status}): ${file}`);
    const data = Buffer.from(await response.arrayBuffer());
    if (file.endsWith('.onnx') && crypto.createHash('sha256').update(data).digest('hex') !== WEIGHTS_SHA256) throw new Error('Model weights checksum mismatch.');
    if (file.endsWith('.json')) JSON.parse(data);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(`${target}.part`, data);
    await fs.rename(`${target}.part`, target);
  }
  console.log('Local MiniLM files ready. Inference runs offline; no API credits required.');
}

prepare().catch((error) => { console.error(error.message); process.exitCode = 1; });
