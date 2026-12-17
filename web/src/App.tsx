import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Landing from './routes/Landing.tsx';
import NotFound from './routes/NotFound.tsx';
import RouteError from './routes/RouteError.tsx';

const LearnPage = lazy(() => import('./routes/LearnPage.tsx'));
const MapPage = lazy(() => import('./routes/MapPage.tsx'));
const LoginPage = lazy(() => import('./routes/LoginPage.tsx'));
const ProfilePage = lazy(() => import('./routes/ProfilePage.tsx'));
const TeacherPage = lazy(() => import('./routes/TeacherPage.tsx'));
const TeacherClassPage = lazy(() => import('./routes/TeacherClassPage.tsx'));

const L = (el: ReactNode) => (
  <Suspense fallback={<div className="route-loading" aria-busy="true" />}>{el}</Suspense>
);

export const routes = [
  { path: '/', element: <Landing /> },
  { path: '/learn/:moduleId/:levelId', element: L(<LearnPage />) },
  { path: '/map', element: L(<MapPage />) },
  { path: '/login', element: L(<LoginPage />) },
  { path: '/profile', element: L(<ProfilePage />) },
  { path: '/teacher', element: L(<TeacherPage />) },
  { path: '/teacher/class/:id', element: L(<TeacherClassPage />) },
  { path: '*', element: <NotFound /> },
];

const router = createBrowserRouter([{ errorElement: <RouteError />, children: routes }]);

export function App() {
  return <RouterProvider router={router} />;
}
