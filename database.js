const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
require('dotenv').config();

async function initDatabase() {
  // Открываем или создаем файл базы данных из .env
  const db = await open({
    filename: process.env.DB_FILE || './database.sqlite',
    driver: sqlite3.Database
  });

  // Включаем поддержку внешних ключей (связей между таблицами)
  await db.exec('PRAGMA foreign_keys = ON;');

  // 1. Создание таблицы категорий (Справочник)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT
    );
  `);

  // 2. Создание таблицы товаров (Основная сущность со связью FOREIGN KEY)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      price REAL NOT NULL CHECK(price >= 0),
      stock INTEGER DEFAULT 0,
      category_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
    );
  `);

  // Проверяем, есть ли уже данные в базе
  const countRow = await db.get('SELECT COUNT(*) as count FROM products');
  
  // Если база пустая — заполняем начальным набором из 10 тестовых записей
  if (countRow.count === 0) {
    console.log('База данных пуста. Заполняем тестовыми данными...');

    await db.run(`
      INSERT INTO categories (name, description) VALUES 
      ('Видеокарты', 'Графические ускорители для игр и рендеринга'),
      ('Процессоры', 'Центральные процессоры Intel и AMD'),
      ('Оперативная память', 'Модули памяти DDR4 и DDR5'),
      ('Накопители SSD', 'Скоростные твердотельные накопители NVMe')
    `);

    const initialProducts = [
      ['NVIDIA GeForce RTX 4060 8GB', 165000, 12, 1],
      ['NVIDIA GeForce RTX 4070 Super 12GB', 340000, 5, 1],
      ['AMD Radeon RX 7700 XT 12GB', 245000, 7, 1],
      ['AMD Ryzen 5 7500F OEM', 85000, 20, 2],
      ['AMD Ryzen 7 7800X3D', 210000, 4, 2],
      ['Intel Core i5-13400F', 98000, 15, 2],
      ['Kingston Fury Beast 32GB (2x16) DDR5', 62000, 18, 3],
      ['Corsair Vengeance 16GB (2x8) DDR4', 28000, 25, 3],
      ['Samsung 980 PRO 1TB NVMe M.2', 54000, 14, 4],
      ['Kingston NV2 1TB NVMe M.2', 33000, 30, 4]
    ];

    const stmt = await db.prepare(
      'INSERT INTO products (title, price, stock, category_id) VALUES (?, ?, ?, ?)'
    );

    for (const item of initialProducts) {
      await stmt.run(item);
    }
    await stmt.finalize();

    console.log('Успешно добавлено 4 категории и 10 тестовых товаров!');
  }

  return db;
}

module.exports = initDatabase;