import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { statusName, katalog } from '../obshchee/perevod';
import { data, dengi } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { KnopkiEksporta } from '../obshchee/vygruzka';
import { proverka } from '../obshchee/proverka';
import { estPravo } from '../obshchee/bloki';

function chislo(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function Polosy({ rows, podpis, znachenie, tekstChisla }) {
  const { t } = useKlinika();
  if (!rows.length) return <p className="tihiy">{t('noDataPeriod')}</p>;
  const max = Math.max(...rows.map((row) => chislo(znachenie(row))), 1);
  return (
    <div className="polosy">
      {rows.map((row) => {
        const n = chislo(znachenie(row));
        return (
          <div className="polosa" key={podpis(row)}>
            <div className="polosa-imya">{podpis(row)}</div>
            <div className="polosa-dorozhka" aria-hidden="true">
              <div className="polosa-zalivka" style={{ width: n ? `${Math.max(6, (n / max) * 100)}%` : 0 }} />
            </div>
            <div className="polosa-chislo">{tekstChisla(row)}</div>
          </div>
        );
      })}
    </div>
  );
}

export function Otchety() {
  const { user, t, yazyk } = useKlinika();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [zagruzka, setZagruzka] = useState([]);
  const [dohody, setDohody] = useState(null);
  const [ochered, setOchered] = useState([]);
  const [kachestvo, setKachestvo] = useState(null);
  const [err, setErr] = useState('');
  const fmt = user?.settings?.date_format || 'dd.MM.yyyy';
  const money = user?.settings?.number_format || 'ru';

  useEffect(() => {
    if (!user) return;
    const periodOsh = proverka.otchetPeriod(from, to);
    if (periodOsh) {
      setErr(periodOsh);
      setDohody(null);
      return;
    }
    setErr('');
    if (user.permissions.includes('reports.medical')) {
      api('/api/otchety/zagruzka').then(setZagruzka).catch((e) => setErr(e.message));
    }
    if (user.permissions.includes('reports.queue')) {
      api('/api/otchety/ochered').then(setOchered).catch(() => {});
    }
    if (user.permissions.includes('reports.finance')) {
      const q = new URLSearchParams();
      if (from) q.set('from', from);
      if (to) q.set('to', to);
      api(`/api/otchety/dohody?${q}`).then(setDohody).catch((e) => setErr(e.message));
    }
    if (user.permissions.includes('reports.medical') || user.permissions.includes('reports.finance')) {
      api('/api/otchety/kachestvo').then(setKachestvo).catch(() => {});
    }
  }, [user, from, to]);

  if (!user) return null;
  const period = from || to
    ? `${from ? data(from, fmt) : '…'} — ${to ? data(to, fmt) : '…'}`
    : t('allDates');
  const familiya = (row) => row.full_name.split(' ')[0];

  return (
    <div>
      <h1>{t('reports')}</h1>
      <p className="podskazka-vygruzki">
        {t('reportHint')}
      </p>
      {estPravo(user, 'reports.finance') && <div className="ryad">
        <Pole label={t('periodFrom')}>
          <input data-filtr type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Pole>
        <Pole label={t('periodTo')}>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Pole>
      </div>}
      {estPravo(user, 'reports.finance') && <p className="tihiy">{t('incomeNow')}: {period}.</p>}
      <Oshibka text={err} />
      <div className="grafiki">
        {estPravo(user, 'reports.medical') && <article className="panel">
          <h2>{t('doctorLoad')}</h2>
          <p className="tihiy">{t('loadNote')}</p>
          <Polosy
            rows={zagruzka}
            podpis={familiya}
            znachenie={(row) => row.priemy}
            tekstChisla={(row) => String(chislo(row.priemy))}
          />
          <table className="tablitsa">
            <thead><tr><th>{t('doctor')}</th><th>{t('visits')}</th><th>{t('freeSlots')}</th><th>{t('cancels')}</th><th>{t('noShows')}</th></tr></thead>
            <tbody>
              {zagruzka.map((row) => (
                <tr key={row.staff_id}>
                  <td data-label={t('doctor')}>{row.full_name}</td>
                  <td data-label={t('visits')}>{chislo(row.priemy)}</td>
                  <td data-label={t('freeSlots')}>{chislo(row.svobodno)}</td>
                  <td data-label={t('cancels')}>{chislo(row.otmeny)}</td>
                  <td data-label={t('noShows')}>{chislo(row.neyavki)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <KnopkiEksporta
            imya="zagruzka-vrachey"
            zagolovki={[t('doctor'), t('visits'), t('freeSlots'), t('cancels'), t('noShows')]}
            stroki={zagruzka.map((row) => [row.full_name, chislo(row.priemy), chislo(row.svobodno), chislo(row.otmeny), chislo(row.neyavki)])}
          />
        </article>}
        {estPravo(user, 'reports.queue') && <article className="panel">
          <h2>{t('queueTitle')}</h2>
          <p className="tihiy">{t('queueNote')}: {ochered.reduce((sum, row) => sum + chislo(row.kolichestvo), 0)}.</p>
          <Polosy
            rows={ochered}
            podpis={(row) => statusName(yazyk, row.status)}
            znachenie={(row) => row.kolichestvo}
            tekstChisla={(row) => String(chislo(row.kolichestvo))}
          />
          <KnopkiEksporta
            imya="ochered"
            zagolovki={[t('statusWord'), t('count')]}
            stroki={ochered.map((row) => [statusName(yazyk, row.status), chislo(row.kolichestvo)])}
          />
        </article>}
        {estPravo(user, 'reports.finance') && dohody && (
          <article className="panel">
            <h2>{t('incomeTitle')}</h2>
            <p className="tihiy">{t('periodWord')}: {period}. {t('incomeNote')}</p>
            <Polosy
              rows={dohody.dni}
              podpis={(row) => data(row.den, fmt)}
              znachenie={(row) => row.summa}
              tekstChisla={(row) => dengi(row.summa, money)}
            />
            <h3>{t('byDepartment')}</h3>
            <table className="tablitsa">
              <thead><tr><th>{t('department')}</th><th>{t('accrued')}</th></tr></thead>
              <tbody>{dohody.otdeleniya.map((row) => <tr key={row.otdelenie}><td data-label={t('department')}>{katalog(yazyk, row.otdelenie)}</td><td data-label={t('accrued')}>{dengi(row.nachisleno, money)}</td></tr>)}</tbody>
            </table>
            <KnopkiEksporta
              imya="dohody"
              zagolovki={[t('date'), t('price'), t('department'), t('accrued')]}
              stroki={[
                ...dohody.dni.map((row) => [data(row.den, fmt), chislo(row.summa), '', '']),
                ...dohody.otdeleniya.map((row) => ['', '', row.otdelenie, chislo(row.nachisleno)]),
              ]}
            />
          </article>
        )}
        {estPravo(user, 'reports.medical') && kachestvo && (
          <article className="panel">
            <h2>{t('quality')}</h2>
            <Polosy
              rows={[
                { name: t('cancels'), n: kachestvo.otmeny },
                { name: t('noShows'), n: kachestvo.neyavki },
                { name: t('correctedNotes'), n: kachestvo.ispravleniya },
                { name: t('repeatVisits'), n: kachestvo.povtornye },
              ]}
              podpis={(row) => row.name}
              znachenie={(row) => row.n}
              tekstChisla={(row) => String(chislo(row.n))}
            />
            <KnopkiEksporta
              imya="kachestvo"
              zagolovki={[t('indicator'), t('count')]}
              stroki={[
                [t('cancels'), chislo(kachestvo.otmeny)],
                [t('noShows'), chislo(kachestvo.neyavki)],
                [t('correctedNotes'), chislo(kachestvo.ispravleniya)],
                [t('repeatVisits'), chislo(kachestvo.povtornye)],
              ]}
            />
          </article>
        )}
      </div>
    </div>
  );
}
