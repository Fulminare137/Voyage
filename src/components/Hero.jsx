/*
  ============================================
  📄 Hero.jsx — Landing Section
  ============================================
  - Full-bleed monochrome raytraced black hole background
  - Name: Ramakrushna Hota
  - German title & tagline
  - 3 action buttons: Projekte, Kontakt, Lebenslauf
  - Physics formula decorations
*/

import OptimizedBlackHole from '@/components/ui/optimized-black-hole';

function Hero() {
  return (
    <section id="index" className="hero">
      <div className="pointer-events-none absolute inset-0 z-0">
        <OptimizedBlackHole />
        {/* Subtle vignette/scrim for crisp text contrast on the left */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/40" />
      </div>

      <div className="hero-content">
        <h1 className="hero-name">
          Ramakrushna Hota
        </h1>

        <p className="hero-subtitle">
          Angehender Mathematisch-technischer Softwareentwickler / Fachinformatiker
        </p>

        <p className="hero-bio">
          Physik, Software und Neugier. Ich lerne, indem ich ausprobiere.
        </p>

        <div className="hero-buttons">
          <a href="#projekte" className="btn-primary">
            Projekte ansehen
          </a>
          <a href="mailto:ramakrushna@example.com" className="btn-secondary">
            Kontakt
          </a>
          <a href="#" className="btn-secondary btn-ghost" title="Lebenslauf kommt bald">
            Lebenslauf (PDF)
          </a>
        </div>

        {/*
          PHYSICS & MATH EASTER EGGS
        */}
        <div className="math-decorations">
          <span className="math-formula math-1">iℏ ∂ψ/∂t = Ĥψ</span>
          <span className="math-formula math-2">Gμν + Λgμν = 8πG/c⁴ Tμν</span>
          <span className="math-formula math-3">e^(iπ) + 1 = 0</span>
          <span className="math-formula math-4">rs = 2GM/c²</span>
        </div>
      </div>

      <div className="scroll-indicator">
        <span>scroll</span>
        <div className="scroll-line"></div>
      </div>
    </section>
  );
}

export default Hero;
