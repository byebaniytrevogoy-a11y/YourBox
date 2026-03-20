#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const pkgPath = path.join(root, 'package.json');
const legacyServerPath = path.join(root, 'server.js');
const serverDir = path.join(root, 'server');
const serverEntryPath = path.join(serverDir, 'index.cjs');

const DEFAULT_TOKEN = '8101546797:AAHlkSPr6Pe4PF6y6dLnCapJ_zthLZMXktw';
const DEFAULT_USERNAME = 'Your_boxes_pvz_bot';

function getArg(name) {
  const prefix = `--${name}=`;
  const arg = process.argv.find((a) => a.startsWith(prefix));
  return arg ? arg.slice(prefix.length).trim() : '';
}

function writeFile(relPath, content) {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf-8');
  console.log(`✅ ${relPath}`);
}

function updatePackageJson() {
  if (!fs.existsSync(pkgPath)) {
    throw new Error('package.json not found. Run setup in project root.');
  }

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
  pkg.scripts = {
    ...(pkg.scripts || {}),
    dev: pkg.scripts?.dev || 'vite',
    'dev:frontend': 'vite',
    'dev:backend': 'node server/index.cjs',
    'dev:all': 'concurrently "npm:dev:backend" "npm:dev:frontend"',
    build: pkg.scripts?.build || 'vite build',
    preview: pkg.scripts?.preview || 'vite preview',
    start: 'node server/index.cjs',
  };

  pkg.dependencies = {
    ...(pkg.dependencies || {}),
    concurrently: pkg.dependencies?.concurrently || '^9.2.1',
  };

  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');
  console.log('✅ package.json updated');
}

function ensureServerStructure() {
  fs.mkdirSync(serverDir, { recursive: true });

  if (!fs.existsSync(serverEntryPath) && fs.existsSync(legacyServerPath)) {
    const legacy = fs.readFileSync(legacyServerPath, 'utf-8');
    fs.writeFileSync(serverEntryPath, legacy, 'utf-8');
    console.log('✅ server/index.cjs created from server.js');
  }

  if (!fs.existsSync(serverEntryPath)) {
    throw new Error('server/index.cjs not found.');
  }

  writeFile('server.js', 'import "./server/index.cjs";\n');
}

function patchTokens(token, username) {
  const files = ['server/index.cjs', 'src/services/telegram.ts'];

  files.forEach((relPath) => {
    const fullPath = path.join(root, relPath);
    if (!fs.existsSync(fullPath)) {
      return;
    }

    let content = fs.readFileSync(fullPath, 'utf-8');

    if (relPath === 'server/index.cjs') {
      content = content.replace(/process\.env\.TELEGRAM_BOT_TOKEN \|\| '[^']*'/, `process.env.TELEGRAM_BOT_TOKEN || '${token}'`);
      content = content.replace(/process\.env\.TELEGRAM_BOT_USERNAME \|\| '[^']*'/, `process.env.TELEGRAM_BOT_USERNAME || '${username}'`);
    }

    if (relPath === 'src/services/telegram.ts') {
      content = content.replace(/const BOT_TOKEN = '[^']*';/, `const BOT_TOKEN = '${token}';`);
      content = content.replace(/const BOT_USERNAME = '[^']*';/, `const BOT_USERNAME = '${username}';`);
    }

    fs.writeFileSync(fullPath, content, 'utf-8');
    console.log(`✅ ${relPath} token/username updated`);
  });
}

function ensureEnv(token, username) {
  const envPath = path.join(root, '.env');
  const envTemplate = [
    'PORT=3000',
    `TELEGRAM_BOT_TOKEN=${token}`,
    `TELEGRAM_BOT_USERNAME=${username}`,
    'NODE_ENV=development',
    '',
  ].join('\n');

  if (!fs.existsSync(envPath)) {
    fs.writeFileSync(envPath, envTemplate, 'utf-8');
    console.log('✅ .env created');
    return;
  }

  let env = fs.readFileSync(envPath, 'utf-8');
  const put = (key, value) => {
    const regex = new RegExp(`^${key}=.*$`, 'm');
    if (regex.test(env)) {
      env = env.replace(regex, `${key}=${value}`);
    } else {
      env += `\n${key}=${value}`;
    }
  };

  put('PORT', '3000');
  put('TELEGRAM_BOT_TOKEN', token);
  put('TELEGRAM_BOT_USERNAME', username);
  put('NODE_ENV', 'development');
  fs.writeFileSync(envPath, env.trim() + '\n', 'utf-8');
  console.log('✅ .env updated');
}

try {
  const token = getArg('token') || DEFAULT_TOKEN;
  const username = getArg('username') || DEFAULT_USERNAME;

  console.log('\n╔══════════════════════════════════════════╗');
  console.log('║   YourBox Node Setup (Frontend+Backend) ║');
  console.log('╚══════════════════════════════════════════╝\n');

  updatePackageJson();
  ensureServerStructure();

  writeFile('Procfile', 'web: node server/index.cjs\n');
  writeFile('.env.example', `PORT=3000\nTELEGRAM_BOT_TOKEN=${token}\nTELEGRAM_BOT_USERNAME=${username}\nNODE_ENV=development\n`);

  writeFile(
    'BACKEND_SETUP.md',
    '# YourBox Setup\n\n' +
      '1. Запусти setup: `node setup.cjs`\n' +
      '2. Проверь `.env` (токен/username бота)\n' +
      '3. Установи зависимости: `npm install`\n' +
      '4. Запусти всё: `start-all.bat`\n' +
      '5. Для продакшна: `npm run build && npm start`\n',
  );

  writeFile(
    'start-backend.bat',
    [
      '@echo off',
      'cd /d %~dp0',
      'echo [YourBox] Starting backend...',
      'npm run dev:backend',
      'pause',
      '',
    ].join('\r\n'),
  );

  writeFile(
    'start-frontend.bat',
    [
      '@echo off',
      'cd /d %~dp0',
      'echo [YourBox] Starting frontend...',
      'npm run dev:frontend',
      'pause',
      '',
    ].join('\r\n'),
  );

  writeFile(
    'start-all.bat',
    [
      '@echo off',
      'cd /d %~dp0',
      'echo [YourBox] Starting backend and frontend in two windows...',
      'start "YourBox Backend" cmd /k "cd /d %~dp0 && npm run dev:backend"',
      'start "YourBox Frontend" cmd /k "cd /d %~dp0 && npm run dev:frontend"',
      'echo Done.',
      'pause',
      '',
    ].join('\r\n'),
  );

  patchTokens(token, username);
  ensureEnv(token, username);

  console.log('\nГотово. Что дальше:');
  console.log('1) npm install');
  console.log('2) start-all.bat  (или npm run dev:all)');
  console.log('3) если нужно прод: npm run build && npm start\n');
} catch (error) {
  console.error('\n❌ Setup failed:', error.message);
  process.exit(1);
}
