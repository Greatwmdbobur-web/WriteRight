export default function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card mx-auto mt-4 max-w-md border-t-4 border-t-brand-500">
      <h1 className="mb-6 text-2xl font-bold">{title}</h1>
      <div className="space-y-4">{children}</div>
    </section>
  );
}
