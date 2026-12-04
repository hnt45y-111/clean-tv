import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../common/common.dart';

/// محادثة الاستشارة: رسائل، صوت، ملفات، وضع الإنترنت الضعيف، والإنهاء بتحرير المبلغ.
class ChatScreen extends StatefulWidget {
  const ChatScreen({super.key, required this.booking});
  final Booking booking;
  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final _c = TextEditingController();
  final _scroll = ScrollController();
  bool _typing = false;
  bool _lowData = false;
  Timer? _t;

  Booking get b => widget.booking;

  @override
  void initState() {
    super.initState();
    // رد تجريبي أول من المحامي.
    final s = AppScope.read(context);
    if ((s.chats[b.id] ?? []).where((m) => !m.me && m.kind != MsgKind.system).isEmpty) _reply('هلا، قريت مشكلتك. عندك نسخة من العقد أو أي ورقة رسمية؟ أرسلها هنا.');
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  void _reply(String text, {VoidCallback? then}) {
    _t?.cancel();
    setState(() => _typing = true);
    _t = Timer(const Duration(milliseconds: 1800), () {
      if (!mounted) return;
      setState(() => _typing = false);
      AppScope.read(context).send(b.id, ChatMessage(text, me: false, time: 'الآن'));
      _toEnd();
      then?.call();
    });
  }

  void _toEnd() => WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scroll.hasClients) _scroll.animateTo(_scroll.position.maxScrollExtent, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
      });

  int _turn = 0;
  void _send(ChatMessage m) {
    AppScope.read(context).send(b.id, m);
    _c.clear();
    _toEnd();
    const replies = [
      'تمام، وصلت. بالعادة أول جلسة تكون خلال أسابيع من رفع الدعوى، وأني أتابعها وياك.',
      'هاي الخطوات بالترتيب: نجهّز الأوراق، نرفع الدعوى، وأبلّغك بموعد أول جلسة. أرسلتلك قائمة الأوراق ✓',
    ];
    if (_turn < replies.length) {
      final last = _turn == replies.length - 1;
      _reply(replies[_turn++], then: last ? () => setState(() => b.ended = true) : null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final msgs = AppScope.of(context).chats[b.id] ?? [];
    return Scaffold(
      appBar: SanadHeader(
        title: b.lawyer.name,
        subtitle: b.ended ? 'الاستشارة خلصت' : (_lowData ? 'وضع الإنترنت الضعيف' : '• متصل${b.lawyer.female ? 'ة' : ''} · استشارة ${b.type.label}'),
        actions: [
          if (b.type != ConsultType.written && b.status == EscrowStatus.held)
            IconButton(
              tooltip: b.type == ConsultType.video ? 'ابدي الفيديو' : 'اتصل',
              onPressed: () => push(context, CallScreen(lawyer: b.lawyer, video: b.type == ConsultType.video)),
              icon: Icon(b.type == ConsultType.video ? Icons.videocam_outlined : Icons.phone_outlined, color: SanadColors.parchment),
            ),
          IconButton(
            tooltip: 'الاتصال ضعيف؟',
            onPressed: _lowDataSheet,
            icon: Icon(Icons.signal_cellular_alt, color: _lowData ? SanadColors.gold : SanadColors.parchment),
          ),
        ],
      ),
      body: Column(children: [
        Expanded(
          child: ListView(controller: _scroll, padding: const EdgeInsets.all(14), children: [
            const NoteBox('المحادثة مشفّرة ومؤرّخة. السجل يحمي الطرفين.', icon: Icons.lock_outline),
            const SizedBox(height: 10),
            if (_lowData) ...[const NoteBox('شغّلنا الوضع الخفيف: الصور تنضغط والصوت بجودة أقل.', tone: NoteTone.light, icon: Icons.signal_cellular_alt_1_bar), const SizedBox(height: 10)],
            for (final m in msgs) ChatBubble(m),
            if (_typing)
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: Container(
                  margin: const EdgeInsets.symmetric(vertical: 4),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(color: SanadColors.parchmentLight, borderRadius: BorderRadius.circular(14)),
                  child: Row(mainAxisSize: MainAxisSize.min, children: [
                    const WedgeDots(size: 13),
                    const SizedBox(width: 8),
                    Text('${b.lawyer.female ? 'المحامية تكتب' : 'المحامي يكتب'}…', style: T.small),
                  ]),
                ),
              ),
            if (b.ended && b.status == EscrowStatus.held) _EndCard(booking: b),
            if (b.status == EscrowStatus.released) ...[
              const SizedBox(height: 10),
              const NoteBox('تحرّر المبلغ للمحامي. شكراً لثقتك بسند.', tone: NoteTone.palm, icon: Icons.check),
              const SizedBox(height: 8),
              SCard(
                child: Row(children: [
                  const Icon(Icons.description_outlined),
                  const SizedBox(width: 10),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('سجل الاستشارة', style: T.bodyStrong), Text('PDF مختوم بالتاريخ · بالخزنة', style: T.small)])),
                ]),
              ),
            ],
          ]),
        ),
        if (b.status == EscrowStatus.held && !b.ended) _input(),
      ]),
    );
  }

  Widget _input() => Container(
        decoration: const BoxDecoration(color: SanadColors.parchmentLight, border: Border(top: BorderSide(color: SanadColors.parchmentDark))),
        padding: const EdgeInsets.fromLTRB(8, 8, 8, 8),
        child: SafeArea(
          top: false,
          child: Row(children: [
            IconButton(tooltip: 'إرفاق ملف', onPressed: () => _send(ChatMessage('عقد الزواج.pdf', me: true, kind: MsgKind.file, time: 'الآن')), icon: const Icon(Icons.attach_file, color: SanadColors.gray)),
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
            _c.text.trim().isEmpty
                ? IconButton.filled(
                    tooltip: 'رسالة صوتية',
                    style: IconButton.styleFrom(backgroundColor: SanadColors.basalt),
                    onPressed: () => _send(ChatMessage('٠:٤٢', me: true, kind: MsgKind.voice, time: 'الآن')),
                    icon: const Icon(Icons.mic_none, color: SanadColors.parchment),
                  )
                : IconButton.filled(
                    tooltip: 'إرسال',
                    style: IconButton.styleFrom(backgroundColor: SanadColors.basalt),
                    onPressed: () => _send(ChatMessage(_c.text.trim(), me: true, time: 'الآن')),
                    icon: const Icon(Icons.send, color: SanadColors.parchment),
                  ),
          ]),
        ),
      );

  void _lowDataSheet() => showModalBottomSheet<void>(
        context: context,
        builder: (ctx) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text('الاتصال ضعيف؟', style: T.heading),
              Text('نحوّل الاستشارة لمكالمة هاتف عادية، بدون إنترنت، وبنفس السعر. سند يربطكم بدون ما يبين رقمك.', style: T.body),
              const SizedBox(height: 14),
              SanadButton('اتصل هسه (اتصال عادي)', icon: Icons.phone_outlined, onPressed: () {
                Navigator.pop(ctx);
                push(context, CallScreen(lawyer: b.lawyer, regular: true));
              }),
              const SizedBox(height: 8),
              SanadButton(_lowData ? 'وقّف الوضع الخفيف' : 'شغّل الوضع الخفيف', kind: BtnKind.secondary, onPressed: () {
                setState(() => _lowData = !_lowData);
                Navigator.pop(ctx);
              }),
            ]),
          ),
        ),
      );
}

