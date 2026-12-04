import { Link } from 'react-router-dom';
import { useKlinika } from '../obshchee/kontekst';
import { stranicaOtkryta } from '../obshchee/bloki';

const SHAGI = {
  patient: {
    ru: ['Проверьте ближайшую запись', 'Оплатите счёт, если он выставлен', 'Результаты появляются после выпуска врачом'],
    en: ['Check the next appointment', 'Pay the invoice if it is issued', 'Results appear after the doctor releases them'],
  },
  registrar: {
    ru: ['Найдите или зарегистрируйте пациента', 'Запишите на свободный слот', 'Отметьте прибытие'],
    en: ['Find or register a patient', 'Book a free slot', 'Mark arrival'],
  },
  doctor: {
    ru: ['Откройте очередь своих пациентов', 'Подпишите жалобы и заключение', 'Назначьте исследование'],
    en: ['Open your patient queue', 'Sign complaints and the conclusion', 'Create an order'],
  },
  nurse: {
    ru: ['Возьмите назначение из списка', 'Внесите показатели или причину невозможности', 'Для анализа передайте значение'],
    en: ['Take an order from the list', 'Enter values or why it cannot be done', 'Submit the lab value'],
  },
  admin: {
    ru: ['Проверьте пользователей и права', 'Снимите резервную копию', 'Медицинские тексты вам не открываются'],
    en: ['Check users and rights', 'Make a backup', 'Medical texts stay closed for you'],
  },
};

const KNOPKA = {
  patient: ['/zapisnapriem', 'book'],
  registrar: ['/pacienty', 'patients'],
  doctor: ['/priem', 'visit'],
  nurse: ['/naznacheniya', 'orders'],
  admin: ['/rezervnaya', 'backups'],
};

export function Kabinet() {
  const { user, t, yazyk } = useKlinika();
  if (!user) return null;
  const lang = yazyk === 'en' ? 'en' : 'ru';
  const knopka = KNOPKA[user.role];
  return (
    <div>
      <h1>{user.full_name}</h1>
      <div className="setka">
        {(SHAGI[user.role]?.[lang] || []).map((text) => <article key={text} className="kartochka"><p>{text}</p></article>)}
      </div>
      {knopka && stranicaOtkryta(user, knopka[0]) && (
        <div className="ryad" style={{ marginTop: 16 }}>
          <Link className="knopka" to={knopka[0]}>{t(knopka[1])}</Link>
        </div>
      )}
    </div>
  );
}
