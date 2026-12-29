FROM node:lts-alpine
COPY --from=ghcr.io/pnpm/pnpm:12-alpine /opt/pnpm /opt/pnpm
RUN for bin in pnpm pn pnpx pnx; do ln -s "/opt/pnpm/$bin" "/usr/local/bin/$bin"; done
RUN apk add --no-cache tini
WORKDIR /app

COPY ./docker/ .
COPY ./dist/ ./dist/

RUN pnpm install --frozen-lockfile

# KuGouMusicApi env vars
ENV PORT=6521
ENV platform=lite

# custom env vars
ENV set_server_header=1
ENV set_secure_header=1

EXPOSE 8080

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["pnpm", "run", "start"]
