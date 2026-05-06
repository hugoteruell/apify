FROM apify/actor-node:20

COPY package*.json ./
RUN npm ci --include=dev --omit=optional

COPY . ./
RUN npm run build

CMD ["npm", "start"]
