import { fail } from './util.js';

export function parseCsv(text, { delimiter = ',', header = true, typed = false } = {}) {
  const src = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += ch;
    } else if (ch === '"' && field === '') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(field); field = '';
    } else if (ch === '\n') {
      row.push(field); field = '';
      rows.push(row); row = [];
    } else {
      field += ch;
    }
  }
  if (quoted) fail('Unterminated quoted field in CSV');
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  while (rows.length && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') rows.pop();
  if (!rows.length) return { header: [], rows: [] };
  if (!header) { const heads = rows.shift().map((_, i) => `column${i + 1}`); return { header: heads, rows }; }
  const heads = rows.shift();
  const data = rows.map((r) => {
    const out = heads.map((_, i) => (r[i] === undefined ? '' : r[i]));
    return typed ? out.map(coerce) : out;
  });
  return { header: heads, rows: data };
}

function coerce(v) {
  if (v === '') return '';
  if (/^-?\d+(?:\.\d+)?$/.test(v)) return Number(v);
  if (/^(true|false)$/i.test(v)) return /^true$/i.test(v);
  if (/^null$/i.test(v)) return null;
  return v;
}

export function csvEscape(value, delimiter = ',') {
  const s = value === undefined || value === null ? '' : String(value);
  return /["\n\r]/.test(s) || s.includes(delimiter) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows, header, { delimiter = ',' } = {}) {
  const lines = [];
  if (header) lines.push(header.map((h) => csvEscape(h, delimiter)).join(delimiter));
  for (const r of rows) lines.push(r.map((v) => csvEscape(v, delimiter)).join(delimiter));
  return lines.join('\n');
}

export function toObjects(parsed) {
  return parsed.rows.map((r) => {
    const o = {};
    parsed.header.forEach((h, i) => { o[h] = r[i] ?? ''; });
    return o;
  });
}
