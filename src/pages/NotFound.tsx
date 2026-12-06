import { ArrowLeft, FileQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';

export default function NotFound() {
  const session = useAppStore((state) => state.session);
  return (
    <div className="not-found-page">
      <div className="not-found-card">
        <span className="not-found-code mono">404</span>
        <FileQuestion aria-hidden />
        <h1>찾으시는 방이 없습니다</h1>
        <p>주소가 바뀌었거나 삭제된 화면입니다. 데스크로 돌아가 세 개의 방에서 다시 시작하세요.</p>
        <div className="not-found-actions">
          <Link to={session ? '/desk' : '/'} className="btn btn-primary btn-pulse">
            <ArrowLeft aria-hidden /> {session ? '대시보드로' : '랜딩으로'}
          </Link>
          <Link to="/doc" className="btn btn-secondary">문서실</Link>
        </div>
      </div>
    </div>
  );
}
