FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22-alpine
RUN apk add --no-cache postgresql-client
WORKDIR /app
COPY backend/package.json backend/package-lock.json ./backend/
RUN cd backend && npm ci --omit=dev
COPY backend ./backend
COPY baza ./baza
COPY --from=web /web/dist ./frontend/dist
RUN sed -i 's/\r$//' /app/baza/zapusk.sh && chmod +x /app/baza/zapusk.sh
ENV NODE_ENV=production
EXPOSE 4000
CMD ["sh", "/app/baza/zapusk.sh"]
