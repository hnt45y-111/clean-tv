import 'package:flutter/services.dart';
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
import '../common/common.dart';
import '../community/community.dart';
import '../lawyers/lawyer_profile.dart';
import '../shell.dart';
import '../wallet/wallet.dart';

/// واجهة المحامي (تجربة باسم أ. سارة الكاظمي): المكتب، الطلبات، التقويم، الأدوات، الأرباح.
class LawyerShell extends StatefulWidget {
  const LawyerShell({super.key});
  @override
  State<LawyerShell> createState() => _LawyerShellState();
}

class _LawyerShellState extends State<LawyerShell> {
  int _i = 0;
  static const _tabs = [
    (Icons.space_dashboard_outlined, 'المكتب'),
    (Icons.inbox_outlined, 'الطلبات'),
    (Icons.calendar_month_outlined, 'التقويم'),
    (Icons.handyman_outlined, 'الأدوات'),
    (Icons.payments_outlined, 'أرباحي'),
  ];
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final pending = s.requests.where((r) => !r.accepted && !r.declined).length;
    return Scaffold(
      body: IndexedStack(index: _i, children: const [_Office(), _Requests(), _Calendar(), _Tools(), _Earnings()]),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _i,
        backgroundColor: SanadColors.parchmentLight,
        indicatorColor: SanadColors.gold3,
        onDestinationSelected: (i) => setState(() => _i = i),
        destinations: [
          for (final (k, (ic, l)) in _tabs.indexed)
            NavigationDestination(icon: k == 1 && pending > 0 ? Badge(label: Text(ar(pending)), child: Icon(ic)) : Icon(ic), label: l),
        ],
      ),
    );
  }
}

PreferredSizeWidget _hdr(BuildContext context, String title, {String? sub}) => SanadHeader(
      title: title,
      subtitle: sub ?? 'أ. سارة الكاظمي · حساب محامي (تجربة)',
      back: false,
      color: SanadColors.clay,
      actions: [
        IconButton(
          tooltip: 'رجوع لحساب المواطن',
          onPressed: () => Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const HomeShell(initial: 4)), (_) => false),
          icon: const Icon(Icons.swap_horiz, color: Colors.white),
        ),
      ],
    );

// ---------------------------------------------------------------- المكتب
class _Office extends StatelessWidget {
  const _Office();
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final today = Demo.events.where((e) => e.day == 1).toList();
    return Scaffold(
      appBar: _hdr(context, 'لوحة المكتب'),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        SCard(
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
            BigStat(ar(Demo.clients.length), 'موكّلين'),
            BigStat(ar(s.requests.where((r) => !r.accepted && !r.declined).length), 'طلبات جديدة', color: SanadColors.clay),
            BigStat(ar(4.9), 'تقييمي', color: SanadColors.goldInk),
          ]),
        ),
        const SizedBox(height: 10),
        DarkCard(
          onTap: () => toast(context, 'افتح تبويب «أرباحي» تحت.'),
          child: Row(children: [
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('المتاح للسحب', style: T.small.copyWith(color: SanadColors.grayLight)),
              Text(moneyIqd(s.lawyerBalance), style: T.number.copyWith(color: SanadColors.parchment, fontSize: 22)),
              Text('بالانتظار: ${moneyIqd(s.lawyerPending)}', style: T.small.copyWith(color: SanadColors.gold2)),
            ])),
            const Stele(height: 54, color: SanadColors.gold, sun: SanadColors.parchment),
          ]),
        ),
        const SectionTitle('جلسات باچر (الأحد ١٤)'),
        for (final e in today)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: SCard(
              accent: e.conflict ? SanadColors.ember : SanadColors.gold,
              color: e.conflict ? SanadColors.emberLight : SanadColors.parchmentLight,
              child: Row(children: [
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(e.title, style: T.bodyStrong), Text('${e.time} · ${e.court}', style: T.small)])),
                if (e.conflict) const Badge2('تعارض', bg: SanadColors.ember, fg: Colors.white),
              ]),
            ),
          ),
        const SectionTitle('الموكّلين'),
        for (final c in Demo.clients)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: CircleAvatar(backgroundColor: SanadColors.parchmentDark, child: Text(c.name.characters.first, style: T.bodyStrong)),
            title: Text('${c.name} · ${c.caseTitle}', style: T.bodyStrong),
            subtitle: Text(c.next, style: T.small),
            trailing: Badge2('${ar(c.due)} يوم', bg: c.due <= 3 ? SanadColors.emberLight : SanadColors.parchmentDark, fg: c.due <= 3 ? SanadColors.ember : SanadColors.basalt),
            onTap: () => _clientThread(context, c.name),
          ),
        const SectionTitle('المجتمع: أسئلة تنتظر جواب'),
        SCard(
          onTap: () => push(context, const CommunityScreen()),
          child: Row(children: [
            const Icon(Icons.forum_outlined),
            const SizedBox(width: 10),
            Expanded(child: Text('${ar(s.posts.where((p) => !p.lawyerAnswered).length)} منشورات بدون جواب محامي', style: T.bodyStrong)),
            const Icon(Icons.chevron_left),
          ]),
        ),
      ]),
    );
  }
}

