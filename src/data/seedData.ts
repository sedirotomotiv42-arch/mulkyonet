import { AppState } from '../types/domain';
import { createPeriodRows } from '../utils/format';

export function createDemoState(): AppState {
  const d1Rows = createPeriodRows(2026, 1, 6, 50000, 5);
  d1Rows[0].paidAmount = 50000;
  d1Rows[0].paymentMethod = 'Banka / EFT';
  d1Rows[0].paymentDate = '2026-01-04';
  d1Rows[1].paidAmount = 50000;
  d1Rows[1].paymentMethod = 'Senet';
  d1Rows[1].paymentDate = '2026-02-05';
  d1Rows[1].note = 'Senet SN-101';
  d1Rows[2].paidAmount = 25000;
  d1Rows[2].paymentMethod = 'Nakit';
  d1Rows[2].paymentDate = '2026-03-07';
  d1Rows[2].note = 'Kısmi ödeme';

  const d2Rows = createPeriodRows(2026, 1, 6, 28000, 1);
  d2Rows[0].paidAmount = 28000;
  d2Rows[0].paymentMethod = 'Banka / EFT';
  d2Rows[0].paymentDate = '2026-01-02';
  d2Rows[1].paidAmount = 28000;
  d2Rows[1].paymentMethod = 'Banka / EFT';
  d2Rows[1].paymentDate = '2026-02-01';
  d2Rows[2].paidAmount = 28000;
  d2Rows[2].paymentMethod = 'Banka / EFT';
  d2Rows[2].paymentDate = '2026-03-01';

  const i1Rows = createPeriodRows(2026, 1, 6, 65000, 10);
  i1Rows[0].paidAmount = 65000;
  i1Rows[0].paymentMethod = 'Senet';
  i1Rows[0].paymentDate = '2026-01-10';
  i1Rows[0].note = 'Senet SN-201';
  i1Rows[1].paidAmount = 65000;
  i1Rows[1].paymentMethod = 'Banka / EFT';
  i1Rows[1].paymentDate = '2026-02-09';

  const i2Rows = createPeriodRows(2026, 1, 6, 42000, 5);
  i2Rows[0].paidAmount = 42000;
  i2Rows[0].paymentMethod = 'Nakit';
  i2Rows[0].paymentDate = '2026-01-05';

  return {
    properties: [
      {
        id: 'M-001',
        name: 'Daire 001',
        type: 'Daire',
        address: 'Moda Cad. No:12 D:1, Kadıköy / İstanbul',
        status: 'Dolu',
        tenantName: 'Ahmet Yılmaz',
        tenantPhone: '0532 411 22 33',
        tenantIdNo: '12345678901',
        leaseStart: '2026-01-01',
        leaseEnd: '2026-12-31',
        monthlyRent: 50000,
        deposit: 50000,
        tenantNote: 'Kira ödemeleri her ayın 5’inde alınır.',
        payments: d1Rows,
        fixtures: [
          { id: 'DMB-1', name: 'Kombi (Vaillant)', quantity: 1, date: '2024-06-10', note: 'Çalışır durumda' },
          { id: 'DMB-2', name: 'Klima (12000 BTU)', quantity: 1, date: '2025-05-15', note: 'Kumandası teslim edildi' },
          { id: 'DMB-3', name: 'Ankastre Set', quantity: 1, date: '2024-06-10', note: 'Ocak + Fırın + Davlumbaz' },
        ],
        expenses: [
          { id: 'MSR-1', date: '2026-02-12', description: 'Kombi yıllık bakımı', amount: 2800, note: 'Servis fişi alındı' },
          { id: 'MSR-2', date: '2026-03-04', description: 'Balkon musluk tamiri', amount: 950, note: '' },
        ],
      },
      {
        id: 'M-002',
        name: 'Daire 002',
        type: 'Daire',
        address: 'Moda Cad. No:12 D:2, Kadıköy / İstanbul',
        status: 'Dolu',
        tenantName: 'Ayşe Kaya',
        tenantPhone: '0535 612 78 90',
        tenantIdNo: '23456789012',
        leaseStart: '2026-01-01',
        leaseEnd: '2026-12-31',
        monthlyRent: 28000,
        deposit: 28000,
        tenantNote: '',
        payments: d2Rows,
        fixtures: [
          { id: 'DMB-4', name: 'Kombi', quantity: 1, date: '2023-09-01', note: 'Sağlam' },
        ],
        expenses: [
          { id: 'MSR-3', date: '2026-01-20', description: 'Apartman demirbaş katkısı', amount: 1500, note: '' },
        ],
      },
      {
        id: 'M-003',
        name: 'Daire 003',
        type: 'Daire',
        address: 'Moda Cad. No:12 D:3, Kadıköy / İstanbul',
        status: 'Boş',
        tenantName: '',
        tenantPhone: '',
        tenantIdNo: '',
        leaseStart: '',
        leaseEnd: '',
        monthlyRent: 0,
        deposit: 0,
        tenantNote: 'Yeni kiracı için hazır, boya yapıldı.',
        payments: [],
        fixtures: [
          { id: 'DMB-5', name: 'Mutfak Dolabı', quantity: 1, date: '2022-03-01', note: 'Temiz' },
        ],
        expenses: [],
      },
      {
        id: 'M-004',
        name: 'İşyeri 001',
        type: 'İşyeri',
        address: 'Bağdat Cad. No:88 Dükkan 1, İstanbul',
        status: 'Dolu',
        tenantName: 'Yıldız Kırtasiye Ltd.',
        tenantPhone: '0216 345 67 89',
        tenantIdNo: '9876543210',
        leaseStart: '2026-01-01',
        leaseEnd: '2026-12-31',
        monthlyRent: 65000,
        deposit: 130000,
        tenantNote: 'Kısmi ödemeler senet ile alınıyor.',
        payments: i1Rows,
        fixtures: [
          { id: 'DMB-6', name: 'Kepenk Motoru', quantity: 2, date: '2024-02-01', note: '2 adet kumanda' },
          { id: 'DMB-7', name: 'Kaset Tipi Klima', quantity: 1, date: '2024-02-01', note: 'Bakımlı' },
        ],
        expenses: [],
      },
      {
        id: 'M-005',
        name: 'İşyeri 002',
        type: 'İşyeri',
        address: 'Bağdat Cad. No:88 Dükkan 2, İstanbul',
        status: 'Dolu',
        tenantName: 'Mehmet Demir',
        tenantPhone: '0544 900 11 22',
        tenantIdNo: '34567890123',
        leaseStart: '2026-01-01',
        leaseEnd: '2026-12-31',
        monthlyRent: 42000,
        deposit: 42000,
        tenantNote: '',
        payments: i2Rows,
        fixtures: [],
        expenses: [
          { id: 'MSR-4', date: '2026-02-28', description: 'Elektrik panosu sigorta değişimi', amount: 1850, note: '' },
        ],
      },
    ],
    notes: [
      {
        id: 'SNT-1',
        propertyId: 'M-001',
        tenantName: 'Ahmet Yılmaz',
        serialNo: 'SN-101',
        issueDate: '2026-01-05',
        dueDate: '2026-02-05',
        amount: 50000,
        status: 'Ödendi',
        note: 'Şubat kirası için alındı',
      },
      {
        id: 'SNT-2',
        propertyId: 'M-001',
        tenantName: 'Ahmet Yılmaz',
        serialNo: 'SN-102',
        issueDate: '2026-01-05',
        dueDate: '2026-04-05',
        amount: 75000,
        status: 'Bekliyor',
        note: 'Mart kalan + Nisan kirası',
      },
      {
        id: 'SNT-3',
        propertyId: 'M-004',
        tenantName: 'Yıldız Kırtasiye Ltd.',
        serialNo: 'SN-201',
        issueDate: '2026-01-10',
        dueDate: '2026-02-10',
        amount: 65000,
        status: 'Ödendi',
        note: 'Ocak kirası',
      },
      {
        id: 'SNT-4',
        propertyId: 'M-004',
        tenantName: 'Yıldız Kırtasiye Ltd.',
        serialNo: 'SN-202',
        issueDate: '2026-02-10',
        dueDate: '2026-04-20',
        amount: 65000,
        status: 'Bekliyor',
        note: 'Vadesinde tahsil edilecek',
      },
    ],
    formerTenants: [
      {
        id: 'ESK-1',
        propertyId: 'M-003',
        propertyName: 'Daire 003',
        tenantName: 'Fatma Özkan',
        tenantPhone: '0533 222 11 00',
        tenantIdNo: '45678901234',
        leaseStart: '2025-01-01',
        vacatedDate: '2025-12-31',
        monthlyRent: 22000,
        deposit: 22000,
        totalAccrued: 264000,
        totalPaid: 264000,
        remainingDebt: 0,
        note: 'Depozito eksiksiz iade edildi, sorunsuz tahliye.',
        paymentsSnapshot: [
          {
            id: 'OD-OLD-1',
            label: '2025 Yılı Toplam (12 Ay)',
            dueDate: '2025-12-31',
            amount: 264000,
            paidAmount: 264000,
            paymentMethod: 'Banka / EFT',
            paymentDate: '2025-12-05',
            note: 'Tamamı ödendi',
          },
        ],
        notesSnapshot: [],
      },
    ],
  };
}

export function createBlankState(): AppState {
  return {
    properties: [],
    notes: [],
    formerTenants: [],
  };
}
