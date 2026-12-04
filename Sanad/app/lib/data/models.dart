enum ConsultType { written, call, video }

extension ConsultTypeX on ConsultType {
  String get label => switch (this) { ConsultType.written => 'كتابية', ConsultType.call => 'مكالمة', ConsultType.video => 'فيديو' };
  String get detail => switch (this) {
        ConsultType.written => 'رد خلال ٢٤ ساعة',
        ConsultType.call => '٢٠ دقيقة',
        ConsultType.video => '٣٠ دقيقة',
      };
  bool get needsSlot => this != ConsultType.written;
}

class Lawyer {
  const Lawyer({
    required this.id,
    required this.name,
    required this.female,
    required this.specialty,
    required this.governorate,
    required this.area,
    required this.court,
    required this.years,
    required this.rating,
    required this.consultations,
    required this.replyHours,
    required this.prices,
    required this.bio,
    required this.tone,
    this.availableNow = false,
    this.emergency = false,
    this.scores = const [96, 92, 88, 84],
  });

  final String id, name, specialty, governorate, area, court, bio;
  final bool female, availableNow, emergency;
  final int years, consultations, replyHours, tone;
  final double rating;
  final Map<ConsultType, int> prices;

  /// سرعة الرد، الوضوح، الالتزام بالمواعيد، النتيجة (من ١٠٠)
  final List<int> scores;

  String get verifiedLabel => female ? 'موثّقة' : 'موثّق';
  int get fromPrice => prices.values.reduce((a, b) => a < b ? a : b);
}

class Review {
  const Review(this.who, this.stars, this.text, this.kind, this.when);
  final String who, text, kind, when;
  final int stars;
}

enum EscrowStatus { held, released, refunded }

class Booking {
  Booking({required this.id, required this.lawyer, required this.type, required this.price, required this.summary, this.slot, this.payment = 'زين كاش'});
  final String id;
  final Lawyer lawyer;
  final ConsultType type;
  final int price;
  final String summary;
  final String? slot;
  final String payment;
  EscrowStatus status = EscrowStatus.held;
  bool ended = false;
  bool rated = false;
}

enum MsgKind { text, voice, file, system }

class ChatMessage {
  ChatMessage(this.text, {required this.me, this.kind = MsgKind.text, this.time = ''});
  final String text;
  final bool me;
  final MsgKind kind;
  final String time;
}

enum CaseStepState { done, now, next }

class CaseStep {
  const CaseStep(this.title, this.sub, this.state);
  final String title, sub;
  final CaseStepState state;
}

class LegalCase {
  const LegalCase({required this.id, required this.title, required this.court, required this.lawyer, required this.progress, required this.badge, required this.steps, this.deadline});
  final String id, title, court, badge;
  final Lawyer lawyer;
  final double progress;
  final List<CaseStep> steps;
  final Deadline? deadline;
}

class Deadline {
  const Deadline(this.title, this.caseTitle, this.daysLeft, this.totalDays);
  final String title, caseTitle;
  final int daysLeft, totalDays;
  bool get urgent => daysLeft <= 3;
}

class VaultDoc {
  const VaultDoc(this.name, this.folder, this.when);
  final String name, folder, when;
}

// ---------------------------------------------------------------- المستندات
class DocPage {
  const DocPage(this.heading, this.paragraphs, {this.sub = ''});
  final String heading, sub;
  final List<String> paragraphs;
}

class VaultFile {
  VaultFile(this.name, this.folder, this.when, {this.pages = const [], this.image = false});
  final String name, folder, when;
  final List<DocPage> pages;
  final bool image;
}

// ---------------------------------------------------------------- المجتمع
class Comment {
  Comment({this.author, this.lawyer, required this.text, this.when = 'الآن', this.likes = 0, this.pinned = false});

  /// null = بدون اسم
  final String? author;
  final Lawyer? lawyer;
  final String text, when;
  int likes;
  final bool pinned;
  bool get byLawyer => lawyer != null;
}

class Post {
  Post({required this.id, this.author, required this.topic, required this.title, required this.body, required this.when, List<Comment>? comments, this.likes = 0, this.mine = false})
      : comments = comments ?? [];
  final String id, topic, title, body, when;

  /// null = بدون اسم
  final String? author;
  final List<Comment> comments;
  int likes;
  bool liked = false, commentsOpen = true, reported = false;
  final bool mine;
  bool get lawyerAnswered => comments.any((c) => c.byLawyer);
}

// ---------------------------------------------------------------- المحفظة
enum TxKind { topup, hold, release, refund, earning, withdraw, fee }

class WalletTx {
  const WalletTx(this.title, this.amount, this.when, this.kind);
  final String title, when;
  final int amount;
  final TxKind kind;
}

// ---------------------------------------------------------------- أدوات
class Offer {
  const Offer(this.lawyer, this.price, this.days, this.note);
  final Lawyer lawyer;
  final int price, days;
  final String note;
}

class Article {
  const Article(this.title, this.topic, this.minutes, this.paragraphs, this.reviewer);
  final String title, topic, reviewer;
  final int minutes;
  final List<String> paragraphs;
}

class AppNotice {
  const AppNotice(this.title, this.body, this.when, this.icon);
  final String title, body, when;
  final int icon; // 0 موعد، 1 رسالة، 2 دفع، 3 مجتمع، 4 مهلة
}

// ---------------------------------------------------------------- جهة المحامي
class LawyerRequest {
  LawyerRequest({required this.client, required this.topic, required this.summary, required this.type, required this.price, required this.when, this.emergency = false, this.supervised = false, this.distanceKm});
  final String client, topic, summary, when;
  final ConsultType type;
  final int price;
  final bool emergency, supervised;
  final double? distanceKm;
  bool accepted = false, declined = false;
}

class CourtEvent {
  const CourtEvent(this.day, this.time, this.title, this.court, {this.conflict = false});
  final int day;
  final String time, title, court;
  final bool conflict;
}

class Client {
  const Client(this.name, this.caseTitle, this.next, this.due);
  final String name, caseTitle, next;
  final int due;
}
