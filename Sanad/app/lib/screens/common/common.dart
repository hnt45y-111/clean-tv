import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../data/mock.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../chat/chat_screen.dart';

void push(BuildContext context, Widget w) => Navigator.of(context).push(MaterialPageRoute(builder: (_) => w));

void toast(BuildContext context, String text) => ScaffoldMessenger.of(context)
  ..hideCurrentSnackBar()
  ..showSnackBar(SnackBar(content: Text(text)));

// ================================================================ عارض المستندات (PDF)
class DocViewer extends StatefulWidget {
  const DocViewer({super.key, required this.file, this.fill = false});
  final VaultFile file;

  /// نماذج المحامي: الحقول بين [ ] تتلوّن ذهبي.
  final bool fill;
  @override
  State<DocViewer> createState() => _DocViewerState();
}

class _DocViewerState extends State<DocViewer> {
  int _page = 0;
  @override
  Widget build(BuildContext context) {
    final f = widget.file;
    final s = AppScope.of(context);
    final pages = f.image || f.pages.isEmpty ? const [DocPage('', [])] : f.pages;
    return AnnotatedRegion(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: SanadColors.basalt2,
        appBar: SanadHeader(
          title: f.name,
          subtitle: '${f.folder} · ${f.when}',
          actions: [
            IconButton(tooltip: 'شارك ويا محامي', onPressed: () => shareSheet(context, f), icon: const Icon(Icons.ios_share, color: SanadColors.parchment)),
          ],
        ),
        body: Column(children: [
          Expanded(
            child: PageView.builder(
              itemCount: pages.length,
              onPageChanged: (i) => setState(() => _page = i),
              itemBuilder: (_, i) => InteractiveViewer(
                maxScale: 4,
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: AspectRatio(
                      aspectRatio: f.image ? 1.58 : 210 / 297,
                      child: f.image ? _IdCard(name: s.name) : _Paper(page: pages[i], fill: widget.fill, owner: s.name),
                    ),
                  ),
                ),
              ),
            ),
          ),
          Container(
            color: SanadColors.basalt,
            padding: EdgeInsets.fromLTRB(16, 10, 16, 10 + MediaQuery.paddingOf(context).bottom),
            child: Row(children: [
              const Icon(Icons.lock_outline, size: 18, color: SanadColors.grayLight),
              const SizedBox(width: 6),
              Expanded(child: Text('مشفّر · علامة مائية باسمك', style: T.small.copyWith(color: SanadColors.grayLight))),
              if (!f.image) Text('صفحة ${ar(_page + 1)} من ${ar(pages.length)}', style: T.small.copyWith(color: SanadColors.parchment)),
            ]),
          ),
        ]),
      ),
    );
  }
}

class _Paper extends StatelessWidget {
  const _Paper({required this.page, required this.fill, required this.owner});
  final DocPage page;
  final bool fill;
  final String owner;

  List<InlineSpan> _spans(String t) {
    final out = <InlineSpan>[];
    final re = RegExp(r'\[[^\]]+\]');
    var i = 0;
    for (final m in re.allMatches(t)) {
      out.add(TextSpan(text: t.substring(i, m.start)));
      out.add(TextSpan(text: m.group(0), style: TextStyle(backgroundColor: fill ? SanadColors.gold3 : SanadColors.parchmentDark, color: SanadColors.basalt)));
      i = m.end;
    }
    out.add(TextSpan(text: t.substring(i)));
    return out;
  }

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(color: Colors.white, boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: .35), blurRadius: 14, offset: const Offset(0, 4))]),
        child: Stack(children: [
          // علامة مائية
          Positioned.fill(
            child: IgnorePointer(
              child: ClipRect(
                child: Transform.rotate(
                  angle: -math.pi / 7,
                  child: OverflowBox(
                    maxWidth: 900,
                    maxHeight: 900,
                    child: Wrap(spacing: 40, runSpacing: 60, children: [
                      for (var i = 0; i < 24; i++) Text('$owner · سند', style: T.small.copyWith(color: SanadColors.basalt.withValues(alpha: .06), fontSize: 13)),
                    ]),
                  ),
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(22, 22, 22, 18),
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.topCenter,
              child: SizedBox(
                width: 300,
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Row(children: [
                    const SanadMark(width: 20, color: SanadColors.parchmentDeep, accent: SanadColors.parchmentDeep),
                    const Spacer(),
                    Text(page.sub, style: T.small.copyWith(fontSize: 9)),
                  ]),
                  const SizedBox(height: 14),
                  Text(page.heading, style: T.heading.copyWith(fontSize: 15), textAlign: TextAlign.center),
                  Container(height: 1, color: SanadColors.parchmentDeep, margin: const EdgeInsets.symmetric(vertical: 10, horizontal: 60)),
                  for (final p in page.paragraphs)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Text.rich(TextSpan(children: _spans(p)), style: T.body.copyWith(fontSize: 11.5, height: 1.8, color: SanadColors.basalt)),
                    ),
                  const SizedBox(height: 6),
                  for (final w in [1.0, .92, 1.0, .7]) FractionallySizedBox(widthFactor: w, alignment: AlignmentDirectional.centerStart, child: Container(height: 4, margin: const EdgeInsets.only(bottom: 7), color: SanadColors.parchment)),
                ]),
              ),
            ),
          ),
        ]),
      );
}

