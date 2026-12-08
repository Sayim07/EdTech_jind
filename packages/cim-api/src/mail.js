// Email notifications through EmailJS (https://www.emailjs.com), sent from the server so the
// private key and password-reset links never pass through a visitor's browser.
//
// Make ONE template in EmailJS with these variables:
//   To email: {{to_email}}    Subject: {{subject}}
//   Body:     Hello {{to_name}}, {{message}} {{link}}

const ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';

export const mailReady = (env) =>
  Boolean(env.EMAILJS_SERVICE_ID && env.EMAILJS_TEMPLATE_ID && env.EMAILJS_PUBLIC_KEY && env.EMAILJS_PRIVATE_KEY);

export const siteLink = (env, request, path) => `${env.SITE_URL || new URL(request?.url || 'http://localhost:8787').origin}${path}`;

export async function deliver(env, { to, name, subject, message, link }) {
  let status = 'sent';
  try {
    if (!mailReady(env)) {
      status = 'not set up';
      // Only on a developer's own computer, so reset links can be tried without EmailJS
      if (env.DEV === 'true') console.log(`[mail] to ${to}: ${subject}\n${message}\n${link || ''}`);
    } else {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: env.EMAILJS_SERVICE_ID,
          template_id: env.EMAILJS_TEMPLATE_ID,
          user_id: env.EMAILJS_PUBLIC_KEY,
          accessToken: env.EMAILJS_PRIVATE_KEY,
          template_params: { to_email: to, to_name: name || 'there', subject, message, link: link || '' },
        }),
      });
      if (!res.ok) status = `failed (${res.status}) ${(await res.text()).slice(0, 120)}`;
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
