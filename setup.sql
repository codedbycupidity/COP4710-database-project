-- Run this file to set up the database
-- mysql -u root -p < setup.sql

CREATE DATABASE IF NOT EXISTS online_retail;
USE online_retail;

CREATE TABLE IF NOT EXISTS Customers (
  CustomerID  INT         PRIMARY KEY,
  Country     VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS Products (
  StockCode   VARCHAR(20)   PRIMARY KEY,
  Description VARCHAR(255)  NOT NULL,
  UnitPrice   DECIMAL(10,2) NOT NULL CHECK (UnitPrice >= 0)
);

CREATE TABLE IF NOT EXISTS `Orders` (
  InvoiceNo   VARCHAR(10) PRIMARY KEY,
  InvoiceDate DATETIME    NOT NULL,
  CustomerID  INT         NULL,
  IsCancelled BOOLEAN     NOT NULL DEFAULT FALSE,
  FOREIGN KEY (CustomerID) REFERENCES Customers(CustomerID)
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS OrderItems (
  InvoiceNo  VARCHAR(10)   NOT NULL,
  StockCode  VARCHAR(20)   NOT NULL,
  Quantity   INT           NOT NULL,
  UnitPrice  DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (InvoiceNo, StockCode),
  FOREIGN KEY (InvoiceNo) REFERENCES `Orders`(InvoiceNo)
    ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (StockCode) REFERENCES Products(StockCode)
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE OR REPLACE VIEW vw_TopSellingProducts AS
SELECT
  p.StockCode,
  p.Description,
  SUM(oi.Quantity)                AS TotalUnitsSold,
  SUM(oi.Quantity * oi.UnitPrice) AS TotalRevenue,
  COUNT(DISTINCT oi.InvoiceNo)   AS TimesOrdered
FROM   Products p
JOIN   OrderItems oi ON p.StockCode  = oi.StockCode
JOIN   `Orders` o    ON oi.InvoiceNo = o.InvoiceNo
WHERE  o.IsCancelled = FALSE
GROUP BY p.StockCode, p.Description
ORDER BY TotalRevenue DESC;

CREATE OR REPLACE VIEW vw_SalesByCountry AS
SELECT
  c.Country,
  COUNT(DISTINCT c.CustomerID)   AS UniqueCustomers,
  COUNT(DISTINCT o.InvoiceNo)    AS TotalOrders,
  SUM(oi.Quantity * oi.UnitPrice) AS TotalRevenue
FROM   Customers c
JOIN   `Orders` o      ON c.CustomerID = o.CustomerID
JOIN   OrderItems oi ON o.InvoiceNo  = oi.InvoiceNo
WHERE  o.IsCancelled = FALSE
GROUP BY c.Country
ORDER BY TotalRevenue DESC;
