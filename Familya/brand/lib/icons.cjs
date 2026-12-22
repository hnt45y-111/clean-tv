// Feature icons: 24 × 24 grid, stroke = 2, round ends (same language as the roof and the shield)
const I={
 screen:['وقت الشاشة','<rect x="5.5" y="2.5" width="13" height="19" rx="3.4"/><path d="M12 8.4V12.4L14.6 14.2"/>'],
 sleep:['وقت النوم والدراسة','<path d="M20.3 14.3A8.6 8.6 0 1 1 9.7 3.7A6.9 6.9 0 0 0 20.3 14.3Z"/>'],
 apps:['منع التطبيقات','<rect x="3.2" y="3.2" width="7.4" height="7.4" rx="2.3"/><rect x="13.4" y="3.2" width="7.4" height="7.4" rx="2.3"/><rect x="3.2" y="13.4" width="7.4" height="7.4" rx="2.3"/><path d="M14.4 14.4L19.8 19.8M19.8 14.4L14.4 19.8"/>'],
 approve:['الموافقة على التنزيل','<path d="M7.6 9.2L11 12.6L17 5.4"/><path d="M3.5 14.8V17A3.5 3.5 0 0 0 7 20.5H17A3.5 3.5 0 0 0 20.5 17V14.8"/>'],
 lock:['قفل الجهاز فوراً','<rect x="4.2" y="10.4" width="15.6" height="10.8" rx="3.4"/><path d="M7.8 10.4V7.2A4.2 4.2 0 0 1 16.2 7.2V10.4M12 14.6V17"/>'],
 place:['موقع الجهاز','<path d="M12 21.4C16.8 17.2 19.2 13.6 19.2 9.9A7.2 7.2 0 1 0 4.8 9.9C4.8 13.6 7.2 17.2 12 21.4Z"/><circle cx="12" cy="9.9" r="2.5"/>'],
 report:['تقرير الاستعمال','<path d="M5 20V15.6M12 20V9.6M19 20V4"/>'],
 more:['طلب وقت إضافي','<path d="M12 3.6A8.6 8.6 0 1 0 20.6 12.2M12 7.8V12.4L15 14.4M18.4 2.6V8.6M15.4 5.6H21.4"/>'],
 web:['حجب المواقع','<rect x="2.8" y="3.8" width="18.4" height="16.4" rx="3.8"/><path d="M2.8 8.9H21.2M9.7 12.2L14.3 16.8M14.3 12.2L9.7 16.8"/>'],
 reset:['منع الفورمات','<path d="M12 2.4L20 5.2V11.8C20 16.5 16.7 19.8 12 21.6C7.3 19.8 4 16.5 4 11.8V5.2Z"/><path d="M8.7 10.3A3.7 3.7 0 1 1 8.5 13.1M8.5 7.7V10.6H11.4"/>'],
 plus:['','<path d="M12 5V19M5 12H19"/>'], check:['','<path d="M5 12.6L9.8 17.4L19 6.8"/>'], cross:['','<path d="M6.4 6.4L17.6 17.6M17.6 6.4L6.4 17.6"/>'],
 home:['','<path d="M3.4 11.6L12 4.4L20.6 11.6"/><path d="M6.4 13.6V17.4A2.8 2.8 0 0 0 9.2 20.2H14.8A2.8 2.8 0 0 0 17.6 17.4V13.6"/>'],
 bell:['','<path d="M5.6 16.6V11A6.4 6.4 0 0 1 18.4 11V16.6M3.6 16.8H20.4M10.4 20.6H13.6"/>'],
 gear:['','<circle cx="12" cy="12" r="3.2"/><path d="M12 3V5.4M12 18.6V21M3 12H5.4M18.6 12H21M5.6 5.6L7.3 7.3M16.7 16.7L18.4 18.4M5.6 18.4L7.3 16.7M16.7 7.3L18.4 5.6"/>'],
 book:['','<path d="M12 6.6C9.8 5 7 4.4 3.6 4.6V18C7 17.8 9.8 18.4 12 20C14.2 18.4 17 17.8 20.4 18V4.6C17 4.4 14.2 5 12 6.6ZM12 6.6V20"/>'],
};
// x,y = top-left in mm, s = side in mm
const ic=(k,x,y,s,c,w=2)=>`<g transform="translate(${+x.toFixed(3)} ${+y.toFixed(3)}) scale(${+(s/24).toFixed(5)})" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${I[k][1]}</g>`;
// status = colour + sign (always shown with its word)
const ST={ok:'<path d="M-4.6 .4l3.2 3.2 6.2-6.6"/>',wait:'<path d="M0-4.8v5l3.2 2.4"/>',stop:'<path d="M-3.6-3.6l7.2 7.2M3.6-3.6l-7.2 7.2"/>'};
const status=(k,cx,cy,r,bg,c)=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${bg}"/><g transform="translate(${cx} ${cy}) scale(${+(r/10.5).toFixed(5)})" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ST[k]}</g>`;
module.exports={I,ic,status};
