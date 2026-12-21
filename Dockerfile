# syntax=docker/dockerfile:1
FROM node AS build
WORKDIR /facetedbrowsing
COPY package.json ./
RUN --mount=type=cache,target=/root/.npm npm install

FROM pierrezemb/gostatic
WORKDIR /srv/http
COPY --from=build /facetedbrowsing/node_modules ./node_modules
COPY . .
