// Species editor served at /admin (password checked in worker/index.js).
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { get } from "./api/atlas";
import "./admin.css";

function Admin() {
  const [atlas, setAtlas] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    get("atlas").then(setAtlas, (e) => setStatus(`Nie udało się wczytać danych: ${e.message}`));
  }, []);

  if (!atlas) return <p role="status">{status || "Wczytuję…"}</p>;

  const selected = atlas.species.find((s) => s.id === selectedId);
  const q = search.trim().toLowerCase();
  const found = atlas.species
    .filter((s) => [s.name_pl, s.name_en, s.sci_name].some((n) => n.toLowerCase().includes(q)))
    .sort((a, b) => a.name_pl.localeCompare(b.name_pl, "pl"));

  const select = (id) => {
    if (dirty && !confirm("Masz niezapisane zmiany. Porzucić je?")) return;
    setSelectedId(id);
    setDirty(false);
    setStatus("");
  };

  const save = async (event) => {
    event.preventDefault();
    const body = JSON.stringify(Object.fromEntries(new FormData(event.target)));
    setStatus("Zapisuję…");
    try {
      const res = await fetch(`/api/admin/species/${selectedId}`, { method: "PUT", body });
      if (!res.ok) throw new Error(await res.text());
      const saved = await res.json();
      setAtlas({
        ...atlas,
        species: atlas.species.map((s) => (s.id === saved.id ? { ...s, ...saved } : s)),
      });
      setDirty(false);
      setStatus("Zapisano. Zmiana jest już na stronie.");
    } catch (e) {
      setStatus(`Nie zapisano: ${e.message}`);
    }
  };

  return (
    <>
      <header>
        <h1>Panel Dodo Atlas</h1>
        <a href="/">Zobacz stronę</a>
      </header>
      <main>
        <nav aria-label="Gatunki">
          <input
            type="search"
            aria-label="Szukaj gatunku"
            placeholder="Szukaj gatunku…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <ul>
            {found.map((s) => (
              <li key={s.id}>
                <button type="button" aria-current={s.id === selectedId} onClick={() => select(s.id)}>
                  {s.name_pl} <small>{s.iucn_code}</small>
                </button>
              </li>
            ))}
          </ul>
          {!found.length && <p>Brak wyników.</p>}
        </nav>
        {selected ? (
          <form
            key={selected.id}
            onSubmit={save}
            onChange={() => {
              setDirty(true);
              setStatus("");
            }}
          >
            <img src={selected.photo_url ?? `/photos/${selected.id}.jpg`} alt={selected.name_pl} />
            <Field label="Nazwa polska" name="name_pl" species={selected} />
            <Field label="Nazwa angielska" name="name_en" species={selected} />
            <Field label="Nazwa łacińska" name="sci_name" species={selected} />
            <Choice label="Grupa" name="group_id" species={selected} options={atlas.groups.map((g) => [g.id, g.name_pl])} />
            <Choice
              label="Status zagrożenia"
              name="iucn_code"
              species={selected}
              options={atlas.statuses.map((t) => [t.code, `${t.name_pl} (${t.code})`])}
            />
            <Field label="Opis polski" name="desc_pl" species={selected} as="textarea" rows={3} />
            <Field label="Opis angielski" name="desc_en" species={selected} as="textarea" rows={3} />
            <Field
              label="Link do zdjęcia (puste = zdjęcie domyślne)"
              name="photo_url"
              species={selected}
              type="url"
              pattern="https://.*"
              title="Adres zaczynający się od https://"
              required={false}
            />
            <footer>
              <button type="submit" disabled={!dirty || status === "Zapisuję…"}>Zapisz</button>
              <span role="status">{status}</span>
            </footer>
          </form>
        ) : (
          <p>Wybierz gatunek z listy.</p>
        )}
      </main>
    </>
  );
}

function Field({ label, name, species, as: Input = "input", ...rest }) {
  return (
    <label>
      {label}
      <Input name={name} defaultValue={species[name] ?? ""} required maxLength={2000} {...rest} />
    </label>
  );
}

function Choice({ label, name, species, options }) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={species[name]}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
}

createRoot(document.getElementById("root")).render(<Admin />);
