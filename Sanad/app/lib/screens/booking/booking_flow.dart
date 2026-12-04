import 'package:material_ui/material_ui.dart';

import '../../core/app_state.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../chat/chat_screen.dart';
import '../../core/format.dart';
import '../wallet/wallet.dart';

/// الحجز بثلاث خطوات: النوع ← الموعد ← الدفع المضمون، ثم التأكيد.
class BookingFlow extends StatefulWidget {
  const BookingFlow({super.key, required this.lawyer, this.price, this.summary});
  final Lawyer lawyer;

  /// سعر عرض متفق عليه (عروض الأسعار)، أو ٠ ضمن باقة الشركة.
  final int? price;
  final String? summary;
  @override
  State<BookingFlow> createState() => _BookingFlowState();
}

class _BookingFlowState extends State<BookingFlow> {
  int _step = 0;
  ConsultType _type = ConsultType.written;
  late final _summary = TextEditingController(text: widget.summary ?? '');
  String? _attached;
  int _day = 1;
  String? _slot;
  late int _pay = AppScope.read(context).balance > 0 ? 0 : 1;
  bool _paying = false;

  static const _days = [('سبت', '١٣'), ('أحد', '١٤'), ('اثنين', '١٥'), ('ثلاثاء', '١٦'), ('أربعاء', '١٧'), ('خميس', '١٨')];
  static const _slots = ['١٠:٠٠ ص', '١١:٣٠ ص', '١:٠٠ م', '٤:٠٠ م', '٧:٠٠ م', '٨:٣٠ م'];
  static const _taken = {'١٠:٠٠ ص', '٤:٠٠ م'};
  static const _payments = [(Icons.savings_outlined, walletMethod), (Icons.account_balance_wallet_outlined, 'زين كاش'), (Icons.credit_card, 'FIB'), (Icons.credit_card, 'كي كارد')];

  int get _price => widget.price ?? widget.lawyer.prices[_type]!;
  bool get _short => _payments[_pay].$2 == walletMethod && AppScope.read(context).balance < _price;

  bool get _canNext => switch (_step) {
        0 => _summary.text.trim().length >= 10,
        1 => !_type.needsSlot || _slot != null,
        _ => !_paying && !_short,
      };

