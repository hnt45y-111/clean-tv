import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../data/demo.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../common/common.dart';

/// محفظة سند: رصيد من بطاقات الشحن، والدفع منه للمحامي (يبقى محجوز لحد ما تخلص الاستشارة).
class WalletScreen extends StatelessWidget {
  const WalletScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    final heldWallet = s.bookings.where((b) => b.status == EscrowStatus.held && b.payment == walletMethod).fold<int>(0, (a, b) => a + b.price);
    return Scaffold(
      appBar: const SanadHeader(title: 'محفظتي', subtitle: 'رصيد سند'),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        DarkCard(
          padding: const EdgeInsets.all(20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Text('الرصيد المتاح', style: T.small.copyWith(color: SanadColors.grayLight)),
              const Spacer(),
              const SanadMark(width: 30, color: SanadColors.parchment),
            ]),
            Text(moneyIqd(s.balance), style: T.number.copyWith(fontSize: 30, color: SanadColors.parchment)),
            const SizedBox(height: 10),
            Row(children: [
              const Icon(Icons.lock_outline, size: 16, color: SanadColors.gold),
              const SizedBox(width: 6),
              Text('محجوز لاستشارات جارية: ${moneyIqd(heldWallet)}', style: T.small.copyWith(color: SanadColors.gold2)),
            ]),
          ]),
        ),
        const SizedBox(height: 12),
        Row(children: [
          Expanded(child: SanadButton('شحن ببطاقة', icon: Icons.add_card, kind: BtnKind.gold, onPressed: () => push(context, const RedeemScreen()))),
          const SizedBox(width: 10),
          Expanded(child: SanadButton('وين أشتريها؟', kind: BtnKind.secondary, onPressed: () => _where(context))),
        ]),
        const SizedBox(height: 14),
        const NoteBox('الرصيد للاستشارات داخل سند بس: ما ينسحب كاش وما يتحوّل لشخص ثاني. وإذا انطبق ضمان سند، المبلغ يرجع لرصيدك.', tone: NoteTone.palm, icon: Icons.verified_user_outlined),
        const SizedBox(height: 14),
        const SectionTitle('شلون يمشي المبلغ'),
        const _Flow(),
        const SizedBox(height: 14),
        const SectionTitle('العمليات'),
        for (final t in s.txs) TxRow(t),
      ]),
    );
  }

  void _where(BuildContext context) => showModalBottomSheet<void>(
        context: context,
        builder: (ctx) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text('وين تشتري بطاقة سند؟', style: T.heading),
              const SizedBox(height: 8),
              for (final (t, d) in Demo.cardShops)
                ListTile(contentPadding: EdgeInsets.zero, leading: const Icon(Icons.storefront_outlined, color: SanadColors.basalt), title: Text(t, style: T.bodyStrong), subtitle: Text(d, style: T.small)),
              Text('الفئات: ١٠٬٠٠٠ · ٢٥٬٠٠٠ · ٥٠٬٠٠٠ د.ع', style: T.small),
            ]),
          ),
        ),
      );
}

class _Flow extends StatelessWidget {
  const _Flow();
  @override
  Widget build(BuildContext context) {
    const steps = [
      (Icons.add_card, 'تشحن', 'تكتب رمز البطاقة'),
      (Icons.lock_outline, 'ينحجز', 'لما تحجز استشارة'),
      (Icons.check_circle_outline, 'يتحرّر', 'للمحامي بعد ما تخلص'),
    ];
    return Row(children: [
      for (var i = 0; i < steps.length; i++) ...[
        Expanded(
          child: SCard(
            padding: const EdgeInsets.all(10),
            child: Column(children: [
              Icon(steps[i].$1, color: i == 1 ? SanadColors.gold : SanadColors.basalt),
              const SizedBox(height: 4),
              Text(steps[i].$2, style: T.bodyStrong.copyWith(fontSize: 13)),
              Text(steps[i].$3, style: T.small.copyWith(fontSize: 11), textAlign: TextAlign.center),
            ]),
          ),
        ),
        if (i < steps.length - 1) const Icon(Icons.chevron_left, color: SanadColors.parchmentDeep),
      ],
    ]);
  }
}

class TxRow extends StatelessWidget {
  const TxRow(this.t, {super.key});
  final WalletTx t;
  @override
  Widget build(BuildContext context) {
    final (icon, col) = switch (t.kind) {
      TxKind.topup => (Icons.add_card, SanadColors.palm),
      TxKind.hold => (Icons.lock_outline, SanadColors.goldInk),
      TxKind.release => (Icons.check_circle_outline, SanadColors.gray),
      TxKind.refund => (Icons.undo, SanadColors.palm),
      TxKind.earning => (Icons.payments_outlined, SanadColors.palm),
      TxKind.withdraw => (Icons.north_east, SanadColors.basalt),
      TxKind.fee => (Icons.percent, SanadColors.gray),
    };
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10),
      decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: SanadColors.parchmentDark))),
      child: Row(children: [
        Icon(icon, color: col),
        const SizedBox(width: 12),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(t.title, style: T.bodyStrong.copyWith(fontSize: 13.5)), Text(t.when, style: T.small.copyWith(fontSize: 11.5))])),
        Text(t.amount == 0 ? '—' : '${t.amount > 0 ? '+' : '−'}${money(t.amount.abs())}', style: T.number.copyWith(fontSize: 14, color: t.amount > 0 ? SanadColors.palm : SanadColors.basalt)),
      ]),
    );
  }
}

