import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../data/mock.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../emergency/emergency_flow.dart';
import '../explain/explain_flow.dart';
import '../lawyers/lawyers_screen.dart';
import '../lawyers/lawyer_profile.dart';
import '../common/common.dart';
import '../community/community.dart';
import '../tools/tools.dart';
import '../wallet/wallet.dart';

class HomeTab extends StatelessWidget {
  const HomeTab({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final near = Mock.lawyers.where((l) => l.governorate == s.governorate).toList();
    void go(Widget w) => push(context, w);

    return AnnotatedRegion(
      value: SystemUiOverlayStyle.light,
      child: CustomScrollView(slivers: [
        // ---------------- الرأس
        SliverToBoxAdapter(
          child: Material(
            color: SanadColors.basalt,
            child: CuneiformTexture(
              child: Padding(
                padding: EdgeInsets.fromLTRB(20, MediaQuery.paddingOf(context).top + 14, 20, 22),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    const SanadLockup(width: 92, color: SanadColors.parchment),
                    const Spacer(),
                    InkWell(
                      onTap: () => go(const WalletScreen()),
                      borderRadius: BorderRadius.circular(20),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(border: Border.all(color: SanadColors.basalt3), borderRadius: BorderRadius.circular(20)),
                        child: Row(children: [const Icon(Icons.savings_outlined, size: 16, color: SanadColors.gold), const SizedBox(width: 4), Text(money(s.balance), style: T.number.copyWith(color: SanadColors.parchment, fontSize: 13))]),
                      ),
                    ),
                    IconButton(
                      onPressed: () => go(const NotificationsScreen()),
                      tooltip: 'الإشعارات',
                      icon: Badge(isLabelVisible: s.notices.isNotEmpty, backgroundColor: SanadColors.gold, smallSize: 8, child: const Icon(Icons.notifications_none, color: SanadColors.parchment)),
                    ),
                  ]),
                  const SizedBox(height: 14),
                  Text('هلا ${s.name}،\nشلون نسندك اليوم؟', style: T.title.copyWith(color: SanadColors.parchment, fontSize: 23)),
                  const SizedBox(height: 14),
                  Material(
                    color: SanadColors.parchmentLight,
                    shape: const StadiumBorder(),
                    child: InkWell(
                      customBorder: const StadiumBorder(),
                      onTap: () => go(const AssistantScreen()),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
                        child: Row(children: [
                          const Icon(Icons.search, color: SanadColors.gray, size: 21),
                          const SizedBox(width: 10),
                          Expanded(child: Text('احچي مشكلتك، والمساعد يوجّهك', style: T.body.copyWith(color: SanadColors.gray))),
                          const Icon(Icons.mic_none, color: SanadColors.basalt),
                        ]),
                      ),
                    ),
                  ),
                ]),
              ),
            ),
          ),
        ),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
          sliver: SliverList.list(children: [
            // ---------------- البطاقتين الكبار
            Row(children: [
              Expanded(child: _BigTile(icon: Icons.emergency_outlined, title: 'محامي طوارئ', sub: '٢٤ ساعة · خلال دقائق', bg: SanadColors.ember, onTap: () => go(const EmergencyFlow()))),
              const SizedBox(width: 10),
              Expanded(child: _BigTile(icon: Icons.document_scanner_outlined, title: 'سند يشرحلك', sub: 'صوّر أي ورقة رسمية', bg: SanadColors.basalt, textured: true, onTap: () => go(const ExplainFlow()))),
            ]),
            const SizedBox(height: 16),
            SizedBox(
              height: 36,
              child: ListView(scrollDirection: Axis.horizontal, children: [
                for (final sp in Mock.specialties)
                  Padding(padding: const EdgeInsetsDirectional.only(end: 8), child: Pill(sp, onTap: () => go(LawyersScreen(specialty: sp)))),
              ]),
            ),
            const SizedBox(height: 12),
            SectionTitle('محامين قريبين منك', action: 'الكل', onAction: () => go(const LawyersScreen())),
            SizedBox(
              height: 186,
              child: near.isEmpty
                  ? Center(child: Text('ما عدنا محامين بـ${s.governorate} بعد. نوسّع قريباً.', style: T.small))
                  : ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: near.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 10),
                      itemBuilder: (_, i) {
                        final l = near[i];
                        return SizedBox(
                          width: 132,
                          child: SCard(
                            onTap: () => go(LawyerProfile(lawyer: l)),
                            child: Column(children: [
                              LawyerAvatar(l, width: 56),
                              const SizedBox(height: 6),
                              Text(l.name, style: T.bodyStrong.copyWith(fontSize: 13), maxLines: 1, overflow: TextOverflow.ellipsis),
                              VerifiedBadge(label: l.verifiedLabel, size: 13),
                              Text(moneyIqd(l.fromPrice), style: T.number.copyWith(fontSize: 13)),
                            ]),
                          ),
                        );
                      },
                    ),
            ),
            const SizedBox(height: 18),
            const SectionTitle('أدوات سند'),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.75,
              children: [
                _ToolTile(Icons.calculate_outlined, 'حاسبة الحقوق', 'نفقة، نهاية خدمة، إرث', const CalculatorScreen()),
                _ToolTile(Icons.sell_outlined, 'اطلب عروض', 'قارن أسعار المحامين', const OffersScreen()),
                _ToolTile(Icons.help_outline, 'سؤال بدون اسم', 'اسأل وإنت مخفي', const NewPostScreen(anonymousOnly: true)),
                _ToolTile(Icons.menu_book_outlined, 'تعرف حقك؟', 'شرح قصير ومراجَع', const RightsScreen()),
                _ToolTile(Icons.savings_outlined, 'محفظتي', 'شحن ببطاقة سند', const WalletScreen()),
                _ToolTile(Icons.apartment_outlined, 'باقات الشركات', 'محامي ثابت لشغلك', const CompanyScreen()),
              ],
            ),
            const SizedBox(height: 16),
            SectionTitle('من مجتمع سند', action: 'الكل', onAction: () => go(const CommunityScreen())),
            for (final p in s.posts.take(2)) Padding(padding: const EdgeInsets.only(bottom: 10), child: PostCard(p)),
            SanadButton('احچي قصتك أو اسأل', kind: BtnKind.secondary, icon: Icons.forum_outlined, onPressed: () => go(const NewPostScreen())),
            const SizedBox(height: 16),
            DarkCard(
              onTap: () => go(const RightsScreen()),
              child: Row(children: [
                const Stele(height: 64, color: SanadColors.gold, sun: SanadColors.parchment),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('حقّك اليوم', style: T.subheading.copyWith(color: SanadColors.gold, fontWeight: FontWeight.w800)),
                    Text(Mock.dailyRight, style: T.small.copyWith(color: SanadColors.parchment, fontSize: 13.5)),
                  ]),
                ),
              ]),
            ),
          ]),
        ),
      ]),
    );
  }
}

