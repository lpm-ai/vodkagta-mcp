FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY index.js ./
USER node
ENTRYPOINT ["node","index.js"]
