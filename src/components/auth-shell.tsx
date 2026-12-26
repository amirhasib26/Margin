export function AuthShell({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <div className="wrap section"><div className="mx-auto grid max-w-md gap-5">
      <div><h1 className="!text-4xl">{title}</h1><p className="muted mt-2">{intro}</p></div>
      <div className="panel">{children}</div>
    </div></div>
  );
}
export const Field = ({ label, hint, ...props }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <label className="field"><span className="label">{label}</span><input className="input" {...props} />{hint && <span className="hint">{hint}</span>}</label>
);
