import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Builders from './pages/Builders';
import BuilderProfileEdit from './pages/BuilderProfileEdit';
import BuilderProfileDetail from './pages/BuilderProfileDetail';
import Login from './pages/Login';
import Signup from './pages/Signup';
import CustomerDashboard from './pages/CustomerDashboard';
import BuilderDashboard from './pages/BuilderDashboard';
import ProtectedRoute from './components/ProtectedRoute';
import ProjectDetails from './pages/ProjectDetails';
import NotFound from './pages/NotFound';


export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/builders" element={<Builders />} />
          <Route path="/builders/:id" element={<BuilderProfileDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/projects/:id" element={<ProjectDetails />} />
          
          {/* Protected Role-Based Dashboards */}
          <Route
            path="/dashboard/customer"
            element={
              <ProtectedRoute allowedRole="customer">
                <CustomerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/builder"
            element={
              <ProtectedRoute allowedRole="builder">
                <BuilderDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/builder/edit"
            element={
              <ProtectedRoute allowedRole="builder">
                <BuilderProfileEdit />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
