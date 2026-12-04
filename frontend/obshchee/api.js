export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      'X-Klinika': '1',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = new Error(data?.soobshenie || 'Ошибка запроса');
    err.kod = data?.kod;
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function skachat(path, imya) {
  const res = await fetch(path, { headers: { 'X-Klinika': '1' } });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.soobshenie || 'Не удалось скачать файл');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = imya;
  a.click();
  URL.revokeObjectURL(url);
}
