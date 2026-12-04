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
