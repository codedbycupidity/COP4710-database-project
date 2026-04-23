# Online Retail Order Management System

A full-stack web application for managing an online retail store's customers, products, orders, and reports. Built as a frontend interface for the COP4710 database project.

## Team

**Team 44** — Aryan Shah, Layla Le, Loren Sophia Perez, Patrik De Quevedo

## Tech Stack

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express
- **Database:** MySQL

## Setup

### 1. Database

Make sure MySQL is running, then create the database:

```bash
mysql -u root -p < setup.sql
```

### 2. Configure Database Credentials

Open `server.js` and update the connection config (lines 14–18) with your MySQL credentials:

```js
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',        // your MySQL password
  database: 'online_retail',
  port: 3306
};
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Server

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Features

- **Dashboard** — Overview of total customers, products, orders, cancelled orders, and revenue
- **Customers** — Add, edit, delete, and search customers
- **Products** — Add, edit, delete, and search products
- **Orders** — Create orders with line items, filter by customer/country/date/status, view order details, cancel orders
- **Reports** — Sales by product, sales by country, best-selling items, cancelled order summary

## Database Schema

- **Customers** (CustomerID, Country)
- **Products** (StockCode, Description, UnitPrice)
- **Orders** (InvoiceNo, InvoiceDate, CustomerID, IsCancelled)
- **OrderItems** (InvoiceNo, StockCode, Quantity, UnitPrice)
