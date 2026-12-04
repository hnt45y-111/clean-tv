import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../brand/brand.dart';
import '../core/format.dart';
import '../data/models.dart';
import '../theme/colors.dart';
import '../theme/theme.dart';

// ---------------------------------------------------------------- الأزرار

enum BtnKind { primary, secondary, emergency, gold }

class SanadButton extends StatelessWidget {
  const SanadButton(this.label, {super.key, this.onPressed, this.kind = BtnKind.primary, this.icon, this.expand = true});
  final String label;
  final VoidCallback? onPressed;
  final BtnKind kind;
  final IconData? icon;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (kind) {
      BtnKind.primary => (SanadColors.basalt, SanadColors.parchment),
      BtnKind.secondary => (Colors.transparent, SanadColors.basalt),
      BtnKind.emergency => (SanadColors.ember, Colors.white),
      BtnKind.gold => (SanadColors.gold, SanadColors.basalt),
    };
    final disabled = onPressed == null;
    final child = Row(
      mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (icon != null) ...[Icon(icon, size: 19, color: fg), const SizedBox(width: 8)],
        Flexible(child: Text(label, style: T.bodyStrong.copyWith(color: fg, fontSize: 15), overflow: TextOverflow.ellipsis)),
      ],
    );
    return Opacity(
      opacity: disabled ? .45 : 1,
      child: Material(
        color: bg,
        shape: StadiumBorder(side: kind == BtnKind.secondary ? const BorderSide(color: SanadColors.basalt, width: 1.3) : BorderSide.none),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onPressed,
          child: Padding(padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14), child: child),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------- البطاقات

class SCard extends StatelessWidget {
  const SCard({super.key, required this.child, this.onTap, this.color = SanadColors.parchmentLight, this.padding = const EdgeInsets.all(14), this.border, this.accent});
  final Widget child;
  final VoidCallback? onTap;
  final Color color;
  final EdgeInsets padding;
  final Color? border;

  /// خط ملوّن على جهة البداية (للمواعيد).
  final Color? accent;

  @override
  Widget build(BuildContext context) => Material(
        color: color,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10), side: border == null ? BorderSide.none : BorderSide(color: border!, width: 1.4)),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Container(
            decoration: accent == null ? null : BoxDecoration(border: BorderDirectional(start: BorderSide(color: accent!, width: 4))),
            padding: padding,
            child: child,
          ),
        ),
      );
}

/// بطاقة بازلتية منقوشة.
class DarkCard extends StatelessWidget {
  const DarkCard({super.key, required this.child, this.onTap, this.padding = const EdgeInsets.all(16)});
  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsets padding;
  @override
  Widget build(BuildContext context) => Material(
        color: SanadColors.basalt,
        borderRadius: BorderRadius.circular(10),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: CuneiformTexture(child: Padding(padding: padding, child: DefaultTextStyle.merge(style: const TextStyle(color: SanadColors.parchment), child: child))),
        ),
      );
}

// ---------------------------------------------------------------- رؤوس الشاشات

/// رأس بازلتي منقوش للشاشات الداخلية.
class SanadHeader extends StatelessWidget implements PreferredSizeWidget {
  const SanadHeader({super.key, required this.title, this.subtitle, this.actions = const [], this.back = true, this.bottom, this.color = SanadColors.basalt});
  final String title;
  final String? subtitle;
  final List<Widget> actions;
  final bool back;
  final Widget? bottom;
  final Color color;

  @override
  Size get preferredSize => const Size.fromHeight(70);

  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.paddingOf(context).top;
    return Material(
      color: color,
      child: CuneiformTexture(
        color: color == SanadColors.basalt ? SanadColors.basalt2 : Colors.white.withValues(alpha: .08),
        child: Padding(
          padding: EdgeInsets.fromLTRB(8, top + 8, 8, 10),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(children: [
                if (back && Navigator.canPop(context))
                  IconButton(onPressed: () => Navigator.maybePop(context), icon: const Icon(Icons.arrow_back, color: SanadColors.parchment), tooltip: 'رجوع')
                else
                  const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(title, style: T.heading.copyWith(color: SanadColors.parchment, fontSize: 18), maxLines: 1, overflow: TextOverflow.ellipsis),
                    if (subtitle != null) Text(subtitle!, style: T.small.copyWith(color: SanadColors.parchment.withValues(alpha: .75)), maxLines: 1, overflow: TextOverflow.ellipsis),
                  ]),
                ),
                ...actions,
              ]),
              if (bottom != null) Padding(padding: const EdgeInsets.fromLTRB(8, 10, 8, 0), child: bottom!),
            ],
          ),
        ),
      ),
    );
  }
}

