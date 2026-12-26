import { requireAdmin } from '@/lib/auth';
import { catalog } from '@/lib/notes';
import { saveCatalogItem, deleteCatalogItem } from '@/actions/admin';
import { ActionForm, Submit } from '@/components/forms';

type Item = { id: string; name: string; kind?: string; city?: string | null; description?: string };

function Fields({ table, item }: { table: string; item?: Item }) {
  return (
    <>
      <input type="hidden" name="table" value={table} />{item && <input type="hidden" name="id" value={item.id} />}
      <input className="input" name="name" required minLength={2} defaultValue={item?.name} aria-label="Name" placeholder="Name" />
      {table === 'institutions' && <div className="flex gap-2"><select className="input" name="kind" aria-label="Kind" defaultValue={item?.kind ?? 'university'}>{['university', 'college', 'school', 'other'].map((k) => <option key={k}>{k}</option>)}</select><input className="input" name="city" aria-label="City" placeholder="City" defaultValue={item?.city ?? ''} /></div>}
      {table === 'subjects' && <input className="input" name="description" maxLength={300} aria-label="Description" placeholder="Description" defaultValue={item?.description} />}
    </>
  );
}

export default async function Catalog() {
  await requireAdmin();
  const c = await catalog();
  const groups: [string, string, Item[]][] = [['institutions', 'Institutions', c.institutions], ['subjects', 'Subjects', c.subjects], ['departments', 'Departments', c.departments]];
  return (
    <div className="grid gap-8"><h1>Catalogue</h1>
      {groups.map(([table, title, items]) => (
        <section key={table}><h2 className="!text-xl mb-3">{title}</h2>
          <ActionForm action={saveCatalogItem} className="panel mb-3 grid gap-2"><p className="label">Add</p><Fields table={table} /><div><Submit className="btn btn-sm btn-primary">Add</Submit></div></ActionForm>
          <ul className="rows">{items.map((i) => (
            <li key={i.id} className="border-b border-line py-2"><details><summary className="cursor-pointer py-1">{i.name}</summary>
              <ActionForm action={saveCatalogItem} className="mt-2 grid gap-2"><Fields table={table} item={i} /><div><Submit className="btn btn-sm">Save changes</Submit></div></ActionForm>
              <ActionForm action={deleteCatalogItem} className="mt-2 grid gap-2"><input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={i.id} /><div><Submit className="btn btn-sm btn-danger">Delete</Submit></div></ActionForm>
            </details></li>))}</ul>
        </section>))}
    </div>
  );
}
