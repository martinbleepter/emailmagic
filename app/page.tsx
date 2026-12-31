'use client';
import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';

type Row = { email: string; status: string; reason: string };

export default function Home() {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [findInput, setFindInput] = useState('');
  const [error, setError] = useState('');

  // Filtering Ability #2: status + keyword + domain
  const [statusFilter, setStatusFilter] = useState<'all' | 'Valid' | 'Invalid'>('all');
  const [keyword, setKeyword] = useState('');
  const [domainFilter, setDomainFilter] = useState('');

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (keyword && !r.email.includes(keyword.toLowerCase())) return false;
      if (domainFilter && !r.email.endsWith('@' + domainFilter.toLowerCase())) return false;
      return true;
    });
  }, [rows, statusFilter, keyword, domainFilter]);

  // CSV / Excel Upload Verifier
  async function onCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError('');

    try {
      let emails: string[] = [];

      if (file.name.endsWith('.csv')) {
        const text = await file.text();
        const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        emails = lines
          .flatMap((line) => line.split(','))
          .map((cell) => cell.replace(/"/g, '').trim())
          .filter((val) => val.includes('@'));
      } else {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const json: any[] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        emails = json
          .flat()
          .map((v: any) => String(v ?? '').trim())
          .filter((v: string) => v.includes('@'));
      }

      const uniqueEmails = Array.from(new Set(emails));

      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emails: uniqueEmails }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      setRows(data.results ?? []);
    } catch (err: any) {
      setError(err.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  // Finding Ability #1: Domain / Company via AI Gateway
  async function onFind() {
    if (!findInput.trim()) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/find', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: findInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Find failed');
      setRows(data.results ?? []);
    } catch (err: any) {
      setError(err.message || 'Find failed');
    } finally {
      setBusy(false);
    }
  }

  function downloadExcel() {
    const ws = XLSX.utils.json_to_sheet(filtered);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Emails');
    XLSX.writeFile(wb, 'emailpilot.xlsx');
  }

  return (
    <div className="min-h-screen bg-white text-[#2D2D34] p-6 max-w-5xl mx-auto flex flex-col gap-6">
      <header className="flex justify-between items-center border-b border-gray-100 pb-3">
        <div>
          <h1 className="text-xl font-semibold">EmailPilot</h1>
          <span className="text-xs text-gray-500">CSV Verifier + Pattern Finder</span>
        </div>
        <span className="text-xs text-gray-400">PWA · PC first</span>
      </header>

      {/* Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="p-4 border border-gray-200 rounded-xl shadow-sm">
          <label className="block text-sm font-medium mb-2">
            1. Upload CSV / Excel to Verify
          </label>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={onCsv}
            className="block w-full text-sm file:mr-3 file:px-4 file:py-2 file:rounded-lg file:border-0 file:bg-[#2D2D34] file:text-white cursor-pointer"
          />
        </section>

        <section className="p-4 border border-gray-200 rounded-xl shadow-sm">
          <label className="block text-sm font-medium mb-2">
            2. Find by Domain / Company
          </label>
          <div className="flex gap-2">
            <input
              value={findInput}
              onChange={(e) => setFindInput(e.target.value)}
              placeholder="stripe.com or Acme Inc"
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#2D2D34]"
            />
            <button
              onClick={onFind}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#2D2D34] text-white text-sm disabled:opacity-50"
            >
              {busy ? 'Working...' : 'Find'}
            </button>
          </div>
          <p className="text-[11px] text-gray-400 mt-2">
            Generates likely emails via Vercel AI Gateway, then validates MX records.
          </p>
        </section>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-600 text-sm border border-red-200">
          {error}
        </div>
      )}

      {/* Filters */}
      {rows.length > 0 && (
        <section className="flex flex-wrap gap-3 items-center p-3 border border-gray-200 rounded-xl bg-gray-50">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="border rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="all">All statuses</option>
            <option value="Valid">Valid only</option>
            <option value="Invalid">Invalid only</option>
          </select>

          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Filter by keyword"
            className="border rounded-lg px-3 py-2 text-sm flex-1 min-w-[160px] bg-white"
          />

          <input
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            placeholder="Filter by domain (e.g. stripe.com)"
            className="border rounded-lg px-3 py-2 text-sm flex-1 min-w-[180px] bg-white"
          />

          <button
            onClick={downloadExcel}
            className="px-4 py-2 rounded-lg bg-[#2D2D34] text-white text-sm"
          >
            Download Excel
          </button>
        </section>
      )}

      {/* Results */}
      {rows.length > 0 && (
        <section className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-4 py-2 bg-[#2D2D34] text-white text-sm flex justify-between">
            <span>Results</span>
            <span>
              {filtered.length} / {rows.length}
            </span>
          </div>
          <ul className="max-h-[420px] overflow-y-auto divide-y divide-gray-100">
            {filtered.map((r, i) => (
              <li key={i} className="flex justify-between px-4 py-2.5 text-sm">
                <span className="font-medium break-all">{r.email}</span>
                <span
                  className={
                    r.status === 'Valid'
                      ? 'text-green-600 text-xs text-right'
                      : 'text-red-500 text-xs text-right'
                  }
                >
                  {r.status} · {r.reason}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
