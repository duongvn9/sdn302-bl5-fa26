export function passwordChecks(password, confirmation) {
  const checks = [
    { label: 'Ít nhất 8 ký tự', passed: password.length >= 8 },
    { label: 'Không vượt quá 72 byte', passed: password.length > 0 && new TextEncoder().encode(password).length <= 72 },
  ];
  if (confirmation !== undefined) {
    checks.push({ label: 'Mật khẩu xác nhận khớp', passed: Boolean(password) && password === confirmation });
  }
  return checks;
}

export default function PasswordChecks({ id, checks }) {
  return (
    <ul id={id} className="list-unstyled small mb-0 mt-2" aria-label="Điều kiện mật khẩu">
      {checks.map(({ label, passed }) => (
        <li key={label} className={passed ? 'text-success-emphasis' : 'text-body-secondary'}>
          <span aria-hidden="true">{passed ? '✓' : '○'}</span>{' '}
          <span className="visually-hidden">{passed ? 'Đạt. ' : 'Chưa đạt. '}</span>
          {label}
        </li>
      ))}
    </ul>
  );
}
