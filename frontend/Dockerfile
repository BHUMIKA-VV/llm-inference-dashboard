FROM node:20-slim

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Expose port and start dev server
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host"]
