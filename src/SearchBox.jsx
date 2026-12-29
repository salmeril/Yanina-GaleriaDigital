import React from "react";
import "./discovery.css";

export default function SearchBox({ label, query, onQuery, sort, onSort, onReset, count }) {
  return <div className="catalog-tools" role="search" aria-label={label}>
    <label className="catalog-query">{label}
      <input type="search" autoComplete="off" maxLength={120} placeholder="Escribí para buscar…" value={query} onChange={event => onQuery(event.target.value)} />
    </label>
    {onSort && <label>Ordenar por
      <select value={sort} onChange={event => onSort(event.target.value)}>
        <option value="recent">Más recientes</option>
        <option value="asc">Menor precio</option>
        <option value="desc">Mayor precio</option>
      </select>
    </label>}
    <span role="status">{count === 1 ? "1 resultado" : count + " resultados"}</span>
    {onReset && <button type="button" className="text-button" onClick={onReset}>Limpiar filtros</button>}
  </div>;
}
