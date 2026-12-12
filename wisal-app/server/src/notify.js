// إرسال رموز التحقق: الهاتف عبر واتساب الرسمي (WhatsApp Business Cloud API)، والبريد عبر مزوّد لاحقاً.
// بدون إعدادات واتساب (التطوير/الاختبار) تُحفظ الرسائل في outbox فقط.
export function makeNotifier(cfg, fetchImpl = globalThis.fetch) {
  const outbox = [];
  const wa = cfg.whatsapp;
  return {
    outbox,
    async send(kind, to, code) {
      outbox.push({ kind, to, code, text: `رمز التحقق من وصال: ${code}` });
      if (kind !== 'phone' || !wa?.token) return { sent: false, dev: true };
      const r = await fetchImpl(`https://graph.facebook.com/v21.0/${wa.phoneId}/messages`, {
        method: 'POST',
        headers: { authorization: `Bearer ${wa.token}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp', to: String(to).replace(/^\+/, ''), type: 'template',
          template: { name: wa.template, language: { code: wa.lang },
            components: [
              { type: 'body', parameters: [{ type: 'text', text: code }] },
              { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
            ] },
        }),
      });
      if (!r.ok) { const e = new Error('whatsapp_failed_' + r.status); e.status = 502; throw e; }
      return { sent: true };
    },
  };
}
