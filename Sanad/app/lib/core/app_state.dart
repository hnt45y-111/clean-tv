import 'package:flutter/widgets.dart';

import '../data/models.dart';
import 'format.dart';

enum Role { citizen, lawyer, company }

/// حالة التطبيق (بدون سيرفر بالنسخة الأولى): المستخدم، الإعدادات، الحجوزات والمحادثات.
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

  void update(VoidCallback f) {
    f();
    notifyListeners();
  }

  Booking book({required Lawyer lawyer, required ConsultType type, required String summary, String? slot, required String payment}) {
    final b = Booking(id: 'س${ar(_seq++)}', lawyer: lawyer, type: type, price: lawyer.prices[type]!, summary: summary, slot: slot, payment: payment);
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

  void release(Booking b) {
    b.status = EscrowStatus.released;
    notifyListeners();
  }

  void refund(Booking b) {
    b.status = EscrowStatus.refunded;
    notifyListeners();
  }
}

class AppScope extends InheritedNotifier<AppState> {
  const AppScope({super.key, required AppState state, required super.child}) : super(notifier: state);
  static AppState of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<AppScope>()!.notifier!;
  static AppState read(BuildContext context) => context.getInheritedWidgetOfExactType<AppScope>()!.notifier!;
}
