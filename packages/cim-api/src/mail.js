// Email through Resend (https://resend.com), sent from the server so the key and password-reset
// links never pass through a visitor's browser.
//
// MAIL_FROM must be an address on a domain verified in Resend, for example noreply@cimindia.co.in.

const ENDPOINT = 'https://api.resend.com/emails';

export const mailReady = (env) => Boolean(env.RESEND_API_KEY && env.MAIL_FROM);

export const siteLink = (env, request, path) => `${env.SITE_URL || new URL(request?.url || 'http://localhost:8787').origin}${path}`;

export async function deliver(env, { to, name, subject, message, link }) {
  let status = 'sent';
  try {
    if (!mailReady(env)) {
      status = 'not set up';
      // Only on a developer's own computer, so reset links can be tried without sending anything
      if (env.DEV === 'true') console.log(`[mail] to ${to}: ${subject}\n${message}\n${link || ''}`);
    } else {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.RESEND_API_KEY}` },
        body: JSON.stringify({
          from: `CIM India <${env.MAIL_FROM}>`,
          to: [to],
          subject,
          text: `Hello ${name || 'there'},\n\n${message}${link ? `\n\n${link}` : ''}\n\nCentral Institute of Management`,
          ...(env.ADMIN_EMAIL ? { reply_to: env.ADMIN_EMAIL } : {}),
        }),
      });
      if (!res.ok) status = `failed (${res.status}) ${(await res.text()).slice(0, 160)}`;
    }
  } catch (err) {
    status = `failed ${String(err.message || err).slice(0, 120)}`;
  }
  await env.DB.prepare('INSERT INTO mail_log (at, to_addr, subject, status) VALUES (?, ?, ?, ?)').bind(Date.now(), to, subject, status).run();
  return status;
}

/** Sends in the background; a mail problem never breaks the action that caused it. */
export function sendMail(app, message) {
  if (!message.to) return;
  const job = deliver(app.env, message).catch((err) => console.error('mail', err));
  if (app.waitUntil) app.waitUntil(job);
  return job;
}
