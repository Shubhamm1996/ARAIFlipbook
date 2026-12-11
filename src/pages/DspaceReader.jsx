import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PdfFlipbook from '../components/PdfFlipbook.jsx';
import { getDspaceItemPdf } from '../dspace.js';

export default function DspaceReader() {
  const { id } = useParams();
  const [publication, setPublication] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setPublication(null);
    setError('');
    getDspaceItemPdf(id)
      .then((result) => { if (active) setPublication(result); })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [id]);

  return <div className="reader-page">
    <div className="reader-heading">
      <Link to="/" className="back-link"><span aria-hidden="true">←</span> Search results</Link>
      {publication && <div className="reader-book-meta"><span className="category-tag">DSPACE PDF</span><h1>{publication.title}</h1><p>{publication.author || 'DSpace Digital Library'}</p></div>}
    </div>
    {error && <div className="alert error">{error}</div>}
    {!error && !publication && <div className="collection-loading" role="status"><span className="spinner-light"></span><span>Fetching the PDF from DSpace</span></div>}
    {publication && <PdfFlipbook pdfUrl={publication.pdfUrl} />}
  </div>;
}
