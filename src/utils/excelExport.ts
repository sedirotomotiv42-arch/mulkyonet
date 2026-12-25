import * as XLSX from 'xlsx';
import { AppState, Property } from '../types/domain';
import { computePropertySummary, computeRowStatus, formatDateTR } from './format';

export const SIMPLE_CORE_SHEETS = ['ANA SAYFA', 'SENET TAKİP', 'ESKİ KİRACILAR'] as const;

function sanitizeSheetName(name: string, used: Set<string>): string {
  // Excel forbids: \ / ? * : [ ] and max 31 chars
  let base = name.replace(/[\\/?*:[\]]/g, ' ').trim().slice(0, 28) || 'Mülk';
  let candidate = base;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    counter++;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function escapeSheetRef(name: string): string {
  return `'${name.replace(/'/g, "''")}'`;
}

function safeCellText(val: string | undefined | null): string {
  const s = String(val ?? '');
  if (!s || s === '-') return s;
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

function setLink(ws: XLSX.WorkSheet, cellAddr: string, targetSheet: string, text: string) {
  ws[cellAddr] = {
    t: 's',
    v: safeCellText(text),
    l: {
      Target: `#${escapeSheetRef(targetSheet)}!A1`,
      Tooltip: `${targetSheet} sayfasına git`,
    },
  };
}

function buildPropertySheet(prop: Property, state: AppState): {
  ws: XLSX.WorkSheet;
  payStartRow: number;
  payEndRow: number;
} {
  const rows: (string | number | null)[][] = [];
  // Row 1: Property title
  rows.push([safeCellText(`${prop.name} — ${prop.type}${prop.address ? ` (${prop.address})` : ''}`)]);
  // Row 2: Back link + macro placeholder row
  rows.push(['← Ana Sayfa', '', '', '', '', '', '', '', '']);
  // Row 3: spacer
  rows.push(['']);
  // Rows 4-7: Tenant & lease info (directly editable!)
  rows.push(['Durum', prop.status, '', '', 'Başlangıç', formatDateTR(prop.leaseStart), '', '', '']);
  rows.push(['Kiracı Adı', safeCellText(prop.tenantName), '', '', 'Bitiş', formatDateTR(prop.leaseEnd), '', '', '']);
  rows.push(['Telefon', safeCellText(prop.tenantPhone), '', '', 'Aylık Kira', prop.monthlyRent || 0, '', '', '']);
  rows.push(['T.C. / Vergi No', safeCellText(prop.tenantIdNo), '', '', 'Depozito', prop.deposit || 0, '', '', '']);
  // Row 8: Note
  rows.push(['Not', safeCellText(prop.tenantNote), '', '', '', '', '', '', '']);
  // Row 9: spacer
  rows.push(['']);
  // Rows 10-11: Live summary formulas (filled below)
  rows.push(['Toplam Kira', 0, 'Toplam Ödenen', 0, 'Kalan Borç', 0, 'Toplam Masraf', 0, '']);
  rows.push(['', '', '', '', '', '', '', '', '']);
  // Row 12: spacer
  rows.push(['']);
  // Row 13: Payments section header
  rows.push(['KIRA ODEMELERI (YAPILAN VE BEKLEYEN)']);
  // Row 14: Payments table headers
  rows.push([
    'Dönem',
    'Son Tarih',
    'Kira Tutarı',
    'Ödenen',
    'Kalan',
    'Ödeme Türü',
    'Ödeme Tarihi',
    'Durum',
    'Not',
  ]);

  const payStartRow = 15; // 1-indexed Excel row
  const existingPayments = prop.payments;
  const blankExtra = 6; // Ready-to-type blank rows for manual entry!
  for (const p of existingPayments) {
    rows.push([
      safeCellText(p.label),
      formatDateTR(p.dueDate),
      p.amount,
      p.paidAmount,
      Math.max(0, p.amount - p.paidAmount),
      safeCellText(p.paymentMethod || ''),
      p.paymentDate ? formatDateTR(p.paymentDate) : '',
      computeRowStatus(p),
      safeCellText(p.note),
    ]);
  }
  for (let i = 0; i < blankExtra; i++) {
    rows.push(['', '', '', '', '', '', '', '', '']);
  }
  const payEndRow = payStartRow + existingPayments.length + blankExtra - 1;

  // Spacer
  rows.push(['']);
  // Notes section
  const notesHeaderRow = rows.length + 1;
  rows.push(['BU MÜLKE AİT SENETLER']);
  rows.push(['Seri No', 'Düzenleme', 'Vade', 'Tutar', 'Durum', 'Not']);
  const propNotes = state.notes.filter((n) => n.propertyId === prop.id);
  for (const n of propNotes) {
    rows.push([
      safeCellText(n.serialNo),
      formatDateTR(n.issueDate),
      formatDateTR(n.dueDate),
      n.amount,
      n.status,
      safeCellText(n.note),
    ]);
  }
  for (let i = 0; i < 3; i++) rows.push(['', '', '', '', '', '']);

  // Spacer
  rows.push(['']);
  // Fixtures section
  rows.push(['DEMİRBAŞLAR']);
  rows.push(['Demirbaş Adı', 'Adet', 'Tarih', 'Durum / Not']);
  for (const f of prop.fixtures) {
    rows.push([safeCellText(f.name), f.quantity, f.date ? formatDateTR(f.date) : '', safeCellText(f.note)]);
  }
  for (let i = 0; i < 3; i++) rows.push(['', '', '', '']);

  // Spacer
  rows.push(['']);
  // Expenses section
  rows.push(['MASRAFLAR']);
  rows.push(['Tarih', 'Açıklama', 'Tutar', 'Not']);
  const expStartRow = rows.length + 1;
  for (const e of prop.expenses) {
    rows.push([formatDateTR(e.date), safeCellText(e.description), e.amount, safeCellText(e.note)]);
  }
  for (let i = 0; i < 3; i++) rows.push(['', '', '', '']);
  const expEndRow = expStartRow + prop.expenses.length + 3 - 1;

  const ws = XLSX.utils.aoa_to_sheet(rows);

  // Add clickable back link to ANA SAYFA
  setLink(ws, 'A2', 'ANA SAYFA', '← Ana Sayfa');

  // Inject live Excel formulas for Kalan & Durum in payment rows
  for (let r = payStartRow; r <= payEndRow; r++) {
    ws[`E${r}`] = {
      t: 'n',
      f: `IF(C${r}="","",C${r}-IF(D${r}="",0,D${r}))`,
      v: rows[r - 1][4] === '' ? 0 : Number(rows[r - 1][4]),
    };
    ws[`H${r}`] = {
      t: 's',
      f: `IF(C${r}="","",IF(E${r}<=0,"Ödendi",IF(D${r}>0,"Kısmi","Bekliyor")))`,
      v: String(rows[r - 1][7] ?? ''),
    };
  }

  // Inject live summary formulas on Row 10
  ws['B10'] = { t: 'n', f: `SUM(C${payStartRow}:C${payEndRow})` };
  ws['D10'] = { t: 'n', f: `SUM(D${payStartRow}:D${payEndRow})` };
  ws['F10'] = { t: 'n', f: `SUM(E${payStartRow}:E${payEndRow})` };
  ws['H10'] = { t: 'n', f: `SUM(C${expStartRow}:C${expEndRow})` };

  // Keep reference to notesHeaderRow cleanly so unused lint never fires
  ws[`A${notesHeaderRow}`] = { t: 's', v: 'BU MÜLKE AİT SENETLER' };

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 7, c: 1 }, e: { r: 7, c: 8 } },
    { s: { r: 12, c: 0 }, e: { r: 12, c: 8 } },
    { s: { r: notesHeaderRow - 1, c: 0 }, e: { r: notesHeaderRow - 1, c: 5 } },
  ];

  ws['!cols'] = [
    { wch: 20 },
    { wch: 15 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 15 },
    { wch: 14 },
    { wch: 12 },
    { wch: 24 },
  ];

  return { ws, payStartRow, payEndRow };
}

