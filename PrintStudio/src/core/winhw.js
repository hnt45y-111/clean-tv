'use strict';
// تكامل Windows الحقيقي: الطابعات (WMI/PrintManagement) والسكانر (WIA عبر COM).
// تُنفَّذ سكربتات PowerShell بـ -EncodedCommand والمعاملات عبر متغيّر بيئة JSON (لا تركيب أوامر من مدخلات المستخدم).
const { spawn } = require('child_process');

const PRE = `$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false);$A=$null;if($env:PS_ARGS){$A=$env:PS_ARGS|ConvertFrom-Json};`;

const SCRIPTS = {
  printersList: `
$out=@()
try{
  $all=@(Get-CimInstance Win32_Printer)
  $out=@($all|ForEach-Object{[pscustomobject]@{name=[string]$_.Name;driver=[string]$_.DriverName;port=[string]$_.PortName;isDefault=[bool]$_.Default;network=[bool]$_.Network;shared=[bool]$_.Shared;offline=[bool]$_.WorkOffline;status=[int]$_.PrinterStatus;errorState=[int]$_.DetectedErrorState;location=[string]$_.Location}})
}catch{
  $def=''
  try{$def=[string](New-Object -ComObject WScript.Network).EnumPrinterConnections()}catch{}
  $out=@(Get-Printer|ForEach-Object{[pscustomobject]@{name=[string]$_.Name;driver=[string]$_.DriverName;port=[string]$_.PortName;isDefault=$false;network=($_.Type -eq 'Connection');shared=[bool]$_.Shared;offline=($_.PrinterStatus -eq 'Offline');status=3;errorState=2;location=[string]$_.Location}})
}
ConvertTo-Json -InputObject @($out) -Compress -Depth 4`,
  connectedDevices: `
$out=@()
try{
  $out=@(Get-PnpDevice -PresentOnly -ErrorAction Stop|Where-Object{$_.Class -in @('Printer','Image','PrintQueue') -or $_.FriendlyName -match 'Brother|Canon|HP |Epson|Samsung|Xerox|Ricoh|Kyocera|Lexmark|Pantum|Konica|Sharp'}|Where-Object{$_.Class -ne 'PrintQueue'}|ForEach-Object{[pscustomobject]@{name=[string]$_.FriendlyName;class=[string]$_.Class;status=[string]$_.Status;id=[string]$_.InstanceId;manufacturer=[string]$_.Manufacturer}})
}catch{}
ConvertTo-Json -InputObject @($out) -Compress -Depth 4`,
  openSettings: `
$u=[string]$A.uri
if(@('ms-settings:printers','ms-settings:connecteddevices','ms-settings:defaultapps')-notcontains $u){throw 'رابط غير مسموح'}
Start-Process $u
ConvertTo-Json -InputObject ([pscustomobject]@{ok=$true}) -Compress`,
  addPrinterWizard: `
Start-Process -FilePath rundll32.exe -ArgumentList 'printui.dll,PrintUIEntry /il'
ConvertTo-Json -InputObject ([pscustomobject]@{ok=$true}) -Compress`,
  printerJobs: `
$jobs=@(Get-PrintJob -PrinterName $A.name -ErrorAction Stop|ForEach-Object{[pscustomobject]@{id=[int]$_.Id;document=[string]$_.DocumentName;user=[string]$_.UserName;status=[string]$_.JobStatus;pages=[int]$_.TotalPages;size=[long]$_.Size;submitted=[string]$_.SubmittedTime}})
ConvertTo-Json -InputObject $jobs -Compress -Depth 4`,
  printerCancelJob: `
Remove-PrintJob -PrinterName $A.name -ID ([int]$A.id) -ErrorAction Stop
ConvertTo-Json -InputObject ([pscustomobject]@{ok=$true}) -Compress`,
  printUi: `
$n=[string]$A.name
if($n.Contains('"')){throw 'اسم طابعة غير صالح'}
$mode=[string]$A.mode
if(@('/o','/e')-notcontains $mode){throw 'وضع غير صالح'}
Start-Process -FilePath rundll32.exe -ArgumentList ('printui.dll,PrintUIEntry '+$mode+' /n"'+$n+'"')
ConvertTo-Json -InputObject ([pscustomobject]@{ok=$true}) -Compress`,
  scannersList: `
$out=@()
try{$dm=New-Object -ComObject WIA.DeviceManager}catch{throw 'WIA_UNAVAILABLE'}
foreach($d in $dm.DeviceInfos){
  if($d.Type -ne 1){continue}
  $name='';$ready=$false;$err=''
  try{$name=[string]$d.Properties.Item('Name').Value}catch{}
  try{$dev=$d.Connect();$ready=$true}catch{$err=[string]$_.Exception.HResult}
  $out+=[pscustomobject]@{id=[string]$d.DeviceID;name=$name;ready=$ready;error=$err}
}
ConvertTo-Json -InputObject @($out) -Compress -Depth 4`,
  scan: `
function P($n,$t){Write-Output ('@@P|'+$n+'|'+$t)}
function SetProp($o,$id,$val){foreach($p in $o.Properties){if($p.PropertyID -eq $id){try{$p.Value=[int]$val}catch{};return}}}
function MaxOf($o,$id){foreach($p in $o.Properties){if($p.PropertyID -eq $id){try{return [int]$p.SubTypeMax}catch{return 0}}};return 0}
function SaveAsPng($img,$dest){
  # السكانر قد يعيد BMP/TIFF/JPEG مهما طُلب؛ نحفظ الصيغة الأصلية ثم نحوّلها إلى PNG عبر System.Drawing
  $ext='bmp';try{if($img.FileExtension){$ext=[string]$img.FileExtension}}catch{}
  $raw=$dest+'.raw.'+$ext;if(Test-Path $raw){Remove-Item $raw -Force}
  $img.SaveFile($raw)
  Add-Type -AssemblyName System.Drawing
  $bmp=[System.Drawing.Image]::FromFile($raw)
  try{if(Test-Path $dest){Remove-Item $dest -Force};$bmp.Save($dest,[System.Drawing.Imaging.ImageFormat]::Png)}finally{$bmp.Dispose();Remove-Item $raw -Force -ErrorAction SilentlyContinue}
}
P 3 'الاتصال بالسكانر'
$dm=New-Object -ComObject WIA.DeviceManager
$info=$null;foreach($d in $dm.DeviceInfos){if($d.Type -eq 1 -and $d.DeviceID -eq $A.id){$info=$d}}
if(-not $info){throw 'SCANNER_NOT_FOUND'}
$dev=$info.Connect()
$item=$dev.Items.Item(1)
P 12 'ضبط الدقة والألوان'
$intent=@{color=1;gray=2;bw=4}[[string]$A.color]
SetProp $item 6146 $intent
SetProp $item 6147 $A.dpi
SetProp $item 6148 $A.dpi
SetProp $item 6149 0
SetProp $item 6150 0
$wpx=[int]([double]$A.widthIn*[int]$A.dpi);$hpx=[int]([double]$A.heightIn*[int]$A.dpi)
$mw=MaxOf $item 6151;$mh=MaxOf $item 6152
if($mw -gt 0 -and $wpx -gt $mw){$wpx=$mw};if($mh -gt 0 -and $hpx -gt $mh){$hpx=$mh}
SetProp $item 6151 $wpx
SetProp $item 6152 $hpx
$bmpFmt='{B96B3CAB-0728-11D3-9D7B-0000F81EF32E}'
$files=@()
if($A.source -eq 'feeder'){
  foreach($p in $dev.Properties){if($p.PropertyID -eq 3088){try{$p.Value=1}catch{}}}
  $i=0
  while($true){
    P 20 ('مسح الصفحة '+($i+1))
    try{$img=$item.Transfer($bmpFmt)}catch{if($_.Exception.HResult -eq -2145320957){break}else{throw}}
    $i++;$f=([string]$A.outBase)+'-'+$i+'.png';SaveAsPng $img $f;$files+=$f
    if($i -ge 500){break}
  }
}else{
  P 20 'جارٍ المسح'
  try{$img=$item.Transfer($bmpFmt)}catch{$img=$item.Transfer()}
  P 88 'معالجة الصورة'
  $f=[string]$A.outBase+'.png';SaveAsPng $img $f;$files+=$f
}
P 96 'اكتمل المسح'
ConvertTo-Json -InputObject ([pscustomobject]@{files=@($files)}) -Compress`,
};

