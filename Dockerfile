FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package descriptors
COPY package*.json ./

# Install production dependencies
RUN npm ci --omit=dev || npm install --omit=dev

# Copy application source code and SQL initialization
COPY . .

# Set environment defaults
ENV PORT=3000
ENV NODE_ENV=production

# Expose API port
EXPOSE 3000

# Healthcheck to ensure API is responsive
HEALTHCHECK --interval=5s --timeout=5s --start-period=5s --retries=5 \
  CMD node -e "require('http').get('http://localhost:3000/health', (r) => { process.exit(r.statusCode === 200 ? 0 : 1); }).on('error', () => process.exit(1));"

# Start the application
CMD ["node", "src/index.js"]
