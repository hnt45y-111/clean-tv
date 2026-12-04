import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/format.dart';
import '../../data/mock.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../../data/models.dart';
import '../common/common.dart';

/// محامي الطوارئ: نوع الحالة ← الموقع والتأكيد ← البحث ← المحامي بالطريق.
class EmergencyFlow extends StatefulWidget {
  const EmergencyFlow({super.key});
  @override
  State<EmergencyFlow> createState() => _EmergencyFlowState();
}

enum _Stage { type, confirm, searching, onTheWay }

class _EmergencyFlowState extends State<EmergencyFlow> {
  _Stage _stage = _Stage.type;
  String _kind = '';
  String _place = 'مركز شرطة الكرّادة';
  final _em = <ChatMessage>[ChatMessage('أني بالطريق. شنو اسم الشخص الموقوف؟ ولا توقّعون على أي ورقة لحد ما أوصل.', me: false, time: 'الآن')];

  void _pickPlace() => showModalBottomSheet<void>(
        context: context,
        builder: (ctx) => SafeArea(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            for (final p in const ['مركز شرطة الكرّادة', 'مركز شرطة المنصور', 'مركز شرطة الكاظمية', 'محكمة تحقيق الرصافة'])
              ListTile(
                leading: const Icon(Icons.place_outlined),
                title: Text(p, style: T.bodyStrong),
                trailing: p == _place ? const Icon(Icons.check, color: SanadColors.palm) : null,
                onTap: () {
                  setState(() => _place = p);
                  Navigator.pop(ctx);
                },
              ),
          ]),
        ),
      );
  int _elapsed = 0;
  int _eta = 12;
  Timer? _t;

  static const _kinds = [
    (Icons.lock_outline, 'اعتقال أو توقيف', 'إلك أو لقريبك'),
    (Icons.car_crash_outlined, 'حادث سير', 'إصابات أو أضرار'),
    (Icons.shield_outlined, 'تهديد أو اعتداء', 'تحتاج حماية قانونية'),
    (Icons.more_horiz, 'شي ثاني عاجل', 'احچيلنا شنو صاير'),
  ];

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  void _search() {
    setState(() {
      _stage = _Stage.searching;
      _elapsed = 0;
    });
    _t?.cancel();
    _t = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return;
      setState(() => _elapsed++);
      if (_elapsed >= 4) {
        t.cancel();
        setState(() => _stage = _Stage.onTheWay);
        _t = Timer.periodic(const Duration(seconds: 6), (_) {
          if (mounted && _eta > 1) setState(() => _eta--);
        });
      }
    });
  }

  @override
  Widget build(BuildContext context) => PopScope(
        canPop: _stage == _Stage.type || _stage == _Stage.onTheWay,
        onPopInvokedWithResult: (didPop, _) {
          if (didPop) return;
          _t?.cancel();
          setState(() => _stage = _stage == _Stage.searching ? _Stage.confirm : _Stage.type);
        },
        child: switch (_stage) {
          _Stage.type => _typeView(),
          _Stage.confirm => _confirmView(),
          _Stage.searching => _searchingView(),
          _Stage.onTheWay => _onTheWayView(),
        },
      );

  Widget _typeView() => Scaffold(
        appBar: const SanadHeader(title: 'محامي طوارئ', subtitle: '٢٤ ساعة · أقرب محامي متاح يقبل خلال دقائق', color: SanadColors.ember),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          Text('شنو صاير؟', style: T.heading),
          const SizedBox(height: 10),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.2,
            children: [
              for (final (icon, title, sub) in _kinds)
                SCard(
                  onTap: () => setState(() {
                    _kind = title;
                    _stage = _Stage.confirm;
                  }),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                    Icon(icon, size: 30, color: SanadColors.ember),
                    Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title, style: T.bodyStrong), Text(sub, style: T.small.copyWith(fontSize: 12))]),
                  ]),
                ),
            ],
          ),
          const SizedBox(height: 14),
          const NoteBox('إذا أكو خطر على حياة أحد، اتصل بالطوارئ أولاً.', tone: NoteTone.ember, icon: Icons.warning_amber_rounded),
        ]),
      );

  Widget _confirmView() => Scaffold(
        appBar: SanadHeader(title: _kind, subtitle: 'تأكيد الطلب', color: SanadColors.ember),
        body: ListView(padding: EdgeInsets.zero, children: [
          const _MapBox(height: 190),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              SCard(
                child: Row(children: [
                  const Icon(Icons.place, color: SanadColors.ember),
                  const SizedBox(width: 10),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(_place, style: T.bodyStrong), Text('تم تحديده من موقعك', style: T.small)])),
                  TextButton(onPressed: _pickPlace, child: const Text('غيّر')),
                ]),
              ),
              const SizedBox(height: 10),
              const TextField(minLines: 2, maxLines: 4, decoration: InputDecoration(labelText: 'شنو صار باختصار؟ (اختياري)', suffixIcon: Icon(Icons.mic_none))),
              const SizedBox(height: 10),
              const InfoRows([('أجور الحضور العاجل', 'تبين قبل القبول'), ('الدفع', 'محجوز لحد الوصول')]),
              const SizedBox(height: 18),
              SanadButton('اطلب محامي هسه', kind: BtnKind.emergency, icon: Icons.emergency_outlined, onPressed: () {
                HapticFeedback.heavyImpact();
                _search();
              }),
            ]),
          ),
        ]),
      );

  Widget _searchingView() => AnnotatedRegion(
        value: SystemUiOverlayStyle.light,
        child: Scaffold(
          backgroundColor: SanadColors.basalt,
          body: CuneiformTexture(
            child: SafeArea(
              child: Column(children: [
                const Spacer(),
                const _Pulse(),
                const SizedBox(height: 22),
                Text('ندوّر على أقرب محامي…', style: T.heading.copyWith(color: SanadColors.parchment)),
                Text('بلّغنا ٦ محامين قريبين منك', style: T.small.copyWith(color: SanadColors.grayLight)),
                const SizedBox(height: 10),
                Text(ar('0:${_elapsed.toString().padLeft(2, '0')}'), style: T.number.copyWith(fontSize: 30, color: SanadColors.gold)),
                const Spacer(),
                Padding(
                  padding: const EdgeInsets.all(20),
                  child: OutlinedButton(
                    style: OutlinedButton.styleFrom(foregroundColor: SanadColors.parchment, side: const BorderSide(color: SanadColors.parchment), minimumSize: const Size.fromHeight(50), shape: const StadiumBorder()),
                    onPressed: () {
                      _t?.cancel();
                      setState(() => _stage = _Stage.confirm);
                    },
                    child: const Text('إلغاء'),
                  ),
                ),
              ]),
            ),
          ),
        ),
      );

  Widget _onTheWayView() {
    final l = Mock.lawyer('haider');
    return Scaffold(
      appBar: SanadHeader(title: 'المحامي بالطريق', subtitle: '${l.name} قبل الطلب'),
      body: ListView(padding: EdgeInsets.zero, children: [
        const _MapBox(height: 220),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            SCard(
              child: Row(children: [
                LawyerAvatar(l, width: 50),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [Text(l.name, style: T.bodyStrong), const SizedBox(width: 4), const VerifiedBadge()]),
                    Text('${l.specialty} · ${ar(l.years)} سنة خبرة', style: T.small),
                  ]),
                ),
                BigStat(ar(_eta), 'دقيقة'),
              ]),
            ),
            const SizedBox(height: 10),
            InfoRows([('أجور الحضور', moneyIqd(100000)), ('حالة المبلغ', 'محجوز')]),
            const SizedBox(height: 14),
            Row(children: [
              Expanded(child: SanadButton('اتصل', icon: Icons.phone_outlined, onPressed: () => push(context, CallScreen(lawyer: l, regular: true)))),
              const SizedBox(width: 10),
              Expanded(child: SanadButton('راسله', kind: BtnKind.secondary, icon: Icons.chat_bubble_outline, onPressed: () => push(
                    context,
                    ThreadScreen(
                      title: l.name,
                      subtitle: 'طوارئ · بالطريق',
                      color: SanadColors.ember,
                      messages: () => _em,
                      onSend: (m) => setState(() => _em.add(m)),
                      replies: const ['وصلت رسالتك. لا توقّعون على أي ورقة لحد ما أوصل.', 'باقي ١٠ دقائق تقريباً.'],
                    ),
                  ))),
            ]),
            const SizedBox(height: 10),
            const NoteBox('شارك الموقع ويا أهلك؟ نرسل رابط متابعة برسالة.', tone: NoteTone.light, icon: Icons.share_outlined),
            const SizedBox(height: 10),
            const NoteBox('النسخة التجريبية: الطلب والمحامي محاكاة.', tone: NoteTone.gold),
          ]),
        ),
      ]),
    );
  }
}

