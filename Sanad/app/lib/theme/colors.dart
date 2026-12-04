import 'package:flutter/widgets.dart';

/// ألوان «سند» حسب دليل الهوية: البازلت، الشمس، الطين، الرَّق، واللازورد،
/// وألوان الحالات: النخيل (التوثيق) والجمر (الطوارئ).
abstract final class SanadColors {
  static const basalt = Color(0xFF1C1E24);
  static const basalt2 = Color(0xFF2A2D35);
  static const basalt3 = Color(0xFF3A3E48);

  static const gold = Color(0xFFE3A92B);
  static const gold2 = Color(0xFFEEC870);
  static const gold3 = Color(0xFFF6E2B0);
  static const goldInk = Color(0xFF5A4210);

  static const clay = Color(0xFFB8643A);
  static const clay2 = Color(0xFFD08E68);
  static const clay3 = Color(0xFFEBCDB9);
  static const clayText = Color(0xFF9A5230);

  static const parchment = Color(0xFFF0E8DA);
  static const parchmentLight = Color(0xFFF6F0E4);
  static const parchmentDark = Color(0xFFE4D9C4);
  static const parchmentDeep = Color(0xFFCFC2A8);

  static const lapis = Color(0xFF1A3A8F);
  static const palm = Color(0xFF2D6A4F);
  static const palmLight = Color(0xFFD6E8DE);
  static const ember = Color(0xFFD9412A);
  static const emberLight = Color(0xFFF9D6CF);

  static const gray = Color(0xFF5E6472);
  static const grayLight = Color(0xFFA9AEBA);
  static const body = Color(0xFF44474F);

  static String hex(Color c) =>
      '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';
}
