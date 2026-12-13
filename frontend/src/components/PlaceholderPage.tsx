// Halaman kosong sementara. Ganti dengan isi halaman asli saat issue-nya dikerjakan.

interface Props {
  title: string
  issue: string
}

export function PlaceholderPage({ title, issue }: Props) {
  return (
    <section>
      <h1 className="mb-4 text-title font-semibold">{title}</h1>
      <p className="text-muted">Halaman ini masih kosong. Dikerjakan di {issue}.</p>
    </section>
  )
}
