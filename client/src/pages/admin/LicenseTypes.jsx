// Trang quản trị hạng bằng lái (M2.6): xem, thêm, sửa, xóa.
// Cấu trúc đề (structure) không sửa ở trang này; khi sửa hạng bằng, form không gửi structure
// nên phần đó được giữ nguyên.
import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Alert } from 'react-bootstrap';
import api from '../../api/axios.js';
import AdminPage from './AdminPage.jsx';

const emptyForm = {
  code: '',
  name: '',
  numQuestions: 30,
  durationMinutes: 22,
  passScore: 27,
  criticalCount: 1,
};

export default function LicenseTypes() {
  const [licenseTypes, setLicenseTypes] = useState([]);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const [editingId, setEditingId] = useState(null); // null = đang thêm mới
  const [form, setForm] = useState(emptyForm);

  async function load() {
    try {
      const res = await api.get('/license-types');
      setLicenseTypes(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được danh sách hạng bằng.');
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openAdd() {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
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
    setError('');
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
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Không lưu được hạng bằng.');
    }
  }

  async function handleDelete(lt) {
    if (!window.confirm(`Xóa hạng "${lt.name}"?`)) return;
    try {
      await api.delete(`/license-types/${lt._id}`);
      setError('');
      load();
    } catch (err) {
      // Ví dụ 409: hạng đang có kỳ thi nên không xóa được.
      setError(err.response?.data?.message || 'Không xóa được hạng bằng.');
    }
  }

  return (
    <AdminPage title="Hạng bằng" actions={<Button onClick={openAdd}>Thêm hạng bằng</Button>}>

      {error && !show && <Alert variant="danger">{error}</Alert>}

      <Table bordered hover>
        <thead>
          <tr>
            <th>Mã</th>
            <th>Tên</th>
            <th>Số câu</th>
            <th>Thời gian (phút)</th>
            <th>Điểm đỗ</th>
            <th>Câu điểm liệt</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {licenseTypes.map((lt) => (
            <tr key={lt._id}>
              <td>{lt.code}</td>
              <td>{lt.name}</td>
              <td>{lt.numQuestions}</td>
              <td>{lt.durationMinutes}</td>
              <td>{lt.passScore}</td>
              <td>{lt.criticalCount}</td>
              <td className="text-nowrap">
                <Button size="sm" variant="outline-primary" className="me-2" onClick={() => openEdit(lt)}>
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
              <td colSpan={7} className="text-center text-muted">
                Chưa có hạng bằng nào.
              </td>
            </tr>
          )}
        </tbody>
      </Table>

      <Modal show={show} onHide={() => setShow(false)}>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title>{editingId ? 'Sửa hạng bằng' : 'Thêm hạng bằng'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {error && <Alert variant="danger">{error}</Alert>}
            <Form.Group className="mb-3">
              <Form.Label>Mã hạng (ví dụ B)</Form.Label>
              <Form.Control
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Tên hạng</Form.Label>
              <Form.Control
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Số câu mỗi đề</Form.Label>
              <Form.Control
                type="number"
                min={1}
                value={form.numQuestions}
                onChange={(e) => setNumber('numQuestions', e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Thời gian làm bài (phút)</Form.Label>
              <Form.Control
                type="number"
                min={1}
                value={form.durationMinutes}
                onChange={(e) => setNumber('durationMinutes', e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Điểm đỗ (số câu đúng tối thiểu)</Form.Label>
              <Form.Control
                type="number"
                min={1}
                value={form.passScore}
                onChange={(e) => setNumber('passScore', e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group>
              <Form.Label>Số câu điểm liệt mỗi đề</Form.Label>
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
