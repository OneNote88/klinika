import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Publichnaya } from './publichnaya';
import { Rabochaya } from './rabochaya';
import { Glavnaystranica } from '../sayt/glavnaystranica';
import { Oklinike } from '../sayt/oklinike';
import { Otdeleniya } from '../sayt/otdeleniya';
import { Vrachi } from '../sayt/vrachi';
import { Vrachkartochka } from '../sayt/vrachkartochka';
import { Uslugiiceny } from '../sayt/uslugiiceny';
import { Zapisnapriem } from '../sayt/zapisnapriem';
import { Kontakty } from '../sayt/kontakty';
import { Vhod } from '../sayt/vhod';
import { Registraciya } from '../sayt/registraciya';
import { Kabinet } from '../kabinet/kabinet';
import { Pacienty } from '../kabinet/pacienty';
import { Kartapacienta } from '../kabinet/kartapacienta';
import { Zapisi } from '../kabinet/zapisi';
import { Raspisanie } from '../kabinet/raspisanie';
import { Priem } from '../kabinet/priem';
import { Naznacheniya } from '../kabinet/naznacheniya';
import { Rezultaty } from '../kabinet/rezultaty';
import { Dokumenty } from '../kabinet/dokumenty';
import { Finansy } from '../kabinet/finansy';
import { Otchety } from '../kabinet/otchety';
import { Polzovateli } from '../upravlenie/polzovateli';
import { Roli } from '../upravlenie/roli';
import { Struktura } from '../upravlenie/struktura';
import { Audit } from '../upravlenie/audit';
import { Rezervnaya } from '../upravlenie/rezervnaya';
import { Sostoyanie } from '../upravlenie/sostoyanie';
import { Import } from '../upravlenie/import';
import { Eksport } from '../upravlenie/eksport';
import { Spravochniki } from '../upravlenie/spravochniki';
import { Nastroyki } from '../kabinet/nastroyki';
import { Brendbuk } from './brendbuk';
import { Goryachie } from '../obshchee/goryachie';
import { useKlinika } from '../obshchee/kontekst';
import { stranicaOtkryta } from '../obshchee/bloki';

function Razdel({ path, children }) {
  const { user } = useKlinika();
  if (!user) return null;
  if (!stranicaOtkryta(user, path)) return <p className="panel">Раздел скрыт: это право снято.</p>;
  return children;
}

function Strazha({ children }) {
  const { user, gotovo, t } = useKlinika();
  const loc = useLocation();
  if (!gotovo) return <p className="ramka">{t('loading')}</p>;
  if (!user) return <Navigate to="/vhod" state={{ from: loc.pathname }} replace />;
  return children;
}

export function Marshrut() {
  const { t } = useKlinika();
  return (
    <>
      <Routes>
        <Route element={<Publichnaya />}>
          <Route index element={<Glavnaystranica />} />
          <Route path="oklinike" element={<Oklinike />} />
          <Route path="otdeleniya" element={<Otdeleniya />} />
          <Route path="vrachi" element={<Vrachi />} />
          <Route path="vrachi/:id" element={<Vrachkartochka />} />
          <Route path="uslugiiceny" element={<Uslugiiceny />} />
          <Route path="zapisnapriem" element={<Zapisnapriem />} />
          <Route path="kontakty" element={<Kontakty />} />
          <Route path="vhod" element={<Vhod />} />
          <Route path="registraciya" element={<Registraciya />} />
          <Route path="brendbuk" element={<Brendbuk />} />
        </Route>
        <Route element={<Strazha><Rabochaya /></Strazha>}>
          <Route path="kabinet" element={<Kabinet />} />
          <Route path="pacienty" element={<Razdel path="/pacienty"><Pacienty /></Razdel>} />
          <Route path="pacienty/:id" element={<Razdel path="/pacienty"><Kartapacienta /></Razdel>} />
          <Route path="zapisi" element={<Razdel path="/zapisi"><Zapisi /></Razdel>} />
          <Route path="raspisanie" element={<Razdel path="/raspisanie"><Raspisanie /></Razdel>} />
          <Route path="priem" element={<Razdel path="/priem"><Priem /></Razdel>} />
          <Route path="naznacheniya" element={<Razdel path="/naznacheniya"><Naznacheniya /></Razdel>} />
          <Route path="rezultaty" element={<Razdel path="/rezultaty"><Rezultaty /></Razdel>} />
          <Route path="dokumenty" element={<Razdel path="/dokumenty"><Dokumenty /></Razdel>} />
          <Route path="finansy" element={<Razdel path="/finansy"><Finansy /></Razdel>} />
          <Route path="otchety" element={<Razdel path="/otchety"><Otchety /></Razdel>} />
          <Route path="polzovateli" element={<Razdel path="/polzovateli"><Polzovateli /></Razdel>} />
          <Route path="roli" element={<Razdel path="/roli"><Roli /></Razdel>} />
          <Route path="struktura" element={<Razdel path="/struktura"><Struktura /></Razdel>} />
          <Route path="audit" element={<Razdel path="/audit"><Audit /></Razdel>} />
          <Route path="rezervnaya" element={<Razdel path="/rezervnaya"><Rezervnaya /></Razdel>} />
          <Route path="sostoyanie" element={<Razdel path="/sostoyanie"><Sostoyanie /></Razdel>} />
          <Route path="import" element={<Razdel path="/import"><Import /></Razdel>} />
          <Route path="eksport" element={<Razdel path="/eksport"><Eksport /></Razdel>} />
          <Route path="spravochniki" element={<Razdel path="/spravochniki"><Spravochniki /></Razdel>} />
          <Route path="nastroyki" element={<Nastroyki />} />
        </Route>
        <Route path="*" element={<div className="ramka sekciya"><h1>{t('notFound')}</h1></div>} />
      </Routes>
      <Goryachie />
    </>
  );
}
