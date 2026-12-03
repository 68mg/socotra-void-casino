import { Link } from 'react-router-dom';
import { Pixel } from '../components/Pixel';

export default function NotFound() {
  return (
    <div className="text-center py-20 space-y-4">
      <div className="flex justify-center items-end gap-3"><Pixel name="enderman" size={56} /><span className="glow"><Pixel name="rift" size={80} /></span></div>
      <h1 className="h-pixel text-xl void-text">404</h1>
      <p className="text-muted">This chunk hasn’t been generated yet — you’ve drifted into the void. The page you’re looking for doesn’t exist.</p>
      <Link to="/" className="btn-void">Back to the lobby</Link>
    </div>
  );
}
