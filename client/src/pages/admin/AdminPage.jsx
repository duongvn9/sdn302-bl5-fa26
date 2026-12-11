import { useId } from 'react';

export default function AdminPage({ title, actions, children }) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <header className="admin-page-heading">
        <h1 id={headingId}>{title}</h1>
        {actions}
      </header>
      {children}
    </section>
  );
}
