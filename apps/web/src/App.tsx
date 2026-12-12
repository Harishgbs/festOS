import { lazy, Suspense, type ComponentType } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.js';
import { ProtectedRoute } from './components/ProtectedRoute.js';
import { ErrorBoundary } from './components/ui/ErrorBoundary.js';
import { ToastProvider } from './components/ui/ToastContext.js';
import { AuthProvider } from './context/AuthContext.js';
import { LoginPage, RegisterPage } from './pages/AuthPages.js';
import { EventDetailPage } from './pages/EventDetailPage.js';
import { ExplorePage } from './pages/ExplorePage.js';
import { SampleEventPage } from './pages/SampleEventPage.js';

function lazyWithRetry<T extends ComponentType<unknown>>(
  importer: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      // One retry helps recover from transient network hiccups on lazy route chunks.
      try {
        return await importer();
      } catch {
        throw firstErr;
      }
    }
  });
}

const MyTicketsPage = lazyWithRetry(() =>
  import('./pages/MyTicketsPage.js').then((m) => ({ default: m.MyTicketsPage })),
);
const OrganizerDashboardPage = lazyWithRetry(() =>
  import('./pages/OrganizerDashboardPage.js').then((m) => ({
    default: m.OrganizerDashboardPage,
  })),
);
const CreateEventPage = lazyWithRetry(() =>
  import('./pages/CreateEventPage.js').then((m) => ({ default: m.CreateEventPage })),
);
const ManageEventPage = lazyWithRetry(() =>
  import('./pages/ManageEventPage.js').then((m) => ({ default: m.ManageEventPage })),
);

function RouteLoadingFallback() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="h-10 w-56 animate-pulse rounded-xl bg-slate-200" />
      <div className="mt-6 h-56 animate-pulse rounded-2xl bg-slate-200" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Layout>
      <ErrorBoundary>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<ExplorePage />} />
            <Route path="/events/:slug" element={<EventDetailPage />} />
            <Route path="/sample-events/:slug" element={<SampleEventPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/my-tickets"
              element={
                <ProtectedRoute>
                  <MyTicketsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer"
              element={
                <ProtectedRoute>
                  <OrganizerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/new"
              element={
                <ProtectedRoute>
                  <CreateEventPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:id"
              element={
                <ProtectedRoute>
                  <ManageEventPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
