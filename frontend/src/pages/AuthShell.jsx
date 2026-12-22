import { Link } from 'react-router-dom';
import { Brand } from '../components/Layout.jsx';

/** Split layout: a quiet form on one side, a live preview of the member progress bar on the other. */
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex min-h-screen flex-col px-5 py-8 sm:px-10 lg:min-h-0 lg:px-16">
        <Link to="/" className="w-fit"><Brand /></Link>
        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="mt-2 text-[15px] text-ink-soft">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-sm text-ink-soft">{footer}</p>
        </div>
      </div>

      <aside className="hidden bg-brand-700 p-12 text-white lg:flex lg:flex-col lg:justify-center" aria-hidden>
        <div className="mx-auto w-full max-w-md">
          <p className="font-display text-4xl font-bold leading-[1.1]">Everyone in the group, accounted for.</p>
          <p className="mt-4 text-[17px] text-white/75">
            Each segment is a teammate. It fills the moment they confirm their upload.
          </p>
          <div className="mt-10 rounded-2xl bg-white p-5 text-ink shadow-pop">
            <p className="text-sm font-semibold">Product Prototype Demo</p>
            <p className="text-[13px] text-ink-mute">Team Atlas</p>
            <div className="mt-4 flex gap-1">
              <span className="h-3 flex-1 rounded-full bg-brand-500" />
              <span className="h-3 flex-1 rounded-full bg-brand-500" />
              <span className="h-3 flex-1 rounded-full bg-black/10" />
              <span className="h-3 flex-1 rounded-full bg-black/10" />
            </div>
            <p className="mt-2.5 text-[13px] text-ink-soft">2 of 4 confirmed</p>
          </div>
        </div>
      </aside>
    </div>
  );
}
