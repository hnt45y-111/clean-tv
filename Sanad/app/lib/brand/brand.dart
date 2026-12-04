import 'dart:math' as math;

import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

import '../theme/colors.dart';
import 'brand_svg.dart';

String _h(Color c) => SanadColors.hex(c);

/// الرمز: السين المسمارية. المسمار الأوسط بلون [accent].
class SanadMark extends StatelessWidget {
  const SanadMark({super.key, this.width = 40, this.color = SanadColors.basalt, this.accent = SanadColors.gold});
  final double width;
  final Color color, accent;
  @override
  Widget build(BuildContext context) => SvgPicture.string(markSvg(_h(color), _h(accent)), width: width, height: width / markSvgRatio);
}

/// الشعار الأفقي: «سند» + السين المسمارية.
class SanadLockup extends StatelessWidget {
  const SanadLockup({super.key, this.width = 120, this.color = SanadColors.basalt, this.accent = SanadColors.gold, this.vertical = false});
  final double width;
  final Color color, accent;
  final bool vertical;
  @override
  Widget build(BuildContext context) {
    final svg = vertical ? lockupVSvg(_h(color), _h(accent)) : lockupHSvg(_h(color), _h(accent));
    final r = vertical ? lockupVSvgRatio : lockupHSvgRatio;
    return Semantics(label: 'سند', child: SvgPicture.string(svg, width: width, height: width / r));
  }
}

/// رمز المسلّة: اللغة الشكلية داخل التطبيق (أيقونة الرئيسية، الانتظار، الحالات الفارغة).
class Stele extends StatelessWidget {
  const Stele({super.key, this.height = 40, this.color = SanadColors.basalt, this.sun = SanadColors.gold});
  final double height;
  final Color color, sun;
  @override
  Widget build(BuildContext context) => SvgPicture.string(steleSvg(_h(color), _h(sun)), height: height, width: height * steleSvgRatio);
}

/// إطار المسلّة: رأس نصف دائري (نصف القطر = نصف العرض) وزوايا سفلية صغيرة.
class SteleFrame extends StatelessWidget {
  const SteleFrame({super.key, required this.width, required this.height, this.child, this.gradient, this.color});
  final double width, height;
  final Widget? child;
  final Gradient? gradient;
  final Color? color;
  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.vertical(top: Radius.circular(width / 2), bottom: const Radius.circular(4)),
        child: Container(
          width: width,
          height: height,
          decoration: BoxDecoration(
            color: color,
            gradient: color == null
                ? (gradient ?? const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [SanadColors.gold2, SanadColors.clay]))
                : null,
          ),
          child: child,
        ),
      );
}

/// النقش المسماري: مسامير صغيرة بصفوف مثل وجه المسلّة. أرضية هادئة فقط.
class CuneiformTexture extends StatelessWidget {
  const CuneiformTexture({super.key, this.color = SanadColors.basalt2, this.child, this.scale = 1});
  final Color color;
  final Widget? child;
  final double scale;
  @override
  Widget build(BuildContext context) => CustomPaint(painter: _CuneiformPainter(color, scale), child: child);
}

class _CuneiformPainter extends CustomPainter {
  _CuneiformPainter(this.color, this.scale);
  final Color color;
  final double scale;

  static final List<(double, double, double, double)> _tile = () {
    // وحدة تكرار ثابتة (٩٦ × ٦٤) بمسامير بأحجام واتجاهات مختلفة.
    final r = math.Random(7);
    final out = <(double, double, double, double)>[];
    for (var row = 0; row < 4; row++) {
      var x = r.nextDouble() * 8;
      while (x < 96) {
        final s = 4.5 + r.nextDouble() * 2.5;
        final ang = [0.0, 0.0, 0.0, math.pi / 2, -math.pi / 2, math.pi / 4][r.nextInt(6)];
        out.add((x, row * 16 + 4 + r.nextDouble() * 4, s, ang));
        x += s + 4 + r.nextDouble() * 10;
      }
    }
    return out;
  }();

  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()..color = color;
    const tw = 96.0, th = 64.0;
    canvas.save();
    canvas.clipRect(Offset.zero & size);
    for (var ty = 0.0; ty < size.height / scale; ty += th) {
      for (var tx = 0.0; tx < size.width / scale; tx += tw) {
        for (final (x, y, s, a) in _tile) {
          canvas.save();
          canvas.translate((tx + x) * scale, (ty + y) * scale);
          canvas.rotate(a);
          final k = s * scale;
          final path = Path()
            ..moveTo(-k * .5, 0)
            ..lineTo(k * .5, 0)
            ..lineTo(k * .17, k * .42)
            ..lineTo(k * .17, k * 1.25)
            ..lineTo(-k * .17, k * 1.25)
            ..lineTo(-k * .17, k * .42)
            ..close();
          canvas.drawPath(path, p);
          canvas.restore();
        }
      }
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_CuneiformPainter old) => old.color != color || old.scale != scale;
}

/// مؤشر «يكتب…» / الانتظار: ثلاث مسامير، الأوسط ذهبي، تتحرّك بالتتابع.
class WedgeDots extends StatefulWidget {
  const WedgeDots({super.key, this.size = 14, this.color = SanadColors.basalt3});
  final double size;
  final Color color;
  @override
  State<WedgeDots> createState() => _WedgeDotsState();
}

class _WedgeDotsState extends State<WedgeDots> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1100))..repeat();
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _c,
        builder: (context, _) => Row(
          mainAxisSize: MainAxisSize.min,
          children: List.generate(3, (i) {
            final t = ((_c.value - i * .18) % 1.0);
            final dy = math.sin(t * math.pi * 2).clamp(0.0, 1.0) * widget.size * .25;
            return Padding(
              padding: EdgeInsets.symmetric(horizontal: widget.size * .08),
              child: Transform.translate(
                offset: Offset(0, -dy),
                child: CustomPaint(size: Size(widget.size * .5, widget.size), painter: _WedgePainter(i == 1 ? SanadColors.gold : widget.color)),
              ),
            );
          }),
        ),
      );
}

class _WedgePainter extends CustomPainter {
  _WedgePainter(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size s) {
    final w = s.width;
    canvas.drawPath(
      Path()
        ..moveTo(0, 0)
        ..lineTo(w, 0)
        ..lineTo(w * .67, s.height * .3)
        ..lineTo(w * .67, s.height)
        ..lineTo(w * .33, s.height)
        ..lineTo(w * .33, s.height * .3)
        ..close(),
      Paint()..color = color,
    );
  }

  @override
  bool shouldRepaint(_WedgePainter o) => o.color != color;
}
