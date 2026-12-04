import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Postavshik } from './obshchee/kontekst';
import { Marshrut } from './obolochka/marshrut';
import './obolochka/brendbuk.css';

createRoot(document.getElementById('koren')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Postavshik>
        <Marshrut />
      </Postavshik>
    </BrowserRouter>
  </React.StrictMode>,
);
