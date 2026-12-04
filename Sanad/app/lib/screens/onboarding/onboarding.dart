import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../data/mock.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../shell.dart';
import '../lawyer/lawyer_shell.dart';
import '../tools/tools.dart';

Route<R> _r<R>(Widget w) => MaterialPageRoute<R>(builder: (_) => w);

// ======================================================== ١ شاشة البداية
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});
  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  Timer? _t;
  @override
  void initState() {
    super.initState();
    _t = Timer(const Duration(milliseconds: 1600), () {
      if (mounted) Navigator.of(context).pushReplacement(PageRouteBuilder(pageBuilder: (_, a, _) => FadeTransition(opacity: a, child: const IntroScreen())));
    });
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnnotatedRegion(
        value: SystemUiOverlayStyle.light,
        child: Scaffold(
          backgroundColor: SanadColors.basalt,
          body: CuneiformTexture(
            child: Center(
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                TweenAnimationBuilder<double>(
                  tween: Tween(begin: 0, end: 1),
                  duration: const Duration(milliseconds: 900),
                  builder: (_, v, _) => Stele(height: 130, color: SanadColors.basalt2, sun: Color.lerp(SanadColors.basalt3, SanadColors.gold, v)!),
                ),
                const SizedBox(height: 26),
                const SanadLockup(width: 150, color: SanadColors.parchment),
                const SizedBox(height: 18),
                Text('حقّك واضح،\nومحاميك قريب', textAlign: TextAlign.center, style: T.heading.copyWith(color: SanadColors.parchment)),
              ]),
            ),
          ),
        ),
      );
}

// ======================================================== ٢ شرائح التعريف
class IntroScreen extends StatefulWidget {
  const IntroScreen({super.key});
  @override
  State<IntroScreen> createState() => _IntroScreenState();
}

class _IntroScreenState extends State<IntroScreen> {
  final _pc = PageController();
  int _i = 0;
  static const _slides = [
    (Icons.verified_user_outlined, 'كل محامي بسند\nموثّق من النقابة', 'نتأكد من هوية النقابة قبل ما يظهر أي محامي، وتشوف سعره قبل ما تبدي.'),
    (Icons.lock_outline, 'سعر ثابت،\nوفلوسك محجوزة', 'المبلغ يبقى عند سند، وما يوصل للمحامي إلا بعد ما تستلم الخدمة.'),
    (Icons.document_scanner_outlined, 'صوّر أي ورقة رسمية\nوإحنا نشرحلك', 'تبليغ، عقد، قرار… نشرحلك شنو بيها وشنو المطلوب منك بلهجة بسيطة.'),
  ];

  void _next() {
    if (_i < _slides.length - 1) {
      _pc.nextPage(duration: const Duration(milliseconds: 300), curve: Curves.easeOut);
    } else {
      Navigator.of(context).pushReplacement(_r(const LoginScreen()));
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Column(children: [
          Expanded(
            child: PageView.builder(
              controller: _pc,
              itemCount: _slides.length,
              onPageChanged: (i) => setState(() => _i = i),
              itemBuilder: (context, i) {
                final (icon, title, text) = _slides[i];
                return Column(children: [
                  Expanded(
                    flex: 11,
                    child: Container(
                      color: SanadColors.basalt,
                      width: double.infinity,
                      child: CuneiformTexture(
                        child: Align(
                          alignment: Alignment.bottomCenter,
                          child: SteleFrame(
                            width: 190,
                            height: 260,
                            child: Stack(alignment: Alignment.bottomCenter, children: [
                              Positioned(top: 34, child: Icon(icon, size: 44, color: SanadColors.parchment)),
                              Icon(Icons.person, size: 180, color: SanadColors.basalt.withValues(alpha: .9)),
                            ]),
                          ),
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    flex: 7,
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(28, 28, 28, 0),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(title, style: T.title),
                        const SizedBox(height: 8),
                        Text(text, style: T.body),
                      ]),
                    ),
                  ),
                ]);
              },
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(28, 0, 28, 24),
            child: SafeArea(
              top: false,
              child: Column(children: [
                Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  for (var k = 0; k < _slides.length; k++)
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      margin: const EdgeInsets.symmetric(horizontal: 3),
                      width: k == _i ? 22 : 7,
                      height: 7,
                      decoration: BoxDecoration(color: k == _i ? SanadColors.basalt : SanadColors.parchmentDeep, borderRadius: BorderRadius.circular(4)),
                    ),
                ]),
                const SizedBox(height: 18),
                SanadButton(_i == _slides.length - 1 ? 'يلّا نبدي' : 'التالي', onPressed: _next),
                TextButton(onPressed: () => Navigator.of(context).pushReplacement(_r(const LoginScreen())), child: Text('تخطّي', style: T.small)),
              ]),
            ),
          ),
        ]),
      );
}