final _threads = <String, List<ChatMessage>>{};
void _clientThread(BuildContext context, String client, {String? first}) {
  final msgs = _threads.putIfAbsent(client, () => [ChatMessage(first ?? 'أستاذة، شنو آخر شي بالقضية؟', me: false, time: 'اليوم')]);
  push(
    context,
    ThreadScreen(
      title: client,
      subtitle: 'موكّل · المراسلة مؤرّخة',
      otherName: 'الموكّل',
      color: SanadColors.clay,
      messages: () => msgs,
      onSend: (m) => AppScope.read(context).update(() => msgs.add(m)),
      replies: const ['تمام أستاذة، شكراً.', 'وصلت، أجيبلج الأوراق باچر.'],
    ),
  );
}

// ---------------------------------------------------------------- الطلبات
class _Requests extends StatelessWidget {
  const _Requests();
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    return Scaffold(
      appBar: _hdr(context, 'الطلبات'),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        for (final r in s.requests)
          Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: SCard(
              color: r.emergency ? SanadColors.emberLight : SanadColors.parchmentLight,
              border: r.emergency ? SanadColors.ember : null,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  if (r.emergency) ...[const Icon(Icons.emergency_outlined, color: SanadColors.ember), const SizedBox(width: 6)],
                  Expanded(child: Text(r.client, style: T.bodyStrong)),
                  if (r.supervised) const Badge2('برنامج المحامين الجدد', bg: SanadColors.palmLight, fg: SanadColors.palm),
                  Text(r.when, style: T.small.copyWith(fontSize: 11)),
                ]),
                Text('${r.topic} · ${r.emergency ? 'حضور عاجل' : 'استشارة ${r.type.label}'}${r.distanceKm == null ? '' : ' · ${ar(r.distanceKm!)} كم'}', style: T.small),
                const SizedBox(height: 6),
                Text(r.summary, style: T.body.copyWith(color: SanadColors.basalt)),
                const SizedBox(height: 6),
                Text('الأجر: ${moneyIqd(r.price)} · محجوز عند سند', style: T.label),
                const SizedBox(height: 10),
                if (r.accepted)
                  SanadButton('افتح المراسلة', icon: Icons.chat_bubble_outline, onPressed: () => _clientThread(context, r.client, first: r.summary))
                else if (r.declined)
                  Text('اعتذرت عن الطلب، وتحوّل لمحامي ثاني.', style: T.small)
                else
                  Row(children: [
                    Expanded(
                      child: SanadButton(r.emergency ? 'أقبل وأتحرك' : 'اقبل', kind: r.emergency ? BtnKind.emergency : BtnKind.primary, onPressed: () {
                        HapticFeedback.mediumImpact();
                        s.update(() => r.accepted = true);
                        toast(context, 'قبلت الطلب. الموكّل وصله إشعار.');
                      }),
                    ),
                    const SizedBox(width: 8),
                    Expanded(child: SanadButton('اعتذر', kind: BtnKind.secondary, onPressed: () => s.update(() => r.declined = true))),
                  ]),
              ]),
            ),
          ),
        const NoteBox('طلبات «برنامج المحامين الجدد» بسيطة وتنراجع من محامي أقدم، حتى يبني المحامي الجديد تقييمات.', tone: NoteTone.light, icon: Icons.school_outlined),
      ]),
    );
  }
}