const PRINTER_STATUS = { 1: 'غير محدد', 2: 'غير معروفة', 3: 'جاهزة', 4: 'تطبع الآن', 5: 'قيد التهيئة', 6: 'متوقفة', 7: 'غير متصلة' };
const PRINTER_ERROR = { 3: 'الورق على وشك النفاد', 4: 'لا يوجد ورق', 5: 'الحبر/التونر على وشك النفاد', 6: 'لا يوجد حبر/تونر', 7: 'باب الطابعة مفتوح', 8: 'انحشار ورق', 9: 'غير متصلة', 10: 'تحتاج إلى صيانة', 11: 'حاوية الإخراج ممتلئة' };
const WIA_ERRORS = {
  '80210001': 'خطأ غير معروف من السكانر', '80210002': 'انحشار ورق في السكانر', '80210003': 'لا توجد أوراق في المغذّي', '80210004': 'مشكلة في الورق',
  '80210005': 'السكانر غير متصل أو مغلق', '80210006': 'السكانر مشغول، حاول بعد قليل', '80210007': 'السكانر قيد التسخين، انتظر لحظات', '80210008': 'يحتاج السكانر إلى تدخّل المستخدم',
  '8021000A': 'تعذّر الاتصال بالسكانر — تحقق من الكابل والتشغيل', '8021000C': 'إعداد غير مدعوم من هذا السكانر (جرّب دقة/حجماً آخر)', '8021000D': 'السكانر مقفول من برنامج آخر',
  '8021000E': 'خطأ في تعريف السكانر', '80210015': 'لم يُعثر على سكانر متصل', '80210016': 'غطاء السكانر مفتوح', '80210017': 'مصباح السكانر مطفأ',
};

