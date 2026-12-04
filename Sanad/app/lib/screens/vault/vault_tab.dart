import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../data/mock.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';

class VaultTab extends StatefulWidget {
  const VaultTab({super.key});
  @override
  State<VaultTab> createState() => _VaultTabState();
}

class _VaultTabState extends State<VaultTab> {
  bool _unlocked = false;

  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    if (s.biometricLock && !_unlocked) return _locked();
    return Scaffold(
      appBar: SanadHeader(
        title: 'الخزنة',
        subtitle: '${ar(Mock.vaultFolders.fold<int>(0, (a, f) => a + f.$2))} مستند · مشفّرة',
        back: false,
        actions: [
          IconButton(tooltip: 'إضافة', onPressed: () => comingSoon(context, 'رفع مستند'), icon: const Icon(Icons.add, color: SanadColors.parchment)),
          if (s.biometricLock) IconButton(tooltip: 'قفل', onPressed: () => setState(() => _unlocked = false), icon: const Icon(Icons.lock_outline, color: SanadColors.parchment)),
        ],
      ),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 10,
          crossAxisSpacing: 10,
          childAspectRatio: 1.6,
          children: [
            for (final (name, n) in Mock.vaultFolders)
              SCard(
                onTap: () => comingSoon(context, name),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                  const Icon(Icons.folder_outlined, size: 28),
                  Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(name, style: T.bodyStrong), Text('${ar(n)} ملفات', style: T.small)]),
                ]),
              ),
          ],
        ),
        const SizedBox(height: 14),
        const SectionTitle('آخر الملفات'),
        for (final d in Mock.vault)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.description_outlined, color: SanadColors.basalt),
            title: Text(d.name, style: T.bodyStrong),
            subtitle: Text('${d.folder} · ${d.when}', style: T.small),
            trailing: IconButton(tooltip: 'شارك ويا محامي', onPressed: () => comingSoon(context, 'المشاركة المؤقتة'), icon: const Icon(Icons.ios_share, size: 20)),
          ),
        const SizedBox(height: 8),
        const NoteBox('كل مستند ينعرض بعلامة مائية باسمك، والمشاركة ويا المحامي تكون لمدة محددة.', tone: NoteTone.light, icon: Icons.lock_outline),
      ]),
    );
  }

  Widget _locked() => AnnotatedRegion(
        value: SystemUiOverlayStyle.light,
        child: Scaffold(
          backgroundColor: SanadColors.basalt,
          body: CuneiformTexture(
            child: Center(
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                const Icon(Icons.lock_outline, size: 56, color: SanadColors.parchment),
                const SizedBox(height: 12),
                Text('الخزنة مقفولة', style: T.title.copyWith(color: SanadColors.parchment)),
                Text('مستنداتك مشفّرة، وما يشوفها أحد غيرك.', style: T.small.copyWith(color: SanadColors.grayLight)),
                const SizedBox(height: 34),
                Semantics(
                  button: true,
                  label: 'افتح بالبصمة',
                  child: GestureDetector(
                    onTap: () {
                      HapticFeedback.lightImpact();
                      setState(() => _unlocked = true);
                    },
                    child: Container(
                      width: 84,
                      height: 84,
                      decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: SanadColors.gold, width: 2)),
                      child: const Icon(Icons.fingerprint, size: 50, color: SanadColors.gold),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                Text('المس للفتح', style: T.small.copyWith(color: SanadColors.grayLight)),
                const SizedBox(height: 40),
                const SanadMark(width: 28, color: SanadColors.basalt3),
              ]),
            ),
          ),
        ),
      );
}