export function buildSimpleExcelWorkbook(state: AppState): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const usedSheetNames = new Set<string>(SIMPLE_CORE_SHEETS.map((s) => s.toLowerCase()));
  const propSheetMap = new Map<string, string>();
  const propMeta = new Map<string, { sheetName: string; payStartRow: number; payEndRow: number }>();

  // Assign safe unique Excel tab names for each property
  for (const prop of state.properties) {
    propSheetMap.set(prop.id, sanitizeSheetName(prop.name, usedSheetNames));
  }

  // 1. ANA SAYFA (Only tenant/property list, clickable to each property sheet!)
  const anaRows: (string | number)[][] = [
    ['MülkYönet — Kiracı ve Mülk Listesi'],
    ['Mülk adına tıklayarak ilgili mülkün detay, ödeme, senet, demirbaş ve masraf sayfasına gidin.'],
    ['', 'Senet Takip →', '', 'Eski Kiracılar →', '', '', '', ''],
    ['Mülk', 'Kiracı', 'Telefon', 'Dönem', 'Aylık Kira', 'Toplam Ödenen', 'Kalan Borç', 'Durum'],
  ];

  for (const prop of state.properties) {
    const sum = computePropertySummary(prop, state.notes);
    anaRows.push([
      safeCellText(prop.name),
      safeCellText(prop.tenantName),
      safeCellText(prop.tenantPhone),
      safeCellText(sum.currentPeriodLabel),
      prop.monthlyRent || 0,
      sum.totalPaid,
      sum.remainingDebt,
      prop.status,
    ]);
  }
  const anaWs = XLSX.utils.aoa_to_sheet(anaRows);
  setLink(anaWs, 'B3', 'SENET TAKİP', 'Senet Takip →');
  setLink(anaWs, 'D3', 'ESKİ KİRACILAR', 'Eski Kiracılar →');

  // Pre-build property sheets so ANA SAYFA formulas point to exact live totals
  const builtProps: { name: string; ws: XLSX.WorkSheet }[] = [];
  for (const prop of state.properties) {
    const sheetName = propSheetMap.get(prop.id)!;
    const built = buildPropertySheet(prop, state);
    propMeta.set(prop.id, {
      sheetName,
      payStartRow: built.payStartRow,
      payEndRow: built.payEndRow,
    });
    builtProps.push({ name: sheetName, ws: built.ws });
  }

  state.properties.forEach((prop, idx) => {
    const row = 5 + idx;
    const meta = propMeta.get(prop.id)!;
    const ref = escapeSheetRef(meta.sheetName);
    setLink(anaWs, `A${row}`, meta.sheetName, prop.name);
    anaWs[`B${row}`] = { t: 's', f: `IF(${ref}!B5="","",${ref}!B5)`, v: prop.tenantName };
    anaWs[`C${row}`] = { t: 's', f: `IF(${ref}!B6="","",${ref}!B6)`, v: prop.tenantPhone };
    anaWs[`E${row}`] = { t: 'n', f: `IF(${ref}!F6="",0,${ref}!F6)`, v: prop.monthlyRent };
    anaWs[`F${row}`] = { t: 'n', f: `${ref}!D10` };
    anaWs[`G${row}`] = { t: 'n', f: `${ref}!F10` };
    anaWs[`H${row}`] = { t: 's', f: `IF(${ref}!B4="","Boş",${ref}!B4)`, v: prop.status };
  });

  anaWs['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } },
  ];
  anaWs['!cols'] = [
    { wch: 18 },
    { wch: 24 },
    { wch: 17 },
    { wch: 24 },
    { wch: 14 },
    { wch: 15 },
    { wch: 14 },
    { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, anaWs, 'ANA SAYFA');

  // 2. SENET TAKİP
  const sntRows: (string | number)[][] = [
    ['SENET TAKİP — Senet ile Yapılan Ödemeler'],
    ['← Ana Sayfa', '', '', '', '', '', '', ''],
    ['Toplam Senet', 0, 'Ödenen Senet', 0, 'Bekleyen Senet', 0, '', ''],
    ['', '', '', '', '', '', '', ''],
    ['Mülk', 'Kiracı', 'Seri No', 'Düzenleme', 'Vade Tarihi', 'Tutar', 'Durum', 'Not'],
  ];
  for (const n of state.notes) {
    const pName = state.properties.find((p) => p.id === n.propertyId)?.name ?? '';
    sntRows.push([
      safeCellText(pName),
      safeCellText(n.tenantName),
      safeCellText(n.serialNo),
      formatDateTR(n.issueDate),
      formatDateTR(n.dueDate),
      n.amount,
      n.status,
      safeCellText(n.note),
    ]);
  }
  for (let i = 0; i < 8; i++) sntRows.push(['', '', '', '', '', '', '', '']);
  const sntEndRow = Math.max(13, 5 + state.notes.length + 8);
  const sntWs = XLSX.utils.aoa_to_sheet(sntRows);
  setLink(sntWs, 'A2', 'ANA SAYFA', '← Ana Sayfa');
  sntWs['B3'] = { t: 'n', f: `SUM(F6:F${sntEndRow})` };
  sntWs['D3'] = { t: 'n', f: `SUMIF(G6:G${sntEndRow},"Ödendi",F6:F${sntEndRow})` };
  sntWs['F3'] = { t: 'n', f: `SUMIF(G6:G${sntEndRow},"Bekliyor",F6:F${sntEndRow})` };
  state.notes.forEach((n, idx) => {
    const pSheet = propSheetMap.get(n.propertyId);
    const pName = state.properties.find((p) => p.id === n.propertyId)?.name ?? '';
    if (pSheet && pName) setLink(sntWs, `A${6 + idx}`, pSheet, pName);
  });
  sntWs['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 7 } }];
  sntWs['!cols'] = [
    { wch: 16 },
    { wch: 24 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 14 },
    { wch: 13 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, sntWs, 'SENET TAKİP');

  // 3. ESKİ KİRACILAR
  const eskRows: (string | number)[][] = [
    ['ESKİ KİRACILAR — Tahliye Edilen Kiracı Kayıtları'],
    ['← Ana Sayfa', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['Mülk', 'Eski Kiracı', 'Telefon', 'Giriş Tarihi', 'Çıkış Tarihi', 'Toplam Ödenen', 'Kalan Borç', 'Not'],
  ];
  for (const f of state.formerTenants) {
    eskRows.push([
      safeCellText(f.propertyName),
      safeCellText(f.tenantName),
      safeCellText(f.tenantPhone),
      formatDateTR(f.leaseStart),
      formatDateTR(f.vacatedDate),
      f.totalPaid,
      f.remainingDebt,
      safeCellText(f.note),
    ]);
  }
  for (let i = 0; i < 6; i++) eskRows.push(['', '', '', '', '', '', '', '']);
  const eskWs = XLSX.utils.aoa_to_sheet(eskRows);
  setLink(eskWs, 'A2', 'ANA SAYFA', '← Ana Sayfa');
  eskWs['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 7 } }];
  eskWs['!cols'] = [
    { wch: 16 },
    { wch: 24 },
    { wch: 17 },
    { wch: 13 },
    { wch: 13 },
    { wch: 15 },
    { wch: 14 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, eskWs, 'ESKİ KİRACILAR');

  // 4+. Individual property sheets
  for (const item of builtProps) {
    XLSX.utils.book_append_sheet(wb, item.ws, item.name);
  }

  return wb;
}

export function downloadExcelFile(wb: XLSX.WorkBook, filename: string): void {
  XLSX.writeFile(wb, filename);
}

export function downloadTextFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
