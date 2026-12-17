import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import PdfFlipbook from '../components/PdfFlipbook.jsx';

export default function TemporaryReader() {
  const location = useLocation();
  const [file, setFile] = useState(location.state?.file || null);
  const [pdfUrl, setPdfUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) {
      setPdfUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setPdfUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function choosePdf(event) {
    const nextFile = event.target.files?.[0];
    event.target.value = '';
    if (!nextFile) return;
    if (nextFile.type !== 'application/pdf' && !nextFile.name.toLowerCase().endsWith('.pdf')) {
      setError('Choose a PDF file to read.');
      return;
    }
    setError('');
    setFile(nextFile);
  }

  return (
    <div className="reader-page temporary-reader-page">
      <div className="reader-heading">
        <Link to="/" className="back-link"><span aria-hidden="true">←</span> Choose another PDF</Link>
        <div className="reader-book-meta">
          <span className="category-tag">LOCAL PDF</span>
          <h1>{file?.name || 'Read a PDF from your device'}</h1>
          <p>This PDF is opened locally in your browser and is not uploaded or saved.</p>
        </div>
      </div>

      <div className="temporary-notice">
        <span aria-hidden="true">PDF</span>
        <p><b>Private local reader</b><span>Your PDF stays on your device while you read.</span></p>
        <label className="secondary small-button temporary-choose">
          Choose another PDF
          <input type="file" accept="application/pdf,.pdf" onChange={choosePdf} />
        </label>
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}
      {pdfUrl ? <PdfFlipbook pdfUrl={pdfUrl} fileName={file?.name || 'publication.pdf'} fitContainer fitFullscreenOnly /> : (
        <div className="temporary-empty">
          <span className="temporary-empty-icon" aria-hidden="true">PDF</span>
          <h2>Select a PDF to start reading</h2>
          <p>Select a PDF from your device. It will be opened locally in this browser.</p>
          <label className="primary temporary-empty-button">
            Choose a PDF
            <input type="file" accept="application/pdf,.pdf" onChange={choosePdf} />
          </label>
        </div>
      )}
    </div>
  );
}
