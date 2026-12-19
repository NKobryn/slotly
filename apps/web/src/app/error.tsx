'use client';

import { useEffect } from 'react';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold">Щось пішло не так</h1>
      <p className="mt-3 text-stone-600">
        Сервер не відповідає або сталася помилка. Спробуйте ще раз за хвилину.
      </p>
      <button type="button" onClick={reset} className="btn-primary mt-8">
        Спробувати ще раз
      </button>
    </div>
  );
}
