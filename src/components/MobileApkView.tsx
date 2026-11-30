import { useEffect, useState } from 'react';
import { Check, Copy, Download, Smartphone, Wifi } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function MobileApkView() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installDone, setInstallDone] = useState(false);
  const [copied, setCopied] = useState(false);

  const stationUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://newsin5.app';

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallWebApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallDone(true);
      setInstallPrompt(null);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(stationUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-10 pb-28 md:pb-12">
      <div className="bg-[#FAF7F0] border border-[#C8AD88]/60 rounded-xl shadow-[0_16px_36px_-20px_rgba(48,45,41,0.24)] overflow-hidden">
        {/* Vintage Broadsheet Header */}
        <div className="border-b border-[#C8AD88]/50 px-5 sm:px-8 py-5 bg-[#F2E9D9]/75 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono uppercase tracking-widest text-[#8A847A]">
              Pocket Edition · Android &amp; Mobile
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#302D29]">
              News in 5 for Phones
            </h1>
          </div>
          <span className="text-xs font-mono text-[#55514B]">
            v1.0 · ANDROID APK &amp; MOBILE APP
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-5 sm:p-8 items-center">
          {/* Left: Download APK Kit & Direct Mobile Install */}
          <div className="lg:col-span-7 space-y-6">
            <p className="font-serif text-base sm:text-lg text-[#55514B] leading-relaxed">
              Carry your personal news radio in your pocket. Download the ready-to-build
              Android APK project bundle configured for this station, or install News in 5
              directly onto your phone&apos;s home screen in two taps.
            </p>

            {/* Primary Download: Android APK Wrapper Kit (.zip) */}
            <div className="p-5 rounded-xl bg-[#F2E9D9]/75 border border-[#B89554]/55 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#302D29]">
                    Android APK Source &amp; Build Kit (.zip)
                  </h2>
                  <p className="text-xs text-[#55514B] mt-1 leading-relaxed">
                    Includes Kotlin WebView activity, microphone permissions for voice commands and
                    Q&amp;A, Gradle scripts, and a 2-step command to output your installable{' '}
                    <span className="font-mono">app-debug.apk</span>.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="/api/download/android-kit"
                  download="NewsIn5-Android-APK-Kit.zip"
                  className="brass-button text-[#2C1B10] font-semibold text-sm px-5 py-3 rounded-lg inline-flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Android APK Kit (.zip)</span>
                </a>

                {installPrompt && !installDone && (
                  <button
                    type="button"
                    onClick={handleInstallWebApp}
                    className="wood-grain-dark text-[#FAF7F0] font-semibold text-sm px-5 py-3 rounded-lg inline-flex items-center gap-2"
                  >
                    <Smartphone className="w-4 h-4 text-[#D5B36A]" />
                    <span>Install App Now</span>
                  </button>
                )}
              </div>

              {installDone && (
                <p className="text-xs font-semibold text-[#302D29]">
                  News in 5 has been added to your device home screen.
                </p>
              )}
            </div>

            {/* Instant Phone Installation Steps */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-[#FAF7F0] border border-[#C8AD88]/50 space-y-1.5">
                <p className="text-xs font-mono uppercase tracking-wider text-[#B89554] font-bold">
                  Android (Instant WebAPK)
                </p>
                <p className="text-xs text-[#55514B] leading-relaxed">
                  Open this link in Chrome on Android, tap the menu (<span className="font-mono">⋮</span>),
                  and choose <strong>Install App</strong> for a full-screen standalone radio icon.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#FAF7F0] border border-[#C8AD88]/50 space-y-1.5">
                <p className="text-xs font-mono uppercase tracking-wider text-[#B89554] font-bold">
                  Build Standalone .APK
                </p>
                <p className="text-xs text-[#55514B] leading-relaxed">
                  Unzip <span className="font-mono">NewsIn5-Android-APK-Kit.zip</span>, open in
                  Android Studio or run <span className="font-mono">./gradlew assembleDebug</span>{' '}
                  to produce <span className="font-mono">app-debug.apk</span>.
                </p>
              </div>
            </div>

            {/* Station Link Copy */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <div className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-lg bg-[#F2E9D9] border border-[#C8AD88]/70 text-xs font-mono text-[#302D29] truncate flex items-center gap-2">
                <Wifi className="w-3.5 h-3.5 text-[#B89554] shrink-0" />
                <span className="truncate">{stationUrl}</span>
              </div>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-[#302D29] text-xs font-semibold text-[#302D29] hover:bg-[#302D29] hover:text-[#FAF7F0] transition-colors inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Station Link'}</span>
              </button>
            </div>
          </div>

          {/* Right: Vintage Pocket Radio Phone Mockup */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-64 rounded-[28px] bg-[#2C1B10] p-3 border-4 border-[#B89554]/60 shadow-2xl">
              <div className="rounded-[20px] parchment-canvas p-4 space-y-4 border border-[#C8AD88]/50">
                <div className="flex items-center justify-between text-[10px] font-mono text-[#8A847A]">
                  <span>9:41</span>
                  <span>NEWS IN 5</span>
                </div>

                <div className="text-center space-y-1 border-y border-[#C8AD88]/50 py-2">
                  <p className="font-display text-lg font-bold text-[#302D29]">
                    Morning Frequency
                  </p>
                  <p className="text-[11px] italic text-[#55514B]">
                    Your daily briefing in your pocket
                  </p>
                </div>

                <div className="wood-cabinet rounded-xl p-3 space-y-2.5">
                  <div className="radio-glass-dial rounded-lg p-2.5 text-center space-y-1">
                    <p className="text-[9px] font-mono text-[#D5B36A]">94.3 FM · STORY 1 OF 4</p>
                    <p className="font-display text-xs text-[#FAF7F0] leading-snug">
                      Live Sourced Headlines
                    </p>
                    <p className="font-mono text-[10px] text-[#E9DDC9]/80">00:45 / 05:00</p>
                  </div>
                  <div className="flex justify-center gap-3">
                    <span className="w-7 h-7 rounded-full brass-knob" />
                    <span className="w-9 h-9 rounded-full brass-button flex items-center justify-center text-[#2C1B10] text-xs font-bold">
                      ▶
                    </span>
                    <span className="w-7 h-7 rounded-full brass-knob" />
                  </div>
                </div>

                <div className="text-center">
                  <span className="inline-block px-3 py-1 rounded bg-[#302D29] text-[#FAF7F0] text-[10px] font-semibold">
                    Tap Mic to Ask
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
