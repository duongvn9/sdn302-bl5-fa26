import { useState } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';
import api from '../../api/axios.js';
import PasswordChecks, { passwordChecks } from '../../components/PasswordChecks.jsx';

function IssuedCredentials({ user, initialPassword, onDone }) {
  const [copyStatus, setCopyStatus] = useState('');

  async function copyCredentials() {
    try {
      await navigator.clipboard.writeText(`Tên tài khoản: ${user.username}\nMật khẩu ban đầu: ${initialPassword}`);
      setCopyStatus('Đã sao chép thông tin đăng nhập.');
    } catch {
      setCopyStatus('Bạn có thể chọn và sao chép trực tiếp từ hai ô bên trên.');
    }
  }

  return (
    <Modal show centered className="admin-dialog" backdrop="static" keyboard={false}
      aria-labelledby="issued-credentials-title">
      <Modal.Header>
        <Modal.Title id="issued-credentials-title" className="admin-dialog-title">Đã cấp tài khoản</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p>Gửi thông tin đăng nhập cho <strong>{user.fullName}</strong>. Mật khẩu chỉ hiển thị tại đây và người dùng phải đổi khi đăng nhập lần đầu.</p>
        <Form.Group className="mb-3" controlId="issued-username">
          <Form.Label>Tên tài khoản</Form.Label>
          <Form.Control className="font-monospace" value={user.username} readOnly />
        </Form.Group>
        <Form.Group controlId="issued-password">
          <Form.Label>Mật khẩu ban đầu</Form.Label>
          <Form.Control className="font-monospace" value={initialPassword} readOnly />
        </Form.Group>
        {copyStatus && <p role="status" className="small text-body-secondary mt-3 mb-0">{copyStatus}</p>}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={copyCredentials}>Sao chép thông tin</Button>
        <Button variant="success" onClick={onDone}>Hoàn tất</Button>
      </Modal.Footer>
    </Modal>
  );
}

export default function AccountDialog({ action, onClose, onSaved }) {
  const { account, type } = action;
  const creating = type === 'create';
  const resetting = type === 'reset';
  const needsUsername = resetting && !account.username;
  const title = {
    create: 'Cấp tài khoản',
    reset: 'Đặt lại mật khẩu',
    lock: 'Khóa tài khoản',
    unlock: 'Mở khóa tài khoản',
  }[type];
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const checks = passwordChecks(newPassword);
  const invalidPassword = resetting && !checks.every(({ passed }) => passed);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting || invalidPassword) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setSubmitting(true);
    try {
      if (creating) {
        const { data } = await api.post('/users', fields);
        setIssued(data);
        return;
      }
      const response = resetting
        ? await api.patch(`/users/${account.id}/password`, fields)
        : await api.patch(`/users/${account.id}/lock`, { locked: type === 'lock' });
      onSaved(type, response.data.user);
    } catch (error) {
      setError(error.response?.data?.message || 'Không thể lưu thay đổi. Vui lòng thử lại.');
      setSubmitting(false);
    }
  }

  if (issued) {
    return <IssuedCredentials {...issued} onDone={() => onSaved(type, issued.user)} />;
  }

  const cancelButton = <Button variant="outline-secondary" onClick={onClose} disabled={submitting}>Hủy</Button>;
  const requiredMark = <span className="text-danger" aria-hidden="true"> *</span>;

  return (
    <Modal show centered className="admin-dialog" onHide={onClose} backdrop={submitting ? 'static' : true} keyboard={!submitting}
      aria-labelledby="account-dialog-title">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton={!submitting} closeLabel="Đóng">
          <Modal.Title id="account-dialog-title" className="admin-dialog-title">{title}</Modal.Title>
        </Modal.Header>
        <Modal.Body className={creating ? 'admin-dialog-form' : undefined}>
          {error && <Alert variant="danger">{error}</Alert>}
          {account && (
            <p className="text-body-secondary">
              <strong>{account.fullName}</strong>
              {account.username && <> · {account.username}</>}
            </p>
          )}
          {creating && (
            <div className="row g-3 mb-3">
              <Form.Group className="col-12 col-sm-4" controlId="account-family-name">
                <Form.Label>Họ{requiredMark}</Form.Label>
                <Form.Control name="familyName" autoComplete="off" maxLength={120} required />
              </Form.Group>
              <Form.Group className="col-12 col-sm-4" controlId="account-middle-name">
                <Form.Label>Tên đệm</Form.Label>
                <Form.Control name="middleName" autoComplete="off" maxLength={120} />
              </Form.Group>
              <Form.Group className="col-12 col-sm-4" controlId="account-given-name">
                <Form.Label>Tên{requiredMark}</Form.Label>
                <Form.Control name="givenName" autoComplete="off" maxLength={120} required />
              </Form.Group>
              <Form.Group className="col-12 col-sm-6" controlId="account-email">
                <Form.Label>Email{requiredMark}</Form.Label>
                <Form.Control name="email" type="email" autoComplete="off" maxLength={254} required />
              </Form.Group>
              <Form.Group className="col-12 col-sm-6" controlId="account-phone">
                <Form.Label>Số điện thoại{requiredMark}</Form.Label>
                <Form.Control name="phoneNumber" type="tel" autoComplete="off" maxLength={32} required />
              </Form.Group>
            </div>
          )}
          {needsUsername && (
            <Form.Group className="mb-3" controlId="account-username">
              <Form.Label>Tên tài khoản</Form.Label>
              <Form.Control name="username" autoCapitalize="none" autoComplete="off" spellCheck={false}
                pattern="[A-Za-z0-9][A-Za-z0-9._\x2d]{0,63}" maxLength={64} required
                aria-describedby="account-username-help" />
              <Form.Text id="account-username-help">Bắt đầu bằng chữ hoặc số. Có thể dùng dấu chấm, gạch dưới và gạch ngang.</Form.Text>
            </Form.Group>
          )}
          {creating && (
            <Form.Group className="mb-3" controlId="account-role">
              <Form.Label>Vai trò</Form.Label>
              <Form.Select name="role" defaultValue="candidate">
                <option value="candidate">Thí sinh</option>
                <option value="admin">Quản trị viên</option>
              </Form.Select>
            </Form.Group>
          )}
          {resetting && (
            <Form.Group controlId="account-password">
              <Form.Label>Mật khẩu tạm</Form.Label>
              <Form.Control name="password" type="password" autoComplete="new-password" minLength={8} required
                value={newPassword} onChange={(event) => setNewPassword(event.target.value)}
                aria-describedby="account-password-checks" />
              <PasswordChecks id="account-password-checks" checks={checks} />
            </Form.Group>
          )}
          {resetting && (
            <p className="mt-3 mb-0 text-body-secondary">
              Các phiên hiện tại sẽ hết hiệu lực. Người dùng cần đổi mật khẩu tạm khi đăng nhập lại.
            </p>
          )}
          {type === 'lock' && (
            <p className="mb-0">Tài khoản sẽ bị đăng xuất và không thể đăng nhập cho đến khi được mở khóa.</p>
          )}
          {type === 'unlock' && <p className="mb-0">Người dùng có thể đăng nhập lại bằng mật khẩu hiện tại.</p>}
        </Modal.Body>
        <Modal.Footer className={creating ? 'admin-dialog-compact-footer' : undefined}>
          {!creating && cancelButton}
          <Button type="submit" variant={type === 'lock' ? 'danger' : 'success'} disabled={submitting || invalidPassword}>
            {submitting ? 'Đang lưu…' : title}
          </Button>
          {creating && cancelButton}
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
