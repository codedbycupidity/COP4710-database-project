const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Database connection config - update these with your MySQL credentials
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'omgmcrose',
  database: 'online_retail',
  port: 3306
};

let pool;

async function initDB() {
  pool = mysql.createPool(dbConfig);
  console.log('Connected to MySQL database');
}

// ─── CUSTOMERS ───

app.get('/api/customers', async (req, res) => {
  try {
    const { search } = req.query;
    let query = 'SELECT * FROM Customers';
    const params = [];
    if (search) {
      query += ' WHERE CustomerID LIKE ? OR Country LIKE ?';
      params.push(`%${search}%`, `%${search}%`);
    }
    query += ' ORDER BY CustomerID LIMIT 100';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/customers', async (req, res) => {
  try {
    const { CustomerID, Country } = req.body;
    await pool.query('INSERT INTO Customers (CustomerID, Country) VALUES (?, ?)', [CustomerID, Country]);
    res.json({ message: 'Customer added successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/customers/:id', async (req, res) => {
  try {
    const { Country } = req.body;
    await pool.query('UPDATE Customers SET Country = ? WHERE CustomerID = ?', [Country, req.params.id]);
    res.json({ message: 'Customer updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/customers/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM Customers WHERE CustomerID = ?', [req.params.id]);
    res.json({ message: 'Customer deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── PRODUCTS ───

app.get('/api/products', async (req, res) => {
  try {
    const { search } = req.query;
    let query = 'SELECT * FROM Products';
    const params = [];
    if (search) {
      query += ' WHERE StockCode LIKE ? OR Description LIKE ?';
      params.push(`%${search}%`, `%${search}%`);
    }
    query += ' ORDER BY StockCode LIMIT 100';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const { StockCode, Description, UnitPrice } = req.body;
    await pool.query('INSERT INTO Products (StockCode, Description, UnitPrice) VALUES (?, ?, ?)',
      [StockCode, Description, UnitPrice]);
    res.json({ message: 'Product added successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/products/:code', async (req, res) => {
  try {
    const { Description, UnitPrice } = req.body;
    await pool.query('UPDATE Products SET Description = ?, UnitPrice = ? WHERE StockCode = ?',
      [Description, UnitPrice, req.params.code]);
    res.json({ message: 'Product updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/products/:code', async (req, res) => {
  try {
    await pool.query('DELETE FROM OrderItems WHERE StockCode = ?', [req.params.code]);
    await pool.query('DELETE FROM Products WHERE StockCode = ?', [req.params.code]);
    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── ORDERS ───

app.get('/api/orders', async (req, res) => {
  try {
    const { customerId, dateFrom, dateTo, country, cancelled } = req.query;
    let query = `
      SELECT o.InvoiceNo, o.InvoiceDate, o.CustomerID, c.Country, o.IsCancelled
      FROM \`Orders\` o
      LEFT JOIN Customers c ON o.CustomerID = c.CustomerID
      WHERE 1=1
    `;
    const params = [];

    if (customerId) {
      query += ' AND o.CustomerID = ?';
      params.push(customerId);
    }
    if (dateFrom) {
      query += ' AND o.InvoiceDate >= ?';
      params.push(dateFrom);
    }
    if (dateTo) {
      query += ' AND o.InvoiceDate <= ?';
      params.push(dateTo + ' 23:59:59');
    }
    if (country) {
      query += ' AND c.Country LIKE ?';
      params.push(`%${country}%`);
    }
    if (cancelled === 'true') {
      query += ' AND o.IsCancelled = TRUE';
    } else if (cancelled === 'false') {
      query += ' AND o.IsCancelled = FALSE';
    }

    query += ' ORDER BY o.InvoiceDate DESC LIMIT 100';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/orders/:invoiceNo', async (req, res) => {
  try {
    const [order] = await pool.query(`
      SELECT o.InvoiceNo, o.InvoiceDate, o.CustomerID, c.Country, o.IsCancelled
      FROM \`Orders\` o
      LEFT JOIN Customers c ON o.CustomerID = c.CustomerID
      WHERE o.InvoiceNo = ?
    `, [req.params.invoiceNo]);

    const [items] = await pool.query(`
      SELECT oi.StockCode, p.Description, oi.Quantity, oi.UnitPrice,
             ROUND(oi.Quantity * oi.UnitPrice, 2) AS LineTotal
      FROM OrderItems oi
      JOIN Products p ON oi.StockCode = p.StockCode
      WHERE oi.InvoiceNo = ?
    `, [req.params.invoiceNo]);

    if (order.length === 0) return res.status(404).json({ error: 'Order not found' });
    res.json({ ...order[0], items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { InvoiceNo, InvoiceDate, CustomerID, IsCancelled, items } = req.body;
    await pool.query(
      'INSERT INTO `Orders` (InvoiceNo, InvoiceDate, CustomerID, IsCancelled) VALUES (?, ?, ?, ?)',
      [InvoiceNo, InvoiceDate, CustomerID, IsCancelled || false]
    );
    if (items && items.length > 0) {
      for (const item of items) {
        await pool.query(
          'INSERT INTO OrderItems (InvoiceNo, StockCode, Quantity, UnitPrice) VALUES (?, ?, ?, ?)',
          [InvoiceNo, item.StockCode, item.Quantity, item.UnitPrice]
        );
      }
    }
    res.json({ message: 'Order created successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/orders/:invoiceNo/cancel', async (req, res) => {
  try {
    await pool.query('UPDATE `Orders` SET IsCancelled = TRUE WHERE InvoiceNo = ?', [req.params.invoiceNo]);
    res.json({ message: 'Order cancelled successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/orders/:invoiceNo', async (req, res) => {
  try {
    await pool.query('DELETE FROM OrderItems WHERE InvoiceNo = ?', [req.params.invoiceNo]);
    await pool.query('DELETE FROM `Orders` WHERE InvoiceNo = ?', [req.params.invoiceNo]);
    res.json({ message: 'Order deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── ORDER ITEMS ───

app.put('/api/orderitems/:invoiceNo/:stockCode', async (req, res) => {
  try {
    const { Quantity } = req.body;
    await pool.query(
      'UPDATE OrderItems SET Quantity = ? WHERE InvoiceNo = ? AND StockCode = ?',
      [Quantity, req.params.invoiceNo, req.params.stockCode]
    );
    res.json({ message: 'Order item updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/orderitems/:invoiceNo/:stockCode', async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM OrderItems WHERE InvoiceNo = ? AND StockCode = ?',
      [req.params.invoiceNo, req.params.stockCode]
    );
    res.json({ message: 'Order item deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── REPORTS ───

app.get('/api/reports/sales-by-product', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.StockCode, p.Description,
             SUM(oi.Quantity) AS TotalUnitsSold,
             ROUND(SUM(oi.Quantity * oi.UnitPrice), 2) AS TotalSales
      FROM Products p
      JOIN OrderItems oi ON p.StockCode = oi.StockCode
      JOIN \`Orders\` o ON oi.InvoiceNo = o.InvoiceNo
      WHERE o.IsCancelled = FALSE
      GROUP BY p.StockCode, p.Description
      ORDER BY TotalSales DESC
      LIMIT 20
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/reports/sales-by-country', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT c.Country,
             COUNT(DISTINCT o.InvoiceNo) AS NumberOfOrders,
             ROUND(SUM(oi.Quantity * oi.UnitPrice), 2) AS TotalSales
      FROM Customers c
      JOIN \`Orders\` o ON c.CustomerID = o.CustomerID
      JOIN OrderItems oi ON o.InvoiceNo = oi.InvoiceNo
      WHERE o.IsCancelled = FALSE
      GROUP BY c.Country
      ORDER BY TotalSales DESC
      LIMIT 20
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/reports/best-sellers', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT p.StockCode, p.Description,
             SUM(oi.Quantity) AS UnitsSold
      FROM Products p
      JOIN OrderItems oi ON p.StockCode = oi.StockCode
      JOIN \`Orders\` o ON oi.InvoiceNo = o.InvoiceNo
      WHERE o.IsCancelled = FALSE
      GROUP BY p.StockCode, p.Description
      ORDER BY UnitsSold DESC
      LIMIT 10
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/reports/cancelled-summary', async (req, res) => {
  try {
    const [statusCounts] = await pool.query(`
      SELECT
        CASE WHEN IsCancelled = TRUE THEN 'Cancelled' ELSE 'Completed' END AS OrderStatus,
        COUNT(*) AS NumberOfOrders
      FROM \`Orders\`
      GROUP BY IsCancelled
    `);

    const [cancelledValue] = await pool.query(`
      SELECT ROUND(SUM(oi.Quantity * oi.UnitPrice), 2) AS TotalCancelledValue
      FROM \`Orders\` o
      JOIN OrderItems oi ON o.InvoiceNo = oi.InvoiceNo
      WHERE o.IsCancelled = TRUE
    `);

    res.json({
      statusCounts,
      totalCancelledValue: cancelledValue[0]?.TotalCancelledValue || 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── DASHBOARD STATS ───

app.get('/api/stats', async (req, res) => {
  try {
    const [[{ totalCustomers }]] = await pool.query('SELECT COUNT(*) AS totalCustomers FROM Customers');
    const [[{ totalProducts }]] = await pool.query('SELECT COUNT(*) AS totalProducts FROM Products');
    const [[{ totalOrders }]] = await pool.query('SELECT COUNT(*) AS totalOrders FROM `Orders`');
    const [[{ cancelledOrders }]] = await pool.query('SELECT COUNT(*) AS cancelledOrders FROM `Orders` WHERE IsCancelled = TRUE');
    const [[{ totalRevenue }]] = await pool.query(`
      SELECT ROUND(COALESCE(SUM(oi.Quantity * oi.UnitPrice), 0), 2) AS totalRevenue
      FROM OrderItems oi
      JOIN \`Orders\` o ON oi.InvoiceNo = o.InvoiceNo
      WHERE o.IsCancelled = FALSE
    `);
    res.json({ totalCustomers, totalProducts, totalOrders, cancelledOrders, totalRevenue });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;

initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Failed to connect to database:', err.message);
  console.log('\nMake sure to update the database config in server.js with your MySQL credentials.');
  process.exit(1);
});
