const base = 'http://127.0.0.1:4000';
(async () => {
  const login = await fetch(base + '/api/vhod', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Klinika': '1' },
    body: JSON.stringify({ login: 'admin', password: 'Klinika2026' }),
  });
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  const res = await fetch(base + '/api/rezervnaya/proverit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Klinika': '1', Cookie: cookie },
    body: '{}',
  });
  console.log(res.status, await res.text());
})();
