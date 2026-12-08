import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { Logo } from '../../components/Logo';
import { navigate } from '../../lib/router';

export const PrivacyPolicyView: React.FC = () => {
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
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                navigate('/terms');
              }}
              className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-4 py-2 min-h-[44px] inline-flex items-center"
            >
              terms &amp; conditions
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
            <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3.5 py-1 inline-flex items-center gap-1.5">
              <Emoji name="lock" size={16} />
              <span>privacy policy</span>
            </span>
            <h1 className="font-display text-[1.75rem] sm:text-[2.25rem] font-extrabold text-[#3F292B] leading-tight pt-1">
              your data stays yours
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
              <Emoji name="memo" size={22} />
              <span>1. what we collect</span>
            </h2>
            <p className="text-[1rem] leading-relaxed text-[#3F292B]">
              To run your workspace across devices, Unprocrastinate stores only the information you
              create or choose to upload:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-[1rem] leading-relaxed text-[#3F292B]">
              <li>
                <strong>account info:</strong> your name, email address,{' '}
                <code className="font-mono-label text-[0.875rem] bg-[#FEFFAF] px-1 py-0.5 rounded">18+</code>{' '}
                age confirmation band and confirmation date (used once to verify 18+ eligibility—never
                your exact birth month or year), optional profile photo, timezone, college, branch,
                year, bio, goals, XP, level, and streak stats.
              </li>
              <li>
                <strong>productivity records:</strong> tasks, quadrant priorities, snooze logs,
                habits and daily check-ins, calendar events, class timetable slots, exam plans,
                focus timer sessions, and distraction logs.
              </li>
              <li>
                <strong>private wellbeing data:</strong> optional support preferences (&ldquo;what
                would make studying easier for you?&rdquo;) and optional campus counselling contact
                details stored strictly under{' '}
                <code className="font-mono-label text-[0.875rem] bg-[#FEFFAF] px-1 py-0.5 rounded">
                  users/&#123;uid&#125;/wellbeing/...
                </code>
                .
              </li>
              <li>
                <strong>study &amp; creative workspaces:</strong> Sidekick AI chats and optional
                saved memories, Study Lab uploaded syllabus/PYQ excerpts, flashcards, quizzes,
                cheat sheets, Hype Wall quotes, and Manifest goals, scripting entries, letters, and
                vision board items.
              </li>
              <li>
                <strong>uploaded photos &amp; certificates:</strong> avatar images, event posters
                scanned with AI, vision board images, and event completion certificates you upload.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="pin" size={22} />
              <span>Location for place-based lists (optional)</span>
            </h2>
            <ul className="list-disc pl-6 space-y-1.5 text-[1rem] leading-relaxed text-[#3F292B]">
              <li>
                You can save places like “library” or “hostel” by name only. Adding a location to a place is
                optional and asks for your browser’s permission.
              </li>
              <li>
                Saved coordinates are <strong>rounded to about 100 metres</strong> and stored privately in your
                account. Only you can read them.
              </li>
              <li>
                If you turn on automatic switching, your location is checked <strong>only while the app is open</strong>{' '}
                (when you open it and about every 5 minutes while it’s on screen). There is no background
                tracking, and your live location is never stored or shared.
              </li>
              <li>
                You can turn this off anytime from the places menu above your to-do list, or remove location
                permission in your browser settings. Deleting a place deletes its saved location.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="school" size={22} />
              <span>2. Gmail and Google Classroom data</span>
            </h2>
            <p className="text-[1rem] leading-relaxed text-[#3F292B]">
              Connecting Google Classroom or Gmail in Settings is completely optional. When
              connected:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-[1rem] leading-relaxed text-[#3F292B]">
              <li>
                Access is strictly <strong>read-only</strong> for Classroom coursework and relevant
                Gmail messages. Unprocrastinate never sends emails or edits your inbox.
              </li>
              <li>
                Extracted items are only used to show you pending suggestions and create tasks or
                calendar events that <strong>you explicitly approve</strong>.
              </li>
              <li>
                OAuth refresh/access tokens are encrypted server-side using AES-256-GCM before
                storage and never exposed back to client code.
              </li>
              <li>
                You can disconnect Gmail and Google Classroom anytime in{' '}
                <strong>Settings</strong>, which revokes sync access immediately.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="robot" size={22} />
              <span>3. AI features &amp; Gemini API</span>
            </h2>
            <p className="text-[1rem] leading-relaxed text-[#3F292B]">
              When you trigger an AI feature—such as Sidekick chat, AI daily plans, Study Lab
              parsing/quizzes, poster scanning, exam planning, Gmail deadline extraction, or Hype
              Wall quote generation—relevant prompt content and attached files are sent securely
              through our server to the Google Gemini API solely to generate your response.
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="lock" size={22} />
              <span>4. storage, ads &amp; data sharing</span>
            </h2>
            <ul className="list-disc pl-6 space-y-1.5 text-[1rem] leading-relaxed text-[#3F292B]">
              <li>
                Your workspace data is stored in <strong>Firebase (Google Cloud)</strong> under
                strict per-user security rules so only your signed-in account can access{' '}
                <code className="font-mono-label text-[0.875rem] bg-[#FEFFAF] px-1.5 py-0.5 rounded">
                  users/&#123;uid&#125;/...
                </code>
                .
              </li>
              <li>
                <strong>No selling of data, no ads:</strong> we never sell, rent, or trade your
                personal information, and Unprocrastinate runs zero third-party advertising trackers.
              </li>
              <li>
                <strong>Notifications on-device:</strong> reminder schedules, snoozes, and browser
                notification preferences are stored locally on your device in{' '}
                <code className="font-mono-label text-[0.875rem] bg-[#FEFFAF] px-1.5 py-0.5 rounded">
                  localStorage
                </code>
                .
              </li>
              <li>
                <strong>Optional privacy-friendly analytics:</strong> if you tap &ldquo;ok&rdquo; on
                our consent banner, we increment anonymous daily feature counts (such as page views
                or tasks created) with zero task text, chat content, or user IDs.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="seedling" size={22} />
              <span>5. private wellbeing data</span>
            </h2>
            <ul className="list-disc pl-6 space-y-1.5 text-[1rem] leading-relaxed text-[#3F292B]">
              <li>
                <strong>owner-only &amp; strictly private:</strong> your wellbeing support profile
                and campus counselling details are accessible only by your signed-in account and are
                never visible to other users or administrators.
              </li>
              <li>
                <strong>never sent to analytics:</strong> wellbeing selections and Sidekick
                wellbeing check-ins are never sent to analytics or used for ads, streaks, XP, or
                leaderboards. Safety checks log only that a support notice was shown—never your
                message text.
              </li>
              <li>
                <strong>not medical care:</strong> Unprocrastinate supports your wellbeing and
                helps connect you to human support lines, but it is not medical care, diagnosis, or
                therapy.
              </li>
              <li>
                <strong>delete anytime:</strong> open <strong>Profile &rarr; my support &rarr; delete my wellbeing data</strong>{' '}
                to erase all wellbeing records immediately without deleting your account.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="shield" size={22} />
              <span>6. 18+ eligibility &amp; under-18 accounts</span>
            </h2>
            <ul className="list-disc pl-6 space-y-1.5 text-[1rem] leading-relaxed text-[#3F292B]">
              <li>
                <strong>18+ only:</strong> Unprocrastinate is intended strictly for users aged 18
                and over. Anyone under 18 cannot create an account.
              </li>
              <li>
                <strong>minimal age verification:</strong> at sign-up we ask for your birth month
                and year solely to verify you are at least 18, and store only the derived{' '}
                <code className="font-mono-label text-[0.875rem] bg-[#FEFFAF] px-1 py-0.5 rounded">18+</code>{' '}
                status and confirmation date—never your exact birth month or year.
              </li>
              <li>
                <strong>under-18 account deletion:</strong> if we learn that an account belongs to
                someone under 18, access is blocked and the account and its associated data will be
                deleted.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 rounded-[20px] border-2 border-[#3F292B] bg-[#FFE9EC] p-5">
            <h2 className="font-display text-[1.125rem] font-bold text-[#670626] inline-flex items-center gap-2">
              <Emoji name="warning" size={20} />
              <span>7. how to delete your account and all data</span>
            </h2>
            <p className="text-[1rem] leading-relaxed text-[#3F292B]">
              You are in full control of your records. Sign in, open{' '}
              <strong>Profile &rarr; delete account</strong>, and confirm deletion to permanently
              erase your user profile, wellbeing data, tasks, habits, events, study sets, Sidekick
              chats, memories, and Firebase Authentication account.
            </p>
          </section>

          <section className="space-y-2 pt-2 border-t-2 border-dashed border-[#3F292B]/25">
            <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B]">questions?</h2>
            <p className="text-[1rem] text-[#3F292B]">
              Reach out anytime at{' '}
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

export default PrivacyPolicyView;
