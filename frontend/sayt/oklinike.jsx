import { useKlinika } from '../obshchee/kontekst';
export function Oklinike() {
  const { t } = useKlinika();
  return (
    <div className="ramka sekciya">
      <p className="nadpis">О клинике</p>
      <h1>{t('aboutTitle')}</h1>
      <div className="setka-2">
        <article className="panel">
          <p>Система ведёт пациента от обращения до документа и оплаты: регистратура, врач, медицинская сестра, личный кабинет. Медицинские записи подписываются версиями, критический результат не уходит пациенту без комментария врача.</p>
          <p>Администратор базы отвечает за учётные записи, отделения и резервные копии. Он не правит диагнозы и заключения.</p>
        </article>
        <article className="panel">
          <h2>{t('fiveRoles')}</h2>
          <ul>
            <li>Администратор БД</li>
            <li>Регистратор</li>
            <li>Врач</li>
            <li>Медицинская сестра</li>
            <li>Пациент</li>
          </ul>
        </article>
      </div>
    </div>
  );
}
