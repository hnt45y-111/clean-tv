import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../onboarding/onboarding.dart';
import '../common/common.dart';
import '../community/community.dart';
import '../lawyer/lawyer_shell.dart';
import '../tools/tools.dart';
import '../wallet/wallet.dart';

class ProfileTab extends StatelessWidget {
  const ProfileTab({super.key});
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    return Scaffold(
      appBar: const SanadHeader(title: 'حسابي', back: false),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        SCard(
          child: Row(children: [
            const CircleAvatar(radius: 26, backgroundColor: SanadColors.basalt, child: Icon(Icons.person, color: SanadColors.parchment)),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(s.name, style: T.heading),
                Text('${s.governorate}${s.phone.isEmpty ? '' : ' · '}', style: T.small),
                if (s.phone.isNotEmpty) Text('+964 ${s.phone}', textDirection: TextDirection.ltr, style: T.small),
              ]),
            ),
          ]),
        ),
        const SizedBox(height: 14),
        const SectionTitle('المدفوعات'),
        SCard(
          onTap: () => push(context, const WalletScreen()),
          child: Row(children: [
            const Icon(Icons.savings_outlined),
            const SizedBox(width: 10),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('محفظتي', style: T.bodyStrong), Text('شحن ببطاقة سند', style: T.small)])),
            Text(moneyIqd(s.balance), style: T.number),
            const Icon(Icons.chevron_left),
          ]),
        ),
        const SizedBox(height: 8),
        InfoRows([('محجوز حالياً', moneyIqd(s.held)), ('عدد الحجوزات', ar(s.bookings.length))]),
        const SizedBox(height: 6),
        const NoteBox('ضمان سند: إذا المحامي ما بدى بالوقت المتفق، فلوسك ترجع كاملة.', tone: NoteTone.palm, icon: Icons.verified_user_outlined),
        const SizedBox(height: 14),
        const SectionTitle('الخصوصية والأمان'),
        ToggleRow(icon: Icons.fingerprint, title: 'قفل بالبصمة أو الوجه', subtitle: 'للتطبيق والخزنة', value: s.biometricLock, onChanged: (v) => s.update(() => s.biometricLock = v)),
        const SizedBox(height: 8),
        ToggleRow(icon: Icons.visibility_off_outlined, title: 'إخفاء محتوى الإشعارات', value: s.hideNotificationContent, onChanged: (v) => s.update(() => s.hideNotificationContent = v)),
        const SizedBox(height: 8),
        ToggleRow(icon: Icons.notifications_none, title: 'تذكير الجلسات والمُهل', value: s.reminders, onChanged: (v) => s.update(() => s.reminders = v)),
        const SizedBox(height: 8),
        ToggleRow(icon: Icons.exit_to_app, title: 'خروج سريع', subtitle: 'هزّ الموبايل يسد التطبيق فوراً', value: s.quickExit, color: SanadColors.ember, onChanged: (v) => s.update(() => s.quickExit = v)),
        const SizedBox(height: 14),
        const SectionTitle('المحافظة'),
        SCard(
          onTap: () => _pickGov(context, s),
          child: Row(children: [const Icon(Icons.place_outlined), const SizedBox(width: 10), Expanded(child: Text(s.governorate, style: T.bodyStrong)), const Icon(Icons.chevron_left)]),
        ),
        const SizedBox(height: 14),
        SCard(
          onTap: () => push(context, const CommunityScreen(mine: true)),
          child: Row(children: [const Icon(Icons.forum_outlined), const SizedBox(width: 10), Expanded(child: Text('منشوراتي بالمجتمع', style: T.bodyStrong)), const Icon(Icons.chevron_left)]),
        ),
        const SizedBox(height: 8),
        SCard(
          onTap: () => push(context, const CompanyScreen()),
          child: Row(children: [const Icon(Icons.apartment_outlined), const SizedBox(width: 10), Expanded(child: Text('باقات الشركات', style: T.bodyStrong)), const Icon(Icons.chevron_left)]),
        ),
        const SizedBox(height: 8),
        SCard(
          color: SanadColors.clay3,
          onTap: () => Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const LawyerShell()), (_) => false),
          child: Row(children: [
            const Icon(Icons.work_outline),
            const SizedBox(width: 10),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('جرّب واجهة المحامي', style: T.bodyStrong), Text('المكتب، الطلبات، التقويم، النماذج، الأرباح', style: T.small)])),
            const Icon(Icons.chevron_left),
          ]),
        ),
        const SizedBox(height: 8),
        SCard(
          onTap: () => push(context, const TextPage(title: 'الشروط والخصوصية', sections: [
            ('شنو يقدّم سند', 'سند منصة تربطك بمحامين موثّقين. الاستشارة يقدّمها المحامي، وسند يحجز المبلغ لحد ما تخلص الخدمة.'),
            ('المساعد والحاسبة', 'أدوات توجيه أولي، مو استشارة قانونية ولا حكم.'),
            ('بياناتك', 'المحادثات والمستندات مشفّرة، وما تنشارك ويا أي جهة بدون إذنك، إلا إذا القانون طلبها.'),
            ('المجتمع', 'لا تنشر أسماء أو معلومات تكشف أي شخص. المنشورات المخالفة تنحذف.'),
          ])),
          child: Row(children: [const Icon(Icons.description_outlined), const SizedBox(width: 10), Expanded(child: Text('الشروط والخصوصية', style: T.bodyStrong)), const Icon(Icons.chevron_left)]),
        ),
        const SizedBox(height: 8),
        SCard(
          onTap: () => Navigator.of(context, rootNavigator: true).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const LoginScreen()), (_) => false),
          child: Row(children: [const Icon(Icons.logout, color: SanadColors.ember), const SizedBox(width: 10), Text('تسجيل خروج', style: T.bodyStrong.copyWith(color: SanadColors.ember))]),
        ),
        const SizedBox(height: 28),
        const Center(child: SanadLockup(width: 90, color: SanadColors.parchmentDeep, accent: SanadColors.parchmentDeep)),
        Center(child: Text('النسخة التجريبية ٠٫٢ · بدون إنترنت', style: T.small)),
      ]),
    );
  }

  void _pickGov(BuildContext context, AppState s) => showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        builder: (ctx) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Wrap(spacing: 8, runSpacing: 8, children: [
              for (final g in const ['بغداد', 'البصرة', 'نينوى', 'أربيل', 'النجف', 'كربلاء', 'بابل', 'ذي قار', 'الأنبار', 'ديالى', 'كركوك', 'واسط'])
                Pill(g, selected: s.governorate == g, onTap: () {
                  s.update(() => s.governorate = g);
                  Navigator.pop(ctx);
                }),
            ]),
          ),
        ),
      );
}
