FROM node:22-bookworm-slim

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY search-engine/local-model-config.js ./search-engine/local-model-config.js
COPY scripts/prepare-local-ai.js ./scripts/prepare-local-ai.js
RUN node scripts/prepare-local-ai.js
COPY . .
ENV NODE_ENV=production
ENV AI_PROVIDER=local AI_ALLOW_PAID_SERVICES=false
EXPOSE 8000
USER node
CMD ["node", "backend/server.js"]
