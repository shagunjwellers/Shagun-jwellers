const STORAGE_KEY = 'shagun-jewellers-invoices';
const blankItem = () => ({ description: '', nw: '', gw: '', quantity: 1, rate: '' });
const today = () => new Date().toISOString().slice(0, 10);
const invoiceNo = () => `SJ-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
const currency = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value) || 0);
const state = { invoices: JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'), query: '', invoice: newInvoice() };

function newInvoice() {
  return { id: crypto.randomUUID(), invoiceNumber: invoiceNo(), date: today(), phone: '+91 XXXXX XXXXX', email: 'info@shagunjewellers.com', customerName: '', mobile: '', address: '', items: [blankItem()], discount: 0, gst: 0, paymentMode: 'Cash', notes: 'Hallmarked jewellery. Please preserve this invoice for future reference.' };
}
function totals() {
  const subtotal = state.invoice.items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.rate) || 0), 0);
  const taxable = Math.max(subtotal - (Number(state.invoice.discount) || 0), 0);
  const taxAmount = taxable * ((Number(state.invoice.gst) || 0) / 100);
  return { subtotal, taxAmount, grandTotal: taxable + taxAmount };
}
function setInvoice(patch) { state.invoice = { ...state.invoice, ...patch }; render(); }
function updateItem(index, patch) { state.invoice.items[index] = { ...state.invoice.items[index], ...patch }; render(); }
function saveInvoice() {
  const stored = { ...state.invoice, totals: totals(), updatedAt: new Date().toISOString() };
  state.invoices = [stored, ...state.invoices.filter((entry) => entry.id !== stored.id)];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.invoices));
  render();
}
async function captureInvoice() { return html2canvas(document.querySelector('#invoice-page'), { scale: 3, backgroundColor: '#ffffff', useCORS: true }); }
async function downloadPDF() {
  const canvas = await captureInvoice();
  const pdf = new jspdf.jsPDF('p', 'mm', 'a4');
  const width = 210;
  const height = Math.min((canvas.height * width) / canvas.width, 297);
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, width, height);
  pdf.save(`${state.invoice.invoiceNumber}.pdf`);
}
async function downloadImage(type = 'png') {
  const canvas = await captureInvoice();
  const link = document.createElement('a');
  link.download = `${state.invoice.invoiceNumber}.${type === 'jpeg' ? 'jpg' : type}`;
  link.href = canvas.toDataURL(`image/${type}`, 0.98);
  link.click();
}
async function shareInvoice() {
  const canvas = await captureInvoice();
  canvas.toBlob(async (blob) => {
    const file = new File([blob], `${state.invoice.invoiceNumber}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ title: state.invoice.invoiceNumber, text: 'Shagun Jewellers invoice', files: [file] });
    else { await navigator.clipboard.writeText(`Invoice ${state.invoice.invoiceNumber} from Shagun Jewellers is ready.`); alert('Sharing is not available here, so invoice text was copied.'); }
  });
}
const input = (label, key, attrs = '') => `<label>${label}<input ${attrs} value="${escapeHtml(state.invoice[key])}" data-key="${key}"></label>`;
const text = (label, key) => `<label class="span-2">${label}<textarea data-key="${key}">${escapeHtml(state.invoice[key])}</textarea></label>`;
function escapeHtml(value = '') { return String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function render() {
  const t = totals();
  const filtered = state.invoices.filter((entry) => `${entry.invoiceNumber} ${entry.customerName}`.toLowerCase().includes(state.query.toLowerCase()));
  document.querySelector('#root').innerHTML = `<main class="app-shell">
    <section class="hero card no-print"><div><p class="eyebrow">Premium Jewellery Billing</p><h1>Shagun Jewellers</h1><p>Create, save, print, download, and share professional A4 jewellery invoices.</p></div><button class="primary" data-action="new">＋ New Invoice</button></section>
    <section class="workspace"><aside class="card panel no-print"><h2>◷ Invoice History</h2><label class="search">⌕<input placeholder="Search name or invoice no." value="${escapeHtml(state.query)}" data-search></label><div class="history-list">${filtered.map((entry, i) => `<button data-load="${i}"><strong>${entry.invoiceNumber}</strong><span>${entry.customerName || 'Unnamed customer'}</span><small>${entry.date} · ${currency(entry.totals?.grandTotal)}</small></button>`).join('')}</div></aside>
    <section class="editor"><div class="card no-print form-grid">${input('Phone Number', 'phone')}${input('Email Address', 'email')}${input('Invoice Number', 'invoiceNumber')}${input('Invoice Date', 'date', 'type="date"')}${input('Customer Name', 'customerName')}${input('Mobile Number', 'mobile')}${text('Address', 'address')}</div>
    <div class="card no-print items-card"><h2>Billing Items</h2>${state.invoice.items.map((item, index) => `<div class="item-row"><span>${index + 1}</span><input placeholder="Description" value="${escapeHtml(item.description)}" data-item="${index}" data-field="description"><input placeholder="NW" value="${escapeHtml(item.nw)}" data-item="${index}" data-field="nw"><input placeholder="GW" value="${escapeHtml(item.gw)}" data-item="${index}" data-field="gw"><input type="number" min="0" placeholder="Qty" value="${item.quantity}" data-item="${index}" data-field="quantity"><input type="number" min="0" placeholder="Rate" value="${item.rate}" data-item="${index}" data-field="rate"><strong>${currency((Number(item.quantity) || 0) * (Number(item.rate) || 0))}</strong><button class="icon" data-remove="${index}">×</button></div>`).join('')}<button data-action="add">+ Add Item</button></div>
    <div class="card no-print form-grid compact">${input('Discount', 'discount', 'type="number"')}${input('GST/Tax % (optional)', 'gst', 'type="number"')}<label>Payment Mode<select data-key="paymentMode">${['Cash','UPI','Card','Bank Transfer','Cheque'].map((m) => `<option ${state.invoice.paymentMode === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>${text('Notes', 'notes')}</div>
    <div class="actions no-print"><button data-action="save">💾 Save</button><button data-action="print">🖨 Print</button><button data-action="pdf">⬇ PDF</button><button data-action="png">▧ PNG</button><button data-action="jpg">▧ JPG</button><button data-action="share">↗ Share</button></div>${invoiceDocument(t)}</section></section></main>`;
}
function invoiceDocument(t) {
  const inv = state.invoice;
  return `<article class="invoice-page" id="invoice-page"><header class="invoice-header"><div><p class="eyebrow">Tax Invoice</p><h2>Shagun Jewellers</h2><p>Premium Gold · Diamond · Silver Jewellery</p></div><div><p>${escapeHtml(inv.phone)}</p><p>${escapeHtml(inv.email)}</p><p><b>Invoice No:</b> ${escapeHtml(inv.invoiceNumber)}</p><p><b>Date:</b> ${escapeHtml(inv.date)}</p></div></header><section class="bill-to"><div><h3>Customer Details</h3><p><b>Name:</b> ${escapeHtml(inv.customerName) || '—'}</p><p><b>Mobile:</b> ${escapeHtml(inv.mobile) || '—'}</p><p><b>Address:</b> ${escapeHtml(inv.address) || '—'}</p></div></section><table><thead><tr><th>S. No.</th><th>Description</th><th>Net Weight (NW)</th><th>Gross Weight (GW)</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${inv.items.map((item, index) => `<tr><td>${index + 1}</td><td>${escapeHtml(item.description) || '—'}</td><td>${escapeHtml(item.nw) || '—'}</td><td>${escapeHtml(item.gw) || '—'}</td><td>${item.quantity || 0}</td><td>${currency(item.rate)}</td><td>${currency((Number(item.quantity) || 0) * (Number(item.rate) || 0))}</td></tr>`).join('')}</tbody></table><section class="summary"><div><h3>Notes</h3><p>${escapeHtml(inv.notes) || '—'}</p><p><b>Payment Mode:</b> ${escapeHtml(inv.paymentMode)}</p></div><div class="totals"><p><span>Subtotal</span><b>${currency(t.subtotal)}</b></p><p><span>Discount</span><b>${currency(inv.discount)}</b></p><p><span>GST/Tax</span><b>${currency(t.taxAmount)}</b></p><p class="grand"><span>Grand Total</span><b>${currency(t.grandTotal)}</b></p></div></section><footer><div><h3>Thank You for Your Business</h3><p>Visit Again</p></div><div class="signature">Authorized Signature</div></footer></article>`;
}

document.addEventListener('input', (event) => {
  const el = event.target;
  if (el.matches('[data-search]')) { state.query = el.value; render(); }
  if (el.matches('[data-key]')) setInvoice({ [el.dataset.key]: el.value });
  if (el.matches('[data-item]')) updateItem(Number(el.dataset.item), { [el.dataset.field]: el.value });
});
document.addEventListener('click', (event) => {
  const button = event.target.closest('button'); if (!button) return;
  const action = button.dataset.action;
  if (action === 'new') state.invoice = newInvoice(), render();
  if (action === 'add') setInvoice({ items: [...state.invoice.items, blankItem()] });
  if (button.dataset.remove) setInvoice({ items: state.invoice.items.filter((_, i) => i !== Number(button.dataset.remove)) });
  if (button.dataset.load) state.invoice = JSON.parse(JSON.stringify(state.invoices.filter((entry) => `${entry.invoiceNumber} ${entry.customerName}`.toLowerCase().includes(state.query.toLowerCase()))[Number(button.dataset.load)])), render();
  if (action === 'save') saveInvoice();
  if (action === 'print') window.print();
  if (action === 'pdf') downloadPDF();
  if (action === 'png') downloadImage('png');
  if (action === 'jpg') downloadImage('jpeg');
  if (action === 'share') shareInvoice();
});
render();
