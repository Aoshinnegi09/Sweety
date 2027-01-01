# Build React using the complete locked dependency set.
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY client ./client
RUN npm run build

# Runtime contains only production dependencies, Express and the compiled UI.
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/client/dist ./client/dist
COPY server ./server
USER node
EXPOSE 4000
CMD ["sh", "-c", "npm run db:migrate && exec node server/src/index.js"]
