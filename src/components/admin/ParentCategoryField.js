// "Parent category" + "Order in menu" fields of the category forms (sub categories).
import { useEffect, useState } from 'react';
import api from '../../services/api';

/** "Posters › Anime › Naruto" style label of a category. */
export function categoryLabel(cat, all) {
  const names = [cat.name];
  let p = all.find(c => c.id === cat.parentId);
  for (let guard = 0; p && guard < 10; guard++) {
    names.unshift(p.name);
    p = all.find(c => c.id === p.parentId);
  }
  return names.join(' › ');
}

/** Categories sorted so every sub category sits right under its parent. */
export function categoryTree(all) {
  const out = [];
  const walk = (pid, depth) => {
    all.filter(c => (c.parentId || null) === pid)
      .sort((a, b) => (a.sortOrder ?? 1e9) - (b.sortOrder ?? 1e9) || a.name.localeCompare(b.name))
      .forEach(c => { out.push({ ...c, depth }); walk(c.id, depth + 1); });
  };
  walk(null, 0);
  // anything whose parent is missing (hidden parent etc.)
  all.forEach(c => { if (!out.some(o => o.id === c.id)) out.push({ ...c, depth: 0 }); });
  return out;
}

export default function ParentCategoryField({ value, onChange, sortOrder, onSortChange, selfId }) {
  const [all, setAll] = useState([]);
  useEffect(() => {
    api.get('/categories/all?page=0&size=500').then(r => setAll(r.data.content || [])).catch(() => {});
  }, []);

  // a category can't move under itself or its own sub categories
  const blocked = new Set();
  if (selfId) {
    const add = (id) => { blocked.add(id); all.filter(c => c.parentId === id).forEach(c => add(c.id)); };
    add(selfId);
  }

  return (
    <>
      <div className="form-group">
        <label htmlFor="parentId">Parent category</label>
        <select id="parentId" value={value || ''} onChange={e => onChange(e.target.value)}>
          <option value="">— None (top level category) —</option>
          {categoryTree(all).filter(c => !blocked.has(c.id)).map(c => (
            <option key={c.id} value={c.id}>{'   '.repeat(c.depth)}{c.depth ? '└ ' : ''}{c.name}{c.active === false ? ' (hidden)' : ''}</option>
          ))}
        </select>
        <small>Sub category banana ho to parent chuno, jaise Posters › Anime. Sub category ke products parent page pe bhi dikhenge.</small>
      </div>
      <div className="form-group">
        <label htmlFor="sortOrder">Order in menu (optional)</label>
        <input id="sortOrder" type="number" min="0" step="1" value={sortOrder ?? ''} placeholder="e.g. 1 = first"
          onChange={e => onSortChange(e.target.value === '' ? '' : e.target.value)} />
        <small>Chhota number pehle dikhega (menu aur sub category tiles me).</small>
      </div>
    </>
  );
}
