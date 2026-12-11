// M3.3 - Quản lý ca thi (Admin):
// - Admin chỉ lên lịch ngày giờ + ca ấn định và chọn các tài khoản vai trò Thí sinh để phân công.
// - Đến giờ bắt đầu, hệ thống tự động kích hoạt ca thi; đề thi được sinh ngẫu nhiên riêng cho từng thí sinh.
// - Theo dõi kết quả trực tiếp (kể cả trượt do thoát tab) và xử lý thí sinh vắng mặt: Chuyển ca hoặc Đánh trượt.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import api from '../../api/axios.js';
import AdminPage from './AdminPage.jsx';

const SHIFT_PRESETS = {
  morning: { label: 'Ca sáng (08:00 - 10:00)', startTime: '08:00', endTime: '10:00' },
  afternoon: { label: 'Ca chiều (13:30 - 15:30)', startTime: '13:30', endTime: '15:30' },
  evening: { label: 'Ca tối (18:30 - 20:30)', startTime: '18:30', endTime: '20:30' },
  custom: { label: 'Ca tùy chỉnh', startTime: '09:00', endTime: '11:00' },
};

const SHIFT_LABELS = {
  morning: 'Ca sáng',
  afternoon: 'Ca chiều',
  evening: 'Ca tối',
  custom: 'Ca tùy chỉnh',
};

