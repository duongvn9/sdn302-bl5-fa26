// Trang quản trị hạng bằng lái (M2.6): xem, thêm, sửa, xóa.
// Cấu trúc đề (structure) không sửa ở trang này; khi sửa hạng bằng, form không gửi structure
// nên phần đó được giữ nguyên.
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
};

export default function LicenseTypes() {
  const [licenseTypes, setLicenseTypes] = useState(null); // null = đang tải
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
    });
    setFormError('');
    setShow(true);
  }

  // Ô nhập số trả về chuỗi, nên đổi sang số trước khi gửi lên server.
  function setNumber(field, value) {
    setForm({ ...form, [field]: value === '' ? '' : Number(value) });
  }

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
