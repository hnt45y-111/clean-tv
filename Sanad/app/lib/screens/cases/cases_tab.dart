import 'package:material_ui/material_ui.dart';

import '../../core/app_state.dart';
import '../../data/mock.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../common/common.dart';

class CasesTab extends StatefulWidget {
  const CasesTab({super.key});
  @override
  State<CasesTab> createState() => _CasesTabState();
}

class _CasesTabState extends State<CasesTab> {
  int _seg = 0;
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final cases = s.cases.isEmpty ? Mock.cases : s.cases;
    final dls = cases.map((c) => c.deadline).whereType<Deadline>().toList();
    final nearest = dls.isEmpty ? null : dls.reduce((a, b) => a.daysLeft <= b.daysLeft ? a : b);
    return Scaffold(
      appBar: SanadHeader(title: 'قضاياي', back: false, actions: [IconButton(tooltip: 'قضية جديدة', onPressed: () => push(context, const NewCaseScreen()), icon: const Icon(Icons.add, color: SanadColors.parchment))]),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        SegmentedPick(options: const ['الجارية', 'المنتهية'], value: _seg, onChanged: (i) => setState(() => _seg = i)),
        const SizedBox(height: 14),
        if (_seg == 1)
          SCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [Expanded(child: Text('استشارة نفقة', style: T.subheading.copyWith(fontWeight: FontWeight.w800))), const Badge2('خلصت', bg: SanadColors.palmLight, fg: SanadColors.palm)]),
              Text('المحامية: سارة الكاظمي · ٢٨ تشرين الثاني', style: T.small),
              const SizedBox(height: 8),
              SanadButton('السجل الموثّق (PDF)', kind: BtnKind.secondary, icon: Icons.picture_as_pdf_outlined, onPressed: () {
                final f = s.vault.where((d) => d.folder == 'سجلات الاستشارات').firstOrNull;
                if (f != null) push(context, DocViewer(file: f));
              }),
            ]),
          )
        else ...[
          if (nearest != null) ...[const SectionTitle('أقرب مهلة'), DeadlineCard(nearest), const SizedBox(height: 14)],
          for (final c in cases)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: SCard(
                onTap: () => push(context, CaseDetail(c: c)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Expanded(child: Text(c.title, style: T.subheading.copyWith(fontWeight: FontWeight.w800))),
                    Badge2(c.badge, bg: c.badge == 'مراجعة' ? SanadColors.palmLight : SanadColors.gold3, fg: c.badge == 'مراجعة' ? SanadColors.palm : SanadColors.goldInk),
                  ]),
                  Text('${c.lawyer.female ? 'المحامية' : 'المحامي'}: ${c.lawyer.name}', style: T.small),
                  const SizedBox(height: 8),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(3),
                    child: LinearProgressIndicator(value: c.progress, minHeight: 5, color: SanadColors.basalt, backgroundColor: SanadColors.parchmentDark),
                  ),
                ]),
              ),
            ),
        ],
      ]),
    );
  }
}

