/* ================= boot ================= */
load();bookMigrate();
(function(){const t=todayStr();if(S.last!==t){S.streak=S.last===todayStr(-1)?S.streak+1:1;S.last=t}ensureDay();save()})();
loadKeys().then(checkBadges);hud();
