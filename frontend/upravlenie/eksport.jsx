import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { Oshibka } from '../obshchee/komponenty';
import { KnopkiEksporta, KnopkiIzCsv } from '../obshchee/vygruzka';

export function Eksport() {
  const [err, setErr] = useState('');
  const [uslugi, setUslugi] = useState([]);
  useEffect(() => { api('/api/publichnoe/uslugi').then(setUslugi).catch(() => {}); }, []);
  return (
    <div>
      <h1>Экспорт</h1>
      <p className="tihiy">Каждый набор выгружается отдельно: Excel и CSV.</p>
      <Oshibka text={err} />
      <div className="panel">
        <h2>Пациенты</h2>
        <KnopkiIzCsv put="/api/eksport/pacienty.csv" imya="pacienty" onOshibka={setErr} />
      </div>
      <div className="panel">
        <h2>Записи на приём</h2>
        <KnopkiIzCsv put="/api/eksport/zapisi.csv" imya="zapisi" onOshibka={setErr} />
      </div>
      <div className="panel">
        <h2>Услуги</h2>
        <KnopkiEksporta
          imya="uslugi"
          zagolovki={['Услуга', 'Тип', 'Цена', 'Минуты', 'Отделение']}
          stroki={uslugi.map((s) => [s.name, s.service_type, s.price, s.duration_min, s.otdelenie || ''])}
        />
      </div>
    </div>
  );
}
