// اختبارات الرحلات الأساسية + لقطات شاشة لكل واجهة.
// تشغيل عادي:            flutter test
// تحديث لقطات الشاشة:     flutter test --update-goldens   (تنحفظ بـ test/goldens/)
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:sanad/core/app_state.dart';
import 'package:sanad/data/mock.dart';
import 'package:sanad/main.dart';
import 'package:sanad/screens/chat/chat_screen.dart';
import 'package:sanad/screens/emergency/emergency_flow.dart';
import 'package:sanad/screens/explain/explain_flow.dart';
import 'package:sanad/screens/lawyers/lawyer_profile.dart';
import 'package:sanad/core/format.dart';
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

  testWidgets('الدخول والإعداد لحد الرئيسية', (t) async {
    await phone(t);
    final s = AppState();
    await t.pumpWidget(SanadApp(state: s));
    await shot(t, '01_splash');
    await t.pump(const Duration(milliseconds: 1700));
    await settle(t);
    await shot(t, '02_intro');
    await t.tap(find.text('تخطّي'));
    await settle(t);
    expect(find.text('هلا بيك بسند'), findsOneWidget);
    await t.enterText(find.byType(TextField), '7701234567');
    await t.pump();
    await shot(t, '03_login');
    await t.tap(find.text('أرسل الرمز'));
    await settle(t);
    await t.enterText(find.byType(TextField), '48271');
    await t.pump();
    await shot(t, '04_otp');
    await t.enterText(find.byType(TextField), '482719');
    await settle(t);
    expect(find.text('شنو تريد من سند؟'), findsOneWidget);
    await shot(t, '05_role');
    await t.tap(find.text('استمرار'));
    await settle(t);
    await shot(t, '06_governorate');
    await t.tap(find.text('البصرة'));
    await t.tap(find.text('التالي'));
    await settle(t);
    await t.enterText(find.byType(TextField), 'زهراء');
    await t.tap(find.text('التالي'));
    await settle(t);
    await shot(t, '07_privacy');
    await t.tap(find.text('خلصنا، يلّا نبدي'));
    await settle(t);
    expect(s.governorate, 'البصرة');
    expect(s.name, 'زهراء');
    expect(find.textContaining('هلا زهراء'), findsOneWidget);
    expect(s.phone, '7701234567');
  });

  testWidgets('الرئيسية والتبويبات', (t) async {
    await phone(t);
    await t.pumpWidget(SanadApp(state: AppState(), home: const HomeShell()));
    await settle(t);
    await shot(t, '08_home');
    await t.drag(find.byType(CustomScrollView), const Offset(0, -600));
    await settle(t);
    await shot(t, '09_home_tools');
    await t.tap(find.text('قضاياي'));
    await settle(t);
    await shot(t, '10_cases');
    await t.tap(find.text('المحادثات'));
    await settle(t);
    await shot(t, '11_chats_empty');
    await t.tap(find.text('الخزنة'));
    await settle(t);
    await shot(t, '12_vault_locked');
    await t.tap(find.bySemanticsLabel('افتح بالبصمة'));
    await settle(t);
    await shot(t, '13_vault');
    await t.tap(find.text('حسابي'));
    await settle(t);
    await shot(t, '14_profile');
  });

  testWidgets('البحث ← الملف ← الحجز ← الدفع ← المحادثة ← تحرير المبلغ ← التقييم', (t) async {
    await phone(t);
    final s = AppState();
    await t.pumpWidget(SanadApp(state: s, home: const HomeShell()));
    await settle(t);
    await t.tap(find.text('الكل').first);
    await settle(t);
    await shot(t, '15_lawyers');
    await t.tap(find.byTooltip('الفلترة'));
    await settle(t);
    await shot(t, '16_filter');
    await t.tapAt(const Offset(200, 60));
    await settle(t);
    await t.tap(find.text('سارة الكاظمي'));
    await settle(t);
    await shot(t, '17_profile');
    await t.tap(find.textContaining('اطلب استشارة'));
    await settle(t);
    await t.enterText(find.byType(TextField), 'زوجي ما يصرف على الأطفال من ٤ أشهر وما أعرف شسوي');
    await t.pump();
    await shot(t, '18_booking_type');
    await t.tap(find.text('التالي'));
    await settle(t);
    await t.tap(find.text('التالي'));
    await settle(t);
    await shot(t, '19_booking_pay');
    await t.tap(find.textContaining('ادفع'));
    await t.pump(const Duration(milliseconds: 1300));
    await settle(t);
    expect(find.text('تم الحجز'), findsOneWidget);
    expect(s.bookings.single.status.name, 'held');
    await shot(t, '20_booked');
    await t.tap(find.text('افتح المحادثة'));
    await t.pump(const Duration(milliseconds: 2000));
    await settle(t);
    await t.enterText(find.byType(TextField), 'تكدرين توضحيلي شكد ممكن تاخذ القضية؟');
    await t.pump();
    await t.tap(find.byTooltip('إرسال'));
    await t.pump(const Duration(milliseconds: 600));
    await shot(t, '21_chat');
    await t.pump(const Duration(milliseconds: 1500));
    await t.tap(find.byTooltip('رسالة صوتية'));
    await t.pump(const Duration(milliseconds: 2000));
    await settle(t);
    await t.drag(find.byType(ListView).first, const Offset(0, -1500));
    await settle(t);
    await shot(t, '22_chat_end');
    await t.tap(find.textContaining('حرّر المبلغ'));
    await settle(t);
    expect(s.bookings.single.status.name, 'released');
    await shot(t, '23_rating');
    await t.tap(find.text('أرسل التقييم'));
    await settle(t);
    expect(s.bookings.single.rated, isTrue);
  });

  testWidgets('محامي الطوارئ', (t) async {
    await phone(t);
    await t.pumpWidget(SanadApp(state: AppState(), home: const EmergencyFlow()));
    await settle(t);
    await shot(t, '24_emergency');
    await t.tap(find.text('اعتقال أو توقيف'));
    await settle(t);
    await shot(t, '25_emergency_confirm');
    await t.tap(find.text('اطلب محامي هسه'));
    await t.pump(const Duration(milliseconds: 2100));
    await shot(t, '26_emergency_search');
    await t.pump(const Duration(seconds: 3));
    await settle(t);
    expect(find.text('المحامي بالطريق'), findsOneWidget);
    await shot(t, '27_emergency_onway');
  });

  testWidgets('سند يشرحلك', (t) async {
    await phone(t);
    await t.pumpWidget(SanadApp(state: AppState(), home: const ExplainFlow()));
    await settle(t);
    await shot(t, '28_explain_camera');
    await t.tap(find.bySemanticsLabel('صوّر'));
    await t.pump(const Duration(milliseconds: 1000));
    await shot(t, '29_explain_reading');
    await t.pump(const Duration(seconds: 3));
    await settle(t);
    expect(find.text('بالمختصر'), findsOneWidget);
    await shot(t, '30_explain_result');
  });

  testWidgets('ضمان سند: الاسترجاع', (t) async {
    await phone(t);
    final s = AppState();
    final b = s.book(lawyer: Mock.lawyer('zainab'), type: Mock.lawyer('zainab').prices.keys.first, summary: 'سؤال', payment: 'FIB');
    b.ended = true;
    await t.pumpWidget(SanadApp(state: s, home: ChatScreen(booking: b)));
    await t.pump(const Duration(milliseconds: 2000));
    await settle(t);
    await t.drag(find.byType(ListView).first, const Offset(0, -1500));
    await settle(t);
    await t.tap(find.text('عندي مشكلة'));
    await settle(t);
    await t.tap(find.text('استرجع المبلغ'));
    await settle(t);
    expect(b.status.name, 'refunded');
    await shot(t, '31_refund');
  });

  testWidgets('الشاشات تتحمّل خط كبير (إمكانية الوصول)', (t) async {
    await phone(t);
    await t.pumpWidget(MediaQuery(
      data: const MediaQueryData(size: Size(390, 844), textScaler: TextScaler.linear(1.3)),
      child: SanadApp(state: AppState(), home: LawyerProfile(lawyer: Mock.lawyer('sara'))),
    ));
    await settle(t);
    expect(t.takeException(), isNull);
  });

  test('الأرقام والمبالغ بالعربي', () {
    expect(ar(2026), '٢٠٢٦');
    expect(ar(4.9), '٤٫٩');
    expect(money(25000), '٢٥٬٠٠٠');
    expect(money(1840000), '١٬٨٤٠٬٠٠٠');
    expect(moneyIqd(500), '٥٠٠ د.ع');
  });
}
