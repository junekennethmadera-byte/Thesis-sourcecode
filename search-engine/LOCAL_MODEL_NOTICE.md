# Local model attribution

This application uses `Xenova/all-MiniLM-L6-v2`, an ONNX conversion of
`sentence-transformers/all-MiniLM-L6-v2`, under Apache License 2.0.
The quantized model weights are downloaded without modification from revision
`751bff37182d3f1213fa05d7196b954e230abad9` of the Xenova repository.

- https://huggingface.co/Xenova/all-MiniLM-L6-v2
- https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2
- License text: `MINILM-LICENSE.txt`

The application adds document chunking, pooling, and category-description matching.
No fine-tuning on school manuscripts has been performed.
