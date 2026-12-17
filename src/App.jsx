import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Library from './pages/Library.jsx';
import TemporaryReader from './pages/TemporaryReader.jsx';
import SharedReader from './pages/SharedReader.jsx';
import Editor from './pages/Editor.jsx';
import araiLogo from './image/ARAI.png';

export default function App() {
  const location = useLocation();
  const editorRoute = location.pathname.startsWith('/edit/');
  const sharedRoute = location.pathname.startsWith('/shared/');
  return (
    <div className={`app-shell ${editorRoute ? 'editor-shell' : ''} ${sharedRoute ? 'shared-shell' : ''}`}>
      {!editorRoute && !sharedRoute && <header className="topbar">
        <Link to="/" className="brand" aria-label="ARAI Flipbook home">
          <img className="brand-logo" src={araiLogo} alt="ARAI" />
          <span className="brand-title">Flipbook</span>
        </Link>
        {/* <nav aria-label="Main navigation"><Link to="/">Open a PDF</Link></nav> */}
      </header>}
      <main>
        <Routes>
          <Route path="/" element={<Library />} />
          <Route path="/edit/:id" element={<Editor />} />
          <Route path="/shared/:id" element={<SharedReader />} />
          <Route path="/read-local" element={<TemporaryReader />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!editorRoute && !sharedRoute && <footer>Automotive Research Association of India · Digital Flipbook</footer>}
    </div>
  );
}
