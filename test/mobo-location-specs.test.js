const test = require('node:test');
const assert = require('node:assert');
const Mobo = require('../lib/mobo-core.js');

const state = {
  items: [
    {
      id: '1', code: 'A-101', name: 'طرح آفتاب', size: '60×60', grade: '1',
      brand: 'ستاره', stockM2: 200, m2PerCarton: 1.44, sheetsPerCarton: 4,
      cartonsPerPallet: 40, weightPerCarton: 25,
      location: 'A3 + A4', cellStock: { A3: 80, A4: 120 }
    },
    {
      id: '2', code: 'B-202', name: 'طرح مهتاب', size: '80×80', grade: '2',
      stockM2: 96, m2PerCarton: 1.92, cartonsPerPallet: 30,
      location: 'B2', cellStock: { B2: 96 }
    }
  ],
  waybills: [],
  incomings: []
};

function dictate(utterances, st) {
  let session = null;
  const results = [];
  for (const text of utterances) {
    const result = Mobo.applyDictationUtterance(st || state, session, text);
    session = result.session;
    results.push(result);
  }
  return { session, results, last: results[results.length - 1] };
}

test('چند جایگاه: وسط دیکته سؤال نیست، بعد از تمام شد می‌پرسد و جواب صوتی ثبت می‌شود', () => {
  const { session, results, last } = dictate([
    'حواله خروجی جدید بیار', 'شماره حواله ۱۲۳', 'مشتری احمدی', 'شهر یزد',
    'ده کارتن آفتاب', 'پنج کارتن مهتاب', 'تمام شد', 'از ای چهار کم کن'
  ]);
  // وسط دیکته هیچ پرسشی نیست.
  for (const result of results.slice(0, 6)) {
    assert.doesNotMatch(result.status || '', /از کدام جایگاه/);
  }
  const question = results[6];
  assert.strictEqual(question.action, 'location_question');
  assert.match(question.summary, /از کدام جایگاه کم شود؟/);
  assert.match(question.summary, /A3 \(۸۰ متر\)، A4 \(۱۲۰ متر\)/);
  assert.deepStrictEqual(question.locationQuestion.options.map((o) => o.code), ['A3', 'A4']);
  assert.strictEqual(last.action, 'finish');
  assert.strictEqual(session.lines[0].location, 'A4');
  // یک جایگاه: خودش همان را گذاشته و سؤالی برایش نشده.
  assert.strictEqual(session.lines[1].location, 'B2');
  assert.match(last.summary, /جایگاه A4/);
  assert.match(last.summary, /جایگاه B2/);
  assert.match(last.summary, /ثبتش نکردم/);
});

test('جواب متنی، دکمه‌ای و ترتیبی به پرسش جایگاه', () => {
  for (const answer of ['A3', 'جایگاه A3', 'ای سه', 'اولی', 'سه']) {
    const { session, last } = dictate([
      'حواله خروجی جدید بیار', 'شماره 1', 'مشتری احمدی', 'شهر یزد',
      'ده کارتن آفتاب', 'تمام شد', answer
    ]);
    assert.strictEqual(last.action, 'finish', answer);
    assert.strictEqual(session.lines[0].location, 'A3', answer);
  }
  // جواب نامفهوم: دوباره می‌پرسد، حدس نمی‌زند.
  const retry = dictate([
    'حواله خروجی جدید بیار', 'شماره 1', 'مشتری احمدی', 'شهر یزد',
    'ده کارتن آفتاب', 'تمام شد', 'نمی‌دونم'
  ]);
  assert.strictEqual(retry.last.action, 'location_question');
  assert.match(retry.last.summary, /متوجه نشدم/);
  assert.strictEqual(retry.session.lines[0].location, '');
  // رد کردن پرسش با تمام شد دوباره: خلاصه با هشدار و کمبود جایگاه.
  const skipped = dictate([
    'حواله خروجی جدید بیار', 'شماره 1', 'مشتری احمدی', 'شهر یزد',
    'ده کارتن آفتاب', 'تمام شد', 'تمام شد'
  ]);
  assert.strictEqual(skipped.last.action, 'finish');
  assert.match(skipped.last.summary, /جایگاه «طرح آفتاب» انتخاب نشده/);
  assert.match(skipped.last.summary, /کم است: جایگاه «طرح آفتاب»/);
});

test('جایگاه صریح وسط دیکته پرسش آخر را حذف می‌کند', () => {
  const { session, last } = dictate([
    'حواله خروجی جدید بیار', 'شماره 1', 'مشتری احمدی', 'شهر یزد',
    'ده کارتن آفتاب', 'جایگاه A3', 'تمام شد'
  ]);
  assert.strictEqual(last.action, 'finish');
  assert.strictEqual(session.lines[0].location, 'A3');
});

