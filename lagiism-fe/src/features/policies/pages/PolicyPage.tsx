import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Footer } from '../../../components/common/Footer';
import { useDocumentSeo } from '../../../hooks/useDocumentSeo';
import { cmsService } from '../../../services/cms.service';
import { POLICY_ORDER, PolicySlug, resolveAllPolicies } from '../../../utils/policies';

export function PolicyPage() {
  const { slug } = useParams<{ slug: string }>();
  const [settings, setSettings] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    let active = true;
    cmsService
      .getPublicHomepage()
      .then((hp) => {
        if (active && hp?.settings) {
          setSettings(hp.settings);
        }
      })
      .catch(() => {
        // Keep built-in defaults if network unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const policies = useMemo(() => resolveAllPolicies(settings), [settings]);
  const activeSlug: PolicySlug =
    slug && (POLICY_ORDER as readonly string[]).includes(slug) ? (slug as PolicySlug) : 'terms';
  const doc = policies[activeSlug];

  useDocumentSeo({
    title: `${doc.title} | LAGIISM`,
    description: `${doc.title} (${doc.subtitle}) — Chính sách chính thức của LAGIISM.`,
    canonicalPath: `/policies/${activeSlug}`,
  });

  return (
    <div className="min-h-screen bg-[#F4F3EF] text-[#111111] flex flex-col justify-between border-0 rounded-none">
      <div>
        {/* Minimal Borderless Top Bar */}
        <header className="w-full bg-[#F4F3EF] border-0 rounded-none">
          <div className="w-full px-6 md:px-10 h-16 flex items-center justify-between">
            <Link to="/" aria-label="LAGIISM" className="inline-flex items-center">
              <img
                src="/images/lagiism-logo.png"
                alt="LAGIISM"
                className="h-[15px] md:h-[17px] w-auto object-contain block"
              />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-[#555555] hover:text-[#111111] transition-colors"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>BACK TO STORE</span>
            </Link>
          </div>
        </header>

        {/* Full-Width 2-Column Borderless Layout: Left Policy Sidebar + Right Content */}
        <main className="w-full min-h-[68vh] px-6 md:px-10 py-10 md:py-12">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Left Sidebar: All 6 Policies (Borderless, Normal Weight) */}
            <aside className="lg:col-span-3 lg:sticky lg:top-10">
              <p className="font-mono text-[11px] font-normal uppercase tracking-[0.12em] leading-4 text-[#555555] mb-4 px-3">
                CHÍNH SÁCH
              </p>
              <nav aria-label="Policy sidebar navigation" className="flex flex-col gap-1">
                {POLICY_ORDER.map((key) => {
                  const item = policies[key];
                  const isActive = key === activeSlug;
                  return (
                    <Link
                      key={key}
                      to={`/policies/${key}`}
                      onClick={() => window.scrollTo({ top: 0 })}
                      aria-current={isActive ? 'page' : undefined}
                      className={`px-3 py-2.5 font-mono text-xs font-normal tracking-[0.02em] border-0 rounded-none transition-colors flex items-center gap-2 ${
                        isActive
                          ? 'bg-[#EAE8E1] text-[#111111]'
                          : 'bg-transparent text-[#6E6D68] hover:bg-[#EAE8E1]/50 hover:text-[#111111]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={isActive ? 'text-[#111111]' : 'text-transparent'}
                      >
                        —
                      </span>
                      <span>{item.title}</span>
                    </Link>
                  );
                })}
              </nav>
            </aside>

            {/* Right Main Policy Content (Borderless, Normal Weight, Locked Position) */}
            <article className="lg:col-span-9 w-full max-w-3xl">
              <p className="font-mono text-[11px] font-normal uppercase tracking-[0.12em] leading-4 text-[#555555]">
                LAGIISM // {doc.subtitle}
              </p>
              <h1 className="text-2xl md:text-4xl font-normal uppercase tracking-[0.06em] leading-tight text-[#111111] mt-2 pb-8">
                {doc.title}
              </h1>

              <div className="space-y-8">
                {doc.sections.map((sec, idx) => (
                  <section key={`${sec.heading}-${idx}`} className="space-y-2.5">
                    {sec.heading && (
                      <h2 className="font-mono text-xs font-normal uppercase tracking-[0.06em] text-[#555555]">
                        {sec.heading}
                      </h2>
                    )}
                    {sec.body && (
                      <p className="font-mono text-xs md:text-[13px] font-normal leading-relaxed text-[#111111] whitespace-pre-line">
                        {sec.body}
                      </p>
                    )}
                  </section>
                ))}
              </div>
            </article>
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
}
