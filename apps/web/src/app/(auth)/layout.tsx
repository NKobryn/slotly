/** Shared frame for the sign in and sign up pages. */
export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
      <div className="card p-6 shadow-sm sm:p-8">{children}</div>
    </div>
  );
}
