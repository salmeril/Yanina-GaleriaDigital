import React, { useEffect, useState } from 'react';
import { prepareImage } from './image-files';
import './photo-lab.css';

const size = file => (file.size / 1024).toLocaleString('es-AR', {maximumFractionDigits: 1}) + ' KB';

function Sample({ file, avatar }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const value = URL.createObjectURL(file);
    setUrl(value);
    return () => URL.revokeObjectURL(value);
  }, [file]);
  return <figure>
    {url && <img className={avatar ? 'lab-circle' : ''} src={url} alt={avatar ? 'Recorte circular de tu foto' : 'Portada completa'} />}
    <figcaption>{avatar ? 'Perfil' : 'Portada'} · {size(file)}</figcaption>
  </figure>;
}

export default function PhotoLab() {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function compare(event) {
    const original = event.target.files?.[0];
    event.target.value = '';
    if (!original || busy) return;
    setBusy(true); setResult(null); setError('');
    try {
      const avatar = await prepareImage(original, 'avatar');
      const cover = await prepareImage(original);
      setResult({ avatar, cover, original: size(original) });
    } catch (failure) {
      setError(failure.message || 'Probá con otra foto.');
    } finally { setBusy(false); }
  }
  return <details className="photo-lab wrap">
    <summary>Probar una foto sin subirla</summary>
    <p>Compará el recorte del perfil con la portada. La foto se procesa en este dispositivo y no se publica.</p>
    <label>JPG, PNG o WebP · hasta 20 MB
      <input type="file" accept="image/jpeg,image/png,image/webp,.heic,.heif" disabled={busy} onChange={compare} />
    </label>
    {busy && <p role="status">Preparando las dos vistas…</p>}
    {error && <p role="alert" className="form-error">{error}</p>}
    {result && <>
      <p role="status">Original · {result.original}</p>
      <div className="lab-pair"><Sample file={result.avatar} avatar /><Sample file={result.cover} /></div>
      <button className="small-button" onClick={() => setResult(null)}>Quitar foto de la prueba</button>
    </>}
  </details>;
}
