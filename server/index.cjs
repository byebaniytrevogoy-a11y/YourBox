const express = require('express');
const path = require('path');
const fs = require('fs');
const TelegramBot = require('node-telegram-bot-api');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '8101546797:AAHlkSPr6Pe4PF6y6dLnCapJ_zthLZMXktw';
let BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || 'Your_boxes_pvz_bot';

// ═══════════════════════════════════════
// DATA STORE (JSON file)
// ═══════════════════════════════════════
const DATA_FILE = path.join(__dirname, 'data.json');

const DEFAULT_DATA = {
  users: [{ id: '1', username: 'admin', password: 'admin', role: 'admin', name: 'Администратор', createdAt: new Date().toISOString() }],
  shelves: [],
  orders: [],
  history: [],
  ratings: [],
  notifications: [],
  settings: { defaultStorageDays: 7 },
  tgUsers: [],
  pendingReviews: {}
};

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_DATA, ...parsed };
    }
  } catch (e) {
    console.error('Error loading data:', e.message);
  }
  return { ...DEFAULT_DATA };
}

function saveData() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
  } catch (e) {
    console.error('Error saving data:', e.message);
  }
}

let store = loadData();

function cleanPhone(phone) {
  return (phone || '').replace(/\D/g, '').slice(-10);
}

function findTgUserByPhone(phone) {
  const cleaned = cleanPhone(phone);
  if (!cleaned || cleaned.length < 10) return null;
  return store.tgUsers.find(u => cleanPhone(u.phoneNumber) === cleaned) || null;
}

function getStoredOrdersByPhone(phone) {
  const cleaned = cleanPhone(phone);
  if (!cleaned) return [];
  return store.orders.filter(o => o.status === 'stored' && cleanPhone(o.phoneNumber) === cleaned);
}

function getAllOrdersByPhone(phone) {
  const cleaned = cleanPhone(phone);
  if (!cleaned) return [];
  return store.orders.filter(o => cleanPhone(o.phoneNumber) === cleaned);
}

// ═══════════════════════════════════════
// EXPRESS MIDDLEWARE
// ═══════════════════════════════════════
app.use(express.json({ limit: '50mb' }));
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});
app.use(express.static(path.join(__dirname, '..', 'dist')));

// ═══════════════════════════════════════
// API ROUTES
// ═══════════════════════════════════════

// Health / status
app.get('/api/bot/status', (req, res) => {
  res.json({
    active: !!bot,
    configured: !!BOT_TOKEN,
    botUsername: BOT_USERNAME,
    botLink: BOT_USERNAME !== 'unknown_bot' ? `https://t.me/${BOT_USERNAME}` : null,
    tgUsersCount: store.tgUsers.length,
    ordersCount: store.orders.filter(o => o.status === 'stored').length,
    serverTime: new Date().toISOString()
  });
});

// Get all telegram users
app.get('/api/bot/users', (req, res) => {
  res.json(store.tgUsers);
});