test('مشخصات طرح در دیکته و خلاصه: سایز، متراژ کارتن و پالت و جمع', () => {
  const { results, last } = dictate([
    'حواله خروجی جدید بیار', 'شماره 1', 'مشتری احمدی', 'شهر یزد',
    'پنجاه کارتن آفتاب', 'تمام شد', 'A4'
  ]);
  assert.match(results[4].status, /سایز 60×60/);
  assert.match(results[4].status, /هر کارتن ۱٫۴۴ متر \(۴ برگ\)/);
  assert.match(results[4].status, /هر پالت ۴۰ کارتن \(۵۷٫۶ متر\)/);
  assert.match(results[4].status, /جمع ۷۲ متر/);
  assert.match(results[4].status, /۱ پالت کامل و ۱۰ کارتن/);
  assert.match(last.summary, /جمع کل: ۵۰ کارتن · ۷۲ مترمربع/);
  assert.match(last.spokenSummary, /جایگاه ای 4/);
});

test('مشخصات ناقص و نبود جایگاه یا موجودی در خلاصه هشدار دارد', () => {
  const incomplete = {
    items: [
      { id: 'x', code: 'X-1', name: 'طرح ناقص', size: '', stockM2: 50, m2PerCarton: 0, location: '' },
      {
        id: 'y', code: 'Y-1', name: 'طرح صفر', size: '60×60', stockM2: 0,
        m2PerCarton: 1.44, cartonsPerPallet: 40,
        location: 'A3 + A4', cellStock: { A3: 0, A4: 0 }
      }
    ]
  };
  const { last } = dictate([
    'حواله خروجی جدید بیار', 'شماره 1', 'مشتری احمدی', 'شهر یزد',
    'ده کارتن ناقص', 'پنج کارتن صفر', 'تمام شد'
  ], incomplete);
  assert.strictEqual(last.action, 'finish'); // جایگاه موجودی‌داری نیست که بپرسد
  assert.match(last.summary, /مشخصات «طرح ناقص» ناقص است: سایز، متراژ هر کارتن، کارتن در پالت/);
  assert.match(last.summary, /برای «طرح ناقص» جایگاهی در موجودی ثبت نشده/);
  assert.match(last.summary, /موجودی «طرح صفر» در جایگاه‌هایش صفر است/);
  assert.match(last.summary, /متراژ کل حساب نشد/);
});

test('کمبود موجودی همان جایگاه انتخابی در خلاصه گفته می‌شود', () => {
  const { last } = dictate([
    'حواله خروجی جدید بیار', 'شماره 1', 'مشتری احمدی', 'شهر یزد',
    'ده کارتن آفتاب', 'تمام شد', 'A3'
  ], {
    items: [{
      id: '1', code: 'A-101', name: 'طرح آفتاب', size: '60×60',
      stockM2: 200, m2PerCarton: 1.44, cartonsPerPallet: 40,
      location: 'A3 + A4', cellStock: { A3: 10, A4: 190 }
    }]
  });
  assert.match(last.summary, /در جایگاه A3 برای ۱۰ کارتن کافی نیست/);
  assert.match(last.summary, /در این جایگاه: ۱۰ متر، نیاز: ۱۴٫۴ متر/);
});

test('دستور یک‌جمله‌ای: جایگاه یکتا خودش می‌نشیند و چند جایگاه هشدار می‌دهد', () => {
  const parsed = Mobo.parseWaybillCommand(state,
    'حواله خروجی شماره 9 برای احمدی شهر یزد ده کارتن آفتاب و پنج کارتن مهتاب');
  assert.strictEqual(parsed.lines[0].location, '');
  assert.strictEqual(parsed.lines[1].location, 'B2');
  assert.match(parsed.warnings.join('\n'), /جایگاه «طرح آفتاب» انتخاب نشده/);
  const summary = Mobo.waybillSummaryText(parsed);
  assert.match(summary, /سایز 60×60/);
  assert.match(summary, /هر پالت ۴۰ کارتن/);
  assert.match(summary, /جایگاه B2/);
});

test('مشخصات طرح در جستجوی موجودی و زمینه هوش مصنوعی', () => {
  const answer = Mobo.answerLocal(state, 'موجودی آفتاب چقدره', '2026-12-26');
  assert.match(answer.text, /سایز 60×60/);
  assert.match(answer.text, /هر کارتن ۱٫۴۴ متر/);
  assert.match(answer.text, /هر پالت ۴۰ کارتن \(۵۷٫۶ متر\)/);
  assert.match(answer.text, /جایگاه: A3 \(۸۰ متر\)، A4 \(۱۲۰ متر\)/);
  const context = Mobo.buildAiContext(state, 'طرح آفتاب', 'inventory', '2026-12-26');
  assert.strictEqual(context.matchingItems[0].cartonsPerPallet, 40);
  assert.strictEqual(context.matchingItems[0].m2PerPallet, 57.6);
  assert.deepStrictEqual(
    context.matchingItems[0].locationOptions.map((o) => o.code), ['A3', 'A4']);
});
