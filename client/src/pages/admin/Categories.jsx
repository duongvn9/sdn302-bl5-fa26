// Trang quản trị chủ đề câu hỏi (M2.6): xem, thêm, sửa, xóa.
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Form, Modal, Spinner, Table } from 'react-bootstrap';
import api from '../../api/axios.js';
import AdminPage from './AdminPage.jsx';

const emptyForm = { name: '', description: '' };

export default function Categories() {
  const [categories, setCategories] = useState(null); // null = đang tải
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [show, setShow] = useState(false); // đang mở form thêm/sửa hay không
  const [editingId, setEditingId] = useState(null); // null = đang thêm mới
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');

  async function load() {
    try {
      const res = await api.get('/categories');
      setCategories(res.data);
    } catch (err) {
      setCategories([]);
      setError(err.response?.data?.message || 'Không tải được danh sách chủ đề.');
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

  function openEdit(category) {
    setEditingId(category._id);
    setForm({ name: category.name, description: category.description });
    setFormError('');
    setShow(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/categories/${editingId}`, form);
      } else {
        await api.post('/categories', form);
      }
      setShow(false);
      setNotice(editingId ? 'Đã cập nhật chủ đề.' : 'Đã thêm chủ đề.');
      load();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Không lưu được chủ đề.');
    }
  }

  async function handleDelete(category) {
    if (!window.confirm(`Xóa chủ đề "${category.name}"?`)) return;
    try {
      await api.delete(`/categories/${category._id}`);
      setError('');
      setNotice('Đã xóa chủ đề.');
      load();
    } catch (err) {
      // Ví dụ 409: chủ đề còn câu hỏi nên không xóa được.
      setNotice('');
      setError(err.response?.data?.message || 'Không xóa được chủ đề.');
    }
  }

  return (
    <AdminPage
      title="Chủ đề câu hỏi"
      actions={<Button variant="success" className="admin-primary" onClick={openAdd}>Thêm chủ đề</Button>}
    >
      {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{notice}</Alert>}
      {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}

      {categories === null ? (
        <div className="py-5 text-center text-body-secondary" role="status">
          <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
          Đang tải chủ đề…
        </div>
      ) : (
        <Card className="admin-surface">
          <Card.Header className="fw-semibold">{categories.length} chủ đề</Card.Header>
          <Table responsive hover className="mb-0 align-middle">
            <thead className="table-light text-center">
              <tr>
                <th scope="col" className="text-nowrap">STT</th>
                <th scope="col">Tên chủ đề</th>
                <th scope="col">Mô tả</th>
                <th scope="col" className="text-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c, i) => (
                <tr key={c._id}>
                  <td className="text-center text-nowrap text-body-secondary">{i + 1}</td>
                  <th scope="row" className="text-start text-break fw-semibold">{c.name}</th>
                  <td className="text-start text-break">{c.description}</td>
                  <td className="text-center text-nowrap">
                    <Button size="sm" variant="outline-success" className="me-2" onClick={() => openEdit(c)}>
                      Sửa
                    </Button>
                    <Button size="sm" variant="outline-danger" onClick={() => handleDelete(c)}>
                      Xóa
                    </Button>
                  </td>
                </tr>
              ))}
              {categories.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center py-4">Chưa có chủ đề nào.</td>
                </tr>
              )}
            </tbody>
          </Table>
        </Card>
      )}

      <Modal show={show} onHide={() => setShow(false)}>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title as="h2" className="h5 mb-0">{editingId ? 'Sửa chủ đề' : 'Thêm chủ đề'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {formError && <Alert variant="danger">{formError}</Alert>}
            <Form.Group className="mb-3" controlId="category-name">
              <Form.Label className="fw-semibold">Tên chủ đề</Form.Label>
              <Form.Control
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group controlId="category-description">
              <Form.Label className="fw-semibold">Mô tả</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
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
