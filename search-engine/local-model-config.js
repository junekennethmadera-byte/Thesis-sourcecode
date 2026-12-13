const path = require('path');
const fs = require('fs');

const MODEL_ID = 'Xenova/all-MiniLM-L6-v2';
const MODEL_REVISION = '751bff37182d3f1213fa05d7196b954e230abad9';
const MODEL_PROVIDER = 'local-minilm-l6-v2-q8-v1';
const MODEL_FILES = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json', 'onnx/model_quantized.onnx'];
const WEIGHTS_SHA256 = 'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1';
function modelDirectory() {
  return path.resolve(process.env.LOCAL_AI_MODEL_DIR || path.join(__dirname, '..', 'models', 'minilm'));
}
function modelFilesAvailable() {
  return MODEL_FILES.every((file) => {
    try { return fs.statSync(path.join(modelDirectory(), file)).size > 0; } catch { return false; }
  });
}

module.exports = { MODEL_ID, MODEL_REVISION, MODEL_PROVIDER, MODEL_FILES, WEIGHTS_SHA256, modelDirectory, modelFilesAvailable };
