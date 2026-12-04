import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../data/demo.dart';
import '../../data/mock.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../booking/booking_flow.dart';
import '../common/common.dart';
import '../emergency/emergency_flow.dart';
import '../lawyers/lawyer_profile.dart';
import '../lawyers/lawyers_screen.dart';

// ================================================================ المساعد الذكي (توجيه، مو استشارة)
class AssistantScreen extends StatefulWidget {
  const AssistantScreen({super.key});
  @override
  State<AssistantScreen> createState() => _AssistantScreenState();
}

class _Msg {
  _Msg(this.text, {this.me = false, this.specialty, this.urgent = false});
  final String text;
  final bool me, urgent;
  final String? specialty;
}

class _AssistantScreenState extends State<AssistantScreen> {
  final _c = TextEditingController();
  final _scroll = ScrollController();
  final _msgs = <_Msg>[_Msg('هلا بيك. احچيلي مشكلتك بكلماتك، بالكتابة أو بالصوت، وأني أوجّهك للتخصص والمحامي المناسب.')];
  bool _typing = false;
  Timer? _t;

  static const _rules = <(List<String>, String, String)>[
    (['نفقة', 'طلاق', 'حضانة', 'زوج', 'زوجة', 'طليق', 'أطفال', 'مهر', 'زواج'], 'أحوال شخصية', 'هاي قضية أحوال شخصية (أسرة). الأوراق المهمة بالعادة: عقد الزواج، وهويات الأطفال، وأي دليل يخص المشكلة.'),
    (['إيجار', 'ايجار', 'بيت', 'أرض', 'عقار', 'مالك', 'سند', 'طابو', 'عقد'], 'عقارات', 'هذا موضوع عقارات وعقود. احفظ نسخة العقد وأي وصل دفع، ولا توقّع على شي جديد قبل المراجعة.'),
    (['شغل', 'راتب', 'فصل', 'شركة', 'مدير', 'عمل', 'خدمة'], 'عمل', 'هذا موضوع حقوق عمل. احفظ كل شي يثبت إنك اشتغلت: هوية الشركة، الرواتب، الرسائل.'),
    (['اعتقال', 'انعتقل', 'شرطة', 'توقيف', 'مركز', 'سرقة', 'ضرب', 'ابتزاز'], 'جنائي', 'هذا موضوع جنائي. إذا الموضوع عاجل (توقيف هسه)، استعمل محامي الطوارئ فوراً.'),
  ];

  void _answer(String q) {
    setState(() {
      _msgs.add(_Msg(q, me: true));
      _typing = true;
    });
    _toEnd();
    _t = Timer(const Duration(milliseconds: 1400), () {
      if (!mounted) return;
      final hit = _rules.where((r) => r.$1.any(q.contains)).firstOrNull;
      setState(() {
        _typing = false;
        _msgs.add(hit == null
            ? _Msg('فهمت. حتى أوجّهك صح، كلّي: الموضوع يخص أسرة، أو شغل، أو بيت وعقد، أو مشكلة ويا الشرطة؟')
            : _Msg(hit.$3, specialty: hit.$2, urgent: hit.$2 == 'جنائي'));
      });
      _toEnd();
    });
  }