  Future<void> _next() async {
    if (_step < 2) {
      setState(() => _step++);
      return;
    }
    setState(() => _paying = true);
    await Future<void>.delayed(const Duration(milliseconds: 1200)); // محاكاة بوابة الدفع
    if (!mounted) return;
    final s = AppScope.read(context);
    final b = s.book(
      lawyer: widget.lawyer,
      type: _type,
      summary: _attached == null ? _summary.text : '${_summary.text}\n📎 $_attached',
      price: _price,
      slot: _type.needsSlot ? '${_days[_day].$1} ${_days[_day].$2} · $_slot' : null,
      payment: _price == 0 ? 'باقة الشركة' : _payments[_pay].$2,
    );
    Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => BookingDone(booking: b)));
  }

  @override
  Widget build(BuildContext context) => PopScope(
        canPop: _step == 0,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) setState(() => _step--);
        },
        child: Scaffold(
          appBar: SanadHeader(title: ['استشارة ويا ${widget.lawyer.name.split(' ').first}', 'اختار الوقت', 'الدفع'][_step], subtitle: 'الخطوة ${ar(_step + 1)} من ٣'),
          body: Column(children: [
            Padding(padding: const EdgeInsets.fromLTRB(16, 14, 16, 0), child: StepsBar(_step + 1, 3)),
            Expanded(child: ListView(padding: const EdgeInsets.all(16), children: switch (_step) { 0 => _typeStep(), 1 => _timeStep(), _ => _payStep() })),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 14),
                child: _paying
                    ? const Padding(padding: EdgeInsets.all(8), child: SteleLoader(title: 'ندفع بأمان…'))
                    : SanadButton(_step == 2 ? (_price == 0 ? 'أكّد الطلب' : 'ادفع ${moneyIqd(_price)}') : 'التالي', icon: _step == 2 ? Icons.lock_outline : null, onPressed: _canNext ? _next : null),
              ),
            ),
          ]),
        ),
      );

  List<Widget> _typeStep() => [
        for (final t in ConsultType.values) ...[
          OptionCard(
            icon: switch (t) { ConsultType.written => Icons.chat_bubble_outline, ConsultType.call => Icons.phone_outlined, ConsultType.video => Icons.videocam_outlined },
            title: t.label,
            subtitle: t.detail,
            trailing: money(widget.lawyer.prices[t]!),
            selected: _type == t,
            onTap: () => setState(() => _type = t),
          ),
          const SizedBox(height: 8),
        ],
        const SizedBox(height: 6),
        TextField(
          controller: _summary,
          minLines: 3,
          maxLines: 6,
          onChanged: (_) => setState(() {}),
          decoration: const InputDecoration(labelText: 'اكتب مشكلتك باختصار', hintText: 'مثلاً: زوجي ما يصرف على الأطفال من ٤ أشهر…', alignLabelWithHint: true),
        ),
        const SizedBox(height: 8),
        SCard(
          onTap: _attach,
          child: Row(children: [
            Icon(_attached == null ? Icons.attach_file : Icons.check_circle, color: _attached == null ? null : SanadColors.palm),
            const SizedBox(width: 10),
            Expanded(child: Text(_attached ?? 'أرفق مستند من الخزنة', style: T.bodyStrong)),
            Text(_attached == null ? 'اختياري' : 'غيّر', style: T.small),
          ]),
        ),
      ];

  List<Widget> _timeStep() => [
        if (!_type.needsSlot)
          const NoteBox('الاستشارة الكتابية ما تحتاج موعد: تبدي هسه، والمحامي يرد خلال ٢٤ ساعة.', tone: NoteTone.palm, icon: Icons.check)
        else ...[
          Text('اختار اليوم', style: T.label),
          const SizedBox(height: 8),
          Row(children: [
            for (var i = 0; i < _days.length; i++)
              Expanded(
                child: GestureDetector(
                  onTap: () => setState(() {
                    _day = i;
                    _slot = null;
                  }),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 150),
                    margin: const EdgeInsets.symmetric(horizontal: 2),
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: BoxDecoration(color: i == _day ? SanadColors.basalt : SanadColors.parchmentLight, borderRadius: BorderRadius.circular(10)),
                    child: Column(children: [
                      Text(_days[i].$1, style: T.small.copyWith(fontSize: 11, color: i == _day ? SanadColors.grayLight : null)),
                      Text(_days[i].$2, style: T.number.copyWith(color: i == _day ? SanadColors.parchment : null)),
                    ]),
                  ),
                ),
              ),
          ]),
          const SizedBox(height: 16),
          Text('اختار الوقت', style: T.label),
          const SizedBox(height: 8),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final t in _slots)
              _taken.contains(t)
                  ? Opacity(opacity: .4, child: Pill(t))
                  : Pill(t, selected: _slot == t, onTap: () => setState(() => _slot = t)),
          ]),
          const SizedBox(height: 10),
          Text('الأوقات الباهتة محجوزة.', style: T.small),
        ],
      ];

  void _attach() {
    final docs = AppScope.read(context).vault;
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: ListView(shrinkWrap: true, padding: const EdgeInsets.fromLTRB(16, 0, 16, 16), children: [
          Text('اختار من الخزنة', style: T.heading),
          for (final d in docs)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: Icon(d.image ? Icons.image_outlined : Icons.picture_as_pdf_outlined),
              title: Text(d.name, style: T.bodyStrong),
              subtitle: Text(d.folder, style: T.small),
              onTap: () {
                setState(() => _attached = d.name);
                Navigator.pop(ctx);
              },
            ),
        ]),
      ),
    );
  }

  List<Widget> _payStep() => _price == 0
      ? [
          InfoRows([('استشارة ${_type.label}', 'ضمن الباقة'), ('المجموع', moneyIqd(0))], boldLast: true),
          const SizedBox(height: 10),
          const NoteBox('هذا الطلب ينحسب من باقة شركتك الشهرية.', tone: NoteTone.palm, icon: Icons.apartment_outlined),
        ]
      : [
        InfoRows([('استشارة ${_type.label}', money(_price)), ('رسوم الخدمة', '٠'), ('المجموع', moneyIqd(_price))], boldLast: true),
        const SizedBox(height: 14),
        Text('طريقة الدفع', style: T.label),
        const SizedBox(height: 8),
        for (var i = 0; i < _payments.length; i++) ...[
          OptionCard(
            icon: _payments[i].$1,
            title: _payments[i].$2,
            subtitle: i == 0 ? 'رصيدك: ${moneyIqd(AppScope.of(context).balance)}' : null,
            selected: _pay == i,
            onTap: () => setState(() => _pay = i),
          ),
          const SizedBox(height: 8),
        ],
        if (_short) ...[
          NoteBox('رصيدك ما يكفي. اشحن ببطاقة أو اختار طريقة ثانية.', tone: NoteTone.ember, icon: Icons.info_outline),
          const SizedBox(height: 6),
          SanadButton('اشحن رصيدك', kind: BtnKind.gold, icon: Icons.add_card, onPressed: () async {
            await Navigator.of(context).push(MaterialPageRoute(builder: (_) => const RedeemScreen()));
            if (mounted) setState(() {});
          }),
          const SizedBox(height: 8),
        ],
        const SizedBox(height: 4),
        const NoteBox('دفع مضمون: المبلغ ينحجز عند سند، وما يوصل للمحامي إلا بعد ما تستلم الاستشارة. وإذا ما بدى بالوقت، فلوسك ترجع كاملة.', tone: NoteTone.palm, icon: Icons.verified_user_outlined),
        const SizedBox(height: 8),
        Text('النسخة التجريبية: الدفع محاكاة، وما ينسحب أي مبلغ.', style: T.small),
      ];
}

