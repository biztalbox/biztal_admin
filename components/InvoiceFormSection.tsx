'use client';

import type { ReactNode } from 'react';

type Props = { title: string; children: ReactNode };

export default function InvoiceFormSection({ title, children }: Props) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white overflow-hidden">
      <h2 className="px-5 py-2.5 text-sm font-semibold text-gray-800 bg-gray-50 border-b border-gray-200">
        {title}
      </h2>
      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">{children}</div>
    </section>
  );
}
