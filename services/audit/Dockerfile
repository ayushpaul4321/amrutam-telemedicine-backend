FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY services/audit/package*.json ./services/audit/
COPY shared/utils/package*.json ./shared/utils/
COPY shared/types/package*.json ./shared/types/

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY shared/ ./shared/
COPY services/audit/ ./services/audit/

# Build the service
WORKDIR /app/services/audit
RUN npm run build

# Create logs directory
RUN mkdir -p /app/logs

EXPOSE 3005

CMD ["npm", "start"]