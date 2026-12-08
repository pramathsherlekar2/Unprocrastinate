import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { Logo } from '../../components/Logo';
import { navigate } from '../../lib/router';

export const TermsView: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots text-[#3F292B] px-4 py-8 sm:py-12">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-flex items-center focus:outline-none"
            aria-label="Unprocrastinate home"
          >
            <Logo size="md" />
          </a>

          <div className="flex items-center gap-2.5">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                navigate('/privacy');
              }}
              className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-4 py-2 min-h-[44px] inline-flex items-center"
            >
              privacy policy
            </a>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 font-bold text-[0.9375rem] inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>back to app</span>
            </button>
          </div>
        </header>

        <main className="neo-card p-6 sm:p-9 space-y-7 bg-white">
          <div className="space-y-2 border-b-2 border-dashed border-[#3F292B]/25 pb-5">
            <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1 inline-flex items-center gap-1.5">
              <Emoji name="scroll" size={16} />
              <span>terms &amp; conditions</span>
            </span>
            <h1 className="font-display text-[1.75rem] sm:text-[2.25rem] font-extrabold text-[#3F292B] leading-tight pt-1">
              ground rules for Unprocrastinate
            </h1>
            <p className="font-mono-label text-[0.875rem] text-[#3F292B]/80">
              last updated: December 8, 2026 · contact:{' '}
              <a
                href="mailto:pramathsherlekar2@gmail.com"
                className="underline font-bold text-[#670626]"
              >
                pramathsherlekar2@gmail.com
              </a>
            </p>
          </div>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="shield" size={22} />
              <span>1. eligibility (18+ only)</span>
            </h2>
            <p className="text-[1rem] leading-relaxed text-[#3F292B]">
              Unprocrastinate is available exclusively to users aged 18 and over. By creating an
              account, you represent and confirm that you are at least 18 years old. If we learn
              that an account belongs to someone under 18, access will be blocked and the account
              and its data will be deleted.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="check" size={22} />
              <span>2. acceptable use</span>
            </h2>
            <p className="text-[1rem] leading-relaxed text-[#3F292B]">
              By signing in to Unprocrastinate, you agree to use the workspace lawfully and keep
              your account credentials secure. You may not attempt to bypass rate limits, reverse
              engineer server secrets, scrape or disrupt infrastructure, upload malicious payloads,
              or access another user&apos;s data.
            </p>
          </section>

          <section className="space-y-2.5 rounded-[20px] border-2 border-[#3F292B] bg-[#FEFFAF] p-5">
            <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="robot" size={20} />
              <span>3. AI outputs &amp; disclaimers</span>
            </h2>
            <p className="text-[1rem] leading-relaxed text-[#3F292B]">
              AI features (including Sidekick, daily plans, Study Lab summaries, quizzes, mock tests,
              poster scans, and exam schedules) can make mistakes or produce outdated details.
              Always verify exam dates, submission deadlines, and academic facts directly against
              your official syllabus or instructor. AI responses are study aids only—not
              professional, medical, legal, financial, or mental-health advice.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="sparkles" size={22} />
              <span>4. you own your content</span>
            </h2>
            <p className="text-[1rem] leading-relaxed text-[#3F292B]">
              You retain full ownership of all tasks, notes, study materials, vision board images,
              certificates, and writing you create or upload. You grant Unprocrastinate only the
              technical license needed to store, sync, and display that content back to you inside
              your account.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="warning" size={22} />
              <span>5. account suspension for abuse</span>
            </h2>
            <p className="text-[1rem] leading-relaxed text-[#3F292B]">
              We reserve the right to rate-limit, suspend, or terminate accounts involved in
              automated abuse, quota manipulation, unlawful activity, or behavior that threatens the
              reliability of Unprocrastinate for other students.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="scroll" size={22} />
              <span>6. &ldquo;as is&rdquo; service</span>
            </h2>
            <p className="text-[1rem] leading-relaxed text-[#3F292B]">
              Unprocrastinate is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo;
              basis without warranties of uninterrupted uptime, error-free third-party sync (such
              as Google Classroom or Gmail), or data preservation beyond reasonable cloud backups.
            </p>
          </section>

          <section className="space-y-2 pt-2 border-t-2 border-dashed border-[#3F292B]/25">
            <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B]">contact</h2>
            <p className="text-[1rem] text-[#3F292B]">
              Questions about these terms? Email{' '}
              <a
                href="mailto:pramathsherlekar2@gmail.com"
                className="underline font-bold text-[#670626]"
              >
                pramathsherlekar2@gmail.com
              </a>
              .
            </p>
          </section>
        </main>
      </div>
    </div>
  );
};

export default TermsView;
