// اختبارات المميزات الإضافية (النسخة التجريبية الكاملة بدون إنترنت) + لقطات شاشة.
// تشغيل عادي:            flutter test
// تحديث لقطات الشاشة:     flutter test --update-goldens   (تنحفظ بـ test/goldens/)
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:sanad/core/app_state.dart';
import 'package:sanad/data/models.dart';
import 'package:sanad/data/mock.dart';
import 'package:sanad/screens/common/common.dart';
import 'package:sanad/screens/community/community.dart';
import 'package:sanad/screens/lawyer/lawyer_shell.dart';
import 'package:sanad/screens/tools/tools.dart';
import 'package:sanad/screens/wallet/wallet.dart';
import 'package:sanad/main.dart';
import 'package:sanad/screens/shell.dart';

Future<void> _loadFonts() async {
  Future<void> load(String family, List<String> files) async {
    final l = FontLoader(family);
    for (final f in files) {
      l.addFont(Future.value(ByteData.sublistView(File(f).readAsBytesSync())));
    }
    await l.load();
  }

  await load('Kufi', ['assets/fonts/NotoKufiArabic-700.ttf', 'assets/fonts/NotoKufiArabic-800.ttf']);
  await load('Plex', [
    'assets/fonts/IBMPlexSansArabic-Regular.ttf',
    'assets/fonts/IBMPlexSansArabic-Medium.ttf',
    'assets/fonts/IBMPlexSansArabic-SemiBold.ttf',
    'assets/fonts/IBMPlexSansArabic-Bold.ttf',
  ]);
  await load('Amiri', ['assets/fonts/Amiri-Regular.ttf']);
  final sdk = Platform.environment['FLUTTER_ROOT'] ?? '/opt/flutter';
  final icons = File('$sdk/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf');
  if (icons.existsSync()) await load('MaterialIcons', [icons.path]);
}

