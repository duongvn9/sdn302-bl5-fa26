import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Container, Form, Modal, Spinner, Table } from 'react-bootstrap';
import api from '../../api/axios.js';
import { useAuth } from '../../context/AuthContext.jsx';

function AccountDialog({ action, onClose, onSaved }) {
  const { account, type } = action;
  const creating = type === 'create';
  const resetting = type === 'reset';
  const needsUsername = creating || (resetting && !account.username);
  const changingPassword = creating || resetting;
  const title = {
    create: 'Cấp tài khoản',
    reset: 'Đặt lại mật khẩu',
    lock: 'Khóa tài khoản',
    unlock: 'Mở khóa tài khoản',
  }[type];
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setSubmitting(true);
    try {
      let response;
      if (creating) {
        response = await api.post('/users', fields);
      } else if (resetting) {
        response = await api.patch(`/users/${account.id}/password`, fields);
      } else {
        response = await api.patch(`/users/${account.id}/lock`, { locked: type === 'lock' });
      }
      onSaved(type, response.data.user);
    } catch (error) {
      setError(error.response?.data?.message || 'Không thể lưu thay đổi. Vui lòng thử lại.');
      setSubmitting(false);
    }
  }

  return (
    <Modal show centered onHide={onClose} backdrop={submitting ? 'static' : true} keyboard={!submitting}
      aria-labelledby="account-dialog-title">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton={!submitting}>
          <Modal.Title id="account-dialog-title">{title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          {account && (
            <p className="text-body-secondary">
              <strong>{account.fullName}</strong>
              {account.username && <> · {account.username}</>}
            </p>
          )}
          {creating && (
            <Form.Group className="mb-3" controlId="account-full-name">
              <Form.Label>Họ và tên</Form.Label>
              <Form.Control name="fullName" maxLength={120} required />
            </Form.Group>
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
          {changingPassword && (
            <Form.Group controlId="account-password">
              <Form.Label>{creating ? 'Mật khẩu ban đầu' : 'Mật khẩu mới'}</Form.Label>
              <Form.Control name="password" type="password" autoComplete="new-password" minLength={8} required
                aria-describedby="account-password-help" />
              <Form.Text id="account-password-help">Ít nhất 8 ký tự.</Form.Text>
            </Form.Group>
          )}
          {resetting && <p className="mt-3 mb-0 text-body-secondary">Các phiên hiện tại sẽ hết hiệu lực.</p>}
          {type === 'lock' && (
            <p className="mb-0">Tài khoản sẽ bị đăng xuất và không thể đăng nhập cho đến khi được mở khóa.</p>
          )}
          {type === 'unlock' && <p className="mb-0">Người dùng có thể đăng nhập lại bằng mật khẩu hiện tại.</p>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose} disabled={submitting}>Hủy</Button>
          <Button type="submit" variant={type === 'lock' ? 'danger' : 'success'} disabled={submitting}>
            {submitting ? 'Đang lưu…' : title}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}

export default function Accounts() {
  const { user, logout } = useAuth();
  const [view, setView] = useState({ page: 1 });
  const [result, setResult] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setLoadError('');
    api.get('/users', { params: { page: view.page }, signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLoadError(error.response?.data?.message || 'Không thể tải danh sách tài khoản.');
        }
      });
    return () => controller.abort();
  }, [view]);

  function handleSaved(type, account) {
    setAction(null);
    if (type === 'reset' && account.id === user.id) {
      logout();
      return;
    }
    const messages = {
      create: `Đã cấp tài khoản ${account.username}.`,
      reset: `Đã đặt lại mật khẩu của ${account.fullName}.`,
      lock: `Đã khóa tài khoản của ${account.fullName}.`,
      unlock: `Đã mở khóa tài khoản của ${account.fullName}.`,
    };
    setNotice(messages[type]);
    setView({ page: type === 'create' ? 1 : view.page });
  }

  const pageCount = Math.ceil((result?.total ?? 0) / (result?.pageSize ?? 20));

  return (
    <main className="bg-body-tertiary min-vh-100">
      <Container className="py-4 py-md-5">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <h1 className="h2 mb-0">Quản lý tài khoản</h1>
          <Button variant="success" onClick={() => setAction({ type: 'create' })}>Cấp tài khoản</Button>
        </div>
        {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{notice}</Alert>}
        {loadError ? (
          <Alert variant="danger" className="d-flex flex-wrap gap-3 align-items-center justify-content-between">
            {loadError}
            <Button size="sm" variant="outline-danger" onClick={() => setView({ page: view.page })}>Thử lại</Button>
          </Alert>
        ) : !result ? (
          <div className="py-5 text-center text-body-secondary" role="status">
            <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
            Đang tải tài khoản…
          </div>
        ) : (
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-white px-3 px-md-4 py-3 fw-semibold">
              {result.total.toLocaleString('vi-VN')} tài khoản
            </Card.Header>
            <Table responsive hover className="mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th scope="col" className="ps-3 ps-md-4">Họ và tên</th>
                  <th scope="col">Tên tài khoản</th>
                  <th scope="col">Vai trò</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col" className="text-end pe-3 pe-md-4">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {result.users.map((account) => (
                  <tr key={account.id}>
                    <th scope="row" className="ps-3 ps-md-4 fw-semibold">
                      {account.fullName} {account.id === user.id && <small className="text-body-secondary">(Bạn)</small>}
                    </th>
                    <td>{account.username || <span className="text-body-secondary">Chưa được cấp</span>}</td>
                    <td className="text-nowrap">{account.role === 'admin' ? 'Quản trị viên' : 'Thí sinh'}</td>
                    <td>
                      <Badge pill bg={account.locked ? 'danger-subtle' : 'success-subtle'}
                        text={account.locked ? 'danger-emphasis' : 'success-emphasis'}>
                        {account.locked ? 'Đã khóa' : 'Hoạt động'}
                      </Badge>
                    </td>
                    <td className="text-end pe-3 pe-md-4">
                      <div className="d-inline-flex gap-2 text-nowrap">
                        <Button size="sm" variant="outline-secondary" onClick={() => setAction({ type: 'reset', account })}>
                          Đặt lại mật khẩu
                        </Button>
                        {account.id !== user.id && (
                          <Button size="sm" variant={account.locked ? 'outline-success' : 'outline-danger'}
                            onClick={() => setAction({ type: account.locked ? 'unlock' : 'lock', account })}>
                            {account.locked ? 'Mở khóa' : 'Khóa'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!result.users.length && <tr><td colSpan={5} className="text-center py-4">Chưa có tài khoản.</td></tr>}
              </tbody>
            </Table>
            {pageCount > 1 && (
              <Card.Footer className="bg-white d-flex justify-content-end align-items-center gap-3 px-3 px-md-4">
                <Button size="sm" variant="outline-secondary" disabled={view.page === 1}
                  onClick={() => setView({ page: view.page - 1 })}>Trước</Button>
                <span>Trang {view.page} / {pageCount}</span>
                <Button size="sm" variant="outline-secondary" disabled={view.page >= pageCount}
                  onClick={() => setView({ page: view.page + 1 })}>Sau</Button>
              </Card.Footer>
            )}
          </Card>
        )}
        {action && <AccountDialog action={action} onClose={() => setAction(null)} onSaved={handleSaved} />}
      </Container>
    </main>
  );
}
