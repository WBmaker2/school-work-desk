import { CalendarClock, History } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Modal } from './ui';
import { formatKoreanDate } from '../lib/dates';
import { updateLogSections } from '../lib/updatelog';

export function UpdateLogModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const orderedSections = [...updateLogSections].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="업데이트 내역"
      description="처음 제작한 날부터 지금까지의 변화를 날짜별로 정리했습니다."
      size="lg"
      footer={
        <div className="update-log-footer">
          <span>
            <History aria-hidden /> `docs/UPDATELOG.md`를 기반으로 표시합니다.
          </span>
          <Link to="/settings" onClick={onClose} className="text-link">
            설정에서 데이터·감사 보기
          </Link>
        </div>
      }
    >
      <div className="update-timeline">
        {orderedSections.length === 0 && <p className="muted">아직 기록된 업데이트가 없습니다.</p>}
        {orderedSections.map((section, index) => (
          <section key={section.date} className="update-entry">
            <div className="update-marker" aria-hidden>
              <span />
            </div>
            <div className="update-content">
              <div className="update-entry-head">
                <h3>{formatKoreanDate(section.date, { withWeekday: true })}</h3>
                {index === orderedSections.length - 1 && <span className="badge badge-gold">가장 최근</span>}
              </div>
              <ul className="update-list">
                {section.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>
      <div className="update-log-note">
        <CalendarClock aria-hidden />
        <p>날짜별 기록은 랜딩페이지와 설정의 `업데이트 내역` 버튼에서 언제든 다시 볼 수 있습니다.</p>
      </div>
    </Modal>
  );
}