  void _toEnd() => WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scroll.hasClients) _scroll.animateTo(_scroll.position.maxScrollExtent, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
      });

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const SanadHeader(title: 'المساعد الذكي', subtitle: 'توجيه أولي باللهجة · مو استشارة قانونية'),
        body: Column(children: [
          Expanded(
            child: ListView(controller: _scroll, padding: const EdgeInsets.all(14), children: [
              for (final m in _msgs) ...[
                Align(
                  alignment: m.me ? AlignmentDirectional.centerStart : AlignmentDirectional.centerEnd,
                  child: Container(
                    margin: const EdgeInsets.symmetric(vertical: 4),
                    padding: const EdgeInsets.all(12),
                    constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .8),
                    decoration: BoxDecoration(color: m.me ? SanadColors.basalt : SanadColors.parchmentLight, borderRadius: BorderRadius.circular(14)),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      if (!m.me) const Padding(padding: EdgeInsets.only(bottom: 4), child: SanadMark(width: 18)),
                      Text(m.text, style: T.body.copyWith(color: m.me ? SanadColors.parchment : SanadColors.basalt)),
                    ]),
                  ),
                ),
                if (m.specialty != null) ...[
                  const SizedBox(height: 4),
                  if (m.urgent) Padding(padding: const EdgeInsets.only(bottom: 8), child: SanadButton('محامي طوارئ هسه', kind: BtnKind.emergency, icon: Icons.emergency_outlined, onPressed: () => push(context, const EmergencyFlow()))),
                  Text('محامين مناسبين (${m.specialty})', style: T.label),
                  const SizedBox(height: 6),
                  for (final l in (Mock.lawyers.where((l) => l.specialty == m.specialty).isEmpty ? Mock.lawyers : Mock.lawyers.where((l) => l.specialty == m.specialty)).take(2))
                    Padding(padding: const EdgeInsets.only(bottom: 8), child: LawyerCard(l, onTap: () => push(context, LawyerProfile(lawyer: l)))),
                  TextButton(onPressed: () => push(context, LawyersScreen(specialty: m.specialty)), child: Text('شوف كل محامين ${m.specialty}', style: T.bodyStrong)),
                ],
              ],
              if (_typing) const Align(alignment: AlignmentDirectional.centerEnd, child: Padding(padding: EdgeInsets.all(10), child: WedgeDots(size: 14))),
              if (_msgs.length == 1) ...[
                const SizedBox(height: 10),
                Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final q in const ['طليقي ما يصرف على الأطفال', 'فصلوني من الشغل', 'المالك يريد يطلّعني', 'أخوي انعتقل'])
                    Pill(q, onTap: () => _answer(q)),
                ]),
              ],
            ]),
          ),
          Container(
            color: SanadColors.parchmentLight,
            padding: const EdgeInsets.all(8),
            child: SafeArea(
              top: false,
              child: Row(children: [
                Expanded(child: TextField(controller: _c, onChanged: (_) => setState(() {}), decoration: const InputDecoration(hintText: 'احچي مشكلتك…'))),
                const SizedBox(width: 6),
                IconButton.filled(
                  tooltip: _c.text.trim().isEmpty ? 'احچي بالصوت' : 'إرسال',
                  style: IconButton.styleFrom(backgroundColor: SanadColors.basalt),
                  onPressed: () {
                    final q = _c.text.trim().isEmpty ? 'زوجي ما يصرف علينا من ٤ أشهر (رسالة صوتية)' : _c.text.trim();
                    _c.clear();
                    _answer(q);
                  },
                  icon: Icon(_c.text.trim().isEmpty ? Icons.mic_none : Icons.send, color: SanadColors.parchment),
                ),
              ]),
            ),
          ),
        ]),
      );
}

// ================================================================ حاسبة الحقوق (تقدير توضيحي)
class CalculatorScreen extends StatefulWidget {
  const CalculatorScreen({super.key});
  @override
  State<CalculatorScreen> createState() => _CalculatorScreenState();
}

class _CalculatorScreenState extends State<CalculatorScreen> {
  int _tab = 0;
  double _income = 900000, _kids = 2, _salary = 750000, _years = 4;

  @override
  Widget build(BuildContext context) {
    final nLow = (_income * (.10 + .05 * _kids)).round() ~/ 1000 * 1000;
    final nHigh = (_income * (.15 + .07 * _kids)).round() ~/ 1000 * 1000;
    final eos = (_salary * _years * .5).round() ~/ 1000 * 1000;
    return Scaffold(
      appBar: const SanadHeader(title: 'حاسبة الحقوق', subtitle: 'تقدير أولي · مو حكم ولا رأي قانوني'),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        SegmentedPick(options: const ['النفقة', 'نهاية الخدمة', 'الإرث'], value: _tab, onChanged: (i) => setState(() => _tab = i)),
        const SizedBox(height: 16),
        if (_tab == 0) ...[
          _slider('دخل الطرف الملزم بالشهر', _income, 300000, 3000000, (v) => setState(() => _income = v), money: true),
          _slider('عدد الأطفال', _kids, 0, 6, (v) => setState(() => _kids = v), div: 6),
          _result('نطاق تقديري للنفقة الشهرية', '${money(nLow)} – ${money(nHigh)} د.ع'),
        ] else if (_tab == 1) ...[
          _slider('آخر راتب شهري', _salary, 300000, 3000000, (v) => setState(() => _salary = v), money: true),
          _slider('سنين الخدمة', _years, 1, 30, (v) => setState(() => _years = v), div: 29),
          _result('مبلغ تقديري لمستحقات نهاية الخدمة', moneyIqd(eos)),
        ] else ...[
          SCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Icon(Icons.account_tree_outlined, size: 30),
              const SizedBox(height: 8),
              Text('الإرث يحتاج محامي', style: T.heading),
              Text('الحصص تختلف حسب الورثة والحالة، فما نعطي رقم آلي حتى ما نغلّطك. محامي مختص يحسبها وياك بدقة.', style: T.body),
              const SizedBox(height: 12),
              SanadButton('اسأل محامي ميراث', icon: Icons.chat_bubble_outline, onPressed: () => push(context, BookingFlow(lawyer: Mock.lawyer('noor')))),
            ]),
          ),
        ],
        const SizedBox(height: 12),
        const NoteBox('النسخة التجريبية: الأرقام هنا للتوضيح بس، ومو محسوبة حسب القانون العراقي. بالنسخة النهائية تنراجع المعادلات من محامين.', tone: NoteTone.ember, icon: Icons.info_outline),
        if (_tab < 2) ...[
          const SizedBox(height: 12),
          SanadButton('راجع حالتي ويا محامي', onPressed: () => push(context, LawyersScreen(specialty: _tab == 0 ? 'أحوال شخصية' : 'عمل'))),
        ],
      ]),
    );
  }

  Widget _slider(String label, double v, double min, double max, ValueChanged<double> f, {bool money = false, int? div}) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: SCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [Expanded(child: Text(label, style: T.bodyStrong)), Text(money ? moneyIqd((v ~/ 1000 * 1000).toInt()) : ar(v.round()), style: T.number)]),
            Slider(value: v, min: min, max: max, divisions: div ?? 54, activeColor: SanadColors.basalt, inactiveColor: SanadColors.parchmentDark, onChanged: f),
          ]),
        ),
      );

  Widget _result(String label, String value) => DarkCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label, style: T.small.copyWith(color: SanadColors.grayLight)),
          Text(value, style: T.number.copyWith(color: SanadColors.gold, fontSize: 22)),
        ]),
      );
}