/// رأس فاتح بسيط (لخطوات الإعداد).
class LightHeader extends StatelessWidget implements PreferredSizeWidget {
  const LightHeader({super.key, this.title = '', this.back = true});
  final String title;
  final bool back;
  @override
  Size get preferredSize => const Size.fromHeight(56);
  @override
  Widget build(BuildContext context) => AppBar(
        backgroundColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        automaticallyImplyLeading: back,
        leading: back && Navigator.canPop(context) ? IconButton(onPressed: () => Navigator.maybePop(context), icon: const Icon(Icons.arrow_back), tooltip: 'رجوع') : null,
        title: Text(title, style: T.heading),
      );
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key, this.action, this.onAction});
  final String text;
  final String? action;
  final VoidCallback? onAction;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 6, bottom: 8),
        child: Row(children: [
          Expanded(child: Text(text, style: T.subheading.copyWith(fontWeight: FontWeight.w800))),
          if (action != null) GestureDetector(onTap: onAction, child: Text(action!, style: T.small)),
        ]),
      );
}

class Eyebrow extends StatelessWidget {
  const Eyebrow(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Row(children: [
        Container(width: 7, height: 7, decoration: const BoxDecoration(color: SanadColors.gold, shape: BoxShape.circle)),
        const SizedBox(width: 6),
        Text(text, style: T.label),
      ]);
}

// ---------------------------------------------------------------- عناصر صغيرة

class Pill extends StatelessWidget {
  const Pill(this.text, {super.key, this.selected = false, this.onTap});
  final String text;
  final bool selected;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => Material(
        color: selected ? SanadColors.basalt : Colors.transparent,
        shape: StadiumBorder(side: BorderSide(color: selected ? SanadColors.basalt : SanadColors.parchmentDeep)),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
            child: Text(text, style: T.body.copyWith(fontSize: 13, color: selected ? SanadColors.parchment : SanadColors.basalt, fontWeight: selected ? FontWeight.w600 : FontWeight.w400)),
          ),
        ),
      );
}

class Badge2 extends StatelessWidget {
  const Badge2(this.text, {super.key, this.bg = SanadColors.gold3, this.fg = SanadColors.goldInk});
  final String text;
  final Color bg, fg;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(20)),
        child: Text(text, style: T.label.copyWith(color: fg, fontSize: 11.5)),
      );
}

class VerifiedBadge extends StatelessWidget {
  const VerifiedBadge({super.key, this.label, this.size = 16});
  final String? label;
  final double size;
  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(Icons.verified_user, size: size, color: SanadColors.palm, semanticLabel: 'موثّق'),
        if (label != null) ...[const SizedBox(width: 4), Text(label!, style: T.label.copyWith(color: SanadColors.palm))],
      ]);
}

enum NoteTone { gold, ember, palm, light }

class NoteBox extends StatelessWidget {
  const NoteBox(this.text, {super.key, this.tone = NoteTone.gold, this.icon});
  final String text;
  final NoteTone tone;
  final IconData? icon;
  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (tone) {
      NoteTone.gold => (SanadColors.gold3, SanadColors.goldInk),
      NoteTone.ember => (SanadColors.emberLight, const Color(0xFF7A1E10)),
      NoteTone.palm => (SanadColors.palmLight, const Color(0xFF173D2B)),
      NoteTone.light => (SanadColors.parchmentDark, SanadColors.basalt),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(8)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (icon != null) ...[Icon(icon, size: 17, color: fg), const SizedBox(width: 8)],
        Expanded(child: Text(text, style: T.small.copyWith(color: fg, fontSize: 13))),
      ]),
    );
  }
}

