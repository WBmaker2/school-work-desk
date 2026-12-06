import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[school-work-desk]', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="error-fallback" role="alert">
        <div className="error-fallback-card">
          <span className="error-fallback-icon"><AlertTriangle aria-hidden /></span>
          <div className="eyebrow">화면을 불러오지 못했습니다</div>
          <h1>잠시 문제가 생겼습니다</h1>
          <p>
            작업을 저장한 뒤 화면을 새로 고쳐 주세요. 문제가 계속되면 브라우저의 로컬 데이터를 백업하고
            <code> 설정 → 데이터·정보 </code>에서 초기화할 수 있습니다.
          </p>
          {this.state.message && <pre className="error-fallback-detail">{this.state.message}</pre>}
          <div className="error-fallback-actions">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              <RefreshCw aria-hidden /> 새로 고치기
            </button>
            <Link to="/desk" className="btn btn-secondary"><Home aria-hidden /> 데스크로</Link>
          </div>
        </div>
      </div>
    );
  }
}
