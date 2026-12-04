import 'dart:async';

import 'package:flutter/widgets.dart';

import '../data/demo.dart';
import '../data/mock.dart';
import '../data/models.dart';
import 'format.dart';

enum Role { citizen, lawyer, company }

const walletMethod = 'رصيد سند';

/// حالة التطبيق (النسخة التجريبية بدون إنترنت): كل شي بالذاكرة.
class AppState extends ChangeNotifier {
  String phone = '';
  String name = 'علي';
  String governorate = 'بغداد';
  Role role = Role.citizen;

  bool biometricLock = true;
  bool hideNotificationContent = true;
  bool reminders = true;
  bool quickExit = true;

  final List<Booking> bookings = [];
  final Map<String, List<ChatMessage>> chats = {};
  int _seq = 482;

  // المحفظة
  int balance = 0;
  final List<WalletTx> txs = [];
  final Set<String> usedCards = {};

  // المجتمع، الخزنة، القضايا
  final List<Post> posts = [];
  final List<VaultFile> vault = [];
  final List<LegalCase> cases = [];
  final Map<String, List<ChatMessage>> caseChats = {};
  final List<AppNotice> notices = [];

  // جهة المحامي (أ. سارة)
  int lawyerBalance = 0, lawyerPending = 0;
  final List<WalletTx> lawyerTxs = [];
  final List<LawyerRequest> requests = [];
  String? companyPlan;

  /// بيانات تجريبية كاملة حتى كل الشاشات تبين مليانة.
  AppState seed() {
    phone = '7701234567';
    posts.addAll(Demo.posts());
    vault.addAll(Demo.vault);
    cases.addAll(Mock.cases);
    notices.addAll(Demo.notices);
    requests.addAll(Demo.requests());

    balance = 40000;
    txs.addAll(const [
      WalletTx('حجز · استشارة ويا مصطفى الدليمي', -20000, 'أمس', TxKind.hold),
      WalletTx('شحن ببطاقة SND-••••-7781', 50000, 'قبل ٣ أيام', TxKind.topup),
      WalletTx('استرجاع · ضمان سند', 10000, 'قبل أسبوع', TxKind.refund),
    ]);

    lawyerBalance = 185000;
    lawyerPending = 60000;
    lawyerTxs.addAll(const [
      WalletTx('استشارة كتابية · علي', 25000, 'اليوم', TxKind.earning),
      WalletTx('مكالمة · موكّلة من الكرخ', 35000, 'أمس', TxKind.earning),
      WalletTx('سحب إلى زين كاش', -150000, 'الخميس الماضي', TxKind.withdraw),
      WalletTx('فيديو · موكّل من المنصور', 50000, 'الأربعاء الماضي', TxKind.earning),
    ]);

    // استشارة منتهية بسجل كامل
    final done = Booking(id: 'س٤٨١', lawyer: Mock.lawyer('sara'), type: ConsultType.written, price: 25000, summary: 'أسأل عن خطوات المطالبة بالنفقة.', payment: 'زين كاش')
      ..status = EscrowStatus.released
      ..ended = true
      ..rated = true;
    chats[done.id] = [
      ChatMessage('تم الحجز. المبلغ محجوز عند سند لحد ما تخلص الاستشارة.', me: false, kind: MsgKind.system),
      ChatMessage('مرحبا أستاذة، طليقي ما يصرف على الأطفال من ٤ أشهر. شنو أسوي؟', me: true, time: '٧:١٢ م'),
      ChatMessage('هلا بيك. أول شي نحتاج عقد الزواج، وهويات الأطفال، وأي دليل على التوقف عن الصرف.', me: false, time: '٧:٢٠ م'),
      ChatMessage('عقد الزواج.pdf', me: true, kind: MsgKind.file, time: '٧:٢٤ م'),
      ChatMessage('٠:٣٨', me: true, kind: MsgKind.voice, time: '٧:٢٦ م'),
      ChatMessage('وصل، العقد سليم. الخطوة الجاية نرفع دعوى نفقة بمحكمة الأحوال الشخصية بالكرخ، وأني أتابعها وياك.', me: false, time: '٧:٤٠ م'),
      ChatMessage('شكراً، واضح هسه.', me: true, time: '٨:٠٢ م'),
    ];
    // استشارة جارية مدفوعة من المحفظة
    final live = Booking(id: 'س٤٨٢', lawyer: Mock.lawyer('mustafa'), type: ConsultType.written, price: 20000, summary: 'أريد مراجعة عقد إيجار محل قبل التوقيع.', payment: walletMethod);
    chats[live.id] = [
      ChatMessage('تم الحجز. المبلغ محجوز عند سند لحد ما تخلص الاستشارة.', me: false, kind: MsgKind.system),
      ChatMessage('أريد مراجعة عقد إيجار محل قبل التوقيع.', me: true, time: 'أمس'),
      ChatMessage('عقد إيجار المحل.pdf', me: true, kind: MsgKind.file, time: 'أمس'),
      ChatMessage('قريت العقد. البند الخامس والسابع يحتاجون تعديل، أرسلتلك الملاحظات. عندك سؤال عليها؟', me: false, time: 'أمس'),
    ];
    bookings.addAll([live, done]);
    _seq = 483;

    caseChats['c1'] = [
      ChatMessage('بلّغتني المحكمة: الجلسة الثانية الأحد ١٤ كانون الأول الساعة ٩.', me: false, time: 'الاثنين'),
      ChatMessage('تمام، لازم أحضر وياج؟', me: true, time: 'الاثنين'),
      ChatMessage('مو ضروري بهاي الجلسة، بس جيب نسخة من هويات الأطفال للمكتب قبل الخميس.', me: false, time: 'الاثنين'),
    ];
    caseChats['c2'] = [
      ChatMessage('أرسلتلك النسخة النهائية للعقد بعد التعديل.', me: false, time: 'أمس'),
    ];
    return this;
  }

