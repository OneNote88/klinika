import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';
import { t as perevod } from './perevod';

const Kontekst = createContext(null);

export function Postavshik({ children }) {
  const [user, setUser] = useState(undefined);
  const [toast, setToast] = useState('');
  const [yazyk, setYazyk] = useState(() => localStorage.getItem('yazyk') || 'ru');

  function primenitYazyk(lang) {
    const next = lang === 'en' ? 'en' : 'ru';
    setYazyk(next);
    localStorage.setItem('yazyk', next);
    document.documentElement.lang = next;
  }

  async function obnovit() {
    const data = await api('/api/ya');
    setUser(data.user);
    document.documentElement.dataset.tema = data.user?.settings?.theme || 'light';
    if (data.user?.settings?.language) primenitYazyk(data.user.settings.language);
  }

  useEffect(() => {
    document.documentElement.lang = yazyk;
    obnovit().catch(() => setUser(null));
    function naVozvrat() {
      if (document.visibilityState === 'hidden') return;
      obnovit().catch(() => {});
    }
    window.addEventListener('focus', naVozvrat);
    document.addEventListener('visibilitychange', naVozvrat);
    return () => {
      window.removeEventListener('focus', naVozvrat);
      document.removeEventListener('visibilitychange', naVozvrat);
    };
  }, []);

  async function viyti() {
    await api('/api/vyhod', { method: 'POST' });
    setUser(null);
    document.documentElement.dataset.tema = 'light';
  }

  function soobshchit(text) {
    setToast(text);
    setTimeout(() => setToast(''), 4000);
  }

  function t(key) {
    return perevod(yazyk, key);
  }

  return (
    <Kontekst.Provider value={{ user, gotovo: user !== undefined, obnovit, viyti, toast, soobshchit, yazyk, primenitYazyk, t }}>
      {children}
    </Kontekst.Provider>
  );
}

export function useKlinika() {
  return useContext(Kontekst);
}
