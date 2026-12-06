import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useAuthSession } from './lib/useAuthSession';
import { useAppStore } from './store/useAppStore';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Desk from './pages/Desk';
import DocHome from './pages/doc/DocHome';
import DocNew from './pages/doc/DocNew';
import DocEditor from './pages/doc/DocEditor';
import DocCheck from './pages/doc/DocCheck';
import DocCompare from './pages/doc/DocCompare';
import Templates from './pages/doc/Templates';
import PolicyHome from './pages/policy/PolicyHome';
import PolicyAsk from './pages/policy/PolicyAsk';
import SourceList from './pages/policy/SourceList';
import SourceDetail from './pages/policy/SourceDetail';
import DeadlineHome from './pages/deadline/DeadlineHome';
import Inbox from './pages/deadline/Inbox';
import DeadlineCalendar from './pages/deadline/Calendar';
import Briefing from './pages/deadline/Briefing';
import Settings from './pages/Settings';
import Quality from './pages/Quality';
import AdminUsers from './pages/AdminUsers';
import NotFound from './pages/NotFound';

function ProtectedLayout() {
  const session = useAppStore((state) => state.session);
  const location = useLocation();
  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <AppShell />;
}

export default function App() {
  useAuthSession();
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/desk" element={<Desk />} />
        <Route path="/doc" element={<DocHome />} />
        <Route path="/doc/new" element={<DocNew />} />
        <Route path="/doc/templates" element={<Templates />} />
        <Route path="/doc/:id" element={<DocEditor />} />
        <Route path="/doc/:id/check" element={<DocCheck />} />
        <Route path="/doc/:id/compare" element={<DocCompare />} />
        <Route path="/policy" element={<PolicyHome />} />
        <Route path="/policy/ask" element={<PolicyAsk />} />
        <Route path="/policy/sources" element={<SourceList />} />
        <Route path="/policy/sources/:id" element={<SourceDetail />} />
        <Route path="/deadline" element={<DeadlineHome />} />
        <Route path="/deadline/inbox" element={<Inbox />} />
        <Route path="/deadline/calendar" element={<DeadlineCalendar />} />
        <Route path="/deadline/briefing" element={<Briefing />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/quality" element={<Quality />} />
        <Route path="/admin/users" element={<AdminUsers />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
