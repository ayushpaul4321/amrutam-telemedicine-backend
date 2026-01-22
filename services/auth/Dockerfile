FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY services/auth/package*.json ./services/auth/
COPY shared/utils/package*.json ./shared/utils/
COPY shared/types/package*.json ./shared/types/

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY shared/ ./shared/
COPY services/auth/ ./services/auth/

# Build the service
WORKDIR /app/services/auth
RUN npm run build

# Create logs directory
RUN mkdir -p /app/logs

EXPOSE 3001

CMD ["npm", "start"]