FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

# Build TypeScript
RUN npx tsc

# Expose port
EXPOSE 3000

# Start the app
CMD ["node", "dist/index.js"]