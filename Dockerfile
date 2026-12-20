FROM node:22.17.0-bookworm-slim
WORKDIR /app
RUN npm install -g pnpm@10.34.10
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["pnpm","start"]
