import { signIn } from '@/lib/actions/auth'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams

  return (
    <main className="mx-auto max-w-sm py-8">
      <div className="card p-6">
        <h1 className="mb-6 font-display text-xl font-bold uppercase tracking-tight text-ink">
          Teacher login
        </h1>
        {error && <p className="banner-error">{error}</p>}
        <form action={signIn} className="flex flex-col gap-4">
          <input name="email" type="email" placeholder="Email" required className="field" />
          <input
            name="password"
            type="password"
            placeholder="Password"
            required
            className="field"
          />
          <button type="submit" className="btn-primary">
            Log in
          </button>
        </form>
      </div>
    </main>
  )
}
