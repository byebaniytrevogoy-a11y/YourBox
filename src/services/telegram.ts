const BOT_TOKEN = '8101546797:AAHlkSPr6Pe4PF6y6dLnCapJ_zthLZMXktw';
const BOT_USERNAME = 'Your_boxes_pvz_bot';
const API_BASE = `https://api.telegram.org/bot${BOT_TOKEN}`;

export interface TelegramUser {
  chatId: number;
  phoneNumber: string;
  firstName?: string;
  username?: string;
  registeredAt: string;
}

// Storage helpers
const getTgUsers = (): TelegramUser[] => {
  try { return JSON.parse(localStorage.getItem('tg_users') || '[]'); } catch { return []; }
};
const setTgUsers = (users: TelegramUser[]) => localStorage.setItem('tg_users', JSON.stringify(users));

export function registerTelegramUser(chatId: number, phoneNumber: string, firstName?: string, username?: string) {
  const users = getTgUsers();
  const existing = users.findIndex(u => u.chatId === chatId);
  const user: TelegramUser = { chatId, phoneNumber, firstName, username, registeredAt: new Date().toISOString() };
  if (existing >= 0) {
    users[existing] = user;
  } else {
    users.push(user);
  }
  setTgUsers(users);
  return user;
}

export function getTelegramUserByPhone(phone: string): TelegramUser | undefined {
  const cleaned = phone.replace(/\D/g, '').slice(-10);
  return getTgUsers().find(u => u.phoneNumber.replace(/\D/g, '').slice(-10) === cleaned);
}

export function getAllTelegramUsers(): TelegramUser[] {
  return getTgUsers();
}

export function removeTelegramUser(chatId: number) {
  setTgUsers(getTgUsers().filter(u => u.chatId !== chatId));
}

export function getBotUsername(): string {
  return BOT_USERNAME;
}

// Telegram Bot API calls
export async function sendMessage(chatId: number, text: string, replyMarkup?: any): Promise<boolean> {
  try {
    const body: any = {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
    };
    if (replyMarkup) body.reply_markup = JSON.stringify(replyMarkup);
    
    const res = await fetch(`${API_BASE}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    console.log('sendMessage result:', data);
    return data.ok === true;
  } catch (e) {
    console.error('Telegram sendMessage error:', e);
    return false;
  }
}

export async function sendVoiceMessage(chatId: number, audioBlob: Blob, caption?: string): Promise<boolean> {
  try {
    const formData = new FormData();
    formData.append('chat_id', String(chatId));
    formData.append('voice', audioBlob, 'voice.ogg');
    if (caption) formData.append('caption', caption);

    const res = await fetch(`${API_BASE}/sendVoice`, {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    return data.ok === true;
  } catch (e) {
    console.error('Telegram sendVoice error:', e);
    return false;
  }
}

export async function getBotInfo(): Promise<{ username: string; first_name: string } | null> {
  try {
    const res = await fetch(`${API_BASE}/getMe`);
    const data = await res.json();
    if (data.ok) return data.result;
    return null;
  } catch {
    return null;
  }
}

// Poll for updates (for receiving messages from users)
let lastUpdateId = 0;
let pollingActive = false;
let pollingInterval: ReturnType<typeof setInterval> | null = null;

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    from: { id: number; first_name: string; username?: string };
    chat: { id: number };
    text?: string;
    contact?: { phone_number: string; first_name: string; user_id: number };
    voice?: { file_id: string; duration: number };
  };
  callback_query?: {
    id: string;
    from: { id: number; first_name: string; username?: string };
    message?: { chat: { id: number }; message_id: number };
    data: string;
  };
}

async function getUpdates(): Promise<TelegramUpdate[]> {
  try {
    const res = await fetch(`${API_BASE}/getUpdates?offset=${lastUpdateId + 1}&timeout=1&allowed_updates=["message","callback_query"]`);
    const data = await res.json();
    if (data.ok && data.result.length > 0) {
      lastUpdateId = data.result[data.result.length - 1].update_id;
      return data.result;
    }
    return [];
  } catch {
    return [];
  }
}

async function answerCallbackQuery(callbackQueryId: string, text?: string) {
  try {
    await fetch(`${API_BASE}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callback_query_id: callbackQueryId, text }),
    });
  } catch { /* ignore */ }
}

