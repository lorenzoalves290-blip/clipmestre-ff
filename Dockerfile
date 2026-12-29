FROM node:20-bookworm-slim AS frontend-build
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

FROM node:20-bookworm-slim AS backend-build
WORKDIR /app
COPY backend/package*.json ./
RUN npm install
COPY backend/prisma ./prisma
RUN npx prisma generate
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build

FROM node:20-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/package*.json ./
COPY --from=backend-build /app/node_modules ./node_modules
COPY backend/prisma ./prisma
COPY --from=backend-build /app/dist ./dist
COPY --from=frontend-build /frontend/dist ./public
RUN mkdir -p uploads
ENV NODE_ENV=production
EXPOSE 10000
CMD ["sh", "-c", "npx prisma db push && npm start"]