import 'package:material_ui/material_ui.dart';

import '../../core/app_state.dart';
import '../../core/format.dart';
import '../../data/mock.dart';
import '../../data/models.dart';
import '../../theme/colors.dart';
import '../../theme/theme.dart';
import '../../widgets/ui.dart';
import 'lawyer_profile.dart';

enum Gender { any, female, male }

class LawyerFilter {
  String? governorate;
  String? specialty;
  Gender gender = Gender.any;
  ConsultType? type;
  int maxPrice = 60000;
  bool availableNow = false;
  int sort = 0; // ٠ الأعلى تقييماً، ١ الأقل سعراً

  List<Lawyer> apply(String q) {
    var out = Mock.lawyers.where((l) {
      if (governorate != null && l.governorate != governorate) return false;
      if (specialty != null && l.specialty != specialty) return false;
      if (gender == Gender.female && !l.female) return false;
      if (gender == Gender.male && l.female) return false;
      if (availableNow && !l.availableNow) return false;
      final p = type == null ? l.fromPrice : l.prices[type]!;
      if (p > maxPrice) return false;
      if (q.isNotEmpty && !(l.name.contains(q) || l.specialty.contains(q) || l.area.contains(q))) return false;
      return true;
    }).toList();
    out.sort((a, b) => sort == 0 ? b.rating.compareTo(a.rating) : a.fromPrice.compareTo(b.fromPrice));
    return out;
  }
}

class LawyersScreen extends StatefulWidget {
  const LawyersScreen({super.key, this.specialty});
  final String? specialty;
  @override
  State<LawyersScreen> createState() => _LawyersScreenState();
}

class _LawyersScreenState extends State<LawyersScreen> {
  final f = LawyerFilter();
  String _q = '';

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    f.governorate ??= AppScope.read(context).governorate;
    f.specialty ??= widget.specialty;
  }

  @override
  Widget build(BuildContext context) {
    final list = f.apply(_q);
    return Scaffold(
      appBar: SanadHeader(title: 'محامين', subtitle: [f.specialty ?? 'كل التخصصات', f.governorate ?? 'كل المحافظات'].join(' · ')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        TextField(
          onChanged: (v) => setState(() => _q = v.trim()),
          decoration: InputDecoration(
            hintText: 'دوّر بالاسم أو التخصص أو المنطقة',
            prefixIcon: const Icon(Icons.search),
            suffixIcon: IconButton(tooltip: 'الفلترة', icon: const Icon(Icons.tune), onPressed: _openFilter),
          ),
        ),
        const SizedBox(height: 12),
        Wrap(spacing: 8, runSpacing: 8, children: [
          Pill('محاميات', selected: f.gender == Gender.female, onTap: () => setState(() => f.gender = f.gender == Gender.female ? Gender.any : Gender.female)),
          Pill('متاح الآن', selected: f.availableNow, onTap: () => setState(() => f.availableNow = !f.availableNow)),
          Pill('الأعلى تقييماً', selected: f.sort == 0, onTap: () => setState(() => f.sort = 0)),
          Pill('الأقل سعراً', selected: f.sort == 1, onTap: () => setState(() => f.sort = 1)),
        ]),
        const SizedBox(height: 14),
        if (list.isEmpty)
          EmptyState(
            title: 'ما لكينا محامي بهالفلترة',
            text: 'جرّب توسّع السعر أو تشيل بعض الفلاتر.',
            action: 'مسح الفلاتر',
            onAction: () => setState(() {
              f.specialty = null;
              f.gender = Gender.any;
              f.availableNow = false;
              f.maxPrice = 60000;
              f.type = null;
            }),
          )
        else
          for (final l in list)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: LawyerCard(l, price: f.type == null ? null : l.prices[f.type], onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => LawyerProfile(lawyer: l)))),
            ),
      ]),
    );
  }

  Future<void> _openFilter() async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (context) => StatefulBuilder(builder: (context, set) {
        void up(VoidCallback fn) {
          set(fn);
          setState(() {});
        }

        final count = f.apply(_q).length;
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Row(children: [
                Expanded(child: Text('الفلترة', style: T.heading)),
                TextButton(
                  onPressed: () => up(() {
                    f.gender = Gender.any;
                    f.type = null;
                    f.maxPrice = 60000;
                    f.availableNow = false;
                    f.specialty = null;
                  }),
                  child: const Text('مسح'),
                ),
              ]),
              DropdownButtonFormField<String?>(
                initialValue: f.governorate,
                decoration: const InputDecoration(labelText: 'المحافظة', prefixIcon: Icon(Icons.place_outlined)),
                items: [const DropdownMenuItem(value: null, child: Text('كل المحافظات')), for (final g in Mock.governorates) DropdownMenuItem(value: g, child: Text(g))],
                onChanged: (v) => up(() => f.governorate = v),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String?>(
                initialValue: f.specialty,
                decoration: const InputDecoration(labelText: 'التخصص / المحكمة', prefixIcon: Icon(Icons.account_balance_outlined)),
                items: [const DropdownMenuItem(value: null, child: Text('كل التخصصات')), for (final g in Mock.specialties) DropdownMenuItem(value: g, child: Text(g))],
                onChanged: (v) => up(() => f.specialty = v),
              ),
              const SizedBox(height: 14),
              Text('جنس المحامي', style: T.label),
              const SizedBox(height: 6),
              SegmentedPick(options: const ['الكل', 'محامية', 'محامي'], value: f.gender.index, onChanged: (i) => up(() => f.gender = Gender.values[i])),
              const SizedBox(height: 14),
              Text('نوع الاستشارة', style: T.label),
              const SizedBox(height: 6),
              Wrap(spacing: 8, children: [
                for (final t in ConsultType.values) Pill(t.label, selected: f.type == t, onTap: () => up(() => f.type = f.type == t ? null : t)),
              ]),
              const SizedBox(height: 14),
              Text('السعر لحد ${moneyIqd(f.maxPrice)}', style: T.label),
              Slider(
                value: f.maxPrice.toDouble(),
                min: 15000,
                max: 60000,
                divisions: 9,
                activeColor: SanadColors.basalt,
                inactiveColor: SanadColors.parchmentDark,
                onChanged: (v) => up(() => f.maxPrice = v.round()),
              ),
              const SizedBox(height: 6),
              SanadButton(count == 0 ? 'ماكو نتائج' : 'اعرض ${ar(count)} ${count == 1 ? 'محامي' : 'محامين'}', onPressed: count == 0 ? null : () => Navigator.pop(context)),
            ]),
          ),
        );
      }),
    );
  }
}
