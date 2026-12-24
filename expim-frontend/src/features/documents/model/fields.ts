export const errors: Record<string, string> = {
  "Reservation exhausted": "Резерв исчерпан. Обновите список.",
  "Insufficient stock":
    "Недостаточно товара на складе. Проверьте количество, резервы и дату продажи.",
  "Closed period": "Этот период закрыт для изменений.",
  "Stock unavailable": "Склад недоступен для этой операции.",
  "Unknown listing or warehouse": "Карточка не связана с выбранным складом.",
  "Invalid expense account": "Статья расходов недоступна.",
};

export const charges = [
  ["5200", "Комиссия"],
  ["5300", "Логистика"],
  ["5400", "Реклама"],
];
