import React, { useEffect, useRef, useState } from "react";
import { validateAvatarFile } from "./avatar-files";
import { prepareImage } from "./image-files";

export function Avatar({ name = "Artista", src = "", className = "" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase() || "A";
  return (
    <span className={`profile-avatar ${className}`}>
      {src && !failed ? <img src={src} alt={`Foto de perfil de ${name}`} onError={() => setFailed(true)} /> : <span aria-label={`Perfil de ${name}`}>{initials}</span>}
    </span>
  );
}

export default function AvatarPicker({ profile, disabled, onFile = () => {}, onPreparing = () => {} }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);
  const sequence = useRef(0);
  const [preparing, setPreparing] = useState(false);
  useEffect(() => () => { sequence.current += 1; onPreparing(false); onFile(null); }, []);
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function choose(event) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    const revision = ++sequence.current;
    event.target.value = "";
    setPreparing(true); onPreparing(true); setError("");
    try {
      const prepared = await prepareImage(selected, "avatar");
      validateAvatarFile(prepared);
      if (revision !== sequence.current) return;
      setFile(prepared); onFile(prepared); setRemove(false);
    } catch (failure) {
      if (revision === sequence.current) setError(failure.message);
    } finally {
      if (revision === sequence.current) { setPreparing(false); onPreparing(false); }
    }
  }
  return (
    <div className="avatar-editor">
      <Avatar name={profile.name} src={remove ? "" : preview || profile.avatar_url} className="avatar-editor-preview" />
      <div className="avatar-editor-controls">
        <label>Foto de perfil
          <input ref={input} name="avatar" type="file" accept="image/jpeg,image/png,image/webp,.heic,.heif" onChange={choose} disabled={disabled || preparing} />
        </label>
        <p className="auth-private">JPG, PNG o WebP · original de hasta 20 MB. Preparamos una copia liviana para el perfil. Se muestra con recorte circular al centro.</p>
        {preparing && <p role="status">Preparando tu foto…</p>}
        {(profile.avatar_path || file || remove) && (
          <label className="checkbox-label">
            <input name="remove_avatar" type="checkbox" checked={remove} disabled={disabled || preparing} onChange={event => {
              setRemove(event.target.checked); setFile(null); onFile(null); setError("");
              if (input.current) input.current.value = "";
            }} /> Quitar mi foto al guardar
          </label>
        )}
        {file && <p className="auth-private" role="status">Vista previa. Presioná Guardar perfil para aplicar la foto.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </div>
  );
}