class ChatBubble extends StatelessWidget {
  const ChatBubble(this.m, {super.key});
  final ChatMessage m;
  @override
  Widget build(BuildContext context) {
    if (m.kind == MsgKind.system) {
      return Padding(padding: const EdgeInsets.symmetric(vertical: 6), child: Center(child: Badge2(m.text, bg: SanadColors.parchmentDark, fg: SanadColors.basalt)));
    }
    final fg = m.me ? SanadColors.parchment : SanadColors.basalt;
    final content = switch (m.kind) {
      MsgKind.voice => Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(Icons.play_arrow_rounded, color: fg),
          const SizedBox(width: 4),
          for (final h in <double>[6, 12, 18, 9, 15, 18, 6, 12, 18, 12, 6, 15]) Container(width: 3, height: h, margin: const EdgeInsets.symmetric(horizontal: 1), decoration: BoxDecoration(color: fg, borderRadius: BorderRadius.circular(2))),
          const SizedBox(width: 8),
          Text(ar(m.text), style: T.small.copyWith(color: fg)),
        ]),
      MsgKind.file => Row(mainAxisSize: MainAxisSize.min, children: [
          Icon(Icons.description_outlined, color: fg),
          const SizedBox(width: 8),
          Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(m.text, style: T.bodyStrong.copyWith(color: fg)),
            Text('صفحتين · مشفّر', style: T.small.copyWith(color: fg.withValues(alpha: .7))),
          ]),
        ]),
      _ => Text(m.text, style: T.body.copyWith(color: fg)),
    };
    return Align(
      alignment: m.me ? AlignmentDirectional.centerStart : AlignmentDirectional.centerEnd,
      child: Container(
        margin: const EdgeInsets.symmetric(vertical: 4),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .78),
        decoration: BoxDecoration(
          color: m.me ? SanadColors.basalt : SanadColors.parchmentLight,
          borderRadius: BorderRadiusDirectional.only(
            topStart: const Radius.circular(16),
            topEnd: const Radius.circular(16),
            bottomStart: Radius.circular(m.me ? 4 : 16),
            bottomEnd: Radius.circular(m.me ? 16 : 4),
          ),
        ),
        child: content,
      ),
    );
  }
}