/// شحن الرصيد برمز البطاقة.
class RedeemScreen extends StatefulWidget {
  const RedeemScreen({super.key});
  @override
  State<RedeemScreen> createState() => _RedeemScreenState();
}

class _RedeemScreenState extends State<RedeemScreen> {
  final _c = TextEditingController();
  String? _err;
  bool _busy = false;

  Future<void> _go() async {
    setState(() {
      _busy = true;
      _err = null;
    });
    await Future<void>.delayed(const Duration(milliseconds: 900));
    if (!mounted) return;
    final (v, err) = AppScope.read(context).redeem(_c.text);
    if (v == null) {
      HapticFeedback.heavyImpact();
      setState(() {
        _busy = false;
        _err = err;
      });
      return;
    }
    Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => RedeemDone(amount: v)));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const SanadHeader(title: 'شحن ببطاقة'),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          const Center(child: CardArt(width: 290)),
          const SizedBox(height: 18),
          Text('اكتب الرمز اللي تحت الطبقة الفضية', style: T.heading),
          const SizedBox(height: 8),
          TextField(
            controller: _c,
            textDirection: TextDirection.ltr,
            textCapitalization: TextCapitalization.characters,
            style: T.number.copyWith(fontSize: 20, letterSpacing: 2),
            textAlign: TextAlign.center,
            onChanged: (_) => setState(() => _err = null),
            decoration: InputDecoration(hintText: 'SND-0000-0000', errorText: _err),
          ),
          const SizedBox(height: 16),
          _busy ? const Center(child: SteleLoader(title: 'نتأكد من الرمز…')) : SanadButton('اشحن', icon: Icons.add_card, onPressed: _c.text.trim().length >= 8 ? _go : null),
          const SizedBox(height: 16),
          SCard(
            color: SanadColors.gold3,
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('رموز للتجربة (كل رمز يشتغل مرة وحدة)', style: T.label.copyWith(color: SanadColors.goldInk)),
              const SizedBox(height: 4),
              for (final e in Demo.cards.entries)
                InkWell(
                  onTap: () => setState(() {
                    _c.text = e.key;
                    _err = null;
                  }),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(children: [
                      Text(e.key, textDirection: TextDirection.ltr, style: T.bodyStrong.copyWith(fontFamily: 'Kufi')),
                      const Spacer(),
                      Text(moneyIqd(e.value), style: T.small.copyWith(color: SanadColors.goldInk)),
                    ]),
                  ),
                ),
            ]),
          ),
          const SizedBox(height: 10),
          const NoteBox('إذا كتبت الرمز غلط ٥ مرات، الشحن يتوقف ربع ساعة حماية لحسابك.', tone: NoteTone.light, icon: Icons.shield_outlined),
        ]),
      );
}

class RedeemDone extends StatelessWidget {
  const RedeemDone({super.key, required this.amount});
  final int amount;
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    return Scaffold(
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.all(20), children: [
          const SizedBox(height: 40),
          const Center(child: SuccessMark()),
          const SizedBox(height: 14),
          Text('انشحن رصيدك', style: T.title, textAlign: TextAlign.center),
          Text('+${moneyIqd(amount)}', style: T.number.copyWith(fontSize: 28, color: SanadColors.palm), textAlign: TextAlign.center),
          const SizedBox(height: 16),
          InfoRows([('الرصيد الجديد', moneyIqd(s.balance))], boldLast: true),
          const SizedBox(height: 20),
          SanadButton('رجوع للمحفظة', onPressed: () => Navigator.pop(context)),
        ]),
      ),
    );
  }
}

/// شكل بطاقة الشحن بالهوية.
class CardArt extends StatelessWidget {
  const CardArt({super.key, this.width = 280, this.value = '٢٥٬٠٠٠'});
  final double width;
  final String value;
  @override
  Widget build(BuildContext context) => Container(
        width: width,
        height: width / 1.586,
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(color: SanadColors.basalt, borderRadius: BorderRadius.circular(14), boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: .25), blurRadius: 12, offset: const Offset(0, 4))]),
        child: CuneiformTexture(
          child: Stack(children: [
            PositionedDirectional(end: -18, bottom: -24, child: Stele(height: width * .62, color: SanadColors.basalt2, sun: SanadColors.gold)),
            Padding(
              padding: EdgeInsets.all(width * .06),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                SanadLockup(width: width * .3, color: SanadColors.parchment),
                const Spacer(),
                Text('بطاقة شحن', style: T.small.copyWith(color: SanadColors.grayLight)),
                Text('$value د.ع', style: T.number.copyWith(color: SanadColors.gold, fontSize: width * .085)),
                const SizedBox(height: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(gradient: const LinearGradient(colors: [Color(0xFFC9CCD3), Color(0xFF9EA3AE)]), borderRadius: BorderRadius.circular(4)),
                  child: Text('حكّ هنا', style: T.small.copyWith(color: SanadColors.basalt, fontSize: 11)),
                ),
              ]),
            ),
          ]),
        ),
      );
}
