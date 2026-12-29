const normalize = value => String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function matches(query, ...fields) {
  const source = normalize(fields.join(" "));
  return normalize(query).trim().split(/\s+/).every(word => source.includes(word));
}

export function discover(works, artists, { query = "", type = "todas", sort = "recent" } = {}) {
  const byArtist = new Map(artists.map(person => [person.id, person]));
  const results = works.filter(work => {
    if (type !== "todas" && work.type !== type) return false;
    const artist = byArtist.get(work.artistId);
    return matches(query, work.title, work.medium, artist?.name, artist?.discipline);
  });
  if (sort === "asc") results.sort((a, b) => a.price - b.price);
  if (sort === "desc") results.sort((a, b) => b.price - a.price);
  return results;
}
