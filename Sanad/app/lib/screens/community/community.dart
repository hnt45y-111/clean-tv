import 'package:material_ui/material_ui.dart';

import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../booking/booking_flow.dart';
import '../common/common.dart';
import '../lawyers/lawyers_screen.dart';

const _topics = ['الكل', 'أحوال شخصية', 'عمل', 'عقارات', 'جنائي', 'قصص'];

/// «مجتمع سند»: الناس تنشر قضاياها أو قصصها (باسم أو بدون اسم)، والمحامين والناس يعلّقون.
class CommunityScreen extends StatefulWidget {
  const CommunityScreen({super.key, this.mine = false});
  final bool mine;
  @override
  State<CommunityScreen> createState() => _CommunityScreenState();
}

class _CommunityScreenState extends State<CommunityScreen> {
  int _t = 0;
  bool _answered = false;
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final list = s.posts.where((p) => (_t == 0 || p.topic == _topics[_t]) && (!_answered || p.lawyerAnswered) && (!widget.mine || p.mine) && !p.reported).toList();
    return Scaffold(
      appBar: SanadHeader(title: widget.mine ? 'منشوراتي' : 'مجتمع سند', subtitle: 'اسأل، احچي قصتك، والمحامين الموثّقين يجاوبون'),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: SanadColors.basalt,
        onPressed: () => push(context, const NewPostScreen()),
        icon: const Icon(Icons.edit_outlined, color: SanadColors.parchment),
        label: Text('انشر', style: T.bodyStrong.copyWith(color: SanadColors.parchment)),
      ),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 14, 16, 90), children: [
        SizedBox(
          height: 36,
          child: ListView(scrollDirection: Axis.horizontal, children: [
            for (var i = 0; i < _topics.length; i++) Padding(padding: const EdgeInsetsDirectional.only(end: 8), child: Pill(_topics[i], selected: _t == i, onTap: () => setState(() => _t = i))),
          ]),
        ),
        const SizedBox(height: 8),
        ToggleRow(icon: Icons.verified_user_outlined, title: 'بس اللي جاوبهم محامي', value: _answered, onChanged: (v) => setState(() => _answered = v)),
        const SizedBox(height: 10),
        if (list.isEmpty) const EmptyState(title: 'ما أكو منشورات هنا بعد', text: 'كون أول واحد يسأل.'),
        for (final p in list) Padding(padding: const EdgeInsets.only(bottom: 10), child: PostCard(p)),
        const NoteBox('المجتمع للتجارب والأسئلة العامة. التعليقات مو استشارة قانونية، وتعليق المحامي الموثّق يبين بعلامة خضراء.', tone: NoteTone.light, icon: Icons.info_outline),
      ]),
    );
  }
}

class _Author extends StatelessWidget {
  const _Author(this.name, {this.lawyer, this.when = ''});
  final String? name;
  final Lawyer? lawyer;
  final String when;
  @override
  Widget build(BuildContext context) => Row(children: [
        if (lawyer != null)
          LawyerAvatar(lawyer!, width: 30)
        else
          CircleAvatar(radius: 15, backgroundColor: name == null ? SanadColors.parchmentDark : SanadColors.basalt, child: Icon(name == null ? Icons.visibility_off_outlined : Icons.person, size: 16, color: name == null ? SanadColors.gray : SanadColors.parchment)),
        const SizedBox(width: 8),
        Flexible(child: Text(lawyer?.name ?? name ?? 'بدون اسم', style: T.bodyStrong.copyWith(fontSize: 13), overflow: TextOverflow.ellipsis)),
        if (lawyer != null) ...[const SizedBox(width: 4), VerifiedBadge(label: lawyer!.female ? 'محامية موثّقة' : 'محامي موثّق', size: 14)],
        if (when.isNotEmpty) ...[const SizedBox(width: 6), Text('· $when', style: T.small.copyWith(fontSize: 11))],
      ]);
}

class PostCard extends StatelessWidget {
  const PostCard(this.p, {super.key});
  final Post p;
  @override
  Widget build(BuildContext context) => SCard(
        onTap: () => push(context, PostScreen(post: p)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [Expanded(child: _Author(p.author, when: p.when)), Badge2(p.topic, bg: p.topic == 'قصص' ? SanadColors.clay3 : SanadColors.parchmentDark, fg: SanadColors.basalt)]),
          const SizedBox(height: 8),
          Text(p.title, style: T.subheading.copyWith(fontWeight: FontWeight.w800)),
          Text(p.body, style: T.small.copyWith(fontSize: 13), maxLines: 2, overflow: TextOverflow.ellipsis),
          const SizedBox(height: 8),
          Row(children: [
            Icon(p.liked ? Icons.favorite : Icons.favorite_border, size: 17, color: p.liked ? SanadColors.ember : SanadColors.gray),
            Text(' ${ar(p.likes)}', style: T.small),
            const SizedBox(width: 14),
            const Icon(Icons.chat_bubble_outline, size: 16, color: SanadColors.gray),
            Text(' ${ar(p.comments.length)}', style: T.small),
            const Spacer(),
            if (p.lawyerAnswered) const Badge2('جاوب محامي', bg: SanadColors.palmLight, fg: SanadColors.palm),
          ]),
        ]),
      );
}

