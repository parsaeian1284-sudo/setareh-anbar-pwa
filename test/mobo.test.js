const test = require('node:test');
const assert = require('node:assert');
const Mobo = require('../lib/mobo-core.js');
const moboChat = require('../api/mobo-chat.js');

const state = {
  items: [
    { id: '1', code: 'A-101', name: 'طرح آفتاب', size: '60×60', grade: '1', brand: 'ستاره', stockM2: 14.4, m2PerCarton: 1.44, location: 'A1, BR2', cellStock: { A1: 10, BR2: 4.4 } },
    { id: '2', code: 'B-202', name: 'طرح مهتاب', size: '80×80', grade: '2', brand: 'حافظ', stockM2: 0, m2PerCarton: 1.92, location: '' },
    { id: '3', code: 'C-303', name: 'طرح بایگانی', size: '60×60', stockM2: 2, archived: true }
  ],
  waybills: [
    { id: 'w1', no: '10', date: '2026-12-24', kind: 'sale', customer: 'مشتری محرمانه', phone: '09120000000', items: [{ itemId: '1', cartons: 10, loaded: 4, m2PerCarton: 1.44 }], signatures: { customer: 'secret' } },
    { id: 'w2', no: '11', date: '2026-12-24', kind: 'return', items: [{ itemId: '1', cartons: 1, m2PerCarton: 1.44 }] },
    { id: 'w3', no: '12', date: '2026-12-23', kind: 'sale', items: [{ itemId: '1', cartons: 5, loaded: 5, m2PerCarton: 1.44 }] }
  ],
  incomings: [
    { id: 'i1', date: '2026-12-24', items: [{ itemId: '1', cartons: 20, m2: 28.8 }] }
  ],
  settings: { minStock: { '60×60': 20 } }
};

test('موبو کالا را با کد فارسی‌شده پیدا می‌کند و موجودی و جایگاه را می‌گوید', () => {
  const answer = Mobo.answerLocal(state, 'موجودی کد A-۱۰۱ کجاست؟', '2026-12-24');
  assert.strictEqual(answer.handled, true);
  assert.match(answer.text, /طرح آفتاب/);
  assert.match(answer.text, /۱۴٫۴ مترمربع/);
  assert.match(answer.text, /A1/);
  assert.strictEqual(answer.actionTab, 'inventory');
});

test('موبو موجودی کم را با حداقل تنظیم‌شده و صفر را نشان می‌دهد، بایگانی را نه', () => {
  const low = Mobo.lowStockItems(state, 10).map((row) => row.item.id);
  assert.deepStrictEqual(low, ['2', '1']);
  const answer = Mobo.answerLocal(state, 'موجودی کم‌ها', '2026-12-24');
  assert.match(answer.text, /طرح مهتاب/);
  assert.doesNotMatch(answer.text, /طرح بایگانی/);
});

test('خلاصه امروز موبو از حواله، ورودی و مانده بارگیری ساخته می‌شود', () => {
  const summary = Mobo.todaySummary(state, '2026-12-24');
  assert.strictEqual(summary.saleCount, 1);
  assert.strictEqual(summary.saleCartons, 10);
  assert.strictEqual(summary.saleM2, 14.4);
  assert.strictEqual(summary.incomingCount, 1);
  assert.strictEqual(summary.returnCount, 1);
  assert.strictEqual(summary.pendingLoadingCartons, 6);
});

test('موبو برای ناوبری بخش درست را برمی‌گرداند', () => {
  const answer = Mobo.answerLocal(state, 'برو به بارگیری', '2026-12-24');
  assert.strictEqual(answer.actionTab, 'loading');
});

test('context هوش مصنوعی نام مشتری، تلفن و امضا ندارد', () => {
  const context = Mobo.buildAiContext(state, 'طرح آفتاب', 'inventory', '2026-12-24');
  const text = JSON.stringify(context);
  assert.match(text, /طرح آفتاب/);
  assert.doesNotMatch(text, /مشتری محرمانه|09120000000|secret/);
});