class _BigTile extends StatelessWidget {
  const _BigTile({required this.icon, required this.title, required this.sub, required this.bg, required this.onTap, this.textured = false});
  final IconData icon;
  final String title, sub;
  final Color bg;
  final bool textured;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final content = Padding(
      padding: const EdgeInsets.all(14),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, color: Colors.white, size: 28),
        const SizedBox(height: 22),
        Text(title, style: T.subheading.copyWith(color: Colors.white, fontWeight: FontWeight.w800)),
        Text(sub, style: T.small.copyWith(color: Colors.white.withValues(alpha: .8))),
      ]),
    );
    return Material(
      color: bg,
      borderRadius: BorderRadius.circular(12),
      clipBehavior: Clip.antiAlias,
      child: InkWell(onTap: onTap, child: textured ? CuneiformTexture(child: content) : content),
    );
  }
}

class _ToolTile extends StatelessWidget {
  const _ToolTile(this.icon, this.title, this.sub, this.to);
  final IconData icon;
  final String title, sub;
  final Widget to;
  @override
  Widget build(BuildContext context) => SCard(
        onTap: () => push(context, to),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Icon(icon, color: SanadColors.basalt),
          Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: T.bodyStrong.copyWith(fontSize: 13.5)),
            Text(sub, style: T.small.copyWith(fontSize: 11.5), maxLines: 1, overflow: TextOverflow.ellipsis),
          ]),
        ]),
      );
}