class _Pulse extends StatefulWidget {
  const _Pulse();
  @override
  State<_Pulse> createState() => _PulseState();
}

class _PulseState extends State<_Pulse> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1600))..repeat();
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox(
        width: 200,
        height: 200,
        child: AnimatedBuilder(
          animation: _c,
          builder: (context, _) => Stack(alignment: Alignment.center, children: [
            for (var k = 0; k < 2; k++)
              Builder(builder: (_) {
                final v = (_c.value + k * .5) % 1;
                return Container(
                  width: 90 + 110 * v,
                  height: 90 + 110 * v,
                  decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: SanadColors.ember.withValues(alpha: 1 - v), width: 2)),
                );
              }),
            const Stele(height: 64, color: SanadColors.ember, sun: SanadColors.gold),
          ]),
        ),
      );
}

/// خريطة مبسّطة (بديل مؤقت لحد ربط خدمة الخرائط).
class _MapBox extends StatelessWidget {
  const _MapBox({required this.height});
  final double height;
  @override
  Widget build(BuildContext context) => SizedBox(
        height: height,
        child: CustomPaint(
          painter: _MapPainter(),
          child: Center(
            child: Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(shape: BoxShape.circle, color: SanadColors.ember.withValues(alpha: .18)),
              alignment: Alignment.center,
              child: Container(width: 18, height: 18, decoration: BoxDecoration(shape: BoxShape.circle, color: SanadColors.ember, border: Border.all(color: Colors.white, width: 3))),
            ),
          ),
        ),
      );
}

class _MapPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size s) {
    canvas.drawRect(Offset.zero & s, Paint()..color = const Color(0xFFE6DECF));
    final road = Paint()..color = const Color(0xFFF4EFE6)..strokeWidth = 10;
    for (final y in [.25, .55]) {
      canvas.drawLine(Offset(0, s.height * y), Offset(s.width, s.height * y), road);
    }
    for (final x in [.2, .5, .8]) {
      canvas.drawLine(Offset(s.width * x, 0), Offset(s.width * x, s.height), road);
    }
    final river = Path()
      ..moveTo(-10, s.height * .8)
      ..cubicTo(s.width * .3, s.height * .65, s.width * .55, s.height * .95, s.width + 10, s.height * .7);
    canvas.drawPath(river, Paint()..color = const Color(0xFFB9C7D9)..strokeWidth = 16..style = PaintingStyle.stroke);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