test('endpoint موبو بدون env کامل فعال محسوب نمی‌شود و URL ناامن رد می‌شود', () => {
  const empty = moboChat._test.config({});
  assert.strictEqual(moboChat._test.isConfigured(empty), false);
  assert.strictEqual(moboChat._test.validHttpsUrl('https://api.example.com/v1'), true);
  assert.strictEqual(moboChat._test.validHttpsUrl('http://api.example.com/v1'), false);
  assert.strictEqual(moboChat._test.validHttpsUrl('https://user:pass@api.example.com/v1'), false);
});

test('endpoint موبو تاریخچه و context را محدود می‌کند', () => {
  const history = moboChat._test.sanitizeHistory(
    Array.from({ length: 10 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x'.repeat(1500) }))
  );
  assert.strictEqual(history.length, 6);
  assert.ok(history.every((item) => item.content.length === 1000));
  const context = moboChat._test.sanitizeContext({ currentTab: 'inventory', blob: 'x'.repeat(9000) });
  assert.ok(JSON.stringify(context).length < 1000);
});

test('parser موبو حواله خروجی صوتی را با مشتری، شهر و تعداد واژه‌ای می‌فهمد', () => {
  const parsed = Mobo.parseWaybillCommand(state, 'حواله خروجی برای آقای احمدی شهر یزد ده کارتن کاشی آفتاب');
  assert.strictEqual(parsed.isWaybillCommand, true);
  assert.strictEqual(parsed.type, 'outgoing');
  assert.strictEqual(parsed.fields.customer, 'آقای احمدی');
  assert.strictEqual(parsed.fields.city, 'یزد');
  assert.strictEqual(parsed.lines.length, 1);
  assert.strictEqual(parsed.lines[0].cartons, 10);
  assert.strictEqual(parsed.lines[0].status, 'matched');
  assert.strictEqual(parsed.lines[0].item.id, '1');
  assert.deepStrictEqual(parsed.missing, ['شماره حواله']);
  assert.match(Mobo.waybillSummaryText(parsed), /هنوز ثبتش نکرده‌ام/);
});

test('parser موبو حواله ورودی را با تأمین‌کننده و عدد مرکب می‌فهمد', () => {
  const parsed = Mobo.parseWaybillCommand(state, 'حواله ورودی از کاشی ستاره بیست و پنج کارتن طرح مهتاب');
  assert.strictEqual(parsed.type, 'incoming');
  assert.strictEqual(parsed.fields.supplier, 'کاشی ستاره');
  assert.strictEqual(parsed.lines[0].cartons, 25);
  assert.strictEqual(parsed.lines[0].item.id, '2');
});

test('parser موبو شماره، تلفن فارسی و چند کالا را جدا می‌کند', () => {
  const parsed = Mobo.parseWaybillCommand(state,
    'حواله خروجی شماره ۱۲۳ برای خانم رضایی شهر بندر عباس تلفن ۰۹۱۲۳۴۵۶۷۸۹ ۱۰ کارتن آفتاب و ۵ کارتن مهتاب');
  assert.strictEqual(parsed.fields.no, '123');
  assert.strictEqual(parsed.fields.phone, '09123456789');
  assert.strictEqual(parsed.fields.city, 'بندر عباس');
  assert.deepStrictEqual(parsed.lines.map((l) => [l.item.id, l.cartons]), [['1', 10], ['2', 5]]);
  assert.deepStrictEqual(parsed.missing, []);
});

test('parser موبو کالای ناموجود را حدس نمی‌زند و هشدار می‌دهد', () => {
  const parsed = Mobo.parseWaybillCommand(state, 'حواله ورودی از کاشی ستاره ۲۰ کارتن طرح ناموجود');
  assert.strictEqual(parsed.lines[0].status, 'not_found');
  assert.strictEqual(parsed.lines[0].item, null);
  assert.match(parsed.warnings.join(' '), /پیدا نشد/);
});

test('parser موبو کالای هم‌نام مبهم را بدون انتخاب قطعی گزارش می‌کند', () => {
  const dupState = {
    items: [
      { id: 'a1', code: 'A-101', name: 'طرح آفتاب', size: '60×60', stockM2: 100, m2PerCarton: 1.44 },
      { id: 'a2', code: 'A-102', name: 'طرح آفتاب', size: '80×80', stockM2: 100, m2PerCarton: 1.92 }
    ]
  };
  const ambiguous = Mobo.parseWaybillCommand(dupState, 'حواله خروجی برای آقای احمدی شهر یزد ده کارتن آفتاب');
  assert.strictEqual(ambiguous.lines[0].status, 'ambiguous');
  assert.strictEqual(ambiguous.lines[0].item, null);
  assert.deepStrictEqual(ambiguous.lines[0].candidates.map((i) => i.id), ['a1', 'a2']);
  const sized = Mobo.parseWaybillCommand(dupState, 'حواله خروجی برای آقای احمدی شهر یزد ده کارتن آفتاب 60 در 60');
  assert.strictEqual(sized.lines[0].status, 'matched');
  assert.strictEqual(sized.lines[0].item.id, 'a1');
});

test('دستور ناوبری ساده، پر کردن حواله محسوب نمی‌شود', () => {
  assert.strictEqual(Mobo.parseWaybillCommand(state, 'برو به حواله خروجی').isWaybillCommand, false);
});

const loadingState = {
  items: [
    { id: '1', code: 'A-101', name: 'طرح آفتاب', size: '60×60', brand: 'ستاره', stockM2: 80, m2PerCarton: 1.44 },
    { id: '2', code: 'B-202', name: 'طرح مهتاب', size: '80×80', brand: 'حافظ', stockM2: 30, m2PerCarton: 1.92 }
  ],
  waybills: [
    { id: 'w1', no: '10', kind: 'sale', customer: 'آقای احمدی', city: 'یزد', items: [
      { itemId: '1', cartons: 10, loaded: 4 },
      { itemId: '2', cartons: 5, loaded: 0 }
    ] },
    { id: 'w2', no: '11', kind: 'sale', customer: 'خانم رضایی', city: 'کرمان', items: [
      { itemId: '1', cartons: 3, loaded: 3 }
    ] }
  ],
  drivers: [
    { id: 'd1', name: 'محمدی', phone: '09123456789', plate: '12ب345', vt: 'نیسان', city: 'یزد' }
  ]
};

test('parser بارگیری موبو مشتری، تعداد واژه‌ای و مشخصات راننده را می‌فهمد', () => {
  const parsed = Mobo.parseLoadingCommand(loadingState,
    'بارگیری آقای احمدی رو بیار، پنج کارتن بار کن، راننده محمدی تلفن ۰۹۱۲۳۴۵۶۷۸۹ پلاک ۱۲ب۳۴۵');
  assert.strictEqual(parsed.isLoadingCommand, true);
  assert.strictEqual(parsed.status, 'matched');
  assert.strictEqual(parsed.waybill.no, '10');
  assert.strictEqual(parsed.fields.driverName, 'محمدی');
  assert.strictEqual(parsed.fields.driverPhone, '09123456789');
  assert.strictEqual(parsed.fields.plate, '12ب345');
  assert.strictEqual(parsed.driverId, 'd1');
  assert.deepStrictEqual(parsed.allocations.map((l) => [l.idx, l.cartons]), [[0, 5]]);
  assert.match(Mobo.loadingSummaryText(parsed), /هنوز ثبتش نکرده‌ام/);
});

test('parser بارگیری موبو با شماره حواله و نام کالا ردیف درست را پر می‌کند', () => {
  const parsed = Mobo.parseLoadingCommand(loadingState,
    'بارگیری حواله شماره ۱۰ سه کارتن مهتاب و دو کارتن آفتاب بار کن راننده محمدی ماشین نیسان');
  assert.strictEqual(parsed.status, 'matched');
  assert.strictEqual(parsed.fields.no, '10');
  assert.strictEqual(parsed.fields.vehicleType, 'نیسان');
  assert.deepStrictEqual(parsed.allocations.map((l) => [l.itemId, l.cartons]), [['2', 3], ['1', 2]]);
});

test('parser بارگیری موبو مشتری هم‌نام مبهم را حدس نمی‌زند', () => {
  const dup = JSON.parse(JSON.stringify(loadingState));
  dup.waybills.push({ id: 'w3', no: '12', kind: 'sale', customer: 'آقای احمدی', city: 'شیراز',
    items: [{ itemId: '1', cartons: 2, loaded: 0 }] });
  const parsed = Mobo.parseLoadingCommand(dup, 'بارگیری آقای احمدی رو بیار پنج کارتن بار کن');
  assert.strictEqual(parsed.status, 'ambiguous');
  assert.strictEqual(parsed.waybill, null);
  assert.deepStrictEqual(parsed.candidates.map((w) => w.no), ['10', '12']);
  assert.match(Mobo.loadingSummaryText(parsed), /حدس نزدم/);
});

test('parser بارگیری موبو نبود حواله و بیش‌بارگیری را هشدار می‌دهد', () => {
  const missing = Mobo.parseLoadingCommand(loadingState, 'بارگیری آقای ناموجود رو بیار پنج کارتن بار کن');
  assert.strictEqual(missing.status, 'not_found');
  const over = Mobo.parseLoadingCommand(loadingState, 'بارگیری حواله ۱۰ بیست کارتن بار کن');
  assert.strictEqual(over.status, 'matched');
  assert.strictEqual(over.allocations.reduce((s, l) => s + l.cartons, 0), 11);
  assert.match(over.warnings.join(' '), /بیشتر از مانده/);
});

test('دستور ناوبری بارگیری، دستور پر کردن بارگیری محسوب نمی‌شود', () => {
  assert.strictEqual(Mobo.parseLoadingCommand(loadingState, 'برو به بارگیری').isLoadingCommand, false);
});

test('parser گزارش موبو بالای، زیر و بین متراژ را با عدد فارسی و واژه‌ای می‌فهمد', () => {
  const above = Mobo.parseDailyReportCommand(loadingState, 'گزارش روزانه موجودی بالای ۵۰ متر فایل بده');
  assert.strictEqual(above.isReportCommand, true);
  assert.strictEqual(above.from, 50);
  assert.strictEqual(above.to, null);
  assert.strictEqual(above.output, 'pdf');
  assert.strictEqual(above.rowCount, 1);
  assert.strictEqual(above.totalM2, 80);

  const below = Mobo.parseDailyReportCommand(loadingState, 'گزارش موجودی زیر پنجاه متر');
  assert.strictEqual(below.from, null);
  assert.strictEqual(below.to, 50);
  assert.strictEqual(below.rowCount, 1);

  const between = Mobo.parseDailyReportCommand(loadingState, 'گزارش روزانه بین بیست تا پنجاه متر برند حافظ');
  assert.strictEqual(between.from, 20);
  assert.strictEqual(between.to, 50);
  assert.strictEqual(between.brand, 'حافظ');
  assert.strictEqual(between.rowCount, 1);
  assert.match(Mobo.dailyReportSummaryText(between), /۱ ردیف/);
});

test('parser گزارش موبو طرح، سایز و چاپ را می‌فهمد و پرسش موجودی ساده را نمی‌گیرد', () => {
  const parsed = Mobo.parseDailyReportCommand(loadingState, 'گزارش موجودی طرح آفتاب سایز 60 در 60 چاپ کن');
  assert.strictEqual(parsed.query, 'آفتاب');
  assert.strictEqual(parsed.size, '60x60');
  assert.strictEqual(parsed.output, 'print');
  assert.strictEqual(parsed.rowCount, 1);
  assert.strictEqual(Mobo.parseDailyReportCommand(loadingState, 'موجودی آفتاب چقدره').isReportCommand, false);
});

test('بدنه درخواست مدل هوشمند با مدل‌های reasoning جدید سازگار است', () => {
  const body = moboChat._test.providerBody('gpt-6-luna', [{ role: 'user', content: 'سلام' }]);
  assert.strictEqual(body.model, 'gpt-6-luna');
  assert.strictEqual(body.max_completion_tokens, 700);
  assert.strictEqual(body.reasoning_effort, 'low');
  assert.strictEqual('temperature' in body, false);
  assert.strictEqual('max_tokens' in body, false);
});
