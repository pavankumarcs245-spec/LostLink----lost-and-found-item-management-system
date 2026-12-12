import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Upload,
  BellRing,
  MessageSquare,
  CheckCircle2,
  ShieldCheck,
  MapPin,
  ArrowRight,
  SearchX,
  PackageCheck,
} from 'lucide-react';
import api from '../api/client';
import { formatINR } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import SmartImage from '../components/SmartImage';
import AppNavbar from '../components/AppNavbar';
import Footer from '../components/Footer';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [summary, setSummary] = useState({
    stats: { openLostCount: 0, openFoundCount: 0, recoveredCount: 0, productsCount: 0 },
    recentReports: [],
  });
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    api
      .get('/reports/public-summary')
      .then(({ data }) => {
        setSummary({
          stats: data?.stats || {
            openLostCount: 0,
            openFoundCount: 0,
            recoveredCount: 0,
            productsCount: 0,
          },
          recentReports: data?.recentReports || [],
        });
        setUnavailable(false);
      })
      .catch(() => {
        setUnavailable(true);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="d-flex flex-column min-vh-100 bg-white">
      <AppNavbar publicMode />

      {/* Hero Section */}
      <header className="ll-hero">
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-lg-7 fade-up">
              <div className="ll-hero-badge">
                <ShieldCheck size={15} />
                <span>Verified Campus &amp; Community Lost &amp; Found System</span>
              </div>
              <h1 className="display-5 fw-bold mb-3" style={{ letterSpacing: '-0.02em' }}>
                Reconnect Lost Belongings with Their Rightful Owners Faster.
              </h1>
              <p className="lead mb-4" style={{ color: '#dbeafe', maxWidth: 600 }}>
                Report lost or found items with photos, filter by category and campus location,
                message owners directly, and track recovery updates in real time.
              </p>
              <div className="d-flex flex-wrap gap-3">
                {isAuthenticated ? (
                  <>
                    <Link to="/dashboard" className="btn btn-light btn-lg text-primary fw-bold px-4">
                      Go to Dashboard <ArrowRight size={18} />
                    </Link>
                    <Link
                      to="/report-lost"
                      className="btn btn-outline-light btn-lg fw-semibold px-4"
                    >
                      <SearchX size={18} />
                      Report Lost Item
                    </Link>
                    <Link
                      to="/report-found"
                      className="btn btn-outline-light btn-lg fw-semibold px-4"
                    >
                      <PackageCheck size={18} />
                      Post Found Item
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="btn btn-light btn-lg text-primary fw-bold px-4"
                    >
                      <SearchX size={18} />
                      Report Lost Item
                    </Link>
                    <Link
                      to="/login"
                      className="btn btn-outline-light btn-lg fw-semibold px-4"
                    >
                      <PackageCheck size={18} />
                      Post Found Item
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="col-lg-5 fade-up">
              <div className="card border-0 shadow-lg text-dark p-4 rounded-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h5 className="fw-bold mb-0 text-primary">Live Community Metrics</h5>
                  <span className="badge badge-found">
                    <i className="bi bi-database-check me-1" />
                    MongoDB Live
                  </span>
                </div>

                {unavailable ? (
                  <div className="alert alert-info mb-3 small">
                    Live community statistics will appear once the API server is connected.
                  </div>
                ) : (
                  <div className="row g-3">
                    <div className="col-6">
                      <div className="p-3 rounded-3 bg-light border">
                        <div className="small text-secondary fw-semibold">Active Lost</div>
                        <div className="fs-3 fw-bold text-danger">
                          {loading ? '—' : summary.stats.openLostCount}
                        </div>
                      </div>
                    </div>
                    <div className="col-6">
                      <div className="p-3 rounded-3 bg-light border">
                        <div className="small text-secondary fw-semibold">Found Waiting</div>
                        <div className="fs-3 fw-bold text-primary">
                          {loading ? '—' : summary.stats.openFoundCount}
                        </div>
                      </div>
                    </div>
                    <div className="col-6">
                      <div className="p-3 rounded-3 bg-light border">
                        <div className="small text-secondary fw-semibold">Recovered</div>
                        <div className="fs-3 fw-bold text-success">
                          {loading ? '—' : summary.stats.recoveredCount}
                        </div>
                      </div>
                    </div>
                    <div className="col-6">
                      <div className="p-3 rounded-3 bg-light border">
                        <div className="small text-secondary fw-semibold">Store Listings</div>
                        <div className="fs-3 fw-bold text-dark">
                          {loading ? '—' : summary.stats.productsCount}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-3 pt-3 border-top d-flex justify-content-between align-items-center small text-secondary">
                  <span>Connected live to MongoDB</span>
                  <Link
                    to={isAuthenticated ? '/dashboard' : '/login'}
                    className="text-primary fw-semibold"
                  >
                    {isAuthenticated ? 'Open workspace' : 'Sign in to browse'} &rarr;
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Features Section */}
      <section id="features" className="py-5" style={{ background: 'var(--bg-app)' }}>
        <div className="container">
          <div className="text-center mb-5">
            <span className="badge badge-found mb-2">Platform Capabilities</span>
            <h2 className="fw-bold">Everything Needed for Campus &amp; Community Recovery</h2>
            <p className="text-secondary mx-auto" style={{ maxWidth: 620 }}>
              Built for students, staff, and administrators to post, verify, communicate, and
              resolve lost-and-found cases transparently.
            </p>
          </div>

          <div className="row g-4">
            {[
              {
                icon: Upload,
                title: 'Photo-Verified Reporting',
                desc: 'Upload clear item photos and location clues for both lost and found belongings.',
              },
              {
                icon: Search,
                title: 'Smart Search & Filters',
                desc: 'Filter instantly by item name, category, status, and last-seen campus location.',
              },
              {
                icon: MessageSquare,
                title: 'Direct Owner Messaging',
                desc: 'Contact item reporters securely in-app to verify details and coordinate handoffs.',
              },
              {
                icon: BellRing,
                title: 'Real-Time Notifications',
                desc: 'Receive instant status updates when claims are submitted, approved, or recovered.',
              },
              {
                icon: CheckCircle2,
                title: 'Claim & Recovery Tracking',
                desc: 'Review ownership verification prompts and mark items as Recovered in one click.',
              },
              {
                icon: ShieldCheck,
                title: 'Admin Oversight',
                desc: 'Dedicated admin dashboard to moderate reports, update statuses, and manage users.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="col-md-6 col-lg-4">
                  <div className="card h-100 p-4 ll-feature-card">
                    <div className="ll-icon-box mb-3">
                      <Icon size={22} />
                    </div>
                    <h5 className="fw-bold mb-2">{feat.title}</h5>
                    <p className="text-secondary mb-0 small">{feat.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Open Reports Preview */}
      <section id="recent-items" className="py-5 bg-white">
        <div className="container">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div>
              <h2 className="fw-bold mb-1">Recent Lost &amp; Found Reports</h2>
              <p className="text-secondary mb-0 small">
                Live open reports from the LostLink MongoDB database
              </p>
            </div>
            <Link to={isAuthenticated ? '/lost-items' : '/login'} className="btn btn-primary">
              Explore All Reports <ArrowRight size={15} />
            </Link>
          </div>

          {loading ? (
            <div className="card card-body text-center py-4 text-secondary">
              Loading recent reports...
            </div>
          ) : unavailable ? (
            <div className="empty-state">
              Unable to reach the LostLink API right now. Please start the backend server to view live reports.
            </div>
          ) : summary.recentReports.length === 0 ? (
            <div className="empty-state">
              No open reports right now. Register or sign in to create the first report.
            </div>
          ) : (
            <div className="row g-4">
              {summary.recentReports.map((report) => (
                <div key={report._id} className="col-md-6 col-lg-4">
                  <div className="item-card h-100">
                    <div className="item-thumb">
                      <SmartImage
                        src={report.image}
                        alt={report.title}
                        category={report.category}
                      />
                    </div>
                    <div className="item-card-body">
                      <div className="item-meta-row">
                        <span className={`badge badge-${report.type}`}>
                          {report.type === 'lost' ? 'Lost' : 'Found'}
                        </span>
                        {report.reward > 0 ? (
                          <span className="badge badge-claimed">
                            Reward {formatINR(report.reward)}
                          </span>
                        ) : (
                          <span className="badge badge-neutral">{report.category}</span>
                        )}
                      </div>
                      <h5 className="item-title">{report.title}</h5>
                      <div className="d-flex align-items-center gap-1 text-secondary small mt-auto pt-2 border-top">
                        <MapPin size={13} className="text-primary" />
                        <span>{report.location}</span>
                      </div>
                      <div className="mt-3">
                        <Link
                          to={isAuthenticated ? `/reports/${report._id}` : '/login'}
                          className="btn btn-outline-primary btn-sm w-100"
                        >
                          {isAuthenticated ? 'View Complete Details' : 'Sign In to Contact / Claim'}
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-5 border-top" style={{ background: 'var(--bg-app)' }}>
        <div className="container">
          <div className="row g-4 align-items-center">
            <div className="col-lg-4">
              <h3 className="fw-bold mb-2">How LostLink Works</h3>
              <p className="text-secondary mb-0">
                Three simple steps to recover lost valuables or return something you found.
              </p>
            </div>
            <div className="col-lg-8">
              <div className="row g-3">
                {[
                  {
                    step: '01',
                    title: 'Post with Photo',
                    desc: 'Add location, date, category, and photo in under 60 seconds.',
                  },
                  {
                    step: '02',
                    title: 'Verify & Message',
                    desc: 'Send a direct contact message or ownership verification note.',
                  },
                  {
                    step: '03',
                    title: 'Mark Recovered',
                    desc: 'Confirm handoff and close the report with instant notifications.',
                  },
                ].map((s) => (
                  <div key={s.step} className="col-md-4">
                    <div className="card p-3 h-100">
                      <span className="fw-bold text-primary small mb-1">STEP {s.step}</span>
                      <h6 className="fw-bold mb-1">{s.title}</h6>
                      <p className="small text-secondary mb-0">{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer publicMode />
    </div>
  );
}
