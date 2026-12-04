import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/format.dart';
import '../../data/mock.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../booking/booking_flow.dart';

class LawyerProfile extends StatelessWidget {
  const LawyerProfile({super.key, required this.lawyer});
  final Lawyer lawyer;

  @override
  Widget build(BuildContext context) {
    final l = lawyer;
    return AnnotatedRegion(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        body: ListView(padding: EdgeInsets.zero, children: [
          Container(
            color: SanadColors.basalt,
            height: 250 + MediaQuery.paddingOf(context).top,
            child: CuneiformTexture(
              child: Stack(children: [
                PositionedDirectional(
                  top: MediaQuery.paddingOf(context).top + 6,
                  start: 6,
                  child: IconButton(onPressed: () => Navigator.maybePop(context), tooltip: 'رجوع', icon: const Icon(Icons.arrow_back, color: SanadColors.parchment)),
                ),
                Align(alignment: Alignment.bottomCenter, child: LawyerAvatar(l, width: 150)),
              ]),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text(l.name, style: T.title, textAlign: TextAlign.center),
              Center(child: VerifiedBadge(label: '${l.verifiedLabel} من نقابة المحامين')),
              Text('${l.specialty} · ${ar(l.years)} سنوات خبرة · ${l.area}', style: T.small, textAlign: TextAlign.center),
              const SizedBox(height: 14),
              SCard(
                child: Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
                  BigStat(ar(l.rating), 'التقييم'),
                  BigStat(ar(l.consultations), 'استشارة'),
                  BigStat('${ar(l.replyHours)} س', 'سرعة الرد'),
                ]),
              ),
              const SizedBox(height: 14),
              const SectionTitle('نبذة'),
              Text(l.bio, style: T.body),
              const SizedBox(height: 14),
              const SectionTitle('الأسعار الثابتة'),
              InfoRows([for (final t in ConsultType.values) ('${t.label} · ${t.detail}', moneyIqd(l.prices[t]!))]),
              const SizedBox(height: 8),
              const NoteBox('السعر ثابت، والمبلغ يبقى محجوز عند سند لحد ما تستلم الاستشارة.', tone: NoteTone.palm, icon: Icons.lock_outline),
              const SizedBox(height: 14),
              SectionTitle('التقييمات', action: 'الكل', onAction: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ReviewsScreen(lawyer: l)))),
              _Scores(l),
              const SizedBox(height: 10),
              _ReviewCard(Mock.reviews.first),
              const SizedBox(height: 90),
            ]),
          ),
        ]),
        bottomNavigationBar: SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
            child: Row(children: [
              Expanded(
                child: SanadButton('اطلب استشارة · من ${money(l.fromPrice)}', onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => BookingFlow(lawyer: l)))),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

class _Scores extends StatelessWidget {
  const _Scores(this.l);
  final Lawyer l;
  static const _labels = ['سرعة الرد', 'الوضوح', 'الالتزام بالمواعيد', 'النتيجة'];
  @override
  Widget build(BuildContext context) => SCard(
        child: Row(children: [
          Column(children: [
            Text(ar(l.rating), style: T.number.copyWith(fontSize: 30)),
            Text('من ٥', style: T.small),
          ]),
          const SizedBox(width: 16),
          Expanded(
            child: Column(children: [
              for (var i = 0; i < 4; i++)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 3),
                  child: Row(children: [
                    SizedBox(width: 112, child: Text(_labels[i], style: T.small)),
                    Expanded(
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(3),
                        child: LinearProgressIndicator(value: l.scores[i] / 100, minHeight: 6, color: SanadColors.basalt, backgroundColor: SanadColors.parchmentDark),
                      ),
                    ),
                  ]),
                ),
            ]),
          ),
        ]),
      );
}

class _ReviewCard extends StatelessWidget {
  const _ReviewCard(this.r);
  final Review r;
  @override
  Widget build(BuildContext context) => SCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(child: Text(r.who, style: T.bodyStrong)),
            for (var i = 0; i < 5; i++) Icon(Icons.star_rounded, size: 16, color: i < r.stars ? SanadColors.gold : SanadColors.parchmentDeep),
          ]),
          Text('«${r.text}»', style: T.body),
          Row(children: [
            const Icon(Icons.check, size: 15, color: SanadColors.palm),
            const SizedBox(width: 4),
            Text(r.kind, style: T.small),
          ]),
        ]),
      );
}

class ReviewsScreen extends StatefulWidget {
  const ReviewsScreen({super.key, required this.lawyer});
  final Lawyer lawyer;
  @override
  State<ReviewsScreen> createState() => _ReviewsScreenState();
}

class _ReviewsScreenState extends State<ReviewsScreen> {
  String? _kind;
  @override
  Widget build(BuildContext context) {
    final list = Mock.reviews.where((r) => _kind == null || r.when == _kind).toList();
    return Scaffold(
      appBar: SanadHeader(title: 'تقييمات ${widget.lawyer.name.split(' ').first}', subtitle: 'من موكّلين حقيقيين فقط'),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        _Scores(widget.lawyer),
        const SizedBox(height: 12),
        Wrap(spacing: 8, children: [
          Pill('الكل', selected: _kind == null, onTap: () => setState(() => _kind = null)),
          for (final k in ['نفقة', 'طلاق', 'حضانة']) Pill(k, selected: _kind == k, onTap: () => setState(() => _kind = k)),
        ]),
        const SizedBox(height: 12),
        for (final r in list) Padding(padding: const EdgeInsets.only(bottom: 10), child: _ReviewCard(r)),
        const NoteBox('ما يكدر يقيّم إلا اللي دفع واستلم خدمة فعلاً.', tone: NoteTone.light),
        const SizedBox(height: 8),
        const Center(child: SanadMark(width: 28, color: SanadColors.parchmentDeep)),
      ]),
    );
  }
}
