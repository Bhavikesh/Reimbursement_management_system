import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { createExpense, uploadReceipt, fetchRates } from '../api';
import RiskMeter from '../components/RiskMeter';
import toast from 'react-hot-toast';
import Tesseract from 'tesseract.js';

const CATEGORIES = ['Travel', 'Meals', 'Office Supplies', 'Software', 'Equipment', 'Training', 'Transportation', 'Accommodation', 'Miscellaneous', 'Other'];

export default function SubmitExpense() {
  const { company } = useAuth();
  const [form, setForm] = useState({
    amount: '', currency: company?.default_currency || 'USD',
    category: '', description: '', date: '', receipt_url: '',
  });
  const [rates, setRates] = useState(null);
  const [convertedAmount, setConvertedAmount] = useState(null);
  const [riskPreview, setRiskPreview] = useState(10);
  const [uploading, setUploading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receiptFile, setReceiptFile] = useState(null);

  useEffect(() => {
    if (company?.default_currency) {
      fetchRates(company.default_currency).then(data => setRates(data.rates)).catch(() => {});
    }
  }, [company]);

  useEffect(() => {
    if (!form.amount || !rates || !form.currency) {
      setConvertedAmount(null);
      return;
    }
    const amt = parseFloat(form.amount);
    if (isNaN(amt)) return;
    if (form.currency === company?.default_currency) {
      setConvertedAmount(amt);
    } else {
      const rate = rates[form.currency];
      if (rate) {
        setConvertedAmount(parseFloat((amt / rate).toFixed(2)));
      }
    }
  }, [form.amount, form.currency, rates]);

  useEffect(() => {
    let score = 10;
    const amt = convertedAmount || parseFloat(form.amount) || 0;
    if (amt > 50000) score += 50;
    else if (amt > 20000) score += 30;
    else if (amt > 10000) score += 15;
    if (form.category === 'Miscellaneous' || form.category === 'Other') score += 10;
    const hour = new Date().getHours();
    if (hour < 7 || hour > 22) score += 15;
    setRiskPreview(Math.min(score, 100));
  }, [form.amount, form.category, convertedAmount]);

  const handleReceiptUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setReceiptFile(file);
    setUploading(true);
    try {
      const res = await uploadReceipt(file);
      setForm(f => ({...f, receipt_url: res.data.url}));
      toast.success('Receipt uploaded');
    } catch (err) {
      toast.error('Upload failed');
    }
    setUploading(false);
  };

  const handleOCR = async () => {
    if (!receiptFile) {
      toast.error('Please upload a receipt first');
      return;
    }
    setScanning(true);
    toast('Scanning receipt with OCR...', { icon: '🔍' });
    try {
      const { data: { text } } = await Tesseract.recognize(receiptFile, 'eng');
      const amountMatch = text.match(/(?:total|amount|₹|\$|€|£|grand\s*total)\s*:?\s*([\d,]+\.?\d*)/i);
      const dateMatch = text.match(/\d{2}[\/\-]\d{2}[\/\-]\d{2,4}/);
      const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

      if (amountMatch) {
        setForm(f => ({...f, amount: parseFloat(amountMatch[1].replace(/,/g, '')).toString()}));
      }
      if (dateMatch) {
        const parts = dateMatch[0].split(/[\/\-]/);
        let dateStr;
        if (parts[2].length === 4) {
          dateStr = `${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`;
        } else {
          dateStr = `20${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`;
        }
        setForm(f => ({...f, date: dateStr}));
      }
      if (lines[0]) {
        setForm(f => ({...f, description: f.description || lines[0]}));
      }
      toast.success('OCR scan completed — please verify the details');
    } catch (err) {
      toast.error('OCR failed');
    }
    setScanning(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.amount || !form.category || !form.description || !form.date) {
      toast.error('Please fill all required fields');
      return;
    }
    setSubmitting(true);
    try {
      await createExpense({
        amount: parseFloat(form.amount),
        currency: form.currency,
        category: form.category,
        description: form.description,
        date: form.date,
        receipt_url: form.receipt_url,
      });
      toast.success('Expense submitted successfully!');
      setForm({ amount: '', currency: company?.default_currency || 'USD', category: '', description: '', date: '', receipt_url: '' });
      setReceiptFile(null);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Submission failed');
    }
    setSubmitting(false);
  };

  const currencyList = rates ? Object.keys(rates).sort() : [company?.default_currency || 'USD'];

  return (
    <div className="page submit-page">
      <div className="page-header">
        <h1>Submit Expense</h1>
        <p className="text-muted">Create a new expense claim for reimbursement</p>
      </div>

      <div className="submit-layout">
        <div className="expense-form-card">
          <form onSubmit={handleSubmit} className="expense-form">
            <div className="form-row">
              <div className="form-group">
                <label>Amount *</label>
                <input type="number" step="0.01" min="0.01" value={form.amount}
                  onChange={e => setForm(f => ({...f, amount: e.target.value}))}
                  placeholder="0.00" className="mono" required />
              </div>
              <div className="form-group">
                <label>Currency *</label>
                <select value={form.currency}
                  onChange={e => setForm(f => ({...f, currency: e.target.value}))} required>
                  {currencyList.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {convertedAmount !== null && form.currency !== company?.default_currency && (
              <div className="currency-preview">
                <span className="mono">{parseFloat(form.amount).toLocaleString()} {form.currency}</span>
                <span className="arrow">→</span>
                <span className="mono converted">{convertedAmount.toLocaleString()} {company?.default_currency}</span>
              </div>
            )}

            <div className="form-group">
              <label>Category *</label>
              <select value={form.category}
                onChange={e => setForm(f => ({...f, category: e.target.value}))} required>
                <option value="">Select category</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>Date *</label>
              <input type="date" value={form.date}
                max={new Date().toISOString().split('T')[0]}
                onChange={e => setForm(f => ({...f, date: e.target.value}))} required />
            </div>

            <div className="form-group">
              <label>Description *</label>
              <textarea value={form.description}
                onChange={e => setForm(f => ({...f, description: e.target.value}))}
                placeholder="Brief description of the expense (min 5 chars)"
                minLength={5} rows={3} required />
            </div>

            <div className="form-group">
              <label>Receipt (PNG/JPG/PDF, max 5MB)</label>
              <div className="upload-area">
                <input type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={handleReceiptUpload}
                  id="receipt-input" />
                <label htmlFor="receipt-input" className="upload-label">
                  {uploading ? 'Uploading...' : receiptFile ? receiptFile.name : '📎 Click to upload receipt'}
                </label>
              </div>
              {receiptFile && (
                <button type="button" className="btn-secondary btn-sm" onClick={handleOCR}
                  disabled={scanning}>
                  {scanning ? '🔍 Scanning...' : '🔍 Scan with OCR'}
                </button>
              )}
            </div>

            <button type="submit" className="btn-primary btn-full" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Expense'}
            </button>
          </form>
        </div>

        <div className="submit-sidebar">
          <div className="sidebar-card">
            <h3>Risk Preview</h3>
            <RiskMeter score={riskPreview} />
          </div>
          {convertedAmount !== null && (
            <div className="sidebar-card">
              <h3>Conversion Details</h3>
              <div className="conversion-detail">
                <span className="text-muted">Original</span>
                <span className="mono">{parseFloat(form.amount || 0).toLocaleString()} {form.currency}</span>
              </div>
              <div className="conversion-detail">
                <span className="text-muted">In {company?.default_currency}</span>
                <span className="mono converted">{convertedAmount.toLocaleString()} {company?.default_currency}</span>
              </div>
              {rates && rates[form.currency] && form.currency !== company?.default_currency && (
                <div className="conversion-detail">
                  <span className="text-muted">Rate</span>
                  <span className="mono">1 {company?.default_currency} = {rates[form.currency]} {form.currency}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
