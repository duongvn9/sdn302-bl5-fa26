import { Button } from 'react-bootstrap';

export default function AdminCreateButton({ children, onClick }) {
  return (
    <Button className="admin-primary d-inline-flex align-items-center gap-2" variant="success" onClick={onClick}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none"
        stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M10 3v14M3 10h14" />
      </svg>
      {children}
    </Button>
  );
}
