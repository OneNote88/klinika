import { useEffect, useState } from 'react';
import { api, skachat } from '../obshchee/api';
import { Oshibka } from '../obshchee/komponenty';
import { skachatCsv, skachatExcel } from '../obshchee/vygruzka';

const POLYA = [
  ['polzovateli', 'Пользователи'],
  ['rabochie', 'Рабочие'],
  ['zablokirovannye', 'Заблокированные'],
  ['pacienty', 'Пациенты'],
  ['zapisi', 'Записи'],
  ['scheta', 'Счета'],
  ['kopii', 'Резервные копии'],
  ['v_seti', 'Пользователей в сети'],
];

const NABORY = [
  ['polzovateli', 'Пользователи: логин, роль, статус'],
  ['zapisi', 'Записи: номер, статус, дата'],
  ['scheta', 'Счета: номер, статус, скидка'],
];

export function Sostoyanie() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    const obnovit = () => api('/api/rezervnaya/sostoyanie').then(setData).catch((e) => setErr(e.message));
    obnovit();
    const timer = setInterval(obnovit, 15000);
    return () => clearInterval(timer);
  }, []);
  const stroki = data ? POLYA.map(([key, name]) => [name, data[key]]) : [];
  const online = data?.online || [];
  return (
    <div>
      <h1>Состояние базы</h1>
      <p className="tihiy">Сводка по рабочим данным. Личные поля пациентов сюда не попадают: у пациентов администратор видит только логин.</p>
      <Oshibka text={err} />
      {data && (
        <>
          <table className="tablitsa">
            <tbody>
              {stroki.map(([name, n]) => (
                <tr key={name}><td>{name}</td><td>{n}</td></tr>
              ))}
              <tr><td>Сейчас на сайте</td><td>{online.length}</td></tr>
            </tbody>
          </table>
          <h2>Кто сейчас на сайте</h2>
          {!online.length && <p className="tihiy">Активных сессий нет.</p>}
          {!!online.length && (
            <table className="tablitsa">
              <thead><tr><th>Логин</th><th>Роль</th></tr></thead>
              <tbody>
                {online.map((u) => (
                  <tr key={u.login}><td>{u.login}</td><td>{u.rol}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          <h2>Выгрузка</h2>
          <div className="ryad">
            <button className="knopka-tihaya knopka-mal" type="button" onClick={() => skachatExcel('sostoyanie-bazy', ['Показатель', 'Количество'], stroki)}>Сводка Excel</button>
            <button className="knopka-tihaya knopka-mal" type="button" onClick={() => skachatCsv('sostoyanie-bazy', ['Показатель', 'Количество'], stroki)}>Сводка CSV</button>
          </div>
          {NABORY.map(([kod, nazvanie]) => (
            <div className="ryad" key={kod}>
              <span>{nazvanie}</span>
              <button className="knopka-tihaya knopka-mal" type="button" onClick={() => skachat(`/api/rezervnaya/vygruzka?nabor=${kod}`, `${kod}.csv`).catch((e) => setErr(e.message))}>CSV</button>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
