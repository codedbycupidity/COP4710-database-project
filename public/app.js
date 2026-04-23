const API = '';

// ─── Navigation ───

document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const page = link.dataset.page;

    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    link.classList.add('active');

    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + page).classList.add('active');

    // Load data for the page
    if (page === 'dashboard') loadDashboard();
    if (page === 'customers') loadCustomers();
    if (page === 'products') loadProducts();
    if (page === 'orders') loadOrders();
    if (page === 'reports') showReport('sales-product', document.querySelector('.report-tabs .btn'));
  });
});

// ─── Toast ───

function toast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show' + (isError ? ' error' : '');
  setTimeout(() => el.className = 'toast', 3000);
}

// ─── Modal helpers ───

function openModal(id) {
  document.getElementById(id).classList.add('active');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
}

function closeModalOnOverlay(e) {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('active');
  }
}

// ─── Debounce ───

let searchTimer;
function debounceSearch(fn) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(fn, 300);
}

// ─── API helper ───

async function api(url, options = {}) {
  try {
    const res = await fetch(API + url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  } catch (err) {
    toast(err.message, true);
    throw err;
  }
}

// ─── DASHBOARD ───

async function loadDashboard() {
  try {
    const stats = await api('/api/stats');
    document.getElementById('stats-grid').innerHTML = `
      <div class="stat-card primary">
        <div class="stat-label">Customers</div>
        <div class="stat-value">${stats.totalCustomers.toLocaleString()}</div>
      </div>
      <div class="stat-card primary">
        <div class="stat-label">Products</div>
        <div class="stat-value">${stats.totalProducts.toLocaleString()}</div>
      </div>
      <div class="stat-card success">
        <div class="stat-label">Total Orders</div>
        <div class="stat-value">${stats.totalOrders.toLocaleString()}</div>
      </div>
      <div class="stat-card danger">
        <div class="stat-label">Cancelled</div>
        <div class="stat-value">${stats.cancelledOrders.toLocaleString()}</div>
      </div>
      <div class="stat-card warning">
        <div class="stat-label">Total Revenue</div>
        <div class="stat-value">$${Number(stats.totalRevenue).toLocaleString()}</div>
      </div>
    `;

    const products = await api('/api/reports/best-sellers');
    const tbody = document.querySelector('#dashboard-top-products tbody');
    tbody.innerHTML = products.map(p => `
      <tr>
        <td>${esc(p.StockCode)}</td>
        <td>${esc(p.Description)}</td>
        <td>${Number(p.UnitsSold).toLocaleString()}</td>
        <td>-</td>
      </tr>
    `).join('') || '<tr><td colspan="4" class="empty-state"><p>No data</p></td></tr>';
  } catch (e) { /* toast already shown */ }
}

// ─── CUSTOMERS ───

let editingCustomerId = null;

async function loadCustomers() {
  const search = document.getElementById('customer-search').value;
  try {
    const data = await api('/api/customers?search=' + encodeURIComponent(search));
    const tbody = document.querySelector('#customers-table tbody');
    tbody.innerHTML = data.map(c => `
      <tr>
        <td>${c.CustomerID}</td>
        <td>${esc(c.Country)}</td>
        <td class="action-btns">
          <button class="btn btn-secondary btn-sm" onclick="editCustomer(${c.CustomerID}, '${esc(c.Country)}')">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteCustomer(${c.CustomerID})">Delete</button>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="3" class="empty-state"><p>No customers found</p></td></tr>';
  } catch (e) { /* toast already shown */ }
}

function editCustomer(id, country) {
  editingCustomerId = id;
  document.getElementById('customer-modal-title').textContent = 'Edit Customer';
  document.getElementById('customer-id').value = id;
  document.getElementById('customer-id').disabled = true;
  document.getElementById('customer-country').value = country;
  openModal('customer-modal');
}

async function saveCustomer(e) {
  e.preventDefault();
  const id = document.getElementById('customer-id').value;
  const country = document.getElementById('customer-country').value;

  try {
    if (editingCustomerId) {
      await api('/api/customers/' + editingCustomerId, { method: 'PUT', body: { Country: country } });
      toast('Customer updated');
    } else {
      await api('/api/customers', { method: 'POST', body: { CustomerID: parseInt(id), Country: country } });
      toast('Customer added');
    }
    closeModal('customer-modal');
    resetCustomerForm();
    loadCustomers();
  } catch (e) { /* toast already shown */ }
}

function resetCustomerForm() {
  editingCustomerId = null;
  document.getElementById('customer-modal-title').textContent = 'Add Customer';
  document.getElementById('customer-id').value = '';
  document.getElementById('customer-id').disabled = false;
  document.getElementById('customer-country').value = '';
}

async function deleteCustomer(id) {
  if (!confirm('Delete customer ' + id + '? This will affect related orders.')) return;
  try {
    await api('/api/customers/' + id, { method: 'DELETE' });
    toast('Customer deleted');
    loadCustomers();
  } catch (e) { /* toast already shown */ }
}

// Reset form when opening modal for new customer
const origOpenModal = openModal;
openModal = function(id) {
  if (id === 'customer-modal' && !editingCustomerId) resetCustomerForm();
  if (id === 'product-modal' && !editingProductCode) resetProductForm();
  origOpenModal(id);
};

// ─── PRODUCTS ───

let editingProductCode = null;

async function loadProducts() {
  const search = document.getElementById('product-search').value;
  try {
    const data = await api('/api/products?search=' + encodeURIComponent(search));
    const tbody = document.querySelector('#products-table tbody');
    tbody.innerHTML = data.map(p => `
      <tr>
        <td>${esc(p.StockCode)}</td>
        <td>${esc(p.Description)}</td>
        <td>$${Number(p.UnitPrice).toFixed(2)}</td>
        <td class="action-btns">
          <button class="btn btn-secondary btn-sm" onclick="editProduct('${esc(p.StockCode)}', '${esc(p.Description)}', ${p.UnitPrice})">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteProduct('${esc(p.StockCode)}')">Delete</button>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="4" class="empty-state"><p>No products found</p></td></tr>';
  } catch (e) { /* toast already shown */ }
}

function editProduct(code, desc, price) {
  editingProductCode = code;
  document.getElementById('product-modal-title').textContent = 'Edit Product';
  document.getElementById('product-code').value = code;
  document.getElementById('product-code').disabled = true;
  document.getElementById('product-desc').value = desc;
  document.getElementById('product-price').value = price;
  openModal('product-modal');
}

function resetProductForm() {
  editingProductCode = null;
  document.getElementById('product-modal-title').textContent = 'Add Product';
  document.getElementById('product-code').value = '';
  document.getElementById('product-code').disabled = false;
  document.getElementById('product-desc').value = '';
  document.getElementById('product-price').value = '';
}

async function saveProduct(e) {
  e.preventDefault();
  const code = document.getElementById('product-code').value;
  const desc = document.getElementById('product-desc').value;
  const price = parseFloat(document.getElementById('product-price').value);

  try {
    if (editingProductCode) {
      await api('/api/products/' + encodeURIComponent(editingProductCode), {
        method: 'PUT', body: { Description: desc, UnitPrice: price }
      });
      toast('Product updated');
    } else {
      await api('/api/products', { method: 'POST', body: { StockCode: code, Description: desc, UnitPrice: price } });
      toast('Product added');
    }
    closeModal('product-modal');
    resetProductForm();
    loadProducts();
  } catch (e) { /* toast already shown */ }
}

async function deleteProduct(code) {
  if (!confirm('Delete product ' + code + '?')) return;
  try {
    await api('/api/products/' + encodeURIComponent(code), { method: 'DELETE' });
    toast('Product deleted');
    loadProducts();
  } catch (e) { /* toast already shown */ }
}

// ─── ORDERS ───

async function loadOrders() {
  const params = new URLSearchParams();
  const customerId = document.getElementById('order-customer-filter').value;
  const country = document.getElementById('order-country-filter').value;
  const dateFrom = document.getElementById('order-date-from').value;
  const dateTo = document.getElementById('order-date-to').value;
  const cancelled = document.getElementById('order-status-filter').value;

  if (customerId) params.set('customerId', customerId);
  if (country) params.set('country', country);
  if (dateFrom) params.set('dateFrom', dateFrom);
  if (dateTo) params.set('dateTo', dateTo);
  if (cancelled) params.set('cancelled', cancelled);

  try {
    const data = await api('/api/orders?' + params.toString());
    const tbody = document.querySelector('#orders-table tbody');
    tbody.innerHTML = data.map(o => `
      <tr>
        <td><a href="#" onclick="viewOrder('${esc(o.InvoiceNo)}'); return false;">${esc(o.InvoiceNo)}</a></td>
        <td>${formatDate(o.InvoiceDate)}</td>
        <td>${o.CustomerID || '-'}</td>
        <td>${esc(o.Country || '-')}</td>
        <td>${o.IsCancelled
          ? '<span class="badge badge-danger">Cancelled</span>'
          : '<span class="badge badge-success">Completed</span>'}</td>
        <td class="action-btns">
          ${!o.IsCancelled ? `<button class="btn btn-warning btn-sm" onclick="cancelOrder('${esc(o.InvoiceNo)}')">Cancel</button>` : ''}
          <button class="btn btn-danger btn-sm" onclick="deleteOrder('${esc(o.InvoiceNo)}')">Delete</button>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="6" class="empty-state"><p>No orders found</p></td></tr>';
  } catch (e) { /* toast already shown */ }
}

async function viewOrder(invoiceNo) {
  try {
    const order = await api('/api/orders/' + encodeURIComponent(invoiceNo));
    const content = document.getElementById('order-detail-content');
    content.innerHTML = `
      <div class="detail-header">
        <div class="detail-field"><strong>Invoice No</strong>${esc(order.InvoiceNo)}</div>
        <div class="detail-field"><strong>Date</strong>${formatDate(order.InvoiceDate)}</div>
        <div class="detail-field"><strong>Customer</strong>${order.CustomerID || '-'}</div>
        <div class="detail-field"><strong>Country</strong>${esc(order.Country || '-')}</div>
        <div class="detail-field"><strong>Status</strong>${order.IsCancelled
          ? '<span class="badge badge-danger">Cancelled</span>'
          : '<span class="badge badge-success">Completed</span>'}</div>
      </div>
      <h3>Items</h3>
      <table>
        <thead>
          <tr><th>Stock Code</th><th>Description</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr>
        </thead>
        <tbody>
          ${order.items.map(i => `
            <tr>
              <td>${esc(i.StockCode)}</td>
              <td>${esc(i.Description)}</td>
              <td>${i.Quantity}</td>
              <td>$${Number(i.UnitPrice).toFixed(2)}</td>
              <td>$${Number(i.LineTotal).toFixed(2)}</td>
            </tr>
          `).join('') || '<tr><td colspan="5">No items</td></tr>'}
        </tbody>
      </table>
      <div style="text-align:right; margin-top:12px; font-weight:700; font-size:16px;">
        Order Total: $${order.items.reduce((sum, i) => sum + Number(i.LineTotal), 0).toFixed(2)}
      </div>
    `;
    openModal('order-detail-modal');
  } catch (e) { /* toast already shown */ }
}

async function saveOrder(e) {
  e.preventDefault();
  const invoiceNo = document.getElementById('order-invoice').value;
  const customerId = parseInt(document.getElementById('order-customer-id').value);
  const date = document.getElementById('order-date').value;

  const itemRows = document.querySelectorAll('.order-item-row');
  const items = [];
  for (const row of itemRows) {
    const code = row.querySelector('.item-code').value;
    const qty = parseInt(row.querySelector('.item-qty').value);
    const price = parseFloat(row.querySelector('.item-price').value);
    if (code && qty && price >= 0) {
      items.push({ StockCode: code, Quantity: qty, UnitPrice: price });
    }
  }

  if (items.length === 0) {
    toast('Add at least one item', true);
    return;
  }

  try {
    await api('/api/orders', {
      method: 'POST',
      body: { InvoiceNo: invoiceNo, InvoiceDate: date, CustomerID: customerId, items }
    });
    toast('Order created');
    closeModal('order-modal');
    document.getElementById('order-invoice').value = '';
    document.getElementById('order-customer-id').value = '';
    document.getElementById('order-date').value = '';
    document.getElementById('order-items-list').innerHTML = `
      <div class="order-item-row">
        <input type="text" placeholder="Stock Code" class="item-code" required>
        <input type="number" placeholder="Qty" class="item-qty" min="1" required>
        <input type="number" step="0.01" placeholder="Price" class="item-price" min="0" required>
        <button type="button" class="btn btn-danger btn-sm" onclick="removeItemRow(this)">X</button>
      </div>
    `;
    loadOrders();
  } catch (e) { /* toast already shown */ }
}

async function cancelOrder(invoiceNo) {
  if (!confirm('Cancel order ' + invoiceNo + '?')) return;
  try {
    await api('/api/orders/' + encodeURIComponent(invoiceNo) + '/cancel', { method: 'PUT' });
    toast('Order cancelled');
    loadOrders();
  } catch (e) { /* toast already shown */ }
}

async function deleteOrder(invoiceNo) {
  if (!confirm('Delete order ' + invoiceNo + '? This cannot be undone.')) return;
  try {
    await api('/api/orders/' + encodeURIComponent(invoiceNo), { method: 'DELETE' });
    toast('Order deleted');
    loadOrders();
  } catch (e) { /* toast already shown */ }
}

function addItemRow() {
  const list = document.getElementById('order-items-list');
  const row = document.createElement('div');
  row.className = 'order-item-row';
  row.innerHTML = `
    <input type="text" placeholder="Stock Code" class="item-code" required>
    <input type="number" placeholder="Qty" class="item-qty" min="1" required>
    <input type="number" step="0.01" placeholder="Price" class="item-price" min="0" required>
    <button type="button" class="btn btn-danger btn-sm" onclick="removeItemRow(this)">X</button>
  `;
  list.appendChild(row);
}

function removeItemRow(btn) {
  const list = document.getElementById('order-items-list');
  if (list.children.length > 1) {
    btn.parentElement.remove();
  }
}

// ─── REPORTS ───

async function showReport(type, btn) {
  document.querySelectorAll('.report-tabs .btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  const container = document.getElementById('report-content');

  try {
    if (type === 'sales-product') {
      const data = await api('/api/reports/sales-by-product');
      container.innerHTML = `<table>
        <thead><tr><th>Stock Code</th><th>Description</th><th>Units Sold</th><th>Total Sales</th></tr></thead>
        <tbody>${data.map(r => `
          <tr>
            <td>${esc(r.StockCode)}</td>
            <td>${esc(r.Description)}</td>
            <td>${Number(r.TotalUnitsSold).toLocaleString()}</td>
            <td>$${Number(r.TotalSales).toLocaleString()}</td>
          </tr>
        `).join('') || '<tr><td colspan="4" class="empty-state"><p>No data</p></td></tr>'}</tbody>
      </table>`;
    }

    if (type === 'sales-country') {
      const data = await api('/api/reports/sales-by-country');
      container.innerHTML = `<table>
        <thead><tr><th>Country</th><th>Orders</th><th>Total Sales</th></tr></thead>
        <tbody>${data.map(r => `
          <tr>
            <td>${esc(r.Country)}</td>
            <td>${Number(r.NumberOfOrders).toLocaleString()}</td>
            <td>$${Number(r.TotalSales).toLocaleString()}</td>
          </tr>
        `).join('') || '<tr><td colspan="3" class="empty-state"><p>No data</p></td></tr>'}</tbody>
      </table>`;
    }

    if (type === 'best-sellers') {
      const data = await api('/api/reports/best-sellers');
      container.innerHTML = `<table>
        <thead><tr><th>#</th><th>Stock Code</th><th>Description</th><th>Units Sold</th></tr></thead>
        <tbody>${data.map((r, i) => `
          <tr>
            <td>${i + 1}</td>
            <td>${esc(r.StockCode)}</td>
            <td>${esc(r.Description)}</td>
            <td>${Number(r.UnitsSold).toLocaleString()}</td>
          </tr>
        `).join('') || '<tr><td colspan="4" class="empty-state"><p>No data</p></td></tr>'}</tbody>
      </table>`;
    }

    if (type === 'cancelled') {
      const data = await api('/api/reports/cancelled-summary');
      container.innerHTML = `
        <div class="stats-grid" style="margin: 16px;">
          ${data.statusCounts.map(s => `
            <div class="stat-card ${s.OrderStatus === 'Cancelled' ? 'danger' : 'success'}">
              <div class="stat-label">${s.OrderStatus}</div>
              <div class="stat-value">${Number(s.NumberOfOrders).toLocaleString()}</div>
            </div>
          `).join('')}
          <div class="stat-card warning">
            <div class="stat-label">Cancelled Value</div>
            <div class="stat-value">$${Number(data.totalCancelledValue).toLocaleString()}</div>
          </div>
        </div>
      `;
    }
  } catch (e) { /* toast already shown */ }
}

// ─── Helpers ───

function esc(str) {
  if (str == null) return '';
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

function formatDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

// ─── Init ───

loadDashboard();
