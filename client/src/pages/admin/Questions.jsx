// Trang quản trị ngân hàng câu hỏi (M2.7): bảng, lọc, tìm, phân trang, thêm/sửa/xóa.
// Ảnh: nhập đường dẫn ảnh (mỗi dòng một đường dẫn, ví dụ /images/q036.webp).
// TODO (M2.5): thay ô nhập đường dẫn bằng nút upload ảnh khi API upload xong.
import { useEffect, useRef, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import api from '../../api/axios.js';
import AdminPage from './AdminPage.jsx';

const KEYS = ['1', '2', '3', '4'];
const pageSizes = [10, 20, 50];

const emptyForm = {
  content: '',
  options: KEYS.map((key) => ({ key, text: '' })),
  correctKey: '1',
  category: '',
  isCritical: false,
  imagesText: '', // mỗi dòng một đường dẫn ảnh
  licenseTypes: [], // id các hạng dùng câu này; khi thi chỉ lấy câu có id hạng của ca thi
};

// Phân trang cùng kiểu với trang Quản lý tài khoản.
function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const firstPage = Math.max(1, Math.min(page - 2, pageCount - 4));
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, index) => firstPage + index);

  return (
    <Card.Footer className="d-flex flex-wrap justify-content-between align-items-center gap-3">
      <Form.Group controlId="question-list-page-size" className="d-flex align-items-center gap-2">
        <Form.Label className="mb-0 small text-nowrap">Số dòng mỗi trang</Form.Label>
        <Form.Select size="sm" className="w-auto" value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}>
          {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
        </Form.Select>
      </Form.Group>

      {pageCount > 1 && (
        <nav className="d-flex flex-wrap align-items-center gap-1" aria-label="Phân trang câu hỏi">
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

export default function Questions() {
  const [result, setResult] = useState(null); // null = đang tải; { items, total }
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [categories, setCategories] = useState([]);
  const [licenseTypes, setLicenseTypes] = useState([]); // cho ô chọn "Dùng cho hạng" trong form

  // Bộ lọc. searchInput là ô đang gõ, search là từ khóa đã bấm "Lọc".
  const [category, setCategory] = useState('');
  const [isCritical, setIsCritical] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [show, setShow] = useState(false);
  const [editingId, setEditingId] = useState(null); // null = đang thêm mới
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');

  // Tải danh sách chủ đề một lần cho ô lọc và ô chọn chủ đề trong form.
  useEffect(() => {
    api.get('/categories')
      .then((res) => setCategories(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Không tải được danh sách chủ đề.'));
    api.get('/license-types')
      .then((res) => setLicenseTypes(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Không tải được danh sách hạng bằng.'));
  }, []);

  // Tải câu hỏi mỗi khi đổi trang hoặc bộ lọc.
  // Đánh số mỗi lần gọi: nếu có lần gọi mới hơn thì bỏ qua kết quả của lần cũ (tránh ghi đè sai).
  const latestRequest = useRef(0);
  async function load() {
    const requestId = ++latestRequest.current;
    try {
      const params = { page, limit: pageSize };
      if (category) params.category = category;
      if (isCritical) params.isCritical = isCritical;
      if (search) params.search = search;
      const res = await api.get('/questions', { params });
      if (requestId === latestRequest.current) setResult(res.data);
    } catch (err) {
      if (requestId !== latestRequest.current) return;
      setResult({ items: [], total: 0 });
      setError(err.response?.data?.message || 'Không tải được danh sách câu hỏi.');
    }
  }

  useEffect(() => {
    load();
  }, [page, pageSize, category, isCritical, search]);

  function applyFilters(e) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  function resetFilters() {
    setCategory('');
    setIsCritical('');
    setSearchInput('');
    setSearch('');
    setPage(1);
  }

  function openAdd() {
    setEditingId(null);
    // Câu mới mặc định thuộc hạng B (hạng chính), admin bỏ/tick thêm nếu cần.
    const licenseB = licenseTypes.find((lt) => lt.code === 'B');
    setForm({ ...emptyForm, licenseTypes: licenseB ? [licenseB._id] : [] });
    setFormError('');
    setShow(true);
  }

  function openEdit(q) {
    setEditingId(q._id);
    // Giữ nguyên mọi đáp án đang có (kể cả key lạ), rồi bù ô trống bằng các key "1".."4" chưa dùng
    // để luôn có ít nhất 4 ô. Nhờ vậy sửa câu hỏi không làm mất đáp án.
    const options = q.options.map((o) => ({ key: o.key, text: o.text }));
    for (const key of KEYS) {
      if (options.length >= 4) break;
      if (!options.some((o) => o.key === key)) options.push({ key, text: '' });
    }
    setForm({
      content: q.content,
      options,
      correctKey: q.correctKey,
      category: q.category?._id || '',
      isCritical: q.isCritical,
      imagesText: (q.images || []).join('\n'),
      licenseTypes: (q.licenseTypes || []).map(String),
    });
    setFormError('');
    setShow(true);
  }

  function setOptionText(index, text) {
    const options = form.options.map((o, i) => (i === index ? { ...o, text } : o));
    setForm({ ...form, options });
  }

  // Tick / bỏ tick một hạng trong ô "Dùng cho hạng".
  function toggleLicense(id) {
    const licenseTypes = form.licenseTypes.includes(id)
      ? form.licenseTypes.filter((x) => x !== id)
      : [...form.licenseTypes, id];
    setForm({ ...form, licenseTypes });
  }

  async function handleSave(e) {
    e.preventDefault();
    // Câu không thuộc hạng nào thì không bao giờ được bốc vào đề thi.
    if (form.licenseTypes.length === 0) {
      setFormError('Vui lòng chọn ít nhất một hạng bằng dùng câu hỏi này.');
      return;
    }
    const body = {
      content: form.content,
      // Bỏ các ô đáp án để trống; key giữ nguyên để chấm theo key.
      options: form.options.filter((o) => o.text.trim()),
      correctKey: form.correctKey,
      category: form.category || undefined,
      isCritical: form.isCritical,
      images: form.imagesText.split('\n').map((s) => s.trim()).filter(Boolean),
      licenseTypes: form.licenseTypes,
    };
    try {
      if (editingId) {
        await api.put(`/questions/${editingId}`, body);
      } else {
        await api.post('/questions', body);
      }
      setShow(false);
      setNotice(editingId ? 'Đã cập nhật câu hỏi.' : 'Đã thêm câu hỏi.');
      load();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Không lưu được câu hỏi.');
    }
  }

  async function handleDelete(q) {
    if (!window.confirm('Xóa câu hỏi này?')) return;
    try {
      await api.delete(`/questions/${q._id}`);
      setError('');
      setNotice('Đã xóa câu hỏi.');
      // Xóa câu cuối cùng của trang cuối thì lùi một trang để không hiện trang trống.
      if (result.items.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (err) {
      setNotice('');
      setError(err.response?.data?.message || 'Không xóa được câu hỏi.');
    }
  }

  const firstRow = (page - 1) * pageSize + 1;
  const hasFilters = Boolean(search || category || isCritical);

  return (
    <AdminPage
      title="Ngân hàng câu hỏi"
      actions={<Button variant="success" className="admin-primary" onClick={openAdd}>Thêm câu hỏi</Button>}
    >
      {/* Bộ lọc */}
      <Card className="admin-surface mb-3">
        <Card.Body>
          <Form aria-label="Bộ lọc câu hỏi" onSubmit={applyFilters} onReset={resetFilters}>
            <div className="row g-3 align-items-end">
              <Form.Group className="col-12 col-md" controlId="question-list-search">
                <Form.Label className="small fw-semibold">Tìm kiếm</Form.Label>
                <Form.Control type="search" placeholder="Nội dung câu hỏi" maxLength={120}
                  value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
              </Form.Group>
              <Form.Group className="col-6 col-md-auto" controlId="question-list-category">
                <Form.Label className="small fw-semibold">Chủ đề</Form.Label>
                <Form.Select value={category}
                  onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
                  <option value="">Tất cả</option>
                  {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </Form.Select>
              </Form.Group>
              <Form.Group className="col-6 col-md-auto" controlId="question-list-critical">
                <Form.Label className="small fw-semibold">Loại câu</Form.Label>
                <Form.Select value={isCritical}
                  onChange={(e) => { setIsCritical(e.target.value); setPage(1); }}>
                  <option value="">Tất cả</option>
                  <option value="true">Câu điểm liệt</option>
                  <option value="false">Câu thường</option>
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
      {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}

      {result === null ? (
        <div className="py-5 text-center text-body-secondary" role="status">
          <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
          Đang tải câu hỏi…
        </div>
      ) : (
        <Card className="admin-surface">
          <Card.Header className="fw-semibold">
            {result.items.length > 0 && (
              <>Hiển thị {firstRow.toLocaleString('vi-VN')}–{(firstRow + result.items.length - 1).toLocaleString('vi-VN')} trên </>
            )}
            {result.total.toLocaleString('vi-VN')} câu hỏi
          </Card.Header>
          <Table responsive hover className="mb-0 align-middle">
            <thead className="table-light text-center">
              <tr>
                <th scope="col" className="text-nowrap">Số</th>
                <th scope="col">Nội dung</th>
                <th scope="col">Chủ đề</th>
                <th scope="col">Ảnh</th>
                <th scope="col" className="text-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((q) => (
                <tr key={q._id}>
                  <td className="text-center text-nowrap text-body-secondary">{q.number ?? '-'}</td>
                  <td className="text-start text-break">
                    {q.content}{' '}
                    {q.isCritical && <Badge pill bg="danger-subtle" text="danger-emphasis">Điểm liệt</Badge>}
                  </td>
                  <td className="text-start">{q.category?.name}</td>
                  <td className="text-center">{q.images?.length || 0}</td>
                  <td className="text-center text-nowrap">
                    <Button size="sm" variant="outline-success" className="me-2" onClick={() => openEdit(q)}>
                      Sửa
                    </Button>
                    <Button size="sm" variant="outline-danger" onClick={() => handleDelete(q)}>
                      Xóa
                    </Button>
                  </td>
                </tr>
              ))}
              {result.items.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-4">
                    {hasFilters ? 'Không tìm thấy câu hỏi phù hợp.' : 'Chưa có câu hỏi.'}
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pagination page={page} pageSize={pageSize} total={result.total}
            onPageChange={setPage}
            onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
        </Card>
      )}

      {/* Form thêm / sửa */}
      <Modal show={show} onHide={() => setShow(false)} size="lg">
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title as="h2" className="h5 mb-0">{editingId ? 'Sửa câu hỏi' : 'Thêm câu hỏi'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {formError && <Alert variant="danger">{formError}</Alert>}

            <Form.Group className="mb-3" controlId="question-content">
              <Form.Label className="fw-semibold">Nội dung câu hỏi</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                required
              />
            </Form.Group>

            <Form.Label className="fw-semibold">Đáp án (chọn nút tròn ở đáp án đúng; ô trống sẽ bị bỏ qua)</Form.Label>
            {form.options.map((o, i) => (
              <div key={o.key} className="d-flex align-items-center gap-2 mb-2">
                <Form.Check
                  type="radio"
                  name="correctKey"
                  aria-label={`Đáp án ${o.key} là đáp án đúng`}
                  checked={form.correctKey === o.key}
                  onChange={() => setForm({ ...form, correctKey: o.key })}
                />
                <span>{o.key}.</span>
                <Form.Control aria-label={`Nội dung đáp án ${o.key}`} value={o.text}
                  onChange={(e) => setOptionText(i, e.target.value)} />
              </div>
            ))}

            <Row className="mt-3">
              <Col md={8}>
                <Form.Group className="mb-3" controlId="question-category">
                  <Form.Label className="fw-semibold">Chủ đề</Form.Label>
                  <Form.Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option value="">-- Chọn chủ đề --</option>
                    {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={4} className="d-flex align-items-center">
                <Form.Check
                  type="checkbox"
                  id="question-critical"
                  label="Câu điểm liệt"
                  checked={form.isCritical}
                  onChange={(e) => setForm({ ...form, isCritical: e.target.checked })}
                />
              </Col>
            </Row>

            <fieldset className="mb-3">
              <legend className="fs-6 fw-semibold mb-1">Dùng cho hạng</legend>
              {licenseTypes.map((lt) => (
                <Form.Check
                  key={lt._id}
                  inline
                  type="checkbox"
                  id={`question-license-${lt._id}`}
                  label={lt.name}
                  checked={form.licenseTypes.includes(lt._id)}
                  onChange={() => toggleLicense(lt._id)}
                />
              ))}
            </fieldset>

            <Form.Group controlId="question-images">
              <Form.Label className="fw-semibold">Ảnh (mỗi dòng một đường dẫn, ví dụ /images/q036.webp)</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={form.imagesText}
                onChange={(e) => setForm({ ...form, imagesText: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShow(false)}>Hủy</Button>
            <Button type="submit" variant="success">Lưu</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </AdminPage>
  );
}