class CaseDetail extends StatelessWidget {
  const CaseDetail({super.key, required this.c});
  final LegalCase c;
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final docs = s.vault.where((d) => c.id == 'c1' ? d.folder == 'قضية النفقة' : (c.id == 'c2' ? d.folder == 'عقود' : false)).toList();
    final record = [
      ('الاتفاق على الأتعاب وحجز المبلغ', c.steps.first.sub),
      for (final st in c.steps.where((x) => x.state == CaseStepState.done)) (st.title, st.sub),
      ('آخر رسالة بالمراسلة', 'محفوظة ومؤرّخة'),
    ];
    return Scaffold(
      appBar: SanadHeader(title: 'قضيتي · ${c.title}', subtitle: c.court),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        if (c.deadline != null) ...[DeadlineCard(c.deadline!), const SizedBox(height: 14)],
        const SectionTitle('مسار القضية'),
        CaseTimeline(c.steps),
        const SectionTitle('مستندات القضية'),
        if (docs.isEmpty) Text('ما أكو مستندات بعد. ارفعها من الخزنة.', style: T.small),
        for (final d in docs)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(d.image ? Icons.image_outlined : Icons.picture_as_pdf_outlined, color: SanadColors.basalt),
            title: Text(d.name, style: T.bodyStrong),
            subtitle: Text(d.when, style: T.small),
            trailing: const Icon(Icons.chevron_left),
            onTap: () => push(context, DocViewer(file: d)),
          ),
        const SectionTitle('السجل الموثّق'),
        SCard(
          child: Column(children: [
            Row(children: [
              const Icon(Icons.verified_user_outlined, color: SanadColors.palm),
              const SizedBox(width: 10),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('السجل محمي', style: T.bodyStrong), Text('كل اتفاق ودفعة ومستند مؤرّخ، وما ينحذف أو ينعدّل.', style: T.small)])),
            ]),
            const Divider(height: 20),
            for (final (t, w) in record)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Row(children: [const Icon(Icons.check, size: 16, color: SanadColors.palm), const SizedBox(width: 8), Expanded(child: Text(t, style: T.small.copyWith(color: SanadColors.basalt))), Text(w, style: T.small.copyWith(fontSize: 11))]),
              ),
          ]),
        ),
        const SizedBox(height: 18),
        SanadButton('راسل ${c.lawyer.female ? 'محاميتك' : 'محاميك'}', icon: Icons.chat_bubble_outline, onPressed: () {
          push(
            context,
            ThreadScreen(
              title: c.lawyer.name,
              subtitle: 'قضية ${c.title}',
              otherName: c.lawyer.female ? 'المحامية' : 'المحامي',
              messages: () => s.caseChats[c.id] ?? const [],
              onSend: (m) => s.caseSend(c.id, m),
              replies: const ['وصلت، أشوفها وأرد عليك اليوم.', 'تمام، سجّلتها بملف القضية.'],
            ),
          );
        }),
      ]),
    );
  }
}

class NewCaseScreen extends StatefulWidget {
  const NewCaseScreen({super.key});
  @override
  State<NewCaseScreen> createState() => _NewCaseScreenState();
}

class _NewCaseScreenState extends State<NewCaseScreen> {
  final _title = TextEditingController(), _court = TextEditingController();
  int _lawyer = 0;
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const SanadHeader(title: 'قضية جديدة'),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          TextField(controller: _title, onChanged: (_) => setState(() {}), decoration: const InputDecoration(labelText: 'عنوان القضية', hintText: 'مثلاً: حضانة')),
          const SizedBox(height: 10),
          TextField(controller: _court, decoration: const InputDecoration(labelText: 'المحكمة (اختياري)', hintText: 'أحوال شخصية · الكرخ')),
          const SizedBox(height: 14),
          Text('المحامي', style: T.label),
          const SizedBox(height: 6),
          for (var i = 0; i < Mock.lawyers.length; i++) ...[
            OptionCard(icon: Icons.person_outline, title: Mock.lawyers[i].name, subtitle: Mock.lawyers[i].specialty, selected: _lawyer == i, onTap: () => setState(() => _lawyer = i)),
            const SizedBox(height: 6),
          ],
          const SizedBox(height: 10),
          SanadButton('أضف القضية', onPressed: _title.text.trim().isEmpty
              ? null
              : () {
                  AppScope.read(context).addCase(LegalCase(
                    id: 'n${DateTime.now().millisecondsSinceEpoch}',
                    title: _title.text.trim(),
                    court: _court.text.trim().isEmpty ? 'لم تُحدّد المحكمة' : _court.text.trim(),
                    lawyer: Mock.lawyers[_lawyer],
                    progress: .1,
                    badge: 'جديدة',
                    steps: const [CaseStep('فتح الملف', 'اليوم', CaseStepState.now), CaseStep('رفع الدعوى', '—', CaseStepState.next)],
                  ));
                  Navigator.pop(context);
                  toast(context, 'انضافت القضية، ووصل المحامي إشعار.');
                }),
        ]),
      );
}