/** يستخرج JSON من مخرجات PowerShell رغم BOM أو أسطر تحذير/تقدّم قبله. */
function extractJson(raw) {
  const t = String(raw || '').replace(/^\uFEFF/, '').replace(/#< CLIXML[\s\S]*?<\/Objs>/g, '').trim(); if (!t) return '';
  const a = t.search(/[\[{]/); if (a < 0) return '';
  const open = t[a], close = open === '[' ? ']' : '}', b = t.lastIndexOf(close); return b > a ? t.slice(a, b + 1) : '';
}

function mapWiaError(msg) {
  const s = String(msg || '');
  if (/WIA_UNAVAILABLE/.test(s)) return 'خدمة WIA غير متاحة على هذا الجهاز';
  if (/SCANNER_NOT_FOUND/.test(s)) return 'السكانر المحدد لم يعد متصلاً';
  const m = s.match(/0x?(8021[0-9A-Fa-f]{4})/) ; if (m && WIA_ERRORS[m[1].toUpperCase()]) return WIA_ERRORS[m[1].toUpperCase()];
  const n = s.match(/-?2145\d{6}/); if (n) { const h = ((parseInt(n[0], 10) >>> 0).toString(16)).toUpperCase(); if (WIA_ERRORS[h]) return WIA_ERRORS[h]; }
  return 'فشل المسح: ' + s.split('\n')[0].slice(0, 200);
}

function decodePrinter(p) {
  const err = PRINTER_ERROR[p.errorState] || '';
  let state = 'ready', text = PRINTER_STATUS[p.status] || 'غير معروفة';
  if (p.offline || p.status === 7 || p.errorState === 9) { state = 'offline'; text = 'غير متصلة'; }
  else if (err && p.errorState >= 4 && p.errorState !== 5) { state = 'error'; text = err; }
  else if (p.status === 4) state = 'busy';
  else if (p.status === 6) { state = 'error'; text = 'متوقفة'; }
  return { ...p, state, statusText: text, warning: err && state !== 'error' && state !== 'offline' ? err : '' };
}

class WinHW {
  constructor({ platform = process.platform, run } = {}) { this.platform = platform; this._run = run || this._exec.bind(this); }
  _exec(script, args, timeout, onLine) {
    return new Promise((resolve, reject) => {
      const enc = Buffer.from(PRE + script, 'utf16le').toString('base64');
      const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc],
        { windowsHide: true, env: { ...process.env, PS_ARGS: args ? JSON.stringify(args) : '' } });
      let out = '', err = '', buf = '', done = false;
      const timer = setTimeout(() => { if (!done) { done = true; try { child.kill(); } catch {} reject(new Error('انتهت مهلة الأمر (الجهاز لا يستجيب)')); } }, timeout);
      child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
      child.stdout.on('data', (d) => { out += d; buf += d; let k; while ((k = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, k).replace(/\r$/, '').replace(/^﻿/, ''); buf = buf.slice(k + 1); if (onLine && line.startsWith('@@P|')) { const [, n, t] = line.split('|'); try { onLine({ pct: +n, text: t }); } catch {} } } });
      child.stderr.on('data', (d) => { err += d; });
      child.on('error', (e) => { if (!done) { done = true; clearTimeout(timer); reject(e); } });
      child.on('close', (code) => { if (done) return; done = true; clearTimeout(timer); if (code !== 0) { const e = new Error((err || 'خطأ PowerShell').trim()); e.code = code; return reject(e); } resolve(out); });
    });
  }
  _win() { if (this.platform !== 'win32') { const e = new Error('هذه الميزة تعمل على Windows فقط'); e.unsupported = true; throw e; } }
  async _json(name, args, timeout = 30000, onLine) {
    this._win(); const out = extractJson(await this._run(SCRIPTS[name], args, timeout, onLine));
    return out ? JSON.parse(out) : null;
  }
  async listPrinters() { const r = await this._json('printersList'); return (Array.isArray(r) ? r : r ? [r] : []).map(decodePrinter); }
  async connectedDevices() { const r = await this._json('connectedDevices', null, 30000); return Array.isArray(r) ? r : r ? [r] : []; }
  async openSettings(uri) { return this._json('openSettings', { uri }); }
  async addPrinterWizard() { return this._json('addPrinterWizard'); }
  async printerJobs(name) { const r = await this._json('printerJobs', { name }); return Array.isArray(r) ? r : r ? [r] : []; }
  async cancelJob(name, id) { return this._json('printerCancelJob', { name, id }); }
  async openQueue(name) { return this._json('printUi', { name, mode: '/o' }); }
  async openProperties(name) { return this._json('printUi', { name, mode: '/e' }); }
  async listScanners() {
    try { const r = await this._json('scannersList', null, 45000); return (Array.isArray(r) ? r : r ? [r] : []).map((s) => ({ ...s, errorText: s.error ? mapWiaError(s.error) : '' })); }
    catch (e) { if (e.unsupported) throw e; throw new Error(mapWiaError(e.message)); }
  }
  /** يمسح صفحة واحدة (أو كل المغذّي) ويعيد قائمة ملفات PNG. onProgress({pct,text}) من 0 إلى 100. */
  async scan({ id, dpi = 300, color = 'color', widthIn = 8.27, heightIn = 11.69, source = 'flatbed', outBase, onProgress }) {
    const emit = (pct, text) => { if (onProgress) try { onProgress({ pct: Math.max(0, Math.min(100, Math.round(pct))), text }); } catch {} };
    // السكانر لا يرسل نسبة تقدم أثناء المسح نفسه؛ نقدّرها من حجم الصورة (دقة × مساحة) حتى يصل الجهاز لمرحلة التالي.
    const est = 4 + (widthIn * heightIn * dpi * dpi) / 2.5e6; let stage = 3, label = 'جارٍ التحضير'; const t0 = Date.now(); emit(1, label);
    const tick = setInterval(() => { if (stage >= 20 && stage < 85) { const t = (Date.now() - t0) / 1000; emit(Math.max(stage, 20 + 65 * (1 - Math.exp(-t / (est / 2.2)))), label); } }, 400);
    try {
      const r = await this._json('scan', { id, dpi, color, widthIn, heightIn, source, outBase }, 300000, (l) => { stage = l.pct; label = l.text; emit(l.pct, l.text); });
      emit(100, 'تم المسح'); return r.files || [];
    } catch (e) { if (e.unsupported) throw e; throw new Error(mapWiaError(e.message)); } finally { clearInterval(tick); }
  }
}
module.exports = { WinHW, decodePrinter, mapWiaError, extractJson, SCRIPTS };
