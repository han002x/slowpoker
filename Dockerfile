FROM oven/bun:1.3.14

WORKDIR /app
RUN chown bun:bun /app
USER bun

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
