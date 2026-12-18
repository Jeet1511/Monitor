import { Activity, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Hero from './Hero';
import Features from './Features';
import './landing.css';

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const startPath = isAuthenticated ? '/dashboard' : '/signup';
  const startLabel = isAuthenticated ? 'Open dashboard' : 'Start monitoring';

  return (
    <div className="hex-landing">
      <a className="hex-skip" href="#main">
        Skip to content
      </a>
      <header className="hex-header">
        <Link className="hex-brand" to="/">
          <Activity size={26} aria-hidden="true" />
          Hexatrix
        </Link>
        <nav aria-label="Primary">
          <a href="#sample" className="hex-demo-link">
            Sample monitor
          </a>
          {!isAuthenticated && <Link to="/login">Log in</Link>}
          <Link to={startPath} className="hex-nav-cta">
            {startLabel}
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </nav>
      </header>
      <main id="main">
        <Hero startPath={startPath} startLabel={startLabel} />
        <Features />
      </main>
      <footer className="hex-footer">
        <Link to="/" className="hex-brand">
          <Activity size={22} aria-hidden="true" />
          Hexatrix
        </Link>
        <nav aria-label="Policies" style={{display:"flex",flexWrap:"wrap",gap:"16px"}}><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/cookies">Storage</Link><Link to="/security">Security</Link></nav><a href="https://github.com/Jeet1511/Monitor">
          Source on GitHub
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </footer>
    </div>
  );
}