class StepsBar extends StatelessWidget {
  const StepsBar(this.current, this.total, {super.key});
  final int current, total;
  @override
  Widget build(BuildContext context) => Row(
        children: List.generate(
          total,
          (i) => Expanded(
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 250),
              margin: const EdgeInsetsDirectional.only(end: 4),
              height: 4,
              decoration: BoxDecoration(color: i < current ? SanadColors.basalt : SanadColors.parchmentDark, borderRadius: BorderRadius.circular(2)),
            ),
          ),
        ),
      );
}

class SegmentedPick extends StatelessWidget {
  const SegmentedPick({super.key, required this.options, required this.value, required this.onChanged});
  final List<String> options;
  final int value;
  final ValueChanged<int> onChanged;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(color: SanadColors.parchmentDark, borderRadius: BorderRadius.circular(22)),
        child: Row(
          children: [
            for (var i = 0; i < options.length; i++)
              Expanded(
                child: GestureDetector(
                  onTap: () => onChanged(i),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: BoxDecoration(color: i == value ? SanadColors.basalt : Colors.transparent, borderRadius: BorderRadius.circular(20)),
                    alignment: Alignment.center,
                    child: Text(options[i],
                        style: T.body.copyWith(fontSize: 13, color: i == value ? SanadColors.parchment : SanadColors.basalt, fontWeight: i == value ? FontWeight.w600 : FontWeight.w400),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis),
                  ),
                ),
              ),
          ],
        ),
      );
}

/// خيار كبير بإيقونة (نوع الاستشارة، طريقة الدفع، الدور…).
class OptionCard extends StatelessWidget {
  const OptionCard({super.key, required this.icon, required this.title, this.subtitle, this.trailing, required this.selected, required this.onTap});
  final IconData icon;
  final String title;
  final String? subtitle, trailing;
  final bool selected;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
        selected: selected,
        button: true,
        child: SCard(
          onTap: onTap,
          border: selected ? SanadColors.basalt : Colors.transparent,
          child: Row(children: [
            Icon(icon, color: SanadColors.basalt, size: 24),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, style: T.bodyStrong),
                if (subtitle != null) Text(subtitle!, style: T.small),
              ]),
            ),
            if (trailing != null) Padding(padding: const EdgeInsetsDirectional.only(end: 10), child: Text(trailing!, style: T.number)),
            AnimatedContainer(
              duration: const Duration(milliseconds: 150),
              width: 20,
              height: 20,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(color: SanadColors.basalt, width: selected ? 6 : 1.6),
                color: SanadColors.parchmentLight,
              ),
            ),
          ]),
        ),
      );
}

class ToggleRow extends StatelessWidget {
  const ToggleRow({super.key, required this.title, this.subtitle, required this.value, required this.onChanged, this.icon, this.color});
  final String title;
  final String? subtitle;
  final bool value;
  final ValueChanged<bool> onChanged;
  final IconData? icon;
  final Color? color;
  @override
  Widget build(BuildContext context) => SCard(
        onTap: () => onChanged(!value),
        child: Row(children: [
          if (icon != null) ...[Icon(icon, color: color ?? SanadColors.basalt), const SizedBox(width: 12)],
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: T.bodyStrong.copyWith(color: color)),
              if (subtitle != null) Text(subtitle!, style: T.small),
            ]),
          ),
          Switch(value: value, onChanged: onChanged, activeThumbColor: Colors.white, activeTrackColor: SanadColors.palm),
        ]),
      );
}

class InfoRows extends StatelessWidget {
  const InfoRows(this.rows, {super.key, this.boldLast = false});
  final List<(String, String)> rows;
  final bool boldLast;
  @override
  Widget build(BuildContext context) => SCard(
        child: Column(children: [
          for (var i = 0; i < rows.length; i++) ...[
            if (i > 0) const Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Divider()),
            Row(children: [
              Expanded(child: Text(rows[i].$1, style: T.small.copyWith(fontSize: 13.5))),
              Text(rows[i].$2, style: (boldLast && i == rows.length - 1) ? T.number : T.bodyStrong),
            ]),
          ],
        ]),
      );
}

class BigStat extends StatelessWidget {
  const BigStat(this.value, this.label, {super.key, this.color = SanadColors.basalt});
  final String value, label;
  final Color color;
  @override
  Widget build(BuildContext context) => Column(children: [
        Text(value, style: T.number.copyWith(fontSize: 20, color: color)),
        Text(label, style: T.small),
      ]);
}