class _EndCard extends StatelessWidget {
  const _EndCard({required this.booking});
  final Booking booking;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 12),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          SCard(
            child: Column(children: [
              Text('${booking.lawyer.female ? 'المحامية أنهت' : 'المحامي أنهى'} الاستشارة', style: T.heading),
              Text('استلمت اللي تحتاجه؟', style: T.small),
            ]),
          ),
          const SizedBox(height: 10),
          SanadButton('إي، حرّر المبلغ (${money(booking.price)})', icon: Icons.check, onPressed: () async {
            AppScope.read(context).release(booking);
            await Navigator.of(context).push(MaterialPageRoute(builder: (_) => RatingScreen(booking: booking)));
          }),
          const SizedBox(height: 8),
          SanadButton('عندي مشكلة', kind: BtnKind.secondary, onPressed: () => _problem(context)),
          const SizedBox(height: 8),
          const NoteBox('إذا ما سويت شي، المبلغ يتحرّر تلقائياً بعد ٤٨ ساعة.', tone: NoteTone.light),
        ]),
      );

  void _problem(BuildContext context) => showModalBottomSheet<void>(
        context: context,
        builder: (ctx) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text('ضمان سند', style: T.heading),
              Text('المبلغ يبقى محجوز لحد ما فريق سند يراجع السجل خلال يوم عمل. إذا الخدمة ما انقدّمت مثل المتفق، فلوسك ترجع كاملة.', style: T.body),
              const SizedBox(height: 14),
              SanadButton('استرجع المبلغ', onPressed: () {
                AppScope.read(context).refund(booking);
                Navigator.pop(ctx);
                Navigator.of(context).push(MaterialPageRoute(builder: (_) => RefundDone(booking: booking)));
              }),
            ]),
          ),
        ),
      );
}

class RatingScreen extends StatefulWidget {
  const RatingScreen({super.key, required this.booking});
  final Booking booking;
  @override
  State<RatingScreen> createState() => _RatingScreenState();
}

class _RatingScreenState extends State<RatingScreen> {
  final _scores = [5, 5, 4, 5];
  bool _anon = true;
  static const _labels = ['سرعة الرد', 'الوضوح', 'الالتزام بالمواعيد', 'النتيجة'];

  @override
  Widget build(BuildContext context) {
    final l = widget.booking.lawyer;
    return Scaffold(
      appBar: SanadHeader(title: 'قيّم ${l.name.split(' ').first}', subtitle: 'تقييمك يساعد غيرك يختار'),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Center(child: LawyerAvatar(l, width: 70)),
        Text(l.name, style: T.heading, textAlign: TextAlign.center),
        const SizedBox(height: 12),
        SCard(
          child: Column(children: [
            for (var i = 0; i < 4; i++)
              Row(children: [
                Expanded(child: Text(_labels[i], style: T.bodyStrong)),
                for (var k = 1; k <= 5; k++)
                  IconButton(
                    visualDensity: VisualDensity.compact,
                    tooltip: '${_labels[i]}: ${ar(k)}',
                    onPressed: () => setState(() => _scores[i] = k),
                    icon: Icon(Icons.star_rounded, color: k <= _scores[i] ? SanadColors.gold : SanadColors.parchmentDeep),
                  ),
              ]),
          ]),
        ),
        const SizedBox(height: 10),
        const TextField(minLines: 2, maxLines: 4, decoration: InputDecoration(labelText: 'تعليق (اختياري)')),
        const SizedBox(height: 10),
        ToggleRow(title: 'انشر بدون اسمي', subtitle: 'يبين «موكّل من منطقتك» بدل اسمك', value: _anon, onChanged: (v) => setState(() => _anon = v)),
        const SizedBox(height: 18),
        SanadButton('أرسل التقييم', onPressed: () {
          widget.booking.rated = true;
          final messenger = ScaffoldMessenger.of(context);
          Navigator.pop(context);
          messenger.showSnackBar(const SnackBar(content: Text('شكراً، تقييمك وصل.')));
        }),
      ]),
    );
  }
}

class RefundDone extends StatelessWidget {
  const RefundDone({super.key, required this.booking});
  final Booking booking;
  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: ListView(padding: const EdgeInsets.all(20), children: [
            const SizedBox(height: 40),
            const Center(child: SuccessMark()),
            const SizedBox(height: 14),
            Text('رجعنالك فلوسك', style: T.title, textAlign: TextAlign.center),
            Text(moneyIqd(booking.price), style: T.number.copyWith(fontSize: 26), textAlign: TextAlign.center),
            Text('على ${booking.payment} · خلال ساعة كحد أقصى', style: T.small, textAlign: TextAlign.center),
            const SizedBox(height: 20),
            InfoRows([('السبب', 'ضمان سند'), ('رقم الحجز', booking.id)]),
            const SizedBox(height: 10),
            const NoteBox('أي تأخير أو مشكلة تنحسب بتقييم المحامي، والتكرار يوقف حسابه.', tone: NoteTone.light),
            const SizedBox(height: 20),
            SanadButton('رجوع', kind: BtnKind.secondary, onPressed: () => Navigator.of(context).popUntil((r) => r.isFirst)),
            const SizedBox(height: 24),
            const Center(child: SanadMark(width: 30, color: SanadColors.parchmentDeep)),
          ]),
        ),
      );
}
