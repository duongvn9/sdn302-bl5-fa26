import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Form, Spinner, Table } from 'react-bootstrap';
import { Link, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import api from '../../api/axios.js';
import { useAuth } from '../../context/AuthContext.jsx';
import AccountDialog from './AccountDialog.jsx';
import AdminCreateButton from './AdminCreateButton.jsx';
import AdminPage from './AdminPage.jsx';

const emptyFilters = { search: '', role: '', status: '' };
const pageSizes = [10, 20, 50];

function AccountPagination({ page, pageSize, total, onPageChange, onPageSizeChange }) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const firstPage = Math.max(1, Math.min(page - 2, pageCount - 4));
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, index) => firstPage + index);

  return (
    <Card.Footer className="d-flex flex-wrap justify-content-between align-items-center gap-3">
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
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const { search: listSearch } = useLocation();
  const [reload, setReload] = useState(0);
  const [response, setResponse] = useState(null);
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1000000 ? requestedPage : 1;
  const requestedSize = Number(params.get('pageSize'));
  const pageSize = pageSizes.includes(requestedSize) ? requestedSize : 20;
  const search = (params.get('search') ?? '').trim().slice(0, 120);
  const requestedRole = params.get('role');
  const role = ['admin', 'candidate'].includes(requestedRole) ? requestedRole : '';
  const requestedStatus = params.get('status');
  const status = ['active', 'locked'].includes(requestedStatus) ? requestedStatus : '';
  const queryKey = JSON.stringify([page, pageSize, search, role, status]);
  const currentResponse = response?.queryKey === queryKey ? response : null;
  const result = currentResponse?.data;
  const loadError = currentResponse?.error;
  const loading = currentResponse?.reload !== reload;

  useEffect(() => {
    const controller = new AbortController();
    api.get('/users', {
      params: { page, pageSize, search: search || undefined, role: role || undefined, status: status || undefined },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResponse({ queryKey, reload, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResponse({ queryKey, reload, error: error.response?.data?.message || 'Không thể tải danh sách tài khoản.' });
        }
      });
    return () => controller.abort();
  }, [page, pageSize, search, role, status, queryKey, reload]);

  function refreshAccounts() {
    setReload((count) => count + 1);
  }

  function updateView(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (!value || (key === 'page' && value === 1)) next.delete(key);
      else next.set(key, String(value));
    }
    setParams(next, { replace: true });
  }

  function applyFilters(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    updateView({
      search: fields.get('search').trim(),
      role: fields.get('role'),
      status: fields.get('status'),
      page: 1,
    });
  }

  function handleCreated(_type, account) {
    setAction(null);
    setNotice(`Đã cấp tài khoản ${account.username}.`);
    updateView({ page: 1 });
    refreshAccounts();
  }

  const currentPage = result?.page ?? page;
  const firstRow = (currentPage - 1) * (result?.pageSize ?? pageSize) + 1;
  const lastRow = firstRow + (result?.users.length ?? 0) - 1;
  const rowNumberDigits = String(lastRow).length;
  const hasFilters = Boolean(search || role || status);

  return (
    <AdminPage title="Quản lý tài khoản" actions={(
      <AdminCreateButton onClick={() => setAction({ type: 'create' })}>Cấp tài khoản</AdminCreateButton>
    )}>
      <Card className="admin-surface mb-3">
        <Card.Body>
          <Form key={JSON.stringify([search, role, status])} aria-label="Bộ lọc tài khoản" onSubmit={applyFilters}
            onReset={() => updateView({ ...emptyFilters, page: 1 })}>
            <div className="row g-3 align-items-end">
              <Form.Group className="col-12 col-md" controlId="account-list-search">
                <Form.Label className="small fw-semibold">Tìm kiếm</Form.Label>
                <Form.Control name="search" type="search" defaultValue={search}
                  placeholder="Họ tên hoặc tên tài khoản" maxLength={120} />
              </Form.Group>
              <Form.Group className="col-6 col-md-auto" controlId="account-list-role">
                <Form.Label className="small fw-semibold">Vai trò</Form.Label>
                <Form.Select name="role" defaultValue={role}>
                  <option value="">Tất cả</option>
                  <option value="candidate">Thí sinh</option>
                  <option value="admin">Quản trị viên</option>
                </Form.Select>
              </Form.Group>
              <Form.Group className="col-6 col-md-auto" controlId="account-list-status">
                <Form.Label className="small fw-semibold">Trạng thái</Form.Label>
                <Form.Select name="status" defaultValue={status}>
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
      <Card className="admin-surface">
        <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span className="fw-semibold">
            {result ? (
              <>
                {result.users.length > 0 && (
                  <>Hiển thị {firstRow.toLocaleString('vi-VN')}–{lastRow.toLocaleString('vi-VN')} trên </>
                )}
                {result.total.toLocaleString('vi-VN')} tài khoản
              </>
            ) : 'Danh sách tài khoản'}
          </span>
          <Button size="sm" variant="outline-secondary" disabled={loading} onClick={refreshAccounts}>
            Làm mới
          </Button>
        </Card.Header>
        {loading ? (
          <Card.Body className="text-center py-4" role="status">
            <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
            Đang tải danh sách tài khoản…
          </Card.Body>
        ) : loadError ? (
          <Card.Body>
            <Alert variant="danger" className="d-flex flex-wrap gap-3 align-items-center justify-content-between mb-0">
              {loadError}
              <Button size="sm" variant="outline-danger" onClick={refreshAccounts}>Thử lại</Button>
            </Alert>
          </Card.Body>
        ) : (
          <>
            <Table responsive hover className="admin-data-table admin-account-table mb-0 align-middle">
              <colgroup>
                <col className="admin-account-number" style={{ '--admin-account-row-digits': rowNumberDigits }} />
                <col span={2} />
                <col className="admin-account-role" />
                <col className="admin-account-status" />
                <col className="admin-account-action" />
              </colgroup>
              <thead className="table-light text-center">
                <tr>
                  <th scope="col" className="text-nowrap">STT</th>
                  <th scope="col" aria-sort="ascending">
                    Họ và tên <span className="visually-hidden">(xếp theo tên A–Z)</span>
                  </th>
                  <th scope="col">Tên tài khoản</th>
                  <th scope="col">Vai trò</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col" className="text-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {result.users.map((account, index) => (
                  <tr key={account.id}>
                    <td className="text-center text-nowrap text-body-secondary">{firstRow + index}</td>
                    <th scope="row" className="text-start text-break fw-semibold">
                      {account.fullName} {account.id === user.id && <small className="text-body-secondary">(Bạn)</small>}
                    </th>
                    <td className="text-start text-break">
                      {account.username || <span className="text-body-secondary">Chưa được cấp</span>}
                    </td>
                    <td className="text-center text-nowrap">{account.role === 'admin' ? 'Quản trị viên' : 'Thí sinh'}</td>
                    <td className="text-center text-nowrap">
                      <Badge pill bg={account.locked ? 'danger-subtle' : 'success-subtle'}
                        text={account.locked ? 'danger-emphasis' : 'success-emphasis'}>
                        {account.locked ? 'Đã khóa' : 'Hoạt động'}
                      </Badge>
                    </td>
                    <td className="text-center">
                      <div className="admin-row-actions d-inline-flex text-nowrap">
                        <Button as={Link} to={{ pathname: `/admin/accounts/${account.id}`, search: listSearch }}
                          state={{ fromAccounts: true }} size="sm"
                          variant="outline-success" aria-label={`Quản lý tài khoản ${account.username || account.fullName}`}>
                          Quản lý
                        </Button>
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
                if (page !== currentPage) updateView({ page });
              }}
              onPageSizeChange={(pageSize) => updateView({ pageSize, page: 1 })} />
          </>
        )}
      </Card>
      {action && <AccountDialog action={action} onClose={() => setAction(null)} onSaved={handleCreated} />}
      <Outlet context={refreshAccounts} />
    </AdminPage>
  );
}