class _IdCard extends StatelessWidget {
  const _IdCard({required this.name});
  final String name;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          gradient: const LinearGradient(colors: [Color(0xFFDCE6E0), Color(0xFFC9D8E8)]),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: .35), blurRadius: 14, offset: const Offset(0, 4))],
        ),
        child: Row(children: [
          Container(
            width: 70,
            height: 90,
            decoration: BoxDecoration(color: Colors.white.withValues(alpha: .7), borderRadius: BorderRadius.circular(6)),
            child: const Icon(Icons.person, size: 60, color: SanadColors.gray),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [
              Text('جمهورية العراق · وثيقة تعريفية', style: T.small.copyWith(fontSize: 10)),
              const SizedBox(height: 6),
              Text('الاسم: $name', style: T.bodyStrong.copyWith(fontSize: 13)),
              Text('الرقم: ••••••••', style: T.small),
              Text('صورة توضيحية', style: T.small.copyWith(fontSize: 10)),
            ]),
          ),
        ]),
      );
}

/// مشاركة مؤقتة لمستند ويا محامي.
void shareSheet(BuildContext context, VaultFile f) {
  var lawyer = 0, dur = 1;
  const durs = ['ساعة', 'يوم', 'أسبوع'];
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, set) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text('شارك «${f.name}»', style: T.heading),
            Text('المحامي يشوف المستند بس، وما يكدر ينزّله. المشاركة تنتهي تلقائياً.', style: T.small),
            const SizedBox(height: 12),
            Text('ويا منو؟', style: T.label),
            const SizedBox(height: 6),
            Wrap(spacing: 8, runSpacing: 8, children: [
              for (var i = 0; i < 3; i++) Pill(Mock.lawyers[i].name, selected: lawyer == i, onTap: () => set(() => lawyer = i)),
            ]),
            const SizedBox(height: 12),
            Text('لمدة', style: T.label),
            const SizedBox(height: 6),
            SegmentedPick(options: durs, value: dur, onChanged: (i) => set(() => dur = i)),
            const SizedBox(height: 16),
            SanadButton('شارك', icon: Icons.ios_share, onPressed: () {
              Navigator.pop(ctx);
              toast(context, 'تمت المشاركة ويا ${Mock.lawyers[lawyer].name} لمدة ${durs[dur]}.');
            }),
          ]),
        ),
      ),
    ),
  );
}

// ================================================================ محادثة عامة (القضايا، الطوارئ، طلبات المحامي)
class ThreadScreen extends StatefulWidget {
  const ThreadScreen({super.key, required this.title, this.subtitle, required this.messages, required this.onSend, this.replies = const [], this.color = SanadColors.basalt, this.otherName = 'المحامي'});
  final String title;
  final String? subtitle;
  final List<ChatMessage> Function() messages;
  final void Function(ChatMessage) onSend;
  final List<String> replies;
  final Color color;
  final String otherName;
  @override
  State<ThreadScreen> createState() => _ThreadScreenState();
}

