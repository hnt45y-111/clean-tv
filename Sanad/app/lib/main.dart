import 'package:material_ui/material_ui.dart';

import 'core/app_state.dart';
import 'screens/onboarding/onboarding.dart';
import 'theme/theme.dart';

void main() => runApp(SanadApp(state: AppState().seed()));

class SanadApp extends StatelessWidget {
  const SanadApp({super.key, required this.state, this.home});
  final AppState state;

  /// للاختبارات ولقطات الشاشة: البدء من شاشة معيّنة.
  final Widget? home;

  @override
  Widget build(BuildContext context) => AppScope(
        state: state,
        child: MaterialApp(
          title: 'سند',
          debugShowCheckedModeBanner: false,
          theme: buildSanadTheme(),
          locale: const Locale('ar', 'IQ'),
          supportedLocales: const [Locale('ar', 'IQ'), Locale('ar')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          home: home ?? const SplashScreen(),
        ),
      );
}
