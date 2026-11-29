# Kita Makin Kenal: tanpa dependensi npm, jadi image-nya kecil dan build-nya cepat.
FROM node:22-alpine

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    DATA_FILE=/data/data.json

WORKDIR /app
COPY package.json server.js auth.js kitten.js questions.js streak.js ./
COPY levels ./levels
COPY public ./public
COPY deploy/reset-password.js ./deploy/reset-password.js

# Data hidup di volume /data (dimiliki user "node" non-root), terpisah dari kode.
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