// Sync all data from frontend
app.post('/api/data/sync', (req, res) => {
  try {
    const incoming = req.body;
    if (incoming.users && incoming.users.length > 0) store.users = incoming.users;
    if (incoming.shelves) store.shelves = incoming.shelves;
    if (incoming.orders) store.orders = incoming.orders;
    if (incoming.history) store.history = incoming.history;
    if (incoming.ratings) store.ratings = incoming.ratings;
    if (incoming.notifications) store.notifications = incoming.notifications;
    if (incoming.settings) store.settings = incoming.settings;
    saveData();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Get all data (for frontend to load from server)
app.get('/api/data', (req, res) => {
  res.json({
    users: store.users,
    shelves: store.shelves,
    orders: store.orders,
    history: store.history,
    ratings: store.ratings,
    notifications: store.notifications,
    settings: store.settings
  });
});

// Notify about order arrival
app.post('/api/bot/notify', (req, res) => {
  const { type, phoneNumber, orderNumber, storageDeadline, employeeId } = req.body;

  if (type === 'arrival') {
    const tgUser = findTgUserByPhone(phoneNumber);
    if (tgUser && bot) {
      const deadline = new Date(storageDeadline).toLocaleDateString('ru-RU');
      bot.sendMessage(tgUser.chatId,
        `📦 <b>Ваш заказ прибыл!</b>\n\n` +
        `🔢 Номер заказа: <b>#${orderNumber}</b>\n` +
        `📅 Срок хранения до: <b>${deadline}</b>\n\n` +
        `Ждём вас в нашем ПВЗ YourBox! 🏪`,
        { parse_mode: 'HTML' }
      ).then(() => res.json({ ok: true, sent: true }))
       .catch(e => res.json({ ok: true, sent: false, error: e.message }));
    } else {
      res.json({ ok: true, sent: false, reason: 'user_not_registered' });
    }
  }
  else if (type === 'issued') {
    const tgUser = findTgUserByPhone(phoneNumber);
    if (tgUser && bot) {
      bot.sendMessage(tgUser.chatId,
        `✅ <b>Заказ выдан!</b>\n\n` +
        `🔢 Заказ: <b>#${orderNumber}</b>\n` +
        `📅 Дата: <b>${new Date().toLocaleDateString('ru-RU')}</b>\n\n` +
        `Спасибо за покупку! 🎉`,
        { parse_mode: 'HTML' }
      ).then(() => {
        // Send rating request
        return bot.sendMessage(tgUser.chatId,
          `⭐ <b>Оцените работу сотрудника ПВЗ</b>\n\nПоставьте оценку от 1 до 5:`,
          {
            parse_mode: 'HTML',
            reply_markup: {
              inline_keyboard: [[
                { text: '1 ⭐', callback_data: `rate|${orderNumber}|${employeeId}|1` },
                { text: '2 ⭐', callback_data: `rate|${orderNumber}|${employeeId}|2` },
                { text: '3 ⭐', callback_data: `rate|${orderNumber}|${employeeId}|3` },
                { text: '4 ⭐', callback_data: `rate|${orderNumber}|${employeeId}|4` },
                { text: '5 ⭐', callback_data: `rate|${orderNumber}|${employeeId}|5` },
              ]]
            }
          }
        );
      }).then(() => res.json({ ok: true, sent: true }))
        .catch(e => res.json({ ok: true, sent: false, error: e.message }));
    } else {
      res.json({ ok: true, sent: false, reason: 'user_not_registered' });
    }
  }
  else if (type === 'expiring') {
    const tgUser = findTgUserByPhone(phoneNumber);
    if (tgUser && bot) {
      const deadline = new Date(storageDeadline).toLocaleDateString('ru-RU');
      bot.sendMessage(tgUser.chatId,
        `⏰ <b>Срок хранения заказа истекает!</b>\n\n` +
        `🔢 Заказ: <b>#${orderNumber}</b>\n` +
        `📅 До: <b>${deadline}</b>\n\n` +
        `⚠️ Заберите заказ как можно скорее!`,
        { parse_mode: 'HTML' }
      ).then(() => res.json({ ok: true, sent: true }))
       .catch(e => res.json({ ok: true, sent: false, error: e.message }));
    } else {
      res.json({ ok: true, sent: false, reason: 'user_not_registered' });
    }
  }
  else {
    res.json({ ok: false, error: 'unknown type' });
  }
});

// Send custom message to a user by phone
app.post('/api/bot/send', (req, res) => {
  const { phoneNumber, text, chatId } = req.body;
  const targetChatId = chatId || (phoneNumber ? findTgUserByPhone(phoneNumber)?.chatId : null);
  if (!targetChatId || !bot) {
    return res.json({ ok: false, error: 'user not found or bot not running' });
  }
  bot.sendMessage(targetChatId, text, { parse_mode: 'HTML' })
    .then(() => res.json({ ok: true }))
    .catch(e => res.json({ ok: false, error: e.message }));
});

// Send voice message
app.post('/api/bot/send-voice', (req, res) => {
  const { phoneNumber, caption } = req.body;
  // Voice messages require multipart - simplified for text response
  const tgUser = findTgUserByPhone(phoneNumber);
  if (!tgUser || !bot) {
    return res.json({ ok: false, error: 'user not found' });
  }
  if (caption) {
    bot.sendMessage(tgUser.chatId, `📢 <b>Ответ от администрации ПВЗ:</b>\n\n${caption}`, { parse_mode: 'HTML' })
      .then(() => res.json({ ok: true }))
      .catch(e => res.json({ ok: false, error: e.message }));
  } else {
    res.json({ ok: false, error: 'no caption' });
  }
});

// Get ratings (for admin)
app.get('/api/ratings', (req, res) => {
  res.json(store.ratings);
});

// Catch-all: serve frontend
app.get(/.*/, (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
});

// ═══════════════════════════════════════
// TELEGRAM BOT
// ═══════════════════════════════════════
let bot = null;

try {
  bot = new TelegramBot(BOT_TOKEN, { polling: true });
  console.log('🤖 Telegram bot started with polling');
  bot.getMe()
    .then((me) => {
      BOT_USERNAME = me?.username || BOT_USERNAME;
      console.log(`🤖 Connected bot: @${BOT_USERNAME}`);
    })
    .catch((err) => console.error('⚠️ Failed to fetch bot username:', err.message));
} catch (e) {
  console.error('❌ Failed to start Telegram bot:', e.message);
}

if (bot) {
  // Handle polling errors
  bot.on('polling_error', (error) => {
    console.error('Bot polling error:', error.code, error.message);
  });

  // /start command
  bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId,
      '🏪 <b>Добро пожаловать в YourBox ПВЗ!</b>\n\n' +
      'Я бот пункта выдачи заказов YourBox.\n\n' +
      '📱 Для регистрации отправьте номер телефона кнопкой ниже или введите в формате: <code>+79001234567</code>\n\n' +
      '📦 После регистрации вы будете получать уведомления о ваших заказах.',
      {
        parse_mode: 'HTML',
        reply_markup: {
          keyboard: [
            [{ text: '📱 Отправить номер телефона', request_contact: true }],
            [{ text: '📦 Мои заказы' }]
          ],
          resize_keyboard: true,
          one_time_keyboard: false
        }
      }
    );
  });

  // Handle contact sharing
  bot.on('contact', (msg) => {
    const chatId = msg.chat.id;
    const phone = msg.contact.phone_number;
    const firstName = msg.from.first_name || '';
    const username = msg.from.username || '';

    // Register/update user
    const existIdx = store.tgUsers.findIndex(u => u.chatId === chatId);
    const tgUser = {
      chatId,
      phoneNumber: phone,
      firstName,
      username,
      registeredAt: new Date().toISOString()
    };
    if (existIdx >= 0) {
      store.tgUsers[existIdx] = tgUser;
    } else {
      store.tgUsers.push(tgUser);
    }
    saveData();

    // Check for existing orders
    const orders = getStoredOrdersByPhone(phone);

    let text = `✅ <b>Регистрация успешна!</b>\n\n📱 Номер: <code>${phone}</code>\n👤 Имя: ${firstName}\n\nТеперь вы будете получать уведомления о заказах.`;

    if (orders.length > 0) {
      text += '\n\n📦 <b>Ваши активные заказы:</b>\n';
      orders.forEach(o => {
        const deadline = new Date(o.storageDeadline).toLocaleDateString('ru-RU');
        text += `\n• Заказ <b>#${o.orderNumber}</b> — хранение до ${deadline}`;
      });
    }

    bot.sendMessage(chatId, text, {
      parse_mode: 'HTML',
      reply_markup: {
        keyboard: [
          [{ text: '📦 Мои заказы' }],
          [{ text: '📞 Изменить номер', request_contact: true }]
        ],
        resize_keyboard: true
      }
    });
  });

  // Handle text messages
  bot.on('message', (msg) => {
    if (!msg.text || msg.contact) return;
    if (msg.text === '/start') return; // handled by onText

    const chatId = msg.chat.id;
    const text = msg.text.trim();

    // Phone number input
    if (/^\+?\d{10,12}$/.test(text.replace(/[\s\-()]/g, ''))) {
      const phone = text.replace(/[\s\-()]/g, '');
      const existIdx = store.tgUsers.findIndex(u => u.chatId === chatId);
      const tgUser = {
        chatId,
        phoneNumber: phone,
        firstName: msg.from.first_name || '',
        username: msg.from.username || '',
        registeredAt: new Date().toISOString()
      };
      if (existIdx >= 0) store.tgUsers[existIdx] = tgUser;
      else store.tgUsers.push(tgUser);
      saveData();

      const orders = getStoredOrdersByPhone(phone);
      let reply = `✅ <b>Номер сохранён!</b>\n📱 <code>${phone}</code>\n\nВы будете получать уведомления.`;
      if (orders.length > 0) {
        reply += `\n\n📦 У вас ${orders.length} активных заказов.`;
      }

      bot.sendMessage(chatId, reply, {
        parse_mode: 'HTML',
        reply_markup: {
          keyboard: [
            [{ text: '📦 Мои заказы' }],
            [{ text: '📞 Изменить номер', request_contact: true }]
          ],
          resize_keyboard: true
        }
      });
      return;
    }

    // My orders
    if (text === '📦 Мои заказы') {
      const tgUser = store.tgUsers.find(u => u.chatId === chatId);
      if (!tgUser) {
        bot.sendMessage(chatId, '⚠️ Вы не зарегистрированы. Отправьте номер телефона для регистрации.', {
          parse_mode: 'HTML',
          reply_markup: {
            keyboard: [[{ text: '📱 Отправить номер телефона', request_contact: true }]],
            resize_keyboard: true
          }
        });
        return;
      }

      const orders = getStoredOrdersByPhone(tgUser.phoneNumber);
      if (orders.length === 0) {
        bot.sendMessage(chatId, '📭 У вас нет активных заказов на ПВЗ.', { parse_mode: 'HTML' });
      } else {
        let reply = '📦 <b>Ваши заказы на ПВЗ:</b>\n';
        orders.forEach(o => {
          const deadline = new Date(o.storageDeadline);
          const daysLeft = Math.ceil((deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
          const icon = daysLeft <= 1 ? '🔴' : daysLeft <= 3 ? '🟡' : '🟢';
          reply += `\n${icon} Заказ <b>#${o.orderNumber}</b>\n   📍 Ячейка: С${o.cell.shelfNumber}-Я${o.cell.cellNumber}\n   📅 До: ${deadline.toLocaleDateString('ru-RU')} (${daysLeft > 0 ? `${daysLeft} дн.` : 'истёк!'})\n`;
        });
        bot.sendMessage(chatId, reply, { parse_mode: 'HTML' });
      }
      return;
    }

    // All my orders (history)
    if (text === '📋 Все заказы' || text === '/history') {
      const tgUser = store.tgUsers.find(u => u.chatId === chatId);
      if (!tgUser) {
        bot.sendMessage(chatId, '⚠️ Сначала зарегистрируйтесь.', { parse_mode: 'HTML' });
        return;
      }
      const orders = getAllOrdersByPhone(tgUser.phoneNumber);
      if (orders.length === 0) {
        bot.sendMessage(chatId, '📭 Заказов не найдено.', { parse_mode: 'HTML' });
      } else {
        let reply = '📋 <b>Все ваши заказы:</b>\n';
        orders.forEach(o => {
          const status = o.status === 'issued' ? '✅ Выдан' : o.status === 'stored' ? '📦 На складе' : '❌ Изъят';
          reply += `\n${status} <b>#${o.orderNumber}</b>`;
          if (o.issuedAt) reply += ` (${new Date(o.issuedAt).toLocaleDateString('ru-RU')})`;
          reply += '\n';
        });
        bot.sendMessage(chatId, reply, { parse_mode: 'HTML' });
      }
      return;
    }

    // Check for pending review
    const pendingKey = String(chatId);
    if (store.pendingReviews && store.pendingReviews[pendingKey]) {
      const pending = store.pendingReviews[pendingKey];
      const tgUser = store.tgUsers.find(u => u.chatId === chatId);

      if (tgUser) {
        // Find and update rating with review text
        const reversedIdx = [...store.ratings].reverse().findIndex(r =>
          r.orderNumber === pending.orderNumber &&
          cleanPhone(r.phoneNumber) === cleanPhone(tgUser.phoneNumber)
        );
        if (reversedIdx >= 0) {
          const actualIdx = store.ratings.length - 1 - reversedIdx;
          store.ratings[actualIdx].review = text;
        }

        // If negative - add alert notification
        if (pending.rating <= 2) {
          store.notifications.push({
            id: Date.now().toString(),
            phoneNumber: tgUser.phoneNumber,
            type: 'rate',
            message: `⚠️ НЕГАТИВНЫЙ ОТЗЫВ! Оценка: ${pending.rating}/5. Отзыв: "${text}"`,
            orderNumber: pending.orderNumber,
            createdAt: new Date().toISOString()
          });
        }
      }

      delete store.pendingReviews[pendingKey];
      saveData();

      bot.sendMessage(chatId, '💬 <b>Спасибо за ваш отзыв!</b>\n\nМы обязательно учтём ваше мнение для улучшения работы ПВЗ. 🙏', { parse_mode: 'HTML' });
      return;
    }

    // Handle voice message text (if user sends voice review - we can't process it server-side easily, but handle text)
    // Unknown command
    bot.sendMessage(chatId,
      '🤖 Я не понял вашу команду.\n\nИспользуйте кнопки меню:\n📦 <b>Мои заказы</b> — активные заказы\n📋 <b>Все заказы</b> — история\n📱 Номер телефона — регистрация',
      { parse_mode: 'HTML' }
    );
  });

  // Handle callback queries (ratings)
  bot.on('callback_query', (query) => {
    const callbackData = query.data;
    const chatId = query.message.chat.id;

    if (callbackData && callbackData.startsWith('rate|')) {
      const parts = callbackData.split('|');
      // rate|orderNumber|employeeId|score
      if (parts.length >= 4) {
        const orderNumber = parts[1];
        const employeeId = parts[2];
        const rating = parseInt(parts[3]);

        const employee = store.users.find(u => u.id === employeeId);
        const tgUser = store.tgUsers.find(u => u.chatId === chatId);

        if (employee && tgUser) {
          const order = store.orders.find(o => o.orderNumber === orderNumber);

          // Save rating
          store.ratings.push({
            id: Date.now().toString() + Math.random().toString(36).slice(2),
            orderId: order ? order.id : '',
            orderNumber,
            employeeId,
            employeeName: employee.name,
            rating,
            phoneNumber: tgUser.phoneNumber,
            isNegative: rating <= 2,
            seen: false,
            createdAt: new Date().toISOString()
          });

          // Set pending review
          if (!store.pendingReviews) store.pendingReviews = {};
          store.pendingReviews[String(chatId)] = { orderNumber, employeeId, rating };
          saveData();

          bot.answerCallbackQuery(query.id, { text: `Спасибо! Оценка: ${rating} ⭐` });

          const stars = '⭐'.repeat(rating);
          bot.sendMessage(chatId,
            `${stars}\n\n<b>Спасибо за оценку!</b>\nВы поставили <b>${rating}</b>/5 сотруднику <b>${employee.name}</b>.\n\n💬 Хотите оставить отзыв о работе ПВЗ? Просто напишите его:`,
            { parse_mode: 'HTML' }
          );
        } else {
          bot.answerCallbackQuery(query.id, { text: 'Ошибка: данные не найдены' });
        }
      }
    } else {
      bot.answerCallbackQuery(query.id);
    }
  });

  // Handle voice messages (reviews)
  bot.on('voice', (msg) => {
    const chatId = msg.chat.id;
    const pendingKey = String(chatId);

    if (store.pendingReviews && store.pendingReviews[pendingKey]) {
      const pending = store.pendingReviews[pendingKey];
      const tgUser = store.tgUsers.find(u => u.chatId === chatId);

      if (tgUser) {
        // Save voice review reference
        const reversedIdx = [...store.ratings].reverse().findIndex(r =>
          r.orderNumber === pending.orderNumber &&
          cleanPhone(r.phoneNumber) === cleanPhone(tgUser.phoneNumber)
        );
        if (reversedIdx >= 0) {
          const actualIdx = store.ratings.length - 1 - reversedIdx;
          store.ratings[actualIdx].review = '[Голосовой отзыв]';
          store.ratings[actualIdx].voiceFileId = msg.voice.file_id;
        }

        if (pending.rating <= 2) {
          store.notifications.push({
            id: Date.now().toString(),
            phoneNumber: tgUser.phoneNumber,
            type: 'rate',
            message: `⚠️ НЕГАТИВНЫЙ ОТЗЫВ (голосовой)! Оценка: ${pending.rating}/5`,
            orderNumber: pending.orderNumber,
            createdAt: new Date().toISOString()
          });
        }
      }

      delete store.pendingReviews[pendingKey];
      saveData();

      bot.sendMessage(chatId, '🎤 <b>Спасибо за голосовой отзыв!</b>\nМы обязательно прослушаем его. 🙏', { parse_mode: 'HTML' });
    } else {
      bot.sendMessage(chatId, '🤖 Отправьте голосовое сообщение после оценки заказа.', { parse_mode: 'HTML' });
    }
  });
}

// ═══════════════════════════════════════
// PERIODIC TASKS
// ═══════════════════════════════════════

// Check for expiring orders every 30 minutes
setInterval(() => {
  if (!bot) return;

  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);

  store.orders.filter(o => o.status === 'stored').forEach(o => {
    const deadline = new Date(o.storageDeadline);
    if (deadline <= tomorrow && deadline >= now) {
      // Check if already notified
      const alreadyNotified = store.notifications.some(
        n => n.orderNumber === o.orderNumber && n.type === 'expiring'
      );
      if (!alreadyNotified) {
        const tgUser = findTgUserByPhone(o.phoneNumber);
        if (tgUser) {
          bot.sendMessage(tgUser.chatId,
            `⏰ <b>Срок хранения заказа истекает!</b>\n\n` +
            `🔢 Заказ: <b>#${o.orderNumber}</b>\n` +
            `📅 До: <b>${deadline.toLocaleDateString('ru-RU')}</b>\n\n` +
            `⚠️ Пожалуйста, заберите заказ как можно скорее!`,
            { parse_mode: 'HTML' }
          ).catch(e => console.error('Expiring notification error:', e.message));
        }

        store.notifications.push({
          id: Date.now().toString() + Math.random().toString(36).slice(2),
          phoneNumber: o.phoneNumber,
          type: 'expiring',
          message: `Срок хранения заказа ${o.orderNumber} истекает!`,
          orderNumber: o.orderNumber,
          createdAt: now.toISOString()
        });
        saveData();
      }
    }
  });

  console.log(`[${now.toLocaleString('ru-RU')}] Expiring orders check completed`);
}, 30 * 60 * 1000); // 30 minutes

// Auto-save every 5 minutes
setInterval(() => {
  saveData();
}, 5 * 60 * 1000);

// ═══════════════════════════════════════
// START SERVER
// ═══════════════════════════════════════
app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════╗');
  console.log('║       🏪 YourBox ПВЗ Server             ║');
  console.log('╠══════════════════════════════════════════╣');
  console.log(`║  🌐 Web:  http://localhost:${PORT}          ║`);
  console.log(`║  🤖 Bot:  @${BOT_USERNAME.padEnd(29)}║`);
  console.log(`║  📦 Orders: ${String(store.orders.filter(o => o.status === 'stored').length).padEnd(27)}║`);
  console.log(`║  👥 TG Users: ${String(store.tgUsers.length).padEnd(25)}║`);
  console.log('╚══════════════════════════════════════════╝');
  console.log('');
});
