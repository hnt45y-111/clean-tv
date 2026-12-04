/// تحويل الأرقام للأرقام المشرقية وتنسيق المبالغ بالدينار العراقي.
String ar(Object n) {
  const western = '0123456789';
  const eastern = '٠١٢٣٤٥٦٧٨٩';
  return n.toString().split('').map((c) {
    final i = western.indexOf(c);
    if (i >= 0) return eastern[i];
    if (c == '.') return '٫';
    return c;
  }).join();
}

/// ٢٥٬٠٠٠
String money(int iqd) {
  final s = iqd.toString();
  final b = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) b.write('٬');
    b.write(s[i]);
  }
  return ar(b.toString());
}

String moneyIqd(int iqd) => '${money(iqd)} د.ع';
