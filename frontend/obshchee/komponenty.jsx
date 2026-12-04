import { STATUS } from './format';
import { statusName } from './perevod';
import { useKlinika } from './kontekst';
import { maskTelefon } from './proverka';

export function Pole({ label, children }) {
  return <label className="pole"><span>{label}</span>{children}</label>;
}

export function Telefon({ value, onChange }) {
  return (
    <input
      value={value}
      maxLength={16}
      inputMode="tel"
      autoComplete="tel"
      onChange={(e) => onChange(maskTelefon(e.target.value))}
    />
  );
}

export function Oshibka({ text }) {
  if (!text) return null;
  return <div className="oshibka" role="alert">{text}</div>;
}

export function Metka({ kod }) {
  const klinika = useKlinika();
  const lang = klinika?.yazyk || 'ru';
  return <span className={`metka ${kod}`}>{statusName(lang, kod) || STATUS[kod] || kod}</span>;
}

export function Modal({ title, onClose, children }) {
  const { t } = useKlinika();
  return (
    <div className="modal-fon" data-modal="1" onClick={onClose}>
      <div className="modal panel" onClick={(e) => e.stopPropagation()}>
        <div className="ryad" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <h2 style={{ fontSize: 28, margin: 0 }}>{title}</h2>
          <button className="knopka-tihaya knopka-mal" onClick={onClose} type="button">{t('close')}</button>
        </div>
        {children}
      </div>
    </div>
  );
}