// ---------------------------------------------------------------- المحامين

class LawyerAvatar extends StatelessWidget {
  const LawyerAvatar(this.lawyer, {super.key, this.width = 48});
  final Lawyer lawyer;
  final double width;
  static const _g = [
    [SanadColors.gold2, SanadColors.clay],
    [Color(0xFF9AA6C8), SanadColors.lapis],
    [SanadColors.clay3, SanadColors.clay],
    [SanadColors.parchmentDeep, SanadColors.basalt3],
  ];
  @override
  Widget build(BuildContext context) {
    final c = _g[lawyer.tone % 4];
    return SteleFrame(
      width: width,
      height: width * 1.2,
      gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: c),
      child: Align(
        alignment: Alignment.bottomCenter,
        child: Icon(Icons.person, size: width * .95, color: SanadColors.basalt.withValues(alpha: .85)),
      ),
    );
  }
}

class LawyerCard extends StatelessWidget {
  const LawyerCard(this.lawyer, {super.key, this.onTap, this.price, this.extra});
  final Lawyer lawyer;
  final VoidCallback? onTap;
  final int? price;
  final String? extra;
  @override
  Widget build(BuildContext context) => SCard(
        onTap: onTap,
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          LawyerAvatar(lawyer),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Flexible(child: Text(lawyer.name, style: T.bodyStrong, overflow: TextOverflow.ellipsis)),
                const SizedBox(width: 4),
                const VerifiedBadge(),
              ]),
              Text('${lawyer.specialty} · ${lawyer.area}', style: T.small),
              const SizedBox(height: 4),
              Row(children: [
                const Icon(Icons.star_rounded, size: 17, color: SanadColors.gold),
                Text(' ${ar(lawyer.rating)}', style: T.bodyStrong.copyWith(fontSize: 13)),
                const Spacer(),
                Text(money(price ?? lawyer.fromPrice), style: T.number),
                Text(' د.ع', style: T.small),
              ]),
              if (extra != null) Text(extra!, style: T.small.copyWith(color: SanadColors.palm)),
              if (extra == null && lawyer.availableNow) Text('• متاح${lawyer.female ? 'ة' : ''} الآن · يرد خلال ${ar(lawyer.replyHours)} ساعة', style: T.small.copyWith(color: SanadColors.palm)),
            ]),
          ),
        ]),
      );
}

// ---------------------------------------------------------------- الخط الزمني والمهل

class CaseTimeline extends StatelessWidget {
  const CaseTimeline(this.steps, {super.key});
  final List<CaseStep> steps;
  @override
  Widget build(BuildContext context) => Column(
        children: [
          for (var i = 0; i < steps.length; i++)
            IntrinsicHeight(
              child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                SizedBox(
                  width: 24,
                  child: Column(children: [
                    Container(
                      width: 16,
                      height: 16,
                      margin: const EdgeInsets.only(top: 3),
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: switch (steps[i].state) { CaseStepState.done => SanadColors.basalt, CaseStepState.now => SanadColors.gold, CaseStepState.next => SanadColors.parchmentLight },
                        border: Border.all(color: steps[i].state == CaseStepState.next ? SanadColors.parchmentDeep : Colors.transparent, width: 2),
                        boxShadow: steps[i].state == CaseStepState.now ? const [BoxShadow(color: SanadColors.gold3, spreadRadius: 4)] : null,
                      ),
                    ),
                    if (i < steps.length - 1) Expanded(child: Container(width: 3, color: SanadColors.parchmentDark)),
                  ]),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(steps[i].title, style: T.bodyStrong.copyWith(color: steps[i].state == CaseStepState.next ? SanadColors.gray : null)),
                      Text(steps[i].sub, style: T.small),
                    ]),
                  ),
                ),
              ]),
            ),
        ],
      );
}

