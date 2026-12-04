(async () => {
  const login = await fetch('http://127.0.0.1:4000/api/vhod', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Klinika': '1' },
    body: JSON.stringify({ login: 'registrator', password: 'Klinika2026' }),
  });
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  const res = await fetch('http://127.0.0.1:4000/api/pacienty', { headers: { 'X-Klinika': '1', Cookie: cookie } });
  const text = await res.text();
  console.log(res.status, text.slice(0, 400));
})();
