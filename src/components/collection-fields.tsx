export function CollectionFields({ values }: { values?: { id?: string; name?: string; description?: string; visibility?: string } }) {
  return (
    <>
      {values?.id && <input type="hidden" name="id" value={values.id} />}
      <label className="field"><span className="label">Name</span><input className="input" name="name" required maxLength={80} defaultValue={values?.name} placeholder="Final exam resources" /></label>
      <label className="field"><span className="label">Description <span className="hint">(optional)</span></span><textarea className="input" name="description" maxLength={400} defaultValue={values?.description} /></label>
      <label className="field"><span className="label">Who can see it</span>
        <select className="input" name="visibility" defaultValue={values?.visibility ?? 'private'}>
          <option value="private">Private: only you</option><option value="unlisted">Unlisted: anyone with the link</option><option value="public">Public: shown on your profile</option>
        </select></label>
    </>
  );
}
