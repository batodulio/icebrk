import Nav from './Nav.jsx'
import Hero from './Hero.jsx'
import GameLibrary from './GameLibrary.jsx'
import ValueProps from './ValueProps.jsx'
import FinalCta from './FinalCta.jsx'
import Footer from './Footer.jsx'
import '../landing.css'

export default function LandingPage() {
  return (
    <div className="lp">
      <a className="lp-skip" href="#games">Skip to the games</a>
      <Nav />
      <main>
        <Hero />
        <GameLibrary />
        <ValueProps />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}
