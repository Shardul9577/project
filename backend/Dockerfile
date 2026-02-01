# Build stage (optional - use if you need to build assets)
FROM node:20-alpine AS base

WORKDIR /app

# Copy package files first for better layer caching
COPY package*.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Copy application source
COPY . .

# Expose the port the app runs on
EXPOSE 8000

# Default environment
ENV NODE_ENV=production
ENV PORT=8000

# Start the application
CMD ["node", "src/server.js"]
