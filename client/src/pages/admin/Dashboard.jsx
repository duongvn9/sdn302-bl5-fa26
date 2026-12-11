export default function Dashboard() {
  return (
    <>
      <section className="admin-overview-hero" aria-labelledby="admin-overview-title">
        <h1 id="admin-overview-title">Tổng quan</h1>
        <p>Khu vực quản lý tài khoản và tổ chức thi sát hạch lý thuyết lái xe.</p>
      </section>

      <section className="admin-overview-status" aria-labelledby="admin-status-title">
        <h2 id="admin-status-title">Chức năng quản trị</h2>
        <ul className="admin-overview-grid">
          <li className="admin-overview-tile">
            <span className="admin-status admin-status-active">Đã có thể sử dụng</span>
            <h3>Quản lý tài khoản</h3>
            <p>Cấp tài khoản, đặt lại mật khẩu và quản lý quyền truy cập.</p>
          </li>
          <li className="admin-overview-tile">
            <span className="admin-status">Đang phát triển</span>
            <h3>Nội dung sát hạch</h3>
            <p>Ngân hàng câu hỏi, chủ đề và cấu hình hạng bằng lái.</p>
          </li>
          <li className="admin-overview-tile">
            <span className="admin-status">Đang phát triển</span>
            <h3>Kỳ thi và kết quả</h3>
            <p>Tổ chức kỳ thi, xem bảng điểm và thống kê kết quả.</p>
          </li>
        </ul>
      </section>
    </>
  );
}