class _ThreadScreenState extends State<ThreadScreen> {
  final _c = TextEditingController();
  final _scroll = ScrollController();
  bool _typing = false;
  int _turn = 0;
  Timer? _t;

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  void _toEnd() => WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scroll.hasClients) _scroll.animateTo(_scroll.position.maxScrollExtent, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
      });

  void _send(ChatMessage m) {
    widget.onSend(m);
    _c.clear();
    setState(() {});
    _toEnd();
    if (_turn < widget.replies.length) {
      final r = widget.replies[_turn++];
      setState(() => _typing = true);
      _t = Timer(const Duration(milliseconds: 1600), () {
        if (!mounted) return;
        widget.onSend(ChatMessage(r, me: false, time: 'الآن'));
        setState(() => _typing = false);
        _toEnd();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    AppScope.of(context);
    final msgs = widget.messages();
    return Scaffold(
      appBar: SanadHeader(title: widget.title, subtitle: widget.subtitle, color: widget.color),
      body: Column(children: [
        Expanded(
          child: ListView(controller: _scroll, padding: const EdgeInsets.all(14), children: [
            const NoteBox('المراسلة مشفّرة ومؤرّخة، وتنحفظ بالسجل الموثّق.', icon: Icons.lock_outline),
            const SizedBox(height: 10),
            for (final m in msgs) ChatBubble(m),
            if (_typing)
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: Container(
                  margin: const EdgeInsets.symmetric(vertical: 4),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(color: SanadColors.parchmentLight, borderRadius: BorderRadius.circular(14)),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [const WedgeDots(size: 13), const SizedBox(width: 8), Text('${widget.otherName} يكتب…', style: T.small)]),
                ),
              ),
          ]),
        ),
        Container(
          decoration: const BoxDecoration(color: SanadColors.parchmentLight, border: Border(top: BorderSide(color: SanadColors.parchmentDark))),
          padding: const EdgeInsets.all(8),
          child: SafeArea(
            top: false,
            child: Row(children: [
              IconButton(tooltip: 'إرفاق ملف', onPressed: () => _send(ChatMessage('مستند.pdf', me: true, kind: MsgKind.file, time: 'الآن')), icon: const Icon(Icons.attach_file, color: SanadColors.gray)),
              Expanded(
                child: TextField(
                  controller: _c,
                  minLines: 1,
                  maxLines: 4,
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(
                    hintText: 'اكتب رسالتك…',
                    fillColor: SanadColors.parchment,
                    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(22), borderSide: BorderSide.none),
                    enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(22), borderSide: BorderSide.none),
                    focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(22), borderSide: BorderSide.none),
                  ),
                ),
              ),
              const SizedBox(width: 6),
              IconButton.filled(
                tooltip: _c.text.trim().isEmpty ? 'رسالة صوتية' : 'إرسال',
                style: IconButton.styleFrom(backgroundColor: SanadColors.basalt),
                onPressed: () => _send(_c.text.trim().isEmpty ? ChatMessage('٠:٢١', me: true, kind: MsgKind.voice, time: 'الآن') : ChatMessage(_c.text.trim(), me: true, time: 'الآن')),
                icon: Icon(_c.text.trim().isEmpty ? Icons.mic_none : Icons.send, color: SanadColors.parchment),
              ),
            ]),
          ),
        ),
      ]),
    );
  }
}

// ================================================================ مكالمة (صوت، فيديو، اتصال عادي)
class CallScreen extends StatefulWidget {
  const CallScreen({super.key, required this.lawyer, this.video = false, this.regular = false});
  final Lawyer lawyer;
  final bool video, regular;
  @override
  State<CallScreen> createState() => _CallScreenState();
}

class _CallScreenState extends State<CallScreen> {
  int _sec = 0;
  bool _connected = false, _mute = false, _speaker = false, _cam = true;
  Timer? _t;

