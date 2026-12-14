import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Placeholder from './pages/Placeholder.jsx';
import { NAV_ITEMS } from './lib/nav.js';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {NAV_ITEMS.map(({ to, label }) => (
          <Route key={to} path={to} element={<Placeholder name={label} />} />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
