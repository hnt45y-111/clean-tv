import 'package:material_ui/material_ui.dart';

import '../../data/mock.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';

class CasesTab extends StatefulWidget {
  const CasesTab({super.key});
  @override
  State<CasesTab> createState() => _CasesTabState();
}

class _CasesTabState extends State<CasesTab> {
  int _seg = 0;
  @override
  Widget build(BuildContext context) {
    final nearest = Mock.cases.map((c) => c.deadline).whereType<Deadline>().reduce((a, b) => a.daysLeft <= b.daysLeft ? a : b);
    return Scaffold(
      appBar: SanadHeader(title: 'قضاياي', back: false, actions: [IconButton(tooltip: 'قضية جديدة', onPressed: () => comingSoon(context, 'إضافة قضية'), icon: const Icon(Icons.add, color: SanadColors.parchment))]),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        SegmentedPick(options: const ['الجارية', 'المنتهية'], value: _seg, onChanged: (i) => setState(() => _seg = i)),
        const SizedBox(height: 14),
        if (_seg == 1)
          const EmptyState(title: 'ما عندك قضايا منتهية', text: 'لما تخلص قضية، تبقى هنا ويا سجلها الموثّق.')
        else ...[
          const SectionTitle('أقرب مهلة'),
          DeadlineCard(nearest),
          const SizedBox(height: 14),
          for (final c in Mock.cases)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: SCard(
                onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => CaseDetail(c: c))),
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
  Widget build(BuildContext context) => Scaffold(
        appBar: SanadHeader(title: 'قضيتي · ${c.title}', subtitle: c.court),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          if (c.deadline != null) ...[DeadlineCard(c.deadline!), const SizedBox(height: 14)],
          const SectionTitle('مسار القضية'),
          CaseTimeline(c.steps),
          const SectionTitle('السجل الموثّق'),
          SCard(
            child: Row(children: [
              const Icon(Icons.verified_user_outlined, color: SanadColors.palm),
              const SizedBox(width: 10),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('السجل محمي', style: T.bodyStrong), Text('كل اتفاق ودفعة ومستند مؤرّخ، وما ينحذف أو ينعدّل.', style: T.small)])),
            ]),
          ),
          const SizedBox(height: 18),
          SanadButton('راسل ${c.lawyer.female ? 'محاميتك' : 'محاميك'}', icon: Icons.chat_bubble_outline, onPressed: () => comingSoon(context, 'محادثة القضية')),
          const SizedBox(height: 8),
          const NoteBox('النسخة التجريبية: بيانات القضية أمثلة.', tone: NoteTone.light),
        ]),
      );
}
