import { useEffect } from 'react'
import { Waitlist, Privacy } from './Waitlist'

// Editorial marketing only; no engine, auth or workspace imports.
// Original portrait: Ron Lach, Pexels 9759916. See public/assets/SOURCES.md.
export default function Landing() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('motion-arrived')
        observer.unobserve(entry.target)
      }
    }, { threshold: .12 })
    document.querySelectorAll('.reveal').forEach(node => observer.observe(node))
    return () => observer.disconnect()
  }, [])
  return (<><a className="skip-link" href="#main-content">Skip to content</a>
    
    <header className="marketing-nav">
      <div className="nav-inner">
        
  <a href="#product" className="logo" aria-label="Quil home">
    <span className="logo-mark" aria-hidden="true"></span>
    <span className="logo-text">quil.</span>
  </a>


        <nav className="nav-links" aria-label="Main navigation">
          <a href="#product" data-scroll="product">Product</a>
          <a href="#workflow" data-scroll="workflow">How it works</a>
          <a href="#decisions" data-scroll="decisions">Design decisions</a>
        </nav>

        <div className="nav-actions">
          
          <a className="btn btn-primary" href="#waitlist">
            Join the waitlist <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#arrow-up-right"></use></svg>
          </a>
        </div>
      </div>
    </header>
  

    <main id="main-content" className="marketing-content" tabIndex={-1}>

      <section className="hero editorial-hero container" id="product">
        <div className="editorial-stage">
          <div className="editorial-field" aria-hidden="true"></div>
          <div className="editorial-light" aria-hidden="true"></div>
          <div className="editorial-main">
            <h1 className="editorial-title">
              <span className="editorial-word"><span>DESIGN.</span></span>
              <span className="editorial-word"><span>EVOLVE.</span></span>
            </h1>
            <span className="launch-kicker">Early access · In development</span><p>Turn ideas into structured interfaces. Keep every design decision connected as your product grows.</p>
            <a href="#waitlist" className="btn btn-primary magnetic">Join the waitlist <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#arrow-up-right"></use></svg></a>
          </div>
          
          <figure className="editorial-portrait" aria-hidden="true">
            <img src="/assets/images/portrait-768.webp"
              srcSet="/assets/images/portrait-480.webp 480w, /assets/images/portrait-768.webp 768w, /assets/images/portrait-1200.webp 1200w"
              sizes="(max-width: 900px) 85vw, 40vw"
              alt="" width="1200" height="1800" decoding="async" fetchPriority="high" />
          </figure>
          <aside className="editorial-panel">
            <div className="editorial-panel-copy">
              <div className="editorial-symbol" aria-hidden="true">
                <svg viewBox="0 0 120 80" fill="none" focusable="false">
                  <path d="M60 21V40M20 40H100M20 40V53M60 40V53M100 40V53" stroke="#465C99" strokeWidth="1.8" strokeLinecap="round"/>
                  <rect x="45" y="3" width="30" height="22" rx="5" fill="#202733"/>
                  <path d="m53 14 5 5 9-10" stroke="#C4D2FF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <rect x="5" y="53" width="30" height="23" rx="5" stroke="#465C99" strokeWidth="1.5"/>
                  <rect x="45" y="53" width="30" height="23" rx="5" stroke="#465C99" strokeWidth="1.5"/>
                  <rect x="85" y="53" width="30" height="23" rx="5" stroke="#465C99" strokeWidth="1.5"/>
                  <path d="M12 65H28M52 65H68M92 65H108" stroke="#465C99" strokeWidth="3" strokeLinecap="round"/>
                </svg>
              </div>
              <h2>One product. <br />One design <br />language.</h2>
              <p>Our vision: approve a change once and decide where it applies.</p>
              <a className="editorial-link" href="#workflow">See how it works <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#arrow-down"></use></svg></a>
            </div>
          </aside>
        </div>
      </section>

      <section className="principle container reveal">
        <div className="concept-art concept-principle" aria-hidden="true">
          <svg viewBox="0 0 420 320" focusable="false">
            <g fill="none" stroke="#8BA7FF" strokeWidth="1">
              <path d="M202 17L408 132V208L202 319L0 208V132Z" strokeOpacity=".16"/>
              <path d="M202 48L362 139V200L202 288L42 200V139Z" strokeOpacity=".22"/>
              <path d="M202 78L315 143V192L202 257L89 192V143Z" strokeOpacity=".32"/>
              <path d="M202 48V116L315 180M202 116L89 180M202 116V257" strokeOpacity=".42"/>
              <path className="trace-draw" pathLength="1" d="M89 192L202 257L315 192V143L202 78" strokeOpacity=".9"/>
              <circle cx="202" cy="116" r="5" fill="#141820"/><circle cx="202" cy="257" r="4" fill="#141820"/>
            </g>
          </svg>
        </div>

        <div className="principle-grid">

          <div>
            <h2>Great products are designed continuously.</h2>

            <p>
              Your product changes. Your design intent shouldn't
              disappear with every new screen. Quil is being built to give every
              approved decision a place, a purpose and a scope.
            </p>
          </div>

        </div>
      </section>

      <section className="workflow container" id="workflow">
        <div className="concept-art concept-workflow" aria-hidden="true">
          <svg viewBox="0 0 600 130" focusable="false">
            <g fill="none" stroke="#8BA7FF" strokeWidth="1.15">
              <path d="M0 94H130L174 50H340L386 94H600" strokeOpacity=".32"/>
              <path d="M130 94V122H270M340 50V16H505L537 48H600" strokeOpacity=".22"/>
              <path d="M174 50H340" strokeOpacity=".74" className="trace-draw" pathLength="1"/>
              <circle cx="130" cy="94" r="4" fill="#141820"/><circle cx="174" cy="50" r="4" fill="#141820"/><circle cx="340" cy="50" r="4" fill="#141820"/><circle cx="386" cy="94" r="4" fill="#141820"/>
            </g>
          </svg>
        </div>
        <div className="section-header reveal">
          <div><h2>How Quil works.</h2></div>
          <p>A look at the workflow we are building, from your first idea to an approved design.</p>
        </div>

        <ol className="workflow-grid workflow-steps">
          <li className="workflow-item reveal">
            <div className="step-heading">
              <span className="step-number" aria-hidden="true">01</span>
              <h3>Define your product</h3>
            </div>
            <p>Describe what you want to build, who will use it and what they need to accomplish.</p>
            <div className="workflow-example">
              <div className="example-label"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#message-square"></use></svg> Your brief</div>
              <blockquote>“A portfolio website for an architecture studio to showcase its work and attract new clients.”</blockquote>
            </div>
          </li>

          <li className="workflow-item reveal">
            <div className="step-heading">
              <span className="step-number" aria-hidden="true">02</span>
              <h3>Approve the structure</h3>
            </div>
            <p>Shape the pages your product needs. Edit, reorder or approve them before designing.</p>
            <div className="workflow-example">
              <div className="example-label"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#layers"></use></svg> Proposed pages</div>
              <div className="example-pages">
                <div><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#file"></use></svg> Home</div>
                <div><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#file"></use></svg> Projects</div>
                <div><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#file"></use></svg> About</div>
                <div><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#file"></use></svg> Contact</div>
              </div>
            </div>
          </li>

          <li className="workflow-item reveal">
            <div className="step-heading">
              <span className="step-number" aria-hidden="true">03</span>
              <h3>Refine your design</h3>
            </div>
            <p>Review design suggestions, choose what to keep and decide whether a change affects one element, a page or the entire product.</p>
            <div className="workflow-example">
              <div className="example-label"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#check-circle-2"></use></svg> Approved decision</div>
              <div className="example-decision">
                <span className="example-swatch" aria-hidden="true"></span>
                <div><strong>Primary button colour</strong><span>Blue · entire product</span></div>
              </div>
              <div className="example-result">Illustration of a product-wide design rule.</div>
            </div>
          </li>
        </ol>
      </section>

      <section className="feature-paper" id="decisions">
        <div className="container paper-grid">

          <div className="reveal">

            <h2>
              Decide once.<br />
              Design forward.
            </h2>

            <p>
              Change a component, a page or an entire product.
              Quil is designed to apply approved decisions within their
              intended scope, without silently changing
              everything else.
            </p>

            <a href="#waitlist" className="paper-link">
              Get early access
              <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#arrow-up-right"></use></svg>
            </a>
          </div>

          <div className="decision-diagram reveal">

            <div className="diagram-source">
              <div className="sample"></div>
              <div>
                <strong>Primary action</strong>
                <div className="decision-approved">Approved for all pages</div>
              </div>
              <span style={{marginLeft:"auto",color:"var(--success)"}}>
                <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#check-circle-2"></use></svg>
              </span>
            </div>

            <svg className="diagram-branches"
              viewBox="0 0 300 50"
              preserveAspectRatio="none" aria-hidden="true">

              <path d="M150 0V25H50V50
                M150 25V50
                M150 25H250V50"
                fill="none"
                stroke="#59678c"
                pathLength="1"
                strokeWidth="1.2"/>
            </svg>

            <div className="diagram-targets">
              
                <div className="diagram-screen">
                  <span>Home</span>
                  <div></div>
                  <div></div>
                  <strong></strong>
                </div>
              
                <div className="diagram-screen">
                  <span>About</span>
                  <div></div>
                  <div></div>
                  <strong></strong>
                </div>
              
                <div className="diagram-screen">
                  <span>Collection</span>
                  <div></div>
                  <div></div>
                  <strong></strong>
                </div>
              
            </div>

          </div>
        </div>
      </section>

      <section className="final-cta container reveal" id="waitlist" aria-labelledby="waitlist-heading">
        <div className="concept-art concept-closing" aria-hidden="true">
          <svg viewBox="0 0 1100 400" preserveAspectRatio="xMidYMid slice" focusable="false">
            <g fill="none" stroke="#8BA7FF" strokeWidth="1">
              <path d="M0 40H124L268 184H350M0 116H100L244 260H350M0 204H92L224 336H390" strokeOpacity=".3"/>
              <path d="M1100 40H976L832 184H750M1100 116H1000L856 260H750M1100 204H1008L876 336H710" strokeOpacity=".3"/>
              <path d="M166 30H294L378 114M934 30H806L722 114M390 336L440 386H660L710 336" strokeOpacity=".42"/>
              <path className="trace-draw" pathLength="1" d="M0 40H124L268 184H350M1100 40H976L832 184H750" strokeOpacity=".7"/>
              <circle cx="268" cy="184" r="5" fill="#141820"/><circle cx="832" cy="184" r="5" fill="#141820"/>
              <circle cx="390" cy="336" r="4" fill="#141820"/><circle cx="710" cy="336" r="4" fill="#141820"/>
            </g>
          </svg>
        </div>

        <h2 className="closing-kinetic" id="waitlist-heading">
          <span className="kinetic-line"><span>Make something</span></span>
          <span className="kinetic-line"><span>that lasts.</span></span>
        </h2>

        <p>
          A creative environment for deliberate design,
          intelligent iteration and products that evolve.
        </p>

        <Waitlist />

      </section>

      <Privacy />
    </main>

    <footer className="footer marketing-footer flowing-footer" aria-label="Site footer">
      <div className="flowing-footer-body">
        <svg className="footer-waves" viewBox="0 0 1440 240" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path d="M0 0H410C500 0 440 94 542 146C744 249 1058 248 1440 102V240H0Z" fill="#8BA7FF"/>
          <path d="M0 0H362C439 13 407 102 506 161C721 286 1107 222 1440 167V240H0Z" fill="#536DAE"/>
          <path d="M0 0H309C407 7 373 112 462 174C626 288 1073 240 1440 214V240H0Z" fill="#202733"/>
          <path d="M0 0H270C353 3 338 114 417 176C512 251 726 240 936 240H0Z" fill="#141820"/>
        </svg>
        <div className="container flowing-footer-inner">
          <div className="flowing-identity">
            
  <a href="#product" className="logo" aria-label="Quil home">
    <span className="logo-mark" aria-hidden="true"></span>
    <span className="logo-text">quil.</span>
  </a>

            <p>Thoughtful design. Coherent products.</p>
          </div>
          <nav className="flowing-links" aria-label="Explore Quil">
            <h3>Explore</h3>
            <a href="#product" data-scroll="product">Product</a>
            <a href="#workflow" data-scroll="workflow">How it works</a>
            <a href="#decisions" data-scroll="decisions">Design decisions</a>
          </nav>
          <nav className="flowing-links" aria-label="Early access">
            <h3>Early access</h3>
            <a href="#privacy">Privacy</a>
            <a href="#waitlist">Join the waitlist <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#arrow-up-right"></use></svg></a>
          </nav>
          <div className="flowing-return">
            <a href="#product" data-scroll="product" className="flowing-up" aria-label="Back to top"><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><use href="/assets/icons/quil.svg#arrow-up"></use></svg></a>
          </div>
        </div>
      </div>
      <div className="flowing-colophon">
        <div className="container flowing-colophon-inner">
          <span>© {new Date().getFullYear()} Quil</span>
          <span>Pre-launch · Studio in development</span>
        </div>
      </div>
    </footer>
  </>)
}
