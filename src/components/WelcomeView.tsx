import { ArrowRight, Radio } from 'lucide-react';

interface WelcomeViewProps {
  onBeginOnboarding: () => void;
  onSkipToRadio: () => void;
}

export function WelcomeView({ onBeginOnboarding, onSkipToRadio }: WelcomeViewProps) {
  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="bg-[#FAF7F0] border border-[#C8AD88]/55 rounded-xl shadow-[0_18px_40px_-20px_rgba(48,45,41,0.28)] overflow-hidden">
        {/* Editorial broadsheet masthead strip */}
        <div className="border-b border-[#C8AD88]/45 px-6 sm:px-10 py-4 flex flex-wrap items-center justify-between gap-4 bg-[#F2E9D9]/65">
          <div className="flex items-center gap-2 text-xs tracking-widest uppercase text-[#55514B]">
            <Radio className="w-4 h-4 text-[#B89554]" />
            <span>Personal Frequency Edition</span>
          </div>
          <span className="text-xs text-[#8A847A] font-mono tabular-nums">
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 p-6 sm:p-10 items-center">
          {/* Left editorial copy */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.18em] text-[#8A847A] font-semibold">
                Your Personal News Station
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#302D29] leading-tight">
                News in 5
              </h1>
              <p className="font-serif italic text-base sm:text-lg text-[#55514B]">
                Your world. Your perspective. Your daily frequency.
              </p>
            </div>

            <div className="h-px bg-[#C8AD88]/45 w-24" />

            <p className="font-serif text-sm sm:text-base text-[#55514B] leading-relaxed max-w-xl">
              Step away from noisy feeds. News in 5 gathers current, sourced reporting tailored to your
              topics, preferred language, and available minutes — delivered like a calm morning radio
              broadcast you can interrupt and question anytime.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#C8AD88]/35 text-sm">
              <div>
                <p className="font-semibold text-[#302D29]">Sourced &amp; Verified</p>
                <p className="text-xs text-[#8A847A] mt-0.5">Every briefing links back to original reporting.</p>
              </div>
              <div>
                <p className="font-semibold text-[#302D29]">Voice-First Radio</p>
                <p className="text-xs text-[#8A847A] mt-0.5">Pause, skip, or interrupt your host naturally.</p>
              </div>
              <div>
                <p className="font-semibold text-[#302D29]">Perspective Dial</p>
                <p className="text-xs text-[#8A847A] mt-0.5">Explore seven analytical lenses without altering facts.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onBeginOnboarding}
                className="wood-grain-dark text-[#FAF7F0] hover:opacity-95 px-6 py-3 rounded-lg text-sm font-semibold inline-flex items-center gap-2.5 shadow-md transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89554]"
              >
                <span>Personalise Your Station</span>
                <ArrowRight className="w-4 h-4 text-[#D5B36A]" />
              </button>

              <button
                type="button"
                onClick={onSkipToRadio}
                className="px-5 py-3 rounded-lg text-sm font-medium text-[#55514B] border border-[#C8AD88] bg-[#F2E9D9]/60 hover:bg-[#E9DDC9] transition-colors"
              >
                Tune In Directly
              </button>
            </div>
          </div>

          {/* Right CSS/SVG handcrafted tabletop radio showcase */}
          <div className="lg:col-span-5">
            <div className="wood-cabinet rounded-2xl p-5 sm:p-6 border border-[#B89554]/50">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#D5B36A]/85 mb-3 px-1">
                <span>MODEL NIF-1954</span>
                <span>AM · FM · BRIEFING</span>
              </div>

              <div className="grid grid-cols-12 gap-3 items-center mb-4">
                <div className="col-span-3 h-24 speaker-grille rounded-lg border border-[#B89554]/30" />
                <div className="col-span-6 h-24 radio-glass-dial rounded-lg border border-[#B89554]/45 p-3 flex flex-col justify-between">
                  <div className="flex justify-between text-[9px] font-mono text-[#D5B36A]/70">
                    <span>88</span>
                    <span>94</span>
                    <span>101</span>
                    <span>108</span>
                  </div>
                  <div className="relative h-px bg-[#D5B36A]/45">
                    <div className="absolute left-1/2 -top-1.5 w-0.5 h-3.5 bg-[#D5B36A] shadow-[0_0_8px_#D5B36A]" />
                  </div>
                  <div className="text-center">
                    <p className="font-serif text-xs text-[#FAF7F0] leading-snug">
                      Personalised Daily Frequency
                    </p>
                    <p className="font-mono text-[10px] text-[#D5B36A] mt-0.5 tabular-nums">
                      05:00 · READY
                    </p>
                  </div>
                </div>
                <div className="col-span-3 h-24 speaker-grille rounded-lg border border-[#B89554]/30" />
              </div>

              <div className="flex items-center justify-between px-3 pt-1">
                <div className="w-10 h-10 rounded-full brass-knob border border-[#302D29]/60 flex items-center justify-center">
                  <div className="w-0.5 h-3 bg-[#302D29] -translate-y-1.5 rounded-full" />
                </div>
                <div className="flex items-center gap-2 text-[11px] font-serif italic text-[#E9DDC9]/90">
                  <span>Tune in. Stay informed.</span>
                </div>
                <div className="w-10 h-10 rounded-full brass-knob border border-[#302D29]/60 flex items-center justify-center">
                  <div className="w-0.5 h-3 bg-[#302D29] translate-x-1 -translate-y-1 rotate-45 rounded-full" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
