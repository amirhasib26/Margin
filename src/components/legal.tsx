import { PageHead } from './ui';
export function Legal({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return <div className="wrap pb-10"><PageHead title={title}><p>{intro}</p></PageHead><div className="legal">{children}</div></div>;
}
