# Multi-stage build for production optimization
FROM node:18-alpine AS builder

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./
COPY services/consultation/package*.json ./services/consultation/
COPY shared/types/package*.json ./shared/types/
COPY shared/utils/package*.json ./shared/utils/

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY services/consultation/ ./services/consultation/
COPY shared/ ./shared/
COPY tsconfig.json ./

# Build the application
RUN npm run build --workspace=@amrutam/consultation-service

# Production stage
FROM node:18-alpine AS production

# Create app user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S consultation -u 1001

# Set working directory
WORKDIR /app

# Copy built application
COPY --from=builder --chown=consultation:nodejs /app/services/consultation/dist ./dist
COPY --from=builder --chown=consultation:nodejs /app/services/consultation/package*.json ./
COPY --from=builder --chown=consultation:nodejs /app/node_modules ./node_modules

# Create logs directory
RUN mkdir -p logs && chown consultation:nodejs logs

# Switch to non-root user
USER consultation

# Expose port
EXPOSE 3004

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3004/health', (res) => { process.exit(res.statusCode === 200 ? 0 : 1) }).on('error', () => process.exit(1))"

# Start the application
CMD ["node", "dist/index.js"]