// ======================================================== ٣ رقم الموبايل
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _c = TextEditingController();
  String get _digits => _c.text.replaceAll(RegExp(r'\D'), '');
  bool get _valid => RegExp(r'^7[0-9]{9}$').hasMatch(_digits.startsWith('0') ? _digits.substring(1) : _digits);

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: ListView(padding: const EdgeInsets.all(28), children: [
            const SizedBox(height: 30),
            const Align(alignment: AlignmentDirectional.centerStart, child: SanadMark(width: 64)),
            const SizedBox(height: 20),
            Text('هلا بيك بسند', style: T.title),
            Text('اكتب رقم موبايلك ونرسلك رمز تحقق.', style: T.body),
            const SizedBox(height: 22),
            Directionality(
              textDirection: TextDirection.ltr,
              child: TextField(
                controller: _c,
                autofocus: true,
                keyboardType: TextInputType.phone,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(11)],
                style: T.bodyStrong.copyWith(fontSize: 18, letterSpacing: 1),
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  hintText: '770 123 4567',
                  prefixIcon: Padding(padding: const EdgeInsets.fromLTRB(16, 14, 8, 14), child: Text('+964', style: T.bodyStrong.copyWith(fontSize: 16))),
                ),
              ),
            ),
            const SizedBox(height: 12),
            const NoteBox('رقمك ما يبين لأي محامي إلا إذا إنت تريد.', tone: NoteTone.light, icon: Icons.lock_outline),
            const SizedBox(height: 28),
            SanadButton('أرسل الرمز', onPressed: _valid
                ? () {
                    AppScope.read(context).phone = _digits;
                    Navigator.of(context).push(_r(const OtpScreen()));
                  }
                : null),
            const SizedBox(height: 10),
            Text('بالدخول توافق على الشروط وسياسة الخصوصية', style: T.small.copyWith(fontSize: 11.5), textAlign: TextAlign.center),
          ]),
        ),
      );
}

