import 'package:material_ui/material_ui.dart';

import '../brand/brand.dart';
import '../theme/colors.dart';
import '../theme/theme.dart';
import 'cases/cases_tab.dart';
import 'chat/chats_tab.dart';
import 'home/home_tab.dart';
import 'profile/profile_tab.dart';
import 'vault/vault_tab.dart';

/// الهيكل الرئيسي: خمس تبويبات. أيقونة «الرئيسية» هي المسلّة.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key, this.initial = 0});
  final int initial;
  static void goTo(BuildContext context, int tab) => context.findAncestorStateOfType<_HomeShellState>()?._go(tab);
  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  late int _i = widget.initial;
  void _go(int i) => setState(() => _i = i);

  static const _tabs = [
    (null, 'الرئيسية'),
    (Icons.folder_outlined, 'قضاياي'),
    (Icons.chat_bubble_outline, 'المحادثات'),
    (Icons.lock_outline, 'الخزنة'),
    (Icons.person_outline, 'حسابي'),
  ];

  @override
  Widget build(BuildContext context) => Scaffold(
        body: IndexedStack(index: _i, children: const [HomeTab(), CasesTab(), ChatsTab(), VaultTab(), ProfileTab()]),
        bottomNavigationBar: Container(
          decoration: const BoxDecoration(color: SanadColors.parchmentLight, border: Border(top: BorderSide(color: SanadColors.parchmentDark))),
          child: SafeArea(
            top: false,
            child: SizedBox(
              height: 64,
              child: Row(children: [
                for (var k = 0; k < _tabs.length; k++)
                  Expanded(
                    child: Semantics(
                      selected: k == _i,
                      button: true,
                      label: _tabs[k].$2,
                      child: InkWell(
                        onTap: () => _go(k),
                        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                          if (_tabs[k].$1 == null)
                            Stele(height: 24, color: k == _i ? SanadColors.basalt : SanadColors.gray, sun: k == _i ? SanadColors.gold : SanadColors.parchmentLight)
                          else
                            Stack(clipBehavior: Clip.none, children: [
                              Icon(_tabs[k].$1, size: 24, color: k == _i ? SanadColors.basalt : SanadColors.gray),
                              if (k == _i)
                                PositionedDirectional(
                                  top: -1,
                                  end: -3,
                                  child: Container(width: 7, height: 7, decoration: const BoxDecoration(color: SanadColors.gold, shape: BoxShape.circle)),
                                ),
                            ]),
                          const SizedBox(height: 3),
                          ExcludeSemantics(
                            child: Text(_tabs[k].$2,
                                style: T.small.copyWith(fontSize: 11, color: k == _i ? SanadColors.basalt : SanadColors.gray, fontWeight: k == _i ? FontWeight.w600 : FontWeight.w400)),
                          ),
                        ]),
                      ),
                    ),
                  ),
              ]),
            ),
          ),
        ),
      );
}
