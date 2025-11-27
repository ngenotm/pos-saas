"use client"

import { Button } from "@/components/ui/button"
import Link from "next/link"
import { IconArrowRight, IconCheck } from "@tabler/icons-react"
import { useState, useEffect } from "react"

const slides = [
  {
    title: "Transform Your Business with Modern POS",
    description: "Streamline operations, boost sales, and deliver exceptional customer experiences with our cloud-based POS solution.",
    cta: "Start Free Trial",
    image: "bg-gradient-to-br from-blue-600 to-purple-600",
  },
  {
    title: "Real-Time Analytics & Insights",
    description: "Make data-driven decisions with powerful analytics and reporting tools that give you complete visibility into your business.",
    cta: "Learn More",
    image: "bg-gradient-to-br from-purple-600 to-pink-600",
  },
  {
    title: "Scale Your Business Effortlessly",
    description: "From single store to enterprise, our POS system grows with you. Manage multiple locations with ease.",
    cta: "See Pricing",
    image: "bg-gradient-to-br from-pink-600 to-orange-600",
  },
]

export function HeroCarousel() {
  const [currentSlide, setCurrentSlide] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [])

  return (
    <section className="relative overflow-hidden">
      {slides.map((slide, index) => (
        <div
          key={index}
          className={`transition-all duration-700 ${
            index === currentSlide
              ? "opacity-100 translate-x-0"
              : "opacity-0 absolute inset-0 translate-x-full"
          }`}
        >
          <div className={`${slide.image} min-h-[600px] flex items-center`}>
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-20">
              <div className="max-w-3xl">
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white mb-6 leading-tight">
                  {slide.title}
                </h1>
                <p className="text-xl text-white/90 mb-8 leading-relaxed">
                  {slide.description}
                </p>
                <div className="flex flex-col sm:flex-row gap-4">
                  <Link href="/signup">
                    <Button size="lg" className="bg-white text-gray-900 hover:bg-gray-100">
                      {slide.cta}
                      <IconArrowRight className="ml-2 h-5 w-5" />
                    </Button>
                  </Link>
                  <Link href="#features">
                    <Button size="lg" variant="outline" className="border-white text-white hover:bg-white/10">
                      Watch Demo
                    </Button>
                  </Link>
                </div>
                
                {/* Features highlight */}
                <div className="mt-12 flex flex-wrap gap-6">
                  <div className="flex items-center text-white">
                    <IconCheck className="mr-2 h-5 w-5" />
                    <span>No credit card required</span>
                  </div>
                  <div className="flex items-center text-white">
                    <IconCheck className="mr-2 h-5 w-5" />
                    <span>14-day free trial</span>
                  </div>
                  <div className="flex items-center text-white">
                    <IconCheck className="mr-2 h-5 w-5" />
                    <span>Cancel anytime</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}

      {/* Carousel Indicators */}
      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 flex space-x-2">
        {slides.map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrentSlide(index)}
            className={`w-3 h-3 rounded-full transition-all ${
              index === currentSlide
                ? "bg-white w-8"
                : "bg-white/50 hover:bg-white/75"
            }`}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>
    </section>
  )
}
