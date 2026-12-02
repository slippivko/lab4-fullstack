const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const initDatabase = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Настройка CORS-политики для работы с клиентскими запросами
app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Парсинг входящего JSON в теле запроса
app.use(express.json());

// Подключаем папку public для визуальной демонстрации работы API
app.use(express.static(path.join(__dirname, 'public')));

let db;

// ==================== REST API ЭНДПОИНТЫ ====================

// Вспомогательный эндпоинт: получить все категории
app.get('/api/categories', async (req, res) => {
  try {
    const categories = await db.all('SELECT * FROM categories');
    res.status(200).json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка сервера при получении категорий' });
  }
});

// 1. Получение списка всех записей (GET) с объединением (JOIN) названия категории
app.get('/api/products', async (req, res) => {
  try {
    const products = await db.all(`
      SELECT 
        products.id, 
        products.title, 
        products.price, 
        products.stock, 
        products.category_id,
        categories.name AS category_name,
        products.created_at
      FROM products
      LEFT JOIN categories ON products.category_id = categories.id
      ORDER BY products.id DESC
    `);
    res.status(200).json(products);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении списка товаров', details: error.message });
  }
});

// 2. Получение отдельной записи по ID (GET)
app.get('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const product = await db.get(`
      SELECT 
        products.id, 
        products.title, 
        products.price, 
        products.stock, 
        products.category_id,
        categories.name AS category_name,
        products.created_at
      FROM products
      LEFT JOIN categories ON products.category_id = categories.id
      WHERE products.id = ?
    `, [id]);

    if (!product) {
      return res.status(404).json({ error: `Товар с ID ${id} не найден` });
    }

    res.status(200).json(product);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении товара', details: error.message });
  }
});

// 3. Создание новой записи (POST)
app.post('/api/products', async (req, res) => {
  try {
    const { title, price, stock, category_id } = req.body;

    // Валидация обязательных полей
    if (!title || price === undefined || !category_id) {
      return res.status(400).json({ 
        error: 'Некорректные данные. Обязательные поля: title, price, category_id' 
      });
    }

    if (Number(price) < 0) {
      return res.status(400).json({ error: 'Цена не может быть отрицательной' });
    }

    // Проверка существования категории
    const categoryExists = await db.get('SELECT id FROM categories WHERE id = ?', [category_id]);
    if (!categoryExists) {
      return res.status(400).json({ error: `Категория с ID ${category_id} не существует` });
    }

    const result = await db.run(
      'INSERT INTO products (title, price, stock, category_id) VALUES (?, ?, ?, ?)',
      [title.trim(), Number(price), Number(stock) || 0, Number(category_id)]
    );

    const newProduct = await db.get('SELECT * FROM products WHERE id = ?', [result.lastID]);
    res.status(201).json({
      message: 'Запись успешно создана',
      data: newProduct
    });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при создании записи', details: error.message });
  }
});

// 4. Удаление записи по ID (DELETE)
app.delete('/api/products/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await db.get('SELECT * FROM products WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ error: `Товар с ID ${id} не найден` });
    }

    await db.run('DELETE FROM products WHERE id = ?', [id]);
    res.status(200).json({ 
      message: `Товар "${existing.title}" (ID: ${id}) успешно удален` 
    });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при удалении записи', details: error.message });
  }
});

// Запуск сервера после инициализации БД
initDatabase()
  .then((databaseInstance) => {
    db = databaseInstance;
    app.listen(PORT, () => {
      console.log(`===============================================`);
      console.log(`Сервер запущен: http://localhost:${PORT}`);
      console.log(`REST API доступно: http://localhost:${PORT}/api/products`);
      console.log(`===============================================`);
    });
  })
  .catch((err) => {
    console.error('Критическая ошибка инициализации БД:', err);
  });