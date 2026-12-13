FROM node:24-slim
WORKDIR /app
RUN npm init -y >/dev/null
RUN npm i --silent express pg pino @opentelemetry/api @opentelemetry/auto-instrumentations-node && npm ls --depth=0
COPY app.cjs .
CMD ["node","app.cjs"]