class BookingDone extends StatelessWidget {
  const BookingDone({super.key, required this.booking});
  final Booking booking;
  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: ListView(padding: const EdgeInsets.all(20), children: [
            const SizedBox(height: 30),
            const Center(child: SuccessMark()),
            const SizedBox(height: 14),
            Text('تم الحجز', style: T.title, textAlign: TextAlign.center),
            Text('المبلغ محجوز بأمان لحد ما تخلص الاستشارة.', style: T.body, textAlign: TextAlign.center),
            const SizedBox(height: 20),
            DarkCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Expanded(child: Text('حالة المبلغ', style: T.small.copyWith(color: SanadColors.grayLight))),
                  const Badge2('محجوز', bg: SanadColors.gold, fg: SanadColors.basalt),
                ]),
                Text(moneyIqd(booking.price), style: T.number.copyWith(fontSize: 24, color: SanadColors.parchment)),
                Text('يتحرّر بعد ما تأكّد الاستلام، أو تلقائياً بعد ٤٨ ساعة إذا ما اعترضت.', style: T.small.copyWith(color: SanadColors.grayLight)),
              ]),
            ),
            const SizedBox(height: 12),
            InfoRows([
              ('رقم الحجز', booking.id),
              ('المحامي', booking.lawyer.name),
              ('النوع', booking.type.label),
              if (booking.slot != null) ('الموعد', booking.slot!) else ('الرد المتوقع', 'خلال ٢٤ ساعة'),
              ('الدفع', booking.payment),
            ]),
            const SizedBox(height: 22),
            SanadButton('افتح المحادثة', icon: Icons.chat_bubble_outline, onPressed: () => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => ChatScreen(booking: booking)))),
          ]),
        ),
      );
}
