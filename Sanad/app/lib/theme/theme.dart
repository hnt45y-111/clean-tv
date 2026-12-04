import 'package:material_ui/material_ui.dart';

import 'colors.dart';

/// أنماط النص: الكوفي للعناوين والأرقام، وPlex للنصوص، وأميري للاقتباسات.
abstract final class T {
  static const _kufi = 'Kufi';
  static const _plex = 'Plex';

  static const display = TextStyle(fontFamily: _kufi, fontWeight: FontWeight.w800, fontSize: 26, height: 1.4, color: SanadColors.basalt);
  static const title = TextStyle(fontFamily: _kufi, fontWeight: FontWeight.w800, fontSize: 20, height: 1.4, color: SanadColors.basalt);
  static const heading = TextStyle(fontFamily: _kufi, fontWeight: FontWeight.w800, fontSize: 16, height: 1.45, color: SanadColors.basalt);
  static const subheading = TextStyle(fontFamily: _kufi, fontWeight: FontWeight.w700, fontSize: 14, height: 1.5, color: SanadColors.basalt);
  static const number = TextStyle(fontFamily: _kufi, fontWeight: FontWeight.w800, fontSize: 15, height: 1.3, color: SanadColors.basalt);

  static const body = TextStyle(fontFamily: _plex, fontWeight: FontWeight.w400, fontSize: 14, height: 1.7, color: SanadColors.body);
  static const bodyStrong = TextStyle(fontFamily: _plex, fontWeight: FontWeight.w600, fontSize: 14, height: 1.6, color: SanadColors.basalt);
  static const small = TextStyle(fontFamily: _plex, fontWeight: FontWeight.w400, fontSize: 12.5, height: 1.6, color: SanadColors.gray);
  static const label = TextStyle(fontFamily: _plex, fontWeight: FontWeight.w600, fontSize: 12, height: 1.5, color: SanadColors.clayText);
  static const quote = TextStyle(fontFamily: 'Amiri', fontSize: 18, height: 1.8, color: SanadColors.basalt);
}

ThemeData buildSanadTheme() {
  const scheme = ColorScheme(
    brightness: Brightness.light,
    primary: SanadColors.basalt,
    onPrimary: SanadColors.parchment,
    secondary: SanadColors.gold,
    onSecondary: SanadColors.basalt,
    tertiary: SanadColors.clay,
    onTertiary: Colors.white,
    error: SanadColors.ember,
    onError: Colors.white,
    surface: SanadColors.parchment,
    onSurface: SanadColors.basalt,
    surfaceContainerHighest: SanadColors.parchmentLight,
    outline: SanadColors.parchmentDeep,
    outlineVariant: SanadColors.parchmentDark,
  );
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    fontFamily: 'Plex',
    scaffoldBackgroundColor: SanadColors.parchment,
    splashFactory: InkSparkle.splashFactory,
    textTheme: const TextTheme(
      bodyMedium: T.body,
      bodyLarge: T.body,
      bodySmall: T.small,
      titleLarge: T.title,
      titleMedium: T.heading,
      labelLarge: T.bodyStrong,
    ),
    dividerTheme: const DividerThemeData(color: SanadColors.parchmentDark, thickness: 1, space: 1),
    snackBarTheme: const SnackBarThemeData(
      backgroundColor: SanadColors.basalt,
      contentTextStyle: TextStyle(fontFamily: 'Plex', color: SanadColors.parchment, fontSize: 14),
      behavior: SnackBarBehavior.floating,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: SanadColors.parchmentLight,
      hintStyle: T.body.copyWith(color: SanadColors.gray),
      labelStyle: T.small,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: SanadColors.parchmentDark)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: SanadColors.parchmentDark)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: SanadColors.basalt, width: 1.4)),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: SanadColors.parchmentLight,
      showDragHandle: true,
      dragHandleColor: SanadColors.parchmentDeep,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
    ),
  );
}
