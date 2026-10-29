FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY commun ./commun
COPY services ./services
ARG SERVICE
ENV SERVICE=${SERVICE}
CMD ["sh", "-c", "node services/${SERVICE}/index.js"]