// ---------------------------------------------------------------- التقويم
class _Calendar extends StatefulWidget {
  const _Calendar();
  @override
  State<_Calendar> createState() => _CalendarState();
}

class _CalendarState extends State<_Calendar> {
  int _day = 1;
  bool _resolved = false;
  @override
  Widget build(BuildContext context) {
    final ev = Demo.events.where((e) => e.day == _day).toList();
    final hasConflict = ev.any((e) => e.conflict) && !_resolved;
    return Scaffold(
      appBar: _hdr(context, 'تقويم المحاكم', sub: 'كانون الأول'),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Row(children: [
          for (var i = 0; i < Demo.calDays.length; i++)
            Expanded(
              child: GestureDetector(
                onTap: () => setState(() => _day = i),
                child: Container(
                  margin: const EdgeInsets.symmetric(horizontal: 2),
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  decoration: BoxDecoration(color: i == _day ? SanadColors.basalt : SanadColors.parchmentLight, borderRadius: BorderRadius.circular(10)),
                  child: Column(children: [
                    Text(Demo.calDays[i].$1, style: T.small.copyWith(fontSize: 11, color: i == _day ? SanadColors.grayLight : null)),
                    Text(Demo.calDays[i].$2, style: T.number.copyWith(color: i == _day ? SanadColors.parchment : null)),
                    Container(
                      width: 6,
                      height: 6,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: Demo.events.any((e) => e.day == i && e.conflict) && !_resolved ? SanadColors.ember : (Demo.events.any((e) => e.day == i) ? SanadColors.gold : Colors.transparent),
                      ),
                    ),
                  ]),
                ),
              ),
            ),
        ]),
        const SizedBox(height: 14),
        if (ev.isEmpty) const EmptyState(title: 'ما عندك جلسات', text: 'يوم فاضي.'),
        for (final e in ev)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: SCard(
              accent: e.conflict && !_resolved ? SanadColors.ember : SanadColors.gold,
              child: Row(children: [
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(e.title, style: T.bodyStrong), Text('${e.time} · ${e.court}', style: T.small)])),
                if (e.conflict && _resolved) const Badge2('كلّفت زميل', bg: SanadColors.palmLight, fg: SanadColors.palm),
              ]),
            ),
          ),
        if (hasConflict) ...[
          const NoteBox('تعارض: جلستين بفرق نص ساعة بمحكمتين بعيدات.', tone: NoteTone.ember, icon: Icons.warning_amber_rounded),
          const SizedBox(height: 10),
          SanadButton('كلّف زميل موثّق', icon: Icons.handshake_outlined, onPressed: () => _assign(context)),
          const SizedBox(height: 8),
          SanadButton('جهّز طلب تأجيل', kind: BtnKind.secondary, onPressed: () => push(context, DocViewer(file: VaultFile('طلب تأجيل جلسة.pdf', 'نماذج', 'مسودة', pages: Demo.templates[1].$3), fill: true))),
        ],
      ]),
    );
  }

  void _assign(BuildContext context) {
    final m = Mock.lawyer('mustafa');
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text('تكليف زميل · جلسة الرصافة ٩:٣٠', style: T.heading),
            const SizedBox(height: 8),
            LawyerCard(m, price: 50000, extra: 'متاح الأحد الصبح'),
            const SizedBox(height: 8),
            const InfoRows([('أتعاب القضية', '٦٠٠٬٠٠٠'), ('حصة الزميل (حضور جلسة)', '٥٠٬٠٠٠'), ('حصتك', '٥٥٠٬٠٠٠')]),
            const SizedBox(height: 6),
            Text('الحصص تتحرّر تلقائياً لكل محامي بعد ما يكمل مهمته.', style: T.small),
            const SizedBox(height: 12),
            SanadButton('اطلب من ${m.name.split(' ').first}', onPressed: () {
              Navigator.pop(ctx);
              setState(() => _resolved = true);
              toast(context, '${m.name} قبل المهمة.');
            }),
          ]),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- الأدوات