class PostScreen extends StatefulWidget {
  const PostScreen({super.key, required this.post});
  final Post post;
  @override
  State<PostScreen> createState() => _PostScreenState();
}

class _PostScreenState extends State<PostScreen> {
  final _c = TextEditingController();
  bool _anon = true;

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final p = widget.post;
    final sorted = [...p.comments]..sort((a, b) => (b.byLawyer ? 1 : 0).compareTo(a.byLawyer ? 1 : 0));
    return Scaffold(
      appBar: SanadHeader(title: p.topic, subtitle: 'مجتمع سند', actions: [
        IconButton(tooltip: 'إبلاغ', onPressed: () => _report(context, p), icon: const Icon(Icons.flag_outlined, color: SanadColors.parchment)),
      ]),
      body: Column(children: [
        Expanded(
          child: ListView(padding: const EdgeInsets.all(16), children: [
            _Author(p.author, when: p.when),
            const SizedBox(height: 10),
            Text(p.title, style: T.title.copyWith(fontSize: 19)),
            const SizedBox(height: 6),
            Text(p.body, style: T.body),
            const SizedBox(height: 10),
            Row(children: [
              TextButton.icon(
                onPressed: () => s.like(p),
                icon: Icon(p.liked ? Icons.favorite : Icons.favorite_border, color: p.liked ? SanadColors.ember : SanadColors.gray),
                label: Text('${ar(p.likes)} تضامن', style: T.small),
              ),
              const Spacer(),
              if (p.mine)
                TextButton.icon(
                  onPressed: () => s.update(() => p.commentsOpen = !p.commentsOpen),
                  icon: Icon(p.commentsOpen ? Icons.lock_open : Icons.lock_outline, size: 18, color: SanadColors.gray),
                  label: Text(p.commentsOpen ? 'سكّر التعليقات' : 'افتح التعليقات', style: T.small),
                ),
            ]),
            if (p.mine) ...[
              SanadButton('حوّلها لاستشارة خاصة', kind: BtnKind.gold, icon: Icons.lock_outline, onPressed: () => push(context, const LawyersScreen())),
              const SizedBox(height: 6),
              Text('المحامين ما يكدرون يراسلوك بالخاص. إنت تختار إذا تريد.', style: T.small, textAlign: TextAlign.center),
            ],
            const Divider(height: 28),
            Text('التعليقات (${ar(p.comments.length)})', style: T.subheading.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            if (p.comments.isEmpty) Text('ما أكو تعليقات بعد. المحامين يشوفون المنشورات الجديدة.', style: T.small),
            for (final c in sorted) _CommentTile(c, onBook: c.lawyer == null ? null : () => push(context, BookingFlow(lawyer: c.lawyer!))),
          ]),
        ),
        if (p.commentsOpen)
          Container(
            decoration: const BoxDecoration(color: SanadColors.parchmentLight, border: Border(top: BorderSide(color: SanadColors.parchmentDark))),
            padding: const EdgeInsets.fromLTRB(10, 6, 10, 8),
            child: SafeArea(
              top: false,
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Row(children: [
                  Text('علّق بدون اسم', style: T.small),
                  Switch(value: _anon, onChanged: (v) => setState(() => _anon = v), activeThumbColor: Colors.white, activeTrackColor: SanadColors.palm),
                ]),
                Row(children: [
                  Expanded(child: TextField(controller: _c, minLines: 1, maxLines: 3, onChanged: (_) => setState(() {}), decoration: const InputDecoration(hintText: 'شارك تجربتك أو كلمة دعم…'))),
                  const SizedBox(width: 6),
                  IconButton.filled(
                    tooltip: 'نشر التعليق',
                    style: IconButton.styleFrom(backgroundColor: SanadColors.basalt),
                    onPressed: _c.text.trim().isEmpty
                        ? null
                        : () {
                            s.comment(p, _c.text.trim(), anonymous: _anon);
                            _c.clear();
                            FocusScope.of(context).unfocus();
                          },
                    icon: const Icon(Icons.send, color: SanadColors.parchment),
                  ),
                ]),
              ]),
            ),
          ),
      ]),
    );
  }

  void _report(BuildContext context, Post p) {
    const reasons = ['يكشف اسم أو معلومات شخص', 'إساءة أو تنمّر', 'معلومة قانونية غلط', 'إعلان أو احتيال'];
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text('إبلاغ عن المنشور', style: T.heading),
            Text('فريق سند يراجعه خلال ساعات.', style: T.small),
            const SizedBox(height: 8),
            for (final r in reasons)
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(r, style: T.bodyStrong),
                trailing: const Icon(Icons.chevron_left),
                onTap: () {
                  Navigator.pop(ctx);
                  toast(context, 'وصل البلاغ. شكراً لأنك تحمي المجتمع.');
                },
              ),
          ]),
        ),
      ),
    );
  }
}

