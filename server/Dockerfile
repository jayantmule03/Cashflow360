FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY src ./src
COPY tests ./tests
USER node
CMD ["node", "src/server.js"]
