# ─── Minimal Bun runtime image ────────────────────────────────────────────────
# oven/bun:alpine is the smallest official Bun image (~100 MB compressed).
# Bun runs TypeScript natively, so no build/compile step is needed.

FROM oven/bun:alpine

# Create and switch to a non-root user for security
# (oven/bun:alpine already has a `bun` user; home is /home/bun)
WORKDIR /app

# Copy dependency manifests first (for Docker layer caching)
COPY package.json bun.lock ./

# Install only production dependencies – TypeScript and @types/bun
# are dev-only and not needed at runtime.
RUN bun install --production --frozen-lockfile

# Copy the application source
COPY src/ ./src/

# Default port (overridable via CMD_PROXY_PORT env var)
EXPOSE 3030

# Run as non‑root user baked into the image
USER bun

# Start server (Bun compiles TS on the fly)
CMD ["bun", "src/index.ts"]
