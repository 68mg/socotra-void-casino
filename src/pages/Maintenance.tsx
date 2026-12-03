import { Pixel } from '../components/Pixel';

export default function Maintenance() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="glow"><Pixel name="crystal" size={72} /></span>
      <h1 className="h-pixel text-lg void-text">Under Maintenance</h1>
      <p className="text-muted max-w-md">Socotra Void Casino is being upgraded. Your Gold and progress are safe. Please check back soon.</p>
      <p className="text-xs text-muted">Staff can still access the Administration page to turn maintenance off.</p>
      <a className="btn-ghost" href="#/admin">Staff login</a>
    </div>
  );
}
