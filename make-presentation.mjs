import pptxgen from "pptxgenjs";

const pptx = new pptxgen();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "YourBox";
pptx.company = "YourBox PVZ";
pptx.subject = "Презентация проекта ПВЗ";
pptx.title = "YourBox - Система учета ПВЗ";

const colors = {
  bg: "0B1020",
  panel: "121A2D",
  text: "E8EEFF",
  muted: "9CA9D3",
  accent: "5DA8FF",
  ok: "5FD18B",
};

function addHeader(slide, title, subtitle = "") {
  slide.background = { color: colors.bg };
  slide.addText(title, {
    x: 0.6,
    y: 0.3,
    w: 12,
    h: 0.6,
    color: colors.text,
    fontSize: 30,
    bold: true,
  });
  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.6,
      y: 0.95,
      w: 12,
      h: 0.3,
      color: colors.muted,
      fontSize: 14,
    });
  }
}

function addBullets(slide, items) {
  let y = 1.4;
  items.forEach((line) => {
    slide.addText(`• ${line}`, {
      x: 0.9,
      y,
      w: 6.6,
      h: 0.45,
      color: colors.text,
      fontSize: 18,
    });
    y += 0.52;
  });
}

function addShotBox(slide, title = "Скриншот") {
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 7.8,
    y: 1.35,
    w: 5.1,
    h: 5.4,
    radius: 0.12,
    fill: { color: colors.panel, transparency: 0 },
    line: { color: colors.accent, pt: 1.2 },
  });
  slide.addText(title, {
    x: 8.1,
    y: 1.55,
    w: 4.6,
    h: 0.45,
    color: colors.accent,
    fontSize: 15,
    bold: true,
  });
  slide.addText("Вставьте сюда свой скрин", {
    x: 8.1,
    y: 3.6,
    w: 4.6,
    h: 0.45,
    color: colors.muted,
    fontSize: 13,
    align: "center",
  });
}

{
  const s = pptx.addSlide();
  addHeader(s, "YourBox: Система автоматизации ПВЗ", "Учет заказов, склад, бот, отчеты");
  s.addText("Подготовил: __________________", {
    x: 0.9,
    y: 2.2,
    w: 6,
    h: 0.4,
    color: colors.text,
    fontSize: 20,
  });
  s.addText("Год: 2026", {
    x: 0.9,
    y: 2.7,
    w: 3,
    h: 0.4,
    color: colors.muted,
    fontSize: 16,
  });
  addShotBox(s, "Логотип / Главный экран");
}

{
  const s = pptx.addSlide();
  addHeader(s, "1. Где писали код", "Технологический стек проекта");
  addBullets(s, [
    "Frontend: React + Vite + TypeScript + Tailwind CSS",
    "Backend: Node.js + Express (папка server)",
    "Интеграция: Telegram Bot API",
    "Инструменты: VS Code, npm, bat-скрипты",
  ]);
  addShotBox(s, "Скрин: корень проекта");
}

{
  const s = pptx.addSlide();
  addHeader(s, "2. Какая база данных", "Выбран подход с файловым хранилищем");
  addBullets(s, [
    "Основное хранение: data.json (сервер)",
    "Оперативные данные UI: localStorage",
    "Плюс: быстрое развертывание без отдельной СУБД",
    "Минус: ограниченная масштабируемость",
    "Дальше можно перейти на PostgreSQL",
  ]);
  addShotBox(s, "Скрин: data.json");
}

{
  const s = pptx.addSlide();
  addHeader(s, "3. Какой код использовали", "Ключевые части реализации");
  addBullets(s, [
    "Компонентный UI в src/pages/*.tsx",
    "Store c бизнес-логикой склада и заказов",
    "REST API между фронтом и сервером",
    "Серверные обработчики Telegram-событий",
  ]);
  addShotBox(s, "Скрин: App.tsx / server/index.cjs");
}

