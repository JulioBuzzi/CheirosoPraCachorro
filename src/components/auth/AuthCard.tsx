import { LogoMark } from "../Logo";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="paw-bg flex min-h-[70vh] items-center justify-center bg-gradient-to-br from-pink-50 to-brand-50 px-4 py-12">
      <div className="card w-full max-w-lg animate-pop p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <LogoMark className="h-16 w-16" />
          <h1 className="mt-3 text-3xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-ink-soft">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