class _CommentTile extends StatelessWidget {
  const _CommentTile(this.c, {this.onBook});
  final Comment c;
  final VoidCallback? onBook;
  @override
  Widget build(BuildContext context) {
    final s = AppScope.read(context);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: c.byLawyer ? SanadColors.palmLight.withValues(alpha: .55) : SanadColors.parchmentLight,
        borderRadius: BorderRadius.circular(10),
        border: c.byLawyer ? const BorderDirectional(start: BorderSide(color: SanadColors.palm, width: 4)) : null,
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (c.pinned && c.byLawyer) Padding(padding: const EdgeInsets.only(bottom: 6), child: Row(children: [const Icon(Icons.push_pin, size: 14, color: SanadColors.palm), Text(' جواب مثبّت', style: T.label.copyWith(color: SanadColors.palm))])),
        _Author(c.author, lawyer: c.lawyer, when: c.when),
        const SizedBox(height: 6),
        Text(c.text, style: T.body.copyWith(color: SanadColors.basalt)),
        const SizedBox(height: 4),
        Row(children: [
          if (!c.byLawyer) Text('تجربة شخصية', style: T.small.copyWith(fontSize: 11)),
          const Spacer(),
          InkWell(
            onTap: () => s.update(() => c.likes++),
            child: Row(children: [const Icon(Icons.thumb_up_alt_outlined, size: 15, color: SanadColors.gray), Text(' ${ar(c.likes)}', style: T.small)]),
          ),
        ]),
        if (onBook != null) ...[
          const SizedBox(height: 6),
          SanadButton('اطلب استشارة خاصة من ${c.lawyer!.name.split(' ').first}', kind: BtnKind.secondary, icon: Icons.lock_outline, onPressed: onBook),
        ],
      ]),
    );
  }
}

class NewPostScreen extends StatefulWidget {
  const NewPostScreen({super.key, this.anonymousOnly = false});
  final bool anonymousOnly;
  @override
  State<NewPostScreen> createState() => _NewPostScreenState();
}

class _NewPostScreenState extends State<NewPostScreen> {
  final _title = TextEditingController(), _body = TextEditingController();
  int _topic = 1;
  bool _anon = true;
  bool _masked = false;

  static String _mask(String t) => t.replaceAllMapped(RegExp(r'[0-9٠-٩]{6,}'), (_) => '•••');

  @override
  Widget build(BuildContext context) {
    final ok = _title.text.trim().length >= 5 && _body.text.trim().length >= 15;
    return Scaffold(
      appBar: SanadHeader(title: widget.anonymousOnly ? 'سؤال بدون اسم' : 'منشور جديد', subtitle: 'مجتمع سند'),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Text('الموضوع', style: T.label),
        const SizedBox(height: 6),
        Wrap(spacing: 8, runSpacing: 8, children: [for (var i = 1; i < _topics.length; i++) Pill(_topics[i], selected: _topic == i, onTap: () => setState(() => _topic = i))]),
        const SizedBox(height: 14),
        TextField(controller: _title, onChanged: (_) => setState(() {}), decoration: const InputDecoration(labelText: 'العنوان', hintText: 'مثلاً: صاحب الشغل ما يدفع راتبي')),
        const SizedBox(height: 10),
        TextField(
          controller: _body,
          minLines: 5,
          maxLines: 10,
          onChanged: (v) => setState(() => _masked = RegExp(r'[0-9٠-٩]{6,}').hasMatch(v)),
          decoration: const InputDecoration(labelText: 'احچي قصتك أو سؤالك', alignLabelWithHint: true, hintText: 'اكتب التفاصيل المهمة بس. لا تكتب أسماء أو أرقام هواتف أو عناوين.'),
        ),
        if (_masked) ...[const SizedBox(height: 8), const NoteBox('لكينا أرقام طويلة (هاتف أو هوية). راح نخفيها تلقائياً قبل النشر.', tone: NoteTone.ember, icon: Icons.visibility_off_outlined)],
        const SizedBox(height: 12),
        if (!widget.anonymousOnly) ToggleRow(icon: Icons.visibility_off_outlined, title: 'انشر بدون اسم', subtitle: _anon ? 'يبين «بدون اسم» بدل اسمك' : 'يبين اسمك الأول', value: _anon, onChanged: (v) => setState(() => _anon = v)),
        const SizedBox(height: 10),
        const NoteBox('قواعد المجتمع: لا تذكر اسم خصمك أو أي شخص. احترم الكل. المنشور ينراجع قبل ما يظهر.', tone: NoteTone.light, icon: Icons.rule),
        const SizedBox(height: 18),
        SanadButton('انشر', icon: Icons.send, onPressed: ok
            ? () {
                final s = AppScope.read(context);
                final p = s.addPost(topic: _topics[_topic], title: _mask(_title.text.trim()), body: _mask(_body.text.trim()), anonymous: widget.anonymousOnly || _anon);
                Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => PostScreen(post: p)));
                toast(context, 'انشر منشورك. المحامين راح يشوفونه.');
              }
            : null),
      ]),
    );
  }
}
