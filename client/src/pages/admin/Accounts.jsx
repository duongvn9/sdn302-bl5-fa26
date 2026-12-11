import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Form, Modal, Spinner, Table } from 'react-bootstrap';
import api from '../../api/axios.js';
import { useAuth } from '../../context/AuthContext.jsx';

const emptyFilters = { search: '', role: '', status: '' };
const pageSizes = [10, 20, 50];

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
    <Modal show centered className="admin-account-dialog" onHide={onClose} backdrop={submitting ? 'static' : true} keyboard={!submitting}
      aria-labelledby="account-dialog-title">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton={!submitting}>
          <Modal.Title id="account-dialog-title" className="admin-account-dialog-title">{title}</Modal.Title>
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
            <div className="row g-3 mb-3">
              <Form.Group className="col-12 col-sm-4" controlId="account-family-name">
                <Form.Label>Họ</Form.Label>
                <Form.Control name="familyName" autoComplete="off" maxLength={120} required />
              </Form.Group>
              <Form.Group className="col-12 col-sm-4" controlId="account-middle-name">
                <Form.Label>Tên đệm</Form.Label>
                <Form.Control name="middleName" autoComplete="off" maxLength={120} />
              </Form.Group>
              <Form.Group className="col-12 col-sm-4" controlId="account-given-name">
                <Form.Label>Tên</Form.Label>
                <Form.Control name="givenName" autoComplete="off" maxLength={120} required />
              </Form.Group>
              <Form.Group className="col-12 col-sm-6" controlId="account-email">
                <Form.Label>Email</Form.Label>
                <Form.Control name="email" type="email" autoComplete="off" maxLength={254} required />
              </Form.Group>
              <Form.Group className="col-12 col-sm-6" controlId="account-phone">
                <Form.Label>Số điện thoại</Form.Label>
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

function AccountPagination({ page, pageSize, total, onPageChange, onPageSizeChange }) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const firstPage = Math.max(1, Math.min(page - 2, pageCount - 4));
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, index) => firstPage + index);

  return (
    <Card.Footer className="bg-white d-flex flex-wrap justify-content-between align-items-center gap-3 px-3 px-md-4 py-3">
      <Form.Group controlId="account-list-page-size" className="d-flex align-items-center gap-2">
        <Form.Label className="mb-0 small text-nowrap">Số dòng mỗi trang</Form.Label>
        <Form.Select size="sm" className="w-auto" value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}>
          {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
        </Form.Select>
      </Form.Group>

      {pageCount > 1 && (
        <nav className="d-flex flex-wrap align-items-center gap-1" aria-label="Phân trang tài khoản">
          <Button size="sm" variant="outline-secondary" disabled={page === 1} aria-label="Trang trước"
            onClick={() => onPageChange(page - 1)}>‹</Button>
          {pages.map((number) => (
            <Button key={number} size="sm" variant={number === page ? 'success' : 'outline-secondary'}
              aria-label={`Trang ${number}`} aria-current={number === page ? 'page' : undefined}
              onClick={() => onPageChange(number)}>{number}</Button>
          ))}
          <Button size="sm" variant="outline-secondary" disabled={page === pageCount} aria-label="Trang sau"
            onClick={() => onPageChange(page + 1)}>›</Button>
          <span className="ms-2 small text-body-secondary">Trang {page} / {pageCount}</span>
        </nav>
      )}
    </Card.Footer>
  );
}

