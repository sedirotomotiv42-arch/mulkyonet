import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { createBlankState, createDemoState } from '../data/seedData';
import { buildSimpleExcelWorkbook, SIMPLE_CORE_SHEETS } from './excelExport';
import {
  applyPaymentToProperty,
  computePropertySummary,
  createPeriodRows,
  vacateProperty,
} from './format';

test('applyPaymentToProperty fills oldest unpaid rows first and records excess as extra row', () => {
  const prop = {
    ...createDemoState().properties[0],
    payments: createPeriodRows(2026, 1, 2, 10000, 5),
  };
  const updated = applyPaymentToProperty(prop, 15000, 'Nakit', '2026-01-05', 'Kısmi ödeme');
  assert.equal(updated.payments[0].paidAmount, 10000);
  assert.equal(updated.payments[1].paidAmount, 5000);

  const afterExcess = applyPaymentToProperty(updated, 8000, 'Banka / EFT', '2026-02-01', 'Peşin');
  assert.equal(afterExcess.payments[1].paidAmount, 10000);
  assert.equal(afterExcess.payments.length, 3);
  assert.equal(afterExcess.payments[2].paidAmount, 3000);
});

test('vacateProperty moves active tenant to formerTenants and resets property to Boş', () => {
  const state = createDemoState();
  const initialFormerCount = state.formerTenants.length;
  const d1 = state.properties[0];
  const d1Summary = computePropertySummary(d1, state.notes);

  const next = vacateProperty(state, d1.id, '2026-06-30', 'Anahtar teslim edildi');
  const nextD1 = next.properties.find((p) => p.id === d1.id)!;
  assert.equal(nextD1.status, 'Boş');
  assert.equal(nextD1.tenantName, '');
  assert.equal(nextD1.payments.length, 0);
  assert.equal(next.notes.filter((n) => n.propertyId === d1.id).length, 0);

  assert.equal(next.formerTenants.length, initialFormerCount + 1);
  assert.equal(next.formerTenants[0].tenantName, d1.tenantName);
  assert.equal(next.formerTenants[0].totalPaid, d1Summary.totalPaid);
  assert.equal(next.formerTenants[0].remainingDebt, d1Summary.remainingDebt);
  assert.equal(next.formerTenants[0].note, 'Anahtar teslim edildi');
});

test('buildSimpleExcelWorkbook produces clickable ANA SAYFA, SENET TAKİP, ESKİ KİRACILAR, and property tabs with live formulas', () => {
  const demo = createDemoState();
  const wb = buildSimpleExcelWorkbook(demo);
  for (const s of SIMPLE_CORE_SHEETS) {
    assert.ok(wb.SheetNames.includes(s), `Missing core sheet: ${s}`);
  }
  assert.equal(wb.SheetNames.length, SIMPLE_CORE_SHEETS.length + demo.properties.length);

  // Check clickable hyperlink on ANA SAYFA A5 -> Daire 001
  const ana = wb.Sheets['ANA SAYFA'];
  assert.ok(ana['A5'].l?.Target.includes('Daire 001'), 'Expected hyperlink to Daire 001 sheet');
  assert.ok(typeof ana['F5'].f === 'string' && ana['F5'].f.includes('D10'), 'Expected live paid formula on ANA SAYFA');
  assert.ok(typeof ana['G5'].f === 'string' && ana['G5'].f.includes('F10'), 'Expected live remaining formula on ANA SAYFA');

  // Ensure workbook serializes cleanly to xlsx buffer
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  assert.ok(buf.byteLength > 2000);

  const blankWb = buildSimpleExcelWorkbook(createBlankState());
  assert.deepEqual(blankWb.SheetNames, [...SIMPLE_CORE_SHEETS]);
});

test('buildSimpleExcelWorkbook neutralizes formula-like user text in exported cells', () => {
  const state = createDemoState();
  state.properties[0].tenantName = '=SUM(1,1)';
  state.properties[0].tenantNote = '+CMD|test';
  state.notes[0].note = '@malicious';
  const wb = buildSimpleExcelWorkbook(state);
  const propSheet = wb.Sheets['Daire 001'];
  assert.equal(propSheet['B5'].v, "'=SUM(1,1)");
  assert.equal(propSheet['B8'].v, "'+CMD|test");
  const sntSheet = wb.Sheets['SENET TAKİP'];
  assert.equal(sntSheet['H6'].v, "'@malicious");
});

