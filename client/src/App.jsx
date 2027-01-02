import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { MobileTabBar } from './components/MobileTabBar';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { BrowsePage } from './pages/BrowsePage';
import { ReportPage } from './pages/ReportPage';
import { ItemDetailPage } from './pages/ItemDetailPage';
import { MatchesPage } from './pages/MatchesPage';
import { ChatPage } from './pages/ChatPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';

function AppShell() {
  const { user, loading, isAdmin, publicSettings, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-navy text-white flex flex-col items-center justify-center gap-3">
        <div className="text-3xl font-extrabold tracking-tight">
          FOUNDIT<span className="text-teal-300">!</span>
        </div>
        <div className="w-8 h-8 rounded-full border-4 border-white/20 border-t-teal-300 animate-spin" />
      </div>
    );
  }

  // Always show the Login / Sign Up page FIRST before entering the app
  if (!user) {
    return <AuthPage />;
  }

  // Maintenance mode blocks regular users while allowing Admins to manage settings
  if (publicSettings?.maintenanceMode && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-10 max-w-md text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <Wrench className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-navy">Scheduled Maintenance</h1>
          <p className="text-sm text-slate-600">
            FOUNDIT! is temporarily undergoing updates. Please check back shortly.
          </p>
          <button
            onClick={logout}
            className="mt-2 px-5 py-2.5 rounded-xl bg-navy text-white text-sm font-semibold"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FA]">
      {publicSettings?.platformAnnouncement && (
        <div className="bg-navy text-teal-soft text-xs font-medium text-center px-4 py-2">
          {publicSettings.platformAnnouncement}
        </div>
      )}
      <Navbar />
      <main className="flex-1 pb-20 md:pb-0">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/browse" element={<BrowsePage />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/items/:id" element={<ItemDetailPage />} />
          <Route path="/matches" element={<MatchesPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <MobileTabBar />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