void main() {
  setUpAll(_loadFonts);

  Future<void> phone(WidgetTester t) async {
    t.view.physicalSize = const Size(390 * 2, 844 * 2);
    t.view.devicePixelRatio = 2;
    addTearDown(t.view.reset);
  }

  Future<void> shot(WidgetTester t, String name) async {
    await t.pump(const Duration(milliseconds: 400));
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('goldens/$name.png'));
  }

  Future<void> settle(WidgetTester t) async {
    for (var i = 0; i < 12; i++) {
      await t.pump(const Duration(milliseconds: 100));
    }
  }

  Future<void> open(WidgetTester t, Widget w, [AppState? s]) async {
    await phone(t);
    await t.pumpWidget(SanadApp(key: UniqueKey(), state: s ?? AppState().seed(), home: w));
    await settle(t);
  }

  testWidgets('الرئيسية الكاملة والإشعارات', (t) async {
    await open(t, const HomeShell());
    await shot(t, '40_home_full');
    await t.drag(find.byType(CustomScrollView), const Offset(0, -700));
    await settle(t);
    await shot(t, '41_home_community');
    await t.pumpWidget(SanadApp(key: UniqueKey(), state: AppState().seed(), home: const NotificationsScreen()));
    await settle(t);
    await shot(t, '42_notifications');
  });

  testWidgets('المجتمع: منشور، تعليق، ورد محامي', (t) async {
    final s = AppState().seed();
    await open(t, const CommunityScreen(), s);
    await shot(t, '43_community');
    await t.tap(find.text('طليقي ما يصرف على الأطفال من ٦ أشهر'));
    await settle(t);
    await shot(t, '44_post');
    await t.enterText(find.byType(TextField), 'الله يعينج، نفس حالتي');
    await t.pump();
    await t.tap(find.byTooltip('نشر التعليق'));
    await settle(t);
    expect(s.posts.first.comments.last.text, 'الله يعينج، نفس حالتي');
    expect(s.posts.first.comments.last.author, isNull); // بدون اسم افتراضياً

    await t.pumpWidget(SanadApp(key: UniqueKey(), state: s, home: const NewPostScreen()));
    await settle(t);
    await t.enterText(find.byType(TextField).at(0), 'صاحب الشغل ما يدفع');
    await t.enterText(find.byType(TextField).at(1), 'من ٣ أشهر ما استلمت راتب، ورقمي 07701234567 إذا أحد يعرف.');
    await t.pump();
    await shot(t, '45_new_post');
    await t.tap(find.text('انشر').last);
    await settle(t);
    expect(s.posts.first.body.contains('07701234567'), isFalse); // الأرقام الطويلة تنخفي
    await t.pump(const Duration(seconds: 5));
    await settle(t);
    expect(s.posts.first.lawyerAnswered, isTrue);
    await shot(t, '46_post_answered');
  });

  testWidgets('المحفظة: شحن ببطاقة والدفع منها', (t) async {
    final s = AppState().seed();
    await open(t, const WalletScreen(), s);
    await shot(t, '47_wallet');
    await t.tap(find.text('شحن ببطاقة'));
    await settle(t);
    await t.enterText(find.byType(TextField), 'SND-0000-9999');
    await t.pump();
    await t.tap(find.text('اشحن'));
    await t.pump(const Duration(seconds: 1));
    await settle(t);
    expect(find.text('الرمز غلط. تأكد من الحروف والأرقام.'), findsOneWidget);
    await shot(t, '48_redeem_error');
    await t.enterText(find.byType(TextField), 'snd-5000-0002');
    await t.pump();
    await t.tap(find.text('اشحن'));
    await t.pump(const Duration(seconds: 1));
    await settle(t);
    expect(s.balance, 90000);
    await shot(t, '49_redeem_done');
    expect(s.redeem('SND-5000-0002').$2, 'هذا الرمز انستعمل قبل.');

    final b = s.book(lawyer: Mock.lawyer('sara'), type: ConsultType.written, summary: 'سؤال', payment: walletMethod);
    expect(s.balance, 65000);
    s.refund(b);
    expect(s.balance, 90000);
  });

  testWidgets('المستندات PDF والقضايا والمراسلة', (t) async {
    final s = AppState().seed();
    await open(t, DocViewer(file: s.vault.first), s);
    await shot(t, '50_pdf');
    await t.pumpWidget(SanadApp(key: UniqueKey(), state: s, home: const HomeShell(initial: 1)));
    await settle(t);
    await t.tap(find.text('نفقة').first);
    await settle(t);
    await shot(t, '51_case');
    await t.drag(find.byType(ListView).last, const Offset(0, -900));
    await settle(t);
    await t.tap(find.text('راسل محاميتك'));
    await settle(t);
    await shot(t, '52_case_chat');
  });

  testWidgets('الأدوات: المساعد، الحاسبة، العروض، تعرف حقك، الشركات', (t) async {
    await open(t, const AssistantScreen());
    await t.tap(find.text('فصلوني من الشغل'));
    await t.pump(const Duration(seconds: 2));
    await settle(t);
    await shot(t, '53_assistant');
    await t.pumpWidget(SanadApp(key: UniqueKey(), state: AppState().seed(), home: const CalculatorScreen()));
    await settle(t);
    await shot(t, '54_calculator');
    await t.pumpWidget(SanadApp(key: UniqueKey(), state: AppState().seed(), home: const OffersScreen()));
    await settle(t);
    await t.enterText(find.byType(TextField), 'أريد مراجعة عقد إيجار محل قبل التوقيع');
    await t.pump();
    await t.tap(find.text('انشر الطلب'));
    await t.pump(const Duration(seconds: 3));
    await settle(t);
    await shot(t, '55_offers');
    await t.pumpWidget(SanadApp(key: UniqueKey(), state: AppState().seed(), home: const RightsScreen()));
    await settle(t);
    await shot(t, '56_rights');
    final s = AppState().seed();
    await t.pumpWidget(SanadApp(key: UniqueKey(), state: s, home: const CompanyScreen()));
    await settle(t);
    await t.tap(find.text('اشترك').first);
    await settle(t);
    await shot(t, '57_company');
  });

  testWidgets('واجهة المحامي: كل التبويبات والسحب', (t) async {
    final s = AppState().seed();
    await open(t, const LawyerShell(), s);
    await shot(t, '58_lawyer_office');
    await t.tap(find.text('الطلبات'));
    await settle(t);
    await t.tap(find.text('أقبل وأتحرك'));
    await settle(t);
    await shot(t, '59_lawyer_requests');
    await t.tap(find.text('التقويم'));
    await settle(t);
    await shot(t, '60_lawyer_calendar');
    await t.tap(find.text('الأدوات'));
    await settle(t);
    await shot(t, '61_lawyer_tools');
    await t.tap(find.text('أرباحي'));
    await settle(t);
    await t.tap(find.text('اسحب هسه'));
    await settle(t);
    await t.tap(find.text('أكّد السحب'));
    await settle(t);
    expect(s.lawyerBalance, 0);
    await shot(t, '62_lawyer_earnings');
  });

  testWidgets('المكالمة', (t) async {
    await open(t, CallScreen(lawyer: Mock.lawyer('sara'), video: true));
    await t.pump(const Duration(seconds: 4));
    await shot(t, '63_call');
    await t.tap(find.byTooltip('إنهاء'));
    await settle(t);
  });
}