class DeadlineCard extends StatelessWidget {
  const DeadlineCard(this.d, {super.key, this.onTap});
  final Deadline d;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) {
    final col = d.urgent ? SanadColors.ember : SanadColors.gold;
    final pct = 1 - d.daysLeft / d.totalDays;
    return DarkCard(
      onTap: onTap,
      child: Row(children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(d.title, style: T.small.copyWith(color: SanadColors.grayLight)),
            Text('${ar(d.daysLeft)} ${d.daysLeft == 1 ? 'يوم' : (d.daysLeft <= 10 ? 'أيام' : 'يوم')}', style: T.number.copyWith(fontSize: 26, color: col)),
            Text(d.caseTitle, style: T.small.copyWith(color: SanadColors.grayLight)),
          ]),
        ),
        SizedBox(
          width: 56,
          height: 56,
          child: CustomPaint(painter: _Ring(pct, col)),
        ),
      ]),
    );
  }
}

class _Ring extends CustomPainter {
  _Ring(this.pct, this.color);
  final double pct;
  final Color color;
  @override
  void paint(Canvas canvas, Size s) {
    final r = Rect.fromLTWH(4, 4, s.width - 8, s.height - 8);
    canvas.drawArc(r, 0, math.pi * 2, false, Paint()..color = SanadColors.basalt3..style = PaintingStyle.stroke..strokeWidth = 6);
    canvas.drawArc(r, -math.pi / 2, math.pi * 2 * pct, false, Paint()..color = color..style = PaintingStyle.stroke..strokeWidth = 6..strokeCap = StrokeCap.round);
  }

  @override
  bool shouldRepaint(_Ring o) => o.pct != pct || o.color != color;
}

// ---------------------------------------------------------------- الحالات الفارغة والانتظار

class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.title, required this.text, this.action, this.onAction, this.icon});
  final String title, text;
  final String? action;
  final VoidCallback? onAction;
  final IconData? icon;
  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Stele(height: 84, color: SanadColors.parchmentDeep),
            const SizedBox(height: 16),
            Text(title, style: T.heading, textAlign: TextAlign.center),
            const SizedBox(height: 6),
            Text(text, style: T.small.copyWith(fontSize: 14), textAlign: TextAlign.center),
            if (action != null) ...[const SizedBox(height: 18), SanadButton(action!, onPressed: onAction, icon: icon, expand: false)],
          ]),
        ),
      );
}

class SteleLoader extends StatelessWidget {
  const SteleLoader({super.key, required this.title, this.subtitle, this.color = SanadColors.basalt, this.textColor = SanadColors.basalt});
  final String title;
  final String? subtitle;
  final Color color, textColor;
  @override
  Widget build(BuildContext context) => Column(mainAxisSize: MainAxisSize.min, children: [
        _PulsingStele(color: color),
        const SizedBox(height: 14),
        const WedgeDots(size: 18),
        const SizedBox(height: 14),
        Text(title, style: T.heading.copyWith(color: textColor), textAlign: TextAlign.center),
        if (subtitle != null) Text(subtitle!, style: T.small.copyWith(color: textColor == SanadColors.basalt ? SanadColors.gray : SanadColors.grayLight), textAlign: TextAlign.center),
      ]);
}

class _PulsingStele extends StatefulWidget {
  const _PulsingStele({required this.color});
  final Color color;
  @override
  State<_PulsingStele> createState() => _PulsingSteleState();
}

class _PulsingSteleState extends State<_PulsingStele> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400))..repeat(reverse: true);
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _c,
        builder: (context, _) => Stele(
          height: 96,
          color: widget.color,
          sun: Color.lerp(SanadColors.gold2, SanadColors.gold, _c.value)!,
        ),
      );
}

/// شاشة نجاح بسيطة (تم الحجز، تم الاسترجاع…)
class SuccessMark extends StatelessWidget {
  const SuccessMark({super.key, this.size = 84});
  final double size;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
        tween: Tween(begin: .6, end: 1),
        duration: const Duration(milliseconds: 450),
        curve: Curves.easeOutBack,
        builder: (context, v, child) => Transform.scale(scale: v, child: child),
        child: Container(
          width: size,
          height: size,
          decoration: const BoxDecoration(color: SanadColors.palmLight, shape: BoxShape.circle),
          child: Icon(Icons.check_rounded, size: size * .55, color: SanadColors.palm),
        ),
      );
}

void comingSoon(BuildContext context, String what) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text('«$what» جاية بالمرحلة الثانية.')));
}