// ================================================================ اطلب عروض أسعار
class OffersScreen extends StatefulWidget {
  const OffersScreen({super.key});
  @override
  State<OffersScreen> createState() => _OffersScreenState();
}

class _OffersScreenState extends State<OffersScreen> {
  int _stage = 0, _topic = 0;
  final _c = TextEditingController();
  static const _topics = ['أحوال شخصية', 'عقارات', 'جنائي', 'عمل'];

  Future<void> _publish() async {
    setState(() => _stage = 1);
    await Future<void>.delayed(const Duration(seconds: 2));
    if (mounted) setState(() => _stage = 2);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: SanadHeader(title: 'اطلب عروض أسعار', subtitle: ['اكتب طلبك', 'ننشره للمحامين', 'العروض وصلت'][_stage]),
        body: switch (_stage) {
          0 => ListView(padding: const EdgeInsets.all(16), children: [
              Text('التخصص', style: T.label),
              const SizedBox(height: 6),
              Wrap(spacing: 8, runSpacing: 8, children: [for (var i = 0; i < _topics.length; i++) Pill(_topics[i], selected: _topic == i, onTap: () => setState(() => _topic = i))]),
              const SizedBox(height: 12),
              TextField(controller: _c, minLines: 4, maxLines: 8, onChanged: (_) => setState(() {}), decoration: const InputDecoration(labelText: 'شنو تحتاج بالضبط؟', alignLabelWithHint: true, hintText: 'مثلاً: أريد مراجعة عقد إيجار محل قبل التوقيع')),
              const SizedBox(height: 10),
              const NoteBox('طلبك يبين للمحامين بدون اسمك. تختار العرض اللي يناسبك، وتدفع بنفس الطريقة المضمونة.', tone: NoteTone.palm, icon: Icons.visibility_off_outlined),
              const SizedBox(height: 16),
              SanadButton('انشر الطلب', onPressed: _c.text.trim().length >= 10 ? _publish : null),
            ]),
          1 => const Center(child: SteleLoader(title: 'المحامين يشوفون طلبك…', subtitle: 'تجيك العروض خلال دقائق')),
          _ => ListView(padding: const EdgeInsets.all(16), children: [
              Text('${ar(Demo.offers(_topics[_topic]).length)} عروض لطلبك', style: T.heading),
              const SizedBox(height: 10),
              for (final o in Demo.offers(_topics[_topic]))
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: SCard(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      LawyerCard(o.lawyer, price: o.price, extra: 'التنفيذ خلال ${ar(o.days)} أيام'),
                      const SizedBox(height: 6),
                      Text('«${o.note}»', style: T.body),
                      const SizedBox(height: 8),
                      SanadButton('اختار هذا العرض (${money(o.price)})', onPressed: () => push(context, BookingFlow(lawyer: o.lawyer, price: o.price, summary: _c.text))),
                    ]),
                  ),
                ),
            ]),
        },
      );
}

// ================================================================ تعرف حقك؟
class RightsScreen extends StatelessWidget {
  const RightsScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const SanadHeader(title: 'تعرف حقك؟', subtitle: 'شرح قصير، يراجعه محامي موثّق'),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          DarkCard(
            child: Row(children: [
              const Stele(height: 56, color: SanadColors.gold, sun: SanadColors.parchment),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('حقّك اليوم', style: T.subheading.copyWith(color: SanadColors.gold)), Text(Mock.dailyRight, style: T.small.copyWith(color: SanadColors.parchment))])),
            ]),
          ),
          const SizedBox(height: 14),
          for (final a in Demo.articles)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: SCard(
                onTap: () => push(context, ArticleScreen(a: a)),
                child: Row(children: [
                  const Icon(Icons.menu_book_outlined),
                  const SizedBox(width: 12),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(a.title, style: T.bodyStrong), Text('${a.topic} · ${ar(a.minutes)} دقائق قراءة', style: T.small)])),
                  const Icon(Icons.chevron_left),
                ]),
              ),
            ),
        ]),
      );
}

