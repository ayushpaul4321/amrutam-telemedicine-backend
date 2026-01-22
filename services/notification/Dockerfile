FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY services/notification/package*.json ./services/notification/
COPY shared/utils/package*.json ./shared/utils/
COPY shared/types/package*.json ./shared/types/

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY shared/ ./shared/
COPY services/notification/ ./services/notification/

# Build the service
WORKDIR /app/services/notification
RUN npm run build

# Create logs directory
RUN mkdir -p /app/logs

EXPOSE 3006

CMD ["npm", "start"]