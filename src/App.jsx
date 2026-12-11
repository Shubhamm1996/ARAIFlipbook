import { Link, Navigate, Route, Routes } from 'react-router-dom';
import Library from './pages/Library.jsx';
import DspaceReader from './pages/DspaceReader.jsx';
import TemporaryReader from './pages/TemporaryReader.jsx';
import araiLogo from './image/ARAI.png';

export default function App() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand" aria-label="ARAI Flipbook home">
          <img className="brand-logo" src={araiLogo} alt="ARAI" />
          <span className="brand-title">Flipbook</span>
        </Link>
        <nav aria-label="Main navigation"><Link to="/">Search library</Link></nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Library />} />
          <Route path="/read/:id" element={<DspaceReader />} />
          <Route path="/read-local" element={<TemporaryReader />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer>Automotive Research Association of India · Digital Flipbook</footer>
    </div>
  );
}
