import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import EmployeeDashboard from './pages/EmployeeDashboard';
import NewTicket from './pages/NewTicket';
import TicketDetail from './pages/TicketDetail';
import MyTickets from './pages/MyTickets';
import TechnicianDashboard from './pages/TechnicianDashboard';
import TechnicianQueue from './pages/TechnicianQueue';
import AdminDashboard from './pages/AdminDashboard';
import AdminTickets from './pages/AdminTickets';
import AdminUsers from './pages/AdminUsers';
import Departments from './pages/Departments';
import AuditLogs from './pages/AuditLogs';
import KnowledgeBase from './pages/KnowledgeBase';
import Profile from './pages/Profile';
import PublicStatus from './pages/PublicStatus';
import ChatWidget from './components/ChatWidget';
import ProtectedRoute from './components/ProtectedRoute';
import PredictiveAnalytics from './pages/PredictiveAnalytics';
import Articles from './pages/Articles';
import RemoteSupport from './pages/RemoteSupport';
import TechnicianRemote from './pages/TechnicianRemote';


function ChatWidgetWrapper() {
  const { pathname } = useLocation();
  const pub = ['/', '/login', '/register', '/verify-email', '/forgot-password'];
  if (pub.includes(pathname) || pathname.startsWith('/status/')) return null;
  if (!localStorage.getItem('access_token')) return null;
  return <ChatWidget />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/status/:token" element={<PublicStatus />} />
        <Route path="/dashboard" element={<ProtectedRoute><EmployeeDashboard /></ProtectedRoute>} />
        <Route path="/tickets/new" element={<ProtectedRoute><NewTicket /></ProtectedRoute>} />
        <Route path="/tickets/mine" element={<ProtectedRoute><MyTickets /></ProtectedRoute>} />
        <Route path="/tickets/:id" element={<ProtectedRoute><TicketDetail /></ProtectedRoute>} />
        <Route path="/technician" element={<ProtectedRoute><TechnicianDashboard /></ProtectedRoute>} />
        <Route path="/technician/assigned" element={<ProtectedRoute><TechnicianDashboard /></ProtectedRoute>} />
        <Route path="/technician/queue" element={<ProtectedRoute><TechnicianQueue /></ProtectedRoute>} />
        <Route path="/admin-dashboard" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/tickets" element={<ProtectedRoute><AdminTickets /></ProtectedRoute>} />
        <Route path="/admin/users" element={<ProtectedRoute><AdminUsers /></ProtectedRoute>} />
        <Route path="/admin/departments" element={<ProtectedRoute><Departments /></ProtectedRoute>} />
        <Route path="/admin/audit" element={<ProtectedRoute><AuditLogs /></ProtectedRoute>} />
        <Route path="/knowledge" element={<ProtectedRoute><KnowledgeBase /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/admin/analytics" element={<ProtectedRoute><PredictiveAnalytics /></ProtectedRoute>} />
        <Route path="/announcements" element={<ProtectedRoute><Articles /></ProtectedRoute>} />
        <Route path="/remote-support" element={<ProtectedRoute><RemoteSupport /></ProtectedRoute>} />
        <Route path="/technician/remote" element={<ProtectedRoute><TechnicianRemote /></ProtectedRoute>} />
      </Routes>
      <ChatWidgetWrapper />
    </BrowserRouter>
  );
}

export default App;