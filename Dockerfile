FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM node:22-bookworm-slim
WORKDIR /app
LABEL org.opencontainers.image.source="https://github.com/ahmershahdev/trainrug" \
      org.opencontainers.image.description="Trainrug MERN fitness tracking and coaching workspace"
ENV PORT=3000
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/shared ./shared
COPY --from=build /app/tsconfig.json ./
USER node
EXPOSE 3000
CMD ["node", "--import", "tsx", "server/index.ts", "--production"]