{
  const s = pptx.addSlide();
  addHeader(s, "4. Структура базы данных", "Основные сущности");
  addBullets(s, [
    "users: сотрудники и администраторы",
    "warehouse: стеллажи и ячейки",
    "orders: номер, телефон, срок, статус",
    "operations: принят, выдан, изъят",
    "ratings/reviews: оценки и отзывы клиентов",
    "telegramUsers: phone -> chatId",
  ]);
  addShotBox(s, "Схема связей сущностей");
}

{
  const s = pptx.addSlide();
  addHeader(s, "5. Как разрабатывали структуру", "Подход по этапам");
  addBullets(s, [
    "Сначала описали роли и сценарии ПВЗ",
    "Построили цикл: приемка -> хранение -> выдача",
    "Добавили отчеты и контроль сроков хранения",
    "Интегрировали Telegram-бота и обратную связь",
    "Автоматизировали запуск через start-all.bat",
  ]);
  addShotBox(s, "Скрин: roadmap / задачи");
}

{
  const s = pptx.addSlide();
  addHeader(s, "6. Особенности приложения", "Что выделяет решение");
  addBullets(s, [
    "Ручная и автоматическая приемка заказов",
    "Проверка свободных ячеек и предупреждения",
    "Поддержка небольших заказов в одной ячейке",
    "Выдача по номеру телефона + документ",
    "Отчеты по просрочке, операциям и сотрудникам",
  ]);
  addShotBox(s, "Скрин: страницы Reception/Reports");
}

{
  const s = pptx.addSlide();
  addHeader(s, "7. Telegram-бот", "Интеграция с @Your_boxes_pvz_bot");
  addBullets(s, [
    "Регистрация клиента по номеру телефона",
    "Уведомление о прибытии заказа",
    "Уведомление за 1 день до конца хранения",
    "Уведомление о выдаче и запрос оценки",
    "Передача отзывов в админ-панель",
  ]);
  addShotBox(s, "Скрин: BotPage + чат бота");
}

{
  const s = pptx.addSlide();
  addHeader(s, "8. Интересные решения", "Практические инженерные находки");
  addBullets(s, [
    "start-all.bat запускает backend и frontend в 1 клик",
    "Автосоздание .env из .env.example",
    "Серверная работа бота 24/7",
    "Fallback механизмы для отображения QR и username",
    "Массовое изъятие просроченных заказов",
  ]);
  addShotBox(s, "Скрин: start-all.bat / .env.example");
}

{
  const s = pptx.addSlide();
  addHeader(s, "9. Демонстрация", "Сценарий показа на защите");
  addBullets(s, [
    "1) Запуск start-all.bat",
    "2) Вход администратором",
    "3) Приемка нового заказа",
    "4) Уведомление в Telegram",
    "5) Выдача заказа + оценка клиента",
  ]);
  addShotBox(s, "Скрины шагов демонстрации");
}

{
  const s = pptx.addSlide();
  addHeader(s, "10. Итоги", "Результат проекта");
  addBullets(s, [
    "Реализована рабочая учетная система ПВЗ",
    "Автоматизированы уведомления клиентов через Telegram",
    "Сделаны отчеты для операционной аналитики",
    "Проект легко переносится на другой ПК",
    "Следующий шаг: PostgreSQL + облачный деплой",
  ]);
  s.addShape(pptx.ShapeType.roundRect, {
    x: 7.8,
    y: 2.2,
    w: 5.1,
    h: 2.8,
    radius: 0.12,
    fill: { color: colors.panel },
    line: { color: colors.ok, pt: 1.2 },
  });
  s.addText("Спасибо за внимание", {
    x: 8.2,
    y: 3.25,
    w: 4.3,
    h: 0.6,
    color: colors.ok,
    fontSize: 24,
    bold: true,
    align: "center",
  });
}

await pptx.writeFile({ fileName: "YourBox_Presentation.pptx" });
console.log("✅ Создан файл: YourBox_Presentation.pptx");