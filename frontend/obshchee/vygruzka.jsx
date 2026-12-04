import { useState } from 'react';
import * as XLSX from 'xlsx';

function kniga(imya, zagolovki, stroki) {
  const sheet = XLSX.utils.aoa_to_sheet([zagolovki, ...stroki]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Данные');
  XLSX.writeFile(book, imya.endsWith('.xlsx') ? imya : `${imya}.xlsx`);
}

function failCsv(imya, zagolovki, stroki) {
  const lines = [
    zagolovki.join(';'),
    ...stroki.map((row) => row.map((cell) => String(cell ?? '').replaceAll(';', ',')).join(';')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = imya.endsWith('.csv') ? imya : `${imya}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function skachatExcel(imya, zagolovki, stroki) {
  kniga(imya, zagolovki, stroki);
}

export function skachatCsv(imya, zagolovki, stroki) {
  failCsv(imya, zagolovki, stroki);
}

function Para({ excel, csv, disabled }) {
  return (
    <div className="vygruzka">
      <button className="knopka-tihaya knopka-mal" type="button" disabled={disabled} onClick={excel}>Excel</button>
      <button className="knopka-tihaya knopka-mal" data-export type="button" disabled={disabled} onClick={csv}>CSV</button>
    </div>
  );
}

export function KnopkiEksporta({ imya, zagolovki, stroki }) {
  const net = !stroki?.length;
  return (
    <Para
      disabled={net}
      excel={() => skachatExcel(imya, zagolovki, stroki)}
      csv={() => skachatCsv(imya, zagolovki, stroki)}
    />
  );
}

function razobratCsv(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 1) throw new Error('Файл выгрузки пуст');
  return {
    zagolovki: lines[0].split(';'),
    stroki: lines.slice(1).map((line) => line.split(';')),
  };
}

export function KnopkiIzCsv({ put, imya, onOshibka }) {
  const [busy, setBusy] = useState(false);
  async function dannye() {
    const res = await fetch(put, { credentials: 'same-origin', headers: { 'X-Klinika': '1' } });
    const text = await res.text();
    if (!res.ok) {
      let message = 'Не удалось выгрузить данные';
      try { message = JSON.parse(text).soobshenie || message; } catch { /* csv */ }
      throw new Error(message);
    }
    return razobratCsv(text);
  }
  async function vypolnit(vid) {
    setBusy(true);
    try {
      const { zagolovki, stroki } = await dannye();
      if (!stroki.length) throw new Error('Нет строк для выгрузки');
      if (vid === 'excel') skachatExcel(imya, zagolovki, stroki);
      else skachatCsv(imya, zagolovki, stroki);
    } catch (e) {
      onOshibka?.(e.message);
    } finally {
      setBusy(false);
    }
  }
  return <Para disabled={busy} excel={() => vypolnit('excel')} csv={() => vypolnit('csv')} />;
}
