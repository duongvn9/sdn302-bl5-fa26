// Trang quản trị hạng bằng lái (M2.6): xem, thêm, sửa, xóa.
// Cấu trúc đề (structure) = mỗi chủ đề lấy bao nhiêu câu thường. Để trống thì khi thi
// sẽ bốc ngẫu nhiên từ toàn bộ câu hỏi của hạng (xem services/shuffle.js).
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Form, Modal, Spinner, Table } from 'react-bootstrap';
import api from '../../api/axios.js';
import AdminPage from './AdminPage.jsx';

const emptyForm = {
  code: '',
  name: '',
  numQuestions: 30,
  durationMinutes: 20,
  passScore: 27,
  criticalCount: 1,
  structure: [], // [{ category: <id chủ đề>, count: <số câu> }]
};

export default function LicenseTypes() {
  const [licenseTypes, setLicenseTypes] = useState(null); // null = đang tải
  const [categories, setCategories] = useState([]); // cho ô chọn chủ đề trong cấu trúc đề
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [show, setShow] = useState(false);
  const [editingId, setEditingId] = useState(null); // null = đang thêm mới
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');

  async function load() {
    try {
      const res = await api.get('/license-types');
      setLicenseTypes(res.data);
    } catch (err) {
      setLicenseTypes([]);
      setError(err.response?.data?.message || 'Không tải được danh sách hạng bằng.');
    }
  }

  useEffect(() => {
    load();
    api.get('/categories')
      .then((res) => setCategories(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Không tải được danh sách chủ đề.'));
  }, []);

  function openAdd() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
    setShow(true);
  }

  function openEdit(lt) {
    setEditingId(lt._id);
    setForm({
      code: lt.code,
      name: lt.name,
      numQuestions: lt.numQuestions,
      durationMinutes: lt.durationMinutes,
      passScore: lt.passScore,
      criticalCount: lt.criticalCount,
      // Danh sách không populate nên category đang là id; copy ra mảng mới để sửa không đụng dữ liệu gốc.
      structure: (lt.structure || []).map((s) => ({ category: String(s.category), count: s.count })),
    });
    setFormError('');
    setShow(true);
  }

  // Ô nhập số trả về chuỗi, nên đổi sang số trước khi gửi lên server.
  function setNumber(field, value) {
    setForm({ ...form, [field]: value === '' ? '' : Number(value) });
  }

  // Sửa một dòng của cấu trúc đề (đổi chủ đề hoặc số câu).
  function setStructureRow(index, field, value) {
    const structure = form.structure.map((s, i) => (i === index ? { ...s, [field]: value } : s));
    setForm({ ...form, structure });
  }

  function addStructureRow() {
    setForm({ ...form, structure: [...form.structure, { category: '', count: 1 }] });
  }

  function removeStructureRow(index) {
    setForm({ ...form, structure: form.structure.filter((_, i) => i !== index) });
  }

  // Tổng hiện tại để admin thấy ngay còn thiếu/thừa; server vẫn kiểm tra lại khi lưu.
  const normalTotal = form.structure.reduce((sum, s) => sum + Number(s.count || 0), 0);
  const structureTotal = normalTotal + Number(form.criticalCount || 0);

  async function handleSave(e) {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/license-types/${editingId}`, form);
      } else {
        await api.post('/license-types', form);
      }
      setShow(false);
      setNotice(editingId ? 'Đã cập nhật hạng bằng.' : 'Đã thêm hạng bằng.');
      load();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Không lưu được hạng bằng.');
    }
  }

  async function handleDelete(lt) {
    if (!window.confirm(`Xóa hạng "${lt.name}"?`)) return;
    try {
      await api.delete(`/license-types/${lt._id}`);
      setError('');
      setNotice('Đã xóa hạng bằng.');
      load();
    } catch (err) {
      // Ví dụ 409: hạng đang có kỳ thi nên không xóa được.
      setNotice('');
      setError(err.response?.data?.message || 'Không xóa được hạng bằng.');
    }
  }

  return (
    <AdminPage
      title="Hạng bằng"
      actions={<Button variant="success" className="admin-primary" onClick={openAdd}>Thêm hạng bằng</Button>}
    >
      {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{notice}</Alert>}
      {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}

      {licenseTypes === null ? (
        <div className="py-5 text-center text-body-secondary" role="status">
          <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
          Đang tải hạng bằng…
        </div>
      ) : (
        <Card className="admin-surface">
          <Card.Header className="fw-semibold">{licenseTypes.length} hạng bằng</Card.Header>
          <Table responsive hover className="mb-0 align-middle">
            <thead className="table-light text-center">
              <tr>
                <th scope="col">Mã</th>
                <th scope="col">Tên</th>
                <th scope="col">Số câu</th>
                <th scope="col">Thời gian (phút)</th>
                <th scope="col">Điểm đỗ</th>
                <th scope="col">Câu điểm liệt</th>
                <th scope="col" className="text-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {licenseTypes.map((lt) => (
                <tr key={lt._id}>
                  <td className="text-center fw-semibold">{lt.code}</td>
                  <td className="text-start text-break">{lt.name}</td>
                  <td className="text-center">{lt.numQuestions}</td>
                  <td className="text-center">{lt.durationMinutes}</td>
                  <td className="text-center">{lt.passScore}</td>
                  <td className="text-center">{lt.criticalCount}</td>
                  <td className="text-center text-nowrap">
                    <Button size="sm" variant="outline-success" className="me-2" onClick={() => openEdit(lt)}>
                      Sửa
                    </Button>
                    <Button size="sm" variant="outline-danger" onClick={() => handleDelete(lt)}>
                      Xóa
                    </Button>
                  </td>
                </tr>
              ))}
              {licenseTypes.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-4">Chưa có hạng bằng nào.</td>
                </tr>
              )}
            </tbody>
          </Table>
        </Card>
      )}

      <Modal show={show} onHide={() => setShow(false)}>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title as="h2" className="h5 mb-0">{editingId ? 'Sửa hạng bằng' : 'Thêm hạng bằng'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {formError && <Alert variant="danger">{formError}</Alert>}
            <Form.Group className="mb-3" controlId="license-code">
              <Form.Label className="fw-semibold">Mã hạng (ví dụ B)</Form.Label>
              <Form.Control
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="license-name">
              <Form.Label className="fw-semibold">Tên hạng</Form.Label>
              <Form.Control
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="license-num">
              <Form.Label className="fw-semibold">Số câu mỗi đề</Form.Label>
              <Form.Control
                type="number"
                min={1}
                value={form.numQuestions}
                onChange={(e) => setNumber('numQuestions', e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="license-duration">
              <Form.Label className="fw-semibold">Thời gian làm bài (phút)</Form.Label>
              <Form.Control
                type="number"
                min={1}
                value={form.durationMinutes}
                onChange={(e) => setNumber('durationMinutes', e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="license-pass">
              <Form.Label className="fw-semibold">Điểm đỗ (số câu đúng tối thiểu)</Form.Label>
              <Form.Control
                type="number"
                min={1}
                value={form.passScore}
                onChange={(e) => setNumber('passScore', e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group controlId="license-critical">
              <Form.Label className="fw-semibold">Số câu điểm liệt mỗi đề</Form.Label>
              <Form.Control
                type="number"
                min={0}
                value={form.criticalCount}
                onChange={(e) => setNumber('criticalCount', e.target.value)}
                required
              />
            </Form.Group>

            <fieldset className="mt-4">
              <legend className="fs-6 fw-semibold mb-1">Cấu trúc đề</legend>
              <Form.Text as="p" className="mt-0 mb-2">
                Mỗi chủ đề lấy bao nhiêu câu thường. Để trống thì bốc ngẫu nhiên từ toàn bộ câu hỏi của hạng.
              </Form.Text>
              {form.structure.map((s, i) => (
                <div key={i} className="d-flex gap-2 mb-2">
                  <Form.Select
                    aria-label={`Chủ đề dòng ${i + 1}`}
                    value={s.category}
                    onChange={(e) => setStructureRow(i, 'category', e.target.value)}
                    required
                  >
                    <option value="">-- Chọn chủ đề --</option>
                    {/* Ẩn chủ đề đã chọn ở dòng khác để không bị trùng. */}
                    {categories
                      .filter((c) => c._id === s.category || !form.structure.some((x) => x.category === c._id))
                      .map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </Form.Select>
                  <Form.Control
                    type="number"
                    min={1}
                    style={{ width: '6rem' }}
                    aria-label={`Số câu dòng ${i + 1}`}
                    value={s.count}
                    onChange={(e) => setStructureRow(i, 'count', e.target.value === '' ? '' : Number(e.target.value))}
                    required
                  />
                  <Button variant="outline-danger" onClick={() => removeStructureRow(i)} aria-label={`Bỏ dòng ${i + 1}`}>
                    ×
                  </Button>
                </div>
              ))}
              <div className="d-flex justify-content-between align-items-center">
                <Button size="sm" variant="outline-success" onClick={addStructureRow}>+ Thêm chủ đề</Button>
                {form.structure.length > 0 && (
                  <span className={structureTotal === Number(form.numQuestions) ? 'text-success' : 'text-danger'}>
                    {normalTotal} + {Number(form.criticalCount || 0)} điểm liệt = {structureTotal}/{form.numQuestions || 0} câu
                  </span>
                )}
              </div>
            </fieldset>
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
