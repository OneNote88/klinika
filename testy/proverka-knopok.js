const base = 'http://127.0.0.1:4000';

function client() {
  let cookie = '';
  return {
    async zapros(path, { method = 'GET', body } = {}) {
      const res = await fetch(base + path, {
        method,
        headers: {
          'X-Klinika': '1',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const raw = res.headers.get('set-cookie');
      if (raw) cookie = raw.split(';')[0];
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = text.slice(0, 80); }
      return { status: res.status, data };
    },
  };
}

async function vhod(login) {
  const c = client();
  const r = await c.zapros('/api/vhod', { method: 'POST', body: { login, password: 'Klinika2026' } });
  if (r.status !== 200) throw new Error(`вход ${login}: ${r.status} ${JSON.stringify(r.data)}`);
  return c;
}

const lines = [];
function ok(name, cond, extra = '') {
  lines.push(`${cond ? 'OK' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
}

(async () => {
  const pub = client();
  const dept = await pub.zapros('/api/publichnoe/otdeleniya');
  ok('отделения', dept.status === 200 && dept.data.length >= 8, String(dept.data.length));
  const vrachi = await pub.zapros('/api/publichnoe/vrachi');
  ok('врачи', vrachi.status === 200 && vrachi.data.length >= 8, String(vrachi.data.length));
  const uslugi = await pub.zapros('/api/publichnoe/uslugi');
  ok('услуги', uslugi.status === 200 && uslugi.data.length >= 12, String(uslugi.data.length));
  const sloty = await pub.zapros('/api/publichnoe/sloty');
  ok('слоты', sloty.status === 200 && sloty.data.length > 20, String(sloty.data.length));

  const reg = await vhod('registrator');
  const pac = await reg.zapros('/api/pacienty?razmer=50');
  ok('пациенты', pac.status === 200 && pac.data.total >= 18, String(pac.data.total));
  const zap = await reg.zapros('/api/zapisi?razmer=50');
  ok('записи', zap.status === 200 && zap.data.rows.length >= 10, String(zap.data.rows.length));
  const spr = await reg.zapros('/api/spravochniki');
  ok('исследования в справочнике', spr.status === 200 && spr.data.studies.length >= 8, String(spr.data.studies.length));
  const sql = await reg.zapros('/api/eksport/skript.sql');
  ok('sql-скрипт услуг', sql.status === 200 && String(sql.data).startsWith('--'), String(sql.status));
  const csv = await reg.zapros('/api/eksport/pacienty.csv');
  ok('csv пациентов', csv.status === 200 && String(csv.data).includes('ФИО'));
  const ot = await reg.zapros('/api/otchety/zagruzka');
  ok('отчёт загрузки', ot.status === 200 && ot.data.length >= 8, String(ot.data.length));
  const och = await reg.zapros('/api/otchety/ochered');
  ok('отчёт очереди', och.status === 200 && och.data.length >= 1);
  const doh = await reg.zapros('/api/otchety/dohody');
  ok('отчёт доходов', doh.status === 200 && Array.isArray(doh.data.dni));
  const ob = await (await vhod('admin')).zapros('/api/struktura/oborudovanie');
  ok('оборудование', ob.status === 200 && ob.data.length >= 6, String(ob.data.length));

  const vrach = await vhod('vrach');
  const priem = await vrach.zapros('/api/zapisi?status=arrived&razmer=50');
  ok('врач видит прибывших', priem.status === 200 && priem.data.rows.length >= 1, String(priem.data.rows.length));
  const sestra = await vhod('medsestra');
  const naz = await sestra.zapros('/api/naznacheniya');
  ok('сестра видит назначения', naz.status === 200 && Array.isArray(naz.data));
  const pacient = await vhod('pacient2');
  const ya = await pacient.zapros('/api/ya');
  ok('второй пациент входит', ya.status === 200 && ya.data.user.login === 'pacient2');
  const scheta = await pacient.zapros('/api/scheta');
  ok('счета второго пациента', scheta.status === 200);

  console.log(lines.join('\n'));
  if (lines.some((l) => l.startsWith('FAIL'))) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