  void update(VoidCallback f) {
    f();
    notifyListeners();
  }

  // ---------------------------------------------------------------- الحجز والدفع المضمون
  Booking book({required Lawyer lawyer, required ConsultType type, required String summary, String? slot, required String payment, int? price}) {
    final b = Booking(id: 'س${ar(_seq++)}', lawyer: lawyer, type: type, price: price ?? lawyer.prices[type]!, summary: summary, slot: slot, payment: payment);
    if (payment == walletMethod) {
      balance -= b.price;
      txs.insert(0, WalletTx('حجز · استشارة ويا ${lawyer.name}', -b.price, 'الآن', TxKind.hold));
    }
    bookings.insert(0, b);
    chats[b.id] = [
      ChatMessage('تم الحجز. المبلغ محجوز عند سند لحد ما تخلص الاستشارة.', me: false, kind: MsgKind.system),
      if (summary.trim().isNotEmpty) ChatMessage(summary.trim(), me: true, time: 'الآن'),
    ];
    notifyListeners();
    return b;
  }

  void send(String bookingId, ChatMessage m) {
    chats.putIfAbsent(bookingId, () => []).add(m);
    notifyListeners();
  }

  int get held => bookings.where((b) => b.status == EscrowStatus.held).fold<int>(0, (a, b) => a + b.price);

  void release(Booking b) {
    b.status = EscrowStatus.released;
    if (b.payment == walletMethod) txs.insert(0, WalletTx('تحرّر للمحامي · ${b.lawyer.name}', 0, 'الآن', TxKind.release));
    notifyListeners();
  }

  void refund(Booking b) {
    b.status = EscrowStatus.refunded;
    if (b.payment == walletMethod) {
      balance += b.price;
      txs.insert(0, WalletTx('استرجاع · ضمان سند', b.price, 'الآن', TxKind.refund));
    }
    notifyListeners();
  }

  // ---------------------------------------------------------------- المحفظة والبطاقات
  /// يرجّع المبلغ إذا الرمز صحيح، أو رسالة خطأ.
  (int?, String?) redeem(String raw) {
    final code = raw.toUpperCase().replaceAll(RegExp(r'[^A-Z0-9]'), '');
    final key = Demo.cards.keys.where((k) => k.replaceAll('-', '') == code).firstOrNull;
    if (key == null) return (null, 'الرمز غلط. تأكد من الحروف والأرقام.');
    if (usedCards.contains(key)) return (null, 'هذا الرمز انستعمل قبل.');
    final v = Demo.cards[key]!;
    usedCards.add(key);
    balance += v;
    txs.insert(0, WalletTx('شحن ببطاقة ${key.substring(0, 4)}-••••-${key.substring(key.length - 4)}', v, 'الآن', TxKind.topup));
    notifyListeners();
    return (v, null);
  }

  void withdraw(int amount, String to) {
    lawyerBalance -= amount;
    lawyerTxs.insert(0, WalletTx('سحب إلى $to', -amount, 'الآن', TxKind.withdraw));
    notifyListeners();
  }

  // ---------------------------------------------------------------- المجتمع
  Post addPost({required String topic, required String title, required String body, required bool anonymous}) {
    final p = Post(id: 'p${posts.length + 1}', author: anonymous ? null : name, topic: topic, title: title, body: body, when: 'الآن', mine: true);
    posts.insert(0, p);
    notifyListeners();
    // رد تجريبي من محامي بعد ثواني
    Timer(const Duration(seconds: 4), () {
      final l = Mock.lawyers.firstWhere((l) => l.specialty == topic, orElse: () => Mock.lawyer('sara'));
      p.comments.insert(0, Comment(lawyer: l, pinned: true, text: 'شكراً على سؤالك. حسب اللي كتبته، أول خطوة تحفظ كل الأوراق والرسائل المتعلقة بالموضوع. التفاصيل تفرق من حالة لحالة، فإذا تحب نراجعها سوية بخصوصية.'));
      notices.insert(0, AppNotice('رد جديد على منشورك', '${l.name} علّق على «$title»', 'الآن', 3));
      notifyListeners();
    });
    return p;
  }

  void comment(Post p, String text, {required bool anonymous}) {
    p.comments.add(Comment(author: anonymous ? null : name, text: text));
    notifyListeners();
  }

  void like(Post p) {
    p.liked = !p.liked;
    p.likes += p.liked ? 1 : -1;
    notifyListeners();
  }

  // ---------------------------------------------------------------- الخزنة والقضايا
  void addDoc(VaultFile f) {
    vault.insert(0, f);
    notifyListeners();
  }

  void addCase(LegalCase c) {
    cases.insert(0, c);
    notifyListeners();
  }

  void caseSend(String id, ChatMessage m) {
    caseChats.putIfAbsent(id, () => []).add(m);
    notifyListeners();
  }
}

class AppScope extends InheritedNotifier<AppState> {
  const AppScope({super.key, required AppState state, required super.child}) : super(notifier: state);
  static AppState of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<AppScope>()!.notifier!;
  static AppState read(BuildContext context) => context.getInheritedWidgetOfExactType<AppScope>()!.notifier!;
}
