// Makes the pair of keys that browser notifications need. Run it once:
//   node scripts/vapid.mjs
// then give both values to Cloudflare with the two commands it prints. Nothing is saved to disk.
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const raw = Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url');
const { d } = await crypto.subtle.exportKey('jwk', pair.privateKey);

console.log('VAPID_PUBLIC_KEY =', raw);
console.log('VAPID_PRIVATE_KEY =', d);
console.log('\nRun in packages/cim-api and paste each value when asked:');
console.log('  npx wrangler secret put VAPID_PUBLIC_KEY --env production');
console.log('  npx wrangler secret put VAPID_PRIVATE_KEY --env production');
