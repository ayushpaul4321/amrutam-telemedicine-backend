FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY services/booking/package*.json ./services/booking/
COPY shared/utils/package*.json ./shared/utils/
COPY shared/types/package*.json ./shared/types/

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY shared/ ./shared/
COPY services/booking/ ./services/booking/

# Build the service
WORKDIR /app/services/booking
RUN npm run build

# Create logs directory
RUN mkdir -p /app/logs

EXPOSE 3003

CMD ["npm", "start"]