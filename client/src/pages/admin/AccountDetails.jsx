import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Modal, Spinner } from 'react-bootstrap';
import { useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import api from '../../api/axios.js';
import { useAuth } from '../../context/AuthContext.jsx';
import AccountDialog from './AccountDialog.jsx';

const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
});

function formatDate(value) {
  return value ? dateFormatter.format(new Date(value)) : '—';
}

function DetailsCard({ title, fields }) {
  return (
    <Card className="admin-surface">
      <Card.Header as="h2" className="admin-card-title">{title}</Card.Header>
      <Card.Body>
        <dl className="row g-3 mb-0">
          {fields.map(([label, value]) => (
            <div key={label} className="col-12 col-sm-6 col-lg-4">
              <dt className="small text-body-secondary fw-semibold mb-1">{label}</dt>
              <dd className="mb-0 text-break">{value || '—'}</dd>
            </div>
          ))}
        </dl>
      </Card.Body>
    </Card>
  );
}

export default function AccountDetails() {
  const { accountId } = useParams();
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const refreshAccounts = useOutletContext();
  const { user, logout } = useAuth();
  const [account, setAccount] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [action, setAction] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setAccount(null);
    setLoadError('');
    api.get(`/users/${encodeURIComponent(accountId)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setAccount(data.user);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLoadError(error.response?.data?.message || 'Không thể tải thông tin tài khoản.');
        }
      });
    return () => controller.abort();
  }, [accountId, reload]);

  function closeDetails() {
    if (state?.fromAccounts) {
      navigate(-1);
    } else {
      navigate({ pathname: '/admin/accounts', search }, { replace: true });
    }
  }

  function handleSaved(type, updatedAccount) {
    setAction(null);
    if (type === 'reset' && updatedAccount.id === user.id) {
      logout();
      return;
    }
    const messages = {
      reset: `Đã đặt lại mật khẩu của ${updatedAccount.fullName}.`,
      lock: `Đã khóa tài khoản của ${updatedAccount.fullName}.`,
      unlock: `Đã mở khóa tài khoản của ${updatedAccount.fullName}.`,
    };
    setNotice(messages[type]);
    refreshAccounts();
    setReload((count) => count + 1);
  }

  if (action) {
    return <AccountDialog action={action} onClose={() => setAction(null)} onSaved={handleSaved} />;
  }

  return (
    <Modal show centered scrollable size="lg" className="admin-account-dialog" onHide={closeDetails}
      aria-labelledby="account-details-title">
      <Modal.Header closeButton closeLabel="Đóng chi tiết tài khoản">
        <Modal.Title id="account-details-title" className="admin-account-dialog-title">Chi tiết tài khoản</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{notice}</Alert>}
        {loadError ? (
          <Alert variant="danger" className="d-flex flex-wrap gap-3 align-items-center justify-content-between">
            {loadError}
            <Button size="sm" variant="outline-danger" onClick={() => setReload((count) => count + 1)}>Thử lại</Button>
          </Alert>
        ) : !account ? (
          <div className="py-5 text-center text-body-secondary" role="status">
            <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
            Đang tải thông tin tài khoản…
          </div>
        ) : (
          <div className="d-grid gap-3">
            <DetailsCard title="Thông tin cá nhân" fields={[
              ['Họ và tên', <strong>{account.fullName}</strong>],
              ['Email', account.email],
              ['Số điện thoại', account.phoneNumber],
              ['Họ', account.familyName],
              ['Tên đệm', account.middleName],
              ['Tên', account.givenName],
            ]} />
            <DetailsCard title="Thông tin đăng nhập" fields={[
              ['Tên tài khoản', account.username || 'Chưa được cấp'],
              ['Vai trò', account.role === 'admin' ? 'Quản trị viên' : 'Thí sinh'],
              ['Trạng thái', (
                <Badge pill bg={account.locked ? 'danger-subtle' : 'success-subtle'}
                  text={account.locked ? 'danger-emphasis' : 'success-emphasis'}>
                  {account.locked ? 'Đã khóa' : 'Hoạt động'}
                </Badge>
              )],
              ['Ngày tạo', formatDate(account.createdAt)],
              ['Cập nhật lần cuối', formatDate(account.updatedAt)],
            ]} />
          </div>
        )}
      </Modal.Body>
      <Modal.Footer className="admin-account-actions">
        {account && (
          <>
            <Button size="sm" variant="outline-secondary" onClick={() => setAction({ type: 'reset', account })}>
              Đặt lại mật khẩu
            </Button>
            {account.id !== user.id && (
              <Button className="admin-account-lock" size="sm" variant={account.locked ? 'outline-success' : 'outline-danger'}
                onClick={() => setAction({ type: account.locked ? 'unlock' : 'lock', account })}>
                {account.locked ? 'Mở khóa' : 'Khóa'}
              </Button>
            )}
          </>
        )}
        <Button size="sm" variant="outline-secondary" onClick={closeDetails}>Đóng</Button>
      </Modal.Footer>
    </Modal>
  );
}