export default function Accounts() {
  const { user, logout } = useAuth();
  const [view, setView] = useState({ ...emptyFilters, page: 1, pageSize: 20 });
  const [result, setResult] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const { page, pageSize, search, role, status } = view;
    setResult(null);
    setLoadError('');
    api.get('/users', {
      params: { page, pageSize, search: search || undefined, role: role || undefined, status: status || undefined },
      signal: controller.signal,
    })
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

  function applyFilters(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setView((current) => ({
      ...current,
      search: fields.get('search').trim(),
      role: fields.get('role'),
      status: fields.get('status'),
      page: 1,
    }));
  }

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
    setView((current) => ({ ...current, page: type === 'create' ? 1 : result?.page ?? current.page }));
  }

  const currentPage = result?.page ?? view.page;
  const firstRow = (currentPage - 1) * (result?.pageSize ?? view.pageSize) + 1;
  const hasFilters = Boolean(view.search || view.role || view.status);

  return (
    <section aria-labelledby="admin-accounts-title">
      <header className="admin-page-heading">
        <h1 id="admin-accounts-title">Quản lý tài khoản</h1>
        <Button className="admin-primary" variant="success" onClick={() => setAction({ type: 'create' })}>
          Cấp tài khoản
        </Button>
      </header>
      <Card className="admin-surface mb-3">
        <Card.Body className="px-3 px-md-4 py-3">
          <Form aria-label="Bộ lọc tài khoản" onSubmit={applyFilters}
            onReset={() => setView((current) => ({ ...current, ...emptyFilters, page: 1 }))}>
            <div className="row g-3 align-items-end">
              <Form.Group className="col-12 col-md" controlId="account-list-search">
                <Form.Label className="small fw-semibold">Tìm kiếm</Form.Label>
                <Form.Control name="search" type="search" placeholder="Họ tên hoặc tên tài khoản" maxLength={120} />
              </Form.Group>
              <Form.Group className="col-6 col-md-auto" controlId="account-list-role">
                <Form.Label className="small fw-semibold">Vai trò</Form.Label>
                <Form.Select name="role">
                  <option value="">Tất cả</option>
                  <option value="candidate">Thí sinh</option>
                  <option value="admin">Quản trị viên</option>
                </Form.Select>
              </Form.Group>
              <Form.Group className="col-6 col-md-auto" controlId="account-list-status">
                <Form.Label className="small fw-semibold">Trạng thái</Form.Label>
                <Form.Select name="status">
                  <option value="">Tất cả</option>
                  <option value="active">Hoạt động</option>
                  <option value="locked">Đã khóa</option>
                </Form.Select>
              </Form.Group>
              <div className="col-12 col-lg-auto d-flex flex-wrap gap-2">
                <Button type="submit" variant="success">Lọc</Button>
                <Button type="reset" variant="outline-secondary">Xóa lọc</Button>
              </div>
            </div>
          </Form>
        </Card.Body>
      </Card>
      {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{notice}</Alert>}
      {loadError ? (
        <Alert variant="danger" className="d-flex flex-wrap gap-3 align-items-center justify-content-between">
          {loadError}
          <Button size="sm" variant="outline-danger" onClick={() => setView((current) => ({ ...current }))}>Thử lại</Button>
        </Alert>
      ) : !result ? (
        <div className="py-5 text-center text-body-secondary" role="status">
          <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
          Đang tải tài khoản…
        </div>
      ) : (
        <Card className="admin-surface">
          <Card.Header className="bg-white px-3 px-md-4 py-3 fw-semibold">
            {result.users.length > 0 && (
              <>Hiển thị {firstRow.toLocaleString('vi-VN')}–{(firstRow + result.users.length - 1).toLocaleString('vi-VN')} trên </>
            )}
            {result.total.toLocaleString('vi-VN')} tài khoản
          </Card.Header>
          <Table responsive hover className="mb-0 align-middle">
            <thead className="table-light">
              <tr>
                <th scope="col" className="ps-3 ps-md-4 text-nowrap">STT</th>
                <th scope="col" aria-sort="ascending">
                  Họ và tên <span className="visually-hidden">(xếp theo tên A–Z)</span>
                </th>
                <th scope="col">Tên tài khoản</th>
                <th scope="col">Vai trò</th>
                <th scope="col">Trạng thái</th>
                <th scope="col" className="text-end pe-3 pe-md-4">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {result.users.map((account, index) => (
                <tr key={account.id}>
                  <td className="ps-3 ps-md-4 text-body-secondary">{firstRow + index}</td>
                  <th scope="row" className="fw-semibold">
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
                    <div className="admin-account-actions d-inline-flex gap-2 text-nowrap">
                      <Button size="sm" variant="outline-secondary" onClick={() => setAction({ type: 'reset', account })}>
                        Đặt lại mật khẩu
                      </Button>
                      {account.id !== user.id && (
                        <Button className="admin-account-lock" size="sm" variant={account.locked ? 'outline-success' : 'outline-danger'}
                          onClick={() => setAction({ type: account.locked ? 'unlock' : 'lock', account })}>
                          {account.locked ? 'Mở khóa' : 'Khóa'}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!result.users.length && (
                <tr>
                  <td colSpan={6} className="text-center py-4">
                    {hasFilters ? 'Không tìm thấy tài khoản phù hợp.' : 'Chưa có tài khoản.'}
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <AccountPagination page={currentPage} pageSize={result.pageSize} total={result.total}
            onPageChange={(page) => {
              if (page !== currentPage) setView((current) => ({ ...current, page }));
            }}
            onPageSizeChange={(pageSize) => setView((current) => ({ ...current, pageSize, page: 1 }))} />
        </Card>
      )}
      {action && <AccountDialog action={action} onClose={() => setAction(null)} onSaved={handleSaved} />}
    </section>
  );
}