// Process incoming updates
type UpdateHandler = (update: TelegramUpdate) => void;
let updateHandlers: UpdateHandler[] = [];

export function onTelegramUpdate(handler: UpdateHandler) {
  updateHandlers.push(handler);
  return () => { updateHandlers = updateHandlers.filter(h => h !== handler); };
}

async function processUpdates() {
  const updates = await getUpdates();
  for (const update of updates) {
    // Handle /start command
    if (update.message?.text === '/start') {
      await sendMessage(update.message.chat.id,
        '🏪 <b>Добро пожаловать в YourBox ПВЗ!</b>\n\n' +
        'Я бот пункта выдачи заказов YourBox.\n\n' +
        '📱 Для регистрации отправьте свой номер телефона кнопкой ниже или введите его в формате: <code>+79001234567</code>\n\n' +
        '📦 После регистрации вы будете получать уведомления о ваших заказах.',
        {
          keyboard: [[{ text: '📱 Отправить номер телефона', request_contact: true }], [{ text: '📦 Мои заказы' }]],
          resize_keyboard: true,
          one_time_keyboard: false,
        }
      );
    }
    // Handle contact sharing
    else if (update.message?.contact) {
      const phone = update.message.contact.phone_number;
      const chatId = update.message.chat.id;
      const firstName = update.message.from.first_name;
      const username = update.message.from.username;
      registerTelegramUser(chatId, phone, firstName, username);

      // Check for existing orders
      const { getStoredOrdersByPhone } = await import('../store');
      const orders = getStoredOrdersByPhone(phone);
      
      let text = `✅ <b>Регистрация успешна!</b>\n\n📱 Номер: <code>${phone}</code>\n👤 Имя: ${firstName}\n\nТеперь вы будете получать уведомления о заказах.`;
      
      if (orders.length > 0) {
        text += '\n\n📦 <b>Ваши активные заказы:</b>\n';
        orders.forEach(o => {
          text += `\n• Заказ <b>#${o.orderNumber}</b> — хранение до ${new Date(o.storageDeadline).toLocaleDateString('ru-RU')}`;
        });
      }

      await sendMessage(chatId, text, {
        keyboard: [
          [{ text: '📦 Мои заказы' }],
          [{ text: '📞 Изменить номер', request_contact: true }],
        ],
        resize_keyboard: true,
      });
    }
    // Handle phone number as text
    else if (update.message?.text && /^\+?\d{10,12}$/.test(update.message.text.replace(/[\s\-()]/g, ''))) {
      const phone = update.message.text.replace(/[\s\-()]/g, '');
      const chatId = update.message.chat.id;
      registerTelegramUser(chatId, phone, update.message.from.first_name, update.message.from.username);
      
      await sendMessage(chatId,
        `✅ <b>Номер телефона сохранён!</b>\n📱 ${phone}\n\nВы будете получать уведомления о заказах.`,
        {
          keyboard: [
            [{ text: '📦 Мои заказы' }],
            [{ text: '📞 Изменить номер', request_contact: true }],
          ],
          resize_keyboard: true,
        }
      );
    }
    // Handle "My orders" button
    else if (update.message?.text === '📦 Мои заказы') {
      const chatId = update.message.chat.id;
      const tgUser = getTgUsers().find(u => u.chatId === chatId);
      
      if (!tgUser) {
        await sendMessage(chatId, '⚠️ Вы не зарегистрированы. Отправьте свой номер телефона для регистрации.', {
          keyboard: [[{ text: '📱 Отправить номер телефона', request_contact: true }]],
          resize_keyboard: true,
        });
      } else {
        const { getStoredOrdersByPhone } = await import('../store');
        const orders = getStoredOrdersByPhone(tgUser.phoneNumber);
        
        if (orders.length === 0) {
          await sendMessage(chatId, '📭 У вас нет активных заказов на ПВЗ.');
        } else {
          let text = '📦 <b>Ваши заказы на ПВЗ:</b>\n';
          orders.forEach(o => {
            const deadline = new Date(o.storageDeadline);
            const daysLeft = Math.ceil((deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
            const status = daysLeft <= 1 ? '🔴' : daysLeft <= 3 ? '🟡' : '🟢';
            text += `\n${status} Заказ <b>#${o.orderNumber}</b>\n   📍 Ячейка: С${o.cell.shelfNumber}-Я${o.cell.cellNumber}\n   📅 Хранение до: ${deadline.toLocaleDateString('ru-RU')} (${daysLeft > 0 ? `осталось ${daysLeft} дн.` : 'срок истёк!'})\n`;
          });
          await sendMessage(chatId, text);
        }
      }
    }
    // Handle callback queries (ratings)
    else if (update.callback_query) {
      const data = update.callback_query.data;
      const chatId = update.callback_query.message?.chat.id;
      
      if (chatId && data.startsWith('rate|')) {
        const parts = data.split('|');
        // rate|ORDER|EMPID|SCORE
        if (parts.length >= 4) {
          const orderNumber = parts[1];
          const employeeId = parts[2];
          const rating = parseInt(parts[3]);
          
          const { addRating, getUser, getOrders } = await import('../store');
          const employee = getUser(employeeId);
          const order = getOrders().find(o => o.orderNumber === orderNumber);
          const tgUser = getTgUsers().find(u => u.chatId === chatId);
          
          if (employee && order && tgUser) {
            addRating({
              orderId: order.id,
              orderNumber,
              employeeId,
              employeeName: employee.name,
              rating,
              phoneNumber: tgUser.phoneNumber,
            });
            
            await answerCallbackQuery(update.callback_query.id, `Спасибо! Оценка: ${rating} ⭐`);
            
            const stars = '⭐'.repeat(rating);
            await sendMessage(chatId,
              `${stars}\n\n<b>Спасибо за оценку!</b>\nВы поставили <b>${rating}</b> из 5 сотруднику <b>${employee.name}</b>.\n\n💬 Хотите оставить отзыв о работе ПВЗ? Просто напишите его в ответном сообщении.`
            );

            // Save pending review state
            const pendingReviews = JSON.parse(localStorage.getItem('tg_pending_reviews') || '{}');
            pendingReviews[String(chatId)] = { orderNumber, employeeId, rating };
            localStorage.setItem('tg_pending_reviews', JSON.stringify(pendingReviews));
          }
        }
      }
      
      if (!data.startsWith('rate|')) {
        await answerCallbackQuery(update.callback_query.id);
      }
    }
    // Handle text messages (possibly reviews)
    else if (update.message?.text && update.message.text !== '/start') {
      const chatId = update.message.chat.id;
      const pendingReviews = JSON.parse(localStorage.getItem('tg_pending_reviews') || '{}');
      const pending = pendingReviews[String(chatId)];
      
      if (pending) {
        const { getRatings } = await import('../store');
        const tgUser = getTgUsers().find(u => u.chatId === chatId);
        
        // Update the last rating with review text
        if (tgUser) {
          const ratings = getRatings();
          const lastRating = [...ratings].reverse().find(r => 
            r.orderNumber === pending.orderNumber && 
            r.phoneNumber === tgUser.phoneNumber
          );
          
          if (lastRating) {
            const allRatings = getRatings();
            const idx = allRatings.findIndex(r => r.id === lastRating.id);
            if (idx >= 0) {
              allRatings[idx] = { ...allRatings[idx], review: update.message.text };
              localStorage.setItem('ratings', JSON.stringify(allRatings));
            }
          }
        }
        
        delete pendingReviews[String(chatId)];
        localStorage.setItem('tg_pending_reviews', JSON.stringify(pendingReviews));
        
        await sendMessage(chatId, '💬 <b>Спасибо за ваш отзыв!</b>\n\nМы обязательно учтём ваше мнение для улучшения работы ПВЗ. 🙏');

        // If negative - notify
        if (pending.rating <= 2) {
          const { addNotificationEntry } = await import('../store');
          addNotificationEntry({
            phoneNumber: tgUser?.phoneNumber || '',
            type: 'rate',
            message: `⚠️ НЕГАТИВНЫЙ ОТЗЫВ! Оценка: ${pending.rating}/5. Отзыв: "${update.message.text}"`,
            orderNumber: pending.orderNumber,
          });
        }
      } else {
        await sendMessage(chatId,
          '🤖 Я не понял вашу команду.\n\nИспользуйте кнопки меню или отправьте:\n📦 <b>Мои заказы</b> — для просмотра заказов\n📱 Номер телефона — для регистрации'
        );
      }
    }

    // Notify all handlers
    for (const handler of updateHandlers) {
      try { handler(update); } catch { /* ignore */ }
    }
  }
}

export function startPolling() {
  if (pollingActive) return;
  pollingActive = true;
  // Initialize lastUpdateId
  const stored = localStorage.getItem('tg_last_update_id');
  if (stored) lastUpdateId = parseInt(stored);
  
  pollingInterval = setInterval(async () => {
    await processUpdates();
    localStorage.setItem('tg_last_update_id', String(lastUpdateId));
  }, 3000);
  
  // Immediate first poll
  processUpdates().then(() => {
    localStorage.setItem('tg_last_update_id', String(lastUpdateId));
  });
}

export function stopPolling() {
  pollingActive = false;
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }
}

export function isPollingActive(): boolean {
  return pollingActive;
}

// Notification senders - used by the store when events happen
export async function notifyOrderArrived(phoneNumber: string, orderNumber: string, storageDeadline: string) {
  const user = getTelegramUserByPhone(phoneNumber);
  if (!user) return false;
  
  const deadline = new Date(storageDeadline).toLocaleDateString('ru-RU');
  return sendMessage(user.chatId,
    `📦 <b>Ваш заказ прибыл!</b>\n\n` +
    `🔢 Номер заказа: <b>#${orderNumber}</b>\n` +
    `📅 Срок хранения до: <b>${deadline}</b>\n\n` +
    `Ждём вас в нашем ПВЗ YourBox! 🏪`
  );
}

export async function notifyOrderExpiring(phoneNumber: string, orderNumber: string, storageDeadline: string) {
  const user = getTelegramUserByPhone(phoneNumber);
  if (!user) return false;
  
  const deadline = new Date(storageDeadline).toLocaleDateString('ru-RU');
  return sendMessage(user.chatId,
    `⏰ <b>Срок хранения заказа истекает!</b>\n\n` +
    `🔢 Заказ: <b>#${orderNumber}</b>\n` +
    `📅 Хранение до: <b>${deadline}</b>\n\n` +
    `⚠️ Пожалуйста, заберите ваш заказ как можно скорее!`
  );
}

export async function notifyOrderIssued(phoneNumber: string, orderNumber: string, employeeId: string) {
  const user = getTelegramUserByPhone(phoneNumber);
  if (!user) return false;
  
  const sent = await sendMessage(user.chatId,
    `✅ <b>Заказ выдан!</b>\n\n` +
    `🔢 Заказ: <b>#${orderNumber}</b>\n` +
    `📅 Дата выдачи: <b>${new Date().toLocaleDateString('ru-RU')}</b>\n\n` +
    `Спасибо за покупку! 🎉`
  );

  if (sent) {
    // Send rating request
    await sendMessage(user.chatId,
      `⭐ <b>Оцените работу сотрудника ПВЗ</b>\n\nПожалуйста, поставьте оценку от 1 до 5:`,
      {
        inline_keyboard: [
          [
            { text: '1 ⭐', callback_data: `rate|${orderNumber}|${employeeId}|1` },
            { text: '2 ⭐', callback_data: `rate|${orderNumber}|${employeeId}|2` },
            { text: '3 ⭐', callback_data: `rate|${orderNumber}|${employeeId}|3` },
            { text: '4 ⭐', callback_data: `rate|${orderNumber}|${employeeId}|4` },
            { text: '5 ⭐', callback_data: `rate|${orderNumber}|${employeeId}|5` },
          ]
        ]
      }
    );
  }

  return sent;
}

export async function sendAdminVoiceResponse(phoneNumber: string, audioBlob: Blob, textTranscription: string) {
  const user = getTelegramUserByPhone(phoneNumber);
  if (!user) return false;

  await sendMessage(user.chatId,
    `📢 <b>Ответ от администрации ПВЗ:</b>\n\n${textTranscription}`
  );
  
  return sendVoiceMessage(user.chatId, audioBlob, 'Голосовой ответ от администрации ПВЗ');
}

export { BOT_TOKEN, BOT_USERNAME };
