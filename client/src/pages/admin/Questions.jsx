// Trang quản trị ngân hàng câu hỏi (M2.7): bảng, lọc, tìm, phân trang, thêm/sửa/xóa.
// Ảnh: nhập đường dẫn ảnh (mỗi dòng một đường dẫn, ví dụ /images/q036.webp).
// TODO (M2.5): thay ô nhập đường dẫn bằng nút upload ảnh khi API upload xong.
import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Alert, Badge, Row, Col, Pagination } from 'react-bootstrap';
import api from '../../api/axios.js';
import AdminPage from './AdminPage.jsx';

const KEYS = ['1', '2', '3', '4'];

const emptyForm = {
  content: '',
  options: KEYS.map((key) => ({ key, text: '' })),
  correctKey: '1',
  category: '',
  isCritical: false,
  imagesText: '', // mỗi dòng một đường dẫn ảnh
  licenseTypes: [], // giữ nguyên khi sửa, form không chỉnh phần này
};

export default function Questions() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState([]);

  // Bộ lọc. searchInput là ô đang gõ, search là từ khóa đã bấm "Tìm".
  const [category, setCategory] = useState('');
  const [isCritical, setIsCritical] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const [editingId, setEditingId] = useState(null); // null = đang thêm mới
  const [form, setForm] = useState(emptyForm);

  // Tải danh sách chủ đề một lần cho ô lọc và ô chọn chương trong form.
  useEffect(() => {
    api.get('/categories').then((res) => setCategories(res.data));
  }, []);

  // Tải câu hỏi mỗi khi đổi trang hoặc bộ lọc.
  async function load() {
    try {
      const params = { page, limit: 10 };
      if (category) params.category = category;
      if (isCritical) params.isCritical = isCritical;
      if (search) params.search = search;
      const res = await api.get('/questions', { params });
      setItems(res.data.items);
      setTotal(res.data.total);
      setTotalPages(res.data.totalPages);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được danh sách câu hỏi.');
    }
  }

  useEffect(() => {
    load();
  }, [page, category, isCritical, search]);

  // Đổi bộ lọc thì quay về trang 1.
  function changeFilter(setter, value) {
    setter(value);
    setPage(1);
  }

  function handleSearch(e) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  function openAdd() {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
    setShow(true);
  }

  function openEdit(q) {
    setEditingId(q._id);
    // Đủ 4 ô đáp án: câu nào có ít hơn 4 đáp án thì các ô còn lại để trống.
    const options = KEYS.map((key) => ({
      key,
      text: q.options.find((o) => o.key === key)?.text || '',
    }));
    setForm({
      content: q.content,
      options,
      correctKey: q.correctKey,
      category: q.category?._id || '',
      isCritical: q.isCritical,
      imagesText: (q.images || []).join('\n'),
      licenseTypes: q.licenseTypes || [],
    });
    setError('');
    setShow(true);
  }

  function setOptionText(index, text) {
    const options = form.options.map((o, i) => (i === index ? { ...o, text } : o));
    setForm({ ...form, options });
  }

  async function handleSave(e) {
    e.preventDefault();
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
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Không lưu được câu hỏi.');
    }
  }

  async function handleDelete(q) {
    if (!window.confirm('Xóa câu hỏi này?')) return;
    try {
      await api.delete(`/questions/${q._id}`);
      setError('');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Không xóa được câu hỏi.');
    }
  }

  return (
    <AdminPage title="Ngân hàng câu hỏi" actions={<Button onClick={openAdd}>Thêm câu hỏi</Button>}>

      {/* Bộ lọc */}
      <Form onSubmit={handleSearch} className="mb-3">
        <Row className="g-2">
          <Col md={4}>
            <Form.Select value={category} onChange={(e) => changeFilter(setCategory, e.target.value)}>
              <option value="">Tất cả chủ đề</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col md={3}>
            <Form.Select value={isCritical} onChange={(e) => changeFilter(setIsCritical, e.target.value)}>
              <option value="">Tất cả câu</option>
              <option value="true">Chỉ câu điểm liệt</option>
              <option value="false">Không phải điểm liệt</option>
            </Form.Select>
          </Col>
          <Col md={5}>
            <div className="d-flex gap-2">
              <Form.Control
                placeholder="Tìm theo nội dung..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <Button type="submit" variant="secondary">
                Tìm
              </Button>
            </div>
          </Col>
        </Row>
      </Form>

      {error && !show && <Alert variant="danger">{error}</Alert>}

      <p className="text-muted">Tổng: {total} câu</p>

      <Table bordered hover>
        <thead>
          <tr>
            <th>Số</th>
            <th>Nội dung</th>
            <th>Chủ đề</th>
            <th>Ảnh</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((q) => (
            <tr key={q._id}>
              <td>{q.number ?? '-'}</td>
              <td>
                {q.content}{' '}
                {q.isCritical && <Badge bg="danger">Điểm liệt</Badge>}
              </td>
              <td>{q.category?.name}</td>
              <td>{q.images?.length || 0}</td>
              <td className="text-nowrap">
                <Button size="sm" variant="outline-primary" className="me-2" onClick={() => openEdit(q)}>
                  Sửa
                </Button>
                <Button size="sm" variant="outline-danger" onClick={() => handleDelete(q)}>
                  Xóa
                </Button>
              </td>
            </tr>
          ))}
          {items.length === 0 && (
            <tr>
              <td colSpan={5} className="text-center text-muted">
                Không có câu hỏi nào.
              </td>
            </tr>
          )}
        </tbody>
      </Table>

      {/* Phân trang */}
      <Pagination>
        <Pagination.Prev disabled={page <= 1} onClick={() => setPage(page - 1)} />
        <Pagination.Item active>
          {page} / {totalPages}
        </Pagination.Item>
        <Pagination.Next disabled={page >= totalPages} onClick={() => setPage(page + 1)} />
      </Pagination>

      {/* Form thêm / sửa */}
      <Modal show={show} onHide={() => setShow(false)} size="lg">
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title>{editingId ? 'Sửa câu hỏi' : 'Thêm câu hỏi'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {error && <Alert variant="danger">{error}</Alert>}

            <Form.Group className="mb-3">
              <Form.Label>Nội dung câu hỏi</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                required
              />
            </Form.Group>

            <Form.Label>Đáp án (chọn nút tròn ở đáp án đúng; ô trống sẽ bị bỏ qua)</Form.Label>
            {form.options.map((o, i) => (
              <div key={o.key} className="d-flex align-items-center gap-2 mb-2">
                <Form.Check
                  type="radio"
                  name="correctKey"
                  checked={form.correctKey === o.key}
                  onChange={() => setForm({ ...form, correctKey: o.key })}
                />
                <span>{o.key}.</span>
                <Form.Control value={o.text} onChange={(e) => setOptionText(i, e.target.value)} />
              </div>
            ))}

            <Row className="mt-3">
              <Col md={8}>
                <Form.Group className="mb-3">
                  <Form.Label>Chủ đề</Form.Label>
                  <Form.Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option value="">-- Chọn chủ đề --</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={4} className="d-flex align-items-center">
                <Form.Check
                  type="checkbox"
                  label="Câu điểm liệt"
                  checked={form.isCritical}
                  onChange={(e) => setForm({ ...form, isCritical: e.target.checked })}
                />
              </Col>
            </Row>

            <Form.Group>
              <Form.Label>Ảnh (mỗi dòng một đường dẫn, ví dụ /images/q036.webp)</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={form.imagesText}
                onChange={(e) => setForm({ ...form, imagesText: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShow(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </AdminPage>
  );
}
