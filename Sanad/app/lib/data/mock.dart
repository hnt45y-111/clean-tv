import 'models.dart';

/// بيانات تجريبية للنسخة الأولى (بدون سيرفر). الأسماء والأسعار أمثلة.
abstract final class Mock {
  static const governorates = [
    'بغداد', 'البصرة', 'نينوى', 'أربيل', 'النجف', 'كربلاء', 'بابل', 'ذي قار', 'الأنبار',
    'ديالى', 'كركوك', 'واسط', 'صلاح الدين', 'ميسان', 'المثنى', 'القادسية', 'دهوك', 'السليمانية',
  ];

  static const specialties = ['أحوال شخصية', 'جنائي', 'عقارات', 'عمل', 'تجاري', 'مدني'];

  static const lawyers = <Lawyer>[
    Lawyer(
      id: 'sara', name: 'سارة الكاظمي', female: true, specialty: 'أحوال شخصية', governorate: 'بغداد', area: 'الكرخ',
      court: 'أحوال شخصية · الكرخ', years: 9, rating: 4.9, consultations: 312, replyHours: 1, tone: 0, availableNow: true,
      prices: {ConsultType.written: 25000, ConsultType.call: 35000, ConsultType.video: 50000},
      bio: '٩ سنوات بقضايا الأسرة: نفقة، حضانة، طلاق. أشرح بهدوء وبدون مصطلحات.',
    ),
    Lawyer(
      id: 'zainab', name: 'زينب الحسني', female: true, specialty: 'أحوال شخصية', governorate: 'بغداد', area: 'الرصافة',
      court: 'أحوال شخصية · الرصافة', years: 6, rating: 4.8, consultations: 190, replyHours: 3, tone: 2,
      prices: {ConsultType.written: 20000, ConsultType.call: 30000, ConsultType.video: 45000},
      bio: 'محامية أحوال شخصية، ومتابعة قضايا النفقة لحد التنفيذ.', scores: [90, 94, 92, 86],
    ),
    Lawyer(
      id: 'haider', name: 'حيدر العبيدي', female: false, specialty: 'جنائي', governorate: 'بغداد', area: 'الكرّادة',
      court: 'جنايات · الرصافة', years: 12, rating: 4.9, consultations: 420, replyHours: 1, tone: 1, availableNow: true, emergency: true,
      prices: {ConsultType.written: 30000, ConsultType.call: 40000, ConsultType.video: 60000},
      bio: '١٢ سنة بالقضايا الجنائية والتوقيف. متاح للطوارئ.', scores: [98, 90, 94, 88],
    ),
    Lawyer(
      id: 'noor', name: 'نور الجبوري', female: true, specialty: 'أحوال شخصية', governorate: 'بغداد', area: 'الكاظمية',
      court: 'أحوال شخصية · الكاظمية', years: 7, rating: 4.7, consultations: 150, replyHours: 4, tone: 1,
      prices: {ConsultType.written: 30000, ConsultType.call: 40000, ConsultType.video: 55000},
      bio: 'أسرة وميراث، وتقسيم التركات.', scores: [86, 92, 90, 84],
    ),
    Lawyer(
      id: 'mustafa', name: 'مصطفى الدليمي', female: false, specialty: 'عقارات', governorate: 'بغداد', area: 'المنصور',
      court: 'بداءة المنصور', years: 5, rating: 4.6, consultations: 98, replyHours: 2, tone: 3,
      prices: {ConsultType.written: 20000, ConsultType.call: 30000, ConsultType.video: 40000},
      bio: 'عقود إيجار وبيع، ونزاعات الملكية.', scores: [92, 88, 84, 82],
    ),
    Lawyer(
      id: 'ahmed', name: 'أحمد التميمي', female: false, specialty: 'عمل', governorate: 'البصرة', area: 'العشار',
      court: 'محكمة العمل · البصرة', years: 10, rating: 4.8, consultations: 260, replyHours: 2, tone: 0,
      prices: {ConsultType.written: 25000, ConsultType.call: 35000, ConsultType.video: 50000},
      bio: 'حقوق العمّال، ونهاية الخدمة، والفصل التعسفي.', scores: [94, 90, 92, 86],
    ),
  ];

  static Lawyer lawyer(String id) => lawyers.firstWhere((l) => l.id == id);

  static const reviews = <Review>[
    Review('موكّلة من الكرخ', 5, 'شرحتلي كل شي بهدوء، وردّت بنفس اليوم.', 'استشارة مدفوعة · تشرين الثاني', 'نفقة'),
    Review('موكّل من المنصور', 4, 'واضحة، بس الجلسة تأجّلت مرّة.', 'قضية · أيلول', 'طلاق'),
    Review('موكّلة من الدورة', 5, 'ما حسّيت بخوف بعد ما فهمت شنو المطلوب مني.', 'استشارة مدفوعة · آب', 'حضانة'),
  ];

  static final cases = <LegalCase>[
    LegalCase(
      id: 'c1', title: 'نفقة', court: 'محكمة الأحوال الشخصية · الكرخ', lawyer: lawyer('sara'), progress: .55, badge: 'جلسة الأحد',
      deadline: const Deadline('آخر موعد للاستئناف', 'قضية النفقة', 9, 30),
      steps: const [
        CaseStep('رفع الدعوى', '١٢ تشرين الثاني', CaseStepState.done),
        CaseStep('الجلسة الأولى', '٢٦ تشرين الثاني · تأجيل', CaseStepState.done),
        CaseStep('الجلسة الثانية', 'الأحد ١٤ كانون الأول · ٩:٠٠ ص', CaseStepState.now),
        CaseStep('الحكم', '—', CaseStepState.next),
      ],
    ),
    LegalCase(
      id: 'c2', title: 'عقد إيجار محل', court: 'مراجعة عقد', lawyer: lawyer('mustafa'), progress: .8, badge: 'مراجعة',
      deadline: const Deadline('تقديم المستندات', 'قضية الإيجار', 2, 14),
      steps: const [
        CaseStep('استلام العقد', '٢٨ تشرين الثاني', CaseStepState.done),
        CaseStep('الملاحظات', '١ كانون الأول', CaseStepState.done),
        CaseStep('النسخة النهائية', 'قبل الخميس', CaseStepState.now),
      ],
    ),
  ];

  static const vault = <VaultDoc>[
    VaultDoc('عقد الزواج.pdf', 'قضية النفقة', 'أمس'),
    VaultDoc('هوية الأحوال.jpg', 'الهويات', '٢٨ تشرين الثاني'),
    VaultDoc('عقد إيجار المحل.pdf', 'عقود', '٢٨ تشرين الثاني'),
  ];

  static const vaultFolders = [('الهويات', 4), ('قضية النفقة', 7), ('عقود', 5), ('سجلات الاستشارات', 2)];

  static const dailyRight = 'إذا وصلك تبليغ، احتفظ بنسخته وتاريخ استلامه. منه تبدي المُهل.';
}