  @override
  void initState() {
    super.initState();
    _t = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return;
      setState(() {
        if (t.tick >= 2) _connected = true;
        if (_connected) _sec++;
      });
    });
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  String get _clock => '${ar((_sec ~/ 60).toString().padLeft(2, '0'))}:${ar((_sec % 60).toString().padLeft(2, '0'))}';

  @override
  Widget build(BuildContext context) {
    final l = widget.lawyer;
    Widget ctl(IconData i, String label, bool on, VoidCallback f, {Color? bg}) => Column(children: [
          IconButton.filled(
            tooltip: label,
            iconSize: 28,
            style: IconButton.styleFrom(backgroundColor: bg ?? (on ? SanadColors.parchment : SanadColors.basalt3), minimumSize: const Size(62, 62)),
            onPressed: f,
            icon: Icon(i, color: bg != null ? Colors.white : (on ? SanadColors.basalt : SanadColors.parchment)),
          ),
          const SizedBox(height: 6),
          Text(label, style: T.small.copyWith(color: SanadColors.grayLight)),
        ]);
    return AnnotatedRegion(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: SanadColors.basalt,
        body: CuneiformTexture(
          child: SafeArea(
            child: Stack(children: [
              if (widget.video && _cam)
                PositionedDirectional(
                  top: 16,
                  start: 16,
                  child: Container(
                    width: 96,
                    height: 132,
                    decoration: BoxDecoration(color: SanadColors.basalt3, borderRadius: BorderRadius.circular(12), border: Border.all(color: SanadColors.gray)),
                    child: const Icon(Icons.person, size: 64, color: SanadColors.gray),
                  ),
                ),
              Column(children: [
                const SizedBox(height: 60),
                Center(child: LawyerAvatar(l, width: widget.video ? 150 : 110)),
                const SizedBox(height: 16),
                Text(l.name, style: T.title.copyWith(color: SanadColors.parchment)),
                Text(
                  _connected ? _clock : (widget.regular ? 'نربطك باتصال عادي…' : 'يرن…'),
                  style: T.number.copyWith(color: _connected ? SanadColors.gold : SanadColors.grayLight, fontSize: 18),
                ),
                const SizedBox(height: 8),
                Text(widget.regular ? 'اتصال هاتف عادي عن طريق سند · رقمك مخفي' : (widget.video ? 'استشارة فيديو · مشفّرة' : 'استشارة مكالمة · مشفّرة'), style: T.small.copyWith(color: SanadColors.grayLight)),
                const Spacer(),
                Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
                  ctl(_mute ? Icons.mic_off : Icons.mic_none, 'كتم', _mute, () => setState(() => _mute = !_mute)),
                  if (widget.video) ctl(_cam ? Icons.videocam_outlined : Icons.videocam_off_outlined, 'الكاميرا', !_cam, () => setState(() => _cam = !_cam)) else ctl(Icons.volume_up_outlined, 'سماعة', _speaker, () => setState(() => _speaker = !_speaker)),
                  ctl(Icons.call_end, 'إنهاء', false, () {
                    Navigator.pop(context);
                    toast(context, 'انتهت المكالمة ($_clock). تنحفظ مدتها بالسجل الموثّق.');
                  }, bg: SanadColors.ember),
                ]),
                const SizedBox(height: 30),
              ]),
            ]),
          ),
        ),
      ),
    );
  }
}

// ================================================================ الإشعارات
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});
  static const _icons = [Icons.event_outlined, Icons.chat_bubble_outline, Icons.account_balance_wallet_outlined, Icons.forum_outlined, Icons.hourglass_bottom];
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    return Scaffold(
      appBar: const SanadHeader(title: 'الإشعارات'),
      body: s.notices.isEmpty
          ? const EmptyState(title: 'ما عندك إشعارات', text: 'تذكير الجلسات والمهل والرسائل يوصلك هنا.')
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: s.notices.length,
              separatorBuilder: (_, _) => const SizedBox(height: 8),
              itemBuilder: (_, i) {
                final n = s.notices[i];
                return SCard(
                  accent: n.icon == 4 ? SanadColors.ember : (i == 0 ? SanadColors.gold : null),
                  child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Icon(_icons[n.icon], color: SanadColors.basalt),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [Expanded(child: Text(n.title, style: T.bodyStrong)), Text(n.when, style: T.small.copyWith(fontSize: 11))]),
                        Text(s.hideNotificationContent && i > 1 ? 'المحتوى مخفي (إعدادات الخصوصية)' : n.body, style: T.small),
                      ]),
                    ),
                  ]),
                );
              },
            ),
    );
  }
}

// ================================================================ صفحة نص (الشروط، الخصوصية)
class TextPage extends StatelessWidget {
  const TextPage({super.key, required this.title, required this.sections});
  final String title;
  final List<(String, String)> sections;
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: SanadHeader(title: title),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          for (final (h, b) in sections) ...[SectionTitle(h), Text(b, style: T.body), const SizedBox(height: 10)],
          const NoteBox('النسخة التجريبية: هذا النص مسودة، والنص النهائي يكتبه محامي قبل الإطلاق.', tone: NoteTone.light),
        ]),
      );
}
