import { Navbar } from "@/components/landing/navbar"
import { HeroCarousel } from "@/components/landing/hero-carousel"
import { Features } from "@/components/landing/features"
import { Pricing } from "@/components/landing/pricing"
import { Footer } from "@/components/landing/landing-footer"

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <HeroCarousel />
        <Features />
        <Pricing />
      </main>
      <Footer />
    </div>
  )
}
