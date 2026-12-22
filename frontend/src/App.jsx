import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import { PageLoader } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import StudentDashboard from './pages/student/StudentDashboard.jsx';
import MyGroup from './pages/student/MyGroup.jsx';
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const AssignmentsList = lazy(() => import('./pages/admin/AssignmentsList.jsx'));
const AssignmentForm = lazy(() => import('./pages/admin/AssignmentForm.jsx'));
const AssignmentDetail = lazy(() => import('./pages/admin/AssignmentDetail.jsx'));
const Groups = lazy(() => import('./pages/admin/Groups.jsx'));

const home = (user) => (user.role === 'admin' ? '/admin' : '/app');

function Guard({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={home(user)} replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  return user ? <Navigate to={home(user)} replace /> : children;
}

function Root() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  return <Navigate to={user ? home(user) : '/login'} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      <Route path="/" element={<Root />} />
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />

      <Route path="/app" element={<Guard role="student"><Layout /></Guard>}>
        <Route index element={<StudentDashboard />} />
        <Route path="group" element={<MyGroup />} />
      </Route>

      <Route path="/admin" element={<Guard role="admin"><Layout /></Guard>}>
        <Route index element={<AdminDashboard />} />
        <Route path="assignments" element={<AssignmentsList />} />
        <Route path="assignments/new" element={<AssignmentForm />} />
        <Route path="assignments/:id" element={<AssignmentDetail />} />
        <Route path="assignments/:id/edit" element={<AssignmentForm />} />
        <Route path="groups" element={<Groups />} />
      </Route>

      <Route path="*" element={<Root />} />
    </Routes>
    </Suspense>
  );
}