class ArticleScreen extends StatelessWidget {
  const ArticleScreen({super.key, required this.a});
  final Article a;
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: SanadHeader(title: a.title, subtitle: a.topic, actions: [
          IconButton(tooltip: 'مشاركة', onPressed: () => toast(context, 'انسخ الرابط للمشاركة (بالنسخة النهائية).'), icon: const Icon(Icons.share_outlined, color: SanadColors.parchment)),
        ]),
        body: ListView(padding: const EdgeInsets.all(18), children: [
          for (var i = 0; i < a.paragraphs.length; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                CircleAvatar(radius: 12, backgroundColor: SanadColors.basalt, child: Text(ar(i + 1), style: T.small.copyWith(color: SanadColors.parchment, fontSize: 11))),
                const SizedBox(width: 10),
                Expanded(child: Text(a.paragraphs[i], style: T.body.copyWith(color: SanadColors.basalt, fontSize: 15))),
              ]),
            ),
          const SizedBox(height: 6),
          NoteBox('راجعه: ${a.reviewer}. هذا شرح عام، وحالتك ممكن تختلف.', tone: NoteTone.palm, icon: Icons.verified_user_outlined),
          const SizedBox(height: 14),
          SanadButton('اسأل محامي عن حالتي', onPressed: () => push(context, const LawyersScreen())),
        ]),
      );
}

// ================================================================ باقات الشركات
class CompanyScreen extends StatelessWidget {
  const CompanyScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    if (s.companyPlan != null) return const _CompanyDash();
    return Scaffold(
      appBar: const SanadHeader(title: 'باقات الشركات', subtitle: 'للشركات والمحلات'),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        for (final (i, p) in Demo.companyPlans.indexed)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: SCard(
              border: i == 1 ? SanadColors.gold : null,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  Expanded(child: Text(p.$1, style: T.heading)),
                  if (i == 1) const Badge2('الأكثر طلباً'),
                ]),
                Text(p.$2 == 0 ? 'حسب الطلب' : '${moneyIqd(p.$2)} / شهر', style: T.number),
                Text(p.$3, style: T.small),
                const SizedBox(height: 10),
                SanadButton(p.$2 == 0 ? 'تواصل ويانا' : 'اشترك', kind: i == 1 ? BtnKind.gold : BtnKind.secondary, onPressed: () {
                  if (p.$2 == 0) {
                    toast(context, 'وصل طلبك، فريق سند يتواصل وياك.');
                  } else {
                    s.update(() => s.companyPlan = p.$1);
                  }
                }),
              ]),
            ),
          ),
        const NoteBox('أسعار الباقات أمثلة بالنسخة التجريبية.', tone: NoteTone.light),
      ]),
    );
  }
}

class _CompanyDash extends StatelessWidget {
  const _CompanyDash();
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    return Scaffold(
      appBar: SanadHeader(title: 'شركة النخيل', subtitle: 'باقة ${s.companyPlan}', actions: [
        IconButton(tooltip: 'إلغاء الباقة', onPressed: () => s.update(() => s.companyPlan = null), icon: const Icon(Icons.settings_outlined, color: SanadColors.parchment)),
      ]),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        SCard(child: Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [BigStat('${ar(6)}/${ar(10)}', 'استشارات'), BigStat('${ar(2)}/${ar(4)}', 'عقود'), BigStat(ar(3), 'موظفين')])),
        const SectionTitle('المحامي الثابت'),
        LawyerCard(Mock.lawyer('haider'), onTap: () => push(context, LawyerProfile(lawyer: Mock.lawyer('haider')))),
        const SectionTitle('آخر الطلبات'),
        for (final (t, st) in const [('مراجعة عقد توريد', 'جاري · يرد خلال يومين'), ('استشارة: موظف ترك الشغل بدون إشعار', 'خلصت'), ('صياغة عقد عمل', 'خلصت')])
          ListTile(contentPadding: EdgeInsets.zero, leading: const Icon(Icons.description_outlined), title: Text(t, style: T.bodyStrong), subtitle: Text(st, style: T.small)),
        const SizedBox(height: 10),
        SanadButton('طلب جديد', icon: Icons.add, onPressed: () => push(context, BookingFlow(lawyer: Mock.lawyer('haider'), price: 0, summary: 'طلب ضمن باقة الشركة'))),
      ]),
    );
  }
}
