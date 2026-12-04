const base = 'http://127.0.0.1:4000';

function client() {
  let cookie = '';
  return {
    async zapros(path, { method = 'GET', body, header = true } = {}) {
      const res = await fetch(base + path, {
        method,
        headers: {
          ...(header ? { 'X-Klinika': '1' } : {}),
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      const raw = res.headers.get('set-cookie');
      const line = set[0] || raw;
      if (line) cookie = line.split(';')[0];
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = text; }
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

const otchet = [];
function ok(name, cond, extra = '') {
  otchet.push(`${cond ? 'OK' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) console.error('FAIL', name, extra);
}

(async () => {
  const health = await client().zapros('/api/zdorove');
  ok('сервер и база', health.status === 200 && health.data.baza);

  const inj = await client().zapros('/api/vhod', { method: 'POST', body: { login: "' OR 1=1 --", password: 'x' } });
  ok('sql-инъекция в логине не пускает', inj.status === 401);

  const bez = await client().zapros('/api/vhod', { method: 'POST', body: { login: 'pacient', password: 'Klinika2026' }, header: false });
  ok('без заголовка интерфейса запрос отклонён', bez.status === 403);

  const pacient = await vhod('pacient');
  const chuzhoy = await pacient.zapros('/api/pacienty/2');
  ok('пациент не открывает чужую карту', chuzhoy.status === 403, chuzhoy.data?.kod);

  const medsestra = await vhod('medsestra');
  const nelzya = await medsestra.zapros('/api/priem', {
    method: 'POST',
    body: { appointment_id: 2, complaints: 'a', conclusion: 'b', diagnoses: [] },
  });
  ok('сестра не подписывает заключение', nelzya.status === 403);

  const sloty = await client().zapros('/api/publichnoe/sloty?vrach=1');
  const slot = sloty.data.find((s) => s.slot_date && s.starts_at !== '09:00');
  const uslugi = await client().zapros('/api/publichnoe/uslugi');
  const usluga = uslugi.data.find((s) => s.department_id === 2) || uslugi.data[0];
  const z1 = await pacient.zapros('/api/zapisi', {
    method: 'POST',
    body: { slot_id: slot.id, service_id: usluga.id, comment: 'проверка' },
  });
  ok('атомарная запись пациента', z1.status === 201, JSON.stringify(z1.data));
  const z2 = await pacient.zapros('/api/zapisi', {
    method: 'POST',
    body: { slot_id: slot.id, service_id: usluga.id },
  });
  ok('занятый слот отклонён', z2.status === 400 && z2.data.kod === 'SLOT_ZANYAT', z2.data?.soobshenie);

  const reg = await vhod('registrator');
  const arrived = await reg.zapros(`/api/zapisi/${z1.data.id}/status`, { method: 'POST', body: { status: 'arrived' } });
  ok('регистратор отмечает прибытие', arrived.status === 200, JSON.stringify(arrived.data));
  const pravka = await reg.zapros('/api/priem', {
    method: 'POST',
    body: { appointment_id: z1.data.id, complaints: 'чужое', conclusion: 'нельзя', diagnoses: [] },
  });
  ok('регистратор не меняет заключение', pravka.status === 403);

  const vrach = await vhod('vrach');
  const podpis = await vrach.zapros('/api/priem', {
    method: 'POST',
    body: {
      appointment_id: z1.data.id,
      complaints: 'Головная боль',
      exam: 'Без очаговой симптоматики',
      conclusion: 'Наблюдение',
      recommendations: 'Покой',
      diagnoses: [2],
    },
  });
  ok('врач подписывает версию', podpis.status === 201, JSON.stringify(podpis.data));
  const zakryt = await vrach.zapros(`/api/zapisi/${z1.data.id}/status`, { method: 'POST', body: { status: 'completed' } });
  ok('приём завершается после подписи', zakryt.status === 200, JSON.stringify(zakryt.data));
  const nazn = await vrach.zapros('/api/naznacheniya', {
    method: 'POST',
    body: { appointment_id: z1.data.id, order_kind: 'lab', title: 'Глюкоза', study_id: 2 },
  });
  ok('врач создаёт назначение', nazn.status === 201, JSON.stringify(nazn.data));

  const rezultat = await medsestra.zapros('/api/rezultaty', {
    method: 'POST',
    body: { order_id: nazn.data.id, value_num: 2.1 },
  });
  ok('сестра вносит критический результат', rezultat.status === 201, JSON.stringify(rezultat.data));
  const bezKom = await vrach.zapros(`/api/rezultaty/${rezultat.data.id}/vypustit`, { method: 'POST', body: { comment: '' } });
  ok('критический результат без комментария не выдаётся', bezKom.status === 400, bezKom.data?.kod);
  const sKom = await vrach.zapros(`/api/rezultaty/${rezultat.data.id}/vypustit`, { method: 'POST', body: { comment: 'Повторить натощак, связаться с пациентом' } });
  ok('врач выпускает результат с комментарием', sKom.status === 200);

  const scheta = await pacient.zapros('/api/scheta');
  const novyy = (scheta.data || []).find((s) => s.appointment_id === z1.data.id);
  ok('счёт создан вместе с записью', !!novyy);
  if (novyy) {
    const pay = await pacient.zapros(`/api/scheta/${novyy.id}/oplata`, { method: 'POST', body: { amount: Number(novyy.dolg), method: 'card' } });
    ok('пациент оплачивает свой счёт', pay.status === 201, JSON.stringify(pay.data));
  }

  const otmena = await pacient.zapros('/api/zapisi/3/status', { method: 'POST', body: { status: 'cancelled', reason: 'Планы изменились' } });
  ok('отмена своей записи с основанием', otmena.status === 200, JSON.stringify(otmena.data));

  const admin = await vhod('admin');
  const med = await admin.zapros('/api/priem/1');
  ok('администратор не читает медзапись', med.status === 403);
  const kopiya = await admin.zapros('/api/rezervnaya/proverit', { method: 'POST' });
  ok('восстановление сохраняет целостность', kopiya.status === 200 && kopiya.data.celostnost, JSON.stringify(kopiya.data));

  const plohoy = 'ФИО;Дата рождения;Пол\n;\n';
  const pred = await reg.zapros('/api/import/predprosmotr', { method: 'POST', body: { csv: plohoy } });
  ok('предпросмотр показывает ошибку строки', pred.status === 200 && pred.data.oshibki.length > 0);
  const imp = await reg.zapros('/api/import/pacienty', { method: 'POST', body: { csv: plohoy } });
  ok('ошибочный импорт ничего не пишет', imp.status === 400);

  const horoshiy = 'ФИО;Дата рождения;Пол;Телефон;Адрес\nТестова Мария Игоревна;12.03.1994;ж;+79031230000;Москва';
  const imp2 = await reg.zapros('/api/import/pacienty', { method: 'POST', body: { csv: horoshiy } });
  ok('годный импорт проходит транзакцией', imp2.status === 200 && imp2.data.zagruzheno === 1, JSON.stringify(imp2.data));

  const pdf = await pacient.zapros('/api/dokumenty');
  const doc = (pdf.data || []).find((d) => d.doc_type === 'conclusion' || d.title);
  ok('у пациента есть документы', Array.isArray(pdf.data) && pdf.data.length > 0);

  console.log(otchet.join('\n'));
  const fail = otchet.filter((l) => l.startsWith('FAIL')).length;
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
