FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY services/consultation/package*.json ./services/consultation/
COPY shared/utils/package*.json ./shared/utils/
COPY shared/types/package*.json ./shared/types/

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY shared/ ./shared/
COPY services/consultation/ ./services/consultation/

# Build the service
WORKDIR /app/services/consultation
RUN npm run build

# Create logs directory
RUN mkdir -p /app/logs

EXPOSE 3004

CMD ["npm", "start"]