// ======================================================== ٤ رمز التحقق
class OtpScreen extends StatefulWidget {
  const OtpScreen({super.key});
  @override
  State<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends State<OtpScreen> {
  final _c = TextEditingController();
  final _f = FocusNode();
  int _left = 60;
  Timer? _t;

  @override
  void initState() {
    super.initState();
    _start();
  }

  void _start() {
    _t?.cancel();
    setState(() => _left = 60);
    _t = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return;
      setState(() => _left = (_left - 1).clamp(0, 60));
      if (_left == 0) t.cancel();
    });
  }

  @override
  void dispose() {
    _t?.cancel();
    _f.dispose();
    super.dispose();
  }

  void _verify() => Navigator.of(context).pushAndRemoveUntil(_r(const RoleScreen()), (_) => false);

  @override
  Widget build(BuildContext context) {
    final phone = AppScope.read(context).phone;
    final masked = phone.length >= 4 ? '••• ${phone.substring(phone.length - 4)}' : phone;
    return Scaffold(
      appBar: const LightHeader(title: 'رمز التحقق'),
      body: ListView(padding: const EdgeInsets.all(28), children: [
        Text('أرسلنا رمز من ٦ أرقام للرقم ', style: T.body),
        Text(masked, textDirection: TextDirection.ltr, textAlign: TextAlign.end, style: T.bodyStrong),
        const SizedBox(height: 22),
        GestureDetector(
          onTap: () => _f.requestFocus(),
          child: Stack(children: [
            Opacity(
              opacity: 0,
              child: TextField(
                controller: _c,
                focusNode: _f,
                autofocus: true,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
                onChanged: (v) {
                  setState(() {});
                  if (v.length == 6) _verify();
                },
              ),
            ),
            Directionality(
              textDirection: TextDirection.ltr,
              child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                for (var i = 0; i < 6; i++)
                  Container(
                    width: 46,
                    height: 56,
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: SanadColors.parchmentLight,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: i == _c.text.length ? SanadColors.basalt : SanadColors.parchmentDeep, width: i == _c.text.length ? 1.6 : 1),
                    ),
                    child: Text(i < _c.text.length ? ar(_c.text[i]) : '', style: T.number.copyWith(fontSize: 22)),
                  ),
              ]),
            ),
          ]),
        ),
        const SizedBox(height: 14),
        Center(
          child: _left > 0
              ? Text('إعادة الإرسال بعد ${ar('0:${_left.toString().padLeft(2, '0')}')}', style: T.small)
              : TextButton(onPressed: _start, child: const Text('أعد إرسال الرمز')),
        ),
        const SizedBox(height: 10),
        const NoteBox('النسخة التجريبية: اكتب أي ٦ أرقام. بالنسخة الحقيقية الرمز يوصل برسالة SMS، وإذا ما وصل نرسله باتصال صوتي.', tone: NoteTone.light),
        const SizedBox(height: 26),
        SanadButton('تأكيد', onPressed: _c.text.length == 6 ? _verify : null),
        const SizedBox(height: 10),
        SanadButton('أرسله باتصال', kind: BtnKind.secondary, icon: Icons.phone_outlined, onPressed: _left == 0 ? _start : null),
      ]),
    );
  }
}

// ======================================================== ٥ اختيار الدور
class RoleScreen extends StatefulWidget {
  const RoleScreen({super.key});
  @override
  State<RoleScreen> createState() => _RoleScreenState();
}

class _RoleScreenState extends State<RoleScreen> {
  Role _role = Role.citizen;
  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              const SizedBox(height: 20),
              Text('شنو تريد من سند؟', style: T.title),
              Text('تكدر تغيّر بعدين من «حسابي».', style: T.small),
              const SizedBox(height: 20),
              OptionCard(icon: Icons.person_outline, title: 'أحتاج محامي', subtitle: 'استشارة، قضية، أو سؤال', selected: _role == Role.citizen, onTap: () => setState(() => _role = Role.citizen)),
              const SizedBox(height: 10),
              OptionCard(icon: Icons.work_outline, title: 'آني محامي', subtitle: 'أريد أستقبل موكّلين', selected: _role == Role.lawyer, onTap: () => setState(() => _role = Role.lawyer)),
              const SizedBox(height: 10),
              OptionCard(icon: Icons.apartment_outlined, title: 'شركة أو محل', subtitle: 'باقة استشارات شهرية', selected: _role == Role.company, onTap: () => setState(() => _role = Role.company)),
              const Spacer(),
              SanadButton('استمرار', onPressed: () {
                final s = AppScope.read(context)..role = _role;
                if (_role == Role.lawyer) {
                  if (s.posts.isEmpty) s.seed();
                  Navigator.of(context).pushAndRemoveUntil(_r(const LawyerShell()), (_) => false);
                  return;
                }
                if (_role == Role.company) {
                  if (s.posts.isEmpty) s.seed();
                  Navigator.of(context).pushAndRemoveUntil(_r(const HomeShell()), (_) => false);
                  Navigator.of(context).push(_r(const CompanyScreen()));
                  return;
                }
                Navigator.of(context).push(_r(const SetupScreen()));
              }),
            ]),
          ),
        ),
      );
}