function toLocalDateInput(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toLocalTimeInput(date) {
  const d = new Date(date);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function combineLocalDateTime(dateStr, timeStr) {
  return new Date(`${dateStr}T${timeStr}:00`);
}

function formatDateTimeRange(startAt, endAt) {
  const start = new Date(startAt);
  const end = new Date(endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Chưa xác định';

  const sameDay = start.toDateString() === end.toDateString();
  const dateFmt = { day: '2-digit', month: '2-digit', year: 'numeric' };
  const timeFmt = { hour: '2-digit', minute: '2-digit' };

  if (sameDay) {
    return `${start.toLocaleDateString('vi-VN', dateFmt)} · ${start.toLocaleTimeString(
      'vi-VN',
      timeFmt
    )} - ${end.toLocaleTimeString('vi-VN', timeFmt)}`;
  }
  return `${start.toLocaleString('vi-VN', { ...dateFmt, ...timeFmt })} - ${end.toLocaleString(
    'vi-VN',
    { ...dateFmt, ...timeFmt }
  )}`;
}

function renderEventStatusBadge(status, manuallyClosed) {
  if (status === 'open') {
    return <Badge bg="success">Đang diễn ra</Badge>;
  }
  if (status === 'scheduled') {
    return <Badge bg="primary">Đã lên lịch (Tự mở khi đến giờ)</Badge>;
  }
  return (
    <Badge bg="secondary">
      {manuallyClosed ? 'Đã đóng sớm' : 'Đã kết thúc'}
    </Badge>
  );
}

function renderRosterVerdict(row) {
  const { state, attempt, reassignedToEvent } = row;

  if (state === 'reassigned') {
    return (
      <span className="text-primary fw-semibold">
        Đã chuyển sang ca {reassignedToEvent?.title || ''} ({reassignedToEvent?.code || 'ca mới'})
      </span>
    );
  }
  if (state === 'absent_failed' || attempt?.failReason === 'absent') {
    return <span className="text-danger fw-semibold">TRƯỢT (Vắng mặt trong ca)</span>;
  }
  if (state === 'absent_pending') {
    return <span className="text-warning-emphasis fw-semibold">Vắng mặt (Chờ xử lý)</span>;
  }
  if (state === 'in_progress') {
    return (
      <span className="text-success fw-semibold">
        Đang làm bài ({attempt?.answeredCount ?? 0}/{attempt?.total ?? 30} câu)
      </span>
    );
  }
  if (state === 'waiting') {
    return <span className="text-muted">Chưa vào phòng thi</span>;
  }

  // Đã nộp bài
  if (attempt?.passed) {
    return <span className="text-success fw-bold">ĐỖ</span>;
  }
  if (attempt?.failReason === 'tab_switch') {
    return <span className="text-danger fw-bold">TRƯỢT (Thoát khỏi tab làm bài)</span>;
  }
  if (attempt?.missedCritical) {
    return <span className="text-danger fw-bold">TRƯỢT (Sai câu điểm liệt)</span>;
  }
  return <span className="text-danger fw-bold">TRƯỢT (Chưa đủ điểm)</span>;
}

function makeDefaultForm() {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return {
    title: '',
    shift: 'morning',
    examDate: toLocalDateInput(tomorrow),
    startTime: SHIFT_PRESETS.morning.startTime,
    endTime: SHIFT_PRESETS.morning.endTime,
    candidateIds: [],
  };
}

export default function ExamEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Danh sách toàn bộ thí sinh (role = candidate) để Admin tích chọn phân công vào ca thi
  const [candidates, setCandidates] = useState([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);

  // Chi tiết 1 ca thi đang xem kết quả / điểm danh
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [rosterFilter, setRosterFilter] = useState('all');

  // Modal lên lịch / sửa lịch ca thi
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  const [form, setForm] = useState(makeDefaultForm);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [formError, setFormError] = useState('');
  const [savingForm, setSavingForm] = useState(false);

  // Modal chuyển ca (reassign) cho thí sinh vắng thi
  const [reassignTarget, setReassignTarget] = useState(null); // { sourceEventId, candidate }
  const [targetEventId, setTargetEventId] = useState('');
  const [reassignError, setReassignError] = useState('');
  const [submittingAbsence, setSubmittingAbsence] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/exam-events');
      setEvents(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được danh sách ca thi.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCandidates = useCallback(async () => {
    setCandidatesLoading(true);
    try {
      const collected = [];
      let page = 1;
      let total = 0;
      do {
        const { data } = await api.get('/users', {
          params: { role: 'candidate', status: 'active', page, pageSize: 100 },
        });
        collected.push(...(data.users ?? []));
        total = data.total ?? collected.length;
        page += 1;
      } while (collected.length < total && page <= 20);
      setCandidates(collected);
    } catch {
      // Lỗi sẽ báo khi mở form phân công nếu danh sách rỗng
    } finally {
      setCandidatesLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (eventId) => {
    if (!eventId) return;
    setDetailLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/exam-events/${eventId}`);
      setDetail(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được chi tiết ca thi.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
    loadCandidates();
  }, [loadCandidates, loadEvents]);

  useEffect(() => {
    if (selectedEventId) {
      loadDetail(selectedEventId);
    } else {
      setDetail(null);
    }
  }, [loadDetail, selectedEventId]);

  const availableTargetShifts = useMemo(
    () =>
      events.filter(
        (ev) =>
          ev.status !== 'closed' &&
          (!reassignTarget || String(ev.id) !== String(reassignTarget.sourceEventId))
      ),
    [events, reassignTarget]
  );

  const filteredCandidates = useMemo(() => {
    const keyword = candidateSearch.trim().toLowerCase();
    if (!keyword) return candidates;
    return candidates.filter(
      (c) =>
        (c.fullName || '').toLowerCase().includes(keyword) ||
        (c.username || '').toLowerCase().includes(keyword)
    );
  }, [candidateSearch, candidates]);

  const filteredRoster = useMemo(() => {
    if (!detail?.roster) return [];
    if (rosterFilter === 'absent_pending') {
      return detail.roster.filter((r) => r.state === 'absent_pending');
    }
    if (rosterFilter === 'submitted') {
      return detail.roster.filter((r) => r.state === 'submitted' || r.state === 'absent_failed');
    }
    if (rosterFilter === 'in_progress') {
      return detail.roster.filter((r) => r.state === 'in_progress');
    }
    return detail.roster;
  }, [detail, rosterFilter]);

  function openCreateModal() {
    setEditingEventId(null);
    setForm(makeDefaultForm());
    setCandidateSearch('');
    setFormError('');
    setShowScheduleModal(true);
  }

  async function openEditModal(ev) {
    setFormError('');
    setCandidateSearch('');
    setEditingEventId(ev.id);

    try {
      const { data } = await api.get(`/exam-events/${ev.id}`);
      setForm({
        title: data.title,
        shift: data.shift || 'custom',
        examDate: toLocalDateInput(data.startAt),
        startTime: toLocalTimeInput(data.startAt),
        endTime: toLocalTimeInput(data.endAt),
        candidateIds: (data.roster ?? []).map((r) => String(r.candidate.id)),
      });
      setShowScheduleModal(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được thông tin ca thi để chỉnh sửa.');
    }
  }

  function handleShiftPresetChange(nextShift) {
    const preset = SHIFT_PRESETS[nextShift] || SHIFT_PRESETS.custom;
    setForm((prev) => ({
      ...prev,
      shift: nextShift,
      startTime: nextShift === 'custom' ? prev.startTime : preset.startTime,
      endTime: nextShift === 'custom' ? prev.endTime : preset.endTime,
    }));
  }

  function applyImmediateShift() {
    const now = new Date();
    const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);
    setForm((prev) => ({
      ...prev,
      shift: 'custom',
      examDate: toLocalDateInput(now),
      startTime: toLocalTimeInput(now),
      endTime: toLocalTimeInput(oneHourLater),
    }));
  }

  function toggleCandidate(id) {
    const strId = String(id);
    setForm((prev) => {
      const exists = prev.candidateIds.includes(strId);
      return {
        ...prev,
        candidateIds: exists
          ? prev.candidateIds.filter((item) => item !== strId)
          : [...prev.candidateIds, strId],
      };
    });
  }

  function selectAllFilteredCandidates() {
    const filteredIds = filteredCandidates.map((c) => String(c.id));
    setForm((prev) => ({
      ...prev,
      candidateIds: [...new Set([...prev.candidateIds, ...filteredIds])],
    }));
  }

  function clearSelectedCandidates() {
    setForm((prev) => ({ ...prev, candidateIds: [] }));
  }

  async function handleSaveSchedule(event) {
    event.preventDefault();
    setFormError('');

    const startAt = combineLocalDateTime(form.examDate, form.startTime);
    const endAt = combineLocalDateTime(form.examDate, form.endTime);

    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      setFormError('Vui lòng chọn ngày và giờ hợp lệ.');
      return;
    }
    if (endAt <= startAt) {
      setFormError('Giờ kết thúc ca phải sau giờ bắt đầu trong cùng ngày.');
      return;
    }
    if (form.candidateIds.length === 0) {
      setFormError('Vui lòng chọn ít nhất 1 thí sinh để phân công vào ca thi.');
      return;
    }

    setSavingForm(true);
    try {
      const payload = {
        title: form.title.trim(),
        shift: form.shift,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        candidateIds: form.candidateIds,
      };

      if (editingEventId) {
        await api.put(`/exam-events/${editingEventId}`, payload);
        setNotice('Đã cập nhật lịch ca thi và danh sách thí sinh phân công.');
      } else {
        await api.post('/exam-events', payload);
        setNotice('Đã lên lịch ca thi mới. Đến giờ bắt đầu, hệ thống sẽ tự động kích hoạt ca thi.');
      }

      setShowScheduleModal(false);
      await loadEvents();
      if (selectedEventId) await loadDetail(selectedEventId);
    } catch (err) {
      setFormError(err.response?.data?.message || 'Không lưu được lịch ca thi.');
    } finally {
      setSavingForm(false);
    }
  }

  async function handleToggleShiftStatus(ev, action) {
    const confirmMsg =
      action === 'close'
        ? `Đóng sớm ca thi "${ev.title}"? Các bài đang làm dở sẽ được hệ thống thu và chấm điểm ngay.`
        : `Kích hoạt mở ngay ca thi "${ev.title}" trước giờ hẹn?`;
    if (!window.confirm(confirmMsg)) return;

    setError('');
    try {
      await api.post(`/exam-events/${ev.id}/${action}`);
      setNotice(action === 'close' ? 'Đã đóng ca thi.' : 'Đã kích hoạt mở ca thi.');
      await loadEvents();
      if (selectedEventId === ev.id) await loadDetail(ev.id);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thay đổi được trạng thái ca thi.');
    }
  }

  async function handleDeleteEvent(ev) {
    if (!window.confirm(`Xóa ca thi "${ev.title}"?`)) return;
    setError('');
    try {
      await api.delete(`/exam-events/${ev.id}`);
      setNotice('Đã xóa ca thi.');
      if (selectedEventId === ev.id) setSelectedEventId(null);
      await loadEvents();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xóa ca thi.');
    }
  }

  async function handleFailAbsent(sourceEventId, candidate) {
    if (
      !window.confirm(
        `Đánh trượt thí sinh "${candidate.fullName}" (${candidate.username}) do vắng mặt trong ca thi? Kết quả trượt sẽ được lưu lại.`
      )
    ) {
      return;
    }

    setSubmittingAbsence(true);
    setError('');
    try {
      await api.post(`/exam-events/${sourceEventId}/absent/${candidate.id}/fail`);
      setNotice(`Đã đánh trượt thí sinh ${candidate.fullName} (vắng mặt).`);
      await Promise.all([loadDetail(sourceEventId), loadEvents()]);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể đánh trượt thí sinh.');
    } finally {
      setSubmittingAbsence(false);
    }
  }

  function openReassignModal(sourceEventId, candidate) {
    setReassignError('');
    setReassignTarget({ sourceEventId, candidate });
    const candidatesShifts = events.filter(
      (ev) => ev.status !== 'closed' && String(ev.id) !== String(sourceEventId)
    );
    setTargetEventId(candidatesShifts[0]?.id ?? '');
  }

  async function handleConfirmReassign(e) {
    e.preventDefault();
    if (!reassignTarget || !targetEventId) {
      setReassignError('Vui lòng chọn ca thi mới để chuyển thí sinh sang.');
      return;
    }

    setSubmittingAbsence(true);
    setReassignError('');
    try {
      const { data } = await api.post(
        `/exam-events/${reassignTarget.sourceEventId}/absent/${reassignTarget.candidate.id}/reassign`,
        { targetEventId }
      );
      setNotice(data.message || 'Đã chuyển ca thành công.');
      const currentEventId = reassignTarget.sourceEventId;
      setReassignTarget(null);
      await Promise.all([loadDetail(currentEventId), loadEvents()]);
    } catch (err) {
      setReassignError(err.response?.data?.message || 'Không thể chuyển ca cho thí sinh.');
    } finally {
      setSubmittingAbsence(false);
    }
  }

  return (
    <AdminPage
      title="Quản lý ca thi"
      actions={
        <div className="d-flex flex-wrap gap-2">
          {selectedEventId && (
            <Button variant="outline-secondary" onClick={() => setSelectedEventId(null)}>
              Danh sách ca thi
            </Button>
          )}
          <Button variant="success" onClick={openCreateModal}>
            Lên lịch ca thi
          </Button>
        </div>
      }
    >
      {notice && (
        <Alert variant="success" dismissible onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}
      {error && (
        <Alert variant="danger" dismissible onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {/* Khung chi tiết 1 ca thi: theo dõi kết quả, vi phạm thoát tab và xử lý vắng mặt */}
      {selectedEventId ? (
        <Card className="admin-surface">
          <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <h2 className="h5 mb-1">
                {detail?.title || 'Chi tiết ca thi'}
                {detail?.code ? ` (Mã ca: ${detail.code})` : ''}
              </h2>
              {detail && (
                <div className="small text-muted">
                  {SHIFT_LABELS[detail.shift] || 'Ca thi'} ·{' '}
                  {formatDateTimeRange(detail.startAt, detail.endAt)}
                </div>
              )}
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              {detail && renderEventStatusBadge(detail.status, detail.manuallyClosed)}
              {detail?.status === 'open' && (
                <Button
                  size="sm"
                  variant="outline-danger"
                  onClick={() => handleToggleShiftStatus(detail, 'close')}
                >
                  Đóng ca sớm
                </Button>
              )}
              <Button
                size="sm"
                variant="outline-secondary"
                disabled={detailLoading}
                onClick={() => loadDetail(selectedEventId)}
              >
                {detailLoading ? 'Đang tải...' : 'Làm mới kết quả'}
              </Button>
            </div>
          </Card.Header>
          <Card.Body>
            {detailLoading && !detail ? (
              <div className="text-center py-4" role="status">
                <Spinner animation="border" size="sm" className="me-2" />
                Đang tải danh sách thí sinh và kết quả...
              </div>
            ) : detail ? (
              <>
                <Row className="g-2 mb-3">
                  <Col xs={6} md={2}>
                    <div className="p-2 border rounded bg-light">
                      <div className="small text-muted">Phân công</div>
                      <strong className="fs-5">{detail.stats.totalAssigned}</strong>
                    </div>
                  </Col>
                  <Col xs={6} md={2}>
                    <div className="p-2 border rounded bg-light">
                      <div className="small text-muted">Đang làm bài</div>
                      <strong className="fs-5 text-primary">{detail.stats.inProgressCount}</strong>
                    </div>
                  </Col>
                  <Col xs={6} md={2}>
                    <div className="p-2 border rounded bg-light">
                      <div className="small text-muted">Đã có kết quả</div>
                      <strong className="fs-5">{detail.stats.submittedCount}</strong>
                    </div>
                  </Col>
                  <Col xs={6} md={2}>
                    <div className="p-2 border rounded bg-light">
                      <div className="small text-muted">Đỗ</div>
                      <strong className="fs-5 text-success">{detail.stats.passedCount}</strong>
                    </div>
                  </Col>
                  <Col xs={6} md={2}>
                    <div className="p-2 border rounded bg-light">
                      <div className="small text-muted">Trượt</div>
                      <strong className="fs-5 text-danger">{detail.stats.failedCount}</strong>
                    </div>
                  </Col>
                  <Col xs={6} md={2}>
                    <div className="p-2 border rounded bg-light">
                      <div className="small text-muted">Vắng chờ xử lý</div>
                      <strong className="fs-5 text-warning-emphasis">
                        {detail.stats.absentPendingCount}
                      </strong>
                    </div>
                  </Col>
                </Row>

                {detail.stats.absentPendingCount > 0 && (
                  <Alert variant="warning" className="mb-3">
                    Ca thi đã kết thúc và có <strong>{detail.stats.absentPendingCount}</strong> thí sinh không vào làm bài. Bạn có thể chọn <strong>Chuyển ca</strong> hoặc <strong>Đánh trượt</strong> cho từng thí sinh bên dưới.
                  </Alert>
                )}

                <div className="d-flex flex-wrap gap-2 mb-3">
                  <Button
                    size="sm"
                    variant={rosterFilter === 'all' ? 'success' : 'outline-secondary'}
                    onClick={() => setRosterFilter('all')}
                  >
                    Tất cả ({detail.roster.length})
                  </Button>
                  <Button
                    size="sm"
                    variant={rosterFilter === 'absent_pending' ? 'warning' : 'outline-secondary'}
                    onClick={() => setRosterFilter('absent_pending')}
                  >
                    Vắng chờ xử lý ({detail.stats.absentPendingCount})
                  </Button>
                  <Button
                    size="sm"
                    variant={rosterFilter === 'submitted' ? 'success' : 'outline-secondary'}
                    onClick={() => setRosterFilter('submitted')}
                  >
                    Đã có kết quả ({detail.stats.submittedCount})
                  </Button>
                  <Button
                    size="sm"
                    variant={rosterFilter === 'in_progress' ? 'success' : 'outline-secondary'}
                    onClick={() => setRosterFilter('in_progress')}
                  >
                    Đang thi ({detail.stats.inProgressCount})
                  </Button>
                </div>

                <Table responsive bordered hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>STT</th>
                      <th>Thí sinh</th>
                      <th>Tên đăng nhập</th>
                      <th>Điểm số</th>
                      <th>Kết quả / Ghi chú</th>
                      <th>Nộp lúc</th>
                      <th>Xử lý vắng mặt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRoster.map((row, idx) => (
                      <tr key={row.candidate.id}>
                        <td>{idx + 1}</td>
                        <td className="fw-semibold">{row.candidate.fullName}</td>
                        <td>
                          <code>{row.candidate.username}</code>
                        </td>
                        <td>
                          {row.attempt && row.attempt.status === 'submitted'
                            ? `${row.attempt.score} / ${row.attempt.total}`
                            : '-'}
                        </td>
                        <td>{renderRosterVerdict(row)}</td>
                        <td className="small text-muted">
                          {row.attempt?.submittedAt
                            ? new Date(row.attempt.submittedAt).toLocaleString('vi-VN')
                            : '-'}
                        </td>
                        <td className="text-nowrap">
                          {row.state === 'absent_pending' ? (
                            <div className="d-flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant="outline-primary"
                                disabled={submittingAbsence}
                                onClick={() => openReassignModal(detail.id, row.candidate)}
                              >
                                Chuyển ca
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-danger"
                                disabled={submittingAbsence}
                                onClick={() => handleFailAbsent(detail.id, row.candidate)}
                              >
                                Đánh trượt
                              </Button>
                            </div>
                          ) : (
                            <span className="text-muted small">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredRoster.length === 0 && (
                      <tr>
                        <td colSpan={7} className="text-center text-muted py-4">
                          Không có thí sinh nào trong mục lọc này.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </>
            ) : null}
          </Card.Body>
        </Card>
      ) : (
        /* Danh sách toàn bộ các ca thi đã lên lịch */
        <Card className="admin-surface">
          <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span className="fw-bold">Danh sách lịch thi theo ca</span>
            <Button
              size="sm"
              variant="outline-secondary"
              disabled={loading}
              onClick={loadEvents}
            >
              Làm mới
            </Button>
          </Card.Header>
          <Card.Body className="p-0">
            {loading ? (
              <div className="text-center py-4" role="status">
                <Spinner animation="border" size="sm" className="me-2" />
                Đang tải lịch ca thi...
              </div>
            ) : (
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th className="ps-3">Tên ca thi</th>
                    <th>Ca & Khung giờ</th>
                    <th>Mã ca</th>
                    <th>Trạng thái</th>
                    <th>Thí sinh & Kết quả</th>
                    <th className="pe-3">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((ev) => (
                    <tr key={ev.id}>
                      <td className="ps-3">
                        <div className="fw-semibold">{ev.title}</div>
                        <div className="small text-muted">
                          {ev.licenseType?.name || 'Hạng B'} ({ev.licenseType?.numQuestions ?? 30} câu /{' '}
                          {ev.licenseType?.durationMinutes ?? 20} phút, đề ngẫu nhiên)
                        </div>
                      </td>
                      <td>
                        <div className="fw-semibold">{SHIFT_LABELS[ev.shift] || 'Ca thi'}</div>
                        <div className="small text-muted">
                          {formatDateTimeRange(ev.startAt, ev.endAt)}
                        </div>
                      </td>
                      <td>
                        <code>{ev.code}</code>
                      </td>
                      <td>{renderEventStatusBadge(ev.status, ev.manuallyClosed)}</td>
                      <td>
                        <div className="small">
                          Phân công: <strong>{ev.stats.totalAssigned}</strong> · Đã thi:{' '}
                          <strong>{ev.stats.submittedCount}</strong> (Đỗ:{' '}
                          <span className="text-success fw-semibold">{ev.stats.passedCount}</span>, Trượt:{' '}
                          <span className="text-danger fw-semibold">{ev.stats.failedCount}</span>)
                        </div>
                        {ev.stats.absentPendingCount > 0 && (
                          <Badge bg="warning" text="dark" className="mt-1">
                            {ev.stats.absentPendingCount} thí sinh vắng chưa xử lý
                          </Badge>
                        )}
                      </td>
                      <td className="pe-3 text-nowrap">
                        <div className="d-flex flex-wrap gap-1">
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => {
                              setRosterFilter('all');
                              setSelectedEventId(ev.id);
                            }}
                          >
                            Kết quả & Điểm danh
                          </Button>
                          <Button
                            size="sm"
                            variant="outline-primary"
                            onClick={() => openEditModal(ev)}
                          >
                            Sửa / Phân công
                          </Button>
                          {ev.status === 'scheduled' && (
                            <Button
                              size="sm"
                              variant="outline-success"
                              onClick={() => handleToggleShiftStatus(ev, 'open')}
                            >
                              Mở ngay
                            </Button>
                          )}
                          {ev.status === 'open' && (
                            <Button
                              size="sm"
                              variant="outline-warning"
                              onClick={() => handleToggleShiftStatus(ev, 'close')}
                            >
                              Đóng ca
                            </Button>
                          )}
                          {ev.stats.submittedCount === 0 && ev.stats.inProgressCount === 0 && (
                            <Button
                              size="sm"
                              variant="outline-danger"
                              onClick={() => handleDeleteEvent(ev)}
                            >
                              Xóa
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {events.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        Chưa có ca thi nào được lên lịch. Bấm &quot;Lên lịch ca thi&quot; để tạo ca mới và phân công thí sinh.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            )}
          </Card.Body>
        </Card>
      )}

      {/* Modal lên lịch ca thi và chọn thí sinh phân công (không có tạo đề thủ công) */}
      <Modal
        show={showScheduleModal}
        onHide={() => !savingForm && setShowScheduleModal(false)}
        size="lg"
      >
        <Form onSubmit={handleSaveSchedule}>
          <Modal.Header closeButton={!savingForm}>
            <Modal.Title as="h2" className="h5 mb-0">
              {editingEventId ? 'Cập nhật lịch ca thi & Phân công' : 'Lên lịch ca thi mới'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Alert variant="info" className="py-2 small">
              Đến khung giờ đã hẹn, hệ thống sẽ <strong>tự động kích hoạt ca thi</strong>. Mỗi thí sinh được phân công khi vào thi sẽ nhận một đề Hạng B ngẫu nhiên riêng (30 câu, 20 phút, gồm 1 câu điểm liệt và ít nhất 3 câu hình ảnh sa hình thật).
            </Alert>

            {formError && <Alert variant="danger">{formError}</Alert>}

            <Row className="g-3 mb-3">
              <Col md={7}>
                <Form.Group controlId="shift-title">
                  <Form.Label className="fw-semibold">Tên ca thi</Form.Label>
                  <Form.Control
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Ví dụ: Sát hạch lý thuyết Hạng B - Đợt 1"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={5}>
                <Form.Group controlId="shift-preset">
                  <Form.Label className="fw-semibold">Ca ấn định</Form.Label>
                  <Form.Select
                    value={form.shift}
                    onChange={(e) => handleShiftPresetChange(e.target.value)}
                  >
                    {Object.entries(SHIFT_PRESETS).map(([key, item]) => (
                      <option key={key} value={key}>
                        {item.label}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <Row className="g-3 align-items-end mb-3">
              <Col sm={4}>
                <Form.Group controlId="shift-date">
                  <Form.Label className="fw-semibold">Ngày thi</Form.Label>
                  <Form.Control
                    type="date"
                    value={form.examDate}
                    onChange={(e) => setForm({ ...form, examDate: e.target.value })}
                    required
                  />
                </Form.Group>
              </Col>
              <Col sm={3}>
                <Form.Group controlId="shift-start-time">
                  <Form.Label className="fw-semibold">Giờ bắt đầu</Form.Label>
                  <Form.Control
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, shift: 'custom', startTime: e.target.value })}
                    required
                  />
                </Form.Group>
              </Col>
              <Col sm={3}>
                <Form.Group controlId="shift-end-time">
                  <Form.Label className="fw-semibold">Giờ kết thúc</Form.Label>
                  <Form.Control
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, shift: 'custom', endTime: e.target.value })}
                    required
                  />
                </Form.Group>
              </Col>
              <Col sm={2}>
                <Button
                  type="button"
                  size="sm"
                  variant="outline-success"
                  className="w-100"
                  onClick={applyImmediateShift}
                  title="Đặt khung giờ từ ngay bây giờ trong 60 phút để kiểm tra ngay"
                >
                  Thi ngay
                </Button>
              </Col>
            </Row>

            <div className="border rounded p-3">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                <Form.Label className="fw-semibold mb-0">
                  Chọn thí sinh phân công vào ca ({form.candidateIds.length} đã chọn)
                </Form.Label>
                <div className="d-flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline-success"
                    onClick={selectAllFilteredCandidates}
                  >
                    Chọn tất cả
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline-secondary"
                    onClick={clearSelectedCandidates}
                  >
                    Bỏ chọn
                  </Button>
                </div>
              </div>

              <Form.Control
                type="search"
                size="sm"
                className="mb-2"
                placeholder="Tìm thí sinh theo họ tên hoặc tên đăng nhập..."
                value={candidateSearch}
                onChange={(e) => setCandidateSearch(e.target.value)}
              />

              <div style={{ maxHeight: '220px', overflowY: 'auto' }} className="border rounded p-2 bg-light">
                {candidatesLoading ? (
                  <div className="text-muted small py-2">Đang tải danh sách thí sinh...</div>
                ) : filteredCandidates.length === 0 ? (
                  <div className="text-muted small py-2">
                    Không tìm thấy tài khoản Thí sinh nào phù hợp. Hãy cấp tài khoản Thí sinh ở mục Quản lý tài khoản trước.
                  </div>
                ) : (
                  filteredCandidates.map((cand) => {
                    const checked = form.candidateIds.includes(String(cand.id));
                    return (
                      <Form.Check
                        key={cand.id}
                        id={`assign-cand-${cand.id}`}
                        type="checkbox"
                        className="py-1"
                        checked={checked}
                        onChange={() => toggleCandidate(cand.id)}
                        label={
                          <span>
                            <strong>{cand.fullName}</strong>{' '}
                            <span className="text-muted">({cand.username})</span>
                          </span>
                        }
                      />
                    );
                  })
                )}
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="outline-secondary"
              disabled={savingForm}
              onClick={() => setShowScheduleModal(false)}
            >
              Hủy
            </Button>
            <Button type="submit" variant="success" disabled={savingForm}>
              {savingForm ? 'Đang lưu...' : editingEventId ? 'Lưu thay đổi' : 'Lên lịch ca thi'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Modal chuyển ca (Reassign) cho thí sinh vắng mặt */}
      <Modal
        show={Boolean(reassignTarget)}
        onHide={() => !submittingAbsence && setReassignTarget(null)}
        centered
      >
        <Form onSubmit={handleConfirmReassign}>
          <Modal.Header closeButton={!submittingAbsence}>
            <Modal.Title as="h2" className="h5 mb-0">
              Chuyển ca thi cho thí sinh vắng mặt
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {reassignTarget && (
              <p>
                Thí sinh: <strong>{reassignTarget.candidate.fullName}</strong> (
                <code>{reassignTarget.candidate.username}</code>)
              </p>
            )}

            {reassignError && <Alert variant="danger">{reassignError}</Alert>}

            {availableTargetShifts.length === 0 ? (
              <Alert variant="warning" className="mb-0">
                Hiện chưa có ca thi nào sắp diễn ra hoặc đang mở để chuyển sang. Bạn hãy bấm{' '}
                <Button
                  variant="link"
                  className="p-0 align-baseline"
                  onClick={() => {
                    setReassignTarget(null);
                    openCreateModal();
                  }}
                >
                  Lên lịch ca thi mới
                </Button>{' '}
                trước rồi thực hiện chuyển ca.
              </Alert>
            ) : (
              <Form.Group controlId="reassign-target-event">
                <Form.Label className="fw-semibold">Chọn ca thi chuyển đến</Form.Label>
                <Form.Select
                  value={targetEventId}
                  onChange={(e) => setTargetEventId(e.target.value)}
                  required
                >
                  {availableTargetShifts.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} ({SHIFT_LABELS[ev.shift] || 'Ca thi'} ·{' '}
                      {formatDateTimeRange(ev.startAt, ev.endAt)})
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="outline-secondary"
              disabled={submittingAbsence}
              onClick={() => setReassignTarget(null)}
            >
              Đóng
            </Button>
            {availableTargetShifts.length > 0 && (
              <Button type="submit" variant="primary" disabled={submittingAbsence}>
                {submittingAbsence ? 'Đang chuyển...' : 'Xác nhận chuyển ca'}
              </Button>
            )}
          </Modal.Footer>
        </Form>
      </Modal>
    </AdminPage>
  );
}
