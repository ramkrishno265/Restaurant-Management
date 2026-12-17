import React, { useEffect, useRef, useState } from 'react';
import { Printer, X } from 'lucide-react';
import API from '../../services/api';

// HTML-e boshanor age user input escape kora
const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );

const taka = (n) => `৳${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// API-r response theke item list ber kora, same item gulo ek line-e merge
const getItems = (bill) => {
  const raw =
    bill?.items ||
    (bill?.orders || []).flatMap((o) => o.items || o.orderItems || []);
  const map = new Map();
  raw.forEach((it) => {
    const name = it.name || it.menuItem?.name || it.product?.name || 'Item';
    const price = Number(it.price ?? it.unitPrice ?? it.menuItem?.price ?? 0);
    const qty = Number(it.quantity ?? it.qty ?? 1);
    const key = `${name}-${price}`;
    const old = map.get(key);
    map.set(key, { name, price, qty: (old?.qty || 0) + qty });
  });
  return [...map.values()];
};

// paper size -> print howa jay emon width
const PAPER = {
  58: { width: '48mm', font: '10px' },
  80: { width: '72mm', font: '12px' },
};

const buildInvoice = ({ table, bill, restaurant, paper }) => {
  const { width, font } = PAPER[paper];
  const items = getItems(bill);
  const total = Number(bill.total || 0);
  const due = bill.isPaid ? 0 : Number(bill.dueAmount ?? total);
  const now = new Date();
  const invoiceNo = `INV-${now.toISOString().slice(2, 10).replace(/-/g, '')}-${table.id}-${String(now.getTime()).slice(-4)}`;
  const itemSum = items.reduce((s, i) => s + i.price * i.qty, 0);
  const extra = items.length ? total - itemSum : 0; // VAT / service charge / discount

  const rows = items.length
    ? items
        .map(
          (i) => `<tr>
            <td>${esc(i.name)}<div class="sub">${i.qty} × ${taka(i.price)}</div></td>
            <td class="r">${taka(i.price * i.qty)}</td>
          </tr>`
        )
        .join('')
    : `<tr><td colspan="2" class="c">Item details paoa jayni</td></tr>`;

  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(invoiceNo)}</title>
<style>
  @page { margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { width: ${width}; margin: 0 auto; padding: 2mm 0; color: #000; background: #fff;
         font: ${font}/1.45 Arial, 'Noto Sans Bengali', 'Hind Siliguri', sans-serif; }
  .c { text-align: center; } .r { text-align: right; white-space: nowrap; padding-left: 8px; }
  h1 { font-size: 18px; }
  .sub { font-size: 10px; color: #444; }
  .line { border-top: 1px dashed #000; margin: 8px 0; }
  table { width: 100%; border-collapse: collapse; }
  td, th { padding: 3px 0; vertical-align: top; text-align: left; }
  th.r { text-align: right; }
  th { border-bottom: 1px solid #000; }
  .total td { font-size: 16px; font-weight: bold; border-top: 2px solid #000; padding-top: 6px; }
  .stamp { border: 2px solid #000; display: inline-block; padding: 2px 14px; margin-top: 8px;
           font-weight: bold; font-size: 14px; }
  tr { page-break-inside: avoid; }
</style></head><body>
  <div class="c">
    <h1>${esc(restaurant.name || 'Restaurant')}</h1>
    ${restaurant.address ? `<div>${esc(restaurant.address)}</div>` : ''}
    ${restaurant.phone ? `<div>Phone: ${esc(restaurant.phone)}</div>` : ''}
  </div>
  <div class="line"></div>
  <table>
    <tr><td>Invoice</td><td class="r">${esc(invoiceNo)}</td></tr>
    <tr><td>Date</td><td class="r">${esc(now.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))}</td></tr>
    <tr><td>Table</td><td class="r">${esc(table.tableNumber)}</td></tr>
    <tr><td>Customer</td><td class="r">${esc(table.currentCustomerName || 'Guest')}</td></tr>
    ${table.currentCustomerPhone ? `<tr><td>Phone</td><td class="r">${esc(table.currentCustomerPhone)}</td></tr>` : ''}
  </table>
  <div class="line"></div>
  <table>
    <tr><th>Item</th><th class="r">Amount</th></tr>
    ${rows}
  </table>
  <div class="line"></div>
  <table>
    ${items.length ? `<tr><td>Subtotal</td><td class="r">${taka(itemSum)}</td></tr>` : ''}
    ${Math.abs(extra) > 0.009 ? `<tr><td>${extra > 0 ? 'Charges / VAT' : 'Discount'}</td><td class="r">${taka(extra)}</td></tr>` : ''}
    <tr class="total"><td>Total</td><td class="r">${taka(total)}</td></tr>
    <tr><td>Due</td><td class="r">${taka(due)}</td></tr>
  </table>
  <div class="c"><span class="stamp">${bill.isPaid ? 'PAID' : 'UNPAID'}</span></div>
  <div class="line"></div>
  <div class="c">ধন্যবাদ, আবার আসবেন!</div>
</body></html>`;
};

const InvoiceModal = ({ table, restaurantId, onClose }) => {
  const frameRef = useRef(null);
  const [data, setData] = useState(null);
  // ei computer-e ja select kora hoyeche ta mone rakhbe
  const [paper, setPaper] = useState(() => {
    try {
      return localStorage.getItem('printerPaper') === '58' ? '58' : '80';
    } catch {
      return '80';
    }
  });
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await API.get(`/tables/${table.id}/bill`, {
          params: restaurantId ? { restaurantId } : undefined,
        });
        const bill = res.data?.data || res.data || {};
        let restaurant = {};
        try {
          restaurant = JSON.parse(localStorage.getItem('user') || 'null')?.restaurant || {};
        } catch {
          restaurant = {};
        }
        if (alive) setData({ bill, restaurant });
      } catch (err) {
        console.error('Invoice load error:', err);
        if (alive) setError('Bill load kora jayni. Modal bondho kore abar chesta korun.');
      }
    })();
    return () => {
      alive = false;
    };
  }, [table.id, restaurantId]);

  const html = data ? buildInvoice({ table, ...data, paper }) : '';

  const changePaper = (size) => {
    if (size === paper) return;
    setReady(false);
    setPaper(size);
    try {
      localStorage.setItem('printerPaper', size);
    } catch {
      // storage bondho thakle shudhu ei bar-er jonno thakbe
    }
  };

  const handlePrint = () => {
    const win = frameRef.current?.contentWindow;
    if (!win) return;
    win.focus();
    win.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <h3 className="text-white font-bold">Invoice, টেবিল {table.tableNumber}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {Object.keys(PAPER).map((size) => (
            <button
              type="button"
              key={size}
              onClick={() => changePaper(size)}
              className={`py-2 rounded-lg border text-xs font-bold ${
                paper === size
                  ? 'bg-orange-600/20 border-orange-500 text-orange-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {size}mm printer
            </button>
          ))}
        </div>

        {html ? (
          <iframe
            ref={frameRef}
            title="Invoice preview"
            srcDoc={html}
            onLoad={() => setReady(true)}
            className="w-full h-[60vh] bg-white rounded-lg"
          />
        ) : (
          <p className="text-center text-sm text-slate-400 py-16">{error || 'Loading...'}</p>
        )}

        <button
          type="button"
          onClick={handlePrint}
          disabled={!ready}
          className="w-full bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2"
        >
          <Printer size={16} /> Print Invoice
        </button>
      </div>
    </div>
  );
};

export default InvoiceModal;