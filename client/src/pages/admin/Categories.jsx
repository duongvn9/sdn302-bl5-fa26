// Trang quản trị chủ đề câu hỏi (M2.6): xem, thêm, sửa, xóa.
import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Alert } from 'react-bootstrap';
import api from '../../api/axios.js';
import AdminPage from './AdminPage.jsx';

const emptyForm = { name: '', description: '' };

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false); // đang mở form thêm/sửa hay không
  const [editingId, setEditingId] = useState(null); // null = đang thêm mới
  const [form, setForm] = useState(emptyForm);

  async function load() {
    try {
      const res = await api.get('/categories');
      setCategories(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được danh sách chủ đề.');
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

  function openEdit(category) {
    setEditingId(category._id);
    setForm({ name: category.name, description: category.description });
    setError('');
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
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Không lưu được chủ đề.');
    }
  }

  async function handleDelete(category) {
    if (!window.confirm(`Xóa chủ đề "${category.name}"?`)) return;
    try {
      await api.delete(`/categories/${category._id}`);
      setError('');
      load();
    } catch (err) {
      // Ví dụ 409: chủ đề còn câu hỏi nên không xóa được.
      setError(err.response?.data?.message || 'Không xóa được chủ đề.');
    }
  }

  return (
    <AdminPage title="Chủ đề" actions={<Button onClick={openAdd}>Thêm chủ đề</Button>}>

      {error && !show && <Alert variant="danger">{error}</Alert>}

      <Table bordered hover>
        <thead>
          <tr>
            <th>#</th>
            <th>Tên chủ đề</th>
            <th>Mô tả</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {categories.map((c, i) => (
            <tr key={c._id}>
              <td>{i + 1}</td>
              <td>{c.name}</td>
              <td>{c.description}</td>
              <td className="text-nowrap">
                <Button size="sm" variant="outline-primary" className="me-2" onClick={() => openEdit(c)}>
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
              <td colSpan={4} className="text-center text-muted">
                Chưa có chủ đề nào.
              </td>
            </tr>
          )}
        </tbody>
      </Table>

      <Modal show={show} onHide={() => setShow(false)}>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title>{editingId ? 'Sửa chủ đề' : 'Thêm chủ đề'}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {error && <Alert variant="danger">{error}</Alert>}
            <Form.Group className="mb-3">
              <Form.Label>Tên chủ đề</Form.Label>
              <Form.Control
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </Form.Group>
            <Form.Group>
              <Form.Label>Mô tả</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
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
