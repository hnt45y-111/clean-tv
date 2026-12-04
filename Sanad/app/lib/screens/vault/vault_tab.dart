import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../brand/brand.dart';
import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../data/demo.dart';
import '../../data/models.dart';
import '../common/common.dart';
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
        subtitle: '${ar(s.vault.length)} مستند · مشفّرة',
        back: false,
        actions: [
          IconButton(tooltip: 'إضافة', onPressed: () => _add(context, s), icon: const Icon(Icons.add, color: SanadColors.parchment)),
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
            for (final name in Demo.folders)
              SCard(
                onTap: () => push(context, _Folder(name: name)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                  const Icon(Icons.folder_outlined, size: 28),
                  Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(name, style: T.bodyStrong), Text('${ar(s.vault.where((d) => d.folder == name).length)} ملفات', style: T.small)]),
                ]),
              ),
          ],
        ),
        const SizedBox(height: 14),
        const SectionTitle('آخر الملفات'),
        for (final d in s.vault.take(5)) DocTile(d),
        const SizedBox(height: 8),
        const NoteBox('كل مستند ينعرض بعلامة مائية باسمك، والمشاركة ويا المحامي تكون لمدة محددة.', tone: NoteTone.light, icon: Icons.lock_outline),
      ]),
    );
  }

  void _add(BuildContext context, AppState s) {
    var folder = 0;
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, set) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text('أضف مستند', style: T.heading),
              const SizedBox(height: 8),
              Wrap(spacing: 8, runSpacing: 8, children: [for (var i = 0; i < Demo.folders.length; i++) Pill(Demo.folders[i], selected: folder == i, onTap: () => set(() => folder = i))]),
              const SizedBox(height: 12),
              for (final (icon, label, img) in const [(Icons.photo_camera_outlined, 'صوّر مستند', true), (Icons.upload_file, 'اختار ملف PDF', false)])
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: SanadButton(label, icon: icon, kind: img ? BtnKind.primary : BtnKind.secondary, onPressed: () {
                    s.addDoc(VaultFile(img ? 'صورة مستند ${ar(s.vault.length + 1)}.jpg' : 'مستند ${ar(s.vault.length + 1)}.pdf', Demo.folders[folder], 'الآن',
                        image: img, pages: img ? const [] : const [DocPage('مستند مرفوع', ['هذا مستند تجريبي انضاف من جهازك.', 'بالنسخة النهائية يبين المستند الحقيقي هنا، مشفّر.'], sub: 'صفحة ١')]));
                    Navigator.pop(ctx);
                    toast(context, 'انحفظ المستند بالخزنة ومشفّر.');
                  }),
                ),
            ]),
          ),
        ),
      ),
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

class _Folder extends StatelessWidget {
  const _Folder({required this.name});
  final String name;
  @override
  Widget build(BuildContext context) {
    final docs = AppScope.of(context).vault.where((d) => d.folder == name).toList();
    return Scaffold(
      appBar: SanadHeader(title: name, subtitle: '${ar(docs.length)} ملفات'),
      body: docs.isEmpty
          ? const EmptyState(title: 'المجلد فاضي', text: 'أضف مستند من زر + بالخزنة.')
          : ListView(padding: const EdgeInsets.all(16), children: [for (final d in docs) DocTile(d)]),
    );
  }
}

class DocTile extends StatelessWidget {
  const DocTile(this.d, {super.key});
  final VaultFile d;
  @override
  Widget build(BuildContext context) => ListTile(
        contentPadding: EdgeInsets.zero,
        leading: Icon(d.image ? Icons.image_outlined : Icons.picture_as_pdf_outlined, color: d.image ? SanadColors.lapis : SanadColors.ember),
        title: Text(d.name, style: T.bodyStrong),
        subtitle: Text('${d.folder} · ${d.when}', style: T.small),
        onTap: () => push(context, DocViewer(file: d)),
        trailing: IconButton(tooltip: 'شارك ويا محامي', onPressed: () => shareSheet(context, d), icon: const Icon(Icons.ios_share, size: 20)),
      );
}
