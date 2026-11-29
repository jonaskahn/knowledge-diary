# Test image.
#
# Playwright's own image already carries the browsers and the OS libraries they
# need, which is the whole reason to run the suite in Docker: the same Chromium
# and the same font stack on every machine, with no local `playwright install`.
#
# Node and pnpm are pinned here rather than in the base tag so the unit tests and
# the e2e run cannot drift apart.
FROM mcr.microsoft.com/playwright:v1.65.1-noble

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV CI=true

# corepack is not in the Playwright image, so pnpm is installed from npm and
# pinned to the version in package.json's `packageManager` field
RUN npm install --global pnpm@12.21.0

WORKDIR /app

# dependencies first, so a source-only change reuses this layer
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# the browser is already in the image; skip the download Playwright would attempt
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

CMD ["pnpm", "test"]
