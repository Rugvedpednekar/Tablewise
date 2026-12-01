FROM oven/bun:1-alpine
WORKDIR /app

# Runtime uses Bun built-ins; install the isolated PostgreSQL test dependency.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY src ./src
COPY tests ./tests

# Fail the build if core business-day, payroll, or restaurant validation tests fail.
RUN bun test

ENV NODE_ENV=production
EXPOSE 3000

CMD ["bun", "run", "start"]
