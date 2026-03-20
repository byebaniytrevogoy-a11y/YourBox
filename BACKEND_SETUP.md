# YourBox Backend Setup

## 1. One-time setup

```bash
node setup.cjs
npm install
```

## 2. Fill `.env`

Use `.env.example` as a template.

Required values:

```env
PORT=3000
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_BOT_USERNAME=your_bot_username_without_@
NODE_ENV=development
```

## 3. Start everything (Windows)

Double click `start-all.bat`.

It opens two windows:
- backend (`http://localhost:3000`)
- frontend (`http://localhost:5173`)

## 4. Start production

```bash
npm run build
npm start
```

Open `http://localhost:3000`.
