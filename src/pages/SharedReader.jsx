import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PdfFlipbook from '../components/PdfFlipbook.jsx';

export default function SharedReader() {
  const { id } = useParams();
  const [publication, setPublication] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`/api/pdfs/${encodeURIComponent(id)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error('This shared PDF could not be found.');
        return response.json();
      })
      .then((pdf) => { if (active) setPublication(pdf); })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!publication?.title && !publication?.name) return undefined;
    const previousTitle = document.title;
    document.title = `${publication.title || publication.name} · ARAI Flipbook`;
    return () => { document.title = previousTitle; };
  }, [publication]);

  return (
    <div className="reader-page shared-reader-page">
      <div className="reader-heading">
        <Link to="/" className="back-link">← Create another share link</Link>
        <div className="reader-book-meta">
          <span className="category-tag">SHARED PDF</span>
          <h1>{publication?.title || publication?.name || 'Shared publication'}</h1>
          <p>{publication?.subtitle || 'Shared from a computer on your local network.'}</p>
        </div>
      </div>
      {!publication && !error && <div className="shared-reader-loading" role="status">Opening flipbook…</div>}
      {error && <div className="alert error" role="alert">{error}</div>}
      {publication && <PdfFlipbook pdfUrl={`/api/pdfs/${encodeURIComponent(id)}/content`} fileName={publication.name} shareable showSoundControl fitContainer />}
    </div>
  );
}