class _Tools extends StatelessWidget {
  const _Tools();
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: _hdr(context, 'الأدوات'),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          SCard(
            onTap: () => push(context, LawyerProfile(lawyer: Mock.lawyer('sara'))),
            child: Row(children: [
              LawyerAvatar(Mock.lawyer('sara'), width: 44),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('ملفي الاحترافي', style: T.bodyStrong), Text('شلون يشوفني الموكّلين', style: T.small)])),
              const Icon(Icons.chevron_left),
            ]),
          ),
          const SectionTitle('النماذج الجاهزة'),
          for (final (t, cat, pages) in Demo.templates)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.article_outlined, color: SanadColors.basalt),
              title: Text(t, style: T.bodyStrong),
              subtitle: Text('$cat · مراجَع', style: T.small),
              trailing: const Icon(Icons.chevron_left),
              onTap: () => push(context, DocViewer(file: VaultFile('$t.pdf', 'نماذج', 'مسودة', pages: pages), fill: true)),
            ),
          const SizedBox(height: 6),
          const NoteBox('الحقول الذهبية تنملي تلقائياً من بيانات القضية. النماذج نقطة بداية، والمحامي مسؤول عن مراجعتها.', icon: Icons.edit_note),
          const SectionTitle('التعاون بين المحامين'),
          SCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [const Icon(Icons.handshake_outlined), const SizedBox(width: 8), Text('مهمة مشتركة: جلسة بمحكمة البصرة', style: T.bodyStrong)]),
              const SizedBox(height: 6),
              Text('كلّفت زميل موثّق بالبصرة يحضر الجلسة، والأجر يتقسّم داخل التطبيق.', style: T.small),
              const SizedBox(height: 8),
              const InfoRows([('أتعاب القضية', '٤٠٠٬٠٠٠'), ('حصة الزميل', '٧٥٬٠٠٠'), ('حصتك', '٣٢٥٬٠٠٠')]),
            ]),
          ),
        ]),
      );
}

// ---------------------------------------------------------------- الأرباح
class _Earnings extends StatelessWidget {
  const _Earnings();
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    return Scaffold(
      appBar: _hdr(context, 'أرباحي'),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        DarkCard(
          padding: const EdgeInsets.all(20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('المتاح للسحب', style: T.small.copyWith(color: SanadColors.grayLight)),
            Text(moneyIqd(s.lawyerBalance), style: T.number.copyWith(fontSize: 28, color: SanadColors.parchment)),
            const SizedBox(height: 6),
            Text('بالانتظار (استشارات ما خلصت): ${moneyIqd(s.lawyerPending)}', style: T.small.copyWith(color: SanadColors.gold2)),
            Text('السحب التلقائي القادم: الخميس', style: T.small.copyWith(color: SanadColors.grayLight)),
          ]),
        ),
        const SizedBox(height: 12),
        SanadButton('اسحب هسه', icon: Icons.north_east, kind: BtnKind.gold, onPressed: s.lawyerBalance < 50000 ? null : () => _withdraw(context, s)),
        const SizedBox(height: 8),
        Text('الحد الأدنى للسحب ٥٠٬٠٠٠ د.ع', style: T.small, textAlign: TextAlign.center),
        const SizedBox(height: 12),
        const NoteBox('فترة «المحامي المؤسس»: بدون عمولة لأول ٦ أشهر. بعدها تنخصم نسبة معلنة من كل استشارة، وتبين بالكشف.', tone: NoteTone.palm, icon: Icons.workspace_premium_outlined),
        const SectionTitle('الكشف'),
        for (final t in s.lawyerTxs) TxRow(t),
      ]),
    );
  }

  void _withdraw(BuildContext context, AppState s) {
    var to = 0;
    const targets = ['زين كاش', 'FIB', 'كي كارد', 'حساب مصرفي'];
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, set) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text('سحب ${moneyIqd(s.lawyerBalance)}', style: T.heading),
              const SizedBox(height: 10),
              Wrap(spacing: 8, runSpacing: 8, children: [for (var i = 0; i < targets.length; i++) Pill(targets[i], selected: to == i, onTap: () => set(() => to = i))]),
              const SizedBox(height: 14),
              SanadButton('أكّد السحب', onPressed: () {
                final amount = s.lawyerBalance;
                s.withdraw(amount, targets[to]);
                Navigator.pop(ctx);
                toast(context, 'انطلب السحب: ${moneyIqd(amount)} إلى ${targets[to]}. يوصل خلال يوم عمل.');
              }),
            ]),
          ),
        ),
      ),
    );
  }
}
