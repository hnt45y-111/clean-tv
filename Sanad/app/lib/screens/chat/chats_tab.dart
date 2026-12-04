import 'package:material_ui/material_ui.dart';

import '../../core/app_state.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import '../lawyers/lawyers_screen.dart';
import 'chat_screen.dart';

class ChatsTab extends StatelessWidget {
  const ChatsTab({super.key});
  @override
  Widget build(BuildContext context) {
    final s = AppScope.of(context);
    return Scaffold(
      appBar: const SanadHeader(title: 'المحادثات', back: false),
      body: s.bookings.isEmpty
          ? EmptyState(
              title: 'ما عندك محادثات بعد',
              text: 'اختار محامي موثّق وابدي استشارة بسعر ثابت.',
              action: 'دوّر على محامي',
              icon: Icons.search,
              onAction: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const LawyersScreen())),
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: s.bookings.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (context, i) {
                final b = s.bookings[i];
                final last = (s.chats[b.id] ?? []).lastOrNull;
                final (label, bg, fg) = switch (b.status) {
                  EscrowStatus.held => ('محجوز', SanadColors.gold3, SanadColors.goldInk),
                  EscrowStatus.released => ('تحرّر', SanadColors.palmLight, SanadColors.palm),
                  EscrowStatus.refunded => ('مسترجع', SanadColors.parchmentDark, SanadColors.basalt),
                };
                return SCard(
                  onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ChatScreen(booking: b))),
                  child: Row(children: [
                    LawyerAvatar(b.lawyer, width: 44),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [Expanded(child: Text(b.lawyer.name, style: T.bodyStrong)), Badge2(label, bg: bg, fg: fg)]),
                        Text(last == null ? 'استشارة ${b.type.label}' : (last.kind == MsgKind.voice ? 'رسالة صوتية' : last.text), style: T.small, maxLines: 1, overflow: TextOverflow.ellipsis),
                      ]),
                    ),
                  ]),
                );
              },
            ),
    );
  }
}
