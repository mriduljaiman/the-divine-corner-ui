// Product form: "Category" dropdown (top level) + "Sub category" dropdown under it (shown only
// when the chosen category has sub categories). value = the deepest category picked.

/** Path from top level down to this category: [top, sub, sub-sub…]. */
function pathTo(id, all) {
  const out = [];
  let c = all.find(x => String(x.id) === String(id));
  for (let guard = 0; c && guard < 10; guard++) {
    out.unshift(c);
    c = c.parentId ? all.find(x => String(x.id) === String(c.parentId)) : null;
  }
  return out;
}

const byMenuOrder = (a, b) => (a.sortOrder ?? 1e9) - (b.sortOrder ?? 1e9) || a.name.localeCompare(b.name);

export default function CategoryPicker({ categories, value, onChange }) {
  const all = categories || [];
  const ids = new Set(all.map(c => String(c.id)));
  // a category whose parent is hidden/missing counts as top level here
  const childrenOf = (pid) => all
    .filter(c => (pid == null
      ? !c.parentId || !ids.has(String(c.parentId))
      : String(c.parentId) === String(pid)))
    .sort(byMenuOrder);

  const path = value ? pathTo(value, all) : [];
  // one dropdown per level: top level, then each picked category that has sub categories
  const levels = [{ parent: null, picked: path[0] }];
  path.forEach((c, i) => {
    if (childrenOf(c.id).length) levels.push({ parent: c, picked: path[i + 1] });
  });

  return (
    <>
      {levels.map(({ parent, picked }, i) => (
        <div className="form-group" key={parent ? parent.id : 'top'}>
          <label>{i === 0 ? 'Category *' : i === 1 ? 'Sub category' : `Sub category (level ${i})`}</label>
          <select
            value={picked ? picked.id : ''}
            required={i === 0}
            onChange={e => onChange(e.target.value || (parent ? String(parent.id) : ''))}
          >
            <option value="">{parent ? `— Koi nahi (sirf ${parent.name}) —` : 'Select a category'}</option>
            {childrenOf(parent ? parent.id : null).map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {i === 1 && (
            <small style={{ display: 'block', color: 'var(--gray-500)', marginTop: 4 }}>
              Sub category ka product {parent.name} page pe bhi dikhega.
            </small>
          )}
        </div>
      ))}
    </>
  );
}
