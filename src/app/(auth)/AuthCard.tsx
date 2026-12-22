export default function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card mx-auto max-w-md">
      <h1 className="mb-6 text-2xl font-bold">{title}</h1>
      <div className="space-y-4">{children}</div>
    </section>
  );
}