// ======================================================== ٦ الإعداد: المحافظة، الاسم، الخصوصية
class SetupScreen extends StatefulWidget {
  const SetupScreen({super.key});
  @override
  State<SetupScreen> createState() => _SetupScreenState();
}

class _SetupScreenState extends State<SetupScreen> {
  int _step = 0;
  final _name = TextEditingController(text: 'علي');
  String _q = '';

  void _next() {
    final s = AppScope.read(context);
    if (_step == 1) s.name = _name.text.trim().isEmpty ? 'صديقنا' : _name.text.trim();
    if (_step < 2) {
      setState(() => _step++);
    } else {
      Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const HomeShell()), (_) => false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final titles = ['وين ساكن؟', 'شنسمّيك؟', 'خلّي حسابك بأمان'];
    return PopScope(
      canPop: _step == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) setState(() => _step--);
      },
      child: Scaffold(
        appBar: LightHeader(title: titles[_step]),
        body: Column(children: [
          Padding(padding: const EdgeInsets.symmetric(horizontal: 24), child: StepsBar(_step + 1, 3)),
          Expanded(
            child: AnimatedSwitcher(
              duration: const Duration(milliseconds: 250),
              child: KeyedSubtree(
                key: ValueKey(_step),
                child: switch (_step) {
                  0 => _gov(s),
                  1 => _nameStep(s),
                  _ => _privacy(s),
                },
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
            child: SafeArea(top: false, child: SanadButton(_step == 2 ? 'خلصنا، يلّا نبدي' : 'التالي', onPressed: _next)),
          ),
        ]),
      ),
    );
  }

  Widget _gov(AppState s) {
    final list = Mock.governorates.where((g) => g.contains(_q)).toList();
    return ListView(padding: const EdgeInsets.all(24), children: [
      Text('حتى نطلعلك محامين بمحافظتك ومحاكمها.', style: T.small),
      const SizedBox(height: 12),
      TextField(onChanged: (v) => setState(() => _q = v.trim()), decoration: const InputDecoration(hintText: 'دوّر على محافظة', prefixIcon: Icon(Icons.search))),
      const SizedBox(height: 14),
      Wrap(spacing: 8, runSpacing: 8, children: [
        for (final g in list) Pill(g, selected: s.governorate == g, onTap: () => s.update(() => s.governorate = g)),
      ]),
    ]);
  }

  Widget _nameStep(AppState s) => ListView(padding: const EdgeInsets.all(24), children: [
        TextField(controller: _name, decoration: const InputDecoration(labelText: 'الاسم اللي يبين للمحامي')),
        const SizedBox(height: 12),
        const NoteBox('تكدر تكتب اسم أول بس، أو اسم مستعار. اسمك الكامل يُطلب فقط إذا احتاجته المحكمة.', tone: NoteTone.light),
      ]);

  Widget _privacy(AppState s) => ListView(padding: const EdgeInsets.all(24), children: [
        Text('هاي الخيارات تكدر تغيّرها بأي وقت.', style: T.small),
        const SizedBox(height: 12),
        ToggleRow(icon: Icons.fingerprint, title: 'قفل بالبصمة أو الوجه', subtitle: 'كل ما تفتح التطبيق', value: s.biometricLock, onChanged: (v) => s.update(() => s.biometricLock = v)),
        const SizedBox(height: 10),
        ToggleRow(icon: Icons.visibility_off_outlined, title: 'إخفاء محتوى الإشعارات', subtitle: 'يبين «عندك رسالة جديدة» بس', value: s.hideNotificationContent, onChanged: (v) => s.update(() => s.hideNotificationContent = v)),
        const SizedBox(height: 10),
        ToggleRow(icon: Icons.notifications_none, title: 'تذكير الجلسات والمُهل', subtitle: 'قبل ٣ أيام ويوم', value: s.reminders, onChanged: (v) => s.update(() => s.reminders = v)),
      ]);
}
