FROM node:24-bookworm@sha256:e7add2a490bb17d97b485b8641bd88455fff7839ade0f5eba493c3508124d413
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/browsers
ENV HOME=/tmp
WORKDIR /opt/wie
COPY runtime-package.json ./package.json
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund \
    && ./node_modules/.bin/playwright install --with-deps chromium \
    && chmod -R a+rX /opt/browsers
COPY package.tgz /tmp/package.tgz
RUN mkdir -p node_modules/website-intelligence-extractor \
    && tar -xzf /tmp/package.tgz --strip-components=1 -C node_modules/website-intelligence-extractor \
    && rm /tmp/package.tgz
USER 1000:1000
ENTRYPOINT ["node", "/opt/wie/node_modules/website-intelligence-extractor/dist/packages/browser/src/worker.js"]
