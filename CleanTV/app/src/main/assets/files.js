/* «مدير الملفات» — one page for the screen (remote, inside the launcher) and the phone app (touch).
   Drawn to the two approved pictures. Talks to window.FS (FsBridge.java): the files of this device, and through it the
   paired devices on the same Wi-Fi (browse, play, send, receive). ES5 only. */
(function () {
  'use strict';
  var PHONE = !!window.__FM_PHONE;
  var R = null;
  function $(sel) { return R ? R.querySelector(sel) : null; }
  function load(k, d) { try { var v = localStorage.getItem('fm.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem('fm.' + k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* ================================================================ words (عربي / English) */
  var TX = {
    ar: { home: 'الرئيسية', int: 'الذاكرة الداخلية', usb: 'فلاشة USB', netftp: 'الشبكة و FTP', net: 'الشبكة', clean: 'المنظّف', set: 'الإعدادات', fav: 'المفضلة', trash: 'سلة المحذوفات',
      storage: 'التخزين', cats: 'الأقسام', recent: 'آخر الملفات', video: 'الفيديوهات', apk: 'تطبيقات APK', image: 'الصور', audio: 'الموسيقى', doc: 'المستندات',
      nfiles: '%d ملف', napps: '%d تطبيق', used: '%a / %b مستخدم', items: '%d عنصر', newFolder: 'مجلد جديد', localNet: 'الشبكة المحلية / FTP', ndev: '%d أجهزة مربوطة', netSub: 'إرسال واستلام',
      empty: 'المجلد فاضي', nothing: 'لا يوجد شيء هنا', noRecent: 'ملفاتك الجديدة تظهر هنا', allTitle: 'اسمح لمدير الملفات يوصل لكل الملفات والفلاشات', allBtn: 'السماح',
      pickImg: 'اختر صورة', pickAny: 'اختر ملفاً', open: 'فتح', openWith: 'فتح بتطبيق آخر', sendTo: 'إرسال إلى جهاز', download: 'تحميل لهذا الجهاز', share: 'مشاركة',
      copy: 'نسخ', move: 'نقل', rename: 'إعادة تسمية', del: 'حذف', favAdd: 'أضف للمفضلة', favDel: 'إزالة من المفضلة', select: 'تحديد', setBg: 'خلّيها خلفية الشاشة', details: 'التفاصيل', install: 'تثبيت',
      paste: 'لصق هنا', cancel: 'إلغاء', done: 'تم', clipN: '%d عناصر للنسخ · افتح المكان واضغط «لصق هنا»', clipM: '%d عناصر للنقل · افتح المكان واضغط «لصق هنا»',
      folderName: 'اسم المجلد', newName: 'الاسم الجديد', search: 'بحث', searchQ: 'عمّ تبحث؟', results: 'نتائج «%s»', sort: 'الترتيب', sName: 'الاسم', sDate: 'الأحدث', sSize: 'الحجم', sType: 'النوع',
      gridV: 'شبكة', listV: 'قائمة', view: 'طريقة العرض', lang: 'اللغة', hidden: 'الملفات المخفية', show: 'تظهر', hide: 'مخفية', devName: 'اسم هذا الجهاز', access: 'الوصول لكل الملفات', allowed: 'مسموح', notAllowed: 'غير مسموح',
      newCode: 'رمز ربط جديد', newCodeQ: 'يجب ربط كل الأجهزة المرتبطة من جديد', about: 'حول', thisDev: 'هذا الجهاز', code: 'رمز الربط', browser: 'من أي متصفح', ftp: 'FTP (للكمبيوتر)', ftpUser: 'المستخدم: أي اسم · كلمة السر: رمز الربط',
      devices: 'الأجهزة', paired: 'مربوط · اضغط للتصفح', tapPair: 'اضغط للربط', addIp: 'إضافة بالعنوان', ipQ: 'عنوان الجهاز (مثل 192.168.1.20)', codeQ: 'رمز الربط الظاهر على الجهاز الآخر', scanQr: 'مسح رمز QR',
      looking: 'يدور على الأجهزة بنفس الواي فاي…', noDev: 'شغّل «مدير الملفات» على الهاتف أو الشاشة الأخرى على الشبكة نفسها', txs: 'التحويلات', sending: 'يرسل', receiving: 'يستلم', ok: 'تم', fail: 'فشل',
      pairOk: 'تم الربط مع %s', pairBad: 'الرمز غلط', unreach: 'الجهاز ما يرد · تأكد إنه بنفس الواي فاي', authLost: 'الربط انتهى · اربط الجهاز من جديد', forget: 'إلغاء الربط',
      scanning: 'يفحص الملفات…', cleanBtn: 'نظّف المحدد', freed: 'تم تنظيف %s', apkOld: 'ملفات APK مثبّتة', tmpF: 'ملفات مؤقتة', emptyD: 'مجلدات فاضية', trashC: 'سلة المحذوفات', cacheC: 'الصور المصغّرة', big: 'ملفات كبيرة',
      freeOf: '%a فاضي من %b', restore: 'استرجاع', delForever: 'حذف نهائي', emptyTrash: 'إفراغ السلة', deletedAt: 'حُذف %s', moved: 'حُذف · يمكن استرجاعه من سلة المحذوفات', deleted: 'حُذف',
      recv: 'وصل «%n» من %f', recvTo: 'المستلمة', sent: 'تم إرسال «%n»', gotIt: 'وصل · %n', cantOpen: 'لا يوجد تطبيق يفتح هذا الملف', installPerm: 'اسمح للتطبيق بتثبيت التطبيقات ثم اضغط مرة أخرى', cantPlay: 'تعذّر التشغيل',
      size: 'الحجم', date: 'التاريخ', place: 'المكان', kind: 'النوع', ver: 'الإصدار', instVer: 'المثبّت', notInst: 'غير مثبّت', copying: 'ينسخ… %p', copied: 'تم النسخ', bgSet: 'صارت خلفية الشاشة', chooseDev: 'إرسال إلى…', noPeers: 'لا يوجد جهاز مرتبط · اربط جهازاً من صفحة الشبكة',
      selN: '%d محدد', all: 'تحديد الكل', back: 'رجوع' },
    en: { home: 'Home', int: 'Internal Storage', usb: 'USB Drive', netftp: 'Network & FTP', net: 'Network', clean: 'Cleaner', set: 'Settings', fav: 'Favorites', trash: 'Trash',
      storage: 'Storage', cats: 'Categories', recent: 'Recent Files', video: 'Videos', apk: 'APK Apps', image: 'Pictures', audio: 'Music', doc: 'Documents',
      nfiles: '%d files', napps: '%d apps', used: '%a / %b used', items: '%d Items', newFolder: 'New Folder', localNet: 'Local Network / FTP', ndev: '%d paired devices', netSub: 'Send & receive',
      empty: 'This folder is empty', nothing: 'Nothing here', noRecent: 'Your new files show up here', allTitle: 'Allow access to all files and USB drives', allBtn: 'Allow',
      pickImg: 'Choose a picture · Back to cancel', pickAny: 'Choose a file · Back to cancel', open: 'Open', openWith: 'Open with…', sendTo: 'Send to device', download: 'Download here', share: 'Share',
      copy: 'Copy', move: 'Move', rename: 'Rename', del: 'Delete', favAdd: 'Add to favorites', favDel: 'Remove from favorites', select: 'Select', setBg: 'Set as wallpaper', details: 'Details', install: 'Install',
      paste: 'Paste here', cancel: 'Cancel', done: 'Done', clipN: '%d items to copy · open a folder and press “Paste here”', clipM: '%d items to move · open a folder and press “Paste here”',
      folderName: 'Folder name', newName: 'New name', search: 'Search', searchQ: 'Search for…', results: 'Results for “%s”', sort: 'Sort', sName: 'Name', sDate: 'Newest', sSize: 'Size', sType: 'Type',
      gridV: 'Grid', listV: 'List', view: 'View', lang: 'Language', hidden: 'Hidden files', show: 'Shown', hide: 'Hidden', devName: 'Device name', access: 'All files access', allowed: 'Allowed', notAllowed: 'Not allowed',
      newCode: 'New pairing code', newCodeQ: 'Every paired device has to pair again', about: 'About', thisDev: 'This device', code: 'Pairing code', browser: 'From any browser', ftp: 'FTP (for computers)', ftpUser: 'User: any name · Password: the pairing code',
      devices: 'Devices', paired: 'Paired · press to browse', tapPair: 'Press to pair', addIp: 'Add by address', ipQ: 'Device address (e.g. 192.168.1.20)', codeQ: 'The pairing code shown on the other device', scanQr: 'Scan QR code',
      looking: 'Looking for devices on this Wi-Fi…', noDev: 'Open File Manager on the phone or the other screen, on the same Wi-Fi', txs: 'Transfers', sending: 'Sending', receiving: 'Receiving', ok: 'Done', fail: 'Failed',
      pairOk: 'Paired with %s', pairBad: 'Wrong code', unreach: 'The device does not answer · is it on the same Wi-Fi?', authLost: 'Pairing ended · pair the device again', forget: 'Unpair',
      scanning: 'Scanning…', cleanBtn: 'Clean selected', freed: '%s cleaned', apkOld: 'Installed APK files', tmpF: 'Temporary files', emptyD: 'Empty folders', trashC: 'Trash', cacheC: 'Thumbnails', big: 'Large files',
      freeOf: '%a free of %b', restore: 'Restore', delForever: 'Delete forever', emptyTrash: 'Empty trash', deletedAt: 'Deleted %s', moved: 'Moved to Trash', deleted: 'Deleted',
      recv: 'Received “%n” from %f', recvTo: 'Received', sent: '“%n” sent', gotIt: 'Received · %n', cantOpen: 'No app can open this file', installPerm: 'Allow installing apps, then press again', cantPlay: 'Could not play',
      size: 'Size', date: 'Date', place: 'Location', kind: 'Type', ver: 'Version', instVer: 'Installed', notInst: 'Not installed', copying: 'Copying… %p', copied: 'Copied', bgSet: 'Wallpaper set', chooseDev: 'Send to…', noPeers: 'No paired device · pair one on the Network page',
      selN: '%d selected', all: 'Select all', back: 'Back' }
  };
  var st = { v: 'home', dev: '', path: '', cat: '', q: '', items: [], lim: 80, sort: load('sort', 'name'), grid: load('grid', 1), hidden: load('hidden', 0), lang: load('lang', 'ar'),
    fk: '', mk: '', z: 'side', pick: null, sel: {}, selOn: false, clip: null, ov: null, hist: [], err: '', busy: false };
  function t(k) { var d = TX[st.lang] || TX.ar; return d[k] != null ? d[k] : (TX.ar[k] != null ? TX.ar[k] : k); }
  function tf(k, o) { var s = t(k); for (var x in o) s = s.split('%' + x).join(o[x]); return s; }
  function num(n) { return String(n); }

  /* ================================================================ icons (24 × 24) */
  function sv(b) { return '<svg viewBox="0 0 24 24">' + b + '</svg>'; }
  var F = 'fill="currentColor"', S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  var FOLDER = 'M2.5 6.6A2.6 2.6 0 0 1 5.1 4h4.6l2.2 2.3h7a2.6 2.6 0 0 1 2.6 2.6v8.5A2.6 2.6 0 0 1 18.9 20H5.1a2.6 2.6 0 0 1-2.6-2.6z';
  var IC = {
    home: sv('<path ' + F + ' d="M12 2.8 1.8 11.6a.9.9 0 0 0 .6 1.6h2.1v7.4c0 .6.4 1 1 1h4.2v-6.2h4.6v6.2h4.2c.6 0 1-.4 1-1v-7.4h2.1a.9.9 0 0 0 .6-1.6z"/>'),
    int: sv('<rect ' + S + ' x="6.2" y="2.4" width="11.6" height="19.2" rx="2.2"/>'),
    sd: sv('<path ' + F + ' d="M8.3 1.5h9.2A2.5 2.5 0 0 1 20 4v16a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 20V5.8z"/><path fill="#1c2738" d="M9 4h1.3v3.6H9zm2.5 0h1.3v3.6h-1.3zm2.5 0h1.3v3.6H14zm2.5 0h1.3v3.6h-1.3z"/>'),
    usb: sv('<path ' + S + ' d="M12 2.5v16.2M12 15.6l-4.3-3.1V9.2M12 13.4l4.3-3.1V7.6"/><path ' + F + ' d="M12 1 9.9 4.2h4.2zM6.2 7.6h3v3h-3zm8.8-1.6a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 0 0-3.2 0zM12 23.2a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z"/>'),
    lan: sv('<path ' + F + ' d="M9 1.8h6v5.6H9zM1.6 16.6h6v5.6h-6zm7.4 0h6v5.6H9zm7.4 0h6v5.6h-6z"/><path ' + S + ' d="M12 7.4v4.8M4.6 16.6v-4.4h14.8v4.4M12 12.2v4.4"/>'),
    lan2: sv('<rect ' + S + ' x="2" y="4" width="14" height="10" rx="1.6"/><path ' + S + ' d="M6 18h6M9 14v4"/><rect ' + S + ' x="17.5" y="8" width="4.5" height="10" rx="1.2"/>'),
    broom: sv('<path ' + F + ' d="m20.6 2.2 1.2 1.2-6.9 6.9-1.2-1.2z"/><path ' + F + ' d="M12.7 9.1 15 11.4c.6.6.6 1.5 0 2.1l-1 1-4.4-4.4 1-1c.6-.6 1.5-.6 2.1 0z"/><path ' + F + ' d="m8.8 11.1 4.2 4.2-1.4 1.6c-1.8 2-4.3 3.6-7.1 4.8l-1.6.6c-.6.2-1.1-.3-.9-.9l.6-1.6c1.2-2.8 2.8-5.3 4.8-7.1z"/>'),
    gear: sv('<path ' + F + ' fill-rule="evenodd" d="M10.4 1.6h3.2l.5 2.9c.7.2 1.4.5 2 .9l2.4-1.7 2.3 2.3-1.7 2.4c.4.6.7 1.3.9 2l2.9.5v3.2l-2.9.5c-.2.7-.5 1.4-.9 2l1.7 2.4-2.3 2.3-2.4-1.7c-.6.4-1.3.7-2 .9l-.5 2.9h-3.2l-.5-2.9c-.7-.2-1.4-.5-2-.9l-2.4 1.7-2.3-2.3 1.7-2.4c-.4-.6-.7-1.3-.9-2l-2.9-.5v-3.2l2.9-.5c.2-.7.5-1.4.9-2L3.4 6l2.3-2.3 2.4 1.7c.6-.4 1.3-.7 2-.9zM12 15.6a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2z"/>'),
    star: sv('<path ' + F + ' d="m12 1.8 3.1 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.4 3.6 1.5-7.1L1.7 9.2l7.2-.8z"/>'),
    wifi: sv('<path ' + S + ' stroke-width="2.2" d="M2.2 8.6a14 14 0 0 1 19.6 0M5.4 12a9.4 9.4 0 0 1 13.2 0M8.6 15.4a4.8 4.8 0 0 1 6.8 0"/><circle ' + F + ' cx="12" cy="19.2" r="1.7"/>'),
    trash: sv('<path ' + F + ' d="M9 1.8h6l.8 1.8H21v2.4H3V3.6h5.2zM4.6 7.2h14.8l-1.1 13.1a2 2 0 0 1-2 1.9H7.7a2 2 0 0 1-2-1.9z"/>'),
    folder: sv('<path ' + F + ' d="' + FOLDER + '"/>'),
    folderDown: sv('<path ' + F + ' d="' + FOLDER + '"/><path fill="none" stroke="#283245" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M12 9.2v6.6M9 13l3 3 3-3"/>'),
    folderImg: sv('<path ' + F + ' d="' + FOLDER + '"/><path fill="#283245" d="m6.4 17.2 3.6-4.6 2.6 3 1.8-2.2 3.2 3.8z"/><circle fill="#283245" cx="15.6" cy="9.8" r="1.5"/>'),
    folderPlus: sv('<path ' + F + ' d="' + FOLDER + '"/><path fill="none" stroke="#283245" stroke-width="2" stroke-linecap="round" d="M12 9.6v6.6M8.7 12.9h6.6"/>'),
    play: sv('<path ' + F + ' d="M6.5 3.6v16.8c0 .7.8 1.2 1.4.8l13-8.4c.6-.4.6-1.2 0-1.6l-13-8.4c-.6-.4-1.4.1-1.4.8z"/>'),
    video: sv('<rect ' + F + ' x="1.5" y="3.5" width="21" height="17" rx="3"/><path fill="#283245" d="M9.4 8.2v7.6l6.2-3.8z"/>'),
    android: sv('<path ' + F + ' d="M6.2 9.4h11.6v8.4c0 .7-.5 1.2-1.2 1.2h-1v2.6a1.4 1.4 0 0 1-2.8 0V19h-1.6v2.6a1.4 1.4 0 0 1-2.8 0V19h-1c-.7 0-1.2-.5-1.2-1.2zM3.6 9.4a1.4 1.4 0 0 1 2.8 0v5.4a1.4 1.4 0 0 1-2.8 0zm14 0a1.4 1.4 0 0 1 2.8 0v5.4a1.4 1.4 0 0 1-2.8 0zM6.3 8.6a5.7 5.7 0 0 1 3.1-4.7L8.3 2.2a.3.3 0 0 1 .5-.3l1.2 1.7a6 6 0 0 1 4 0l1.2-1.7a.3.3 0 0 1 .5.3l-1.1 1.7a5.7 5.7 0 0 1 3.1 4.7z"/><circle fill="#283245" cx="9.6" cy="6.1" r=".8"/><circle fill="#283245" cx="14.4" cy="6.1" r=".8"/>'),
    apkcat: sv('<path ' + F + ' d="M5 2h14v1.6H5zM3.6 4.6h16.8v1.6H3.6zM3 7.4h18a1.4 1.4 0 0 1 1.4 1.4v11.4A1.8 1.8 0 0 1 20.6 22H3.4a1.8 1.8 0 0 1-1.8-1.8V8.8A1.4 1.4 0 0 1 3 7.4z"/><path fill="#283245" d="M7.6 17.6a4.4 4.4 0 0 1 8.8 0zm1.2-5.4.9 1.4M15.2 12.2l-.9 1.4" /><circle fill="' + 'currentColor' + '" cx="10.4" cy="15.9" r=".6"/><circle fill="currentColor" cx="13.6" cy="15.9" r=".6"/>'),
    image: sv('<rect ' + F + ' x="2" y="3" width="20" height="18" rx="2.6"/><path fill="#283245" d="m4.6 18.4 5-6.4 3.6 4.2 2.4-2.8 3.8 5z"/><circle fill="#283245" cx="16" cy="8.4" r="1.9"/>'),
    audio: sv('<path ' + F + ' d="M9 4.3 20.5 2v13.6a3 3 0 1 1-2-2.8V6.2L11 7.7v10.1a3 3 0 1 1-2-2.8z"/>'),
    doc: sv('<path ' + F + ' d="M5.6 1.8h8.6L19.8 7.4v12.8A2 2 0 0 1 17.8 22.2H5.6a2 2 0 0 1-2-2V3.8a2 2 0 0 1 2-2z"/><path fill="#283245" opacity=".55" d="M14 1.8v4.4a1.4 1.4 0 0 0 1.4 1.4h4.4z"/>'),
    zip: sv('<path ' + F + ' d="M5.6 1.8h12.8a2 2 0 0 1 2 2v16.4a2 2 0 0 1-2 2H5.6a2 2 0 0 1-2-2V3.8a2 2 0 0 1 2-2z"/><path fill="#283245" d="M11 2h2v2h-2zm-2 2h2v2H9zm2 2h2v2h-2zm-2 2h2v2H9zm1 3.6h4v5.4h-4z"/>'),
    file: sv('<path ' + F + ' d="M5.6 1.8h8.6L19.8 7.4v12.8A2 2 0 0 1 17.8 22.2H5.6a2 2 0 0 1-2-2V3.8a2 2 0 0 1 2-2z"/><path fill="#283245" opacity=".55" d="M14 1.8v4.4a1.4 1.4 0 0 0 1.4 1.4h4.4z"/>'),
    film: sv('<rect ' + F + ' x="1.5" y="4" width="21" height="16" rx="2"/><path fill="#283245" d="M3.6 6.4h2v2h-2zm0 4.6h2v2h-2zm0 4.6h2v2h-2zm14.8-9.2h2v2h-2zm0 4.6h2v2h-2zm0 4.6h2v2h-2zM8 6.4h8v11.2H8z" opacity=".9"/>'),
    grid: sv('<rect ' + S + ' x="3" y="3" width="7.4" height="7.4" rx="1.6"/><rect ' + S + ' x="13.6" y="3" width="7.4" height="7.4" rx="1.6"/><rect ' + S + ' x="3" y="13.6" width="7.4" height="7.4" rx="1.6"/><rect ' + F + ' x="13.6" y="13.6" width="7.4" height="7.4" rx="1.6"/>'),
    rows: sv('<path ' + S + ' d="M3 5h18M3 12h18M3 19h18"/>'),
    sort: sv('<path ' + S + ' d="M7.5 20V4M3.8 7.7 7.5 4l3.7 3.7M16.5 4v16m-3.7-3.7 3.7 3.7 3.7-3.7"/>'),
    search: sv('<circle ' + S + ' cx="10.5" cy="10.5" r="6.8"/><path ' + S + ' d="m15.6 15.6 5.4 5.4"/>'),
    send: sv('<path ' + S + ' d="M21.5 2.5 10.6 13.4M21.5 2.5 14.8 21.5l-4.2-8.1-8.1-4.2z"/>'),
    copy: sv('<rect ' + S + ' x="8" y="8" width="13" height="13" rx="2.2"/><path ' + S + ' d="M16 8V5.2A2.2 2.2 0 0 0 13.8 3H5.2A2.2 2.2 0 0 0 3 5.2v8.6A2.2 2.2 0 0 0 5.2 16H8"/>'),
    move: sv('<path ' + S + ' d="' + FOLDER + '"/><path ' + S + ' d="M8.5 13h7M12.5 10l3 3-3 3"/>'),
    rename: sv('<path ' + S + ' d="M14.5 4.5 19.5 9.5M4 20l1.2-5.1L16.6 3.5a2.1 2.1 0 0 1 3 0l.9.9a2.1 2.1 0 0 1 0 3L9.1 18.8z"/>'),
    info: sv('<circle ' + S + ' cx="12" cy="12" r="9.5"/><path ' + S + ' d="M12 11v6"/><circle ' + F + ' cx="12" cy="7.6" r="1.2"/>'),
    check: sv('<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/>'),
    tv: sv('<rect ' + S + ' x="2" y="4" width="20" height="13.5" rx="2"/><path ' + S + ' d="M8 21h8"/>'),
    phone: sv('<rect ' + S + ' x="6.5" y="2" width="11" height="20" rx="2.4"/><path ' + S + ' d="M11 18.5h2"/>'),
    qr: sv('<path ' + S + ' d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h3v3h-3zm4 4h3v3h-3zm-4 3h1m6-7h1"/>'),
    globe: sv('<circle ' + S + ' cx="12" cy="12" r="9.5"/><path ' + S + ' d="M2.5 12h19M12 2.5a14.5 14.5 0 0 1 0 19M12 2.5a14.5 14.5 0 0 0 0 19"/>'),
    restore: sv('<path ' + S + ' d="M3.5 12a8.5 8.5 0 1 0 2.5-6M3.5 3.5V8H8"/>'),
    plus: sv('<path ' + S + ' stroke-width="2.2" d="M12 4.5v15M4.5 12h15"/>'),
    dl: sv('<path ' + S + ' d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>'),
    lang: sv('<circle ' + S + ' cx="12" cy="12" r="9.5"/><path ' + S + ' d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5S14.6 18.7 12 21.5C9.4 18.7 8.1 15.5 8.1 12S9.4 5.3 12 2.5z"/>'),
    eye: sv('<path ' + S + ' d="M1.8 12S5.5 5 12 5s10.2 7 10.2 7-3.7 7-10.2 7S1.8 12 1.8 12z"/><circle ' + S + ' cx="12" cy="12" r="3"/>'),
    key: sv('<circle ' + S + ' cx="7.5" cy="15.5" r="4.5"/><path ' + S + ' d="m10.7 12.3 9.8-9.8m-3 3 2.6 2.6m-5.4.2 2.4 2.4"/>'),
    lock: sv('<rect ' + S + ' x="4" y="10.5" width="16" height="11" rx="2"/><path ' + S + ' d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>'),
    x: sv('<path ' + S + ' stroke-width="2.2" d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>'),
    bg: sv('<rect ' + S + ' x="2" y="4" width="20" height="14" rx="2"/><path ' + S + ' d="m5 15 4.5-5 3.5 4 2-2.2L19 15M8 21h8"/>'),
    unlink: sv('<path ' + S + ' d="M9.5 14.5 14.5 9.5M10 6.5l1.6-1.6a4 4 0 0 1 5.6 5.6L15.6 12M14 17.5l-1.6 1.6a4 4 0 0 1-5.6-5.6L8.4 12M3 3l18 18"/>')
  };
  function ic(n) { return IC[n] || IC.file; }
  var CATC = { video: '#8a7cff', apk: '#3ddc84', image: '#ff7a59', audio: '#3cb7f5', doc: '#9b8cff' };
  var CATI = { video: 'video', apk: 'apkcat', image: 'image', audio: 'audio', doc: 'doc' };
  function kindOf(e) { if (e.d) return 'dir'; if (e.k) return e.k; var x = String(e.n).toLowerCase().split('.').pop(); return /^(mp4|mkv|avi|mov|webm|ts|m4v|3gp|flv|wmv|mpg|mpeg)$/.test(x) ? 'video' : /^(mp3|m4a|aac|flac|wav|ogg|opus|wma)$/.test(x) ? 'audio' : /^(jpe?g|png|gif|webp|bmp|heic)$/.test(x) ? 'image' : x === 'apk' ? 'apk' : /^(pdf|docx?|xlsx?|pptx?|txt|rtf|csv|epub)$/.test(x) ? 'doc' : /^(zip|rar|7z|tar|gz)$/.test(x) ? 'zip' : 'file'; }
  function folderIc(n) { var s = String(n).toLowerCase(); return /^(download|downloads|المستلمة|received)$/.test(s) ? 'folderDown' : /^(pictures|dcim|camera|screenshots|photos|صور)$/.test(s) ? 'folderImg' : 'folder'; }

  /* ================================================================ numbers */
  function fsz(b) { if (b == null || isNaN(b)) return ''; var u = ['B', 'KB', 'MB', 'GB', 'TB'], i = 0; b = +b; while (b >= 1024 && i < 4) { b /= 1024; i++; } return '\u2066' + (i === 0 ? b : b >= 100 ? Math.round(b) : (Math.round(b * 10) / 10)) + ' ' + u[i] + '\u2069'; }
  function gb(b, dec) { var g = b / 1e9; return dec ? (Math.round(g * 10) / 10) : (g >= 10 ? Math.round(g) : Math.round(g * 10) / 10); }
  var MON = { ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  function fdate(ms) { if (!ms) return ''; var d = new Date(+ms); return st.lang === 'en' ? MON.en[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() : d.getDate() + ' ' + MON.ar[d.getMonth()] + ' ' + d.getFullYear(); }

  /* ================================================================ talking to Java */
  var cbs = {}, seq = 0, info = {}, peers = [], near = {}, txs = {}, sizes = {};
  window.__fsCb = function (id, o) { var c = cbs[id]; delete cbs[id]; if (c) { try { c(o && o.e != null ? null : o && o.r, o && o.e); } catch (e) { if (window.console) console.error(e); } } };
  function call(m, a, cb) {
    if (!window.FS) { if (window.__FM_DEMO) return window.__FM_DEMO.call(m, a || {}, cb || function () {}); return cb && cb(null, 'nofs'); }
    var id = 'c' + (++seq); cbs[id] = cb || function () {}; window.FS.call(id, m, JSON.stringify(a || {}));
  }
  function dcall(m, a, cb) { if (!st.dev) return call(m, a, cb); call('rcall', { peer: st.dev, m: m, a: a || {} }, function (r, e) { if (e) netErr(e); cb(r, e); }); }
  function netErr(e) { toast(e === 'auth' ? t('authLost') : t('unreach')); }
  function getInfo() { try { info = window.FS ? JSON.parse(window.FS.info()) : (window.__FM_DEMO ? window.__FM_DEMO.info() : {}); } catch (e) { info = {}; } return info; }
  function peerOf(id) { for (var i = 0; i < peers.length; i++) if (peers[i].id === id) return peers[i]; return null; }
  function devBase() { var p = st.dev ? peerOf(st.dev) : null; return p ? { b: 'http://' + p.ip + ':' + (p.port || 8790), k: p.key } : { b: 'http://127.0.0.1:' + (info.port || 8790), k: info.key || '' }; }
  function turl(p, s) { if (window.__FM_DEMO && window.__FM_DEMO.thumb) return window.__FM_DEMO.thumb(p); var d = devBase(); return d.b + '/fs/thumb?s=' + (s || 360) + '&k=' + encodeURIComponent(d.k) + '&p=' + encodeURIComponent(p); }
  function furl(p) { var d = devBase(); return d.b + '/fs/get?k=' + encodeURIComponent(d.k) + '&p=' + encodeURIComponent(p); }
  function refreshPeers(cb) { call('peers', {}, function (r) { peers = r || []; if (cb) cb(); }); }

  /* events from Java: devices found, transfers, files that arrived */
  window.__fsEv = function (kind, o) {
    if (kind === 'near' || kind === 'paired') { near[o.id] = o; if (kind === 'paired') { refreshPeers(function () { if (st.v === 'net' || st.v === 'home') paint(); }); toast(tf('pairOk', { s: o.name })); } else if (st.v === 'net') paint(); }
    else if (kind === 'tx') {
      txs[o.id] = o; txPill();
      if (o.state === 'ok' || o.state === 'err') {
        var w = txWait[o.id]; delete txWait[o.id];
        if (o.state === 'ok') { if (w) w(o); else toast(o.dir === 'up' ? tf('sent', { n: o.n }) : tf('gotIt', { n: o.n })); if (o.dir === 'down' && !st.dev && st.v === 'dir') reload(); }
        else toast(t('fail') + ' · ' + o.n);
      }
      if (st.v === 'net') paintSoon();
    } else if (kind === 'recv') {
      var msg = tf('recv', { n: o.n, f: o.from || '' });
      if (on()) { toast(msg); if (!st.dev && (st.v === 'dir' || st.v === 'home')) reloadSoon(); } else if (window.toastMsg) window.toastMsg('📁 ' + msg);
    } else if (kind === 'copy') { if (on()) toast(tf('copying', { p: o.total ? Math.round(o.done * 100 / o.total) + '%' : '' }), 1500); }
  };
  var txWait = {};

  /* ================================================================ data */
  var D = { roots: [], cats: null, recent: [], scan: null, trash: [] };
  function rootName(r) { return r.kind === 'int' ? t('int') : (r.n && r.n !== 'null' ? (st.v === 'home' && !/usb/i.test(r.n) ? 'USB ' : '') + r.n : t('usb')); }
  function rootOf(p) { var best = null; D.roots.forEach(function (r) { if ((p === r.p || p.indexOf(r.p + '/') === 0) && (!best || r.p.length > best.p.length)) best = r; }); return best; }
  function loadHome(cb) {
    var n = 4, done = function () { if (--n === 0) { paint(); if (cb) cb(); } };
    dcall('roots', {}, function (r) { D.roots = r || []; done(); });
    dcall('cats', {}, function (r) { D.cats = r || {}; done(); });
    dcall('recent', { n: 12 }, function (r) { D.recent = r || []; done(); });
    refreshPeers(done);
  }
  function sortItems(l) {
    var s = st.sort;
    return l.slice().sort(function (a, b) {
      if (!!a.d !== !!b.d) return a.d ? -1 : 1;
      if (s === 'date') return (b.t || 0) - (a.t || 0);
      if (s === 'size') return (b.s || 0) - (a.s || 0) || String(a.n).localeCompare(String(b.n));
      if (s === 'type') { var ka = kindOf(a), kb = kindOf(b); if (ka !== kb) return ka < kb ? -1 : 1; }
      return String(a.n).localeCompare(String(b.n), undefined, { numeric: true, sensitivity: 'base' });
    });
  }

  /* ================================================================ moving around */
  function remember() { st.hist.push({ v: st.v, path: st.path, cat: st.cat, q: st.q, fk: st.fk, dev: st.dev }); if (st.hist.length > 60) st.hist.shift(); }
  function go(path, keepFocus) {
    if (st.v !== 'dir' || st.path !== path) remember();
    st.v = 'dir'; st.path = path; st.lim = 80; st.items = []; st.err = ''; st.busy = true; st.sel = {}; st.selOn = false;
    if (!keepFocus) { st.fk = ''; st.z = 'main'; }
    paint();
    dcall('list', { p: path, h: !!st.hidden }, function (r) {
      if (st.v !== 'dir' || st.path !== path) return;
      st.busy = false; st.err = r && r.err ? r.err : (r ? '' : 'net');
      st.items = sortItems(r && r.items || []); if (!keepFocus && /^tb:|^cr/.test(st.fk)) st.fk = ''; paint(); folderSizes();
    });
  }
  function reload() { if (st.v === 'dir') { var fk = st.fk; st.hist.pop(); remember(); var p = st.path; st.v = ''; go(p, true); st.fk = fk; } else if (st.v === 'home') loadHome(); else if (st.v === 'cat') openCat(st.cat, true); else if (st.v === 'trash') openTrash(true); }
  var rlT = null; function reloadSoon() { clearTimeout(rlT); rlT = setTimeout(reload, 700); }
  function folderSizes() {
    var ps = st.items.filter(function (e) { return e.d && sizes[st.dev + e.p] == null; }).slice(0, 48).map(function (e) { return e.p; });
    if (!ps.length) return;
    var path = st.path;
    dcall('sizes', { ps: ps }, function (r) {
      if (!r) return;
      for (var p in r) sizes[st.dev + p] = r[p][0];
      if (st.v === 'dir' && st.path === path) st.items.forEach(function (e, i) { if (e.d && r[e.p]) { var el = $('[data-k="it' + i + '"] small'); if (el) el.textContent = subOf(e); } });
    });
  }
  function openCat(c, keep) {
    if (!keep) remember();
    st.v = 'cat'; st.cat = c; st.items = []; st.busy = true; st.lim = 80; st.sel = {}; st.selOn = false; if (!keep) { st.fk = ''; st.z = 'main'; }
    paint();
    dcall('catList', { c: c, max: 800 }, function (r) { if (st.v !== 'cat') return; st.busy = false; if (!keep && /^tb:|^cr/.test(st.fk)) st.fk = ''; st.items = st.sort === 'name' ? sortItems(r || []) : (r || []); paint(); });
  }
  function openTrash(keep) {
    if (!keep) remember();
    st.v = 'trash'; st.items = []; st.busy = true; st.sel = {}; if (!keep) { st.fk = ''; st.z = 'main'; }
    paint();
    call('trashList', {}, function (r) { if (st.v !== 'trash') return; st.busy = false; st.items = (r || []).sort(function (a, b) { return b.t - a.t; }); paint(); });
  }
  function openFav() { remember(); st.v = 'fav'; st.items = favs(); st.fk = ''; st.z = 'main'; st.sel = {}; paint(); }
  function openNet() { remember(); st.v = 'net'; st.fk = ''; st.z = 'main'; getInfo(); paint(); refreshPeers(paint); call('near', {}, function (r) { (r || []).forEach(function (o) { near[o.id] = o; }); paint(); }); call('txList', {}, function (r) { (r || []).forEach(function (o) { txs[o.id] = o; }); paint(); }); }
  function openClean() { remember(); st.v = 'clean'; st.fk = ''; st.z = 'main'; D.scan = null; paint(); call('scan', {}, function (r) { D.scan = r || {}; cleanPick = { apk: 1, tmp: 1, empty: 1, cache: 1 }; if (st.v === 'clean') paint(); }); }
  function openSet() { remember(); st.v = 'set'; st.fk = ''; st.z = 'main'; getInfo(); paint(); }
  function openSearch(q) { remember(); st.v = 'search'; st.q = q; st.items = []; st.busy = true; st.fk = ''; st.z = 'main'; paint(); var r0 = rootOf(st.path) || D.roots[0]; dcall('search', { root: r0 ? r0.p : '/', q: q, max: 400 }, function (r) { if (st.v !== 'search') return; st.busy = false; if (/^tb:|^cr/.test(st.fk)) st.fk = ''; st.items = sortItems(r || []); paint(); }); }
  function goHome(dev) {
    var changed = dev !== undefined && dev !== st.dev; if (dev !== undefined) st.dev = dev;
    remember(); st.v = 'home'; st.fk = ''; st.z = changed ? 'main' : 'side'; st.sel = {}; st.selOn = false;
    if (changed) { D.roots = []; D.cats = null; D.recent = []; }
    paint(); loadHome();
  }
  function back() {
    if (st.ov) { closeOv(); return true; }
    if (st.selOn) { st.selOn = false; st.sel = {}; paint(); return true; }
    if (st.v === 'dir') {
      var r = rootOf(st.path);
      if (r && st.path !== r.p) { var up = st.path.slice(0, st.path.lastIndexOf('/')); var was = st.path; st.hist.pop(); st.v = ''; go(up); focusPath(was); return true; }
    }
    var h = st.hist.pop();
    while (h && h.v === st.v && h.path === st.path && h.v !== 'home') h = st.hist.pop();
    if (h) {
      if (h.dev !== st.dev) { st.dev = h.dev; D.roots = []; }
      st.fk = h.fk;
      if (h.v === 'dir') { st.v = ''; st.hist.pop(); go(h.path, true); st.hist.pop(); st.fk = h.fk; return true; }
      if (h.v === 'cat') { openCat(h.cat, true); st.fk = h.fk; return true; }
      if (h.v === 'home') { st.v = 'home'; paint(); loadHome(); return true; }
      if (h.v === 'trash') { openTrash(true); return true; }
      st.v = h.v; paint(); return true;
    }
    if (st.v !== 'home' || st.dev) { st.dev = ''; st.hist = []; st.v = 'home'; st.fk = ''; st.z = 'side'; paint(); loadHome(); return true; }
    if (st.pick) { var pk = st.pick; close(); if (pk.cancel) pk.cancel(); return true; }
    if (!PHONE) { close(); return true; }
    return false;
  }
  function focusPath(p) { var want = p; var tries = 0; (function w() { var i = -1; st.items.forEach(function (e, j) { if (e.p === want) i = j; }); if (i >= 0) { if (i >= st.lim) st.lim = i + 40; st.fk = 'it' + i; paint(); } else if (++tries < 20 && st.busy) setTimeout(w, 100); })(); }

  /* ================================================================ favourites */
  function favs() { return load('favs', []); }
  function isFav(e) { var k = st.dev + '|' + e.p; return favs().some(function (f) { return (f.dev || '') + '|' + f.p === k; }); }
  function toggleFav(e) {
    var l = favs(), k = st.dev + '|' + e.p, had = l.some(function (f) { return (f.dev || '') + '|' + f.p === k; });
    l = had ? l.filter(function (f) { return (f.dev || '') + '|' + f.p !== k; }) : [{ dev: st.dev, p: e.p, n: e.n, d: e.d ? 1 : 0, k: e.k || '', s: e.s, t: e.t, c: e.c }].concat(l).slice(0, 200);
    save('favs', l); toast(had ? t('favDel') : t('favAdd'));
  }

  /* ================================================================ drawing */
  function card(k, a, cls, inner) { return '<div class="fm-card f ' + cls + '" data-k="' + k + '" data-a="' + a + '">' + inner + '</div>'; }
  function sideItems() {
    var l = [], usb = D.roots.filter(function (r) { return r.kind !== 'int'; });
    var cur = st.v === 'home' ? 'home' : st.v === 'dir' || st.v === 'search' ? 'root' : st.v;
    if (PHONE) return [['home', 'home', t('home')], ['int', 'int', t('int')], ['fav', 'star', t('fav')], ['net', 'wifi', t('net')], ['clean', 'broom', t('clean')], ['set', 'gear', t('set')]].map(function (x) { return x.concat([x[0] === cur || (x[0] === 'int' && cur === 'root')]); });
    if (st.v === 'home') {
      l.push(['home', 'home', t('home'), cur === 'home']);
      l.push(['int', 'int', t('int')]);
      if (usb.length) usb.forEach(function (r, i) { l.push(['usb:' + i, 'usb', rootName(r)]); }); else l.push(['usb', 'usb', t('usb')]);
      l.push(['net', 'lan', t('netftp')]); l.push(['clean', 'broom', t('clean')]); l.push(['set', 'gear', t('set')]);
      return l;
    }
    var r = st.v === 'dir' || st.v === 'search' ? rootOf(st.path) : null;
    var dv = st.dev ? peerOf(st.dev) : null;
    l.push(['root', r && r.kind !== 'int' ? 'usb' : 'int', (dv ? dv.name + ' · ' : '') + (r ? rootName(r) : t('int')), cur === 'root']);
    l.push(['fav', 'star', t('fav'), cur === 'fav']); l.push(['net', 'wifi', t('net'), cur === 'net']); l.push(['set', 'gear', t('set'), cur === 'set']); l.push(['trash', 'trash', t('trash'), cur === 'trash']);
    return l;
  }
  function drawSide() {
    var h = '<div class="fm-sl">';
    sideItems().forEach(function (x) { h += '<div class="fm-si f' + (x[3] ? ' cur' : '') + '" data-k="s:' + x[0] + '" data-a="side:' + x[0] + '"><i>' + ic(x[1]) + '</i><span>' + esc(x[2]) + '</span></div>'; });
    h += '</div>';
    if (st.dev) { var p = peerOf(st.dev); if (p) h += '<div class="fm-dev">' + ic(p.kind === 'tv' ? 'tv' : 'phone').replace('<svg', '<svg style="width:26px;height:26px;display:inline-block;vertical-align:middle;margin-inline-end:10px"') + '<b>' + esc(p.name) + '</b></div>'; }
    return h;
  }
  function drawHome() {
    var h = '<div class="fm-scroll">';
    if (!st.dev && window.FS && !info.all) h += '<div class="fm-banner"><i>' + ic('lock') + '</i><span>' + t('allTitle') + '</span><div class="fm-btn pri f" data-k="allow" data-a="allow">' + t('allBtn') + '</div></div>';
    h += '<div class="fm-sec"><div class="fm-h">' + t('storage') + '</div><div class="fm-hs">';
    D.roots.forEach(function (r, i) {
      var pct = r.total ? Math.max(2, Math.round(r.used * 100 / r.total)) : 0, isI = r.kind === 'int';
      h += card('st' + i, 'root:' + i, 'fm-st' + (isI ? ' int' : ''), '<i>' + ic(isI ? 'sd' : 'usb') + '</i><b>' + esc(rootName(r)) + '</b><small>' + (isI ? tf('used', { a: '\u2066' + gb(r.used, 1), b: gb(r.total) + ' GB\u2069' }) : gb(r.total) + ' GB') + '</small><div class="bar"><s style="width:' + pct + '%"></s></div>');
    });
    if (!st.dev) {
      peers.forEach(function (p) { h += card('pd' + p.id, 'dev:' + p.id, 'fm-st', '<i>' + ic(p.kind === 'tv' ? 'tv' : 'phone') + '</i><b>' + esc(p.name) + '</b><small>' + esc(p.ip) + '</small><div class="bar"><s style="width:0"></s></div>'); });
      h += card('stnet', 'side:net', 'fm-st', '<i>' + ic('lan2') + '</i><b>' + t('localNet') + '</b><small>' + (peers.length ? tf('ndev', { d: peers.length }) : t('netSub')) + '</small><div class="bar"><s style="width:0"></s></div>');
    }
    h += '</div></div>';
    var C = D.cats || {};
    h += '<div class="fm-sec"><div class="fm-h">' + t('cats') + '</div><div class="fm-hs">';
    ['video', 'apk', 'image', 'audio', 'doc'].forEach(function (c) {
      var n = C[c] == null ? '…' : C[c];
      h += card('cat' + c, 'cat:' + c, 'fm-cat', '<em style="color:' + CATC[c] + '">' + ic(CATI[c]) + '</em><i>' + ic(CATI[c]) + '</i><b>' + t(c) + '</b><small>' + (C[c] == null ? '…' : tf(c === 'apk' ? 'napps' : 'nfiles', { d: n })) + '</small>');
    });
    h += '</div></div>';
    h += '<div class="fm-sec"><div class="fm-h">' + t('recent') + '</div>';
    if (!D.recent.length) h += '<div class="fm-note">' + t('noRecent') + '</div>';
    else {
      h += '<div class="fm-hs">';
      D.recent.forEach(function (e, i) {
        var k = kindOf(e), th;
        if (k === 'video' || k === 'image') th = '<img loading="lazy" src="' + esc(turl(e.p, 360)) + '" onerror="this.style.display=\'none\'">' + (k === 'video' ? '<span class="fm-play">' + ic('play') + '</span>' : '');
        else if (k === 'apk') th = '<i class="gl">' + ic('android') + '</i><img loading="lazy" style="object-fit:contain;padding:22px" src="' + esc(turl(e.p, 192)) + '" onerror="this.style.display=\'none\'">';
        else th = '<i class="gl" style="color:#cfd6e1">' + ic(k) + '</i>';
        h += '<div class="fm-rec' + (st.pick && !pickOk(e) ? ' dim' : '') + '"><div class="fm-card f' + (k === 'apk' ? '' : '" style="background:#263042') + '" data-k="rc' + i + '" data-a="rec:' + i + '">' + th + '</div><b>' + esc(e.n) + '</b><small>' + fsz(e.s) + '</small></div>';
      });
      h += '</div>';
    }
    h += '</div></div>';
    return h;
  }
  function subOf(e) {
    if (st.v === 'trash') return tf('deletedAt', { s: fdate(e.t) }) + (e.s ? ' • ' + fsz(e.s) : '');
    if (e.d) { var s = sizes[st.dev + e.p]; return tf('items', { d: e.c == null ? 0 : e.c }) + (s != null ? ' • ' + fsz(s) : ''); }
    return fsz(e.s) + (e.t ? ' • ' + fdate(e.t) : '');
  }
  function pickOk(e) { if (!st.pick) return true; if (e.d) return true; return st.pick.kind === 'any' || kindOf(e) === st.pick.kind; }
  function itemHtml(e, i) {
    var k = kindOf(e), cls = 'fm-it' + (st.sel[i] ? ' sel' : '') + (st.pick && !pickOk(e) ? ' dim' : ''), inner;
    var chk = '<span class="chk">' + ic('check') + '</span>';
    if (k === 'dir') inner = '<i class="ico fo">' + ic(folderIc(e.n)) + '</i>';
    else if (k === 'video' || k === 'image') { cls += ' pic'; inner = '<div class="th"><i class="ico">' + ic(k) + '</i><img loading="lazy" src="' + esc(turl(e.p, 400)) + '" onerror="this.style.display=\'none\'">' + (k === 'video' ? '<span class="fm-play">' + ic('play') + '</span><span class="film">' + ic('film') + '</span>' : '') + '</div>'; }
    else if (k === 'apk') { cls += ' pic apk'; inner = '<div class="th"><i class="ico">' + ic('android') + '</i><img loading="lazy" src="' + esc(turl(e.p, 192)) + '" onerror="this.style.display=\'none\'" style="position:relative"></div>'; }
    else inner = '<i class="ico">' + ic(k) + '</i>';
    return card('it' + i, 'it:' + i, cls, chk + inner + '<b>' + esc(e.n) + '</b><small>' + esc(subOf(e)) + '</small>');
  }
  function crumbs() {
    var h = '';
    if (st.v === 'dir') {
      var r = rootOf(st.path);
      if (!r) return '<span>' + esc(st.path) + '</span>';
      var dv = st.dev ? peerOf(st.dev) : null;
      h = (dv ? '<span>' + esc(dv.name) + '</span><em>/</em>' : '') + '<span class="f" data-k="cr0" data-a="cr:' + esc(r.p) + '">' + esc(rootName(r)) + '</span>';
      var rel = st.path.slice(r.p.length).split('/').filter(Boolean), acc = r.p;
      rel.forEach(function (s, i) { acc += '/' + s; h += '<em>/</em><span' + (i < rel.length - 1 ? ' class="f" data-k="cr' + (i + 1) + '" data-a="cr:' + esc(acc) + '"' : '') + '>' + esc(s) + '</span>'; });
      if (!rel.length) h = h.replace(' class="f" data-k="cr0"', ' data-k="cr0"');
      return h;
    }
    var title = st.v === 'cat' ? t(st.cat) : st.v === 'fav' ? t('fav') : st.v === 'trash' ? t('trash') : st.v === 'search' ? tf('results', { s: esc(st.q) }) : '';
    var hd = st.v === 'cat' || st.v === 'search' ? (st.dev && peerOf(st.dev) ? esc(peerOf(st.dev).name) : t('home')) : t('home');
    return '<span class="f" data-k="cr0" data-a="side:home">' + hd + '</span><em>/</em><span>' + title + '</span>';
  }
  function drawList() {
    var h = st.pick ? '<div class="fm-pick">' + (st.pick.kind === 'image' ? t('pickImg') : t('pickAny')) + '</div>' : '';
    h += '<div class="fm-top"><div class="fm-crumb">' + crumbs() + '</div>';
    var nsel = Object.keys(st.sel).length;
    if (st.selOn) {
      h += '<div class="fm-btn" style="pointer-events:none">' + tf('selN', { d: nsel }) + '</div>';
      h += tb('selall', 'check', t('all')) + tb('selsend', 'send', '') + tb('selcopy', 'copy', '') + tb('selmove', 'move', '') + tb('seldel', 'trash', '') + tb('selx', 'x', '');
    } else if (st.v === 'trash') {
      if (st.items.length) h += tb('emptytrash', 'trash', t('emptyTrash'));
    } else {
      if (st.clip && st.v === 'dir') h += tb('paste', 'copy', t('paste'), 'pri');
      if (st.v === 'dir') h += tb('search', 'search', '');
      h += tb('grid', st.grid ? 'grid' : 'rows', '', 'act') + tb('sort', 'sort', '');
      if (st.v === 'dir') h += tb('new', 'folderPlus', t('newFolder'));
    }
    h += '</div><div class="fm-gw"><div class="fm-grid' + (st.grid ? '' : ' rows') + '">';
    if (st.busy && !st.items.length) h += '';
    else if (!st.items.length) h += '<div class="fm-empty" style="width:100%"><i>' + ic(st.v === 'trash' ? 'trash' : st.v === 'fav' ? 'star' : 'folder') + '</i>' + (st.err === 'denied' ? t('allTitle') : st.err === 'net' ? t('unreach') : st.v === 'dir' ? t('empty') : t('nothing')) + (st.err === 'denied' && !st.dev ? '<br><br><span class="fm-btn pri f" data-k="allow" data-a="allow">' + t('allBtn') + '</span>' : '') + '</div>';
    for (var i = 0; i < Math.min(st.items.length, st.lim); i++) h += itemHtml(st.items[i], i);
    h += '</div></div>';
    if (st.clip) h += '<div class="fm-clip">' + tf(st.clip.move ? 'clipM' : 'clipN', { d: st.clip.items.length }) + '</div>';
    return h;
  }
  function tb(id, icn, label, cls) { return '<div class="fm-btn f' + (label ? '' : ' ic') + (cls ? ' ' + cls : '') + '" data-k="tb:' + id + '" data-a="tb:' + id + '"><i>' + ic(icn) + '</i>' + (label ? '<span>' + esc(label) + '</span>' : '') + '</div>'; }
  function drawNet() {
    var me = info, h = '<div class="fm-scroll"><div class="fm-pg">';
    h += '<div class="fm-h">' + t('thisDev') + '</div><div class="fm-me"><div class="fm-card who" style="flex:1"><b>' + esc(me.name || '') + '</b>';
    h += '<p>' + t('code') + '</p><div class="fm-code">' + esc(me.code || '------') + '</div>';
    h += '<p>' + t('browser') + ': <u>http://' + esc(me.ip || '…') + ':' + (me.port || 8790) + '</u><br>' + t('ftp') + ': <u>ftp://' + esc(me.ip || '…') + ':' + (me.ftp || 2121) + '</u><br>' + t('ftpUser') + '</p>';
    h += '<div style="display:flex;gap:18px;margin-top:22px;flex-wrap:wrap">' + tb('rename-me', 'rename', t('devName')) + (PHONE && window.Android && window.Android.scanQr ? tb('scan', 'qr', t('scanQr'), 'pri') : '') + '</div></div>';
    h += '<div class="fm-card fm-qr"><div id="fmQr"></div>QR · ' + t('code') + '</div></div>';
    h += '<div class="fm-sec"><div class="fm-h">' + t('devices') + '</div><div class="fm-row">';
    var seen = {};
    peers.forEach(function (p) { seen[p.id] = 1; var nr = near[p.id]; h += card('dv' + p.id, 'dev:' + p.id, 'fm-dv ok', '<i>' + ic(p.kind === 'tv' ? 'tv' : 'phone') + '</i><b>' + esc(p.name) + '</b><small>' + t('paired') + '<br>' + esc((nr && nr.ip) || p.ip) + '</small>'); });
    for (var id in near) if (!seen[id]) { var n = near[id]; h += card('nv' + id, 'near:' + id, 'fm-dv', '<i>' + ic(n.kind === 'tv' ? 'tv' : 'phone') + '</i><b>' + esc(n.name) + '</b><small>' + t('tapPair') + '<br>' + esc(n.ip) + '</small>'); }
    h += card('addip', 'addip', 'fm-dv', '<i>' + ic('plus') + '</i><b>' + t('addIp') + '</b><small>IP · ' + t('code') + '</small>');
    h += '</div><p class="fm-note">' + (Object.keys(near).length || peers.length ? '' : t('looking') + '<br>') + t('noDev') + '</p></div>';
    var tl = Object.keys(txs).map(function (k) { return txs[k]; }).reverse().slice(0, 12);
    if (tl.length) {
      h += '<div class="fm-sec"><div class="fm-h">' + t('txs') + '</div>';
      tl.forEach(function (x) { var p = x.total ? Math.round(x.done * 100 / x.total) : (x.state === 'ok' ? 100 : 0); h += '<div class="fm-tx' + (x.state === 'err' ? ' err' : '') + '"><i>' + ic(x.dir === 'up' ? 'send' : 'dl') + '</i><span>' + (x.dir === 'up' ? t('sending') : t('receiving')) + ' · ' + esc(x.n) + ' · ' + esc(x.peer || '') + '</span><small>' + (x.state === 'ok' ? t('ok') : x.state === 'err' ? t('fail') : p + '%') + '</small><div class="bar"><s style="width:' + p + '%"></s></div></div>'; });
      h += '</div>';
    }
    return h + '</div></div>';
  }
  var cleanPick = {};
  function drawClean() {
    var h = '<div class="fm-scroll"><div class="fm-pg"><div class="fm-h">' + t('clean') + '</div>';
    var r0 = D.roots.filter(function (r) { return r.kind === 'int'; })[0];
    if (r0) h += '<div class="fm-sum"><span>' + tf('freeOf', { a: fsz(r0.total - r0.used), b: fsz(r0.total) }) + '</span><div class="bar"><s style="width:' + Math.round(r0.used * 100 / (r0.total || 1)) + '%"></s></div></div>';
    if (!D.scan) return h + '<div class="fm-empty"><i>' + ic('broom') + '</i>' + t('scanning') + '</div></div></div>';
    var S2 = D.scan, tot = 0;
    h += '<div class="fm-row">';
    [['apk', 'android', 'apkOld'], ['tmp', 'file', 'tmpF'], ['empty', 'folder', 'emptyD'], ['trash', 'trash', 'trashC'], ['cache', 'image', 'cacheC']].forEach(function (g) {
      var o = S2[g[0]] || {}, n = o.items ? o.items.length : o.c, s = o.s || 0; if (cleanPick[g[0]]) tot += s;
      h += card('cl' + g[0], 'cl:' + g[0], 'fm-cl' + (cleanPick[g[0]] ? ' chk' : ''), '<i>' + ic(g[1]) + '</i><span class="box">' + ic('check') + '</span><span class="sz">' + fsz(s) + '</span><b>' + t(g[2]) + '</b><small>' + (n == null ? '' : tf('nfiles', { d: n })) + '</small>');
    });
    h += '</div><div style="margin-top:30px">' + tb('cleannow', 'broom', t('cleanBtn') + ' · ' + fsz(tot), 'pri') + '</div>';
    var big = (S2.big && S2.big.items) || [];
    if (big.length) {
      st.items = big; h += '<div class="fm-sec"><div class="fm-h">' + t('big') + '</div><div class="fm-grid" style="padding:0">';
      big.forEach(function (e, i) { h += itemHtml(e, i); });
      h += '</div></div>';
    }
    return h + '</div></div>';
  }
  function setRow(id, icn, label, val) { return '<div class="fm-card fm-set f" data-k="set:' + id + '" data-a="set:' + id + '"><i>' + ic(icn) + '</i><span>' + esc(label) + '</span><small>' + esc(val) + '</small></div>'; }
  function drawSet() {
    var h = '<div class="fm-scroll"><div class="fm-pg"><div class="fm-h">' + t('set') + '</div>';
    h += setRow('lang', 'lang', t('lang'), st.lang === 'en' ? 'English' : 'عربي');
    h += setRow('view', st.grid ? 'grid' : 'rows', t('view'), st.grid ? t('gridV') : t('listV'));
    h += setRow('sort', 'sort', t('sort'), t({ name: 'sName', date: 'sDate', size: 'sSize', type: 'sType' }[st.sort]));
    h += setRow('hidden', 'eye', t('hidden'), st.hidden ? t('show') : t('hide'));
    h += setRow('name', 'rename', t('devName'), info.name || '');
    if (window.FS) h += setRow('access', 'lock', t('access'), info.all ? t('allowed') : t('notAllowed'));
    h += setRow('trash', 'trash', t('trash'), '');
    h += setRow('code', 'key', t('newCode'), info.code || '');
    h += '<p class="fm-note">' + t('about') + ' · ' + (st.lang === 'en' ? 'File Manager' : 'مدير الملفات') + ' · ' + esc(info.ip || '') + '</p>';
    return h + '</div></div>';
  }

  /* ---------------- painting and the focus */
  var paintT = null;
  function paintSoon() { clearTimeout(paintT); paintT = setTimeout(paint, 250); }
  function paint() {
    if (!R) return;
    R.setAttribute('data-v', st.v === 'search' ? 'dir' : st.v || 'home');
    R.setAttribute('dir', st.lang === 'en' ? 'ltr' : 'rtl');
    var sc = $('.fm-scroll, .fm-gw'), top = sc ? sc.scrollTop : 0, same = R.getAttribute('data-pv') === st.v + '|' + st.path + '|' + st.cat;
    $('.fm-side').innerHTML = drawSide();
    var v = st.v;
    $('.fm-main').innerHTML = v === 'home' ? drawHome() : v === 'net' ? drawNet() : v === 'clean' ? drawClean() : v === 'set' ? drawSet() : drawList();
    R.setAttribute('data-pv', st.v + '|' + st.path + '|' + st.cat);
    var sc2 = $('.fm-scroll, .fm-gw'); if (sc2 && same) sc2.scrollTop = top;
    if (v === 'net') qrDraw();
    restoreFocus();
  }
  function qrDraw() {
    var q = $('#fmQr'); if (!q || !window.qrcode || !info.ip) return;
    try { var qr = window.qrcode(0, 'M'); qr.addData('cleanfiles://' + info.ip + ':' + (info.port || 8790) + '/' + (info.code || '')); qr.make(); q.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) {}
  }
  function all(scope) { return [].slice.call((scope || R).querySelectorAll('.f')); }
  function curEl() { return st.fk ? R.querySelector('.f[data-k="' + cssq(st.fk) + '"]') : null; }
  function cssq(s) { return String(s).replace(/["\\]/g, '\\$&'); }
  function restoreFocus() {
    if (PHONE) return;
    var ov = $('.fm-ov.on'), el = curEl();
    if (ov && (!el || !ov.contains(el))) el = ov.querySelector('.f');
    if (!el) {
      if (st.z === 'side' || st.v === 'home' && !st.fk) el = $('.fm-si.cur') || $('.fm-si');
      else el = $('.fm-main .fm-grid .f') || $('.fm-main .f') || $('.fm-si.cur');
    }
    if (st.mk) { var m = R.querySelector('.f[data-k="' + cssq(st.mk) + '"]'); if (m && el && el.classList.contains('fm-si')) m.classList.add('mem'); }
    setF(el, true);
  }
  function setF(el, quiet) {
    if (!el) return;
    all().forEach(function (x) { x.classList.remove('on'); if (x.classList.contains('mem') && (!el.classList.contains('fm-si') || x.getAttribute('data-k') !== st.mk)) x.classList.remove('mem'); });
    el.classList.add('on');
    var k = el.getAttribute('data-k');
    if (!el.classList.contains('fm-si') && !el.closest('.fm-ov')) st.mk = k;
    if (el.classList.contains('fm-si') && st.mk) { var m = R.querySelector('.fm-main .f[data-k="' + cssq(st.mk) + '"]'); if (m) m.classList.add('mem'); }
    st.fk = k; st.z = el.classList.contains('fm-si') ? 'side' : 'main';
    show(el);
    if (!quiet && /^it\d+$/.test(k)) { var i = +k.slice(2); if (i > st.lim - 14 && st.items.length > st.lim) { st.lim += 80; paint(); } }
  }
  function show(el) {
    var p = el.parentNode;
    while (p && p !== R) {
      if (p.classList && p.classList.contains('fm-hs')) { var a = el.getBoundingClientRect(), b = p.getBoundingClientRect(); if (a.right > b.right - 30) p.scrollLeft += a.right - b.right + 60; else if (a.left < b.left + 30) p.scrollLeft -= b.left - a.left + 60; }
      if (p.classList && (p.classList.contains('fm-scroll') || p.classList.contains('fm-gw'))) {
        var r = el.getBoundingClientRect(), c = p.getBoundingClientRect(), m = 40;
        if (r.bottom > c.bottom - m) p.scrollTop += r.bottom - c.bottom + m + 20;
        else if (r.top < c.top + m) p.scrollTop -= c.top - r.top + m + (el.classList.contains('fm-it') ? 10 : 70);
        if (p.scrollTop < 140 && r.top - c.top < 400) { var hd = p.querySelector('.fm-sec'); if (hd && el.closest('.fm-sec') === hd) p.scrollTop = 0; }
        break;
      }
      p = p.parentNode;
    }
  }
  function move(dir) {
    var cur = curEl(); var ov = $('.fm-ov.on');
    if (!cur) { restoreFocus(); return; }
    var scope = ov || R, cands = all(scope).filter(function (x) { return x !== cur && x.offsetParent !== null; });
    var inSide = cur.classList.contains('fm-si');
    if (!ov) cands = cands.filter(function (x) { return x.classList.contains('fm-si') === inSide; });
    var a = cur.getBoundingClientRect(), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2, best = null, bd = 1e9;
    cands.forEach(function (x) {
      var b = x.getBoundingClientRect(), bx = (b.left + b.right) / 2, by = (b.top + b.bottom) / 2, d;
      if (dir === 'ArrowUp' && b.bottom <= a.top + 6) d = (a.top - b.bottom) + Math.abs(bx - ax) * 2.2;
      else if (dir === 'ArrowDown' && b.top >= a.bottom - 6) d = (b.top - a.bottom) + Math.abs(bx - ax) * 2.2;
      else if (dir === 'ArrowLeft' && b.right <= a.left + 6) d = (a.left - b.right) + Math.abs(by - ay) * 3;
      else if (dir === 'ArrowRight' && b.left >= a.right - 6) d = (b.left - a.right) + Math.abs(by - ay) * 3;
      if (d != null && d < bd) { bd = d; best = x; }
    });
    var toSide = (dir === 'ArrowLeft') === (st.lang === 'en');
    if (!best && !ov && (dir === 'ArrowLeft' || dir === 'ArrowRight')) {
      if (!inSide && toSide) best = $('.fm-si.cur') || $('.fm-si');
      else if (inSide && !toSide) best = (st.mk && R.querySelector('.fm-main .f[data-k="' + cssq(st.mk) + '"]')) || $('.fm-main .fm-grid .f') || $('.fm-main .f');
    }
    if (!best && !ov && !inSide && dir === 'ArrowUp') best = $('.fm-top .f');
    if (best) setF(best);
  }

  /* ================================================================ doing things */
  function activate(el) {
    if (!el) return;
    var a = el.getAttribute('data-a') || '', i = a.indexOf(':'), w = i < 0 ? a : a.slice(0, i), x = i < 0 ? '' : a.slice(i + 1);
    if (w === 'side') return side(x);
    if (w === 'root') { var r = D.roots[+x]; if (r) go(r.p); return; }
    if (w === 'cat') return openCat(x);
    if (w === 'rec') { var e = D.recent[+x]; if (e) openEntry(e, D.recent.filter(function (y) { return kindOf(y) === kindOf(e); })); return; }
    if (w === 'it') { var it = st.items[+x]; if (!it) return; if (st.selOn) { toggleSel(+x); return; } if (st.v === 'trash') return menu(it, +x); return openEntry(it, st.items, +x); }
    if (w === 'cr') return go(x);
    if (w === 'tb') return tool(x);
    if (w === 'allow') { if (window.FS) window.FS.askAll(); return; }
    if (w === 'dev') return openDev(x);
    if (w === 'near') { var n = near[x]; if (n) askPair(n.ip, n.port); return; }
    if (w === 'addip') return ask(t('addIp'), '', { hint: t('ipQ'), ltr: 1 }, function (ip) { if (!ip) return; ip = ip.trim(); call('probe', { ip: ip }, function (r, e) { if (!r) return toast(t('unreach')); near[r.id] = r; if (r.paired) { refreshPeers(function () { openDev(r.id); }); } else askPair(ip, r.port || 8790); }); });
    if (w === 'cl') { cleanPick[x] = !cleanPick[x]; paint(); return; }
    if (w === 'set') return setAct(x);
    if (w === 'mn') return menuAct(x);
    if (w === 'ask') return askDone(x === 'ok');
  }
  function side(x) {
    if (x === 'home') return goHome(st.v === 'home' ? '' : undefined);
    if (x === 'int') { var r = D.roots.filter(function (y) { return y.kind === 'int'; })[0]; if (st.dev && !PHONE) st.dev = ''; if (!r) { loadHome(function () { var r2 = D.roots[0]; if (r2) go(r2.p); }); return; } return go(r.p); }
    if (x === 'usb') return toast(st.lang === 'en' ? 'No USB drive is connected' : 'ما في فلاشة USB موصولة');
    if (x.indexOf('usb:') === 0) { var u = D.roots.filter(function (y) { return y.kind !== 'int'; })[+x.slice(4)]; if (u) go(u.p); return; }
    if (x === 'root') { var r0 = rootOf(st.path) || D.roots[0]; if (r0) go(r0.p); return; }
    if (x === 'net') return openNet();
    if (x === 'clean') return openClean();
    if (x === 'set') return openSet();
    if (x === 'fav') return openFav();
    if (x === 'trash') return openTrash();
  }
  function openDev(id) {
    refreshPeers(function () {
      var p = peerOf(id); if (!p) return;
      st.dev = id; st.hist = []; st.v = 'home'; st.fk = ''; st.z = 'main'; D.roots = []; D.cats = null; D.recent = []; paint();
      loadHome();
    });
  }
  function askPair(ip, port) {
    ask(t('code'), '', { hint: t('codeQ'), code: 1 }, function (code) {
      if (!code) return;
      call('pair', { ip: ip, port: port || 8790, code: code.trim() }, function (r, e) {
        if (!r) return toast(e && /code|403/.test(e) ? t('pairBad') : t('unreach'));
        toast(tf('pairOk', { s: r.name })); refreshPeers(function () { openDev(r.id); });
      });
    });
  }
  window.__fsQr = function (txt) {
    var m = /^cleanfiles:\/\/([\d.]+):(\d+)\/(\d{6})/.exec(String(txt || ''));
    if (!m) { toast(t('pairBad')); return; }
    call('pair', { ip: m[1], port: +m[2], code: m[3] }, function (r) { if (!r) return toast(t('unreach')); toast(tf('pairOk', { s: r.name })); refreshPeers(function () { openDev(r.id); }); });
  };
  function playable(e) { var k = kindOf(e); return k === 'video' || k === 'audio'; }
  function openEntry(e, list, idx) {
    if (e.d) { if (st.v === 'fav' && (e.dev || '') !== st.dev) { st.dev = e.dev || ''; loadHome(function () { go(e.p); }); return; } return go(e.p); }
    if (st.v === 'fav' && (e.dev || '') !== st.dev) { st.dev = e.dev || ''; refreshPeers(); }
    var k = kindOf(e);
    if (st.pick) { if (!pickOk(e)) return; return pickDone(e); }
    if (k === 'image') { var imgs = (list || [e]).filter(function (y) { return kindOf(y) === 'image'; }); return view(imgs, Math.max(0, imgs.indexOf(e))); }
    if (k === 'video' || k === 'audio') {
      var ms = (list || [e]).filter(function (y) { return kindOf(y) === k; }), i = Math.max(0, ms.indexOf(e));
      var arr = ms.map(function (y) { return { n: y.n, u: st.dev ? furl(y.p) : y.p, img: '' }; });
      var fold = st.v === 'dir' ? st.path.split('/').pop() : t(k);
      var json = JSON.stringify({ vod: 1, list: arr, folders: [{ n: fold, idx: arr.map(function (y, j) { return j; }) }], fold: 0, title: fold });
      if (window.FS && window.FS.play(json, i)) return;
      return toast(t('cantPlay'));
    }
    if (st.dev) return fetchHere([e], k === 'apk' ? function (o) { var f = o.files && o.files[0]; if (f) installApk(f); } : null);
    if (k === 'apk') return installApk(e.p);
    if (window.FS) { var r = window.FS.open(e.p); if (r !== 'ok') toast(t('cantOpen')); }
  }
  function installApk(p) { if (!window.FS) return; var r = window.FS.install(p); if (r === 'perm') toast(t('installPerm'), 5000); else if (r !== 'ok') toast(t('cantOpen')); }
  function fetchHere(items, done) {
    var peer = st.dev;
    call('pull', { peer: peer, items: items.map(function (e) { return { p: e.p, n: e.n, d: e.d ? 1 : 0, s: e.s || 0 }; }), d: '' }, function (r, e) { if (!r) return netErr(e); if (done) txWait[r.id] = done; toast(t('receiving') + ' · ' + r.n); });
  }
  function pickDone(e) {
    var pk = st.pick;
    if (st.dev) { fetchHere([e], function (o) { var f = o.files && o.files[0]; close(); if (f && pk.cb) pk.cb(f, e); }); return; }
    close(); if (pk.cb) pk.cb(e.p, e);
  }
  function toggleSel(i) { if (st.sel[i]) delete st.sel[i]; else st.sel[i] = 1; var el = $('[data-k="it' + i + '"]'); if (el) el.classList.toggle('sel', !!st.sel[i]); var n = Object.keys(st.sel).length; var b = $('.fm-top .fm-btn span'); if (b) paint(); if (!n && st.selOn) { st.selOn = false; paint(); } }
  function selItems() { return Object.keys(st.sel).map(function (i) { return st.items[+i]; }).filter(Boolean); }
  function tool(x) {
    if (x === 'grid') { st.grid = st.grid ? 0 : 1; save('grid', st.grid); return paint(); }
    if (x === 'sort') return sortMenu();
    if (x === 'new') return ask(t('newFolder'), '', { hint: t('folderName') }, function (n) { if (!n) return; dcall('mkdir', { d: st.path, n: n }, function (r) { if (r && r.p) { reload(); setTimeout(function () { focusPath(r.p); }, 300); } }); });
    if (x === 'search') return ask(t('search'), '', { hint: t('searchQ') }, function (q) { if (q && q.trim()) openSearch(q.trim()); });
    if (x === 'paste') return paste();
    if (x === 'emptytrash') return confirmMenu(t('emptyTrash'), t('delForever'), function () { call('trashRestore', { drop: true, ids: [] }, function () { toast(t('deleted')); openTrash(true); }); });
    if (x === 'selall') { st.items.forEach(function (e, i) { st.sel[i] = 1; }); return paint(); }
    if (x === 'selx') { st.selOn = false; st.sel = {}; return paint(); }
    if (x === 'selsend') return sendTo(selItems());
    if (x === 'selcopy' || x === 'selmove') { setClip(selItems(), x === 'selmove'); st.selOn = false; st.sel = {}; return paint(); }
    if (x === 'seldel') return delItems(selItems());
    if (x === 'cleannow') { var g = Object.keys(cleanPick).filter(function (k) { return cleanPick[k]; }); D.scan = null; paint(); return call('clean', { g: g }, function (r) { toast(tf('freed', { s: fsz(r && r.freed || 0) })); call('scan', {}, function (s) { D.scan = s || {}; call('roots', {}, function (rr) { D.roots = rr || D.roots; if (st.v === 'clean') paint(); }); }); }); }
    if (x === 'rename-me') return setAct('name');
    if (x === 'scan') { try { window.Android.scanQr(); } catch (e) {} return; }
  }
  function setClip(items, mv) { st.clip = { dev: st.dev, move: mv, items: items.map(function (e) { return { p: e.p, n: e.n, d: e.d ? 1 : 0, s: e.s || 0 }; }) }; toast(tf(mv ? 'clipM' : 'clipN', { d: items.length }), 3500); }
  function paste() {
    var c = st.clip; if (!c) return; st.clip = null;
    var ps = c.items.map(function (e) { return e.p; });
    if (c.dev === st.dev) return dcall('copy', { ps: ps, d: st.path, move: c.move }, function (r) { toast(t('copied')); reload(); });
    if (!c.dev && st.dev) return call('push', { peer: st.dev, ps: ps, d: st.path }, function (r, e) { if (!r) return netErr(e); txWait[r.id] = function () { toast(tf('sent', { n: r.n })); if (st.v === 'dir') reload(); }; toast(t('sending') + ' · ' + r.n); paint(); });
    if (c.dev && !st.dev) return call('pull', { peer: c.dev, items: c.items, d: st.path }, function (r, e) { if (!r) return netErr(e); toast(t('receiving') + ' · ' + r.n); paint(); });
    toast(t('fail'));
  }
  function delItems(items) {
    if (!items.length) return;
    dcall('del', { ps: items.map(function (e) { return e.p; }), trash: true }, function (r) { toast(st.dev ? t('deleted') : t('moved')); st.selOn = false; st.sel = {}; if (st.v === 'fav') { var ps = items.map(function (e) { return e.p; }); save('favs', favs().filter(function (f) { return ps.indexOf(f.p) < 0; })); st.items = favs(); paint(); } else reload(); });
  }
  function sendTo(items) {
    if (!items.length) return;
    refreshPeers(function () {
      var l = peers.filter(function (p) { return p.id !== st.dev; });
      if (st.dev) l = [{ id: '', name: info.name || t('thisDev'), kind: info.tv ? 'tv' : 'phone' }].concat(l);
      if (!l.length) return toast(t('noPeers'), 4000);
      openOv('<div class="fm-menu"><h3>' + t('chooseDev') + '</h3>' + l.map(function (p, i) { return mi('dv' + i, p.kind === 'tv' ? 'tv' : 'phone', p.name); }).join('') + '</div>', function (id) {
        var p = l[+id.slice(2)]; if (!p) return;
        if (!p.id) return fetchHere(items);
        if (st.dev) return toast(t('fail'));
        call('push', { peer: p.id, ps: items.map(function (e) { return e.p; }), d: '' }, function (r, e) { if (!r) return netErr(e); toast(t('sending') + ' · ' + r.n); });
      });
    });
  }

  /* ---------------- the menus */
  var ovCb = null, ovEntry = null;
  function openOv(html, cb) { var o = $('.fm-ov'); o.innerHTML = html; o.classList.add('on'); ovCb = cb; st.ov = 1; if (!PHONE) setF(o.querySelector('.f')); }
  function closeOv() { var o = $('.fm-ov'); if (!o) return; o.classList.remove('on'); o.innerHTML = ''; st.ov = null; ovCb = null; stopView(); var el = R.querySelector('.fm-main .f[data-k="' + cssq(st.mk) + '"]') || curEl(); if (el && !PHONE) setF(el, true); else restoreFocus(); }
  function mi(id, icn, label, cls) { return '<div class="fm-mi f' + (cls ? ' ' + cls : '') + '" data-k="mn:' + id + '" data-a="mn:' + id + '"><i>' + ic(icn) + '</i><span>' + esc(label) + '</span></div>'; }
  function menuAct(id) { var cb = ovCb; closeOv(); if (cb) cb(id); }
  function menu(e, i) {
    ovEntry = e; var k = kindOf(e), l = [];
    if (st.v === 'trash') { l.push(mi('restore', 'restore', t('restore'))); l.push(mi('forever', 'trash', t('delForever'), 'red')); }
    else {
      if (st.pick && pickOk(e) && !e.d) l.push(mi('pick', 'check', t('done')));
      l.push(mi('open', e.d ? 'folder' : k === 'apk' ? 'android' : k === 'video' || k === 'audio' ? 'play' : 'eye', k === 'apk' && !st.dev ? t('install') : t('open')));
      if (!e.d && !st.dev && k !== 'apk' && window.FS) l.push(mi('with', 'globe', t('openWith')));
      if (!e.d && !st.dev && k === 'image' && !PHONE && window.Android && window.Android.importImage) l.push(mi('bg', 'bg', t('setBg')));
      if (st.dev) l.push(mi('dl', 'dl', t('download'))); else l.push(mi('send', 'send', t('sendTo')));
      if (PHONE && !st.dev && !e.d && window.FS) l.push(mi('share', 'send', t('share')));
      l.push(mi('copy', 'copy', t('copy'))); l.push(mi('move', 'move', t('move')));
      l.push(mi('rename', 'rename', t('rename')));
      l.push(mi('fav', 'star', isFav(e) ? t('favDel') : t('favAdd')));
      if (st.v === 'dir' || st.v === 'cat' || st.v === 'search') l.push(mi('select', 'check', t('select')));
      l.push(mi('details', 'info', t('details')));
      l.push(mi('del', 'trash', t('del'), 'red'));
    }
    openOv('<div class="fm-menu"><h3>' + esc(e.n) + '</h3>' + l.join('') + '</div>', function (id) { entryAct(id, e, i); });
  }
  function entryAct(id, e, i) {
    if (id === 'pick') return pickDone(e);
    if (id === 'open') return st.v === 'trash' ? null : openEntry(e, st.items, i);
    if (id === 'with') { var r = window.FS.open(e.p); if (r !== 'ok') toast(t('cantOpen')); return; }
    if (id === 'bg') { window.Android.importImage(e.p); return; }
    if (id === 'dl') return fetchHere([e]);
    if (id === 'send') return sendTo([e]);
    if (id === 'share') { window.FS.share(JSON.stringify([e.p])); return; }
    if (id === 'copy' || id === 'move') { setClip([e], id === 'move'); return paint(); }
    if (id === 'rename') return ask(t('rename'), e.n, { hint: t('newName'), ltr: 1 }, function (n) { if (!n || n === e.n) return; dcall('rename', { p: e.p, n: n }, function (r) { if (r && r.p) { reload(); setTimeout(function () { focusPath(r.p); }, 300); } else toast(t('fail')); }); });
    if (id === 'fav') { toggleFav(e); if (st.v === 'fav') { st.items = favs(); paint(); } return; }
    if (id === 'select') { st.selOn = true; st.sel = {}; st.sel[i] = 1; return paint(); }
    if (id === 'details') return details(e);
    if (id === 'del') return confirmMenu(e.n, t('del'), function () { delItems([e]); });
    if (id === 'restore') return call('trashRestore', { ids: [e.id] }, function () { toast(t('restore')); openTrash(true); });
    if (id === 'forever') return call('trashRestore', { ids: [e.id], drop: true }, function () { toast(t('deleted')); openTrash(true); });
  }
  function confirmMenu(title, yes, cb) { openOv('<div class="fm-menu"><h3>' + esc(title) + '</h3>' + mi('no', 'x', t('cancel')) + mi('yes', 'trash', yes, 'red') + '</div>', function (id) { if (id === 'yes') cb(); }); }
  function sortMenu() {
    var o = [['name', 'sName'], ['date', 'sDate'], ['size', 'sSize'], ['type', 'sType']];
    openOv('<div class="fm-menu"><h3>' + t('sort') + '</h3>' + o.map(function (x) { return mi(x[0], x[0] === st.sort ? 'check' : 'sort', t(x[1])); }).join('') + '</div>', function (id) { st.sort = id; save('sort', id); st.items = sortItems(st.items); paint(); });
  }
  function details(e) {
    var rows = [[t('place'), e.p], [t('size'), e.d ? subOf(e) : fsz(e.s)], [t('date'), fdate(e.t)], [t('kind'), e.d ? t('folderName') : String(e.n).split('.').pop().toUpperCase()]];
    var show2 = function (extra) { openOv('<div class="fm-menu"><h3>' + esc(e.n) + '</h3><p>' + rows.concat(extra || []).map(function (r) { return '<b style="color:#e9eef6;font-weight:500">' + esc(r[0]) + ':</b> <span dir="auto">' + esc(r[1]) + '</span>'; }).join('<br>') + '</p>' + mi('ok', 'check', t('done')) + '</div>', null); };
    if (kindOf(e) === 'apk') dcall('apkInfo', { p: e.p }, function (r) { show2(r && !r.err ? [['App', r.label + ' (' + r.pkg + ')'], [t('ver'), r.ver], [t('instVer'), r.inst || t('notInst')]] : []); });
    else show2();
  }
  function setAct(x) {
    if (x === 'lang') { st.lang = st.lang === 'en' ? 'ar' : 'en'; save('lang', st.lang); return paint(); }
    if (x === 'view') { st.grid = st.grid ? 0 : 1; save('grid', st.grid); return paint(); }
    if (x === 'sort') return sortMenu();
    if (x === 'hidden') { st.hidden = st.hidden ? 0 : 1; save('hidden', st.hidden); return paint(); }
    if (x === 'access') { if (window.FS) window.FS.askAll(); return; }
    if (x === 'trash') return openTrash();
    if (x === 'name') return ask(t('devName'), info.name || '', {}, function (n) { if (n == null) return; call('setName', { n: n }, function () { getInfo(); paint(); }); });
    if (x === 'code') return confirmMenu(t('newCode'), t('newCodeQ'), function () { call('resetCode', {}, function () { getInfo(); peers = []; paint(); }); });
  }

  /* ---------------- a question with a text box */
  var askCb2 = null;
  function ask(title, val, o, cb) {
    o = o || {};
    openOv('<div class="fm-menu fm-ask"><h3>' + esc(title) + '</h3>' + (o.hint ? '<p>' + esc(o.hint) + '</p>' : '') + '<input class="fm-in' + (o.code ? ' code' : '') + '" type="' + (o.code ? 'tel' : 'text') + '"' + (o.code ? ' maxlength="6" inputmode="numeric"' : '') + (o.ltr ? ' dir="auto"' : '') + ' autocomplete="off" value="' + esc(val || '') + '">' + '<div style="display:flex;gap:16px;margin-top:4px">' + '<div class="fm-mi f" style="flex:1" data-k="ask:ok" data-a="ask:ok"><i>' + ic('check') + '</i><span>' + t('done') + '</span></div><div class="fm-mi f" style="flex:1" data-k="ask:no" data-a="ask:no"><i>' + ic('x') + '</i><span>' + t('cancel') + '</span></div></div></div>', null);
    askCb2 = cb;
    var inp = $('.fm-in');
    if (inp) {
      inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && PHONE) { ev.preventDefault(); askDone(true); } });
      setTimeout(function () { try { inp.focus(); var n = inp.value.length, dot = inp.value.lastIndexOf('.'); inp.setSelectionRange(0, dot > 0 && o.ltr ? dot : n); } catch (e) {} }, 80);
    }
  }
  function askDone(ok) {
    var inp = $('.fm-in'), v = inp ? inp.value : '', cb = askCb2; askCb2 = null;
    try { if (inp) inp.blur(); } catch (e) {}
    closeOv(); if (ok && cb) cb(v); else if (cb) cb(null);
  }
  function typing() { var ae = document.activeElement; return !!(ae && ae.classList && ae.classList.contains('fm-in')); }

  /* ---------------- the picture viewer */
  var vw = null;
  function view(list, i) { vw = { l: list, i: i }; openOv('<div class="fm-view"><img><div class="cap"><b></b><span></span></div></div>', null); vwDraw(); }
  function vwDraw() { if (!vw) return; var e = vw.l[vw.i], o = $('.fm-view'); if (!o || !e) return; o.querySelector('img').src = turl(e.p, 1920); o.querySelector('b').textContent = e.n; o.querySelector('span').textContent = (vw.i + 1) + ' / ' + vw.l.length + (st.pick ? ' · OK = ' + t('done') : ''); }
  function stopView() { vw = null; }
  function vwKey(k) {
    if (k === 'ArrowLeft' || k === 'ArrowRight') { var fw = (k === 'ArrowLeft') === (st.lang !== 'en'); vw.i = (vw.i + (fw ? 1 : -1) + vw.l.length) % vw.l.length; vwDraw(); return; }
    if (k === 'ok') { var e = vw.l[vw.i]; if (st.pick) { closeOv(); return pickDone(e); } closeOv(); return menu(e, st.items.indexOf(e)); }
    if (k === 'back') closeOv();
  }

  /* ---------------- little messages */
  var toT = null;
  function toast(s, ms) { if (!R || !on()) { if (window.toastMsg) window.toastMsg(s); return; } var el = $('.fm-toast'); el.textContent = s; el.classList.add('on'); clearTimeout(toT); toT = setTimeout(function () { el.classList.remove('on'); }, ms || 2600); }
  function txPill() {
    if (!R) return; var run = Object.keys(txs).map(function (k) { return txs[k]; }).filter(function (x) { return x.state === 'run' || x.state === 'wait'; }), el = $('.fm-txp');
    if (!run.length) { el.classList.remove('on'); return; }
    var x = run[0], p = x.total ? Math.round(x.done * 100 / x.total) : 0;
    el.innerHTML = '<i>' + ic(x.dir === 'up' ? 'send' : 'dl') + '</i><span>' + (x.dir === 'up' ? t('sending') : t('receiving')) + ' · ' + esc(x.n) + ' · ' + p + '%</span>'; el.classList.add('on');
  }

  /* ================================================================ keys (the remote) */
  function key(k) {
    if (vw && st.ov) return vwKey(k);
    if (typing()) { if (k === 'ok') return askDone(true); if (k === 'back') return askDone(false); if (k === 'ArrowDown') { try { document.activeElement.blur(); } catch (e) {} setF($('.fm-ov .f')); } return; }
    if (k === 'back') return back();
    if (k === 'long') { var el = curEl(); if (!el || st.ov) return; var a = el.getAttribute('data-a') || ''; if (a.indexOf('it:') === 0) return menu(st.items[+a.slice(3)], +a.slice(3)); if (a.indexOf('rec:') === 0) { var e = D.recent[+a.slice(4)]; return menu(e, -1); } if (a.indexOf('dev:') === 0) return devMenu(a.slice(4)); return activate(el); }
    if (k.indexOf('Arrow') === 0) return move(k);
    if (k === 'ok') return activate(curEl());
    if (k === 'red') { var c = curEl(); if (c && /^it:/.test(c.getAttribute('data-a'))) toggleFav(st.items[+c.getAttribute('data-a').slice(3)]); return; }
    if (k === 'green' || k === 'yellow') { var c2 = curEl(); if (c2 && /^it:/.test(c2.getAttribute('data-a'))) return menu(st.items[+c2.getAttribute('data-a').slice(3)], +c2.getAttribute('data-a').slice(3)); }
  }
  function devMenu(id) {
    var p = peerOf(id); if (!p) return;
    openOv('<div class="fm-menu"><h3>' + esc(p.name) + '</h3>' + mi('open', 'folder', t('open')) + mi('forget', 'unlink', t('forget'), 'red') + '</div>', function (x) { if (x === 'open') openDev(id); else call('forget', { id: id }, function () { refreshPeers(paint); }); });
  }

  /* ================================================================ open / close */
  function build() {
    R = document.getElementById('filesModal');
    if (!R) { R = document.createElement('div'); R.id = 'filesModal'; document.body.appendChild(R); }
    R.className = 'fm' + (PHONE ? ' phone' : ' modal');
    R.innerHTML = '<aside class="fm-side"></aside><main class="fm-main"></main><div class="fm-ov"></div><div class="fm-txp"></div><div class="fm-toast"></div>';
    if (PHONE) {
      var down = null, lt = null, moved = false;
      R.addEventListener('click', function (ev) {
        var el = ev.target.closest('.f'); if (!el || moved) return;
        if (st.ov && !ev.target.closest('.fm-menu') && !ev.target.closest('.fm-view')) { if (askCb2) askDone(false); else closeOv(); return; }
        if (ev.target.closest('.fm-view')) return;
        activate(el);
      });
      R.addEventListener('click', function (ev) { if (st.ov && ev.target.classList.contains('fm-ov')) { if (askCb2) askDone(false); else closeOv(); } if (vw && ev.target.closest('.fm-view')) { var x = ev.clientX / window.innerWidth; if (x < .3) vwKey(st.lang === 'en' ? 'ArrowLeft' : 'ArrowLeft'); else if (x > .7) vwKey('ArrowRight'); else vwKey('ok'); } });
      R.addEventListener('touchstart', function (ev) { moved = false; down = ev.target.closest('.f'); clearTimeout(lt); if (!down) return; lt = setTimeout(function () { var a = down && down.getAttribute('data-a') || ''; moved = true; if (a.indexOf('it:') === 0) { if (st.selOn) toggleSel(+a.slice(3)); else menu(st.items[+a.slice(3)], +a.slice(3)); } else if (a.indexOf('rec:') === 0) menu(D.recent[+a.slice(4)], -1); else if (a.indexOf('dev:') === 0) devMenu(a.slice(4)); }, 520); }, { passive: true });
      R.addEventListener('touchmove', function () { clearTimeout(lt); }, { passive: true });
      R.addEventListener('touchend', function () { clearTimeout(lt); setTimeout(function () { moved = false; }, 60); }, { passive: true });
      R.addEventListener('scroll', function (ev) { var g = ev.target; if (g.classList && g.classList.contains('fm-gw') && g.scrollTop + g.clientHeight > g.scrollHeight - 300 && st.items.length > st.lim) { st.lim += 80; paint(); } }, true);
    }
  }
  function on() { return !!R && (PHONE || R.classList.contains('on')); }
  var prevLayer = 'main';
  function open(o) {
    o = o || {};
    if (!R) build();
    getInfo();
    st.pick = o.pick ? { kind: o.pick, cb: o.onPick, cancel: o.onCancel } : null;
    st.dev = ''; st.hist = []; st.clip = null; st.sel = {}; st.selOn = false;
    if (!PHONE) { prevLayer = window.__getLayer ? window.__getLayer() : 'main'; R.classList.add('on'); if (window.__setLayer) window.__setLayer('files'); }
    if (st.pick && st.pick.kind === 'image') { st.v = 'home'; st.fk = 'catimage'; st.z = 'main'; }
    else { st.v = 'home'; st.fk = ''; st.z = 'side'; }
    paint(); loadHome(function () { if (st.pick && st.pick.kind === 'image' && st.v === 'home') { var el = curEl(); if (el) setF(el); } });
    refreshPeers();
  }
  function close() {
    if (!R) return;
    closeOv(); st.pick = null;
    if (PHONE) return;
    if (window.moClose) moClose(R); else R.classList.remove('on');
    if (window.__setLayer) window.__setLayer(prevLayer && prevLayer !== 'files' ? prevLayer : 'main');
    if ((!prevLayer || prevLayer === 'main') && window.__closeFiles) window.__closeFiles();
  }
  function resume() { if (!on()) return; var was = info.all; getInfo(); if (was !== info.all || st.v === 'home') { if (st.v === 'home') loadHome(); else if (st.v === 'dir') reload(); else paint(); } }

  /* the phone app: files shared from another app (already copied into the app) → choose the device */
  window.__fsShareIn = function (l) { if (!l || !l.length) return; st.dev = ''; sendTo(l); };
  window.Files = { open: open, close: close, key: key, on: on, back: back, resume: resume, typing: typing, _st: st };
  if (PHONE) document.addEventListener('DOMContentLoaded', function () { open(); });
})();
