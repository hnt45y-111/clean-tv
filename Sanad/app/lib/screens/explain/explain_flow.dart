import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../data/mock.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../../data/models.dart';
import '../lawyers/lawyers_screen.dart';

/// «سند يشرحلك»: التصوير ← القراءة ← الشرح ← المصطلحات والخطوة الجاية.
/// بالنسخة التجريبية القراءة محاكاة بنتيجة مثال (تبليغ بموعد جلسة).
class ExplainFlow extends StatefulWidget {
  const ExplainFlow({super.key});
  @override
  State<ExplainFlow> createState() => _ExplainFlowState();
}

enum _S { camera, reading, result }

class _ExplainFlowState extends State<ExplainFlow> {
  _S _s = _S.camera;
  int _done = 0;
  Timer? _t;

  static const _steps = ['قراءة النص', 'تحديد نوع الورقة', 'استخراج المواعيد'];

  void _capture() {
    setState(() {
      _s = _S.reading;
      _done = 0;
    });
    _t = Timer.periodic(const Duration(milliseconds: 900), (t) {
      if (!mounted) return;
      setState(() => _done++);
      if (_done > _steps.length) {
        t.cancel();
        setState(() => _s = _S.result);
      }
    });
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => switch (_s) {
        _S.camera => _camera(),
        _S.reading => _reading(),
        _S.result => _result(),
      };

  Widget _camera() => Scaffold(
        backgroundColor: SanadColors.basalt,
        appBar: const SanadHeader(title: 'سند يشرحلك', subtitle: 'صوّر أي ورقة رسمية'),
        body: Column(children: [
          Expanded(
            child: Container(
              margin: const EdgeInsets.all(20),
              decoration: BoxDecoration(gradient: const LinearGradient(colors: [Color(0xFF5B5446), SanadColors.basalt2], begin: Alignment.topRight, end: Alignment.bottomLeft), borderRadius: BorderRadius.circular(12)),
              child: Stack(children: [
                Positioned.fill(
                  child: Padding(
                    padding: const EdgeInsets.all(38),
                    child: Transform.rotate(
                      angle: -.04,
                      child: Container(
                        color: const Color(0xFFEFE9DC),
                        padding: const EdgeInsets.all(22),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          for (final w in [.6, 1.0, .92, 1.0, .75, 1.0, .88, .4]) FractionallySizedBox(widthFactor: w, child: Container(height: 5, margin: const EdgeInsets.only(bottom: 12), color: const Color(0xFFC9BFAE))),
                        ]),
                      ),
                    ),
                  ),
                ),
                Positioned.fill(child: Padding(padding: const EdgeInsets.all(18), child: CustomPaint(painter: _Corners()))),
              ]),
            ),
          ),
          Text('خلّي الورقة كلها داخل الإطار', style: T.small.copyWith(color: SanadColors.grayLight)),
          Padding(
            padding: const EdgeInsets.fromLTRB(30, 18, 30, 30),
            child: SafeArea(
              top: false,
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                IconButton(tooltip: 'من الصور', onPressed: _capture, icon: const Icon(Icons.photo_library_outlined, color: SanadColors.parchment)),
                Semantics(
                  button: true,
                  label: 'صوّر',
                  child: GestureDetector(
                    onTap: _capture,
                    child: Container(
                      width: 74,
                      height: 74,
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: SanadColors.parchment, width: 3)),
                      child: const DecoratedBox(decoration: BoxDecoration(shape: BoxShape.circle, color: SanadColors.gold)),
                    ),
                  ),
                ),
                IconButton(tooltip: 'من الملفات', onPressed: _capture, icon: const Icon(Icons.description_outlined, color: SanadColors.parchment)),
              ]),
            ),
          ),
        ]),
      );

  Widget _reading() => Scaffold(
        appBar: const LightHeader(title: 'سند يشرحلك'),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(28),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              const SteleLoader(title: 'دنقرا الورقة…', subtitle: 'نحدد نوعها، والتواريخ، والمطلوب منك'),
              const SizedBox(height: 26),
              SCard(
                child: Column(children: [
                  for (var i = 0; i < _steps.length; i++)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(children: [
                        Icon(i < _done ? Icons.check_circle : Icons.hourglass_empty, size: 20, color: i < _done ? SanadColors.palm : SanadColors.gray),
                        const SizedBox(width: 10),
                        Text(_steps[i], style: T.body.copyWith(color: i < _done ? SanadColors.basalt : SanadColors.gray)),
                      ]),
                    ),
                ]),
              ),
            ]),
          ),
        ),
      );

  Widget _result() => Scaffold(
        appBar: const SanadHeader(title: 'شنو هاي الورقة؟', subtitle: 'تبليغ بموعد جلسة'),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          DarkCard(
            child: Row(children: [
              const Icon(Icons.description_outlined, color: SanadColors.gold, size: 34),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('بالمختصر', style: T.subheading.copyWith(color: SanadColors.gold, fontWeight: FontWeight.w800)),
                  Text('المحكمة تبلّغك تحضر جلسة بقضية نفقة مرفوعة عليك.', style: T.body.copyWith(color: SanadColors.parchment)),
                ]),
              ),
            ]),
          ),
          const SizedBox(height: 14),
          const SectionTitle('شنو المطلوب منك'),
          SCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              for (final (i, t) in ['تحضر بنفسك أو بوكيل (محامي).', 'تجيب هويتك وأي أوراق عندك تخص القضية.', 'إذا ما حضرت، ممكن الجلسة تكمل بغيابك.'].indexed)
                Padding(padding: const EdgeInsets.symmetric(vertical: 3), child: Text('${'١٢٣'[i]}. $t', style: T.body)),
            ]),
          ),
          const SizedBox(height: 12),
          const DeadlineCard(Deadline('موعد الجلسة', 'الأحد ١٤ كانون الأول · ٩:٠٠ ص', 10, 30)),
          const SizedBox(height: 12),
          const SectionTitle('مصطلحات بالورقة'),
          const InfoRows([('«المدّعى عليه»', 'الشخص المرفوعة عليه الدعوى'), ('«تبليغ»', 'إخبار رسمي من المحكمة')]),
          const SizedBox(height: 12),
          const SectionTitle('الخطوة الجاية'),
          _action(Icons.event_outlined, 'أضف الجلسة لتقويمي', 'نذكّرك قبلها بثلاث أيام', () => _snack('انضافت الجلسة لتقويمك.')),
          _action(Icons.lock_outline, 'احفظ الورقة بالخزنة', 'مشفّرة', () => _snack('انحفظت الورقة بالخزنة.')),
          _action(Icons.chat_bubble_outline, 'اسأل محامي عنها', 'استشارة من ${'٢٠٬٠٠٠'} د.ع', _askLawyer),
          const SizedBox(height: 10),
          const NoteBox('هذا شرح مبسّط للتوضيح، مو رأي قانوني. النسخة التجريبية تعرض مثال ثابت.', tone: NoteTone.gold),
          const SizedBox(height: 14),
          SanadButton('اسأل محامي', icon: Icons.chat_bubble_outline, onPressed: _askLawyer),
        ]),
      );

  void _askLawyer() => Navigator.of(context).push(MaterialPageRoute(builder: (_) => LawyersScreen(specialty: Mock.specialties.first)));

  void _snack(String m) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(m)));

  Widget _action(IconData i, String t, String s, VoidCallback onTap) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: SCard(
          onTap: onTap,
          child: Row(children: [
            Icon(i),
            const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(t, style: T.bodyStrong), Text(s, style: T.small)])),
            const Icon(Icons.chevron_left, color: SanadColors.gray),
          ]),
        ),
      );
}

class _Corners extends CustomPainter {
  @override
  void paint(Canvas c, Size s) {
    final p = Paint()
      ..color = SanadColors.gold
      ..strokeWidth = 4
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    const l = 34.0;
    for (final (x, y, dx, dy) in [(0.0, 0.0, 1.0, 1.0), (s.width, 0.0, -1.0, 1.0), (0.0, s.height, 1.0, -1.0), (s.width, s.height, -1.0, -1.0)]) {
      c.drawLine(Offset(x, y), Offset(x + l * dx, y), p);
      c.drawLine(Offset(x, y), Offset(x, y + l * dy), p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
