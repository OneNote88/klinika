import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { hotkeyName } from './perevod';
import { useKlinika } from '../obshchee/kontekst';

const KLAVISHI = [
  ['Alt+H', 'h'],
  ['Alt+N', 'n'],
  ['Alt+P', 'p'],
  ['Alt+R', 'r'],
  ['Alt+O', 'o'],
  ['Alt+I', 'i'],
  ['Alt+E', 'e'],
  ['Alt+B', 'b'],
  ['Alt+F', 'f'],
  ['Alt+S', 's'],
  ['Alt+0', 'zero'],
  ['Esc', 'esc'],
];

export function Goryachie() {
  const nav = useNavigate();
  const { user, t, yazyk } = useKlinika();
  const [otkryto, setOtkryto] = useState(false);

  useEffect(() => {
    function otkryt() { setOtkryto(true); }
    window.addEventListener('klinika-klavishi', otkryt);
    return () => window.removeEventListener('klinika-klavishi', otkryt);
  }, []);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') {
        document.querySelector('[data-modal]')?.querySelector('button')?.click();
        setOtkryto(false);
        return;
      }
      if (!e.altKey) return;
      const go = {
        h: '/',
        n: '/zapisnapriem',
        p: user ? '/pacienty' : '/vhod',
        r: user ? '/zapisi' : '/zapisnapriem',
        o: '/otchety',
        i: '/import',
        b: '/brendbuk',
      };
      if (e.key === '0') {
        e.preventDefault();
        setOtkryto(true);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        document.querySelector('[data-filtr]')?.focus();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        document.querySelector('[data-save]')?.click();
      } else if (e.key.toLowerCase() === 'e') {
        e.preventDefault();
        document.querySelector('[data-export]')?.click();
      } else if (go[e.key.toLowerCase()]) {
        e.preventDefault();
        nav(go[e.key.toLowerCase()]);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav, user]);

  return (
    <>
      <button className="knopka-tihaya knopka-mal podskazka" type="button" onClick={() => setOtkryto(true)}>{t('keysButton')}</button>
      {otkryto && (
        <div className="modal-fon" data-modal="1" onClick={() => setOtkryto(false)}>
          <div className="modal panel" onClick={(e) => e.stopPropagation()}>
            <h2>{t('hotkeys')}</h2>
            <table className="tablitsa">
              <tbody>
                {KLAVISHI.map(([k, key]) => (
                  <tr key={k}><td data-label="Клавиша"><b>{k}</b></td><td data-label="Действие">{hotkeyName(yazyk, key)}</td></tr>
                ))}
              </tbody>
            </table>
            <button className="knopka" type="button" onClick={() => setOtkryto(false)}>{t('close')}</button>
          </div>
        </div>
      )}
    </>
  );
}

export { KLAVISHI };
